{
const $ = i => document.getElementById(i), esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';'), fmt = n => typeof n === 'number' ? n.toLocaleString('ko-KR') : n;
const F = Flow, L = PMLib, ST = F.STEPS, KEY = 'tassel-next', COL = ['할 일', '진행 중', '검토', '완료'];
const iso = d => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10), today = () => iso(new Date()), dn = s => Date.parse(s) / 864e5, ds = n => new Date(n * 864e5).toISOString().slice(0, 10), md = s => s ? s.slice(5).replace('-', '.') : '미정';
const uid = () => Math.random().toString(36).slice(2, 9);
let S = { v: 'home', cur: '', ps: [] }, AI = { on: null }, RAW = {}, busy = {}, hist = [], ed = '', gz = 'm', fold = {}, sel = '', saveBad = false;
try { S.ps = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { /* 저장된 내용이 깨졌으면 빈 목록 */ }
const P = () => S.ps.find(p => p.id === S.cur), save = () => { try { localStorage.setItem(KEY, JSON.stringify(S.ps)); saveBad = false; } catch (e) { saveBad = true; } };
const snap = () => { hist.push([S.cur, JSON.stringify(P())]); if (hist.length > 40) hist.shift(); };
const note = (p, t) => p.log.unshift([today(), t]);
const nm = j => (j ? j + '단계 ' : '') + ST[j].n;
const newP = raw => ({ id: uid(), raw, intake: true, at: today(), i: 0, f: {}, un: {}, odd: {}, file: null, nofile: 0, tables: [], finds: [], hyps: [], talk: [[1, raw]], btalk: [], opts: [], bopts: [], tasks: [], props: [], log: [], use: [0, 0] });

/* ---------- AI 부르기 ---------- */
const WHY = { team: '팀 비밀번호가 맞지 않아요. 확인하고 다시 시도해 주세요.', off: 'AI 키가 없어서 상담할 수 없어요. 키를 넣은 뒤 서버를 다시 켜 주세요. 그동안 가운데에 직접 적을 수 있어요.', key: 'AI 키가 맞지 않아요. 키를 확인해 주세요.', limit: 'AI 사용 한도를 넘었어요. 예산을 확인하거나 내일 다시 해 주세요.', pii: '전화번호나 이메일, 주민등록번호처럼 보이는 글이 있어서 AI로 보내지 않았어요. 그 부분을 지우고 다시 적어 주세요.', long: '글이 너무 길어요. 나눠서 보내 주세요.', bad: '보낸 내용을 처리할 수 없었어요. 다시 시도해 주세요.', error: 'AI의 답을 받지 못했어요. 다시 시도해 주세요.' };
const ctx = p => ({ raw: p.raw, fields: p.f, unknown: Object.keys(p.un).filter(k => p.un[k]), file: p.file && { name: p.file.name, removed: p.file.removed, summary: p.file.sum }, canCalc: !!RAW[p.id], noFile: !!p.nofile, tables: p.tables.slice(-12).map(({ title, head, rows, used, skipped, where }) => ({ title, head, rows, used, skipped, where })), finds: p.finds.filter(x => x.on).map(({ text, from }) => ({ text, from })), hyps: p.hyps.map((h, j) => ({ no: j + 1, chosen: !!h.on, title: h.title, why: h.why, method: h.method, yes: h.yes, no_rule: h.no_rule })), tasks: p.tasks.map(({ id, n, team, owner, s, e, doc, st }) => ({ id, n, team, owner, s, e, doc, status: COL[st] })) });
// 팀 비밀번호: 서버가 401 team으로 답하면 한 번 묻고 이 브라우저에 기억한다
const team = () => localStorage.getItem('tassel-team') || '';
async function call(p, task, say, again) {
  const log = task === 'board' ? p.btalk : p.talk, prev = log.filter(m => m[0] < 2), cut = prev.length && prev.at(-1)[0] === 1 && prev.at(-1)[1] === say ? prev.slice(0, -1) : prev;
  let r; try { r = await fetch('/api/consult', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Team-Code': team() }, body: JSON.stringify({ task, step: p.i, today: `${today()} (${'일월화수목금토'[new Date().getDay()]})`, say, talk: cut.slice(-12).map(m => [m[0], m[1].slice(0, 1200)]), data: ctx(p) }) }); } catch (e) { throw 'error'; }
  const o = await r.json().catch(() => ({ code: 'error' })); if (!r.ok) {
    if (o.code !== 'team' || again) throw o.code || 'error';
    const c = prompt('팀 비밀번호를 적어 주세요.'); if (!c) throw 'team';
    localStorage.setItem('tassel-team', encodeURIComponent(c.trim())); return call(p, task, say, 1);
  }
  p.use[0] += o.usage.in; p.use[1] += o.usage.out; return o;
}
// AI의 답을 프로젝트에 반영한다. 값은 제안이고, 사람이 [다음]이나 [넣기]를 눌러야 넘어간다
function take(p, o, board) {
  if (o.reply) (board ? p.btalk : p.talk).push([0, o.reply, o.odd]);
  p[board ? 'bopts' : 'opts'] = o.choices || [];
  if (o.triage) p.intakeSummary = o.triage;
  (o.set || []).forEach(({ k, v, odd }) => { p.f[k] = v.trim(); p.un[k] = 0; p.odd[k] = odd; });
  (o.unknown || []).forEach(k => { if (!(o.set || []).some(x => x.k === k)) { p.un[k] = 1; p.f[k] = ''; } });
  (o.finds || []).forEach(x => { if (!p.finds.some(y => y.text === x.text)) p.finds.push({ ...x, on: x.odd.length ? 0 : 1 }); });
  (o.hyps || []).forEach(({ no, ...h }) => { const old = p.hyps[no - 1]; if (old) Object.assign(old, h); else p.hyps.push({ ...h, on: 0 }); });
  (o.tasks || []).forEach(t => { const old = p.tasks.find(x => x.id === t.id); if (old && ['n', 'team', 'owner', 's', 'e', 'doc'].every(k => old[k] === t[k])) return; p.props = p.props.filter(x => !old || x.of !== old.id); p.props.push({ ...t, id: uid(), of: old ? old.id : '' }); });
}
function count(p, specs) { // 계산은 여기서. 이미 있는 표는 다시 만들지 않는다
  const raw = RAW[p.id]; if (!raw) return 0; let n = 0;
  specs.slice(0, 5).forEach(c => { const t = F.calc(c, raw.headers, raw.rows); if (t && !p.tables.some(x => JSON.stringify([x.head, x.rows, x.where]) === JSON.stringify([t.head, t.rows, t.where]))) { p.tables.push(t); n++; } }); return n;
}
async function run(p, task, say) {
  if (busy[p.id]) return; const board = task === 'board', log = board ? p.btalk : p.talk; busy[p.id] = task; p[board ? 'bopts' : 'opts'] = []; show();
  try {
    if (task === 'analyze') {
      const n = count(p, (await call(p, 'plan', say)).calcs);
      if (p.intake) { busy[p.id] = 'read'; show(); take(p, await call(p, 'intake', say)); }
      else if (!n && !p.tables.length) { log.push([3, '이 자료에서 바로 볼 만한 집계를 고르지 못했어요. 궁금한 것을 채팅에 적어 주세요.']); }
      else { busy[p.id] = 'read'; show(); take(p, await call(p, 'read', say)); }
    } else {
      const o = await call(p, task, say); take(p, o, board);
      if (o.calcs && o.calcs.length) { if (count(p, o.calcs)) { busy[p.id] = 'read'; show(); take(p, await call(p, 'read', say)); } else log.push([0, '물어보신 숫자는 지금 있는 표에 있거나, 이 자료로는 계산할 수 없어요.']); }
    }
  } catch (e) { if (typeof e !== 'string') console.error(e); log.push([3, WHY[e] || WHY.error, 0, [task, say]]); if (e === 'off') AI.on = false; }
  delete busy[p.id]; save(); show();
}
const begin = p => p.i === 0 ? run(p, p.intake ? 'intake' : 'chat', p.raw) : p.i === 3 && RAW[p.id] ? run(p, 'analyze', '[1차 분석 시작]') : p.i === 4 ? run(p, 'hyps', '[가설 제안]') : run(p, 'chat', `[${nm(p.i)} 시작]`);
function go(p) { p.i++; p.talk.push([2, nm(p.i), ST[p.i].goal]); hist = []; ed = ''; save(); show(); $('s' + p.i)?.scrollIntoView(); begin(p); }

/* ---------- 화면 ---------- */
const PAL = { 기획: ['#d3e5ff', '#0761d1'], 디자인: ['#d8ccf1', '#7928ca'], 개발: ['#aaffec', '#50e3c2'], QA: ['#ffefcf', '#f5a623'] }, MORE = [['#f2f2f2', '#8a8a8a'], ['#ebebeb', '#171717']];
const pal = t => { const k = Object.keys(PAL).find(k => t.includes(k)), c = k ? PAL[k] : MORE[[...t].reduce((a, x) => a + x.charCodeAt(), 0) % MORE.length]; return `--ca:${c[0]};--cb:${c[1]}`; };
const hd = (h, s = '', b = '') => `<div class="hd"><div><h1>${h}</h1>${s ? `<p>${s}</p>` : ''}</div>${b ? `<span>${b}</span>` : ''}</div>`;
const oddT = o => o && o.length ? `<span class="odd">자료에 없는 숫자예요. 확인해 주세요: ${esc(o.join(', '))}</span>` : '';
const btn = (t, a, c = 'l', x = '') => `<button class="btn ${c}" data-a="${a}" ${x}>${t}</button>`;
const late = t => t.st < 3 && t.e < today();
const title = p => p.f.name || p.raw.slice(0, 24) + (p.raw.length > 24 ? '…' : '');
const stage = p => p.tasks.length ? `할 일 ${p.tasks.length}개 중 ${p.tasks.filter(t => t.st === 3).length}개 완료` : p.intake ? '업무 파악 중' : `${nm(p.i)}${F.need(p, p.i).length ? '에서 멈춤' : ' 정리됨'}`;
const keyWarn = () => AI.on === false ? `<div class="warnbar"><b>AI 키가 없어 상담이 되지 않아요.</b><br>프로젝트 맨 위 폴더의 <code>.env.local</code> 파일에 <code>NVIDIA_API_KEY=키</code> 또는 <code>AI_GATEWAY_API_KEY=키</code>를 넣고 서버를 다시 켜 주세요. 직접 적기, 파일 요약, 간트와 칸반은 지금도 쓸 수 있어요.</div>` : '';

const field = (p, [k, n]) => { const v = p.f[k], open = ed === k; return open
  ? `<div class="fd" style="padding:10px 0"><label for="e-${k}">${n}</label>${k === 'end' ? `<input class="in" type="date" id="e-${k}" value="${esc(v)}">` : `<textarea class="in" rows="2" id="e-${k}">${esc(v)}</textarea>`}<div class="ad">${btn('저장', 'fsv', 'p', `data-k="${k}"`)}${btn('아직 몰라요', 'fun', 'l', `data-k="${k}"`)}${btn('취소', 'fed', 'l', 'data-k=""')}</div></div>`
  : `<div class="qr"><span class="s">${n}</span><b>${v ? esc(v) : p.un[k] ? '<mark>확인 필요</mark>' : '<span class="s">아직 없어요</span>'}${v ? oddT(p.odd[k]) : ''}</b><button class="lk" data-a="fed" data-k="${k}">${v || p.un[k] ? '고치기' : '직접 적기'}</button></div>`; };
const tbl = t => `<div class="scr"><table class="tb"><thead><tr>${t.head.map((h, j) => `<th class="${j ? 'n' : ''}">${esc(h)}</th>`).join('')}</tr></thead><tbody>${t.rows.map(r => `<tr>${r.map((c, j) => `<td class="${j ? 'n' : ''}">${esc(fmt(c))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const colT = c => c.kind === '날짜' ? `${c.from} ~ ${c.to}` : c.kind === '숫자' ? `${fmt(c.min)} ~ ${fmt(c.max)}, 평균 ${fmt(c.avg)}` : c.kind === '분류' ? c.values.slice(0, 4).map(([v, n]) => `${v} ${fmt(n)}`).join(', ') + (c.distinct > 4 ? ` 외 ${c.distinct - 4}개` : '') : c.kind === '빈 열' ? '값이 없어요' : `서로 다른 값 ${fmt(c.distinct)}개${c.repeated ? `, 겹치는 값 ${fmt(c.repeated)}개` : ''}`;
const fileH = p => p.file ? `<div class="dr"><span class="g"><b>${esc(p.file.name)}</b><span class="s">${fmt(p.file.sum.rows)}행 · 열 ${p.file.sum.cols.length}개${p.file.sum.sameRows ? ` · 똑같은 행 ${fmt(p.file.sum.sameRows)}개` : ''}</span></span><label class="btn l file">바꾸기<input type="file" accept=".csv" data-f></label></div>
 ${p.file.removed.length ? `<p class="odd">개인정보로 보이는 열은 뺐어요: ${esc(p.file.removed.join(', '))}</p>` : ''}${RAW[p.id] ? '' : '<p class="odd">새로 계산하려면 파일을 다시 넣어 주세요. 브라우저에는 요약만 저장돼요.</p>'}
 <details class="card"><summary>열 요약 보기</summary><div class="scr"><table class="tb"><thead><tr><th>열</th><th>종류</th><th>내용</th><th class="n">빈 값</th></tr></thead><tbody>${p.file.sum.cols.map(c => `<tr><th>${esc(c.name)}</th><td>${c.kind}</td><td>${esc(colT(c))}</td><td class="n">${fmt(c.empty)}</td></tr>`).join('')}</tbody></table></div></details><p class="note" style="margin-top:8px">AI에는 이 요약과 집계 표만 보내고, 파일의 행은 보내지 않아요.</p>`
 : p.nofile ? `<div class="dr"><span class="g"><b>자료 없이 진행</b><span class="s">대화로 들은 내용만 정리해요</span></span><label class="btn l file">파일 넣기<input type="file" accept=".csv" data-f></label></div>`
 : `<div class="qn"><p>문제를 확인할 CSV 파일을 넣어 주세요. 5MB까지 되고, 엑셀은 CSV로 저장해서 넣으면 돼요.</p><div class="ad" style="margin:0"><label class="btn p file">파일 고르기<input type="file" accept=".csv" data-f></label>${btn('자료 없이 진행', 'nof')}</div></div>`;
const findH = p => `${p.tables.length ? `<h3>계산한 표</h3>${p.tables.map((t, j) => `<details class="card" ${j >= p.tables.length - 2 ? 'open' : ''}><summary>${esc(t.title)}</summary>${tbl(t)}<p class="note">${fmt(t.used)}건으로 계산${t.where ? ` · 조건 ${esc(t.where)}` : ''}${t.skipped ? ` · 값이 없어 뺀 것 ${fmt(t.skipped)}건` : ''}</p></details>`).join('')}` : ''}
 <h3>확인한 내용</h3><p class="s">맞는 것만 남겨 주세요. 표시한 것만 다음 단계에 써요.</p>${p.finds.map((x, j) => `<div style="display:flex;border-top:1px solid var(--line)"><label class="ck" style="flex:1;padding:8px 0"><input type="checkbox" data-c="finds.${j}" ${x.on ? 'checked' : ''}><span>${esc(x.text)}<span>근거: ${esc(x.from)}</span>${oddT(x.odd)}</span></label><button class="ix" data-a="fdl" data-j="${j}" aria-label="지우기">✕</button></div>`).join('') || (busy[p.id] ? '' : '<p class="s">아직 없어요.</p>')}<div class="ad"><input class="in" id="fadd" aria-label="확인한 내용" placeholder="직접 추가하기">${btn('추가', 'fadd')}</div>`;
const HF = [['method', '확인하는 방법'], ['need', '필요한 자료'], ['yes', '맞다고 볼 기준'], ['no_rule', '아니라고 볼 기준']];
const hypH = p => `<div class="hys" style="margin-top:8px">${p.hyps.map((h, j) => `<div class="hy ${h.on ? 'on' : ''}"><label><input type="checkbox" data-c="hyps.${j}" ${h.on ? 'checked' : ''}><span style="flex:1"><small>가설 ${j + 1}</small><b>${esc(h.title)}</b><span class="cl">${esc(h.why)}</span>${oddT(h.odd)}</span></label><details class="mo" ${h.open ? 'open' : ''} data-h="${j}"><summary><span class="a">자세히 보고 고치기</span><span class="b">접기</span></summary><div class="md"><p>${esc(h.why)}</p>${h.detail ? `<p style="margin-top:8px">${esc(h.detail)}</p>` : ''}<div class="fm" style="margin-top:14px">${HF.map(([k, n]) => `<div class="fd"><label for="h${j}${k}">${n}</label><textarea class="in" rows="2" id="h${j}${k}" data-hk="${j}.${k}">${esc(h[k])}</textarea></div>`).join('')}</div>${btn('이 가설 빼기', 'hdl', 'l', `data-j="${j}" style="margin-top:12px"`)}</div></details></div>`).join('')}</div><div class="ad"><input class="in" id="hadd" aria-label="새 가설" placeholder="직접 가설 추가하기">${btn('추가', 'hadd')}</div>`;
const todo = p => { const l = F.unsure(p); return l.length ? `<span class="odd">시작하기 전까지 채울 것: ${l.join(', ')}</span>` : ''; };
const gate = p => { const l = F.STEPS.slice(0, p.i + 1).map((_, j) => [j, F.need(p, j)]).find(x => x[1].length), last = p.i === ST.length - 1; return `<p>${l ? `<b>남은 것${l[0] === p.i ? '' : ' · ' + nm(l[0])}</b><br>${l[1].join(', ')}` : last ? '1~4단계를 정리했어요. 이제 할 일을 나눠 일정으로 만들 수 있어요.' : '이 단계를 마쳤어요. 맞는지 보고 넘어가 주세요.'}${todo(p)}</p>${last ? btn('할 일과 일정 만들기', 'plan', 'p', l || busy[p.id] ? 'disabled' : '') : btn('다음: ' + nm(p.i + 1), 'next', 'p', l || busy[p.id] ? 'disabled' : '')}`; };
const intake = p => {
  const a = p.intakeSummary;
  const label = a && { checking: '상황 확인 필요', urgent: '즉시 공유 제안', investigate: '자료 확인 제안', proceed: '다음 단계 제안' }[a.level];
  return hd('업무 파악', esc(title(p)), btn('저장하고 나가기', 'home')) + keyWarn() +
    (a ? `<div aria-live="polite"><div class="say ${a.level === 'urgent' ? 'w' : ''}"><p><b>지금 할 일 · ${esc(label)}</b><br>${esc(a.next)}${oddT(a.odd)}</p></div>
    <div class="card"><h2>지금까지 파악한 내용</h2><p>${esc(a.known)}</p><h3>아직 확인할 것</h3><p>${esc(a.unknown)}</p><h3>업무 영향</h3><p>${esc(a.impact)}</p></div>
    ${a.contacts.length ? `<div class="card"><h2>누구에게 무엇을 물어볼까요?</h2>${a.contacts.map(x => `<h3>${esc(x.who)}</h3><p>${esc(x.message)}</p>`).join('')}</div>` : ''}</div>` :
      `<div class="say" role="status"><p>${busy[p.id] ? '어떤 것부터 확인할지 살펴보고 있어요.' : '오른쪽 대화에서 확인할 내용을 이어가세요.'}</p></div>`) +
    `<div class="card"><h2>자료로 확인하기</h2>
    ${p.file ? `<p>${esc(p.file.name)} · ${fmt(p.file.sum.rows)}행</p>` : '<p>확인할 자료가 있으면 CSV 파일을 넣어 주세요.</p>'}
    <div class="ad"><label class="btn l file">${p.file ? 'CSV 바꾸기' : 'CSV 넣기'}<input type="file" aria-label="분석할 CSV" accept=".csv" data-f ${busy[p.id] ? 'disabled' : ''}></label></div>
    ${p.tables.map(t => `<h3>${esc(t.title)}</h3>${tbl(t)}<p class="note">${fmt(t.used)}건으로 계산</p>`).join('')}</div>
    <div class="ad">${btn('프로젝트 설정 열기', 'finishIntake', 'l', busy[p.id] ? 'disabled' : '')}</div>`;
};
const setup = p => p.intake ? intake(p) : hd('새 프로젝트 설정', esc(title(p)), '<button class="lk" data-a="home">저장하고 나가기</button>') + keyWarn() + ST.slice(0, p.i + 1).map((s, j) => { const m = F.need(p, j).length, now = j === p.i; return `<section id="s${j}" class="${now ? 'now' : ''}"><div class="sh"><span class="no">${j || '·'}</span><h2>${nm(j)}</h2><span class="tag ${m ? 'w' : ''}">${m ? `${m}개 남음` : now ? '확인해 주세요' : '정리됨'}</span></div><p class="goal">${s.goal}</p>${j === 0 ? `<div class="qr"><span class="s">받은 일</span><b style="white-space:pre-wrap">${esc(p.raw)}</b></div>` : ''}${s.f.map(x => field(p, x)).join('')}${j === 2 ? fileH(p) : j === 3 ? findH(p) : j === 4 ? hypH(p) : ''}${now ? `<div class="gate" id="gate">${gate(p)}</div>` : ''}</section>`; }).join('');

/* 문서로 보기 */
const docMd = p => { const v = k => p.f[k] || (p.un[k] ? '확인 필요' : '아직 없음'), on = p.hyps.filter(h => h.on), l = [`# ${title(p)}`, '', `작성일 ${today()}`, '', '## 기본 정보', '', `- 받은 일: ${p.raw}`, ...ST[0].f.map(x => `- ${x[1]}: ${v(x[0])}`), '', '## 문제', '', ...ST[1].f.map(x => `- ${x[1]}: ${v(x[0])}`), '', '## 자료', '', ...ST[2].f.map(x => `- ${x[1]}: ${v(x[0])}`), `- 파일: ${p.file ? `${p.file.name} (${fmt(p.file.sum.rows)}행)` : '없음'}`, '', '## 확인한 내용', '', ...p.finds.filter(x => x.on).map(x => `- ${x.text} (근거: ${x.from})`), ''];
  p.tables.forEach(t => l.push(`### ${t.title}`, '', `| ${t.head.join(' | ')} |`, `|${' --- |'.repeat(t.head.length)}`, ...t.rows.map(r => `| ${r.map(fmt).join(' | ')} |`), ''));
  l.push('## 확인할 가설', ''); on.forEach((h, j) => l.push(`### ${j + 1}. ${h.title}`, '', h.why, '', ...HF.map(([k, n]) => `- ${n}: ${h[k] || '확인 필요'}`), ''));
  if (p.tasks.length) l.push('## 할 일', '', '| 할 일 | 팀 | 담당자 | 기간 | 넘길 것 | 상태 |', '| --- | --- | --- | --- | --- | --- |', ...p.tasks.map(t => `| ${t.n} | ${t.team} | ${t.owner || '미정'} | ${t.s} ~ ${t.e} | ${t.doc || '-'} | ${COL[t.st]} |`)); return l.join('\n'); };
const sum = p => hd('정리한 내용', esc(title(p)), btn('내려받기', 'dl', 'p')) + ST.slice(0, 3).map((s, j) => `<h3>${s.n}</h3><table class="tb kv"><tbody>${j ? '' : `<tr><th>받은 일</th><td>${esc(p.raw)}</td></tr>`}${s.f.map(([k, n]) => `<tr><th>${n}</th><td>${p.f[k] ? esc(p.f[k]) : '<mark>확인 필요</mark>'}</td></tr>`).join('')}</tbody></table>`).join('') + `<h3>확인한 내용</h3><ul class="ls">${p.finds.filter(x => x.on).map(x => `<li><span class="g">${esc(x.text)}<span class="s" style="display:block">근거: ${esc(x.from)}</span></span></li>`).join('') || '<li class="s">아직 없어요</li>'}</ul>${p.tables.map(t => `<details class="card"><summary>${esc(t.title)}</summary>${tbl(t)}</details>`).join('')}<h3>확인할 가설</h3>${p.hyps.filter(h => h.on).map(h => `<div class="card"><b>${esc(h.title)}</b><p class="s">${esc(h.why)}</p><table class="tb kv" style="margin-top:8px"><tbody>${HF.map(([k, n]) => `<tr><th>${n}</th><td>${esc(h[k]) || '<mark>확인 필요</mark>'}</td></tr>`).join('')}</tbody></table></div>`).join('') || '<p class="s">아직 고르지 않았어요</p>'}<h3>결정·변경 이력</h3><table class="tb"><tbody>${p.log.map(([d, t]) => `<tr><td style="width:90px">${md(d)}</td><td>${esc(t)}</td></tr>`).join('') || '<tr><td class="s">아직 없어요</td></tr>'}</tbody></table><p class="note" style="margin-top:20px">이 프로젝트에 쓴 AI: 입력 ${fmt(p.use[0])} · 출력 ${fmt(p.use[1])} 토큰</p>`;

/* 간트 · 칸반 */
const DPX = { w: 22, m: 6, q: 2.4 }, monday = n => n - (n + 3) % 7;
const teams = p => [...new Set([...p.tasks, ...p.props.filter(x => !x.of)].map(t => t.team || '팀 미정'))];
const diff = (a, b) => { const d = dn(b.s) - dn(a.s) || dn(b.e) - dn(a.e), n = Math.abs(d); return !d ? '내용 바꿈' : (n % 7 ? n + '일' : n / 7 + '주') + (d > 0 ? ' 뒤' : ' 앞'); };
const ghead = p => { const c = [0, 1, 2, 3].map(k => p.tasks.filter(t => t.st === k).length), l = p.tasks.filter(late).length; return hd(S.v === 'gantt' ? '간트 · 일정' : '칸반 보드', `${esc(title(p))} · 할 일 ${c[0]} · 진행 ${c[1]} · 검토 ${c[2]} · 완료 ${c[3]}${l ? ` · 늦은 일 ${l}` : ''}`, p.talkOpen ? '' : btn('태슬에게 묻기', 'talk')) + keyWarn() + `<div class="tabs" role="tablist"><button role="tab" aria-selected="${S.v === 'gantt'}" class="${S.v === 'gantt' ? 'on' : ''}" data-a="v" data-v="gantt">간트 · 일정</button><button role="tab" aria-selected="${S.v === 'kanban'}" class="${S.v === 'kanban' ? 'on' : ''}" data-a="v" data-v="kanban">칸반 보드</button></div>${p.props.length ? `<div class="say"><p><b>AI가 제안한 할 일과 일정이 ${p.props.length}개 있어요.</b><br>점선으로 표시했어요. 걸리는 날은 짐작이니 담당자와 확인해 주세요.</p>${btn('모두 넣기', 'pall', 'p')}${btn('모두 빼기', 'pnone')}</div>` : ''}${F.unsure(p).length ? `<div class="say w"><p><b>아직 모르는 필수 항목이 있어요.</b>${todo(p)}</p>${btn('채우러 가기', 'fill')}</div>` : ''}`; };
const empty = p => `<div class="emp"><b>아직 할 일이 없어요</b><p>상담한 내용으로 태슬이 나눠 드리거나, 아래에서 직접 추가할 수 있어요.</p>${btn('상담 내용으로 할 일 나누기', 'split', 'p', busy[p.id] || AI.on === false ? 'disabled' : '')}</div>`;
const addT = p => `<div class="ad"><input class="in" id="tadd" aria-label="새 할 일" placeholder="새 할 일 이름">${btn('할 일 추가', 'tadd')}</div>`;
function range(p) { const l = [...p.tasks, ...p.props], a = l.length ? Math.min(dn(today()), ...l.map(t => dn(t.s))) : dn(today()), b = Math.max(a + 41, ...l.map(t => dn(t.e) + 28)); const r = [monday(a), b + 1]; const w = Math.max(DPX[gz], ((Math.max(500, $('doc').clientWidth - 320)) / (r[1] - r[0]))); return [...r, gz === 'w' ? DPX.w : w]; }
function gantt(p) {
  if (!p.tasks.length && !p.props.length) return ghead(p) + empty(p) + addT(p);
  const [A, B, px] = range(p), W = (B - A) * px, x = s => (dn(s) - A) * px, wd = (s, e) => Math.max(8, (dn(e) - dn(s) + 1) * px - 2), T = teams(p), allOpen = T.every(t => !fold[t]);
  let tk = ''; for (let d = A; d < B;) { const u = new Date(d * 864e5), y = u.getUTCFullYear(), m = u.getUTCMonth(), n = gz === 'w' ? d + 7 : Date.UTC(y, gz === 'q' ? m - m % 3 + 3 : m + 1, 1) / 864e5, lab = gz === 'w' ? md(ds(d)) : (d === A || !m ? String(y).slice(2) + '년 ' : '') + (gz === 'q' ? Math.floor(m / 3) + 1 + '분기' : m + 1 + '월'); tk += `<span class="tk" style="left:${(d - A) * px}px;width:${(Math.min(n, B) - d) * px}px;overflow:hidden">${(Math.min(n, B) - d) * px > 34 ? lab : ''}</span>`; d = n; }
  const lines = tk.replace(/>[^<]+</g, '><');
  const bar = t => { const pr = p.props.find(q => q.of === t.id), l = late(t), b = t.b && t.b[1] !== t.e ? dn(t.e) - dn(t.b[1]) : 0, w = wd(t.s, t.e), end = x(t.s) + w + 6, lb = t.st === 3 ? '완료' : `${COL[t.st]} ${t.pr}%`, inside = w > 78, tags = [inside ? '' : `<span class="gx" style="position:static">${lb}</span>`, l ? `<span class="gx w" style="position:static">마감 ${dn(today()) - dn(t.e)}일 지남</span>` : b ? `<span class="gx ${b > 0 ? 'w' : 'a'}" style="position:static">${b > 0 ? '+' : ''}${b}일 ${b > 0 ? '늦춤' : '당김'}</span>` : ''].join('');
    return `<div class="gr ${sel === t.id ? 'sel' : ''}"><button class="gn" data-a="sel" data-i="${t.id}"><span>${esc(t.n)} <span class="s">${esc(t.owner || '담당 미정')}</span></span></button><div class="gl" style="width:${W}px">${lines}<div class="br ${pr ? 'gh' : ''}" data-i="${t.id}" title="${md(t.s)} ~ ${md(t.e)}" style="left:${x(t.s)}px;width:${w}px"><i data-e="s"></i>${inside ? lb : ''}<i data-e="e"></i></div>${pr ? `<div class="br pp" data-a="sel" data-i="${pr.id}" style="left:${x(pr.s)}px;width:${wd(pr.s, pr.e)}px"></div><span class="gx a" style="left:${x(pr.s) + wd(pr.s, pr.e) + 6}px">AI 제안 · ${diff(t, pr)}</span>` : `<span style="position:absolute;top:10px;left:${end}px;display:flex;gap:4px">${tags}</span>`}</div></div>`; };
  const prop = q => `<div class="gr ${sel === q.id ? 'sel' : ''}"><button class="gn" data-a="sel" data-i="${q.id}"><span>${esc(q.n)} <span class="s">제안</span></span></button><div class="gl" style="width:${W}px">${lines}<div class="br pp" data-a="sel" data-i="${q.id}" title="${md(q.s)} ~ ${md(q.e)}" style="left:${x(q.s)}px;width:${wd(q.s, q.e)}px"></div><span class="gx a" style="left:${x(q.s) + wd(q.s, q.e) + 6}px">AI 제안</span></div></div>`;
  const by = (a, b) => a.s < b.s ? -1 : a.s > b.s ? 1 : 0;
  return ghead(p) + `<div class="gb"><span class="s">${md(ds(A))} ~ ${md([...p.tasks, ...p.props].map(t => t.e).sort().at(-1))} · 팀 ${T.length}개 · 할 일 ${p.tasks.length}개${p.f.end ? ` · 끝내야 하는 날 ${md(p.f.end)}` : ''}</span>${btn(allOpen ? '모두 접기' : '모두 펼치기', 'foldall')}<div class="seg" role="group" aria-label="보기">${[['w', '주'], ['m', '월'], ['q', '분기']].map(([k, n]) => `<button class="${gz === k ? 'on' : ''}" aria-pressed="${gz === k}" data-a="gz" data-v="${k}">${n}</button>`).join('')}</div>${btn('오늘로', 'today')}</div>
  <div class="gt0" id="gt"><div class="gi" style="width:calc(var(--gw) + ${W}px)"><div class="gr"><span class="gn">팀 · 할 일 · 담당</span><div class="gl" style="width:${W}px">${tk}</div></div>${T.map(n => { const l = p.tasks.filter(t => (t.team || '팀 미정') === n).sort(by), q = p.props.filter(t => !t.of && (t.team || '팀 미정') === n).sort(by), a = [...l, ...q], s = a.map(t => t.s).sort()[0], e = a.map(t => t.e).sort().at(-1); return `<div style="${pal(n)}"><div class="gr grp"><button class="gn" data-a="fold" data-v="${esc(n)}" aria-expanded="${!fold[n]}"><span aria-hidden="true">${fold[n] ? '▸' : '▾'}</span><span class="tc">${esc(n)}</span><span class="s">${a.length}개</span></button><div class="gl" style="width:${W}px">${lines}<span class="sm" style="left:${x(s)}px;width:${wd(s, e)}px"></span></div></div>${fold[n] ? '' : l.map(bar).join('') + q.map(prop).join('')}</div>`; }).join('')}<span class="td" style="left:calc(var(--gw) + ${x(today()) + px / 2}px)" title="오늘"></span></div></div><p class="note" style="margin:8px 0 0">세로선은 오늘이에요. 막대를 끌면 날짜가 옮겨지고, 양 끝을 끌면 시작일과 마감일이 바뀌어요.</p>${addT(p)}${detail(p)}`;
}
function detail(p) {
  const q = p.props.find(t => t.id === sel), t = p.tasks.find(t => t.id === sel); if (q) return `<div class="card" id="dt"><h2>AI 제안: ${esc(q.n)}</h2><p>${md(q.s)} ~ ${md(q.e)} · ${esc(q.team)}${q.doc ? ` · 넘길 것 ${esc(q.doc)}` : ''}</p><p class="s">${esc(q.why)}</p><div class="ad">${btn('넣기', 'pok', 'p', `data-i="${q.id}"`)}${btn('빼기', 'pno', 'l', `data-i="${q.id}"`)}</div></div>`;
  if (!t) return ''; const o = p.tasks.filter(x => x !== t), pv = o.filter(x => x.e < t.s).sort((a, b) => a.e < b.e ? 1 : -1)[0], nx = o.filter(x => x.s > t.e).sort((a, b) => a.s < b.s ? -1 : 1)[0], c = (x, l) => x ? `<button data-a="sel" data-i="${x.id}"><span>${l}</span><b>${esc(x.n)}</b><span>${esc(x.owner || x.team)} · ${md(x.s)}~${md(x.e)}</span></button>` : `<div><span>${l}</span>없음</div>`, I = (k, n, ty = 'text') => `<div class="fd"><label for="t-${k}">${n}</label><input class="in" type="${ty}" id="t-${k}" data-tk="${k}" value="${esc(t[k])}" ${ty === 'number' ? 'min="0" max="100"' : ''}></div>`;
  return `<div class="card" id="dt"><div class="flow">${c(pv, '앞 할 일')}<div class="me"><span>고른 할 일</span><b>${esc(t.n)}</b><span>${esc(t.owner || '담당 미정')} · ${md(t.s)}~${md(t.e)}</span></div>${c(nx, '다음 할 일')}</div><div class="g4">${I('n', '할 일')}${I('team', '팀')}${I('owner', '담당자')}${I('doc', '끝나면 넘길 것')}${I('s', '시작일', 'date')}${I('e', '마감일', 'date')}<div class="fd"><label for="t-st">상태</label><select class="in" id="t-st" data-tk="st">${COL.map((x, j) => `<option value="${j}" ${t.st === j ? 'selected' : ''}>${x}</option>`).join('')}</select></div>${I('pr', '진행률(%)', 'number')}</div><div class="ad">${btn('할 일 삭제', 'tdel', 'l', `data-i="${t.id}"`)}${btn('닫기', 'sel', 'l', 'data-i=""')}</div></div>`;
}
const kanban = p => ghead(p) + (p.tasks.length ? `<div class="kb">${COL.map((c, k) => { const l = p.tasks.filter(t => t.st === k).sort((a, b) => a.e < b.e ? -1 : 1); return `<div data-col="${k}"><h3>${c} ${l.length}</h3><ul>${l.map(t => `<li draggable="true" data-i="${t.id}" style="${pal(t.team)}"><button class="lk" data-a="sel" data-i="${t.id}" style="padding:0;color:inherit">${esc(t.n)}</button><p>${esc(t.team)} · ${esc(t.owner || '담당 미정')} · ${md(t.e)}까지</p>${late(t) ? '<span class="tag w">늦음</span>' : ''}<div><button class="ix" data-a="mv" data-i="${t.id}" data-d="-1" ${k ? '' : 'disabled'} aria-label="${esc(t.n)} 이전 상태로">◀</button><button class="ix" data-a="mv" data-i="${t.id}" data-d="1" ${k < 3 ? '' : 'disabled'} aria-label="${esc(t.n)} 다음 상태로">▶</button></div></li>`).join('')}</ul></div>`; }).join('')}</div>` : empty(p)) + addT(p) + detail(p);

/* 대시보드 */
const prow = p => `<div style="display:flex;align-items:center"><button class="rw" data-a="open" data-i="${p.id}"><span class="g"><b>${esc(title(p))}</b><span>${stage(p)}${p.f.end ? ` · ${md(p.f.end)}까지` : ''}</span></span><span class="tag ${p.tasks.length ? '' : 'w'}">${p.tasks.length ? '진행 중' : '설정 중'}</span></button><button class="ix" data-a="del" data-i="${p.id}" aria-label="${esc(title(p))} 삭제">✕</button></div>`;
const home = () => { const t = S.ps.flatMap(p => p.tasks.filter(t => t.st < 3).map(t => [p, t])).sort((a, b) => a[1].e < b[1].e ? -1 : 1), near = t.filter(([, x]) => dn(x.e) - dn(today()) <= 3), wk = S.ps.flatMap(p => p.log.filter(l => l[0] >= ds(dn(today()) - 6)).map(l => [...l, p])).sort((a, b) => a[0] < b[0] ? 1 : -1);
  return hd('대시보드', `${md(today())} · 진행 중인 프로젝트와 할 일이에요.`, btn('새 프로젝트', 'new', 'p')) + keyWarn() + `<ul class="nums"><li><span>프로젝트</span><strong>${S.ps.length}</strong></li><li><span>남은 할 일</span><strong>${t.length}</strong></li><li><span>3일 안에 마감이거나 지난 일</span><strong>${near.length}</strong></li><li><span>최근 7일 결정과 변경</span><strong>${wk.length}</strong></li></ul>` + (S.ps.length ? `<div class="col"><div><div class="sec"><h2>마감이 가까운 할 일</h2></div>${t.slice(0, 6).map(([p, x]) => `<button class="rw" data-a="task" data-i="${x.id}" data-p="${p.id}"><span class="g"><b>${esc(x.n)}</b><span>${esc(title(p))} · ${esc(x.owner || '담당 미정')}</span></span><time>${late(x) ? '<span class="tag w">늦음</span> ' : ''}${md(x.e)}</time></button>`).join('') || '<p class="s">아직 할 일이 없어요. 프로젝트를 설정하면 여기에 모여요.</p>'}</div><div><div class="sec"><h2>프로젝트</h2></div>${[...S.ps].reverse().map(prow).join('')}</div></div>${wk.length ? `<div class="sec" style="margin-top:22px"><h2>최근 결정과 변경</h2></div><table class="tb"><tbody>${wk.slice(0, 6).map(([d, x, p]) => `<tr><td style="width:80px">${md(d)}</td><td>${esc(x)}</td><td class="s">${esc(title(p))}</td></tr>`).join('')}</tbody></table>` : ''}` : `<div class="emp"><b>아직 프로젝트가 없어요</b><p>받은 일을 적으면 태슬이 물어보면서 정리해요.</p>${btn('새 프로젝트', 'new', 'p')}</div>`) + `<p class="note" style="margin-top:24px">프로젝트는 이 브라우저에만 저장돼요. 다른 기기에서는 보이지 않아요.</p>`; };

function side() {
  const p = P(), me = (v, n) => `<li><button class="st ${S.v === v ? 'now' : ''}" ${S.v === v ? 'aria-current="page"' : ''} data-a="v" data-v="${v}"><span>${n}</span></button></li>`;
  $('lnb').innerHTML = `<button class="logo" data-a="home" aria-label="대시보드로"><svg width="34" height="34"><use href="#ic"/></svg>태슬</button>` + (S.v === 'home' ? `<ol><li><button class="st now" aria-current="page" data-a="home"><span>대시보드</span></button></li></ol>`
    : S.v === 'setup' && p.intake ? '<ol><li><button class="st" data-a="home"><span>← 대시보드</span></button></li><li><span class="st now" aria-current="page">업무 파악</span></li></ol>'
    : S.v === 'setup' ? `<ol>${ST.map((s, j) => { const m = j < p.i && F.need(p, j).length, c = j === p.i ? 'now' : m ? 'bad' : j < p.i ? 'done' : ''; return `<li><button class="st ${c}" data-a="to" data-j="${j}" ${j > p.i ? 'disabled' : ''} aria-label="${nm(j)}"><i>${m ? '!' : j < p.i ? '✓' : j || '·'}</i><span>${s.n}</span></button></li>`; }).join('')}${F.LATER.map((n, j) => `<li><button class="st" disabled aria-label="${j + 5}단계 ${n}, 준비 중"><i>${j + 5}</i><span>${n} · 준비 중</span></button></li>`).join('')}</ol><p class="gt">관리</p><ol>${me('gantt', '간트 · 일정')}${me('kanban', '칸반 보드')}</ol>`
    : `<ol><li><button class="st" data-a="home"><span>← 대시보드</span></button></li></ol><p class="pn" style="margin-top:12px">${esc(title(p))}</p><p class="gt">관리</p><ol>${me('gantt', '간트 · 일정')}${me('kanban', '칸반 보드')}${me('sum', '정리한 내용')}</ol><p class="gt">설정</p><ol>${me('setup', '상담 이어가기')}</ol>`);
}
const WAIT = { intake: '답변을 바탕으로 다음 행동을 정리하고 있어요', chat: '생각하고 있어요', analyze: '어떤 숫자를 볼지 고르고 있어요', read: '계산한 표를 읽고 있어요', hyps: '가설을 정리하고 있어요', board: '일정을 살펴보고 있어요' };
function chat(p) {
  const set = S.v === 'setup', l = set ? p.talk : p.btalk, w = busy[p.id], mine = w && (w === 'board') === !set, lu = l.map(m => m[0]).lastIndexOf(1), lg = l.map(m => m[0]).lastIndexOf(2);
  $('hb').textContent = set ? '되돌리기' : '닫기'; $('hb').disabled = set && (!hist.length || !!w);
  $('log').innerHTML = (l.length ? '' : '<p>일정에 대해 말씀해 주세요. 예: 개발을 일주일 미뤄 줘</p>') + l.map((m, j) => `<p class="${['', 'u', 'g', 'e'][m[0]]} ${j < lu && j !== lg ? 'old' : ''}">${m[0] === 2 ? `<b><i>${esc(m[1][0])}</i>${esc(m[1].slice(4))}</b>${esc(m[2])}` : esc(m[1])}${m[0] ? '' : oddT(m[2])}</p>`).join('') + (mine ? `<p class="wait">${WAIT[w]}</p>` : '');
  const er = l.at(-1), op = w ? [] : p[set ? 'opts' : 'bopts'];
  const deadline = !w && set && er?.[0] === 0 && F.asksDeadline(er[1]);
  const example = deadline ? '예: ' + md(F.deadlineAfter(today(), 'week')) + '까지, 다음 주 금요일' : '';
  $('ch').innerHTML = !w && er && er[0] === 3 && er[3] ? btn('다시 시도', 'retry', 'p')
    : deadline ? [['week', '일주일 뒤'], ['month', '한 달 뒤']].map(([period, text]) => btn(text, 'deadline', 'l', `data-period="${period}"`)).join('') + `<p class="note">${esc(example)}</p>`
    : op.map((c, j) => btn(esc(c), 'say', '', `data-j="${j}"`)).join('');
  $('t').disabled = !!w; $('t').placeholder = w ? '답을 기다리고 있어요' : deadline ? example : set && p.intake ? '확인한 내용이나 아직 모르는 점 적기' : '태슬에게 말하기'; $('log').scrollTop = 1e6;
}
const VIEW = { home, setup, gantt, kanban, sum };
function show() {
  const st = S.v === 'new', p = P(); $('start').hidden = !st; $('app').hidden = st; if (st) return; if (!p && S.v !== 'home') S.v = 'home';
  const tk = S.v === 'setup' || (['gantt', 'kanban'].includes(S.v) && p.talkOpen); $('app').className = (tk ? 'talk ' : '') + (S.v === 'setup' ? 'setup' : ''); $('chat').hidden = !tk; $('doc').style.setProperty('--gw', '230px'); side();
  const y = $('doc').scrollTop, gx = $('gt')?.scrollLeft; $('doc').innerHTML = (saveBad ? '<div class="warnbar">브라우저 저장 공간이 부족해서 저장하지 못했어요. [정리한 내용]에서 내려받아 두세요.</div>' : '') + VIEW[S.v](p); $('doc').scrollTop = y; if ($('gt') && gx !== undefined) $('gt').scrollLeft = gx; if (tk) chat(p);
}
const commit = () => { save(); show(); };

/* ---------- 누르기 ---------- */
const T0 = (p, n) => ({ id: uid(), n, team: (p.f.teams || '').split(',')[0].trim() || '팀 미정', owner: '', s: today(), e: ds(dn(today()) + 2), doc: '', st: 0, pr: 0 });
function accept(p, q) { const t = p.tasks.find(x => x.id === q.of), v = { n: q.n, team: q.team, owner: q.owner, s: q.s, e: q.e, doc: q.doc }; if (t) { note(p, `AI 제안 반영: '${q.n}' ${md(t.s)}~${md(t.e)} → ${md(q.s)}~${md(q.e)}`); moved(t, () => Object.assign(t, v)); } else { p.tasks.push({ id: q.id, ...v, st: 0, pr: 0 }); note(p, `할 일 추가(AI 제안): ${q.n}`); } p.props = p.props.filter(x => x !== q); }
const moved = (t, fn) => { const b = t.b || [t.s, t.e]; fn(); t.b = b; }; // b = 처음 정한 날짜
const status = (p, t, k) => { k = Math.max(0, Math.min(3, k)); if (k === t.st) return; note(p, `'${t.n}' ${COL[t.st]} → ${COL[k]}`); t.st = k; if (k === 3) t.pr = 100; else if (t.pr === 100) t.pr = 90; };
const val = i => $(i)?.value.trim() || '';
const A = {
  home() { S.v = 'home'; }, new() { S.v = 'new'; setTimeout(() => $('ht').focus()); }, v(d) { S.v = d.v; sel = ''; },
  deadline(d, p) { send(p, `${F.deadlineAfter(today(), d.period)}까지예요.`); return 1; },
  finishIntake(d, p) { snap(); p.intake = false; save(); begin(p); return 1; },
  open(d) { S.cur = d.i; hist = []; sel = ''; S.v = P().tasks.length ? 'gantt' : 'setup'; }, task(d) { S.cur = d.p; S.v = 'gantt'; sel = d.i; },
  del(d) { const p = S.ps.find(x => x.id === d.i); if (confirm(`'${title(p)}' 프로젝트를 지울까요? 되돌릴 수 없어요.`)) { S.ps = S.ps.filter(x => x !== p); delete RAW[p.id]; } },
  to(d) { $('s' + d.j)?.scrollIntoView(); return 1; }, next(d, p) { go(p); return 1; },
  fed(d) { ed = d.k; setTimeout(() => $('e-' + d.k)?.focus()); }, fsv(d, p) { snap(); p.f[d.k] = val('e-' + d.k); p.un[d.k] = 0; p.odd[d.k] = []; ed = ''; }, fun(d, p) { snap(); p.f[d.k] = ''; p.un[d.k] = 1; ed = ''; },
  nof(d, p) { p.nofile = 1; save(); run(p, 'chat', '[자료 없이 진행을 누름]'); return 1; },
  fadd(d, p) { const v = val('fadd'); if (v) { snap(); p.finds.push({ text: v, from: '직접 적음', odd: [], on: 1 }); } }, fdl(d, p) { snap(); p.finds.splice(d.j, 1); },
  hadd(d, p) { const v = val('hadd'); if (v) { snap(); p.hyps.push({ title: v, why: '직접 추가한 가설이에요.', detail: '', method: '', need: '', yes: '', no_rule: '', odd: [], on: 1, open: 1 }); } }, hdl(d, p) { snap(); p.hyps.splice(d.j, 1); },
  say(d, p) { const b = S.v !== 'setup'; send(p, p[b ? 'bopts' : 'opts'][d.j]); return 1; }, retry(d, p) { const l = S.v === 'setup' ? p.talk : p.btalk, r = l.pop()[3]; run(p, ...r); return 1; },
  plan(d, p) { S.v = 'gantt'; p.talkOpen = 1; if (!p.tasks.length && !p.props.length) { save(); run(p, 'board', '[할 일 나누기]'); return 1; } }, split(d, p) { p.talkOpen = 1; run(p, 'board', '[할 일 나누기]'); return 1; },
  fill() { S.v = 'setup'; setTimeout(() => document.querySelector('.qr mark')?.closest('.qr').scrollIntoView({ block: 'center' })); },
  talk(d, p) { p.talkOpen = 1; setTimeout(() => $('t').focus()); },
  gz(d) { gz = d.v; }, fold(d) { fold[d.v] = !fold[d.v]; }, foldall(d, p) { const t = teams(p), o = t.every(x => !fold[x]); t.forEach(x => { fold[x] = o; }); }, today() { const g = $('gt'); if (g) g.scrollLeft = g.querySelector('.td').offsetLeft - 260; return 1; },
  sel(d) { sel = d.i; setTimeout(() => $('dt')?.scrollIntoView({ block: 'nearest' })); },
  pok(d, p) { accept(p, p.props.find(x => x.id === d.i)); sel = ''; }, pno(d, p) { p.props = p.props.filter(x => x.id !== d.i); sel = ''; }, pall(d, p) { [...p.props].forEach(q => accept(p, q)); sel = ''; }, pnone(d, p) { p.props = []; sel = ''; },
  tadd(d, p) { const v = val('tadd'); if (v) { const t = T0(p, v); p.tasks.push(t); sel = t.id; fold[t.team] = false; note(p, `할 일 추가: ${v}`); } }, tdel(d, p) { const t = p.tasks.find(x => x.id === d.i); if (confirm(`'${t.n}' 할 일을 지울까요?`)) { p.tasks = p.tasks.filter(x => x !== t); p.props = p.props.filter(x => x.of !== t.id); note(p, `할 일 삭제: ${t.n}`); sel = ''; } },
  mv(d, p) { const t = p.tasks.find(x => x.id === d.i); status(p, t, t.st + +d.d); },
  dl(d, p) { const u = URL.createObjectURL(new Blob([docMd(p)], { type: 'text/markdown' })), e = document.createElement('a'); e.href = u; e.download = title(p).replace(/[\\/:*?"<>|]/g, ' ') + '.md'; e.click(); setTimeout(() => URL.revokeObjectURL(u), 1e3); return 1; },
};
function send(p, x) { if (busy[p.id]) return; const b = S.v !== 'setup'; if (!b) snap(); (b ? p.btalk : p.talk).push([1, x]); save(); run(p, b ? 'board' : p.intake ? 'intake' : 'chat', x); }
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const v = S.v; if (!A[b.dataset.a](b.dataset, P())) { commit(); if (S.v !== v) { $('doc').scrollTop = 0; if (S.v === 'setup') $('s' + P().i)?.scrollIntoView(); } } });
$('hf').onsubmit = e => { e.preventDefault(); const x = val('ht'); if (!x) return; const p = newP(x); S.ps.push(p); S.cur = p.id; S.v = 'setup'; hist = []; $('ht').value = ''; save(); begin(p); };
$('f').onsubmit = e => { e.preventDefault(); const x = val('t'); if (x && !busy[P().id]) { $('t').value = ''; send(P(), x); } };
$('hb').onclick = () => { if (S.v !== 'setup') { P().talkOpen = 0; return commit(); } const h = hist.pop(); if (h) { S.ps[S.ps.findIndex(p => p.id === h[0])] = JSON.parse(h[1]); commit(); } };
document.addEventListener('change', async e => {
  const d = e.target, p = P();
  if (d.dataset.f !== undefined && d.files[0]) {
    const f = d.files[0], r = f.size > L.MAX_BYTES ? { code: 'size' } : L.checkFile(f.name, f.size, await f.arrayBuffer());
    if (r.code) { p.talk.push([3, { ext: 'CSV 파일만 넣을 수 있어요. 엑셀에서 [다른 이름으로 저장] → CSV를 골라 주세요.', size: '5MB보다 큰 파일이에요. 기간을 나눠서 넣어 주세요.', enc: '글자를 읽을 수 없어요. CSV UTF-8로 다시 저장해 주세요.', cols: '열이 2개 이상 있어야 해요.', empty: '첫 줄 아래에 내용이 없어요.' }[r.code]]); return commit(); }
    const bad = L.detectPII(r.headers, r.rows), keep = r.headers.map((_, i) => i).filter(i => !bad.some(b => b.col === i)); // 개인정보로 보이는 열은 처음부터 버린다
    if (keep.length < 1) { p.talk.push([3, '모든 열이 개인정보로 보여서 쓸 수 없어요. 개인정보를 지운 파일을 넣어 주세요.']); return commit(); }
    const raw = { headers: keep.map(i => r.headers[i]), rows: r.rows.map(x => keep.map(i => x[i] || '')) }, sm = F.profile(raw.headers, raw.rows), same = p.file && JSON.stringify(p.file.sum) === JSON.stringify(sm);
    RAW[p.id] = raw; p.file = { name: f.name, removed: bad.map(b => b.name), sum: sm }; p.nofile = 0; if (same) return commit(); // 같은 파일을 다시 넣은 것이면 분석을 그대로 둔다
    p.tables = []; p.finds = p.finds.filter(x => x.from === '직접 적음'); hist = []; save(); return p.intake || p.i >= 3 ? run(p, 'analyze', '[파일을 새로 넣음]') : run(p, 'chat', '[파일을 넣음]');
  }
  if (d.dataset.c) { const [k, j] = d.dataset.c.split('.'); snap(); p[k][j].on = +d.checked; return commit(); }
  if (d.dataset.tk) { const t = p.tasks.find(x => x.id === sel), k = d.dataset.tk, v = d.value.trim(); if (k === 'st') status(p, t, +v); else if (k === 'pr') t.pr = Math.max(0, Math.min(100, Math.round(+v) || 0)); else if (k === 's' || k === 'e') { if (v) { const o = [t.s, t.e]; moved(t, () => { t[k] = v; if (t.s > t.e) t[k === 's' ? 'e' : 's'] = v; }); note(p, `'${t.n}' ${md(o[0])}~${md(o[1])} → ${md(t.s)}~${md(t.e)}`); } } else if (v || k === 'owner' || k === 'doc') { if (t[k] !== v) note(p, `'${t.n}' ${{ n: '이름', team: '팀', owner: '담당자', doc: '넘길 것' }[k]}: ${v || '없음'}`); t[k] = v; } commit(); $('t-' + k)?.focus(); }
});
document.addEventListener('input', e => { const k = e.target.dataset.hk; if (!k) return; const [j, f] = k.split('.'), p = P(); p.hyps[j][f] = e.target.value; save(); if ($('gate')) $('gate').innerHTML = gate(p); });
document.addEventListener('toggle', e => { const h = e.target.dataset?.h; if (h !== undefined && P()?.hyps[h]) P().hyps[h].open = e.target.open; }, true);
document.addEventListener('keydown', e => { const d = e.target; if (e.key !== 'Enter' || e.isComposing) return; if (d.id === 'ht' && !e.shiftKey) { e.preventDefault(); $('hf').requestSubmit(); } else if (['fadd', 'hadd', 'tadd'].includes(d.id)) d.parentElement.querySelector('[data-a]').click(); });
/* 간트 막대 끌기: 가운데=옮기기, 양 끝=시작일·마감일. 움직이지 않았으면 고르기 */
let g = null;
document.addEventListener('pointerdown', e => { const b = e.target.closest?.('.br:not(.pp)'); if (!b || e.button) return; const t = P().tasks.find(x => x.id === b.dataset.i); g = { b, t, x: e.clientX, m: e.target.dataset.e || 'm', px: range(P())[2], l: b.offsetLeft, w: b.offsetWidth, d: 0 }; b.setPointerCapture(e.pointerId); e.preventDefault(); });
document.addEventListener('pointermove', e => { if (!g) return; let d = Math.round((e.clientX - g.x) / g.px); const len = dn(g.t.e) - dn(g.t.s); if (g.m === 's') d = Math.min(d, len); if (g.m === 'e') d = Math.max(d, -len); g.d = d; const s = g.m === 'e' ? 0 : d, f = g.m === 's' ? 0 : d; g.b.style.left = g.l + s * g.px + 'px'; g.b.style.width = Math.max(8, g.w + (f - s) * g.px) + 'px'; g.b.title = `${md(ds(dn(g.t.s) + s))} ~ ${md(ds(dn(g.t.e) + f))}`; });
document.addEventListener('pointerup', () => { if (!g) return; const { t, d, m } = g; g = null; if (!d) sel = t.id; else { const o = [t.s, t.e]; moved(t, () => { if (m !== 'e') t.s = ds(dn(t.s) + d); if (m !== 's') t.e = ds(dn(t.e) + d); }); note(P(), `'${t.n}' ${md(o[0])}~${md(o[1])} → ${md(t.s)}~${md(t.e)}`); } commit(); });
document.addEventListener('pointercancel', () => { g = null; show(); });
/* 칸반 끌기 */
let k = '';
document.addEventListener('dragstart', e => { const l = e.target.closest?.('.kb li'); if (l) { k = l.dataset.i; e.dataTransfer.setData('text', ''); } });
document.addEventListener('dragover', e => { const c = e.target.closest?.('[data-col]'); document.querySelectorAll('.ov').forEach(x => x !== c && x.classList.remove('ov')); if (c && k) { e.preventDefault(); c.classList.add('ov'); } });
document.addEventListener('drop', e => { const c = e.target.closest?.('[data-col]'); if (c && k) { e.preventDefault(); status(P(), P().tasks.find(t => t.id === k), +c.dataset.col); k = ''; commit(); } });
document.addEventListener('dragend', () => { k = ''; document.querySelectorAll('.ov').forEach(x => x.classList.remove('ov')); });
fetch('/api/consult').then(r => r.json()).then(o => { AI = o; show(); }).catch(() => { AI = { on: false }; show(); });
show();
}
