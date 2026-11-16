import type { MouseEvent } from "react"
import type { FavoriteData, FavoriteKind } from "../api/favorites"
import { useFavorites } from "../context/favoritesContext"
import { baseUrl } from "../utils/baseUrl"

/* 찜(선호) 하트 버튼 (공통 컴포넌트)
   사용하는 곳: AnimalCard, AnimalDetail, Animal(보호소별 탭), Shelter(카드·패널), ShelterDetail, Hospital(카드·패널), Mypage(선호 탭)
   - 찜했으면 채운 하트, 안 했으면 빈 하트 (모양·크기는 각 페이지 CSS의 className 그대로)
   - 로그인 안 했으면 누를 때 로그인 페이지로 (로그인 후 이 페이지로 돌아옴)
   - 카드 안에 있어도 카드 이동·선택이 되지 않게 막음 */
type LikeButtonProps<K extends FavoriteKind> = {
    kind: K
    id: string
    data: FavoriteData[K]       // 마이페이지 선호 탭에 보여줄 정보
    className: string
}

function LikeButton<K extends FavoriteKind>({ kind, id, data, className }: LikeButtonProps<K>) {
    const { isLiked, toggle } = useFavorites()
    const liked = isLiked(kind, id)

    const click = (e: MouseEvent) => {
        e.preventDefault()          // 카드 링크로 이동하지 않게
        e.stopPropagation()         // 카드 선택(보호소 패널 바뀜)이 되지 않게
        toggle(kind, id, data)
    }

    return (
        <button
            type="button"
            className={liked ? `${className} liked` : className}
            aria-label={liked ? "찜 해제" : "찜하기"}
            aria-pressed={liked}
            onClick={click}
        >
            <img src={liked ? baseUrl("/img/icons/facility/heart-filled.svg") : baseUrl("/img/icons/heart-outline.svg")} alt="" />
        </button>
    )
}

export default LikeButton
