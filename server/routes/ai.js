// ===== AI상담 (Claude API) =====
// server.js 에서 app.use('/api/ai', ...) 로 연결 · 모두 로그인 필요 (사용자 결정 2026-11-06)
// - 키: server/.env 의 ANTHROPIC_API_KEY (브라우저에는 절대 보내지 않음 — 화면은 이 서버에 묻고, 이 서버가 Claude에 물음)
// - 모델: Claude Haiku 5.5 (사용자 결정 — 빠르고 저렴) · effort low (상담은 짧게)
// - 답은 글자가 생기는 대로 화면에 보냄 (Server-Sent Events) · 대화는 ai_chats / ai_messages 표에 저장 (답의 글만)
const express = require('express');
const Anthropic = require('@anthropic-ai/sdk');
const db = require('../db');
const { requireLogin } = require('../middleware');

const router = express.Router();
router.use(requireLogin);

const MODEL = 'claude-haiku-5-5';
const HISTORY_LIMIT = 20;            // 앞 대화는 최근 20개 메시지까지만 같이 보냄 (길어질수록 비용이 늘어서)
const DAILY_LIMIT = 100;             // 한 사람이 하루에 보낼 수 있는 질문 수 (요금 보호)
const QUESTION_MAX = 1000;           // 질문 글자 수
const HOSPITAL_MARK = '[[병원]]';     // AI가 진료를 권할 때 답 끝에 붙이는 표시 → 화면에 "근처 병원 보기" 카드

// 키가 없으면 null (화면에 "AI 키가 없어요" 안내)
const client = process.env.ANTHROPIC_API_KEY ? new Anthropic() : null;

// AI 지침 (바뀌지 않는 부분)
const RULES = `당신은 반려동물 입양·돌봄 사이트 "FUREVER"의 AI 상담사입니다.
- 한국어 해요체로, 따뜻하고 쉽게 답합니다. 보통 3~6문장, 필요하면 짧은 목록을 씁니다.
- 반려동물(입양 준비, 먹이, 건강, 행동, 훈련, 생활) 질문에 답합니다. 다른 주제는 짧게 답하고 반려동물 이야기로 돌아옵니다.
- 당신은 수의사가 아닙니다. 확정적인 진단이나 약 이름·용량은 말하지 않고, 가능성과 집에서 살펴볼 점, 병원에 가야 할 신호를 알려 줍니다.
- 호흡 곤란, 경련, 의식 저하, 심한 출혈, 독성 물질 섭취, 반복되는 구토·설사, 24시간 넘게 먹지 않음 같은 응급 신호가 있으면 바로 동물병원에 가라고 먼저 말합니다.
- 동물병원 진료를 권하는 답이면 답의 맨 마지막 줄에 ${HOSPITAL_MARK} 를 그대로 한 번 적습니다. 진료를 권하지 않으면 적지 않습니다.
- 아래에 반려동물 정보와 기록이 있으면 그 아이에 맞춰 답하고, 이름을 불러 줍니다. 정보가 없으면 필요한 것(종, 나이 등)을 물어봐도 됩니다.`;

// 반려동물 정보 + 최근 기록 → AI에게 줄 글
async function petContext(userId, petId) {
  if (!petId) return null;
  const [[pet]] = await db.query('SELECT * FROM pets WHERE id = ? AND user_id = ?', [petId, userId]);
  if (!pet) return null;
  const [records] = await db.query('SELECT * FROM pet_records WHERE pet_id = ? ORDER BY record_date DESC, id DESC LIMIT 15', [pet.id]);
  const sex = pet.sex === 'M' ? '수컷' : pet.sex === 'F' ? '암컷' : '모름';
  const lines = [
    `이름: ${pet.name}`,
    `종: ${pet.species}`,
    pet.birth_date && `생일: ${pet.birth_date}`,
    `성별: ${sex}`,
    pet.feature && `특징: ${pet.feature}`,
    pet.status === 'plan' ? `상태: 입양 예정${pet.adopt_date ? ` (${pet.adopt_date})` : ''}` : `상태: 함께하는 중${pet.adopt_date ? ` (입양일 ${pet.adopt_date})` : ''}`,
  ].filter(Boolean);
  const kind = { vaccine: '접종', visit: '병원 방문', weight: '체중', memo: '메모' };
  const recordLines = records.map((r) => {
    if (r.type === 'vaccine') return `- ${r.record_date} 접종: ${r.title}${r.hospital ? ` (${r.hospital})` : ''}${r.next_date ? `, 다음 예정 ${r.next_date}` : ''}`;
    if (r.type === 'visit') return `- ${r.record_date} 병원 방문: ${r.hospital}${r.content ? ` — ${r.content}` : ''}`;
    if (r.type === 'weight') return `- ${r.record_date} 체중: ${Number(r.weight)}kg`;
    return `- ${r.record_date} ${kind[r.type] ?? '메모'}: ${r.content}`;
  });
  return { pet, text: `[상담 중인 반려동물]\n${lines.join('\n')}\n\n[최근 기록 (최신순)]\n${recordLines.length ? recordLines.join('\n') : '- 기록 없음'}` };
}

