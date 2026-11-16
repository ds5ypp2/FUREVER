import { useEffect, useRef, useState, type FormEvent } from "react"
import KakaoMap from "../../components/KakaoMap"
import { latLngToPlace, type LatLng } from "../../utils/kakaoMap"
import { getMyLocation } from "../../utils/location"
import { Link, useNavigate, useSearchParams } from "react-router"
import LostCard from "../../components/LostCard"
import DataState from "../../components/DataState"
import { useAuth } from "../../context/authContext"
import { ApiError } from "../../api/auth"
import { getPets, type Pet } from "../../api/pets"
import { fetchSido, fetchSigungu, type SidoItem, type SigunguItem } from "../../api/filter"
import {
    addLostPost, deleteLostPost, getLostPosts, lostCardProps, updateLostPost, updateLostStatus,
    type LostForm, type LostPost, type LostStatus,
} from "../../api/lost"
import { shrinkImage } from "../../utils/image"
import { baseUrl } from "../../utils/baseUrl"
import "../../css/Pages/mypage/Lost.css"

/* 페이지 탭 (?tab=register 이면 실종등록, 없으면 실종정보) — 시설찾기처럼 제목 오른쪽 (사용자 결정 2026-11-05) */
const tabs = [
    { key: "info", name: "실종정보", to: "/lost" },
    { key: "register", name: "실종등록", to: "/lost?tab=register" },
]

/* 종 필터 칩 */
const speciesList = ["전체", "강아지", "고양이", "기타"]

/* 한 번에 보여줄 실종 수 ("더 보기"를 누르면 이만큼 더) */
const PAGE_SIZE = 9

const errorText = (error: unknown, fallback: string) => (error instanceof ApiError ? error.message : fallback)

/* 시·도 / 시·군·구 선택 (실종정보 필터와 실종 위치가 같이 씀) */
function useRegion() {
    const [sidoList, setSidoList] = useState<SidoItem[]>([])
    const [sigunguList, setSigunguList] = useState<{ uprCd: string, items: SigunguItem[] } | null>(null)
    const [uprCd, setUprCd] = useState("")
    const [orgCd, setOrgCd] = useState("")

    useEffect(() => {
        fetchSido().then(setSidoList).catch(() => setSidoList([]))
    }, [])
    /* 이름으로 고를 시·군·구 (시·군·구 목록을 받은 뒤 고름 — 지도에서 위치를 골랐을 때) */
    const pendingSigungu = useRef<string | null>(null)
    useEffect(() => {
        if (!uprCd) return
        let cancelled = false
        fetchSigungu(uprCd)
            .then((items) => {
                if (cancelled) return
                setSigunguList({ uprCd, items })
                const wanted = pendingSigungu.current
                pendingSigungu.current = null
                const match = wanted ? findSigungu(items, wanted) : undefined
                if (match) setOrgCd(match.orgCd)
            })
            .catch(() => { if (!cancelled) setSigunguList({ uprCd, items: [] }) })
        return () => { cancelled = true }
    }, [uprCd])

    const sigunguItems = sigunguList?.uprCd === uprCd ? sigunguList.items : []

    /* 시·도 / 시·군·구 이름으로 고르기 (카카오 지역 이름 → 공공데이터 코드) */
    const pickByName = (sidoName: string, sigunguName: string) => {
        const sido = sidoList.find((item) => item.orgdownNm === sidoName)
        if (!sido) return false
        if (sido.orgCd === uprCd && sigunguItems.length > 0) {
            setOrgCd(findSigungu(sigunguItems, sigunguName)?.orgCd ?? "")
        } else {
            pendingSigungu.current = sigunguName
            setUprCd(sido.orgCd)
            setOrgCd("")
        }
        return true
    }
    return {
        sidoList, sigunguItems, uprCd, orgCd,
        sidoName: sidoList.find((item) => item.orgCd === uprCd)?.orgdownNm ?? "",
        sigunguName: sigunguItems.find((item) => item.orgCd === orgCd)?.orgdownNm ?? "",
        selectSido: (code: string) => { setUprCd(code); setOrgCd("") },
        selectSigungu: setOrgCd,
        setRegion: (sido: string, sigungu: string) => { setUprCd(sido); setOrgCd(sigungu) },
        pickByName,
    }
}

