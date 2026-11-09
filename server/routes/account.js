// ===== 마이페이지 계정 관리: 지역 설정 · 회원정보수정 · 비밀번호 변경 · 회원탈퇴 =====
// server.js 에서 app.use('/api/account', ...) 로 연결 → 아래 '/region' 은 실제로 '/api/account/region'
// 모두 로그인한 사람만 (requireLogin), 바꾸는 대상은 항상 "로그인한 나"(req.session.user.id) — 화면이 보낸 id는 믿지 않음
const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');
const { requireLogin, deletePhoto } = require('../middleware');
const { NICKNAME_MAX, isGoodPassword, cleanEmail, getDupField, DUP_MESSAGES, toSessionUser } = require('../userRules');

const router = express.Router();
router.use(requireLogin);          // 이 파일의 모든 주소는 로그인 필요

// DB에서 내 정보를 다시 읽어 세션을 새로 고침 (헤더·마이페이지 프로필이 바로 바뀌도록 새 정보를 돌려줌)
async function refreshSession(req) {
  const [rows] = await db.query('SELECT * FROM users WHERE id = ?', [req.session.user.id]);
  req.session.user = toSessionUser(rows[0]);
  return req.session.user;
}

// 비밀번호 확인 (맞으면 true)
async function checkPassword(userId, password) {
  if (typeof password !== 'string' || !password) return false;
  const [rows] = await db.query('SELECT password FROM users WHERE id = ?', [userId]);
  return rows.length > 0 && bcrypt.compare(password, rows[0].password);
}

// 내 정보 (회원정보수정 — 지역 설정 포함 — 칸에 처음 채울 값)
router.get('/', async (req, res) => {
  const [rows] = await db.query(
    'SELECT username, nickname, email, sido_code, sido_name, sigungu_code, sigungu_name FROM users WHERE id = ?',
    [req.session.user.id]
  );
  const user = rows[0];
  if (!user) return res.status(404).json({ message: '회원 정보를 찾지 못했어요' });
  res.json({
    username: user.username,
    nickname: user.nickname,                   // 정하지 않았으면 null (칸을 비워 둠)
    email: user.email,
    sidoCode: user.sido_code,
    sidoName: user.sido_name,
    sigunguCode: user.sigungu_code,
    sigunguName: user.sigungu_name,
  });
});

// 지역 설정(회원정보수정 맨 위 상자): 저장한 지역 바꾸기 (둘 다 비우면 "지역 없음")
router.patch('/region', async (req, res) => {
  const { sidoCode, sidoName, sigunguCode, sigunguName } = req.body ?? {};
  if (!sidoCode && sigunguCode) return res.status(400).json({ message: '시·도를 먼저 골라 주세요' });
  await db.query(
    'UPDATE users SET sido_code = ?, sido_name = ?, sigungu_code = ?, sigungu_name = ? WHERE id = ?',
    [sidoCode || null, (sidoCode && sidoName) || null, sigunguCode || null, (sigunguCode && sigunguName) || null, req.session.user.id]
  );
  res.json(await refreshSession(req));
});

// 회원정보수정: 닉네임 · 이메일 (닉네임은 비우면 아이디로 보임, 다른 사람과 같아도 됨)
router.patch('/profile', async (req, res) => {
  const nickname = String(req.body?.nickname ?? '').trim();
  if (nickname.length > NICKNAME_MAX) return res.status(400).json({ field: 'nickname', message: `닉네임은 ${NICKNAME_MAX}자까지 쓸 수 있어요` });
  const email = cleanEmail(req.body?.email);
  if (!email) return res.status(400).json({ field: 'email', message: '올바른 이메일을 입력해 주세요' });

  try {
    await db.query('UPDATE users SET nickname = ?, email = ? WHERE id = ?', [nickname || null, email, req.session.user.id]);
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') {
      const field = getDupField(e);
      return res.status(409).json({ field, message: DUP_MESSAGES[field] });
    }
    throw e;
  }
  res.json(await refreshSession(req));
});

// 비밀번호 변경: 지금 비밀번호가 맞아야 바꿈
router.patch('/password', async (req, res) => {
  const { currentPassword, newPassword } = req.body ?? {};
  if (!(await checkPassword(req.session.user.id, currentPassword))) {
    return res.status(400).json({ field: 'currentPassword', message: '지금 비밀번호가 틀렸어요' });
  }
  if (!isGoodPassword(newPassword)) {
    return res.status(400).json({ field: 'newPassword', message: '비밀번호는 8자 이상, 영문·숫자·특수문자를 모두 섞어 주세요' });
  }
  if (currentPassword === newPassword) {
    return res.status(400).json({ field: 'newPassword', message: '지금 비밀번호와 다른 비밀번호를 입력해 주세요' });
  }
  await db.query('UPDATE users SET password = ? WHERE id = ?', [await bcrypt.hash(newPassword, 10), req.session.user.id]);
  res.json({ ok: true });
});

// 회원탈퇴: 안내 동의 + 비밀번호가 맞으면 회원 삭제 → 로그아웃
// 찜(favorites)은 ON DELETE CASCADE 로 함께 지워짐
// 반려동물·기록도 ON DELETE CASCADE 로 함께 지워지고, 반려동물 사진 파일은 아래에서 지움
// 실종 등록도 ON DELETE CASCADE 로 함께 지워지고 사진 파일도 지움
// TODO: 다른 기기에서 로그인해 둔 세션은 남아 있음 → 그 기기에서 요청하면 회원이 없으므로, 나중에 requireLogin 에서 회원 존재 확인 검토
router.delete('/', async (req, res) => {
  const { password, agree } = req.body ?? {};
  if (!agree) return res.status(400).json({ field: 'agree', message: '안내를 확인하고 동의해 주세요' });
  if (!(await checkPassword(req.session.user.id, password))) {
    return res.status(400).json({ field: 'password', message: '비밀번호가 틀렸어요' });
  }
  // 반려동물 사진 파일도 지움 (표의 줄은 ON DELETE CASCADE 로 함께 삭제됨)
  const [pets] = await db.query('SELECT photo FROM pets WHERE user_id = ?', [req.session.user.id]);
  const [lost] = await db.query('SELECT photo FROM lost_posts WHERE user_id = ?', [req.session.user.id]);
  await db.query('DELETE FROM users WHERE id = ?', [req.session.user.id]);
  [...pets, ...lost].forEach((row) => deletePhoto(row.photo));
  req.session.destroy(() => {
    res.clearCookie('furever.sid');
    res.json({ ok: true });
  });
});

module.exports = router;
