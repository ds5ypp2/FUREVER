import { Link } from "react-router"
import { baseUrl } from "../utils/baseUrl"
import "../css/Pages/NotFound.css"

/* 없는 주소 (404) — 사용자 디자인 "23. 404 페이지" (2026-11-06)
   App.tsx 의 <Route path="*"> 에 연결 · 헤더의 로그인 버튼은 시안에만 있고 넣지 않음 (사용자 결정)
   병원 바로가기 문구는 24시 정보를 지운 결정에 맞춰 "가까운 동물병원을 찾아요" (사용자 결정) */

/* 이런 곳은 어때요? (바로가기 4곳) */
const shortcuts = [
    { to: "/animal", title: "동물찾기", desc: "전국 보호소의 아이들을 찾아요", icon: baseUrl("/img/icons/heart-outline.svg"), color: "pink" },
    { to: "/shelter", title: "보호소 찾기", desc: "가까운 보호소를 찾아요", icon: baseUrl("/img/icons/facility/house.svg"), color: "pink" },
    { to: "/hospital", title: "병원 찾기", desc: "가까운 동물병원을 찾아요", icon: baseUrl("/img/icons/facility/plus.svg"), color: "green" },
    { to: "/ai", title: "AI 상담", desc: "입양 후 궁금한 걸 물어봐요", icon: "sparkle", color: "green" },
]

/* 작은 그림 (글자색을 따라가는 선 아이콘) */
const HouseIcon = () => (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z" />
    </svg>
)
const InfoIcon = () => (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" /><path d="M12 7.5v5.5M12 16.5v.01" />
    </svg>
)
const SparkleIcon = () => (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3c.6 4.6 2.4 6.4 7 7-4.6.6-6.4 2.4-7 7-.6-4.6-2.4-6.4-7-7 4.6-.6 6.4-2.4 7-7z" />
    </svg>
)

function NotFound() {
    return (
        <div className="NotFound">
            {/* ===== 분홍 큰 상자: 안내 (왼쪽) + 404 그림 (오른쪽) ===== */}
            <section className="NotFound-hero">
                <div className="NotFound-text">
                    <span className="NotFound-chip">404 · 페이지를 찾을 수 없어요</span>
                    <h1>앗, 길을 잃었어요</h1>
                    <p>주소가 잘못 입력되었거나, 페이지가 옮겨졌어요.<br />입력한 주소를 한 번 더 확인해 주세요.</p>
                    <p className="NotFound-notice">
                        <InfoIcon />
                        <span>동물 공고 페이지를 찾으셨나요? 공고 기간이 끝나면 페이지가 내려갈 수 있어요.<br />비슷한 아이를 동물찾기에서 찾아보세요.</span>
                    </p>
                    <div className="NotFound-buttons">
                        <Link to="/" className="NotFound-home"><HouseIcon />메인으로 가기</Link>
                        <Link to="/animal" className="NotFound-animal"><img src={baseUrl("/img/icons/heart-title.svg")} alt="" />동물찾기로 가기</Link>
                    </div>
                </div>

                {/* 404 그림: 아치 안에 4 · 발바닥 · 4 + 발자국 */}
                <div className="NotFound-art" aria-hidden="true">
                    <div className="NotFound-number">
                        <b>4</b>
                        <span><img src={baseUrl("/img/icons/paw-dog.svg")} alt="" /></span>
                        <b>4</b>
                    </div>
                    <div className="NotFound-steps">
                        <img src={baseUrl("/img/icons/paw-dog.svg")} alt="" />
                        <img src={baseUrl("/img/icons/paw-dog.svg")} alt="" />
                        <img src={baseUrl("/img/icons/paw-dog.svg")} alt="" />
                    </div>
                </div>
            </section>

            {/* ===== 이런 곳은 어때요? ===== */}
            <section className="NotFound-more">
                <h2>이런 곳은 어때요?</h2>
                <div className="NotFound-cards">
                    {shortcuts.map((item) => (
                        <Link to={item.to} className="NotFound-card" key={item.to}>
                            <span className={`NotFound-card-icon ${item.color}`}>
                                {item.icon === "sparkle" ? <SparkleIcon /> : <img src={item.icon} alt="" />}
                            </span>
                            <div>
                                <strong>{item.title}</strong>
                                <p>{item.desc}</p>
                            </div>
                        </Link>
                    ))}
                </div>
            </section>
        </div>
    )
}

export default NotFound
