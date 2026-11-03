import { useState } from "react"
import { Link, useSearchParams } from "react-router"
import "../../css/Pages/animal/Animal.css"

/* 페이지 탭 (?tab=shelter 이면 보호소별, 없으면 동물별) */
const tabs = [
    { key: "animal", name: "동물별", to: "/animal" },
    { key: "shelter", name: "보호소별", to: "/animal?tab=shelter" },
]

/* 종 선택 칩 */
const speciesList = ["전체", "강아지", "고양이", "기타"]

/* 동물 예시 1개 (추후 공고 데이터로 목록을 만들 예정) */
const animal = {
    species: "강아지",
    dday: 2,
    breed: "[품종]",
    info: "[나이]살 · [성별]",
    shelter: "[보호소명] · [시군구]",
}

/* 보호소 그룹 예시 1개 (추후 보호소별 공고 데이터로 목록을 만들 예정) */
const shelterGroup = {
    name: "[보호소명]",
    info: "[시군구] · [거리]km",
    count: "[N]마리",
}

function Animal() {
    const [searchParams] = useSearchParams()
    const tab = searchParams.get("tab") === "shelter" ? "shelter" : "animal"

    /* 종 선택 상태 (화면 선택용) */
    /* TODO: 분류(지역·종·품종) 선택에 따라 공고 데이터 필터링 */
    const [species, setSpecies] = useState("전체")

    /* 보호소 그룹 접기 상태 */
    const [open, setOpen] = useState(true)

    return (
        <div className="Animal">
            <div className="Animal-title">
                <h1>동물찾기</h1>
                {/* TODO: 마리 수·보호소 수는 공고 데이터 연결 후 */}
                {tab === "animal" ? (
                    <p>전국 <b>[N]마리</b></p>
                ) : (
                    <p>[시·도] [시·군·구] · 보호소 <b>[N]곳</b>에 <b>[N]마리</b></p>
                )}
            </div>

            {/* ===== 분류 (항목이 늘어날 수 있어 줄바꿈 허용) ===== */}
            <section className="Animal-filter">
                <div className="Animal-filter-row">
                    <b>지역</b>
                    <select aria-label="시·도">
                        <option>전국</option>
                        <option>[시·도]</option>
                    </select>
                    {/* TODO: 시·도를 고르면 시·군·구 선택 가능 */}
                    <select aria-label="시·군·구" disabled>
                        <option>시·군·구</option>
                    </select>
                    <span>지역을 고르면 그 지역 동물만 보여요</span>
                </div>
                <div className="Animal-filter-row">
                    <div className="Animal-filter-species">
                        <b>종</b>
                        {speciesList.map((item) => (
                            <button
                                key={item}
                                className={species === item ? "active" : ""}
                                onClick={() => setSpecies(item)}
                            >
                                {item}
                            </button>
                        ))}
                    </div>
                    <label className="Animal-filter-breed">
                        품종
                        <select>
                            <option>[품종]</option>
                            <option>전체 품종</option>
                        </select>
                    </label>
                    {/* TODO: 분류 초기화 기능 */}
                    <button className="Animal-filter-reset">
                        <img src="/img/icons/animal/reset.svg" alt="" />
                        분류초기화
                    </button>
                </div>
                {tab === "animal" && (
                    /* TODO: 고른 품종의 설명 데이터 연결 */
                    <div className="Animal-filter-desc">
                        <span>
                            <img src="/img/icons/animal/info.svg" alt="" />
                        </span>
                        <div>
                            <b>[품종]은 이런 아이예요</b>
                            <p>[품종 간략설명 1줄 · 예) 성격과 크기]<br />[품종 간략설명 2줄 · 예) 털 빠짐, 운동량]</p>
                        </div>
                    </div>
                )}
            </section>

            {/* ===== 탭 + 정렬 ===== */}
            <div className="Animal-bar">
                <nav className="Animal-tabs">
                    {tabs.map((item) => (
                        <Link to={item.to} key={item.key} className={tab === item.key ? "active" : ""}>
                            {item.name}
                        </Link>
                    ))}
                </nav>
                {/* TODO: 정렬 기능 */}
                <label className="Animal-sort">
                    정렬
                    {tab === "animal" ? (
                        <select>
                            <option>최신순</option>
                            <option>마감임박순</option>
                            <option>거리순</option>
                        </select>
                    ) : (
                        <select>
                            <option>동물 많은 순</option>
                            <option>가까운 순</option>
                        </select>
                    )}
                </label>
            </div>

            {tab === "animal" ? (
                /* ===== 동물별 ===== */
                <>
                    <div className="Animal-list">
                        {/* TODO: id는 데이터 연결 후 */}
                        <Link to="/animal/1" className="Animal-card">
                            {/* 사진 자리: 보호소 공고의 동물 사진 */}
                            <div className="Animal-card-photo">
                                <p>[동물 사진]</p>
                                <span className="Animal-card-species">{animal.species}</span>
                                {/* TODO: 찜하기 기능 (카드 이동과 겹치지 않게 처리) */}
                                <span className="Animal-card-like">
                                    <img src="/img/icons/heart-outline.svg" alt="찜하기" />
                                </span>
                                {/* 마감 3일 이하는 분홍색으로 강조 */}
                                <span className={animal.dday <= 3 ? "Animal-card-dday urgent" : "Animal-card-dday"}>
                                    마감 D-{animal.dday}
                                </span>
                            </div>
                            <div className="Animal-card-body">
                                <p><strong>{animal.breed}</strong> {animal.info}</p>
                                <p>{animal.shelter}</p>
                                <span>아직 입양되지 않았어요</span>
                            </div>
                        </Link>
                    </div>

                    {/* TODO: 페이지 번호는 공고 데이터 개수에 맞춰 만들고 이동 기능 연결 */}
                    <nav className="Animal-pages" aria-label="페이지">
                        <button aria-label="이전 페이지">‹</button>
                        <button className="active">1</button>
                        <button>2</button>
                        <button>3</button>
                        <button aria-label="다음 페이지">›</button>
                    </nav>
                </>
            ) : (
                /* ===== 보호소별 ===== */
                <section className={open ? "Animal-group open" : "Animal-group"}>
                    <div className="Animal-group-head">
                        <span className="Animal-group-icon">
                            <img src="/img/icons/facility/house.svg" alt="" />
                        </span>
                        <div className="Animal-group-name">
                            {/* TODO: id는 데이터 연결 후 */}
                            <Link to="/shelter/1">{shelterGroup.name}</Link>
                            <p>{shelterGroup.info}</p>
                        </div>
                        <div className="Animal-group-count">
                            <p>조건에 맞는 아이</p>
                            <b>{shelterGroup.count}</b>
                        </div>
                        {/* TODO: 보호소 선호(찜) 기능 */}
                        <button className="Animal-group-like" aria-label="보호소 선호">
                            <img src="/img/icons/facility/heart-filled.svg" alt="" />
                        </button>
                        {/* TODO: id는 데이터 연결 후 */}
                        <Link to="/shelter/1" className="Animal-group-button">이 보호소 동물만 보기</Link>
                        <button className="Animal-group-button" onClick={() => setOpen(!open)}>
                            {open ? "접기 ▲" : "펼치기 ▼"}
                        </button>
                    </div>
                    {open && (
                        <div className="Animal-group-list">
                            {/* TODO: id는 데이터 연결 후 */}
                            <Link to="/animal/1" className="Animal-group-card">
                                {/* 사진 자리: 보호소 공고의 동물 사진 */}
                                <div className="Animal-group-photo">
                                    <p>[동물 사진]</p>
                                    {/* TODO: 찜하기 기능 */}
                                    <span className="Animal-group-card-like">
                                        <img src="/img/icons/heart-outline.svg" alt="찜하기" />
                                    </span>
                                    {/* 마감 3일 이하는 분홍색으로 강조 */}
                                    <span className={animal.dday <= 3 ? "Animal-group-dday urgent" : "Animal-group-dday"}>
                                        마감 D-{animal.dday}
                                    </span>
                                </div>
                                <div className="Animal-group-body">
                                    <p><strong>{animal.breed}</strong> {animal.info}</p>
                                    <span>아직 입양되지 않았어요</span>
                                </div>
                            </Link>
                        </div>
                    )}
                </section>
            )}
        </div>
    )
}

export default Animal
