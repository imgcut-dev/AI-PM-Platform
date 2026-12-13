(function () {
  const { parseCSV, detectPII, guessCategoryCol, aggregate, finalize, avgBy } = PMLib;
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pct1 = n => (Math.round(n * 10) / 10).toString();
  const STEPS = ['문제 입력', '문제 문장 정리', '데이터 준비', 'AI 1차 분석', '사람 확인', '가설·검증 제안'];
  const SAVE = 'aipm-demo-problem';
  const EX_REQUEST = '방문 판매 고객이 앱에 로그인하기 어렵다는 CS가 들어와서, 소셜 로그인을 붙이자는 요청이 왔습니다.';
  const EX_ANS = ['방문 판매로 가입한 고객과 CS 상담 담당자', '고객 문의가 접수되는데 문의 종류별 비중을 확인한 적이 없어, 몇몇 로그인 불편 사례만 보고 우선순위를 정하고 있다', '더 많은 문의가 쌓이는 문제를 놓쳐 처리가 늦어지고 해지로 이어질 수 있다'];

  const blank = () => ({
    step: 1, request: '', questions: null, answers: ['', '', ''], proposal: null, pv: 0, sentence: '', sentenceOk: false,
    checklist: null, checks: {}, privacyAck: false, csv: null, pii: [], piiAck: false, catCol: -1, uploadErr: '',
    items: null, notes: null, confirmed: false, hyps: null, hypProposal: null, hv: 0, planSaved: false, loading: false,
  });
  let S = blank();
  try { const p = JSON.parse(localStorage.getItem(SAVE) || 'null'); if (p) Object.assign(S, p, { step: 1 }); } catch (e) {}
  const persist = () => { try { localStorage.setItem(SAVE, JSON.stringify({ request: S.request, answers: S.answers, sentence: S.sentence, sentenceOk: S.sentenceOk })); } catch (e) {} };

  // ---- 단계 잠금 ----
  const done = [null,
    () => S.request.trim().length >= 5,
    () => S.sentenceOk && S.sentence.trim().length > 0,
    () => !!S.csv && S.catCol >= 0 && S.privacyAck && (!S.pii.length || S.piiAck),
    () => !!S.items,
    () => S.confirmed,
  ];
  const canEnter = n => { for (let i = 1; i < n; i++) if (!done[i]()) return false; return true; };
  const reason = n => ({
    1: '요청을 5자 이상 입력하면 다음으로 갈 수 있습니다.',
    2: '문제 문장을 [확정]해야 다음으로 갈 수 있습니다.',
    3: 'CSV를 올리고, 개인정보 없음 확인(경고가 있으면 제외 확인)을 해야 다음으로 갈 수 있습니다.',
    4: 'AI 1차 분석 결과가 나오면 다음으로 갈 수 있습니다.',
    5: '사람이 [확인]을 눌러야 가설 단계가 열립니다.',
    6: '데모 범위의 마지막 단계입니다.',
  }[n]);

  function go(n) {
    if (n < 1 || n > 6 || !canEnter(n)) return;
    S.step = n; render(); window.scrollTo(0, 0);
    if (n === 2 && !S.questions) load('questions', { request: S.request }, r => { S.questions = r.items; });
    if (n === 3 && !S.checklist) load('checklist', {}, r => { S.checklist = r.groups; });
    if (n === 4) runAnalysis();
    if (n === 6 && !S.hyps && !S.hypProposal) loadHyps();
  }
  async function load(task, payload, set, v = 0) {
    S.loading = task; render();
    try { set(await aiClient(task, payload, v)); } finally { S.loading = false; render(); }
  }

  // ---- 3단계 ----
  async function readFile(file) {
    S.uploadErr = '';
    if (!/\.csv$/i.test(file.name)) { S.uploadErr = 'CSV 파일만 올릴 수 있습니다. 엑셀은 "CSV로 저장" 후 올려 주세요.'; return render(); }
    const buf = await file.arrayBuffer();
    let text = new TextDecoder('utf-8').decode(buf);
    if (text.includes('�')) text = new TextDecoder('euc-kr').decode(buf); // 엑셀 한글 CSV(CP949)
    setCSV(file.name, text);
  }
  function setCSV(name, text) {
    const { headers, rows } = parseCSV(text);
    S.items = null; S.notes = null; S.confirmed = false; S.hyps = null; S.hypProposal = null; S.planSaved = false; S.piiAck = false;
    if (headers.length < 2 || !rows.length) { S.csv = null; S.uploadErr = '읽을 수 있는 데이터가 없습니다. 첫 줄은 열 이름, 둘째 줄부터 데이터인 CSV인지 확인해 주세요.'; return render(); }
    S.csv = { name, headers, rows };
    S.pii = detectPII(headers, rows);
    S.catCol = guessCategoryCol(headers, rows, S.pii.map(p => p.col));
    render();
  }
  async function loadSample(file) {
    try { const r = await fetch('data/' + file); if (!r.ok) throw 0; setCSV(file, await r.text()); }
    catch (e) { S.uploadErr = '예시 파일을 불러오지 못했습니다. README대로 로컬 서버(python3 -m http.server)로 열었는지 확인하거나, app/data 폴더의 CSV를 직접 올려 주세요.'; render(); }
  }

  // ---- 4단계 ----
  async function runAnalysis() {
    if (S.items) return;
    S.items = aggregate(S.csv.rows, S.catCol).map(i => ({ ...i, orig: i.label, excluded: false })); // 실제 집계
    const f = finalize(S.items);
    await load('analysis', f, r => { S.notes = r.notes; });
  }

  // ---- 6단계 ----
  function loadHyps() {
    const f = finalize(S.items);
    const numCol = S.csv.headers.findIndex(h => /처리일수|일수|days/i.test(h));
    let avgDays = null;
    if (numCol >= 0) { const m = avgBy(S.csv.rows, S.catCol, numCol); avgDays = f.items.filter(i => m.has(i.label)).map(i => [i.label, m.get(i.label)]).sort((a, b) => b[1] - a[1]); }
    return load('hypotheses', { ...f, request: S.request, avgDays }, r => { S.hypProposal = r.items; }, S.hv);
  }

  // ---- 화면 ----
  function aiHead(label) { return `<div class="head"><span class="chip ai">가상 응답</span>${esc(label)}</div>`; }
  const skel = '<div class="skel"></div><div class="skel" style="width:80%"></div><div class="skel" style="width:60%"></div>';

  const views = {
    1: () => `<div class="card"><h1>1. 문제(요청) 입력</h1>
      <p class="muted">받은 요청이나 해결책을 먼저 적어 주세요. 다음 단계에서 AI가 "진짜 문제"로 다시 쓰도록 질문합니다.</p>
      <label class="f" for="req">받은 요청</label>
      <textarea id="req" data-bind="request" placeholder="예) 위에서 소셜 로그인을 붙이라고 했습니다">${esc(S.request)}</textarea>
      <div class="row" style="margin-top:12px"><button class="btn" data-act="exreq">예시 요청 넣기</button></div></div>`,

    2: () => {
      if (S.loading === 'questions' || !S.questions) return `<div class="card"><h1>2. 문제 문장 정리</h1><div class="ai-panel">${aiHead('AI가 질문을 만드는 중')}${skel}</div></div>`;
      const filled = S.answers.every(a => a.trim());
      return `<div class="card"><h1>2. 문제 문장 정리</h1>
        <p class="muted">요청: "${esc(S.request)}"</p>
        <div class="ai-panel">${aiHead('AI 질문 — 답하면 "누가·현상·손해" 문장으로 정리합니다')}
        ${S.questions.map((q, i) => `<label class="f" for="a${i}">${i + 1}. ${esc(q)}</label><textarea id="a${i}" data-ans="${i}">${esc(S.answers[i])}</textarea>`).join('')}</div>
        <div class="row" style="margin-top:12px"><button class="btn" data-act="exans">예시 답변 넣기</button>
        <button class="btn primary" data-act="propose" id="propose" ${filled ? '' : 'disabled'}>문제 문장 만들기</button></div>
        ${S.loading === 'sentence' ? `<div class="ai-panel">${skel}</div>` : ''}
        ${S.proposal ? `<div class="ai-panel">${aiHead('AI 제안')}<p>${esc(S.proposal)}</p>
          <div class="row"><button class="btn primary" data-act="apply">적용</button><button class="btn" data-act="repropose">다시 요청</button><button class="btn" data-act="closeprop">닫기</button></div></div>` : ''}
        <label class="f" for="sent">문제 문장 (직접 고칠 수 있습니다)</label>
        <textarea id="sent" data-bind="sentence" placeholder="AI 제안을 [적용]하거나 직접 적어 주세요">${esc(S.sentence)}</textarea>
        <div class="row" style="margin-top:12px"><button class="btn primary" data-act="confirmSent" id="confirmSent" ${S.sentence.trim() ? '' : 'disabled'}>문제 문장 확정</button>
        <span id="sentState">${S.sentenceOk ? '<span class="chip ok">확정·저장됨</span>' : ''}</span></div></div>`;
    },

    3: () => {
      const cl = S.checklist, c = S.csv;
      const total = cl ? cl.reduce((a, g) => a + g.items.length, 0) : 0, got = Object.values(S.checks).filter(Boolean).length;
      let h = `<div class="card"><h1>3. 데이터 준비</h1><p class="muted">문제를 확인하려면 어떤 데이터가 필요한지 체크리스트로 챙겨 보세요. 문장: "${esc(S.sentence)}"</p>
        ${!cl ? `<div class="ai-panel">${aiHead('AI가 체크리스트를 만드는 중')}${skel}</div>` : `<div class="ai-panel">${aiHead('데이터 가이드 체크리스트')}<span class="muted" id="chkCount">${got}/${total} 확인</span>
          ${cl.map((g, gi) => `<h2 style="margin:12px 0 4px">${esc(g.title)}</h2>${g.items.map((t, ti) => `<label class="check"><input type="checkbox" data-chk="${gi}-${ti}" ${S.checks[gi + '-' + ti] ? 'checked' : ''}>${esc(t)}</label>`).join('')}`).join('')}</div>`}</div>`;
      h += `<div class="card"><h2 style="margin-top:0">CSV 업로드</h2>
        <label class="check"><input type="checkbox" data-bind="privacyAck" ${S.privacyAck ? 'checked' : ''}><span>이 파일은 <b>개인정보(이름·전화번호·이메일·주소·주민번호 등)를 뺀</b> 원본입니다.</span></label>
        <div class="drop" id="drop" style="margin-top:8px"><p style="margin:0 0 8px">CSV 파일을 끌어 놓거나 선택하세요. 파일은 이 브라우저 안에서만 읽고 서버로 보내지 않습니다.</p>
        <div class="row" style="justify-content:center"><input type="file" id="file" accept=".csv,text/csv" aria-label="CSV 파일 선택">
        <button class="btn" data-act="sample">예시 CSV 불러오기 (방문 판매 CS · 가상)</button>
        <button class="btn" data-act="samplepii">개인정보 경고 시험용 예시</button></div></div>
        ${S.uploadErr ? `<div class="banner"><b>파일을 읽지 못했습니다</b>${esc(S.uploadErr)}</div>` : ''}`;
      if (c) {
        const pc = S.pii.map(p => p.col);
        if (S.pii.length) h += `<div class="banner"><b>개인정보로 의심되는 열이 있습니다 (${S.pii.length}개)</b><ul>${S.pii.map(p => `<li>"${esc(p.name)}": ${esc(p.reasons.join(' / '))}</li>`).join('')}</ul>
          <p style="margin:8px 0 0">이 열은 미리보기에서 가리고 분석에서 제외합니다. 원본에서 개인정보를 뺀 파일을 다시 올리는 것을 권장합니다.</p>
          <label class="check"><input type="checkbox" data-bind="piiAck" ${S.piiAck ? 'checked' : ''}>의심 열을 제외하고 진행하겠습니다 (또는 확인 후 문제없음)</label></div>`;
        else h += `<div class="okbox">개인정보로 의심되는 열을 찾지 못했습니다. (열 이름과 값 형식만 확인하므로 사람이 한 번 더 확인해 주세요.)</div>`;
        const opts = c.headers.map((x, i) => pc.includes(i) ? '' : `<option value="${i}" ${i === S.catCol ? 'selected' : ''}>${esc(x)}</option>`).join('');
        h += `<h2>${esc(c.name)} — ${c.rows.length}행 · ${c.headers.length}열</h2>
          <label class="f" for="catcol">분류로 집계할 열</label><select id="catcol" data-cat>${opts}</select>
          <div style="overflow-x:auto;margin-top:12px"><table><thead><tr>${c.headers.map((x, i) => `<th>${esc(x)}${pc.includes(i) ? ' <span class="chip warn">의심</span>' : ''}</th>`).join('')}</tr></thead>
          <tbody>${c.rows.slice(0, 5).map(r => `<tr>${c.headers.map((_, i) => `<td>${pc.includes(i) ? '<span class="masked">●●●●</span>' : esc(r[i] || '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
          <p class="muted">앞 5행만 표시합니다.</p>`;
      }
      return h + '</div>';
    },

    4: () => {
      if (!S.items) return '';
      const f = finalize(S.items);
      return `<div class="card"><h1>4. AI 1차 분석</h1>
        <p class="muted">"${esc(S.csv.headers[S.catCol])}" 열 기준. 건수·비율은 올린 CSV에서 실제로 센 값입니다. 해석 문구만 가상 응답입니다.</p>
        <p><b>분모: 전체 ${f.total}건</b></p>${table(f)}
        ${S.loading === 'analysis' || !S.notes ? `<div class="ai-panel">${skel}</div>` : `<div class="ai-panel">${aiHead('AI 해석')}<ul>${S.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul></div>`}
        ${S.items.length > 20 ? `<div class="notice">분류 값이 ${S.items.length}종류입니다. 분류 열이 맞는지 3단계에서 확인해 주세요.</div>` : ''}</div>`;
    },

    5: () => {
      const f = finalize(S.items);
      return `<div class="card"><h1>5. 사람 확인·수정</h1>
        <p class="muted">AI가 센 결과를 확인하세요. 분류 이름을 고치면(같은 이름은 합쳐짐) 건수와 비율이 바로 바뀌고, 체크한 분류는 분모에서 빠집니다. <b>[확인]을 눌러야 가설 단계가 열립니다.</b></p>
        <div style="overflow-x:auto"><table><thead><tr><th>분류 이름 (수정 가능)</th><th class="num">건수</th><th class="num">비율</th><th class="num">분석에서 제외</th></tr></thead><tbody>
        ${S.items.map((it, i) => `<tr><td><input type="text" aria-label="분류 이름" data-lab="${i}" value="${esc(it.label)}"></td><td class="num">${it.count}</td>
          <td class="num" data-pct="${i}"></td><td class="num"><input type="checkbox" aria-label="제외" data-exc="${i}" ${it.excluded ? 'checked' : ''}></td></tr>`).join('')}
        </tbody></table></div>
        <p id="denom" style="margin-top:12px"></p>
        <div class="row"><button class="btn primary" data-act="confirm" id="confirm">확인</button><span id="confState"></span></div></div>`;
    },

    6: () => {
      if (S.loading === 'hypotheses' || (!S.hyps && !S.hypProposal)) return `<div class="card"><h1>6. 가설·검증 제안</h1><div class="ai-panel">${aiHead('AI가 분석 결과로 가설을 만드는 중')}${skel}</div></div>`;
      const f = finalize(S.items);
      let h = `<div class="card"><h1>6. 가설·검증 제안</h1><p class="muted">사람이 확인한 분석(전체 ${f.total}건, 상위: ${esc(f.items[0].label)} ${pct1(f.items[0].pct)}%)을 바탕으로 한 제안입니다.</p>`;
      if (S.hypProposal) h += `<div class="ai-panel">${aiHead('AI 제안')}<ul>${S.hypProposal.map((p, i) => `<li><b class="mono">H${i + 1}</b> ${esc(p.title)}<br><span class="muted">검증: ${esc(p.method)}<br>판정 기준: ${esc(p.rule)}</span></li>`).join('')}</ul>
        <div class="row" style="margin-top:8px"><button class="btn primary" data-act="applyh">적용</button><button class="btn" data-act="reh">다시 요청</button><button class="btn" data-act="closeh">닫기</button></div></div>`;
      if (S.hyps) h += S.hyps.map((x, i) => `<div class="hyp"><span class="id">H${i + 1}</span> <label for="ht${i}">가설</label><input type="text" id="ht${i}" data-hyp="${i}.title" value="${esc(x.title)}">
        <label for="hm${i}">검증 방법</label><input type="text" id="hm${i}" data-hyp="${i}.method" value="${esc(x.method)}">
        <label for="hr${i}">판정 기준 (숫자)</label><input type="text" id="hr${i}" data-hyp="${i}.rule" value="${esc(x.rule)}"></div>`).join('') +
        `<div class="row" style="margin-top:12px"><button class="btn primary" data-act="savePlan" id="savePlan">계획 저장</button><span id="planState"></span></div>`;
      if (!S.hyps && !S.hypProposal) h += `<div class="empty"><b>가설이 없습니다</b><p class="muted">가설마다 검증 방법과 판정 기준이 있어야 계획을 저장할 수 있습니다.</p><button class="btn primary" data-act="reh">AI에게 다시 요청</button></div>`;
      return h + '</div>';
    },
  };

  function table(f) {
    return `<div style="overflow-x:auto"><table><thead><tr><th>분류</th><th class="num">건수</th><th class="num">비율</th><th class="bar-cell"></th></tr></thead><tbody>
      ${f.items.map(i => `<tr><td>${esc(i.label)}</td><td class="num">${i.count}</td><td class="num">${pct1(i.pct)}%</td><td class="bar-cell"><div class="bar"><i style="width:${i.pct}%"></i></div></td></tr>`).join('')}</tbody></table></div>`;
  }

  // 입력 중에도 다시 그리지 않고 갱신해야 하는 부분
  function refreshLive() {
    const ok = n => done[n] && done[n]();
    if (S.step === 5) {
      const f = finalize(S.items), by = new Map(f.items.map(i => [i.label, i]));
      document.querySelectorAll('[data-pct]').forEach(td => { const it = S.items[td.dataset.pct]; td.textContent = it.excluded ? '–' : pct1((by.get(it.label.trim() || '(빈 값)') || { pct: 0 }).pct) + '%'; });
      const dup = new Set(S.items.filter(i => !i.excluded).map(i => i.label.trim())).size < S.items.filter(i => !i.excluded).length;
      $('#denom').innerHTML = `분모: <b>${f.total}건</b> (전체 ${S.csv.rows.length}건 중 제외 ${S.csv.rows.length - f.total}건)${dup ? ' · <span class="muted">같은 이름의 분류는 합쳐서 계산합니다.</span>' : ''}`;
      $('#confirm').disabled = !f.total || S.confirmed;
      $('#confState').innerHTML = S.confirmed ? '<span class="chip ok">확인됨 — 가설 단계가 열렸습니다</span>' : '<span class="muted">확인 전에는 다음 단계가 잠겨 있습니다.</span>';
    }
    if (S.step === 6) {
      const bad = !S.hyps || S.hyps.some(x => !x.title.trim() || !x.method.trim() || !x.rule.trim());
      const b = $('#savePlan'); if (b) b.disabled = bad;
      const p = $('#planState'); if (p) p.innerHTML = S.planSaved ? '<span class="chip ok">저장됨 — 데모 범위 끝</span>' : bad ? '<span class="err">가설마다 검증 방법과 판정 기준이 필요합니다.</span>' : '';
    }
    if (S.step === 2) { const c = $('#confirmSent'); if (c) c.disabled = !S.sentence.trim(); $('#sentState').innerHTML = S.sentenceOk ? '<span class="chip ok">확정·저장됨</span>' : ''; const p = $('#propose'); if (p) p.disabled = !S.answers.every(a => a.trim()); }
    // 하단 막대
    $('#steps').innerHTML = STEPS.map((t, i) => { const n = i + 1; return `<button class="step ${n === S.step ? 'cur' : ''} ${n < S.step && ok(n) ? 'done' : ''}" data-go="${n}" ${canEnter(n) ? '' : 'disabled title="앞 단계를 먼저 끝내 주세요"'}><span class="n">${n < S.step && ok(n) ? '✓' : n}</span>${t}</button>`; }).join('');
    $('#prev').disabled = S.step === 1;
    const can = S.step < 6 && canEnter(S.step + 1);
    $('#next').disabled = !can; $('#next').hidden = S.step === 6;
    $('#hint').textContent = can || S.step === 6 ? '' : '🔒 ' + reason(S.step);
  }

  function render() { $('#view').innerHTML = views[S.step](); bindView(); refreshLive(); }

  function invalidateFrom(n) { // 앞 단계 값이 바뀌면 뒤 결과를 다시 확인하게 함
    if (n <= 5) S.confirmed = false;
    if (n <= 5) { S.hyps = null; S.hypProposal = null; S.planSaved = false; }
  }

  function bindView() {
    const v = $('#view');
    v.querySelectorAll('[data-bind]').forEach(el => el.oninput = el.onchange = () => {
      const k = el.dataset.bind; S[k] = el.type === 'checkbox' ? el.checked : el.value;
      if (k === 'sentence') { S.sentenceOk = false; persist(); }
      if (k === 'request') persist();
      refreshLive();
    });
    v.querySelectorAll('[data-ans]').forEach(el => el.oninput = () => { S.answers[el.dataset.ans] = el.value; persist(); refreshLive(); });
    v.querySelectorAll('[data-chk]').forEach(el => el.onchange = () => { S.checks[el.dataset.chk] = el.checked; const t = S.checklist.reduce((a, g) => a + g.items.length, 0); $('#chkCount').textContent = `${Object.values(S.checks).filter(Boolean).length}/${t} 확인`; });
    v.querySelectorAll('[data-lab]').forEach(el => el.oninput = () => { S.items[el.dataset.lab].label = el.value; edited(); });
    v.querySelectorAll('[data-exc]').forEach(el => el.onchange = () => { S.items[el.dataset.exc].excluded = el.checked; edited(); });
    v.querySelectorAll('[data-hyp]').forEach(el => el.oninput = () => { const [i, k] = el.dataset.hyp.split('.'); S.hyps[i][k] = el.value; S.planSaved = false; refreshLive(); });
    const cat = v.querySelector('[data-cat]'); if (cat) cat.onchange = () => { S.catCol = +cat.value; S.items = null; S.notes = null; invalidateFrom(4); render(); };
    const file = $('#file'); if (file) file.onchange = () => file.files[0] && readFile(file.files[0]);
    const drop = $('#drop'); if (drop) {
      drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); };
      drop.ondragleave = () => drop.classList.remove('over');
      drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); e.dataTransfer.files[0] && readFile(e.dataTransfer.files[0]); };
    }
  }
  function edited() { S.confirmed = false; S.hyps = null; S.hypProposal = null; S.planSaved = false; refreshLive(); }

  const acts = {
    exreq() { S.request = EX_REQUEST; persist(); render(); },
    exans() { S.answers = [...EX_ANS]; persist(); render(); },
    async propose() { await load('sentence', { answers: S.answers }, r => { S.proposal = r.text; }, S.pv); },
    repropose() { S.pv++; return acts.propose(); },
    apply() { S.sentence = S.proposal; S.sentenceOk = false; S.proposal = null; persist(); render(); },
    closeprop() { S.proposal = null; render(); },
    confirmSent() { S.sentenceOk = true; persist(); refreshLive(); },
    sample() { return loadSample('sample-visit-sales-cs.csv'); },
    samplepii() { return loadSample('sample-with-pii.csv'); },
    confirm() { S.confirmed = true; refreshLive(); },
    applyh() { S.hyps = S.hypProposal.map(x => ({ ...x })); S.hypProposal = null; render(); },
    closeh() { S.hypProposal = null; render(); },
    reh() { S.hv++; S.hyps = null; S.hypProposal = null; return loadHyps(); },
    savePlan() { S.planSaved = true; refreshLive(); },
  };
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-act]'); if (a && acts[a.dataset.act]) return acts[a.dataset.act]();
    const g = e.target.closest('[data-go]'); if (g) go(+g.dataset.go);
  });
  $('#next').onclick = () => go(S.step + 1);
  $('#prev').onclick = () => go(S.step - 1);
  $('#reset').onclick = () => { try { localStorage.removeItem(SAVE); } catch (e) {} S = blank(); render(); };
  render();
})();
