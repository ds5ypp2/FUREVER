import { useEffect, useRef, useState, type FormEvent } from "react"
import { Link, useNavigate, useSearchParams } from "react-router"
import DataState from "../../components/DataState"
import { ApiError } from "../../api/auth"
import { askAi, deleteChat, getChat, getChats, type AiChatSummary, type AiMessage } from "../../api/ai"
import { getPets, type Pet } from "../../api/pets"
import { useAuth } from "../../context/authContext"
import { petAge, sexText } from "../../utils/pet"
import "../../css/Pages/ai/Ai.css"

/* 페이지 탭 (?tab=키, 없으면 대화창) */
const tabs = [
    { key: "chat", name: "대화창", to: "/ai" },
    { key: "history", name: "대화기록", to: "/ai?tab=history" },
    { key: "adopt", name: "입양 전", to: "/ai?tab=adopt" },
]

const guideSteps = [
    { title: "동물 찾기", desc: "마음에 드는 아이의 공고번호를 확인해요" },
    { title: "보호소 문의", desc: "전화로 입양 가능 여부를 확인해요" },
    { title: "방문·상담", desc: "보호소에서 아이를 만나고 상담해요" },
    { title: "입양 완료", desc: "계약 후 동물등록을 해요" },
]

const checklist = [
    "가족 모두 입양에 동의했어요",
    "하루 산책·돌봄 시간이 있어요",
    "월 양육비를 계산해 봤어요",
    "주거지에서 반려동물을 키울 수 있어요",
    "가까운 동물병원을 알아 뒀어요",
]

/* 대화가 없을 때 눌러 보는 예시 질문 */
const sampleQuestions = ["입양 첫날 준비물이 뭐예요?", "사료를 잘 안 먹어요", "예방접종은 언제 해야 하나요?"]

/* 날짜 글자: 오늘이면 시각, 아니면 월.일 */
function whenText(updatedAt: string) {
    const [date, time] = updatedAt.split(" ")
    const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)
    return date === today ? `오늘 ${time?.slice(0, 5) ?? ""}` : date.slice(5).replace("-", ".")
}

function Ai() {
    const [searchParams] = useSearchParams()
    const tab = searchParams.get("tab") ?? "chat"
    /* 체크리스트 체크 상태 (화면에서만 유지) */
    const [checked, setChecked] = useState<boolean[]>(checklist.map(() => false))

    const toggleCheck = (index: number) => {
        setChecked(checked.map((value, i) => (i === index ? !value : value)))
    }

    /* 입양가이드 + 입양 전 체크리스트 (입양 전 탭) */
    const guideBox = (
        <div className="Ai-guide">
            <h2>입양가이드</h2>
            <ol>
                {guideSteps.map((step, index) => (
                    <li key={step.title}>
                        <span>{index + 1}</span>
                        <p><strong>{step.title}</strong>{step.desc}</p>
                    </li>
                ))}
            </ol>
            <p className="Ai-guide-note">자세한 절차는 보호소마다 달라요 · 보호소에 꼭 문의해 주세요</p>
        </div>
    )

    const checklistBox = (
        <div className="Ai-checklist">
            <h2>입양 전 체크리스트</h2>
            {checklist.map((item, index) => (
                <label key={item}>
                    <input type="checkbox" checked={checked[index]} onChange={() => toggleCheck(index)} />
                    <span className="Ai-checklist-box">
                        <img src="/img/icons/ai/check.svg" alt="" />
                    </span>
                    {item}
                </label>
            ))}
        </div>
    )

    return (
        <div className="Ai">
            {/* ===== 제목 (왼쪽) + 페이지 탭 (오른쪽) — 시설찾기 · 실종과 같은 자리 (사용자 결정 2026-11-05) ===== */}
            <div className="Ai-head">
                <div>
                    <h1>AI상담</h1>
                    <p>반려동물에 대해 궁금한 점을 AI에게 물어보세요</p>
                </div>
                {/* 원본은 왼쪽 세로 메뉴이지만 사이트 공통 탭 모양으로 통일 */}
                <nav className="Ai-tabs">
                    {tabs.map((item) => (
                        <Link to={item.to} key={item.key} className={tab === item.key ? "active" : ""}>
                            {item.name}
                        </Link>
                    ))}
                </nav>
            </div>

            {/* ===== 대화창 탭 (주소의 ?chat=번호 이면 그 대화, ?q=질문 이면 바로 물어봄) ===== */}
            {tab === "chat" && <AiChat key={searchParams.get("chat") ?? "new"} />}

            {/* ===== 대화기록 탭 ===== */}
            {tab === "history" && (
                <div className="Ai-history-page"><AiHistory /></div>
            )}

            {/* ===== 입양 전 탭 ===== */}
            {tab === "adopt" && (
                <div className="Ai-adopt">
                    {guideBox}
                    {checklistBox}
                </div>
            )}
        </div>
    )
}

