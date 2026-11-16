import { useEffect, useState, type FormEvent } from "react"
import { Link } from "react-router"
import { ApiError, login } from "./api/auth"
import AnimalCard from "./components/AnimalCard"
import LostCard from "./components/LostCard"
import DataState from "./components/DataState"
import { countAnimals, fetchAllAnimals, fetchAnimals, type AnimalList } from "./api/animal"
import { toCard, upkindCode, type AnimalItem } from "./utils/animal"
import { deadlineOrder, recommendAnimals, topLikedBreed } from "./utils/recommend"
import { useAuth } from "./context/authContext"
import { useFavorites } from "./context/favoritesContext"
import { getPets, getRecords, type Pet, type PetRecord } from "./api/pets"
import { getLostPosts, lostCardProps, type LostPost } from "./api/lost"
import { LOST_MESSAGE, dateDot, daysTogether, healthStats, petInfoText, planText, withJosa } from "./utils/pet"
import { fetchHospitals } from "./api/hospital"
import { hospitalDistance, type Hospital } from "./utils/hospital"
import { distanceText } from "./utils/shelter"
import { getMyArea, getMyLocation, type MyLocation } from "./utils/location"
import { baseUrl } from "./utils/baseUrl"
import "./css/componeent/Home.css"

/* 추천에 보여줄 동물 수 (4열 1줄) */
const RECOMMEND_SIZE = 4

/* 최근 실종정보에 보여줄 수 (작은 카드) */
const LOST_SIZE = 4

/* ----- 아래는 로그인했을 때만 보이는 예시 (02_메인_로그인) ----- */

/* 내 반려동물은 마이페이지에 등록한 반려동물 (2마리 이상이면 이름 칩으로 골라 봄) */

/* 근처 병원 수 (02 흰 상자, 3칸) */
const NEAR_HOSPITALS = 3

/* AI 건강 요약 글 예시 (체중·다음 접종·마지막 병원 방문 3칸은 실제 기록으로 — utils/pet.ts 의 healthStats)
   TODO: AI 연결 후 기록을 바탕으로 만든 요약 글로 교체 */
const AI_SUMMARY_EXAMPLE = "최근 기록상 체중이 안정적이에요. 지난 병원 방문 후 특이사항은 없어요. 산책량을 조금 늘려 보면 좋아요."

const speciesList = [
    { name: "강아지", icon: baseUrl("/img/icons/species-dog.svg"), color: "pink", desc: "사람을 잘 따르고 산책이 필요해요" },
    { name: "고양이", icon: baseUrl("/img/icons/species-cat.svg"), color: "green", desc: "독립적이고 실내 생활에 잘 맞아요" },
    { name: "기타", icon: baseUrl("/img/icons/species-etc.svg"), color: "gray", desc: "토끼, 기니피그 등 소동물" },
]

