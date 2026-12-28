{
const $ = i => document.getElementById(i), esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';'), fmt = n => typeof n === 'number' ? n.toLocaleString('ko-KR') : n;
const F = Flow, L = PMLib, ST = F.STEPS, KEY = 'tassel-next', COL = ['할 일', '진행 중', '검토', '완료'];
const iso = d => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10), today = () => iso(new Date()), dn = s => Date.parse(s) / 864e5, ds = n => new Date(n * 864e5).toISOString().slice(0, 10), md = s => s ? s.slice(5).replace('-', '.') : '미정';
let rg = [], rgEd = -1, rgMsg = '', rgDraft = {}, back = ''; // 관리자에 등록한 에이전트 (F29)
try { rg = JSON.parse(localStorage.getItem(KEY + '-agents') || '[]'); } catch (e) { /* 깨졌으면 비움 */ }
const saveRg = () => { try { localStorage.setItem(KEY + '-agents', JSON.stringify(rg)); } catch (e) { saveBad = true; } };
const uid = () => Math.random().toString(36).slice(2, 9);
let org = [], orgMsg = '', myName = localStorage.getItem(KEY + '-me') || '', S = { v: 'home', cur: '', ps: [] }, AI = { on: null }, RAW = {}, busy = {}, hist = [], ed = '', gz = 'm', fold = {}, sel = '', saveBad = false;
const blank = () => ({ reqs: [], ai: {}, dx: { report: {}, prd: {} }, boss: '', dec: {}, apv: '', appr: {}, started: '', closed: '', done: '', agents: [], outs: {}, result: '', next: '', retro: {}, cands: [] }); // 예전에 저장한 프로젝트에 없는 칸
try { org = JSON.parse(localStorage.getItem(KEY + '-org') || '[]'); } catch (e) { /* 깨졌으면 비움 */ }
const saveOrg = () => { try { localStorage.setItem(KEY + '-org', JSON.stringify(org)); } catch (e) { saveBad = true; } };
// 시작 기능 전에 일정을 만든 프로젝트는 진행 중으로 본다
try { S.ps = JSON.parse(localStorage.getItem(KEY) || '[]').map(p => ({ ...blank(), ...(p.tasks?.length && !('started' in p) ? { started: p.at } : {}), ...p })); } catch (e) { /* 저장된 내용이 깨졌으면 빈 목록 */ }
const P = () => S.ps.find(p => p.id === S.cur), save = () => { const p = P(); if (p) F.settle(p).forEach(t => note(p, t)); try { localStorage.setItem(KEY, JSON.stringify(S.ps)); saveBad = false; } catch (e) { saveBad = true; } };
const snap = () => { hist.push([S.cur, JSON.stringify(P())]); if (hist.length > 40) hist.shift(); };
const note = (p, t) => p.log.unshift([today(), t]);
const endNote = (p, was) => { if ((p.f.end || '') !== (was || '')) note(p, `끝내야 하는 날: ${was ? md(was) : '없음'} → ${p.f.end ? md(p.f.end) : '없음'}`); };
const BADD = '날짜를 끝까지 적어 주세요.';
const dropNote = n => n ? ` (할 일 ${n}개는 담당자 없음)` : '';
const START = ST.length - 1, nm = j => (j && j < START ? j + '단계 ' : '') + ST[j].n, icon = j => j === START ? '▸' : j || '·';
const newP = raw => ({ ...blank(), id: uid(), raw, at: today(), i: 0, f: {}, un: {}, odd: {}, file: null, nofile: 0, tables: [], finds: [], hyps: [], talk: [[1, raw]], btalk: [], opts: [], bopts: [], tasks: [], props: [], log: [], use: [0, 0] });

/* ---------- AI 부르기 ---------- */
const WHY = { off: 'AI 키가 없어서 상담할 수 없어요. 키를 넣은 뒤 서버를 다시 켜 주세요. 그동안 가운데에 직접 적을 수 있어요.', key: 'AI 키가 맞지 않아요. 키를 확인해 주세요.', limit: 'AI 사용 한도를 넘었어요. 예산을 확인하거나 내일 다시 해 주세요.', pii: '전화번호나 이메일, 주민등록번호처럼 보이는 글이 있어서 AI로 보내지 않았어요. 그 부분을 지우고 다시 적어 주세요.', long: '글이 너무 길어요. 나눠서 보내 주세요.', bad: '보낸 내용을 처리할 수 없었어요. 다시 시도해 주세요.', error: 'AI의 답을 받지 못했어요. 다시 시도해 주세요.' };
const ctx = p => ({ raw: p.raw, fields: p.f, unknown: Object.keys(p.un).filter(k => p.un[k]), file: p.file && { name: p.file.name, removed: p.file.removed, summary: p.file.sum }, canCalc: !!RAW[p.id], noFile: !!p.nofile, tables: p.tables.slice(-12).map(({ title, head, rows, used, skipped, where }) => ({ title, head, rows, used, skipped, where })), finds: p.finds.filter(x => x.on).map(({ text, from }) => ({ text, from })), hyps: p.hyps.map((h, j) => ({ no: j + 1, chosen: !!h.on, title: h.title, why: h.why, method: h.method, yes: h.yes, no_rule: h.no_rule })), tasks: p.tasks.map(({ id, n, team, owner, s, e, doc, st }) => ({ id, n, team, owner, s, e, doc, status: COL[st] })), decision: p.dec.v || '', reqs: p.reqs.map((r, j) => ({ no: j + 1, chosen: !!r.on, t: r.t, c: r.c })), draft: { summary: p.ai.summary, proposal: p.ai.proposal } });
async function call(p, task, say) {
  const log = task === 'minutes' ? [] : task === 'board' ? p.btalk : p.talk, prev = log.filter(m => m[0] < 2), cut = prev.length && prev.at(-1)[0] === 1 && prev.at(-1)[1] === say ? prev.slice(0, -1) : prev;
  let r; try { r = await fetch('api/consult', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ task, step: p.i, today: `${today()} (${'일월화수목금토'[new Date().getDay()]})`, say, talk: cut.slice(-12).map(m => [m[0], m[1].slice(0, 1200)]), data: ctx(p) }) }); } catch (e) { throw 'error'; }
  const o = await r.json().catch(() => ({ code: 'error' })); if (!r.ok) throw o.code || 'error';
  p.use[0] += o.usage.in; p.use[1] += o.usage.out; return o;
}
// AI의 답을 프로젝트에 반영한다. 값은 제안이고, 사람이 [다음]이나 [넣기]를 눌러야 넘어간다
function take(p, o, board) {
  if (o.reply) (board ? p.btalk : p.talk).push([0, o.reply, o.odd]);
  p[board ? 'bopts' : 'opts'] = o.choices || [];
  const was = p.f.end;
  (o.set || []).forEach(({ k, v, odd }) => { if (k === 'teams') { const n = F.dropTeams(p, F.teams({ f: { teams: v } })); if (n) note(p, `참여할 팀이 바뀜${dropNote(n)}`); } p.f[k] = v.trim(); p.un[k] = 0; p.odd[k] = odd; });
  (o.unknown || []).forEach(k => { if (!(o.set || []).some(x => x.k === k)) { p.un[k] = 1; p.f[k] = ''; } });
  endNote(p, was);
  (o.finds || []).forEach(x => { if (!p.finds.some(y => y.text === x.text)) p.finds.push({ ...x, on: x.odd.length ? 0 : 1 }); });
  (o.hyps || []).forEach(({ no, ...h }) => { const old = p.hyps[no - 1]; if (old) Object.assign(old, h); else p.hyps.push({ ...h, on: 0 }); });
  ['summary', 'proposal', 'risk', 'nfr'].forEach(k => { if (o[k] !== undefined) { p.ai[k] = o[k].trim(); (p.ai.odd ||= {})[k] = o.oddDraft[k]; } });
  (o.reqs || []).forEach(({ no, t, c, odd }) => { const old = p.reqs[no - 1]; if (old) { if (!old.c.trim()) Object.assign(old, { c, odd }); } else if (!p.reqs.some(r => r.t === t)) p.reqs.push({ t, c, odd, on: 0 }); }); // 사람이 적은 글은 덮어쓰지 않는다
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
      if (!n && !p.tables.length) { log.push([3, '이 자료에서 바로 볼 만한 집계를 고르지 못했어요. 궁금한 것을 채팅에 적어 주세요.']); }
      else { busy[p.id] = 'read'; show(); take(p, await call(p, 'read', say)); }
    } else {
      const o = await call(p, task, say); take(p, o, board);
      if (o.calcs && o.calcs.length) { if (count(p, o.calcs)) { busy[p.id] = 'read'; show(); take(p, await call(p, 'read', say)); } else log.push([0, '물어보신 숫자는 지금 있는 표에 있거나, 이 자료로는 계산할 수 없어요.']); }
    }
  } catch (e) { if (typeof e !== 'string') console.error(e); log.push([3, WHY[e] || WHY.error, 0, [task, say]]); if (e === 'off') AI.on = false; }
  delete busy[p.id]; save(); show();
}
const begin = p => p.i === 0 ? run(p, 'chat', p.raw) : p.i === 3 && RAW[p.id] ? run(p, 'analyze', '[1차 분석 시작]') : p.i === 4 ? run(p, 'hyps', '[가설 제안]') : p.i === 5 ? run(p, 'report', '[보고서 초안]') : p.i === 6 ? run(p, 'prd', '[PRD 초안]') : p.i === 7 && !p.tasks.length ? run(p, 'chat', '[할 일 나누기]') : run(p, 'chat', `[${nm(p.i)} 시작]`);
function go(p) { p.i++; p.talk.push([2, nm(p.i), ST[p.i].goal]); hist = []; ed = ''; save(); show(); $('s' + p.i)?.scrollIntoView(); begin(p); }

/* ---------- 화면 ---------- */
const PAL = { 기획: 'team-1', 디자인: 'team-2', 개발: 'team-3', QA: 'team-4' }, MORE = ['team-1', 'team-2', 'team-3', 'team-4'];
const pal = t => { const k = Object.keys(PAL).find(k => t.includes(k)), c = k ? PAL[k] : MORE[[...t].reduce((a, x) => a + x.charCodeAt(), 0) % MORE.length]; return `--ca:var(--${c});--cb:var(--line)`; };
const hd = (h, s = '', b = '') => `<div class="hd"><div><h1>${h}</h1>${s ? `<p>${s}</p>` : ''}</div>${b ? `<span>${b}</span>` : ''}</div>`;
const oddT = o => o && o.length ? `<span class="odd">자료에 없는 숫자예요. 확인해 주세요: ${esc(o.join(', '))}</span>` : '';
const btn = (t, a, c = 'l', x = '') => `<button class="btn ${c}" data-a="${a}" ${x}>${t}</button>`;
const late = t => t.st < 3 && t.e < today();
const title = p => p.f.name || p.raw.slice(0, 24) + (p.raw.length > 24 ? '…' : '');
const stopped = p => p.dec.v === '중단';
const stage = p => stopped(p) ? '5단계에서 중단' : p.started ? `할 일 ${p.tasks.length}개 중 ${p.tasks.filter(t => t.st === 3).length}개 완료` : `${nm(p.i)}${F.need(p, p.i).length ? '에서 멈춤' : ' 정리됨'}`;
const keyWarn = () => AI.on === false ? `<div class="warnbar"><b>AI 키가 없어 상담이 되지 않아요.</b><br>프로젝트 맨 위 폴더의 <code>.env.local</code> 파일에 <code>AI_GATEWAY_API_KEY=키</code>를 넣고 서버를 다시 켜 주세요. 직접 적기, 파일 요약, 간트와 칸반은 지금도 쓸 수 있어요.</div>` : '';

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
/* ---------- 1차 보고(5단계), PRD(6단계) ---------- */
const mdH = t => { let o = '', tag = ''; const end = () => { if (tag) o += tag === 'table' ? '</tbody></table></div>' : '</ul>'; tag = ''; };
  esc(t).split('\n').forEach(l => { if (l.startsWith('|')) { if (/^[|\s:-]+$/.test(l)) return; const c = l.replace(/^\||\|\s*$/g, '').split('|'), first = tag !== 'table'; if (first) { end(); tag = 'table'; o += '<div class="scr"><table class="tb">'; } o += first ? `<thead><tr>${c.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>` : `<tr>${c.map(x => `<td>${x}</td>`).join('')}</tr>`; }
    else if (l.startsWith('- ')) { if (tag !== 'ul') { end(); tag = 'ul'; o += '<ul>'; } o += `<li>${l.slice(2)}</li>`; } else { end(); if (l.startsWith('### ')) o += `<h4>${l.slice(4)}</h4>`; else if (l.trim()) o += `<p>${l}</p>`; } });
  end(); return o.replace(/확인 필요/g, '<mark>확인 필요</mark>'); };
const unknowns = l => l.reduce((n, x) => n + (x.t.match(/확인 필요/g) || []).length, 0);
const docName = (p, k) => k === 'prd' ? `PRD ${p.appr.st === 'ok' ? 'v1.0' : 'v0.1'}` : F.DOCS[k];
const docTag = (p, k) => { const t = k === 'prd' ? F.APPR[p.appr.st] : p.dec.v && (p.dec.stale ? '다시 결정 필요' : stopped(p) ? '중단' : '결정 받음'); return `<span class="tag ${t === '승인받음' || t === '결정 받음' ? '' : 'w'}">${t || '초안'}</span>`; };
const pv = (p, k) => { const l = F.docs(p, k); return `<div class="pv"><div class="pvh"><b>${docName(p, k)}</b>${docTag(p, k)}<span class="s">${l.length}장 · 확인 필요 ${unknowns(l)}곳</span></div><div class="pvb" inert>${l.slice(0, 3).map(x => `<h4>${x.h}</h4>${mdH(x.t)}`).join('')}</div><div class="ad">${btn(`${F.DOCS[k]} 전체 보기`, 'doc', 'p', `data-k="${k}"`)}${btn('AI 초안 다시 받기', 'draft', 'l', `data-k="${k}" ${busy[p.id] || AI.on === false ? 'disabled' : ''}`)}</div></div>`; };
const who = (p, k, n) => `<div class="fd"><label for="pk-${k}">${n}<span class="rq">필수</span></label><input class="in" id="pk-${k}" data-pk="${k}" value="${esc(p[k])}" maxlength="60" placeholder="이름과 직책" list="dl-org">${orgH(k)}</div>`;
const person = x => `${x.n} ${x.t}`.trim();
const orgH = k => { if (!org.length) return `<div class="ad"><label class="btn l file">조직도 CSV 올리기<input type="file" accept=".csv" data-org></label></div><p class="note">${orgMsg || '이름, 직책, 부서, 상위 조직 열만 저장해요. 없어도 직접 적을 수 있어요.'}</p>`;
  const l = F.orgLine(org, myName); return `${datalist('dl-org', org.map(person))}${l.length ? `<p class="fs">내 보고 라인</p><div class="ad" style="flex-wrap:wrap;margin:0">${l.map(x => btn(`${esc(person(x))} · ${esc(x.d)}`, 'pick', 'l', `data-k="${k}" data-v="${esc(person(x))}"`)).join('')}</div>` : `<p class="note">${myName ? '조직도에서 내 이름이나 보고 라인을 찾지 못했어요. 대시보드의 "내 이름"을 확인해 주세요.' : '대시보드에 "내 이름"을 적으면 내 보고 라인이 먼저 나와요.'}</p>`}<p class="note">다른 사람은 칸에 이름을 적으면 찾아 줘요.</p><div class="ad"><label class="btn l file">조직도 바꾸기<input type="file" accept=".csv" data-org></label>${btn('조직도 지우기', 'orgdel')}</div>${orgMsg ? `<p class="note">${orgMsg}</p>` : ''}`; };
const reportH = p => `<div class="qn">${who(p, 'boss', '보고받을 사람')}<div class="fd"><div class="lb">결정<span class="rq">필수</span></div><div class="pk" role="radiogroup" aria-label="결정">${['진행', '작게 먼저', '방향 변경', '중단'].map(v => `<button role="radio" aria-checked="${p.dec.v === v}" data-a="dec" data-v="${v}">${v}</button>`).join('')}</div></div>${p.dec.stale ? '<p class="odd">결정한 뒤 앞 내용이 바뀌었어요. 보고서를 확인하고 결정을 다시 눌러 주세요.</p>' : ''}<p class="note">보고받은 사람의 결정을 그대로 적어 주세요.</p></div>${pv(p, 'report')}`;
const prdH = p => `<h3>요구사항</h3><p class="s">만들 것만 표시해 주세요. 표시한 것만 PRD에 들어가요.</p>${p.reqs.map((r, j) => `<div class="card"><label class="ck"><input type="checkbox" data-c="reqs.${j}" ${r.on ? 'checked' : ''}><span>요구사항 ${j + 1}</span></label><div class="fm">${[['t', '요구사항'], ['c', '완료 조건']].map(([k, n]) => `<div class="fd"><label for="r${j}${k}">${n}</label><textarea class="in" rows="2" id="r${j}${k}" data-rq="${j}.${k}">${esc(r[k])}</textarea></div>`).join('')}</div>${oddT(r.odd)}${btn('이 요구사항 빼기', 'rdl', 'l', `data-j="${j}" style="margin-top:12px"`)}</div>`).join('')}<div class="ad"><input class="in" id="radd" aria-label="새 요구사항" placeholder="직접 요구사항 추가하기">${btn('추가', 'radd')}</div>
 <div class="qn">${who(p, 'apv', '승인할 사람')}<p>승인 상태: <b>${F.APPR[p.appr.st] || '승인 전'}</b>${p.appr.at ? ` · ${md(p.appr.at)}` : ''}</p>${F.apprMsg(p) ? `<p class="odd">${F.apprMsg(p)}</p>` : ''}<div class="ad" style="margin:0">${p.appr.st === 'wait' ? (F.apprMsg(p) ? '' : btn('승인받음으로 기록', 'appr', 'p', 'data-v="ok"')) + btn('요청 취소', 'appr', 'l', 'data-v=""') : p.appr.st === 'ok' ? btn('승인 취소', 'appr', 'l', 'data-v=""') : F.apprMsg(p) ? '' : btn('승인 요청함으로 기록', 'appr', 'p', 'data-v="wait"')}</div></div>${pv(p, 'prd')}`;
