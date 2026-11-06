// ===== 여러 routes 파일이 같이 쓰는 검사 · 사진 저장 =====
const path = require('path');
const multer = require('multer');                 // 사진(파일) 업로드
const db = require('./db');

// 로그인한 사람만 통과 (안 했으면 401)
function requireLogin(req, res, next) {
  if (!req.session.user) return res.status(401).json({ message: '로그인이 필요합니다' });
  next();
}

// ===== 사진 업로드 =====
// 사진은 DB에 저장 (photos + photo_chunks 표, 2026-11-06 — 예전 server/uploads 폴더 대신, 다른 PC에서도 같은 사진이 보이게)
// 화면 주소는 그대로 /api/uploads/사진이름 (server.js 의 사진 보여주기)
// 한 장당 5MB, jpg/png/webp만 (화면에서 미리 줄여서 보냄 — src/utils/image.ts)
const MIMES = ['image/jpeg', 'image/png', 'image/webp'];
const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
// 수업 DB 의 max_allowed_packet 이 1MB → 한 번에 보내는 양을 줄이려고 256KB 조각으로 나눠 저장
const CHUNK = 256 * 1024;

const upload = multer({
  storage: multer.memoryStorage(),              // 파일로 저장하지 않고 메모리에 받은 뒤 DB로
  limits: { files: 1, fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(null, MIMES.includes(file.mimetype)),
});

// 겹치지 않는 사진 이름 (시간-랜덤숫자.확장자)
const newName = (mime) => Date.now() + '-' + Math.round(Math.random() * 1e9) + (EXT[mime] ?? '');

// 사진 저장 → 사진 이름 (사진이 없으면 null)
async function savePhoto(file) {
  if (!file) return null;
  const name = newName(file.mimetype);
  await db.query('INSERT INTO photos (name, mime, size) VALUES (?, ?, ?)', [name, file.mimetype, file.buffer.length]);
  try {
    for (let seq = 0; seq * CHUNK < file.buffer.length; seq += 1) {
      await db.query('INSERT INTO photo_chunks (name, seq, data) VALUES (?, ?, ?)', [name, seq, file.buffer.subarray(seq * CHUNK, (seq + 1) * CHUNK)]);
    }
  } catch (e) {
    await db.query('DELETE FROM photos WHERE name = ?', [name]);     // 중간에 실패하면 반쯤 저장된 사진은 지움
    throw e;
  }
  return name;
}

// 사진 복사 (실종 등록에 내 반려동물 사진을 쓸 때 — 반려동물을 나중에 지워도 실종 사진은 남게) → 새 이름 (없으면 null)
async function copyPhoto(name) {
  if (!name) return null;
  const [rows] = await db.query('SELECT mime, size FROM photos WHERE name = ?', [name]);
  if (!rows[0]) return null;
  const copy = newName(rows[0].mime);
  await db.query('INSERT INTO photos (name, mime, size) VALUES (?, ?, ?)', [copy, rows[0].mime, rows[0].size]);
  await db.query('INSERT INTO photo_chunks (name, seq, data) SELECT ?, seq, data FROM photo_chunks WHERE name = ?', [copy, name]);
  return copy;
}

// 사진 지우기 (조각은 ON DELETE CASCADE 로 함께, 실패해도 화면 동작에는 영향 없음)
function deletePhoto(name) {
  if (name) db.query('DELETE FROM photos WHERE name = ?', [path.basename(name)]).catch((e) => console.error('[사진 삭제 실패]', name, e.message));
}

// 사진 1장 꺼내기 → { mime, data } (없으면 null)
async function readPhoto(name) {
  const [rows] = await db.query('SELECT mime FROM photos WHERE name = ?', [name]);
  if (!rows[0]) return null;
  const [chunks] = await db.query('SELECT data FROM photo_chunks WHERE name = ? ORDER BY seq', [name]);
  return { mime: rows[0].mime, data: Buffer.concat(chunks.map((chunk) => chunk.data)) };
}

// 저장한 사진 이름 → 화면에서 쓰는 주소
const photoUrl = (name) => (name ? `/api/uploads/${name}` : null);

module.exports = { requireLogin, upload, savePhoto, copyPhoto, deletePhoto, readPhoto, photoUrl, multer };