/* ===== 대화창 (로그인 필요 — 사용자 결정 2026-11-06) ===== */
function AiChat() {
    const { user, loading } = useAuth()
    const navigate = useNavigate()
    const [searchParams] = useSearchParams()
    const openId = Number(searchParams.get("chat")) || null           // 불러올 대화 번호
    const firstQuestion = searchParams.get("q") ?? ""                  // 헤더 AI 검색창에서 보낸 질문

    const [chatId, setChatId] = useState<number | null>(openId)
    const [messages, setMessages] = useState<AiMessage[]>([])
    const [loadingChat, setLoadingChat] = useState(Boolean(openId))
    const [input, setInput] = useState("")
    const [sending, setSending] = useState(false)
    const [error, setError] = useState("")
    /* 상담할 반려동물 (새 대화에서만 고름 — 대화를 시작하면 그 아이로 고정) */
    const [pets, setPets] = useState<Pet[]>([])
    const [petId, setPetId] = useState<number | null>(null)
    const listRef = useRef<HTMLDivElement>(null)
    const abortRef = useRef<AbortController | null>(null)
    const askedRef = useRef(false)

    const userId = user?.id
    /* 내 반려동물 목록 — 처음 선택은 "반려동물 정보 없이" (헤더 검색으로 바로 물어보면 고를 틈이 없어서, 사용자 결정 2026-11-06) */
    useEffect(() => {
        if (userId === undefined) return
        getPets().then(setPets).catch(() => setPets([]))
    }, [userId])

    /* 저장된 대화 불러오기 */
    useEffect(() => {
        if (!openId || userId === undefined) return
        getChat(openId)
            .then((chat) => {
                setMessages(chat.messages)
                setPetId(chat.petId)
            })
            .catch(() => setError("대화를 불러오지 못했어요"))
            .finally(() => setLoadingChat(false))
    }, [openId, userId])

    /* 화면을 떠나면 받던 답은 중단 */
    useEffect(() => () => abortRef.current?.abort(), [])

    /* 새 메시지가 생기면 맨 아래로 */
    useEffect(() => {
        listRef.current?.scrollTo({ top: listRef.current.scrollHeight })
    }, [messages])

    const ask = async (question: string) => {
        const message = question.trim()
        if (!message || sending) return
        setError("")
        setInput("")
        setSending(true)
        const before = messages
        const wasNew = chatId === null
        /* 질문 + 비어 있는 답 자리를 먼저 보여 주고, 답이 오는 대로 채움 */
        setMessages([...before, { role: "user", text: message }, { role: "assistant", text: "" }])
        const controller = new AbortController()
        abortRef.current = controller
        try {
            const result = await askAi({ chatId, petId, message }, {
                onStart: (id) => setChatId(id),
                onText: (text) => setMessages((current) => [...current.slice(0, -1), { role: "assistant", text }]),
            }, controller.signal)
            setMessages((current) => [...current.slice(0, -1), { role: "assistant", text: result.text, hospital: result.hospital }])
            /* 새 대화였으면 주소에 대화 번호를 남김 (새로고침해도 이어짐) */
            if (wasNew) navigate(`/ai?chat=${result.chatId}`, { replace: true })
        } catch (err) {
            if (controller.signal.aborted) return
            /* 실패하면 질문을 입력칸으로 되돌림 (서버도 저장한 질문을 지움) */
            setMessages(before)
            setInput(message)
            if (wasNew) setChatId(null)
            setError(err instanceof ApiError ? err.message : "AI가 답하지 못했어요")
        } finally {
            setSending(false)
        }
    }

    /* 헤더 AI 검색창에서 온 질문은 한 번만 바로 물어봄 */
    useEffect(() => {
        if (!firstQuestion || askedRef.current || !user || openId) return
        askedRef.current = true
        navigate("/ai", { replace: true })              // 주소에서 ?q= 를 지움 (새로고침해도 다시 묻지 않게)
        ask(firstQuestion)
    }, [firstQuestion, user]) // eslint-disable-line react-hooks/exhaustive-deps -- 처음 한 번만

    const submit = (e: FormEvent) => {
        e.preventDefault()
        ask(input)
    }

    const startNew = () => {
        abortRef.current?.abort()
        navigate("/ai")
    }

    const pet = pets.find((item) => item.id === petId) ?? null
    const started = messages.length > 0
    const region = [user?.sidoName, user?.sigunguName].filter(Boolean).join(" ")

    /* 로그인 안 했을 때 */
    if (!loading && !user) {
        return (
            <div className="Ai-main">
                <section className="Ai-chat">
                    <div className="Ai-chat-login">
                        <p>AI상담은 로그인 후 이용할 수 있어요. 대화는 저장되고, 내 반려동물 정보로 더 알맞게 답해 드려요.</p>
                        <Link to={`/sign?next=${encodeURIComponent("/ai" + (firstQuestion ? `?q=${encodeURIComponent(firstQuestion)}` : ""))}`}>로그인하기</Link>
                    </div>
                </section>
            </div>
        )
    }

    return (
        <div className="Ai-main">
            {/* 새 대화 (지금 대화는 대화기록에 저장돼 있음) */}
            <div className="Ai-main-head">
                <button type="button" className="Ai-new-button" onClick={startNew} disabled={!started && !chatId}>+ 새 대화</button>
            </div>

            <section className="Ai-chat">
                <div className="Ai-chat-head">
                    {/* 상담할 반려동물: 대화를 시작하기 전에만 고름 */}
                    {pets.length === 0 ? (
                        <p className="Ai-chat-pet">
                            <span><img src="/img/icons/ai/paw.svg" alt="" /></span>
                            <Link to="/mypage">반려동물을 등록하면 그 아이 정보로 답해 드려요</Link>
                        </p>
                    ) : started ? (
                        <p className="Ai-chat-pet">
                            <span><img src="/img/icons/ai/paw.svg" alt="" /></span>
                            {pet ? `${pet.name} · ${[pet.species, petAge(pet.birthDate), sexText(pet.sex)].filter(Boolean).join(" · ")} 정보로 상담 중` : "반려동물 정보 없이 상담 중"}
                        </p>
                    ) : (
                        <label className="Ai-chat-pet">
                            <span><img src="/img/icons/ai/paw.svg" alt="" /></span>
                            <select value={petId ?? ""} onChange={(e) => setPetId(e.target.value ? Number(e.target.value) : null)} aria-label="상담할 반려동물">
                                <option value="">반려동물 정보 없이</option>
                                {pets.map((item) => <option key={item.id} value={item.id}>{item.name} 정보로 상담</option>)}
                            </select>
                        </label>
                    )}
                </div>

                <div className="Ai-chat-messages" ref={listRef}>
                    {loadingChat ? (
                        <DataState type="loading" message="대화를 불러오고 있어요…" />
                    ) : !started ? (
                        /* 처음: 예시 질문 */
                        <div className="Ai-chat-empty">
                            <p>{pet ? `${pet.name}에 대해 궁금한 점을 물어보세요` : "반려동물에 대해 궁금한 점을 물어보세요"}</p>
                            <div>
                                {sampleQuestions.map((question) => (
                                    <button type="button" key={question} onClick={() => ask(question)}>{question}</button>
                                ))}
                            </div>
                        </div>
                    ) : (
                        messages.map((message, index) => (
                            message.role === "user" ? (
                                <p className="Ai-chat-user" key={index}>{message.text}</p>
                            ) : (
                                <div className="Ai-chat-ai" key={index}>
                                    {/* 답을 기다리는 동안 */}
                                    <p>{message.text || <span className="Ai-chat-typing">답을 생각하고 있어요…</span>}</p>
                                    {/* 진료가 필요한 답변에는 근처 병원 바로가기 카드 */}
                                    {message.hospital && (
                                        <Link to="/hospital" className="Ai-chat-hospital">
                                            <span><img src="/img/icons/ai/hospital.svg" alt="" /></span>
                                            <div>
                                                <strong>근처 동물병원 보기</strong>
                                                <p>병원찾기{region ? ` · ${region} 기준` : ""}</p>
                                            </div>
                                            <em>→</em>
                                        </Link>
                                    )}
                                </div>
                            )
                        ))
                    )}
                </div>

                {error && <p className="Ai-chat-error">{error}</p>}
                <p className="Ai-chat-notice">AI 답변은 참고용이에요. 수의사 진료를 대체하지 않아요.</p>

                <form className="Ai-chat-input" onSubmit={submit}>
                    <input
                        type="text"
                        maxLength={1000}
                        placeholder={started ? "궁금한 점을 이어서 물어보세요" : "궁금한 점을 물어보세요"}
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        disabled={sending || loadingChat}
                    />
                    <button type="submit" aria-label="보내기" disabled={sending || !input.trim()}>
                        <img src="/img/icons/ai/send.svg" alt="" />
                    </button>
                </form>
            </section>
        </div>
    )
}