function docv() {
  const v = $('dv'), p = P(), k = S.doc; if (!k || !p) { if (v.open) v.close(); return; }
  const l = F.docs(p, k), y = v.querySelector('.dvb')?.scrollTop || 0, typed = v.querySelector('textarea')?.value;
  v.innerHTML = `<header><div><h2>${docName(p, k)}</h2><p class="s">${esc(title(p))} · ${docTag(p, k)} 확인 필요 ${unknowns(l)}곳</p></div><span><button class="lk" data-a="dl" data-k="${k}">내려받기</button><button class="ix" data-a="dcl" aria-label="문서 닫기">✕</button></span></header><div class="dvm"><nav aria-label="목차">${l.map((x, j) => `<button data-a="dgo" data-j="${j}">${x.h}</button>`).join('')}</nav><div class="dvb" tabindex="0">${l.map((x, j) => `<article id="d${j}"><div class="dh"><h3>${x.h}</h3><span class="src">${x.src}에서</span>${S.ded === j ? '' : `<button class="lk" data-a="ded" data-j="${j}">고치기</button>`}</div>${S.ded === j
    ? `<textarea class="in" id="dx" rows="8" aria-label="${x.h} 고치기">${esc(x.t)}</textarea><div class="ad">${btn('저장', 'dsv', 'p', `data-j="${j}"`)}${btn('취소', 'ded', 'l', 'data-j="-1"')}</div>`
    : mdH(x.t) + (x.edited ? `<p class="note">사람이 확인한 글이라 앞 내용이 바뀌어도 그대로예요. <button class="lk" data-a="drs" data-j="${j}">원래대로</button></p>` : x.ai && p.ai[x.ai] ? `<p class="note">AI 초안이에요. 확인해 주세요. <button class="lk" data-a="dok" data-j="${j}">이대로 확정</button></p>${oddT(p.ai.odd?.[x.ai])}` : '')}</article>`).join('')}</div></div>`;
  if (typed !== undefined && $('dx')) $('dx').value = typed;
  if (!v.open) v.showModal(); v.querySelector('.dvb').scrollTop = y;
}

const todo = p => { const l = F.unsure(p); return l.length ? `<span class="odd">시작하기 전까지 채울 것: ${l.join(', ')}</span>` : ''; };
const gate = p => { const l = ST.slice(0, p.i + 1).map((_, j) => [j, F.need(p, j)]).find(x => x[1].length), last = p.i === START, off = l || busy[p.id] ? 'disabled' : ''; return `<p>${l ? `<b>남은 것${l[0] === p.i ? '' : ' · ' + nm(l[0])}</b><br>${esc(l[1].join(', '))}` : last ? '필요한 내용을 모두 정했어요.' : '이 단계를 마쳤어요. 맞는지 보고 넘어가 주세요.'}${todo(p)}</p>${p.i >= 7 ? F.gaps(p).map(t => btn(`${esc(t)} 팀 추가`, 'addteam', 'l', `data-v="${esc(t)}"`)).join('') : ''}${last ? btn('프로젝트 시작하기', 'start', 'p', off) : btn('다음: ' + nm(p.i + 1), 'next', 'p', off)}`; };

/* ---------- 팀과 에이전트 (F19, F20) ---------- */
const teamEd = p => { const l = F.teams(p), past = S.ps.filter(x => x !== p && x.done && F.teams(x).length).sort((a, b) => a.done < b.done ? 1 : -1).slice(0, 3);
  return `${past.length ? `<div class="fd" style="margin-bottom:10px"><div class="lb">지난 프로젝트의 팀 불러오기</div><div class="gp">${past.map(x => `<button data-a="grp" data-i="${x.id}"><b>${esc(title(x))} <span>${md(x.done)} 끝남</span></b><span>${esc(F.teams(x).join(', '))}</span></button>`).join('')}</div></div>` : ''}<ul class="ls" id="tms">${l.map((t, i) => `<li draggable="true" data-t="${i}"><button class="ix hdl" data-mv="${i}" aria-label="${esc(t)} 순서 바꾸기, 위아래 방향키">≡</button><i class="nb">${i + 1}</i><span class="g">${esc(t)}</span><button class="ix" data-a="tmv" data-j="${i}" data-d="-1" ${i ? '' : 'disabled'} aria-label="${esc(t)} 위로">▲</button><button class="ix" data-a="tmv" data-j="${i}" data-d="1" ${i < l.length - 1 ? '' : 'disabled'} aria-label="${esc(t)} 아래로">▼</button><button class="ix" data-a="tmdel" data-j="${i}" aria-label="${esc(t)} 빼기">✕</button></li>`).join('')}</ul><div class="ad"><input class="in" id="tmadd" aria-label="새 팀" placeholder="팀 이름">${btn('팀 추가', 'tmadd')}</div>`; };
const isOff = n => F.isOff(rg, n), ow = t => esc(t.owner || '담당자 없음') + (isOff(t.owner) ? ' (사용 중지)' : '');
const agState = n => `<span class="tag ${isOff(n) ? 'w' : 'z'}">${isOff(n) ? '사용 중지' : '이름만 등록됨'}</span>`;
const agentEd = p => { const l = F.pickable(rg, p); return `<div id="ags"><h3>에이전트</h3><ul class="ls">${p.agents.map((a, i) => `<li><span class="g">${esc(a)}</span>${agState(a)}<button class="ix" data-a="agdel" data-j="${i}" aria-label="${esc(a)} 빼기">✕</button></li>`).join('')}</ul><div class="ad wr">${l.length ? `<select class="in" id="agsel" aria-label="등록한 에이전트">${l.map(n => `<option>${esc(n)}</option>`).join('')}</select>${btn('에이전트 추가', 'agadd')}` : ''}${btn('관리자에서 등록', 'v', 'l', 'data-v="admin"')}</div><p class="note">${l.length ? '' : '더 고를 에이전트가 없어요. '}에이전트는 아직 실제로 일하지 않아요.</p></div>`; };
const teamRow = p => `<div class="qr" style="display:block"><p class="s" data-k="teams">함께할 팀 · 일하는 순서대로 놓아 주세요${p.un.teams && !F.teams(p).length ? ' <mark>확인 필요</mark>' : ''}</p>${teamEd(p)}${F.teams(p).length || p.un.teams ? '' : `<button class="lk" data-a="fun" data-k="teams">아직 몰라요</button>`}</div>${agentEd(p)}`;
const teamView = p => { const none = p.tasks.filter(t => t.st < 3 && !t.owner.trim()).length; return hd('팀과 에이전트', esc(title(p))) + (none ? `<div class="say w"><p><b>담당자 없는 할 일이 ${none}개 있어요.</b></p></div>` : '') + `<h3>참여하는 팀</h3>${teamEd(p)}${agentEd(p)}<h3>할 일 담당자</h3>${ownerH(p)}`; };
const logT = p => `<table class="tb"><tbody>${p.log.map(([d, t]) => `<tr><td style="width:90px">${md(d)}</td><td>${esc(t)}</td></tr>`).join('') || '<tr><td class="s">아직 없어요</td></tr>'}</tbody></table>`;
const logView = p => hd('결정·변경 이력', esc(title(p))) + logT(p);
const setTeams = (p, l, why) => { if (l.join() === F.teams(p).join()) return; snap(); const n = F.dropTeams(p, l); p.f.teams = l.join(', '); p.un.teams = 0; p.odd.teams = []; note(p, why + dropNote(n)); if (n) flash = `빠진 팀의 할 일 ${n}개를 "담당자 없음"으로 바꿨어요.`; };

/* ---------- 마무리: 10 종료, 11 산출물, 12 종료 보고, 13 회고 ---------- */
const openT = p => p.tasks.filter(t => t.st < 3);
const bar = (text, b = '') => `<div class="gate" id="wgate"><p>${text}</p>${b}</div>`;
const notClosed = p => bar('프로젝트를 종료한 뒤에 쓸 수 있어요.', btn('프로젝트 종료로', 'v', 'p', 'data-v="close"'));
const closeView = p => { const o = openT(p); return hd('프로젝트 종료', '남은 일이 없는지 확인해요.') + `<p>할 일 ${p.tasks.length}개 가운데 ${p.tasks.length - o.length}개가 끝났어요.</p>${o.length ? `<ul class="ls">${o.map(t => `<li><span class="g">${esc(t.n)} <span class="s">${ow(t)} · ${COL[t.st]}</span></span></li>`).join('')}</ul>` : ''}` + (p.closed ? bar(`${md(p.closed)}에 종료했어요.`, btn('산출물 등록으로', 'v', 'p', 'data-v="outs"'))
  : o.length ? bar(`남은 할 일 ${o.length}개를 끝내야 종료할 수 있어요.`, btn('칸반 보드에서 옮기기', 'v', 'l', 'data-v="kanban"') + btn('프로젝트 종료', 'close', 'p', 'disabled')) : bar('모든 할 일이 끝났어요.', btn('프로젝트 종료', 'close', 'p'))); };
const OUT = ['없음', '올림', '확인함'];
const outRow = (p, k, label, name) => { const o = p.outs[k] || {}; return `<tr><td>${esc(label)}</td><td><input class="in" data-out="${k}.n" value="${esc(o.n ?? name)}" aria-label="${esc(label)} 문서 이름" placeholder="문서 이름"></td><td><select class="in" data-out="${k}.s" aria-label="${esc(label)} 상태">${OUT.map(x => `<option ${(o.s || '없음') === x ? 'selected' : ''}>${x}</option>`).join('')}</select></td></tr>`; };
const outsView = p => hd('산출물 등록', '나온 문서의 이름과 상태를 남겨요. 파일은 올라가지 않아요.') + `<h3>설정하면서 만든 문서</h3>${['report', 'prd'].map(k => `<div class="dr"><span class="g"><b>${docName(p, k)}</b></span>${docTag(p, k)}${btn('문서 열기', 'doc', 'l', `data-k="${k}"`)}</div>`).join('')}<table class="tb ed" style="margin-top:14px"><thead><tr><th>어디서</th><th>문서 이름</th><th>상태</th></tr></thead><tbody>${outRow(p, 'report', '1차 보고', F.DOCS.report)}${outRow(p, 'prd', 'PRD', 'PRD')}${p.tasks.map(t => outRow(p, t.id, t.n, t.doc || '')).join('')}</tbody></table>`;
const repView = p => { if (!p.closed) return hd('종료 보고') + notClosed(p); const on = p.hyps.map((h, j) => [h, j]).filter(([h]) => h.on), ta = (k, n, ph) => `<textarea class="in" rows="5" data-pk="${k}" aria-label="${n}" placeholder="${ph}">${esc(p[k])}</textarea>`;
  return hd('종료 보고', '처음 문제와 결과를 나란히 놓고 봐요.', btn('내려받기', 'enddl', 'p')) + `<div class="col" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr))"><div><h3>처음 문제</h3><table class="tb kv"><tbody>${[['받은 일', p.raw], ['누가', p.f.who], ['문제', p.f.what], ['그대로 두면', p.f.harm]].map(([n, v]) => `<tr><th style="width:90px">${n}</th><td>${v ? esc(v) : '<mark>확인 필요</mark>'}</td></tr>`).join('')}</tbody></table></div><div><h3>나온 결과</h3>${ta('result', '나온 결과', '실제로 확인한 결과를 적어 주세요')}</div></div>
  <h3>가설 판정<span class="rq">필수</span></h3>${p.done ? `<p class="odd">${F.judgeMsg(p)}. 판정과 이유는 바꿀 수 없어요.</p>` : ''}${on.length ? `<div class="hys">${on.map(([h, j]) => `<div class="card"><b>${esc(h.title)}</b><p class="s">맞다고 볼 기준: ${esc(h.yes) || '확인 필요'}</p><div class="pk v3" role="radiogroup" aria-label="${esc(h.title)} 판정" style="margin:10px 0">${['맞음', '아님', '보류'].map(v => `<button role="radio" aria-checked="${h.v === v}" data-a="vd" data-j="${j}" data-v="${v}">${v}</button>`).join('')}</div><textarea class="in" rows="2" data-hk="${j}.vwhy" ${p.done ? 'readonly' : ''} aria-label="${esc(h.title)} 판정 이유" placeholder="그렇게 판정한 이유. 확인하지 못했으면 보류를 고르고 이유를 적어 주세요">${esc(h.vwhy)}</textarea></div>`).join('')}</div>` : '<p class="s">고른 가설이 없어요.</p>'}
  <h3>앞으로의 방향</h3>${ta('next', '앞으로의 방향', '선택')}${repGate(p)}`; };
const repGate = p => { const u = F.unjudged(p); return bar(u ? `판정하지 않은 가설이 ${u}개 있어요. 결과와 이유를 모두 남겨야 회고로 갈 수 있어요.` : '가설을 모두 판정했어요.', btn('팀별 회고로', 'v', 'p', `data-v="retro" ${u ? 'disabled' : ''}`)); };
const retroTeams = p => F.teams(p).length ? F.teams(p) : [...new Set(p.tasks.map(t => t.team))];
const retroView = p => { const l = F.wrapNeed(p); if (l.length) return hd('팀별 회고') + bar(`<b>남은 것</b><br>${l.join(', ')}`, btn(openT(p).length || !p.closed ? '프로젝트 종료로' : '종료 보고로', 'v', 'p', `data-v="${openT(p).length || !p.closed ? 'close' : 'rep'}"`));
  return hd('팀별 회고', '잘된 점과 다음에 바꿀 점을 팀마다 남겨요.') + retroTeams(p).map((t, i) => `<div class="fd" style="margin-bottom:14px"><label for="rt${i}">${esc(t)}</label><textarea class="in" rows="2" id="rt${i}" data-rt="${esc(t)}" placeholder="한두 문장이면 돼요">${esc(Object.hasOwn(p.retro, t) ? p.retro[t] : '')}</textarea></div>`).join('') + (p.done ? bar(`${md(p.done)}에 회고를 마쳤어요.`, btn('대시보드로', 'home', 'p')) : bar('비워 둔 팀은 기록 없이 마쳐요.', btn('회고 마치기', 'finish', 'p'))); };

/* ---------- 프로젝트 생성(7단계), 담당자(8단계), 시작 확인 ---------- */
const tin = (t, k, n, x = '') => `<input class="in" data-tk="${k}" data-id="${t.id}" value="${esc(t[k])}" aria-label="${esc(t.n)} ${n}" ${x}>`;
const datalist = (id, l) => `<datalist id="${id}">${[...new Set(l.filter(Boolean))].map(x => `<option value="${esc(x)}">`).join('')}</datalist>`;
const way = p => `${p.dec.v ? `5단계 결정 "${p.dec.v}" · ` : ''}할 일 ${p.tasks.length}개를 날짜 순서로 · ${md(p.tasks.map(t => t.s).sort()[0])}~${md(p.tasks.map(t => t.e).sort().at(-1))}`;
const taskH = p => `${p.props.length ? `<div class="say"><p><b>AI가 제안한 할 일이 ${p.props.length}개 있어요.</b><br>넣어야 반영돼요. 걸리는 날은 짐작이에요.</p>${btn('모두 넣기', 'pall', 'p')}${btn('모두 빼기', 'pnone')}</div><ul class="ls">${p.props.map(q => `<li><span class="g"><b>${esc(q.n)}</b><span class="s" style="display:block">${esc(q.team)} · ${md(q.s)}~${md(q.e)}${q.of ? ' · 바꾸는 제안' : ''}</span></span>${btn('넣기', 'pok', 'p', `data-i="${q.id}"`)}${btn('빼기', 'pno', 'l', `data-i="${q.id}"`)}</li>`).join('')}</ul>` : ''}
 ${p.tasks.length ? `<table class="tb ed"><thead><tr><th>할 일</th><th>팀</th><th>시작일</th><th>마감일</th><th></th></tr></thead><tbody>${p.tasks.map(t => `<tr><td>${tin(t, 'n', '이름')}</td><td>${tin(t, 'team', '팀', 'list="dl-team"')}</td><td>${tin(t, 's', '시작일', 'type="date"')}</td><td>${tin(t, 'e', '마감일', 'type="date"')}</td><td class="x"><button class="ix" data-a="tdel" data-i="${t.id}" aria-label="${esc(t.n)} 삭제">✕</button></td></tr>`).join('')}</tbody></table>${datalist('dl-team', F.teams(p))}<p class="s">태슬이 정리한 진행 방식: ${esc(way(p))}</p>` : '<p class="s">아직 할 일이 없어요. 직접 추가하거나 태슬에게 나눠 달라고 해 주세요.</p>'}
 ${addT(p)}<div class="ad">${btn('태슬에게 할 일 나눠 받기', 'split7', 'l', busy[p.id] || AI.on === false ? 'disabled' : '')}${btn('간트로 보기', 'v', 'l', 'data-v="gantt"')}</div>`;
