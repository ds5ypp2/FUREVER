import { useEffect, useRef, useState } from "react"
import { Link } from "react-router"
import DataState from "../../components/DataState"
import { fetchShelters } from "../../api/shelter"
import { fetchAllAnimals } from "../../api/animal"
import { fetchSido, fetchSigungu, type SidoItem, type SigunguItem } from "../../api/filter"
import { breedCounts, countByShelter, matchesFilter, type AnimalItem } from "../../utils/animal"
import { getMyLocation, onLocationChange, type MyLocation } from "../../utils/location"
import {
    directionsUrl, distanceKm, distanceText, holidayText, isOpenNow, openText,
    todayIndex, todayText, weekHours, type ShelterInfo,
} from "../../utils/shelter"
import "../../css/componeent/Filter.css"
import "../../css/Pages/facility/Shelter.css"
import LikeButton from "../../components/LikeButton"
import MyLocationBar from "../../components/MyLocation"
import KakaoMap from "../../components/KakaoMap"
import type { MyArea } from "../../utils/location"
import { baseUrl } from "../../utils/baseUrl"

/* 한 번에 보여줄 보호소 수 ("보호소 더 보기"를 누르면 이만큼 더) */
const PAGE_SIZE = 6

/* 보호소 | 병원 전환 (사이트 공통 탭 모양) */
const tabs = [
    { key: "shelter", name: "보호소", to: "/shelter" },
    { key: "hospital", name: "병원", to: "/hospital" },
]

/* 필터 항목 (항목이 늘어나면 배열에 추가) */
const speciesList = ["전체", "강아지", "고양이", "기타"]

