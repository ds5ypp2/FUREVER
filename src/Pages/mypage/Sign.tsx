import { useState } from "react"
import { Link, useSearchParams } from "react-router"
import "../../css/Pages/mypage/Sign.css"

/* 페이지 탭 (?tab=signup 이면 회원가입, 없으면 로그인) */
const tabs = [
    { key: "login", name: "로그인", to: "/login" },
    { key: "signup", name: "회원가입", to: "/login?tab=signup" },
]

/* 약관 동의 항목 */
const agreeList = [
    { key: "terms", name: "이용약관 동의", required: true },
    { key: "privacy", name: "개인정보 수집·이용 동의", required: true },
    { key: "location", name: "위치정보 이용 동의", required: false },
]

function Sign() {
    /* TODO: 로그인 상태 관리는 백엔드 서버 생성 후 작성 */
    const [searchParams] = useSearchParams()
    const tab = searchParams.get("tab") === "signup" ? "signup" : "login"

    /* 약관 동의 체크 상태 (화면 선택용) */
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
    const passwordOk = password.length >= 8 && /[A-Za-z]/.test(password) && /[0-9]/.test(password) && /[^A-Za-z0-9]/.test(password)
    const passwordError = password !== "" && !passwordOk
    const passwordCheckError = passwordCheck !== "" && passwordCheck !== password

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

                {/* TODO: 입력칸을 <form>으로 묶어 Enter 키로 보내기·브라우저 비밀번호 저장 가능하게 (로그인/회원가입 기능 생성 시) */}
                {tab === "login" ? (
                    /* ===== 로그인 ===== */
                    <>
                        <h1>다시 만나 반가워요</h1>
                        <label className="Sign-field">
                            <p>아이디</p>
                            <input type="text" placeholder="아이디" />
                        </label>
                        <label className="Sign-field">
                            <p>비밀번호</p>
                            <input type="password" placeholder="비밀번호" />
                        </label>
                        {/* TODO: 로그인 기능(백엔드) 생성 후 작성 */}
                        <button className="Sign-submit login">로그인</button>
                    </>
                ) : (
                    /* ===== 회원가입 ===== */
                    <>
                        <h1>Furever와 함께해요</h1>
                        <label className="Sign-field">
                            <p>아이디</p>
                            <input type="text" placeholder="영문, 숫자 4~16자" />
                        </label>
                        <label className="Sign-field">
                            <p>비밀번호</p>
                            <input
                                type="password"
                                placeholder="8자 이상"
                                className={passwordError ? "error" : ""}
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                            />
                            {/* 양식에 맞지 않으면 안내 글이 붉은 글씨로 바뀜 */}
                            <span className={passwordError ? "error" : ""}>
                                {passwordError ? "8자 이상, 영문·숫자·특수문자를 모두 섞어 주세요" : "영문, 숫자, 특수문자를 섞어 주세요"}
                            </span>
                        </label>
                        <label className="Sign-field">
                            <p>비밀번호 확인</p>
                            <input
                                type="password"
                                placeholder="비밀번호를 한 번 더 입력해 주세요"
                                className={passwordCheckError ? "error" : ""}
                                value={passwordCheck}
                                onChange={(e) => setPasswordCheck(e.target.value)}
                            />
                            {passwordCheckError && <span className="error">비밀번호가 일치하지 않아요</span>}
                        </label>
                        <label className="Sign-field">
                            <p>이메일</p>
                            <input type="email" placeholder="example@email.com" />
                            <span>아이디·비밀번호를 찾을 때 사용해요</span>
                        </label>
                        <div className="Sign-field">
                            <p>지역</p>
                            {/* TODO: 시·도 / 시·군·구 목록은 지역 데이터 연결 후 추가 */}
                            <div className="Sign-region">
                                <select defaultValue="">
                                    <option value="" disabled>시·도 선택</option>
                                </select>
                                <select defaultValue="">
                                    <option value="" disabled>시·군·구 선택</option>
                                </select>
                            </div>
                            <span>마이페이지 지역찾기에서 언제든 바꿀 수 있어요</span>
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

                        {/* TODO: 회원가입 기능(백엔드) 생성 후 작성 */}
                        <button className="Sign-submit">가입하기</button>
                    </>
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
