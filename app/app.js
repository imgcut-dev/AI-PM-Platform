// AI PM 플랫폼 데모. 1~4단계는 실제로 동작(채팅·CSV 분석·사람 확인 잠금·가설), 5~9단계는 app/later/steps.js 가 꽂힌다.
// 화면 구성·문구·상태는 project-docs/06-design-mockup-html/demo-core4-spec.md 기준. 모든 AI 말은 aiClient 의 가상 응답.
(function () {
  const P = PMLib;
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = n => n.toLocaleString('en-US');
  const p1 = (n, d) => P.pct(n, d).toFixed(1);
  const MAX_REQ = 500;

  // ---- 단계 등록: 1~4단계는 여기, 5~9단계는 window.PMLaterSteps (app/later/README.md) ----
  const PH_LATER = ['1차 보고', 'PRD 초안', '프로젝트 생성', '담당자 배정', '일정·시작'].map((title, i) => ({
    id: 'later' + (i + 5), title,
    render(el) { el.innerHTML = `<section><h2>${esc(title)}</h2><div class="empty"><b>이 단계는 아직 연결되지 않았습니다</b><p>app/later/steps.js 에서 가상 데이터 화면이 들어올 자리입니다.</p></div></section>`; },
    chat: { ctx: title, greet: [{ w: 'ai', t: '이 단계 화면이 아직 연결되지 않았습니다.' }] },
  }));
  const CORE = [
    { id: 'problem', title: '문제 입력', desc: '받은 요청을 적으면 AI가 질문 3개로 누가 · 무엇이 · 어떤 손해를 묻고 문제 문장으로 정리합니다. 해결책보다 문제부터 확인하는 첫 단계입니다.', chat: {
      ctx: '문제 입력 · AI와 대화', ph: '받은 요청을 그대로 적거나 답을 적으세요 (Enter 보내기, Shift+Enter 줄바꿈)',
      greet: [{ w: 'ai', t: '안녕하세요. 어떤 요청을 받으셨나요? 받은 말 그대로 적어 주세요. 제가 질문해서 문제를 한 문장으로 정리해 드립니다. 정리 내용은 제안이며 확정은 직접 하셔야 합니다.' }] } },
    { id: 'data', title: '데이터 상담', desc: '문제가 얼마나 큰지 볼 데이터를 정하고 개인정보를 뺀 CSV를 올립니다. 올린 뒤에도 개인정보 열과 값을 한 번 더 검사합니다.', chat: {
      ctx: '데이터 상담 · 문제를 바탕으로 필요한 데이터 안내', ph: '가진 데이터나 궁금한 점을 적으세요', greet: [],
      qa: { '개인정보 열은 어떻게 지우나요?': '엑셀에서 "고객명", "연락처" 열을 지우고 CSV로 저장하면 됩니다. 이름·전화번호·이메일·주소·주민등록번호가 들어 있는 열은 모두 지워 주세요.',
        '행이 몇 개 필요한가요?': '행 수는 많을수록 좋지만 100행 안팎이면 첫 분석은 가능합니다. 같은 기간의 전체 건수를 함께 알아야 비율을 볼 수 있습니다.',
        '데이터가 없으면요?': '데이터가 없으면 먼저 상담 기록을 모으는 것부터 시작해야 합니다. 이 데모에서는 [예시 데이터 쓰기]로 이어서 볼 수 있습니다.' } } },
    { id: 'analysis', title: '1차 분석', desc: 'AI가 CSV를 분류해 건수 · 비율 · 분모를 계산합니다. 사람이 표를 확인하고 고쳐야 다음 단계가 열립니다.', chat: {
      ctx: '1차 분석 · 분류별 건수', ph: '분석 결과에 대해 물어보세요',
      greet: [{ w: 'ai', t: '분류와 건수는 제 제안입니다. 틀린 분류는 표에서 직접 고치고 마지막에 [확인]을 눌러 주세요. 확인하기 전에는 다음 단계가 열리지 않습니다.' }],
      qa: { '왜 기타 분류가 있나요?': '"기타"는 정해 둔 분류 어디에도 맞지 않은 문의입니다. 비중이 크면 분류를 새로 나눌 신호이고, 작으면 지금 분류로 충분하다는 뜻입니다.',
        '분류를 합쳐도 되나요?': '네. 행의 [수정]에서 다른 분류와 합칠 수 있습니다. 합쳐도 건수 합은 그대로라 분모는 바뀌지 않습니다.',
        '어떤 데이터를 더 보면 좋나요?': '월별 추이(접수일), 지역·상품별 분포, 처리 상태를 더 보면 가설을 세우기 쉽습니다. 다음 단계에서 가설마다 필요한 추가 데이터를 적어 드립니다.' } } },
    { id: 'hyp', title: '가설·검증', desc: '분석 결과로 가설, 검증 방법, 판정 기준을 제안합니다. 사람이 가설을 채택 · 수정 · 제외하고 검증 계획을 저장합니다.', chat: {
      ctx: '가설·검증 · 가설 4개, 검증 방법 비교', ph: '가설이나 검증 방법에 대해 물어보세요',
      greet: [{ w: 'ai', t: '확인한 분석 결과에서 가설 4개를 만들었습니다. 가설마다 검증 방법을 비교하고 필요한 추가 데이터와 판정 기준을 적었습니다. 채택·수정·제외는 직접 정해 주세요.', act: 'hyp' }],
      qa: { 'H-3은 왜 근거가 약한가요?': 'H-3은 요청이 가정한 원인(전제)이라서 분석 결과만으로는 맞는지 알 수 없습니다. 요청과 관련된 문의가 전체의 일부라 월별 추이와 인터뷰로 먼저 확인하길 제안합니다.',
        '검증 방법을 더 쉽게 하려면?': '추가 데이터가 필요 없는 방법(문의 100건 읽기)부터 시작하세요. 결과가 애매하면 그때 CSV를 더 받아 확인합니다.',
        '판정 기준을 바꿔도 되나요?': '네. 숫자는 AI 제안이라 가상 값입니다. 가설 카드의 [수정]에서 팀 기준으로 바꿔 주세요.' } } },
  ];
  const later = () => (window.PMLaterSteps && window.PMLaterSteps.length ? window.PMLaterSteps : PH_LATER);
  const defs = () => [...CORE, ...later()];
  const cur = () => defs()[S.step - 1];

  const QS = ['질문 1/3. 이 요청 때문에 불편한 사람은 누구인가요?', '질문 2/3. 그 고객에게 어떤 일이 생기나요?', '질문 3/3. 그 일로 누가 어떤 손해를 보나요?'];
  const DONE_MSG = '문제 문장을 정리했습니다. 왼쪽을 확인하고 틀린 칸은 직접 고쳐 주세요. 맞으면 [적용]을 눌러 확정한 뒤 아래 [다음: 데이터 상담]으로 넘어가세요.';
  const EX_REQ = ['로그인 수단을 늘려 달라는 요청을 받았어요', '상담 예약 기능을 만들어 달라고 해요'];
  // 질문(누가/무엇이/어떤 손해)마다 다른 추천 답. 눌러도 문제 문장이 말이 되도록 칸에 그대로 들어갈 모양으로 씀
  const ANS_CHIPS = [['상담 시간을 바꾸려는 방문 판매 고객', '잘 모르겠어요'], ['상담 시간을 바꾸려면 여러 번 전화해야 한다', '잘 모르겠어요'], ['재문의가 늘고 일부 고객이 상담을 포기한다', '잘 모르겠어요']];
  const GENERIC = '지금은 가상 응답이라 질문에 맞춰 답하지는 못합니다. 아래 추천 질문을 눌러 보세요.';
  const ERR_AI = 'AI가 응답하지 못했습니다. 직접 입력하거나 다시 요청해 주세요.';
  const FILE_ERR = {
    ext: 'CSV 파일(.csv, 5MB 이하)만 올릴 수 있습니다. 엑셀 파일은 "CSV로 저장" 후 다시 올려 주세요.',
    size: 'CSV 파일(.csv, 5MB 이하)만 올릴 수 있습니다. 엑셀 파일은 "CSV로 저장" 후 다시 올려 주세요.',
    cols: '열이 2개 이상 필요합니다. 첫 줄에 열 이름이 있는지 확인해 주세요.',
    empty: '데이터 행이 없습니다. 1행 이상 있는 파일을 올려 주세요.',
    enc: '글자를 읽지 못했습니다. UTF-8 CSV로 다시 저장해 주세요.',
  };

  const blank = () => ({
    step: 1, chat: {}, lstate: {},
    // 1 문제 입력
    req: '', sig: { type: '', who: '', from: '', got: '2026-12-14', due: '', size: '', files: [] }, f: ['', '', ''], qi: 0, writing: false, s1err: null, applied: false, closed: false, sv: 0, editF: false, sentence: '',
    // 2 데이터 상담
    piiAck: false, src: 'file', url: '', urlErr: '', up: null, guide: [false, false], dataHave: '',
    // 3 1차 분석
    a: null, edit: null, assign: null,
    // 4 가설·검증
    h: null, hs: 0, hEdit: null, saved: false,
  });
  let S = blank();
  const say = (id, m) => { (S.chat[id] = S.chat[id] || []).push({ w: 'ai', ...m }); };
  const me = (id, t) => { (S.chat[id] = S.chat[id] || []).push({ w: 'me', t }); };
  const ensureChat = d => { if (!S.chat[d.id]) S.chat[d.id] = (d.chat.greet || []).map(m => ({ ...m })); return S.chat[d.id]; };

  // ---- 단계 잠금: 앞 단계를 고치면 뒤 단계가 다시 잠긴다 ----
  const den = () => S.a.total - S.a.uncls.count;
  const sum = () => S.a.items.reduce((a, i) => a + i.count, 0);
  // 신호 카드(방법론 1. 신호 수집): 원문 · 유형 · 요청자 · 받은 경로 · 받은 날짜 · 기대 기한 · 근거 자료
  const SIG_TYPES = [['지시', '상위 조직·경영진 지시'], ['데이터 이상', '지표가 평소와 다름'], ['VOC', '고객 문의·불만'], ['아이디어', '내부 제안'], ['계약·RFP', '고객사 요구'], ['법규', '정책·법령 변경'], ['장애', '서비스가 멈춤']];
  const SIG_FROM = ['메신저', '메일', '회의', '대시보드', '문의 내역', '기타'];
  const sigCard = () => { const g = S.sig, inp = (k, lab, ph, type = 'text') => `<label class="t">${lab}<input class="fld" type="${type}" data-sg="${k}" value="${esc(g[k])}" ${ph ? `placeholder="${ph}"` : ''}></label>`;
    return `<div class="card"><div class="row"><h3>신호 카드</h3><span class="sub small">무엇이, 누구로부터, 언제 들어왔는지 남깁니다. 나중에 "처음 요청이 무엇이었나"를 되짚는 기준입니다</span><span class="sp"></span>${g.type && g.who ? chip('기록됨', 'ok') : chip('작성 중', 'warn')}</div>
      <div><div class="t">신호 유형 <span class="req">*</span></div><div class="sig-ty">${SIG_TYPES.map(([t, d]) => `<button type="button" class="sig-t ${g.type === t ? 'on' : ''}" aria-pressed="${g.type === t}" data-act="sgType" data-v="${t}"><b>${t}</b><span class="sub small">${d}</span></button>`).join('')}</div></div>
      ${g.type === '장애' ? '<div class="banner bad"><div><b>지금 서비스가 멈춘 장애라면 이 흐름보다 긴급 대응이 먼저입니다.</b><br>장애 대응 담당에게 바로 알리고, 정리는 복구 뒤에 이어서 합니다.</div></div>' : ''}
      <div class="sig-g">${inp('who', '요청자 <span class="req">*</span>', '이름 · 부서 (예: 김OO 팀장 · 방문판매 운영팀)')}
        <label class="t">받은 경로<select class="fld" data-sg="from"><option value="">선택하세요</option>${SIG_FROM.map(f => `<option ${g.from === f ? 'selected' : ''}>${f}</option>`).join('')}</select></label>
        ${inp('got', '받은 날짜', '', 'date')}${inp('due', '기대 기한 <span class="sub small">요청자가 원한 날짜</span>', '', 'date')}</div>
      ${inp('size', '알고 있는 규모 <span class="sub small">선택 · 숫자는 2단계에서 데이터로 확인합니다</span>', '예) 하루 문의 40건쯤, 지난달부터 늘었다고 들음')}
      <div><div class="t">근거 자료 <span class="sub small">지시 메시지 · 대시보드 캡처 · 문의 내역 · 계약서 (데모에서는 파일 이름만 남깁니다)</span></div>
        <div class="row" style="flex-wrap:wrap;gap:6px">${g.files.map((f, i) => `<span class="chip">${esc(f)} <button type="button" class="sig-x" data-act="sgDel" data-v="${i}" aria-label="${esc(f)} 빼기">✕</button></span>`).join('')}<label class="btn s">파일 추가<input type="file" multiple hidden data-sg="files"></label></div></div></div>`;
  };
  const filled = () => S.req.trim() && S.f.every(x => x.trim());
  const gate = i => i === 1 ? S.applied : i === 2 ? !!(S.up && S.up.state === 'pass') : i === 3 ? !!(S.a && S.a.confirmed) : i === 4 ? S.saved : true;
  const canEnter = n => { for (let i = 1; i < n; i++) if (!gate(i)) return false; return true; };
  // 1단계(문제 문장)를 고치면: 분석 확인·가설·검증 계획 저장을 모두 다시 받아야 한다
  const invalidateProblem = () => { S.applied = false; S.sentence = ''; if (S.a) S.a.confirmed = false; S.h = null; S.saved = false; };
  // 분석표를 고치면: 가설·검증 계획 저장을 다시 받아야 한다
  const changed = () => { S.a.confirmed = false; S.h = null; S.saved = false; };
  const resetDown = () => { S.a = null; S.h = null; S.saved = false; S.edit = null; S.assign = null; S.hs = 0; S.hEdit = null; };

  function go(n) {
    if (n < 1 || n > defs().length || !canEnter(n)) return;
    S.step = n; track.step(n); ensureChat(cur());
    if (n === 2 && !S.chat.data.length) say('data', { t: `확정한 문제는 "${S.sentence}"입니다. 이게 얼마나 큰 문제인지 보려면 숫자가 필요합니다. 지금 가진 데이터가 있나요?` });
    if (n === 3 && !S.a) { track.ai(); startAnalysis(); }
    if (n === 4 && !S.h) { track.ai(); startHyps(0); }
    render(); $('#ct').scrollTop = 0;
    window.dispatchEvent(new CustomEvent('pm:step', { detail: n })); // 앞단(shell.js)이 브라우저 기록에 남겨 [뒤로]로 돌아올 수 있게
  }

  // ---- 채팅 (모든 단계 공통, 대본만 단계마다 다름) ----
  function canned(text) {
    const d = cur(), qa = d.chat.qa || {};
    if (qa[text]) return qa[text];
    if (d.id === 'analysis' && /^왜 기타가/.test(text)) return qa['왜 기타 분류가 있나요?'];
    return null;
  }
  function chips() {
    const d = cur();
    if (d.id === 'problem') return S.qi === 0 && !S.req ? EX_REQ : S.qi >= 4 ? [] : (ANS_CHIPS[S.qi - 1] || []);
    let ks = Object.keys(d.chat.qa || {});
    if (d.id === 'analysis' && S.a && S.a.items) { const o = S.a.items.find(i => i.label === '기타'); if (o) ks[0] = `왜 기타가 ${p1(o.count, den())}%인가요?`; }
    return ks;
  }
  async function sendChat(raw) {
    const text = raw.trim(); if (!text) return; track.ai();
    const d = cur(); ensureChat(d); me(d.id, text);
    const isQ = /[?？]$/.test(text) || canned(text);
    if (d.id === 'problem' && !S.writing && S.qi < 4 && !isQ) {
      if (text === '잘 모르겠어요' && S.qi >= 1) { say('problem', { t: ['예를 들어 "방문 판매 상담을 받는 고객"처럼 사람(또는 팀)을 적어 주세요.', '예를 들어 "원하는 시간에 상담을 잡지 못하고 여러 번 전화한다"처럼 겪는 일을 적어 주세요.', '예를 들어 "상담이 끊기고 CS가 재문의를 받느라 시간이 늘어난다"처럼 손해를 적어 주세요.'][S.qi - 1] }); return render(); }
      return answer(text);
    }
    if (d.id === 'data' && !isQ) { S.dataHave = text; say('data', { t: '좋습니다. 왼쪽 체크리스트 3가지를 준비해 주세요. 특히 같은 기간 방문 판매 건수가 있어야 "많은지 적은지"를 비율로 볼 수 있습니다. 이름·전화번호 열은 지우고 CSV로 저장해 주세요.' }); return render(); }
    say(d.id, { t: canned(text) || (d.chat.fallback || GENERIC) });
    render();
  }
  async function answer(text) { // 1단계: 채팅 답이 요청·문제 문장 세 칸을 채움 (확정은 사람이 [적용])
    const k = S.qi; S.writing = true; S.s1err = null; render();
    try {
      const r = await aiClient('chat', { answer: text });
      if (k === 0) S.req = r.field.slice(0, MAX_REQ); else S.f[k - 1] = r.field;
      S.qi = k + 1; S.closed = false; invalidateProblem();
      say('problem', k < 3 ? { t: QS[k] } : { t: DONE_MSG, act: 'sent' });
    } catch (e) { S.s1err = { text }; say('problem', { t: ERR_AI, act: 'retry' }); }
    S.writing = false; render();
  }
  const sentenceText = () => aiClient.compose(S.f[0].trim(), S.f[1].trim(), S.f[2].trim());
  const proposal = () => (S.sv % 2 ? `[누가] ${S.f[0].trim()} / [현상] ${S.f[1].trim()} / [손해] ${S.f[2].trim()}` : sentenceText());

  // ---- 2단계: 파일 ----
  const fileInput = document.createElement('input');
  fileInput.type = 'file'; fileInput.accept = '.csv,text/csv'; fileInput.hidden = true; document.body.appendChild(fileInput);
  let fileTarget = null; // null = 2단계 업로드, 숫자 = 4단계 가설의 추가 데이터
  fileInput.onchange = () => { const f = fileInput.files[0]; fileInput.value = ''; if (f && !S.piiAck) { S.pickMsg = true; render(); return; } if (f) f.arrayBuffer().then(b => (fileTarget == null ? inspect(f.name, f.size, b, false) : inspectExtra(fileTarget, f.name, f.size, b))); };

  // 파일 조건 + 개인정보 검사(두 곳 공통). 결과: { state:'pass'|'pii'|'error', ... }. 파일은 저장하지 않고 앞 3행 미리보기만 남김
  function check(name, size, buf, sample) {
    const res = P.checkFile(name, size, buf);
    if (res.code) return { state: 'error', name, code: res.code };
    const pii = P.detectPII(res.headers, res.rows);
    const meta = { name, nrows: res.rows.length, ncols: res.headers.length, sample, headers: res.headers, preview: res.rows.slice(0, 3) };
    return pii.length ? { state: 'pii', ...meta, piiCols: pii } : { state: 'pass', ...meta, rows: res.rows };
  }
  async function inspect(name, size, buf, sample, shown) { // shown: 드라이브·URL·이미지에서 가져온 표의 표시 이름(내용은 CSV로 읽음)
    if (!S.piiAck) return;
    resetDown(); S.up = { state: 'checking', name: shown || name, progress: 10 }; render();
    const r = check(name, size, buf, sample); if (shown) r.name = shown;
    for (const pr of [35, 60, 85, 100]) { await new Promise(res => setTimeout(res, 150)); if (S.up) { S.up.progress = pr; const b = $('.prog>i'); if (b) b.style.width = pr + '%'; } }
    if (!S.piiAck || !S.up || S.up.state !== 'checking') return;
    S.up = r; if (r.state === 'pass') track('csv_upload', { sample: !!sample });
    const names = r.piiCols ? r.piiCols.map(c => `"${c.name}"`).join(', ') : '';
    say('data', { t: r.state === 'pass' ? `확인했습니다. ${fmt(r.nrows)}행이고 개인정보로 보이는 열이 없습니다. 다만 검사는 완벽하지 않으니, 파일에 숨은 개인정보가 없는지 한 번 더 봐 주세요. 이상 없으면 [다음]으로 분석을 시작합니다.`
      : r.state === 'pii' ? `${names} 열이 보여 올리지 않았습니다. 엑셀에서 해당 열을 지우고 CSV로 다시 저장해 올려 주세요. 파일은 저장하지 않았습니다.`
      : '파일을 읽지 못했습니다. .csv 형식인지, 5MB 이하인지 확인해 주세요. 엑셀은 "다른 이름으로 저장 → CSV UTF-8"로 저장하면 됩니다.' });
    render();
  }
  const useSample = key => { const t = new TextEncoder().encode(window.SAMPLES[key]); return inspect(key, t.length, t.buffer, true); };
  async function inspectExtra(i, name, size, buf) { const x = S.h.items[i]; x.upload = check(name, size, buf, false); delete x.upload.rows; render(); }

  // ---- 3단계: 분석 ----
  let timer = null;
  async function startAnalysis(manualCol) {
    clearInterval(timer);
    const mine = S.a = { status: 'running', stage: 0 }; S.edit = null; S.assign = null;
    timer = setInterval(() => { if (S.a === mine && mine.stage < 3) { mine.stage++; if (S.step === 3) render(); } }, 450);
    const up = S.up;
    try {
      let r;
      if (manualCol != null) { // 직접 분류하기: 사람이 고른 열을 그대로 집계(AI 없음)
        const items = P.aggregate(up.rows, manualCol).filter(i => i.label !== '(빈 값)');
        const blank = up.rows.filter(x => !(x[manualCol] || '').trim()).length;
        r = { total: up.rows.length, items, uncls: { count: blank, rep: blank ? '값이 비어 있음' : '–' } };
      } else r = await aiClient('analysis', { headers: up.headers, rows: up.rows });
      if (S.a !== mine) return;
      S.a = { status: 'ready', total: r.total, items: r.items.map((i, k) => ({ ...i, id: k, edited: false })), uncls: r.uncls, confirmed: false, ever: false };
    } catch (e) { if (S.a === mine) S.a = { status: 'error' }; }
    clearInterval(timer); if (S.step === 3) render();
  }
  function saveEdit() {
    const e = S.edit, it = S.a.items.find(i => i.id === e.id), name = e.name.trim(), n = Number(e.count);
    if (!name || e.count === '' || !Number.isInteger(n) || n < 0) return;
    const tgt = e.merge !== '' ? S.a.items.find(i => i.id === +e.merge) : null;
    if (tgt) { tgt.count += n; tgt.edited = true; S.a.items = S.a.items.filter(i => i !== it); } else { it.label = name; it.count = n; it.edited = true; }
    S.edit = null; changed(); render();
  }
  function assignUncls() { // 분류 못 한 건을 분류에 넣으면 분모가 늘고 비율이 다시 계산된다
    const tgt = S.a.items.find(i => i.id === +S.assign.to); if (!tgt) return;
    tgt.count += S.a.uncls.count; tgt.edited = true; S.a.uncls = { count: 0, rep: '–' };
    S.assign = null; changed(); render();
  }
  const v3 = () => !S.a || S.a.status === 'running' ? 'running' : S.a.status === 'error' ? 'error' : (S.edit || S.assign) ? 'edit' : S.a.confirmed ? 'confirmed' : S.a.ever ? 'reconfirm' : 'result';

  // ---- 4단계: 가설 ----
  async function startHyps(v) {
    const mine = S.h = { status: 'running', v }, a = S.a;
    try {
      const r = await aiClient('hypotheses', { items: a.items.map(i => ({ ...i })), den: den(), request: S.req }, v);
      if (S.h !== mine) return;
      S.h = { status: 'ready', v, items: r.items.map((x, k) => ({ ...x, id: 'H-' + (k + 1), sel: Math.max(0, x.methods.findIndex(m => m.rec)), adopted: false, excluded: false })) };
      S.hs = 0; S.hEdit = null;
    } catch (e) { if (S.h === mine) S.h = { status: 'error', v }; }
    if (S.step === 4) render();
  }
  const adopted = () => (S.h && S.h.items ? S.h.items.filter(x => x.adopted) : []);
  const pub = x => ({ id: x.id, title: x.title, evidence: x.evidence, weak: !!x.weak, method: (x.methods[x.sel] || {}).name || x.method || '', rule: x.rules.yes, rules: { ...x.rules }, extra: x.extraData.join(', '), extraData: [...x.extraData], methods: x.methods.map(m => ({ ...m })) });

  // ---- 화면 ----
  const chip = (t, c = '') => `<span class="chip ${c}">${t}</span>`;
  const aiChip = chip('가상 응답', 'ai');
  const aiBox = (t, extra = '') => `<div class="ai"><span class="ic">AI</span><div>${aiChip}<p>${t}</p>${extra}</div></div>`;
  const skel = w => `<div class="skel" style="width:${w}%"></div>`;
  const dots = '<span class="dots"></span>';
  const chk = (id, on, html, cls = '') => `<div class="chk ${cls} ${on ? 'on' : ''}" tabindex="0" role="checkbox" aria-checked="${!!on}" data-act="${id}"><i>✓</i><div>${html}</div></div>`;
  const acts = (...b) => `<div class="act">${b.map(([a, l, x = '']) => `<button class="btn s" type="button" data-act="${a}" ${x}>${l}</button>`).join('')}</div>`;

  function view1() {
    const v = S.applied ? 'done' : S.s1err ? 'error' : S.writing ? 'writing' : S.qi === 0 && !S.req ? 'empty' : 'asking';
    const ok = filled();
    const fld = (key, label, val, ph, rows) => `<div><label class="t" for="${key}">${label}</label>${S.editF
      ? `<textarea class="fld" id="${key}" data-f="${key}" rows="${rows}" ${key === 'req' ? `maxlength="${MAX_REQ}"` : ''}>${esc(val)}</textarea>`
      : `<div class="fld ${val ? '' : 'ph'}">${val ? esc(val) : ph}</div>`}</div>`;
    return `<section>
      <div class="row"><h2>문제 입력</h2><span class="sp"></span><span class="sub small">대화로 정리한 내용이 이곳에 모입니다</span></div>
      <div class="card"><div class="row"><h3>받은 요청</h3><span class="sp"></span>${S.req ? chip('대화에서 가져옴', 'go') : ''}</div>
        ${S.editF ? `<textarea class="fld" id="req" data-f="req" rows="3" maxlength="${MAX_REQ}">${esc(S.req)}</textarea>` : `<div class="fld ${S.req ? '' : 'ph'}">${S.req ? esc(S.req) : '아직 없습니다. 오른쪽 대화에 받은 요청을 적어 주세요.'}</div>`}
        <div class="small sub" style="text-align:right"><span id="cnt">${S.req.length}/${MAX_REQ}자</span></div></div>
      ${sigCard()}
      <div class="card"><div class="row"><h3>문제 문장</h3><span class="sub small">${v === 'done' ? '확정되었습니다' : '세 칸이 모두 채워져야 확정할 수 있습니다'}</span><span class="sp"></span>${v === 'done' ? chip('정리됨', 'ok') : chip('작성 중', 'warn')}</div>
        <div class="three">${fld('f0', '누가', S.f[0], '대화 후 채워집니다', 3)}${fld('f1', '무엇이(어떤 일이 생기나)', S.f[1], '대화 후 채워집니다', 3)}${fld('f2', '어떤 손해', S.f[2], '대화 후 채워집니다', 3)}</div>
        ${ok && v !== 'done' ? aiBox(`<b>정리된 문제 문장 (제안)</b><br>${esc(proposal())}`, S.closed ? '' : acts(['applyS', '적용'], ['reS', '다시 요청'], ['closeS', '닫기'])) : ''}
        ${v === 'done' ? aiBox(`<b>정리된 문제 문장</b><br>${esc(S.sentence)}`) : ''}
        ${v === 'writing' ? aiBox(`답을 쓰는 중입니다${dots}`) : ''}
        ${v !== 'empty' ? `<div class="row"><span class="sp"></span><button class="btn" type="button" data-act="editF">${S.editF ? '고치기 끝' : v === 'error' ? '칸 직접 쓰기' : '칸 직접 고치기'}</button></div>` : ''}</div>
      ${v === 'empty' ? '<div class="empty"><b>아직 문제 문장이 없습니다</b><p>AI와 대화하면 "누가·무엇이·어떤 손해"로 정리됩니다. 받은 요청을 그대로 적어 보세요.</p></div>' : ''}
      ${v === 'error' ? `<div class="banner bad"><div><b>AI가 응답하지 못했습니다.</b><br>직접 입력하거나 다시 요청해 주세요. 지금까지 정리한 내용은 그대로 있습니다.</div><span class="sp"></span><button class="btn s" type="button" data-act="retry">다시 시도</button><button class="btn s" type="button" data-act="editF">칸 직접 쓰기</button></div>` : ''}
    </section>`;
  }

  function view2() {
    const u = S.up, st = u ? u.state : S.piiAck ? 'ready' : 'empty';
    const done = [u && u.state === 'pass', S.guide[0], S.guide[1]], n = done.filter(Boolean).length;
    const pc = u && u.piiCols ? u.piiCols.map(c => c.col) : [];
    const names = u && u.piiCols ? u.piiCols.map(c => `${esc(c.name)}(${esc(c.reasons.map(r => r.startsWith('열') ? '열 이름' : r.replace(/^값 \d+건이 /, '').replace(/ 형식입니다$/, '') + ' 모양').join('·'))})`).join(', ') : '';
    return `<section>
      <div class="row"><h2>데이터 상담</h2><span class="sp"></span><span class="sub small">문제: ${esc(S.sentence.length > 40 ? S.sentence.slice(0, 40) + '…' : S.sentence)}</span></div>
      ${st === 'pii' ? `<div class="banner bad"><div><b>개인정보로 보이는 열이 있어 올리지 않았습니다.</b><br>의심 열: ${names}. 해당 열을 지운 파일을 다시 올려 주세요. 파일은 저장하지 않았습니다.</div></div>` : ''}
      ${st === 'error' ? `<div class="banner bad"><div><b>파일을 읽지 못했습니다.</b><br>${FILE_ERR[u.code]}</div><span class="sp"></span><button class="btn s" type="button" data-act="pick">다시 올리기</button></div>` : ''}
      <div class="card"><div class="row"><h3>대화로 정한 데이터 체크리스트</h3><span class="sp"></span>${chip(`${n} / 3 완료`, n ? 'go' : '')}</div>
        ${chk('noop', done[0], `<b>상담(CS) 기록 CSV</b> ${chip('필수', 'bad')} <span class="sub small">열 예: 접수일·지역·문의유형·내용·처리상태. 이름·전화는 빼기</span>`)}
        ${chk('guide0', done[1], `<b>같은 기간 방문 판매 건수</b> ${chip('필수', 'bad')} <span class="sub small">비율의 분모가 됩니다${S.dataHave ? ` · 말씀하신 "${esc(S.dataHave.slice(0, 30))}"` : ''}</span>`)}
        ${chk('guide1', done[2], `<b>기존 분류 기준</b> ${chip('선택')} <span class="sub small">없으면 AI가 새로 나눕니다</span>`)}</div>
      <div class="card"><h3>데이터 올리기</h3>
        ${chk('pii', S.piiAck, '<b>이 파일에는 이름·전화번호·주소 등 개인정보가 없습니다.</b><div class="sub small">확인해야 파일을 고를 수 있습니다. 올린 뒤에도 열 이름과 값을 한 번 더 검사합니다.</div>')}
        ${S.pickMsg ? '<div class="err-t">먼저 위 "개인정보가 없습니다" 확인을 체크해 주세요. 체크해야 파일을 고를 수 있습니다.</div>' : ''}
        ${st === 'empty' ? '<div class="empty"><b>올린 파일이 없습니다</b><p>위 개인정보 확인을 체크하면 내 PC 파일 · 드라이브 · URL · 캡처 이미지 중에서 골라 올릴 수 있습니다.</p><button class="btn p" type="button" aria-disabled="true">데이터 올리기</button><span class="small sub">개인정보 확인이 필요합니다</span></div>' : ''}
        ${st === 'ready' || st === 'error' ? srcPicker() : ''}
        ${st === 'checking' ? `<div style="display:flex;flex-direction:column;gap:8px"><div class="row"><b>${esc(u.name)}</b><span class="sub small">검사 중입니다${dots}</span></div><div class="prog"><i style="width:${u.progress}%"></i></div><div class="sub small">열 이름과 값을 확인하고 있습니다 (파일은 저장하지 않습니다)</div></div>` : ''}
        ${st === 'pass' || st === 'pii' ? `<div style="display:flex;flex-direction:column;gap:8px;min-width:0">
          <div class="row"><b>${esc(u.name)}</b>${chip(`${fmt(u.nrows)}행 · ${u.ncols}열`)}<span class="sp"></span>${st === 'pass' ? chip('개인정보 열 없음', 'ok') : chip(`의심 열 ${u.piiCols.length}개`, 'bad')}</div>
          ${previewTable(u)}
          <div class="sub small">앞 3행만 보여 줍니다. ${pc.length ? '<span class="err-t">의심 열의 값은 가려서 표시합니다.</span>' : ''}</div>
          ${st === 'pass' ? '<div class="sub small">열 이름과 값 모양(이메일·전화·주민번호)으로 검사했습니다. 완벽하지 않으니 위 체크를 직접 한 번 더 확인해 주세요.</div>' : '<div class="row"><button class="btn" type="button" data-act="pick">다른 파일 올리기</button></div>'}</div>` : ''}
      </div></section>`;
  }
  // 데이터 가져오는 곳: 내 PC 파일 · 드라이브 · URL · 캡처 이미지. 드라이브·URL·이미지는 데모라 예시 데이터로 대신 읽는다(가상)
  const SRC = [['file', '내 PC 파일'], ['drive', '드라이브'], ['url', 'URL'], ['image', '캡처 이미지']];
  const DRIVE = [['방문판매_CS기록_2026-11.csv', 'Google Drive · 공유 드라이브 › 운영팀', '어제 수정'], ['CS_문의내역_11월.xlsx', 'OneDrive · 방문판매 운영', '3일 전 수정'], ['상담예약_변경요청_집계', 'Google Sheets · 내 드라이브', '지난주 수정']];
  const srcPicker = () => { const t = S.src;
    const body = t === 'file' ? `<div class="drop" id="drop"><b>CSV 파일을 끌어 놓거나 고르세요</b><p>.csv · 5MB 이하 · 첫 줄은 열 이름 · 열 2개 이상</p>
          <div class="row"><button class="btn p" type="button" data-act="pick">CSV 파일 고르기</button><button class="btn" type="button" data-act="sample">예시 데이터 쓰기 ${chip('가상 예시')}</button></div>
          <div class="row small sub">시험용: <button class="btn s" type="button" data-act="samplePii">개인정보 경고 예시</button></div></div>`
      : t === 'drive' ? `<div class="src-b"><div class="row"><b>연결된 드라이브에서 고르기</b>${chip('가상 연결')}<span class="sp"></span><span class="sub small">Google Drive · OneDrive</span></div>
          ${DRIVE.map(([n, w, d], i) => `<div class="src-f"><span class="src-ic" aria-hidden="true">▤</span><div><b>${esc(n)}</b><div class="sub small">${w} · ${d}</div></div><span class="sp"></span><button class="btn s" type="button" data-act="srcDrive" data-v="${i}">가져오기</button></div>`).join('')}
          <div class="sub small">시트 파일은 첫 번째 시트를 표로 읽습니다. 데모에서는 예시 데이터로 대신 읽습니다.</div></div>`
      : t === 'url' ? `<div class="src-b"><b>공유 링크나 다운로드 URL을 붙여 넣으세요</b>
          <div class="row"><input class="fld" id="srcUrl" data-u="1" placeholder="https://docs.google.com/spreadsheets/… 또는 https://…/data.csv" value="${esc(S.url)}" style="flex:1"><button class="btn p" type="button" data-act="srcUrl">불러오기</button></div>
          ${S.urlErr ? `<div class="err-t small">${S.urlErr}</div>` : ''}
          <div class="sub small">Google Sheets · CSV 다운로드 링크 · 대시보드 내보내기 링크. "링크가 있는 사람 보기" 권한이 필요합니다. 데모에서는 예시 데이터로 대신 읽습니다.</div></div>`
      : `<div class="src-b"><b>대시보드나 표를 캡처한 이미지를 올리세요</b>
          <div class="row"><label class="btn p">이미지 고르기<input type="file" accept="image/*" hidden data-img="1"></label><span class="sub small">PNG · JPG · 5MB 이하 · 붙여넣기(Ctrl+V)는 실제 제품에서 지원</span></div>
          <div class="sub small">이미지 속 표를 읽어 행과 열로 바꿉니다(가상). 읽은 숫자는 원본과 한 번 더 맞춰 보세요. 개인정보가 보이는 화면은 가린 뒤 캡처해 주세요.</div></div>`;
    return `<div class="src-tabs" role="tablist">${SRC.map(([k, l]) => `<button type="button" role="tab" class="${t === k ? 'on' : ''}" aria-selected="${t === k}" data-act="srcTab" data-v="${k}">${l}</button>`).join('')}</div>${body}`;
  };
  const useSampleAs = name => { const t = new TextEncoder().encode(window.SAMPLES['sample-visit-sales-cs.csv']); return inspect('sample-visit-sales-cs.csv', t.length, t.buffer, true, name); };
  function previewTable(u) {
    const pc = u.piiCols ? u.piiCols.map(c => c.col) : [];
    return `<div style="overflow-x:auto"><table class="tbl nw"><thead><tr>${u.headers.map((h, i) => `<th ${pc.includes(i) ? 'class="bad-h"' : ''}>${esc(h)}${pc.includes(i) ? ' ⚠' : ''}</th>`).join('')}</tr></thead>
      <tbody>${u.preview.map(r => `<tr>${u.headers.map((_, i) => `<td>${pc.includes(i) ? '●●●' : esc(r[i])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  }

  function view3() {
    const v = v3(), A = S.a;
    const head = `<div class="row"><h2>AI 1차 분석</h2>${aiChip}${chip(S.up.sample ? '샘플 데이터' : esc(S.up.name))}<span class="sp"></span><span class="gate">G1 데이터 확인</span></div>`;
    if (v === 'running') {
      const row = (t, k) => { const d = A.stage > k, c = A.stage === k; return `<div class="row"><span style="width:120px">${t}</span><div class="prog ${d ? 'done' : ''} sp"><i style="width:${d ? 100 : c ? 60 : 0}%"></i></div>${d ? chip('끝', 'ok') : c ? chip('진행 중', 'go') : chip('대기')}</div>`; };
      return `<section>${head}<div class="card"><b>분석 중입니다${dots}</b>${row('① 파일 읽기', 0)}${row('② 열 확인', 1)}${row('③ 문의 분류', 2)}${row('④ 건수·비율 계산', 3)}
        <div class="sub small">보통 10~20초 걸립니다. 이 화면을 떠나도 분석은 계속됩니다.</div>${skel(90)}${skel(70)}</div></section>`;
    }
    if (v === 'error') {
      const cols = S.up.headers.map((h, i) => `<option value="${i}">${esc(h)}</option>`).join('');
      return `<section>${head}<div class="banner bad"><div><b>분석하지 못했습니다.</b><br>AI 응답이 끊겼습니다. 이전 데이터는 그대로 있습니다. 다시 시도하거나 직접 분류해 주세요.</div><span class="sp"></span><button class="btn s" type="button" data-act="retryA">다시 시도</button></div>
        <div class="card"><h3>직접 분류하기</h3><div class="sub small">이미 분류가 들어 있는 열을 고르면 그 값을 그대로 세어 줍니다. (AI를 쓰지 않습니다)</div>
        <div class="row"><select class="fld" id="manualCol" style="width:200px" aria-label="분류 열">${cols}</select><button class="btn s" type="button" data-act="manual">이 열로 집계</button></div></div></section>`;
    }
    const D = den(), T = sum(), mism = T !== D, ed = S.edit, as = S.assign;
    const top = A.items.reduce((a, b) => (b.count > a.count && b.label !== '기타' ? b : a), A.items[0]);
    const rel = aiClient.relatedLabel(A.items, S.req);
    const note = `${rel ? `요청과 관련된 "${esc(rel.label)}"은 ${p1(rel.count, D)}%이고, ` : '요청과 관련된 분류는 찾지 못했습니다. '}가장 많은 문의는 "${esc(top.label)}"(${p1(top.count, D)}%)입니다. 오른쪽 대화에서 더 물어볼 수 있습니다.`;
    const rows = A.items.map(it => {
      if (ed && ed.id === it.id) {
        const others = A.items.filter(o => o !== it).map(o => `<option value="${o.id}" ${String(ed.merge) === String(o.id) ? 'selected' : ''}>${esc(o.label)}</option>`).join('');
        const bad = !ed.name.trim() || ed.count === '' || !Number.isInteger(Number(ed.count)) || Number(ed.count) < 0;
        return `<tr style="outline:2px solid var(--brand)"><td colspan="6" style="background:var(--b50)"><div class="row" style="flex-wrap:wrap"><span class="small"><b>${esc(it.label)}</b> 수정 중</span>
          <input class="fld" data-e="name" aria-label="분류 이름" style="width:170px;padding:2px 10px;min-height:26px" value="${esc(ed.name)}">
          <span class="small">건수</span><input class="fld mono" data-e="count" aria-label="건수" inputmode="numeric" style="width:70px;padding:2px 10px;min-height:26px" value="${esc(ed.count)}">
          <span class="small">합치기</span><select class="fld" data-e="merge" aria-label="다른 분류와 합치기" style="width:150px;padding:2px 10px;min-height:26px"><option value="">합치지 않음</option>${others}</select>
          <span class="sp"></span><button class="btn s" type="button" data-act="editCancel">취소</button><button class="btn s" type="button" data-act="editSave" ${bad ? 'aria-disabled="true"' : ''}>저장</button></div>
          <div class="sub small" style="margin-top:4px">이름을 바꾸거나 다른 분류와 합칠 수 있습니다. 건수를 바꾸면 비율이 다시 계산됩니다.</div></td></tr>`;
      }
      const state = A.confirmed ? chip('확인됨', 'ok') : it.edited ? chip('수정함', 'warn') : '';
      return `<tr><td><b>${esc(it.label)}</b>${rel === it ? ' ' + chip('요청과 관련', 'go') : ''}</td><td class="n mono">${fmt(it.count)}</td><td class="n mono">${p1(it.count, D)}%</td><td><div class="prog"><i style="width:${Math.min(100, P.pct(it.count, D))}%"></i></div></td><td class="sub">${esc(it.rep)}</td>
        <td style="white-space:nowrap">${state} <button class="btn s" type="button" data-act="editRow" data-id="${it.id}">수정</button></td></tr>`;
    }).join('');
    const unc = as ? `<tr style="outline:2px solid var(--brand)"><td colspan="6" style="background:var(--b50)"><div class="row"><span class="small">분류 못 함 ${fmt(A.uncls.count)}건을 넣을 분류</span>
        <select class="fld" data-a="to" aria-label="넣을 분류" style="width:200px;padding:2px 10px;min-height:26px"><option value="">선택하세요</option>${A.items.map(o => `<option value="${o.id}">${esc(o.label)}</option>`).join('')}</select>
        <span class="sp"></span><button class="btn s" type="button" data-act="assignCancel">취소</button><button class="btn s" type="button" data-act="assignSave" ${as.to === '' ? 'aria-disabled="true"' : ''}>지정</button></div></td></tr>`
      : `<tr style="background:var(--toolbar)"><td class="sub">분류 못 함 (분모 제외)</td><td class="n mono">${fmt(A.uncls.count)}</td><td class="n mono">–</td><td></td><td class="sub">${esc(A.uncls.rep)}</td><td>${A.uncls.count ? '<button class="btn s" type="button" data-act="assignRow">분류 지정</button>' : ''}</td></tr>`;
    return `<section>${head}
      ${v === 'confirmed' ? '<div class="banner ok"><div><b>확인했습니다.</b> 가설·검증 단계가 열렸습니다. 확인 후 표를 고치면 다시 확인해야 합니다.</div></div>'
        : `${v === 'reconfirm' ? '<div class="banner warn"><div><b>확인 후 내용이 바뀌었습니다.</b> 다음 단계는 다시 [확인]하기 전까지 잠깁니다.</div></div>' : '<div class="banner warn"><div><b>아직 확인 전입니다.</b> 표를 보고 틀린 곳을 고친 뒤 [확인]을 눌러야 다음 단계(가설·검증)가 열립니다.</div></div>'}`}
      <div class="card"><div class="row"><h3>문의 분류별 건수</h3><span class="sp"></span><span class="sub small">기준: 분류 가능한 상담 <b class="mono">${fmt(D)}건</b> (전체 ${fmt(A.total)}건 − 미분류 ${fmt(A.uncls.count)}건)</span></div>
        <div style="overflow-x:auto"><table class="tbl"><thead><tr><th>분류</th><th class="n">건수</th><th class="n">비율(분모 ${fmt(D)})</th><th style="width:110px"></th><th>대표 문의</th><th style="width:80px">사람 확인</th></tr></thead><tbody>${rows}${unc}</tbody></table></div>
        <div class="sub small">합계 ${fmt(T)}건 = ${p1(T, D)}% · 건수 합이 분모와 다르면 [확인]을 막고 이유를 보여 줍니다.</div>
        ${mism ? `<div class="err-t">건수 합 ${fmt(T)}건이 분모 ${fmt(D)}건과 다릅니다. 건수를 맞춰 주세요.</div>` : ''}</div>
      ${aiBox(`<b>AI가 본 점(제안)</b> ${note}`)}</section>`;
  }

  function view4() {
    const H = S.h;
    const head = `<div class="row"><h2>가설·검증</h2>${aiChip}<span class="sp"></span><span class="sub small">근거: 1차 분석(확인함)${H && H.items ? ` · 가설 ${H.items.length}개 제안` : ''}</span></div>`;
    if (!H || H.status === 'running') return `<section>${head}<div class="card"><b>가설을 만들고 있습니다${dots}</b>${skel(90)}${skel(75)}${skel(85)}<div class="sub small">확인한 분석 결과만 근거로 씁니다.</div></div></section>`;
    if (H.status === 'error') return `<section>${head}<div class="banner bad"><div><b>가설을 만들지 못했습니다.</b><br>AI 응답이 끊겼습니다. 분석 결과는 그대로 있습니다. 다시 요청하거나 직접 가설을 적어 주세요.</div><span class="sp"></span><button class="btn s" type="button" data-act="retryH">다시 요청</button><button class="btn s" type="button" data-act="manualH">직접 쓰기</button></div></section>`;
    const list = H.items.map((x, i) => `<button type="button" class="li ${i === S.hs ? 'on' : ''} ${x.excluded ? 'off' : ''}" data-act="hSel" data-i="${i}"><div class="row">${chip(x.id, 'go mono')}<span class="sp"></span>${x.adopted ? chip('채택', 'ok') : ''}${x.excluded ? chip('제외됨') : ''}${x.weak ? chip('근거 약함', 'warn') : ''}</div><div class="small">${esc(x.title) || '(제목 없음)'}</div></button>`).join('')
      + '<button class="btn s" type="button" data-act="hAdd">가설 직접 추가</button>';
    return `<section>${head}<div class="grid2" style="grid-template-columns:230px minmax(0,1fr)"><div style="display:flex;flex-direction:column;gap:8px">${list}</div><div style="display:flex;flex-direction:column;gap:10px;min-width:0">${detail(H.items[S.hs], S.hs)}</div></div></section>`;
  }
  function detail(x, i) {
    if (!x) return '';
    if (S.hEdit === i) {
      const bad = !x.d.title.trim() || !x.d.yes.trim() || !x.d.no.trim() || !x.d.hold.trim();
      return `<div class="card" style="outline:2px solid var(--brand)"><div class="row">${chip(x.id, 'go mono')}<b>수정 중</b></div>
        <div><label class="t" for="ht">가설</label><textarea class="fld" id="ht" rows="2" data-h="title">${esc(x.d.title)}</textarea></div>
        <div><label class="t" for="he">근거</label><textarea class="fld" id="he" rows="2" data-h="evidence">${esc(x.d.evidence)}</textarea></div>
        <h3>판정 기준 <span class="sub small" style="font-weight:400">· AI 제안, 수정 가능</span></h3>
        <div class="judge">${[['yes', '맞음', 'ok'], ['no', '아님', 'bad'], ['hold', '보류', 'warn']].map(([k, l, c]) => `<div>${chip(l, c)}<textarea class="fld" rows="2" aria-label="${l} 기준" data-h="${k}">${esc(x.d[k])}</textarea></div>`).join('')}</div>
        <div class="row"><span class="err-t" id="hErr">${bad ? '가설과 판정 기준 3칸을 모두 적어 주세요.' : ''}</span><span class="sp"></span><button class="btn s" type="button" data-act="hCancel">취소</button><button class="btn s" type="button" data-act="hSave" ${bad ? 'aria-disabled="true"' : ''}>저장</button></div></div>`;
    }
    const up = x.upload;
    const upNote = !up ? '' : up.state === 'pass' ? `<div class="small"><span class="chip ok">검사 통과</span> ${esc(up.name)} · ${fmt(up.nrows)}행 (파일은 저장하지 않습니다)</div>`
      : up.state === 'pii' ? `<div class="banner bad small"><div><b>개인정보로 보이는 열이 있어 올리지 않았습니다.</b><br>의심 열: ${up.piiCols.map(c => esc(c.name)).join(', ')}. 해당 열을 지운 파일을 다시 올려 주세요.</div></div>`
      : `<div class="banner bad small"><div><b>파일을 읽지 못했습니다.</b><br>${FILE_ERR[up.code]}</div></div>`;
    return `<div class="card ${x.excluded ? 'off' : ''}"><div class="row">${chip(x.id, 'go mono')}<b>${esc(x.title)}</b></div>
      <div class="sub small">근거: ${esc(x.evidence)}</div>
      <h3 style="margin-top:4px">검증 방법 비교 <span class="sub small" style="font-weight:400">· 하나를 고르세요 (AI 추천 표시)</span></h3>
      <div style="overflow-x:auto"><table class="tbl"><thead><tr><th></th><th>방법</th><th>소요</th><th>필요한 데이터</th><th>신뢰도</th><th>부담</th></tr></thead><tbody>${x.methods.map((m, k) => `<tr><td>${chk('hMeth', x.sel === k, '', 'rad').replace('data-act="hMeth"', `data-act="hMeth" data-k="${k}" aria-label="${esc(m.name)} 선택"`)}</td><td>${esc(m.name)}${m.rec ? ' ' + aiChipRec : ''}</td><td style="white-space:nowrap">${esc(m.time)}</td><td>${esc(m.data)}</td><td>${esc(m.trust)}</td><td>${esc(m.burden)}</td></tr>`).join('')}</tbody></table></div>
      <h3>필요한 추가 데이터</h3>${x.extraData.map(t => `<div class="row">${up && up.state === 'pass' ? chip('올림', 'ok') : chip('필요', 'warn')}<span class="sp">${esc(t)}</span><button class="btn s" type="button" data-act="hUp">CSV 올리기</button></div>`).join('')}${upNote}
      <h3>판정 기준 <span class="sub small" style="font-weight:400">· AI 제안, 수정 가능</span></h3>
      <div class="judge">${[['yes', '맞음', 'ok'], ['no', '아님', 'bad'], ['hold', '보류', 'warn']].map(([k, l, c]) => `<div>${chip(l, c)}<div class="small">${esc(x.rules[k])}</div></div>`).join('')}</div>
      <div class="row"><span class="sp"></span><button class="btn s" type="button" data-act="hEdit">수정</button><button class="btn s" type="button" data-act="hExc">${x.excluded ? '되돌리기' : '제외'}</button><button class="btn s ${x.adopted ? '' : 'p'}" type="button" data-act="hAdopt">${x.adopted ? '채택 취소' : '채택'}</button></div></div>`;
  }
  const aiChipRec = '<span class="chip ai">AI 추천</span>';

  // ---- 공통 골격: 단계 막대·하단 막대·AI 패널 ----
  const lockI = '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="2" y="5.5" width="8" height="5.5" rx="1"/><path d="M4 5.5V4a2 2 0 014 0v1.5"/></svg>';
  function buildCtx() {
    const an = S.a && S.a.status === 'ready' ? S.a : null, d = cur(), D = an ? den() : 0;
    const rel = an ? aiClient.relatedLabel(an.items, S.req) : null;
    const items = an ? an.items.map(i => ({ label: i.label, count: i.count, pct: P.pct(i.count, D), rep: i.rep })).sort((a, b) => b.count - a.count) : [];
    return {
      problem: { request: S.req, background: '', who: S.f[0], what: S.f[1], harm: S.f[2], sentence: S.sentence, dataHave: S.dataHave, dataPeriod: '' },
      analysis: { fileName: S.up ? S.up.name : '', sample: !!(S.up && S.up.sample), total: an ? an.total : 0, den: D, uncls: an ? an.uncls.count : 0, related: rel ? rel.label : null, items },
      hypotheses: S.h && S.h.items ? S.h.items.map(pub) : [], selected: adopted().map(pub),
      state: S.lstate, step: { index: S.step - 1, id: d.id, title: d.title },
      next: () => go(S.step + 1), prev: () => go(S.step - 1), go: id => go(defs().findIndex(x => x.id === id) + 1), refresh: () => render(),
      say: t => { say(d.id, { t }); renderChat(); },
    };
  }
  function primary() {
    const d = cur(), nx = defs()[S.step];
    // 목업: 내용을 채우면 [다음]이 나머지(적용·예시 데이터)를 대신 하고 넘어간다
    if (S.step === 1) return { label: '다음: 데이터 상담', ok: true, why: '', act: 'next1' };
    if (S.step === 2) return { label: gate(2) ? '다음: 1차 분석 시작' : '다음: 예시 데이터로 분석 시작', ok: S.up?.state !== 'checking', why: '', act: 'next2' };
    if (S.step === 3) {
      const v = v3();
      if (v === 'confirmed') return { label: '다음: 가설·검증', ok: true, why: '', act: 'next' };
      const ok = (v === 'result' || v === 'reconfirm') && sum() === den() && S.a.items.length > 0;
      return { label: '확인하고 다음: 가설·검증', ok, act: 'next3',
        why: ok ? '' : v === 'edit' ? '수정을 저장하면 확인할 수 있습니다' : v === 'result' || v === 'reconfirm' ? `건수 합이 분모(${fmt(den())}건)와 같아야 확인할 수 있습니다` : '분석이 끝나면 확인할 수 있습니다' };
    }
    if (S.step === 4) { const ok = !!(S.h && S.h.items && S.h.items.length) && S.hEdit == null; return { label: '검증 계획 저장하고 다음', ok, why: !ok ? (S.hEdit != null ? '가설 수정을 저장하면 열립니다' : '가설이 나오면 열립니다') : '', act: 'savePlan' }; }
    let pr = null; try { pr = d.primary ? d.primary(buildCtx()) : null; } catch (e) { /* 아래 기본값 */ }
    const label = pr && pr.label ? pr.label : nx ? `다음: ${nx.title}` : '데모 끝';
    const ok = pr ? pr.ok !== false : !!nx;
    return { label, ok, why: pr && pr.why != null ? pr.why : nx ? '' : '데모 범위의 마지막 단계입니다', act: pr && pr.onClick ? 'laterPrimary' : 'next', pr };
  }
  function renderBar() {
    const pr = primary(), N = defs().length;
    $('#steps').innerHTML = defs().map((d, i) => { const k = i + 1, lk = k === S.step + 1 && !pr.ok;
      return `<button type="button" class="st ${k < S.step ? 'done' : ''} ${k === S.step ? 'cur' : ''} ${lk ? 'lock' : ''}" data-go="${k}" ${canEnter(k) ? '' : 'disabled'} ${canEnter(k) ? '' : `title="앞 단계를 먼저 끝내 주세요"`} ${k === S.step ? 'aria-current="step"' : ''} aria-label="${k}단계 ${esc(d.title)}"><i></i><span class="nm">${esc(d.title)}</span><span class="no">${k}</span>${lk ? lockI : ''}</button>`; }).join('');
    $('#bar').innerHTML = (S.step > 1 ? '<button class="btn" type="button" data-act="prev">이전 단계</button>' : '<span></span>') + `<span class="desc"><b>이 화면</b> ${esc(cur().desc || '')}</span>` +
      (pr.why ? `<span class="why">${esc(pr.why)}</span>` : '') + `<span class="n">${S.step} / ${N} 단계</span><button class="btn p" type="button" data-act="${pr.act}" ${pr.ok ? '' : 'aria-disabled="true"'}>${esc(pr.label)}</button>`;
    $('#app').dataset.step = S.step;
  }
  function renderChat() {
    const d = cur(), msgs = ensureChat(d);
    const canAct = m => m.act === 'sent' ? filled() && !S.applied && !S.closed : m.act === 'retry' ? !!S.s1err : m.act === 'hyp' ? S.h && S.h.status === 'ready' && !m.closed : false;
    const btns = m => m.act === 'sent' ? acts(['applyS', '적용'], ['reS', '다시 요청'], ['closeS', '닫기']) : m.act === 'retry' ? acts(['retry', '다시 요청']) : acts(['aiApply', '적용'], ['aiRe', '다시 요청'], ['aiClose', '닫기', `data-i="${msgs.indexOf(m)}"`]);
    // 대화는 단계가 바뀌어도 사라지지 않는다: 프로젝트 생성 대화(앞단 화면이 window.PMPreChat 로 넘김)부터 모든 단계 대화를 구분선과 함께 이어 보인다
    const bubble = (m, live) => m.w === 'me' ? `<div class="me">${esc(m.t)}</div>`
      : `<div class="ai"><span class="ic">AI</span><div>${aiChip}<p>${esc(m.t)}</p>${live && m.act && canAct(m) ? btns(m) : ''}</div></div>`;
    const sep = (t, now) => `<div class="chat-sep ${now ? 'now' : ''}"><span>${esc(t)}${now ? ' · 지금 보는 단계' : ''}</span></div>`;
    const pre = (window.PMPreChat || []).map(g => sep(g.t) + g.m.map(m => bubble(m, false)).join('')).join('');
    const parts = defs().map((x, i) => {
      if (x === d) return `${sep(`${i + 1}단계 · ${x.title}`, true)}<div id="chatNow">${msgs.map(m => bubble(m, true)).join('')}${S.writing && d.id === 'problem' ? `<div class="ai"><span class="ic">AI</span><div>${aiChip}<p>답을 쓰는 중입니다${dots}</p></div></div>` : ''}</div>`;
      const h = S.chat[x.id]; return h && h.length ? sep(`${i + 1}단계 · ${x.title}`) + h.map(m => bubble(m, false)).join('') : '';
    }).join('');
    const box = $('#msgs'); box.innerHTML = pre + parts;
    const now = $('#chatNow'); box.scrollTop = now ? Math.max(0, now.offsetTop + now.offsetHeight - box.clientHeight + 12) : 1e6;
    $('#ctx').textContent = '보는 화면: ' + d.chat.ctx;
    $('#chatIn').placeholder = d.chat.ph || '질문하거나 답을 적으세요';
    $('#qs').innerHTML = chips().map(q => `<button type="button" class="chip" data-q="${esc(q)}">${esc(q)}</button>`).join('');
    const off = S.writing && d.id === 'problem'; $('#chatIn').disabled = off; $('#chatSend').setAttribute('aria-disabled', off);
  }
  function render() {
    const keep = document.activeElement && document.activeElement.id, ct = $('#ct'), top = ct.scrollTop;
    renderBar();
    const d = cur();
    if (S.step <= 4) ct.innerHTML = [null, view1, view2, view3, view4][S.step]();
    else { try { d.render(ct, buildCtx()); } catch (e) { ct.innerHTML = `<section><div class="banner bad"><div><b>이 단계 화면을 그리지 못했습니다.</b><br>${esc(e.message)}</div></div></section>`; } }
    ct.scrollTop = top; renderChat();
    if (S.edit) { const e = $('[data-e=name]'); if (e) e.focus(); }
    else if (keep && keep !== 'chatIn' && $('#' + keep) && /^(req|f[0-2])$/.test(keep)) { const n = $('#' + keep); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }
    const drop = $('#drop');
    if (drop) {
      drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); };
      drop.ondragleave = () => drop.classList.remove('over');
      drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); const f = e.dataTransfer.files[0]; if (f) { fileTarget = null; f.arrayBuffer().then(b => inspect(f.name, f.size, b, false)); } };
    }
  }

  // ---- 동작 ----
  const toggle = i => { S.guide[i] = !S.guide[i]; render(); };
  const X = () => S.h.items[S.hs];
  const A = {
    sgType(b) { S.sig.type = S.sig.type === b.dataset.v ? '' : b.dataset.v; render(); },
    sgDel(b) { S.sig.files.splice(+b.dataset.v, 1); render(); },
    prev() { go(S.step - 1); }, next() { go(S.step + 1); }, noop() {},
    // 목업: [다음]만 눌러도 넘어가게, 비어 있으면 예시 답으로 채운다
    next1() { if (!S.sig.type) Object.assign(S.sig, { type: 'VOC', who: '김OO 팀장 · 방문판매 운영팀', from: '메신저', due: '2026-12-31', size: '상담 시간 변경 문의가 지난달부터 늘었다고 들음' }); if (!S.applied) { if (!S.req.trim()) S.req = EX_REQ[1]; S.f = S.f.map((x, i) => x.trim() || ANS_CHIPS[i][0]); S.qi = 4; A.applyS(); } go(2); },
    next3() { A.confirmA(); go(4); },
    async next2() { if (!gate(2)) { S.piiAck = true; await useSample('sample-visit-sales-cs.csv'); } go(3); },
    laterPrimary() { const p = primary(); if (p.pr && p.pr.onClick) p.pr.onClick(buildCtx()); render(); },
    // 1
    applyS() { if (!filled()) return; track.confirm(); S.sentence = proposal(); S.applied = true; say('problem', { t: '문제 문장을 확정했습니다. 아래 [다음: 데이터 상담]으로 넘어가면 필요한 데이터를 같이 정해 봅니다.' }); render(); },
    reS() { track.ai(true); S.sv++; S.closed = false; render(); }, closeS() { S.closed = true; render(); },
    editF() { S.editF = !S.editF; render(); },
    retry() { if (!S.s1err) return; track.ai(true); const t = S.s1err.text; S.chat.problem = S.chat.problem.filter(m => m.act !== 'retry'); answer(t); },
    // 2
    pii() { S.piiAck = !S.piiAck; S.pickMsg = false; if (!S.piiAck) { S.up = null; resetDown(); } render(); },
    guide0() { toggle(0); }, guide1() { toggle(1); },
    pick() { if (!S.piiAck) { S.pickMsg = true; render(); return; } S.pickMsg = false; fileTarget = null; fileInput.click(); },
    srcTab(b) { S.src = b.dataset.v; S.urlErr = ''; render(); },
    srcDrive(b) { fileTarget = null; useSampleAs(DRIVE[+b.dataset.v][0]); },
    srcUrl() { const u = (S.url || '').trim(); if (!/^https?:\/\/\S+\.\S+/.test(u)) { S.urlErr = 'http:// 또는 https:// 로 시작하는 주소를 넣어 주세요.'; render(); return; } S.urlErr = ''; fileTarget = null; useSampleAs(decodeURIComponent(u.split('?')[0].split('/').filter(Boolean).pop() || 'URL 데이터') + ' (URL)'); },
    sample() { fileTarget = null; useSample('sample-visit-sales-cs.csv'); }, samplePii() { fileTarget = null; useSample('sample-with-pii.csv'); },
    // 3
    confirmA() { track.confirm(); S.a.confirmed = true; S.a.ever = true; S.a.items.forEach(i => { i.edited = false; }); say('analysis', { t: '확인했습니다. 가설·검증 단계가 열렸습니다. 확인 후 표를 고치면 다시 확인해야 합니다.' }); render(); },
    retryA() { track.ai(true); startAnalysis(); render(); }, manual() { startAnalysis(+$('#manualCol').value); render(); },
    editRow(el) { const it = S.a.items.find(i => i.id === +el.dataset.id); S.assign = null; S.edit = { id: it.id, name: it.label, count: String(it.count), merge: '' }; render(); },
    editCancel() { S.edit = null; render(); }, editSave: saveEdit,
    assignRow() { S.edit = null; S.assign = { to: '' }; render(); }, assignCancel() { S.assign = null; render(); }, assignSave: assignUncls,
    // 4
    retryH() { track.ai(true); startHyps(S.h.v); render(); },
    manualH() { S.h = { status: 'ready', v: 0, items: [] }; A.hAdd(); },
    hSel(el) { if (S.hEdit != null) return; S.hs = +el.dataset.i; render(); },
    hAdd() { if (S.hEdit != null) return; S.h.items.push({ id: 'H-' + (S.h.items.length + 1), title: '', evidence: '직접 작성', weak: false, methods: [{ name: '직접 정하기', time: '–', data: '–', trust: '–', burden: '–', rec: true }], sel: 0, extraData: [], rules: { yes: '', no: '', hold: '' }, adopted: false, excluded: false }); S.hs = S.h.items.length - 1; A.hEdit(); },
    hEdit() { const x = X(); S.hEdit = S.hs; x.d = { title: x.title, evidence: x.evidence, ...x.rules }; render(); },
    hCancel() { const x = X(); if (!x.title) { S.h.items.splice(S.hs, 1); S.hs = 0; } S.hEdit = null; if (!S.h.items.length) S.h = { status: 'error', v: 0 }; render(); },
    hSave() { const x = X(), d = x.d; if (!d.title.trim() || !d.yes.trim() || !d.no.trim() || !d.hold.trim()) return; Object.assign(x, { title: d.title.trim(), evidence: d.evidence.trim() }); x.rules = { yes: d.yes.trim(), no: d.no.trim(), hold: d.hold.trim() }; S.hEdit = null; S.saved = false; render(); },
    hExc() { const x = X(); x.excluded = !x.excluded; if (x.excluded) { x.wasAdopted = x.adopted; x.adopted = false; } else { x.adopted = !!x.wasAdopted; x.wasAdopted = false; } S.saved = false; render(); },
    hAdopt() { const x = X(); x.adopted = !x.adopted; if (x.adopted) x.excluded = false; S.saved = false; render(); },
    hMeth(el) { X().sel = +el.dataset.k; S.saved = false; render(); },
    hUp() { fileTarget = S.hs; fileInput.click(); },
    savePlan() { if (!S.saved) track.confirm(); if (!adopted().length) S.h.items.forEach(x => { if (!x.excluded) x.adopted = true; }); S.saved = true; say('hyp', { t: '검증 계획을 저장했습니다. 다음 단계에서 검증 결과를 입력합니다.' }); go(5); },
    aiApply() { S.h.items.forEach(x => { x.adopted = true; x.excluded = false; }); render(); },
    aiRe() { track.ai(true); S.saved = false; startHyps(S.h.v + 1); render(); },
    aiClose(el) { S.chat.hyp[+el.dataset.i].closed = true; render(); },
  };
  document.addEventListener('click', e => {
    const q = e.target.closest('[data-q]'); if (q) return sendChat(q.dataset.q);
    const g = e.target.closest('[data-go]'); if (g && !g.disabled) return go(+g.dataset.go);
    const a = e.target.closest('[data-act]');
    if (a && a.getAttribute('aria-disabled') !== 'true' && A[a.dataset.act]) A[a.dataset.act](a);
  });
  document.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.chk[data-act]')) { e.preventDefault(); A[e.target.dataset.act](e.target); }
    if (e.target.id === 'chatIn' && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('#chatForm').requestSubmit(); }
  });
  // 입력 중에는 다시 그리지 않고 값만 저장 (문제 문장 칸을 고치면 확정이 풀리고 뒤 단계가 다시 잠긴다)
  document.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'chatIn' && S.step === 1 && S.qi === 0) { const c = $('#cnt'); if (c) c.textContent = Math.min(t.value.length, MAX_REQ) + '/' + MAX_REQ + '자'; return; }
    if (t.dataset.u) { S.url = t.value; return; }
    if (t.dataset.img) { const f = t.files[0]; t.value = ''; if (f) { fileTarget = null; useSampleAs(f.name + ' (이미지 표 인식)'); } return; }
    if (t.dataset.sg) { const k = t.dataset.sg; if (k === 'files') { S.sig.files.push(...[...t.files].map(f => f.name)); render(); } else S.sig[k] = t.value; return; }
    if (t.dataset.f != null) {
      const k = t.dataset.f; if (k === 'req') S.req = t.value.slice(0, MAX_REQ); else S.f[+k[1]] = t.value;
      if (S.applied || S.a) { const was = S.applied; invalidateProblem(); if (was) { render(); return; } }
      const c = $('#cnt'); if (c) c.textContent = S.req.length + '/' + MAX_REQ + '자'; renderBar(); renderChat();
    } else if (t.dataset.e) { S.edit[t.dataset.e] = t.value; const x = S.edit, bad = !x.name.trim() || x.count === '' || !Number.isInteger(Number(x.count)) || Number(x.count) < 0; $('[data-act=editSave]').setAttribute('aria-disabled', bad); }
    else if (t.dataset.h) { const x = X(); x.d[t.dataset.h] = t.value; const d = x.d, bad = !d.title.trim() || !d.yes.trim() || !d.no.trim() || !d.hold.trim(); $('#hErr').textContent = bad ? '가설과 판정 기준 3칸을 모두 적어 주세요.' : ''; $('[data-act=hSave]').setAttribute('aria-disabled', bad); }
  });
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.e === 'merge') S.edit.merge = t.value;
    if (t.dataset.a === 'to') { S.assign.to = t.value; $('[data-act=assignSave]').setAttribute('aria-disabled', t.value === ''); }
  });
  $('#chatForm').onsubmit = e => { e.preventDefault(); const i = $('#chatIn'); if (i.disabled) return; const t = i.value; i.value = ''; sendChat(t); };
  $('#reset').onclick = () => { clearInterval(timer); S = blank(); track.reset(); render(); };
  $('#save').onclick = () => { const b = $('#save'); b.textContent = '저장하지 않는 데모입니다'; setTimeout(() => { b.textContent = '저장하고 나가기'; }, 1600); };
  $('#pnTg').onclick = () => { const off = $('#app').classList.toggle('pn-off'); $('#pnTg').setAttribute('aria-pressed', String(!off)); $('#pnTg').textContent = off ? 'AI 패널 열기' : 'AI 패널 접기'; };

  render();
  window.__S = () => S; // 시험용: 개발자 도구에서 상태 확인
})();
