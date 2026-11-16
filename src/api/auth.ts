import { baseUrl } from "../utils/baseUrl"
/* 우리 API 서버(FUREVER/server, 4000번) 부르기 — 회원가입 · 로그인 · 로그아웃
   /api/... 는 vite.config.ts 의 proxy가 4000번 서버로 넘김 (로그인 쿠키 furever.sid 는 브라우저가 알아서 같이 보냄)
   API 약속은 docs/API_서버 API 명세서.md */

/* 로그인한 사람 (서버의 세션 정보) */
export type User = {
    id: number
    username: string
    nickname: string        // 닉네임이 없으면 아이디
    role: string            // user / admin
    sidoName: string | null         // 저장한 지역 (가입 때 고르지 않았으면 null)
    sigunguName: string | null
}

/* 서버가 보낸 오류 (field: 어느 입력칸 문제인지, 없을 수도 있음) */
export class ApiError extends Error {
    field?: string
    status: number
    constructor(message: string, status: number, field?: string) {
        super(message)
        this.status = status
        this.field = field
    }
}

/* 공통: JSON 보내고 받기 (실패하면 ApiError) · api/account.ts 도 같이 씀 */
export async function send<T>(path: string, method = "GET", body?: unknown): Promise<T> {
    let res: Response
    try {
        /* 사진이 있는 양식(FormData)은 그대로 보냄 (브라우저가 형식을 정함), 나머지는 JSON */
        const isForm = body instanceof FormData
        res = await fetch(baseUrl(path), {
            method,
            headers: body === undefined || isForm ? undefined : { "Content-Type": "application/json" },
            body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
        })
    } catch {
        throw new ApiError("서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요", 0)
    }
    const text = await res.text()
    let data
    try {
        data = text ? JSON.parse(text) : null
    } catch {
        // API 서버가 꺼져 있으면 Vite가 JSON이 아닌 오류를 보냄
        throw new ApiError("서버에 연결하지 못했어요. API 서버(server 폴더 npm run dev)가 켜져 있는지 확인해 주세요", res.status)
    }
    if (!res.ok) throw new ApiError(data?.message ?? "요청을 처리하지 못했어요", res.status, data?.field)
    return data as T
}

/* 회원가입에 보내는 값 */
export type SignupForm = {
    username: string
    password: string
    email: string
    sidoCode?: string
    sidoName?: string
    sigunguCode?: string
    sigunguName?: string
    agreeTerms: boolean
    agreePrivacy: boolean
    agreeLocation: boolean
}

export const signup = (form: SignupForm) => send<{ ok: true }>("/api/signup", "POST", form)
export const login = (username: string, password: string) => send<User>("/api/login", "POST", { username, password })
export const logout = () => send<{ ok: true }>("/api/logout", "POST")
export const getMe = () => send<User | null>("/api/me")

/* 중복확인 */
export const checkId = (username: string) => send<{ exists: boolean }>(`/api/check-id?username=${encodeURIComponent(username)}`)
export const checkEmail = (email: string) => send<{ exists: boolean }>(`/api/check-email?email=${encodeURIComponent(email)}`)
