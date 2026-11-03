import { useState } from "react"
import { Link, useSearchParams } from "react-router"
import "../../css/Pages/mypage/Mypage.css"

/* 페이지 탭 (?tab=like 이면 선호, 없으면 반려동물) - 왼쪽 메뉴에 들어감 */
const tabs = [
    { key: "pet", name: "반려동물", to: "/mypage" },
    { key: "like", name: "선호", to: "/mypage?tab=like" },
]

/* 반려동물 예시 1마리 (추후 내 반려동물 데이터로 목록을 만들 예정) */
const pet = {
    name: "[이름]",
    info: "[품종] · [나이]살 · [성별] · 입양일 [YYYY.MM.DD]",
    summary: "체중은 최근 3개월 동안 안정적이에요. 다음 종합백신 접종이 [N]일 남았어요. 지난 진료에서 피부 관련 메모가 있어 2주 뒤 다시 확인해 보세요.",
}

/* 반려동물 현재상태 (시안의 3개만 사용, "실종 중" 추가는 보류) */
const statusList = [
    { key: "plan", name: "입양 예정 · 입양까지 D-[N]" },
    { key: "together", name: "함께하는 중" },
    { key: "death", name: "사망" },
]

/* 기록 칩 */
const recordList = ["접종", "병원 방문", "체중", "메모"]

/* 접종 기록 예시 1줄 (추후 기록 데이터로 표를 만들 예정) */
const record = {
    date: "[YYYY.MM.DD]",
    name: "[종합백신 5차]",
    hospital: "[병원명]",
    dday: "[N]",
}

/* 실종 정보 예시 1개 (Home의 실종 카드와 같은 모양) */
const lost = {
    species: "강아지",
    title: "[품종] · [털색]",
    info: "[실종 위치 시군구] · [실종일]",
}

/* 선호 칩 */
const likeList = ["선호동물", "병원", "보호소"]

/* 선호 동물 예시 1개 (Home의 추천 카드와 같은 모양) */
const likeAnimal = {
    species: "강아지",
    dday: 2,
    breed: "[품종]",
    info: "[나이]살 · [성별]",
    shelter: "[보호소명] · [시군구]",
}

