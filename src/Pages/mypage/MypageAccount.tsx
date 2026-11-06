import { useEffect, useState, type FormEvent, type ReactNode } from "react"
import { useNavigate } from "react-router"
import { ApiError } from "../../api/auth"
import { changePassword, getAccount, leaveAccount, updateProfile, updateRegion, type Account } from "../../api/account"
import { fetchSido, fetchSigungu, type SidoItem, type SigunguItem } from "../../api/filter"
import { useAuth } from "../../context/authContext"
import DataState from "../../components/DataState"
import { EMAIL_RULE, NICKNAME_MAX, PASSWORD_GUIDE, isGoodPassword } from "../../utils/rules"
import "../../css/Pages/mypage/MypageAccount.css"

/* 마이페이지 왼쪽 메뉴의 계정 관리 화면 2개 (Mypage.tsx 오른쪽 내용 칸에 들어감)
   - 회원정보수정 /mypage?tab=edit   (맨 위 지역 설정 · 닉네임 · 이메일 · 비밀번호 변경)
     ※ 예전 "지역찾기" 메뉴는 없애고 지역 설정을 이 화면 맨 위로 옮김 (사용자 요청 2026-11-06, 예전 주소 ?tab=region 도 여기로)
   - 회원탈퇴     /mypage?tab=leave */

/* 저장 결과 안내 (성공은 초록, 실패는 빨강) */
type Notice = { type: "ok" | "error", text: string } | null

const errorText = (error: unknown, fallback: string) => (error instanceof ApiError ? error.message : fallback)

/* 칸 이름이 같은 오류만 꺼냄 (서버가 보낸 field 기준) */
const fieldOf = (error: ApiError | null, field: string) => (error?.field === field ? error.message : undefined)

/* 처음 채울 내 정보를 불러온 뒤 폼을 그림 (지역 설정·회원정보 공통)
   불러오는 중·실패는 여기서 보여주고, 폼은 다 불러온 정보를 처음 값으로 받음 */
function WithAccount({ children }: { children: (account: Account) => ReactNode }) {
    const [account, setAccount] = useState<Account | null>(null)
    const [failed, setFailed] = useState(false)
    useEffect(() => {
        getAccount().then(setAccount).catch(() => setFailed(true))
    }, [])
    if (failed) return <section className="Mypage-box"><DataState type="error" /></section>
    if (!account) return <section className="Mypage-box"><DataState type="loading" /></section>
    return <>{children(account)}</>
}

function NoticeBox({ notice }: { notice: Notice }) {
    if (!notice) return null
    return <p className={`Account-notice ${notice.type}`}>{notice.text}</p>
}

/* ===== 지역 설정 (회원정보수정 맨 위 상자) ===== */
function RegionForm({ account }: { account: Account }) {
    const { setUser } = useAuth()

    const [sidoList, setSidoList] = useState<SidoItem[]>([])
    const [sigunguList, setSigunguList] = useState<SigunguItem[]>([])
    /* 처음에는 저장해 둔 지역이 골라져 있음 */
    const [sidoCode, setSidoCode] = useState(account.sidoCode ?? "")
    const [sigunguCode, setSigunguCode] = useState(account.sigunguCode ?? "")
    const [sending, setSending] = useState(false)
    const [notice, setNotice] = useState<Notice>(null)

    /* 시·도 목록 (회원가입과 같은 공공데이터) */
    useEffect(() => {
        fetchSido().then(setSidoList).catch(() => setSidoList([]))
    }, [])

    /* 시·도를 고르면 그 시·도의 시·군·구 목록 */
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

    const submit = async (e: FormEvent) => {
        e.preventDefault()
        setSending(true)
        setNotice(null)
        try {
            const user = await updateRegion({
                sidoCode: sidoCode || undefined,
                sidoName: sidoList.find((item) => item.orgCd === sidoCode)?.orgdownNm,
                sigunguCode: sigunguCode || undefined,
                sigunguName: sigunguList.find((item) => item.orgCd === sigunguCode)?.orgdownNm,
            })
            setUser(user)        // 왼쪽 프로필·메인 "[지역] 기준"이 바로 바뀜
            setNotice({ type: "ok", text: sidoCode ? "지역을 저장했어요" : "저장한 지역을 지웠어요" })
        } catch (error) {
            setNotice({ type: "error", text: errorText(error, "지역을 저장하지 못했어요") })
        } finally {
            setSending(false)
        }
    }

    return (
        <section className="Mypage-box Account">
            <div className="Account-head">
                <h1>회원정보수정</h1>
                <p>지역 설정 · 저장한 지역을 기준으로 메인의 최근 실종정보·근처 병원과 시설찾기의 "선호지역으로 보기"를 보여드려요</p>
            </div>
            <form className="Account-form" onSubmit={submit}>
                <div className="Account-field">
                    <p>지역</p>
                    <div className="Account-region">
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
                    <span>시·군·구는 고르지 않아도 돼요 · 둘 다 비우고 저장하면 지역이 지워져요</span>
                </div>
                <NoticeBox notice={notice} />
                <button type="submit" className="Account-submit" disabled={sending}>{sending ? "저장하는 중…" : "저장하기"}</button>
            </form>
        </section>
    )
}

