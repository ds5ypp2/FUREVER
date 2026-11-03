import { useState } from "react"
import { Link } from "react-router"
import "../../css/Pages/facility/Hospital.css"

/* 보호소 | 병원 전환 (사이트 공통 탭 모양) */
const tabs = [
    { key: "shelter", name: "보호소", to: "/shelter" },
    { key: "hospital", name: "병원", to: "/hospital" },
]

/* 필터 항목 (항목이 늘어나면 배열에 추가) */
const animalList = ["강아지", "고양이", "특수동물"]
const timeList = ["지금 진료 중", "야간", "24시"]

/* 병원 예시 1개 (추후 병원 데이터로 목록을 만들 예정) */
const hospital = {
    name: "[병원명]",
    night: true,
    allDay: false,
    area: "[주소 시군구]",
    distance: "[0.8]km",
    today: "[09:00 ~ 24:00]",
    address: "[도로명 주소] · [N]km",
    tel: "[000-0000-0000]",
    animals: ["강아지", "고양이"],
    open: true,
    holiday: "[명절 당일]",    // 휴무일 (요일별 영업시간은 아래 week)
}

/* 요일별 영업시간 예시 (패널의 영업시간 바) */
/* TODO: 요일별 시간은 병원 데이터 연결 후 작성 */
const week = [
    { day: "월", time: "09~24" },
    { day: "화", time: "09~24" },
    { day: "수", time: "09~24" },
    { day: "목", time: "09~24" },
    { day: "금", time: "09~24" },
    { day: "토", time: "10~22" },
    { day: "일", time: "10~20" },
]
/* TODO: 오늘 요일 자동 계산 (지금은 예시로 목요일 고정) */
const todayIndex = 3

function Hospital() {
    /* 필터 선택 상태 (화면 선택용, 여러 개 선택 가능) */
    /* TODO: 선택한 필터로 병원 목록 조회는 데이터 연결 후 작성 */
    const [animals, setAnimals] = useState<string[]>(["강아지", "고양이"])
    const [times, setTimes] = useState<string[]>(["야간"])

    /* 칩을 누르면 선택/해제 */
    const toggle = (list: string[], value: string) =>
        list.includes(value) ? list.filter((item) => item !== value) : [...list, value]

    return (
        <div className="Hospital">
            {/* ===== 제목 + 보호소|병원 전환 ===== */}
            <div className="Hospital-head">
                <div>
                    <h1>병원 찾기</h1>
                    <p>우리 아이를 진료할 수 있는 가까운 동물병원을 찾아보세요</p>
                </div>
                <nav className="Hospital-tabs">
                    {tabs.map((item) => (
                        <Link to={item.to} key={item.key} className={item.key === "hospital" ? "active" : ""}>
                            {item.name}
                        </Link>
                    ))}
                </nav>
            </div>

            {/* ===== 필터 (항목이 늘어나면 자동으로 다음 줄로 넘어감) ===== */}
            <div className="Hospital-filter">
                <div className="Hospital-filter-group">
                    <span>지역</span>
                    {/* TODO: 시·도 / 시·군·구 목록은 데이터 연결 후 작성 */}
                    <select aria-label="시·도">
                        <option>[시·도]</option>
                    </select>
                    <select aria-label="시·군·구">
                        <option>[시·군·구]</option>
                    </select>
                </div>
                <div className="Hospital-filter-group">
                    <span>치료가능동물</span>
                    {animalList.map((item) => (
                        <button
                            key={item}
                            className={animals.includes(item) ? "active" : ""}
                            onClick={() => setAnimals(toggle(animals, item))}
                        >
                            {item}
                        </button>
                    ))}
                </div>
                <div className="Hospital-filter-group">
                    <span>영업시간</span>
                    {timeList.map((item) => (
                        <button
                            key={item}
                            className={times.includes(item) ? "active" : ""}
                            onClick={() => setTimes(toggle(times, item))}
                        >
                            {item}
                        </button>
                    ))}
                </div>
            </div>

            {/* ===== 목록 + 오른쪽 패널 ===== */}
            <div className="Hospital-content">
                <div className="Hospital-list">
                    <p className="Hospital-count">병원 <strong>[N]곳</strong> · 가까운 순</p>

                    {/* 선택된 카드는 분홍 테두리 (selected) */}
                    {/* TODO: 카드를 누르면 오른쪽 패널 내용 변경은 데이터 연결 후 작성 */}
                    <article className="Hospital-card selected">
                        <span className="Hospital-card-icon">
                            <img src="/img/icons/facility/plus.svg" alt="" />
                        </span>
                        <div className="Hospital-card-text">
                            <div className="Hospital-card-title">
                                <strong>{hospital.name}</strong>
                                {hospital.night && <span className="Hospital-badge night">야간</span>}
                                {hospital.allDay && <span className="Hospital-badge allday">24시</span>}
                            </div>
                            <p>{hospital.area} · <b>{hospital.distance}</b></p>
                            <p>오늘 {hospital.today}</p>
                        </div>
                        {/* TODO: 선호(찜) 기능은 로그인 기능(백엔드) 생성 후 작성 */}
                        <button className="Hospital-card-like" aria-label="선호">
                            <img src="/img/icons/facility/heart-filled.svg" alt="" />
                        </button>
                    </article>
                </div>

                {/* 목록이 길어지면 스크롤을 따라옴 (position: sticky) */}
                <aside className="Hospital-panel">
                    <div className="Hospital-panel-head">
                        <div>
                            <div className="Hospital-panel-badges">
                                {hospital.night && <span className="night">야간</span>}
                                {hospital.allDay && <span className="allday">24시</span>}
                                {/* TODO: 진료 중 여부는 현재 시간과 영업시간으로 계산 */}
                                {hospital.open && <span className="open">지금 진료 중</span>}
                            </div>
                            <h2>{hospital.name}</h2>
                        </div>
                        {/* TODO: 선호(찜) 기능은 로그인 기능(백엔드) 생성 후 작성 */}
                        <button className="Hospital-panel-like" aria-label="선호">
                            <img src="/img/icons/facility/heart-panel.svg" alt="" />
                        </button>
                    </div>

                    <dl className="Hospital-panel-info">
                        <dt>현주소</dt>
                        <dd>{hospital.address}</dd>
                        <dt>전화번호</dt>
                        <dd>{hospital.tel}</dd>
                        <dt>치료가능</dt>
                        <dd className="Hospital-panel-tags">
                            {hospital.animals.map((item) => (
                                <span key={item}>{item}</span>
                            ))}
                        </dd>
                        <dt>휴무일</dt>
                        <dd>{hospital.holiday}</dd>
                    </dl>

                    {/* 요일별 영업시간 바 (오늘 요일은 진한 분홍) */}
                    <div className="Hospital-panel-week">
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

                    <div className="Hospital-panel-buttons">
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
                    {/* 지도 자리: 선택한 병원 위치 (작은 지도, 목록 옆 큰 지도는 넣지 않음) */}
                    {/* TODO: 카카오맵 API 연결 후 지도 표시 */}
                    <div className="Hospital-panel-map">
                        <img src="/img/icons/facility/detail-map-pin.svg" alt="" />
                        <p>[카카오맵 · 병원 위치]</p>
                    </div>
                </aside>
            </div>
        </div>
    )
}

export default Hospital
