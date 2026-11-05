// ===== MariaDB 연결 =====
// 모든 routes 파일이 이 연결 하나를 같이 씀 (pool = 연결을 여러 개 만들어 두고 돌려 씀)
const mysql = require('mysql2/promise');

const db = mysql.createPool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  charset: 'utf8mb4',     // 한글·이모지
  dateStrings: true,      // 날짜를 "2026-11-05 12:00:00" 글자로 받음
});

module.exports = db;
