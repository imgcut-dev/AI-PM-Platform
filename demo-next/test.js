// 실행: node demo-next/test.js
const assert = require('assert'), { build, check } = require('./chat.js');
const b = { step: 0, own: true, todo: ['name', 'desc', 'end', 'teams', 'agents'], say: '결제 오류 처리로 해요', talk: [[1, '연락처는 010-1234-5678, a@b.com']], data: { 받은_일: '결제 오류 37건' } };
const q = build(b);
assert(!/010-1234|a@b\.com/.test(q.content), '연락처를 가린다');
for (const x of [null, { ...b, step: 10 }, { ...b, say: '' }, { ...b, say: 'ㄱ'.repeat(3001) }, { ...b, talk: 1 }, { ...b, todo: 0 }, { ...b, data: null }]) assert.equal(build(x), null);
const none = { name: '', desc: '', end: '', teams: '', agents: '' }, ok = { set: none, edit: { k: '없음', v: '' }, reply: '알겠어요.', again: { idea: '결제 오류 줄이기', ask: '문제를 담은 이름이에요.', choices: [] }, next: { idea: '결제 오류를 줄인다', ask: '한 줄로 적었어요.', choices: [] } };
delete ok.edit;
let r = check(structuredClone(ok), q);
assert(r.asks === 'name' && r.reply.includes("'결제 오류 줄이기'") && r.idea === '결제 오류 줄이기', '못 채웠으면 같은 칸을 제안하며 다시 묻는다');
r = check({ ...structuredClone(ok), set: { ...none, name: '결제 오류 5,000건 처리' } }, q);
assert(r.asks === 'desc' && r.reply.includes('한 줄로')); assert.deepEqual(r.odd, ['5,000'], '없던 숫자를 알린다');
r = check({ ...structuredClone(ok), set: { ...none, name: '가', desc: '나' } }, q);
assert.equal(r.asks, '', '여러 칸을 한 번에 채우면 화면이 다음 칸을 다시 묻게 한다');
assert.throws(() => check({ ...ok, set: {} }, q)); assert.throws(() => check({ ...ok, again: { ...ok.again, idea: ' ' } }, q));
const c = build({ ...b, todo: ['teams', 'agents'] }).schema.properties;
assert(!c.set.properties.end && c.edit.properties.k.enum.includes('end'), '정한 칸은 고쳐 달라고 할 때만 바뀐다');
assert(!build({ ...b, say: '[단계를 넘어감]' }).schema.properties.set, '사용자가 말한 것이 아니면 칸을 채우지 않는다');
assert(!build({ ...b, step: 5, todo: ['boss', 'okay'] }).schema.properties.set.properties.okay, '보고 결정은 AI가 정하지 않는다');
r = check({ ...structuredClone(ok), reply: '2026-02-12까지로 적었어요.', set: { ...none, end: '2026-02-12' } }, build({ ...b, data: { 오늘: '2026-12-28' } }));
assert(r.set.end === '2027-02-12' && r.reply.includes('2027-02-12'), '지난 날은 다음 해로');
r = check({ ...structuredClone(ok), set: { ...none, name: '확인 필요' } }, build({ ...b, say: '모르겠어요. 뭐가 있을까요?' }));
assert.equal(r.asks, 'name', '되묻는 말은 답으로 저장하지 않는다');
const h = build({ ...b, step: 4, todo: ['hyps', 'sol'], say: '둘 다 확인할게요', data: { 가설: [1, 2] } });
assert.deepEqual(check({ hyps: [], on: [], edit: { k: '없음', v: '' }, reply: '네', choices: [] }, h).on, [1, 2], '고른 가설을 놓치지 않는다');
assert.deepEqual(build({ ...b, step: 4, todo: ['hyps'], say: '가설 2를 확인할게요', data: { 가설: [1, 2] } }).picked, [2]);
r = check(structuredClone(ok), build({ ...b, say: '네, 그렇게 할게요', idea: '결제 바로잡기' }));
assert(r.set.name === '결제 바로잡기' && r.asks === 'desc', '동의하면 제안한 값을 그대로 쓴다');
assert.equal(build({ ...b, say: '네, 근데 다른 이름도요', idea: '가' }).yes, '');
const e = { set: { src: '', rule: '자료의 기간과 모은 기준' }, edit: { k: '없음', v: '' }, reply: '네.', again: { ask: 'ㄱ', choices: [] } };
delete e.set.src;
assert.equal(check(e, build({ ...b, step: 2, todo: ['rule'], say: '최근 한 달 치예요' })).set.rule, '최근 한 달 치예요', '칸 설명을 값으로 저장하지 않는다');
const u = { set: { unk: '확인 필요' }, edit: { k: '없음', v: '' }, reply: '네.', again: { ask: 'ㄱ', choices: [] } };
assert.equal(check(u, build({ ...b, step: 3, todo: ['unk'], say: '언제부터인지 몰라요' })).set.unk, '언제부터인지 몰라요');
const em = say => check({ set: { unk: '' }, edit: { k: '없음', v: '' }, reply: '네.', again: { ask: 'ㄱ', choices: [] } }, build({ ...b, step: 3, todo: ['unk'], say })).set.unk;
assert.equal(em('원인이 앱인지 서버인지요'), '원인이 앱인지 서버인지요', '답했는데 비워 두면 한 말을 넣는다');
assert.equal(em('쉽게 설명해 주세요'), '', '부탁은 답이 아니다');
assert.match(check({ again: { ask: '이름을 알려 주세요.', choices: ['홍길동'] } }, build({ ...b, step: 5, todo: ['boss', 'okay'], say: '[사용자가 5단계로 넘어옴]' })).reply, /파란 칸에서 골라/, '고르는 칸은 어디에서 고르는지 알린다');
// GTM은 배포용 /mvp/에만 들어가고, 저장에 성공했을 때만 project_created를 보낸다
{ const fs = require('fs'), os = require('os'), path = require('path'), d = fs.mkdtempSync(path.join(os.tmpdir(), 'tassel-mvp-'));
  fs.mkdirSync(path.join(d, 'app/api'), { recursive: true });
  require('child_process').execFileSync(process.execPath, [path.join(__dirname, 'build-mvp.js'), d]);
  assert.equal(fs.readFileSync(path.join(d, 'app/mvp/index.html'), 'utf8').split('GTM-K23N6JSZ').length, 2, '배포용 /mvp/에 GTM을 한 번 넣는다');
  assert(fs.readFileSync(path.join(d, 'app/mvp/index.html'), 'utf8').includes("gtag('js', new Date())"), '랜딩과 같은 dataLayer 초기화를 넣는다(없으면 GTM이 page_view를 보내지 않음)');
  assert(!fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8').includes('GTM-K23N6JSZ'), '원본과 로컬 서버에는 GTM이 없다');
  assert(fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8').includes("show();if(!kErr)gtmPush('project_created')"), '저장에 실패하면 project_created를 보내지 않는다');
  fs.rmSync(d, { recursive: true }); }
// 답이 늦거나 끊길 때 안내한다. 브라우저 코드라 문구와 50초 제한이 있는지만 확인한다.
{ const html = require('fs').readFileSync(require('path').join(__dirname, 'index.html'), 'utf8');
  assert(html.includes('AI와 통신의 문제가 있어 답변을 받지 못하고 있습니다.'), '10초가 넘으면 늦어진다고 알린다');
  assert(html.includes('AI와 통신의 문제가 있어 답변을 받지 못했습니다. 다시 보내기를 눌러 주세요.'), '응답이 끊기면 다시 보내기를 안내한다');
  assert(html.includes('AbortController') && html.includes('5e4'), '50초가 넘으면 요청을 끊는다'); }
// 팀 비밀번호 없이도 키만 있으면 AI를 부르고, 키가 없으면 켜지 않는다. 실제 AI 대신 가짜 fetch를 쓴다.
(async () => {
  const keep = { ...process.env }, realFetch = global.fetch, KEYS = ['NVIDIA_API_KEY', 'TEAM_CODE', 'VERCEL']; let calls = 0;
  global.fetch = async () => { calls++; return { ok: false, status: 500 }; };
  const hit = async env => { for (const k of KEYS) delete process.env[k]; Object.assign(process.env, env); const res = { setHeader() {}, end() {} }; await require('./chat.js')({ method: 'POST', headers: {}, body: b }, res); return res.statusCode; };
  try {
    assert.equal(await hit({ NVIDIA_API_KEY: 'x', VERCEL: '1', TEAM_CODE: '가나' }), 502, '팀 비밀번호가 있어도 확인 없이 AI를 부른다');
    assert.equal(await hit({ NVIDIA_API_KEY: 'x', VERCEL: '1' }), 502, '팀 비밀번호가 없어도 키만 있으면 AI를 켠다');
    assert.equal(calls, 2);
    assert.equal(await hit({ VERCEL: '1', TEAM_CODE: '가나' }), 503, '키가 없으면 AI를 켜지 않는다');
    assert.equal(calls, 2);
  } finally { global.fetch = realFetch; for (const k of KEYS) delete process.env[k]; Object.assign(process.env, keep); }
  // 20초 안에 응답이 없으면 끊고 한 번 더 부른다. 실제로 20초를 기다리지 않도록 시간 제한 신호를 바로 끊긴 신호로 바꾼다.
  const realTimeout = AbortSignal.timeout, ms = []; let n = 0;
  AbortSignal.timeout = t => { ms.push(t); const c = new AbortController(); c.abort(new DOMException('시간 초과', 'TimeoutError')); return c.signal; };
  global.fetch = async (u, o) => { n++; o.signal.throwIfAborted(); };
  try {
    assert.equal(await hit({ NVIDIA_API_KEY: 'x' }), 502, '두 번 다 응답이 없으면 502');
    assert.equal(n, 2, '응답이 없으면 한 번만 더 부른다');
    assert.deepEqual([...new Set(ms)], [20e3], '대기 시간은 20초');
  } finally { AbortSignal.timeout = realTimeout; global.fetch = realFetch; for (const k of KEYS) delete process.env[k]; Object.assign(process.env, keep); }
  console.log('통과');
})();
