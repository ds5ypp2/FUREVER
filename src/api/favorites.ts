import { send } from "./auth"
import type { AnimalItem } from "../utils/animal"

/* 찜(선호) API (서버 server/routes/favorites.js, 모두 로그인 필요) */

export type FavoriteKind = "animal" | "shelter" | "hospital"

/* 보호소·병원 카드에 보여줄 정보 (찜한 순간의 값을 저장해 둠) */
export type PlaceLike = {
    name: string            // 보호소명 / 병원명
    area: string            // 관할·시군구 (예: 대구광역시 수성구)
    address?: string
    tel?: string
}

/* 종류별로 같이 저장하는 정보: 동물은 공고 데이터 전체(세부 페이지에서도 씀), 보호소·병원은 카드 정보 */
export type FavoriteData = {
    animal: AnimalItem
    shelter: PlaceLike
    hospital: PlaceLike
}

export type Favorite = {
    kind: FavoriteKind
    targetId: string        // 동물 desertionNo / 보호소 careRegNo / 병원 번호
    data: FavoriteData[FavoriteKind]
    createdAt: string
}

export const getFavorites = () => send<Favorite[]>("/api/favorites")

export const addFavorite = <K extends FavoriteKind>(kind: K, targetId: string, data: FavoriteData[K]) =>
    send<{ ok: true }>("/api/favorites", "POST", { kind, targetId, data })

export const removeFavorite = (kind: FavoriteKind, targetId: string) =>
    send<{ ok: true }>(`/api/favorites/${kind}/${encodeURIComponent(targetId)}`, "DELETE")
