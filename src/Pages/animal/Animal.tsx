import { useEffect, useRef, useState } from "react"
import { Link, useSearchParams } from "react-router"
import AnimalCard from "../../components/AnimalCard"
import DataState from "../../components/DataState"
import MyLocationBar from "../../components/MyLocation"
import { fetchAllAnimals, fetchAnimals, rememberOrder, type AnimalList } from "../../api/animal"
import { fetchSido, fetchSigungu, type SidoItem, type SigunguItem } from "../../api/filter"
import { fetchShelters } from "../../api/shelter"
import { breedCounts, ddayOf, matchesFilter, toCard, upkindCode, type AnimalItem } from "../../utils/animal"
import { distanceKm, distanceText, type ShelterInfo } from "../../utils/shelter"
import { getMyLocation, onLocationChange, type MyArea, type MyLocation } from "../../utils/location"
import "../../css/componeent/Filter.css"
import "../../css/Pages/animal/Animal.css"
import LikeButton from "../../components/LikeButton"
import { baseUrl } from "../../utils/baseUrl"

/* 한 페이지에 보여줄 동물 수 (4열 × 3줄) */
const PAGE_SIZE = 12

/* 보호소별 탭: 처음에 보여줄 보호소 수 ("보호소 더 보기"를 누를 때마다 이만큼 더) */
const GROUP_STEP = 5
/* 보호소 하나에 보여줄 동물 카드 수 */
const GROUP_CARDS = 4

/* 보호소별로 묶은 동물 */
type ShelterGroup = {
    careRegNo: string
    careNm: string
    orgNm: string
    items: AnimalItem[]
    distance?: number       // 내 위치를 알 때만 (km)
}

/* 페이지 탭 (?tab=shelter 이면 보호소별, 없으면 동물별) */
const tabs = [
    { key: "animal", name: "동물별", to: "/animal" },
    { key: "shelter", name: "보호소별", to: "/animal?tab=shelter" },
]

/* 종 선택 탭 */
const speciesList = ["전체", "강아지", "고양이", "기타"]

