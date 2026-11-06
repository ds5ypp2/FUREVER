import { useEffect, useState, type FormEvent } from "react"
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router"
import { ApiError, login, signup } from "../../api/auth"
import { useAuth } from "../../context/authContext"
import { fetchSido, fetchSigungu, type SidoItem, type SigunguItem } from "../../api/filter"
import { EMAIL_RULE, USERNAME_RULE, isGoodPassword } from "../../utils/rules"   // 서버와 같은 입력 규칙
import "../../css/Pages/mypage/Sign.css"

/* 페이지 탭 (?tab=signup 이면 회원가입, 없으면 로그인) */
const tabs = [
    { key: "login", name: "로그인", to: "/sign" },
    { key: "signup", name: "회원가입", to: "/sign?tab=signup" },
]

/* 약관 동의 항목 */
const agreeList = [
    { key: "terms", name: "이용약관 동의", required: true },
    { key: "privacy", name: "개인정보 수집·이용 동의", required: true },
    { key: "location", name: "위치정보 이용 동의", required: false },
]

/* 입력값 형식 (server/routes/auth.js 의 검사와 같게) */

/* 로그인 후 돌아갈 주소: 사이트 안의 주소(/로 시작)만 허용 (다른 사이트로 보내는 주소는 무시) */
function safeNext(next: string | null) {
    return next && next.startsWith("/") && !next.startsWith("//") ? next : "/"
}