const agTag = (p, t) => `<span class="tag ${isOff(t.owner) ? 'w' : 'z'}" data-ag="${t.id}" ${F.agentOwned(p, t) || isOff(t.owner) ? '' : 'hidden'}>${isOff(t.owner) ? '사용 중지' : '이름만 등록됨'}</span>`;
const ownerList = p => `<datalist id="dl-owner">${[...p.agents.filter(a => !isOff(a)), ...F.pickable(rg, p)].map(a => `<option value="${esc(a)}" label="에이전트 · 이름만 등록됨">`).join('')}${[...new Set(S.ps.flatMap(x => x.tasks.map(t => t.owner)))].filter(x => x && !p.agents.includes(x) && !rg.some(a => a.n === x)).map(x => `<option value="${esc(x)}">`).join('')}</datalist>`;
const ownerH = p => p.tasks.length ? `<ul class="ls">${p.tasks.map(t => `<li><span class="g">${esc(t.n)} <span class="s">${esc(t.team)}</span></span>${agTag(p, t)}${tin(t, 'owner', '담당자', 'list="dl-owner" placeholder="담당자 없음" style="max-width:220px"')}</li>`).join('')}</ul>${ownerList(p)}` : '<p class="s">7단계에서 할 일을 먼저 만들어 주세요.</p>';
const checkL = p => { const l = F.left(p); return ST.slice(0, START).map((s, j) => { const m = l.filter(x => x.j === j); return `<li style="flex-wrap:wrap"><span class="g">${nm(j)}</span>${m.length ? m.map(x => `<button class="lk" data-a="goto" data-j="${j}" data-k="${x.k || ''}">${esc(x.t)}</button>`).join('') : '<span class="tag">완료</span>'}</li>`; }).join(''); };
const checkH = p => `<ul class="ls" id="chk">${checkL(p)}</ul><p class="note">문서에 남은 "확인 필요" ${unknowns(F.docs(p, 'prd'))}곳은 시작을 막지 않아요.</p>`;
const tagH = (p, j) => { const m = F.need(p, j).length; return `<span class="tag ${m ? 'w' : ''}" id="tg${j}">${m ? `${m}개 남음` : j === p.i ? '확인해 주세요' : '정리됨'}</span>`; };
const refresh = p => { ST.slice(0, p.i + 1).forEach((_, j) => { if ($('tg' + j)) $('tg' + j).outerHTML = tagH(p, j); }); if ($('gate')) $('gate').innerHTML = gate(p); if ($('chk')) $('chk').innerHTML = checkL(p); if (S.v === 'rep' && $('wgate')) $('wgate').outerHTML = repGate(p); };
const setup = p => hd('새 프로젝트 설정', esc(title(p)), '<button class="lk" data-a="home">저장하고 나가기</button>') + keyWarn() + ST.slice(0, p.i + 1).map((s, j) => { const now = j === p.i; return `<section id="s${j}" class="${now ? 'now' : ''}"><div class="sh"><span class="no">${icon(j)}</span><h2>${nm(j)}</h2>${tagH(p, j)}</div><p class="goal">${s.goal}</p>${j === 0 ? `<div class="qr"><span class="s">받은 일</span><b style="white-space:pre-wrap">${esc(p.raw)}</b></div>` : ''}${s.f.map(x => x[0] === 'teams' ? teamRow(p) : field(p, x)).join('')}${j === 2 ? fileH(p) : j === 3 ? findH(p) : j === 4 ? hypH(p) : j === 5 ? reportH(p) : j === 6 ? prdH(p) : j === 7 ? taskH(p) : j === 8 ? ownerH(p) : j === START ? checkH(p) : ''}${now ? `<div class="gate" id="gate">${gate(p)}</div>` : ''}</section>`; }).join('');

/* 문서로 보기 */
const docMd = p => { const v = k => p.f[k] || (p.un[k] ? '확인 필요' : '아직 없음'), on = p.hyps.filter(h => h.on), l = [`# ${title(p)}`, '', `작성일 ${today()}`, '', '## 기본 정보', '', `- 받은 일: ${p.raw}`, ...ST[0].f.map(x => `- ${x[1]}: ${v(x[0])}`), '', '## 문제', '', ...ST[1].f.map(x => `- ${x[1]}: ${v(x[0])}`), '', '## 자료', '', ...ST[2].f.map(x => `- ${x[1]}: ${v(x[0])}`), `- 파일: ${p.file ? `${p.file.name} (${fmt(p.file.sum.rows)}행)` : '없음'}`, '', '## 확인한 내용', '', ...p.finds.filter(x => x.on).map(x => `- ${x.text} (근거: ${x.from})`), ''];
  p.tables.forEach(t => l.push(`### ${t.title}`, '', `| ${t.head.join(' | ')} |`, `|${' --- |'.repeat(t.head.length)}`, ...t.rows.map(r => `| ${r.map(fmt).join(' | ')} |`), ''));
  l.push('## 확인할 가설', ''); on.forEach((h, j) => l.push(`### ${j + 1}. ${h.title}`, '', h.why, '', ...HF.map(([k, n]) => `- ${n}: ${h[k] || '확인 필요'}`), ''));
  if (p.tasks.length) l.push('## 할 일', '', '| 할 일 | 팀 | 담당자 | 기간 | 넘길 것 | 상태 |', '| --- | --- | --- | --- | --- | --- |', ...p.tasks.map(t => `| ${t.n} | ${t.team} | ${t.owner || '미정'} | ${t.s} ~ ${t.e} | ${t.doc || '-'} | ${COL[t.st]} |`)); return l.join('\n'); };
const sum = p => hd('설정 기록', esc(title(p)), btn('내려받기', 'dl', 'p')) + ['report', 'prd'].filter((k, j) => p.i >= 5 + j).map(k => `<div class="dr"><span class="g"><b>${docName(p, k)}</b><span class="s">확인 필요 ${unknowns(F.docs(p, k))}곳</span></span>${docTag(p, k)}${btn('문서 열기', 'doc', 'l', `data-k="${k}"`)}</div>`).join('') + ST.slice(0, 3).map((s, j) => `<h3>${s.n}</h3><table class="tb kv"><tbody>${j ? '' : `<tr><th>받은 일</th><td>${esc(p.raw)}</td></tr>`}${s.f.map(([k, n]) => `<tr><th>${n}</th><td>${p.f[k] ? esc(p.f[k]) : '<mark>확인 필요</mark>'}</td></tr>`).join('')}</tbody></table>`).join('') + `<h3>확인한 내용</h3><ul class="ls">${p.finds.filter(x => x.on).map(x => `<li><span class="g">${esc(x.text)}<span class="s" style="display:block">근거: ${esc(x.from)}</span></span></li>`).join('') || '<li class="s">아직 없어요</li>'}</ul>${p.tables.map(t => `<details class="card"><summary>${esc(t.title)}</summary>${tbl(t)}</details>`).join('')}<h3>확인할 가설</h3>${p.hyps.filter(h => h.on).map(h => `<div class="card"><b>${esc(h.title)}</b><p class="s">${esc(h.why)}</p><table class="tb kv" style="margin-top:8px"><tbody>${HF.map(([k, n]) => `<tr><th>${n}</th><td>${esc(h[k]) || '<mark>확인 필요</mark>'}</td></tr>`).join('')}</tbody></table></div>`).join('') || '<p class="s">아직 고르지 않았어요</p>'}<h3>결정·변경 이력</h3>${logT(p)}<p class="note" style="margin-top:20px">이 프로젝트에 쓴 AI: 입력 ${fmt(p.use[0])} · 출력 ${fmt(p.use[1])} 토큰</p>`;

/* 간트 · 칸반 */
const DPX = { w: 22, m: 6, q: 2.4 }, monday = n => n - (n + 3) % 7;
const teams = p => { const o = F.teams(p), at = t => (o.indexOf(t) + 1) || 99; return [...new Set([...p.tasks, ...p.props.filter(x => !x.of)].map(t => t.team || '팀 미정'))].sort((a, b) => at(a) - at(b)); };
const diff = (a, b) => { const d = dn(b.s) - dn(a.s) || dn(b.e) - dn(a.e), n = Math.abs(d); return !d ? '내용 바꿈' : (n % 7 ? n + '일' : n / 7 + '주') + (d > 0 ? ' 뒤' : ' 앞'); };
const ghead = p => { const c = [0, 1, 2, 3].map(k => p.tasks.filter(t => t.st === k).length), l = p.tasks.filter(late).length; return hd(S.v === 'gantt' ? '간트 · 일정' : '칸반 보드', `${esc(title(p))} · 할 일 ${c[0]} · 진행 ${c[1]} · 검토 ${c[2]} · 완료 ${c[3]}${l ? ` · 늦은 일 ${l}` : ''}`, p.talkOpen ? '' : btn('태슬에게 묻기', 'talk')) + keyWarn() + `<div class="tabs" role="tablist"><button role="tab" aria-selected="${S.v === 'gantt'}" class="${S.v === 'gantt' ? 'on' : ''}" data-a="v" data-v="gantt">간트 · 일정</button><button role="tab" aria-selected="${S.v === 'kanban'}" class="${S.v === 'kanban' ? 'on' : ''}" data-a="v" data-v="kanban">칸반 보드</button></div>${p.props.length ? `<div class="say"><p><b>AI가 제안한 할 일과 일정이 ${p.props.length}개 있어요.</b><br>점선으로 표시했어요. 걸리는 날은 짐작이니 담당자와 확인해 주세요.</p>${btn('모두 넣기', 'pall', 'p')}${btn('모두 빼기', 'pnone')}</div>` : ''}${F.unsure(p).length ? `<div class="say w"><p><b>아직 모르는 필수 항목이 있어요.</b>${todo(p)}</p>${btn('채우러 가기', 'fill')}</div>` : ''}`; };
const empty = p => `<div class="emp"><b>아직 할 일이 없어요</b><p>상담한 내용으로 태슬이 나눠 드리거나, 아래에서 직접 추가할 수 있어요.</p>${btn('상담 내용으로 할 일 나누기', 'split', 'p', busy[p.id] || AI.on === false ? 'disabled' : '')}</div>`;
const addT = p => `<div class="ad"><input class="in" id="tadd" aria-label="새 할 일" placeholder="새 할 일 이름">${btn('할 일 추가', 'tadd')}</div>${minutesH(p)}`;
const minutesH = p => `<details class="card" ${p.cands.length || mtext[p.id] || mmsg[p.id] ? 'open' : ''}><summary>회의록에서 할 일 뽑기</summary><textarea class="in" rows="5" id="mtext" maxlength="10000" aria-label="회의록" placeholder="회의록 글을 붙여 넣어 주세요">${esc(mtext[p.id])}</textarea><div class="ad">${btn(busy[p.id] === 'minutes' ? '읽고 있어요' : '할 일 후보 찾기', 'mpull', 'p', busy[p.id] ? 'disabled' : '')}</div>${mmsg[p.id] ? `<p class="odd" role="status">${mmsg[p.id]}</p>` : ''}
 ${p.cands.length ? `${p.cands.map((c, j) => `<label class="ck"><input type="checkbox" data-c="cands.${j}" ${c.on ? 'checked' : ''}><span>${esc(c.n)}<span>${esc(c.owner || '담당자 없음')} · ${c.due ? md(c.due) + '까지' : '기한 없음'}</span></span></label>`).join('')}<div class="ad">${btn('고른 것만 할 일로 넣기', 'mok', 'p')}${btn('후보 모두 지우기', 'mclear')}</div>` : ''}<p class="note">이름이 아닌 전화번호, 이메일, 주민등록번호가 있으면 AI로 보내지 않아요.</p></details>`;
