import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import "./css/componeent/main.css"
import App from './App.tsx'
import { BrowserRouter } from 'react-router'
import AuthProvider from './context/AuthProvider'
import FavoritesProvider from './context/FavoritesProvider'

createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <StrictMode>
      {/* 로그인 상태 보관함: 앱 전체(모든 페이지)가 useAuth() 로 같은 로그인 정보를 씀 */}
      <AuthProvider>
        {/* 찜 보관함: 모든 하트가 useFavorites() 로 같은 찜 목록을 씀 (로그인 정보가 필요해서 AuthProvider 안쪽) */}
        <FavoritesProvider>
          <App />
        </FavoritesProvider>
      </AuthProvider>
    </StrictMode>
  </BrowserRouter>
)
