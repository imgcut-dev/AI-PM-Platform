/* 5~13단계(가상 데이터). 계약: app/later/README.md, 시안: demo-core4.html(5~9) / 명세 demo-core4-spec.md.
   10~13단계(프로젝트 종료 · 파트별 산출물 · 종료 보고 · 팀별 회고)는 진행 가이드 v2.4(출시 확대 판단 · 운영 인계 · 리뷰·회고) 기준.
   app/later/ 밖의 파일은 건드리지 않는다. 색·모서리 값은 쓰지 않고 style.css :root 변수만 쓴다. */
(function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const p1 = n => (Math.round(n * 10) / 10).toString();
  const ROLES = ['기획', '디자인', '개발', 'QA', '그로스'];
  // 7단계에서 업무를 추가할 때 고를 수 있는 팀(진행 가이드 v2.4 직군). 목록에 없으면 직접 적는다
  const TEAMS = [...ROLES, '사업·마케팅', '데이터', '운영·CS', '보안·법무', '플랫폼기획'];
  const TEAM_OF = () => [...new Set([...TEAMS, ...(typeof L !== 'undefined' ? L.tasks.map(t => t.role) : [])])];
  const rchip = r => `<span class="chip l-role" data-r="${r}">${r}</span>`;
  const AIC = '<span class="chip ai">가상 응답</span>';

  // 앞 단계 값이 없을 때(단독 미리보기)만 쓰는 예시. 실제 ctx 와 같은 모양.
  const EX = {
    problem: { sentence: '방문 판매 상담을 받는 고객이 원하는 시간에 상담을 잡지 못하고 여러 번 전화해, 상담 이탈과 재문의로 CS 시간이 늘어난다.' },
    analysis: { total: 1240, den: 1198, items: [{ label: '배송·설치 일정 문의', count: 412, pct: 34.4 }, { label: '상담 예약 변경', count: 154, pct: 12.9 }, { label: '결제·환불', count: 203, pct: 16.9 }] },
    selected: [{ id: 'H-1', title: '배송·설치 일정 안내가 부족해 고객이 따로 문의한다' }, { id: 'H-2', title: '고객이 상담 시간을 바꾸기 어려워 여러 번 전화한다' }, { id: 'H-3', title: '상담 예약 기능이 없어서 문의가 늘었다(요청의 전제)' }, { id: 'H-4', title: '문의 증가는 방문 판매 증가 때문이다' }],
  };
  const RES = ['문의 100건 중 "안내 못 받음" 58건', '월 3회 이상 문의 고객 18%', '예약 관련 문의 월별 증가 없음', '문의 ÷ 방문 판매 건수 변화 +4%', '추가 확인 필요'];
  function norm(ctx) {
    const a = ctx && ctx.analysis && ctx.analysis.items && ctx.analysis.items.length ? ctx.analysis : EX.analysis;
    const sel = ctx && ctx.selected && ctx.selected.length ? ctx.selected : EX.selected;
    return { sentence: (ctx && ctx.problem && ctx.problem.sentence) || EX.problem.sentence, items: a.items, den: a.den || a.total, total: a.total, sel: sel.slice(0, 5) };
  }

  // ---- 날짜(프로젝트 시작 12.14(월)). 간트 칸 수 DAYS는 그릴 때마다 일정 길이에 맞춰 다시 잡는다 ----
  const P0 = '2026-12-14', DOW = '일월화수목금토';
  let DAYS = 42;
  const dt = iso => new Date(iso + 'T12:00:00');
  const off = iso => Math.round((dt(iso) - dt(P0)) / 864e5);
  const md = iso => { const t = dt(iso); return String(t.getMonth() + 1).padStart(2, '0') + '.' + String(t.getDate()).padStart(2, '0'); };
  const mdw = iso => md(iso) + '(' + DOW[dt(iso).getDay()] + ')';
  const wkHead = k => { const t = dt(P0); t.setDate(t.getDate() + 7 * k); return String(t.getMonth() + 1).padStart(2, '0') + '.' + String(t.getDate()).padStart(2, '0'); };

  const fresh = () => ({
    sig: '', verdicts: [], direction: null, agreed: false, report: { custom: false, text: '', edit: false, v: 0, gen: 'idle' },
    prd: { secs: null, edit: false, cur: 0, approved: false, v: 0, gen: 'idle' }, gen7: 'idle',
    pname: '', tasks: [['PRD 컨펌·배포', '기획', '2026-12-15', '2026-12-24', 'PRD(확정본), 근거 자료 번호 목록'], ['정책 설계', '기획', '2026-12-28', '2027-01-15', '운영 정책서(예약·변경·알림)'], ['플랫폼 기획', '기획', '2027-01-04', '2027-01-29', '화면 기획서, 기능 명세'], ['TC 작성', '기획', '2027-03-15', '2027-04-09', '테스트 케이스 표'], ['플랫폼 디자인', '디자인', '2027-01-25', '2027-02-26', '화면 시안(HTML)+상태 목록'], ['이벤트 웹 디자인', '디자인', '2027-02-15', '2027-03-12', '이벤트 페이지 시안'], ['서버 개발', '개발', '2027-02-08', '2027-03-26', 'API 명세, 서버 PR'], ['SDK 개발', '개발', '2027-02-22', '2027-04-09', 'SDK 배포본, 연동 가이드'], ['Front/CMS 플랫폼 개발', '개발', '2027-03-08', '2027-04-23', '화면·CMS PR, 변경 화면 목록'], ['SDK 테스트', 'QA', '2027-04-12', '2027-04-30', 'SDK 테스트 결과'], ['통합 테스트', 'QA', '2027-04-19', '2027-05-07', '통합 테스트 결과 보고'], ['버전별 테스트', 'QA', '2027-05-03', '2027-05-14', 'OS·브라우저 버전별 결과표'], ['데이터 분석 설정', '그로스', '2027-04-05', '2027-04-23', '이벤트 로그 설계, 지표 대시보드'], ['마케팅 타깃 설정', '그로스', '2027-04-26', '2027-05-14', '타깃 세그먼트, 캠페인 안'], ['출시·지표 확인', '그로스', '2027-05-17', '2027-06-11', '출시 기록, 출시 전후 지표 비교(분모 포함)']].map(([name, role, start, end, doc]) => ({ name, role, start, end, doc, owner: null })),
    planOk: false, members: [], assignOk: false, adding: false, newName: '', newRole: '개발', notif: [true, true, false], started: false,
    addT: { open: false, name: '', role: '', start: '2027-03-02', end: '2027-03-12', err: '' },
    // 10~13단계
    today: '2026-12-14', close: { ops: false, rollback: false, dec: null, done: false }, deliv: [],
    fin: { a: {}, j: {}, gen: 'idle', text: '', custom: false, edit: false, shared: false },
    retro: { cur: 0, t: {} }, allDone: false,
  });
  let L = fresh(), C = norm(), X = null;
  const top = () => C.items[0];
  const mem = id => L.members.find(m => m.id === id);
  const vDone = () => C.sel.every((_, i) => L.verdicts[i]);
  const unassigned = () => L.tasks.filter(t => !t.owner).length;

  function sync(ctx) {
    X = ctx; C = norm(ctx);
    const st = ctx && ctx.state ? ctx.state : (window.__laterState = window.__laterState || {});
    const sig = JSON.stringify([C.sentence, C.items.map(i => [i.label, i.count]), C.sel.map(h => [h.id, h.title])]);
    if (!st.later || st.later.sig !== sig) { st.later = fresh(); st.later.sig = sig; st.later.pname = `${top().label} 개선`; } // 앞 단계가 바뀌면 5~9단계를 새로 시작
    L = st.later; if (!L.pname) L.pname = `${top().label} 개선`;
    while (L.verdicts.length < C.sel.length) L.verdicts.push(null);
  }
  // AI 호출 흉내: 잠깐 '작성 중'을 보이고 끝나면 다시 그린다. 주소에 ?fail=report,prd,schedule 을 붙이면 해당 호출이 처음 한 번 실패한다(오류 화면 확인용, aiClient 의 ?fail 과 같은 방식)
  const failOnce = new Set((typeof location !== 'undefined' ? new URLSearchParams(location.search).get('fail') || '' : '').split(',').filter(Boolean));
  let again = false; // 다시 요청으로 다시 만드는 중인지(이벤트 기록용)
  function run(key, o, field) {
    const mine = L; o[field] = 'running'; window.track?.ai(again); again = false;
    setTimeout(() => { if (mine !== L) return; o[field] = failOnce.delete(key) ? 'error' : 'done'; if (X && X.refresh) X.refresh(); }, 900);
  }
  const skel = t => `<div class="card"><b>${t}<span class="dots"></span></b><div class="skel" style="width:90%"></div><div class="skel" style="width:70%"></div><div class="skel" style="width:80%"></div></div>`;
  const errBox = (t, why, key) => `<div class="banner bad"><div><b>${t}</b><br>${why}</div><span class="sp"></span><button class="btn s" type="button" data-a="retry" data-v="${key}">다시 요청</button></div>`;
  const touch = () => { L.started = false; L.close.done = false; }; // 앞 단계 값이 바뀌면 시작 상태를 풀어 다시 확인하게 함

  // ---- 공통 조각 ----
  const head = (t, gate, x = '') => `<div class="row"><h2>${t}</h2>${AIC}<span class="sp"></span>${gate ? `<span class="gate">${gate}</span>` : ''}${x}</div>`;
  // 시작 뒤 화면(칸반·간트) 오른쪽 위: 1~8단계 생성 기록 보기. 누르면 shell.js 가 히스토리 화면을 연다
  const HIST = ''; // [프로젝트 생성 히스토리]는 왼쪽 LNB로 옮김(shell.js)
  const ctxStrip = () => `<div class="l-ctx"><span class="chip">앞 단계</span><div class="l-ctxt"><b>문제</b> ${esc(C.sentence)}<br><b>채택 가설</b> ${C.sel.map(h => `<span class="mono">${esc(h.id)}</span> ${esc(h.title)}`).join(' · ')}</div></div>`;
  const aiBox = txt => `<div class="ai"><span class="ic">AI</span><div>${AIC} <span class="small">${txt}</span></div></div>`;
  const VC = { 맞음: 'ok', 아님: 'bad', 보류: 'warn' };

  // ---- 5 검증 결과·1차 보고 ----
  function reportText() {
    const t = top(), lines = [`· 가장 많은 문의는 "${t.label}" ${p1(t.pct)}%입니다(분모 ${C.den}건).`];
    C.sel.forEach((h, i) => lines.push(`· ${h.id} ${h.title} → ${L.verdicts[i]}`));
    const ok = C.sel.filter((_, i) => L.verdicts[i] === '맞음').length, no = C.sel.filter((_, i) => L.verdicts[i] === '아님').length;
    lines.push(L.report.v % 2 ? `· 정리: 맞음 ${ok}건 · 아님 ${no}건 · 보류 ${C.sel.length - ok - no}건. 근거가 확인된 가설부터 개선합니다.` : `· 맞음 ${ok}건 · 아님 ${no}건. 근거가 부족한 가설은 추가 데이터를 받은 뒤 다시 판단합니다.`);
    return lines.join('\n');
  }
  const DIRS = { go: '요청 그대로 진행', change: '방향 변경: 근거가 확인된 가설부터 개선', stop: '중단' };
  const s5 = () => {
    const done = vDone(), n = L.verdicts.filter(Boolean).length, R = L.report;
    if (done && R.gen === 'idle') run('report', R, 'gen');
    if (done && !R.custom) R.text = reportText();
    return `${head('검증 결과·1차 보고', 'G2 개선 방향 합의')}${ctxStrip()}
    <div class="card"><div class="row"><h3>가설별 검증 결과</h3><span class="chip">샘플 데이터</span><span class="sp"></span><span class="sub small">검증은 각 팀이 실행하고 결과와 판정은 사람이 입력합니다</span></div>
      <table class="tbl"><thead><tr><th>가설</th><th>검증 결과 (입력값)</th><th style="width:190px">판정</th></tr></thead><tbody>
      ${C.sel.map((h, i) => `<tr><td><span class="mono">${esc(h.id)}</span> ${esc(h.title)}</td><td>${RES[Math.min(i, 4)]}</td><td>${L.verdicts[i] ? '' : '<span class="chip warn">판정 필요</span> '}<span class="l-seg">${['맞음', '아님', '보류'].map(v => `<button type="button" class="${L.verdicts[i] === v ? 'on' : ''}" data-a="verdict" data-i="${i}" data-v="${v}" aria-pressed="${L.verdicts[i] === v}">${v}</button>`).join('')}</span></td></tr>`).join('')}</tbody></table></div>
    ${!done ? `<div class="empty"><b>보고서 초안이 아직 없습니다</b><p>가설 ${C.sel.length}개의 판정을 모두 입력하면 AI가 1차 보고 초안을 씁니다. (${n}/${C.sel.length})</p></div>`
      : R.gen === 'running' ? skel('보고서 초안을 쓰고 있습니다') : R.gen === 'error' ? errBox('보고서 초안을 쓰지 못했습니다.', '판정 입력은 그대로 있습니다. 다시 요청하거나 직접 써 주세요.', 'report') : `
    <div class="l-g2"><div class="card"><div class="row"><h3>1차 보고 초안</h3>${AIC}</div>
        ${L.report.edit ? `<textarea class="fld" rows="7" aria-label="1차 보고 초안" data-k="report.text">${esc(L.report.text)}</textarea>` : `<div class="small l-pre">${esc(L.report.text)}</div>`}
        <div class="row"><button class="btn s" type="button" data-a="rewrite">AI로 다시 쓰기</button><button class="btn s" type="button" data-a="repedit">${L.report.edit ? '고치기 끝' : '직접 고치기'}</button></div></div>
      <div class="card"><h3>개선 방향 (사람이 결정)</h3>${Object.entries(DIRS).map(([k, t]) => `<button type="button" class="l-opt ${L.direction === k ? 'on' : ''}" role="radio" aria-checked="${L.direction === k}" data-a="dir" data-v="${k}"><i></i><span>${t}</span></button>`).join('')}
        <div class="row small">${L.agreed ? '<span class="chip ok">팀 합의 기록됨</span>' : '<span class="chip warn">팀 합의 전</span>'}</div>
        ${L.agreed && L.direction === 'stop' ? '<div class="banner bad"><b>중단으로 기록했습니다.</b> 다른 방향을 고르면 다음 단계가 열립니다.</div>' : ''}</div></div>
    <div class="row"><span class="sp"></span><button class="btn p" type="button" data-a="agree" ${L.direction && !L.agreed && R.gen === 'done' ? '' : 'aria-disabled="true"'}>${L.agreed ? '합의 기록됨' : '개선 방향 합의 기록'}</button></div>`}`;
  };

  // ---- 6 PRD 초안 ----
  // PRD 항목은 팀 PRD 양식(구글 문서)과 같은 12개 장. 앞 단계 자료가 없는 칸은 "확인 필요"로 남긴다.
  function genPrd() {
    const t = top(), s2 = C.items[1], Q = '확인 필요';
    const dir = L.direction === 'go' ? '요청한 기능을 그대로 개발한다.' : L.direction === 'stop' ? '개발하지 않고 중단한다.' : '근거가 확인된 가설부터 개선하고 근거가 부족한 가설은 추가 데이터 확보 후 다시 판단한다.';
    const dist = `분류 가능 상담 ${C.den}건 중 ${t.label} ${p1(t.pct)}%${s2 ? `, ${s2.label} ${p1(s2.pct)}%` : ''}(샘플 데이터)`;
    const hyp = C.sel.map((h, i) => `${h.id} ${h.title}: ${L.verdicts[i]}`).join('\n');
    const ph = r => L.tasks.filter(x => x.role === r);
    const row = (n, r) => { const ts = ph(r); return ts.length ? `${n} | ${md(ts[0].start)}~${md(ts[ts.length - 1].end)} | ${ts.map(x => x.owner && mem(x.owner) ? mem(x.owner).name : '미배정').join(', ')} | ${ts.map(x => x.name).join(', ')}` : `${n} | ${Q} | ${Q} |`; };
    return [
      { t: '1 기본 정보', src: ['프로젝트 기본 정보'], text: `문서 버전: v0.1 (초안)\n작성일: ${md(P0)}\n작성자/부서: 프로덕트 리드 / 기획\n관련 문서: 1~5단계 분석 자료, 1차 보고` },
      { t: '2 개요', src: ['1단계 문제 문장', '5단계 개선 방향'], text: `배경·문제: ${C.sentence}\n솔루션 요약: ${DIRS[L.direction] || Q}. ${dir}` },
      { t: '3 문제', src: ['3단계 분석표', '4단계 가설'], text: `3.1 데스크리서치\n· SWOT 분석: ${Q}(외부 자료 미수집)\n· 3C 분석: ${Q}\n3.2 문제 발굴 — 문제 / 타깃 / 솔루션\n${C.items.slice(0, 3).map(x => `· ${x.label}(${p1(x.pct)}%) / 문의 고객 / ${x === t ? DIRS[L.direction] || Q : Q}`).join('\n')}\n3.3 문제 검증\n· 설문 조사 계획: ${Q}\n· 결과 및 인사이트: ${dist}\n3.4 문제 최종 정의\n· 우선순위(아이젠하워 / MoSCoW / RICE): ${t.label} 우선 — 점수는 ${Q}\n· 최종 정의: ${C.sentence}` },
      { t: '4 해결 방안', src: ['5단계 개선 방향'], text: `4.1 솔루션 정의: ${dir}\n4.2 AS-IS / TO-BE\n· 컨셉: ${t.label}를 고객이 스스로 해결 / ${Q}\n· 타겟: 문의 고객 / 같음\n· 비즈니스 모델 및 가격 정책: 변경 없음\n· 기능: 현재 안내 / 근거가 확인된 가설 기준 개선\n· 디자인: ${Q}\n4.3 예상 성과(KPI/OKR)\n· O: ${t.label} 관련 재문의를 줄인다\n· KR1: 재문의율 — 현재 값 ${Q}, 목표 값 CEO 결정 필요\n· KR2: ${Q}\n· KR3: ${Q}` },
      { t: '5 가설 및 지표', src: C.sel.map((h, i) => `${h.id} ${L.verdicts[i]}`), text: `${hyp}\n5.1 핵심 지표: ${t.label} 재문의율(분모: ${t.label} 상담 건수)\n5.2 고객 정의(Persona): ${Q}\n5.3 마케팅 메시지: ${Q}` },
      { t: '6 기능적 요구사항', src: ['5단계 개선 방향'], text: `· 기능 리스트: 위 해결 방안에 해당하는 화면·안내 개선\n· 유즈케이스: 고객이 ${t.label} 관련 정보를 문의 없이 확인한다\n· 기능 정의: ${Q}(디자인·개발 협의 후 작성)` },
      { t: '7 비기능적 요구사항', src: [], text: `· 동시 접속: ${Q}\n· 성능: ${Q}\n· 보안·안정성·확장성: 개인정보는 분석에 쓰지 않는다(2단계 확인). 나머지 ${Q}` },
      { t: '8 디자인 요구사항', src: [], text: `· UX/UI 방향: 기존 디자인 가이드를 따른다\n· 레퍼런스: ${Q}\n· 프로토타입: 디자인 단계 산출물(화면 시안 HTML)` },
      { t: '9 출시 및 운영 전략', src: ['7단계 일정'], text: `· 개발 범위: 6장 기능 리스트. 제외: 모바일 앱, 실제 알림 발송\n· 출시 방식·일정: ${Q} / ${md(L.tasks[L.tasks.length - 1].end)} 출시 목표\n· 테스트: QA 테스트 케이스 표+결과 보고\n· 리스크: 근거가 부족한 가설은 추가 데이터 확보 전까지 범위에서 뺀다` },
      { t: '10 일정 및 리소스', src: ['7단계 일정', '8단계 배정'], text: `단계 | 일정 | 담당자 | 비고\n${[['기획', '기획'], ['디자인', '디자인'], ['개발', '개발'], ['QA/테스트', 'QA'], ['출시', '그로스']].map(([n, r]) => row(n, r)).join('\n')}` },
      { t: '11 승인', src: [], text: `역할 | 이름·확인사항 | 승인 여부\nPM | 프로덕트 리드 · 문제 정의와 범위 | ${L.prd && L.prd.approved ? '승인' : '대기'}\nTech Lead | 개발 리드 · 기술 가능성 | 대기\nBiz Owner | CEO · 목표 값과 우선순위 | ${L.prd && L.prd.approved ? '승인' : '대기'}` },
      { t: '12 Q&A', src: [], text: `직무 | 질문사항 | 답변자 | 비고\n기획 | 목표 값은 누가 정하나? | CEO | ${Q}\n디자인 | 참고할 레퍼런스가 있나? | ${Q} |\n개발 | 동시 접속 기준은? | ${Q} |\nQA/테스트 | 합격 기준은? | ${Q} |\n마케팅팀 | 출시 안내 메시지는? | ${Q} |\n운영팀 | 상담 스크립트 변경이 필요한가? | ${Q} |` },
    ];
  }
  // "a | b | c" 줄로 된 장(10~12)은 표로, 나머지는 글로 보여 준다
  const prdBody = x => { const r = x.split('\n'); if (!r[0].includes(' | ')) return `<p class="l-pre">${esc(x)}</p>`; const n = r[0].split('|').length, c = l => Array.from({ length: n }, (_, k) => (l.split('|')[k] || '').trim()); return `<table class="tbl"><thead><tr>${c(r[0]).map(v => `<th>${esc(v)}</th>`).join('')}</tr></thead><tbody>${r.slice(1).map(l => `<tr>${c(l).map(v => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`; };
  const s6 = () => {
    const P = L.prd;
    if (P.gen === 'idle') run('prd', P, 'gen');
    if (P.gen === 'running') return `${head('PRD 초안', 'G3 PRD 승인')}${ctxStrip()}${skel('PRD 초안을 쓰고 있습니다')}`;
    if (P.gen === 'error') return `${head('PRD 초안', 'G3 PRD 승인')}${ctxStrip()}${errBox('PRD 초안을 쓰지 못했습니다.', '앞 단계 자료는 그대로 있습니다. 다시 요청해 주세요.', 'prd')}`;
    if (!P.secs) P.secs = genPrd();
    return `${head('PRD 초안', 'G3 PRD 승인')}${ctxStrip()}
    <div class="l-g2 l-toc"><div class="card" style="gap:6px"><h3>목차</h3>${P.secs.map((s, i) => `<button type="button" class="l-li ${P.cur === i ? 'on' : ''}" data-a="toc" data-i="${i}">${esc(s.t)}</button>`).join('')}</div>
      <div style="display:flex;flex-direction:column;gap:10px;min-width:0">
        <div class="row"><span class="small sub">승인자 CEO</span>${P.approved ? '<span class="chip ok">승인됨</span>' : '<span class="chip warn">승인 전</span>'}<span class="sp"></span><button class="btn s" type="button" data-a="prdrewrite">AI로 다시 쓰기</button><button class="btn s" type="button" data-a="prdedit">${P.edit ? '고치기 끝' : '직접 고치기'}</button></div>
        <div class="l-doc">${P.secs.map((s, i) => `<div id="prd-${i}"><h4>${esc(s.t)} ${s.src.map(x => `<span class="l-src">${esc(x)}</span>`).join('')}</h4>${P.edit ? `<textarea class="fld" rows="${Math.max(2, s.text.split('\n').length + 1)}" aria-label="${esc(s.t)}" data-k="prd.secs.${i}.text">${esc(s.text)}</textarea>` : prdBody(s.text)}</div>`).join('')}</div>
        ${aiBox('문단 옆 표시는 근거가 된 앞 단계 자료입니다. 근거가 없는 문장은 쓰지 않고 "확인 필요"로 남겼습니다.')}</div></div>
    <div class="row"><span class="sp"></span><button class="btn p" type="button" data-a="approve" ${P.approved ? 'aria-disabled="true"' : ''}>${P.approved ? '승인됨' : '승인 요청 보내기(가상)'}</button></div>`;
  };

  // ---- 7 프로젝트 생성(간트) ----
  const span = t => Math.max(1, off(t.end) - off(t.start) + 1);
  // 7단계와 진행 현황이 같이 쓰는 간트. today = 오늘 세로선 날짜, prog = 진행 현황일 때 업무별 {s,p}를 돌려주는 함수
  // 마지막 업무 다음: 11단계 산출물 등록 일정(마지막 마감 다음 날부터 3일, 가상)
  const DLV = () => { const start = addD(lastEnd(), 1); return { name: '산출물 등록', start, end: addD(start, 2), doc: '파트별 최종 산출물 (PRD · 시안 · PR · TC · 지표)' }; };
  // 간트 범위: 시작 주부터 산출물 등록이 끝나는 주까지(최소 6주). 보기 단위 L.gz = w 주 / m 월 / q 분기, 없으면 길이에 맞춰 자동
  const GPX = { w: 18, m: 3.5, q: 1.2 }, GZN = { w: '주', m: '월', q: '분기' };
  const gzoom = () => L.gz || (DAYS <= 56 ? 'w' : DAYS <= 190 ? 'm' : 'q');
  const gsegs = z => { const out = []; for (let k = 0; k < DAYS;) { const iso = addD(P0, k), t = dt(iso), m = t.getMonth(), y = t.getFullYear(); let n, lab;
      if (z === 'w') { n = 7; lab = md(iso); } else { const e = new Date(y, z === 'q' ? m - m % 3 + 3 : m + 1, 1, 12); n = Math.round((e - t) / 864e5); lab = z === 'q' ? `${String(y).slice(2)}년 ${Math.floor(m / 3) + 1}분기` : (m === 0 && k ? `${String(y).slice(2)}년 ` : '') + `${m + 1}월`; }
      n = Math.min(n, DAYS - k); out.push({ lab, w: n / DAYS * 100 }); k += n; } return out; };
  // 다시 그린 뒤 가로 위치: 사용자가 옮긴 자리(L.gx)가 있으면 유지, 없으면 오늘이 보이게
  const gscroll = () => document.querySelectorAll('.l-gs').forEach(el => { el.scrollLeft = L.gx != null ? L.gx : Math.max(0, el.scrollWidth * +el.dataset.t - el.clientWidth / 3); el.onscroll = () => { L.gx = el.scrollLeft; }; });
  const gantt = (today, prog) => {
    DAYS = Math.max(42, Math.ceil((off(DLV().end) + 1) / 7) * 7);
    const z = gzoom(), sg = gsegs(z), cells = `<span class="l-cells">${sg.map(x => `<b style="width:${x.w}%"></b>`).join('')}</span>`;
    setTimeout(gscroll);
    // 파트(역할)별 묶음: 묶음 행 + 하위 업무 행. 접힌 파트(L.gfold[역할])는 하위 행을 그리지 않는다
    const fold = L.gfold || (L.gfold = {}), roles = [...new Set(L.tasks.map(t => t.role))];
    const rows = roles.flatMap(r => { const ks = L.tasks.map((t, k) => k).filter(k => L.tasks[k].role === r); return [{ g: r, ks }, ...(fold[r] ? [] : ks.map(k => ({ k })))]; });
    const nRows = rows.length + (prog ? 1 : 0);
    const nm = (x, n) => { const last = n === rows.length - 1 && !prog ? 'style="border:0"' : ''; if (x.g) { const ts = x.ks.map(k => L.tasks[k]), a = ts.reduce((m, t) => t.start < m ? t.start : m, ts[0].start), b = ts.reduce((m, t) => t.end > m ? t.end : m, ts[0].end); return `<button type="button" class="l-nm l-gp" data-a="gfold" data-v="${esc(x.g)}" title="${esc(x.g)} ${md(a)}~${md(b)} · 눌러서 하위 업무 ${fold[x.g] ? '펼치기' : '접기'}" aria-expanded="${!fold[x.g]}" ${last}><span class="l-gc" aria-hidden="true"><svg viewBox="0 0 12 12" width="12" height="12"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span>${rchip(x.g)}<span class="sub">하위 ${x.ks.length}개</span><span class="sp"></span><span class="l-gtx">${fold[x.g] ? '펼치기' : '접기'}</span></button>`; }
      const t = L.tasks[x.k], i = x.k; return `<div class="l-nm l-sub ${prog ? 'l-pick' : ''} ${prog && i === L.gsel ? 'on' : ''}" ${prog ? `data-a="gsel" data-i="${i}"` : ''} ${last}>${esc(t.name)} <span class="sub">${prog ? esc(t.owner ? mem(t.owner).name : '') : md(t.start) + '~' + md(t.end)}</span></div>`; };
    const tr = (x, n) => { const last = n === rows.length - 1 && !prog ? 'style="border:0"' : '', tl = n === 0 ? `<div class="l-today" style="left:${(off(today) + 0.5) / DAYS * 100}%;height:calc(38px * ${nRows})"></div>` : '';
      if (x.g) { const ts = x.ks.map(k => L.tasks[k]), a = ts.reduce((m, t) => t.start < m ? t.start : m, ts[0].start), b = ts.reduce((m, t) => t.end > m ? t.end : m, ts[0].end), l = Math.max(0, off(a)) / DAYS * 100, w = (off(b) - Math.max(0, off(a)) + 1) / DAYS * 100;
        return `<div class="l-tr l-gpr" ${last}>${cells}${tl}<div class="l-bar l-role l-gsum" data-r="${esc(x.g)}" title="${esc(x.g)} ${md(a)}~${md(b)}" style="left:${l}%;width:${w}%"></div></div>`; }
      const t = L.tasks[x.k], i = x.k, l = Math.max(0, off(t.start)) / DAYS * 100, w = Math.min(DAYS - Math.max(0, off(t.start)), span(t)) / DAYS * 100, g = prog && prog(t), px = w / 100 * DAYS * GPX[z];
      return `<div class="l-tr" ${last}>${cells}${tl}<div class="l-bar l-role ${g ? 'l-pick' : 'l-drag'} ${g && i === L.gsel ? 'on' : ''}" data-r="${t.role}" ${g ? `data-a="gsel" data-i="${i}" title="${md(t.start)}~${md(t.end)} · 눌러서 이 업무 보기"` : `data-ti="${i}" title="${md(t.start)}~${md(t.end)} · 끌어서 기간 옮기기 · 양 끝을 끌어 시작일/마감일 바꾸기"`} style="left:${l}%;width:${Math.max(w, 1)}%">${g ? `${px < 90 ? '' : g.s + ' ' + g.p + '%'}<i class="l-fill" style="width:${g.p}%"></i>` : `<i class="l-hd" data-e="s" aria-hidden="true"></i><span class="l-bl">${px < 40 ? '' : span(t) + '일'}</span><i class="l-hd" data-e="e" aria-hidden="true"></i>`}</div>${g && px < 90 ? `<span class="l-out" style="left:calc(${l + Math.max(w, 1)}% + 6px)">${g.s} ${g.p}%</span>` : ''}</div>`; };
    const allOpen = roles.every(r => !fold[r]);
    return `<div class="row l-gbar"><span class="sub small">${mdw(P0)} ~ ${mdw(DLV().end)} · ${Math.round(DAYS / 7)}주 · 파트 ${roles.length}개 · 업무 ${L.tasks.length}개</span><button class="btn s" type="button" data-a="gfoldall" data-v="${allOpen ? 1 : 0}">${allOpen ? '모두 접기' : '모두 펼치기'}</button><span class="sp"></span><span class="sub small">보기</span><span class="l-seg">${['w', 'm', 'q'].map(k => `<button type="button" class="${k === z ? 'on' : ''}" data-a="gz" data-v="${k}" aria-pressed="${k === z}">${GZN[k]}</button>`).join('')}</span><button class="btn s" type="button" data-a="gtoday">오늘로</button></div>
    <div class="l-gt"><div><div class="l-gh" style="display:block"><span style="border:0">파트 · 업무 · ${prog ? '담당' : '날짜'}</span></div>${rows.map(nm).join('')}${prog ? `<div class="l-nm l-dlv" style="border:0"><span class="chip">11단계</span>산출물 등록 <span class="sub">파트 전체</span></div>` : ''}</div>
        <div class="l-gs" data-t="${(off(today) + 0.5) / DAYS}"><div style="width:${Math.round(DAYS * GPX[z])}px;min-width:100%"><div class="l-gh">${sg.map(x => `<span style="width:${x.w}%">${x.lab}</span>`).join('')}</div>
          ${rows.map(tr).join('')}${prog ? (() => { const d = DLV(), l = off(d.start) / DAYS * 100, w = span(d) / DAYS * 100; return `<div class="l-tr" style="border:0">${cells}<div class="l-bar l-dlvb" title="${md(d.start)}~${md(d.end)} 산출물 등록" style="left:${l}%;width:${w}%"></div><span class="l-out" style="right:calc(${100 - l}% + 6px)">${md(d.start)}~${md(d.end)} 산출물 등록</span></div>`; })() : ''}</div></div></div>`;
  };
  const s7 = () => {
    const last = L.tasks.reduce((m, t) => t.end > m ? t.end : m, L.tasks[0].end);
    if (L.gen7 === 'idle') run('schedule', L, 'gen7');
    if (L.gen7 === 'running') return `${head('프로젝트 생성')}${ctxStrip()}${skel('일정을 만들고 있습니다')}`;
    if (L.gen7 === 'error') return `${head('프로젝트 생성')}${ctxStrip()}${errBox('일정을 만들지 못했습니다.', 'PRD 내용은 그대로 있습니다. 다시 요청해 주세요.', 'schedule')}`;
    return `${head('프로젝트 생성')}${ctxStrip()}
    <div class="card"><div class="row"><input class="fld" style="max-width:260px" aria-label="프로젝트 이름" data-k="pname" value="${esc(L.pname)}">${L.planOk ? '<span class="chip ok">일정 확정</span>' : '<span class="chip warn">제안 · 미확정</span>'}<span class="sp"></span><span class="sub small">시작 ${mdw(P0)} · 마감 ${mdw(last)} · 업무 ${L.tasks.length}개</span></div>
      ${gantt(P0)}
      <div class="sub small">세로 선은 오늘(${md(P0)}). 막대를 끌면 기간이 옮겨지고, 양 끝을 끌면 시작일·마감일이 바뀝니다. 아래 표에서 직접 고쳐도 되고 고치면 일정을 다시 확정해야 합니다.</div></div>
    <div class="card" style="padding:0"><table class="tbl"><thead><tr><th>업무</th><th style="width:150px">시작</th><th style="width:150px">마감</th><th style="width:36px"></th></tr></thead><tbody>${L.tasks.map((t, i) => `<tr><td>${rchip(t.role)} ${esc(t.name)}</td><td><input class="fld" type="date" aria-label="${esc(t.name)} 시작" data-k="tasks.${i}.start" data-re value="${t.start}"></td><td><input class="fld" type="date" aria-label="${esc(t.name)} 마감" data-k="tasks.${i}.end" data-re value="${t.end}" min="${t.start}"></td><td>${L.tasks.length > 1 ? `<button class="l-del" type="button" data-a="tdel" data-i="${i}" aria-label="${esc(t.name)} 업무 삭제" title="업무 삭제">✕</button>` : ''}</td></tr>`).join('')}</tbody></table>
      ${L.addT.open ? `<div class="l-addt"><input class="fld" aria-label="업무 이름" placeholder="업무 이름 예) 출시 공지 작성" data-k="addT.name" value="${esc(L.addT.name)}">
        <input class="fld" list="l-teams" aria-label="팀" placeholder="팀 고르기 또는 직접 입력" data-k="addT.role" value="${esc(L.addT.role)}"><datalist id="l-teams">${TEAM_OF().map(r => `<option value="${esc(r)}">`).join('')}</datalist>
        <input class="fld" type="date" aria-label="새 업무 시작" data-k="addT.start" data-re value="${L.addT.start}"><input class="fld" type="date" aria-label="새 업무 마감" data-k="addT.end" data-re value="${L.addT.end}" min="${L.addT.start}">
        <button class="btn s p" type="button" data-a="tadd">추가</button><button class="btn s" type="button" data-a="tcancel">취소</button></div>${L.addT.err ? `<div class="err-t small" style="padding:0 14px 10px">${esc(L.addT.err)}</div>` : ''}`
      : '<div style="padding:10px 14px"><button class="btn s" type="button" data-a="topen">+ 업무 추가 (다른 팀 포함)</button></div>'}</div>
    ${aiBox('<b>제안 이유</b> 일정 안내 개선은 화면 수정이 작아 개발 16일로 잡았습니다. 이 기간은 가상 값이니 개발 리드와 확인해 주세요.')}
    <div class="row"><span class="sp"></span><button class="btn p" type="button" data-a="plan" ${L.planOk ? 'aria-disabled="true"' : ''}>${L.planOk ? '일정 확정됨' : '일정 확정'}</button></div>`;
  };

  // ---- 8 담당자 추가·업무 배정 ----
  const s8 = () => {
    if (!L.members.length) return `${head('담당자 추가·업무 배정')}${ctxStrip()}<div class="empty"><b>아직 담당자가 없습니다</b><p>직군별 담당자를 추가하면 업무와 필요한 문서가 배정됩니다.</p><button class="btn p" type="button" data-a="aiassign">AI 배정 제안 받기</button></div>`;
    return `${head('담당자 추가·업무 배정')}${ctxStrip()}
    <div class="l-g2 l-mem"><div class="card" style="gap:8px"><h3>담당자</h3>
      ${L.members.map((m, i) => `<div class="row">${rchip(m.role)}<span class="sp small">${esc(m.name)}</span>${m.joined ? '<span class="chip ok">참여 중</span>' : `<button type="button" class="chip l-inv ${m.invited ? 'go' : 'warn'}" data-a="minv" data-i="${i}" aria-pressed="${!!m.invited}">${m.invited ? '초대함(가상)' : '초대 전'}</button>`}</div>`).join('')}
      ${L.adding ? `<div class="l-add"><input class="fld" aria-label="이름" placeholder="예) 디자인 담당 B" data-k="newName" value="${esc(L.newName)}"><select class="fld" aria-label="직군" data-k="newRole" data-re>${TEAM_OF().map(r => `<option ${L.newRole === r ? 'selected' : ''}>${esc(r)}</option>`).join('')}</select><div class="row"><button class="btn s p" type="button" data-a="madd">추가</button><button class="btn s" type="button" data-a="mcancel">취소</button></div></div>` : '<button class="btn s" type="button" data-a="mopen">담당자 추가</button>'}</div>
      <div class="card"><div class="row"><h3>업무 배정</h3><span class="sp"></span>${L.assignOk ? '<span class="chip ok">배정 확정</span>' : '<span class="chip warn">AI 제안 · 미확정</span>'}</div>
        <table class="tbl"><thead><tr><th>업무</th><th style="width:170px">담당자 (바꾸기)</th><th>다음 담당자에게 넘길 문서·형식</th></tr></thead><tbody>
        ${L.tasks.map((t, i) => `<tr><td>${rchip(t.role)} ${esc(t.name)}</td><td><select class="fld" aria-label="${esc(t.name)} 담당자" data-k="tasks.${i}.owner" data-re><option value="">선택 안 함</option>${L.members.map(m => `<option value="${m.id}" ${t.owner === m.id ? 'selected' : ''}>${esc(m.name)}${m.role !== t.role ? ' (직군 다름)' : ''}</option>`).join('')}</select></td><td class="sub">${esc(t.doc)}</td></tr>`).join('')}</tbody></table>
        ${unassigned() ? `<div class="err-t small">담당자가 없는 업무가 ${unassigned()}개 있습니다.</div>` : ''}
        <div class="sub small">앞 업무 담당자가 산출물을 올리고 완료하면 다음 담당자에게 자동 요청이 갑니다(칸반 연동은 데모 이후).</div></div></div>
    <div class="row"><span class="sp"></span><button class="btn p" type="button" data-a="assign" ${!L.assignOk && !unassigned() ? '' : 'aria-disabled="true"'}>${L.assignOk ? '배정 확정됨' : '배정 확정'}</button></div>`;
  };

  // ---- 9 일정 관리·프로젝트 시작 ----
  const checks = () => [
    { ok: !!C.sentence, t: '문제 문장 확정', s: '1단계', go: null }, { ok: true, t: '분석 결과 확인', s: '3단계 G1', go: null },
    { ok: L.agreed && L.direction !== 'stop', t: '개선 방향 합의', s: '5단계 G2', go: 'report' }, { ok: L.prd.approved, t: 'PRD 승인', s: '6단계 G3', go: 'prd' },
    { ok: L.planOk, t: '일정 확정', s: '7단계', go: 'plan' }, { ok: L.assignOk, t: '담당자 배정', s: '8단계', go: 'team' },
  ];
  const s9 = () => {
    const ck = checks(), bad = ck.find(c => !c.ok), all = !bad;
    const next3 = L.tasks.slice().sort((a, b) => a.start < b.start ? -1 : 1).slice(0, 3), n = new Set(L.tasks.map(t => t.owner).filter(Boolean)).size;
    return `${head('일정 관리·프로젝트 시작')}${ctxStrip()}
    ${L.started ? `<div class="banner ok"><div><b>프로젝트를 시작했습니다.</b><br>담당자 ${n}명에게 시작 알림이 갑니다(가상, 실제 발송 없음). 이 화면이 칸반 보드로 바뀌고, 왼쪽 준비 단계(1~8)는 접힙니다.</div></div>`
      : bad ? `<div class="banner warn"><div><b>시작 전 확인이 남았습니다.</b><br>"${bad.t}"이(가) 끝나지 않았습니다. ${bad.s}에서 마쳐 주세요.</div><span class="sp"></span>${bad.go ? `<button class="btn s" type="button" data-go="${bad.go}">${bad.s.split(' ')[0]}로 이동</button>` : ''}</div>` : ''}
    <div class="l-g2" style="grid-template-columns:1fr 1fr"><div class="card"><h3>시작 전 점검</h3>${ck.map(c => `<div class="row"><span class="chip ${c.ok ? 'ok' : 'bad'}">${c.ok ? '완료' : '미완료'}</span><span>${c.t} <span class="sub small">${c.s}</span></span></div>`).join('')}</div>
      <div class="card"><h3>일정 관리</h3><table class="tbl"><thead><tr><th>다음 업무</th><th>시작</th><th>마감</th></tr></thead><tbody>${next3.map(t => `<tr><td>${esc(t.name)}${t.owner ? ` <span class="sub small">${esc(mem(t.owner).name)}</span>` : ''}</td><td>${mdw(t.start)}</td><td>${mdw(t.end)}</td></tr>`).join('')}</tbody></table>
        ${['마감 하루 전 담당자에게 알림', '업무 완료 시 다음 담당자에게 자동 요청', '주간 진행 요약 받기'].map((t, i) => `<label class="chk ${L.notif[i] ? 'on' : ''}" tabindex="0"><input type="checkbox" hidden data-a="notif" data-i="${i}" ${L.notif[i] ? 'checked' : ''}><i>✓</i><div>${t} ${i < 2 ? '<span class="chip">가상</span>' : ''}</div></label>`).join('')}</div></div>
    <div class="row"><span class="sp"></span><button class="btn p" type="button" data-a="start" ${all && !L.started ? '' : 'aria-disabled="true"'}>${L.started ? '시작됨' : '프로젝트 시작하기'}</button></div>`;
  };

  // ---- 진행 현황(9단계에서 [프로젝트 시작하기] 뒤. 10단계가 아니라 9단계 화면이 바뀜. 모두 가상 값, 오늘 = 데모용 날짜) ----
  // 오늘 = L.today(데모용 가상 날짜). 진행 현황의 [1주 넘기기]·[마감 다음 날로]로 바꿔 종료 단계까지 볼 수 있다
  const dstat = t => { const T = L.today; return T > t.end ? { s: '완료', p: 100 } : T < t.start ? { s: '예정', p: 0 } : { s: '진행', p: Math.min(99, Math.round((off(T) - off(t.start) + 1) / span(t) * 100)) }; };
  // 시작한 뒤에는 칸반 카드 상태(t.st)가 기준. 날짜 버튼을 누르면 날짜로 다시 맞춘다
  const KCOLS = ['할 일', '진행 중', '검토', '완료'];
  const fromDate = t => ({ 예정: '할 일', 진행: '진행 중', 완료: '완료' })[dstat(t).s];
  const stat = t => !L.started || !t.st ? dstat(t) : t.st === '완료' ? { s: '완료', p: 100 } : t.st === '검토' ? { s: '검토', p: 95 } : t.st === '진행 중' ? { s: '진행', p: Math.max(10, Math.min(90, dstat(t).p || 10)) } : { s: '예정', p: 0 };
  const setStFromDate = () => L.tasks.forEach(t => { t.st = fromDate(t); });
  const lastEnd = () => L.tasks.reduce((m, t) => t.end > m ? t.end : m, L.tasks[0].end);
  const allTasksDone = () => L.tasks.every(t => stat(t).s === '완료');
  const SC = { 완료: 'ok', 진행: 'go', 예정: '', 검토: 'warn' };
  const kanban = () => {
    const nextOwner = i => { const rest = L.tasks.map((t, k) => [t, k]).filter(([t, k]) => k !== i && t.st !== '완료').sort((a, b) => a[0].start < b[0].start ? -1 : 1)[0]; return rest ? rest[0] : null; };
    return `<div class="l-kb">${KCOLS.map(c => { const cards = L.tasks.map((t, i) => [t, i]).filter(([t]) => t.st === c);
      return `<div class="l-kc" data-col="${c}"><div class="l-kh"><b>${c}</b><span class="chip ${({ '진행 중': 'go', 검토: 'warn', 완료: 'ok' })[c] || ''}">${cards.length}</span></div>
        ${cards.map(([t, i]) => { const nx = nextOwner(i); return `<div class="l-kd" draggable="true" data-ki="${i}" tabindex="0" aria-label="${esc(t.name)} 카드, ${c}">
          <div class="row">${rchip(t.role)}<span class="sp"></span><span class="sub small">~ ${mdw(t.end)}</span></div><b>${esc(t.name)}</b>
          <div class="sub small">담당 ${esc(t.owner ? mem(t.owner).name : '미정')} · 올릴 산출물: ${esc(t.doc)}</div>
          ${nx && c !== '완료' ? `<div class="sub small">다음 업무: ${esc(nx.name)}</div>` : ''}
          <div class="row l-kmv"><button class="btn s" type="button" data-a="kmv" data-i="${i}" data-v="-1" ${c === KCOLS[0] ? 'aria-disabled="true"' : ''} aria-label="이전 상태로">◀</button><span class="sp"></span><button class="btn s" type="button" data-a="kmv" data-i="${i}" data-v="1" ${c === '완료' ? 'aria-disabled="true"' : ''} aria-label="다음 상태로">▶</button></div></div>`; }).join('') || '<div class="l-kempty sub small">여기로 카드를 끌어 놓으세요</div>'}</div>`; }).join('')}</div>`;
  };
  // 간트에서 고른 업무(L.gsel, 기본 = 다음 할 일): 앞·뒤 업무와 담당자·일정·산출물·다음 전달 정보
  // 첫 업무 앞에는 업무 대신 준비 단계(1~8)가 있다: 문제 → 데이터 → 분석 → 가설 → 보고 → PRD → 일정 → 담당자 순서로 무엇을 정했는지
  const prepTrail = () => {
    const top = C.items.slice().sort((a, b) => b.count - a.count).slice(0, 3), ok = C.sel.filter((_, i) => L.verdicts[i] === '맞음').length;
    const own = [...new Set(L.tasks.map(t => t.owner).filter(Boolean))].length;
    const rows = [
      ['problem', '1 문제 입력', '문제 문장', esc(C.sentence)],
      ['data', '2 데이터 상담', '확인한 데이터', `상담(CS) 기록 ${(C.total || 0).toLocaleString()}건 · 분류 가능 ${(C.den || 0).toLocaleString()}건 (개인정보 열 없음 확인)`],
      ['analysis', '3 1차 분석', '많이 나온 문의', top.map(x => `${esc(x.label)} ${x.pct}%`).join(' · ')],
      ['hyp', '4 가설·검증', '세운 가설', C.sel.map(h => `<span class="mono">${esc(h.id)}</span> ${esc(h.title)}`).join('<br>')],
      ['report', '5 1차 보고', '판정과 방향', `맞음 ${ok} / ${C.sel.length} · ${esc(DIRS[L.direction] || '방향 미정')}`],
      ['prd', '6 PRD 초안', 'PRD', L.prd.approved ? 'CEO 승인됨 · 이 업무(PRD 컨펌·배포)의 입력 문서' : '승인 전'],
      ['plan', '7 프로젝트 생성', '업무와 일정', `업무 ${L.tasks.length}개 · ${md(L.tasks[0].start)} ~ ${md(lastEnd())}${L.planOk ? ' · 확정' : ''}`],
      ['team', '8 담당자 배정', '담당자', `${own}명 배정${L.assignOk ? ' · 확정' : ''}`],
    ];
    const open = L.trailOpen !== false; // 기본 펼침
    return `<div class="card"><button type="button" class="l-acc" data-a="trail" aria-expanded="${open}"><h3>이 업무까지 온 과정</h3><span class="sub small">프로젝트를 시작하기 전 1~8단계에서 정한 내용 ${rows.length}개${open ? ' · 단계를 누르면 그 화면을 다시 봅니다' : ''}</span><span class="sp"></span><span class="l-acc-t">${open ? '접기' : '펼치기'}<svg class="l-acc-c" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></span></button>
      ${open ? `<ol class="l-trail">${rows.map(([id, st, k, v]) => `<li><button type="button" class="l-trs" data-go="${id}">${st}</button><div><span class="sub small">${k}</span><div>${v}</div></div></li>`).join('')}
      <li class="now"><span class="l-trs">→ 지금</span><div><span class="sub small">첫 업무</span><div><b>${esc(L.tasks[0].name)}</b> · 확정된 PRD를 팀에 배포합니다</div></div></li></ol>` : ''}</div>`;
  };
  const flow = (S, ni) => {
    if (L.gsel == null || !L.tasks[L.gsel]) L.gsel = ni < 0 ? 0 : ni;
    const i = L.gsel, t = L.tasks[i], ord = L.tasks.map((_, k) => k).sort((a, b) => L.tasks[a].start < L.tasks[b].start ? -1 : L.tasks[a].start > L.tasks[b].start ? 1 : a - b), oi = ord.indexOf(i), pi = ord[oi - 1], xi = ord[oi + 1], pv = L.tasks[pi], nx = L.tasks[xi], who = x => x.owner ? mem(x.owner).name : '미정';
    const left = off(t.end) - off(L.today), when = S[i].s === '완료' ? '완료됨' : left < 0 ? `마감 ${-left}일 지남` : left === 0 ? '오늘 마감' : `마감까지 ${left}일`;
    const mini = (x, k, lab) => x ? `<button type="button" class="l-fc" data-a="gsel" data-i="${k}"><span class="sub small">${lab}</span><div>${rchip(x.role)} <b>${esc(x.name)}</b></div><div class="sub small">${esc(who(x))} · <span class="chip ${SC[S[k].s]}">${S[k].s}</span> · ${md(x.start)}~${md(x.end)}</div></button>` : `<div class="l-fc l-fnone"><span class="sub small">${k < 0 ? '이전 · 준비 단계' : lab}</span><div class="sub small">${k < 0 ? '1~8단계(문제 → 데이터 → 분석 → 가설 → 보고 → PRD → 일정 → 담당자). 아래에 순서대로 있습니다' : '마지막 업무입니다. 끝나면 프로젝트 종료로 넘어갑니다'}</div></div>`;
    const row = (k, v) => `<tr><th>${k}</th><td>${v}</td></tr>`;
    return `<div class="card l-next"><div class="row"><h3>${i === ni ? '다음 할 일' : '선택한 업무'}</h3>${AIC}<span class="sp"></span><span class="sub small">간트 막대나 업무 이름을 누르면 바뀝니다</span></div>
      <div class="l-flow">${mini(pv, pi ?? -1, `이전 업무 · ${pv ? pv.role : ''}`)}<span class="l-arw" aria-hidden="true">→</span>
        <div class="l-fc l-fcur"><span class="sub small">지금 보는 업무</span><div>${rchip(t.role)} <b>${esc(t.name)}</b></div><div class="sub small">${esc(who(t))} · <span class="chip ${SC[S[i].s]}">${S[i].s} ${S[i].p}%</span></div></div>
        <span class="l-arw" aria-hidden="true">→</span>${nx ? mini(nx, xi, `다음 업무 · ${nx.role}`) : (d => `<button type="button" class="l-fc" data-go="deliver"><span class="sub small">다음 · 11단계</span><div><span class="chip">전체 파트</span> <b>${d.name}</b></div><div class="sub small">${md(d.start)}~${md(d.end)} · ${esc(d.doc)}</div></button>`)(DLV())}</div></div>
    <div class="card" style="padding:0"><table class="tbl l-dtl"><tbody>
      ${row('담당자 · 현재 작업', `<div class="row">${rchip(t.role)} <b>${esc(who(t))}</b> · ${esc(t.name)} · <span class="chip ${SC[S[i].s]}">${S[i].s}</span> 진행률 ${S[i].p}%<span class="sp"></span>${S[i].s === '완료' ? '<span class="chip ok">완료됨</span>' : `<button class="btn p s" type="button" data-a="tdone" data-i="${i}">완료</button>`}</div>`)}
      ${row('일정', `${mdw(t.start)} ~ ${mdw(t.end)} (${span(t)}일) · ${when}`)}
      ${row('받은 산출물', pv ? `${esc(pv.doc)} <span class="sub small">← ${esc(who(pv))} (${pv.role})</span>` : '<span class="sub">없음 (첫 업무)</span>')}
      ${row('올릴 산출물', esc(t.doc))}
      ${row('다음 전달', nx ? `<b>${esc(who(nx))}</b> · ${nx.role}팀 · ${esc(nx.name)} <span class="sub small">완료하면 자동 요청(가상)</span>` : `<b>전체 파트</b> · 산출물 등록 (${md(DLV().start)}~${md(DLV().end)}) <span class="sub small">이 업무의 산출물도 여기에 올립니다</span>`)}
    </tbody></table></div>
    ${i === 0 ? prepTrail() : ''}
`;
  };
  const sP = () => {
    const S = L.tasks.map(stat), cnt = k => S.filter(x => x.s === k).length, all = Math.round(S.reduce((a, x) => a + x.p, 0) / S.length);
    const ni = S.findIndex(x => x.s !== '완료'), nt = L.tasks[ni], who = nt && nt.owner ? mem(nt.owner).name : '담당자';
    const tabs = `<div class="l-tabs">${[['gantt', '간트 · 일정'], ['kanban', '칸반 보드']].map(([k, t]) => `<button type="button" class="${(L.v9 || 'gantt') === k ? 'on' : ''}" data-a="v9" data-v="${k}">${t}</button>`).join('')}</div>`;
    const sum = `<span class="sub small">오늘 ${mdw(L.today)}(데모용 가상 날짜) · 전체 ${all}% · 완료 ${cnt('완료')} · 진행 ${cnt('진행')} · 검토 ${cnt('검토')} · 할 일 ${cnt('예정')}</span>`;
    if (L.v9 === 'kanban') return `${head('칸반 보드', '', HIST)}${tabs}
    <div class="row"><h3 style="margin:0">${esc(L.pname)}</h3><span class="chip go">진행 중</span><span class="sp"></span>${sum}</div>
    ${allTasksDone() ? `<div class="banner ok"><div><b>업무 ${L.tasks.length}개가 모두 완료됐습니다.</b><br>아래 [다음: 프로젝트 종료]에서 종료 점검을 시작하세요.</div></div>` : ''}
    ${kanban()}
    ${aiBox('카드를 끌어 다른 칸에 놓거나 ◀ ▶ 버튼으로 상태를 바꿉니다. 완료로 옮기면 다음 업무 담당자에게 요청이 갑니다(가상).')}`;
    return `${head('간트 · 일정', '', HIST)}${tabs}
    <div class="card"><div class="row"><h3>${esc(L.pname)}</h3><span class="chip go">진행 중</span><span class="sp"></span>${sum}</div>
      ${gantt(L.today, stat)}<div class="row"><span class="sub small">세로 선은 오늘, 막대 아래 줄은 진행률입니다. 상태와 진행률은 모두 가상 값입니다.</span><span class="sp"></span><span class="sub small">데모 날짜</span><button class="btn s" type="button" data-a="today" data-v="week" ${allTasksDone() ? 'aria-disabled="true"' : ''}>1주 넘기기</button><button class="btn s" type="button" data-a="today" data-v="end" ${allTasksDone() ? 'aria-disabled="true"' : ''}>마감 다음 날로</button></div></div>
    ${allTasksDone() ? `<div class="banner ok"><div><b>업무 ${L.tasks.length}개가 모두 끝났습니다.</b><br>아래 [다음: 프로젝트 종료]에서 종료 점검을 시작하세요.</div></div>` : ''}
    ${flow(S, ni)}
    ${aiBox('실제 진행 데이터가 아니라 데모용 가상 값입니다. 실제 제품에서는 담당자가 산출물을 올리고 완료를 눌러 상태가 바뀝니다. 칸반과 실제 알림은 데모 범위 밖입니다.')}`;
  };

  // ---- 10~13단계 공통 ----
  const locked = (t, why, go, goT) => `${head(t)}${ctxStrip()}<div class="empty"><b>${why}</b><p>앞 단계를 마치면 이 화면이 열립니다.</p><button class="btn p" type="button" data-go="${go}">${goT}</button></div>`;
  const seg = (a, i, opts, val) => `<span class="l-seg">${opts.map(v => `<button type="button" class="${val === v ? 'on' : ''}" data-a="${a}" data-i="${i}" data-v="${v}" aria-pressed="${val === v}">${v}</button>`).join('')}</span>`;
  const chkBox = (a, v, on, html) => `<label class="chk ${on ? 'on' : ''}" tabindex="0"><input type="checkbox" hidden data-a="${a}" data-v="${v}" ${on ? 'checked' : ''}><i>✓</i><div>${html}</div></label>`;

  // ---- 10 프로젝트 종료 (가이드: 출시 확대 판단 · 운영 인계) ----
  const closeChecks = () => [
    { ok: allTasksDone(), t: `업무 ${L.tasks.length}개 모두 완료`, s: '9단계 진행 현황', go: 'start' },
    { ok: true, t: '열린 차단(P1) 결함 0건', s: 'QA · 가상 값. P2 2건은 백로그로 넘김' },
    { ok: L.close.ops, t: '운영 인계: FAQ·인계 기준이 PRD 정책과 맞음', s: '운영·CS 확인', k: 'ops' },
    { ok: L.close.rollback, t: '되돌리기(롤백) 방법 확인', s: '개발·QA', k: 'rollback' },
  ];
  const closeReady = () => closeChecks().every(c => c.ok);
  // 10단계 종료 화면 정보(방법론 14 출시 준비 · 15 배포 · 16 운영 모니터링). 모든 값은 가상
  const SLIP = [0, 1, 2, 0, 0, 1, 3, 2, 5, 0, 1, 0, 0, 2, 0]; // 업무별 실제 마감 - 계획 마감(일, 가상)
  // 운영 이관 산출물: 운영팀이 넘겨받아 혼자 운영할 수 있게 하는 문서 묶음과 형식(필수 항목). 상태는 가상
  const OPS = [
    ['운영 매뉴얼', '문서', '서비스 개요 · 화면/기능 목록 · 일상 운영 절차 · 장애 대응과 되돌리기 절차 · 연락처', '개발 · 기획', 'ok'],
    ['FAQ · 상담 스크립트', '문서 또는 시트', '질문 · 답변 · 근거 정책(PRD 항목 번호) · 상담원에게 넘기는 기준', '운영·CS · 기획', 'ops'],
    ['문의 분류 기준표', '시트', '분류명 · 정의 · 예시 문의 · 담당 팀 (1차 분석과 같은 기준)', '기획', 'ok'],
    ['모니터링 대시보드 · 알림 기준', 'URL', '대시보드 주소 · 지표 정의(분자/분모/기간) · 알림 기준값 · 알림 받는 사람', '그로스 · 개발', 'ok'],
    ['배포 · 구성 정보', '문서', '버전 · 기능 플래그 · 환경 · 되돌리기 방법과 시험 결과', '개발', 'ok'],
    ['알려진 이슈 목록', '시트', '이슈 · 등급(P1/P2) · 우회 방법 · 담당 · 처리 예정일', 'QA', 'ok'],
    ['담당 · 연락 체계', '표', '업무 · 책임자 · 승인자 · 문의처 · 근무 시간 밖 연락 방법', '기획', 'ok'],
    ['인수 확인서', '문서 (서명)', '인계 범위 · 남은 이슈 · 인수 조건 · 인수자 서명과 날짜', '운영·CS 팀장', 'sign'],
  ];
  const opsDocs = rel => {
    const st = k => k === 'ok' ? ['ok', '준비됨'] : k === 'ops' ? (L.close.ops ? ['ok', '준비됨'] : ['warn', '정책 대조 중']) : (L.close.done ? ['ok', '서명됨'] : ['', '종료 기록 때 서명']);
    const n = OPS.filter(o => st(o[4])[0] === 'ok').length, open = L.opsOpen;
    return `<div class="card" style="padding-bottom:6px"><div class="row"><h3>운영 이관 산출물</h3><span class="sub small">운영·CS팀(김OO 팀장)이 넘겨받아 혼자 운영할 수 있게 하는 문서와 형식 · 인계일 ${mdw(addD(rel, 3))}</span><span class="sp"></span><span class="chip ${n === OPS.length ? 'ok' : 'warn'}">${n} / ${OPS.length} 준비</span></div>
      <table class="tbl"><thead><tr><th>산출물</th><th style="width:110px">형식</th><th>꼭 들어갈 항목</th><th style="width:120px">작성</th><th style="width:150px">상태</th></tr></thead><tbody>
      ${OPS.map(([nm, f, need, who, k], i) => { const [c, lb] = st(k); return `<tr><td><b style="font-weight:600">${nm}</b></td><td>${f}</td><td class="sub small">${need}</td><td>${who}</td><td><span class="chip ${c}">${lb}</span> <button class="btn s" type="button" data-a="opsfmt" data-i="${i}">${open === i ? '닫기' : '양식'}</button></td></tr>${open === i ? `<tr><td colspan="5"><div class="l-opsf"><b>${nm} 양식</b>${need.split(' · ').map((h, j) => `<div><span class="mono">${j + 1}.</span> ${h} <span class="sub small">— 작성할 내용</span></div>`).join('')}<div class="sub small">실제 제품에서는 이 양식을 문서로 내려받거나 드라이브에 바로 만듭니다(가상).</div></div></td></tr>` : ''}`; }).join('')}
      </tbody></table></div>`;
  };
  const closeInfo = () => {
    const rel = lastEnd(), judge = addD(rel, 28);
    const mon = [['오류율', '0.4% → 0.3%', 'ok', '평소 범위'], ['장애', '0건', 'ok', '배포 후 7일'], ['일정 관련 문의', '하루 41건 → 33건', 'ok', '줄어드는 중 · 판정은 기간이 찬 뒤'], ['지표 데이터 수집', '정상', 'ok', '안내 화면 조회 · 문의 분류 이벤트'], ['고객 불만(가드레일)', '변화 없음', 'ok', '상담 만족도 4.1 → 4.1']];
    const plan = L.tasks.map((t, i) => { const d = SLIP[i] || 0; return `<tr><td>${rchip(t.role)} ${esc(t.name)}</td><td>${md(t.end)}</td><td>${md(addD(t.end, d))}</td><td>${d ? `<span class="chip warn">+${d}일</span>` : '<span class="chip ok">제때</span>'}</td></tr>`; }).join('');
    const late = SLIP.reduce((a, b) => a + b, 0);
    return `<div class="l-g2 l-cl" style="grid-template-columns:1fr 1fr">
      <div class="card"><h3>배포 기록</h3><table class="tbl l-dtl"><tbody>
        <tr><th>배포 일시</th><td>${mdw(rel)} 10:00</td></tr><tr><th>범위</th><td>단계적 배포 30% → 100% (2일)</td></tr><tr><th>버전</th><td>v1.3.0 · 일정 안내 화면</td></tr><tr><th>되돌리기</th><td>플래그로 이전 화면 복구 가능 · 시험함</td></tr></tbody></table></div>
      <div class="card"><h3>테스트 결과</h3><table class="tbl l-dtl"><tbody>
        <tr><th>수용 기준 충족</th><td>18 / 19 (95%) · 남은 1개는 P2</td></tr><tr><th>남은 결함</th><td>차단(P1) 0 · P2 2건 → 백로그</td></tr><tr><th>계측 확인</th><td>8단계에서 정한 지표 2개 수집 확인</td></tr><tr><th>CS 안내 준비</th><td>FAQ 3개 · 상담 문구 수정</td></tr></tbody></table></div></div>
      <div class="card" style="padding-bottom:6px"><div class="row"><h3>배포 직후 운영 모니터링</h3><span class="sub small">성과 판정이 아니라 배포 뒤 문제가 없는지 확인합니다</span><span class="sp"></span><span class="chip ok">모두 정상</span></div>
        <table class="tbl"><thead><tr><th>확인 항목</th><th>배포 전 → 후</th><th>상태</th><th>메모</th></tr></thead><tbody>${mon.map(([k, v, c, n]) => `<tr><td>${k}</td><td>${v}</td><td><span class="chip ${c}">정상</span></td><td class="sub">${n}</td></tr>`).join('')}</tbody></table></div>
    <div class="l-g2" style="grid-template-columns:1.2fr 1fr">
      <div class="card" style="padding-bottom:6px"><div class="row"><h3>일정 실적</h3><span class="sp"></span>${late ? `<span class="chip warn">전체 ${Math.max(...SLIP)}일 지연</span>` : '<span class="chip ok">계획대로</span>'}</div>
        <table class="tbl"><thead><tr><th>업무</th><th>계획 마감</th><th>실제 마감</th><th>차이</th></tr></thead><tbody>${plan}</tbody></table>
        <div class="sub small">지연 이유: 개발 · 일정 안내 문구 검토가 하루씩 늘어남 (결정·변경 이력 2건)</div></div>
      <div class="card"><h3>남은 일 · 백로그 이관</h3>
        <div class="sub small">백로그로 넘기는 일</div>
        ${['P2 · 안내 화면 날짜 표기가 일부 기기에서 줄바꿈됨', 'P2 · 일정 변경 알림 문구 길이 줄이기', '후속 · 상담 예약 변경 기능 (H-3, 이번 범위 제외)'].map(t => `<div class="row"><span class="chip">이관</span><span>${t}</span></div>`).join('')}
        <div class="sub small">이관한 일은 백로그 담당(프로덕트 리드)이 다음 계획 때 우선순위를 다시 정합니다.</div></div></div>
    ${opsDocs(rel)}
    <div class="banner"><div><b>성과 판정은 아직 아닙니다.</b> 8단계에서 정한 판정 기간(출시 후 4주)이 ${mdw(judge)}에 찹니다. 그때 12단계 종료 보고에서 목표 대비 결과를 판정합니다.</div></div>`;
  };
  const s10 = () => {
    if (!L.started) return locked('프로젝트 종료', '아직 프로젝트를 시작하지 않았습니다', 'start', '9단계로 이동');
    const ck = closeChecks(), bad = ck.find(c => !c.ok), D = L.close;
    return `${head('프로젝트 종료', 'G5 종료 판단')}${ctxStrip()}
    ${D.done ? `<div class="banner ok"><div><b>프로젝트 종료를 기록했습니다.</b><br>다음은 파트별 산출물 등록입니다. 운영은 운영·CS 칸반으로 넘어갑니다(가상).</div></div>`
      : bad ? `<div class="banner warn"><div><b>종료 전 확인이 남았습니다.</b><br>"${bad.t}"이(가) 끝나지 않았습니다.</div><span class="sp"></span>${bad.go ? `<button class="btn s" type="button" data-go="${bad.go}">진행 현황으로 이동</button>` : ''}</div>` : ''}
    ${closeInfo()}
    <div class="l-g2" style="grid-template-columns:1fr 1fr"><div class="card"><h3>종료 점검</h3>
      ${ck.map(c => c.k ? chkBox('cchk', c.k, c.ok, `${c.t} <span class="sub small">${c.s}</span>`) : `<div class="row"><span class="chip ${c.ok ? 'ok' : 'bad'}">${c.ok ? '완료' : '미완료'}</span><span>${c.t} <span class="sub small">${c.s}</span></span></div>`).join('')}
      <div class="sub small">체크 항목은 담당 파트에 확인받은 뒤 직접 체크합니다.</div></div>
      <div class="card"><h3>종료 판단 (사람이 결정)</h3>
        ${[['end', '종료: 결과를 정리하고 운영으로 넘김'], ['extend', '연장: 남은 일을 끝내고 다시 판단']].map(([k, t]) => `<button type="button" class="l-opt ${D.dec === k ? 'on' : ''}" role="radio" aria-checked="${D.dec === k}" data-a="cdec" data-v="${k}"><i></i><span>${t}</span></button>`).join('')}
        ${D.dec === 'extend' ? `<div class="banner warn"><div>연장하면 7단계에서 일정을 다시 잡고 확정해야 합니다.</div><span class="sp"></span><button class="btn s" type="button" data-go="plan">7단계로 이동</button></div>` : ''}
        ${aiBox('안전 기준(차단 결함 · 되돌리기)과 성과 목표는 나눠서 봅니다. 성과 목표 미달은 종료를 막는 이유가 아니라 종료 보고에서 판정할 항목입니다.')}</div></div>
    <div class="row"><span class="sp"></span><button class="btn p" type="button" data-a="closeit" ${closeReady() && D.dec === 'end' && !D.done ? '' : 'aria-disabled="true"'}>${D.done ? '종료 기록됨' : '프로젝트 종료 기록'}</button></div>`;
  };

  // ---- 11 파트별 산출물 등록 ----
  const SAMPLE_DOC = ['PRD_v1.2_확정본.pdf', '운영정책서_v1.docx', '화면기획서_v2.pdf', 'TC_v1.xlsx', '플랫폼_화면시안.html', '이벤트웹_시안.fig', 'API명세_v1.yaml · PR #128', 'SDK_v0.9_연동가이드.pdf', 'PR #141 · CMS 변경 화면 5개', 'SDK_테스트결과.pdf', '통합테스트_결과보고.pdf', '버전별_테스트결과.xlsx', '지표대시보드_링크', '타깃세그먼트_캠페인안.pptx', '출시전후_지표비교.xlsx'];
  const DST = { none: ['', '미등록'], sub: ['warn', '제출됨 · 확인 전'], ok: ['ok', '확인됨'] };
  const syncDeliv = () => { if (L.deliv.length !== L.tasks.length) L.deliv = L.tasks.map(() => ({ name: '', items: [], st: 'none' })); L.deliv.forEach(d => { if (!d.items) d.items = []; }); };
  // 산출물은 여러 개: 문서 · 이미지 · URL · 드라이브 (데모라 이름만 남김)
  const DK = { doc: '문서', img: '이미지', url: 'URL', drive: '드라이브' };
  const DRIVE_DOCS = ['방문판매_CS개선_PRD_확정본 (Google Docs)', '일정안내_화면시안 (Figma)', '출시전후_지표비교 (Google Sheets)', 'QA_결과보고 (OneDrive)'];
  const kindOf = n => /^https?:|^PR #/.test(n) ? 'url' : /\.(png|jpe?g|gif|webp)$/i.test(n) ? 'img' : /\((Google|Figma|OneDrive)/.test(n) ? 'drive' : 'doc';
  const addDeliv = (i, kind, name) => { const d = L.deliv[i], n = (name || '').trim(); if (!n || d.items.some(x => x.n === n)) return false; d.items.push({ k: kind, n }); d.name = d.items.map(x => x.n).join(', '); if (d.st === 'ok') d.st = 'sub'; return true; };
  const delivCell = (d, i) => { const A = L.dAdd && L.dAdd.i === i ? L.dAdd.k : '';
    return `<div class="l-dv">${d.items.map((x, k) => `<span class="chip l-dvi"><b>${DK[x.k]}</b>${esc(x.n)}${d.st === 'ok' ? '' : `<button type="button" data-a="ddel" data-i="${i}" data-v="${k}" aria-label="${esc(x.n)} 빼기">✕</button>`}</span>`).join('') || '<span class="sub small">아직 없습니다</span>'}</div>
      ${d.st === 'ok' ? '' : `<div class="l-dva"><label class="btn s">+ 문서<input type="file" multiple hidden data-dk="doc" data-i="${i}" accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.csv,.html,.md,.zip"></label><label class="btn s">+ 이미지<input type="file" multiple hidden data-dk="img" data-i="${i}" accept="image/*"></label><button class="btn s ${A === 'url' ? 'on' : ''}" type="button" data-a="dadd" data-i="${i}" data-v="url">+ URL</button><button class="btn s ${A === 'drive' ? 'on' : ''}" type="button" data-a="dadd" data-i="${i}" data-v="drive">+ 드라이브</button></div>
      ${A === 'url' ? `<div class="row"><input class="fld" id="dUrl" placeholder="https://… (위키 · PR · 배포 주소 · 대시보드)" style="flex:1"><button class="btn s p" type="button" data-a="durl" data-i="${i}">추가</button></div>` : ''}
      ${A === 'drive' ? `<div class="l-dvd">${DRIVE_DOCS.map(n => `<button type="button" data-a="ddrive" data-i="${i}" data-v="${esc(n)}" ${d.items.some(x => x.n === n) ? 'aria-disabled="true"' : ''}>${esc(n)}</button>`).join('')}<span class="sub small">연결된 드라이브(가상)</span></div>` : ''}`}`;
  };
  const delivDone = () => L.deliv.length > 0 && L.deliv.every(d => d.st === 'ok');
  const s11 = () => {
    if (!L.close.done) return locked('파트별 산출물 등록', '프로젝트 종료를 아직 기록하지 않았습니다', 'close', '10단계로 이동');
    syncDeliv();
    const n = L.deliv.filter(d => d.st === 'ok').length;
    return `${head('파트별 산출물 등록')}${ctxStrip()}
    <div class="card" style="padding:0"><div class="row" style="padding:12px 14px 0"><h3>산출물 ${n} / ${L.deliv.length} 확인</h3><span class="sp"></span><button class="btn s" type="button" data-a="dfill">샘플로 모두 채우기</button></div>
      <table class="tbl"><thead><tr><th>파트 · 업무</th><th>담당</th><th>올릴 산출물</th><th style="width:360px">산출물 (문서 · 이미지 · URL · 드라이브)</th><th style="width:170px">상태</th></tr></thead><tbody>
      ${L.tasks.map((t, i) => { const d = L.deliv[i], [c, lb] = DST[d.st]; return `<tr><td>${rchip(t.role)} ${esc(t.name)}</td><td>${esc(t.owner ? mem(t.owner).name : '–')}</td><td class="sub small">${esc(t.doc)}</td>
        <td>${delivCell(d, i)}</td>
        <td>${lb ? `<span class="chip ${c}">${lb}</span> ` : ''}${d.st === 'none' ? `<button class="btn s" type="button" data-a="dsub" data-i="${i}" ${d.items.length ? '' : 'aria-disabled="true"'}>제출</button>` : d.st === 'sub' ? `<button class="btn s p" type="button" data-a="dok" data-i="${i}">확인</button><button class="btn s" type="button" data-a="dback" data-i="${i}">반려</button>` : ''}</td></tr>`; }).join('')}</tbody></table></div>
    ${aiBox('파일 이름만으로는 내용을 판단하지 않습니다. 확인은 PM이 산출물을 열어 보고 누릅니다. 지표 비교 자료에는 분모(전체 건수)가 있는지 꼭 보세요. 실제 업로드는 데모 범위 밖입니다.')}`;
  };

  // ---- 12 종료 보고 (가이드: 안전 게이트와 성과 목표를 나눠 판정, 관찰 못 한 값은 추정하지 않음) ----
  const CRIT = () => [
    { g: '안전', t: '차단(P1) 결함 0건', a: '0건' }, { g: '안전', t: '되돌리기(롤백) 방법 확인', a: '확인함' },
    { g: '품질', t: '테스트 케이스 통과율 95% 이상', a: '97% (가상)' },
    { g: '성과', t: `"${top().label}" 재문의율 감소`, k: 'p1', ph: '예) 출시 전 18% → 후 12%' },
    { g: '성과', t: '상담 포기(이탈) 감소', k: 'p2', ph: '예) 측정 전 · D30 이후' },
  ];
  const JUDGE = ['충족', '미충족', '관찰 불가'], JC = { 충족: 'ok', 미충족: 'bad', '관찰 불가': 'warn' };
  const perf = () => CRIT().filter(c => c.k);
  const judged = () => perf().every(c => L.fin.j[c.k]);
  function finalText() {
    const P = perf(), lines = [`${L.pname} 종료 보고 (초안)`, `· 기간 ${md(P0)}~${md(lastEnd())}. 업무 ${L.tasks.length}개 완료, 파트별 산출물 ${L.deliv.length}건 확인.`,
      '· 안전·품질 기준: 모두 충족 (차단 결함 0건, 되돌리기 방법 확인, 테스트 통과율 97%).'];
    P.forEach(c => lines.push(`· 성과 ${c.t}: 실제 ${L.fin.a[c.k] ? L.fin.a[c.k] : '값 없음'} → ${L.fin.j[c.k]}`));
    C.sel.forEach((h, i) => lines.push(`· ${h.id} ${h.title}: ${L.verdicts[i] || '판정 없음'}`));
    if (P.some(c => L.fin.j[c.k] === '관찰 불가')) lines.push('· 관찰하지 못한 지표는 추정해 채우지 않았습니다. 후속 측정 일정을 잡아야 합니다.');
    if (P.some(c => L.fin.j[c.k] === '미충족')) lines.push('· 미충족 성과는 되돌릴 이유가 아니라 다음 개선의 근거입니다. 백로그로 넘깁니다.');
    lines.push('· 남은 일: P2 결함 2건, 운영 중 반복 문의는 백로그 후보로 넘깁니다.');
    return lines.join('\n');
  }
  const s12 = () => {
    if (!delivDone()) return locked('종료 보고', '파트별 산출물 확인이 끝나지 않았습니다', 'deliver', '11단계로 이동');
    const F = L.fin, ok = judged();
    if (ok && F.gen === 'idle') run('final', F, 'gen');
    if (ok && !F.custom) F.text = finalText();
    return `${head('종료 보고', 'G6 종료 보고 공유')}${ctxStrip()}
    <div class="card" style="padding:0"><div class="row" style="padding:12px 14px 0"><h3>기준 대조</h3><span class="sp"></span><span class="sub small">기준은 PRD 합의 원문 그대로 씁니다. 결과를 보고 기준을 바꾸지 않습니다</span></div>
      <table class="tbl"><thead><tr><th style="width:60px">구분</th><th>기준</th><th style="width:240px">실제 결과</th><th style="width:250px">판정</th></tr></thead><tbody>
      ${CRIT().map(c => `<tr><td><span class="chip">${c.g}</span></td><td>${esc(c.t)}</td><td>${c.k ? `<input class="fld" aria-label="${esc(c.t)} 실제 결과" placeholder="${c.ph}" data-k="fin.a.${c.k}" value="${esc(F.a[c.k] || '')}">` : esc(c.a)}</td>
        <td>${c.k ? `${F.j[c.k] ? '' : '<span class="chip warn">판정 필요</span> '}${seg('fj', c.k, JUDGE, F.j[c.k])}` : '<span class="chip ok">충족</span>'}</td></tr>`).join('')}</tbody></table></div>
    ${!ok ? `<div class="empty"><b>종료 보고 초안이 아직 없습니다</b><p>성과 목표 ${perf().length}개를 판정하면 AI가 초안을 씁니다. 값을 모르면 "관찰 불가"를 고르세요.</p></div>`
      : F.gen === 'running' ? skel('종료 보고 초안을 쓰고 있습니다') : F.gen === 'error' ? errBox('종료 보고 초안을 쓰지 못했습니다.', '판정 입력은 그대로 있습니다. 다시 요청해 주세요.', 'final') : `
    <div class="card"><div class="row"><h3>종료 보고 초안</h3>${AIC}<span class="sp"></span>${F.shared ? '<span class="chip ok">공유됨(가상)</span>' : '<span class="chip warn">공유 전</span>'}</div>
      ${F.edit ? `<textarea class="fld" rows="9" aria-label="종료 보고 초안" data-k="fin.text">${esc(F.text)}</textarea>` : `<div class="small l-pre">${esc(F.text)}</div>`}
      <div class="row"><button class="btn s" type="button" data-a="frewrite">AI로 다시 쓰기</button><button class="btn s" type="button" data-a="fedit">${F.edit ? '고치기 끝' : '직접 고치기'}</button></div></div>
    <div class="row"><span class="sp"></span><button class="btn p" type="button" data-a="fshare" ${F.shared ? 'aria-disabled="true"' : ''}>${F.shared ? '공유됨' : '종료 보고 공유(가상)'}</button></div>`}`;
  };

  // ---- 13 팀별 회고 (가이드: 리뷰 결정 RV와 회고 개선 행동 RA를 나눔, 행동 2개 이내 · 담당 · 확인 시점 · 성공 판단, 개인 지목 금지) ----
  const FB = {
    기획: ['모바일 앱을 범위에서 뺀 이유를 고객에게 설명할 자료가 없다', '목표 값이 "확인 필요"로 출시까지 남았다'],
    디자인: ['일정 안내 화면의 빈 상태 문구가 길다', '시안과 구현의 간격 차이 3곳'],
    개발: ['예약 변경 응답이 느린 구간이 있다(관찰)', '배포 전 점검표가 없어 하루 늦어졌다'],
    QA: ['정책 미정 시나리오 2건을 "차단"으로 남겼다', '회귀 테스트 범위가 문서로 남지 않았다'],
    그로스: ['출시 전 재문의율 기준값이 늦게 확정됐다', '지표 비교 자료에 처음에 분모가 빠져 있었다'],
  };
  const RA_EX = {
    기획: ['정책 질문은 답할 결정자와 기한을 PRD에 적는다', '기획', '다음 프로젝트 PRD에 결정자 칸이 채워짐'],
    디자인: ['시안에 간격 값을 토큰 이름으로 적는다', '디자인', '구현 비교에서 간격 차이 0곳'],
    개발: ['배포 전 점검표를 저장소에 두고 PR마다 체크한다', '개발', '배포 지연 0일'],
    QA: ['회귀 테스트 범위를 TC 표 첫 장에 적는다', 'QA', '다음 QA에서 범위 질문 0건'],
    그로스: ['기준값은 PRD 승인 전에 분모와 함께 확정한다', '그로스', 'PRD 승인 시점에 기준값·분모 있음'],
  };
  const RV = ['수정', '추가 조사', '유지', '보류'];
  const fb = r => FB[r] || ['다음 팀에 넘길 산출물 형식이 착수 전에 정해지지 않았다', '일정 변경 소식을 늦게 받아 하루 기다렸다'];
  const raEx = r => RA_EX[r] || ['넘길 산출물 형식을 착수 전에 받는 팀과 합의한다', r, '받는 팀의 형식 재요청 0건'];
  const teams = () => TEAM_OF().filter(r => L.tasks.some(t => t.role === r));
  const team = r => (L.retro.t[r] = L.retro.t[r] || { rv: fb(r).map(() => null), ra: [] });
  const blame = s => L.members.some(m => m.name && s.includes(m.name)) || /탓|잘못했|실수했/.test(s);
  const raOk = a => a.act.trim() && a.owner.trim() && a.when && a.ok.trim() && !blame(a.act + a.ok);
  const teamDone = r => { const T = team(r); return T.rv.every(Boolean) && T.ra.length > 0 && T.ra.every(raOk); };
  const allTeamsDone = () => teams().every(teamDone);
  const s13 = () => {
    if (!L.fin.shared) return locked('팀별 회고', '종료 보고를 아직 공유하지 않았습니다', 'final', '12단계로 이동');
    const TS = teams(), cur = Math.min(L.retro.cur, TS.length - 1), r = TS[cur], T = team(r);
    const bl = TS.reduce((n, x) => n + team(x).rv.filter(v => v === '수정' || v === '추가 조사').length, 0);
    return `${head('팀별 회고', 'G7 회고 완료')}${ctxStrip()}
    ${L.allDone ? `<div class="banner ok"><div><b>프로젝트를 완료했습니다.</b><br>리뷰 결정 ${bl}건이 다음 백로그로, 개선 행동 ${TS.reduce((n, x) => n + team(x).ra.length, 0)}개가 다음 회고의 첫 확인 항목으로 넘어갑니다(가상).</div></div>` : ''}
    <div class="l-g2 l-retro"><div class="card" style="gap:6px"><h3>팀</h3>${TS.map((x, i) => `<button type="button" class="l-li ${i === cur ? 'on' : ''}" data-a="rtab" data-i="${i}">${rchip(x)} ${teamDone(x) ? '<span class="chip ok">완료</span>' : '<span class="chip warn">작성 중</span>'}</button>`).join('')}
      <div class="sub small">팀마다 리뷰 결정과 개선 행동을 정하면 끝납니다.</div></div>
      <div style="display:flex;flex-direction:column;gap:12px;min-width:0">
        <div class="card"><div class="row"><h3>리뷰: 제품 결정 ${rchip(r)}</h3><span class="sp"></span><span class="sub small">수정·추가 조사는 백로그로 넘깁니다</span></div>
          <table class="tbl"><thead><tr><th>피드백 (관찰 · 의견을 나눠 적음)</th><th style="width:1%">결정</th></tr></thead><tbody>
          ${fb(r).map((f, i) => `<tr><td>${esc(f)}${T.rv[i] === '수정' || T.rv[i] === '추가 조사' ? ' <span class="chip go">백로그로</span>' : ''}</td><td>${seg('rv', i, RV, T.rv[i])}</td></tr>`).join('')}</tbody></table></div>
        <div class="card"><div class="row"><h3>회고: 팀 개선 행동</h3><span class="sp"></span><button class="btn s" type="button" data-a="rafill" ${T.ra.length ? 'aria-disabled="true"' : ''}>AI로 초안 채우기</button></div>
          <div class="banner"><div><b>지난 개선 행동부터 확인</b><br>이 팀의 첫 회고라 지난 행동이 없습니다. 다음 회고는 여기서 정한 행동의 실행 여부부터 봅니다.</div></div>
          ${T.ra.map((a, i) => `<div class="l-ra"><div class="row"><b class="mono">RA-${String(i + 1).padStart(2, '0')}</b>${blame(a.act + a.ok) ? '<span class="chip bad">개인을 지목하는 표현이 있습니다. 상황·조건으로 바꿔 적어 주세요</span>' : ''}<span class="sp"></span><button class="btn s" type="button" data-a="radel" data-i="${i}">삭제</button></div>
            <input class="fld" aria-label="행동" placeholder="행동: 다음 주기에 무엇을 바꾸나요" data-k="retro.t.${r}.ra.${i}.act" value="${esc(a.act)}">
            <div class="l-ra3"><input class="fld" aria-label="담당 (역할)" placeholder="담당 (역할)" data-k="retro.t.${r}.ra.${i}.owner" value="${esc(a.owner)}"><input class="fld" type="date" aria-label="확인 시점" data-k="retro.t.${r}.ra.${i}.when" data-re value="${a.when}"><input class="fld" aria-label="성공 판단" placeholder="성공 판단: 무엇을 보면 됐다고 하나요" data-k="retro.t.${r}.ra.${i}.ok" value="${esc(a.ok)}"></div></div>`).join('')}
          ${T.ra.length < 2 ? '<button class="btn s" type="button" data-a="raadd">개선 행동 추가</button>' : '<div class="sub small">개선 행동은 2개 이내로 정합니다.</div>'}
          ${aiBox('사람을 평가하지 않고 정보 · 결정 경로 · 도구 같은 조건을 고칩니다. 행동마다 담당(역할) · 확인 시점 · 성공 판단이 있어야 합니다.')}</div></div></div>`;
  };

  // ---- 잠금(하단 주요 버튼 = 다음 단계) ----
  const OK = { report: () => L.agreed && L.direction !== 'stop' && vDone() && L.report.gen === 'done', prd: () => L.prd.approved, plan: () => L.planOk, team: () => L.assignOk,
    start: () => L.started, close: () => L.close.done, deliver: () => delivDone(), final: () => L.fin.shared };
  const WHY = {
    report: () => !vDone() ? `판정 ${C.sel.length}개를 모두 입력하면 열립니다` : L.report.gen !== 'done' ? 'AI 초안이 나오면 개선 방향을 고를 수 있습니다' : !L.direction ? '개선 방향을 고르세요' : L.direction === 'stop' ? '중단으로 기록했습니다. 다른 방향을 고르면 열립니다' : '합의를 기록해야 다음 단계가 열립니다',
    prd: () => 'CEO 승인 전에는 다음 단계가 잠깁니다', plan: () => '일정을 확정해야 다음 단계가 열립니다', team: () => unassigned() ? '모든 업무에 담당자를 정하고 배정을 확정하면 열립니다' : '배정을 확정해야 다음 단계가 열립니다',
    start: () => '프로젝트를 시작하면 열립니다',
    close: () => !L.started ? '프로젝트를 시작해야 합니다' : !closeReady() ? '종료 점검을 모두 마치면 열립니다' : L.close.dec !== 'end' ? '종료 판단에서 [종료]를 고르세요' : '프로젝트 종료를 기록하면 열립니다',
    deliver: () => { syncDeliv(); return `산출물 ${L.deliv.length}건을 모두 확인하면 열립니다 (${L.deliv.filter(d => d.st === 'ok').length}/${L.deliv.length})`; },
    final: () => !judged() ? '성과 목표를 모두 판정하세요' : '종료 보고를 공유하면 열립니다',
  };

  // ---- 동작 ----
  const say = t => X && X.say && X.say(t);
  function onAct(a, el) {
    const i = +el.dataset.i, v = el.dataset.v;
    if (['rewrite', 'retry', 'prdrewrite', 'frewrite'].includes(a)) again = true;
    switch (a) {
      case 'verdict': L.verdicts[i] = v; L.agreed = false; L.prd.secs = null; L.prd.approved = false; touch(); break;
      case 'dir': L.direction = v; L.agreed = false; L.prd.secs = null; L.prd.approved = false; touch(); break;
      case 'agree': if (!L.direction || L.agreed) return false; if (L.direction !== 'stop') window.track?.confirm(); L.agreed = true; say(L.direction === 'stop' ? '중단으로 기록했습니다. 다른 방향을 고르면 PRD 단계가 열립니다.' : '개선 방향 합의를 기록했습니다. 다음은 PRD 초안입니다.'); break;
      case 'rewrite': L.report.v++; L.report.custom = false; L.report.edit = false; L.report.gen = 'idle'; break;
      case 'retry': if (v === 'report') L.report.gen = 'idle'; else if (v === 'prd') L.prd.gen = 'idle'; else L.gen7 = 'idle'; break;
      case 'repedit': L.report.edit = !L.report.edit; break;
      case 'toc': L.prd.cur = i; { const n = document.getElementById('prd-' + i); if (n) n.scrollIntoView({ block: 'nearest' }); } break;
      case 'prdedit': L.prd.edit = !L.prd.edit; break;
      case 'prdrewrite': L.prd.secs = null; L.prd.gen = 'idle'; L.prd.approved = false; L.prd.edit = false; touch(); break;
      case 'approve': if (L.prd.approved) return false; window.track?.confirm(); L.prd.approved = true; say('PRD 승인 요청을 보냈고 CEO가 승인했습니다(가상). 다음은 프로젝트 일정입니다.'); break;
      case 'plan': if (L.planOk) return false; window.track?.confirm(); L.planOk = true; say('일정을 확정했습니다. 다음은 담당자 배정입니다.'); break;
      case 'aiassign': {
        if (el.isConnected) window.track?.ai(); // [다음]이 대신 채울 때는 제외
        L.members = [['프로덕트 리드', '기획'], ['디자인 리드', '디자인'], ['개발 리드', '개발'], ['QA 리드', 'QA'], ['그로스 리드', '그로스']].map(([name, role], k) => ({ id: 'm' + (k + 1), name, role, joined: k === 0, invited: k === 0 }));
        [...new Set(L.tasks.map(t => t.role))].filter(r => !L.members.some(m => m.role === r)).forEach((r, k) => L.members.push({ id: 'mx' + k + Date.now(), name: `${r} 담당`, role: r, joined: false, invited: false }));
        L.tasks.forEach(t => { const m = L.members.find(x => x.role === t.role); t.owner = m ? m.id : null; }); L.assignOk = false;
        say('업무마다 직군에 맞는 담당자를 제안했습니다. 초대와 배정 확정은 직접 해 주세요. 데모에서는 초대를 실제로 보내지 않습니다.'); break;
      }
      case 'minv': L.members[i].invited = !L.members[i].invited; break;
      case 'mopen': L.adding = true; break;
      case 'mcancel': L.adding = false; break;
      case 'madd': { const n = L.newName.trim(); if (!n) return false; L.members.push({ id: 'm' + Date.now(), name: n, role: L.newRole, invited: false }); L.newName = ''; L.adding = false; break; }
      case 'assign': if (unassigned() || L.assignOk) return false; window.track?.confirm(); L.members.forEach(m => { if (L.tasks.some(t => t.owner === m.id)) m.invited = true; }); L.assignOk = true; say('배정을 확정했습니다. 담당자에게 가는 초대는 가상입니다.'); break;
      case 'notif': L.notif[i] = el.checked; break;
      case 'v9': L.v9 = v; break;
      case 'gsel': L.gsel = i; break;
      case 'opsfmt': L.opsOpen = L.opsOpen === i ? null : i; break;
      case 'tdone': if (!L.tasks[i] || L.tasks[i].st === '완료') return false; moveCard(i, '완료'); break;
      case 'trail': L.trailOpen = L.trailOpen === false; break;
      case 'kmv': { const t = L.tasks[i], k = KCOLS.indexOf(t.st) + (+v); if (k < 0 || k >= KCOLS.length) return false; moveCard(i, KCOLS[k]); break; }
      case 'start': if (L.started || checks().some(c => !c.ok)) return false; L.started = true; setStFromDate(); say('프로젝트를 시작했습니다. 담당자에게 알림이 갑니다(가상). 이제 진행 현황 화면입니다. 상태와 진행률은 모두 가상 값입니다.'); break;
      case 'today': if (allTasksDone()) return false; { const t = dt(L.today); if (v === 'week') t.setDate(t.getDate() + 7); else { const e = dt(lastEnd()); e.setDate(e.getDate() + 1); t.setTime(e.getTime()); } L.today = t.toISOString().slice(0, 10); L.gx = null; setStFromDate(); }
        if (allTasksDone()) say('업무가 모두 끝났습니다(가상 날짜). 다음은 프로젝트 종료 점검입니다.'); break;
      case 'cchk': L.close[v] = el.checked; L.close.done = false; break;
      case 'cdec': L.close.dec = v; L.close.done = false; break;
      case 'closeit': if (L.close.done || !closeReady() || L.close.dec !== 'end') return false; L.close.done = true; say('프로젝트 종료를 기록했습니다. 이제 파트별 산출물을 등록하고 확인합니다.'); break;
      case 'dfill': syncDeliv(); L.deliv.forEach((d, k) => { if (d.st === 'none') { if (!d.items.length) addDeliv(k, kindOf(SAMPLE_DOC[k] || '산출물'), SAMPLE_DOC[k] || '산출물'); d.st = 'sub'; } }); say('샘플 산출물 이름으로 제출 상태를 채웠습니다. 확인은 직접 눌러 주세요.'); break;
      case 'dadd': L.dAdd = L.dAdd && L.dAdd.i === i && L.dAdd.k === v ? null : { i, k: v }; break;
      case 'durl': { const u = (document.getElementById('dUrl') || {}).value || ''; if (!/^https?:\/\/\S+/.test(u.trim())) { say('http:// 또는 https:// 로 시작하는 주소를 넣어 주세요.'); return false; } addDeliv(i, 'url', u); L.dAdd = null; break; }
      case 'ddrive': if (!addDeliv(i, 'drive', v)) return false; break;
      case 'ddel': { const d = L.deliv[i]; d.items.splice(+v, 1); d.name = d.items.map(x => x.n).join(', '); if (!d.items.length && d.st === 'sub') d.st = 'none'; break; }
      case 'dsub': if (!L.deliv[i].items.length) return false; L.deliv[i].st = 'sub'; break;
      case 'dok': L.deliv[i].st = 'ok'; if (delivDone()) say('산출물을 모두 확인했습니다. 다음은 종료 보고입니다.'); break;
      case 'dback': L.deliv[i].st = 'none'; say(`${L.tasks[i].name} 산출물을 반려했습니다. 담당자에게 보완 요청이 갑니다(가상).`); break;
      case 'fj': L.fin.j[el.dataset.i] = v; L.fin.shared = false; break;
      case 'frewrite': L.fin.custom = false; L.fin.edit = false; L.fin.gen = 'idle'; L.fin.shared = false; break;
      case 'fedit': L.fin.edit = !L.fin.edit; break;
      case 'fshare': if (L.fin.shared) return false; window.track?.confirm(); L.fin.shared = true; say('종료 보고를 팀과 CEO에게 공유했습니다(가상). 마지막은 팀별 회고입니다.'); break;
      case 'rtab': L.retro.cur = i; break;
      case 'rv': team(teams()[L.retro.cur]).rv[i] = v; L.allDone = false; break;
      case 'raadd': { const T = team(teams()[L.retro.cur]); if (T.ra.length >= 2) return false; T.ra.push({ act: '', owner: '', when: '', ok: '' }); L.allDone = false; break; }
      case 'radel': team(teams()[L.retro.cur]).ra.splice(i, 1); L.allDone = false; break;
      case 'rafill': { const r = teams()[L.retro.cur], T = team(r); if (T.ra.length) return false; window.track?.ai(); const [act, owner, ok] = raEx(r); T.ra.push({ act, owner, when: '2027-07-15', ok }); say(`${r} 팀 개선 행동 초안을 채웠습니다. 팀이 읽고 고쳐 주세요. 리뷰 결정은 사람이 고릅니다.`); break; }
      case 'topen': L.addT.open = true; L.addT.err = ''; break;
      case 'tcancel': L.addT = { ...L.addT, open: false, name: '', role: '', err: '' }; break;
      case 'tadd': { const A = L.addT, n = A.name.trim(), r = A.role.trim();
        A.err = !n ? '업무 이름을 적어 주세요.' : !r ? '팀을 고르거나 적어 주세요.' : A.end < A.start ? '마감이 시작보다 빠릅니다.' : off(A.start) < 0 ? `시작일은 ${md(P0)} 이후로 정해 주세요.` : '';
        if (A.err) break;
        L.tasks.push({ name: n, role: r, start: A.start, end: A.end, doc: '결과물 (형식은 받는 팀과 합의)', owner: null });
        L.addT = { ...A, open: false, name: '', role: '' }; L.planOk = false; L.assignOk = false; touch(); say(`${r} 팀 업무 "${n}"을(를) 추가했습니다. 8단계에서 담당자를 정하고 일정을 다시 확정해 주세요.`); break; }
      case 'tdel': { if (L.tasks.length < 2) return false; const [t] = L.tasks.splice(i, 1); L.deliv = []; L.planOk = false; touch(); say(`"${t.name}" 업무를 뺐습니다. 일정을 다시 확정해 주세요.`); break; }
      case 'gz': L.gz = v; L.gx = null; break;
      case 'gtoday': L.gx = null; break;
      case 'gfold': L.gfold = L.gfold || {}; L.gfold[v] = !L.gfold[v]; break;
      case 'gfoldall': L.gfold = {}; if (v === '1') L.tasks.forEach(t => { L.gfold[t.role] = true; }); break;
      default: return false;
    }
    return true;
  }
  function invalidate(k) {
    if (/^report\./.test(k)) { L.report.custom = true; return false; }
    if (/^prd\./.test(k)) { const r = L.prd.approved; L.prd.approved = false; touch(); return r; }
    if (/^tasks\.\d+\.(start|end)$/.test(k)) { const t = L.tasks[k.split('.')[1]]; if (t.end < t.start) t.end = t.start; L.planOk = false; touch(); return true; }
    if (/^tasks\.\d+\.owner$/.test(k)) { const r = L.assignOk; L.assignOk = false; touch(); return r; }
    if (/^deliv\.\d+\.name$/.test(k)) { const d = L.deliv[k.split('.')[1]]; if (d.st === 'ok') d.st = 'sub'; return true; }
    if (k === 'fin.text') { L.fin.custom = true; return false; }
    if (/^fin\.a\./.test(k)) { const r = L.fin.shared; L.fin.shared = false; if (!L.fin.custom) L.fin.text = finalText(); return r; }
    if (/^retro\./.test(k)) { L.allDone = false; return true; }
    return false;
  }
  const setPath = (path, val) => { const k = path.split('.'); let o = L; k.slice(0, -1).forEach(x => o = o[x]); o[k[k.length - 1]] = val; };
  function redraw(el) { // 다시 그린 뒤 입력 중이던 칸에 커서를 돌려 줌
    const a = document.activeElement, k = a && a.dataset && a.dataset.k, pos = a && a.selectionStart;
    X.refresh();
    if (k) { const n = el.querySelector(`[data-k="${k}"]`); if (n) { n.focus(); try { if (pos != null) n.setSelectionRange(pos, pos); } catch (e) {} } }
  }
  // 간트 막대 끌기: 가운데 = 기간 옮기기, 왼쪽 끝 = 시작일, 오른쪽 끝 = 마감일. 하루 단위로 맞춘다
  const addD = (iso, n) => { const t = dt(iso); t.setDate(t.getDate() + n); return t.toISOString().slice(0, 10); };
  function dragBar(e, el) {
    const bar = e.target.closest('.l-bar[data-ti]'); if (!bar || e.button !== 0) return;
    e.preventDefault(); const i = +bar.dataset.ti, t = L.tasks[i], s0 = t.start, e0 = t.end, len = off(e0) - off(s0);
    const mode = e.target.dataset.e || 'm', dayW = bar.parentElement.getBoundingClientRect().width / DAYS, x0 = e.clientX, lab = bar.querySelector('.l-bl');
    const row = el.querySelector(`.l-nm:nth-child(${i + 2}) .sub`) || null; let ns = s0, ne = e0;
    bar.setPointerCapture(e.pointerId); bar.classList.add('on'); document.body.classList.add('l-dragging', mode === 'm' ? 'mv' : 'rs');
    const clampOff = n => Math.max(0, Math.min(DAYS - 1, n));
    const move = ev => {
      const d = Math.round((ev.clientX - x0) / dayW);
      if (mode === 'm') { const so = Math.max(0, Math.min(DAYS - 1 - len, off(s0) + d)); ns = addD(P0, so); ne = addD(ns, len); }
      else if (mode === 's') { ns = addD(P0, Math.min(clampOff(off(s0) + d), off(e0))); ne = e0; }
      else { ne = addD(P0, Math.max(clampOff(off(e0) + d), off(s0))); ns = s0; }
      const l = off(ns) / DAYS * 100, w = (off(ne) - off(ns) + 1) / DAYS * 100;
      bar.style.left = l + '%'; bar.style.width = Math.max(w, 2) + '%'; if (lab) lab.textContent = `${md(ns)}~${md(ne)}`;
      if (row) row.textContent = md(ns) + '~' + md(ne);
    };
    const up = () => {
      bar.removeEventListener('pointermove', move); bar.removeEventListener('pointerup', up); bar.removeEventListener('pointercancel', up);
      bar.classList.remove('on'); document.body.classList.remove('l-dragging', 'mv', 'rs');
      if (ns !== s0 || ne !== e0) { t.start = ns; t.end = ne; L.planOk = false; touch(); say(`"${t.name}" 기간을 ${mdw(ns)} ~ ${mdw(ne)}로 바꿨습니다. 일정을 다시 확정해 주세요.`); }
      redraw(el);
    };
    bar.addEventListener('pointermove', move); bar.addEventListener('pointerup', up); bar.addEventListener('pointercancel', up);
  }
  function moveCard(i, col) {
    const t = L.tasks[i]; if (!t || t.st === col) return; t.st = col;
    if (col === '완료') { const nx = L.tasks.filter(x => x.st !== '완료').sort((a, b) => a.start < b.start ? -1 : 1)[0];
      say(`"${t.name}"을(를) 완료로 옮겼습니다.${nx ? ` 다음 업무 "${nx.name}" 담당 ${nx.owner ? mem(nx.owner).name : '미정'}에게 시작 요청이 갑니다(가상).` : ' 업무가 모두 끝났습니다. 다음은 프로젝트 종료입니다.'}`); }
  }
  function bind(el) {
    el.onpointerdown = e => dragBar(e, el);
    el.ondragstart = e => { const c = e.target.closest && e.target.closest('.l-kd'); if (!c) return; e.dataTransfer.setData('text/plain', c.dataset.ki); e.dataTransfer.effectAllowed = 'move'; c.classList.add('drag'); };
    el.ondragover = e => { const col = e.target.closest && e.target.closest('.l-kc'); if (!col) return; e.preventDefault(); el.querySelectorAll('.l-kc.over').forEach(x => x !== col && x.classList.remove('over')); col.classList.add('over'); };
    el.ondragend = () => el.querySelectorAll('.l-kc.over,.l-kd.drag').forEach(x => x.classList.remove('over', 'drag'));
    el.ondrop = e => { const col = e.target.closest && e.target.closest('.l-kc'); if (!col) return; e.preventDefault(); const i = +e.dataTransfer.getData('text/plain'); moveCard(i, col.dataset.col); redraw(el); };
    el.onclick = e => {
      const g = e.target.closest('[data-go]'); if (g) { X.go(g.dataset.go); return; }
      const b = e.target.closest('[data-a]'); if (!b || b.tagName === 'SELECT' || b.type === 'checkbox' || b.tagName === 'INPUT') return;
      if (b.getAttribute('aria-disabled') === 'true') return;
      if (onAct(b.dataset.a, b)) redraw(el);
    };
    el.onkeydown = e => { const l = e.target.closest('label.chk'); if (l && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); l.querySelector('input').click(); } };
    el.onchange = e => {
      const t = e.target;
      if (t.dataset.a && t.type === 'checkbox') { if (onAct(t.dataset.a, t)) redraw(el); return; }
      if (t.dataset.dk) { syncDeliv(); [...t.files].forEach(f => addDeliv(+t.dataset.i, t.dataset.dk, f.name)); t.value = ''; redraw(el); return; }
      const k = t.dataset.k; if (!k || !t.hasAttribute('data-re')) return;
      let val = t.value; if (k.endsWith('.owner')) val = val || null;
      if (/^tasks\.\d+\.(start|end)$/.test(k) && !val) { redraw(el); return; }
      setPath(k, val); invalidate(k); redraw(el);
    };
    el.oninput = e => { const t = e.target, k = t.dataset.k; if (!k || t.hasAttribute('data-re')) return; setPath(k, t.value); if (invalidate(k)) redraw(el); };
  }

  // ---- AI 상담 대본(모두 가상 응답. 패널이 말풍선마다 "가상 응답" 칩을 붙임) ----
  const GEN = '지금은 가상 응답이라 아래 추천 질문에만 답할 수 있습니다. 질문 칩을 눌러 보세요.';
  const CHAT = {
    report: { ctx: '검증 결과·1차 보고', greet: [{ w: 'ai', t: '각 팀이 검증한 결과를 보고 판정(맞음·아님·보류)을 직접 고르세요. 판정이 끝나면 1차 보고 초안을 씁니다. 개선 방향은 사람이 정합니다.' }],
      qa: { '보류는 어떻게 다루나요?': '보류는 "근거가 부족하다"는 뜻입니다. 보고서에 보류로 남기고 추가 데이터를 받은 뒤 다시 판정하는 방법을 권합니다.', '팀에 어떻게 공유하나요?': '보고서 초안과 개선 방향을 팀에 보여 주고 합의를 기록하세요. 합의가 기록되면 PRD 단계가 열립니다.', '아님이 많으면요?': '"아님"이 많으면 요청 그대로 진행하기보다 방향 변경이나 중단을 검토합니다. 이유는 보고서에 남겨 두세요.' }, fallback: GEN },
    prd: { ctx: 'PRD 초안 · 근거 연결', greet: [{ w: 'ai', t: '앞 단계 자료를 번호로 묶어 초안을 썼습니다. 근거가 없는 숫자는 "확인 필요"로 남겼으니 직접 채워 주세요. 승인은 CEO가 합니다. 제가 승인을 대신하지 않습니다.' }],
      qa: { '목표 지표는 무엇으로 정하나요?': '문제 문장의 손해(재문의·처리 지연)를 숫자로 줄 수 있는 값을 고르세요. 예를 들어 재문의율입니다. 현재 값이 없으면 "확인 필요"로 두고 데이터를 먼저 받습니다.', '범위에서 뺄 것은?': '검증으로 확인하지 못한 기능과 이번 데모에서 못 다루는 것(모바일 앱, 실제 알림)은 제외로 옮기세요.' }, fallback: GEN },
    plan: { ctx: '프로젝트 생성 · 간트 차트', greet: [{ w: 'ai', t: 'PRD 범위에서 6개월 일정의 업무 15개(파트별 하위 업무)와 순서를 만들었습니다. 기간은 가상 값입니다. 담당자와 확인하고 날짜를 고친 뒤 확정해 주세요.' }],
      qa: { '개발 기간을 줄일 수 있나요?': '화면 수정이 작으면 줄일 수 있지만 개발 리드가 직접 어림해야 합니다. 날짜를 고치면 막대가 바로 바뀝니다.', '개발과 디자인이 겹쳐도 되나요?': '화면이 확정된 부분부터 개발을 시작하면 겹칠 수 있습니다. 지금은 이틀 겹치게 잡았습니다.', 'QA를 먼저 시작해도 되나요?': '테스트 케이스 작성은 PRD 승인 뒤 먼저 할 수 있습니다. 실제 테스트는 개발이 끝난 뒤입니다.' }, fallback: GEN },
    team: { ctx: '담당자 추가·업무 배정', greet: [{ w: 'ai', t: '일정의 업무를 맡을 담당자가 필요합니다. [AI 배정 제안 받기]를 누르면 직군별로 제안합니다. 초대와 배정 확정은 직접 해 주세요. 데모에서는 초대를 실제로 보내지 않습니다.' }],
      qa: { '한 사람이 두 업무를 맡아도 되나요?': '기간이 겹치지 않으면 가능합니다. 겹치면 한 명을 더 추가하세요.', '문서 형식은 누가 정하나요?': '다음 담당자가 받을 문서와 형식은 AI가 제안했고 받는 사람과 합의해 고칩니다.' }, fallback: GEN },
    start: { ctx: '일정 관리·프로젝트 시작', greet: [{ w: 'ai', t: '시작 전 점검 6개를 앞 단계 결과로 확인했습니다. 모두 끝나면 [프로젝트 시작하기]가 열립니다. 시작하면 담당자에게 알림이 가고 칸반이 만들어집니다(데모에서는 가상).' }],
      qa: { '시작하면 무엇이 바뀌나요?': '첫 업무 담당자에게 요청이 가고 업무 보드가 열립니다. 이 데모에서는 알림을 보내지 않습니다.', '알림은 언제 가나요?': '마감 하루 전과 업무가 끝나 다음 담당자에게 넘어갈 때 갑니다. 아래 체크로 끄고 켤 수 있습니다(가상).' }, fallback: GEN },
  };

  CHAT.progress = { ctx: '칸반 보드 · 업무 카드와 간트', greet: [],
    qa: { '카드를 완료로 옮기면?': '그 업무의 산출물이 올라온 것으로 보고 다음 업무 담당자에게 시작 요청이 갑니다(가상). 산출물 확인은 11단계에서 PM이 합니다.', '검토 칸은 언제 쓰나요?': '담당자가 끝냈지만 받는 사람이나 PM이 아직 확인하지 않은 상태입니다. 확인이 끝나면 완료로 옮깁니다.', '다음 할 일은 어떻게 정했나요?': '아직 끝나지 않은 업무 중 가장 먼저 시작한 업무를 골랐습니다. 가상 값이니 실제로는 담당자가 완료를 눌러 바뀝니다.', '진행률은 어떻게 계산하나요?': '데모에서는 오늘 날짜가 업무 기간의 어디쯤인지로 가상 계산했습니다. 실제 제품에서는 담당자가 입력합니다.', '일정이 밀리면요?': '7단계에서 날짜를 고치면 일정을 다시 확정해야 하고 이 화면은 시작 전 점검부터 다시 거칩니다.' }, fallback: GEN };
  CHAT.close = { ctx: '프로젝트 종료 · 종료 점검과 판단', greet: [{ w: 'ai', t: '종료 점검 4개를 확인하고 종료할지 연장할지 직접 정해 주세요. 안전 기준과 성과 목표는 나눠서 봅니다.' }],
    qa: { '성과 목표를 못 채웠는데 종료해도 되나요?': '네. 성과 목표 미달은 되돌리거나 막을 이유가 아니라 종료 보고에서 판정하고 다음 개선으로 넘길 항목입니다. 안전 기준(차단 결함, 되돌리기)은 반드시 넘어야 합니다.', '운영 인계는 무엇을 보나요?': '운영·CS가 만든 FAQ와 인계 기준이 PRD 정책과 맞는지 봅니다. 확인 전에 단정하는 문구, 정책에 없는 보상 약속이 없어야 합니다.' }, fallback: GEN };
  CHAT.deliver = { ctx: '파트별 산출물 · 제출과 확인', greet: [{ w: 'ai', t: '업무마다 올릴 산출물이 정해져 있습니다. 담당자가 제출하면 PM이 열어 보고 확인 또는 반려합니다. 데모에서는 파일 이름만 적습니다.' }],
    qa: { '반려하면 어떻게 되나요?': '상태가 미등록으로 돌아가고 담당자에게 보완 요청이 갑니다(가상). 반려 이유는 담당자에게 따로 알려 주세요.', '산출물은 어디에 남나요?': '실제 제품에서는 프로젝트 자료실에 버전과 함께 남습니다. 이 데모는 저장하지 않습니다.' }, fallback: GEN };
  CHAT.final = { ctx: '종료 보고 · 기준 대조와 판정', greet: [{ w: 'ai', t: '안전·품질 기준은 앞 단계 결과로 채웠습니다. 성과 목표의 실제 값을 넣고 판정해 주세요. 판정이 끝나면 종료 보고 초안을 씁니다.' }],
    qa: { '아직 측정할 수 없는 값은요?': '추정해 채우지 말고 "관찰 불가"로 판정하세요. 보고서에 후속 측정 일정을 잡으라고 남깁니다.', '기준을 조금 바꿔도 되나요?': '결과를 본 뒤 기준을 바꾸면 원하는 결론에 맞추게 됩니다. 기준은 PRD 합의 원문 그대로 씁니다.' }, fallback: GEN };
  CHAT.retro = { ctx: '팀별 회고 · 리뷰 결정과 개선 행동', greet: [{ w: 'ai', t: '팀마다 두 가지를 나눠 정합니다. 리뷰는 제품 피드백에 대한 결정(수정·추가 조사·유지·보류), 회고는 일하는 방식의 개선 행동(2개 이내)입니다.' }],
    qa: { '왜 리뷰와 회고를 나누나요?': '리뷰는 제품을 어떻게 바꿀지, 회고는 팀이 일하는 방식을 어떻게 바꿀지 정합니다. 결정 방식이 달라 섞으면 둘 다 흐려집니다.', '개선 행동을 많이 정하면 안 되나요?': '많으면 실행되지 않습니다. 2개 이내로 고르고 담당 · 확인 시점 · 성공 판단을 정하세요.', '불만이 많은데 어떻게 적나요?': '사람을 지목하지 말고 정보 · 결정 경로 · 도구 같은 조건으로 적습니다. 예) "정책 답변이 3일 걸렸다" → "결정자를 PRD에 적는다".' }, fallback: GEN };
  // ---- 목업 진행: [다음]만 눌러도 넘어가게, 비어 있는 입력은 예시 값으로 채운다(사람이 직접 고른 값은 그대로 둠) ----
  const DESC = {
    report: '각 팀이 검증한 결과를 가설마다 맞음 · 아님 · 보류로 판정하고 AI가 쓴 1차 보고 초안을 보며 개선 방향을 팀과 합의합니다.',
    prd: '앞 단계 자료를 근거로 연결한 PRD 초안입니다. 문단마다 근거 표시가 있고, 승인자(CEO)가 승인해야 확정됩니다.',
    plan: 'PRD 범위로 업무와 기간을 만든 간트 차트입니다. 날짜를 고치고 일정을 확정합니다.',
    team: '업무마다 직군에 맞는 담당자를 추가 · 배정하고 다음 담당자에게 넘길 문서와 형식을 정합니다.',
    start: '시작 전 점검 6개를 확인하고 알림을 정한 뒤 프로젝트를 시작합니다. 시작하면 이 화면이 진행 현황으로 바뀝니다.',
    progress: '프로젝트 진행 칸반 보드입니다. 카드를 끌어 할 일 → 진행 중 → 검토 → 완료로 옮기고 간트 탭에서 일정을 봅니다. [다음]을 누르면 모든 카드를 완료로 보고 종료로 넘어갑니다.',
    close: '업무 완료 · 차단 결함 · 운영 인계 · 되돌리기 방법을 점검하고 종료할지 연장할지 사람이 정합니다.',
    deliver: '파트별 담당자가 산출물을 제출하고 PM이 열어 보고 확인하거나 반려합니다.',
    final: '안전 · 품질 기준과 성과 목표를 나눠 판정하고 AI가 쓴 종료 보고 초안을 고쳐 공유합니다.',
    retro: '팀마다 제품 피드백에 대한 리뷰 결정과, 일하는 방식을 바꿀 개선 행동(2개 이내, 담당 · 확인 시점 · 성공 판단)을 정합니다.',
  };
  const dayAfterEnd = () => { const t = dt(lastEnd()); t.setDate(t.getDate() + 1); return t.toISOString().slice(0, 10); };
  const AUTO = {
    report() { C.sel.forEach((_, i) => { if (!L.verdicts[i]) L.verdicts[i] = i === C.sel.length - 1 && C.sel.length > 1 ? '보류' : '맞음'; }); if (!L.direction || L.direction === 'stop') L.direction = 'change'; L.report.gen = 'done'; if (!L.report.custom) L.report.text = reportText(); L.agreed = true; },
    prd() { L.prd.gen = 'done'; if (!L.prd.secs) L.prd.secs = genPrd(); L.prd.approved = true; },
    plan() { L.gen7 = 'done'; L.planOk = true; },
    team() { if (!L.members.length) onAct('aiassign', { dataset: {} }); L.tasks.forEach(t => { if (!t.owner) t.owner = (L.members.find(m => m.role === t.role) || L.members[0]).id; }); L.members.forEach(m => { if (L.tasks.some(t => t.owner === m.id)) m.invited = true; }); L.assignOk = true; },
    start() { ['report', 'prd', 'plan', 'team'].forEach(k => { if (!OK[k]()) AUTO[k](); }); L.started = true; setStFromDate(); },
    close() { if (!allTasksDone()) L.today = dayAfterEnd(); Object.assign(L.close, { ops: true, rollback: true, dec: 'end', done: true }); },
    deliver() { syncDeliv(); L.deliv.forEach((d, k) => { if (!d.items.length) addDeliv(k, kindOf(SAMPLE_DOC[k] || '산출물'), SAMPLE_DOC[k] || '산출물'); d.st = 'ok'; }); },
    final() { const F = L.fin; if (!F.a.p1) F.a.p1 = '18% → 12% (가상)'; if (!F.j.p1) F.j.p1 = '충족'; if (!F.j.p2) F.j.p2 = '관찰 불가'; F.gen = 'done'; if (!F.custom) F.text = finalText(); F.shared = true; },
    retro() { teams().forEach(r => { const T = team(r); T.rv = T.rv.map((v, i) => v || (i ? '유지' : '수정')); if (!T.ra.length || !T.ra.every(raOk)) { const [act, owner, ok] = raEx(r); T.ra = [{ act, owner, when: '2027-07-15', ok }]; } }); L.allDone = true; },
  };
  const mk = (id, title, view, next) => ({
    id, title, chat: CHAT[id], desc: DESC[id],
    render(el, ctx) { sync(ctx); el.innerHTML = `<section class="l-sec">${view()}</section>`; bind(el); },
    primary(ctx) { sync(ctx); return { label: '다음: ' + next, ok: true, why: '', onClick(c) { sync(c); if (['report', 'prd', 'plan', 'team', 'final'].includes(id) && !OK[id]()) window.track?.confirm(); AUTO[id](); c.next(); } }; },
  });
  const last = mk('start', '일정·시작', () => L.started ? sP() : s9(), '프로젝트 종료');
  Object.defineProperties(last, { // 시작한 뒤에는 같은 9단계가 "진행 현황"(단계 수는 그대로)
    title: { get: () => L.started ? '칸반 보드' : '일정·시작', enumerable: true }, chat: { get: () => L.started ? CHAT.progress : CHAT.start, enumerable: true },
    desc: { get: () => L.started ? DESC.progress : DESC.start, enumerable: true },
  });
  last.primary = ctx => { sync(ctx); return L.started
    ? { label: '다음: 프로젝트 종료', ok: true, why: '', onClick(c) { sync(c); if (!allTasksDone()) { L.today = dayAfterEnd(); L.tasks.forEach(t => { t.st = '완료'; }); } c.next(); } }
    : { label: '프로젝트 시작하기', ok: true, why: '', onClick(c) { sync(c); AUTO.start(); say('프로젝트를 시작했습니다(가상). 이 화면이 칸반 보드로 바뀌었습니다. 준비 단계(1~8)는 왼쪽에서 접어 둡니다.'); c.refresh(); } }; };
  const retro = mk('retro', '팀별 회고', s13, '');
  retro.primary = ctx => { sync(ctx); return L.allDone
    ? { label: '끝: 프로젝트 목록으로', ok: true, why: '', onClick() { const b = document.getElementById('save'); if (b) b.click(); } }
    : { label: '회고 마무리·프로젝트 완료', ok: true, why: '', onClick(c) { sync(c); window.track?.once('project_complete'); AUTO.retro(); say('프로젝트를 완료했습니다. 리뷰 결정은 다음 백로그로, 개선 행동은 다음 회고의 첫 확인 항목으로 넘어갑니다(가상).'); c.refresh(); } }; };
  window.PMLaterSteps = [
    mk('report', '1차 보고', s5, 'PRD 초안'), mk('prd', 'PRD 초안', s6, '프로젝트 생성'), mk('plan', '프로젝트 생성', s7, '담당자 배정'),
    mk('team', '담당자 배정', s8, '일정·시작'), last,
    mk('close', '프로젝트 종료', s10, '산출물 등록'), mk('deliver', '산출물 등록', s11, '종료 보고'), mk('final', '종료 보고', s12, '팀별 회고'), retro,
  ];
})();
