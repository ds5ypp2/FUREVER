// ===== 반려동물 · 기록 (마이페이지) =====
// server.js 에서 app.use('/api/pets', ...) 로 연결 → 아래 '/' 는 실제로 '/api/pets'
// 모두 로그인한 사람만, 항상 "로그인한 나"의 반려동물만 읽고 바꿈 (남의 반려동물 번호를 보내도 404)
const express = require('express');
const db = require('../db');
const { requireLogin, upload, savePhoto, photoUrl, deletePhoto } = require('../middleware');

const router = express.Router();
router.use(requireLogin);

const SPECIES = ['강아지', '고양이', '기타'];
const SEX = ['M', 'F', 'U'];
const STATUS = ['plan', 'together'];             // 입양 예정 / 함께하는 중 ("사망"은 빼고 삭제 버튼으로, 사용자 결정)
const RECORD_TYPES = ['vaccine', 'visit', 'weight', 'memo'];

// 날짜 칸: "2026-11-05" 모양이면 그대로, 비었으면 null, 이상하면 undefined(오류)
function dateOrNull(value) {
  const text = String(value ?? '').trim();
  if (!text) return null;
  return /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(Date.parse(text)) ? text : undefined;
}
const textOrNull = (value, max) => {
  const text = String(value ?? '').trim();
  return text ? text.slice(0, max) : null;
};

// 화면에 보내는 모양
const toPet = (row) => ({
  id: row.id,
  name: row.name,
  species: row.species,
  breed: row.breed,
  birthDate: row.birth_date,
  sex: row.sex,
  color: row.color,
  feature: row.feature,
  adoptDate: row.adopt_date,
  status: row.status,
  photo: photoUrl(row.photo),
  lost: Boolean(row.lost),        // 찾는 중인 실종 등록이 있으면 true (마이페이지·메인에 "실종되었어요")
});

const toRecord = (row) => ({
  id: row.id,
  type: row.type,
  date: row.record_date,
  title: row.title,
  hospital: row.hospital,
  content: row.content,
  weight: row.weight === null ? null : Number(row.weight),
  nextDate: row.next_date,
});

// 내 반려동물인지 확인 (아니면 404 응답 후 null)
async function findMyPet(req, res) {
  const [rows] = await db.query('SELECT * FROM pets WHERE id = ? AND user_id = ?', [req.params.id, req.session.user.id]);
  if (!rows[0]) {
    res.status(404).json({ message: '반려동물을 찾을 수 없어요' });
    return null;
  }
  return rows[0];
}

// 입력값 검사 + DB에 넣을 값으로 (틀리면 { error: { field, message } })
function readPetForm(body) {
  const name = String(body.name ?? '').trim();
  if (!name || name.length > 20) return { error: { field: 'name', message: '이름을 20자 이내로 입력해 주세요' } };
  if (!SPECIES.includes(body.species)) return { error: { field: 'species', message: '종을 골라 주세요' } };
  const birthDate = dateOrNull(body.birthDate);
  if (birthDate === undefined) return { error: { field: 'birthDate', message: '생일을 다시 골라 주세요' } };
  const adoptDate = dateOrNull(body.adoptDate);
  if (adoptDate === undefined) return { error: { field: 'adoptDate', message: '입양일을 다시 골라 주세요' } };
  const status = STATUS.includes(body.status) ? body.status : 'together';
  return {
    values: {
      name,
      species: body.species,
      breed: textOrNull(body.breed, 40),
      birth_date: birthDate,
      sex: SEX.includes(body.sex) ? body.sex : 'U',
      color: textOrNull(body.color, 30),
      feature: textOrNull(body.feature, 200),
      adopt_date: adoptDate,
      status,
    },
  };
}

// 내 반려동물 목록 (먼저 등록한 순)
router.get('/', async (req, res) => {
  const [rows] = await db.query(
    `SELECT p.*, EXISTS(SELECT 1 FROM lost_posts l WHERE l.pet_id = p.id AND l.status = 'lost') AS lost
     FROM pets p WHERE p.user_id = ? ORDER BY p.id`,
    [req.session.user.id]
  );
  res.json(rows.map(toPet));
});

