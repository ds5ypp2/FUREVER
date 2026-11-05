import { Link, useNavigate } from "react-router"
import "./css/componeent/Header.css"
import { useEffect, useRef, useState } from "react"
import { useAuth } from "./context/authContext"

const menus = [
    {title: "마이페이지",
        children: [
            { name: "마이페이지", path: "/mypage" },
            { name: "실종", path: "/lost" },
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
            { name: "동물찾기", path: "/animal" }
        ]
    },
    {title: "AI",
        children: [
            { name: "AI상담", path: "/ai" }, /*입양전 체크리스트는 탭으로 */
        ],
    },
]


function Header() {
    const [openMenu, setOpenMenu] = useState<string | null>(null)

    /* 로그인한 사람 (안 했으면 null, 확인 중이면 loading) */
    const { user, loading, logout } = useAuth()
    const navigate = useNavigate()

    /* 로그아웃: 메인으로 이동 + 로그아웃 (로그인이 필요한 페이지에 있었어도 RequireLogin 이 /sign 대신 메인으로 보냄) */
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
                {/* TODO: 현재 로고(Pawsy)는 시안용 임시 이미지 → 서비스 이름 확정 후 로고 이미지 교체 필요 */}
                <Link to="/" className="header-logo">
                    <img src="/img/logo.png" alt="로고" />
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
                                        src={openMenu === menu.title ? "/img/icons/chevron-down-active.svg" : "/img/icons/chevron-down.svg"}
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
                {/* AI 검색창 (검색 기능은 추후 연결: 보내면 /ai로 이동하며 질문 전달, Enter 키도 동일) */}
                <label className="header-search">
                    <img src="/img/icons/sparkle.svg" alt="" />
                    <input type="text" placeholder="AI에게 물어보세요 · 예) 첫날 준비물" />
                    <button type="button" aria-label="AI에게 질문 보내기">
                        <img src="/img/icons/arrow-up.svg" alt="" />
                    </button>
                </label>
                {/* 로그인했으면 검색창 오른쪽에 "[닉네임]님"(글자만, 누르지 않음) + 로그아웃 버튼 (A안, 사용자 결정)
                    마이페이지로 가는 길은 메뉴·메인 링크로 충분해서 이름은 링크로 두지 않음 */}
                {/* 로그인 안 했거나 확인 중이면 아무것도 안 보임 (헤더에 로그인 버튼은 두지 않음, 사용자 결정) */}
                {!loading && user && (
                    <div className="header-user">
                        <span className="header-user-avatar">
                            <img src="/img/icons/mypage/profile-paw.svg" alt="" />
                        </span>
                        <span className="header-user-name">{user.nickname}님</span>
                        <button type="button" className="header-logout" onClick={handleLogout}>로그아웃</button>
                    </div>
                )}
            </div>
        </header>
    )
}

export default Header
