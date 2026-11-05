// ===== 회원가입 · 로그인 · 로그아웃 =====
// server.js 에서 app.use('/api', ...) 로 연결 → 아래 '/signup' 은 실제로 '/api/signup'
const express = require('express');
const bcrypt = require('bcryptjs');            // 비밀번호 암호화
const db = require('../db');

const router = express.Router();

// 검사 규칙 · 세션에 넣을 회원 정보 (마이페이지 routes/account.js 와 같이 씀)
const { RULES, isGoodPassword, cleanEmail, getDupField, DUP_MESSAGES, toSessionUser } = require('../userRules');

// 아이디 중복확인: /api/check-id?username=hong
router.get('/check-id', async (req, res) => {
  const [rows] = await db.query('SELECT id FROM users WHERE username = ?', [String(req.query.username ?? '')]);
  res.json({ exists: rows.length > 0 });
});

// 이메일 중복확인: /api/check-email?email=a@b.com
router.get('/check-email', async (req, res) => {
  const [rows] = await db.query('SELECT id FROM users WHERE email = ?', [String(req.query.email ?? '')]);
  res.json({ exists: rows.length > 0 });
});

// 회원가입: 아이디 / 비밀번호 / 이메일 / 지역(선택) / 약관 동의
router.post('/signup', async (req, res) => {
  const { username, password, email, sidoCode, sidoName, sigunguCode, sigunguName, agreeTerms, agreePrivacy, agreeLocation } = req.body;
  const fail = (field, message) => res.status(400).json({ field, message });

  // 1) 형식 검사 (화면에서 이미 막더라도 서버에서 한 번 더 확인)
  if (!agreeTerms || !agreePrivacy) return fail('agree', '필수 약관에 동의해 주세요');
  if (!RULES.username.test(String(username ?? ''))) return fail('username', '아이디를 영문, 숫자 4~16자로 입력해 주세요');
  if (!isGoodPassword(password)) return fail('password', '비밀번호는 8자 이상, 영문·숫자·특수문자를 모두 섞어 주세요');
  const goodEmail = cleanEmail(email);
  if (!goodEmail) return fail('email', '올바른 이메일을 입력해 주세요');

  // 2) 저장 (비밀번호는 암호화, 지역은 고르지 않았으면 비워 둠)
  const hash = await bcrypt.hash(password, 10);
  try {
    await db.query(
      `INSERT INTO users (username, password, email, sido_code, sido_name, sigungu_code, sigungu_name, agree_location)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [username, hash, goodEmail, sidoCode || null, sidoName || null, sigunguCode || null, sigunguName || null, agreeLocation ? 1 : 0]
    );
    res.status(201).json({ ok: true });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') {
      const field = getDupField(e);
      return res.status(409).json({ field, message: DUP_MESSAGES[field] });
    }
    throw e;
  }
});

// 로그인
router.post('/login', async (req, res) => {
  const { username, password } = req.body;
  const [rows] = await db.query('SELECT * FROM users WHERE username = ?', [String(username ?? '')]);
  const user = rows[0];

  if (!user || typeof password !== 'string' || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({ message: '아이디 또는 비밀번호가 틀렸습니다' });
  }
  req.session.user = toSessionUser(user);      // 로그인 상태 저장
  res.json(req.session.user);
});

// 지금 로그인한 사람 (안 했으면 null)
router.get('/me', (req, res) => {
  res.json(req.session.user || null);
});

// 로그아웃
router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('furever.sid');
    res.json({ ok: true });
  });
});

// TODO: 아이디·비밀번호 찾기 (메일 발송 방법을 정한 뒤 작성 — 예전 kanu는 메일 대신 본인 확인 방식)

module.exports = router;
