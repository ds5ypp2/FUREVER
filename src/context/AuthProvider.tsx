import { useEffect, useState, type ReactNode } from "react"
import { getMe, logout as requestLogout, type User } from "../api/auth"
import { AuthContext } from "./authContext"

/* 로그인 상태 보관함에 값을 넣는 곳 (main.tsx 에서 앱 전체를 감쌈)
   사이트를 처음 열거나 새로고침할 때 서버에 "지금 누구야?"(/api/me)를 한 번 물어봄
   → 쿠키가 남아 있으면 로그인 유지, 없으면 null */
function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUserState] = useState<User | null>(null)
    const [loading, setLoading] = useState(true)
    /* 방금 직접 로그아웃(또는 탈퇴)했는지 — RequireLogin 이 /sign?next= 대신 메인으로 보내는 데 씀 */
    const [signedOut, setSignedOut] = useState(false)

    useEffect(() => {
        getMe()
            .then(setUserState)
            .catch(() => setUserState(null))   // API 서버가 꺼져 있어도 화면은 "로그인 안 함"으로 보여줌
            .finally(() => setLoading(false))
    }, [])

    /* 로그인 성공 등으로 회원 정보를 넣을 때 (다시 로그인하면 "방금 로그아웃함" 표시는 지움) */
    const setUser = (next: User | null) => {
        setUserState(next)
        if (next) setSignedOut(false)
    }

    /* 화면만 로그아웃 상태로 (서버 세션이 이미 없어진 경우: 회원탈퇴) */
    const signOut = () => {
        setUserState(null)
        setSignedOut(true)
    }

    /* 로그아웃: 화면을 바로 로그아웃 상태로 바꾸고 서버 세션을 지움 */
    const logout = async () => {
        signOut()
        try {
            await requestLogout()
        } catch {
            // 서버 요청이 실패해도 화면은 로그아웃 상태 유지 (서버의 세션은 1일 뒤 자동 삭제)
        }
    }

    return (
        <AuthContext.Provider value={{ user, loading, signedOut, setUser, signOut, logout }}>
            {children}
        </AuthContext.Provider>
    )
}

export default AuthProvider
