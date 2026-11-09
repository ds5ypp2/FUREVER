// ===== 실종 등록 · 실종정보 =====
// server.js 에서 app.use('/api/lost', ...) 로 연결 → 아래 '/' 는 실제로 '/api/lost'
// - 목록(GET /)·하나(GET /:id, 실종 세부정보)는 로그인 없이 누구나 (연락처 공개: 로그인보다 신고가 중요, 사용자 결정 2026-11-05)
// - 등록·상태 바꾸기·삭제는 로그인한 나의 글만
const express = require('express');
const db = require('../db');
const { requireLogin, upload, savePhoto, copyPhoto, photoUrl, deletePhoto } = require('../middleware');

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
  lat: row.lat === null ? null : Number(row.lat),     // 지도에서 고른 실종 위치 (안 골랐으면 null — 세부정보 지도는 주소로 찾음)
  lng: row.lng === null ? null : Number(row.lng),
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

// 실종 세부정보: /api/lost/12 (로그인 없이 누구나 · 되찾은 글도 보여줌 · 없으면 404) — 2026-11-09 추가
router.get('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(404).json({ message: '실종정보를 찾을 수 없어요' });
  const [rows] = await db.query('SELECT * FROM lost_posts WHERE id = ?', [id]);
  if (!rows[0]) return res.status(404).json({ message: '실종정보를 찾을 수 없어요' });
  res.json(toPost(rows[0], req.session.user?.id));
});

// 여기부터는 로그인 필요
router.use(requireLogin);

// 등록·수정 양식 검사 → { error: { field, message } } 또는 { values } (DB에 넣을 값)
function readLostForm(b) {
  const error = (field, message) => ({ error: { field, message } });
  if (!SPECIES.includes(b.species)) return error('species', '종을 골라 주세요');
  if (!b.sidoCode || !b.sidoName) return error('sido', '실종 위치의 시·도를 골라 주세요');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(b.lostDate ?? ''))) return error('lostDate', '실종일을 골라 주세요');
  const feature = String(b.feature ?? '').trim();
  if (!feature) return error('feature', '특징을 입력해 주세요 (품종·털색·목줄 등)');
  const contact = String(b.contact ?? '').trim();
  if (!/^010-\d{4}-\d{4}$/.test(contact)) return error('contact', '연락처를 010-0000-0000 모양으로 입력해 주세요');   // 010 휴대폰 번호로 고정 (사용자 결정)
  // 지도에서 고른 좌표 (둘 다 있고 우리나라 근처일 때만 저장, 아니면 둘 다 null — 2026-11-09 추가)
  const lat = Number(b.lat);
  const lng = Number(b.lng);
  const hasPoint = b.lat !== undefined && b.lat !== '' && b.lng !== undefined && b.lng !== '' && lat >= 32 && lat <= 39.5 && lng >= 124 && lng <= 132;
  return {
    values: {
      species: b.species,
      sido_code: b.sidoCode,
      sido_name: b.sidoName,
      sigungu_code: b.sigunguCode || null,
      sigungu_name: (b.sigunguCode && b.sigunguName) || null,
      place: String(b.place ?? '').trim().slice(0, 100) || null,
      lat: hasPoint ? lat : null,
      lng: hasPoint ? lng : null,
      lost_date: b.lostDate,
      feature: feature.slice(0, 300),
      contact,
    },
  };
}

