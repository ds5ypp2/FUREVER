import { createContext, useContext } from "react"
import type { User } from "../api/auth"

/* 로그인 상태 보관함 — 모든 페이지가 같은 로그인 정보를 씀
   진짜 로그인 여부는 서버(세션 쿠키 furever.sid)가 판단하고, 여기는 화면에 보여주기 위해 결과를 들고 있음
   - 값을 넣는 곳: AuthProvider.tsx (main.tsx 에서 앱 전체를 감쌈)
   - 꺼내 쓰는 곳: const { user, loading, setUser, logout } = useAuth() */
export type AuthState = {
    user: User | null               // 로그인한 사람 (안 했으면 null)
    loading: boolean                // 처음 서버에 물어보는 중이면 true (그동안은 로그인 여부를 모름)
    signedOut: boolean              // 방금 직접 로그아웃·탈퇴했으면 true (RequireLogin 이 로그인 페이지 대신 메인으로 보냄)
    setUser: (user: User | null) => void   // 로그인 성공·회원정보 수정 시 넣음 (Sign.tsx, MypageAccount.tsx)
    signOut: () => void             // 화면만 로그아웃 상태로 (회원탈퇴처럼 서버 세션이 이미 지워졌을 때)
    logout: () => Promise<void>     // 서버에 로그아웃 요청 + 보관함 비움
}

export const AuthContext = createContext<AuthState | null>(null)

/* 로그인 상태 꺼내기 */
export function useAuth() {
    const auth = useContext(AuthContext)
    if (!auth) throw new Error("useAuth 는 AuthProvider 안에서만 쓸 수 있어요 (main.tsx 확인)")
    return auth
}
