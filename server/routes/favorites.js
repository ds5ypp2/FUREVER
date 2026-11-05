// ===== 찜(선호): 동물 · 보호소 · 병원 =====
// server.js 에서 app.use('/api/favorites', ...) 로 연결 → 아래 '/' 는 실제로 '/api/favorites'
// 모두 로그인한 사람만, 항상 "로그인한 나"(req.session.user.id)의 찜만 읽고 바꿈
const express = require('express');
const db = require('../db');
const { requireLogin } = require('../middleware');

const router = express.Router();
router.use(requireLogin);

const KINDS = ['animal', 'shelter', 'hospital'];       // 찜할 수 있는 종류
const DATA_MAX = 20000;                                // 카드 정보 최대 글자 수 (너무 큰 값 막기)

// 종류·번호 검사 (틀리면 오류 문구, 맞으면 null)
function checkTarget(kind, targetId) {
  if (!KINDS.includes(kind)) return '찜할 수 없는 종류예요';
  if (typeof targetId !== 'string' || !targetId || targetId.length > 40) return '찜할 대상이 올바르지 않아요';
  return null;
}

// 내 찜 목록 (최근에 누른 것부터)
// 응답: [{ kind, targetId, data, createdAt }]
router.get('/', async (req, res) => {
  const [rows] = await db.query(
    'SELECT kind, target_id, data, created_at FROM favorites WHERE user_id = ? ORDER BY created_at DESC, id DESC',
    [req.session.user.id]
  );
  res.json(rows.map((row) => {
    let data = null;
    try { data = JSON.parse(row.data); } catch { /* 깨진 값은 null */ }
    return { kind: row.kind, targetId: row.target_id, data, createdAt: row.created_at };
  }));
});

// 찜하기: { kind, targetId, data } (이미 찜했으면 카드 정보만 새로 고침)
router.post('/', async (req, res) => {
  const { kind, targetId, data } = req.body ?? {};
  const error = checkTarget(kind, targetId);
  if (error) return res.status(400).json({ message: error });
  const text = JSON.stringify(data ?? null);
  if (text.length > DATA_MAX) return res.status(400).json({ message: '카드 정보가 너무 커요' });

  await db.query(
    `INSERT INTO favorites (user_id, kind, target_id, data) VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE data = VALUES(data)`,
    [req.session.user.id, kind, targetId, text]
  );
  res.status(201).json({ ok: true });
});

// 찜 해제: DELETE /api/favorites/animal/123456
router.delete('/:kind/:targetId', async (req, res) => {
  const { kind, targetId } = req.params;
  const error = checkTarget(kind, targetId);
  if (error) return res.status(400).json({ message: error });
  await db.query('DELETE FROM favorites WHERE user_id = ? AND kind = ? AND target_id = ?', [req.session.user.id, kind, targetId]);
  res.json({ ok: true });
});

module.exports = router;