/* ===== 대화기록 (최근 대화부터 · 제목을 누르면 대화창에서 이어서) ===== */
function AiHistory() {
    const { user, loading } = useAuth()
    const navigate = useNavigate()
    const [chats, setChats] = useState<AiChatSummary[] | null>(null)
    const [error, setError] = useState(false)

    const userId = user?.id
    useEffect(() => {
        if (userId === undefined) return
        getChats().then(setChats).catch(() => setError(true))
    }, [userId])

    const remove = async (chat: AiChatSummary) => {
        if (!confirm(`"${chat.title}" 대화를 삭제할까요?`)) return
        try {
            await deleteChat(chat.id)
            setChats((list) => list?.filter((item) => item.id !== chat.id) ?? list)
        } catch (err) {
            alert(err instanceof ApiError ? err.message : "삭제하지 못했어요")
        }
    }

    return (
        <div className="Ai-history">
            <div className="Ai-history-head">
                <h2>대화기록</h2>
                <button type="button" onClick={() => navigate("/ai")}>+ 새 대화</button>
            </div>
            {!loading && !user ? (
                <p className="Ai-history-empty">로그인하면 AI와 나눈 대화가 여기에 저장돼요 · <Link to={`/sign?next=${encodeURIComponent("/ai?tab=history")}`}>로그인하기</Link></p>
            ) : error ? (
                <DataState type="error" />
            ) : !chats ? (
                <DataState type="loading" />
            ) : chats.length === 0 ? (
                <p className="Ai-history-empty">아직 저장된 대화가 없어요. 대화창에서 물어보세요</p>
            ) : (
                chats.map((chat) => (
                    <div className="Ai-history-item" key={chat.id}>
                        <div>
                            {/* 제목을 누르면 그 대화를 대화창에서 이어서 */}
                            <Link to={`/ai?chat=${chat.id}`}><strong>{chat.title}</strong></Link>
                            <span>{whenText(chat.updatedAt)}</span>
                        </div>
                        <button type="button" aria-label="대화 삭제" onClick={() => remove(chat)}>
                            <img src="/img/icons/ai/trash.svg" alt="" />
                        </button>
                    </div>
                ))
            )}
        </div>
    )
}

export default Ai