// 실종 등록 (multipart/form-data): species*, sidoCode*, sidoName*, sigunguCode, sigunguName, place, lat, lng, lostDate*, feature*, contact*, petId, usePetPhoto=1, photo(파일)
router.post('/', upload.single('photo'), async (req, res) => {
  const b = req.body ?? {};
  const fail = (field, message) => res.status(400).json({ field, message });     // 사진은 검사를 통과한 뒤에 저장
  const form = readLostForm(b);
  if (form.error) return res.status(400).json(form.error);
  const v = form.values;

  // 내 반려동물로 등록할 때: 내 반려동물인지 확인 (사진을 안 올렸으면 반려동물 사진을 복사)
  let petId = null;
  let photo = null;
  if (b.petId) {
    const [pets] = await db.query('SELECT id FROM pets WHERE id = ? AND user_id = ?', [b.petId, req.session.user.id]);
    if (!pets[0]) return fail('petId', '내 반려동물이 아니에요');
    petId = pets[0].id;
  }
  // 사진: 올린 사진을 DB에 저장, 안 올렸고 내 반려동물 사진을 쓰면 복사 (반려동물을 나중에 지워도 실종 사진은 남게)
  if (req.file) photo = await savePhoto(req.file);
  else if (b.usePetPhoto === '1' && petId) {
    const [[pet]] = await db.query('SELECT photo FROM pets WHERE id = ?', [petId]);
    photo = await copyPhoto(pet?.photo);
  }

  const [result] = await db.query(
    `INSERT INTO lost_posts (user_id, pet_id, species, sido_code, sido_name, sigungu_code, sigungu_name, place, lat, lng, lost_date, feature, contact, photo)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [req.session.user.id, petId, v.species, v.sido_code, v.sido_name, v.sigungu_code, v.sigungu_name, v.place, v.lat, v.lng, v.lost_date, v.feature, v.contact, photo]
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

// 실종 정보 수정 (등록과 같은 양식, 로그인한 나의 글만 — 남의 글은 404) · 새 사진을 보내면 교체, removePhoto=1 이면 사진 삭제
router.put('/:id', upload.single('photo'), async (req, res) => {
  const post = await findMyPost(req, res);
  if (!post) return;
  const form = readLostForm(req.body ?? {});
  if (form.error) return res.status(400).json(form.error);
  const v = form.values;
  // 사진 교체 순서: 새 사진 저장 → 표 수정 → 예전 사진 삭제 (2026-11-06 수정 — 중간에 실패해도 사진이 사라지지 않게)
  const changePhoto = Boolean(req.file) || req.body.removePhoto === '1';
  const photo = changePhoto ? await savePhoto(req.file) : post.photo;
  try {
    await db.query(
      `UPDATE lost_posts SET species = ?, sido_code = ?, sido_name = ?, sigungu_code = ?, sigungu_name = ?, place = ?, lat = ?, lng = ?, lost_date = ?, feature = ?, contact = ?, photo = ?
       WHERE id = ?`,
      [v.species, v.sido_code, v.sido_name, v.sigungu_code, v.sigungu_name, v.place, v.lat, v.lng, v.lost_date, v.feature, v.contact, photo, post.id]
    );
  } catch (e) {
    if (changePhoto) deletePhoto(photo);       // 표 수정이 실패하면 방금 저장한 새 사진만 지움 (예전 사진은 그대로)
    throw e;
  }
  if (changePhoto) deletePhoto(post.photo);    // 다 끝난 뒤 예전 사진 삭제
  const [rows] = await db.query('SELECT * FROM lost_posts WHERE id = ?', [post.id]);
  res.json(toPost(rows[0], req.session.user.id));
});

// 상태 바꾸기: { status: "found" } 집으로 돌아왔어요 / { status: "lost" } 다시 찾는 중
router.patch('/:id/status', async (req, res) => {
  const post = await findMyPost(req, res);
  if (!post) return;
  if (!STATUS.includes(req.body?.status)) return res.status(400).json({ message: '상태를 다시 골라 주세요' });
  await db.query('UPDATE lost_posts SET status = ?, found_at = ? WHERE id = ?', [req.body.status, req.body.status === 'found' ? new Date() : null, post.id]);
  res.json({ ok: true });
});

// 삭제 (사진도)
router.delete('/:id', async (req, res) => {
  const post = await findMyPost(req, res);
  if (!post) return;
  await db.query('DELETE FROM lost_posts WHERE id = ?', [post.id]);
  deletePhoto(post.photo);
  res.json({ ok: true });
});

module.exports = router;