async function pull(p) {
  const text = (mtext[p.id] || '').trim(); if (busy[p.id]) return; if (!text) { mmsg[p.id] = '회의록 글을 먼저 붙여 넣어 주세요.'; return show(); }
  busy[p.id] = 'minutes'; mmsg[p.id] = ''; show();
  try { p.cands = (await call(p, 'minutes', text)).items.map(x => ({ ...x, on: 0 })); if (!p.cands.length) mmsg[p.id] = '할 일로 보이는 것을 찾지 못했어요. 위에서 직접 추가해 주세요.'; }
  catch (e) { mmsg[p.id] = e === 'off' ? 'AI 키가 없어서 회의록을 읽을 수 없어요. 위의 칸에서 할 일을 직접 추가해 주세요.' : WHY[e] || WHY.error; }
  delete busy[p.id]; save(); show();
}
function range(p) { const l = [...p.tasks, ...p.props], a = l.length ? Math.min(dn(today()), ...l.map(t => dn(t.s))) : dn(today()), b = Math.max(a + 41, ...l.map(t => dn(t.e) + 28)); const r = [monday(a), b + 1]; const w = Math.max(DPX[gz], ((Math.max(500, $('doc').clientWidth - 320)) / (r[1] - r[0]))); return [...r, gz === 'w' ? DPX.w : w]; }
function gantt(p) {
  if (!p.tasks.length && !p.props.length) return ghead(p) + empty(p) + addT(p);
  const [A, B, px] = range(p), W = (B - A) * px, x = s => (dn(s) - A) * px, wd = (s, e) => Math.max(8, (dn(e) - dn(s) + 1) * px - 2), T = teams(p), allOpen = T.every(t => !fold[t]);
  let tk = ''; for (let d = A; d < B;) { const u = new Date(d * 864e5), y = u.getUTCFullYear(), m = u.getUTCMonth(), n = gz === 'w' ? d + 7 : Date.UTC(y, gz === 'q' ? m - m % 3 + 3 : m + 1, 1) / 864e5, lab = gz === 'w' ? md(ds(d)) : (d === A || !m ? String(y).slice(2) + '년 ' : '') + (gz === 'q' ? Math.floor(m / 3) + 1 + '분기' : m + 1 + '월'); tk += `<span class="tk" style="left:${(d - A) * px}px;width:${(Math.min(n, B) - d) * px}px;overflow:hidden">${(Math.min(n, B) - d) * px > 34 ? lab : ''}</span>`; d = n; }
  const lines = tk.replace(/>[^<]+</g, '><');
  const bar = t => { const pr = p.props.find(q => q.of === t.id), l = late(t), b = t.b && t.b[1] !== t.e ? dn(t.e) - dn(t.b[1]) : 0, w = wd(t.s, t.e), end = x(t.s) + w + 6, lb = t.st === 3 ? '완료' : `${COL[t.st]} ${t.pr}%`, inside = w > 78, tags = [inside ? '' : `<span class="gx" style="position:static">${lb}</span>`, l ? `<span class="gx w" style="position:static">마감 ${dn(today()) - dn(t.e)}일 지남</span>` : b ? `<span class="gx ${b > 0 ? 'w' : 'a'}" style="position:static">${b > 0 ? '+' : ''}${b}일 ${b > 0 ? '늦춤' : '당김'}</span>` : ''].join('');
    return `<div class="gr ${sel === t.id ? 'sel' : ''}"><button class="gn" data-a="sel" data-i="${t.id}"><span>${esc(t.n)} <span class="s">${ow(t)}</span></span></button><div class="gl" style="width:${W}px">${lines}<div class="br ${pr ? 'gh' : ''}" tabindex="0" aria-label="${esc(t.n)} ${md(t.s)}~${md(t.e)}, 방향키로 옮기기" data-i="${t.id}" title="${md(t.s)} ~ ${md(t.e)}" style="left:${x(t.s)}px;width:${w}px"><i data-e="s"></i>${inside ? lb : ''}<i data-e="e"></i></div>${pr ? `<div class="br pp" data-a="sel" data-i="${pr.id}" style="left:${x(pr.s)}px;width:${wd(pr.s, pr.e)}px"></div><span class="gx a" style="left:${x(pr.s) + wd(pr.s, pr.e) + 6}px">AI 제안 · ${diff(t, pr)}</span>` : `<span style="position:absolute;top:10px;left:${end}px;display:flex;gap:4px">${tags}</span>`}</div></div>`; };
  const prop = q => `<div class="gr ${sel === q.id ? 'sel' : ''}"><button class="gn" data-a="sel" data-i="${q.id}"><span>${esc(q.n)} <span class="s">제안</span></span></button><div class="gl" style="width:${W}px">${lines}<div class="br pp" data-a="sel" data-i="${q.id}" title="${md(q.s)} ~ ${md(q.e)}" style="left:${x(q.s)}px;width:${wd(q.s, q.e)}px"></div><span class="gx a" style="left:${x(q.s) + wd(q.s, q.e) + 6}px">AI 제안</span></div></div>`;
  const by = (a, b) => a.s < b.s ? -1 : a.s > b.s ? 1 : 0;
  return ghead(p) + `<div class="gb"><span class="s">${md(ds(A))} ~ ${md([...p.tasks, ...p.props].map(t => t.e).sort().at(-1))} · 팀 ${T.length}개 · 할 일 ${p.tasks.length}개${p.f.end ? ` · 끝내야 하는 날 ${md(p.f.end)}` : ''}</span>${btn(allOpen ? '모두 접기' : '모두 펼치기', 'foldall')}<div class="seg" role="group" aria-label="보기">${[['w', '주'], ['m', '월'], ['q', '분기']].map(([k, n]) => `<button class="${gz === k ? 'on' : ''}" aria-pressed="${gz === k}" data-a="gz" data-v="${k}">${n}</button>`).join('')}</div>${btn('오늘로', 'today')}</div>
  <div class="gt0" id="gt"><div class="gi" style="width:calc(var(--gw) + ${W}px)"><div class="gr"><span class="gn">팀 · 할 일 · 담당</span><div class="gl" style="width:${W}px">${tk}</div></div>${T.map(n => { const l = p.tasks.filter(t => (t.team || '팀 미정') === n).sort(by), q = p.props.filter(t => !t.of && (t.team || '팀 미정') === n).sort(by), a = [...l, ...q], s = a.map(t => t.s).sort()[0], e = a.map(t => t.e).sort().at(-1); return `<div style="${pal(n)}"><div class="gr grp"><button class="gn" data-a="fold" data-v="${esc(n)}" aria-expanded="${!fold[n]}"><span aria-hidden="true">${fold[n] ? '▸' : '▾'}</span><span class="tc">${esc(n)}</span><span class="s">${a.length}개</span></button><div class="gl" style="width:${W}px">${lines}<span class="sm" style="left:${x(s)}px;width:${wd(s, e)}px"></span></div></div>${fold[n] ? '' : l.map(bar).join('') + q.map(prop).join('')}</div>`; }).join('')}<span class="td" style="left:calc(var(--gw) + ${x(today()) + px / 2}px)" title="오늘"></span></div></div><p class="note" style="margin:8px 0 0">세로선은 오늘이에요. 막대를 끌면 날짜가 옮겨지고, 양 끝을 끌면 시작일과 마감일이 바뀌어요.</p>${addT(p)}${detail(p)}`;
}
function detail(p) {
  const q = p.props.find(t => t.id === sel), t = p.tasks.find(t => t.id === sel); if (q) return `<div class="card" id="dt"><h2>AI 제안: ${esc(q.n)}</h2><p>${md(q.s)} ~ ${md(q.e)} · ${esc(q.team)}${q.doc ? ` · 넘길 것 ${esc(q.doc)}` : ''}</p><p class="s">${esc(q.why)}</p><div class="ad">${btn('넣기', 'pok', 'p', `data-i="${q.id}"`)}${btn('빼기', 'pno', 'l', `data-i="${q.id}"`)}</div></div>`;
  if (!t) return ''; const o = p.tasks.filter(x => x !== t), pv = o.filter(x => x.e < t.s).sort((a, b) => a.e < b.e ? 1 : -1)[0], nx = o.filter(x => x.s > t.e).sort((a, b) => a.s < b.s ? -1 : 1)[0], c = (x, l) => x ? `<button data-a="sel" data-i="${x.id}"><span>${l}</span><b>${esc(x.n)}</b><span>${(x.owner ? ow(x) : esc(x.team))} · ${md(x.s)}~${md(x.e)}</span></button>` : `<div><span>${l}</span>없음</div>`, I = (k, n, ty = 'text') => `<div class="fd"><label for="t-${k}">${n}${k === 'owner' ? ' ' + agTag(p, t) : ''}</label><input class="in" type="${ty}" id="t-${k}" data-tk="${k}" value="${esc(t[k])}" ${ty === 'number' ? (k === 'pr' ? 'min="0" max="100"' : 'min="0"') : ''} ${k === 'owner' ? 'list="dl-owner"' : ''}></div>`;
  return `<div class="card" id="dt"><div class="flow">${c(pv, '앞 할 일')}<div class="me"><span>고른 할 일</span><b>${esc(t.n)}</b><span>${ow(t)} · ${md(t.s)}~${md(t.e)}</span></div>${c(nx, '다음 할 일')}</div><div class="g4">${I('n', '할 일')}${I('team', '팀')}${I('owner', '담당자')}${I('doc', '끝나면 넘길 것')}${I('s', '시작일', 'date')}${I('e', '마감일', 'date')}<div class="fd"><label for="t-st">상태</label><select class="in" id="t-st" data-tk="st">${COL.map((x, j) => `<option value="${j}" ${t.st === j ? 'selected' : ''}>${x}</option>`).join('')}</select></div>${I('pr', '진행률(%)', 'number')}${I('h', '예상 시간(시간)', 'number')}<div class="fd"><label for="t-after">먼저 끝나야 하는 일</label><select class="in" id="t-after" data-tk="after"><option value="">없음</option>${p.tasks.filter(x => x !== t).map(x => `<option value="${x.id}" ${t.after === x.id ? 'selected' : ''}>${esc(x.n)}</option>`).join('')}</select></div></div>${ownerList(p)}<div class="ad">${btn('할 일 삭제', 'tdel', 'l', `data-i="${t.id}"`)}${btn('닫기', 'sel', 'l', 'data-i=""')}</div></div>`;
}
const kanban = p => ghead(p) + (p.tasks.length ? `<div class="kb">${COL.map((c, k) => { const l = p.tasks.filter(t => t.st === k).sort((a, b) => a.e < b.e ? -1 : 1); return `<div data-col="${k}"><h3>${c} ${l.length}</h3><ul>${l.map(t => `<li draggable="true" data-i="${t.id}" style="${pal(t.team)}"><button class="lk" data-a="sel" data-i="${t.id}" style="padding:0;color:inherit">${esc(t.n)}</button><p>${esc(t.team)} · ${ow(t)} · ${md(t.e)}까지</p>${late(t) ? '<span class="tag w">늦음</span>' : ''}<div><button class="ix" data-a="mv" data-i="${t.id}" data-d="-1" ${k ? '' : 'disabled'} aria-label="${esc(t.n)} 이전 상태로">◀</button><button class="ix" data-a="mv" data-i="${t.id}" data-d="1" ${k < 3 ? '' : 'disabled'} aria-label="${esc(t.n)} 다음 상태로">▶</button></div></li>`).join('')}</ul></div>`; }).join('')}</div>` : empty(p)) + addT(p) + detail(p);

/* 대시보드 */
const prow = p => `<div style="display:flex;align-items:center"><button class="rw" data-a="open" data-i="${p.id}"><span class="g"><b>${esc(title(p))}${p.sample ? ' <span class="tag">가상 예시</span>' : ''}</b><span>${stage(p)}${p.f.end ? ` · ${md(p.f.end)}까지` : ''}</span></span><span class="tag ${{ '설정 중': 'w', '중단': 'z', '끝남': 'z' }[F.state(p)] || ''}">${F.state(p)}</span></button><button class="ix" data-a="del" data-i="${p.id}" aria-label="${esc(title(p))} 삭제">✕</button></div>`;
const home = () => { const on = S.ps.filter(p => F.state(p) === '진행 중'), t = on.flatMap(p => p.tasks.filter(t => t.st < 3).map(t => [p, t])).sort((a, b) => a[1].e < b[1].e ? -1 : 1), near = t.filter(([, x]) => dn(x.e) - dn(today()) <= 3), wk = S.ps.flatMap(p => p.log.filter(l => l[0] >= ds(dn(today()) - 6)).map(l => [...l, p])).sort((a, b) => b[0].localeCompare(a[0])); // 같은 날은 최신 줄이 먼저
  const al = S.ps.flatMap(p => F.alerts(p, today()).map(x => [p, x])).filter(([, x]) => prefs.lateAlert || !x.t.startsWith('마감이 지난'));
  const mine = F.mine(t, myName).slice(0, 6).map(([p, x]) => `<button class="rw" data-a="task" data-i="${x.id}" data-p="${p.id}"><span class="g"><b>${esc(x.n)}</b><span>${esc(title(p))} · ${ow(x)}</span></span><time>${late(x) ? '<span class="tag w">늦음</span> ' : ''}${md(x.e)}</time></button>`);
  const nameH = `<div class="ad" style="margin:0 0 8px"><input class="in" id="myname" value="${esc(myName)}" aria-label="내 이름" placeholder="내 이름" maxlength="30">${btn('저장', 'myname')}</div>${myName ? '' : '<p class="note" style="margin-bottom:6px">내 이름을 적으면 내 일만 보여요.</p>'}`;
  return hd('대시보드', `${md(today())} · 오늘 확인할 일과 프로젝트예요.`, btn('새 프로젝트', 'new', 'p')) + keyWarn() + (S.ps.length ? `${al.length ? `<div class="sec"><h2>알릴 일</h2></div>${al.map(([p, x]) => `<div class="say w" style="margin-bottom:8px"><p>'${esc(title(p))}' ${x.t}.</p>${btn('확인하기', 'see', 'l', `data-i="${p.id}" data-v="${x.v}"`)}</div>`).join('')}` : ''}<ul class="nums" style="margin-top:14px"><li><span>진행 중인 프로젝트</span><strong>${on.length}</strong></li><li><span>남은 할 일</span><strong>${t.length}</strong></li><li><span>3일 안에 마감이거나 지난 일</span><strong>${near.length}</strong></li><li><span>최근 7일 결정과 변경</span><strong>${wk.length}</strong></li></ul><div class="col"><div><div class="sec"><h2>내가 할 일</h2></div>${nameH}${mine.join('') || `<p class="s">${myName ? '내 이름으로 맡은 할 일이 없어요.' : '지금 할 일이 없어요.'}</p>`}</div><div><div class="sec"><h2>프로젝트</h2></div>${[...S.ps].reverse().map(prow).join('')}</div></div>${wk.length ? `<div class="sec" style="margin-top:22px"><h2>최근 결정과 변경</h2></div><table class="tb"><tbody>${wk.slice(0, 6).map(([d, x, p]) => `<tr><td style="width:80px">${md(d)}</td><td>${esc(x)}</td><td class="s">${esc(title(p))}</td></tr>`).join('')}</tbody></table>` : ''}` : `<div class="emp"><b>아직 프로젝트가 없어요</b><p>받은 일을 적으면 태슬이 물어보면서 정리해요.</p>${btn('새 프로젝트', 'new', 'p')}</div>`) + `<p class="note" style="margin-top:24px">프로젝트는 이 브라우저에만 저장돼요. 다른 기기에서는 보이지 않아요.</p>`; };

/* ---------- 관리자: 프로젝트와 에이전트 (F27~F29). 권한(F30)과 문서(F31~F33)는 로그인·저장 뒤 ---------- */
const rgIn = (id, label, v, x = '') => `<input class="in" id="${id}" value="${esc(v)}" aria-label="${label}" placeholder="${label}" ${x}>`;
const rgErr = () => rgMsg ? `<p class="odd" role="alert">${rgMsg}</p>` : '';
const rgRow = (a, j) => rgEd === j ? `<li style="display:block"><div class="ad wr">${rgIn('age', '에이전트 이름', rgDraft.n, 'maxlength="40"')}${rgIn('ager', '맡는 일', rgDraft.role, 'maxlength="80"')}${btn('저장', 'rgsave', 'p')}${btn('취소', 'rgcancel')}</div>${rgErr()}</li>`
  : `<li><span class="g"><b>${esc(a.n)}</b><span class="s" style="display:block">${esc(a.role) || '맡는 일을 적지 않았어요'}</span></span>${agState(a.n)}<button class="lk" data-a="rgedit" data-j="${j}" aria-label="${esc(a.n)} 고치기">고치기</button><button class="lk" data-a="rgoff" data-j="${j}" aria-label="${esc(a.n)} ${a.off ? '다시 사용' : '사용 중지'}">${a.off ? '다시 사용' : '사용 중지'}</button></li>`;
const adminView = () => hd('관리자', '프로젝트와 에이전트를 한곳에서 관리해요.', back && back !== 'home' && P() ? btn('← 돌아가기', 'v', 'l', `data-v="${back}"`) : '')
  + '<div class="say w"><p><b>권한 구분 없음</b><br>로그인 전이라 이 브라우저를 쓰는 사람은 누구나 들어올 수 있어요. 승인과 결정은 여기서 바꾸지 않아요.</p></div>'
  + `<div class="sec"><h2>프로젝트</h2>${btn('새 프로젝트', 'new', 'p')}</div>${[...S.ps].reverse().map(p => `<button class="rw" data-a="open" data-i="${p.id}"><span class="g"><b>${esc(title(p))}</b><span>${p.f.end ? `기한 ${md(p.f.end)}` : '기한 없음'}</span></span><span class="tag">${F.state(p)}</span></button>`).join('') || '<p class="s">아직 프로젝트가 없어요.</p>'}`
  + `<h3>에이전트</h3><ul class="ls wr">${rg.map(rgRow).join('') || '<li class="s">아직 등록한 에이전트가 없어요</li>'}</ul><div class="ad wr">${rgIn('agn', '새 에이전트 이름', rgEd < 0 ? rgDraft.n : '', 'maxlength="40"')}${rgIn('agr', '새 에이전트가 맡는 일', rgEd < 0 ? rgDraft.role : '', 'maxlength="80"')}${btn('등록', 'rgadd')}</div>${rgEd < 0 ? rgErr() : ''}<p class="note">등록한 에이전트는 프로젝트의 "팀과 에이전트"에서 골라요. 아직 실제로 일하지 않아요.</p>`;
const adminLi = () => `<li><button class="st ${S.v === 'admin' ? 'now' : ''}" ${S.v === 'admin' ? 'aria-current="page"' : ''} data-a="v" data-v="admin"><span>관리자</span></button></li>`;

function side() {
  const p = P(), me = (v, n) => `<li><button class="st ${S.v === v ? 'now' : ''}" ${S.v === v ? 'aria-current="page"' : ''} data-a="v" data-v="${v}"><span>${n}</span></button></li>`;
  $('lnb').innerHTML = `<button class="logo" data-a="home" aria-label="대시보드로"><svg width="34" height="34"><use href="#ic"/></svg>태슬</button><p class="wsn">${esc(prefs.name)}</p>` + (NOPROJ.includes(S.v) ? `<ol><li><button class="st ${S.v === 'home' ? 'now" aria-current="page' : ''}" data-a="home"><span>대시보드</span></button></li>${me('queue', `승인 대기열${qItems().length ? ` · ${qItems().length}` : ''}`)}${me('load', '일정·업무량')}${adminLi()}${me('prefs', '설정')}</ol>`
    : S.v === 'setup' || !p.started ? `<ol>${ST.map((s, j) => { const m = j < p.i && F.need(p, j).length, now = S.v === 'setup' && j === p.i, c = now ? 'now' : m ? 'bad' : j < p.i ? 'done' : ''; return `<li><button class="st ${c}" data-a="to" data-j="${j}" ${j > p.i ? 'disabled' : ''} aria-label="${nm(j)}"><i>${m ? '!' : j < p.i ? '✓' : icon(j)}</i><span>${s.n}</span></button></li>`; }).join('')}</ol>`
    : `<ol><li><button class="st" data-a="home"><span>← 대시보드</span></button></li>${me('queue', '승인 대기열')}</ol><p class="pn" style="margin-top:12px">${esc(title(p))}</p><p class="gt">관리</p><ol>${me('gantt', '간트 · 일정')}${me('kanban', '칸반 보드')}${me('team', '팀과 에이전트')}${me('log', '결정·변경 이력')}</ol><p class="gt">마무리 · 10~13단계</p><ol>${me('close', '프로젝트 종료')}${me('outs', '산출물 등록')}${me('rep', '종료 보고')}${me('retro', '팀별 회고')}</ol><p class="gt">설정</p><ol>${me('sum', '설정 기록')}${adminLi()}</ol>`);
}
const WAIT = { chat: '생각하고 있어요', analyze: '어떤 숫자를 볼지 고르고 있어요', read: '계산한 표를 읽고 있어요', hyps: '가설을 정리하고 있어요', board: '일정을 살펴보고 있어요', report: '보고서를 쓰고 있어요', prd: '요구사항을 정리하고 있어요' };
function chat(p) {
  const set = S.v === 'setup', l = set ? p.talk : p.btalk, w = busy[p.id], mine = w && (w === 'board') === !set, lu = l.map(m => m[0]).lastIndexOf(1), lg = l.map(m => m[0]).lastIndexOf(2);
  const mineAt = l.flatMap((m, j) => m[0] === 1 ? [j] : []), cut = mineAt.length > 2 ? mineAt.at(-2) : 0, open = logAll === S.cur + set; // 390px 에서는 최근 2턴보다 앞을 접는다
  $('hb').textContent = set ? '되돌리기' : '닫기'; $('hb').disabled = set && (!hist.length || !!w);
  const who = j => j && l[j - 1][0] !== 1 ? '' : `<div class="who${j < cut ? ' past' : ''}"><svg width="24" height="24" aria-hidden="true"><use href="#ic"/></svg>태슬</div>`; // 답 묶음의 첫 답 위에만
  $('log').className = open ? 'all' : '';
  $('log').innerHTML = (cut ? `<button class="lk more" data-a="more" aria-expanded="${open}">이전 대화 ${open ? '접기' : '보기'}</button>` : '') + (l.length ? '' : '<p>일정에 대해 말씀해 주세요. 예: 개발을 일주일 미뤄 줘</p>') + l.map((m, j) => `${m[0] === 1 ? '' : who(j)}<p class="${['', 'u', 'g', 'e'][m[0]]} ${j < lu && j !== lg ? 'old' : ''}${j < cut ? ' past' : ''}">${m[0] === 2 ? `<b>${esc(m[1]).replace(/^(\d)단계 /, '<i>$1</i>')}</b>${esc(m[2])}` : esc(m[1])}${m[0] ? '' : oddT(m[2])}</p>`).join('') + (mine ? `${who(l.length)}<div class="wait">${WAIT[w]}<i></i><i></i><i></i><small>조금만 기다려 주세요</small></div>` : '');
  const er = l.at(-1), op = w ? [] : p[set ? 'opts' : 'bopts'];
  $('ch').innerHTML = !w && er && er[0] === 3 && er[3] ? btn('다시 시도', 'retry', 'p') : op.map((c, j) => btn(esc(c), 'say', 'l', `data-j="${j}"`)).join('');
  $('t').disabled = !!w; $('t').placeholder = w ? '답을 기다리고 있어요' : '태슬에게 말하기'; $('log').scrollTop = 1e6;
}
const VIEW = { home, setup, gantt, kanban, sum, team: teamView, log: logView, close: closeView, outs: outsView, rep: repView, retro: retroView, admin: adminView, queue, load: sched, prefs: prefsView };
function show() {
  const st = S.v === 'new', p = P(); $('start').hidden = !st; $('app').hidden = st; if (st) return; if (!p && !NOPROJ.includes(S.v)) S.v = 'home';
  const tk = S.v === 'setup' || (['gantt', 'kanban'].includes(S.v) && p.talkOpen); $('app').className = (tk ? 'talk ' : '') + (S.v === 'setup' ? 'setup' : ''); $('chat').hidden = !tk; $('doc').style.setProperty('--gw', '230px'); side();
  const y = $('doc').scrollTop, gx = $('gt')?.scrollLeft; const warn = flash ? `<div class="warnbar" role="alert" style="position:sticky;top:0;z-index:6">${flash}</div>` : ''; flash = ''; $('doc').innerHTML = warn + (saveBad ? '<div class="warnbar">브라우저 저장 공간이 부족해서 저장하지 못했어요. [설정 기록]에서 내려받아 두세요.</div>' : '') + VIEW[S.v](p); $('doc').scrollTop = y; if ($('gt') && gx !== undefined) $('gt').scrollLeft = gx; if (tk) chat(p);
  docv();
}
const commit = () => { save(); show(); };

