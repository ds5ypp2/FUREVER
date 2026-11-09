import { Navigate, Route, Routes, useLocation } from "react-router"
import Header from "./Header"
import Footer from "./Footer"
import Home from "./Home"
import ScrollToTop from "./ScrollToTop"
import RequireLogin from "./components/RequireLogin"

/*마이페이지 */
import Sign from "./Pages/mypage/Sign"   // 로그인 + 회원가입(탭)
import Find from "./Pages/mypage/Find"   // 아이디 찾기 + 비밀번호 찾기(탭)
import Mypage from "./Pages/mypage/Mypage"
import Lost from "./Pages/mypage/Lost"
import LostDetail from "./Pages/mypage/LostDetail"

/*시설찾기 */
import Shelter from "./Pages/facility/Shelter"
import ShelterDetail from "./Pages/facility/ShelterDetail"
import Hospital from "./Pages/facility/Hospital"

/*동물찾기 */
import Animal from "./Pages/animal/Animal"
import AnimalDetail from "./Pages/animal/AnimalDetail"

/*AI */
import Ai from "./Pages/ai/Ai"
import NotFound from "./Pages/NotFound"   // 없는 주소 (404)

/* 예전 주소 /login 으로 들어오면 /sign 으로 옮김 (?tab=signup 같은 뒤쪽 값은 그대로) */
function LoginRedirect() {
  const { search } = useLocation()
  return <Navigate to={`/sign${search}`} replace />
}

function App() {

  return (
    <>
    <ScrollToTop /> {/*페이지 이동 시 스크롤 맨 위로 */}
    <Header />
      <Routes>
        <Route path="/" element={<Home />} />
        {/*마이페이지 */}
        <Route path="/sign" element={<Sign />} /> {/*로그인 + 회원가입 (회원가입 탭: /sign?tab=signup) · 파일 Sign.tsx와 주소를 맞춤 */}
        <Route path="/login" element={<LoginRedirect />} /> {/*예전 주소 → /sign */}
        <Route path="/find" element={<Find />} /> {/*아이디·비밀번호 찾기 (비밀번호 탭: /find?tab=pw) */}
        <Route path="/mypage" element={<RequireLogin><Mypage /></RequireLogin>} /> {/*마이페이지 (로그인 필요 → 안 했으면 /sign 으로) */}
        <Route path="/lost" element={<Lost />} /> {/*실종 (실종정보 / 실종등록 탭: ?tab=register, 내 글 수정: &edit=번호) */}
        <Route path="/lost/:id" element={<LostDetail />} /> {/*실종 세부정보 (2026-11-09) */}
        {/*시설찾기 */}
        <Route path="/shelter" element={<Shelter />} /> {/*보호소 */}
        <Route path="/shelter/:id" element={<ShelterDetail />} /> {/*보호소 세부 */}
        <Route path="/hospital" element={<Hospital />} /> {/*병원 (세부페이지 없음, 우측 패널로 표시) */}
        {/*동물찾기 */}
        <Route path="/animal" element={<Animal />} /> {/*동물찾기 (동물별/보호소별 탭: ?tab=shelter) */}
        <Route path="/animal/:id" element={<AnimalDetail />} /> {/*동물 세부정보 */}
        {/*AI */}
        <Route path="/ai" element={<Ai />} /> {/*AI상담 (대화창 · 대화기록 탭, 없는 탭 주소는 404) */}
        
        <Route path="*" element={<NotFound />} />
      </Routes>
      <Footer />
    </>
  )
}

export default App
