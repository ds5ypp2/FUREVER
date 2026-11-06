import { useState, type FormEvent } from "react"
import { Link, useSearchParams } from "react-router"
import { ApiError } from "../../api/auth"
import { checkForReset, findId, resetPassword } from "../../api/find"
import { EMAIL_RULE, PASSWORD_GUIDE, isGoodPassword } from "../../utils/rules"
import "../../css/Pages/mypage/Find.css"

/* 시안 없음 — 다른 화면 디자인에 맞춰 임시 작성
   메일 발송 없이 본인 확인 방식 (사용자 결정 2026-11-06, 서버 server/routes/find.js)
   - 아이디 찾기: 이메일 → 아이디 일부를 가려서 보여 줌
   - 비밀번호 찾기: "인증메일 보내기" → 아이디·이메일이 모두 맞으면 비밀번호 변경 칸, 아니면 "아이디 혹은 이메일이 일치하지 않습니다." */

/* 페이지 탭 (?tab=pw 이면 비밀번호 찾기, 없으면 아이디 찾기) */
const tabs = [
    { key: "id", name: "아이디 찾기", to: "/find" },
    { key: "pw", name: "비밀번호 찾기", to: "/find?tab=pw" },
]

const errorText = (error: unknown, fallback: string) => (error instanceof ApiError ? error.message : fallback)

function Find() {
    const [searchParams] = useSearchParams()
    const tab = searchParams.get("tab") === "pw" ? "pw" : "id"

    return (
        <div className="Find">
            <div className="Find-card">
                <nav className="Find-tabs">
                    {tabs.map((item) => (
                        <Link to={item.to} key={item.key} className={tab === item.key ? "active" : ""}>
                            {item.name}
                        </Link>
                    ))}
                </nav>

                {/* 탭을 바꾸면 입력·결과는 처음부터 (key) */}
                {tab === "id" ? <FindId key="id" /> : <FindPassword key="pw" />}

                <p className="Find-links">
                    <Link to="/sign">로그인으로 돌아가기</Link>
                </p>
            </div>
        </div>
    )
}

/* ===== 아이디 찾기 ===== */
function FindId() {
    const [email, setEmail] = useState("")
    const [found, setFound] = useState("")
    const [error, setError] = useState("")
    const [sending, setSending] = useState(false)

    const submit = async (e: FormEvent) => {
        e.preventDefault()
        setFound("")
        if (!EMAIL_RULE.test(email.trim())) return setError("올바른 이메일을 입력해 주세요")
        setError("")
        setSending(true)
        try {
            setFound((await findId(email.trim())).username)
        } catch (err) {
            setError(errorText(err, "아이디를 찾지 못했어요"))
        } finally {
            setSending(false)
        }
    }

    return (
        /* form: Enter 키로도 찾기 */
        <form className="Find-form" onSubmit={submit}>
            <h1>아이디 찾기</h1>
            <p className="Find-desc">가입할 때 입력한 이메일을 알려 주세요</p>
            <label className="Find-field">
                <p>이메일</p>
                <input type="email" placeholder="example@email.com" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            {error && <p className="Find-error">{error}</p>}
            <button type="submit" className="Find-submit" disabled={sending}>{sending ? "찾는 중…" : "아이디 찾기"}</button>
            {/* 찾은 아이디 (일부 가려서) */}
            {found && (
                <div className="Find-result">
                    <p>가입한 아이디는 <b>{found}</b> 이에요</p>
                </div>
            )}
        </form>
    )
}

/* ===== 비밀번호 찾기 ===== */
function FindPassword() {
    /* 1단계: 아이디 + 이메일 확인 → 2단계: 새 비밀번호 → 3단계: 완료 */
    const [step, setStep] = useState<"check" | "reset" | "done">("check")
    const [username, setUsername] = useState("")
    const [email, setEmail] = useState("")
    const [password, setPassword] = useState("")
    const [password2, setPassword2] = useState("")
    const [error, setError] = useState("")
    const [sending, setSending] = useState(false)

    const check = async (e: FormEvent) => {
        e.preventDefault()
        if (!username.trim() || !email.trim()) return setError("아이디와 이메일을 모두 입력해 주세요")
        setError("")
        setSending(true)
        try {
            await checkForReset(username.trim(), email.trim())
            setStep("reset")
        } catch (err) {
            setError(errorText(err, "아이디 혹은 이메일이 일치하지 않습니다."))
        } finally {
            setSending(false)
        }
    }

    const reset = async (e: FormEvent) => {
        e.preventDefault()
        if (!isGoodPassword(password)) return setError(`비밀번호는 ${PASSWORD_GUIDE}`)
        if (password !== password2) return setError("새 비밀번호가 서로 달라요")
        setError("")
        setSending(true)
        try {
            await resetPassword(password)
            setStep("done")
        } catch (err) {
            setError(errorText(err, "비밀번호를 바꾸지 못했어요"))
            /* 확인 시간이 지났으면 처음부터 */
            if (err instanceof ApiError && !err.field) setStep("check")
        } finally {
            setSending(false)
        }
    }

    if (step === "done") {
        return (
            <div className="Find-form">
                <h1>비밀번호 찾기</h1>
                <p className="Find-done">비밀번호를 바꿨어요. 새 비밀번호로 로그인해 주세요.</p>
                <Link to="/sign" className="Find-submit">로그인하기</Link>
            </div>
        )
    }

    if (step === "reset") {
        return (
            <form className="Find-form" onSubmit={reset}>
                <h1>비밀번호 변경</h1>
                <p className="Find-desc"><b>{username}</b> 계정의 새 비밀번호를 입력해 주세요 (10분 안에)</p>
                {/* 브라우저 비밀번호 저장이 아이디를 알 수 있게 (화면에는 안 보임) */}
                <input type="text" autoComplete="username" value={username} readOnly hidden />
                <label className="Find-field">
                    <p>새 비밀번호</p>
                    <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
                    <span className="Find-hint">{PASSWORD_GUIDE}</span>
                </label>
                <label className="Find-field">
                    <p>새 비밀번호 확인</p>
                    <input type="password" autoComplete="new-password" value={password2} onChange={(e) => setPassword2(e.target.value)} />
                </label>
                {error && <p className="Find-error">{error}</p>}
                <button type="submit" className="Find-submit" disabled={sending}>{sending ? "바꾸는 중…" : "비밀번호 바꾸기"}</button>
            </form>
        )
    }

    return (
        <form className="Find-form" onSubmit={check}>
            <h1>비밀번호 찾기</h1>
            <p className="Find-desc">아이디와 가입한 이메일을 입력해 주세요</p>
            <label className="Find-field">
                <p>아이디</p>
                <input type="text" placeholder="아이디" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} />
            </label>
            <label className="Find-field">
                <p>이메일</p>
                <input type="email" placeholder="example@email.com" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            {error && <p className="Find-error">{error}</p>}
            {/* 메일은 보내지 않고, 모두 맞으면 바로 비밀번호 변경 칸이 나옴 (사용자 결정) */}
            <button type="submit" className="Find-submit" disabled={sending}>{sending ? "확인하는 중…" : "인증메일 보내기"}</button>
            <p className="Find-note">아이디와 이메일이 모두 맞으면 바로 새 비밀번호를 정할 수 있어요.</p>
        </form>
    )
}

export default Find
