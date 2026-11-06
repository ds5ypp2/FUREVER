// ===== 아이디 · 비밀번호 찾기 (메일 없이 본인 확인 방식, 사용자 결정 2026-11-06) =====
// server.js 에서 app.use('/api/find', ...) 로 연결 · 로그인 없이 씀
// - 아이디 찾기: 이메일 → 아이디 일부를 가려서 보여 줌 (예: ab**12)
// - 비밀번호 찾기: 아이디 + 이메일이 모두 맞으면 → 10분 안에, 같은 브라우저에서만 새 비밀번호 설정 (세션에 기록)
// - 틀린 시도가 10번이면 잠시(10분) 막음 (아무 이메일이나 계속 넣어 보는 것 방지)
const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');
const { cleanEmail, isGoodPassword } = require('../userRules');

const router = express.Router();

const RESET_MINUTES = 10;
const MAX_FAILS = 10;

// 아이디 가리기: 앞 2글자와 뒤 2글자만 보이게 (짧으면 첫 글자만)
function maskUsername(username) {
  if (username.length <= 4) return username[0] + '*'.repeat(username.length - 1);
  return username.slice(0, 2) + '*'.repeat(username.length - 4) + username.slice(-2);
}

// 틀린 시도 세기 (세션에 기록) — 막혀 있으면 true
function blocked(req) {
  const fails = req.session.findFails;
  if (!fails) return false;
  if (Date.now() - fails.since > RESET_MINUTES * 60 * 1000) {
    delete req.session.findFails;
    return false;
  }
  return fails.count >= MAX_FAILS;
}
function addFail(req) {
  const fails = req.session.findFails ?? { count: 0, since: Date.now() };
  req.session.findFails = { ...fails, count: fails.count + 1 };
}

// 아이디 찾기: { email } → { username: "ab**12" }
router.post('/id', async (req, res) => {
  if (blocked(req)) return res.status(429).json({ message: '시도가 너무 많아요. 10분 뒤에 다시 시도해 주세요' });
  const email = cleanEmail(req.body?.email);
  if (!email) return res.status(400).json({ field: 'email', message: '올바른 이메일을 입력해 주세요' });
  const [[user]] = await db.query('SELECT username FROM users WHERE email = ?', [email]);
  if (!user) {
    addFail(req);
    return res.status(404).json({ message: '이 이메일로 가입한 아이디가 없습니다.' });
  }
  res.json({ username: maskUsername(user.username) });
});

// 비밀번호 찾기 1단계 ("인증메일 보내기" 버튼): { username, email } → 모두 맞으면 비밀번호 변경 가능 (10분)
router.post('/password/check', async (req, res) => {
  if (blocked(req)) return res.status(429).json({ message: '시도가 너무 많아요. 10분 뒤에 다시 시도해 주세요' });
  const username = String(req.body?.username ?? '').trim();
  const email = cleanEmail(req.body?.email);
  const [[user]] = username && email
    ? await db.query('SELECT id FROM users WHERE username = ? AND email = ?', [username, email])
    : [[]];
  if (!user) {
    addFail(req);
    delete req.session.passwordReset;
    return res.status(400).json({ message: '아이디 혹은 이메일이 일치하지 않습니다.' });   // 사용자 문구 그대로
  }
  delete req.session.findFails;
  req.session.passwordReset = { userId: user.id, until: Date.now() + RESET_MINUTES * 60 * 1000 };
  res.json({ ok: true, minutes: RESET_MINUTES });
});

// 비밀번호 찾기 2단계: { newPassword } → 1단계를 통과한 같은 브라우저에서, 10분 안에만
router.post('/password/reset', async (req, res) => {
  const reset = req.session.passwordReset;
  if (!reset || Date.now() > reset.until) {
    delete req.session.passwordReset;
    return res.status(400).json({ message: '확인 시간이 지났어요. 아이디와 이메일을 다시 확인해 주세요' });
  }
  const newPassword = req.body?.newPassword;
  if (!isGoodPassword(newPassword)) {
    return res.status(400).json({ field: 'newPassword', message: '비밀번호는 8자 이상, 영문·숫자·특수문자를 모두 섞어 주세요' });
  }
  await db.query('UPDATE users SET password = ? WHERE id = ?', [await bcrypt.hash(newPassword, 10), reset.userId]);
  delete req.session.passwordReset;
  res.json({ ok: true });
});

module.exports = router;
