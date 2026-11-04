import { useEffect } from "react"
import { useLocation } from "react-router"

/* 페이지(주소)가 바뀌면 스크롤을 맨 위로 올림
   ?tab= 만 바뀌는 탭 이동은 같은 페이지라서 스크롤을 그대로 둠 */
function ScrollToTop() {
    const { pathname } = useLocation()

    useEffect(() => {
        window.scrollTo(0, 0)
    }, [pathname])

    return null
}

export default ScrollToTop
