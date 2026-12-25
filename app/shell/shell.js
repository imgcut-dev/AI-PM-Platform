/* 앞단 화면: 로그인 → 프로젝트 목록(시안 s01) → 프로젝트 생성(시안 s02 + PRD F1 방식 선택) → 기본 정보 입력 완료 → 1~13단계(app.js).
   app.js 는 고치지 않는다. 이 파일은 app.js 뒤에 불러와 #app 을 숨기거나 보이고, 헤더 프로젝트 이름과 [저장하고 나가기]만 바꾼다.
   실제 로그인·저장 없음(새로고침하면 로그인부터). 비밀번호는 어디에도 남기지 않는다. */
(function () {
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ROLES = [['기획', '문제 정의·PRD·일정'], ['디자인', 'UX/UI 설계'], ['개발', '핵심 기능 구현'], ['QA', '기능 검증·품질 확인'], ['그로스', '지표·출시 확인']];
  // 초기 역할: 순서 변경·추가·삭제 가능. 추가 후보는 기본 역할 + 자주 쓰는 팀
  const ORG = '게임사업부 > 플랫폼 개발실 > 플랫폼 PM팀', TITLE = '부장'; // 로그인한 PM의 소속·직급(가상)
  // 담당 PM 아래 AI 에이전트(가상). 기본 1개, 추가·삭제 가능
  const AGENTS = ['SMWM-01 플랫폼 PM 에이전트', 'SMWM-02 데이터 분석 에이전트', 'SMWM-03 QA 테스트 에이전트', 'SMWM-04 문서 정리 에이전트'];
  const ROLE_OPTS = [...ROLES.map(r => r[0]), '사업·마케팅', '데이터', '운영·CS', '보안·법무', '플랫폼기획'];
  const roleDesc = r => (ROLES.find(x => x[0] === r) || [, { '사업·마케팅': '사업 목표·KPI 합의', 데이터: '집계 기준·지표 확인', '운영·CS': '운영 관찰·인계', '보안·법무': '정책·법적 검토', 플랫폼기획: '플랫폼 정책·연계' }[r] || '직접 추가한 역할'])[1];
  const METHODS = [['agile', '애자일', '짧은 주기로 만들고 검증을 반복합니다. 이 데모의 기본 흐름입니다.'], ['waterfall', '워터폴', '단계별 승인을 받고 다음 단계로 넘어갑니다.'], ['lean', '린', '가장 작은 실험으로 가설부터 확인합니다.']];
  const TODAY = '2026-12-14';

  // 목록 예시(가상). demo: true 는 실제로 1~13단계를 열 수 있는 프로젝트
  const P = [
    { id: 'demo', name: '방문 판매 CS 개선', desc: '상담 시간을 바꾸려는 고객의 재문의를 줄인다', method: '애자일', start: '2026-12-14', end: '2027-06-14', members: '기획 외 4명', status: '진행 중', demo: true, ex: true, run: true, stage: '9 / 13 · 칸반 보드', roles: ['기획', '디자인', '개발', 'QA', '그로스'] },
    { id: 's1', name: '링크 메모 앱 (LinkMemo)', desc: '웹에서 발견한 링크를 빠르게 저장하고 쉽게 찾는 개인 메모 앱', method: '애자일', start: '2026-03-02', end: '2026-05-01', members: 'PM 외 3명', status: '진행 중', stage: '10 / 13 · 프로젝트 종료' },
    { id: 's2', name: 'AI 회의 요약 도구', desc: '회의 내용을 자동 요약하고 할 일을 정리', method: '린', start: '2026-01-19', end: '2026-02-13', members: 'PM 외 2명', status: '검토 중', stage: '6 / 13 · PRD 초안' },
    { id: 's3', name: '팀 지식 위키', desc: '팀의 지식과 문서를 한곳에 모아 검색하는 위키', method: '워터폴', start: '2025-12-01', end: '2026-01-09', members: '개발 외 3명', status: '완료', stage: '13 / 13 · 팀별 회고' },
  ];
  const V = { modal: false, view: 'login', user: '', filter: '전체', loaded: 'demo', form: null, created: null, err: '', tTab: '내 업무', tStat: '전체', lKind: '전체', lProj: 'all', hProj: 's1', hReq: {} };
  const blankForm = () => ({ name: '', desc: '', method: 'agile', start: TODAY, end: '', newRole: '', agents: [AGENTS[0]], newAgent: '', roles: ROLES.map(r => r[0]), touched: false });

  // ---- app.js 와 연결 ----
  const appEl = $('#app');
  const shell = document.createElement('div'); shell.id = 'shell'; shell.className = 'sh'; document.body.insertBefore(shell, appEl);
  const curStage = () => { const c = $('#steps .st.cur'); const n = $('#steps').children.length; return c ? `${c.getAttribute('aria-label').replace(/^(\d+)단계 /, '$1 / ' + n + ' · ')}` : '1 / ' + n + ' · 문제 입력'; };
  const appDone = () => { const b = $('#bar .btn.p'); return !!b && b.textContent.trim().startsWith('끝:'); };
  function snapshot() { const p = P.find(x => x.id === V.loaded); if (!p || ffing) return; p.stage = started() && +appEl.dataset.step <= 9 ? '9 / ' + $('#steps').children.length + ' · 칸반 보드' : curStage(); p.status = appDone() ? '완료' : '진행 중'; p.run = started(); }
  function openProject(p) {
    // 프로젝트 생성·생성 완료 화면에서 나눈 대화를 이 프로젝트의 AI 상담 맨 앞에 붙인다
    if (V.created === p && V.chat.done) { p.preChat = [...(p.preChat || []), { t: '기본 정보 입력 완료', m: V.chat.done.map(({ w, t }) => ({ w, t })) }]; delete V.chat.done; }
    window.PMPreChat = p.preChat || [];
    if (V.loaded !== p.id) { track.mute(!!p.run); $('#reset').click(); track.mute(false); V.loaded = p.id; } // 다른 프로젝트를 열면 1단계부터
    $('#app .top .pj').innerHTML = `${esc(p.name)}${p.ex ? ' <span class="chip">가상 예시</span>' : ''}`; $('#lnbPj').textContent = p.name;
    appEl.classList.toggle('pm-modal', !p.run); // 시작 전 = 프로젝트 생성(팝업). 단계 표시는 초기화 직후 이전 값이 남을 수 있어 프로젝트의 run 값으로 정한다
    grp.classList.remove('prep-open'); // 열 때는 히스토리(1~8) 접힘
    V.view = 'app'; draw();
    if (p.run) toGantt();
  }
  // 진행 중(시작한) 프로젝트는 간트로 바로 연다. 아직 1~8단계를 안 거친 예시 프로젝트는 [다음]을 대신 눌러 시작 상태까지 채운다(가상)
  const realST = window.setTimeout.bind(window), sleep = ms => new Promise(r => realST(r, ms));
  const started = () => /칸반 보드/.test(($('#steps .st[data-go="9"]') || { getAttribute: () => '' }).getAttribute('aria-label') || '');
  let ffing = false;
  async function toGantt() {
    if (!started()) {
      ffing = true; track.mute(true); shell.hidden = false; // 준비 단계를 채우는 동안(0.5초 안팎) 누른 목록 화면을 그대로 두고, 끝나면 바로 간트로 바꾼다
      // 준비 단계 화면이 비치지 않게 가리고, 가상 응답 대기(setTimeout)를 잠깐 0으로 줄여 바로 넘긴다
      const st0 = window.setTimeout; window.setTimeout = (f, ms, ...a) => st0(f, Math.min(ms || 0, 10), ...a); appEl.style.visibility = 'hidden';
      try {
        for (let k = 0; k < 120 && !started(); k++) {
          const b = $('#bar .btn.p'), st = appEl.dataset.step;
          if ($('#app .skel') || !b || b.getAttribute('aria-disabled') === 'true') { await sleep(20); continue; }
          b.click(); for (let w = 0; w < 100 && appEl.dataset.step === st && !started(); w++) await sleep(20);
        }
      } finally { window.setTimeout = st0; ffing = false; track.mute(false); }
    }
    const b9 = $('#steps .st[data-go="9"]'); if (b9 && +appEl.dataset.step !== 9) b9.click();
    const g = $('#app [data-a="v9"][data-v="gantt"]'); if (g && !g.classList.contains('on')) g.click();
    track.step(9); appEl.style.visibility = ''; shell.hidden = true;
    lastKey = ''; record();
  }
  // 왼쪽 LNB [프로젝트 생성 히스토리]: 기본 정보와 1~8단계 기록 화면
  appEl.addEventListener('click', e => { if (e.target.closest('.pm-hist')) { grp.classList.toggle('prep-open'); syncPrep(); } });
  $('#save').onclick = () => { snapshot(); V.view = 'list'; draw(); }; // 이 데모는 브라우저를 닫기 전까지만 기억함
  // 단계 화면 왼쪽 LNB: 홈 · 프로젝트 · (이 프로젝트의 1~13단계) · 업무 · 결정·변경 이력 · 인수인계. app.js 가 그리는 #steps 를 그대로 옮겨 쓴다
  const NAV = [['home', '홈'], ['list', '프로젝트'], ['tasks', '업무'], ['log', '결정·변경 이력'], ['handoff', '인수인계']];
  const lnbItem = (v, t, on) => `<button type="button" class="lnb-i ${on ? 'on' : ''}" data-v="${v}" ${on ? 'aria-current="page"' : ''}>${t}</button>`;
  const appLnb = document.createElement('nav'); appLnb.className = 'lnb'; appLnb.setAttribute('aria-label', '메뉴');
  appLnb.innerHTML = lnbItem('home', '홈') + lnbItem('list', '프로젝트', true) + '<div class="lnb-g"><div class="lnb-h lnb-pjh" id="lnbPj"></div><button type="button" class="lnb-s pm-hist lnb-hist" aria-expanded="false">▸ 프로젝트 생성 히스토리</button></div>' + NAV.slice(2).map(([v, t]) => lnbItem(v, t)).join('');
  const stepsEl = $('#steps'), sp = document.createElement('span'); sp.className = 'sp'; stepsEl.replaceWith(sp); appLnb.querySelector('.lnb-g').appendChild(stepsEl);
  $('.body').prepend(appLnb);
  // 프로젝트를 시작하면(9단계가 '칸반 보드'로 바뀌면) 준비 단계 1~8을 한 줄로 접는다. 누르면 펼침
  const grp = appLnb.querySelector('.lnb-g'), prep = document.createElement('button');
  prep.type = 'button'; prep.className = 'lnb-prep'; grp.insertBefore(prep, stepsEl);
  const info = document.createElement('button'); info.type = 'button'; info.className = 'lnb-s done lnb-info'; info.innerHTML = '<i></i>기본 정보 입력'; info.title = '프로젝트 기본 정보 보기';
  grp.insertBefore(info, stepsEl);
  // 생성 팝업 1단계에도 [이전]: 기본 정보 입력으로 돌아간다(app.js 는 1단계에 이전 버튼이 없음)
  const barEl = $('#bar');
  new MutationObserver(() => { const f = barEl.firstElementChild; if (appEl.classList.contains('pm-modal') && appEl.dataset.step === '1' && f && f.tagName === 'SPAN' && !f.className) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = '이전: 기본 정보'; b.onclick = () => info.onclick(); f.replaceWith(b); } }).observe(barEl, { childList: true });
  info.onclick = () => { snapshot(); V.created = P.find(x => x.id === V.loaded); V.view = 'info'; draw(); };
  const syncPrep = () => {
    const b9 = stepsEl.querySelector('.st[data-go="9"]'), run = !!b9 && /칸반 보드/.test(b9.getAttribute('aria-label') || ''), open = grp.classList.contains('prep-open');
    grp.classList.toggle('run', run);
    if (run && appEl.classList.contains('pm-modal') && +appEl.dataset.step === 9) { appEl.classList.remove('pm-modal'); const p = P.find(x => x.id === V.loaded); if (p) p.run = true; setTimeout(() => { draw(); const g = $('#app [data-a="v9"][data-v="gantt"]'); if (g) g.click(); }); } prep.textContent = `${open ? '▾' : '▸'} 프로젝트 준비 · 1~8단계 완료`; prep.setAttribute('aria-expanded', String(open));
    const hb = grp.querySelector('.lnb-hist'); hb.textContent = `${open ? '▾' : '▸'} 프로젝트 생성 히스토리`; hb.setAttribute('aria-expanded', String(open));
    // 3) 시작 뒤 1~8단계(생성 정보)를 보는 중이면 'PM만 수정' 안내
    appEl.classList.toggle('prep-view', run && +appEl.dataset.step <= 8);
  };
  prep.onclick = () => { grp.classList.toggle('prep-open'); syncPrep(); };
  new MutationObserver(syncPrep).observe(stepsEl, { childList: true }); syncPrep();
  appLnb.addEventListener('click', e => { const b = e.target.closest('.lnb-i'); if (!b) return; snapshot(); V.view = b.dataset.v; draw(); });
  // 단계 화면의 로고도 홈으로
  const toHome = () => { snapshot(); V.view = 'home'; draw(); };
  const logo = $('#app .top .logo'); logo.classList.add('sh-home'); logo.setAttribute('role', 'link'); logo.tabIndex = 0; logo.title = '홈으로';
  logo.onclick = toHome; logo.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toHome(); } };

  // ---- AI 상담 패널 열기·닫기 + 왼쪽 경계를 끌어 폭 바꾸기(기본 360px, 280~760px). 앞단 화면과 단계 화면이 같은 상태를 쓴다 ----
  // 정한 폭은 이 브라우저에 기억해 새로고침해도 유지(화면 설정값만 저장, 데모 데이터는 저장하지 않음)
  let pnOpen = true, pnW = +(localStorage.getItem('aipm.pnW') || 360);
  const GRIP = '<span class="pn-grip" aria-hidden="true"><svg viewBox="0 0 8 16" width="8" height="16"><g fill="currentColor"><circle cx="2" cy="3" r="1.2"/><circle cx="6" cy="3" r="1.2"/><circle cx="2" cy="8" r="1.2"/><circle cx="6" cy="8" r="1.2"/><circle cx="2" cy="13" r="1.2"/><circle cx="6" cy="13" r="1.2"/></g></svg></span>';
  const PN_RS = `<div class="pn-rs" role="separator" aria-orientation="vertical" aria-label="AI 상담 폭 조절 (좌우 화살표, 두 번 누르면 기본 폭)" tabindex="0" title="끌어서 폭 조절 · 두 번 누르면 기본 폭">${GRIP}</div>`;
  const clampW = w => Math.round(Math.max(280, Math.min(w, 760, window.innerWidth - 208 - 420)));
  // pnW = 사람이 정한 폭(저장), 화면에는 창 크기에 맞게 줄인 값을 쓴다. 창이 좁아져도 정한 폭은 바뀌지 않음
  const applyW = () => { const w = clampW(pnW); document.documentElement.style.setProperty('--pn-w', w + 'px'); document.querySelectorAll('.pn-rs').forEach(r => r.setAttribute('aria-valuenow', w)); };
  const setW = w => { pnW = clampW(w); try { localStorage.setItem('aipm.pnW', pnW); } catch (e) { /* 저장 못 해도 동작 */ } applyW(); };
  const PN_X = '<button type="button" class="pn-x" data-pn="close" aria-label="AI 상담 닫기" title="닫기">✕</button>';
  function applyPn() {
    appEl.classList.toggle('pn-off', !pnOpen); shell.classList.toggle('pn-off', !pnOpen); document.querySelectorAll('.sh-pop').forEach(x => x.classList.toggle('pn-off', !pnOpen));
    document.querySelectorAll('.pn-tgl').forEach(b => { b.textContent = pnOpen ? 'AI 상담 닫기' : 'AI 상담 열기'; b.setAttribute('aria-pressed', String(pnOpen)); });
  }
  const tg = $('#pnTg'); tg.classList.add('pn-tgl'); tg.dataset.pn = 'toggle'; tg.onclick = null; // app.js 의 좁은 화면 전용 접기 버튼을 항상 쓰는 열기·닫기로
  $('.pn .hd').insertAdjacentHTML('beforeend', PN_X); $('#app .pn').insertAdjacentHTML('afterbegin', PN_RS);
  document.addEventListener('pointerdown', e => {
    const h = e.target.closest('.pn-rs'); if (!h) return; e.preventDefault(); h.setPointerCapture(e.pointerId); document.body.classList.add('rs-ing');
    const move = ev => setW(window.innerWidth - ev.clientX), up = () => { h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up); document.body.classList.remove('rs-ing'); };
    h.addEventListener('pointermove', move); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
  });
  document.addEventListener('dblclick', e => { if (e.target.closest('.pn-rs')) setW(360); });
  document.addEventListener('keydown', e => { if (!e.target.closest('.pn-rs')) return; if (e.key === 'ArrowLeft') setW(clampW(pnW) + 20); else if (e.key === 'ArrowRight') setW(clampW(pnW) - 20); else return; e.preventDefault(); });
  window.addEventListener('resize', applyW); applyW();
  document.addEventListener('click', e => { const b = e.target.closest('[data-pn]'); if (!b) return; pnOpen = b.dataset.pn === 'toggle' ? !pnOpen : false; applyPn(); });

  // ---- 화면 ----
  const nav = () => ''; // 위 헤더와 왼쪽 LNB는 draw()가 붙인다
  const header = () => `<header class="sh-top"><button type="button" class="logo sh-home" data-a="nav" data-v="home" title="홈으로"><b>T</b>Tassel</button><span class="sp"></span>
    <button class="btn s pn-tgl" type="button" data-pn="toggle"></button><span class="sh-user"><b>${esc(V.user[0] || 'P')}</b>${esc(V.user)}</span><button class="btn s" type="button" data-a="logout">로그아웃</button></header>`;
  const STAGES = ['문제 입력', '데이터 상담', '1차 분석', '가설·검증', '1차 보고', 'PRD 초안', '프로젝트 생성', '담당자 배정', '일정·시작', '프로젝트 종료', '산출물 등록', '종료 보고', '팀별 회고'];
  const lnb = (pop) => { const v = V.modal ? 'create' : V.view, hl = v === 'done' || v === 'info' || v === 'hist' ? 'list' : v, mk = ([val, t]) => lnbItem(val, t, hl === val).replace('class="lnb-i', 'data-a="nav" class="lnb-i');
    return `<nav class="lnb" aria-label="메뉴">${NAV.slice(0, 2).map(mk).join('')}
      ${v === 'create' || v === 'done' || v === 'info' ? `<div class="lnb-g"><div class="lnb-h">${esc(v === 'create' && !V.edit ? '새 프로젝트' : (V.edit || V.created).name)}</div>
        <div class="lnb-s ${v === 'done' ? 'done' : v === 'info' ? 'done on' : 'on'}"><i></i>기본 정보 입력</div>
        ${(pop ? STAGES.slice(0, 9) : STAGES).map((t, i) => `<div class="lnb-s ${v === 'done' && i === 0 ? 'next' : v === 'info' ? '' : 'lock'}"><i></i><span class="no">${i + 1}</span>${t}</div>`).join('')}</div>` : ''}
      ${NAV.slice(2).map(mk).join('')}</nav>`; };
  // 화면 설명 + [다음]: 로그인부터 순서대로 넘어가는 시연용 하단 막대
  const TOUR = {
    login: ['로그인 화면입니다. 이메일로 로그인하거나 데모 계정으로 들어갑니다. 실제 계정 확인은 하지 않습니다.', '다음: 데모 계정으로 로그인'],
    home: ['홈입니다. 오늘 할 일, 진행 중인 프로젝트, 최근 결정을 한눈에 봅니다.', '다음: 프로젝트 목록'],
    list: ['프로젝트 목록입니다. 카드마다 지금 몇 단계인지 보이고 새 프로젝트를 만들 수 있습니다.', '다음: 새 프로젝트 만들기'],
    create: ['프로젝트 생성 팝업입니다. 이름 · 진행 방식 · 시작일·종료일 · 초기 역할을 정합니다. 오른쪽 AI에게 받은 요청을 적으면 이름을 제안합니다.', '다음: 프로젝트 생성'],
    hist: ['프로젝트 생성 히스토리입니다. 프로젝트를 시작하기 전에 거친 기본 정보와 1~8단계 기록을 다시 봅니다. 단계를 누르면 그 화면이 열립니다.', '다음: 간트 차트로 돌아가기'],
    done: ['기본 정보 입력 완료 화면입니다. 입력한 내용을 확인하고 1단계 문제 입력으로 들어갑니다. 왼쪽에 프로젝트 시작까지 거칠 1~9단계가 순서대로 보입니다.', '다음: 1단계 문제 입력'],
    info: ['기본 정보 화면입니다. 프로젝트를 만들 때 입력한 이름 · 진행 방식 · 시작일·종료일 · 초기 역할을 확인합니다.', '다음: 프로젝트로 돌아가기'],
    tasks: ['업무입니다. 모든 프로젝트에서 나에게 배정된 업무를 마감순으로 봅니다.', '다음: 프로젝트 목록'],
    log: ['결정·변경 이력입니다. 누가 무엇을 왜 정했고 무엇이 바뀌었는지 이유 · 영향과 함께 봅니다.', '다음: 프로젝트 목록'],
    handoff: ['인수인계입니다. 프로젝트를 넘길 때 현재 상태 · 주요 결정 · 남은 업무 · 자료를 한 장으로 모읍니다.', '다음: 프로젝트 목록'],
  };
  const tourBar = () => { const [d, l] = TOUR[V.modal ? 'create' : V.view]; return `<div class="bar sh-bar"><span class="desc"><b>이 화면</b> ${d}</span><button class="btn p" type="button" data-a="tour">${l}</button></div>`; };

  const login = () => `<div class="sh-login"><form class="card sh-lc" data-f="login" novalidate>
      <span class="logo"><b>T</b>Tassel</span>
      <div><h2>로그인</h2><div class="sub small">요청을 받으면 해결책보다 문제부터 확인합니다.</div></div>
      <label class="t">이메일<input class="fld" type="email" name="email" autocomplete="username" placeholder="name@company.com"></label>
      <label class="t">비밀번호<input class="fld" type="password" name="pw" autocomplete="current-password" placeholder="8자 이상"></label>
      ${V.err ? `<div class="err-t small">${esc(V.err)}</div>` : ''}
      <button class="btn p" type="submit">로그인</button>
      <button class="btn" type="button" data-a="guest">데모 계정으로 들어가기</button>
      <div class="sub small">데모입니다. 실제 로그인·계정 확인은 하지 않고 입력한 값은 저장하지 않습니다.</div>
    </form></div>`;

  const card = p => `<button type="button" class="card sh-pc ${p.demo ? '' : 'ro'}" data-a="open" data-id="${p.id}" ${p.demo ? '' : 'aria-disabled="true" title="목록 예시입니다. 열 수 있는 프로젝트는 방문 판매 CS 개선과 새로 만든 프로젝트입니다"'}>
      <div class="row"><b>${esc(p.name)}</b><span class="sp"></span><span class="chip ${{ '진행 중': 'go', '검토 중': 'warn', 완료: 'ok' }[p.status] || ''}">${p.status}</span></div>
      <div class="sub small">${esc(p.desc || '설명 없음')}</div>
      <div class="sh-meta"><span>${p.method}</span><span>${p.start.replace(/-/g, '.')} ~ ${p.end ? p.end.replace(/-/g, '.') : '일정 미정'}</span><span>${esc(p.members)}</span></div>
      <div class="sh-stage"><span class="sub small">현재 단계</span> <b>${esc(p.stage || '1 / 13 · 문제 입력')}</b>${p.demo ? '' : ' <span class="chip">목록 예시</span>'}${p.ex && p.demo ? ' <span class="chip">가상 예시</span>' : ''}</div></button>`;
  const list = () => {
    const F = ['전체', '진행 중', '검토 중', '완료'], rows = P.filter(p => V.filter === '전체' || p.status === V.filter);
    return `${nav()}<div class="sh-wrap"><div class="row"><div><h2>프로젝트</h2><div class="sub small">받은 요청을 프로젝트로 만들고 문제 확인부터 회고까지 진행합니다.</div></div><span class="sp"></span><button class="btn p" type="button" data-a="new">새 프로젝트</button></div>
      <div class="sh-tabs">${F.map(f => `<button type="button" class="${V.filter === f ? 'on' : ''}" data-a="filter" data-v="${f}">${f} (${f === '전체' ? P.length : P.filter(p => p.status === f).length})</button>`).join('')}</div>
      ${rows.length ? `<div class="sh-grid">${rows.map(card).join('')}</div>` : `<div class="empty"><b>${V.filter} 프로젝트가 없습니다</b><p>다른 탭을 보거나 새 프로젝트를 만드세요.</p></div>`}</div>`;
  };

  const create = () => {
    const f = V.form, nameErr = f.touched && !f.name.trim();
    return `<div class="sh-wrap"><div class="row"><div><h2>${V.edit ? '기본 정보 수정' : '기본 정보 입력'}</h2><div class="sub small">새 프로젝트의 기본 정보를 정합니다. 문제와 데이터는 다음 단계부터 AI와 함께 확인합니다.</div></div></div>
      <form class="card" data-f="create" id="crForm" novalidate>
        <div class="sh-owner"><div class="sh-ow1"><span class="sub small">담당 PM</span><b>${esc((V.edit && V.edit.owner) || V.user || '홍길동')} ${TITLE}</b><span class="sub small">${esc((V.edit && V.edit.org) || ORG)}</span></div>
          <div class="sh-ow1"><span class="sub small">담당 에이전트</span><span class="sh-ags">${f.agents.map((g, i) => `<span class="chip sh-ag">${esc(g)}<button type="button" data-a="agdel" data-v="${i}" aria-label="${esc(g)} 빼기">✕</button></span>`).join('') || '<span class="sub small">없음</span>'}</span></div>
          <div class="sh-radd"><input class="fld" name="newAgent" list="agentOpts" maxlength="40" placeholder="에이전트 추가 (예: SMWM-02 데이터 분석 에이전트)" value="${esc(f.newAgent || '')}"><datalist id="agentOpts">${AGENTS.filter(g => !f.agents.includes(g)).map(g => `<option value="${g}">`).join('')}</datalist><button type="button" class="btn s" data-a="agadd">추가</button></div></div>
        <label class="t"><span>프로젝트 이름 <span class="req">*</span></span><input class="fld ${nameErr ? 'bad' : ''}" name="name" maxlength="50" placeholder="예) 상담 예약 재문의 줄이기" value="${esc(f.name)}"></label>
        <div class="row small"><span class="${nameErr ? 'err-t' : 'sub'}">${nameErr ? '프로젝트 이름을 적어 주세요.' : '해결책(“예약 기능 만들기”)보다 다룰 문제가 드러나는 이름을 권합니다.'}</span><span class="sp"></span><span class="sub" data-cnt="name">${f.name.length} / 50</span></div>
        <label class="t">한 줄 설명 (선택)<input class="fld" name="desc" maxlength="100" placeholder="예) 상담 시간을 바꾸려는 고객의 재문의를 줄인다" value="${esc(f.desc)}"></label>
        <div><div class="t"><span>진행 방식 <span class="req">*</span></span></div><div class="sh-methods">${METHODS.map(([k, t, d]) => `<button type="button" class="sh-m ${f.method === k ? 'on' : ''}" role="radio" aria-checked="${f.method === k}" data-a="method" data-v="${k}"><b>${t}</b><span class="sub small">${d}</span></button>`).join('')}</div>
          ${f.method !== 'agile' ? '<div class="sub small">이 데모의 단계 화면은 애자일 기준 하나입니다. 방식은 목록과 가이드 표시에만 쓰입니다.</div>' : ''}</div>
        <div class="sh-dates"><label class="t">시작일<input class="fld" type="date" name="start" value="${f.start}"></label><label class="t">종료일(예정)<input class="fld" type="date" name="end" min="${f.start}" value="${f.end || ''}"></label></div>
        ${f.end && f.end < f.start ? '<div class="err-t small">종료일은 시작일보다 뒤여야 합니다.</div>' : ''}
        <div><div class="t"><span>초기 역할 <span class="sub small">담당자는 8단계에서 정합니다 · 끌어서 순서 변경</span></span></div><div class="sh-roles">${f.roles.map((r, i) => `<div class="sh-role on" draggable="true" data-ri="${i}" tabindex="0" aria-label="${esc(r)} 역할, ${i + 1}번째. 끌거나 Alt+위아래 화살표로 순서 바꾸기"><span class="sh-grip" aria-hidden="true">⠿</span><span class="chip l-role" data-r="${esc(r)}">${esc(r)}</span><span class="sub small">${esc(roleDesc(r))}</span><span class="sp"></span><button type="button" class="sh-rb" data-a="rdel" data-v="${i}" aria-label="${esc(r)} 삭제">✕</button></div>`).join('') || '<div class="sub small">역할이 없습니다. 아래에서 추가하세요.</div>'}
          <div class="sh-radd"><input class="fld" name="newRole" list="roleOpts" maxlength="20" placeholder="역할 추가 (예: 데이터, 운영·CS)" value="${esc(f.newRole || '')}"><datalist id="roleOpts">${ROLE_OPTS.filter(r => !f.roles.includes(r)).map(r => `<option value="${r}">`).join('')}</datalist><button type="button" class="btn s" data-a="radd">추가</button></div></div>
          ${f.roles.includes('기획') ? '' : '<div class="err-t small">기획 역할은 빼지 않는 것을 권합니다. 문제 정의와 PRD를 맡습니다.</div>'}</div>
      </form></div>`;
  };
  const done = () => { const p = V.created, inf = V.view === 'info'; return `${nav()}<div class="sh-wrap"><div class="row"><div><h2>${inf ? '기본 정보' : '기본 정보 입력 완료'}</h2>${inf ? `<div class="sub small">${esc(p.name)} · 프로젝트를 만들 때 입력한 내용입니다.</div>` : ''}</div></div>
      <div class="card">${inf ? '' : `<div class="banner ok"><div><b>“${esc(p.name)}” 프로젝트의 기본 정보를 입력했습니다.</b><br>프로젝트 목록에도 추가했습니다. 이제 받은 요청을 적고 문제부터 확인합니다.</div></div>`}
        <div class="sh-sum"><span class="sub">담당 PM</span><b>${esc(p.owner || V.user || '홍길동')} ${TITLE} <span class="sub small">${esc(p.org || ORG)}</span></b><span class="sub">담당 에이전트</span><b>${esc((p.agents || [AGENTS[0]]).join(' · ') || '없음')}</b><span class="sub">진행 방식</span><b>${p.method}</b><span class="sub">기간</span><b>${p.start.replace(/-/g, '.')} ~ ${p.end ? p.end.replace(/-/g, '.') : '미정'}</b><span class="sub">초기 역할</span><b>${p.roles.join(' · ')}</b>${inf ? `<span class="sub">현재 단계</span><b>${esc(p.stage || '1 / 13 · 문제 입력')}</b>` : '<span class="sub">첫 단계</span><b>1 / 13 · 문제 입력 (받은 요청 → 문제 문장)</b>'}</div>
        ${inf ? '' : `<div class="ai"><span class="ic">AI</span><div><span class="chip ai">가상 응답</span> <span class="small">요청이 “○○ 기능을 만들어 주세요”처럼 해결책으로 왔다면 그대로 적으세요. 제가 질문해서 누가 · 무엇이 · 어떤 손해인지 문제 문장으로 정리합니다.</span></div></div>
`}
        ${inf && V.created.run ? `<div class="row"><span class="sp"></span><button class="btn p" type="button" data-a="start">프로젝트로 돌아가기</button></div>` : ''}</div></div>`; };

  const hist = () => { const p = V.created, sts = [...$('#steps').querySelectorAll('.st')].slice(0, 8);
    return `<div class="sh-wrap"><div class="row"><div><h2>프로젝트 생성 히스토리</h2><div class="sub small">${esc(p.name)} · 프로젝트를 시작하기 전에 거친 단계입니다. 누르면 그 단계 화면을 다시 봅니다.</div></div><span class="sp"></span><button class="btn p" type="button" data-a="start">간트 차트로 돌아가기</button></div>
      <div class="card"><div class="sh-sum"><span class="sub">담당 PM</span><b>${esc(p.owner || V.user || '홍길동')} ${TITLE} <span class="sub small">${esc(p.org || ORG)}</span></b><span class="sub">담당 에이전트</span><b>${esc((p.agents || [AGENTS[0]]).join(' · ') || '없음')}</b><span class="sub">진행 방식</span><b>${p.method}</b><span class="sub">기간</span><b>${p.start.replace(/-/g, '.')} ~ ${p.end ? p.end.replace(/-/g, '.') : '미정'}</b><span class="sub">초기 역할</span><b>${(p.roles || []).join(' · ')}</b></div></div>
      <div class="card" style="padding:0"><table class="tbl"><thead><tr><th style="width:60px">단계</th><th>내용</th><th style="width:90px">상태</th><th style="width:110px"></th></tr></thead><tbody>${sts.map((b, i) => `<tr><td>${i + 1}</td><td>${esc(b.getAttribute('aria-label').replace(/^\d+단계 /, ''))}</td><td><span class="chip ok">완료</span></td><td><button class="btn s" type="button" data-a="hgo" data-v="${i + 1}">열어 보기</button></td></tr>`).join('')}</tbody></table></div>
      <div class="card"><h3>AI 상담 기록</h3><div class="sub small">프로젝트 생성부터 나눈 대화는 단계 화면 오른쪽 AI 상담에 단계별 구분선과 함께 모두 남아 있습니다.</div></div></div>`; };
  // ---- 상단 메뉴 화면: 홈(대시보드) · 업무(시안 s13) · 결정·변경 이력(s16) · 인수인계(s18). 모두 가상 데이터 ----
  const D = '2026-12-14', md = iso => iso.slice(5).replace('-', '.'), DOW = '일월화수목금토', mdw = iso => md(iso) + '(' + DOW[new Date(iso + 'T12:00:00').getDay()] + ')';
  const dleft = iso => Math.round((new Date(iso + 'T12:00:00') - new Date(D + 'T12:00:00')) / 864e5);
  const TASKS = [
    { t: '받은 요청을 문제 문장으로 정리', p: 'demo', r: '기획', due: '2026-12-15', s: '진행 중', mine: true },
    { t: '상담 CSV 받아 1차 분석 확인', p: 'demo', r: '기획', due: '2026-12-16', s: '대기', mine: true },
    { t: 'PRD 컨펌·배포', p: 'demo', r: '기획', due: '2026-12-17', s: '대기', mine: true },
    { t: '종료 보고 검토 의견 남기기', p: 's1', r: '기획', due: '2026-12-14', s: '진행 중', mine: true },
    { t: 'AI 회의 요약 PRD 승인 요청', p: 's2', r: '기획', due: '2026-12-18', s: '진행 중', mine: true },
    { t: '팀 지식 위키 회고 개선 행동 확인', p: 's3', r: '기획', due: '2026-12-10', s: '완료', mine: true },
    { t: '일정 안내 화면 시안', p: 'demo', r: '디자인', due: '2026-12-24', s: '대기', mine: false },
    { t: '링크 저장 기능 구현', p: 's1', r: '개발', due: '2026-12-19', s: '진행 중', mine: false },
    { t: '자동 메모 요약 테스트', p: 's1', r: 'QA', due: '2026-12-22', s: '대기', mine: false },
    { t: '출시 전후 지표 비교', p: 's1', r: '그로스', due: '2026-12-12', s: '완료', mine: false },
  ];
  const LOG = [
    { d: '2026-12-14', k: '결정', p: 'demo', t: '문제부터 시작: "상담 예약 기능 만들기" 요청을 문제 문장으로 다시 정리', why: '요청한 해결책의 근거가 확인되지 않음', fx: '1~4단계(문제·데이터·분석·가설)를 먼저 진행', id: 'D-101' },
    { d: '2026-12-12', k: '변경', p: 's1', t: '자동 요약 범위 조정: 제목·핵심 한 문장까지', why: '요약 품질 검증이 늦어짐', fx: '개발 공수 축소, 일정 여유 +3일', id: 'C-012' },
    { d: '2026-12-10', k: '결정', p: 's3', t: '프로젝트 종료 확정, 운영으로 인계', why: '안전·품질 기준 모두 충족, 성과 1개 관찰 불가', fx: 'D30 지표는 후속 측정으로', id: 'D-087' },
    { d: '2026-12-08', k: '변경', p: 's1', t: '태그 구조 단순화 (계층 → 단일 태그)', why: '사용성 테스트에서 "복잡하다" 의견 5명 중 4명', fx: 'UX 단순화, 개발 약 -2일', id: 'C-011' },
    { d: '2026-12-05', k: '결정', p: 's2', t: '검증 방식: 회의록 30건 읽기부터', why: '추가 데이터 없이 바로 할 수 있음', fx: '가설 H-2는 보류로 시작', id: 'D-079' },
    { d: '2026-12-03', k: '결정', p: 's1', t: '링크 저장 방식: 브라우저 확장 우선', why: '사용 편의와 접근성', fx: 'MVP 범위 확정 (모바일 앱은 이후 검토)', id: 'D-071' },
  ];
  const HO = {
    s1: { state: '종료 점검 중 · 업무 5개 중 5개 완료 · 운영 인계 확인 전', to: '운영·CS 리드', due: '2026-12-19',
      left: [['스토어 심사 결과 확인', '2026-12-17'], ['출시 공지·사용 가이드 배포', '2026-12-18'], ['출시 후 2주 문의 모니터링', '2027-01-02']],
      docs: ['인수인계서 (v1.0 초안)', 'PRD v1.2 (확정)', '테스트 결과 보고', '운영 FAQ·인계 기준 초안'] },
    s3: { state: '완료 · 운영 중', to: '운영·CS 리드', due: '2026-12-10', left: [['D30 사용 지표 측정', '2027-01-09']], docs: ['인수인계서 (v1.0 확정)', '종료 보고', '회고 개선 행동표'] },
    demo: { state: '진행 중 · 인수인계는 10단계(프로젝트 종료) 뒤에 준비', to: '정하지 않음', due: '', left: [], docs: ['문제 문장 (1단계)', '분석 결과 (3단계)'] },
  };
  const pn = id => (P.find(p => p.id === id) || { name: '–' }).name;
  const SC = { '진행 중': 'go', 대기: '', 완료: 'ok', 결정: 'go', 변경: 'warn' };
  const pjLink = id => { const p = P.find(x => x.id === id); return p && p.demo ? `<button type="button" class="sh-lk" data-a="open" data-id="${id}">${esc(p.name)}</button>` : `<span class="sub">${esc(pn(id))}</span>`; };

  const home = () => {
    const my = TASKS.filter(t => t.mine && t.s !== '완료').sort((a, b) => a.due < b.due ? -1 : 1), live = P.filter(p => p.status !== '완료');
    return `${nav('home')}<div class="sh-wrap"><div class="row"><div><h2>안녕하세요, ${esc(V.user)}님</h2><div class="sub small">${mdw(D)} · 오늘 확인할 일과 진행 중인 프로젝트입니다.</div></div><span class="sp"></span><button class="btn p" type="button" data-a="new">새 프로젝트</button></div>
      <div class="sh-kpi">${[['진행 중 프로젝트', P.filter(p => p.status === '진행 중').length, 'list', '진행 중'], ['내 업무', my.length, 'tasks'], ['마감 임박 (2일 이내)', my.filter(t => dleft(t.due) <= 2).length, 'tasks'], ['이번 주 결정', LOG.filter(l => dleft(l.d) >= -7).length, 'log']].map(([k, v, to, f]) => `<button type="button" class="card sh-kl" data-a="nav" data-v="${to}"${f ? ` data-f="${f}"` : ''}><span class="sub small">${k}</span><b class="sh-n">${v}</b></button>`).join('')}</div>
      <div class="sh-2"><div class="card"><div class="row"><h3>오늘 할 일</h3><span class="sp"></span><button class="btn s" type="button" data-a="nav" data-v="tasks">업무 전체 보기</button></div>
          <table class="tbl"><tbody>${my.slice(0, 5).map(t => `<tr><td>${esc(t.t)}<div class="small">${pjLink(t.p)}</div></td><td style="width:110px">${mdw(t.due)}${dleft(t.due) <= 1 ? ' <span class="chip bad">임박</span>' : ''}</td><td style="width:70px"><span class="chip ${SC[t.s]}">${t.s}</span></td></tr>`).join('')}</tbody></table></div>
        <div class="card"><div class="row"><h3>진행 중인 프로젝트</h3><span class="sp"></span><button class="btn s" type="button" data-a="nav" data-v="list">전체 보기</button></div>
          ${live.map(p => `<div class="sh-hp"><div class="row">${pjLink(p.id)}<span class="sp"></span><span class="chip ${{ '진행 중': 'go', '검토 중': 'warn' }[p.status] || ''}">${p.status}</span></div><div class="sub small">${esc(p.stage || '1 / 13 · 문제 입력')}</div></div>`).join('')}</div></div>
      <div class="card"><div class="row"><h3>최근 결정·변경</h3><span class="sp"></span><button class="btn s" type="button" data-a="nav" data-v="log">이력 전체 보기</button></div>
        ${LOG.slice(0, 3).map(l => `<div class="row small"><span class="chip ${SC[l.k]}">${l.k}</span><span class="sub">${md(l.d)}</span><span>${esc(l.t)}</span><span class="sp"></span>${pjLink(l.p)}</div>`).join('')}</div>
      <div class="ai"><span class="ic">AI</span><div><span class="chip ai">가상 응답</span> <span class="small">"AI 회의 요약 도구"는 PRD 승인 대기가 4일째입니다. 승인자에게 다시 요청할지 확인해 보세요.</span></div></div></div>`;
  };

  const tasks = () => {
    const T = V.tTab === '전체 업무' ? TASKS : TASKS.filter(t => t.mine), rows = T.filter(t => V.tStat === '전체' || t.s === V.tStat).sort((a, b) => a.due < b.due ? -1 : 1);
    const cnt = s => T.filter(t => t.s === s).length;
    return `${nav('tasks')}<div class="sh-wrap"><div><h2>업무</h2><div class="sub small">모든 프로젝트에서 나에게 배정된 업무입니다. 단계 안의 업무 보드는 프로젝트를 열어 확인합니다.</div></div>
      <div class="sh-tabs">${['내 업무', '전체 업무'].map(t => `<button type="button" class="${V.tTab === t ? 'on' : ''}" data-a="ttab" data-v="${t}">${t}</button>`).join('')}</div>
      <div class="sh-kpi">${[['업무', T.length], ['진행 중', cnt('진행 중')], ['대기', cnt('대기')], ['완료', cnt('완료')], ['마감 임박', T.filter(t => t.s !== '완료' && dleft(t.due) <= 2).length]].map(([k, v]) => `<div class="card"><span class="sub small">${k}</span><b class="sh-n">${v}</b></div>`).join('')}</div>
      <div class="card" style="padding:0"><div class="row" style="padding:12px 14px 0"><h3>${V.tTab} 목록 · ${esc(V.user)}</h3><span class="sp"></span><label class="small sub">상태 <select class="fld" style="display:inline-block;width:auto" data-a="tstat">${['전체', '진행 중', '대기', '완료'].map(s => `<option ${V.tStat === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label><span class="sub small">마감순</span></div>
        <table class="tbl"><thead><tr><th>업무</th><th>프로젝트</th><th style="width:70px">직군</th><th style="width:120px">마감</th><th style="width:80px">상태</th></tr></thead><tbody>
        ${rows.map(t => `<tr><td>${esc(t.t)}</td><td>${pjLink(t.p)}</td><td><span class="chip l-role" data-r="${t.r}">${t.r}</span></td><td>~ ${mdw(t.due)}${t.s !== '완료' && dleft(t.due) <= 1 ? ' <span class="chip bad">임박</span>' : ''}</td><td><span class="chip ${SC[t.s]}">${t.s}</span></td></tr>`).join('') || '<tr><td colspan="5" class="sub">이 상태의 업무가 없습니다.</td></tr>'}</tbody></table></div>
      <div class="ai"><span class="ic">AI</span><div><span class="chip ai">가상 응답</span> <span class="small"><b>연계 작업 가이드</b> 선행: 받은 요청을 문제 문장으로 정리 (진행 중) → 후속: 상담 CSV 받아 1차 분석 확인 · 관련: 방문 판매 CS 개선 1~3단계</span></div></div></div>`;
  };

  const log = () => {
    const rows = LOG.filter(l => (V.lKind === '전체' || l.k === V.lKind) && (V.lProj === 'all' || l.p === V.lProj));
    return `${nav('log')}<div class="sh-wrap"><div><h2>결정·변경 이력</h2><div class="sub small">누가 무엇을 왜 정했고 무엇이 바뀌었는지 남깁니다. 단계 화면에서 확정·합의·승인하면 여기에 쌓입니다.</div></div>
      <div class="row"><div class="sh-tabs" style="border:0">${['전체', '결정', '변경'].map(t => `<button type="button" class="${V.lKind === t ? 'on' : ''}" data-a="lkind" data-v="${t}">${t === '전체' ? '전체' : t + '사항'}</button>`).join('')}</div><span class="sp"></span>
        <select class="fld" style="width:auto" data-a="lproj" aria-label="프로젝트"><option value="all">전체 프로젝트</option>${P.map(p => `<option value="${p.id}" ${V.lProj === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div>
      <div class="card sh-tl">${rows.map(l => `<div class="sh-ti"><div class="sh-td">${l.d.replace(/-/g, '.')}(${DOW[new Date(l.d + 'T12:00:00').getDay()]})</div><div><div class="row"><span class="chip ${SC[l.k]}">${l.k}</span><b>${esc(l.t)}</b><span class="mono sub small">${l.id}</span></div>
          <div class="small"><span class="sub">이유</span> ${esc(l.why)} · <span class="sub">영향</span> ${esc(l.fx)}</div><div class="small">${pjLink(l.p)}</div></div></div>`).join('') || '<div class="sub">조건에 맞는 이력이 없습니다.</div>'}</div></div>`;
  };

  const handoff = () => {
    const id = HO[V.hProj] ? V.hProj : 's1', H = HO[id], req = V.hReq[id];
    return `${nav('handoff')}<div class="sh-wrap"><div class="row"><div><h2>인수인계</h2><div class="sub small">프로젝트를 운영·다음 담당에게 넘길 때 현재 상태, 결정, 남은 일, 자료를 한 장으로 모읍니다.</div></div><span class="sp"></span>
        <select class="fld" style="width:auto" data-a="hproj" aria-label="프로젝트">${Object.keys(HO).map(k => `<option value="${k}" ${id === k ? 'selected' : ''}>${esc(pn(k))}</option>`).join('')}</select></div>
      <div class="sh-2"><div class="card"><h3>현재 상태</h3><div>${esc(H.state)}</div>
          <h3>주요 결정 (요약)</h3>${LOG.filter(l => l.p === id && l.k === '결정').map(l => `<div class="small">· ${esc(l.t)} <span class="mono sub">(${l.id})</span></div>`).join('') || '<div class="sub small">아직 없습니다.</div>'}
          <h3>남은 업무 (인수 대상)</h3>${H.left.length ? `<table class="tbl"><tbody>${H.left.map(([t, d]) => `<tr><td>${esc(t)}</td><td style="width:110px">~ ${mdw(d)}</td></tr>`).join('')}</tbody></table>` : '<div class="sub small">없습니다.</div>'}</div>
        <div class="card"><h3>참고 자료</h3>${H.docs.map(d => `<div class="row small"><span class="chip">문서</span>${esc(d)}</div>`).join('')}
          <h3>사람 검토</h3><div class="small">인수인계 내용 확인·승인 · 받는 사람: ${esc(H.to)}${H.due ? ` · 기한 ${mdw(H.due)}` : ''}</div>
          ${id === 'demo' ? '<div class="banner warn"><div>아직 인수인계할 단계가 아닙니다. 10단계에서 프로젝트 종료를 기록하면 준비됩니다.</div></div>'
            : `<div class="row">${req ? '<span class="chip ok">검토 요청함(가상)</span>' : '<span class="chip warn">요청 전</span>'}<span class="sp"></span><button class="btn p" type="button" data-a="hreq" ${req ? 'aria-disabled="true"' : ''}>${req ? '요청됨' : '인수인계 검토 요청'}</button></div>`}
          <div class="ai"><span class="ic">AI</span><div><span class="chip ai">가상 응답</span> <span class="small">인수인계서에는 계정 정보 같은 개인정보를 넣지 않고 문의 번호로만 넘깁니다.</span></div></div></div></div></div>`;
  };

  // ---- 오른쪽 AI 상담 패널(로그인 빼고 모든 앞단 화면). 단계 화면과 같은 모양, 모두 가상 응답 ----
  const GEN = '지금은 가상 응답이라 아래 추천 질문에 주로 답합니다. 질문 칩을 눌러 보세요.';
  const CHAT = {
    home: { ctx: '홈 · 오늘 할 일과 진행 중 프로젝트', greet: '오늘 마감이 가까운 업무와 승인 대기를 먼저 모았습니다. 무엇부터 할지 물어보세요.',
      qa: { '오늘 먼저 할 일은?': '"종료 보고 검토 의견 남기기"가 오늘 마감입니다. 그다음은 내일 마감인 "받은 요청을 문제 문장으로 정리"입니다.', '승인이 늦어지는 프로젝트는?': '"AI 회의 요약 도구"의 PRD 승인이 4일째 대기 중입니다. 승인자에게 다시 요청하거나 결정 기한을 정해 보세요.', '새 프로젝트는 언제 만드나요?': '요청을 받았을 때 바로 만드세요. 해결책이 정해져 있어도 1단계에서 문제부터 확인합니다.' } },
    list: { ctx: '프로젝트 목록', greet: '프로젝트마다 지금 몇 단계인지 카드에 보입니다. 카드를 누르면 그 단계로 들어갑니다.',
      qa: { '어떤 프로젝트부터 볼까요?': '"검토 중"인 프로젝트를 먼저 보세요. 승인이나 합의를 기다리느라 멈춰 있을 수 있습니다.', '완료된 프로젝트는 왜 남겨 두나요?': '종료 보고와 회고의 개선 행동을 다음 프로젝트에서 다시 확인하기 위해서입니다.' } },
    create: { ctx: '프로젝트 생성 · 기본 정보', greet: '받은 요청을 아래 칸에 그대로 적어 주시면 프로젝트 이름을 제안합니다. 해결책 이름("예약 기능 만들기")보다 다룰 문제가 드러나는 이름을 권합니다.',
      qa: { '프로젝트 이름은 어떻게 짓나요?': '누가 무엇 때문에 불편한지가 드러나게 짓습니다. 예) "상담 예약 기능 만들기" → "상담 시간 변경 재문의 줄이기"', '애자일·워터폴·린 중 무엇을 고르나요?': '요구가 자주 바뀌면 애자일, 승인 단계가 정해져 있으면 워터폴, 가설 하나를 빨리 확인하려면 린입니다. 모르겠으면 애자일로 시작하세요.', '역할은 누구를 넣나요?': '문제 정의와 PRD를 맡을 기획은 꼭 넣으세요. 나머지는 PRD 범위가 정해진 뒤 8단계에서 담당자와 함께 정해도 됩니다.' } },
    done: { ctx: '기본 정보 입력 완료', greet: '기본 정보를 입력했습니다. 다음은 1단계에서 받은 요청을 문제 문장으로 정리하는 일입니다.',
      qa: { '1단계에서는 무엇을 하나요?': '받은 요청을 적으면 제가 질문 3개를 드리고, 답으로 "누가 · 무엇이 · 어떤 손해" 문제 문장을 만듭니다. 확정은 직접 [적용]을 눌러 합니다.' } },
    hist: { ctx: '프로젝트 생성 히스토리', greet: '프로젝트를 시작하기 전 기록입니다. 왜 이 범위로 정했는지 궁금하면 해당 단계를 열어 보세요.', qa: { 'PRD는 어디서 보나요?': '6단계 PRD 초안을 열어 보세요. 승인된 내용이 그대로 있습니다.' } },
    info: { ctx: '기본 정보', greet: '프로젝트를 만들 때 정한 기본 정보입니다. 진행 방식이나 역할을 바꿔야 하면 팀과 합의한 뒤 결정·변경 이력에 남기세요.',
      qa: { '진행 방식을 바꿔도 되나요?': '바꿀 수 있지만 이미 진행한 단계의 산출물이 그대로 맞는지 다시 봐야 합니다. 바꾸면 결정·변경 이력에 이유와 영향을 남기세요.' } },
    tasks: { ctx: '업무 · 내 업무와 전체 업무', greet: '모든 프로젝트에서 나에게 배정된 업무를 마감순으로 모았습니다.',
      qa: { '마감 임박 업무는?': '오늘 마감 "종료 보고 검토 의견 남기기", 내일 마감 "받은 요청을 문제 문장으로 정리"입니다.', '업무가 끝나면 어떻게 되나요?': '산출물을 올리고 완료하면 다음 담당자에게 요청이 갑니다(데모에서는 가상).' } },
    log: { ctx: '결정·변경 이력', greet: '결정과 변경을 이유·영향과 함께 모았습니다. 프로젝트별로 걸러 볼 수 있습니다.',
      qa: { '결정과 변경은 어떻게 다른가요?': '결정은 처음 정한 것, 변경은 이미 정한 것을 바꾼 것입니다. 변경은 이유와 영향(일정·범위)을 꼭 남깁니다.', '이력은 언제 쓰이나요?': '인수인계와 종료 보고에서 "왜 이렇게 됐는지"를 설명할 때 그대로 가져갑니다.' } },
    handoff: { ctx: '인수인계 · 상태 · 결정 · 남은 일', greet: '프로젝트를 고르면 현재 상태, 주요 결정, 남은 업무, 자료를 한 장으로 보여 줍니다. 검토 요청은 사람이 보냅니다.',
      qa: { '인수인계서에 무엇을 넣나요?': '현재 상태, 주요 결정(번호), 남은 업무와 기한, 참고 자료입니다. 계정 정보 같은 개인정보는 넣지 않습니다.', '받는 사람이 거절하면요?': '빠진 내용을 받아 보완한 뒤 다시 요청합니다. 기한은 받는 사람과 합의합니다.' } },
  };
  V.chat = {};
  const msgs = v => (V.chat[v] = V.chat[v] || [{ w: 'ai', t: CHAT[v].greet }]);
  const nameIdea = t => { const s = t.replace(/(을|를)?\s*(만들어|붙여|추가해|개발해)\s*(주세요|달래요|달라고 해요|달라고 함|줘)?\.?$/, '').trim(); return (s.length > 22 ? s.slice(0, 22) : s) + ' — 문제 확인'; };
  const pane = () => { const v = V.modal ? 'create' : V.view, C = CHAT[v]; return `<aside class="pn sh-pn" aria-label="AI 상담">${PN_RS}<div class="hd">AI 상담 <span class="chip ai">가상 응답</span>${PN_X}</div><div class="ctx">보는 화면: ${C.ctx}</div>
    <div class="msgs" aria-live="polite">${msgs(v).map(m => m.w === 'me' ? `<div class="me">${esc(m.t)}</div>` : `<div class="ai"><span class="ic">AI</span><div><span class="chip ai">가상 응답</span><p>${esc(m.t)}</p>${m.name ? `<button class="btn s" type="button" data-a="ainame" data-v="${esc(m.name)}" style="margin-top:6px">이름 칸에 넣기</button>` : ''}</div></div>`).join('')}</div>
    <div class="qs">${Object.keys(C.qa).map(q => `<button class="chip" type="button" data-a="ask">${esc(q)}</button>`).join('')}</div>
    <form class="in" data-f="chat"><textarea class="fld" name="q" rows="2" maxlength="500" aria-label="AI에게 질문하기" placeholder="${v === 'create' ? '받은 요청을 그대로 적어 보세요' : '질문을 적으세요'}"></textarea><button class="btn s" type="submit">보내기</button></form></aside>`; };
  function ask(q) {
    const v = V.modal ? 'create' : V.view, C = CHAT[v], M = msgs(v); M.push({ w: 'me', t: q });
    if (C.qa[q]) M.push({ w: 'ai', t: C.qa[q] });
    else if (v === 'create') { const n = nameIdea(q); M.push({ w: 'ai', t: `요청을 해결책 그대로 이름에 쓰기보다 문제를 확인할 프로젝트로 잡는 것을 권합니다. 이름 예시: "${n}". 정확한 문제 문장은 1단계에서 질문 3개로 정리합니다.`, name: n }); }
    else M.push({ w: 'ai', t: GEN });
  }

  // 프로젝트 생성(기본 정보 입력 ~ 9단계 시작)은 팝업, 시작한 뒤(관리)는 전체 화면. 팝업 뒤에는 목록·홈(V.base)이 깔린다
  const BODY = { login, list, done, info: done, home, tasks, log, handoff, hist };
  const page = () => V.view === 'login' ? BODY.login() + tourBar() : `${header()}<div class="sh-body">${lnb()}<div class="sh-main">${BODY[V.view]()}</div>${pane()}</div>${tourBar()}`;
  // 팝업 뒤에 깔리는 목록·홈(누를 수 없음, [다음] 막대 없음)
  const under = () => { const real = V.view, m = V.modal; V.view = V.base || 'list'; V.modal = false; const h = page().replace(/<div class="bar sh-bar">[\s\S]*$/, ''); V.view = real; V.modal = m; return `<div class="sh-under" inert>${h}</div>`; };
  // 프로젝트 생성 팝업: 기본 정보 입력(생성·완료·보기)도 1~9단계 팝업(#app.pm-modal)과 같은 크기·구성 = 위 막대 · 단계 목록 · 본문 · AI 상담 · 아래 [이전]/[다음]
  const popFrame = () => {
    const k = V.modal ? 'create' : V.view, title = k === 'create' && !V.edit ? '새 프로젝트' : (V.edit || V.created).name;
    const prev = k === 'create' ? `<button class="btn" type="button" data-a="cancel">${V.edit ? '이전: 돌아가기' : '취소'}</button>` : '<button class="btn" type="button" data-a="editinfo">이전: 기본 정보 수정</button>';
    const next = k === 'create' ? `<button class="btn p" type="submit" form="crForm">${V.edit ? '수정 저장' : '다음: 기본 정보 저장'}</button>` : `<button class="btn p" type="button" data-a="start">${k === 'info' ? '다음: 프로젝트로 돌아가기' : '다음: 1단계 문제 입력'}</button>`;
    return `${under()}<div class="app pm-modal sh-pop" role="dialog" aria-modal="true" aria-label="프로젝트 생성">
      <div class="top"><span class="logo"><b>T</b>Tassel</span><span class="pj">${esc(title)}</span><span class="sp"></span><button class="btn s pn-tgl" type="button" data-pn="toggle"></button><button class="btn s" type="button" data-a="close">닫기</button></div>
      <div class="body">${lnb(true)}<main class="ct">${BODY[k] ? BODY[k]() : create()}</main>${pane()}</div>
      <div class="bar">${prev}<span class="desc"><b>이 화면</b> ${TOUR[k][0]}</span><span class="n">다음 단계: 1 문제 입력</span>${next}</div></div>`;
  };
  function draw() {
    const inApp = V.view === 'app', appModal = inApp && appEl.classList.contains('pm-modal');
    const pop = !inApp && (V.modal || ((V.view === 'done' || V.view === 'info') && V.created && !V.created.run));
    appEl.hidden = !inApp; shell.hidden = inApp && !appModal;
    record();
    if (inApp && !appModal) return;
    if (appModal) { shell.innerHTML = under(); applyPn(); return; }
    if (pop) {
      shell.innerHTML = popFrame();
      const m = shell.querySelector('.sh-pop .msgs'); if (m) m.scrollTop = 1e6;
      const first = shell.querySelector('.sh-pop .ct input'); if (first && V.modal && !V.keepChat) first.focus();
      V.keepChat = false; applyPn(); return;
    }
    shell.innerHTML = page();
    const m = shell.querySelector('.sh-pn .msgs'); if (m) m.scrollTop = 1e6;
    const first = shell.querySelector('.sh-wrap input, .sh-login input'); if (first && V.view !== 'list' && !V.keepChat) first.focus();
    V.keepChat = false; applyPn();
  }

  // ---- 브라우저 [뒤로]·[앞으로]: 화면과 단계 이동을 기록에 남겨, 앱 밖으로 나가지 않고 바로 전 화면으로 돌아간다 ----
  let fromPop = false, lastKey = '';
  const keyOf = () => V.view === 'app' ? 'step-' + appEl.dataset.step : V.view;
  function record() {
    if (fromPop || ffing) return; const key = keyOf(); if (key === lastKey) return;
    const st = { v: V.view, step: +appEl.dataset.step || 1, pid: V.loaded };
    if (lastKey) history.pushState(st, '', '#' + key); else history.replaceState(st, '', '#' + key);
    lastKey = key;
  }
  window.addEventListener('pm:step', () => { syncPrep(); if (V.view === 'app') record(); });
  window.addEventListener('popstate', e => {
    const st = e.state; if (!st || !st.v) return;
    fromPop = true;
    try {
      if (st.v !== 'login' && !V.user) V.user = '홍길동';
      if (st.v === 'app') {
        const p = P.find(x => x.id === st.pid) || P.find(x => x.id === V.loaded);
        if (V.view !== 'app' || V.loaded !== p.id) openProject(p);
        const b = $(`.lnb .st[data-go="${st.step}"]`); if (b && !b.disabled && +appEl.dataset.step !== st.step) b.click();
      } else {
        if (V.view === 'app') snapshot();
        let v = st.v; V.modal = false; if ((v === 'done' || v === 'info' || v === 'hist') && !V.created) v = 'list';
        V.view = v; draw();
      }
    } finally { fromPop = false; lastKey = keyOf(); }
  });

  // ---- 동작 ----
  shell.addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a, f = V.form;
    if (a === 'guest') { V.user = '홍길동'; V.err = ''; V.view = 'home'; track('demo_login'); }
    else if (a === 'ask') { ask(b.textContent); V.keepChat = true; }
    else if (a === 'ainame') { if (V.form) { V.form.name = b.dataset.v.slice(0, 50); } V.keepChat = true; }
    else if (a === 'tour') {
      const v = V.view;
      if (V.modal) { if (!V.form.name.trim()) V.form.name = '상담 시간 변경 재문의 줄이기'; shell.querySelector('[data-f=create]').requestSubmit(); return; }
      else if (v === 'login') { V.user = '홍길동'; V.err = ''; V.view = 'home'; track('demo_login'); }
      else if (v === 'list') { V.base = 'list'; V.edit = null; V.form = blankForm(); V.modal = true; }
      else if (v === 'hist') return openProject(P.find(x => x.id === V.created.id));
      else if (v === 'home' || v === 'tasks' || v === 'log' || v === 'handoff') V.view = 'list';
      else if (v === 'done' || v === 'info') return openProject(P.find(x => x.id === V.created.id));
    }
    else if (a === 'nav') { V.view = b.dataset.v; if (V.view === 'list') V.filter = b.dataset.f || '전체'; window.scrollTo(0, 0); }
    else if (a === 'ttab') { V.tTab = b.dataset.v; V.tStat = '전체'; }
    else if (a === 'lkind') V.lKind = b.dataset.v;
    else if (a === 'hreq') { const id = HO[V.hProj] ? V.hProj : 's1'; if (V.hReq[id]) return; V.hReq[id] = true; }
    else if (a === 'logout') { V.user = ''; V.view = 'login'; }
    else if (a === 'filter') V.filter = b.dataset.v;
    else if (a === 'new') { V.base = V.view === 'home' ? 'home' : 'list'; V.edit = null; V.form = blankForm(); V.modal = true; }
    else if (a === 'open') { const p = P.find(x => x.id === b.dataset.id); if (p && p.demo) return openProject(p); return; }
    else if (a === 'method') f.method = b.dataset.v;
    else if (a === 'rdel') f.roles.splice(+b.dataset.v, 1);
    else if (a === 'agdel') f.agents.splice(+b.dataset.v, 1);
    else if (a === 'agadd') { const g = (f.newAgent || '').trim(); if (!g || f.agents.includes(g)) return; f.agents.push(g); f.newAgent = ''; }
    else if (a === 'radd') { const r = (f.newRole || '').trim(); if (!r || f.roles.includes(r)) return; f.roles.push(r); f.newRole = ''; }
    else if (a === 'cancel') { V.modal = false; V.edit = null; }
    else if (a === 'close') { V.modal = false; V.edit = null; if (V.view === 'done' || V.view === 'info') V.view = V.base || 'list'; }
    else if (a === 'editinfo') { const p = V.created; V.edit = p; V.form = { name: p.name, desc: p.desc || '', method: (METHODS.find(x => x[1] === p.method) || METHODS[0])[0], start: p.start, end: p.end || '', newRole: '', agents: (p.agents || [AGENTS[0]]).slice(), newAgent: '', roles: p.roles.slice(), touched: false }; V.modal = true; }
    else if (a === 'tolist') V.view = 'list';
    else if (a === 'hgo') { const n = +b.dataset.v, p = P.find(x => x.id === V.created.id); window.PMPreChat = p.preChat || []; V.view = 'app'; draw(); const st = $(`#steps .st[data-go="${n}"]`); if (st) st.click(); return; }
    else if (a === 'start') return openProject(P.find(x => x.id === V.created.id));
    else return;
    draw();
  });
  shell.addEventListener('change', e => { const t = e.target, a = t.dataset.a; if (a === 'tstat') V.tStat = t.value; else if (a === 'lproj') V.lProj = t.value; else if (a === 'hproj') V.hProj = t.value; else return; draw(); });
  shell.addEventListener('keydown', e => { if (e.key === 'Escape' && V.modal) { V.modal = false; V.edit = null; draw(); return; } if (e.key === 'Enter' && !e.isComposing && (e.target.name === 'newRole' || e.target.name === 'newAgent')) { e.preventDefault(); shell.querySelector(e.target.name === 'newRole' ? '[data-a=radd]' : '[data-a=agadd]').click(); return; } if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.target.closest('[data-f=chat]')) { e.preventDefault(); e.target.form.requestSubmit(); } });
  // 초기 역할 끌어서 순서 바꾸기(키보드: Alt+↑/↓)
  const moveRole = (i, j) => { const R = V.form.roles; if (j < 0 || j >= R.length || i === j) return; R.splice(j, 0, R.splice(i, 1)[0]); draw(); const el = shell.querySelector(`.sh-role[data-ri="${j}"]`); if (el) el.focus(); };
  let dragRi = -1;
  shell.addEventListener('dragstart', e => { const r = e.target.closest && e.target.closest('.sh-role[data-ri]'); if (!r) return; dragRi = +r.dataset.ri; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(dragRi)); r.classList.add('drag'); });
  shell.addEventListener('dragover', e => { const r = dragRi >= 0 && e.target.closest('.sh-role[data-ri]'); if (!r) return; e.preventDefault(); shell.querySelectorAll('.sh-role.over').forEach(x => x !== r && x.classList.remove('over')); r.classList.add('over'); });
  shell.addEventListener('drop', e => { const r = dragRi >= 0 && e.target.closest('.sh-role[data-ri]'); if (!r) return; e.preventDefault(); const i = dragRi; dragRi = -1; moveRole(i, +r.dataset.ri); });
  shell.addEventListener('dragend', () => { dragRi = -1; shell.querySelectorAll('.sh-role.drag,.sh-role.over').forEach(x => x.classList.remove('drag', 'over')); });
  shell.addEventListener('keydown', e => { const r = e.target.closest && e.target.closest('.sh-role[data-ri]'); if (!r || !e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return; e.preventDefault(); const i = +r.dataset.ri; moveRole(i, i + (e.key === 'ArrowUp' ? -1 : 1)); });
  shell.addEventListener('input', e => { const t = e.target; if (!V.modal || !t.name || t.closest('[data-f=chat]')) return; V.form[t.name] = t.value; const c = shell.querySelector(`[data-cnt="${t.name}"]`); if (c) c.textContent = `${t.value.length} / 50`; });
  shell.addEventListener('submit', e => {
    e.preventDefault(); const fm = e.target;
    if (fm.dataset.f === 'chat') { const q = fm.q.value.trim(); if (!q) return; ask(q); V.keepChat = true; draw(); const t = shell.querySelector('.sh-pn textarea'); if (t) t.focus(); return; }
    if (fm.dataset.f === 'login') {
      const em = fm.email.value.trim(), ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em) && fm.pw.value.length >= 8;
      fm.pw.value = ''; // 비밀번호는 쓰지 않고 바로 지운다
      if (!ok) { V.err = '이메일 형식과 비밀번호(8자 이상)를 확인해 주세요.'; draw(); return; }
      V.user = em.split('@')[0]; V.err = ''; V.view = 'home'; track('demo_login'); draw(); return;
    }
    if (fm.dataset.f === 'create') {
      const f = V.form; f.touched = true; if (f.end && f.end < (f.start || TODAY)) { draw(); return; }
      if (!f.name.trim()) f.name = '상담 시간 변경 재문의 줄이기'; // 목업: 비어 있으면 예시 이름으로 바로 생성
      const m = METHODS.find(x => x[0] === f.method)[1];
      if (V.edit) { Object.assign(V.edit, { name: f.name.trim(), desc: f.desc.trim(), method: m, start: f.start || TODAY, end: f.end || '', roles: f.roles.slice(), agents: f.agents.slice() }); V.edit = null; V.modal = false; draw(); return; }
      const p = { id: 'p' + Date.now(), owner: V.user || '홍길동', org: ORG, name: f.name.trim(), desc: f.desc.trim(), method: m, start: f.start || TODAY, end: f.end || '', roles: f.roles.slice(), agents: f.agents.slice(), members: `${f.roles.length}개 역할 · 담당자 미정`, status: '진행 중', demo: true, ex: false };
      p.preChat = [{ t: '프로젝트 생성', m: msgs('create').map(({ w, t }) => ({ w, t })) }]; delete V.chat.create;
      P.unshift(p); V.created = p; V.filter = '전체'; V.modal = false; V.view = 'done'; draw();
    }
  });
  draw();
})();
