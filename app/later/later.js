/* 5~9단계(가상 데이터) 화면 모듈. app/later/ 밖의 파일은 건드리지 않는다.
   공개 API: window.Later = { steps, reset, reply }
   steps[i] = { n, title, render(ctx) -> html, bind(root, onChange), done(), reason, chat(ctx) }
   ctx(앞 단계 값, 없으면 예시로 대체): { sentence, items:[{label,count,pct}], total, hypothesis } */
(function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const p1 = n => (Math.round(n * 10) / 10).toString();
  const ROLE = { PM: '#9fbbe0', 기획: '#c0a8dd', 디자인: '#d7a2b6', 개발: '#9fc9a2', QA: '#e2c07e', 마케팅: '#dfa88f' };
  const ROLES = Object.keys(ROLE);
  const METHODS = { agile: '애자일', waterfall: '워터폴', lean: '린' };

  // 앞 단계 값이 없을 때 쓰는 예시(실제 4단계 집계와 같은 모양)
  const EX = {
    sentence: '방문 판매로 가입한 고객과 CS 상담 담당자가, 문의 종류별 비중을 확인한 적이 없어 몇몇 로그인 불편 사례만 보고 우선순위를 정하고 있다. 더 많은 문의가 쌓이는 문제를 놓쳐 처리가 늦어지고 해지로 이어질 수 있다.',
    total: 1240,
    items: [{ label: '로그인·인증', count: 412, pct: 33.2 }, { label: '결제·환불', count: 298, pct: 24 }, { label: '배송·방문 일정', count: 237, pct: 19.1 }, { label: '상품 문의', count: 168, pct: 13.5 }, { label: '기타', count: 125, pct: 10.1 }],
    hypothesis: 'H1 로그인·인증 문의가 전체 문의의 30% 이상이다',
  };
  const norm = c => { c = c || {}; const items = (c.items && c.items.length ? c.items : EX.items); return { sentence: c.sentence || EX.sentence, items, total: c.total || items.reduce((a, i) => a + i.count, 0), hypothesis: c.hypothesis || EX.hypothesis, demo: !c.items }; };

  const TASKS = { // 3가지 방식 모두 6개 업무, 직군 순서 같음 → 방식을 바꿔도 담당 배정 유지
    agile: [['요구사항 확정', 0, 1], ['UI/UX 설계', 0, 2], ['개발 스프린트 1', 1, 2], ['개발 스프린트 2', 3, 2], ['QA·사용자 테스트', 4, 2], ['베타 운영 준비', 5, 1]],
    waterfall: [['요구사항 정의', 0, 2], ['설계', 2, 2], ['구현 1', 4, 2], ['구현 2', 6, 1], ['통합 테스트', 7, 1], ['출시 준비', 7, 1]],
    lean: [['핵심 가설 정리', 0, 1], ['프로토타입 설계', 0, 1], ['최소 기능 개발', 1, 2], ['측정 기능 개발', 2, 1], ['사용자 반응 측정', 3, 2], ['런칭 실험', 4, 1]],
  };
  const TROLE = ['기획', '디자인', '개발', '개발', 'QA', '마케팅'];

  const fresh = () => ({
    verdicts: [null, null, '보류'], decision: null, opinion: '', shared: false,
    prd: { goal: '', in: '', out: '', reqs: null, requested: false, approved: false },
    pname: '방문 판매 CS 개선', method: 'agile', start: '2026-12-21', tasks: null, created: false, sel: 0,
    members: [
      { id: 'm1', name: '기획 담당 A', role: '기획', invited: false }, { id: 'm2', name: '디자인 담당 B', role: '디자인', invited: false },
      { id: 'm3', name: '개발 담당 C', role: '개발', invited: false }, { id: 'm4', name: '개발 담당 D', role: '개발', invited: false },
      { id: 'm5', name: 'QA 담당 E', role: 'QA', invited: false }, { id: 'm6', name: '마케팅 담당 F', role: '마케팅', invited: false },
    ], newName: '', newRole: '개발', confirmed: false, started: false,
  });
  let L = fresh();
  let C = norm();

  const top = () => C.items[0];
  // ---- 날짜 ----
  const addDays = (iso, d) => { const t = new Date(iso + 'T12:00:00'); t.setDate(t.getDate() + d); return t; };
  const md = t => String(t.getMonth() + 1).padStart(2, '0') + '.' + String(t.getDate()).padStart(2, '0');
  const sDate = t => md(addDays(L.start, 7 * t.s)), eDate = t => md(addDays(L.start, 7 * (t.s + t.l) - 3));
  const ensure = () => {
    if (!L.prd.goal) { L.prd.goal = `"${top().label}" 문의 처리 시간을 줄이고, 문의 종류별 비중을 매달 확인할 수 있게 한다.`; L.prd.in = `문의 종류 자동 분류, "${top().label}" 안내, 비중 보기 화면`; L.prd.out = '소셜 로그인(검증 결과에 따라 다음 단계에서 판단), 모바일 앱'; }
    if (!L.prd.reqs) L.prd.reqs = [
      { t: `"${top().label}" 문의 자동 분류`, p: 'P0', on: true }, { t: `"${top().label}" 문의 전용 안내·FAQ`, p: 'P0', on: true },
      { t: '문의 종류별 비중 보기(월간)', p: 'P1', on: true }, { t: '소셜 로그인 연동', p: 'P2', on: false },
    ];
    if (!L.tasks) setMethod(L.method);
  };
  function setMethod(m) {
    const old = L.tasks || []; L.method = m;
    L.tasks = TASKS[m].map(([name, s, l], i) => ({ name, s, l, role: TROLE[i], owner: old[i] ? old[i].owner : null }));
  }
  const mem = id => L.members.find(m => m.id === id);

  // ---- 공통 조각 ----
  const head = (n, t, sub) => `<h2>${n}. ${t}</h2><p class="sub" style="margin:0">${sub}</p>`;
  const aiNote = txt => `<div class="ai"><span class="ic">AI</span><div><span class="chip ai">가상 응답</span> ${txt}</div></div>`;
  const chk = (a, on, label) => `<label class="chk ${on ? 'on' : ''}" tabindex="0"><input type="checkbox" hidden data-a="${a}" ${on ? 'checked' : ''}><i>✓</i><span>${label}</span></label>`;
  const vcls = v => v === '맞음' ? 'ok' : v === '아님' ? 'bad' : 'warn';
  const wk = () => Math.max(6, ...L.tasks.map(t => t.s + t.l));

  // ---- 5단계 ----
  function vrows() {
    const t = top(), v0 = t.pct >= 30;
    if (L.verdicts[0] == null) L.verdicts[0] = v0 ? '맞음' : '아님';
    if (L.verdicts[1] == null) L.verdicts[1] = '맞음';
    return [
      { id: 'V1', m: '상담 기록 재집계(앞 단계 실제 집계)', rule: '상위 분류 비중 30% 이상', res: `"${t.label}" ${p1(t.pct)}% (전체 ${C.total}건)`, real: true },
      { id: 'V2', m: '상담 담당자 5명 인터뷰(가상 결과)', rule: '5명 중 3명 이상이 같은 불편을 말함', res: '5명 중 4명이 같은 불편을 말함', real: false },
      { id: 'V3', m: '처리 일수 비교(가상 결과)', rule: '상위 분류 평균 처리 일수가 전체 평균보다 1일 이상 김', res: '평균 +0.6일 (기준에 못 미침, 표본 적음)', real: false },
    ];
  }
  function concl() {
    const bad = L.verdicts.filter(v => v === '아님').length, hold = L.verdicts.filter(v => v === '보류').length, ok = L.verdicts.filter(v => v === '맞음').length;
    if (hold) return { cls: 'warn', h: '아직 결론을 낼 수 없습니다', t: `보류 ${hold}건이 남아 있습니다. 모든 가설을 [맞음] 또는 [아님]으로 판정해 주세요.` };
    if (bad) return { cls: 'bad', h: `가설 ${bad}건이 맞지 않았습니다`, t: `맞음 ${ok} · 아님 ${bad}. 처음 생각한 방향을 그대로 진행하기 어렵습니다. [범위 변경] 또는 [중단]을 골라 주세요.` };
    return { cls: 'ok', h: '가설이 모두 맞았습니다', t: `맞음 ${ok}건. "${top().label}" 문의를 줄이는 방향으로 개선을 진행할 근거가 있습니다.` };
  }
  function s5() {
    ensure(); const rows = vrows(), c = concl(), bad = L.verdicts.includes('아님');
    const max = Math.max(...C.items.map(i => i.pct));
    return `<section>${head(5, '검증 결과·1차 보고', '앞 단계의 문제·분류 집계·가설과 검증 결과를 모아 1차 보고서를 만듭니다. 검증 결과 2건은 가상 값입니다.')}
    <div class="card"><h3>문제 문장 <span class="chip">앞 단계</span></h3><p style="margin:0">${esc(C.sentence)}</p></div>
    <div class="two" style="grid-template-columns:1fr 1fr"><div class="card"><h3>분류 집계 <span class="chip">앞 단계 · 전체 ${C.total}건</span></h3>
      <table class="tbl"><tbody>${C.items.slice(0, 6).map(i => `<tr><td>${esc(i.label)}</td><td class="n">${i.count}</td><td class="n">${p1(i.pct)}%</td><td style="width:90px"><div class="prog"><i style="width:${i.pct / max * 100}%"></i></div></td></tr>`).join('')}</tbody></table></div>
      <div class="card"><h3>선택한 가설</h3><p style="margin:0"><b class="mono">${esc(C.hypothesis)}</b></p><span class="sub small">판정 기준과 검증 방법은 가설 단계에서 정한 내용입니다.</span></div></div>
    <div class="card"><h3>검증 결과 <span class="chip ai">가상 데이터</span></h3><table class="tbl"><tr><th style="width:36px">ID</th><th>검증 방법</th><th>판정 기준</th><th>결과</th><th style="width:210px">판정 (눌러서 바꾸기)</th></tr>
      ${rows.map((r, i) => `<tr><td class="mono">${r.id}</td><td>${r.m}</td><td>${r.rule}</td><td>${r.res}</td><td><span class="row" style="gap:4px">${['맞음', '아님', '보류'].map(v => `<button class="btn s ${L.verdicts[i] === v ? 'p' : ''}" data-a="verdict" data-i="${i}" data-v="${v}" aria-pressed="${L.verdicts[i] === v}">${v}</button>`).join('')}</span></td></tr>`).join('')}</table></div>
    <div class="banner ${c.cls}"><div><b>${c.h}</b><br>${c.t}</div></div>
    <div class="card"><h3>1차 보고서</h3><label class="t" for="op">팀 의견·합의 기록</label><textarea class="fld" id="op" rows="2" data-k="opinion" placeholder="예) 기획 담당 A: 진행 찬성 / 개발 담당 C: 소셜 로그인은 뒤로 미루자">${esc(L.opinion)}</textarea>
      <div class="row"><span class="gate">결정</span>
      <button class="btn ${L.decision === 'go' ? 'p' : ''}" data-a="decide" data-v="go" ${bad || L.verdicts.includes('보류') ? 'aria-disabled="true"' : ''}>개선 방향으로 진행</button>
      <button class="btn ${L.decision === 'change' ? 'p' : ''}" data-a="decide" data-v="change">범위 변경</button>
      <button class="btn ${L.decision === 'stop' ? 'p' : ''}" data-a="decide" data-v="stop">중단</button>
      <span class="sp"></span><button class="btn" data-a="share">${L.shared ? '보고서 공유됨 ✓' : '보고서 공유(가상)'}</button></div>
      ${L.decision === 'go' ? '<div class="banner ok"><b>진행 결정이 기록되었습니다. 다음 단계(PRD 초안)가 열립니다.</b></div>' : ''}
      ${L.decision === 'change' ? '<div class="banner warn"><b>범위 변경으로 기록했습니다.</b> 데모에서는 검증 결과를 고쳐 [개선 방향으로 진행]이 가능해야 다음으로 갈 수 있습니다.</div>' : ''}
      ${L.decision === 'stop' ? '<div class="banner bad"><b>중단으로 기록했습니다.</b> 이 프로젝트는 여기서 멈춥니다. 되돌리려면 다른 결정을 눌러 주세요.</div>' : ''}</div></section>`;
  }

  // ---- 6단계 ----
  function s6() {
    ensure(); const P = L.prd, st = P.approved ? ['ok', '확정'] : P.requested ? ['warn', '승인 대기'] : ['', '초안'];
    return `<section>${head(6, 'PRD 초안', '앞 단계 자료를 연결해 만든 초안입니다. 직접 고치고, 승인 요청 후 승인자가 확정합니다.')}
    ${aiNote('문제·검증 결과를 바탕으로 PRD 초안을 만들었습니다. 사람이 읽고 고쳐 주세요.')}
    <div class="card"><div class="row"><h3>문제</h3><span class="chip">앞 단계 연결</span><span class="sp"></span><span class="chip ${st[0]}">${st[1]}</span></div><p style="margin:0">${esc(C.sentence)}</p></div>
    <div class="card"><label class="t" for="goal">목표</label><textarea class="fld" id="goal" rows="2" data-k="prd.goal">${esc(P.goal)}</textarea>
      <div class="two" style="grid-template-columns:1fr 1fr"><div><label class="t" for="sin">범위: 포함</label><textarea class="fld" id="sin" rows="2" data-k="prd.in">${esc(P.in)}</textarea></div><div><label class="t" for="sout">범위: 제외</label><textarea class="fld" id="sout" rows="2" data-k="prd.out">${esc(P.out)}</textarea></div></div></div>
    <div class="card" style="padding:0"><div class="row" style="padding:10px 14px"><h3>요구사항 목록</h3><span class="sub small">${P.reqs.filter(r => r.on).length}개 포함</span></div>
      <table class="tbl"><tr><th style="width:36px">포함</th><th style="width:48px">ID</th><th>요구사항 (직접 고칠 수 있습니다)</th><th style="width:110px">우선순위</th><th style="width:50px"></th></tr>
      ${P.reqs.map((r, i) => `<tr><td><input type="checkbox" aria-label="포함" data-a="reqon" data-i="${i}" ${r.on ? 'checked' : ''}></td><td class="mono">R${i + 1}</td><td><input class="fld" aria-label="요구사항" data-k="prd.reqs.${i}.t" value="${esc(r.t)}"></td>
        <td><select class="fld" aria-label="우선순위" data-k="prd.reqs.${i}.p" data-re>${['P0', 'P1', 'P2'].map(x => `<option ${r.p === x ? 'selected' : ''}>${x}</option>`).join('')}</select></td><td><button class="btn s" data-a="reqdel" data-i="${i}" aria-label="삭제">삭제</button></td></tr>`).join('')}</table>
      <div style="padding:8px 14px"><button class="btn s" data-a="reqadd">+ 요구사항 추가</button></div></div>
    <div class="row"><span class="sub small">작성자와 승인자는 같은 사람이 될 수 없습니다. 승인자: 프로덕트 리드(가상)</span><span class="sp"></span>
      ${P.approved ? '<span class="chip ok">승인됨 — 다음 단계가 열렸습니다</span>' : P.requested ? '<button class="btn p" data-a="approve">승인자로서 승인(가상)</button><button class="btn" data-a="unreq">요청 취소</button>' : '<button class="btn p" data-a="reqprd">승인 요청</button>'}</div></section>`;
  }

  // ---- 7단계 ----
  function gantt() {
    const W = wk(), bar = (t, i) => `<button class="gbar ${L.sel === i ? 'sel' : ''}" style="grid-column:${t.s + 2}/${t.s + t.l + 2};background:${ROLE[t.role]}" data-a="gsel" data-i="${i}" title="${esc(t.name)} ${sDate(t)}~${eDate(t)}">${esc(t.name)}</button>`;
    return `<div class="gantt" style="--w:${W}" role="table" aria-label="간트 차트"><div class="gh"><span></span>${Array.from({ length: W }, (_, k) => `<span>W${k + 1}<br><small>${md(addDays(L.start, 7 * k))}</small></span>`).join('')}</div>
      ${L.tasks.map((t, i) => `<div class="gr"><span class="gl"><i class="rd" style="background:${ROLE[t.role]}"></i>${esc(t.role)}</span>${Array.from({ length: W }, () => '<b></b>').join('')}${bar(t, i)}</div>`).join('')}</div>`;
  }
  function s7() {
    ensure(); const t = L.tasks[L.sel], end = md(addDays(L.start, 7 * wk() - 3));
    return `<section>${head(7, '프로젝트 생성', '프로젝트 이름·방식·시작일을 정하면 업무 일정(간트 차트)이 만들어집니다. 막대를 눌러 기간을 고칠 수 있습니다.')}
    <div class="card"><div class="row" style="gap:16px;align-items:flex-end"><div style="flex:1"><label class="t" for="pn">프로젝트 이름</label><input class="fld" id="pn" data-k="pname" value="${esc(L.pname)}"></div>
      <div><label class="t" for="pm">방식</label><select class="fld" id="pm" data-a="method">${Object.entries(METHODS).map(([k, v]) => `<option value="${k}" ${L.method === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
      <div><label class="t" for="ps">시작일</label><input class="fld" type="date" id="ps" data-k="start" data-re value="${L.start}"></div></div></div>
    ${aiNote(`${METHODS[L.method]} 방식으로 업무 6개를 나눠 일정을 만들었습니다. 전체 기간 ${wk()}주(~ ${end}).`)}
    <div class="card"><div class="row"><h3>간트 차트</h3><span class="sub small">${md(addDays(L.start, 0))} ~ ${end}</span><span class="sp"></span>${Object.keys(ROLE).filter(r => L.tasks.some(t => t.role === r)).map(r => `<span class="chip" style="background:${ROLE[r]}">${r}</span>`).join('')}</div>${gantt()}</div>
    <div class="card" style="padding:0"><table class="tbl"><tr><th>업무</th><th style="width:70px">직군</th><th style="width:90px">시작 주</th><th style="width:90px">기간(주)</th><th style="width:130px">일정</th></tr>
      ${L.tasks.map((x, i) => `<tr class="${L.sel === i ? 'rsel' : ''}"><td><button class="lnk" data-a="gsel" data-i="${i}">${esc(x.name)}</button></td><td><span class="chip" style="background:${ROLE[x.role]}">${x.role}</span></td>
        <td><input class="fld" type="number" min="1" max="12" aria-label="시작 주" data-k="tasks.${i}.s" data-off="1" data-re value="${x.s + 1}"></td><td><input class="fld" type="number" min="1" max="8" aria-label="기간" data-k="tasks.${i}.l" data-re value="${x.l}"></td><td class="n">${sDate(x)} ~ ${eDate(x)}</td></tr>`).join('')}</table></div>
    <div class="row"><span class="sub small">선택한 업무: <b>${esc(t.name)}</b></span><span class="sp"></span>${L.created ? '<span class="chip ok">프로젝트 생성됨 — 다음 단계가 열렸습니다</span>' : '<button class="btn p" data-a="create">프로젝트 생성</button>'}</div></section>`;
  }

  // ---- 8단계 ----
  const unassigned = () => L.tasks.filter(t => !t.owner).length;
  function s8() {
    ensure(); const load = id => L.tasks.filter(t => t.owner === id).length;
    return `<section>${head(8, '담당자 추가·업무 배정', '팀원을 초대하고 업무마다 담당자를 정합니다. 초대는 데모에서 실제로 보내지 않습니다.')}
    <div class="card" style="padding:0"><div class="row" style="padding:10px 14px"><h3>담당자</h3><span class="sub small">${L.members.filter(m => m.invited).length}/${L.members.length}명 초대함</span><span class="sp"></span>
      <input class="fld" style="width:170px" aria-label="이름" data-k="newName" placeholder="예) 디자인 담당 G" value="${esc(L.newName)}"><select class="fld" style="width:96px" aria-label="직군" data-k="newRole">${ROLES.map(r => `<option ${L.newRole === r ? 'selected' : ''}>${r}</option>`).join('')}</select><button class="btn s" data-a="madd">추가</button></div>
      <table class="tbl"><tr><th>이름</th><th style="width:80px">직군</th><th style="width:80px">맡은 업무</th><th style="width:150px">초대 상태</th></tr>
      ${L.members.map((m, i) => `<tr><td><i class="rd" style="background:${ROLE[m.role]}"></i> ${esc(m.name)}</td><td><span class="chip" style="background:${ROLE[m.role]}">${m.role}</span></td><td class="n">${load(m.id)}건</td>
        <td>${m.invited ? '<span class="chip ok">초대함(가상)</span> <button class="btn s" data-a="minv" data-i="' + i + '">취소</button>' : '<button class="btn s" data-a="minv" data-i="' + i + '">초대 보내기</button>'}</td></tr>`).join('')}</table></div>
    <div class="card" style="padding:0"><div class="row" style="padding:10px 14px"><h3>업무 배정</h3><span class="chip ${unassigned() ? 'warn' : 'ok'}">${unassigned() ? `미배정 ${unassigned()}건` : '모두 배정됨'}</span><span class="sp"></span><button class="btn s" data-a="auto"><span class="chip ai" style="height:16px">가상</span> AI 제안대로 배정</button></div>
      <table class="tbl"><tr><th>업무</th><th style="width:150px">일정</th><th style="width:70px">직군</th><th style="width:210px">담당자 (바꾸기)</th><th style="width:150px">확인</th></tr>
      ${L.tasks.map((t, i) => { const o = mem(t.owner), w = []; if (o && o.role !== t.role) w.push('직군이 다릅니다'); if (o && !o.invited) w.push('초대가 필요합니다'); return `<tr><td>${esc(t.name)}</td><td class="n">${sDate(t)} ~ ${eDate(t)}</td><td><span class="chip" style="background:${ROLE[t.role]}">${t.role}</span></td>
        <td><select class="fld" aria-label="${esc(t.name)} 담당자" data-k="tasks.${i}.owner" data-re><option value="">선택 안 함</option>${L.members.map(m => `<option value="${m.id}" ${t.owner === m.id ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select></td>
        <td>${!o ? '<span class="chip bad">미배정</span>' : w.length ? `<span class="chip warn">${w.join(' · ')}</span>` : '<span class="chip ok">확인됨</span>'}</td></tr>`; }).join('')}</table></div></section>`;
  }

  // ---- 9단계 ----
  function checks() {
    const un = unassigned(), notInv = L.tasks.filter(t => t.owner && !mem(t.owner).invited).length;
    const dbl = L.members.filter(m => { const wks = {}; let bad = false; L.tasks.filter(t => t.owner === m.id).forEach(t => { for (let k = t.s; k < t.s + t.l; k++) { if (wks[k]) bad = true; wks[k] = 1; } }); return bad; });
    return [
      { ok: L.prd.approved, t: 'PRD가 승인됨', hint: '6단계에서 승인해 주세요' },
      { ok: !un, t: '모든 업무에 담당자가 있음', hint: `미배정 ${un}건 (8단계)` },
      { ok: !notInv, t: '담당자가 모두 초대됨', hint: `초대 필요 ${notInv}건 (8단계)` },
      { ok: !dbl.length, t: '같은 주에 한 사람에게 겹치는 업무가 없음', hint: dbl.map(m => m.name).join(', ') + ' 일정이 겹칩니다 (7단계 또는 8단계에서 조정)' },
    ];
  }
  const allOk = () => checks().every(c => c.ok);
  function s9() {
    ensure(); const ck = checks(), W = wk();
    return `<section>${head(9, '일정 관리·프로젝트 시작', '일정과 담당을 마지막으로 확인하고 프로젝트를 시작합니다.')}
    <div class="two" style="grid-template-columns:1fr 1fr"><div class="card"><h3>시작 전 확인</h3>${ck.map(c => `<div class="row" style="align-items:flex-start;gap:8px"><span class="chip ${c.ok ? 'ok' : 'bad'}">${c.ok ? '통과' : '확인'}</span><span>${c.t}${c.ok ? '' : `<br><span class="sub small">${c.hint}</span>`}</span></div>`).join('')}</div>
      <div class="card"><h3>프로젝트 요약</h3><dl class="kv" style="margin:0;display:grid;grid-template-columns:70px 1fr;gap:4px"><dt class="sub">이름</dt><dd style="margin:0">${esc(L.pname)}</dd><dt class="sub">방식</dt><dd style="margin:0">${METHODS[L.method]}</dd>
        <dt class="sub">시작일</dt><dd style="margin:0"><input class="fld" type="date" aria-label="시작일" data-k="start" data-re value="${L.start}" ${L.started ? 'disabled' : ''}></dd><dt class="sub">기간</dt><dd style="margin:0">${W}주 (~ ${md(addDays(L.start, 7 * W - 3))})</dd><dt class="sub">업무</dt><dd style="margin:0">${L.tasks.length}개 · 담당 ${new Set(L.tasks.map(t => t.owner).filter(Boolean)).size}명</dd></dl></div></div>
    <div class="card"><h3>담당자별 주간 일정</h3><div style="overflow-x:auto"><table class="tbl"><tr><th>담당자</th>${Array.from({ length: W }, (_, k) => `<th class="n">W${k + 1}<br><small>${md(addDays(L.start, 7 * k))}</small></th>`).join('')}</tr>
      ${L.members.filter(m => L.tasks.some(t => t.owner === m.id)).map(m => `<tr><td>${esc(m.name)}</td>${Array.from({ length: W }, (_, k) => { const ts = L.tasks.filter(t => t.owner === m.id && k >= t.s && k < t.s + t.l); return `<td class="n" style="${ts.length ? `background:${ts.length > 1 ? 'var(--warn-bg)' : ROLE[m.role]}` : ''}">${ts.length > 1 ? '겹침' : ts.length ? esc(ts[0].name.slice(0, 5)) : ''}</td>`; }).join('')}</tr>`).join('') || `<tr><td colspan="${W + 1}" class="sub">아직 배정된 업무가 없습니다. 8단계에서 배정해 주세요.</td></tr>`}</table></div></div>
    <div class="card"><div class="row">${chk('confirm', L.confirmed, '일정과 담당을 확인했습니다')}<span class="sp"></span>
      ${L.started ? '<span class="chip ok">프로젝트 시작됨</span>' : `<button class="btn p" data-a="start" ${allOk() && L.confirmed ? '' : 'aria-disabled="true"'}>프로젝트 시작</button>`}</div>
      ${!L.started && !(allOk() && L.confirmed) ? `<span class="sub small">${allOk() ? '확인에 체크하면 시작할 수 있습니다.' : '위 확인 항목을 모두 통과해야 시작할 수 있습니다.'}</span>` : ''}
      ${L.started ? `<div class="banner ok"><div><b>"${esc(L.pname)}" 프로젝트가 시작되었습니다.</b><br>${L.tasks.length}개 업무가 담당자에게 배정되었고 첫 업무는 ${sDate(L.tasks[0])}에 시작합니다. 데모에서는 알림을 실제로 보내지 않습니다. 데모 범위의 마지막 화면입니다.</div></div>` : ''}</div></section>`;
  }

  // ---- 단계 잠금 ----
  const decOk = () => L.decision === 'go' && !L.verdicts.includes('보류') && !L.verdicts.includes('아님');
  const D = { 5: decOk, 6: () => L.prd.approved, 7: () => L.created, 8: () => !unassigned(), 9: () => L.started };
  const REASON = { 5: '모든 가설을 판정하고 [개선 방향으로 진행]을 기록해야 다음으로 갈 수 있습니다.', 6: 'PRD 승인이 필요합니다. [승인 요청] 후 승인해 주세요.', 7: '[프로젝트 생성]을 눌러야 다음으로 갈 수 있습니다.', 8: '모든 업무에 담당자를 배정해야 다음으로 갈 수 있습니다.', 9: '데모 범위의 마지막 단계입니다.' };

  // ---- AI 상담 대본(모두 가상 응답) ----
  const SCRIPT = {
    5: { hello: '검증 결과를 정리했습니다. 판정은 사람이 정합니다.', ctx: '검증 결과·1차 보고', qs: ['보류 판정은 어떻게 하나요?', '"아님"이면 어떻게 되나요?', '보고서에 뭘 넣나요?'],
      qa: [['보류', '근거가 부족하면 [보류]로 두되, 데모에서는 모든 가설을 [맞음] 또는 [아님]으로 판정해야 다음 단계가 열립니다. 표본이 적은 V3은 추가 데이터를 받은 뒤 다시 판정하는 것이 좋습니다.'], ['아님', '가설이 맞지 않으면 처음 방향을 그대로 진행하지 않고 [범위 변경] 또는 [중단]을 고릅니다. 이유를 팀 의견 칸에 남겨 두면 나중에 같은 가설을 다시 세우지 않아도 됩니다.'], ['보고서', '문제 문장, 분류 집계, 가설별 판정, 팀 의견, 결정 이유를 담습니다. 숫자는 위 표의 값만 쓰고, 가상 결과는 가상이라고 표시하세요.']] },
    6: { hello: 'PRD 초안은 앞 단계 자료를 연결해 만들었습니다. 고칠 곳을 알려 드릴 수 있습니다.', ctx: 'PRD 초안', qs: ['P0는 어떻게 정하나요?', '범위에서 뭘 빼나요?', '승인은 누가 하나요?'],
      qa: [['P0', '검증된 문제를 직접 줄이는 기능이 P0입니다. 검증 결과가 약한 기능은 P1·P2로 내리세요.'], ['범위', '검증으로 확인하지 못한 기능은 제외로 옮기세요. 예를 들어 소셜 로그인은 근거가 약하면 이번 범위에서 뺍니다.'], ['승인', '승인은 지정된 승인자만 합니다. 작성자와 승인자는 같은 사람이 될 수 없어서, 데모에서는 [승인자로서 승인(가상)]으로 대신합니다.']] },
    7: { hello: '방식을 바꾸면 일정이 다시 계산됩니다. 담당 배정은 유지됩니다.', ctx: '프로젝트 생성(간트 차트)', qs: ['애자일·워터폴·린 중 뭐가 좋나요?', '기간은 어떻게 정하나요?', '일정을 줄이려면?'],
      qa: [['방식', '요구사항이 바뀔 가능성이 크면 애자일, 범위와 일정이 고정이면 워터폴, 가설 검증이 목적이면 린이 맞습니다. 이 프로젝트는 아직 가설 단계라 린도 후보입니다.'], ['기간', '업무 크기를 주 단위로 어림하고, 같은 직군 업무가 겹치지 않게 놓으세요. 막대를 눌러 시작 주와 기간을 바꾸면 날짜가 바로 바뀝니다.'], ['줄이', '다른 직군 업무는 겹쳐도 되지만, 같은 사람이 맡을 업무는 겹치면 9단계 확인에서 걸립니다. 범위를 줄이는 것이 먼저입니다.']] },
    8: { hello: '직군에 맞는 담당자를 제안할 수 있습니다. 최종 배정은 사람이 합니다.', ctx: '담당자·업무 배정', qs: ['누구에게 맡기면 되나요?', '초대는 바로 가나요?', '개발 업무가 몰렸어요'],
      qa: [['누구', '업무의 직군과 같은 담당자에게 맡기고, 개발 업무가 두 개면 개발 담당 C와 D로 나누는 것이 좋습니다. [AI 제안대로 배정]을 누르면 그렇게 채웁니다.'], ['초대', '데모에서는 실제 초대를 보내지 않고 상태만 바꿉니다. 실제 서비스에서는 초대받은 사람만 프로젝트를 볼 수 있습니다.'], ['몰렸', '개발 업무를 한 사람이 같은 주에 둘 맡으면 9단계에서 겹침으로 표시됩니다. 한 명을 더 초대하거나 업무를 다른 담당자에게 넘기세요.']] },
    9: { hello: '시작 전 확인 항목을 모두 통과하면 [프로젝트 시작]이 열립니다.', ctx: '일정 관리·프로젝트 시작', qs: ['무엇을 확인하나요?', '시작하면 뭐가 되나요?', '시작 뒤에 바꿀 수 있나요?'],
      qa: [['확인', 'PRD 승인, 담당 배정, 초대, 일정 겹침 네 가지입니다. 막힌 항목은 이유와 단계가 적혀 있습니다.'], ['시작하면', '첫 업무 담당자에게 요청 알림이 가고 업무 보드가 열립니다. 데모에서는 알림을 보내지 않습니다.'], ['바꿀', '시작 뒤에도 일정·담당은 바꿀 수 있고, 바꾼 이유는 의사결정 이력에 남깁니다.']] },
  };
  const GENERIC = '이 화면에서는 위 표와 버튼을 기준으로 답할 수 있습니다. 예를 들어 판정·범위·일정·배정 중 궁금한 것을 물어봐 주세요.';
  function reply(n, text) {
    const s = SCRIPT[n]; if (!s) return { text: GENERIC, tag: '가상 응답' };
    const hit = s.qa.find(([k]) => text.includes(k)); return { text: hit ? hit[1] : GENERIC, tag: '가상 응답' };
  }
  const chat = n => { const s = SCRIPT[n]; return { ctx: s.ctx, hello: s.hello, suggestions: s.qs, reply: t => reply(n, t) }; };

  // ---- 화면 연결 ----
  const VIEW = { 5: s5, 6: s6, 7: s7, 8: s8, 9: s9 };
  const setPath = (path, val) => { const k = path.split('.'); let o = L; k.slice(0, -1).forEach(x => o = o[x]); o[k[k.length - 1]] = val; };
  const TITLES = { 5: '검증 결과·1차 보고', 6: 'PRD 초안', 7: '프로젝트 생성', 8: '담당자 추가·업무 배정', 9: '일정 관리·프로젝트 시작' };

  function onAct(a, el) {
    const i = +el.dataset.i, v = el.dataset.v;
    if (a === 'verdict') { L.verdicts[i] = v; if (L.decision === 'go' && v !== '맞음') L.decision = null; if (L.decision === 'go' && L.verdicts.includes('보류')) L.decision = null; }
    else if (a === 'decide') { if (v === 'go' && (L.verdicts.includes('아님') || L.verdicts.includes('보류'))) return false; L.decision = v; }
    else if (a === 'share') L.shared = !L.shared;
    else if (a === 'reqon') L.prd.reqs[i].on = el.checked;
    else if (a === 'reqdel') { L.prd.reqs.splice(i, 1); L.prd.requested = L.prd.approved = false; }
    else if (a === 'reqadd') { L.prd.reqs.push({ t: '새 요구사항', p: 'P1', on: true }); L.prd.requested = L.prd.approved = false; }
    else if (a === 'reqprd') L.prd.requested = true;
    else if (a === 'unreq') L.prd.requested = false;
    else if (a === 'approve') L.prd.approved = true;
    else if (a === 'gsel') L.sel = i;
    else if (a === 'create') { if (!L.pname.trim()) return false; L.created = true; }
    else if (a === 'method') { setMethod(el.value); L.created = false; }
    else if (a === 'madd') { const n = L.newName.trim(); if (!n) return false; L.members.push({ id: 'm' + Date.now(), name: n, role: L.newRole, invited: false }); L.newName = ''; }
    else if (a === 'minv') L.members[i].invited = !L.members[i].invited;
    else if (a === 'auto') { L.tasks.forEach(t => { const used = {}; L.tasks.forEach(x => { if (x.owner) used[x.owner] = (used[x.owner] || 0) + 1; }); const c = L.members.filter(m => m.role === t.role).sort((x, y) => (used[x.id] || 0) - (used[y.id] || 0)); if (c[0]) t.owner = c[0].id; }); L.members.forEach(m => { if (L.tasks.some(t => t.owner === m.id)) m.invited = true; }); }
    else if (a === 'confirm') L.confirmed = el.checked;
    else if (a === 'start') { if (!allOk() || !L.confirmed) return false; L.started = true; }
    else return false;
    return true;
  }

  function bind(root, onChange) {
    const redo = () => onChange(true), soft = () => onChange(false);
    const reset = k => { // 앞 단계가 바뀌면 뒤 단계 확정을 풀어 다시 확인하게 함
      if (/^prd\./.test(k)) L.prd.requested = L.prd.approved = false;
      if (/^(tasks|start|pname)/.test(k)) L.created = L.created && /^tasks\.\d+\.owner/.test(k);
      if (/^(tasks|start)/.test(k)) L.confirmed = L.started ? L.confirmed : false;
    };
    root.onclick = e => {
      const el = e.target.closest('[data-a]'); if (!el || el.tagName === 'SELECT' || el.type === 'checkbox') return;
      if (el.getAttribute('aria-disabled') === 'true') return;
      if (onAct(el.dataset.a, el)) redo();
    };
    root.onkeydown = e => { const l = e.target.closest('label.chk'); if (l && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); l.querySelector('input').click(); } };
    root.onchange = e => {
      const el = e.target;
      if (el.dataset.a && (el.tagName === 'SELECT' || el.type === 'checkbox')) { if (onAct(el.dataset.a, el)) redo(); return; }
      const k = el.dataset.k; if (!k || !el.hasAttribute('data-re')) return;
      let val = el.value; if (el.type === 'number') { val = Math.max(+el.min || 0, Math.min(+el.max || 99, Math.round(+val || 0))); if (el.dataset.off) val -= 1; }
      if (k.endsWith('.owner')) val = val || null;
      setPath(k, val); reset(k); redo();
    };
    root.oninput = e => { const el = e.target, k = el.dataset.k; if (!k || el.hasAttribute('data-re')) return; setPath(k, el.value); reset(k); soft(); };
  }

  window.Later = {
    steps: [5, 6, 7, 8, 9].map(n => ({ n, title: TITLES[n], render: ctx => { C = norm(ctx); return VIEW[n](); }, bind, done: D[n], reason: REASON[n], chat: () => chat(n) })),
    reset() { L = fresh(); }, reply,
  };
})();
