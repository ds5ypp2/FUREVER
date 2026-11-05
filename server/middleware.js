// ===== 여러 routes 파일이 같이 쓰는 검사 =====
const fs = require('fs');
const path = require('path');
const multer = require('multer');                 // 사진(파일) 업로드

// 로그인한 사람만 통과 (안 했으면 401)
function requireLogin(req, res, next) {
  if (!req.session.user) return res.status(401).json({ message: '로그인이 필요합니다' });
  next();
}

// ===== 사진 업로드 (예전 kanu와 같은 규칙) =====
// 저장 위치: server/uploads (GitHub에 올리지 않음) · 화면 주소: /api/uploads/파일이름 (server.js 에서 연결)
// 한 장당 5MB, jpg/png/webp만 · 파일 이름은 겹치지 않게 시간+랜덤 숫자
const UPLOADS = path.join(__dirname, 'uploads');
fs.mkdirSync(UPLOADS, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOADS,
    filename: (req, file, cb) =>
      cb(null, Date.now() + '-' + Math.round(Math.random() * 1e9) + path.extname(file.originalname).toLowerCase()),
  }),
  limits: { files: 1, fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(null, ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)),
});

// 저장한 사진 주소 → 화면에서 쓰는 주소
const photoUrl = (filename) => (filename ? `/api/uploads/${filename}` : null);

// 사진 파일 지우기 (basename: 파일 이름만 꺼냄 → uploads 폴더 밖의 파일은 절대 못 지우게)
function deletePhoto(filename) {
  if (filename) fs.unlink(path.join(UPLOADS, path.basename(filename)), () => {});
}

module.exports = { requireLogin, upload, UPLOADS, photoUrl, deletePhoto, multer };