/* 시·군·구 이름 맞추기: "수원시 팔달구"처럼 두 단어면 그대로 → 앞 단어(수원시) → 뒤 단어(팔달구) 순서로 찾음 */
function findSigungu(items: SigunguItem[], name: string) {
    const words = name.split(" ")
    return items.find((item) => item.orgdownNm === name)
        ?? items.find((item) => item.orgdownNm === words[0])
        ?? items.find((item) => item.orgdownNm === words[words.length - 1])
}

function Lost() {
    const [searchParams] = useSearchParams()
    const tab = searchParams.get("tab") === "register" ? "register" : "info"

    return (
        <div className="Lost">
            {/* ===== 제목 (왼쪽) + 페이지 탭 (오른쪽, 시설찾기와 같은 자리) ===== */}
            <div className="Lost-head">
                <div>
                    <h1>{tab === "info" ? "실종정보" : "실종 등록"}</h1>
                    <p>{tab === "info"
                        ? "가족을 잃어버린 아이들이에요. 비슷한 아이를 보셨다면 바로 연락해 주세요"
                        : "사진과 특징을 자세히 적을수록 아이를 빨리 찾을 수 있어요"}</p>
                </div>
                <nav className="Lost-tabs">
                    {tabs.map((item) => (
                        <Link to={item.to} key={item.key} className={tab === item.key ? "active" : ""}>
                            {item.name}
                        </Link>
                    ))}
                </nav>
            </div>

            {tab === "info" ? <LostInfo /> : <LostRegister />}
        </div>
    )
}

/* ===== 실종정보 탭 ===== */
function LostInfo() {
    const { user } = useAuth()
    const region = useRegion()
    const [species, setSpecies] = useState("전체")
    const [onlyMine, setOnlyMine] = useState(false)          // 내 반려동물(내가 등록한 것)만 (사용자 요청)
    const [visible, setVisible] = useState(PAGE_SIZE)

    /* 목록: 조건이 바뀌면 다시 받음 (어떤 조건의 결과인지 같이 저장 → 바뀌면 "불러오는 중") */
    const mine = onlyMine && Boolean(user)
    const { uprCd, orgCd } = region
    const key = [uprCd, orgCd, species, mine].join("|")
    const [result, setResult] = useState<{ key: string, list?: LostPost[], error?: boolean } | null>(null)
    useEffect(() => {
        let cancelled = false
        const thisKey = [uprCd, orgCd, species, mine].join("|")
        getLostPosts({ sido: uprCd, sigungu: orgCd, species, mine })
            .then((list) => { if (!cancelled) setResult({ key: thisKey, list }) })
            .catch(() => { if (!cancelled) setResult({ key: thisKey, error: true }) })
        return () => { cancelled = true }
    }, [uprCd, orgCd, species, mine])
    const current = result?.key === key ? result : null
    const list = current?.list ?? []

    const change = (apply: () => void) => {
        apply()
        setVisible(PAGE_SIZE)
    }

    return (
        <>
            {/* ===== 필터 (항목이 늘어나면 줄바꿈됨) ===== */}
            <div className="Lost-filter">
                <div className="Lost-filter-region">
                    지역
                    <select aria-label="시·도" value={uprCd} onChange={(e) => change(() => region.selectSido(e.target.value))}>
                        <option value="">전국</option>
                        {region.sidoList.map((item) => <option key={item.orgCd} value={item.orgCd}>{item.orgdownNm}</option>)}
                    </select>
                    <select aria-label="시·군·구" value={orgCd} onChange={(e) => change(() => region.selectSigungu(e.target.value))} disabled={!uprCd}>
                        <option value="">{uprCd ? "전체 시·군·구" : "시·군·구"}</option>
                        {region.sigunguItems.map((item) => <option key={item.orgCd} value={item.orgCd}>{item.orgdownNm}</option>)}
                    </select>
                </div>
                <div className="Lost-filter-species">
                    {speciesList.map((item) => (
                        <button type="button" key={item} className={species === item ? "active" : ""} onClick={() => change(() => setSpecies(item))}>
                            {item}
                        </button>
                    ))}
                </div>
                {/* 내 반려동물만 (로그인해야 고를 수 있음) */}
                <label className={user ? "Lost-filter-mine" : "Lost-filter-mine disabled"} title={user ? undefined : "로그인하면 고를 수 있어요"}>
                    <input type="checkbox" checked={mine} disabled={!user} onChange={() => change(() => setOnlyMine(!onlyMine))} />
                    내 반려동물만
                </label>
            </div>

            <p className="Lost-count">
                찾는 중 <strong>{current?.list ? `${list.length.toLocaleString()}마리` : "…"}</strong> · 최근 실종일 순
            </p>

            {/* ===== 실종 목록 ===== */}
            {!current ? (
                <DataState type="loading" message="실종정보를 불러오고 있어요…" />
            ) : current.error ? (
                <DataState type="error" />
            ) : list.length === 0 ? (
                <DataState type="empty" message={mine ? "내가 등록한 실종 중에 찾는 중인 아이가 없어요" : "이 조건의 실종정보가 없어요"} />
            ) : (
                <div className="Lost-list">
                    {list.slice(0, visible).map((post) => (
                        /* 누르면 실종 세부정보 (내 글의 "정보수정"은 세부정보에만 — 사용자 결정 2026-11-09) */
                        <LostCard key={post.id} {...lostCardProps(post)} contact={post.contact} large />
                    ))}
                </div>
            )}
            {list.length > visible && (
                <button type="button" className="Lost-more" onClick={() => setVisible(visible + PAGE_SIZE)}>실종정보 더 보기</button>
            )}
        </>
    )
}

