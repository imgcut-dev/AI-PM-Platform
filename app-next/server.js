// 이 컴퓨터에서만 열리는 서버. 실행: node --env-file-if-exists=.env.local app-next/server.js  → http://localhost:8801
const http = require('http'), fs = require('fs'), path = require('path'), api = require('./consult.js');
const FILES = { '/': ['index.html', 'text/html'], '/app.js': ['app.js', 'text/javascript'], '/style.css': ['style.css', 'text/css'], '/common.css': ['common.css', 'text/css'], '/flow.js': ['flow.js', 'text/javascript'], '/lib.js': ['../app/lib.js', 'text/javascript'], '/icon.svg': ['icon.svg', 'image/svg+xml'] };
const PORT = process.env.PORT || 8801;
http.createServer(async (req, res) => {
  const url = req.url.split('?')[0];
  if (url === '/api/consult') {
    let raw = ''; req.setEncoding('utf8'); for await (const c of req) { raw += c; if (raw.length > 100000) { res.statusCode = 413; return res.end('{"code":"long"}'); } }
    try { req.body = JSON.parse(raw || '{}'); } catch (e) { req.body = null; }
    return api(req, res);
  }
  const f = FILES[url]; if (!f) { res.statusCode = 404; return res.end(); }
  res.setHeader('Content-Type', f[1] + '; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.end(fs.readFileSync(path.join(__dirname, f[0])));
}).listen(PORT, '127.0.0.1', () => console.log(`http://localhost:${PORT}  (AI 키: ${process.env.AI_GATEWAY_API_KEY ? '있음' : '없음 → 상담은 안 되고 직접 적기만 됩니다'})`));