// 반려동물 추가 (사진은 photo 칸, multipart/form-data)
router.post('/', upload.single('photo'), async (req, res) => {
  const form = readPetForm(req.body ?? {});
  if (form.error) return res.status(400).json(form.error);     // 사진은 검사를 통과한 뒤에 저장
  const v = form.values;
  const photo = await savePhoto(req.file);                    // 사진은 DB(photos 표)에 저장 → 이름
  const [result] = await db.query(
    `INSERT INTO pets (user_id, name, species, breed, birth_date, sex, color, feature, adopt_date, status, photo)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [req.session.user.id, v.name, v.species, v.breed, v.birth_date, v.sex, v.color, v.feature, v.adopt_date, v.status, photo]
  );
  const [rows] = await db.query('SELECT * FROM pets WHERE id = ?', [result.insertId]);
  res.status(201).json(toPet(rows[0]));
});

// 반려동물 수정 (새 사진을 보내면 교체, removePhoto=1 이면 사진 삭제)
router.put('/:id', upload.single('photo'), async (req, res) => {
  const pet = await findMyPet(req, res);
  if (!pet) return;
  const form = readPetForm(req.body ?? {});
  if (form.error) return res.status(400).json(form.error);
  // 사진 교체 순서: 새 사진 저장 → 표 수정 → 예전 사진 삭제 (2026-11-06 수정 — 중간에 실패해도 사진이 사라지지 않게)
  const changePhoto = Boolean(req.file) || req.body.removePhoto === '1';
  const photo = changePhoto ? await savePhoto(req.file) : pet.photo;
  const v = form.values;
  try {
    await db.query(
      `UPDATE pets SET name = ?, species = ?, breed = ?, birth_date = ?, sex = ?, color = ?, feature = ?, adopt_date = ?, status = ?, photo = ?
       WHERE id = ?`,
      [v.name, v.species, v.breed, v.birth_date, v.sex, v.color, v.feature, v.adopt_date, v.status, photo, pet.id]
    );
  } catch (e) {
    if (changePhoto) deletePhoto(photo);       // 표 수정이 실패하면 방금 저장한 새 사진만 지움 (예전 사진은 그대로)
    throw e;
  }
  if (changePhoto) deletePhoto(pet.photo);     // 다 끝난 뒤 예전 사진 삭제
  const [rows] = await db.query('SELECT * FROM pets WHERE id = ?', [pet.id]);
  res.json(toPet(rows[0]));
});

// 현재상태만 바꾸기 (마이페이지 칩: 입양 예정 / 함께하는 중)
router.patch('/:id/status', async (req, res) => {
  const pet = await findMyPet(req, res);
  if (!pet) return;
  if (!STATUS.includes(req.body?.status)) return res.status(400).json({ message: '현재상태를 다시 골라 주세요' });
  await db.query('UPDATE pets SET status = ? WHERE id = ?', [req.body.status, pet.id]);
  res.json({ ok: true });
});

// 반려동물 삭제 (기록은 ON DELETE CASCADE 로 함께, 사진도 삭제)
router.delete('/:id', async (req, res) => {
  const pet = await findMyPet(req, res);
  if (!pet) return;
  await db.query('DELETE FROM pets WHERE id = ?', [pet.id]);
  deletePhoto(pet.photo);
  res.json({ ok: true });
});

// ===== 기록 =====

// 기록 목록 (최근 날짜부터)
router.get('/:id/records', async (req, res) => {
  const pet = await findMyPet(req, res);
  if (!pet) return;
  const [rows] = await db.query('SELECT * FROM pet_records WHERE pet_id = ? ORDER BY record_date DESC, id DESC', [pet.id]);
  res.json(rows.map(toRecord));
});

// 기록 추가: { type, date, title?, hospital?, content?, weight?, nextDate? } — 종류마다 필요한 칸만 씀
router.post('/:id/records', async (req, res) => {
  const pet = await findMyPet(req, res);
  if (!pet) return;
  const body = req.body ?? {};
  const fail = (field, message) => res.status(400).json({ field, message });
  if (!RECORD_TYPES.includes(body.type)) return fail('type', '기록 종류를 골라 주세요');
  const date = dateOrNull(body.date);
  if (!date) return fail('date', '날짜를 골라 주세요');

  const values = { title: null, hospital: null, content: null, weight: null, next_date: null };
  if (body.type === 'vaccine') {
    values.title = textOrNull(body.title, 60);
    if (!values.title) return fail('title', '접종명을 입력해 주세요');
    values.hospital = textOrNull(body.hospital, 60);
    values.next_date = dateOrNull(body.nextDate);
    if (values.next_date === undefined) return fail('nextDate', '다음 예정일을 다시 골라 주세요');
  } else if (body.type === 'visit') {
    values.hospital = textOrNull(body.hospital, 60);
    if (!values.hospital) return fail('hospital', '병원 이름을 입력해 주세요');
    values.content = textOrNull(body.content, 500);
  } else if (body.type === 'weight') {
    const weight = Number(body.weight);
    if (!(weight > 0 && weight < 1000)) return fail('weight', '체중을 kg으로 입력해 주세요 (예: 4.2)');
    values.weight = Math.round(weight * 100) / 100;
  } else {
    values.content = textOrNull(body.content, 500);
    if (!values.content) return fail('content', '내용을 입력해 주세요');
  }

  const [result] = await db.query(
    `INSERT INTO pet_records (pet_id, type, record_date, title, hospital, content, weight, next_date)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [pet.id, body.type, date, values.title, values.hospital, values.content, values.weight, values.next_date]
  );
  const [rows] = await db.query('SELECT * FROM pet_records WHERE id = ?', [result.insertId]);
  res.status(201).json(toRecord(rows[0]));
});

// 기록 삭제
router.delete('/:id/records/:recordId', async (req, res) => {
  const pet = await findMyPet(req, res);
  if (!pet) return;
  await db.query('DELETE FROM pet_records WHERE id = ? AND pet_id = ?', [req.params.recordId, pet.id]);
  res.json({ ok: true });
});

module.exports = router;
