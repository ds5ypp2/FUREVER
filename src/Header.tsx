import { Link, useNavigate } from "react-router"
import "./css/componeent/Header.css"
import { useEffect, useRef, useState, type FormEvent } from "react"
import { useAuth } from "./context/authContext"
import { baseUrl } from "./utils/baseUrl"

const menus = [
    {title: "마이페이지",
        children: [
            { name: "마이페이지", path: "/mypage" },
        ],
    },
    {title: "시설찾기",
        children: [
            { name: "보호소", path: "/shelter" },
            { name: "병원", path: "/hospital" },
        ],
    },
    { title: "동물찾기",
        children: [
            { name: "동물찾기", path: "/animal" },
            { name: "실종", path: "/lost" }, /* 마이페이지 묶음에서 옮김 (사용자 결정 2026-11-09) */
        ]
    },
    {title: "AI",
        children: [
            { name: "AI상담", path: "/ai" }, /* 입양 전 탭은 2026-11-09 삭제 */
        ],
    },
]


function Header() {
    const [openMenu, setOpenMenu] = useState<string | null>(null)

    /* 로그인한 사람 (안 했으면 null, 확인 중이면 loading) */
    const { user, loading, logout } = useAuth()
    const navigate = useNavigate()

    /* 로그아웃: 메인으로 이동 + 로그아웃 (로그인이 필요한 페이지에 있었어도 RequireLogin 이 /sign 대신 메인으로 보냄) */
    /* 헤더 AI 검색창 */
    const [question, setQuestion] = useState("")
    const askAi = (e: FormEvent) => {
        e.preventDefault()
        const text = question.trim()
        if (!text) return
        setQuestion("")
        navigate(`/ai?q=${encodeURIComponent(text)}`)
    }

    const handleLogout = () => {
        navigate("/", { replace: true })
        logout()
    }

    /* 메뉴가 열려 있을 때 메뉴 바깥(헤더 밖 포함)을 누르면 닫기 (휴대폰 터치에서 필요) */
    const navRef = useRef<HTMLElement>(null)
    useEffect(() => {
        if (!openMenu) return
        const closeOutside = (e: PointerEvent) => {
            if (navRef.current && !navRef.current.contains(e.target as Node)) setOpenMenu(null)
        }
        document.addEventListener("pointerdown", closeOutside)
        return () => document.removeEventListener("pointerdown", closeOutside)
    }, [openMenu])

    return (
        <header className="header">
            <div className="header-inner">
                {/* 로고: Furever (사용자 디자인 2026-11-06, 예전 Pawsy 임시 로고 대신) */}
                <Link to="/" className="header-logo">
                    <img src={baseUrl("/img/furever-logo.png")} alt="Furever" />
                </Link>
                <nav ref={navRef}>
                    <ul className="header-menu">
                        {menus.map((menu) => (
                            <li
                                key={menu.title}
                                className="header-menu-item"
                                // 마우스일 때만 올리면 열림 (휴대폰 터치는 아래 onClick으로만 열고 닫음)
                                onPointerEnter={(e) => e.pointerType === "mouse" && setOpenMenu(menu.title)}
                                onPointerLeave={(e) => e.pointerType === "mouse" && setOpenMenu(null)}
                            >
                                <button
                                    className={openMenu === menu.title ? "active" : ""}
                                    onClick={() => setOpenMenu(openMenu === menu.title ? null : menu.title)}
                                >
                                    {menu.title}
                                    <img
                                        src={openMenu === menu.title ? baseUrl("/img/icons/chevron-down-active.svg") : baseUrl("/img/icons/chevron-down.svg")}
                                        alt=""
                                    />
                                </button>
                                {openMenu === menu.title && (
                                    <ul className="header-dropdown">
                                        {menu.children.map((child) => (
                                            <li key={child.path}>
                                                <Link to={child.path} onClick={() => setOpenMenu(null)}>
                                                    {child.name}
                                                </Link>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </li>
                        ))}
                    </ul>
                </nav>
                {/* AI 검색창: 보내면(Enter 또는 버튼) AI상담으로 가서 바로 물어봄 (/ai?q=질문) */}
                <form className="header-search" onSubmit={askAi}>
                    <img src={baseUrl("/img/icons/sparkle.svg")} alt="" />
                    <input type="text" placeholder="AI에게 물어보세요 · 예) 첫날 준비물" aria-label="AI에게 물어보기" value={question} onChange={(e) => setQuestion(e.target.value)} />
                    <button type="submit" aria-label="AI에게 질문 보내기">
                        <img src={baseUrl("/img/icons/arrow-up.svg")} alt="" />
                    </button>
                </form>
                {/* 로그인했으면 검색창 오른쪽에 "[닉네임]님"(글자만, 누르지 않음) + 로그아웃 버튼 (A안, 사용자 결정)
                    마이페이지로 가는 길은 메뉴·메인 링크로 충분해서 이름은 링크로 두지 않음 */}
                {/* 로그인 안 했거나 확인 중이면 아무것도 안 보임 (헤더에 로그인 버튼은 두지 않음, 사용자 결정) */}
                {!loading && user && (
                    <div className="header-user">
                        <span className="header-user-avatar">
                            <img src={baseUrl("/img/icons/mypage/profile-paw.svg")} alt="" />
                        </span>
                        {/* 닉네임을 누르면 마이페이지 (사용자 요청 2026-11-06) */}
                        <Link to="/mypage" className="header-user-name">{user.nickname}님</Link>
                        <button type="button" className="header-logout" onClick={handleLogout}>로그아웃</button>
                    </div>
                )}
            </div>
        </header>
    )
}

export default Header