let qfil = 'all', qsel = '', qmode = '', qdraft = null, qconf = '', qlast = null, qwhy = '', lw = 2, lwho = '', lmsg = '';
/* ---------- 설정 (T004 5). 바로 저장하고 이 브라우저에만 둔다 ---------- */
let prefs = { name: '내 작업공간', dayHours: 8, lateAlert: 1, weekStart: 1, theme: 'auto' };
try { prefs = { ...prefs, ...JSON.parse(localStorage.getItem(KEY + '-prefs') || '{}') }; } catch (e) { /* 깨졌으면 기본값 */ }
// API 연결 지점: 설정 저장. 서버 저장으로 바꿀 때 이 한 곳만 바꾼다
const savePrefs = () => { try { localStorage.setItem(KEY + '-prefs', JSON.stringify(prefs)); } catch (e) { saveBad = true; } };
const applyTheme = () => { const dark = prefs.theme === 'dark' || (prefs.theme === 'auto' && !!globalThis.matchMedia?.('(prefers-color-scheme: dark)').matches); document.documentElement?.setAttribute('data-theme', dark ? 'dark' : 'light'); };

/* ---------- 승인 대기열 · 일정·업무량 (T004 3, 4) ---------- */
const LIVE = ['설정 중', '진행 중'], LPX = 26, NOPROJ = ['home', 'admin', 'queue', 'load', 'prefs'], hr = n => Math.round(n * 10) / 10, okDate = F.okDate;
const live = () => S.ps.filter(p => LIVE.includes(F.state(p))), allT = () => live().flatMap(p => p.tasks), weekA = () => F.weekOf(today(), +prefs.weekStart), pvo = p => ({ dayHours: prefs.dayHours, ws: +prefs.weekStart, end: p.f.end || '', proj: p.tasks });
const qItems = () => live().flatMap(p => p.props.map(q => ({ p, q }))), qFind = id => qItems().find(x => x.q.id === id), qpv = (p, q) => F.preview(allT(), q, pvo(p));
const kind = (p, q) => { const t = q.of ? p.tasks.find(x => x.id === q.of) : null; return { t, n: !t, d: !t || t.s !== q.s || t.e !== q.e, w: !!t && (t.owner || '') !== (q.owner || '') }; };
const qUrg = (p, q) => { const t = kind(p, q).t; return (!!t && dn(t.e) - dn(today()) <= 3) || dn(q.e) - dn(today()) <= 3; };
const QF = [['all', '전체'], ['urgent', '급함'], ['sched', '일정'], ['owner', '담당'], ['new', '새 할 일']];
const qPass = (p, q, k = qfil) => { const x = kind(p, q); return k === 'all' || (k === 'urgent' ? qUrg(p, q) : k === 'sched' ? x.d && !x.n : k === 'owner' ? x.w : x.n); };
const qEff = (p, q) => qmode === 'edit' && qdraft && qdraft.id === q.id ? { ...q, ...qdraft } : q;
const pname = t => esc(S.ps.find(p => p.tasks.some(x => x.id === t.id))?.f.name || '');
const dd = (a, b) => (okDate(a) && okDate(b)) ? `${Math.round(dn(b) - dn(a)) > 0 ? '+' : ''}${Math.round(dn(b) - dn(a))}일` : '—';
const pushNotes = (p, id) => F.push(p.tasks, id).forEach(([x, a, b, c, e]) => { const q = p.tasks.find(y => y.id === x); q.b ||= [a, b]; note(p, `'${q.n}' 뒤로 밀림: ${md(a)}~${md(b)} → ${md(c)}~${md(e)}`); });
// 승인과 반려. 되돌리기를 위해 바꾸기 전 모습을 남긴다
function approveProp(p, q, qq, pv, edited) {
  const t = p.tasks.find(x => x.id === q.of), did = [];
  if (!t) did.push(`할 일 '${qq.n}' 추가`); else { if (pv.changed.some(c => c[0] === t.id)) did.push('일정 바꾸기'); if ((qq.owner || '') !== (t.owner || '')) did.push('담당자 바꾸기'); }
  if (pv.moved.length) did.push(`뒤 할 일 ${pv.moved.length}개 밀기`);
  const json = JSON.stringify(p);
  if (accept(p, { ...q, ...qq }) === false) return false;
  qlast = { pid: p.id, json, id: q.id, n: qq.n, did };
  (p.decided ||= []).push({ id: q.id, n: qq.n, act: edited ? '고쳐서 승인' : '승인', who: myName || '이름 없음', at: today(), did });
  note(p, `제안 ${edited ? '고쳐서 승인' : '승인'}(${myName || '이름 없음'}): ${did.join(', ')}`);
  return true;
}
const qcard = (p, q) => { const x = kind(p, q), pv = qpv(p, q), on = qsel === q.id, act = q.by || '태슬';
  const what = x.n ? `'${esc(q.n)}' 할 일 추가` : `'${esc(x.t.n)}' ${x.d && x.w ? '일정과 담당 바꾸기' : x.d ? '일정 바꾸기' : x.w ? '담당 바꾸기' : '내용 바꾸기'}`;
  return `<li class="qc ${on ? 'on' : ''}"><button class="qp" data-a="pickq" data-i="${q.id}" aria-pressed="${on}"><span class="s">${esc(act)} 제안 · ${md(q.at)}${p.sample ? ' <span class="tag">가상 예시</span>' : ''}</span><span class="s">${esc(title(p))}</span><b>${what}</b><span class="qn3"><span><i>새 마감</i>${md(q.e)}</span><span><i>마감</i>${pv.endOk ? '지킴' : '넘김'}</span><span><i>가장 바쁜 주</i>${pv.wk.after ? `${hr(pv.wk.after.hours)}/${pv.wk.after.cap}시간` : '없음'}</span></span><span class="s">${esc(q.why || '근거를 적지 않았어요.')}</span></button><div class="ad">${btn('비교', 'qcmp', 'l', `data-i="${q.id}"`)}${btn('고치기', 'qedit', 'l', `data-i="${q.id}"`)}${btn('승인하기', 'qok', on ? 'p' : '', `data-i="${q.id}"`)}</div></li>`; };
const qmid = (p, q, pv, x) => { // 현재안(점선)과 제안안(채움)을 같은 줄에. 따라 밀리는 일도 함께
  const rows = [x.t ? { n: x.t.n, cur: [x.t.s, x.t.e], pr: [q.s, q.e] } : { n: q.n, cur: null, pr: [q.s, q.e] }], all = allT();
  pv.moved.forEach(([id, s0, e0, s1, e1]) => { const o = all.find(y => y.id === id); if (o) rows.push({ n: o.n, cur: [s0, e0], pr: [s1, e1], tag: '밀림' }); });
  const s0 = rows.flatMap(r => [r.pr[0], r.cur?.[0]]).filter(Boolean).sort(), e0 = rows.flatMap(r => [r.pr[1], r.cur?.[1]]).filter(Boolean).sort();
  const a = dn(s0[0]) - 2, b = dn(e0.at(-1)) + 3, pc = s => ((dn(s) - a) / (b - a) * 100).toFixed(2) + '%', wc = (s, e) => (Math.max(1, dn(e) - dn(s) + 1) / (b - a) * 100).toFixed(2) + '%';
  const bar = (s, e, c) => `<i class="qb ${c}" style="left:${pc(s)};width:${wc(s, e)}" title="${c === 'cur' ? '현재' : '제안'} ${md(s)}~${md(e)}"></i>`;
  return `<div class="qg" role="img" aria-label="현재안과 제안안 막대">${rows.map(r => `<div class="qgr"><span>${esc(r.n)}${r.tag ? ` <span class="tag w">${r.tag}</span>` : ''}</span><div class="qgl">${r.cur ? bar(r.cur[0], r.cur[1], 'cur') : ''}${bar(r.pr[0], r.pr[1], 'pr')}</div></div>`).join('')}</div>`
    + `<p class="qbd">${[pv.moved.length ? `<span class="tag w">뒤 할 일 ${pv.moved.length}개 밀림</span>` : '', pv.endOk ? '' : '<span class="tag d">마감 넘김</span>', pv.over ? '<span class="tag d">과부하</span>' : '', x.d ? '<span class="tag w">일정 바뀜</span>' : '', x.w ? '<span class="tag w">담당 바뀜</span>' : ''].join('') || '<span class="s">바뀌는 것이 없어요</span>'}</p>`; };
const qcmp = (p, q, pv, x) => { const o = x.t || {}, w = pv.wk; const row = (k, a, b, d) => `<tr><th>${k}</th><td class="n">${a}</td><td class="n">${b}</td><td class="n">${d}</td></tr>`;
  return `<table class="tb" aria-label="현재안과 제안안 비교"><thead><tr><th>항목</th><th class="n">현재</th><th class="n">제안</th><th class="n">차이</th></tr></thead><tbody>${x.n ? '' : row('시작', md(o.s), md(q.s), dd(o.s, q.s)) + row('마감', md(o.e), md(q.e), dd(o.e, q.e))}${row('담당자', esc(o.owner || '없음'), esc(q.owner || '없음'), (o.owner || '') === (q.owner || '') ? '같음' : '바뀜')}${row('예상 시간', o.h === undefined || o.h === '' ? '미정' : `${o.h}시간`, q.h === undefined || q.h === '' ? '미정' : `${q.h}시간`, '')}${row('가장 바쁜 주', w.before ? `${hr(w.before.hours)}/${w.before.cap}시간` : '—', w.after ? `${hr(w.after.hours)}/${w.after.cap}시간` : '—', '')}${row('전체 마감', pv.endBefore ? '지킴' : '넘김', pv.endOk ? '지킴' : '넘김', '')}</tbody></table>`; };
const qdet = (p, q, pv, x) => {
  if (qmode === 'edit' && qdraft) return `<div class="card" id="qdt"><h2>고치기</h2><div class="fm">${[['n', '할 일 이름', 'text'], ['owner', '담당자', 'text'], ['s', '시작일', 'date'], ['e', '마감일', 'date'], ['h', '예상 시간(시간)', 'number']].map(([k, n, ty]) => `<div class="fd"><label for="qe-${k}">${n}</label><input class="in" id="qe-${k}" type="${ty}" data-q="${k}" value="${esc(qdraft[k] ?? '')}" ${ty === 'number' ? 'min="0" max="200"' : ''}></div>`).join('')}</div><p class="note">고친 값으로 수치와 비교가 바로 다시 계산돼요.</p><div class="ad">${btn('고친 내용으로 승인', 'qok', 'p', `data-i="${q.id}"`)}${btn('취소', 'qcx')}</div></div>`;
  const t = x.t, left = t ? dn(t.e) - dn(today()) : 0, log = t ? p.log.filter(l => l[1].includes(t.n)).slice(0, 3) : [];
  return `<div class="card" id="qdt"><h2>${x.n ? esc(q.n) : esc(t.n)}</h2>${t ? `<p class="s">${COL[t.st]} · ${esc(t.owner || '담당자 없음')} · 진행 ${t.pr}%</p><p>${md(t.s)} ~ ${md(t.e)} · ${left < 0 ? `${-left}일 지남` : `${left}일 남음`}</p><p class="s">예상 시간 ${t.h === undefined || t.h === '' ? '미정' : `${t.h}시간`}${t.after ? ` · 먼저 끝나야 하는 일 ${esc(p.tasks.find(y => y.id === t.after)?.n || '')}` : ''}</p>` : `<p class="s">새 할 일 · ${esc(q.team || '팀 미정')} · ${esc(q.owner || '담당자 없음')}</p>`}
  <div class="tile"><h3>승인하면 바뀌는 것</h3><ul class="ls">${[x.d ? '일정 바꾸기' : '', pv.moved.length ? `뒤 할 일 ${pv.moved.length}개 밀기` : '', x.w ? '담당자 바꾸기' : '', x.n ? '새 할 일 넣기' : '', '이력 남기기'].filter(Boolean).map(s => `<li><span class="g">${s}</span></li>`).join('')}</ul></div>
  <button class="btn" disabled>담당자에게 메시지 보내기 · 연결 전</button>
  ${log.length ? `<h3>최근 기록</h3><ul class="ls">${log.map(l => `<li><span class="g">${md(l[0])} · ${esc(l[1])}</span></li>`).join('')}</ul>` : ''}
  ${qconf === q.id ? `<div class="say w"><div><p><b>이대로 승인하면 이런 문제가 있어요.</b></p>${pv.warn.map(w => `<p>· ${esc(w)}</p>`).join('')}<div class="ad">${btn('그래도 승인', 'qok', 'p', `data-i="${q.id}" data-f="1"`)}${btn('취소', 'qcx')}</div></div></div>` : ''}
  <div class="ad">${btn('승인하기', 'qok', 'p', `data-i="${q.id}"`)}${btn('고치기', 'qedit', 'l', `data-i="${q.id}"`)}${t ? btn('간트에서 보기', 'qgo', 'l', `data-i="${t.id}" data-p="${p.id}"`) : ''}</div>
  <div class="fd" style="margin-top:14px"><label for="qwhy">반려 이유(선택)</label><input class="in" id="qwhy" value="${esc(qwhy)}" maxlength="200"></div><div class="ad">${btn('반려', 'qno', 'o', `data-i="${q.id}"`)}</div></div>`; };
