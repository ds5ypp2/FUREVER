import { useEffect, useState, type ReactNode } from "react"
import { useLocation, useNavigate } from "react-router"
import { addFavorite, getFavorites, removeFavorite, type Favorite, type FavoriteData, type FavoriteKind } from "../api/favorites"
import { ApiError } from "../api/auth"
import { useAuth } from "./authContext"
import { FavoritesContext } from "./favoritesContext"

/* 찜 보관함에 값을 넣는 곳 (main.tsx 에서 AuthProvider 안쪽을 감쌈)
   로그인하면 내 찜 목록을 한 번 불러오고, 로그아웃하면 비어 보임 */
function FavoritesProvider({ children }: { children: ReactNode }) {
    const { user, loading: authLoading } = useAuth()
    const navigate = useNavigate()
    const location = useLocation()

    /* 누구의 찜 목록인지 같이 저장 (다른 아이디로 다시 로그인하면 새로 불러옴) */
    const [saved, setSaved] = useState<{ userId: number, list: Favorite[] } | null>(null)

    /* 회원 번호가 바뀔 때만 다시 불러옴 (닉네임·지역만 바뀌면 다시 부르지 않음) */
    const userId = user?.id
    useEffect(() => {
        if (userId === undefined) return
        let cancelled = false
        getFavorites()
            .then((list) => { if (!cancelled) setSaved({ userId, list }) })
            .catch(() => { if (!cancelled) setSaved({ userId, list: [] }) })   // 불러오지 못하면 빈 목록
        return () => { cancelled = true }
    }, [userId])

    const mine = user && saved?.userId === user.id ? saved : null
    const favorites = mine?.list ?? []
    const loading = Boolean(user) && !mine

    const isLiked = (kind: FavoriteKind, targetId: string) =>
        favorites.some((item) => item.kind === kind && item.targetId === targetId)

    /* 하트 누르기: 화면을 먼저 바꾸고(바로 반응) 서버에 저장, 실패하면 되돌림 */
    const toggle = <K extends FavoriteKind>(kind: K, targetId: string, data: FavoriteData[K]) => {
        if (authLoading) return
        if (!user) {
            /* 로그인 후 지금 보던 페이지로 돌아옴 */
            navigate(`/sign?next=${encodeURIComponent(location.pathname + location.search)}`)
            return
        }
        if (!mine) return          // 아직 찜 목록을 불러오는 중
        const liked = isLiked(kind, targetId)
        const before = mine.list
        const after = liked
            ? before.filter((item) => !(item.kind === kind && item.targetId === targetId))
            : [{ kind, targetId, data, createdAt: new Date().toISOString() }, ...before]
        setSaved({ userId: user.id, list: after })

        const request = liked ? removeFavorite(kind, targetId) : addFavorite(kind, targetId, data)
        request.catch((error) => {
            setSaved((current) => (current?.userId === user.id ? { userId: user.id, list: before } : current))
            alert(error instanceof ApiError ? error.message : "찜을 저장하지 못했어요. 잠시 후 다시 시도해 주세요")
        })
    }

    return (
        <FavoritesContext.Provider value={{ favorites, loading, isLiked, toggle }}>
            {children}
        </FavoritesContext.Provider>
    )
}

export default FavoritesProvider
