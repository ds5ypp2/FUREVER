import { useEffect, useState } from "react"
import { Link, useSearchParams } from "react-router"
import { useAuth } from "../../context/authContext"
import LostCard from "../../components/LostCard"
import DataState from "../../components/DataState"
import { getLostPosts, lostCardProps, type LostPost } from "../../api/lost"
import { MypageEdit, MypageLeave, MypageRegion } from "./MypageAccount"
import MypageLikes from "./MypageLikes"
import MypagePets from "./MypagePets"
import "../../css/Pages/mypage/Mypage.css"

/* 왼쪽 메뉴의 계정 관리 (누르면 오른쪽 내용 칸이 바뀜, 화면은 MypageAccount.tsx) */
const accountMenus = [
    { key: "region", name: "지역찾기", to: "/mypage?tab=region" },
    { key: "edit", name: "회원정보수정", to: "/mypage?tab=edit" },
]

/* 주소의 ?tab= 로 쓸 수 있는 값 (그 밖의 값이나 없으면 반려동물) */
const TAB_KEYS = ["pet", "like", "region", "edit", "leave"]

/* 페이지 탭 (?tab=like 이면 선호, 없으면 반려동물) - 왼쪽 메뉴에 들어감 */
const tabs = [
    { key: "pet", name: "반려동물", to: "/mypage" },
    { key: "like", name: "선호", to: "/mypage?tab=like" },
]

/* 반려동물 · 기록은 MypagePets.tsx (서버 연결됨) */

/* 마이페이지 실종 상자: 내가 등록한 실종 (찾는 중 + 집으로 돌아온 것, 최근 실종일 순) */
function MyLost() {
    const [posts, setPosts] = useState<LostPost[] | null>(null)
    const [error, setError] = useState(false)
    useEffect(() => {
        getLostPosts({ mine: true, all: true }).then(setPosts).catch(() => setError(true))
    }, [])
    if (error) return <DataState type="error" />
    if (!posts) return <DataState type="loading" />
    if (posts.length === 0) return <DataState type="empty" message="등록한 실종이 없어요. 아이를 잃어버렸다면 실종 등록으로 주변에 알려 주세요" />
    return (
        <div className="Mypage-lost-list">
            {posts.map((post) => {
                const card = lostCardProps(post)
                return <LostCard key={post.id} {...card} info={`${card.place} · ${card.date}`} tinted />
            })}
        </div>
    )
}

function Mypage() {
    /* 로그인한 사람 (App.tsx 의 RequireLogin 이 로그인 안 했으면 /sign 으로 보내서 여기서는 항상 있음) */
    /* (로그아웃은 헤더의 로그아웃 버튼으로, 사용자 결정) */
    const { user } = useAuth()
    const [searchParams] = useSearchParams()
    const tabParam = searchParams.get("tab") ?? ""
    const tab = TAB_KEYS.includes(tabParam) ? tabParam : "pet"

    /* 저장한 지역 (가입 때 고르지 않았으면 안내) */
    const region = [user?.sidoName, user?.sigunguName].filter(Boolean).join(" ") || "지역을 아직 정하지 않았어요"

    return (
        <div className="Mypage">
            {/* ===== 왼쪽 메뉴 ===== */}
            <aside className="Mypage-side">
                <div className="Mypage-profile">
                    <span className="Mypage-profile-icon">
                        <img src="/img/icons/mypage/profile-paw.svg" alt="" />
                    </span>
                    {/* 로그인한 사람의 닉네임(없으면 아이디)·저장한 지역 */}
                    <b>{user?.nickname}님</b>
                    <span>{region}</span>
                </div>
                <nav className="Mypage-menu">
                    {/* 지역찾기 · 회원정보수정 · 회원탈퇴: 누르면 오른쪽 내용 칸이 바뀜 */}
                    {accountMenus.map((item) => (
                        <Link to={item.to} key={item.key} className={tab === item.key ? "active" : ""}>
                            {item.name}
                        </Link>
                    ))}
                    {/* 반려동물·선호는 페이지 탭 역할 */}
                    {tabs.map((item) => (
                        <Link to={item.to} key={item.key} className={tab === item.key ? "active" : ""}>
                            {item.name}
                        </Link>
                    ))}
                    {/* 회원탈퇴는 맨 아래 (사용자 결정) */}
                    <Link to="/mypage?tab=leave" className={`Mypage-menu-leave${tab === "leave" ? " active" : ""}`}>회원탈퇴</Link>
                </nav>
            </aside>

            <div className="Mypage-content">
                {tab === "region" ? (
                    <MypageRegion />
                ) : tab === "edit" ? (
                    <MypageEdit />
                ) : tab === "leave" ? (
                    <MypageLeave />
                ) : tab === "pet" ? (
                    <>
                        {/* ===== 반려동물 (추가·수정·삭제·현재상태·기록, 화면은 MypagePets.tsx) ===== */}
                        <MypagePets />

                        {/* ===== 실종 (시안의 "선호" 자리를 실종으로 바꿈) ===== */}
                        <section className="Mypage-box Mypage-lost">
                            <div className="Mypage-section-head">
                                <div>
                                    <h2>실종</h2>
                                    <p>아이를 잃어버렸다면 실종 등록으로 주변에 알려 주세요</p>
                                </div>
                                <Link to="/lost?tab=register" className="Mypage-line-button">실종 등록하기</Link>
                            </div>
                            <MyLost />
                        </section>
                    </>
                ) : (
                    /* ===== 선호 (찜한 동물·병원·보호소, 화면은 MypageLikes.tsx) ===== */
                    <MypageLikes />
                )}
            </div>
        </div>
    )
}

export default Mypage