// 내 대화인지 확인 (아니면 null)
async function findMyChat(userId, chatId) {
  const [[chat]] = await db.query('SELECT * FROM ai_chats WHERE id = ? AND user_id = ?', [chatId, userId]);
  return chat ?? null;
}

// 대화기록 목록 (최근 대화부터)
router.get('/chats', async (req, res) => {
  const [rows] = await db.query(
    'SELECT id, pet_id, title, updated_at FROM ai_chats WHERE user_id = ? ORDER BY updated_at DESC, id DESC LIMIT 100',
    [req.session.user.id]
  );
  res.json(rows.map((row) => ({ id: row.id, petId: row.pet_id, title: row.title, updatedAt: row.updated_at })));
});

// 대화 1개의 메시지들
router.get('/chats/:id', async (req, res) => {
  const chat = await findMyChat(req.session.user.id, req.params.id);
  if (!chat) return res.status(404).json({ message: '대화를 찾을 수 없어요' });
  const [rows] = await db.query('SELECT id, role, content, hospital FROM ai_messages WHERE chat_id = ? ORDER BY id', [chat.id]);
  res.json({
    id: chat.id,
    petId: chat.pet_id,
    title: chat.title,
    messages: rows.map((row) => ({ id: row.id, role: row.role, text: row.content, hospital: Boolean(row.hospital) })),
  });
});

// 대화 삭제 (메시지도 함께)
router.delete('/chats/:id', async (req, res) => {
  const chat = await findMyChat(req.session.user.id, req.params.id);
  if (!chat) return res.status(404).json({ message: '대화를 찾을 수 없어요' });
  await db.query('DELETE FROM ai_chats WHERE id = ?', [chat.id]);
  res.json({ ok: true });
});