/* ===== 실종등록 탭: 내 실종 등록(상태 바꾸기) + 등록 양식 ===== */
/* 연락처는 010-0000-0000 모양으로 고정 (사용자 결정 2026-11-06): 숫자만 받아서 자동으로 - 를 넣음 */
const CONTACT_RULE = /^010-\d{4}-\d{4}$/
function formatContact(value: string) {
    const digits = value.replace(/\D/g, "").slice(0, 11)
    if (digits.length <= 3) return digits
    if (digits.length <= 7) return `${digits.slice(0, 3)}-${digits.slice(3)}`
    return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`
}

const emptyForm = { species: "강아지", place: "", lostDate: "", feature: "", contact: "" }

function LostRegister() {
    const { user } = useAuth()
    const navigate = useNavigate()
    const region = useRegion()
    /* 주소의 edit=번호: 실종 세부정보의 "정보수정"으로 들어온 글 (내 실종 등록을 받은 뒤 수정 화면을 엶, 2026-11-09) */
    const [searchParams, setSearchParams] = useSearchParams()
    const editParam = Number(searchParams.get("edit")) || null

    /* 내 반려동물 (바로 채우기) · 내 실종 등록 (되찾았어요 · 수정) */
    const [myPets, setMyPets] = useState<{ userId: number, list: Pet[] } | null>(null)
    const [pickedPetId, setPickedPetId] = useState<number | null>(null)
    const [myPosts, setMyPosts] = useState<{ userId: number, list: LostPost[] } | null>(null)

    const userId = user?.id
    useEffect(() => {
        if (userId === undefined) return
        getPets().then((list) => setMyPets({ userId, list })).catch(() => setMyPets({ userId, list: [] }))
        getLostPosts({ mine: true, all: true }).then((list) => setMyPosts({ userId, list })).catch(() => setMyPosts({ userId, list: [] }))
    }, [userId])
    const pets = myPets && myPets.userId === userId ? myPets.list : null
    const pickedPet = pets?.find((pet) => pet.id === pickedPetId) ?? pets?.[0]
    const posts = myPosts && myPosts.userId === userId ? myPosts.list : null

    /* ===== 양식 ===== */
    const [form, setForm] = useState(emptyForm)
    const [filledPet, setFilledPet] = useState<Pet | null>(null)   // 바로 채운 반려동물 (사진·번호를 같이 보냄)
    const [photo, setPhoto] = useState<File | null>(null)
    const [preview, setPreview] = useState<string | null>(null)
    const [error, setError] = useState<ApiError | null>(null)
    const [notice, setNotice] = useState("")
    const [sending, setSending] = useState(false)
    /* 수정 중인 내 실종 등록 (null = 새로 등록) · 지금 사진을 지울지 */
    const [editing, setEditing] = useState<LostPost | null>(null)
    const [removePhoto, setRemovePhoto] = useState(false)
    /* 지도에서 고른 실종 위치 (핀) · 지도 처음 위치(내 위치) · 위치 안내 */
    const [picked, setPicked] = useState<LatLng | null>(null)
    const [mapCenter, setMapCenter] = useState<LatLng | null>(null)
    const [pickNote, setPickNote] = useState("")
    useEffect(() => {
        getMyLocation().then(setMapCenter)
    }, [])

    /* 지도를 누르면: 핀 → 그 자리의 지역(시·도/시·군·구 선택칸) + 주소(상세 주소 칸, 고쳐 쓸 수 있음) */
    const pickOnMap = async (point: LatLng) => {
        setPicked(point)
        setPickNote("위치를 확인하고 있어요…")
        const place = await latLngToPlace(point)
        if (!place) return setPickNote("이 위치의 주소를 찾지 못했어요. 지역을 직접 골라 주세요")
        const ok = region.pickByName(place.sidoName, place.sigunguName)
        if (place.address) setForm((current) => ({ ...current, place: place.address }))
        setPickNote(ok ? `${place.sidoName} ${place.sigunguName}을(를) 골랐어요. 상세 주소는 고쳐 쓸 수 있어요` : "지역 목록에 없는 곳이에요. 지역을 직접 골라 주세요")
    }
    const formRef = useRef<HTMLFormElement>(null)

    /* 고른 사진 미리보기 주소는 바꾸거나 닫으면 지움 */
    useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

    const setField = (key: keyof typeof emptyForm, value: string) => setForm((current) => ({ ...current, [key]: value }))

    /* 내 반려동물로 바로 채우기: 종 · 특징 · 사진 (품종·털색은 특징에 직접, 사용자 결정) */
    const fillFromPet = (pet: Pet) => {
        setForm((current) => ({ ...current, species: pet.species, feature: pet.feature ?? current.feature }))
        setFilledPet(pet)
        setPhoto(null)
        setPreview(null)
        setNotice("")
    }

    /* 사진 고르기: 올리기 전에 줄임 (긴 쪽 1280px, utils/image.ts) → 줄인 뒤 5MB를 넘으면 안내 */
    const pickPhoto = async (picked: File | undefined) => {
        if (!picked) return
        const file = await shrinkImage(picked)
        if (file.size > 5 * 1024 * 1024) return setError(new ApiError("사진은 5MB까지 올릴 수 있어요", 400, "photo"))
        setError(null)
        setPhoto(file)
        setPreview(URL.createObjectURL(file))
        setRemovePhoto(false)
    }

    /* 보여줄 사진: 새로 고른 사진 > (수정 중) 저장된 사진 > (새 등록) 바로 채운 반려동물 사진 */
    const shownPhoto = preview ?? (editing ? (removePhoto ? null : editing.photo) : filledPet?.photo ?? null)

    /* 양식 비우기 (등록·수정이 끝났거나 취소했을 때) */
    const resetForm = () => {
        setForm(emptyForm)
        region.setRegion("", "")
        setFilledPet(null)
        setPhoto(null)
        setPreview(null)
        setRemovePhoto(false)
        setEditing(null)
        setError(null)
        setPicked(null)
        setPickNote("")
    }

    /* 수정 시작: 저장된 정보를 양식에 채우고 양식으로 이동 */
    const startEdit = (post: LostPost) => {
        resetForm()
        setEditing(post)
        setForm({ species: post.species, place: post.place ?? "", lostDate: post.lostDate, feature: post.feature, contact: post.contact })
        region.setRegion(post.sidoCode, post.sigunguCode ?? "")
        if (post.lat !== null && post.lng !== null) setPicked({ lat: post.lat, lng: post.lng })
        setNotice("")
        formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    }

    /* 정보수정으로 들어왔으면 그 글의 수정 화면을 열고, 주소에서 edit 는 지움 (새로고침해도 다시 열리지 않게) */
    const [editNote, setEditNote] = useState("")
    useEffect(() => {
        if (!editParam || !posts) return
        const post = posts.find((item) => item.id === editParam)
        // 주소(edit)와 서버에서 받은 내 글 목록이 둘 다 준비된 뒤 한 번만 양식을 채움 (그 뒤 edit 를 지워서 다시 돌지 않음)
        // oxlint-disable-next-line react/set-state-in-effect
        if (post) startEdit(post)
        else setEditNote("내가 등록한 실종정보만 수정할 수 있어요")
        setSearchParams({ tab: "register" }, { replace: true })
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- startEdit 은 매번 새로 만들어지는 함수라 넣으면 매 렌더마다 다시 돎
    }, [editParam, posts])

    const submit = async (e: FormEvent) => {
        e.preventDefault()
        if (!user) return navigate(`/sign?next=${encodeURIComponent("/lost?tab=register")}`)
        const lostForm: LostForm = {
            ...form,
            sidoCode: region.uprCd,
            sidoName: region.sidoName,
            sigunguCode: region.orgCd,
            sigunguName: region.sigunguName,
            lat: picked?.lat,
            lng: picked?.lng,
            petId: filledPet?.id,
            usePetPhoto: Boolean(filledPet?.photo) && !photo,
        }
        /* 화면에서 먼저 확인 (서버도 한 번 더 확인함) */
        if (!lostForm.sidoCode) return setError(new ApiError("실종 위치의 시·도를 골라 주세요", 400, "sido"))
        /* 수정할 때 시·군·구 목록을 아직 받는 중이면 이름을 몰라서 잠시 기다림 */
        if (lostForm.sigunguCode && !lostForm.sigunguName) return setError(new ApiError("지역 목록을 불러오는 중이에요. 잠시 후 다시 눌러 주세요", 400, "sido"))
        if (!lostForm.lostDate) return setError(new ApiError("실종일을 골라 주세요", 400, "lostDate"))
        if (!lostForm.feature.trim()) return setError(new ApiError("특징을 입력해 주세요 (품종·털색·목줄 등)", 400, "feature"))
        if (!CONTACT_RULE.test(lostForm.contact)) return setError(new ApiError("연락처를 010-0000-0000 모양으로 입력해 주세요", 400, "contact"))
        setError(null)
        setSending(true)
        try {
            if (editing) {
                /* 수정 (서버가 내 글인지 확인 — 남의 글은 404) */
                const post = await updateLostPost(editing.id, lostForm, photo, removePhoto)
                setMyPosts((current) => current && { ...current, list: current.list.map((item) => (item.id === post.id ? post : item)) })
                resetForm()
                setNotice("실종 정보를 수정했어요")
            } else {
                const post = await addLostPost(lostForm, photo)
                setMyPosts((current) => (userId !== undefined ? { userId, list: [post, ...(current?.list ?? [])] } : current))
                resetForm()
                setNotice("실종 등록을 했어요. 실종정보에 바로 보여요. 꼭 다시 만나길 바라요")
            }
        } catch (err) {
            setError(err instanceof ApiError ? err : new ApiError(editing ? "수정하지 못했어요" : "등록하지 못했어요", 0))
        } finally {
            setSending(false)
        }
    }

    /* 내 실종 등록: 상태 바꾸기 · 삭제 (삭제는 수정 양식 안에) */
    const changeStatus = async (post: LostPost, status: LostStatus) => {
        try {
            await updateLostStatus(post.id, status)
            setMyPosts((current) => current && { ...current, list: current.list.map((item) => (item.id === post.id ? { ...item, status } : item)) })
        } catch (err) {
            alert(errorText(err, "상태를 바꾸지 못했어요"))
        }
    }
    const remove = async (post: LostPost) => {
        if (!confirm("이 실종 등록을 삭제할까요? 되돌릴 수 없어요.")) return
        try {
            await deleteLostPost(post.id)
            setMyPosts((current) => current && { ...current, list: current.list.filter((item) => item.id !== post.id) })
            resetForm()
            setNotice("실종 등록을 삭제했어요")
        } catch (err) {
            alert(errorText(err, "삭제하지 못했어요"))
        }
    }

    const fieldError = (field: string) => (error?.field === field ? error.message : undefined)

    return (
        <div className="Lost-register">
            {/* ===== 내 실종 등록 (되찾았어요 · 집으로 돌아왔어요 · 수정 — 내가 등록한 것만 보임) ===== */}
            {user && posts && posts.length > 0 && (
                <section className="Lost-mine">
                    <h2>내 실종 등록</h2>
                    <div className="Lost-mine-list">
                        {posts.map((post) => (
                            <LostCard key={post.id} {...lostCardProps(post)} to={undefined} large>
                                <div className="Lost-mine-buttons">
                                    {post.status === "lost" ? (
                                        <button type="button" className="found" onClick={() => changeStatus(post, "found")}>되찾았어요 · 집으로 돌아왔어요</button>
                                    ) : (
                                        <button type="button" onClick={() => changeStatus(post, "lost")}>다시 찾는 중으로</button>
                                    )}
                                    {/* 삭제 대신 수정 (사용자 요청 2026-11-06), 삭제는 수정 양식 맨 아래 */}
                                    <button type="button" className={editing?.id === post.id ? "edit active" : "edit"} onClick={() => startEdit(post)}>
                                        {editing?.id === post.id ? "수정 중" : "수정"}
                                    </button>
                                </div>
                            </LostCard>
                        ))}
                    </div>
                </section>
            )}

            <form className="Lost-form" onSubmit={submit} ref={formRef}>
                {editing ? (
                    /* 수정 중 */
                    <div className="Lost-form-editing">
                        <p>실종 정보 수정 중 · {editing.species} · {editing.sigunguName ?? editing.sidoName}</p>
                        <button type="button" onClick={resetForm}>수정 취소</button>
                    </div>
                ) : !user ? (
                    <p className="Lost-form-notice">
                        등록은 로그인 후 가능해요 · <Link to={`/sign?next=${encodeURIComponent("/lost?tab=register")}`}>로그인하기</Link>
                    </p>
                ) : !pets ? (
                    <p className="Lost-form-notice">내 반려동물을 불러오고 있어요…</p>
                ) : pets.length === 0 ? (
                    <p className="Lost-form-notice">
                        마이페이지에 반려동물을 등록해 두면 바로 채울 수 있어요 · <Link to="/mypage">반려동물 등록하기</Link>
                    </p>
                ) : (
                    <div className="Lost-form-mypet">
                        <p>내 반려동물을 잃어버렸나요?</p>
                        <div>
                            {pets.length > 1 && (
                                <select aria-label="내 반려동물" value={pickedPet?.id ?? ""} onChange={(e) => setPickedPetId(Number(e.target.value))}>
                                    {pets.map((pet) => <option key={pet.id} value={pet.id}>{pet.name}</option>)}
                                </select>
                            )}
                            <button type="button" onClick={() => pickedPet && fillFromPet(pickedPet)}>
                                {pets.length > 1 ? "이 아이로 바로 채우기" : `${pickedPet?.name}(으)로 바로 채우기`}
                            </button>
                        </div>
                        {filledPet && <span>{filledPet.name}의 정보를 채웠어요. 실종 위치·실종일·연락처를 입력해 주세요</span>}
                    </div>
                )}
                {notice && <p className="Lost-form-done">{notice}</p>}
                {editNote && !editing && <p className="Lost-form-notice">{editNote}</p>}

                {/* 사진 1장 (안 올리면 바로 채운 반려동물 사진을 씀) */}
                <label className="Lost-form-upload">
                    {shownPhoto ? (
                        <img className="Lost-form-photo" src={shownPhoto} alt="실종 사진 미리보기" />
                    ) : (
                        <>
                            <img src={baseUrl("/img/icons/mypage/lost-camera.svg")} alt="" />
                            <span>사진 올리기 (1장 · 큰 사진은 자동으로 줄여요)</span>
                        </>
                    )}
                    <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => pickPhoto(e.target.files?.[0])} />
                </label>
                {editing && shownPhoto && (
                    <button type="button" className="Lost-form-photo-clear" onClick={() => { setPhoto(null); setPreview(null); setRemovePhoto(true) }}>사진 지우기</button>
                )}
                {fieldError("photo") && <p className="Lost-form-error">{fieldError("photo")}</p>}

                <label className="Lost-form-field">
                    <p>종</p>
                    <select value={form.species} onChange={(e) => setField("species", e.target.value)}>
                        <option>강아지</option>
                        <option>고양이</option>
                        <option>기타</option>
                    </select>
                </label>

                {/* 실종 위치: 시·도 · 시·군·구 / 상세 주소는 한 줄 아래 따로 (사용자 요청 2026-11-06) */}
                <div className="Lost-form-field">
                    <p>실종 위치</p>
                    <div className="Lost-form-row">
                        <select aria-label="시·도" value={region.uprCd} onChange={(e) => { region.selectSido(e.target.value); setPicked(null); setPickNote("") }}>
                            <option value="">시·도 선택</option>
                            {region.sidoList.map((item) => <option key={item.orgCd} value={item.orgCd}>{item.orgdownNm}</option>)}
                        </select>
                        <select aria-label="시·군·구" value={region.orgCd} onChange={(e) => { region.selectSigungu(e.target.value); setPicked(null); setPickNote("") }} disabled={!region.uprCd}>
                            <option value="">시·군·구 선택</option>
                            {region.sigunguItems.map((item) => <option key={item.orgCd} value={item.orgCd}>{item.orgdownNm}</option>)}
                        </select>
                    </div>
                    {fieldError("sido") && <span className="Lost-form-error">{fieldError("sido")}</span>}
                </div>
                <label className="Lost-form-field">
                    <p>상세 주소</p>
                    <input type="text" maxLength={100} placeholder="예) OO공원 정문 앞, OO아파트 놀이터" value={form.place} onChange={(e) => setField("place", e.target.value)} />
                </label>
                {/* 카카오맵에서 위치 고르기: 누르면 지역과 상세 주소가 채워짐 (사용자 요청 2026-11-06) */}
                <div className="Lost-form-field">
                    <p>지도에서 고르기 <span className="Lost-form-hint">(실종된 곳을 눌러 주세요 · 고른 자리가 실종 세부정보 지도에 보여요)</span></p>
                    <KakaoMap className="Lost-form-map" onPick={pickOnMap} picked={picked} center={mapCenter ?? undefined} placeholder="실종 위치" />
                    {pickNote && <span className="Lost-form-hint">{pickNote}</span>}
                </div>
                <label className="Lost-form-field">
                    <p>실종일</p>
                    <input type="date" value={form.lostDate} onChange={(e) => setField("lostDate", e.target.value)} />
                    {fieldError("lostDate") && <span className="Lost-form-error">{fieldError("lostDate")}</span>}
                </label>
                <label className="Lost-form-field">
                    <p>특징</p>
                    <textarea rows={3} maxLength={300} placeholder="품종, 털색, 목줄, 이름에 반응하는지 등" value={form.feature} onChange={(e) => setField("feature", e.target.value)} />
                    {fieldError("feature") && <span className="Lost-form-error">{fieldError("feature")}</span>}
                </label>
                <label className="Lost-form-field">
                    <p>연락처</p>
                    {/* 숫자만 입력하면 010-0000-0000 모양으로 자동 정리 */}
                    <input type="tel" inputMode="numeric" maxLength={13} placeholder="010-0000-0000" value={form.contact} onChange={(e) => setField("contact", formatContact(e.target.value))} />
                    <span className="Lost-form-hint">실종정보에 공개돼요. 보신 분이 바로 연락할 수 있어요</span>
                    {fieldError("contact") && <span className="Lost-form-error">{fieldError("contact")}</span>}
                </label>

                {error && !["photo", "sido", "lostDate", "feature", "contact"].includes(error.field ?? "") && (
                    <p className="Lost-form-error">{error.message}</p>
                )}
                <button type="submit" className="Lost-form-submit" disabled={sending}>
                    {sending ? (editing ? "수정하는 중…" : "등록하는 중…") : (editing ? "수정하기" : "등록하기")}
                </button>
                {editing && (
                    <button type="button" className="Lost-form-delete" onClick={() => remove(editing)}>이 실종 등록 삭제</button>
                )}
            </form>
        </div>
    )
}

export default Lost
