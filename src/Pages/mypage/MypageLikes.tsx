import { useEffect, useState } from "react"
import { Link } from "react-router"
import AnimalCard from "../../components/AnimalCard"
import DataState from "../../components/DataState"
import LikeButton from "../../components/LikeButton"
import { keepAnimals } from "../../api/animal"
import type { FavoriteKind, PlaceLike } from "../../api/favorites"
import { useFavorites } from "../../context/favoritesContext"
import { toCard, type AnimalItem } from "../../utils/animal"
import { baseUrl } from "../../utils/baseUrl"
import "../../css/Pages/mypage/MypageLikes.css"

/* 마이페이지 선호 탭 (/mypage?tab=like) — 하트를 누른 동물·병원·보호소 (최근에 누른 것부터)
   하트를 다시 누르면 찜이 해제되고 목록에서 빠짐 */

/* 선호 칩 (찜이 없으면 그 페이지로 바로 가는 버튼 — 사용자 요청 2026-11-06) */
const likeList: { name: string, kind: FavoriteKind, empty: string, to: string, go: string }[] = [
    { name: "선호동물", kind: "animal", empty: "아직 찜한 동물이 없어요. 동물찾기에서 하트를 눌러 보세요", to: "/animal", go: "동물찾기로 가기" },
    { name: "병원", kind: "hospital", empty: "아직 찜한 병원이 없어요. 병원찾기에서 하트를 눌러 보세요", to: "/hospital", go: "병원찾기로 가기" },
    { name: "보호소", kind: "shelter", empty: "아직 찜한 보호소가 없어요. 보호소찾기에서 하트를 눌러 보세요", to: "/shelter", go: "보호소찾기로 가기" },
]

function MypageLikes() {
    const { favorites, loading } = useFavorites()
    const [likeTab, setLikeTab] = useState<FavoriteKind>("animal")
    const current = likeList.find((item) => item.kind === likeTab) ?? likeList[0]
    const items = favorites.filter((item) => item.kind === likeTab)

    /* 찜한 동물은 목록을 거치지 않았으므로, 카드를 눌러 세부 페이지로 가도 보이게 저장 */
    useEffect(() => {
        keepAnimals(favorites.filter((item) => item.kind === "animal").map((item) => item.data as AnimalItem))
    }, [favorites])

    return (
        <section className="Mypage-box Mypage-like">
            <div className="Mypage-like-head">
                <h1>선호</h1>
                <div className="Mypage-chips" role="tablist">
                    {likeList.map((item) => (
                        <button
                            type="button"
                            role="tab"
                            aria-selected={likeTab === item.kind}
                            key={item.kind}
                            className={likeTab === item.kind ? "active" : ""}
                            onClick={() => setLikeTab(item.kind)}
                        >
                            {item.name}
                        </button>
                    ))}
                </div>
            </div>

            {loading ? (
                <DataState type="loading" message="찜한 목록을 불러오고 있어요…" />
            ) : items.length === 0 ? (
                <div className="Mypage-like-empty">
                    <DataState type="empty" message={current.empty} />
                    <Link to={current.to} className="Mypage-line-button">{current.go} →</Link>
                </div>
            ) : likeTab === "animal" ? (
                /* 동물: 동물찾기와 같은 카드 (마감일은 오늘 기준으로 다시 계산, 상태는 찜한 때의 값) */
                <div className="Mypage-like-list">
                    {items.map((item) => (
                        <AnimalCard key={item.targetId} {...toCard(item.data as AnimalItem)} tinted />
                    ))}
                </div>
            ) : (
                /* 병원·보호소: 이름 · 지역 · 주소 · 전화 카드 */
                <div className="Mypage-place-list">
                    {items.map((item) => {
                        const place = item.data as PlaceLike
                        const isShelter = item.kind === "shelter"
                        return (
                            <Link
                                key={item.targetId}
                                to={isShelter ? `/shelter/${item.targetId}` : "/hospital"}   // TODO: 병원 데이터 연결 후 그 병원이 선택된 채로 열기
                                className="Mypage-place"
                            >
                                <span className="Mypage-place-icon">
                                    <img src={isShelter ? baseUrl("/img/icons/facility/house.svg") : baseUrl("/img/icons/facility/plus.svg")} alt="" />
                                </span>
                                <div className="Mypage-place-text">
                                    <strong>{place.name}</strong>
                                    <p>{place.area}</p>
                                    {place.address && <p>{place.address}</p>}
                                    {place.tel && <p>{place.tel}</p>}
                                </div>
                                <LikeButton kind={item.kind as "shelter" | "hospital"} id={item.targetId} data={place} className="Mypage-place-like" />
                            </Link>
                        )
                    })}
                </div>
            )}
        </section>
    )
}

export default MypageLikes
