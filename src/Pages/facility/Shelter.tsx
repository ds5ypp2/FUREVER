import { useState } from "react"
import { Link } from "react-router"
import "../../css/Pages/facility/Shelter.css"

/* 보호소 | 병원 전환 (사이트 공통 탭 모양) */
const tabs = [
    { key: "shelter", name: "보호소", to: "/shelter" },
    { key: "hospital", name: "병원", to: "/hospital" },
]

/* 필터 항목 (항목이 늘어나면 배열에 추가) */
const speciesList = ["전체", "강아지", "고양이", "기타"]
const sortList = ["거리순", "보호 동물 많은 순", "이름순"]

/* 품종 설명 예시 (2×2 칸: 크기 / 성격 / 털 빠짐 / 운동량) */
/* TODO: 품종 설명 데이터는 직접 작성한 품종 데이터(JSON)로 연결 예정 (공공 API에 없음) */
const breed = {
    name: "[품종명]",
    size: "[크기 · 예) 대형]",
    personality: "[성격 · 예) 온순하고 사람을 좋아함]",
    shedding: "[털 빠짐 · 예) 많음]",
    exercise: "[운동량 · 예) 하루 1시간 이상]",
}

/* 품종 설명 칸 순서 (항목이 늘어나면 배열에 추가) */
const breedItems = [
    { label: "크기", value: breed.size },
    { label: "성격", value: breed.personality },
    { label: "털 빠짐", value: breed.shedding },
    { label: "운동량", value: breed.exercise },
]

/* 보호소 예시 1개 (추후 보호소 데이터로 목록을 만들 예정) */
const shelter = {
    id: 1,
    name: "[보호소명]",
    count: "[N]",               // TODO: 보호 중인 마릿수는 데이터 연결 후 실제 숫자로 변경 (카드·패널 배지에 같이 쓰임)
    area: "[현주소]",
    distance: "[1.2]km",
    today: "[09:00 ~ 18:00]",
    status: "운영 중",
    address: "[도로명 주소] · [N]km",
    tel: "[000-0000-0000]",
    open: true,
    holiday: "[주말 · 공휴일]",    // 휴무일 (요일별 영업시간은 아래 week)
}

/* 요일별 영업시간 예시 (패널의 영업시간 바) */
/* TODO: 요일별 시간은 보호소 데이터 연결 후 작성 */
const week = [
    { day: "월", time: "09~18" },
    { day: "화", time: "09~18" },
    { day: "수", time: "09~18" },
    { day: "목", time: "09~18" },
    { day: "금", time: "09~18" },
    { day: "토", time: "휴무" },
    { day: "일", time: "휴무" },
]
/* TODO: 오늘 요일 자동 계산 (지금은 예시로 목요일 고정) */
const todayIndex = 3

