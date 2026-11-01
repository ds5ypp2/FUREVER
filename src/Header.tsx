import { Link } from "react-router"
import "./css/componeent/Header.css"
import { useState } from "react"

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
    return (
        <header className="header">
                <Link to="/">
                    <img src="/img/logo.png" alt="로고" />
                </Link>
            <nav>
                <ul className="header-menu">
                    {menus.map((menu) => (
                        <li
                            key={menu.title}
                            className="header-menu-item"
                            onMouseEnter={() => setOpenMenu(menu.title)}
                            onMouseLeave={() => setOpenMenu(null)}
                        >
                            <button
                                className={openMenu === menu.title ? "active" : ""}
                                onClick={() => setOpenMenu(openMenu === menu.title ? null : menu.title)}
                            >
                                {menu.title} ▾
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
        </header>
    )
}

export default Header