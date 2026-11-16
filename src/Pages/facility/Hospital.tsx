import { useEffect, useRef, useState } from "react"
import { Link } from "react-router"
import DataState from "../../components/DataState"
import LikeButton from "../../components/LikeButton"
import MyLocationBar from "../../components/MyLocation"
import KakaoMap from "../../components/KakaoMap"
import type { MyArea } from "../../utils/location"
import { fetchHospitals } from "../../api/hospital"
import { fetchSido, fetchSigungu, type SidoItem, type SigunguItem } from "../../api/filter"
import { useAuth } from "../../context/authContext"
import { getMyLocation, onLocationChange, type MyLocation } from "../../utils/location"
import { distanceText } from "../../utils/shelter"
import { hospitalDirectionsUrl, hospitalDistance, hospitalLike, type Hospital as HospitalInfo } from "../../utils/hospital"
import { baseUrl } from "../../utils/baseUrl"
/* 보호소 찾기와 같은 모양 → 보호소 CSS(Shelter-*)를 같이 쓰고, 병원에만 있는 것만 Hospital.css */
import "../../css/componeent/Filter.css"
import "../../css/Pages/facility/Shelter.css"
import "../../css/Pages/facility/Hospital.css"

/* 한 번에 보여줄 병원 수 ("병원 더 보기"를 누르면 이만큼 더) */
const PAGE_SIZE = 6

/* 보호소 | 병원 전환 (사이트 공통 탭 모양) */
const tabs = [
    { key: "shelter", name: "보호소", to: "/shelter" },
    { key: "hospital", name: "병원", to: "/hospital" },
]

/* 병원 찾기 (행정안전부 동물병원 조회 서비스)
   ※ 데이터에 영업시간·휴무일·진료 가능한 동물이 없어서 그 칸과 필터는 뺌 (사용자 결정 2026-11-05)
   ※ 24시 배지 · 영업 중 배지 · 영업시간 안내도 뺌 (영업 정보가 없어서, 2026-11-06)
   ※ 병원이 많아서(전국 5,495곳) 전국은 보여주지 않고 시·도를 골라야 보임 */
