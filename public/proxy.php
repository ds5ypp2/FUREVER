<?php
// /FUREVER/api/* 요청을 NAS 의 FUREVER 서버(Express)로 그대로 넘겨주는 중계 파일 (KANU · goin 의 proxy.php 와 같은 방식)
// - .htaccess 가 /FUREVER/api/... 요청을 이 파일로 보내 줌
// - 브라우저 → 웹 서버(이 파일) → FUREVER 서버 순서라, 브라우저 입장에서는 같은 사이트 → CORS 문제 없음, 로그인 쿠키도 그대로 오감
// - goin 과 다른 점 두 가지
//   1) 사진 업로드(반려동물·실종 등록 = POST + multipart): PHP 가 본문을 먼저 읽어 버리므로 $_POST · $_FILES 로 다시 만들어 보냄
//   2) AI상담 답변(text/event-stream): 받는 대로 바로바로 브라우저에 넘김 (글자가 한 줄씩 나오게)

// ★ FUREVER 서버 주소 — NAS 에서 FUREVER 서버를 켠 포트와 맞출 것 (NAS 의 server/.env 의 PORT)
//   4000 은 goin 서버가 쓰므로 FUREVER 는 4001
$TARGET = 'http://zoomedia.synology.me:4001';

$base = rtrim(dirname($_SERVER['SCRIPT_NAME']), '/');          // '/FUREVER'
$path = substr($_SERVER['REQUEST_URI'], strlen($base));          // '/api/lost?sido=...'
if (!preg_match('#^/api/#', $path)) {
    http_response_code(404);
    exit;
}

$method = $_SERVER['REQUEST_METHOD'];
$contentType = isset($_SERVER['CONTENT_TYPE']) ? $_SERVER['CONTENT_TYPE'] : '';
$isMultipartPost = $method === 'POST' && stripos($contentType, 'multipart/form-data') === 0;

// FUREVER 서버로 보낼 헤더 (로그인 쿠키 포함)
$headers = array('Expect:', 'X-Forwarded-For: ' . $_SERVER['REMOTE_ADDR']);
if ($contentType !== '' && !$isMultipartPost) $headers[] = "Content-Type: $contentType";   // multipart 는 curl 이 새 경계값으로 다시 만듦
if (!empty($_SERVER['HTTP_COOKIE'])) $headers[] = 'Cookie: ' . $_SERVER['HTTP_COOKIE'];
if (!empty($_SERVER['HTTP_ACCEPT'])) $headers[] = 'Accept: ' . $_SERVER['HTTP_ACCEPT'];
if (!empty($_SERVER['HTTP_USER_AGENT'])) $headers[] = 'User-Agent: ' . $_SERVER['HTTP_USER_AGENT'];

// 보낼 본문
if ($isMultipartPost) {
    // POST + 사진: php://input 이 비어 있으므로 글자 칸($_POST) + 사진($_FILES) 으로 다시 만듦
    $body = $_POST;
    foreach ($_FILES as $name => $file) {
        if (is_array($file['tmp_name'])) continue;                 // FUREVER 는 사진 1장씩만 보냄
        if ($file['error'] === UPLOAD_ERR_OK) {
            $body[$name] = new CURLFile($file['tmp_name'], $file['type'], $file['name']);
        }
    }
} else {
    // JSON 본문 (로그인·질문 등) · PUT + 사진(수정)은 PHP 가 읽지 않아서 원래 본문 그대로
    $body = file_get_contents('php://input');
}

// FUREVER 서버 응답 헤더 중 브라우저에 돌려줄 것만 (Set-Cookie = 로그인 쿠키)
$passHeaders = array('content-type', 'set-cookie', 'location', 'cache-control', 'last-modified');
$resHeaders = array();
$status = 502;
$sent = false;

// 응답 상태·헤더를 브라우저에 한 번만 보냄 (본문 첫 조각이 오기 직전)
function sendHead() {
    global $sent, $status, $resHeaders;
    if ($sent) return;
    $sent = true;
    http_response_code($status);
    foreach ($resHeaders as $h) header($h, false);
    header('X-Accel-Buffering: no');                              // 웹 서버가 모아 두지 않고 바로 보내게 (AI 답변)
}

// PHP 가 출력을 모아 두지 않게 → AI 답변이 오는 대로 화면에 나옴
@ini_set('zlib.output_compression', '0');
while (ob_get_level() > 0) ob_end_clean();

$ch = curl_init($TARGET . $path);
curl_setopt_array($ch, array(
    CURLOPT_CUSTOMREQUEST => $method,
    CURLOPT_HTTPHEADER => $headers,
    CURLOPT_CONNECTTIMEOUT => 10,
    CURLOPT_TIMEOUT => 120,                                      // AI 답변·사진 업로드는 길면 수십 초 → 넉넉하게
    CURLOPT_HEADERFUNCTION => function ($ch, $line) use (&$resHeaders, &$status, $passHeaders) {
        if (preg_match('#^HTTP/\S+\s+(\d{3})#', $line, $m)) {   // 상태 줄 (100 Continue 다음 진짜 응답이 오면 새로 시작)
            $status = (int) $m[1];
            $resHeaders = array();
        }
        $pos = strpos($line, ':');
        if ($pos !== false && in_array(strtolower(trim(substr($line, 0, $pos))), $passHeaders)) {
            $resHeaders[] = trim($line);
        }
        return strlen($line);
    },
    CURLOPT_WRITEFUNCTION => function ($ch, $chunk) {
        sendHead();
        echo $chunk;
        flush();
        return strlen($chunk);
    },
));
if ($method !== 'GET' && $method !== 'HEAD' && $body !== '' && $body !== array()) {
    curl_setopt($ch, CURLOPT_POSTFIELDS, $body);
}

$ok = curl_exec($ch);
if ($ok === false && !$sent) {
    $sent = true;
    http_response_code(502);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(array('message' => 'FUREVER 서버에 연결할 수 없습니다. (' . curl_error($ch) . ')'), JSON_UNESCAPED_UNICODE);
    exit;
}
sendHead();                                                      // 본문이 없는 응답 (204 등)