function Mypage() {
    /* TODO: 로그인 상태 관리는 백엔드 서버 생성 후 작성 (비로그인 시 로그인 페이지로 이동) */
    const [searchParams] = useSearchParams()
    const tab = searchParams.get("tab") === "like" ? "like" : "pet"

    /* 화면 선택용 상태 (데이터 연결 전) */
    const [status, setStatus] = useState("together")
    const [recordTab, setRecordTab] = useState("접종")
    const [likeTab, setLikeTab] = useState("선호동물")

    return (
        <div className="Mypage">
            {/* ===== 왼쪽 메뉴 ===== */}
            <aside className="Mypage-side">
                <div className="Mypage-profile">
                    <span className="Mypage-profile-icon">
                        <img src="/img/icons/mypage/profile-paw.svg" alt="" />
                    </span>
                    {/* TODO: 닉네임·지역은 로그인 기능(백엔드) 생성 후 연결 */}
                    <b>[닉네임]님</b>
                    <span>[저장한 지역 시군구]</span>
                </div>
                <nav className="Mypage-menu">
                    {/* TODO: 로그인 기능(백엔드) 생성 후 작성 */}
                    <button type="button">지역찾기</button>
                    {/* TODO: 로그인 기능(백엔드) 생성 후 작성 */}
                    <button type="button">회원정보수정</button>
                    {/* TODO: 로그인 기능(백엔드) 생성 후 작성 */}
                    <button type="button" className="Mypage-menu-leave">회원탈퇴</button>
                    {/* 반려동물·선호는 페이지 탭 역할 */}
                    {tabs.map((item) => (
                        <Link to={item.to} key={item.key} className={tab === item.key ? "active" : ""}>
                            {item.name}
                        </Link>
                    ))}
                </nav>
                {/* TODO: 로그인 기능(백엔드) 생성 후 작성 */}
                <button type="button" className="Mypage-logout">로그아웃</button>
            </aside>

            <div className="Mypage-content">
                {tab === "pet" ? (
                    <>
                        {/* ===== 반려동물 ===== */}
                        <section className="Mypage-box Mypage-pet">
                            <div className="Mypage-pet-head">
                                <h1>반려동물</h1>
                                {/* TODO: 반려동물 추가 기능은 로그인 기능(백엔드) 생성 후 작성 */}
                                <button type="button" className="Mypage-line-button">+ 반려동물 추가</button>
                            </div>

                            <div className="Mypage-pet-card">
                                {/* 사진 자리: 내 반려동물 사진 */}
                                <div className="Mypage-pet-photo">
                                    <p>[반려동물 사진]</p>
                                </div>
                                <div className="Mypage-pet-info">
                                    <div className="Mypage-pet-name">
                                        <strong>{pet.name}</strong>
                                        <p>{pet.info}</p>
                                    </div>
                                    <div className="Mypage-pet-status">
                                        <p>현재상태</p>
                                        {/* TODO: 현재상태 저장은 백엔드 생성 후 작성 */}
                                        <div role="radiogroup">
                                            {statusList.map((item) => (
                                                <button
                                                    type="button"
                                                    role="radio"
                                                    aria-checked={status === item.key}
                                                    key={item.key}
                                                    className={status === item.key ? `${item.key} active` : item.key}
                                                    onClick={() => setStatus(item.key)}
                                                >
                                                    {item.name}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                                <div className="Mypage-pet-ai">
                                    <b><img src="/img/icons/mypage/sparkle.svg" alt="" />AI 건강상태 요약</b>
                                    {/* TODO: AI 요약은 기록 데이터 연결 후 생성 */}
                                    <p>{pet.summary}</p>
                                    <span>기록란을 바탕으로 만든 요약이에요 · 수의사 진료를 대체하지 않아요</span>
                                    <Link to="/ai">AI에게 더 묻기 →</Link>
                                </div>
                            </div>

                            <div className="Mypage-record">
                                <div className="Mypage-record-head">
                                    <div className="Mypage-chips" role="tablist">
                                        {recordList.map((item) => (
                                            <button
                                                type="button"
                                                role="tab"
                                                aria-selected={recordTab === item}
                                                key={item}
                                                className={recordTab === item ? "active" : ""}
                                                onClick={() => setRecordTab(item)}
                                            >
                                                {item}
                                            </button>
                                        ))}
                                    </div>
                                    {/* TODO: 기록 추가 기능은 로그인 기능(백엔드) 생성 후 작성 */}
                                    <button type="button" className="Mypage-line-button">+ 기록 추가</button>
                                </div>
                                {/* TODO: 병원 방문·체중·메모 칩을 누르면 해당 기록의 열과 데이터로 표를 바꿈 (데이터 연결 후) */}
                                {/* 모바일에서 표가 넘치면 이 상자 안에서만 가로 스크롤 */}
                                <div className="Mypage-record-scroll">
                                    <table className="Mypage-record-table">
                                        <thead>
                                            <tr>
                                                <th>날짜</th>
                                                <th>접종명</th>
                                                <th>병원</th>
                                                <th>다음 예정일</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            <tr>
                                                <td>{record.date}</td>
                                                <td><b>{record.name}</b></td>
                                                <td>{record.hospital}</td>
                                                <td><span>D-{record.dday}</span></td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </section>

                        {/* ===== 실종 (시안의 "선호" 자리를 실종으로 바꿈) ===== */}
                        {/* TODO: 실종 데이터 연계는 추후 필요시 수정 */}
                        <section className="Mypage-box Mypage-lost">
                            <div className="Mypage-section-head">
                                <div>
                                    <h2>실종</h2>
                                    <p>우리 아이를 잃어버렸다면 실종 등록으로 주변에 알려 주세요</p>
                                </div>
                                <Link to="/lost" className="Mypage-line-button">실종 등록하기</Link>
                            </div>
                            <div className="Mypage-lost-list">
                                <article className="Mypage-lost-card">
                                    {/* 사진 자리: 실종 신고된 동물 사진 */}
                                    <div className="Mypage-lost-photo">
                                        <p>[실종 사진]</p>
                                    </div>
                                    <div className="Mypage-lost-text">
                                        <span>실종 · {lost.species}</span>
                                        <strong>{lost.title}</strong>
                                        <p>{lost.info}</p>
                                    </div>
                                </article>
                            </div>
                        </section>
                    </>
                ) : (
                    /* ===== 선호 ===== */
                    <section className="Mypage-box Mypage-like">
                        <div className="Mypage-like-head">
                            <h1>선호</h1>
                            <div className="Mypage-chips" role="tablist">
                                {likeList.map((item) => (
                                    <button
                                        type="button"
                                        role="tab"
                                        aria-selected={likeTab === item}
                                        key={item}
                                        className={likeTab === item ? "active" : ""}
                                        onClick={() => setLikeTab(item)}
                                    >
                                        {item}
                                    </button>
                                ))}
                            </div>
                        </div>
                        {/* TODO: 병원·보호소 칩을 누르면 찜한 병원·보호소 목록으로 바꿈 (데이터 연결 후) */}
                        <div className="Mypage-like-list">
                            {/* TODO: 카드를 누르면 동물세부(/animal/:id)로 이동 (id는 데이터 연결 후) */}
                            <article className="Mypage-like-card">
                                {/* 사진 자리: 보호소 공고의 동물 사진 */}
                                <div className="Mypage-like-photo">
                                    <p>[동물 사진]</p>
                                    <span className="Mypage-like-species">{likeAnimal.species}</span>
                                    {/* TODO: 찜 해제 기능은 로그인 기능(백엔드) 생성 후 작성 */}
                                    <button type="button" className="Mypage-like-heart" aria-label="찜하기">
                                        <img src="/img/icons/heart-outline.svg" alt="" />
                                    </button>
                                    {/* 마감 3일 이하는 분홍색으로 강조 */}
                                    <span className={likeAnimal.dday <= 3 ? "Mypage-like-dday urgent" : "Mypage-like-dday"}>
                                        마감 D-{likeAnimal.dday}
                                    </span>
                                </div>
                                <div className="Mypage-like-body">
                                    <p><strong>{likeAnimal.breed}</strong> {likeAnimal.info}</p>
                                    <p>{likeAnimal.shelter}</p>
                                    <span>아직 입양되지 않았어요</span>
                                </div>
                            </article>
                        </div>
                    </section>
                )}
            </div>
        </div>
    )
}

export default Mypage
