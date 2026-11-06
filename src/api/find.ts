import { send } from "./auth"

/* 아이디 · 비밀번호 찾기 API (서버 server/routes/find.js, 로그인 없이)
   메일을 보내지 않고 본인 확인: 비밀번호는 아이디 + 이메일이 모두 맞으면 바로 새 비밀번호 설정 (10분, 같은 브라우저) */

export const findId = (email: string) => send<{ username: string }>("/api/find/id", "POST", { email })
export const checkForReset = (username: string, email: string) =>
    send<{ ok: true, minutes: number }>("/api/find/password/check", "POST", { username, email })
export const resetPassword = (newPassword: string) => send<{ ok: true }>("/api/find/password/reset", "POST", { newPassword })