function Shelter() {
    /* ===== 분류 (지역 · 종별 · 품종 · 추천순서) ===== */
    const [uprCd, setUprCd] = useState("")          // 시·도 코드 ("" = 전국)
    const [orgCd, setOrgCd] = useState("")          // 시·군·구 코드 ("" = 시·도 전체)
    const [species, setSpecies] = useState("전체")
    const [kind, setKind] = useState("")            // 품종 코드 ("" = 전체 품종)
    const [sort, setSort] = useState("거리순")
    /* 보호 중인 아이가 있는 곳만 (기본 켜짐 · 끄면 0마리 보호소도 보임 → 신고·연락처 확인용) */
    const [onlyWithAnimals, setOnlyWithAnimals] = useState(true)
    /* 지금 운영 중인 곳만 (기본 꺼짐 · 평일/주말 운영시간과 휴무 요일로 판단, 공휴일·임시 휴무는 데이터에 없음 — 사용자 결정 2026-11-06) */
    const [onlyOpen, setOnlyOpen] = useState(false)

    /* 선택칸 목록 */
    const [sidoList, setSidoList] = useState<SidoItem[]>([])
    const [sigunguList, setSigunguList] = useState<SigunguItem[]>([])

    /* 시·도 목록: 처음 한 번 */
    useEffect(() => {
        fetchSido().then(setSidoList).catch(() => setSidoList([]))
    }, [])

    /* "내 위치: … 근처 · 이 지역으로 보기"에서 고를 시·군·구 이름 (시·군·구 목록을 받은 뒤 고름) */
    const pendingSigungu = useRef<string | null>(null)

    /* 시·군·구 목록: 시·도를 고르면 */
    useEffect(() => {
        if (!uprCd) return
        let cancelled = false        // 시·도를 빨리 바꿨을 때 이전 시·도의 목록은 버림
        fetchSigungu(uprCd)
            .then((items) => {
                if (cancelled) return
                setSigunguList(items)
                /* "이 지역으로 보기"로 바꿨으면 그 시·군·구도 골라 둠 */
                const wanted = pendingSigungu.current
                pendingSigungu.current = null
                const match = wanted ? items.find((item) => item.orgdownNm === wanted) : undefined
                if (match) setOrgCd(match.orgCd)
            })
            .catch(() => { if (!cancelled) setSigunguList([]) })
        return () => { cancelled = true }
    }, [uprCd])

    /* 내 위치 (undefined = 아직 묻는 중, null = 거부·실패 → 거리 없이 보여줌) · "위치 다시 찾기"를 누르면 다시 받음 */
    const [me, setMe] = useState<MyLocation | null | undefined>(undefined)
    useEffect(() => {
        const load = () => { getMyLocation().then(setMe) }
        load()
        return onLocationChange(load)
    }, [])

    /* ===== 보호소 목록 (불러오는 중이면 null) ===== */
    const [shelters, setShelters] = useState<ShelterInfo[] | null>(null)
    const [error, setError] = useState(false)
    const [visible, setVisible] = useState(PAGE_SIZE)           // 보여주는 개수
    const [selectedId, setSelectedId] = useState("")            // 고른 보호소 번호 ("" = 목록 첫 번째)

    /* 지역이 바뀌면 보호소 목록을 다시 불러옴 */
    useEffect(() => {
        let cancelled = false        // 지역을 빨리 바꿨을 때 늦게 온 이전 응답은 버림
        fetchShelters({ uprCd: uprCd || undefined, orgCd: orgCd || undefined })
            .then((items) => { if (!cancelled) setShelters(items) })
            .catch(() => { if (!cancelled) setError(true) })
        return () => { cancelled = true }
    }, [uprCd, orgCd])

    /* ===== 지역 안의 보호중 동물 전부 (보호소별 마릿수·종별·품종·많은 순에 씀) =====
       보호소마다 따로 묻지 않고, 한 번 받아서 화면에서 보호소별로 셈 (전국 3번 호출) */
    const [animals, setAnimals] = useState<AnimalItem[] | null>(null)
    const [animalError, setAnimalError] = useState(false)

    useEffect(() => {
        let cancelled = false
        fetchAllAnimals({ uprCd: uprCd || undefined, orgCd: orgCd || undefined })
            .then((items) => { if (!cancelled) setAnimals(items) })
            .catch(() => { if (!cancelled) setAnimalError(true) })
        return () => { cancelled = true }
    }, [uprCd, orgCd])

    /* 시·군·구 선택칸의 마릿수용: 고른 시·도 전체의 동물 (시·군·구를 골라도 다른 시·군·구 마릿수가 보이게)
       시·군·구를 고르기 전에는 위 목록과 같은 요청이라 저장된 것을 그대로 씀 (추가 호출 없음) */
    const [sidoAnimals, setSidoAnimals] = useState<{ uprCd: string, items: AnimalItem[] } | null>(null)
    useEffect(() => {
        if (!uprCd) return
        let cancelled = false
        fetchAllAnimals({ uprCd })
            .then((items) => { if (!cancelled) setSidoAnimals({ uprCd, items }) })
            .catch(() => {})            // 실패하면 마릿수만 안 보임
        return () => { cancelled = true }
    }, [uprCd])

    /* 목록이 바뀌면 처음 6곳부터, 첫 번째 보호소를 고른 상태로 */
    const resetView = () => {
        setVisible(PAGE_SIZE)
        setSelectedId("")
    }

    /* 지역을 바꾸면 목록을 비워 "불러오는 중"을 보여줌 */
    const resetList = () => {
        setShelters(null)
        setError(false)
        setAnimals(null)
        setAnimalError(false)
        resetView()
    }

    /* 시·도를 바꾸면 시·군·구는 처음으로 */
    const selectSido = (code: string) => {
        resetList()
        setUprCd(code)
        setOrgCd("")
        setSigunguList([])
    }

    /* 내 위치 지역으로 보기 (이름으로 코드를 찾음, 같은 시·도면 바로 시·군·구만) */
    const pickArea = (area: MyArea) => {
        const sido = sidoList.find((item) => item.orgdownNm === area.sidoName)
        if (!sido) return
        if (sido.orgCd === uprCd) {
            /* 같은 시·도: 시·군·구만 바꿈 — 이미 그 지역이면 아무것도 안 함 (같은 값으로 목록을 비우면 다시 불러오지 않아 "불러오는 중"에 멈췄음) */
            const target = area.sigunguName ? sigunguList.find((item) => item.orgdownNm === area.sigunguName)?.orgCd ?? "" : ""
            if (target !== orgCd) selectSigungu(target)
            return
        }
        pendingSigungu.current = area.sigunguName
        selectSido(sido.orgCd)
    }

    const selectSigungu = (code: string) => {
        resetList()
        setOrgCd(code)
    }

    /* 종을 바꾸면 품종은 처음으로 */
    const selectSpecies = (item: string) => {
        if (item === species) return
        resetView()
        setSpecies(item)
        setKind("")
    }

    const selectKind = (code: string) => {
        resetView()
        setKind(code)
    }

    const selectSort = (value: string) => {
        resetView()
        setSort(value)
    }

    /* 분류 초기화: 지역·종별·품종·추천순서 모두 처음으로 */
    const resetFilter = () => {
        if (uprCd || orgCd) resetList()
        else resetView()
        setUprCd("")
        setOrgCd("")
        setSigunguList([])
        setSpecies("전체")
        setKind("")
        setSort("거리순")
        setOnlyWithAnimals(true)
        setOnlyOpen(false)
    }

    const toggleOnlyWithAnimals = () => {
        resetView()
        setOnlyWithAnimals(!onlyWithAnimals)
    }

    const toggleOnlyOpen = () => {
        resetView()
        setOnlyOpen(!onlyOpen)
    }

    /* 거리순은 내 위치를 알 때만 (모르면 이름순) */
    const sortBy = sort === "거리순" && !me ? "이름순" : sort
    const distanceOf = (info: ShelterInfo) => distanceKm(info, me ?? null)

    /* 품종 선택칸 목록: 고른 종의 품종을 마릿수가 많은 순으로 (0마리 품종은 빠짐) */
    const kindList = animals ? breedCounts(animals, species) : []

    /* 보호소별 마릿수: 고른 종·품종에 맞는 보호중 동물만 셈 */
    const counts = animals ? countByShelter(animals.filter((item) => matchesFilter(item, species, kind))) : {}
    /* 종·품종을 골랐거나 "아이가 있는 곳만"·많은 순이면 마릿수가 있어야 목록을 만들 수 있음 */
    const filtering = species !== "전체" || kind !== ""
    const hideEmpty = filtering || onlyWithAnimals          // 종·품종을 고르면 저절로 아이가 있는 곳만
    const needCounts = hideEmpty || sortBy === "보호 동물 많은 순"

    /* 아이가 있는 곳만: 고른 종·품종의 아이를 실제로 보호 중인 보호소만 (아니면 전부) */
    const filtered = (shelters ?? [])
        .filter((info) => !hideEmpty || animalError || (counts[info.careRegNo] ?? 0) > 0)
        .filter((info) => !onlyOpen || isOpenNow(info))
        .sort((a, b) => {
            if (sortBy === "거리순") return (distanceOf(a) ?? Infinity) - (distanceOf(b) ?? Infinity)
            if (sortBy === "보호 동물 많은 순") return (counts[b.careRegNo] ?? 0) - (counts[a.careRegNo] ?? 0)
            return a.careNm.localeCompare(b.careNm, "ko")
        })
    const shown = filtered.slice(0, visible)
    const selected = shown.find((info) => info.careRegNo === selectedId) ?? shown[0]

    /* 배지 글자: "보호 중 N마리" (종·품종을 고르면 "강아지 보호 중 N마리", "푸들 보호 중 N마리") */
    const kindName = kindList.find((item) => item.kindCd === kind)?.kindNm
    const countLabel = kindName ?? (species !== "전체" ? species : "")
    const countText = (careRegNo: string) => {
        if (animalError) return `${countLabel} 보호 중 -`.trim()
        if (!animals) return `${countLabel} 보호 중 …`.trim()
        return `${countLabel} 보호 중 ${(counts[careRegNo] ?? 0).toLocaleString()}마리`.trim()
    }

    /* 목록을 만들 준비가 됐는지 (마릿수가 필요하면 동물 목록까지 받아야 함) */
    const listLoading = !shelters || (needCounts && !animals && !animalError)

    /* 개수 줄의 지역 이름 */
    const sidoName = sidoList.find((item) => item.orgCd === uprCd)?.orgdownNm

    /* 시·군·구 선택칸의 마릿수 (품종 선택칸처럼 "강남구 (12마리)" · 고른 종·품종에 맞는 보호 중 동물 · 사용자 요청 2026-11-06)
       동물의 관할(orgNm, 예: "서울특별시 강남구")이 그 시·군·구로 시작하면 그 시·군·구로 셈 */
    const sigunguAnimals = sidoAnimals?.uprCd === uprCd ? sidoAnimals.items.filter((item) => matchesFilter(item, species, kind)) : null
    const sigunguCount = (name: string) => {
        if (!sigunguAnimals || !sidoName) return undefined
        const key = `${sidoName} ${name}`
        return sigunguAnimals.filter((item) => item.orgNm === key || item.orgNm?.startsWith(`${key} `)).length
    }
    const withCount = (label: string, count: number | undefined) => (count === undefined ? label : `${label} (${count.toLocaleString()}마리)`)
    const sigunguName = sigunguList.find((item) => item.orgCd === orgCd)?.orgdownNm
    const regionName = sidoName ? [sidoName, sigunguName].filter(Boolean).join(" ") : "전국"

    const selectedDistance = selected ? distanceText(distanceOf(selected)) : undefined

    return (
        <div className="Shelter">
            {/* ===== 제목 + 개수 (동물찾기와 같은 모양: 제목 아래 줄에 "[지역] 보호소 N곳") ===== */}
            <div className="Shelter-head">
                <div>
                    <h1>보호소 찾기</h1>
                    <p>{regionName} 보호소 <b>{!listLoading ? `${filtered.length.toLocaleString()}곳` : "…"}</b>에서 아이들이 기다리고 있어요.</p>
                </div>
            </div>

            {/* ===== 분류 (동물찾기와 같은 공통 Filter 모양 — 사용자 요청 2026-11-06) =====
                1줄 지역 · 내 위치 줄 · 2줄 종 + 품종 + 분류초기화 */}
            <section className="Filter">
                <div className="Filter-row">
                    <b>지역</b>
                    <select aria-label="시·도" value={uprCd} onChange={(e) => selectSido(e.target.value)}>
                        <option value="">전국</option>
                        {sidoList.map((item) => (
                            <option key={item.orgCd} value={item.orgCd}>{item.orgdownNm}</option>
                        ))}
                    </select>
                    {/* 시·도를 고르면 시·군·구를 고를 수 있음 (마릿수 = 고른 종·품종의 보호 중 동물) */}
                    <select aria-label="시·군·구" value={orgCd} onChange={(e) => selectSigungu(e.target.value)} disabled={!uprCd}>
                        <option value="">{uprCd ? withCount("전체 시·군·구", sigunguAnimals?.length) : "시·군·구"}</option>
                        {sigunguList.map((item) => (
                            <option key={item.orgCd} value={item.orgCd}>{withCount(item.orgdownNm, sigunguCount(item.orgdownNm))}</option>
                        ))}
                    </select>
                    <span>지역을 고르면 그 지역 보호소만 보여요</span>
                </div>
                {/* 현재지역 · 선호지역 · 위치 다시 찾기 */}
                <MyLocationBar onPick={pickArea} />
                <div className="Filter-row">
                    <div className="Filter-species-group">
                        <b>종</b>
                        <div className="Filter-species">
                            {speciesList.map((item) => (
                                <button
                                    key={item}
                                    className={species === item ? "active" : ""}
                                    onClick={() => selectSpecies(item)}
                                >
                                    {item}
                                </button>
                            ))}
                        </div>
                    </div>
                    <label className="Filter-breed">
                        품종
                        {/* 종(강아지·고양이·기타)을 고르면 그 종의 품종을 고를 수 있음 → 그 품종을 보호 중인 보호소만 보임 */}
                        <select value={kind} onChange={(e) => selectKind(e.target.value)} disabled={species === "전체"}>
                            <option value="">{species === "전체" ? "종을 먼저 골라 주세요" : "전체 품종"}</option>
                            {kindList.map((item) => (
                                <option key={item.kindCd} value={item.kindCd}>{item.kindNm} ({item.count.toLocaleString()}마리)</option>
                            ))}
                        </select>
                    </label>
                    <button className="Filter-reset" onClick={resetFilter}>
                        <img src={baseUrl("/img/icons/animal/reset.svg")} alt="" />
                        분류초기화
                    </button>
                </div>
                {/* 3줄: 조건 체크박스 (분류 맨 아래 — 사용자 요청 2026-11-06) */}
                <div className="Filter-row">
                    <b>조건</b>
                    {/* 종·품종을 고르면 이미 아이가 있는 곳만 보이므로 흐리게(고를 수 없게) */}
                    <label className={filtering ? "Shelter-only disabled" : "Shelter-only"}>
                        <input
                            type="checkbox"
                            checked={hideEmpty}
                            disabled={filtering}
                            onChange={toggleOnlyWithAnimals}
                        />
                        보호 중인 아이가 있는 곳만
                    </label>
                    {/* 지금 운영 중인 곳만 (공휴일은 데이터에 없어 반영되지 않음 — 작은 글자로 안내) */}
                    <label className="Shelter-only" title="평일·주말 운영시간과 휴무 요일로 판단해요">
                        <input type="checkbox" checked={onlyOpen} onChange={toggleOnlyOpen} />
                        지금 운영 중인 곳만
                        <small>공휴일은 반영되지 않아요</small>
                    </label>
                </div>
                {/* (품종 설명은 데이터가 없어서 뺌 — 사용자 결정 2026-11-05, 동물찾기에서도 2026-11-06 제외) */}
            </section>

            {/* ===== 탭 + 정렬 (동물찾기의 동물별|보호소별 · 정렬 줄과 같은 모양) ===== */}
            <div className="Filter-bar">
                <nav className="Filter-tabs">
                    {tabs.map((item) => (
                        <Link to={item.to} key={item.key} className={item.key === "shelter" ? "active" : ""}>
                            {item.name}
                        </Link>
                    ))}
                </nav>
                <div className="Filter-bar-right">
                    <label className="Filter-sort">
                        정렬
                        <select value={sortBy} onChange={(e) => selectSort(e.target.value)}>
                            {/* 위치 권한을 거부하면 거리순은 고를 수 없음 (이름순으로 보여줌) */}
                            <option value="거리순" disabled={me === null}>거리순</option>
                            <option value="보호 동물 많은 순">보호 동물 많은 순</option>
                            <option value="이름순">이름순</option>
                        </select>
                    </label>
                </div>
            </div>

            {/* ===== 목록 + 오른쪽 패널 ===== */}
            <div className="Shelter-content">
                <div className="Shelter-list">

                    {error ? (
                        <DataState type="error" />
                    ) : listLoading ? (
                        <DataState type="loading" message="보호소를 불러오고 있어요…" />
                    ) : filtered.length === 0 ? (
                        <DataState type="empty" message="조건에 맞는 보호소가 없어요" />
                    ) : (
                        shown.map((info) => {
                            const distance = distanceText(distanceOf(info))
                            return (
                                /* 카드를 누르면 오른쪽 패널이 그 보호소로 바뀜 (선택된 카드는 분홍 테두리) */
                                <article
                                    key={info.careRegNo}
                                    className={info === selected ? "Shelter-card selected" : "Shelter-card"}
                                    onClick={() => setSelectedId(info.careRegNo)}
                                >
                                    <span className="Shelter-card-icon">
                                        <img src={baseUrl("/img/icons/facility/house.svg")} alt="" />
                                    </span>
                                    <div className="Shelter-card-text">
                                        <div className="Shelter-card-title">
                                            <strong>{info.careNm}</strong>
                                            <span className="Shelter-badge">{countText(info.careRegNo)}</span>
                                        </div>
                                        <p>{info.orgNm}{distance && <> · <b>{distance}</b></>}</p>
                                        <p>{todayText(info)} · {openText(info)}</p>
                                    </div>
                                    {/* 보호소 찜 (누르면 찜 ↔ 해제, 카드 선택은 되지 않음) */}
                                    <LikeButton kind="shelter" id={info.careRegNo} data={{ name: info.careNm, area: info.orgNm, address: info.careAddr, tel: info.careTel }} className="Shelter-card-like" />
                                </article>
                            )
                        })
                    )}

                    {/* 아직 안 보여준 보호소가 있으면 6곳씩 더 */}
                    {filtered.length > visible && (
                        <button className="Shelter-more" onClick={() => setVisible(visible + PAGE_SIZE)}>
                            보호소 더 보기
                        </button>
                    )}
                </div>

                {/* 목록이 길어지면 스크롤을 따라옴 (position: sticky) · 고른 보호소가 없으면 숨김 */}
                {selected && (
                    <aside className="Shelter-panel">
                        <div className="Shelter-panel-head">
                            <div>
                                <div className="Shelter-panel-badges">
                                    {/* 보호 중 마릿수는 분홍 (운영 중 초록 배지와 구분) */}
                                    <span className="count">{countText(selected.careRegNo)}</span>
                                    {/* 운영 중이면 초록, 운영 종료·휴무면 회색 */}
                                    <span className={isOpenNow(selected) ? "open" : "closed"}>{openText(selected)}</span>
                                </div>
                                <h2>{selected.careNm}</h2>
                            </div>
                            {/* 보호소 찜 (왼쪽 카드의 하트와 같이 바뀜) */}
                            <LikeButton kind="shelter" id={selected.careRegNo} data={{ name: selected.careNm, area: selected.orgNm, address: selected.careAddr, tel: selected.careTel }} className="Shelter-panel-like" />
                        </div>

                        <dl className="Shelter-panel-info">
                            <dt>현주소</dt>
                            <dd>{selected.careAddr}{selectedDistance && ` · ${selectedDistance}`}</dd>
                            <dt>전화번호</dt>
                            <dd>{selected.careTel}</dd>
                            <dt>휴무일</dt>
                            <dd>{holidayText(selected.closeDay)}</dd>
                        </dl>

                        {/* 요일별 영업시간 바 (오늘 요일은 진한 분홍) */}
                        <div className="Shelter-panel-week">
                            <h3>영업시간</h3>
                            <ul>
                                {weekHours(selected).map((item, index) => (
                                    <li key={item.day} className={index === todayIndex() ? "today" : ""}>
                                        <strong>{item.day}</strong>
                                        {/* "~" 뒤에 보이지 않는 줄바꿈 자리를 넣어, 칸이 좁으면 두 줄로 나뉘게 함 */}
                                        <span>{item.time.replace("~", "~​")}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>

                        <div className="Shelter-panel-buttons">
                            <a href={`tel:${selected.careTel}`} className="call">
                                <img src={baseUrl("/img/icons/facility/phone.svg")} alt="" />
                                전화걸기
                            </a>
                            {/* 카카오맵 길찾기 (새 창) */}
                            <a href={directionsUrl(selected, me)} target="_blank" rel="noopener noreferrer" className="route">
                                <img src={baseUrl("/img/icons/facility/navigation.svg")} alt="" />
                                길찾기
                            </a>
                        </div>
                        <Link to={`/shelter/${selected.careRegNo}`} className="Shelter-panel-detail">
                            보호소 세부정보 보기
                        </Link>
                        {/* 카카오맵: 고른 보호소 핀 (좌표가 없는 보호소는 주소로 찾음)
                            내 위치 점은 뺌 — PC 브라우저 위치는 엉뚱한 곳일 때가 있음, 출발지는 길찾기(카카오맵 새 창)에서 (사용자 결정 2026-11-06) */}
                        <KakaoMap
                            className="Shelter-panel-map"
                            markers={selected.lat && selected.lng ? [{ lat: Number(selected.lat), lng: Number(selected.lng), label: selected.careNm }] : []}
                            address={selected.careAddr}
                            addressLabel={selected.careNm}
                            placeholder="보호소 위치"
                        />
                    </aside>
                )}
            </div>
        </div>
    )
}

export default Shelter
