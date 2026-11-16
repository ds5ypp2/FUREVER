import { baseUrl } from "../utils/baseUrl"
import { ApiError, send } from "./auth"

/* AI상담 API (서버 server/routes/ai.js, 로그인 필요)
   질문을 보내면 서버가 Claude에 묻고, 답을 글자가 생기는 대로 보내 줌 (Server-Sent Events) */

export type AiMessage = {
    id?: number
    role: "user" | "assistant"
    text: string
    hospital?: boolean          // AI가 병원 진료를 권했으면 true → "근처 병원 보기" 카드
}

export type AiChatSummary = { id: number, petId: number | null, title: string, updatedAt: string }
export type AiChat = { id: number, petId: number | null, title: string, messages: AiMessage[] }

export const getChats = () => send<AiChatSummary[]>("/api/ai/chats")
export const getChat = (id: number) => send<AiChat>(`/api/ai/chats/${id}`)
export const deleteChat = (id: number) => send<{ ok: true }>(`/api/ai/chats/${id}`, "DELETE")

/* 서버가 보내는 조각 */
type StreamEvent =
    | { type: "start", chatId: number }
    | { type: "delta", text: string }
    | { type: "replace", text: string }
    | { type: "done", hospital: boolean, text: string }
    | { type: "error", message: string }

type AskHandlers = {
    onStart: (chatId: number) => void
    onText: (textSoFar: string) => void            // 지금까지 받은 답 전체 (표시용)
}

/* 질문 보내기: 답이 다 오면 { chatId, text, hospital } · 실패하면 ApiError
   signal: 화면을 떠나면 중단 */
export async function askAi(
    question: { chatId: number | null, petId: number | null, message: string },
    handlers: AskHandlers,
    signal?: AbortSignal,
): Promise<{ chatId: number, text: string, hospital: boolean }> {
    let res: Response
    try {
        res = await fetch(baseUrl("/api/ai/chat"), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(question),
            signal,
        })
    } catch (error) {
        if (signal?.aborted) throw error
        throw new ApiError("서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요", 0)
    }

    /* 스트림이 아니면 오류 (로그인 안 함, 하루 제한, 키 없음 …) */
    if (!res.ok || !res.headers.get("content-type")?.includes("text/event-stream") || !res.body) {
        const data = await res.json().catch(() => null)
        throw new ApiError(data?.message ?? "AI가 답하지 못했어요", res.status)
    }

    const reader = res.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ""
    let chatId = 0
    let answer = ""
    /* 표시용 글: 진료 표시([[병원]])가 끝에 붙어도 화면에는 안 보이게 */
    const shown = (text: string) => text.replace(/\[\[병원\]\]/g, "").replace(/\[\[[^\]]*$/, "").trimEnd()

    for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        /* 조각은 빈 줄로 나뉨: "data: {...}\n\n" */
        let cut = buffer.indexOf("\n\n")
        while (cut !== -1) {
            const line = buffer.slice(0, cut).trim()
            buffer = buffer.slice(cut + 2)
            cut = buffer.indexOf("\n\n")
            if (!line.startsWith("data:")) continue
            const event = JSON.parse(line.slice(5)) as StreamEvent
            if (event.type === "start") {
                chatId = event.chatId
                handlers.onStart(chatId)
            } else if (event.type === "delta") {
                answer += event.text
                handlers.onText(shown(answer))
            } else if (event.type === "replace") {
                answer = event.text
                handlers.onText(answer)
            } else if (event.type === "done") {
                return { chatId, text: event.text, hospital: event.hospital }
            } else if (event.type === "error") {
                throw new ApiError(event.message, 500)
            }
        }
    }
    throw new ApiError("답이 중간에 끊겼어요. 다시 시도해 주세요", 0)
}
