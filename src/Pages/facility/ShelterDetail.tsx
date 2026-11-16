import { useEffect, useState } from "react"
import { Link, useParams } from "react-router"
import AnimalCard from "../../components/AnimalCard"
import DataState from "../../components/DataState"
import { fetchShelter } from "../../api/shelter"
import { cachedShelterAnimals, fetchAnimals } from "../../api/animal"
import { breedCounts, matchesFilter, toCard, type AnimalItem } from "../../utils/animal"
import { adoptTimeText, directionsUrl, holidayText, isOpenNow, openText, type ShelterInfo } from "../../utils/shelter"
import "../../css/Pages/facility/ShelterDetail.css"
import LikeButton from "../../components/LikeButton"
import KakaoMap from "../../components/KakaoMap"
import { getMyLocation, type MyLocation } from "../../utils/location"
import { fetchHospitals } from "../../api/hospital"
import { distanceText } from "../../utils/shelter"
import { hospitalDirectionsUrl, hospitalDistance, hospitalLike, type Hospital } from "../../utils/hospital"
import { baseUrl } from "../../utils/baseUrl"

/* 한 페이지에 보여줄 동물 수 (4열 × 2줄) */
const PAGE_SIZE = 8

/* 보호소 근처 병원 수 */
const NEAR_HOSPITALS = 3

const speciesFilters = ["전체", "강아지", "고양이", "기타"]

/* 시간 범위 글자: 00:00 ~ 24:00 → 24시간 */
function rangeText(start?: string, end?: string) {
    if (!start || !end) return undefined
    return start === "00:00" && end === "24:00" ? "24시간" : `${start} ~ ${end}`
}

/* 영업시간 줄: 평일 (+ 주말 시간이 따로 있으면 주말) */
function hoursText(info: ShelterInfo) {
    const week = rangeText(info.weekOprStime, info.weekOprEtime)
    const weekend = rangeText(info.weekendOprStime, info.weekendOprEtime)
    if (!week) return "정보 없음"
    return weekend ? `평일 ${week} · 주말 ${weekend}` : `평일 ${week}`
}

/* 영업일 줄: 휴무 토요일 · 일요일 (휴무가 없으면 그대로) */
function closeText(info: ShelterInfo) {
    const holiday = holidayText(info.closeDay)
    return holiday === "휴무 없음" || holiday === "연중무휴" ? holiday : `휴무 ${holiday}`
}