function Animal() {
    const [searchParams] = useSearchParams()
    const tab = searchParams.get("tab") === "shelter" ? "shelter" : "animal"

    /* ===== 분류 (지역 · 종 · 품종) ===== */
    const [uprCd, setUprCd] = useState("")          // 시·도 코드 ("" = 전국)
    const [orgCd, setOrgCd] = useState("")          // 시·군·구 코드 ("" = 시·도 전체)
    /* 메인 종별 바로가기에서 오면 ?species=강아지 처럼 종이 골라진 채로 시작 */
    const [species, setSpecies] = useState(() => {
        const start = searchParams.get("species") ?? ""
        return speciesList.includes(start) ? start : "전체"
    })
    const [kind, setKind] = useState("")            // 품종 코드 ("" = 전체 품종)

    /* 선택칸 목록 */
    const [sidoList, setSidoList] = useState<SidoItem[]>([])
    const [sigunguList, setSigunguList] = useState<SigunguItem[]>([])

    /* 시·도 목록: 처음 한 번 */
    useEffect(() => {
        fetchSido().then(setSidoList).catch(() => setSidoList([]))
    }, [])

    /* "내 위치 · 선호지역으로 보기"에서 고를 시·군·구 이름 (시·군·구 목록을 받은 뒤 고름) */
    const pendingSigungu = useRef<string | null>(null)

    /* 시·군·구 목록: 시·도를 고르면 (가정보호는 api/filter 에서 뺌) */
    useEffect(() => {
        if (!uprCd) return
        let cancelled = false        // 시·도를 빨리 바꿨을 때 이전 시·도의 목록은 버림
        fetchSigungu(uprCd)
            .then((items) => {
                if (cancelled) return
                setSigunguList(items)
                const wanted = pendingSigungu.current
                pendingSigungu.current = null
                const match = wanted ? items.find((item) => item.orgdownNm === wanted) : undefined
                if (match) setOrgCd(match.orgCd)
            })
            .catch(() => { if (!cancelled) setSigunguList([]) })
        return () => { cancelled = true }
    }, [uprCd])

    /* 페이지 번호 */
    const [page, setPage] = useState(1)

    /* 공고 데이터 — 품종을 고르지 않았을 때는 공공데이터에 한 페이지씩 물어봄 (불러오는 중이면 null) */
    const [apiList, setApiList] = useState<AnimalList | null>(null)
    const [apiError, setApiError] = useState(false)

    /* 동물별 정렬: latest = 최신순(공공데이터 순서), deadline = 마감임박순, near = 거리순 */
    const [animalSort, setAnimalSort] = useState("latest")

    /* 품종을 골랐거나 최신순이 아니면 받아 둔 목록에서 거르고 정렬함
       (공공데이터는 최신 공고 순으로만 주고, 일부 품종은 코드가 5자리라 품종 코드로 물으면 오류가 남) */
    const useLocal = kind !== "" || animalSort !== "latest"

    /* 분류·페이지가 바뀌면 공고 데이터를 다시 불러옴 (동물별 탭, 품종을 고르지 않았을 때) */
    useEffect(() => {
        if (tab !== "animal" || useLocal) return
        let cancelled = false        // 빨리 바꿨을 때 늦게 온 이전 응답은 버림
        fetchAnimals({ pageNo: page, numOfRows: PAGE_SIZE, upkind: upkindCode[species], uprCd, orgCd })
            .then((result) => { if (!cancelled) setApiList(result) })
            .catch(() => { if (!cancelled) setApiError(true) })
        return () => { cancelled = true }
    }, [tab, species, useLocal, uprCd, orgCd, page])

    /* ===== 지역 안의 보호중 동물 전부 (품종 선택칸 목록 + 보호소별 탭) =====
       지역 안의 보호중 동물을 전부 받아 품종별 마릿수를 세고, 보호소별 탭에서는 보호소별로 묶음 (불러오는 중이면 null)
       종·품종은 받은 뒤 화면에서 거르므로, 종·품종을 바꿔도 다시 부르지 않음 (보호소찾기와 같은 목록을 저장해 두고 같이 씀) */
    const [groupList, setGroupList] = useState<AnimalItem[] | null>(null)
    const [groupError, setGroupError] = useState(false)
    const [shelterSort, setShelterSort] = useState("count")       // count = 동물 많은 순, near = 가까운 순
    const [visibleGroups, setVisibleGroups] = useState(GROUP_STEP)
    const [closedGroups, setClosedGroups] = useState<string[]>([])  // 접은 보호소 번호

    /* 가까운 순·거리순: 내 위치 + 보호소 위치(동물보호센터 정보)
       내 위치: undefined = 아직 안 물어봄, null = 거부·실패 */
    const [myLocation, setMyLocation] = useState<MyLocation | null | undefined>(undefined)
    const [shelterInfos, setShelterInfos] = useState<ShelterInfo[]>([])

    /* 지역이 바뀌면 다시 불러옴 (두 탭 모두: 품종 선택칸에 마릿수가 필요해서) */
    useEffect(() => {
        let cancelled = false
        fetchAllAnimals({ uprCd: uprCd || undefined, orgCd: orgCd || undefined })
            .then((items) => { if (!cancelled) setGroupList(items) })
            .catch(() => { if (!cancelled) setGroupError(true) })
        return () => { cancelled = true }
    }, [uprCd, orgCd])

    /* 품종 선택칸 목록: 고른 종의 품종을 마릿수가 많은 순으로 (0마리 품종은 빠짐) */
    const kindList = groupList ? breedCounts(groupList, species) : []

    /* 동물별 탭에 보여줄 목록: 품종을 골랐으면 받아 둔 목록을 거르고 페이지만큼 자름, 아니면 공공데이터 결과 */
    const localFiltered = useLocal && groupList ? groupList.filter((item) => matchesFilter(item, species, kind)) : null
    if (localFiltered && animalSort === "deadline") {
        /* 마감임박순: 공고가 남은 아이를 마감이 가까운 순으로, 공고가 끝난 아이는 그 뒤에 */
        const rank = (item: AnimalItem) => (ddayOf(item.noticeEdt) < 0 ? Infinity : ddayOf(item.noticeEdt))
        localFiltered.sort((a, b) => rank(a) - rank(b))
    } else if (localFiltered && animalSort === "near" && myLocation) {
        /* 거리순: 보호소가 가까운 순 (보호소 위치를 모르는 아이는 뒤로) */
        const distanceOf = (item: AnimalItem) => {
            const info = shelterInfos.find((other) => other.careRegNo === item.careRegNo)
            return (info && distanceKm(info, myLocation)) ?? Infinity
        }
        localFiltered.sort((a, b) => distanceOf(a) - distanceOf(b))
    }
    const list: AnimalList | null = useLocal
        ? (localFiltered ? { items: localFiltered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), totalCount: localFiltered.length } : null)
        : apiList
    const error = useLocal ? groupError : apiError

    /* 화면에서 정렬한 목록이면 그 순서를 세부 페이지의 이전글/다음글로 */
    const localOrder = useLocal && list ? list.items.map((item) => item.desertionNo).join(",") : ""
    useEffect(() => {
        if (localOrder) rememberOrder(localOrder.split(","))
    }, [localOrder])

    /* 가까운 순을 고르면 위치 권한을 묻고, 지역의 보호소 위치를 불러옴 */
    useEffect(() => {
        const needNear = (tab === "shelter" && shelterSort === "near") || (tab === "animal" && animalSort === "near")
        if (!needNear) return
        let cancelled = false
        const loadLocation = () => { getMyLocation().then((location) => { if (!cancelled) setMyLocation(location) }) }
        loadLocation()
        const stop = onLocationChange(loadLocation)          // "위치 다시 찾기"를 누르면 거리도 다시
        fetchShelters({ uprCd, orgCd })
            .then((items) => { if (!cancelled) setShelterInfos(items) })
            .catch(() => { if (!cancelled) setShelterInfos([]) })
        return () => {
            cancelled = true
            stop()
        }
    }, [tab, shelterSort, animalSort, uprCd, orgCd])

    /* 고른 종·품종에 맞는 동물만 보호소별로 묶고 정렬 */
    const groupItems = (groupList ?? []).filter((item) => matchesFilter(item, species, kind))
    const groups: ShelterGroup[] = []
    groupItems.forEach((item) => {
        let group = groups.find((other) => other.careRegNo === item.careRegNo)
        if (!group) {
            const info = shelterInfos.find((other) => other.careRegNo === item.careRegNo)
            group = { careRegNo: item.careRegNo, careNm: item.careNm, orgNm: item.orgNm, items: [], distance: info ? distanceKm(info, myLocation ?? null) : undefined }
            groups.push(group)
        }
        group.items.push(item)
    })
    if (shelterSort === "near" && myLocation) {
        /* 위치를 모르는 보호소는 뒤로 */
        groups.sort((a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity))
    } else {
        groups.sort((a, b) => b.items.length - a.items.length)
    }

    /* 보호소 하나 접기·펼치기 */
    const toggleGroup = (careRegNo: string) => {
        setClosedGroups(closedGroups.includes(careRegNo) ? closedGroups.filter((no) => no !== careRegNo) : [...closedGroups, careRegNo])
    }

    /* 새로 불러오기 전에 목록을 비워 "불러오는 중"을 보여주고 1페이지로 */
    const resetList = (nextPage = 1) => {
        setApiList(null)
        setApiError(false)
        setPage(nextPage)
        setVisibleGroups(GROUP_STEP)
    }

    /* 지역이 바뀔 때만 보호소별 목록을 비움 (종·품종은 받아 둔 목록에서 거름) */
    const resetGroups = () => {
        setGroupList(null)
        setGroupError(false)
    }

    /* 시·도를 바꾸면 시·군·구는 처음으로 */
    const selectSido = (code: string) => {
        resetList()
        resetGroups()
        setUprCd(code)
        setOrgCd("")
        setSigunguList([])
    }

    const selectSigungu = (code: string) => {
        resetList()
        resetGroups()
        setOrgCd(code)
    }

    /* 현재지역 · 선호지역으로 보기 (공통 "내 위치" 줄, 보호소·병원 찾기와 같음 — 사용자 요청 2026-11-06)
       이름으로 코드를 찾음 · 같은 시·도면 시·군·구만 바꿈 · 이미 그 지역이면 아무것도 안 함 */
    const pickArea = (area: MyArea) => {
        const sido = sidoList.find((item) => item.orgdownNm === area.sidoName)
        if (!sido) return
        if (sido.orgCd === uprCd) {
            const target = area.sigunguName ? sigunguList.find((item) => item.orgdownNm === area.sigunguName)?.orgCd ?? "" : ""
            if (target !== orgCd) selectSigungu(target)
            return
        }
        pendingSigungu.current = area.sigunguName
        selectSido(sido.orgCd)
    }

    /* 종을 바꾸면 품종은 처음으로 */
    const selectSpecies = (item: string) => {
        if (item === species) return
        resetList()
        setSpecies(item)
        setKind("")
    }

    const selectKind = (code: string) => {
        resetList()
        setKind(code)
    }

    /* 정렬을 바꾸면 1페이지부터 */
    const selectAnimalSort = (value: string) => {
        resetList()
        setAnimalSort(value)
    }

    /* 분류 초기화: 지역·종·품종 모두 처음으로 */
    const resetFilter = () => {
        resetList()
        if (uprCd || orgCd) resetGroups()
        setUprCd("")
        setOrgCd("")
        setSigunguList([])
        setSpecies("전체")
        setKind("")
    }

    /* 제목 옆에 보여줄 지역 이름 */
    const sidoName = sidoList.find((item) => item.orgCd === uprCd)?.orgdownNm
    const sigunguName = sigunguList.find((item) => item.orgCd === orgCd)?.orgdownNm
    const regionName = sidoName ? [sidoName, sigunguName].filter(Boolean).join(" ") : "전국"

    /* 페이지 번호: 지금 페이지 주변 5개만 보여줌 */
    const totalPages = list ? Math.max(Math.ceil(list.totalCount / PAGE_SIZE), 1) : 1
    const firstPage = Math.max(1, Math.min(page - 2, totalPages - 4))
    const pageNumbers = Array.from({ length: Math.min(5, totalPages) }, (_, index) => firstPage + index)
    const movePage = (next: number) => {
        resetList(next)
        window.scrollTo(0, 0)
    }

    return (
        <div className="Animal">
            <div className="Animal-title">
                <h1>동물찾기</h1>
                {tab === "animal" ? (
                    /* 지금 분류에 맞는 전체 마릿수 */
                    <p>{regionName} <b>{list ? `${list.totalCount.toLocaleString()}마리` : "…"}</b>가 가족을 기다리고 있어요.</p>
                ) : (
                    /* 보호소 수와 전체 마릿수 */
                    <p>{regionName} · 보호소 <b>{groupList ? `${groups.length.toLocaleString()}곳` : "…"}</b>에서 <b>{groupList ? `${groupItems.length.toLocaleString()}마리` : "…"}</b>가 가족을 기다리고 있어요.</p>
                )}
            </div>

            {/* ===== 분류 (항목이 늘어날 수 있어 줄바꿈 허용 · 공통 css/componeent/Filter.css — 보호소·병원 찾기와 같은 모양) ===== */}
            <section className="Filter">
                <div className="Filter-row">
                    <b>지역</b>
                    <select aria-label="시·도" value={uprCd} onChange={(e) => selectSido(e.target.value)}>
                        <option value="">전국</option>
                        {sidoList.map((item) => (
                            <option key={item.orgCd} value={item.orgCd}>{item.orgdownNm}</option>
                        ))}
                    </select>
                    {/* 시·도를 고르면 시·군·구를 고를 수 있음 */}
                    <select aria-label="시·군·구" value={orgCd} onChange={(e) => selectSigungu(e.target.value)} disabled={!uprCd}>
                        <option value="">{uprCd ? "전체 시·군·구" : "시·군·구"}</option>
                        {sigunguList.map((item) => (
                            <option key={item.orgCd} value={item.orgCd}>{item.orgdownNm}</option>
                        ))}
                    </select>
                    <span>지역을 고르면 그 지역 동물만 보여요</span>
                </div>
                {/* 현재지역 · 선호지역 · 위치 다시 찾기 (선호동물만 보기는 넣지 않음 — 마이페이지 선호 탭과 겹쳐서, 사용자 결정 2026-11-06) */}
                <MyLocationBar onPick={pickArea} />
                <div className="Filter-row">
                    <div className="Filter-species-group">
                        <b>종</b>
                        {/* 종 선택 언더바 탭 (보호소찾기·보호소세부와 같은 모양) */}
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
                        {/* 종(강아지·고양이·기타)을 고르면 그 종의 품종을 고를 수 있음 */}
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
                {/* (품종 설명 칸은 뺌 — 데이터를 직접 만들기 어려워서 기능 제외, 사용자 결정 2026-11-06) */}
            </section>

            {/* ===== 탭 + 정렬 ===== */}
            <div className="Filter-bar">
                <nav className="Filter-tabs">
                    {tabs.map((item) => (
                        <Link to={item.to} key={item.key} className={tab === item.key ? "active" : ""}>
                            {item.name}
                        </Link>
                    ))}
                </nav>
                <label className="Filter-sort">
                    정렬
                    {tab === "animal" ? (
                        /* 마감임박순·거리순은 받아 둔 보호중 동물 전체를 화면에서 정렬함 */
                        /* 위치 권한을 거부하면 최신순으로 보여줌 (받아 둔 목록 순서 = 공공데이터 순서) */
                        <select value={animalSort === "near" && myLocation === null ? "latest" : animalSort} onChange={(e) => selectAnimalSort(e.target.value)}>
                            <option value="latest">최신순</option>
                            <option value="deadline">마감임박순</option>
                            {/* 처음 고를 때 브라우저가 위치 권한을 물어봄 · 거부하면 고를 수 없음 */}
                            <option value="near" disabled={myLocation === null}>거리순{myLocation === null ? " (위치 권한 필요)" : ""}</option>
                        </select>
                    ) : (
                        <select value={shelterSort} onChange={(e) => { setShelterSort(e.target.value); setVisibleGroups(GROUP_STEP) }}>
                            <option value="count">동물 많은 순</option>
                            {/* 처음 고를 때 브라우저가 위치 권한을 물어봄 */}
                            <option value="near">가까운 순</option>
                        </select>
                    )}
                </label>
            </div>

            {tab === "animal" ? (
                /* ===== 동물별 ===== */
                <>
                    <div className="Animal-list">
                        {error ? (
                            <DataState type="error" />
                        ) : !list ? (
                            <DataState type="loading" />
                        ) : list.items.length === 0 ? (
                            <DataState type="empty" />
                        ) : (
                            list.items.map((item) => <AnimalCard key={item.desertionNo} {...toCard(item)} />)
                        )}
                    </div>

                    {/* 페이지 번호 (전체 마릿수 ÷ 한 페이지 개수) */}
                    {list && list.totalCount > PAGE_SIZE && (
                        <nav className="Animal-pages" aria-label="페이지">
                            <button aria-label="이전 페이지" disabled={page === 1} onClick={() => movePage(page - 1)}>‹</button>
                            {pageNumbers.map((number) => (
                                <button
                                    key={number}
                                    className={number === page ? "active" : ""}
                                    aria-current={number === page ? "page" : undefined}
                                    onClick={() => movePage(number)}
                                >
                                    {number}
                                </button>
                            ))}
                            <button aria-label="다음 페이지" disabled={page === totalPages} onClick={() => movePage(page + 1)}>›</button>
                        </nav>
                    )}
                </>
            ) : (
                /* ===== 보호소별 ===== */
                <>
                    {groupError ? (
                        <DataState type="error" />
                    ) : !groupList ? (
                        <DataState type="loading" />
                    ) : groups.length === 0 ? (
                        <DataState type="empty" />
                    ) : (
                        groups.slice(0, visibleGroups).map((group) => {
                            const open = !closedGroups.includes(group.careRegNo)
                            return (
                                <section className={open ? "Animal-group open" : "Animal-group"} key={group.careRegNo}>
                                    <div className="Animal-group-head">
                                        <span className="Animal-group-icon">
                                            <img src={baseUrl("/img/icons/facility/house.svg")} alt="" />
                                        </span>
                                        <div className="Animal-group-name">
                                            <Link to={`/shelter/${group.careRegNo}`}>{group.careNm}</Link>
                                            <p>{group.orgNm}{group.distance !== undefined && ` · ${distanceText(group.distance)}`}</p>
                                        </div>
                                        <div className="Animal-group-count">
                                            <p>조건에 맞는 아이</p>
                                            <b>{group.items.length.toLocaleString()}마리</b>
                                        </div>
                                        {/* 보호소 찜 (마이페이지 선호 > 보호소) */}
                                        <LikeButton
                                            kind="shelter"
                                            id={group.careRegNo}
                                            data={{ name: group.careNm, area: group.orgNm }}
                                            className="Animal-group-like"
                                        />
                                        <Link to={`/shelter/${group.careRegNo}`} className="Animal-group-button">이 보호소 동물만 보기</Link>
                                        <button className="Animal-group-button" onClick={() => toggleGroup(group.careRegNo)}>
                                            {open ? "접기 ▲" : "펼치기 ▼"}
                                        </button>
                                    </div>
                                    {open && (
                                        /* 보호소마다 앞의 몇 마리만 (전체는 "이 보호소 동물만 보기") */
                                        <div className="Animal-group-list">
                                            {group.items.slice(0, GROUP_CARDS).map((item) => {
                                                const card = toCard(item)
                                                return <AnimalCard key={item.desertionNo} to={card.to} photo={card.photo} dday={card.dday} breed={card.breed} info={card.info} status={card.status} animal={card.animal} compact />
                                            })}
                                        </div>
                                    )}
                                </section>
                            )
                        })
                    )}

                    {/* 보호소 더 보기 (5곳씩) */}
                    {groups.length > visibleGroups && (
                        <button className="Animal-more" onClick={() => setVisibleGroups(visibleGroups + GROUP_STEP)}>
                            보호소 더 보기
                        </button>
                    )}                </>
            )}
        </div>
    )
}

export default Animal
