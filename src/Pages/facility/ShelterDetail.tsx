import { Link, useParams } from "react-router"
import "../../css/Pages/facility/ShelterDetail.css"

/* 보호소 정보 예시 (추후 보호소 데이터로 교체 예정) */
const shelter = {
    name: "[보호소명]",
    count: "[N]",               // TODO: 보호 중인 마릿수는 데이터 연결 후 실제 숫자로 변경 (배지·"이 보호소의 아이들"에 같이 쓰임)
    address: "[도로명 주소]",
    phone: "[000-0000-0000]",
    hours: "[09:00 ~ 18:00]",
    days: "[월 ~ 토 · 일요일·공휴일 휴무]",
}

/* 이 보호소의 동물 예시 1개 (추후 공고 데이터로 목록을 만들 예정) */
const animal = {
    id: 1,
    species: "강아지",
    dday: 2,
    breed: "[품종]",
    info: "[나이]살 · [성별]",
}

const speciesFilters = ["전체", "강아지", "고양이", "기타"]

function ShelterDetail() {
    // TODO: id로 보호소 정보와 동물 목록 불러오기 (데이터 연결 후)
    const { id } = useParams()

    return (
        // data-id: 지금은 id를 화면에 쓰지 않아 표시만 해 둠 (데이터 연결 후 삭제)
        <div className="ShelterDetail" data-id={id}>
            <nav className="ShelterDetail-path" aria-label="경로">
                <Link to="/shelter">보호소 찾기</Link>
                <span aria-hidden="true">›</span>
                <span>{shelter.name}</span>
            </nav>

            {/* ===== 보호소 정보 + 지도 ===== */}
            <section className="ShelterDetail-info">
                <div className="ShelterDetail-info-text">
                    <div className="ShelterDetail-info-head">
                        <div>
                            {/* 배지 줄 (보호소찾기 패널과 같은 색: 보호 중 분홍, 운영 중 초록) */}
                            <div className="ShelterDetail-badges">
                                <span className="count">보호 중 {shelter.count}마리</span>
                                {/* TODO: 운영 중 여부는 현재 시간과 영업시간으로 계산 */}
                                <span className="open">지금 운영 중</span>
                            </div>
                            <h1>{shelter.name}</h1>
                        </div>
                        {/* TODO: 선호(찜) 기능은 로그인 기능(백엔드) 생성 후 작성 */}
                        <button className="ShelterDetail-like" aria-label="선호">
                            <img src="/img/icons/facility/heart-panel.svg" alt="" />
                        </button>
                    </div>
                    <dl>
                        <dt>현주소</dt>
                        <dd>{shelter.address}</dd>
                        <dt>전화번호</dt>
                        <dd>{shelter.phone}</dd>
                        <dt>영업시간</dt>
                        <dd>{shelter.hours}</dd>
                        <dt>영업일</dt>
                        <dd>{shelter.days}</dd>
                    </dl>
                    <div className="ShelterDetail-buttons">
                        {/* TODO: tel: 링크 연결 */}
                        <a href="#" className="ShelterDetail-call">
                            <img src="/img/icons/facility/phone.svg" alt="" />
                            전화걸기
                        </a>
                        {/* TODO: 카카오맵 길찾기 새 창으로 열기 */}
                        <a href="#" className="ShelterDetail-route">
                            <img src="/img/icons/facility/navigation.svg" alt="" />
                            길찾기
                        </a>
                    </div>
                </div>
                {/* 지도 자리: 카카오맵으로 보호소 위치 표시 */}
                <div className="ShelterDetail-map">
                    <img src="/img/icons/facility/detail-map-pin.svg" alt="" />
                    <p>[카카오맵 · 보호소 위치]</p>
                </div>
            </section>

            {/* ===== 이 보호소의 아이들 ===== */}
            <section className="ShelterDetail-animals">
                <h2>이 보호소의 아이들 <span>{shelter.count}마리</span></h2>

                {/* 필터 항목이 늘어날 수 있어 flex-wrap으로 줄바꿈 */}
                {/* TODO: 필터 동작은 데이터 연결 후 작성 */}
                <div className="ShelterDetail-filter">
                    <div className="ShelterDetail-filter-row">
                        <div className="ShelterDetail-chips">
                            {speciesFilters.map((name, index) => (
                                <button className={index === 0 ? "active" : ""} key={name}>{name}</button>
                            ))}
                        </div>
                        <label>
                            품종
                            <select>
                                <option>전체 품종</option>
                            </select>
                        </label>
                        <button className="ShelterDetail-reset">
                            <img src="/img/icons/facility/reset.svg" alt="" />
                            분류 초기화
                        </button>
                    </div>
                    <div className="ShelterDetail-breed">
                        <span>품종 설명</span>
                        <p>품종을 고르면 크기 · 성격 · 털 빠짐 · 운동량을 간단히 알려드려요</p>
                    </div>
                </div>

                <div className="ShelterDetail-list">
                    {/* TODO: 동물 id는 데이터 연결 후 */}
                    <Link to={`/animal/${animal.id}`} className="ShelterDetail-card">
                        {/* 사진 자리: 보호소 공고의 동물 사진 */}
                        <div className="ShelterDetail-photo">
                            <p>[동물 사진]</p>
                            <span className="ShelterDetail-species">{animal.species}</span>
                            {/* TODO: 찜 기능은 로그인 기능(백엔드) 생성 후 작성 */}
                            <button className="ShelterDetail-card-like" aria-label="찜하기" onClick={(e) => e.preventDefault()}>
                                <img src="/img/icons/heart-outline.svg" alt="" />
                            </button>
                            {/* 마감 3일 이하는 분홍색으로 강조 */}
                            <span className={animal.dday <= 3 ? "ShelterDetail-dday urgent" : "ShelterDetail-dday"}>
                                마감 D-{animal.dday}
                            </span>
                        </div>
                        <div className="ShelterDetail-card-body">
                            <p><strong>{animal.breed}</strong> {animal.info}</p>
                            <span>아직 입양되지 않았어요</span>
                        </div>
                    </Link>
                </div>
            </section>
        </div>
    )
}

export default ShelterDetail