const qmet = () => { const all = allT(), wk = weekA(); return `<div class="qm"><div><strong>${qItems().length}</strong><span>결정 기다리는 제안</span></div><div><strong>${all.filter(t => t.st === 1).length}</strong><span>진행 중인 할 일</span></div><div><strong>${all.filter(late).length}</strong><span>마감 지난 일</span></div><div><strong>${S.ps.reduce((n, p) => n + (p.decided || []).filter(d => d.at >= wk && !d.undone).length, 0)}</strong><span>이번 주 결정한 제안</span></div></div>`; };
function queue() {
  const items = qItems(), pass = items.filter(({ p, q }) => qPass(p, q)), cur = items.find(x => x.q.id === qsel), curIn = pass.find(x => x.q.id === qsel);
  const cnt = k => items.filter(({ p, q }) => qPass(p, q, k)).length;
  const head = hd('승인 대기열', 'AI가 제안했어요. 결정은 직접 해요.', `${items.length ? `<span class="tag w">결정 기다리는 제안 ${items.length}개</span>` : ''}${S.ps.some(p => p.sample) ? btn('가상 예시 지우기', 'qclear') : ''}`);
  if (!items.length) return head + `<div class="emp"><b>결정할 제안이 없어요</b><p>${live().length ? '진행 중인 프로젝트에서 AI가 아직 제안한 일이 없어요.' : '설정 중이거나 진행 중인 프로젝트가 없어요.'}</p>${btn('가상 예시로 둘러보기', 'qsample', 'p')}</div>`;
  const list = `<div class="qf" role="group" aria-label="분류">${QF.map(([k, n]) => `<button aria-pressed="${qfil === k}" class="${qfil === k ? 'on' : ''}" data-a="qf" data-v="${k}">${n} ${cnt(k)}</button>`).join('')}</div>` + (pass.length ? `<ul class="qlist">${pass.map(({ p, q }) => qcard(p, q)).join('')}</ul>` : '<p class="s">이 분류에는 제안이 없어요.</p>');
  let mid = qlast ? `<div class="say"><p><b>${esc(qlast.n)}</b> 결정을 남겼어요. ${qlast.did.map(esc).join(', ')}</p>${btn('되돌리기', 'qundo', 'l')}</div>` : '', right = '';
  if (!cur) mid += '<p class="s">왼쪽에서 제안을 고르면 여기에 맥락이 보여요.</p>';
  else if (!curIn) mid += '<p class="say w">지금 고른 제안은 이 분류에 없어요. 전체를 누르면 다시 볼 수 있어요.</p>';
  else { const { p, q } = curIn, qq = qEff(p, q), x = kind(p, qq), pv = qpv(p, qq);
    mid += `<h2 class="qt">${x.n ? '새 할 일' : esc(x.t.n)} 제안</h2>${qmid(p, qq, pv, x)}${qmode === 'cmp' ? qcmp(p, qq, pv, x) : ''}`; right = qdet(p, qq, pv, x); }
  return head + `<div class="qlay"><div class="qcol">${list}</div><div class="qmid"><div class="card">${mid}</div>${qmet()}</div><div class="qdet">${right}</div></div>`;
}
// 일정·업무량: 열린 할 일, 이번 주 예약 시간, 순조로운 프로젝트 세 칸 + 사람별 날짜 표 + 간트(끌기)
const lspan = () => { const A = weekA(); return { A, B: ds(dn(A) + lw * 7 - 1) }; }, lx = (A, s, e) => ({ x: (dn(s) - dn(A)) * LPX, w: Math.max(8, (dn(e) - dn(s) + 1) * LPX - 2) });
const lsum = list => {
  const { A, B } = lspan(), L = F.load(list, A, B, prefs.dayHours, +prefs.weekStart), T = today(), wA = A, wB = ds(dn(wA) + 6), W = F.load(list, wA, wB, prefs.dayHours), open = list.filter(t => t.st < 3);
  const pn = Object.keys(W.people).filter(n => n !== '담당자 없음').length, booked = Object.values(W.days).reduce((a, b) => a + b, 0), cap = pn * prefs.dayHours * 5;
  const st = [0, 1, 2].map(k => open.filter(t => t.st === k).length), pct = (n, d) => d ? Math.round(n / d * 100) : 0;
  const run = S.ps.filter(p => F.state(p) === '진행 중'), good = run.filter(p => !p.tasks.some(late) && (!p.f.end || p.tasks.every(t => t.e <= p.f.end))), prog = run.flatMap(p => p.tasks), avg = prog.length ? Math.round(prog.reduce((a, t) => a + t.pr, 0) / prog.length) : 0;
  const days = []; for (let n = dn(A); n <= dn(B); n++) days.push(ds(n)); const names = Object.keys(L.people).sort((a, b) => a === '담당자 없음' ? 1 : b === '담당자 없음' ? -1 : a.localeCompare(b, 'ko'));
  const nd = F.workdays(T, ds(dn(T) + 14)).slice(0, 5), F5 = F.load(list, nd[0] || T, nd.at(-1) || T, prefs.dayHours), dueW = open.filter(t => t.e >= wA && t.e <= wB).sort((a, b) => a.e < b.e ? -1 : 1);
  const unsz = L.unsized ? btn(`시간 미정 ${L.unsized}개 보기`, 'lunsz', 'l') : '';
  return `<div class="lcs"><div class="fst"><span class="s">열린 할 일</span><strong>${open.length}</strong><p class="s">늦은 일 ${open.filter(late).length}개</p><div class="lbar" aria-hidden="true"><i class="a" style="width:${pct(st[0], open.length)}%"></i><i class="b" style="width:${pct(st[1], open.length)}%"></i><i class="c" style="width:${pct(st[2], open.length)}%"></i></div><p class="s">대기 ${st[0]} · 진행 ${st[1]} · 검토 ${st[2]}</p></div>
  <div><span class="s">이번 주 예약 시간</span><strong>${hr(booked)}</strong><span class="s"> / 가능 ${cap}시간</span><div class="lbar" aria-hidden="true"><i class="b" style="width:${pct(booked, cap)}%"></i></div><p class="s">${F.workdays(wA, wB).map(d => `${md(d).slice(3)} ${hr(W.days[d] || 0)}h`).join(' · ')}</p></div>
  <div><span class="s">순조로운 프로젝트</span><strong>${good.length} / ${run.length}</strong><div class="lbar" aria-hidden="true"><i class="b" style="width:${avg}%"></i></div><p class="s">할 일 평균 진행 ${avg}%</p></div></div>
  <div class="scr"><table class="tb lgrid"><thead><tr><th>사람</th>${days.map(d => `<th class="n">${md(d)}</th>`).join('')}<th class="n">합계</th></tr></thead><tbody>${names.map(n => { const per = L.people[n]; return `<tr class="${lwho && lwho !== n ? 'dim' : ''}"><th>${esc(n)}${per.over ? ' <span class="tag d">넘음</span>' : ''}</th>${days.map(d => { const h = per.days[d] || 0, o = h > prefs.dayHours; return `<td class="n${o ? ' over' : ''}">${h ? `${hr(h)}${o ? '<br><small>넘음</small>' : ''}` : ''}</td>`; }).join('')}<td class="n">${hr(per.total)}</td></tr>`; }).join('') || '<tr><td class="s">이 기간에 시간이 있는 할 일이 없어요</td></tr>'}</tbody></table></div>
  <p class="note">하루 가능 시간(${prefs.dayHours}시간)을 넘은 칸은 붉게 표시해요. ${unsz}</p>
  <div class="col"><div><h3>이번 주 마감</h3><ul class="ls">${dueW.map(t => `<li><span class="g">${md(t.e)} · ${esc(t.n)} <span class="s">${pname(t)} · ${COL[t.st]} · ${ow(t)}</span></span></li>`).join('') || '<li class="s">이번 주 마감이 없어요</li>'}</ul></div>
  <div><h3>앞으로 근무일 5일</h3><div class="scr"><table class="tb"><tbody>${names.map(n => { const per = F5.people[n], cp = prefs.dayHours * nd.length, ex = per ? per.total - cp : 0; return `<tr><th>${esc(n)}</th><td class="n">${per ? hr(per.total) : 0} / ${cp}시간</td><td class="n">${ex > 0 ? `<span class="tag d">${hr(ex)}시간 넘음</span>` : ''}</td></tr>`; }).join('') || '<tr><td class="s">근무일 5일 안에 시간이 있는 사람이 없어요</td></tr>'}</tbody></table></div></div></div>
  <p class="sr" aria-live="polite">${esc(lmsg)}</p>`;
};
const lrow = (p, t, A, W) => { const o = lx(A, t.s, t.e), dim = lwho && (t.owner || '').trim() !== lwho ? ' dim' : '';
  return `<div class="gr${dim}"><button class="gn" data-a="gopen" data-i="${t.id}" data-p="${p.id}"><span>${esc(t.n)} <span class="s">${ow(t)}</span></span></button><div class="gl" style="width:${W}px"><div class="br" tabindex="0" role="button" data-i="${t.id}" aria-label="${esc(t.n)} ${md(t.s)}~${md(t.e)}, 방향키로 옮기기" style="left:${o.x}px;width:${o.w}px;${pal(t.team)}">${esc(t.n)}</div></div></div>`; };
const lgantt = () => { const { A, B } = lspan(), W = (dn(B) - dn(A) + 1) * LPX, days = []; for (let n = dn(A); n <= dn(B); n++) days.push(ds(n));
  const head = `<div class="gr"><span class="gn">프로젝트 · 할 일 · 담당</span><div class="gl" style="width:${W}px">${days.map((d, i) => `<span class="tk" style="left:${i * LPX}px;width:${LPX}px;text-align:center">${d.slice(8)}</span>`).join('')}</div></div>`;
  const rows = live().map(p => { const ts = p.tasks.filter(t => t.e >= A && t.s <= B); return ts.length ? `<div class="gr grp"><span class="gn"><span class="tc" style="${pal(title(p))}">${esc(title(p))}</span></span><div class="gl" style="width:${W}px"></div></div>${ts.map(t => lrow(p, t, A, W)).join('')}` : ''; }).join('');
  return `${head}${rows || '<div class="emp"><b>이 기간에 할 일이 없어요</b></div>'}<span class="td" style="left:calc(var(--gw) + ${(dn(today()) - dn(A)) * LPX + LPX / 2}px)" title="오늘"></span>`; };
