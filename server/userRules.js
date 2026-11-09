// ===== 회원 정보 검사 · 변환 (routes/auth.js, routes/account.js, routes/find.js 가 같이 씀) =====

// 입력값 형식 (화면 Sign.tsx · 마이페이지 회원정보수정의 검사와 같게 맞춤)
const RULES = {
  username: /^[A-Za-z0-9]{4,16}$/,                         // 영문, 숫자 4~16자
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
};

// 닉네임 최대 글자 수 (schema.sql 의 nickname VARCHAR(20))
const NICKNAME_MAX = 20;

// 비밀번호: 8자 이상 + 영문·숫자·특수문자를 모두 섞음
function isGoodPassword(password) {
  return typeof password === 'string'
    && password.length >= 8
    && /[A-Za-z]/.test(password)
    && /[0-9]/.test(password)
    && /[^A-Za-z0-9]/.test(password);
}

// 이메일 정리 + 검사 (올바르면 정리한 값, 아니면 null)
function cleanEmail(email) {
  const value = String(email ?? '').trim();
  return RULES.email.test(value) && value.length <= 100 ? value : null;
}

// 중복 오류에서 어느 칸(username/email)이 겹쳤는지 꺼내기
// 예: "Duplicate entry 'a@b.com' for key 'email'" → 'email'
function getDupField(e) {
  const key = (e.sqlMessage.match(/for key '(?:\w+\.)?(\w+)'/) || [])[1];
  return key === 'email' ? 'email' : 'username';
}
const DUP_MESSAGES = {
  username: '이미 있는 아이디입니다',
  email: '이미 가입된 이메일입니다',
};

// 로그인 상태(세션)에 넣을 회원 정보 (비밀번호 같은 건 넣지 않음)
const toSessionUser = (user) => ({
  id: user.id,
  username: user.username,
  nickname: user.nickname ?? user.username,      // 닉네임이 없으면 아이디로 표시
  role: user.role,
  sidoName: user.sido_name ?? null,              // 저장한 지역 (마이페이지 프로필, 메인 "[저장한 지역] 기준")
  sigunguName: user.sigungu_name ?? null,
});

module.exports = { RULES, NICKNAME_MAX, isGoodPassword, cleanEmail, getDupField, DUP_MESSAGES, toSessionUser };
