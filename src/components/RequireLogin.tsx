import type { ReactNode } from "react"
import { Navigate, useLocation } from "react-router"
import { useAuth } from "../context/authContext"
import DataState from "./DataState"

/* 로그인이 필요한 페이지 감싸기 (공통 컴포넌트)
   사용하는 곳: App.tsx 의 /mypage
   - 로그인 여부를 확인하는 중: "불러오는 중"
   - 로그인 안 함: 로그인 페이지로 보내고, 로그인하면 원래 가려던 주소로 돌아옴 (/sign?next=/mypage)
   - 방금 직접 로그아웃·탈퇴함: 메인으로 (다시 로그인하면 그 페이지로 돌아오지 않게)
   - 로그인 함: 그대로 보여줌
   ※ 화면에서 막는 것은 보기 편하게 하는 것뿐이고, 진짜 보호는 서버의 requireLogin(server/middleware.js)이 함 */
function RequireLogin({ children }: { children: ReactNode }) {
    const { user, loading, signedOut } = useAuth()
    const location = useLocation()

    if (loading) return <DataState type="loading" message="로그인 정보를 확인하고 있어요…" />
    if (!user && signedOut) return <Navigate to="/" replace />
    if (!user) {
        const next = encodeURIComponent(location.pathname + location.search)
        return <Navigate to={`/sign?next=${next}`} replace />
    }
    return <>{children}</>
}

export default RequireLogin