function sched() {
  const list = allT(), names = [...new Set(list.map(t => (t.owner || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko'));
  const ctl = `<div class="seg" role="group" aria-label="기간">${[[2, '2주'], [6, '6주']].map(([n, l]) => `<button class="${lw === n ? 'on' : ''}" aria-pressed="${lw === n}" data-a="lweek" data-v="${n}">${l}</button>`).join('')}</div><label class="s">사람 <select class="in" id="lwho" data-lwho aria-label="사람 고르기" style="width:auto"><option value="">전체</option>${names.map(n => `<option value="${esc(n)}" ${lwho === n ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>${live().length ? `<select class="in" id="lpj" aria-label="새 할 일을 넣을 프로젝트" style="width:auto">${live().map(p => `<option value="${p.id}">${esc(title(p))}</option>`).join('')}</select>${btn('새 할 일', 'lnew', 'p')}` : ''}`;
  return hd('일정·업무량', `${md(today())} · 열린 일 ${list.filter(t => t.st < 3).length} · 늦은 일 ${list.filter(late).length}`, ctl) + `<div id="lsum">${lsum(list)}</div><div class="gt0 lg" id="lgt">${lgantt()}</div><div id="lbub" class="bub" hidden></div>`;
}
// 끄는 동안: 복사본에서 따라 밀리는 일까지 계산해 막대와 합계를 바로 바꾼다. 데이터는 놓을 때 바꾼다
function lDrag(g, e) { const { A } = lspan(), cp = allT().map(x => ({ ...x })), c = cp.find(x => x.id === g.t.id); if (!c) return;
  if (g.m !== 'e') c.s = ds(dn(g.t.s) + g.d); if (g.m !== 's') c.e = ds(dn(g.t.e) + g.d);
  F.push(cp, c.id).forEach(([id, , , s, en]) => { const b = document.querySelector(`.br[data-i="${id}"]`), o = lx(A, s, en); if (b) { b.style.left = o.x + 'px'; b.style.width = o.w + 'px'; } });
  const bub = $('lbub'); if (bub) { bub.hidden = false; bub.textContent = `${md(c.s)} ~ ${md(c.e)}`; bub.style.left = e.clientX + 12 + 'px'; bub.style.top = e.clientY - 40 + 'px'; }
  const sum = $('lsum'); if (sum) sum.innerHTML = lsum(cp); }
/* ---------- 설정 화면 ---------- */
function prefsView() {
  const rd = (k, v, n) => `<label class="ck"><input type="radio" name="pf-${k}" data-pf="${k}" value="${v}" ${String(prefs[k]) === String(v) ? 'checked' : ''}><span>${n}</span></label>`;
  return hd('설정', '바꾸면 바로 저장돼요. 이 브라우저에만 저장해요.') + `<div class="fm" style="max-width:560px">
  <div class="fd"><label for="pf-name">작업공간 이름</label><input class="in" id="pf-name" data-pf="name" maxlength="30" value="${esc(prefs.name)}"></div>
  <div class="fd"><label for="pf-hours">하루 근무 시간</label><input class="in" id="pf-hours" type="number" min="1" max="24" step="0.5" data-pf="dayHours" value="${prefs.dayHours}" style="max-width:160px"><p class="note">가능 시간을 계산하는 데 써요. 1~24시간.</p></div>
  <div class="fd"><label class="ck"><input type="checkbox" data-pf="lateAlert" ${prefs.lateAlert ? 'checked' : ''}><span>지연 알림 켜기 <span>끄면 대시보드의 "마감 지난" 알림만 숨겨요.</span></span></label></div>
  <fieldset class="fd card"><legend>주 시작 요일</legend>${rd('weekStart', 1, '월요일')}${rd('weekStart', 0, '일요일')}<p class="note">일정·업무량의 첫날과 "이번 주" 숫자에 써요.</p></fieldset>
  <fieldset class="fd card"><legend>화면 밝기</legend>${rd('theme', 'auto', '기기 설정 따르기')}${rd('theme', 'light', '밝게')}${rd('theme', 'dark', '어둡게')}</fieldset></div>`;
}
// 가상 예시: 눌렀을 때만 만든다. 날짜는 오늘 기준. 인물과 회사 이름은 지어낸 것이다
function sampleSet() {
  const d = k => ds(dn(today()) + k), T = (n, team, owner, s, e, h, st, pr, after = '') => ({ id: uid(), n, team, owner, s, e, h, st, pr, doc: '', after });
  const PR = (of, n, team, owner, s, e, h, why) => ({ id: uid(), of, n, team, owner, s, e, h, doc: '', by: '태슬', at: today(), why });
  const mk = (f, tasks, props) => ({ ...blank(), id: uid(), raw: f.name, at: today(), i: 9, started: today(), f, un: {}, odd: {}, file: null, nofile: 1, tables: [], finds: [], hyps: [], talk: [], btalk: [], opts: [], bopts: [], tasks, props, log: [[today(), '가상 예시를 만들었어요']], use: [0, 0], sample: 1 });
  const a = T('문의 유형 나누기', '기획', '가람', d(0), d(3), 12, 1, 40), b = T('안내 문구 초안', '기획', '나루', d(3), d(5), 8, 0, 0, a.id), c = T('안내 페이지 만들기', '개발', '다솜', d(5), d(9), 24, 0, 0, b.id), e = T('검수', 'QA', '', d(9), d(11), '', 0, 0, c.id);
  const x = T('화면 설계', '디자인', '라온', d(1), d(6), 20, 1, 30), y = T('문구 검토', '기획', '가람', d(2), d(4), 8, 0, 0);
  return [
    mk({ name: '가상 예시 · 환불 문의 줄이기', end: d(20), teams: '기획, 개발, QA', who: '고객', what: '환불 문의가 늦게 처리돼요', harm: '고객이 떠나요' }, [a, b, c, e], [
      PR(b.id, b.n, '기획', '나루', d(4), d(8), 8, '문구 검토가 길어져 뒤로 옮기면 개발 시작도 함께 밀려요'),
      PR(c.id, c.n, '개발', '마루', d(5), d(9), 24, '다솜 님에게 일이 몰리지 않게 마루 님이 맡자는 제안이에요'),
      PR('', 'QA 체크리스트 만들기', 'QA', '마루', d(9), d(10), 4, '검수 전에 확인할 목록이 없어요'),
      PR(a.id, a.n, '기획', '가람', d(0), d(30), 12, '유형 나누기를 한 달로 늘리자는 제안이에요')]),
    mk({ name: '가상 예시 · 신규 안내 페이지', end: d(30), teams: '디자인, 기획', who: '신규 고객', what: '안내 페이지가 없어요', harm: '문의가 늘어요' }, [x, y], [
      PR(y.id, y.n, '기획', '다솜', d(2), d(4), 30, '다솜 님에게 맡기면 기획 쪽이 빨라져요')])];
}

/* ---------- 누르기 ---------- */
const T0 = (p, n) => ({ id: uid(), n, team: (p.f.teams || '').split(',')[0].trim() || '팀 미정', owner: '', s: today(), e: ds(dn(today()) + 2), doc: '', st: 0, pr: 0, h: '', after: '' });
function accept(p, q) { if (frozen(p)) return; if (!(q.n || '').trim()) { flash = '할 일 이름을 적어 주세요.'; return false; } const t = p.tasks.find(x => x.id === q.of), aft = q.after ?? t?.after ?? ''; if (t && F.cycle(p.tasks, t.id, aft)) { flash = '먼저 끝나야 하는 일이 순환을 만들어요. 다른 일을 골라 주세요.'; return false; } snap(); const v = { n: q.n, team: q.team, owner: q.owner, s: q.s, e: q.e, doc: q.doc, h: q.h ?? t?.h ?? '', after: aft }; if (t) { note(p, `AI 제안 반영: '${q.n}' ${md(t.s)}~${md(t.e)} → ${md(q.s)}~${md(q.e)}`); const was = t.owner; moved(t, () => Object.assign(t, v)); owned(p, t, was); pushNotes(p, t.id); } else { p.tasks.push({ id: q.id, ...v, st: 0, pr: 0 }); note(p, `할 일 추가(AI 제안): ${q.n}`); owned(p, p.tasks.at(-1), ''); } p.props = p.props.filter(x => x.id !== q.id); clampAgent(p); }
const OFF_MSG = '사용 중지한 에이전트는 새로 맡길 수 없어요.';
const owned = (p, t, was) => { const r = F.takeOwner(rg, p, t, was); if (r === 'off') flash = OFF_MSG; else if (r === 'add') note(p, `에이전트 추가: ${t.owner.trim()}`); return r; };
const clampAgent = p => F.reopenAgent(p).forEach(t => { flash = AGENT_MSG; note(p, `'${t.n}' 완료 → 검토 (에이전트 담당)`); });
const moved = (t, fn) => { const b = t.b || [t.s, t.e]; fn(); t.b = b; }; // b = 처음 정한 날짜
const AGENT_MSG = '에이전트가 맡은 일은 "검토"까지예요. 확인한 사람을 담당자로 바꾼 뒤 완료해 주세요.';
const status = (p, t, k) => { if (frozen(p)) return; k = Math.max(0, Math.min(3, k)); if (k === 3 && F.agentOwned(p, t)) { flash = AGENT_MSG; return; } if (k === t.st) return; note(p, `'${t.n}' ${COL[t.st]} → ${COL[k]}`); t.st = k; if (k === 3) t.pr = 100; else if (t.pr === 100) t.pr = 90; };
const FILE_ERR = { ext: 'CSV 파일만 넣을 수 있어요. 엑셀에서 [다른 이름으로 저장] → CSV를 골라 주세요.', size: '5MB보다 큰 파일이에요. 기간을 나눠서 넣어 주세요.', enc: '글자를 읽을 수 없어요. CSV UTF-8로 다시 저장해 주세요.', cols: '열이 2개 이상 있어야 해요.', empty: '첫 줄 아래에 내용이 없어요.' };
const download = (text, name) => { const u = URL.createObjectURL(new Blob([text], { type: 'text/markdown' })), e = document.createElement('a'); e.href = u; e.download = name.replace(/[\\/:*?"<>|]/g, ' ') + '.md'; e.click(); setTimeout(() => URL.revokeObjectURL(u), 1e3); };
const refocus = (q, q2) => setTimeout(() => (document.querySelector(q + ':not(:disabled)') || document.querySelector(q2 || q))?.focus({ preventScroll: true })); // 다시 그린 뒤에도 누른 버튼에 초점을 둔다
let flash = '', mtext = {}, mmsg = {}, logAll = '';
const frozen = p => F.lockMsg(p) !== '' && !!(flash = F.lockMsg(p));
const val = i => $(i)?.value.trim() || '';
const A = {
  home() { S.v = 'home'; }, new() { S.v = 'new'; setTimeout(() => $('ht').focus()); }, v(d) { if (d.v === 'admin' && S.v !== 'admin') back = S.v; S.v = d.v; sel = ''; rgEd = -1; rgMsg = ''; rgDraft = {}; if (d.v !== 'queue') qlast = null; },
  rgadd() { const n = val('agn'), role = val('agr'); rgEd = -1; rgMsg = F.agentErr(rg, n, -1); if (rgMsg) rgDraft = { n, role }; else { rg.push({ n, role, off: 0 }); rgDraft = {}; saveRg(); } refocus('#agn'); },
  rgedit(d) { rgEd = +d.j; rgMsg = ''; rgDraft = { ...rg[rgEd] }; refocus('#age'); }, rgcancel() { refocus(`[data-a=rgedit][data-j="${rgEd}"]`); rgEd = -1; rgMsg = ''; rgDraft = {}; },
  rgsave() { const n = val('age'), role = val('ager'), a = rg[rgEd], old = a.n; rgMsg = F.agentErr(rg, n, rgEd); if (rgMsg) { rgDraft = { n, role }; refocus('#age'); return; }
    refocus(`[data-a=rgedit][data-j="${rgEd}"]`); Object.assign(a, { n, role }); saveRg(); rgEd = -1; rgDraft = {};
    if (n !== old) F.renameAgent(S.ps, old, n).forEach(q => { note(q, `에이전트 이름: ${old} → ${n}`); F.reopenAgent(q).forEach(t => note(q, `'${t.n}' 완료 → 검토 (에이전트 담당)`)); }); },
  rgoff(d) { rg[d.j].off = rg[d.j].off ? 0 : 1; saveRg(); refocus(`[data-a=rgoff][data-j="${d.j}"]`); },
  open(d) { S.cur = d.i; hist = []; sel = ''; const p = P(); S.v = p.done ? 'rep' : p.closed ? 'close' : p.started ? 'gantt' : 'setup'; }, task(d) { S.cur = d.p; S.v = 'gantt'; sel = d.i; },
  del(d) { const p = S.ps.find(x => x.id === d.i); if (confirm(`'${title(p)}' 프로젝트를 지울까요? 되돌릴 수 없어요.`)) { S.ps = S.ps.filter(x => x !== p); delete RAW[p.id]; } },
  to(d) { if (S.v !== 'setup') { S.v = 'setup'; setTimeout(() => $('s' + d.j)?.scrollIntoView()); return; } $('s' + d.j)?.scrollIntoView(); return 1; },
  goto(d) { (d.k ? document.querySelector(`#s${d.j} [data-k="${d.k}"]`)?.closest('.qr') : $('s' + d.j))?.scrollIntoView({ block: 'center' }); return 1; },
  split7(d, p) { run(p, 'chat', '[할 일 나누기]'); return 1; }, addteam(d, p) { snap(); p.f.teams = [...F.teams(p), d.v].join(', '); note(p, `참여할 팀 추가: ${d.v}`); },
  start(d, p) { if (F.left(p).length) return 1; p.started = today(); p.talkOpen = 0; hist = []; S.v = 'gantt'; note(p, '프로젝트 시작'); }, next(d, p) { go(p); return 1; },
  fed(d) { ed = d.k; setTimeout(() => $('e-' + d.k)?.focus()); }, fsv(d, p) { const v = val('e-' + d.k); if (d.k === 'end' && ($('e-end').validity.badInput || (v && !F.okDate(v)))) { flash = BADD; return; } snap(); const was = p.f.end; p.f[d.k] = v; p.un[d.k] = 0; p.odd[d.k] = []; ed = ''; endNote(p, was); }, fun(d, p) { snap(); const was = p.f.end; p.f[d.k] = ''; p.un[d.k] = 1; ed = ''; endNote(p, was); },
  nof(d, p) { p.nofile = 1; save(); run(p, 'chat', '[자료 없이 진행을 누름]'); return 1; },
  fadd(d, p) { const v = val('fadd'); if (v) { snap(); p.finds.push({ text: v, from: '직접 적음', odd: [], on: 1 }); } }, fdl(d, p) { snap(); p.finds.splice(d.j, 1); },
  hadd(d, p) { const v = val('hadd'); if (v) { snap(); p.hyps.push({ title: v, why: '직접 추가한 가설이에요.', detail: '', method: '', need: '', yes: '', no_rule: '', odd: [], on: 1, open: 1 }); } }, hdl(d, p) { snap(); p.hyps.splice(d.j, 1); },
  say(d, p) { const b = S.v !== 'setup'; send(p, p[b ? 'bopts' : 'opts'][d.j]); return 1; }, retry(d, p) { const l = S.v === 'setup' ? p.talk : p.btalk, r = l.pop()[3]; run(p, ...r); return 1; },
  split(d, p) { p.talkOpen = 1; run(p, 'board', '[할 일 나누기]'); return 1; },
  fill() { S.v = 'setup'; setTimeout(() => document.querySelector('.qr mark')?.closest('.qr').scrollIntoView({ block: 'center' })); },
  talk(d, p) { p.talkOpen = 1; setTimeout(() => $('t').focus()); },
  more() { const k = S.cur + (S.v === 'setup'); logAll = logAll === k ? '' : k; chat(P()); if (logAll) $('log').scrollTop = 0; return 1; },
  gz(d) { gz = d.v; }, fold(d) { fold[d.v] = !fold[d.v]; }, foldall(d, p) { const t = teams(p), o = t.every(x => !fold[x]); t.forEach(x => { fold[x] = o; }); }, today() { const g = $('gt'); if (g) g.scrollLeft = g.querySelector('.td').offsetLeft - 260; return 1; },
  sel(d) { sel = d.i; setTimeout(() => $('dt')?.scrollIntoView({ block: 'nearest' })); },
  pok(d, p) { accept(p, p.props.find(x => x.id === d.i)); sel = ''; }, pno(d, p) { p.props = p.props.filter(x => x.id !== d.i); sel = ''; }, pall(d, p) { [...p.props].forEach(q => accept(p, q)); sel = ''; }, pnone(d, p) { p.props = []; sel = ''; },
  tadd(d, p) { if (frozen(p)) return; const v = val('tadd'); if (v) { snap(); const t = T0(p, v); p.tasks.push(t); sel = t.id; fold[t.team] = false; note(p, `할 일 추가: ${v}`); } }, see(d) { S.cur = d.i; hist = []; sel = ''; S.v = d.v; },
  myname() { myName = val('myname'); try { localStorage.setItem(KEY + '-me', myName); } catch (e) { saveBad = true; } },
  pick(d, p) { snap(); p[d.k] = d.v; }, orgdel() { org = []; orgMsg = ''; saveOrg(); },
  grp(d, p) { const x = S.ps.find(q => q.id === d.i); setTeams(p, F.teams(x), `지난 팀 불러오기: ${title(x)}`); },
  tmadd(d, p) { const v = val('tmadd').replace(/,/g, ' ').trim(); if (v && !F.teams(p).includes(v)) setTeams(p, [...F.teams(p), v], `참여할 팀 추가: ${v}`); },
  tmv(d, p) { const j = +d.j + +d.d; refocus(`[data-a=tmv][data-j="${j}"][data-d="${d.d}"]`, `[data-mv="${j}"]`); setTeams(p, F.move(F.teams(p), +d.j, +d.j + +d.d), `팀 순서 바꿈: ${F.teams(p)[d.j]}`); },
  tmdel(d, p) { const l = F.teams(p), x = l.splice(+d.j, 1)[0]; setTeams(p, l, `참여 팀에서 뺌: ${x}`); },
  agadd(d, p) { const v = val('agsel'); if (F.pickable(rg, p).includes(v)) { snap(); p.agents.push(v); note(p, `에이전트 추가: ${v}`); clampAgent(p); } }, agdel(d, p) { snap(); const [x] = p.agents.splice(d.j, 1); note(p, `에이전트 뺌: ${x}`); },
  close(d, p) { if (openT(p).length) return 1; p.closed = today(); note(p, '프로젝트 종료'); },
  vd(d, p) { refocus(`[data-a=vd][data-j="${d.j}"][data-v="${d.v}"]`); if (F.judgeMsg(p)) { flash = F.judgeMsg(p); return; } const h = p.hyps[d.j]; if (h.v !== d.v) { h.v = d.v; note(p, `가설 판정: '${h.title}' ${d.v}`); } },
  finish(d, p) { if (F.wrapNeed(p).length) return; p.done = today(); note(p, '회고를 마치고 프로젝트를 끝냄'); },
  enddl(d, p) { download(F.endMd(p), title(p) + ' - 종료 보고'); return 1; },
  mpull(d, p) { pull(p); return 1; }, mclear(d, p) { p.cands = []; },
  mok(d, p) { if (frozen(p)) return; const on = p.cands.filter(c => c.on); if (!on.length) { mmsg[p.id] = '넣을 것을 먼저 표시해 주세요.'; return; } snap(); on.forEach(c => { const t = T0(p, c.n); t.owner = c.owner; owned(p, t, ''); if (c.due) { t.e = c.due; if (t.s > t.e) t.s = t.e; } p.tasks.push(t); note(p, `할 일 추가(회의록): ${c.n}`); }); p.cands = p.cands.filter(c => !c.on); mmsg[p.id] = `${on.length}개를 할 일로 넣었어요. 팀과 시작일을 확인해 주세요.`; },
  tdel(d, p) { if (frozen(p)) return; const t = p.tasks.find(x => x.id === d.i); if (confirm(`'${t.n}' 할 일을 지울까요?`)) { snap(); p.tasks = p.tasks.filter(x => x !== t); p.props = p.props.filter(x => x.of !== t.id); note(p, `할 일 삭제: ${t.n}`); sel = ''; } },
  mv(d, p) { const q = `[data-a=mv][data-i="${d.i}"]`; refocus(`${q}[data-d="${d.d}"]`, `${q}:not(:disabled)`); const t = p.tasks.find(x => x.id === d.i); status(p, t, t.st + +d.d); },
  dec(d, p) { if (!p.boss.trim()) { $('pk-boss').focus(); return 1; } if (p.dec.v === d.v && !p.dec.stale) return 1; /* 같은 결정을 다시 누른 것 */ snap(); p.dec = { v: d.v }; p.dec.sig = F.sig(p, 'report'); note(p, `1차 보고 결정: ${d.v} (${p.boss})`); refocus(`[data-a=dec][data-v="${d.v}"]`); },
  appr(d, p) { if (d.v && F.apprMsg(p)) return; if (d.v && !p.apv.trim()) { $('pk-apv').focus(); return 1; } if (d.v && !p.reqs.some(r => r.on)) { $('radd').focus(); return 1; } snap(); p.appr = { st: d.v, at: d.v ? today() : '' }; if (d.v) p.appr.sig = F.sig(p, 'prd'); note(p, `PRD ${{ wait: '승인 요청', ok: '승인받음', '': '승인 요청·승인 취소' }[d.v]} (${p.apv})`); },
  radd(d, p) { const v = val('radd'); if (v) { snap(); p.reqs.push({ t: v, c: '', odd: [], on: 1 }); } }, rdl(d, p) { snap(); p.reqs.splice(d.j, 1); },
  draft(d, p) { run(p, d.k, d.k === 'prd' ? '[PRD 초안]' : '[보고서 초안]'); return 1; },
  doc(d) { S.doc = d.k; S.ded = -1; }, dcl() { S.doc = ''; }, dgo(d) { $('d' + d.j)?.scrollIntoView(); return 1; }, ded(d) { $('dx')?.remove(); S.ded = +d.j; setTimeout(() => $('dx')?.focus()); },
  dsv(d, p) { p.dx[S.doc][d.j] = val('dx') || '확인 필요'; S.ded = -1; $('dx').remove(); }, drs(d, p) { delete p.dx[S.doc][d.j]; }, dok(d, p) { p.dx[S.doc][d.j] = F.docs(p, S.doc)[d.j].t; },
  pickq(d) { qsel = d.i; qmode = ''; qdraft = null; qconf = ''; qwhy = ''; },
  qcmp(d) { qmode = qsel === d.i && qmode === 'cmp' ? '' : 'cmp'; qsel = d.i; qdraft = null; qconf = ''; },
  qedit(d) { const f = qFind(d.i); if (!f) return 1; const q = f.q; qsel = q.id; qmode = 'edit'; qdraft = { id: q.id, n: q.n, owner: q.owner || '', s: q.s, e: q.e, h: q.h ?? '' }; qconf = ''; refocus('#qe-n'); },
  qcx() { qmode = ''; qdraft = null; qconf = ''; },
  qok(d) { const f = qFind(d.i); if (!f) return; const { p, q } = f, edited = qmode === 'edit' && !!qdraft && qdraft.id === q.id, qq = qEff(p, q), pv = qpv(p, qq);
    if (pv.warn.length && !d.f) { qconf = q.id; return; } if (!approveProp(p, q, qq, pv, edited)) return;
    qsel = ''; qmode = ''; qdraft = null; qconf = ''; qwhy = ''; },
  qno(d) { const f = qFind(d.i); if (!f) return; const { p, q } = f, why = val('qwhy'); qlast = { pid: p.id, json: JSON.stringify(p), id: q.id, n: q.n, did: ['반려'] }; p.props = p.props.filter(x => x.id !== q.id);
    (p.decided ||= []).push({ id: q.id, n: q.n, act: '반려', who: myName || '이름 없음', at: today(), did: [], why }); note(p, `제안 반려(${myName || '이름 없음'}): ${q.n}${why ? ` · ${why}` : ''}`); qsel = ''; qmode = ''; qdraft = null; qwhy = ''; },
  qundo() { if (!qlast) return; const i = S.ps.findIndex(x => x.id === qlast.pid); if (i >= 0) { const { log, decided } = S.ps[i], p = S.ps[i] = { ...JSON.parse(qlast.json), log, decided }; decided.at(-1).undone = today(); note(p, `결정 되돌림(${myName || '이름 없음'}): ${qlast.n}`); } qsel = qlast.id; qlast = null; },
  qf(d) { qfil = d.v; refocus(`[data-a=qf][data-v="${d.v}"]`); },
  qgo(d) { S.cur = d.p; S.v = 'gantt'; sel = d.i; hist = []; },
  qsample() { S.ps.push(...sampleSet()); qsel = ''; },
  qclear() { S.ps = S.ps.filter(p => !p.sample); qsel = ''; qlast = null; },
  lweek(d) { lw = +d.v; refocus(`[data-a=lweek][data-v="${d.v}"]`); },
  lnew() { const p = S.ps.find(x => x.id === val('lpj')); if (!p) return 1; S.cur = p.id; hist = []; sel = ''; S.v = p.started ? 'gantt' : 'setup'; if (p.started) setTimeout(() => $('tadd')?.focus()); },
  lunsz() { const p = live().find(x => x.tasks.some(t => t.st < 3 && !String(t.h ?? '').trim())); if (!p) return 1; const t = p.tasks.find(x => x.st < 3 && !String(x.h ?? '').trim()); S.cur = p.id; hist = []; sel = t.id; S.v = 'gantt'; },
  gopen(d) { S.cur = d.p; hist = []; S.v = 'gantt'; sel = d.i; },
  dl(d, p) { download(d.k ? F.md(p, d.k) : docMd(p), title(p) + (d.k ? ' - ' + F.DOCS[d.k] : '')); return 1; },
};
function send(p, x) { if (busy[p.id]) return; const b = S.v !== 'setup'; if (!b) snap(); (b ? p.btalk : p.talk).push([1, x]); save(); run(p, b ? 'board' : 'chat', x); }
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const v = S.v; if (!A[b.dataset.a](b.dataset, P())) { commit(); if (S.v !== v) { $('doc').scrollTop = 0; if (S.v === 'setup') $('s' + P().i)?.scrollIntoView(); } } });
$('hf').onsubmit = e => { e.preventDefault(); const x = val('ht'); if (!x) return; const p = newP(x); S.ps.push(p); S.cur = p.id; S.v = 'setup'; hist = []; $('ht').value = ''; save(); begin(p); };
$('f').onsubmit = e => { e.preventDefault(); const x = val('t'); if (x && !busy[P().id]) { $('t').value = ''; send(P(), x); } };
$('hb').onclick = () => { if (S.v !== 'setup') { P().talkOpen = 0; return commit(); } const h = hist.pop(); if (h) { S.ps[S.ps.findIndex(p => p.id === h[0])] = JSON.parse(h[1]); commit(); } };
function editTask(d, later) { // later: 데이터는 바로 저장하고 다시 그리기만 미룬다
  const p = P(), paint = f => later ? later(f) : f(); if (frozen(p)) return paint(show);
  const id = d.dataset.id, t = p.tasks.find(x => x.id === (id || sel)), k = d.dataset.tk, v = d.value.trim(); if (!t) return; if (id) snap();
  if (k === 'st') status(p, t, +v); else if (k === 'pr') t.pr = Math.max(0, Math.min(100, Math.round(+v) || 0));
  else if (k === 's' || k === 'e') { if (F.okDate(v) && v !== t[k]) { const o = [t.s, t.e]; moved(t, () => F.moveDate(t, k, v)); note(p, `'${t.n}' ${md(o[0])}~${md(o[1])} → ${md(t.s)}~${md(t.e)}`); pushNotes(p, t.id); } else if (v !== t[k]) { flash = BADD; d.value = t[k]; } }
  else if (k === 'h') { const n = v === '' ? '' : Math.max(0, +v); if (n !== '' && !Number.isFinite(n)) d.value = t.h ?? ''; else if (String(n) !== String(t.h ?? '')) { t.h = n; note(p, `'${t.n}' 예상 시간: ${n === '' ? '없음' : n + '시간'}`); } }
  else if (k === 'after') { const msg = F.cycle(p.tasks, t.id, v); if (msg) { flash = msg; d.value = t.after || ''; } else if (v !== (t.after || '')) { t.after = v; note(p, `'${t.n}' 먼저 끝나야 하는 일: ${v ? p.tasks.find(x => x.id === v)?.n : '없음'}`); pushNotes(p, t.id); } }
  else if ((v || k === 'owner' || k === 'doc') && t[k] !== v) { const was = t[k]; t[k] = v; const r = k === 'owner' && owned(p, t, was); if (r === 'add') afterClick(() => { if ($('ags')) $('ags').outerHTML = agentEd(p); }); if (r === 'off') d.value = was; else { note(p, `'${t.n}' ${{ n: '이름', team: '팀', owner: '담당자', doc: '넘길 것' }[k]}: ${v || '없음'}`); if (k === 'owner') clampAgent(p); } }
  save();
  paint(id ? () => { document.querySelectorAll(`[data-id="${id}"]`).forEach(x => { x.value = t[x.dataset.tk]; }); document.querySelectorAll(`[data-ag="${id}"]`).forEach(x => { x.outerHTML = agTag(p, t); }); refresh(p); if (flash) show(); } // 설정 표는 다시 그리지 않는다(다음 칸의 초점과 누름이 사라지지 않게). 막힌 이유가 있으면 다시 그려서 보인다
    : () => { const at = document.activeElement?.id; show(); if (at) $(at)?.focus(); });
}
// 날짜를 타이핑하면 연도 0002 같은 중간값마다 change 가 온다. 달력에서 고른 것은 바로, 타이핑한 것은 칸을 벗어나거나 Enter 에서 저장한다
document.addEventListener('keydown', e => { const d = e.target; if (d.type !== 'date' || !d.dataset.tk) return; if (e.key === 'Enter') { if (d.dataset.typing) { delete d.dataset.typing; editTask(d); } } else if (e.key !== 'Tab' && e.key !== 'Shift') d.dataset.typing = 1; });
// 버튼을 누르면 누르는 순간 칸을 벗어난다. 그때 저장하고, 화면은 손을 뗀 뒤(클릭이 처리된 뒤)에 다시 그린다
let down = false, waiting = [];
const afterClick = f => { if (down) waiting.push(f); else setTimeout(f); };
document.addEventListener('mousedown', () => { down = true; }, true);
document.addEventListener('mouseup', () => { down = false; waiting.splice(0).forEach(f => setTimeout(f)); }, true);
document.addEventListener('focusout', e => { const d = e.target; if (d.type !== 'date' || !d.dataset.typing) return; delete d.dataset.typing; editTask(d, afterClick); });
document.addEventListener('change', async e => {
  const d = e.target, p = P();
  if (d.dataset.pf !== undefined) { const k = d.dataset.pf; if (k === 'dayHours') { const n = +d.value; if (!(n >= 1 && n <= 24)) { flash = '하루 근무 시간은 1~24시간 사이로 적어 주세요.'; d.value = prefs.dayHours; return commit(); } prefs.dayHours = n; } else if (k === 'lateAlert') prefs.lateAlert = d.checked ? 1 : 0; else if (k === 'name') prefs.name = d.value.trim().slice(0, 30) || '내 작업공간'; else prefs[k] = d.value; savePrefs(); applyTheme(); afterClick(() => { if (!d.isConnected) return; const a = document.activeElement?.dataset.pf || k; commit(); refocus(`[data-pf="${a}"]:checked`, `[data-pf="${a}"]`); }); return; }
  if (d.dataset.q !== undefined) { if (!qdraft) return; const k = d.dataset.q, v = d.value.trim(); if (k === 's' || k === 'e') { if (!F.okDate(v) || (k === 's' ? v > qdraft.e : v < qdraft.s)) { flash = BADD + ' 끝나는 날은 시작일보다 뒤여야 해요.'; d.value = qdraft[k]; return commit(); } } if (k === 'h') { const n = +v; if (v !== '' && !(n >= 0)) { d.value = qdraft.h; return commit(); } qdraft.h = v === '' ? '' : n; } else qdraft[k] = v; afterClick(() => { if (!d.isConnected) return; const a = document.activeElement?.dataset.q || k; commit(); refocus(`[data-q="${a}"]`); }); return; } // 바로 다시 그리면 이어서 누른 버튼이 사라진다. 그 버튼이 이미 다시 그렸으면 건너뛴다
  if (d.dataset.lwho !== undefined) { lwho = d.value; commit(); refocus('#lwho'); return; }
  if (d.dataset.f !== undefined && d.files[0]) {
    const f = d.files[0], r = f.size > L.MAX_BYTES ? { code: 'size' } : L.checkFile(f.name, f.size, await f.arrayBuffer());
    if (r.code) { p.talk.push([3, FILE_ERR[r.code]]); return commit(); }
    const bad = L.detectPII(r.headers, r.rows), keep = r.headers.map((_, i) => i).filter(i => !bad.some(b => b.col === i)); // 개인정보로 보이는 열은 처음부터 버린다
    if (keep.length < 1) { p.talk.push([3, '모든 열이 개인정보로 보여서 쓸 수 없어요. 개인정보를 지운 파일을 넣어 주세요.']); return commit(); }
    const raw = { headers: keep.map(i => r.headers[i]), rows: r.rows.map(x => keep.map(i => x[i] || '')) }, sm = F.profile(raw.headers, raw.rows), same = p.file && JSON.stringify(p.file.sum) === JSON.stringify(sm);
    RAW[p.id] = raw; p.file = { name: f.name, removed: bad.map(b => b.name), sum: sm }; p.nofile = 0; if (same) return commit(); // 같은 파일을 다시 넣은 것이면 분석을 그대로 둔다
    p.tables = []; p.finds = p.finds.filter(x => x.from === '직접 적음'); hist = []; save(); return p.i >= 3 ? run(p, 'analyze', '[파일을 새로 넣음]') : run(p, 'chat', '[파일을 넣음]');
  }
  if (d.dataset.org !== undefined && d.files[0]) {
    const f = d.files[0], r = f.size > L.MAX_BYTES ? { code: 'size' } : L.checkFile(f.name, f.size, await f.arrayBuffer()), list = r.code ? null : F.orgParse(r.headers, r.rows);
    if (list?.length) { org = list; saveOrg(); orgMsg = `${fmt(list.length)}명을 불러왔어요.`; } else orgMsg = r.code && r.code !== 'cols' ? FILE_ERR[r.code] : 'CSV 파일의 첫 줄에 이름, 직책, 부서, 상위 조직 열이 있어야 해요.';
    return commit();
  }
  if (d.dataset.out) { const [k, f] = d.dataset.out.split('.'), o = p.outs[k] ||= {}; o[f] = d.value.trim(); if (f === 's') note(p, `산출물 ${o.n || d.closest('tr').querySelector('input').value || '이름 없음'}: ${o.s}`); return save(); }
  if (d.dataset.c) { const [k, j] = d.dataset.c.split('.'); snap(); p[k][j].on = +d.checked; return commit(); }
  if (d.dataset.tk) { if (!d.dataset.typing) editTask(d); return; } // 타이핑 중인 날짜는 칸을 벗어날 때 저장
});
document.addEventListener('input', e => { const k = e.target.dataset.hk; if (e.target.id === 'mtext') { mtext[P().id] = e.target.value; return; }
  const { pk, rq, rt, out } = e.target.dataset; if (out?.endsWith('.n')) { (P().outs[out.slice(0, -2)] ||= {}).n = e.target.value; return save(); } // 누르지 않고 새로고침해도 이름이 남게
   if (!k && !pk && !rq && rt === undefined) return; const p = P(); if (rt !== undefined) p.retro = { ...p.retro, [rt]: e.target.value }; else if (pk) p[pk] = e.target.value; else { const [j, f] = (k || rq).split('.'); p[k ? 'hyps' : 'reqs'][j][f] = e.target.value; } save(); refresh(p); });
document.addEventListener('toggle', e => { const h = e.target.dataset?.h; if (h !== undefined && P()?.hyps[h]) P().hyps[h].open = e.target.open; }, true);
document.addEventListener('keydown', e => { const d = e.target; if (e.key !== 'Enter' || e.isComposing) return; if (d.id === 'ht' && !e.shiftKey) { e.preventDefault(); $('hf').requestSubmit(); } else if (['fadd', 'hadd', 'tadd', 'radd', 'tmadd', 'myname', 'agn', 'agr', 'age', 'ager'].includes(d.id)) d.parentElement.querySelector('[data-a]').click(); });
$('dv').onclose = () => { S.doc = ''; };
/* 간트 막대 끌기: 가운데=옮기기, 양 끝=시작일·마감일. 움직이지 않았으면 고르기 */
let g = null; // 끄는 막대. 끄는 동안에는 데이터를 바꾸지 않고 미리 보기만 한다(간트·일정 공통)
const projOf = id => S.ps.find(q => q.tasks.some(x => x.id === id));
document.addEventListener('pointerdown', e => { const b = e.target.closest?.('.br:not(.pp)'); if (!b || e.button) return; const pj = projOf(b.dataset.i); if (!pj) return; document.activeElement?.blur?.(); if (frozen(pj)) return show(); const t = pj.tasks.find(x => x.id === b.dataset.i); g = { b, t, pj, x: e.clientX, m: e.target.dataset.e || 'm', px: S.v === 'load' ? LPX : range(pj)[2], l: b.offsetLeft, w: b.offsetWidth, d: 0, lg: S.v === 'load' }; b.setPointerCapture(e.pointerId); e.preventDefault(); });
document.addEventListener('pointermove', e => { if (!g) return; let d = Math.round((e.clientX - g.x) / g.px); const len = dn(g.t.e) - dn(g.t.s); if (g.m === 's') d = Math.min(d, len); if (g.m === 'e') d = Math.max(d, -len); g.d = d; const s = g.m === 'e' ? 0 : d, f = g.m === 's' ? 0 : d; g.b.style.left = g.l + s * g.px + 'px'; g.b.style.width = Math.max(8, g.w + (f - s) * g.px) + 'px'; g.b.title = `${md(ds(dn(g.t.s) + s))} ~ ${md(ds(dn(g.t.e) + f))}`; if (g.lg) lDrag(g, e); });
document.addEventListener('pointerup', () => { if (!g) return; const { t, d, m, pj, lg } = g; g = null; const bub = $('lbub'); if (bub) bub.hidden = true; if (!d) { sel = t.id; if (lg) { S.cur = pj.id; hist = []; S.v = 'gantt'; } } else { const o = [t.s, t.e]; moved(t, () => { if (m !== 'e') t.s = ds(dn(t.s) + d); if (m !== 's') t.e = ds(dn(t.e) + d); }); note(pj, `'${t.n}' ${md(o[0])}~${md(o[1])} → ${md(t.s)}~${md(t.e)}`); pushNotes(pj, t.id); lmsg = `'${t.n}' ${md(t.s)}~${md(t.e)}로 옮겼어요`; } commit(); });
document.addEventListener('pointercancel', () => { g = null; show(); });
// 방향키: 막대에 초점을 두고 좌우로 하루씩. Shift는 마감만
document.addEventListener('keydown', e => { const b = e.target.closest?.('.br[data-i]:not(.pp)'), k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!b || !k) return; e.preventDefault(); const pj = projOf(b.dataset.i), t = pj?.tasks.find(x => x.id === b.dataset.i); if (!t) return; if (frozen(pj)) return show(); const o = [t.s, t.e];
  moved(t, () => { if (e.shiftKey) { if (ds(dn(t.e) + k) >= t.s) t.e = ds(dn(t.e) + k); } else { t.s = ds(dn(t.s) + k); t.e = ds(dn(t.e) + k); } });
  if (o[0] !== t.s || o[1] !== t.e) { note(pj, `'${t.n}' ${md(o[0])}~${md(o[1])} → ${md(t.s)}~${md(t.e)}`); pushNotes(pj, t.id); lmsg = `'${t.n}' ${md(t.s)}~${md(t.e)}로 옮겼어요`; }
  commit(); refocus(`.br[data-i="${t.id}"]`); });
/* 팀 순서: 끌기와 방향키 */
let tm = -1;
const reorder = (i, j) => { const p = P(), l = F.teams(p); setTeams(p, F.move(l, i, j), `팀 순서 바꿈: ${l[i]}`); commit(); };
document.addEventListener('keydown', e => { const h = e.target.dataset?.mv, d = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (h === undefined || !d) return; e.preventDefault(); const j = +h + d; if (j >= 0 && j < F.teams(P()).length) { reorder(+h, j); document.querySelector(`[data-mv="${j}"]`)?.focus(); } });
document.addEventListener('dragstart', e => { const l = e.target.closest?.('#tms li'); if (l) { tm = +l.dataset.t; e.dataTransfer.setData('text', ''); } });
document.addEventListener('dragover', e => { if (tm >= 0 && e.target.closest?.('#tms li')) e.preventDefault(); });
document.addEventListener('drop', e => { const l = e.target.closest?.('#tms li'); if (l && tm >= 0) { e.preventDefault(); const i = tm; tm = -1; reorder(i, +l.dataset.t); } });
document.addEventListener('dragend', () => { tm = -1; });
/* 칸반 끌기 */
let k = '';
document.addEventListener('dragstart', e => { const l = e.target.closest?.('.kb li'); if (l) { k = l.dataset.i; e.dataTransfer.setData('text', ''); } });
document.addEventListener('dragover', e => { const c = e.target.closest?.('[data-col]'); document.querySelectorAll('.ov').forEach(x => x !== c && x.classList.remove('ov')); if (c && k) { e.preventDefault(); c.classList.add('ov'); } });
document.addEventListener('drop', e => { const c = e.target.closest?.('[data-col]'); if (c && k) { e.preventDefault(); status(P(), P().tasks.find(t => t.id === k), +c.dataset.col); k = ''; commit(); } });
document.addEventListener('dragend', () => { k = ''; document.querySelectorAll('.ov').forEach(x => x.classList.remove('ov')); });
applyTheme();
fetch('api/consult').then(r => r.json()).then(o => { AI = o; show(); }).catch(() => { AI = { on: false }; show(); });
show();
}
