/* 5~9단계(가상 데이터). 계약: app/later/README.md, 시안: demo-core4.html(5~9) / 명세 demo-core4-spec.md.
   app/later/ 밖의 파일은 건드리지 않는다. 색·모서리 값은 쓰지 않고 style.css :root 변수만 쓴다. */
(function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const p1 = n => (Math.round(n * 10) / 10).toString();
  const ROLES = ['기획', '디자인', '개발', 'QA', '그로스'];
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

  // ---- 날짜(프로젝트 시작 12.14(월), 간트 6주 칸) ----
  const P0 = '2026-12-14', DAYS = 42, DOW = '일월화수목금토';
  const dt = iso => new Date(iso + 'T12:00:00');
  const off = iso => Math.round((dt(iso) - dt(P0)) / 864e5);
  const md = iso => { const t = dt(iso); return String(t.getMonth() + 1).padStart(2, '0') + '.' + String(t.getDate()).padStart(2, '0'); };
  const mdw = iso => md(iso) + '(' + DOW[dt(iso).getDay()] + ')';
  const wkHead = k => { const t = dt(P0); t.setDate(t.getDate() + 7 * k); return String(t.getMonth() + 1).padStart(2, '0') + '.' + String(t.getDate()).padStart(2, '0'); };

  const fresh = () => ({
    sig: '', verdicts: [], direction: null, agreed: false, report: { custom: false, text: '', edit: false, v: 0, gen: 'idle' },
    prd: { secs: null, edit: false, cur: 0, approved: false, v: 0, gen: 'idle' }, gen7: 'idle',
    pname: '', tasks: [['PRD 컨펌·배포', '기획', '2026-12-15', '2026-12-17', 'PRD(확정본), 근거 자료 번호 목록'], ['일정 안내 화면', '디자인', '2026-12-18', '2026-12-24', '화면 시안(HTML)+상태 목록'], ['개발', '개발', '2026-12-23', '2027-01-07', '구현 PR, 변경 화면 목록'], ['테스트', 'QA', '2027-01-05', '2027-01-12', '테스트 케이스 표+결과 보고'], ['출시·지표 확인', '그로스', '2027-01-13', '2027-01-19', '출시 전후 지표 비교(분모 포함)']].map(([name, role, start, end, doc]) => ({ name, role, start, end, doc, owner: null })),
    planOk: false, members: [], assignOk: false, adding: false, newName: '', newRole: '개발', notif: [true, true, false], started: false,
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
  function run(key, o, field) {
    const mine = L; o[field] = 'running';
    setTimeout(() => { if (mine !== L) return; o[field] = failOnce.delete(key) ? 'error' : 'done'; if (X && X.refresh) X.refresh(); }, 900);
  }
  const skel = t => `<div class="card"><b>${t}<span class="dots"></span></b><div class="skel" style="width:90%"></div><div class="skel" style="width:70%"></div><div class="skel" style="width:80%"></div></div>`;
  const errBox = (t, why, key) => `<div class="banner bad"><div><b>${t}</b><br>${why}</div><span class="sp"></span><button class="btn s" type="button" data-a="retry" data-v="${key}">다시 요청</button></div>`;
  const touch = () => { L.started = false; }; // 앞 단계 값이 바뀌면 시작 상태를 풀어 다시 확인하게 함

  // ---- 공통 조각 ----
  const head = (t, gate) => `<div class="row"><h2>${t}</h2>${AIC}<span class="sp"></span>${gate ? `<span class="gate">${gate}</span>` : ''}</div>`;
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
    <div class="card"><div class="row"><h3>가설별 검증 결과</h3><span class="chip">샘플 데이터</span><span class="sp"></span><span class="sub small">검증은 각 팀이 실행하고, 결과와 판정은 사람이 입력합니다</span></div>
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
  function genPrd() {
    const t = top(), s2 = C.items[1], ids = i => `${C.sel[i].id} ${L.verdicts[i]}`;
    const dir = L.direction === 'go' ? '요청한 기능을 그대로 개발한다.' : L.direction === 'stop' ? '개발하지 않고 중단한다.' : '근거가 확인된 가설부터 개선하고, 근거가 부족한 가설은 추가 데이터 확보 후 다시 판단한다.';
    return [
      { t: '1 배경·문제', src: ['1단계 문제 문장'], text: C.sentence },
      { t: '2 목표·성공 지표', src: ['5단계 개선 방향'], text: `"${t.label}" 관련 재문의율을 낮춘다. 현재 값은 확인 필요, 목표 값은 CEO 결정 필요.` },
      { t: '3 근거 데이터', src: ['3단계 분석표'], text: `분류 가능 상담 ${C.den}건 중 ${t.label} ${p1(t.pct)}%${s2 ? `, ${s2.label} ${p1(s2.pct)}%` : ''}(샘플 데이터).` },
      { t: '4 가설·검증 결과', src: C.sel.map((_, i) => ids(i)), text: C.sel.map((h, i) => `${h.id} ${h.title}: ${L.verdicts[i]}`).join('\n') },
      { t: '5 해결 방안', src: ['5단계 개선 방향'], text: `${DIRS[L.direction] || ''}. ${dir}` },
      { t: '6 범위·제외', src: ['5단계 개선 방향'], text: '범위: 위 해결 방안에 해당하는 화면·안내 개선. 제외: 모바일 앱, 실제 알림 발송(데모 이후).' },
    ];
  }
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
        <div class="l-doc">${P.secs.map((s, i) => `<div id="prd-${i}"><h4>${esc(s.t)} ${s.src.map(x => `<span class="l-src">${esc(x)}</span>`).join('')}</h4>${P.edit ? `<textarea class="fld" rows="${Math.max(2, s.text.split('\n').length + 1)}" aria-label="${esc(s.t)}" data-k="prd.secs.${i}.text">${esc(s.text)}</textarea>` : `<p class="l-pre">${esc(s.text)}</p>`}</div>`).join('')}</div>
        ${aiBox('문단 옆 표시는 근거가 된 앞 단계 자료입니다. 근거가 없는 문장은 쓰지 않고 "확인 필요"로 남겼습니다.')}</div></div>
    <div class="row"><span class="sp"></span><button class="btn p" type="button" data-a="approve" ${P.approved ? 'aria-disabled="true"' : ''}>${P.approved ? '승인됨' : '승인 요청 보내기(가상)'}</button></div>`;
  };

  // ---- 7 프로젝트 생성(간트) ----
  const span = t => Math.max(1, off(t.end) - off(t.start) + 1);
  // 7단계와 진행 현황이 같이 쓰는 간트. today = 오늘 세로선 날짜, prog = 진행 현황일 때 업무별 {s,p}를 돌려주는 함수
  const gantt = (today, prog) => `<div class="l-gt"><div><div class="l-gh" style="display:block"><span style="border:0">업무 · ${prog ? '담당' : '날짜'}</span></div>${L.tasks.map((t, i) => `<div class="l-nm" ${i === L.tasks.length - 1 ? 'style="border:0"' : ''}>${rchip(t.role)}${esc(t.name)} <span class="sub">${prog ? esc(t.owner ? mem(t.owner).name : '') : md(t.start) + '~' + md(t.end)}</span></div>`).join('')}</div>
        <div><div class="l-gh">${Array.from({ length: 6 }, (_, k) => `<span>${wkHead(k)}</span>`).join('')}</div>
          ${L.tasks.map((t, i) => { const l = Math.max(0, off(t.start)) / DAYS * 100, w = Math.min(DAYS - Math.max(0, off(t.start)), span(t)) / DAYS * 100, g = prog && prog(t); return `<div class="l-tr" ${i === L.tasks.length - 1 ? 'style="border:0"' : ''}><span class="l-cells"><b></b><b></b><b></b><b></b><b></b><b></b></span>${i === 0 ? `<div class="l-today" style="left:${off(today) / DAYS * 100}%"></div>` : ''}<div class="l-bar l-role" data-r="${t.role}" style="left:${l}%;width:${Math.max(w, 2)}%">${g ? `${w < 16 ? '' : g.s + ' ' + g.p + '%'}<i class="l-fill" style="width:${g.p}%"></i>` : span(t) + '일'}</div>${g && w < 16 ? `<span class="l-out" style="left:calc(${l + Math.max(w, 2)}% + 6px)">${g.s} ${g.p}%</span>` : ''}</div>`; }).join('')}</div></div>`;
  const s7 = () => {
    const last = L.tasks.reduce((m, t) => t.end > m ? t.end : m, L.tasks[0].end);
    if (L.gen7 === 'idle') run('schedule', L, 'gen7');
    if (L.gen7 === 'running') return `${head('프로젝트 생성')}${ctxStrip()}${skel('일정을 만들고 있습니다')}`;
    if (L.gen7 === 'error') return `${head('프로젝트 생성')}${ctxStrip()}${errBox('일정을 만들지 못했습니다.', 'PRD 내용은 그대로 있습니다. 다시 요청해 주세요.', 'schedule')}`;
    return `${head('프로젝트 생성')}${ctxStrip()}
    <div class="card"><div class="row"><input class="fld" style="max-width:260px" aria-label="프로젝트 이름" data-k="pname" value="${esc(L.pname)}">${L.planOk ? '<span class="chip ok">일정 확정</span>' : '<span class="chip warn">제안 · 미확정</span>'}<span class="sp"></span><span class="sub small">시작 ${mdw(P0)} · 마감 ${mdw(last)} · 업무 ${L.tasks.length}개</span></div>
      ${gantt(P0)}
      <div class="sub small">세로 선은 오늘(${md(P0)}). 날짜는 아래에서 직접 고칠 수 있고, 고치면 일정을 다시 확정해야 합니다.</div></div>
    <div class="card" style="padding:0"><table class="tbl"><thead><tr><th>업무</th><th style="width:150px">시작</th><th style="width:150px">마감</th></tr></thead><tbody>${L.tasks.map((t, i) => `<tr><td>${rchip(t.role)} ${esc(t.name)}</td><td><input class="fld" type="date" aria-label="${esc(t.name)} 시작" data-k="tasks.${i}.start" data-re value="${t.start}"></td><td><input class="fld" type="date" aria-label="${esc(t.name)} 마감" data-k="tasks.${i}.end" data-re value="${t.end}" min="${t.start}"></td></tr>`).join('')}</tbody></table></div>
    ${aiBox('<b>제안 이유</b> 일정 안내 개선은 화면 수정이 작아 개발 16일로 잡았습니다. 이 기간은 가상 값이니 개발 리드와 확인해 주세요.')}
    <div class="row"><span class="sp"></span><button class="btn p" type="button" data-a="plan" ${L.planOk ? 'aria-disabled="true"' : ''}>${L.planOk ? '일정 확정됨' : '일정 확정'}</button></div>`;
  };

  // ---- 8 담당자 추가·업무 배정 ----
  const s8 = () => {
    if (!L.members.length) return `${head('담당자 추가·업무 배정')}${ctxStrip()}<div class="empty"><b>아직 담당자가 없습니다</b><p>직군별 담당자를 추가하면 업무와 필요한 문서가 배정됩니다.</p><button class="btn p" type="button" data-a="aiassign">AI 배정 제안 받기</button></div>`;
    return `${head('담당자 추가·업무 배정')}${ctxStrip()}
    <div class="l-g2 l-mem"><div class="card" style="gap:8px"><h3>담당자</h3>
      ${L.members.map((m, i) => `<div class="row">${rchip(m.role)}<span class="sp small">${esc(m.name)}</span>${m.joined ? '<span class="chip ok">참여 중</span>' : `<button type="button" class="chip l-inv ${m.invited ? 'go' : 'warn'}" data-a="minv" data-i="${i}" aria-pressed="${!!m.invited}">${m.invited ? '초대함(가상)' : '초대 전'}</button>`}</div>`).join('')}
      ${L.adding ? `<div class="l-add"><input class="fld" aria-label="이름" placeholder="예) 디자인 담당 B" data-k="newName" value="${esc(L.newName)}"><select class="fld" aria-label="직군" data-k="newRole" data-re>${ROLES.map(r => `<option ${L.newRole === r ? 'selected' : ''}>${r}</option>`).join('')}</select><div class="row"><button class="btn s p" type="button" data-a="madd">추가</button><button class="btn s" type="button" data-a="mcancel">취소</button></div></div>` : '<button class="btn s" type="button" data-a="mopen">담당자 추가</button>'}</div>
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
    ${L.started ? `<div class="banner ok"><div><b>프로젝트를 시작했습니다.</b><br>담당자 ${n}명에게 시작 알림이 갑니다(가상, 실제 발송 없음). 이후 칸반·진행 현황은 데모 범위 밖입니다.</div></div>`
      : bad ? `<div class="banner warn"><div><b>시작 전 확인이 남았습니다.</b><br>"${bad.t}"이(가) 끝나지 않았습니다. ${bad.s}에서 마쳐 주세요.</div><span class="sp"></span>${bad.go ? `<button class="btn s" type="button" data-go="${bad.go}">${bad.s.split(' ')[0]}로 이동</button>` : ''}</div>` : ''}
    <div class="l-g2" style="grid-template-columns:1fr 1fr"><div class="card"><h3>시작 전 점검</h3>${ck.map(c => `<div class="row"><span class="chip ${c.ok ? 'ok' : 'bad'}">${c.ok ? '완료' : '미완료'}</span><span>${c.t} <span class="sub small">${c.s}</span></span></div>`).join('')}</div>
      <div class="card"><h3>일정 관리</h3><table class="tbl"><thead><tr><th>다음 업무</th><th>시작</th><th>마감</th></tr></thead><tbody>${next3.map(t => `<tr><td>${esc(t.name)}${t.owner ? ` <span class="sub small">${esc(mem(t.owner).name)}</span>` : ''}</td><td>${mdw(t.start)}</td><td>${mdw(t.end)}</td></tr>`).join('')}</tbody></table>
        ${['마감 하루 전 담당자에게 알림', '업무 완료 시 다음 담당자에게 자동 요청', '주간 진행 요약 받기'].map((t, i) => `<label class="chk ${L.notif[i] ? 'on' : ''}" tabindex="0"><input type="checkbox" hidden data-a="notif" data-i="${i}" ${L.notif[i] ? 'checked' : ''}><i>✓</i><div>${t} ${i < 2 ? '<span class="chip">가상</span>' : ''}</div></label>`).join('')}</div></div>
    <div class="row"><span class="sp"></span><button class="btn p" type="button" data-a="start" ${all && !L.started ? '' : 'aria-disabled="true"'}>${L.started ? '시작됨 · 이후는 데모 범위 밖' : '프로젝트 시작하기'}</button></div>`;
  };

  // ---- 진행 현황(9단계에서 [프로젝트 시작하기] 뒤. 10단계가 아니라 9단계 화면이 바뀜. 모두 가상 값, 오늘 = 데모용 날짜) ----
  const TODAY = '2026-12-23';
  const stat = t => TODAY > t.end ? { s: '완료', p: 100 } : TODAY < t.start ? { s: '예정', p: 0 } : { s: '진행', p: Math.min(99, Math.round((off(TODAY) - off(t.start) + 1) / span(t) * 100)) };
  const SC = { 완료: 'ok', 진행: 'go', 예정: '' };
  const sP = () => {
    const S = L.tasks.map(stat), cnt = k => S.filter(x => x.s === k).length, all = Math.round(S.reduce((a, x) => a + x.p, 0) / S.length);
    const ni = S.findIndex(x => x.s !== '완료'), nt = L.tasks[ni], who = nt && nt.owner ? mem(nt.owner).name : '담당자';
    return `${head('진행 현황')}${ctxStrip()}
    <div class="card"><div class="row"><h3>${esc(L.pname)}</h3><span class="chip go">진행 중</span><span class="sp"></span><span class="sub small">오늘 ${mdw(TODAY)}(데모용 가상 날짜) · 전체 ${all}% · 완료 ${cnt('완료')} · 진행 ${cnt('진행')} · 예정 ${cnt('예정')}</span></div>
      ${gantt(TODAY, stat)}<div class="sub small">세로 선은 오늘, 막대 아래 줄은 진행률입니다. 상태와 진행률은 모두 가상 값입니다.</div></div>
    ${nt ? `<div class="card l-next"><div class="row"><h3>다음 할 일</h3>${AIC}<span class="sp"></span><span class="sub small">마감 ${mdw(nt.end)}</span></div><div>${rchip(nt.role)} <b>${esc(who)}</b> · ${esc(nt.name)}</div><div class="sub small">올릴 산출물: ${esc(nt.doc)}. 완료하면 다음 담당자에게 자동 요청이 갑니다(가상).</div></div>` : ''}
    <div class="card" style="padding:0"><table class="tbl"><thead><tr><th>업무</th><th>담당</th><th style="width:70px">상태</th><th style="width:70px">진행률</th><th style="width:130px">기간</th></tr></thead><tbody>${L.tasks.map((t, i) => `<tr><td>${rchip(t.role)} ${esc(t.name)}</td><td>${esc(t.owner ? mem(t.owner).name : '–')}</td><td><span class="chip ${SC[S[i].s]}">${S[i].s}</span></td><td>${S[i].p}%</td><td class="sub">${md(t.start)}~${md(t.end)}</td></tr>`).join('')}</tbody></table></div>
    ${aiBox('실제 진행 데이터가 아니라 데모용 가상 값입니다. 칸반과 실제 알림은 데모 범위 밖입니다.')}`;
  };

  // ---- 잠금(하단 주요 버튼 = 다음 단계) ----
  const OK = { report: () => L.agreed && L.direction !== 'stop' && vDone() && L.report.gen === 'done', prd: () => L.prd.approved, plan: () => L.planOk, team: () => L.assignOk };
  const WHY = {
    report: () => !vDone() ? `판정 ${C.sel.length}개를 모두 입력하면 열립니다` : L.report.gen !== 'done' ? 'AI 초안이 나오면 개선 방향을 고를 수 있습니다' : !L.direction ? '개선 방향을 고르세요' : L.direction === 'stop' ? '중단으로 기록했습니다. 다른 방향을 고르면 열립니다' : '합의를 기록해야 다음 단계가 열립니다',
    prd: () => 'CEO 승인 전에는 다음 단계가 잠깁니다', plan: () => '일정을 확정해야 다음 단계가 열립니다', team: () => unassigned() ? '모든 업무에 담당자를 정하고 배정을 확정하면 열립니다' : '배정을 확정해야 다음 단계가 열립니다',
  };

  // ---- 동작 ----
  const say = t => X && X.say && X.say(t);
  function onAct(a, el) {
    const i = +el.dataset.i, v = el.dataset.v;
    switch (a) {
      case 'verdict': L.verdicts[i] = v; L.agreed = false; L.prd.secs = null; L.prd.approved = false; touch(); break;
      case 'dir': L.direction = v; L.agreed = false; L.prd.secs = null; L.prd.approved = false; touch(); break;
      case 'agree': if (!L.direction || L.agreed) return false; L.agreed = true; say(L.direction === 'stop' ? '중단으로 기록했습니다. 다른 방향을 고르면 PRD 단계가 열립니다.' : '개선 방향 합의를 기록했습니다. 다음은 PRD 초안입니다.'); break;
      case 'rewrite': L.report.v++; L.report.custom = false; L.report.edit = false; L.report.gen = 'idle'; break;
      case 'retry': if (v === 'report') L.report.gen = 'idle'; else if (v === 'prd') L.prd.gen = 'idle'; else L.gen7 = 'idle'; break;
      case 'repedit': L.report.edit = !L.report.edit; break;
      case 'toc': L.prd.cur = i; { const n = document.getElementById('prd-' + i); if (n) n.scrollIntoView({ block: 'nearest' }); } break;
      case 'prdedit': L.prd.edit = !L.prd.edit; break;
      case 'prdrewrite': L.prd.secs = null; L.prd.gen = 'idle'; L.prd.approved = false; L.prd.edit = false; touch(); break;
      case 'approve': if (L.prd.approved) return false; L.prd.approved = true; say('PRD 승인 요청을 보냈고 CEO가 승인했습니다(가상). 다음은 프로젝트 일정입니다.'); break;
      case 'plan': if (L.planOk) return false; L.planOk = true; say('일정을 확정했습니다. 다음은 담당자 배정입니다.'); break;
      case 'aiassign': {
        L.members = [['프로덕트 리드', '기획'], ['디자인 리드', '디자인'], ['개발 리드', '개발'], ['QA 리드', 'QA'], ['그로스 리드', '그로스']].map(([name, role], k) => ({ id: 'm' + (k + 1), name, role, joined: k === 0, invited: k === 0 }));
        L.tasks.forEach(t => { const m = L.members.find(x => x.role === t.role); t.owner = m ? m.id : null; }); L.assignOk = false;
        say('업무마다 직군에 맞는 담당자를 제안했습니다. 초대와 배정 확정은 직접 해 주세요. 데모에서는 초대를 실제로 보내지 않습니다.'); break;
      }
      case 'minv': L.members[i].invited = !L.members[i].invited; break;
      case 'mopen': L.adding = true; break;
      case 'mcancel': L.adding = false; break;
      case 'madd': { const n = L.newName.trim(); if (!n) return false; L.members.push({ id: 'm' + Date.now(), name: n, role: L.newRole, invited: false }); L.newName = ''; L.adding = false; break; }
      case 'assign': if (unassigned() || L.assignOk) return false; L.members.forEach(m => { if (L.tasks.some(t => t.owner === m.id)) m.invited = true; }); L.assignOk = true; say('배정을 확정했습니다. 담당자에게 가는 초대는 가상입니다.'); break;
      case 'notif': L.notif[i] = el.checked; break;
      case 'start': if (L.started || checks().some(c => !c.ok)) return false; L.started = true; say('프로젝트를 시작했습니다. 담당자에게 알림이 갑니다(가상). 이제 진행 현황 화면입니다. 상태와 진행률은 모두 가상 값입니다.'); break;
      default: return false;
    }
    return true;
  }
  function invalidate(k) {
    if (/^report\./.test(k)) { L.report.custom = true; return false; }
    if (/^prd\./.test(k)) { const r = L.prd.approved; L.prd.approved = false; touch(); return r; }
    if (/^tasks\.\d+\.(start|end)$/.test(k)) { const t = L.tasks[k.split('.')[1]]; if (t.end < t.start) t.end = t.start; L.planOk = false; touch(); return true; }
    if (/^tasks\.\d+\.owner$/.test(k)) { const r = L.assignOk; L.assignOk = false; touch(); return r; }
    return false;
  }
  const setPath = (path, val) => { const k = path.split('.'); let o = L; k.slice(0, -1).forEach(x => o = o[x]); o[k[k.length - 1]] = val; };
  function redraw(el) { // 다시 그린 뒤 입력 중이던 칸에 커서를 돌려 줌
    const a = document.activeElement, k = a && a.dataset && a.dataset.k, pos = a && a.selectionStart;
    X.refresh();
    if (k) { const n = el.querySelector(`[data-k="${k}"]`); if (n) { n.focus(); try { if (pos != null) n.setSelectionRange(pos, pos); } catch (e) {} } }
  }
  function bind(el) {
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
      qa: { '보류는 어떻게 다루나요?': '보류는 "근거가 부족하다"는 뜻입니다. 보고서에 보류로 남기고, 추가 데이터를 받은 뒤 다시 판정하는 방법을 권합니다.', '팀에 어떻게 공유하나요?': '보고서 초안과 개선 방향을 팀에 보여 주고 합의를 기록하세요. 합의가 기록되면 PRD 단계가 열립니다.', '아님이 많으면요?': '"아님"이 많으면 요청 그대로 진행하기보다 방향 변경이나 중단을 검토합니다. 이유는 보고서에 남겨 두세요.' }, fallback: GEN },
    prd: { ctx: 'PRD 초안 · 근거 연결', greet: [{ w: 'ai', t: '앞 단계 자료를 번호로 묶어 초안을 썼습니다. 근거가 없는 숫자는 "확인 필요"로 남겼으니 직접 채워 주세요. 승인은 CEO가 합니다. 제가 승인을 대신하지 않습니다.' }],
      qa: { '목표 지표는 무엇으로 정하나요?': '문제 문장의 손해(재문의·처리 지연)를 숫자로 줄 수 있는 값을 고르세요. 예를 들어 재문의율입니다. 현재 값이 없으면 "확인 필요"로 두고 데이터를 먼저 받습니다.', '범위에서 뺄 것은?': '검증으로 확인하지 못한 기능과 이번 데모에서 못 다루는 것(모바일 앱, 실제 알림)은 제외로 옮기세요.' }, fallback: GEN },
    plan: { ctx: '프로젝트 생성 · 간트 차트', greet: [{ w: 'ai', t: 'PRD 범위에서 업무 5개와 순서를 만들었습니다. 기간은 가상 값입니다. 담당자와 확인하고 날짜를 고친 뒤 확정해 주세요.' }],
      qa: { '개발 기간을 줄일 수 있나요?': '화면 수정이 작으면 줄일 수 있지만 개발 리드가 직접 어림해야 합니다. 날짜를 고치면 막대가 바로 바뀝니다.', '개발과 디자인이 겹쳐도 되나요?': '화면이 확정된 부분부터 개발을 시작하면 겹칠 수 있습니다. 지금은 이틀 겹치게 잡았습니다.', 'QA를 먼저 시작해도 되나요?': '테스트 케이스 작성은 PRD 승인 뒤 먼저 할 수 있습니다. 실제 테스트는 개발이 끝난 뒤입니다.' }, fallback: GEN },
    team: { ctx: '담당자 추가·업무 배정', greet: [{ w: 'ai', t: '일정의 업무를 맡을 담당자가 필요합니다. [AI 배정 제안 받기]를 누르면 직군별로 제안합니다. 초대와 배정 확정은 직접 해 주세요. 데모에서는 초대를 실제로 보내지 않습니다.' }],
      qa: { '한 사람이 두 업무를 맡아도 되나요?': '기간이 겹치지 않으면 가능합니다. 겹치면 한 명을 더 추가하세요.', '문서 형식은 누가 정하나요?': '다음 담당자가 받을 문서와 형식은 AI가 제안했고, 받는 사람과 합의해 고칩니다.' }, fallback: GEN },
    start: { ctx: '일정 관리·프로젝트 시작', greet: [{ w: 'ai', t: '시작 전 점검 6개를 앞 단계 결과로 확인했습니다. 모두 끝나면 [프로젝트 시작하기]가 열립니다. 시작하면 담당자에게 알림이 가고 칸반이 만들어집니다(데모에서는 가상).' }],
      qa: { '시작하면 무엇이 바뀌나요?': '첫 업무 담당자에게 요청이 가고 업무 보드가 열립니다. 이 데모에서는 알림을 보내지 않습니다.', '알림은 언제 가나요?': '마감 하루 전과 업무가 끝나 다음 담당자에게 넘어갈 때 갑니다. 아래 체크로 끄고 켤 수 있습니다(가상).' }, fallback: GEN },
  };

  CHAT.progress = { ctx: '진행 현황 · 간트와 다음 할 일', greet: [],
    qa: { '다음 할 일은 어떻게 정했나요?': '아직 끝나지 않은 업무 중 가장 먼저 시작한 업무를 골랐습니다. 가상 값이니 실제로는 담당자가 완료를 눌러 바뀝니다.', '진행률은 어떻게 계산하나요?': '데모에서는 오늘 날짜가 업무 기간의 어디쯤인지로 가상 계산했습니다. 실제 제품에서는 담당자가 입력합니다.', '일정이 밀리면요?': '7단계에서 날짜를 고치면 일정을 다시 확정해야 하고, 이 화면은 시작 전 점검부터 다시 거칩니다.' }, fallback: GEN };
  const mk = (id, title, view, next) => ({
    id, title, chat: CHAT[id],
    render(el, ctx) { sync(ctx); el.innerHTML = `<section class="l-sec">${view()}</section>`; bind(el); },
    ...(next ? { primary(ctx) { sync(ctx); const ok = OK[id](); return { label: '다음: ' + next, ok, why: ok ? '' : WHY[id]() }; } } : {}),
  });
  const last = mk('start', '일정·시작', () => L.started ? sP() : s9(), null);
  Object.defineProperties(last, { // 시작한 뒤에는 같은 9단계가 "진행 현황"(단계 수는 그대로 9)
    title: { get: () => L.started ? '진행 현황' : '일정·시작', enumerable: true }, chat: { get: () => L.started ? CHAT.progress : CHAT.start, enumerable: true },
  });
  window.PMLaterSteps = [
    mk('report', '1차 보고', s5, 'PRD 초안'), mk('prd', 'PRD 초안', s6, '프로젝트 생성'), mk('plan', '프로젝트 생성', s7, '담당자 배정'),
    mk('team', '담당자 배정', s8, '일정·시작'), last,
  ];
})();
