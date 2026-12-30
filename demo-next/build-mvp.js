// 배포용 복사: node demo-next/build-mvp.js <main을 받아 둔 폴더>  → app/mvp/ 와 app/api/chat.js 를 새로 쓴다. 그 파일들은 직접 고치지 않는다.
const fs = require('fs'), path = require('path'), to = path.join(process.argv[2], 'app'), at = f => path.join(__dirname, f);
fs.mkdirSync(path.join(to, 'mvp'), { recursive: true });
const swap = (t, a, b) => { if (t.split(a).length !== 2) throw new Error('바꿀 곳을 찾지 못함: ' + a); return t.replace(a, b); };
fs.writeFileSync(path.join(to, 'mvp/index.html'), swap(fs.readFileSync(at('index.html'), 'utf8'), '<meta charset="utf-8">', '<meta charset="utf-8"><script async src="https://www.googletagmanager.com/gtm.js?id=GTM-K23N6JSZ"></script><script>window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag(\'js\', new Date());</script><base href="/mvp/"><meta name="robots" content="noindex">'));
fs.writeFileSync(path.join(to, 'api/chat.js'), swap(fs.readFileSync(at('chat.js'), 'utf8'), '../app-next/flow.js', '../team/flow.js'));
for (const f of ['common.css', 'app-icon.svg', 'meet']) fs.cpSync(at(f), path.join(to, 'mvp', f), { recursive: true });
