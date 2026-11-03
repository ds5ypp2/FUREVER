import { Link } from "react-router"
import "./css/componeent/Home.css"

/* 추천 동물 예시 1개 (추후 공고 데이터로 목록을 만들 예정) */
const recommend = {
    species: "강아지",
    dday: 2,
    breed: "[품종]",
    info: "[나이]살 · [성별]",
    shelter: "[보호소명] · [시군구]",
}

/* 실종 정보 예시 1개 (추후 실종 데이터로 목록을 만들 예정) */
const lost = {
    species: "강아지",
    title: "[품종] · [털색]",
    info: "[실종 위치 시군구] · [실종일]",
}

const speciesList = [
    { name: "강아지", icon: "/img/icons/paw-dog.svg", color: "pink", desc: "사람을 잘 따르고 산책이 필요해요" },
    { name: "고양이", icon: "/img/icons/paw-cat.svg", color: "green", desc: "독립적이고 실내 생활에 잘 맞아요" },
    { name: "기타", icon: "/img/icons/paw-etc.svg", color: "gray", desc: "토끼, 기니피그 등 소동물" },
]

function Home() {
    return (
        <div className="Home">
            <main>
                <section className="Home-hero">
                    <div className="Home-hero-text">
                        <p>유기견·유기묘</p>
                        <h1>사랑스러운 <br/> 가족을 기다려요 <img src="/img/icons/heart-title.svg" alt="" /></h1>
                        {/* TODO: "지금 [N]마리가 가족을 기다리고 있어요." 문구는 공고 데이터 연결 후 추가 */}
                        <p>전국 보호소의 아이들을 한곳에서 찾고, <br/> 입양 후 궁금한 건 AI에게 물어보세요.</p>
                        <Link to="/animal">
                            <img src="/img/icons/heart-button.svg" alt="" />
                            동물 찾아보기
                        </Link>
                    </div>
                    {/* 사진 자리: 강아지와 고양이가 함께 있는 대표 사진 */}
                    <div className="Home-hero-photo">
                        <p>[대표 사진 · 강아지와 고양이]</p>
                    </div>
                </section>
                <div className="Home-login">
                    <h2>로그인</h2>
                    <label>
                        <p>아이디</p>
                        <input type="text" placeholder="아이디" />
                    </label>
                    <label>
                        <p>비밀번호</p>
                        <input type="password" placeholder="비밀번호" />
                    </label>
                    <button>로그인</button>
                    {/* TODO: 추후 "아이디·비밀번호 찾기 | 회원가입" 두 개로 변경 예정 */}
                    <p className="Home-login-links">
                        <Link to="/find">아이디 찾기</Link>
                        <span>|</span>
                        <Link to="/find?tab=pw">비밀번호 찾기</Link>
                        <span>|</span>
                        <Link to="/login?tab=signup">회원가입</Link>
                    </p>
                    <p className="Home-login-note">로그인하면 내 반려동물 건강 요약과 근처 병원 정보를 바로 볼 수 있어요.</p>
                </div>
            </main>

            <section className="Home-section">
                <div className="Home-section-head">
                    <div>
                        <h2>이런 아이는 어때요?</h2>
                        <p>선호한 동물을 바탕으로 추천해요 · 선호 기록이 없으면 공고 마감이 가까운 순서예요</p>
                    </div>
                    <Link to="/animal">전체 보기</Link>
                </div>
                <div className="Home-recommend">
                    <article className="Home-recommend-card">
                        {/* 사진 자리: 보호소 공고의 동물 사진 */}
                        <div className="Home-recommend-photo">
                            <p>[동물 사진]</p>
                            <span className="Home-recommend-species">{recommend.species}</span>
                            <button className="Home-recommend-like" aria-label="찜하기">
                                <img src="/img/icons/heart-outline.svg" alt="" />
                            </button>
                            {/* 마감 3일 이하는 분홍색으로 강조 */}
                            <span className={recommend.dday <= 3 ? "Home-recommend-dday urgent" : "Home-recommend-dday"}>
                                마감 D-{recommend.dday}
                            </span>
                        </div>
                        <div className="Home-recommend-body">
                            <p><strong>{recommend.breed}</strong> {recommend.info}</p>
                            <p>{recommend.shelter}</p>
                            <span>아직 입양되지 않았어요</span>
                        </div>
                    </article>
                </div>
            </section>

            <section className="Home-section">
                <div className="Home-section-head">
                    <div>
                        <h2>종별 바로가기</h2>
                        <p>원하는 종류의 동물을 쉽게 찾아볼 수 있어요</p>
                    </div>
                </div>
                <div className="Home-species">
                    {speciesList.map((species) => (
                        <Link to="/animal" className="Home-species-card" key={species.name}>
                            <div className={`Home-species-icon ${species.color}`}>
                                <img src={species.icon} alt="" />
                            </div>
                            <div className="Home-species-text">
                                <h3>{species.name} <span>[N]마리</span></h3>
                                <p>{species.desc}</p>
                                <strong>{species.name} 보러 가기 →</strong>
                            </div>
                        </Link>
                    ))}
                </div>
            </section>

            <section className="Home-section">
                <div className="Home-section-head">
                    <div>
                        <h2>최근 실종정보</h2>
                        <p>비슷한 아이를 보셨다면 연락해 주세요</p>
                    </div>
                    <Link to="/lost">실종정보 더 보기</Link>
                </div>
                <div className="Home-lost">
                    <article className="Home-lost-card">
                        {/* 사진 자리: 실종 신고된 동물 사진 */}
                        <div className="Home-lost-photo">
                            <p>[실종 사진]</p>
                        </div>
                        <div className="Home-lost-text">
                            <span>실종 · {lost.species}</span>
                            <strong>{lost.title}</strong>
                            <p>{lost.info}</p>
                        </div>
                    </article>
                </div>
            </section>
        </div>
    )
}

export default Home
