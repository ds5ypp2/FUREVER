import { createContext, useContext } from "react"
import type { Favorite, FavoriteData, FavoriteKind } from "../api/favorites"

/* 찜(선호) 보관함 — 모든 하트가 같은 찜 목록을 씀 (한 곳에서 누르면 다른 곳 하트도 같이 바뀜)
   - 값을 넣는 곳: FavoritesProvider.tsx (main.tsx, AuthProvider 안쪽)
   - 꺼내 쓰는 곳: 하트 버튼 LikeButton.tsx, 마이페이지 선호 탭 */
export type FavoritesState = {
    favorites: Favorite[]                       // 내 찜 목록 (최근에 누른 것부터, 로그인 안 했으면 빈 배열)
    loading: boolean                            // 처음 불러오는 중
    isLiked: (kind: FavoriteKind, targetId: string) => boolean
    /* 하트 누르기: 찜 ↔ 해제 (로그인 안 했으면 로그인 페이지로) */
    toggle: <K extends FavoriteKind>(kind: K, targetId: string, data: FavoriteData[K]) => void
}

export const FavoritesContext = createContext<FavoritesState | null>(null)

export function useFavorites() {
    const state = useContext(FavoritesContext)
    if (!state) throw new Error("useFavorites 는 FavoritesProvider 안에서만 쓸 수 있어요 (main.tsx 확인)")
    return state
}