function ShelterDetail() {
    /* 주소의 id = 보호소 번호(careRegNo) */
    const { id = "" } = useParams()

    /* ===== 보호소 정보 =====
       어떤 보호소 번호로 받은 결과인지 같이 저장 → 주소가 바뀌면 자동으로 "불러오는 중" */
    const [shelter, setShelter] = useState<{ id: string, info?: ShelterInfo, error?: boolean } | null>(null)
    useEffect(() => {
        let cancelled = false        // 다른 보호소로 빨리 옮겼을 때 이전 응답은 버림
        fetchShelter(id)
            .then((info) => { if (!cancelled) setShelter({ id, info }) })
            .catch(() => { if (!cancelled) setShelter({ id, error: true }) })
        return () => { cancelled = true }
    }, [id])

    /* ===== 이 보호소의 동물 전부 =====
       보호소찾기·동물찾기 보호소별에서 받아 둔 목록이 있으면 그걸 씀 (추가 호출 없이 바로 보임)
       없으면(주소로 바로 들어오면) 보호소 번호로 한 번에 전부 받음 (1번 호출)
       종·품종·페이지는 받은 뒤 화면에서 거르고 자름 (어떤 보호소 번호로 받은 결과인지 같이 저장 → 주소가 바뀌면 "불러오는 중") */
    const [animals, setAnimals] = useState<{ id: string, items?: AnimalItem[], error?: boolean } | null>(null)
    useEffect(() => {
        let cancelled = false
        cachedShelterAnimals(id)
            .then((cached) => cached ?? fetchAnimals({ careRegNo: id, numOfRows: 1000 }).then((result) => result.items))
            .then((items) => { if (!cancelled) setAnimals({ id, items }) })
            .catch(() => { if (!cancelled) setAnimals({ id, error: true }) })
        return () => { cancelled = true }
    }, [id])
    const current = animals?.id === id ? animals : null       // null = 불러오는 중
    const allItems = current?.items ?? []

    /* 보호 중 마릿수 (배지 · "이 보호소의 아이들") */
    const countText = current?.items ? `${allItems.length.toLocaleString()}마리` : "…"

    /* ===== 이 보호소의 아이들 (종 · 품종 · 페이지) ===== */
    const [species, setSpecies] = useState("전체")
    const [kind, setKind] = useState("")            // 품종 코드 ("" = 전체 품종)
    const [page, setPage] = useState(1)

    /* 품종 선택칸 목록: 이 보호소에 있는 품종을 마릿수가 많은 순으로 (0마리 품종은 빠짐) */
    const kindList = breedCounts(allItems, species)

    /* 종·품종으로 거르고 이번 페이지만큼 자름 */
    const filteredItems = allItems.filter((item) => matchesFilter(item, species, kind))
    const pageItems = filteredItems.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

    /* 종을 바꾸면 품종은 처음으로, 1페이지로 */
    const selectSpecies = (name: string) => {
        if (name === species) return
        setSpecies(name)
        setKind("")
        setPage(1)
    }

    const selectKind = (code: string) => {
        setKind(code)
        setPage(1)
    }

    /* 분류 초기화: 종·품종 모두 처음으로 */
    const resetFilter = () => {
        setSpecies("전체")
        setKind("")
        setPage(1)
    }

    /* 내 위치 (길찾기 출발지 · 모르면 도착지만) */
    const [me, setMe] = useState<MyLocation | null>(null)
    useEffect(() => {
        getMyLocation().then(setMe)
    }, [])

    /* ===== 가까운 동물병원 (보호소가 있는 시·군·구의 병원 중 보호소에서 가까운 3곳) =====
       보호소 주소의 앞 두 단어(예: 대구광역시 북구)로 병원을 받아 보호소 위치와의 거리로 정렬
       ※ 관할(orgNm)은 실제 위치와 다를 때가 있어서 주소를 씀 (예: 관할 수성구 · 주소 북구) */
    const shelterInfo = shelter?.id === id ? shelter.info : undefined
    const shelterArea = shelterInfo ? (shelterInfo.careAddr?.split(" ").slice(0, 2).join(" ") || shelterInfo.orgNm) : ""
    const [hospitals, setHospitals] = useState<{ area: string, list?: Hospital[], error?: boolean } | null>(null)
    useEffect(() => {
        if (!shelterArea) return
        let cancelled = false
        fetchHospitals(shelterArea)
            .then((list) => { if (!cancelled) setHospitals({ area: shelterArea, list }) })
            .catch(() => { if (!cancelled) setHospitals({ area: shelterArea, error: true }) })
        return () => { cancelled = true }
    }, [shelterArea])
    const nearHospitals = hospitals?.area === shelterArea ? hospitals : null      // null = 불러오는 중
    const shelterPoint = shelterInfo?.lat && shelterInfo?.lng ? { lat: Number(shelterInfo.lat), lng: Number(shelterInfo.lng) } : null
    const nearList = (nearHospitals?.list ?? [])
        .map((hospital) => ({ hospital, km: hospitalDistance(hospital, shelterPoint) }))
        .sort((a, b) => (a.km ?? Infinity) - (b.km ?? Infinity))
        .slice(0, NEAR_HOSPITALS)

    /* 페이지 번호: 지금 페이지 주변 5개만 보여줌 */
    const totalCount = filteredItems.length
    const totalPages = Math.max(Math.ceil(totalCount / PAGE_SIZE), 1)
    const firstPage = Math.max(1, Math.min(page - 2, totalPages - 4))
    const pageNumbers = Array.from({ length: Math.min(5, totalPages) }, (_, index) => firstPage + index)

    /* ===== 보호소 정보를 받기 전 / 못 찾았을 때 ===== */
    const loaded = shelter?.id === id ? shelter : null
    if (!loaded) {
        return (
            <div className="ShelterDetail">
                <DataState type="loading" message="보호소 정보를 불러오고 있어요…" />
            </div>
        )
    }
    if (loaded.error || !loaded.info) {
        return (
            <div className="ShelterDetail">
                {loaded.error ? (
                    <DataState type="error" />
                ) : (
                    <DataState type="empty" message="보호소 정보를 찾을 수 없어요" />
                )}
                <Link to="/shelter" className="ShelterDetail-back">보호소 찾기로 가기</Link>
            </div>
        )
    }
    const info = loaded.info
    const adoptTime = adoptTimeText(info)

    return (
        <div className="ShelterDetail">
            <nav className="ShelterDetail-path" aria-label="경로">
                <Link to="/shelter">보호소 찾기</Link>
                <span aria-hidden="true">›</span>
                <span>{info.careNm}</span>
            </nav>

            {/* ===== 보호소 이름: "가까운 동물병원" · "이 보호소의 아이들"처럼 상자 밖 왼쪽 소제목 (사용자 요청 2026-11-06) =====
                배지 줄 (보호소찾기 패널과 같은 색: 보호 중 분홍, 운영 중 초록, 운영 종료·휴무 회색) + 이름 + 이름 높이에 맞춘 찜 버튼 */}
            <div className="ShelterDetail-title">
                <div className="ShelterDetail-badges">
                    <span className="count">보호 중 {countText}</span>
                    <span className={isOpenNow(info) ? "open" : "closed"}>{openText(info)}</span>
                </div>
                <div className="ShelterDetail-title-row">
                    <h1>{info.careNm}</h1>
                    <LikeButton kind="shelter" id={info.careRegNo} data={{ name: info.careNm, area: info.orgNm, address: info.careAddr, tel: info.careTel }} className="ShelterDetail-like" />
                </div>
            </div>

            {/* ===== 보호소 정보 + 지도 (상자 안은 그대로) ===== */}
            <section className="ShelterDetail-info">
                <div className="ShelterDetail-info-text">
                    <dl>
                        <dt>현주소</dt>
                        <dd>{info.careAddr}</dd>
                        <dt>전화번호</dt>
                        <dd>{info.careTel}</dd>
                        <dt>영업시간</dt>
                        <dd>{hoursText(info)}</dd>
                        <dt>영업일</dt>
                        <dd>{closeText(info)}</dd>
                        {adoptTime && (
                            <>
                                <dt>입양 상담</dt>
                                <dd>{adoptTime}</dd>
                            </>
                        )}
                    </dl>
                    <div className="ShelterDetail-buttons">
                        <a href={`tel:${info.careTel}`} className="ShelterDetail-call">
                            <img src={baseUrl("/img/icons/facility/phone.svg")} alt="" />
                            전화걸기
                        </a>
                        {/* 카카오맵 길찾기 (새 창) */}
                        <a href={directionsUrl(info, me)} target="_blank" rel="noopener noreferrer" className="ShelterDetail-route">
                            <img src={baseUrl("/img/icons/facility/navigation.svg")} alt="" />
                            길찾기
                        </a>
                    </div>
                </div>
                {/* 카카오맵: 보호소(분홍) + 가까운 동물병원 3곳(초록) */}
                <KakaoMap
                    className="ShelterDetail-map"
                    markers={[
                        ...(info.lat && info.lng ? [{ lat: Number(info.lat), lng: Number(info.lng), label: info.careNm }] : []),
                        ...nearList
                            .filter(({ hospital }) => hospital.lat !== undefined && hospital.lng !== undefined)
                            .map(({ hospital }) => ({ lat: hospital.lat as number, lng: hospital.lng as number, label: hospital.name, kind: "hospital" as const })),
                    ]}
                    address={info.lat && info.lng ? undefined : info.careAddr}
                    addressLabel={info.careNm}
                    placeholder="보호소 위치"
                />
            </section>

            {/* ===== 가까운 동물병원 (보호소에서 가까운 3곳) ===== */}
            <section className="ShelterDetail-hospitals">
                <div className="ShelterDetail-hospitals-head">
                    <h2>가까운 동물병원</h2>
                    <Link to="/hospital">병원 찾기에서 더 보기</Link>
                </div>
                {!nearHospitals ? (
                    <DataState type="loading" message="근처 병원을 찾고 있어요…" />
                ) : nearHospitals.error ? (
                    <DataState type="error" />
                ) : nearList.length === 0 ? (
                    <DataState type="empty" message="이 지역에 등록된 동물병원이 없어요" />
                ) : (
                    <div className="ShelterDetail-hospital-list">
                        {nearList.map(({ hospital, km }) => (
                            <article className="ShelterDetail-hospital" key={hospital.id}>
                                <div className="ShelterDetail-hospital-title">
                                    <span className="ShelterDetail-hospital-icon">
                                        <img src={baseUrl("/img/icons/facility/plus.svg")} alt="" />
                                    </span>
                                    <div>
                                        <strong>{hospital.name}</strong>
                                        {/* 보호소에서의 거리 (좌표가 없으면 안 보임) */}
                                        {/* (24시 배지는 넣지 않음 — 사용자 결정) */}
                                        <p>
                                            {km !== undefined && <b>보호소에서 {distanceText(km)}</b>}
                                        </p>
                                    </div>
                                    <LikeButton kind="hospital" id={hospital.id} data={hospitalLike(hospital)} className="ShelterDetail-hospital-like" />
                                </div>
                                <p className="ShelterDetail-hospital-address">{hospital.address}</p>
                                <div className="ShelterDetail-hospital-buttons">
                                    {hospital.tel ? (
                                        <a href={`tel:${hospital.tel}`}>{hospital.tel}</a>
                                    ) : (
                                        <span>전화번호 없음</span>
                                    )}
                                    <a href={hospitalDirectionsUrl(hospital, me)} target="_blank" rel="noopener noreferrer">길찾기</a>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </section>

            {/* ===== 이 보호소의 아이들 ===== */}
            <section className="ShelterDetail-animals">
                <h2>이 보호소의 아이들 <span>{countText}</span></h2>

                {/* 필터 항목이 늘어날 수 있어 flex-wrap으로 줄바꿈 */}
                <div className="ShelterDetail-filter">
                    {/* 종 언더바 탭 + 바로 옆 품종 선택 (보호소찾기와 같은 줄 구성) */}
                    <div className="ShelterDetail-filter-row">
                        <div className="ShelterDetail-species-tabs">
                            {speciesFilters.map((name) => (
                                <button
                                    key={name}
                                    className={species === name ? "active" : ""}
                                    onClick={() => selectSpecies(name)}
                                >
                                    {name}
                                </button>
                            ))}
                        </div>
                        <label>
                            품종
                            {/* 종(강아지·고양이·기타)을 고르면 그 종의 품종을 고를 수 있음 */}
                            <select value={kind} onChange={(e) => selectKind(e.target.value)} disabled={species === "전체"}>
                                <option value="">{species === "전체" ? "종을 먼저 골라 주세요" : "전체 품종"}</option>
                                {kindList.map((item) => (
                                    <option key={item.kindCd} value={item.kindCd}>{item.kindNm} ({item.count.toLocaleString()}마리)</option>
                                ))}
                            </select>
                        </label>
                        <button className="ShelterDetail-reset" onClick={resetFilter}>
                            <img src={baseUrl("/img/icons/facility/reset.svg")} alt="" />
                            분류 초기화
                        </button>
                    </div>
                    {/* (품종 설명은 데이터가 없어서 뺌 — 사용자 결정 2026-11-05) */}
                </div>

                <div className="ShelterDetail-list">
                    {!current ? (
                        <DataState type="loading" />
                    ) : current.error ? (
                        <DataState type="error" />
                    ) : pageItems.length === 0 ? (
                        <DataState type="empty" />
                    ) : (
                        pageItems.map((item) => <AnimalCard key={item.desertionNo} {...toCard(item)} />)
                    )}
                </div>

                {/* 페이지 번호 (조건에 맞는 마릿수 ÷ 한 페이지 개수) */}
                {totalPages > 1 && (
                    <nav className="ShelterDetail-pages" aria-label="페이지">
                        <button aria-label="이전 페이지" disabled={page === 1} onClick={() => setPage(page - 1)}>‹</button>
                        {pageNumbers.map((number) => (
                            <button
                                key={number}
                                className={number === page ? "active" : ""}
                                aria-current={number === page ? "page" : undefined}
                                onClick={() => setPage(number)}
                            >
                                {number}
                            </button>
                        ))}
                        <button aria-label="다음 페이지" disabled={page === totalPages} onClick={() => setPage(page + 1)}>›</button>
                    </nav>
                )}
            </section>
        </div>
    )
}

export default ShelterDetail