function Hospital() {
    const { user } = useAuth()

    /* ===== 분류 (지역 · 추천순서) ===== */
    const [pickedUprCd, setUprCd] = useState("")    // 직접 고른 시·도 코드
    const [pickedOrgCd, setOrgCd] = useState("")    // 직접 고른 시·군·구 코드 ("" = 시·도 전체)
    const [picked, setPicked] = useState(false)     // 지역을 직접 골랐는지 (고르기 전에는 저장한 지역을 씀)
    const [sort, setSort] = useState("거리순")

    /* 선택칸 목록 */
    const [sidoList, setSidoList] = useState<SidoItem[]>([])
    const [sigunguList, setSigunguList] = useState<{ uprCd: string, items: SigunguItem[] } | null>(null)

    useEffect(() => {
        fetchSido().then(setSidoList).catch(() => setSidoList([]))
    }, [])

    /* 처음에는 로그인한 사람의 저장한 지역 (목록의 이름으로 코드를 찾음 · 로그인 정보가 늦게 와도 맞춰짐) */
    const savedUprCd = user?.sidoName ? sidoList.find((item) => item.orgdownNm === user.sidoName)?.orgCd ?? "" : ""
    const uprCd = picked ? pickedUprCd : savedUprCd
    const sigunguItems = sigunguList?.uprCd === uprCd ? sigunguList.items : []
    const savedOrgCd = user?.sigunguName ? sigunguItems.find((item) => item.orgdownNm === user.sigunguName)?.orgCd ?? "" : ""
    const orgCd = picked ? pickedOrgCd : savedOrgCd

    /* "내 위치: … 근처 · 이 지역으로 보기"에서 고를 시·군·구 이름 (시·군·구 목록을 받은 뒤 고름) */
    const pendingSigungu = useRef<string | null>(null)

    /* 시·군·구 목록: 시·도가 정해지면 */
    useEffect(() => {
        if (!uprCd) return
        let cancelled = false
        fetchSigungu(uprCd)
            .then((items) => {
                if (cancelled) return
                setSigunguList({ uprCd, items })
                /* "이 지역으로 보기"로 바꿨으면 그 시·군·구도 골라 둠 */
                const wanted = pendingSigungu.current
                pendingSigungu.current = null
                const match = wanted ? items.find((item) => item.orgdownNm === wanted) : undefined
                if (match) setOrgCd(match.orgCd)
            })
            .catch(() => { if (!cancelled) setSigunguList({ uprCd, items: [] }) })
        return () => { cancelled = true }
    }, [uprCd])

    /* 내 위치 (undefined = 아직 묻는 중, null = 거부·실패 → 이름순) · "위치 다시 찾기"를 누르면 다시 받음 */
    const [me, setMe] = useState<MyLocation | null | undefined>(undefined)
    useEffect(() => {
        const load = () => { getMyLocation().then(setMe) }
        load()
        return onLocationChange(load)
    }, [])

    /* 지역 이름 (병원 주소 앞부분으로 찾음: "서울특별시 강남구") */
    const sidoName = sidoList.find((item) => item.orgCd === uprCd)?.orgdownNm
    const sigunguName = sigunguItems.find((item) => item.orgCd === orgCd)?.orgdownNm
    /* 저장한 지역으로 시작할 때는 선택칸 목록을 기다리지 않고 저장한 이름으로 바로 찾음 (빨리 보이게) */
    const savedArea = [user?.sidoName, user?.sigunguName].filter(Boolean).join(" ")
    const pickedArea = sidoName ? [sidoName, orgCd ? sigunguName : ""].filter(Boolean).join(" ") : ""
    const area = !picked && savedArea ? savedArea : pickedArea
    /* 직접 고른 시·군·구의 이름을 아직 모르면(목록 받는 중) 기다림 */
    const areaReady = !picked && savedArea ? true : Boolean(sidoName) && (!orgCd || Boolean(sigunguName))

    /* ===== 병원 목록 (불러오는 중이면 null) ===== */
    const [hospitals, setHospitals] = useState<{ area: string, list: HospitalInfo[] } | null>(null)
    const [errorArea, setErrorArea] = useState("")
    const [visible, setVisible] = useState(PAGE_SIZE)
    const [selectedId, setSelectedId] = useState("")

    useEffect(() => {
        if (!areaReady) return
        let cancelled = false
        fetchHospitals(area)
            .then((list) => { if (!cancelled) setHospitals({ area, list }) })
            .catch(() => { if (!cancelled) setErrorArea(area) })
        return () => { cancelled = true }
    }, [area, areaReady])

    /* 시·군·구 선택칸의 병원 수 ("강남구 (99곳)" · 보호소 찾기의 마릿수와 같은 모양, 사용자 요청 2026-11-06)
       고른 시·도 전체 병원을 받아(서버가 받아 둔 목록이라 빠름, 같은 지역은 저장해 두고 다시 씀) 주소 앞부분으로 셈 */
    const [sidoHospitals, setSidoHospitals] = useState<{ sidoName: string, list: HospitalInfo[] } | null>(null)
    useEffect(() => {
        if (!sidoName) return
        let cancelled = false
        fetchHospitals(sidoName)
            .then((list) => { if (!cancelled) setSidoHospitals({ sidoName, list }) })
            .catch(() => {})            // 실패하면 병원 수만 안 보임
        return () => { cancelled = true }
    }, [sidoName])
    const sidoHospitalList = sidoHospitals && sidoHospitals.sidoName === sidoName ? sidoHospitals.list : null
    const hospitalCount = (name: string) => {
        if (!sidoHospitalList) return undefined
        const key = `${sidoName} ${name}`
        return sidoHospitalList.filter((item) => item.address === key || item.address.startsWith(`${key} `)).length
    }
    const withCount = (label: string, count: number | undefined) => (count === undefined ? label : `${label} (${count.toLocaleString()}곳)`)

    /* 지금 고른 지역의 결과만 씀 (지역을 바꾸면 이전 결과는 "불러오는 중"으로) */
    const list = hospitals?.area === area ? hospitals.list : null
    const error = errorArea !== "" && errorArea === area

    const resetView = () => {
        setVisible(PAGE_SIZE)
        setSelectedId("")
    }

    const selectSido = (code: string) => {
        resetView()
        setPicked(true)
        setUprCd(code)
        setOrgCd("")
    }

    /* 내 위치 지역으로 보기 (이름으로 코드를 찾음, 같은 시·도면 바로 시·군·구만) */
    const pickArea = (area: MyArea) => {
        const sido = sidoList.find((item) => item.orgdownNm === area.sidoName)
        if (!sido) return
        /* 이미 그 지역이면 아무것도 안 함 */
        const sameSigungu = area.sigunguName ? sigunguItems.find((item) => item.orgdownNm === area.sigunguName)?.orgCd === orgCd : orgCd === ""
        if (sido.orgCd === uprCd && sameSigungu) return
        resetView()
        setPicked(true)
        if (sido.orgCd === uprCd && sigunguItems.length > 0) {
            setUprCd(uprCd)
            setOrgCd(sigunguItems.find((item) => item.orgdownNm === area.sigunguName)?.orgCd ?? "")
            return
        }
        pendingSigungu.current = area.sigunguName
        setUprCd(sido.orgCd)
        setOrgCd("")
    }

    const selectSigungu = (code: string) => {
        resetView()
        setPicked(true)
        setUprCd(uprCd)             // 저장한 지역에서 시작했으면 그 시·도를 그대로
        setOrgCd(code)
    }

    const selectSort = (value: string) => {
        resetView()
        setSort(value)
    }

    /* 분류 초기화: 지역은 비우고 추천순서는 처음으로 */
    const resetFilter = () => {
        resetView()
        setPicked(true)
        setUprCd("")
        setOrgCd("")
        setSort("거리순")
    }

    /* 거리순은 내 위치를 알 때만 (모르면 이름순) */
    const sortBy = sort === "거리순" && !me ? "이름순" : sort
    const distanceOf = (hospital: HospitalInfo) => hospitalDistance(hospital, me)

    const sorted = (list ?? []).slice().sort((a, b) => {
        if (sortBy === "거리순") return (distanceOf(a) ?? Infinity) - (distanceOf(b) ?? Infinity)
        return a.name.localeCompare(b.name, "ko")
    })
    const shown = sorted.slice(0, visible)
    const selected = shown.find((hospital) => hospital.id === selectedId) ?? shown[0]
    const selectedDistance = selected ? distanceText(distanceOf(selected)) : undefined

    return (
        <div className="Shelter Hospital">
            {/* ===== 제목 + 개수 (동물찾기·보호소 찾기와 같은 모양: 제목 아래 줄에 "[지역] 동물병원 N곳") ===== */}
            <div className="Shelter-head">
                <div>
                    <h1>병원 찾기</h1>
                    <p>
                        {area
                            ? <>{area} 동물병원 <b>{list ? `${list.length.toLocaleString()}곳` : "…"}</b>이 있어요.</>
                            : "시·도를 고르면 가까운 동물병원을 보여드려요."}
                    </p>
                </div>
            </div>

            {/* ===== 분류 (동물찾기와 같은 공통 Filter 모양 — 사용자 요청 2026-11-06) =====
                1줄 지역 + 분류초기화 · 내 위치 줄 (병원에는 종·품종이 없어서 2줄은 없음) */}
            <section className="Filter">
                <div className="Filter-row">
                    <b>지역</b>
                    {/* 병원이 많아서(전국 5,495곳) 전국은 없고 시·도를 골라야 보임 (사용자 결정) */}
                    <select aria-label="시·도" value={uprCd} onChange={(e) => selectSido(e.target.value)}>
                        <option value="">시·도 선택</option>
                        {sidoList.map((item) => (
                            <option key={item.orgCd} value={item.orgCd}>{item.orgdownNm}</option>
                        ))}
                    </select>
                    <select aria-label="시·군·구" value={orgCd} onChange={(e) => selectSigungu(e.target.value)} disabled={!uprCd}>
                        <option value="">{uprCd ? withCount("전체 시·군·구", sidoHospitalList?.length) : "시·군·구"}</option>
                        {sigunguItems.map((item) => (
                            <option key={item.orgCd} value={item.orgCd}>{withCount(item.orgdownNm, hospitalCount(item.orgdownNm))}</option>
                        ))}
                    </select>
                    <span>병원이 많아서 시·도를 고르면 보여드려요</span>
                    <button className="Filter-reset" onClick={resetFilter}>
                        <img src={baseUrl("/img/icons/animal/reset.svg")} alt="" />
                        분류초기화
                    </button>
                </div>
                {/* 현재지역 · 선호지역 · 위치 다시 찾기 */}
                <MyLocationBar onPick={pickArea} />
            </section>

            {/* ===== 탭 + 정렬 (동물찾기의 동물별|보호소별 · 정렬 줄과 같은 모양) ===== */}
            <div className="Filter-bar">
                <nav className="Filter-tabs">
                    {tabs.map((item) => (
                        <Link to={item.to} key={item.key} className={item.key === "hospital" ? "active" : ""}>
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
                            <option value="이름순">이름순</option>
                        </select>
                    </label>
                </div>
            </div>

            {/* ===== 목록 + 오른쪽 패널 ===== */}
            <div className="Shelter-content">
                <div className="Shelter-list">

                    {!area ? (
                        <DataState type="empty" message="지역을 골라 주세요 (병원이 많아서 시·도를 고르면 보여드려요)" />
                    ) : error ? (
                        <DataState type="error" />
                    ) : !list ? (
                        <DataState type="loading" message="병원을 불러오고 있어요…" />
                    ) : sorted.length === 0 ? (
                        <DataState type="empty" message="이 지역에 등록된 동물병원이 없어요" />
                    ) : (
                        shown.map((hospital) => {
                            const distance = distanceText(distanceOf(hospital))
                            return (
                                /* 카드를 누르면 오른쪽 패널이 그 병원으로 바뀜 (선택된 카드는 분홍 테두리) */
                                <article
                                    key={hospital.id}
                                    className={hospital === selected ? "Shelter-card selected" : "Shelter-card"}
                                    onClick={() => setSelectedId(hospital.id)}
                                >
                                    <span className="Shelter-card-icon">
                                        <img src={baseUrl("/img/icons/facility/plus.svg")} alt="" />
                                    </span>
                                    <div className="Shelter-card-text">
                                        <div className="Shelter-card-title">
                                            <strong>{hospital.name}</strong>
                                        </div>
                                        <p>{hospital.area}{distance && <> · <b>{distance}</b></>}</p>
                                        <p>{hospital.tel || "등록된 전화번호가 없어요"}</p>
                                    </div>
                                    <LikeButton kind="hospital" id={hospital.id} data={hospitalLike(hospital)} className="Shelter-card-like" />
                                </article>
                            )
                        })
                    )}

                    {sorted.length > visible && (
                        <button className="Shelter-more" onClick={() => setVisible(visible + PAGE_SIZE)}>
                            병원 더 보기
                        </button>
                    )}
                </div>

                {/* 목록이 길어지면 스크롤을 따라옴 (position: sticky) · 고른 병원이 없으면 숨김 */}
                {selected && (
                    <aside className="Shelter-panel">
                        <div className="Shelter-panel-head">
                            {/* (영업 중 · 24시 배지는 뺌 — 병원 영업 정보가 없어서, 사용자 결정 2026-11-06) */}
                            <div>
                                <h2>{selected.name}</h2>
                            </div>
                            <LikeButton kind="hospital" id={selected.id} data={hospitalLike(selected)} className="Shelter-panel-like" />
                        </div>

                        <dl className="Shelter-panel-info">
                            <dt>현주소</dt>
                            <dd>{selected.address}{selectedDistance && ` · ${selectedDistance}`}</dd>
                            <dt>전화번호</dt>
                            <dd>{selected.tel || "등록된 전화번호가 없어요"}</dd>
                        </dl>

                        <div className="Shelter-panel-buttons">
                            {/* 전화번호가 없으면 누를 수 없게 (흐리게) */}
                            {selected.tel ? (
                                <a href={`tel:${selected.tel}`} className="call">
                                    <img src={baseUrl("/img/icons/facility/phone.svg")} alt="" />
                                    전화걸기
                                </a>
                            ) : (
                                <span className="call Hospital-disabled" aria-disabled="true">
                                    <img src={baseUrl("/img/icons/facility/phone.svg")} alt="" />
                                    전화번호 없음
                                </span>
                            )}
                            <a href={hospitalDirectionsUrl(selected, me)} target="_blank" rel="noopener noreferrer" className="route">
                                <img src={baseUrl("/img/icons/facility/navigation.svg")} alt="" />
                                길찾기
                            </a>
                        </div>
                        {/* 카카오맵: 고른 병원 핀 (좌표가 없는 병원은 주소로 찾음) · 내 위치 점은 뺌 (보호소 찾기와 같음, 사용자 결정) */}
                        <KakaoMap
                            className="Shelter-panel-map"
                            markers={selected.lat !== undefined && selected.lng !== undefined ? [{ lat: selected.lat, lng: selected.lng, label: selected.name }] : []}
                            address={selected.address}
                            addressLabel={selected.name}
                            placeholder="병원 위치"
                        />
                    </aside>
                )}
            </div>
        </div>
    )
}

export default Hospital
