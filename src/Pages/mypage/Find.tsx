import { Link, useSearchParams } from "react-router"
import "../../css/Pages/mypage/Find.css"

/* 시안 없음 — 다른 화면 디자인에 맞춰 임시 작성 */

/* 페이지 탭 (?tab=pw 이면 비밀번호 찾기, 없으면 아이디 찾기) */
const tabs = [
    { key: "id", name: "아이디 찾기", to: "/find" },
    { key: "pw", name: "비밀번호 찾기", to: "/find?tab=pw" },
]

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

                {/* TODO: 메일 발송/확인 기능은 백엔드 연결 후 */}
                {/* TODO: 입력칸을 <form>으로 묶어 Enter 키로 보내기 (기능 생성 시) */}
                {tab === "id" ? (
                    /* ===== 아이디 찾기 ===== */
                    <>
                        <h1>아이디 찾기</h1>
                        <p className="Find-desc">가입할 때 입력한 이메일을 알려 주세요</p>
                        <label className="Find-field">
                            <p>이메일</p>
                            <input type="email" placeholder="example@email.com" />
                        </label>
                        <button className="Find-submit">아이디 찾기</button>
                        {/* 결과 자리: 이메일로 찾은 아이디 */}
                        <div className="Find-result">
                            <p>[찾은 아이디 표시 자리 · 일부 가려서 표시 예) ab**12]</p>
                        </div>
                    </>
                ) : (
                    /* ===== 비밀번호 찾기 ===== */
                    <>
                        <h1>비밀번호 찾기</h1>
                        <p className="Find-desc">아이디와 가입한 이메일을 입력해 주세요</p>
                        <label className="Find-field">
                            <p>아이디</p>
                            <input type="text" placeholder="아이디" />
                        </label>
                        <label className="Find-field">
                            <p>이메일</p>
                            <input type="email" placeholder="example@email.com" />
                        </label>
                        <button className="Find-submit">인증메일 보내기</button>
                        <p className="Find-note">입력한 이메일로 비밀번호를 다시 설정할 수 있는 링크를 보내 드려요.</p>
                    </>
                )}

                <p className="Find-links">
                    <Link to="/login">로그인으로 돌아가기</Link>
                </p>
            </div>
        </div>
    )
}

export default Find
