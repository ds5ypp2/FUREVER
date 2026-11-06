import { send, type User } from "./auth"

/* 마이페이지 계정 관리 API (서버 server/routes/account.js, 모두 로그인 필요) */

/* 회원정보수정(지역 설정 포함) 칸에 처음 채울 내 정보 */
export type Account = {
    username: string
    nickname: string | null      // 정하지 않았으면 null (화면에는 아이디로 보임)
    email: string
    sidoCode: string | null
    sidoName: string | null
    sigunguCode: string | null
    sigunguName: string | null
}

export type RegionForm = {
    sidoCode?: string
    sidoName?: string
    sigunguCode?: string
    sigunguName?: string
}

export const getAccount = () => send<Account>("/api/account")

/* 아래 둘은 바뀐 로그인 정보(User)를 돌려줌 → setUser 로 넣으면 헤더·프로필이 바로 바뀜 */
export const updateRegion = (form: RegionForm) => send<User>("/api/account/region", "PATCH", form)
export const updateProfile = (nickname: string, email: string) => send<User>("/api/account/profile", "PATCH", { nickname, email })

export const changePassword = (currentPassword: string, newPassword: string) =>
    send<{ ok: true }>("/api/account/password", "PATCH", { currentPassword, newPassword })

/* 회원탈퇴 (성공하면 서버에서 로그아웃까지 됨) */
export const leaveAccount = (password: string, agree: boolean) => send<{ ok: true }>("/api/account", "DELETE", { password, agree })
