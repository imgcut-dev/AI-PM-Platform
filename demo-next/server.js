// 이 컴퓨터에서만 열리는 1차 MVP 서버. 실행 방법은 README.md
const http = require('http'), fs = require('fs'), path = require('path'), chat = require('./chat.js');
const FILES = { '/': ['index.html', 'text/html'], '/common.css': ['common.css', 'text/css'], '/app-icon.svg': ['app-icon.svg', 'image/svg+xml'] };
for (const n of [1, 2, 3, 4]) FILES[`/meet/${n}.webp`] = [`meet/${n}.webp`, 'image/webp']; // Tassel Meet 실제 화면
const PORT = process.env.PORT || 8804;
http.createServer(async (req, res) => {
  const url = req.url.split('?')[0];
  if (url === '/api/chat') {
    let raw = ''; req.setEncoding('utf8'); for await (const c of req) { raw += c; if (raw.length > 100000) { res.statusCode = 413; return res.end('{"code":"long"}'); } }
    try { req.body = JSON.parse(raw || '{}'); } catch (e) { req.body = null; }
    return chat(req, res);
  }
  const f = FILES[url]; if (!f) { res.statusCode = 404; return res.end(); }
  res.setHeader('Content-Type', f[1] + '; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.end(fs.readFileSync(path.join(__dirname, f[0])));
}).listen(PORT, '127.0.0.1', () => console.log(`http://localhost:${PORT}  (NVIDIA 키: ${process.env.NVIDIA_API_KEY ? '있음' : '없음 → 대화는 안 되고 직접 적기만 됩니다'})`));