function Home() {
    /* 로그인했으면 02_메인_로그인 화면, 안 했거나 확인 중이면 01_메인_비로그인 화면 */
    /* (확인 중에 로그인 화면이 잠깐 보였다 바뀌지 않도록 loading 동안은 비로그인 화면) */
    const { user, loading, setUser } = useAuth()
    const member = !loading ? user : null

    /* 01 화면의 로그인 상자 (로그인 페이지 Sign.tsx 와 같은 방식) */
    const [loginId, setLoginId] = useState("")
    const [loginPassword, setLoginPassword] = useState("")
    const [loginError, setLoginError] = useState("")
    const [loginSending, setLoginSending] = useState(false)

    const submitLogin = async (e: FormEvent) => {
        e.preventDefault()          // 페이지가 새로고침되지 않게
        if (!loginId || !loginPassword) return setLoginError("아이디와 비밀번호를 입력해 주세요")
        setLoginSending(true)
        setLoginError("")
        try {
            setUser(await login(loginId, loginPassword))     // 보관함에 저장 → 이 화면이 02 로그인 화면으로 바뀜
        } catch (error) {
            setLoginError(error instanceof ApiError ? error.message : "로그인하지 못했어요")
        } finally {
            setLoginSending(false)
        }
    }

    /* ===== 내 반려동물 (로그인했을 때) ===== */
    const [myPets, setMyPets] = useState<{ userId: number, list: Pet[] } | null>(null)
    const [petId, setPetId] = useState<number | null>(null)
    const petUserId = member?.id
    useEffect(() => {
        if (petUserId === undefined) return
        getPets()
            .then((list) => setMyPets({ userId: petUserId, list }))
            .catch(() => setMyPets({ userId: petUserId, list: [] }))
    }, [petUserId])
    const pets = myPets && myPets.userId === petUserId ? myPets.list : null
    const pet = pets?.find((item) => item.id === petId) ?? pets?.[0] ?? null
    const petName = pet?.name ?? "반려동물"

    /* 고른 반려동물의 기록 (체중 · 접종 · 병원 방문 → 건강 요약 3칸) — 어느 반려동물의 기록인지 같이 저장 */
    const [records, setRecords] = useState<{ petId: number, list: PetRecord[] } | null>(null)
    const recordPetId = pet?.id
    useEffect(() => {
        if (recordPetId === undefined) return
        let cancelled = false
        getRecords(recordPetId)
            .then((list) => { if (!cancelled) setRecords({ petId: recordPetId, list }) })
            .catch(() => { if (!cancelled) setRecords({ petId: recordPetId, list: [] }) })
        return () => { cancelled = true }
    }, [recordPetId])
    const petRecords = records && records.petId === recordPetId ? records.list : null      // null = 불러오는 중
    const health = healthStats(petRecords ?? [])
    const loadingStat = !pet ? "-" : !petRecords ? "…" : null
    /* 사진 아래 배지: 실종 > 입양 예정 > 함께하는 중 · N일째 */
    const together = pet ? daysTogether(pet.adoptDate) : null
    const petBadge = !pet ? "" : pet.lost ? "실종되었어요" : pet.status === "plan" ? planText(pet) : together ? `함께하는 중 · ${together}일째` : "함께하는 중"

    /* ===== 근처 병원 (실제 병원 데이터, 2026-11-06) =====
       지역: 저장한 지역(마이페이지 회원정보수정) → 없으면 내 위치의 지역 · 순서: 내 위치를 알면 가까운 순, 모르면 이름순 (영업·24시 정보는 없어서 쓰지 않음) */
    const [myPoint, setMyPoint] = useState<MyLocation | null>(null)
    const [myAreaText, setMyAreaText] = useState<string | null | undefined>(undefined)   // 내 위치의 지역 (undefined = 찾는 중, null = 모름)
    const [nearList, setNearList] = useState<{ area: string, list: Hospital[] } | null>(null)
    const savedArea = member?.sidoName ? [member.sidoName, member.sigunguName].filter(Boolean).join(" ") : ""
    const nearUserId = member?.id
    useEffect(() => {
        if (nearUserId === undefined) return
        getMyLocation().then(setMyPoint)
        if (!savedArea) getMyArea().then((area) => setMyAreaText(area ? [area.sidoName, area.sigunguName].filter(Boolean).join(" ") : null))
    }, [nearUserId, savedArea])
    const nearArea = savedArea || myAreaText
    useEffect(() => {
        if (!nearArea) return
        let cancelled = false
        fetchHospitals(nearArea)
            .then((list) => { if (!cancelled) setNearList({ area: nearArea, list }) })
            .catch(() => { if (!cancelled) setNearList({ area: nearArea, list: [] }) })
        return () => { cancelled = true }
    }, [nearArea])
    const nearLoaded = nearList && nearList.area === nearArea ? nearList.list : null
    const nearHospitals = (nearLoaded ?? [])
        .map((item) => ({ item, km: hospitalDistance(item, myPoint) }))
        .sort((a, b) => (a.km !== undefined || b.km !== undefined)
            ? (a.km ?? Infinity) - (b.km ?? Infinity)
            : a.item.name.localeCompare(b.item.name, "ko"))
        .slice(0, NEAR_HOSPITALS)

    /* ===== 최근 실종정보 (내가 등록한 글 맨 앞 → 저장한 지역, 없으면 전국 최근) ===== */
    const [lostPosts, setLostPosts] = useState<LostPost[] | null>(null)
    const [lostError, setLostError] = useState(false)
    useEffect(() => {
        getLostPosts().then(setLostPosts).catch(() => setLostError(true))
    }, [])
    const region = member ? member.sigunguName ?? member.sidoName : null
    const inRegion = (lostPosts ?? []).filter((post) =>
        member?.sidoName && post.sidoName === member.sidoName && (!member.sigunguName || post.sigunguName === member.sigunguName))
    const showRegion = Boolean(region) && inRegion.length > 0
    /* 내가 등록한 찾는 중인 글은 지역과 상관없이 맨 왼쪽에 (사용자 요청 2026-11-06) */
    const myLost = (lostPosts ?? []).filter((post) => post.mine)
    const recentLost = [...myLost, ...(showRegion ? inRegion : lostPosts ?? []).filter((post) => !post.mine)].slice(0, LOST_SIZE)

    /* 최근 공고 데이터 (불러오는 중이면 null) */
    const [list, setList] = useState<AnimalList | null>(null)
    const [error, setError] = useState(false)

    useEffect(() => {
        fetchAnimals({ numOfRows: 100 })
            .then(setList)
            .catch(() => setError(true))
    }, [])

    /* 종별 바로가기의 [N]마리 (종마다 마릿수만 불러옴) */
    const [speciesCount, setSpeciesCount] = useState<Record<string, number>>({})

    useEffect(() => {
        speciesList.forEach((species) => {
            countAnimals({ upkind: upkindCode[species.name] })
                .then((count) => setSpeciesCount((prev) => ({ ...prev, [species.name]: count })))
                .catch(() => {})        // 실패하면 마릿수만 안 보이게 둠
        })
    }, [])

    /* ===== 이런 아이는 어때요? =====
       로그인 전(01): 최근 공고 100마리를 마감 순 (공고가 남은 아이 먼저, utils/recommend.ts 의 deadlineOrder)
       로그인 후(02): 찜한 동물의 품종 → 종 → 마감 순 (utils/recommend.ts, 이미 찜한 아이는 뺌)
                      전국 공고 중 + 보호 중인 아이 전부(약 4,900마리)에서 고름 — 보호소찾기와 같은 목록이라 한 번 받으면 다시 씀 */
    const { favorites, loading: favoritesLoading } = useFavorites()
    const likedAnimals = favorites.filter((item) => item.kind === "animal").map((item) => item.data as AnimalItem)

    const [pool, setPool] = useState<AnimalItem[] | null>(null)
    const [poolError, setPoolError] = useState(false)
    const memberId = member?.id
    useEffect(() => {
        if (memberId === undefined) return
        fetchAllAnimals()
            .then(setPool)
            .catch(() => setPoolError(true))
    }, [memberId])

    const guestRecommends = list
        ? [...list.items].sort(deadlineOrder).slice(0, RECOMMEND_SIZE)
        : []
    const memberRecommends = pool ? recommendAnimals(pool, likedAnimals, RECOMMEND_SIZE) : []

    const recommends = member ? memberRecommends : guestRecommends
    const recommendLoading = member ? !pool || favoritesLoading : !list
    const recommendError = member ? poolError : error
    /* 설명 줄: 로그인했고 찜한 동물이 있으면 무엇을 바탕으로 골랐는지 */
    const likedBreed = topLikedBreed(likedAnimals)
    const recommendText = !member
        ? "로그인하고 마음에 드는 아이를 찜하면 비슷한 아이를 추천해요 · 지금은 공고 마감 순서예요"
        : likedBreed
            ? `찜한 동물(${likedBreed} 등)과 같은 품종·종의 아이를 먼저 보여드려요 · 같으면 공고 마감 순서`
            : "아직 찜한 동물이 없어서 공고 마감 순서예요 · 하트를 누르면 비슷한 아이를 추천해요"

    return (
        <div className="Home">
            {member ? (
                <>
                    {/* ===== 로그인 첫 구역 (분홍 큰 상자 하나: 인사 + 내 반려동물 + AI 건강 요약 + 근처 병원) ===== */}
                    <section className="Home-member">
                        {/* 인사 + 동물 찾아보기 */}
                        <div className="Home-member-head">
                            <div>
                                {/* 반려동물이 있으면 "오늘도 콩이와 함께해요", 없으면 "반가워요" */}
                                <h1>{member.nickname}님, {pet ? `오늘도 ${withJosa(pet.name, "과", "와")} 함께해요` : "반가워요"}</h1>
                                <p>
                                    지금 전국 보호소에서{" "}
                                    {/* 공고 데이터의 전체 마릿수 (불러오기 전에는 …) */}
                                    <b>{list ? `${list.totalCount.toLocaleString()}마리` : "…"}</b>가 가족을 기다리고 있어요.
                                </p>
                            </div>
                            {/* 아이콘은 발바닥 (하트는 사이트에서 "찜"이라 헷갈리지 않게, 사용자 결정 2026-11-06) */}
                            <Link to="/animal">
                                <img src={baseUrl("/img/icons/mypage/profile-paw.svg")} alt="" />
                                동물 찾아보기
                            </Link>
                        </div>

                        {/* 실종 등록(찾는 중)이 있으면 안내 (사용자 문구) */}
                        {pet?.lost && (
                            <p className="Home-lost-notice">
                                <b>{withJosa(pet.name, "이", "가")} {LOST_MESSAGE}</b>
                                <Link to="/lost">실종정보 보기 →</Link>
                            </p>
                        )}

                        <div className="Home-member-body">
                            {/* 왼쪽: 내 반려동물 — 사진 아래에 이름 밑줄 탭 (사용자 요청 2026-11-06: 이름이 길거나 여러 마리여도 모양이 깨지지 않게, 넘치면 옆으로 밀어서 봄) */}
                            <div className="Home-mypet">
                                {/* 사진 (누르면 마이페이지, 반려동물이 없으면 등록 안내) */}
                                <Link to="/mypage" className={pet?.photo ? "Home-mypet-photo has-photo" : "Home-mypet-photo"}>
                                    {pet?.photo ? (
                                        <img className="Home-mypet-img" src={pet.photo} alt={`${pet.name} 사진`} />
                                    ) : (
                                        <>
                                            <img src={baseUrl("/img/icons/paw-dog.svg")} alt="" />
                                            <p>{!pets ? "불러오는 중…" : pet ? "[반려동물 사진]" : "+ 반려동물 등록하기"}</p>
                                        </>
                                    )}
                                    {petBadge && <span className={pet?.lost ? "lost" : ""}>{petBadge}</span>}
                                </Link>
                                {pets && pets.length > 0 ? (
                                    <div className="Home-pet-names" role="tablist">
                                        {pets.map((item) => (
                                            <button
                                                type="button"
                                                role="tab"
                                                aria-selected={item.id === pet?.id}
                                                key={item.id}
                                                className={item.id === pet?.id ? "active" : ""}
                                                title={item.name}
                                                onClick={() => setPetId(item.id)}
                                            >
                                                {item.name}
                                            </button>
                                        ))}
                                    </div>
                                ) : (
                                    <h2>내 반려동물</h2>
                                )}
                                <p className="Home-mypet-info">
                                    <span>{pet ? petInfoText(pet) : "마이페이지에서 반려동물을 등록해 보세요"}</span>
                                    <Link to="/mypage">{pet ? "기록 관리 →" : "등록하기 →"}</Link>
                                </p>
                            </div>

                            {/* 오른쪽: 흰 상자 (AI 건강 요약 + 근처 병원) */}
                            <div className="Home-member-card">
                                <div className="Home-card-head">
                                    <h3>
                                        <img src={baseUrl("/img/icons/sparkle.svg")} alt="" />
                                        {petName}의 AI 건강 요약
                                    </h3>
                                    <span>{health.latestDate ? `${dateDot(health.latestDate)} 기록 기준` : "기록이 없어요"}</span>
                                </div>
                                {/* 기록이 있으면 요약 글(AI 전 예시), 없으면 기록 안내 */}
                                <p className="Home-health-text">
                                    {health.latestDate ? AI_SUMMARY_EXAMPLE : pet ? "아직 기록이 없어요. 마이페이지에서 체중·접종·병원 방문을 기록하면 여기에 보여요." : "반려동물을 등록하고 기록을 남기면 건강 요약을 볼 수 있어요."}
                                </p>
                                {/* 체중 · 다음 접종(초록) · 마지막 병원 방문 */}
                                <ul className="Home-health-stats">
                                    {health.stats.map((stat) => (
                                        <li key={stat.label} className={stat.label === "다음 접종" ? "green" : ""}>
                                            <p>{stat.label}</p>
                                            <b>{loadingStat ?? stat.value}</b>
                                        </li>
                                    ))}
                                </ul>
                                <div className="Home-health-foot">
                                    <p>기록란 정보를 바탕으로 한 요약이에요 · 수의사 진료를 대체하지 않아요</p>
                                    <Link to="/ai">AI에게 더 묻기 →</Link>
                                </div>

                                <hr />

                                <div className="Home-card-head">
                                    <h3>{withJosa(petName, "이", "가")} 갈 수 있는 근처 병원</h3>
                                    <Link to="/hospital">더 보기</Link>
                                </div>
                                {nearArea === null ? (
                                    <p className="Home-hospital-empty">마이페이지 회원정보수정에서 지역을 저장하거나 위치 권한을 허용하면 근처 병원을 보여드려요</p>
                                ) : !nearLoaded ? (
                                    <p className="Home-hospital-empty">근처 병원을 찾고 있어요…</p>
                                ) : nearHospitals.length === 0 ? (
                                    <p className="Home-hospital-empty">{nearArea}에 등록된 동물병원이 없어요</p>
                                ) : (
                                    <div className="Home-hospitals">
                                        {nearHospitals.map(({ item, km }) => (
                                            <Link to="/hospital" className="Home-hospital" key={item.id}>
                                                <b>{item.name}</b>
                                                <p>{km !== undefined ? `내 위치에서 ${distanceText(km)}` : item.area}</p>
                                                <p>{item.tel || "전화번호 없음"}</p>
                                            </Link>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </section>
                </>
            ) : (
                <main>
                    <section className="Home-hero">
                        <div className="Home-hero-text">
                            <p>입양을 기다리는 아이들</p>
                            <h1>사랑스러운 <br/> <span>가족을 기다려요 <img src={baseUrl("/img/icons/heart-title.svg")} alt="" /></span></h1>
                            <p>
                                전국 보호소의 아이들을 한곳에서 찾고, <br/> 입양 후 궁금한 건 AI에게 물어보세요.
                                {/* 공고 데이터의 전체 마릿수 (불러온 뒤에 보임) */}
                                {list && <><br/> 지금 <b>{list.totalCount.toLocaleString()}마리</b>가 가족을 기다리고 있어요.</>}
                            </p>
                            <Link to="/animal">
                                <img src={baseUrl("/img/icons/paw-button.svg")} alt="" />
                                동물 찾아보기
                            </Link>
                        </div>
                        {/* 대표 사진: 강아지와 고양이 (사용자 사진 main-photo, 2026-11-09 · 원본 9.6MB → 900px webp 61KB) */}
                        <div className="Home-hero-photo">
                            <img src={baseUrl("/img/main-photo.webp")} alt="흰 강아지와 아기 고양이가 나란히 있는 모습" />
                        </div>
                    </section>
                    {/* 로그인 상자 (form 이라 Enter 키로 로그인·브라우저 비밀번호 저장이 됨, 성공하면 이 화면이 02 로그인 화면으로 바뀜) */}
                    <form className="Home-login" onSubmit={submitLogin}>
                        <h2>로그인</h2>
                        <label>
                            <p>아이디</p>
                            <input type="text" placeholder="아이디" autoComplete="username" value={loginId} onChange={(e) => setLoginId(e.target.value)} />
                        </label>
                        <label>
                            <p>비밀번호</p>
                            <input type="password" placeholder="비밀번호" autoComplete="current-password" value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} />
                        </label>
                        {loginError && <p className="Home-login-error">{loginError}</p>}
                        <button type="submit" disabled={loginSending}>{loginSending ? "로그인 중…" : "로그인"}</button>
                        {/* 아이디·비밀번호 찾기는 한 링크로 (찾기 페이지는 아이디 탭이 기본) */}
                        <p className="Home-login-links">
                            <Link to="/find">아이디·비밀번호 찾기</Link>
                            <span>|</span>
                            <Link to="/sign?tab=signup">회원가입</Link>
                        </p>
                        <p className="Home-login-note">로그인하면 내 반려동물 건강 요약과 근처 병원 정보를 바로 볼 수 있어요.</p>
                    </form>
                </main>
            )}

            {/* 이런 아이는 어때요? (01·02 모두 첫 구역 바로 아래, 02는 사용자 결정으로 추가) */}
            <section className="Home-section">
                <div className="Home-section-head">
                    <div>
                        <h2>이런 아이는 어때요?</h2>
                        <p>{recommendText}</p>
                        {/* "공고 종료" 배지가 붙은 아이도 보호소에 있을 수 있다는 안내 (사용자 요청 2026-11-09 — 보호 여부는 확실하지 않아서 방문 확인 권유) */}
                        <p className="Home-section-note">공고기간이 만료된 아이들도 있으니, 방문해서 확인해주세요</p>
                    </div>
                    <Link to="/animal">전체 보기</Link>
                </div>
                <div className="Home-recommend">
                    {recommendError ? (
                        <DataState type="error" />
                    ) : recommendLoading ? (
                        <DataState type="loading" />
                    ) : recommends.length === 0 ? (
                        <DataState type="empty" message="지금 보호 중인 아이가 없어요" />
                    ) : (
                        recommends.map((item) => <AnimalCard key={item.desertionNo} {...toCard(item)} />)
                    )}
                </div>
            </section>

            <section className="Home-section">
                <div className="Home-section-head">
                    <div>
                        <h2>종별 바로가기</h2>
                        <p>원하는 종류의 동물을 쉽게 찾아볼 수 있어요</p>
                    </div>
                </div>
                <div className="Home-species">
                    {speciesList.map((species) => (
                        /* 누르면 동물찾기에서 그 종이 골라진 채로 열림 */
                        <Link to={`/animal?species=${species.name}`} className="Home-species-card" key={species.name}>
                            <div className={`Home-species-icon ${species.color}`}>
                                <img src={species.icon} alt="" />
                            </div>
                            <div className="Home-species-text">
                                <h3>
                                    {species.name}{" "}
                                    <span>{speciesCount[species.name] !== undefined ? `${speciesCount[species.name].toLocaleString()}마리` : "…"}</span>
                                </h3>
                                <p>{species.desc}</p>
                                <strong>{species.name} 보러 가기 →</strong>
                            </div>
                        </Link>
                    ))}
                </div>
            </section>

            <section className="Home-section">
                <div className="Home-section-head">
                    <div>
                        <h2>최근 실종정보</h2>
                        {/* 저장한 지역에 실종정보가 있으면 "[저장한 지역] 기준 · …", 없으면 전국 최근 */}
                        <p>{showRegion ? `${region} 기준 · ` : region ? "내 지역에는 실종정보가 없어서 전국 최근 순 · " : ""}비슷한 아이를 보셨다면 연락해 주세요</p>
                    </div>
                    <Link to="/lost">실종정보 더 보기</Link>
                </div>
                {lostError ? (
                    <DataState type="error" />
                ) : !lostPosts ? (
                    <DataState type="loading" />
                ) : recentLost.length === 0 ? (
                    <DataState type="empty" message="지금 찾는 중인 실종정보가 없어요" />
                ) : (
                    <div className="Home-lost">
                        {/* "이런 아이는 어때요" 카드와 같은 세로 카드 (사진 위, 글 아래 · 사용자 요청 2026-11-06) — 연락처는 실종정보 페이지에서 */}
                        {recentLost.map((post) => <LostCard key={post.id} {...lostCardProps(post)} large />)}
                    </div>
                )}
            </section>
        </div>
    )
}

export default Home
