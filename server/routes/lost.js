// ===== 실종 등록 · 실종정보 =====
// server.js 에서 app.use('/api/lost', ...) 로 연결 → 아래 '/' 는 실제로 '/api/lost'
// - 목록(GET /)은 로그인 없이 누구나 (연락처 공개: 로그인보다 신고가 중요, 사용자 결정 2026-11-05)
// - 등록·상태 바꾸기·삭제는 로그인한 나의 글만
const fs = require('fs');
const path = require('path');
const express = require('express');
const db = require('../db');
const { requireLogin, upload, UPLOADS, photoUrl, deletePhoto } = require('../middleware');

const router = express.Router();

const SPECIES = ['강아지', '고양이', '기타'];
const STATUS = ['lost', 'found'];               // 찾는 중 / 집으로 돌아왔어요

const toPost = (row, userId) => ({
  id: row.id,
  petId: row.pet_id,
  species: row.species,
  sidoCode: row.sido_code,
  sidoName: row.sido_name,
  sigunguCode: row.sigungu_code,
  sigunguName: row.sigungu_name,
  place: row.place,
  lostDate: row.lost_date,
  feature: row.feature,
  contact: row.contact,
  photo: photoUrl(row.photo),
  status: row.status,
  foundAt: row.found_at,
  createdAt: row.created_at,
  mine: userId !== undefined && row.user_id === userId,       // 내가 등록한 글인지 (화면에서 "내 반려동물만"에 씀)
});

// 실종정보 목록: /api/lost?sido=6110000&sigungu=3220000&species=강아지&mine=1&status=lost
// - status: 기본 lost(찾는 중만), all 이면 되찾은 것도
// - mine=1: 내가 등록한 것만 (로그인 필요)
router.get('/', async (req, res) => {
  const userId = req.session.user?.id;
  const where = [];
  const params = [];
  const { sido, sigungu, species, mine } = req.query;
  const status = req.query.status === 'all' ? null : 'lost';
  if (status) { where.push('status = ?'); params.push(status); }
  if (sido) { where.push('sido_code = ?'); params.push(String(sido)); }
  if (sigungu) { where.push('sigungu_code = ?'); params.push(String(sigungu)); }
  if (SPECIES.includes(species)) { where.push('species = ?'); params.push(species); }
  if (mine === '1') {
    if (!userId) return res.status(401).json({ message: '로그인이 필요합니다' });
    where.push('user_id = ?'); params.push(userId);
  }
  const [rows] = await db.query(
    `SELECT * FROM lost_posts ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY lost_date DESC, id DESC LIMIT 200`,
    params
  );
  res.json(rows.map((row) => toPost(row, userId)));
});

// 여기부터는 로그인 필요
router.use(requireLogin);

// 내 반려동물 사진을 실종 사진으로 복사 (반려동물을 나중에 지워도 실종 사진은 남게)
function copyPetPhoto(filename) {
  if (!filename) return null;
  const copy = Date.now() + '-' + Math.round(Math.random() * 1e9) + path.extname(filename);
  try {
    fs.copyFileSync(path.join(UPLOADS, path.basename(filename)), path.join(UPLOADS, copy));
    return copy;
  } catch {
    return null;
  }
}

// 실종 등록 (multipart/form-data): species*, sidoCode*, sidoName*, sigunguCode, sigunguName, place, lostDate*, feature*, contact*, petId, usePetPhoto=1, photo(파일)
router.post('/', upload.single('photo'), async (req, res) => {
  const b = req.body ?? {};
  const fail = (field, message) => {
    deletePhoto(req.file?.filename);
    return res.status(400).json({ field, message });
  };
  if (!SPECIES.includes(b.species)) return fail('species', '종을 골라 주세요');
  if (!b.sidoCode || !b.sidoName) return fail('sido', '실종 위치의 시·도를 골라 주세요');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(b.lostDate ?? ''))) return fail('lostDate', '실종일을 골라 주세요');
  const feature = String(b.feature ?? '').trim();
  if (!feature) return fail('feature', '특징을 입력해 주세요 (품종·털색·목줄 등)');
  const contact = String(b.contact ?? '').trim();
  if (!/^[0-9-]{8,20}$/.test(contact)) return fail('contact', '연락처를 숫자와 - 로 입력해 주세요 (예: 010-1234-5678)');

  // 내 반려동물로 등록할 때: 내 반려동물인지 확인 (사진을 안 올렸으면 반려동물 사진을 복사)
  let petId = null;
  let photo = req.file?.filename ?? null;
  if (b.petId) {
    const [pets] = await db.query('SELECT id, photo FROM pets WHERE id = ? AND user_id = ?', [b.petId, req.session.user.id]);
    if (!pets[0]) return fail('petId', '내 반려동물이 아니에요');
    petId = pets[0].id;
    if (!photo && b.usePetPhoto === '1') photo = copyPetPhoto(pets[0].photo);
  }

  const [result] = await db.query(
    `INSERT INTO lost_posts (user_id, pet_id, species, sido_code, sido_name, sigungu_code, sigungu_name, place, lost_date, feature, contact, photo)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [req.session.user.id, petId, b.species, b.sidoCode, b.sidoName, b.sigunguCode || null, b.sigunguName || null,
      String(b.place ?? '').trim().slice(0, 100) || null, b.lostDate, feature.slice(0, 300), contact, photo]
  );
  const [rows] = await db.query('SELECT * FROM lost_posts WHERE id = ?', [result.insertId]);
  res.status(201).json(toPost(rows[0], req.session.user.id));
});

// 내 글인지 확인 (아니면 404 응답 후 null)
async function findMyPost(req, res) {
  const [rows] = await db.query('SELECT * FROM lost_posts WHERE id = ? AND user_id = ?', [req.params.id, req.session.user.id]);
  if (!rows[0]) {
    res.status(404).json({ message: '실종 등록을 찾을 수 없어요' });
    return null;
  }
  return rows[0];
}

// 상태 바꾸기: { status: "found" } 집으로 돌아왔어요 / { status: "lost" } 다시 찾는 중
router.patch('/:id/status', async (req, res) => {
  const post = await findMyPost(req, res);
  if (!post) return;
  if (!STATUS.includes(req.body?.status)) return res.status(400).json({ message: '상태를 다시 골라 주세요' });
  await db.query('UPDATE lost_posts SET status = ?, found_at = ? WHERE id = ?', [req.body.status, req.body.status === 'found' ? new Date() : null, post.id]);
  res.json({ ok: true });
});

// 삭제 (사진 파일도)
router.delete('/:id', async (req, res) => {
  const post = await findMyPost(req, res);
  if (!post) return;
  await db.query('DELETE FROM lost_posts WHERE id = ?', [post.id]);
  deletePhoto(post.photo);
  res.json({ ok: true });
});

module.exports = router;
