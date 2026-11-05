import { useState } from "react"
import { Link, useSearchParams } from "react-router"
import "../../css/Pages/ai/Ai.css"

/* 페이지 탭 (?tab=키, 없으면 대화창) */
const tabs = [
    { key: "chat", name: "대화창", to: "/ai" },
    { key: "history", name: "대화기록", to: "/ai?tab=history" },
    { key: "adopt", name: "입양 전", to: "/ai?tab=adopt" },
]

/* 대화기록 예시 1개 (제목 + 날짜, 추후 저장된 대화로 목록을 만들 예정) */
const history = [
    { title: "사료를 잘 안 먹어요", date: "오늘" },
]

/* 대화 예시 (한 대화의 메시지들, 추후 AI 답변으로 채울 예정) */
const messages = [
    { role: "user", text: "강아지가 사료를 잘 안 먹어요" },
    { role: "ai", text: "[이름]는 입양한 지 [N]일 됐으니 아직 적응 중일 수 있어요. 사료를 바꿨다면 기존 사료와 1주일 정도 섞어 주세요. 간식은 잠시 줄이는 게 좋아요." },
    { role: "user", text: "어제부터 토도 두 번 했어요" },
    { role: "ai", text: "식욕이 없으면서 구토가 반복되면 진료가 필요해요. 오늘 가까운 동물병원에 가 보시는 걸 권해요.", hospital: true },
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

function Ai() {
    const [searchParams] = useSearchParams()
    const tab = searchParams.get("tab") ?? "chat"
    /* 체크리스트 체크 상태 (화면에서만 유지) */
    const [checked, setChecked] = useState<boolean[]>(checklist.map(() => false))

    const toggleCheck = (index: number) => {
        setChecked(checked.map((value, i) => (i === index ? !value : value)))
    }

    /* 대화기록 목록 (대화기록 탭) */
    const historyBox = (
        <div className="Ai-history">
            <div className="Ai-history-head">
                <h2>대화기록</h2>
                {/* TODO: 새 대화 시작은 AI API 연결 후 */}
                <button>+ 새 대화</button>
            </div>
            {/* TODO: 대화기록 저장은 로그인 기능(백엔드) 생성 후 */}
            {/* 지금 보고 있는 대화는 active (분홍 배경) */}
            {history.map((item, index) => (
                <div className={index === 0 ? "Ai-history-item active" : "Ai-history-item"} key={item.title}>
                    <div>
                        {/* 제목을 누르면 대화창 탭으로 이동 */}
                        {/* TODO: 저장된 대화 불러오기는 대화기록 저장 기능(백엔드) 생성 후 */}
                        <Link to="/ai"><strong>{item.title}</strong></Link>
                        <span>{item.date}</span>
                    </div>
                    {/* TODO: 대화 삭제는 대화기록 저장 기능 생성 후 */}
                    <button aria-label="대화 삭제">
                        <img src="/img/icons/ai/trash.svg" alt="" />
                    </button>
                </div>
            ))}
        </div>
    )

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

            {/* ===== 대화창 탭 ===== */}
            {tab === "chat" && (
                <div className="Ai-main">
                    {/* 대화기록 · 입양가이드는 각자 탭으로 옮기고 대화창만 넓게 보여줌 */}
                    <div className="Ai-main-head">
                        {/* TODO: 새 대화 시작은 AI API 연결 후 */}
                        <button type="button" className="Ai-new-button">+ 새 대화</button>
                    </div>

                    <section className="Ai-chat">
                        <div className="Ai-chat-head">
                            {/* (제목 "AI상담"은 페이지 위로 올림 — 여기는 내 반려동물 정보만) */}
                            {/* TODO: 로그인 후 내 반려동물 정보로 표시 */}
                            <p className="Ai-chat-pet">
                                <span><img src="/img/icons/ai/paw.svg" alt="" /></span>
                                [이름] · [품종] · [나이]살 정보
                            </p>
                        </div>

                        {/* TODO: AI API 연결은 추후 */}
                        <div className="Ai-chat-messages">
                            {messages.map((message, index) => (
                                message.role === "user" ? (
                                    <p className="Ai-chat-user" key={index}>{message.text}</p>
                                ) : (
                                    <div className="Ai-chat-ai" key={index}>
                                        <p>{message.text}</p>
                                        {/* 진료가 필요한 답변에는 근처 병원 바로가기 카드 표시 */}
                                        {message.hospital && (
                                            <Link to="/hospital" className="Ai-chat-hospital">
                                                <span><img src="/img/icons/ai/hospital.svg" alt="" /></span>
                                                <div>
                                                    <strong>지금 진료 중인 근처 병원 보기</strong>
                                                    {/* TODO: 저장한 지역 기준 병원 수는 병원 데이터 연결 후 */}
                                                    <p>병원찾기 · [저장한 지역] 기준 [N]곳</p>
                                                </div>
                                                <em>→</em>
                                            </Link>
                                        )}
                                    </div>
                                )
                            ))}
                        </div>

                        <p className="Ai-chat-notice">AI 답변은 참고용이에요. 수의사 진료를 대체하지 않아요.</p>

                        <form className="Ai-chat-input" onSubmit={(e) => e.preventDefault()}>
                            {/* TODO: 헤더 AI 검색창에서 보낸 질문을 받아 입력 */}
                            <input type="text" placeholder="궁금한 점을 이어서 물어보세요" />
                            {/* TODO: 보내기는 AI API 연결 후 */}
                            <button type="submit" aria-label="보내기">
                                <img src="/img/icons/ai/send.svg" alt="" />
                            </button>
                        </form>
                    </section>
                </div>
            )}

            {/* ===== 대화기록 탭 ===== */}
            {tab === "history" && (
                <div className="Ai-history-page">{historyBox}</div>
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

export default Ai
