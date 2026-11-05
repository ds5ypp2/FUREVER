/* 회원 입력값 규칙 (회원가입 Sign.tsx · 마이페이지 회원정보수정이 같이 씀)
   ※ 서버 server/userRules.js 와 같게 맞춤 (한쪽을 바꾸면 다른 쪽도 같이) */

export const USERNAME_RULE = /^[A-Za-z0-9]{4,16}$/       // 영문, 숫자 4~16자
export const EMAIL_RULE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
export const NICKNAME_MAX = 20                          // DB nickname VARCHAR(20)

/* 비밀번호: 8자 이상 + 영문·숫자·특수문자를 모두 섞음 */
export function isGoodPassword(password: string) {
    return password.length >= 8 && /[A-Za-z]/.test(password) && /[0-9]/.test(password) && /[^A-Za-z0-9]/.test(password)
}

export const PASSWORD_GUIDE = "8자 이상, 영문·숫자·특수문자를 모두 섞어 주세요"
