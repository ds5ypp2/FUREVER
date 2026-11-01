import { Route, Routes } from "react-router"
import Header from "./Header"
import Footer from "./Footer"
import Home from "./Home"

/*마이페이지 */
import Login from "./Pages/mypage/Login"
import Mypage from "./Pages/mypage/Mypage"
import Signup from "./Pages/mypage/Signup"
import Lost from "./Pages/mypage/Lost"

/*시설찾기 */
import Shelter from "./Pages/facility/Shelter"
import Hospital from "./Pages/facility/Hospital"

/*동물찾기 */
import Animal from "./Pages/animal/Animal"

/*AI */
import Ai from "./Pages/ai/Ai"

function App() {

  return (
    <>
    <Header />
      <Routes>
        <Route path="/" element={<Home />} />
        {/*마이페이지 */}
        <Route path="/login" element={<Login />} /> {/*로그인 */}
        <Route path="/mypage" element={<Mypage />} /> {/*마이페이지 */} 
        <Route path="/signup" element={<Signup />} /> {/*회원가입 */}
        <Route path="/lost" element={<Lost />} /> {/*실종 */}
        {/*시설찾기 */}
        <Route path="/shelter" element={<Shelter />} /> {/*보호소 */}
        <Route path="/hospital" element={<Hospital />} /> {/*병원 */}
        {/*동물찾기 */}
        <Route path="/animal" element={<Animal />} /> {/*동물찾기 */}
        {/*AI */}
        <Route path="/ai" element={<Ai />} /> {/*AI상담, 입양전체크리스트 */}
        
        <Route path="*" element={<h1>페이지를 찾을 수 없습니다</h1>} />
      </Routes>
      <Footer />
    </>
  )
}

export default App