/* ===== 회원정보수정 (지역 설정 + 닉네임 · 이메일 + 비밀번호 변경) ===== */
export function MypageEdit() {
    return (
        <WithAccount>
            {(account) => (
                <>
                    <RegionForm account={account} />
                    <EditForm account={account} />
                </>
            )}
        </WithAccount>
    )
}

function EditForm({ account }: { account: Account }) {
    const { setUser } = useAuth()

    /* 회원정보 */
    const [nickname, setNickname] = useState(account.nickname ?? "")
    const [email, setEmail] = useState(account.email)
    const [profileError, setProfileError] = useState<ApiError | null>(null)
    const [profileNotice, setProfileNotice] = useState<Notice>(null)
    const [profileSending, setProfileSending] = useState(false)

    /* 비밀번호 변경 */
    const [currentPassword, setCurrentPassword] = useState("")
    const [newPassword, setNewPassword] = useState("")
    const [newPassword2, setNewPassword2] = useState("")
    const [passwordError, setPasswordError] = useState<ApiError | null>(null)
    const [passwordNotice, setPasswordNotice] = useState<Notice>(null)
    const [passwordSending, setPasswordSending] = useState(false)

    const submitProfile = async (e: FormEvent) => {
        e.preventDefault()
        setProfileNotice(null)
        if (nickname.trim().length > NICKNAME_MAX) return setProfileError(new ApiError(`닉네임은 ${NICKNAME_MAX}자까지 쓸 수 있어요`, 400, "nickname"))
        if (!EMAIL_RULE.test(email.trim())) return setProfileError(new ApiError("올바른 이메일을 입력해 주세요", 400, "email"))
        setProfileError(null)
        setProfileSending(true)
        try {
            setUser(await updateProfile(nickname.trim(), email.trim()))     // 헤더·왼쪽 프로필 닉네임이 바로 바뀜
            setProfileNotice({ type: "ok", text: "회원정보를 저장했어요" })
        } catch (error) {
            if (error instanceof ApiError && error.field) setProfileError(error)
            else setProfileNotice({ type: "error", text: errorText(error, "회원정보를 저장하지 못했어요") })
        } finally {
            setProfileSending(false)
        }
    }

    const submitPassword = async (e: FormEvent) => {
        e.preventDefault()
        setPasswordNotice(null)
        if (!currentPassword) return setPasswordError(new ApiError("지금 비밀번호를 입력해 주세요", 400, "currentPassword"))
        if (!isGoodPassword(newPassword)) return setPasswordError(new ApiError(`비밀번호는 ${PASSWORD_GUIDE}`, 400, "newPassword"))
        if (newPassword !== newPassword2) return setPasswordError(new ApiError("새 비밀번호가 서로 달라요", 400, "newPassword2"))
        setPasswordError(null)
        setPasswordSending(true)
        try {
            await changePassword(currentPassword, newPassword)
            setCurrentPassword("")
            setNewPassword("")
            setNewPassword2("")
            setPasswordNotice({ type: "ok", text: "비밀번호를 바꿨어요. 다음 로그인부터 새 비밀번호를 써 주세요" })
        } catch (error) {
            if (error instanceof ApiError && error.field) setPasswordError(error)
            else setPasswordNotice({ type: "error", text: errorText(error, "비밀번호를 바꾸지 못했어요") })
        } finally {
            setPasswordSending(false)
        }
    }

    const nicknameError = fieldOf(profileError, "nickname")
    const emailError = fieldOf(profileError, "email")
    const currentError = fieldOf(passwordError, "currentPassword")
    const newError = fieldOf(passwordError, "newPassword")
    const new2Error = fieldOf(passwordError, "newPassword2")

    return (
        <>
            <section className="Mypage-box Account">
                <div className="Account-head">
                    <h2>닉네임 · 이메일</h2>
                </div>
                <form className="Account-form" onSubmit={submitProfile}>
                    <div className="Account-field">
                        <p>아이디</p>
                        <input type="text" value={account.username} readOnly disabled />
                        <span>아이디는 바꿀 수 없어요</span>
                    </div>
                    <label className="Account-field">
                        <p>닉네임</p>
                        <input
                            type="text"
                            placeholder={account.username}
                            maxLength={NICKNAME_MAX}
                            className={nicknameError ? "error" : ""}
                            value={nickname}
                            onChange={(e) => setNickname(e.target.value)}
                        />
                        <span className={nicknameError ? "error" : ""}>{nicknameError ?? `${NICKNAME_MAX}자까지 · 비워 두면 아이디로 보여요`}</span>
                    </label>
                    <label className="Account-field">
                        <p>이메일</p>
                        <input
                            type="email"
                            autoComplete="email"
                            className={emailError ? "error" : ""}
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                        />
                        <span className={emailError ? "error" : ""}>{emailError ?? "아이디·비밀번호를 찾을 때 사용해요"}</span>
                    </label>
                    <NoticeBox notice={profileNotice} />
                    <button type="submit" className="Account-submit" disabled={profileSending}>{profileSending ? "저장하는 중…" : "저장하기"}</button>
                </form>
            </section>

            <section className="Mypage-box Account">
                <div className="Account-head">
                    <h2>비밀번호 변경</h2>
                </div>
                <form className="Account-form" onSubmit={submitPassword}>
                    {/* 브라우저 비밀번호 저장이 아이디를 알 수 있게 (화면에는 안 보임) */}
                    <input type="text" autoComplete="username" value={account.username} readOnly hidden />
                    <label className="Account-field">
                        <p>지금 비밀번호</p>
                        <input
                            type="password"
                            autoComplete="current-password"
                            className={currentError ? "error" : ""}
                            value={currentPassword}
                            onChange={(e) => setCurrentPassword(e.target.value)}
                        />
                        {currentError && <span className="error">{currentError}</span>}
                    </label>
                    <label className="Account-field">
                        <p>새 비밀번호</p>
                        <input
                            type="password"
                            autoComplete="new-password"
                            className={newError ? "error" : ""}
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                        />
                        <span className={newError ? "error" : ""}>{newError ?? PASSWORD_GUIDE}</span>
                    </label>
                    <label className="Account-field">
                        <p>새 비밀번호 확인</p>
                        <input
                            type="password"
                            autoComplete="new-password"
                            className={new2Error ? "error" : ""}
                            value={newPassword2}
                            onChange={(e) => setNewPassword2(e.target.value)}
                        />
                        {new2Error && <span className="error">{new2Error}</span>}
                    </label>
                    <NoticeBox notice={passwordNotice} />
                    <button type="submit" className="Account-submit" disabled={passwordSending}>{passwordSending ? "바꾸는 중…" : "비밀번호 바꾸기"}</button>
                </form>
            </section>
        </>
    )
}

