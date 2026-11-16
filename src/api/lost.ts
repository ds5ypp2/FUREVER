import { send } from "./auth"
import { baseUrl } from "../utils/baseUrl"

/* 서버가 주는 사진 주소(/api/uploads/…) 앞에 배포 폴더를 붙임 (배포 후 /FUREVER/api/uploads/…) */
const withPhoto = (post: LostPost): LostPost => ({ ...post, photo: post.photo && baseUrl(post.photo) })

/* 실종 등록 · 실종정보 API (서버 server/routes/lost.js)
   목록·하나(세부정보)는 로그인 없이 누구나 (연락처 공개 — 신고가 중요, 사용자 결정), 등록·상태·삭제는 로그인 필요 */

export type LostStatus = "lost" | "found"        // 찾는 중 / 집으로 돌아왔어요

export type LostPost = {
    id: number
    petId: number | null            // 내 반려동물로 등록했으면 그 번호
    species: "강아지" | "고양이" | "기타"
    sidoCode: string
    sidoName: string
    sigunguCode: string | null
    sigunguName: string | null
    place: string | null            // 자세한 위치
    lat: number | null              // 지도에서 고른 실종 위치 (안 골랐으면 null, 2026-11-09)
    lng: number | null
    lostDate: string                // YYYY-MM-DD
    feature: string                 // 특징 (품종·털색·목줄 등 직접 입력)
    contact: string
    photo: string | null
    status: LostStatus
    foundAt: string | null
    createdAt: string
    mine: boolean                   // 내가 등록한 글
}

export type LostFilter = {
    sido?: string
    sigungu?: string
    species?: string
    mine?: boolean                  // 내 반려동물(내가 등록한 것)만
    all?: boolean                   // 되찾은 것도
}

export type LostForm = {
    species: string
    sidoCode: string
    sidoName: string
    sigunguCode: string
    sigunguName: string
    place: string
    lat?: number                    // 지도에서 골랐으면 그 좌표 (안 보내면 서버가 null 로 저장)
    lng?: number
    lostDate: string
    feature: string
    contact: string
    petId?: number                  // 내 반려동물로 채웠으면
    usePetPhoto?: boolean           // 사진을 안 올렸으면 반려동물 사진을 씀
}

export function getLostPosts(filter: LostFilter = {}) {
    const query = new URLSearchParams()
    if (filter.sido) query.set("sido", filter.sido)
    if (filter.sigungu) query.set("sigungu", filter.sigungu)
    if (filter.species && filter.species !== "전체") query.set("species", filter.species)
    if (filter.mine) query.set("mine", "1")
    if (filter.all) query.set("status", "all")
    return send<LostPost[]>(`/api/lost?${query}`).then((posts) => posts.map(withPhoto))
}

/* 실종 세부정보 하나 (없으면 404 ApiError) */
export const getLostPost = (id: number) => send<LostPost>(`/api/lost/${id}`).then(withPhoto)

export function addLostPost(form: LostForm, photo?: File | null) {
    const data = new FormData()
    Object.entries(form).forEach(([key, value]) => {
        if (value === undefined || value === false) return
        data.append(key, value === true ? "1" : String(value))
    })
    if (photo) data.append("photo", photo)
    return send<LostPost>("/api/lost", "POST", data).then(withPhoto)
}

/* 실종 정보 수정 (로그인한 나의 글만, 서버가 확인) · 새 사진이면 교체, removePhoto 면 사진 삭제 */
export function updateLostPost(id: number, form: LostForm, photo?: File | null, removePhoto = false) {
    const data = new FormData()
    Object.entries(form).forEach(([key, value]) => {
        if (value === undefined || value === false || key === "petId" || key === "usePetPhoto") return
        data.append(key, String(value))
    })
    if (photo) data.append("photo", photo)
    if (removePhoto) data.append("removePhoto", "1")
    return send<LostPost>(`/api/lost/${id}`, "PUT", data).then(withPhoto)
}

export const updateLostStatus = (id: number, status: LostStatus) => send<{ ok: true }>(`/api/lost/${id}/status`, "PATCH", { status })
export const deleteLostPost = (id: number) => send<{ ok: true }>(`/api/lost/${id}`, "DELETE")

/* 화면 글자 */
export const lostAreaText = (post: LostPost) => [post.sidoName, post.sigunguName].filter(Boolean).join(" ")
export const lostDateText = (post: LostPost) => post.lostDate.slice(5).replace("-", ".")       // 11.04

/* 실종 세부정보 주소 · 내 글 수정 화면 주소 (2026-11-09) */
export const lostDetailPath = (post: LostPost) => `/lost/${post.id}`
export const lostEditPath = (post: LostPost) => `/lost?tab=register&edit=${post.id}`

/* 실종 카드(LostCard)에 넣을 글자 — Lost · Home · Mypage 가 같이 씀
   제목: 종 · 시·군·구 / 위치: 첫 줄 시·도 시·군·구, 둘째 줄 상세 주소 (길어질 수 있어서 두 줄, 사용자 결정 2026-11-06) */
export function lostCardProps(post: LostPost) {
    return {
        species: post.species,
        title: `${post.species} · ${post.sigunguName ?? post.sidoName}`,
        place: lostAreaText(post),
        placeDetail: post.place ?? undefined,
        date: lostDateText(post),
        feature: post.feature,
        photo: post.photo,
        found: post.status === "found",
        to: lostDetailPath(post),           // 누르면 실종 세부정보 (내 실종 등록 상자에서는 to={undefined} 로 끔)
    }
}