// 질문 보내기: { chatId?, petId?, message } → Server-Sent Events
//   start { chatId } → delta { text } (여러 번) → done { hospital } 또는 error { message }
router.post('/chat', async (req, res) => {
  const userId = req.session.user.id;
  const message = String(req.body?.message ?? '').trim();
  if (!message) return res.status(400).json({ message: '질문을 입력해 주세요' });
  if (message.length > QUESTION_MAX) return res.status(400).json({ message: `질문은 ${QUESTION_MAX}자까지 쓸 수 있어요` });
  if (!client) return res.status(503).json({ message: 'AI 키가 없어요 (server/.env 의 ANTHROPIC_API_KEY)' });

  // 하루 질문 수 제한 — "하루"는 한국 시간 0시부터 (2026-11-06 수정)
  //   DB 서버 시간대가 한국이 아니어도 맞게: 한국 날짜의 0시(UTC로는 전날 15시)를 DB 서버 시간으로 바꿔서 비교
  //   (지금 수업 DB 는 KST 라서 CURDATE() 와 같은 값)
  const [[today]] = await db.query(
    `SELECT COUNT(*) n FROM ai_messages m JOIN ai_chats c ON c.id = m.chat_id
     WHERE c.user_id = ? AND m.role = 'user'
       AND m.created_at >= DATE(UTC_TIMESTAMP() + INTERVAL 9 HOUR) - INTERVAL 9 HOUR + INTERVAL TIMESTAMPDIFF(SECOND, UTC_TIMESTAMP(), NOW()) SECOND`,
    [userId]
  );
  if (today.n >= DAILY_LIMIT) return res.status(429).json({ message: `오늘은 질문을 ${DAILY_LIMIT}번까지 할 수 있어요. 내일 다시 물어봐 주세요` });

  // 대화 찾기 또는 새로 만들기 (반려동물은 처음 정한 것을 계속 씀, 새 대화에서만 바꿀 수 있음)
  let chat = req.body?.chatId ? await findMyChat(userId, req.body.chatId) : null;
  if (req.body?.chatId && !chat) return res.status(404).json({ message: '대화를 찾을 수 없어요' });
  const petId = chat ? chat.pet_id : (req.body?.petId || null);
  const context = await petContext(userId, petId);
  if (!chat) {
    const [result] = await db.query('INSERT INTO ai_chats (user_id, pet_id, title) VALUES (?, ?, ?)', [userId, context?.pet.id ?? null, message.slice(0, 60)]);
    chat = { id: result.insertId, pet_id: context?.pet.id ?? null };
  }

  // 앞 대화 (최근 HISTORY_LIMIT 개) + 이번 질문
  const [history] = await db.query(
    'SELECT role, content FROM (SELECT id, role, content FROM ai_messages WHERE chat_id = ? ORDER BY id DESC LIMIT ?) t ORDER BY id',
    [chat.id, HISTORY_LIMIT]
  );
  await db.query('INSERT INTO ai_messages (chat_id, role, content) VALUES (?, ?, ?)', [chat.id, 'user', message]);
  const messages = [...history.map((row) => ({ role: row.role, content: row.content })), { role: 'user', content: message }];
  while (messages.length && messages[0].role !== 'user') messages.shift();         // 첫 메시지는 반드시 질문

  // ===== 스트리밍 응답 시작 =====
  res.set({ 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.flushHeaders();
  // 화면이 닫혀도 답은 끝까지 받아서 대화기록에 저장 (2026-11-06 수정 — 예전에는 중단하고 질문까지 지웠음)
  //   → 화면이 닫힌 뒤에는 화면으로 보내는 것만 건너뜀
  const send = (data) => { if (!res.writableEnded && !res.destroyed) res.write(`data: ${JSON.stringify(data)}\n\n`); };
  send({ type: 'start', chatId: chat.id });

  const stream = client.messages.stream({
    model: MODEL,
    max_tokens: 8000,                               // 생각 + 답 (상담 답은 보통 수백 토큰)
    output_config: { effort: 'low' },
    system: context ? [{ type: 'text', text: RULES }, { type: 'text', text: context.text }] : RULES,
    messages,
  });
  try {
    for await (const event of stream) {
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') send({ type: 'delta', text: event.delta.text });
    }
    const final = await stream.finalMessage();
    let text = final.content.filter((block) => block.type === 'text').map((block) => block.text).join('').trim();
    if (final.stop_reason === 'refusal' || !text) {
      text = '죄송해요, 이 질문에는 답하기 어려워요. 다르게 물어봐 주시거나, 건강이 걱정되면 가까운 동물병원에 문의해 주세요.';
      send({ type: 'replace', text });
    }
    const hospital = text.includes(HOSPITAL_MARK);
    text = text.split(HOSPITAL_MARK).join('').trim();
    await db.query('INSERT INTO ai_messages (chat_id, role, content, hospital) VALUES (?, ?, ?, ?)', [chat.id, 'assistant', text, hospital ? 1 : 0]);
    await db.query('UPDATE ai_chats SET updated_at = NOW() WHERE id = ?', [chat.id]);
    send({ type: 'done', hospital, text });
  } catch (e) {
    // 답을 못 받았으면 방금 저장한 질문도 지움 (다시 보낼 수 있게) — 새 대화였으면 대화째
    await db.query('DELETE FROM ai_messages WHERE chat_id = ? AND role = ? ORDER BY id DESC LIMIT 1', [chat.id, 'user']);
    const [[left]] = await db.query('SELECT COUNT(*) n FROM ai_messages WHERE chat_id = ?', [chat.id]);
    if (!left.n) await db.query('DELETE FROM ai_chats WHERE id = ?', [chat.id]);
    let msg = 'AI가 답하지 못했어요. 잠시 후 다시 시도해 주세요';
    if (e instanceof Anthropic.AuthenticationError) msg = 'AI 키가 올바르지 않아요 (server/.env 의 ANTHROPIC_API_KEY)';
    else if (e instanceof Anthropic.RateLimitError) msg = '지금 질문이 많아요. 잠시 후 다시 시도해 주세요';
    else if (e instanceof Anthropic.APIError) console.error('[AI 오류]', e.status, e.message);
    else console.error('[AI 오류]', e);
    send({ type: 'error', message: msg });
  } finally {
    if (!res.writableEnded) res.end();
  }
});

module.exports = router;