function Sign() {
    const [searchParams] = useSearchParams()
    const tab = searchParams.get("tab") === "signup" ? "signup" : "login"
    const navigate = useNavigate()
    /* 로그인 상태 보관함 (로그인하면 여기에 넣어서 헤더·메인이 바로 바뀜) */
    const { user, setUser } = useAuth()
    /* 마이페이지처럼 로그인이 필요한 곳에서 왔으면 로그인 후 그곳으로 (/sign?next=/mypage) */
    const next = safeNext(searchParams.get("next"))
    /* 회원가입을 마치고 로그인 탭으로 오면 안내 */
    const joined = (useLocation().state as { joined?: boolean } | null)?.joined === true

    /* ===== 로그인 ===== */
    const [loginId, setLoginId] = useState("")
    const [loginPassword, setLoginPassword] = useState("")
    const [loginError, setLoginError] = useState("")
    const [loginSending, setLoginSending] = useState(false)

    const submitLogin = async (e: FormEvent) => {
        e.preventDefault()          // 페이지가 새로고침되지 않게 (Enter 키로도 보내짐)
        if (!loginId || !loginPassword) return setLoginError("아이디와 비밀번호를 입력해 주세요")
        setLoginSending(true)
        setLoginError("")
        try {
            setUser(await login(loginId, loginPassword))   // 보관함에 저장 → 헤더·메인이 로그인 상태로 바뀜
            navigate(next, { replace: true })              // 메인(또는 원래 가려던 곳)으로
        } catch (error) {
            setLoginError(error instanceof ApiError ? error.message : "로그인하지 못했어요")
        } finally {
            setLoginSending(false)
        }
    }

    /* ===== 회원가입 ===== */
    const [username, setUsername] = useState("")
    const [email, setEmail] = useState("")

    /* 약관 동의 체크 상태 */
    const [agree, setAgree] = useState<Record<string, boolean>>({ terms: false, privacy: false, location: false })
    const allAgree = agreeList.every((item) => agree[item.key])

    /* 전체 동의: 모두 체크되어 있으면 모두 해제, 아니면 모두 체크 */
    const toggleAll = () => {
        const next = !allAgree
        setAgree({ terms: next, privacy: next, location: next })
    }

    /* 비밀번호 양식 검사 (화면에서만 검사, 입력을 시작하면 표시) */
    const [password, setPassword] = useState("")
    const [passwordCheck, setPasswordCheck] = useState("")
    const passwordOk = isGoodPassword(password)
    const passwordError = password !== "" && !passwordOk
    const passwordCheckError = passwordCheck !== "" && passwordCheck !== password

    /* 지역 (선택): 공공데이터의 시·도 / 시·군·구 목록 (동물찾기와 같은 목록) */
    const [sidoList, setSidoList] = useState<SidoItem[]>([])
    const [sigunguList, setSigunguList] = useState<SigunguItem[]>([])
    const [sidoCode, setSidoCode] = useState("")
    const [sigunguCode, setSigunguCode] = useState("")

    useEffect(() => {
        if (tab !== "signup") return
        fetchSido().then(setSidoList).catch(() => setSidoList([]))
    }, [tab])

    useEffect(() => {
        if (!sidoCode) return
        let cancelled = false
        fetchSigungu(sidoCode)
            .then((items) => { if (!cancelled) setSigunguList(items) })
            .catch(() => { if (!cancelled) setSigunguList([]) })
        return () => { cancelled = true }
    }, [sidoCode])

    const selectSido = (code: string) => {
        setSidoCode(code)
        setSigunguCode("")
        setSigunguList([])
    }

    /* 서버가 알려 준 오류 (어느 칸인지 + 문구) */
    const [signupError, setSignupError] = useState<{ field?: string, message: string } | null>(null)
    const [signupSending, setSignupSending] = useState(false)
    const fieldError = (field: string) => (signupError?.field === field ? signupError.message : undefined)

    const submitSignup = async (e: FormEvent) => {
        e.preventDefault()
        /* 화면에서 먼저 검사 (서버도 한 번 더 검사함) */
        const fail = (field: string, message: string) => setSignupError({ field, message })
        if (!USERNAME_RULE.test(username)) return fail("username", "아이디를 영문, 숫자 4~16자로 입력해 주세요")
        if (!passwordOk) return fail("password", "8자 이상, 영문·숫자·특수문자를 모두 섞어 주세요")
        if (passwordCheck !== password) return fail("passwordCheck", "비밀번호가 일치하지 않아요")
        if (!EMAIL_RULE.test(email.trim())) return fail("email", "올바른 이메일을 입력해 주세요")
        if (!agree.terms || !agree.privacy) return fail("agree", "필수 약관에 동의해 주세요")

        setSignupSending(true)
        setSignupError(null)
        try {
            await signup({
                username,
                password,
                email: email.trim(),
                sidoCode: sidoCode || undefined,
                sidoName: sidoList.find((item) => item.orgCd === sidoCode)?.orgdownNm,
                sigunguCode: sigunguCode || undefined,
                sigunguName: sigunguList.find((item) => item.orgCd === sigunguCode)?.orgdownNm,
                agreeTerms: agree.terms,
                agreePrivacy: agree.privacy,
                agreeLocation: agree.location,
            })
            navigate(searchParams.get("next") ? `/sign?next=${encodeURIComponent(next)}` : "/sign", { state: { joined: true } })   // 가입하면 로그인 탭으로 (돌아갈 곳은 그대로)
        } catch (error) {
            if (error instanceof ApiError) setSignupError({ field: error.field, message: error.message })
            else setSignupError({ message: "가입하지 못했어요" })
        } finally {
            setSignupSending(false)
        }
    }

    /* 이미 로그인했으면 로그인·회원가입 화면 대신 메인(또는 돌아갈 곳)으로 */
    if (user) return <Navigate to={next} replace />

    return (
        <div className="Sign">
            <div className="Sign-card">
                <nav className="Sign-tabs">
                    {tabs.map((item) => (
                        <Link to={item.to} key={item.key} className={tab === item.key ? "active" : ""}>
                            {item.name}
                        </Link>
                    ))}
                </nav>

                {/* 입력칸을 <form>으로 묶어 Enter 키로 보내기·브라우저 비밀번호 저장이 됨 (모양은 그대로: display: contents) */}
                {tab === "login" ? (
                    /* ===== 로그인 ===== */
                    <form className="Sign-form" onSubmit={submitLogin}>
                        <h1>다시 만나 반가워요</h1>
                        {joined && <p className="Sign-message">가입이 끝났어요. 로그인해 주세요</p>}
                        <label className="Sign-field">
                            <p>아이디</p>
                            <input type="text" placeholder="아이디" autoComplete="username" value={loginId} onChange={(e) => setLoginId(e.target.value)} />
                        </label>
                        <label className="Sign-field">
                            <p>비밀번호</p>
                            <input type="password" placeholder="비밀번호" autoComplete="current-password" value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} />
                        </label>
                        {loginError && <p className="Sign-message error">{loginError}</p>}
                        <button type="submit" className="Sign-submit login" disabled={loginSending}>
                            {loginSending ? "로그인 중…" : "로그인"}
                        </button>
                    </form>
                ) : (
                    /* ===== 회원가입 ===== */
                    <form className="Sign-form" onSubmit={submitSignup}>
                        <h1>Furever와 함께해요</h1>
                        <label className="Sign-field">
                            <p>아이디</p>
                            <input
                                type="text"
                                placeholder="영문, 숫자 4~16자"
                                autoComplete="username"
                                className={fieldError("username") ? "error" : ""}
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                            />
                            {fieldError("username") && <span className="error">{fieldError("username")}</span>}
                        </label>
                        <label className="Sign-field">
                            <p>비밀번호</p>
                            <input
                                type="password"
                                placeholder="8자 이상"
                                autoComplete="new-password"
                                className={passwordError || fieldError("password") ? "error" : ""}
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                            />
                            {/* 양식에 맞지 않으면 안내 글이 붉은 글씨로 바뀜 */}
                            <span className={passwordError || fieldError("password") ? "error" : ""}>
                                {passwordError || fieldError("password") ? "8자 이상, 영문·숫자·특수문자를 모두 섞어 주세요" : "영문, 숫자, 특수문자를 섞어 주세요"}
                            </span>
                        </label>
                        <label className="Sign-field">
                            <p>비밀번호 확인</p>
                            <input
                                type="password"
                                placeholder="비밀번호를 한 번 더 입력해 주세요"
                                autoComplete="new-password"
                                className={passwordCheckError || fieldError("passwordCheck") ? "error" : ""}
                                value={passwordCheck}
                                onChange={(e) => setPasswordCheck(e.target.value)}
                            />
                            {(passwordCheckError || fieldError("passwordCheck")) && <span className="error">비밀번호가 일치하지 않아요</span>}
                        </label>
                        <label className="Sign-field">
                            <p>이메일</p>
                            <input
                                type="email"
                                placeholder="example@email.com"
                                autoComplete="email"
                                className={fieldError("email") ? "error" : ""}
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                            />
                            <span className={fieldError("email") ? "error" : ""}>{fieldError("email") ?? "아이디·비밀번호를 찾을 때 사용해요"}</span>
                        </label>
                        <div className="Sign-field">
                            <p>지역 (선택)</p>
                            <div className="Sign-region">
                                <select aria-label="시·도" value={sidoCode} onChange={(e) => selectSido(e.target.value)}>
                                    <option value="">시·도 선택</option>
                                    {sidoList.map((item) => (
                                        <option key={item.orgCd} value={item.orgCd}>{item.orgdownNm}</option>
                                    ))}
                                </select>
                                <select aria-label="시·군·구" value={sigunguCode} onChange={(e) => setSigunguCode(e.target.value)} disabled={!sidoCode || sigunguList.length === 0}>
                                    <option value="">시·군·구 선택</option>
                                    {sigunguList.map((item) => (
                                        <option key={item.orgCd} value={item.orgCd}>{item.orgdownNm}</option>
                                    ))}
                                </select>
                            </div>
                            <span>마이페이지 회원정보수정에서 언제든 바꿀 수 있어요</span>
                        </div>

                        {/* 약관 동의 */}
                        <div className="Sign-agree">
                            <label className="Sign-agree-all">
                                <input type="checkbox" checked={allAgree} onChange={toggleAll} />
                                <strong>전체 동의</strong>
                            </label>
                            {agreeList.map((item) => (
                                <div className="Sign-agree-item" key={item.key}>
                                    <label>
                                        <input
                                            type="checkbox"
                                            checked={agree[item.key]}
                                            onChange={() => setAgree({ ...agree, [item.key]: !agree[item.key] })}
                                        />
                                        <p>
                                            {item.name}{" "}
                                            <b className={item.required ? "required" : ""}>{item.required ? "(필수)" : "(선택)"}</b>
                                        </p>
                                    </label>
                                    {/* TODO: 약관 내용 보기 (팝업 또는 약관 페이지) 추후 작성 */}
                                    <button type="button">보기</button>
                                </div>
                            ))}
                        </div>

                        {/* 칸이 정해지지 않은 오류(약관, 서버 연결 등)는 버튼 위에 */}
                        {signupError && (!signupError.field || signupError.field === "agree") && (
                            <p className="Sign-message error">{signupError.message}</p>
                        )}
                        <button type="submit" className="Sign-submit" disabled={signupSending}>
                            {signupSending ? "가입하는 중…" : "가입하기"}
                        </button>
                    </form>
                )}

                {/* 아이디·비밀번호 찾기는 한 링크로 (찾기 페이지는 아이디 탭이 기본) */}
                <p className="Sign-links">
                    <Link to="/find">아이디·비밀번호 찾기</Link>
                </p>
            </div>
        </div>
    )
}

export default Sign