function Shelter() {
    /* 종별 선택 상태 (화면 선택용) */
    /* TODO: 선택한 필터로 보호소 목록 조회는 데이터 연결 후 작성 */
    const [species, setSpecies] = useState("강아지")

    return (
        <div className="Shelter">
            {/* ===== 제목 + 보호소|병원 전환 ===== */}
            <div className="Shelter-head">
                <div>
                    <h1>보호소 찾기</h1>
                    <p>가까운 보호소를 찾고, 보호 중인 아이들을 만나보세요</p>
                </div>
                <nav className="Shelter-tabs">
                    {tabs.map((item) => (
                        <Link to={item.to} key={item.key} className={item.key === "shelter" ? "active" : ""}>
                            {item.name}
                        </Link>
                    ))}
                </nav>
            </div>

            {/* ===== 필터 (두 줄 구성 · 항목은 나중에 추가될 수 있고, 좁은 화면에서는 자동으로 다음 줄로 넘어감) ===== */}
            <div className="Shelter-filter">
                {/* 1줄: 지역 (왼쪽) … 추천순서 · 분류 초기화 (오른쪽) */}
                <div className="Shelter-filter-row">
                    <div className="Shelter-filter-group">
                        <span>지역</span>
                        {/* TODO: 시·도 / 시·군·구 목록은 데이터 연결 후 작성 */}
                        <select aria-label="시·도">
                            <option>[시·도]</option>
                        </select>
                        <select aria-label="시·군·구">
                            <option>[시·군·구]</option>
                        </select>
                    </div>
                    <div className="Shelter-filter-right">
                        <label className="Shelter-filter-group">
                            <span>추천순서</span>
                            <select>
                                {sortList.map((item) => (
                                    <option key={item}>{item}</option>
                                ))}
                            </select>
                        </label>
                        {/* TODO: 분류 초기화 시 지역·품종·추천순서 선택도 함께 초기화 */}
                        <button className="Shelter-filter-reset" onClick={() => setSpecies("전체")}>
                            <img src="/img/icons/facility/reset.svg" alt="" />
                            분류 초기화
                        </button>
                    </div>
                </div>
                {/* 2줄: 종별 언더바 탭 + 바로 옆 품종 선택 */}
                <div className="Shelter-filter-row">
                    <div className="Shelter-species">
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
                    <label className="Shelter-filter-group">
                        <span>품종</span>
                        {/* TODO: 품종 목록은 데이터 연결 후 작성 (선택한 종별에 따라 변경) */}
                        <select>
                            <option>[품종 · 예) 리트리버]</option>
                        </select>
                    </label>
                </div>
                {/* 품종을 선택하면 크기·성격·털 빠짐·운동량을 2×2 칸으로 보여줌 */}
                <div className="Shelter-breed">
                    <div className="Shelter-breed-head">
                        <span>품종 설명</span>
                        <strong>{breed.name}</strong>
                    </div>
                    <dl className="Shelter-breed-grid">
                        {breedItems.map((item) => (
                            <div key={item.label}>
                                <dt>{item.label}</dt>
                                <dd>{item.value}</dd>
                            </div>
                        ))}
                    </dl>
                </div>
            </div>

            {/* ===== 목록 + 오른쪽 패널 ===== */}
            <div className="Shelter-content">
                <div className="Shelter-list">
                    <p className="Shelter-count">보호소 <strong>[N]곳</strong> · [시·군·구] 기준</p>

                    {/* 선택된 카드는 분홍 테두리 (selected) */}
                    {/* TODO: 카드를 누르면 오른쪽 패널 내용 변경은 데이터 연결 후 작성 */}
                    <article className="Shelter-card selected">
                        <span className="Shelter-card-icon">
                            <img src="/img/icons/facility/house.svg" alt="" />
                        </span>
                        <div className="Shelter-card-text">
                            <div className="Shelter-card-title">
                                <strong>{shelter.name}</strong>
                                <span className="Shelter-badge">보호 중 {shelter.count}마리</span>
                            </div>
                            <p>{shelter.area} · <b>{shelter.distance}</b></p>
                            <p>오늘 {shelter.today} · {shelter.status}</p>
                        </div>
                        {/* TODO: 선호(찜) 기능은 로그인 기능(백엔드) 생성 후 작성 */}
                        <button className="Shelter-card-like" aria-label="선호">
                            <img src="/img/icons/facility/heart-filled.svg" alt="" />
                        </button>
                    </article>
                </div>

                {/* 목록이 길어지면 스크롤을 따라옴 (position: sticky) */}
                <aside className="Shelter-panel">
                    <div className="Shelter-panel-head">
                        <div>
                            <div className="Shelter-panel-badges">
                                {/* 보호 중 마릿수는 분홍 (운영 중 초록 배지와 구분) */}
                                <span className="count">보호 중 {shelter.count}마리</span>
                                {/* TODO: 운영 중 여부는 현재 시간과 영업시간으로 계산 */}
                                {shelter.open && <span className="open">지금 운영 중</span>}
                            </div>
                            <h2>{shelter.name}</h2>
                        </div>
                        {/* TODO: 선호(찜) 기능은 로그인 기능(백엔드) 생성 후 작성 */}
                        <button className="Shelter-panel-like" aria-label="선호">
                            <img src="/img/icons/facility/heart-panel.svg" alt="" />
                        </button>
                    </div>

                    <dl className="Shelter-panel-info">
                        <dt>현주소</dt>
                        <dd>{shelter.address}</dd>
                        <dt>전화번호</dt>
                        <dd>{shelter.tel}</dd>
                        <dt>휴무일</dt>
                        <dd>{shelter.holiday}</dd>
                    </dl>

                    {/* 요일별 영업시간 바 (오늘 요일은 진한 분홍) */}
                    <div className="Shelter-panel-week">
                        <h3>영업시간</h3>
                        <ul>
                            {week.map((item, index) => (
                                <li key={item.day} className={index === todayIndex ? "today" : ""}>
                                    <strong>{item.day}</strong>
                                    {/* "~" 뒤에 보이지 않는 줄바꿈 자리를 넣어, 칸이 좁으면 두 줄로 나뉘게 함 */}
                                    <span>{item.time.replace("~", "~\u200B")}</span>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div className="Shelter-panel-buttons">
                        {/* TODO: tel: 링크 연결 */}
                        <a href="#" className="call">
                            <img src="/img/icons/facility/phone.svg" alt="" />
                            전화걸기
                        </a>
                        {/* TODO: 카카오맵 길찾기 새 창으로 열기 */}
                        <a href="#" className="route">
                            <img src="/img/icons/facility/navigation.svg" alt="" />
                            길찾기
                        </a>
                    </div>
                    {/* TODO: id는 데이터 연결 후 선택한 보호소의 id로 변경 */}
                    <Link to={`/shelter/${shelter.id}`} className="Shelter-panel-detail">
                        보호소 세부정보 보기
                    </Link>
                    {/* 지도 자리: 선택한 보호소 위치 (작은 지도, 목록 옆 큰 지도는 넣지 않음) */}
                    {/* TODO: 카카오맵 API 연결 후 지도 표시 */}
                    <div className="Shelter-panel-map">
                        <img src="/img/icons/facility/detail-map-pin.svg" alt="" />
                        <p>[카카오맵 · 보호소 위치]</p>
                    </div>
                </aside>
            </div>
        </div>
    )
}

export default Shelter