/* ===== 회원탈퇴 ===== */
export function MypageLeave() {
    const { signOut } = useAuth()
    const navigate = useNavigate()
    const [agree, setAgree] = useState(false)
    const [password, setPassword] = useState("")
    const [error, setError] = useState<ApiError | null>(null)
    const [sending, setSending] = useState(false)

    const submit = async (e: FormEvent) => {
        e.preventDefault()
        if (!agree) return setError(new ApiError("안내를 확인하고 동의해 주세요", 400, "agree"))
        if (!password) return setError(new ApiError("비밀번호를 입력해 주세요", 400, "password"))
        setError(null)
        setSending(true)
        try {
            await leaveAccount(password, agree)
            /* 화면도 로그아웃 상태로 + 메인으로 (서버는 탈퇴하며 세션을 이미 지움) */
            signOut()
            navigate("/", { replace: true })
        } catch (err) {
            setError(err instanceof ApiError ? err : new ApiError("탈퇴하지 못했어요", 0))
            setSending(false)
        }
    }

    const passwordError = fieldOf(error, "password")

    return (
        <section className="Mypage-box Account">
            <div className="Account-head">
                <h1>회원탈퇴</h1>
            </div>
            <form className="Account-form" onSubmit={submit}>
                {/* 탈퇴하면 지워지는 것 (TODO: 기능이 생길 때마다 목록 확인) */}
                <div className="Account-warning">
                    <b>탈퇴하기 전에 꼭 확인해 주세요</b>
                    <ul>
                        <li>회원 정보(아이디·이메일·닉네임·저장한 지역)가 모두 지워져요</li>
                        <li>등록한 반려동물, 기록, 찜, 실종 등록도 함께 지워져요</li>
                        <li>지운 정보는 되돌릴 수 없고, 같은 아이디로 다시 가입할 수 있어요</li>
                    </ul>
                </div>
                <label className="Account-check">
                    <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
                    <p>위 내용을 확인했고, 탈퇴에 동의해요</p>
                </label>
                <label className="Account-field">
                    <p>비밀번호 확인</p>
                    <input
                        type="password"
                        autoComplete="current-password"
                        className={passwordError ? "error" : ""}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                    />
                    {passwordError && <span className="error">{passwordError}</span>}
                </label>
                {/* 칸이 없는 오류(동의, 서버 연결 등)는 버튼 위에 */}
                {error && error.field !== "password" && <p className="Account-notice error">{error.message}</p>}
                <button type="submit" className="Account-submit leave" disabled={sending}>{sending ? "탈퇴하는 중…" : "탈퇴하기"}</button>
            </form>
        </section>
    )
}
