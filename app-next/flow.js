// 화면과 서버가 같이 쓰는 규칙: 단계별 칸, 표 요약, 집계 계산, 숫자 대조. 숫자는 모두 여기서(프로그램이) 계산한다.
(function (root) {
  // [키, 이름, AI에게 주는 뜻, 꼭 필요한지]
  const STEPS = [
    { n: '기본 정보', goal: '프로젝트의 이름, 기한, 함께할 팀을 정해요.', f: [['name', '프로젝트 이름', '받은 일을 짧게 부르는 이름(20자 안팎)', 1], ['desc', '한 줄 설명', '무엇을 하려는 일인지 한 문장', 1], ['end', '끝내야 하는 날', 'YYYY-MM-DD. 사용자가 말한 날짜만 적는다', 1], ['teams', '함께할 팀', '쉼표로 나눈 팀 이름', 1]] },
    { n: '문제 입력', goal: '누가 겪는 일이고, 무엇이 문제이며, 그대로 두면 어떻게 되는지 정리해요.', f: [['who', '누가', '불편이나 손해를 겪는 사람 또는 팀', 1], ['what', '문제', '그 사람에게 실제로 생기는 일. 해결책이 아니다', 1], ['harm', '그대로 두면', '누가 어떤 손해를 보는지', 1]] },
    { n: '데이터 상담', goal: '문제를 확인할 자료를 정하고 넣어요.', f: [['src', '받은 자료', '어디서 받은 어떤 자료인지. 없으면 무엇이 없는지', 1], ['rule', '자료 기준', '자료의 기간과, 어떤 기준으로 모으거나 분류했는지', 1]] },
    { n: '1차 분석', goal: '자료에서 확인한 것과 아직 모르는 것을 나눠요.', f: [] },
    { n: '가설·검증', goal: '원인이나 해결 방향을 가설로 세우고 확인할 방법을 정해요.', f: [] },
    { n: '1차 보고', goal: '지금까지 정한 것을 보고서로 만들어 보고하고, 진행할지 결정받아요.', f: [] },
    { n: 'PRD 초안', goal: '무엇을 만들지 문서로 정리하고 승인받아요.', f: [] },
    { n: '프로젝트 생성', goal: '할 일을 나누고 팀과 날짜를 정해요.', f: [] },
    { n: '담당자 배정', goal: '할 일마다 맡을 사람을 정해요.', f: [] },
    { n: '시작 확인', goal: '빠진 것이 없는지 보고 프로젝트를 시작해요.', f: [] },
  ];

  const num = v => { const t = String(v ?? '').trim().replace(/,/g, ''); return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : null; };
  const DATE = /^(\d{4})[-./](\d{1,2})[-./](\d{1,2})/;
  const dateOf = v => { const m = String(v ?? '').trim().match(DATE); return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : null; };
  const r1 = n => Math.round(n * 10) / 10, r2 = n => Math.round(n * 100) / 100;
  const count = l => { const m = new Map(); l.forEach(x => m.set(x, (m.get(x) || 0) + 1)); return [...m].sort((a, b) => b[1] - a[1]); };

  // 표 → 열마다 요약. AI에는 이 요약만 보내고 행은 보내지 않는다.
  // 값이 제각각인 열(번호, 긴 글)은 개수만 알려 주고 값은 싣지 않는다.
  function profile(headers, rows) {
    const keys = count(rows.map(r => JSON.stringify(r)));
    return { rows: rows.length, sameRows: rows.length - keys.length, cols: headers.map((name, i) => {
      const v = rows.map(r => (r[i] || '').trim()).filter(Boolean), c = count(v), out = { name, filled: v.length, empty: rows.length - v.length, distinct: c.length };
      if (!v.length) return { ...out, kind: '빈 열' };
      const n = v.map(num), d = v.map(dateOf);
      if (d.every(Boolean)) { const s = [...d].sort(); return { ...out, kind: '날짜', from: s[0], to: s.at(-1) }; }
      const cat = c.length <= 30 && c.length <= Math.max(2, v.length / 2) && c.every(([t]) => t.length <= 40);
      if (n.every(x => x !== null) && !(c.length === v.length && n.every(Number.isInteger))) {
        let lo = Infinity, hi = -Infinity, sum = 0; for (const x of n) { lo = Math.min(lo, x); hi = Math.max(hi, x); sum += x; }
        return { ...out, kind: '숫자', min: lo, max: hi, avg: r2(sum / n.length), sum: r2(sum), ...(cat && c.length <= 10 ? { values: c } : {}) };
      }
      if (cat) return { ...out, kind: '분류', values: c.slice(0, 12) };
      return { ...out, kind: '번호나 글', repeated: v.length - c.length };
    }) };
  }

  // AI가 고른 집계 방법(spec)을 실제로 계산한다. 열 이름이 틀리면 null.
  // spec: { title, group, unit: '값'|'월'|'일', op: '건수'|'합계'|'평균', value, where, is }
  function calc(spec, headers, rows) {
    const g = headers.indexOf(spec.group), v = headers.indexOf(spec.value), w = headers.indexOf(spec.where);
    if (g < 0 || (spec.op !== '건수' && v < 0) || (spec.where && w < 0)) return null;
    const use = spec.where ? rows.filter(r => (r[w] || '').trim() === spec.is) : rows, m = new Map(); let skipped = 0;
    for (const r of use) {
      let k = (r[g] || '').trim() || '(빈 값)';
      if (spec.unit !== '값') { const d = dateOf(k); if (!d) { skipped++; continue; } k = spec.unit === '월' ? d.slice(0, 7) : d; }
      const x = spec.op === '건수' ? 1 : num(r[v]); if (x === null) { skipped++; continue; }
      const e = m.get(k) || [0, 0]; e[0]++; e[1] += x; m.set(k, e);
    }
    if (!m.size) return null;
    let l = [...m].map(([k, [n, s]]) => [k, spec.op === '평균' ? r2(s / n) : r2(s), n]);
    l.sort(spec.unit === '값' ? (a, b) => b[1] - a[1] : (a, b) => (a[0] < b[0] ? -1 : 1));
    const total = l.reduce((s, x) => s + x[1], 0), all = l.length, CAP = spec.unit === '값' ? 10 : 31; // 표가 길면 앞부분만 보여 주고 나머지는 한 줄로 합친다
    const rest = l.slice(CAP); l = l.slice(0, CAP);
    const pct = x => (total > 0 ? r1(x / total * 100) + '%' : '-'), sumUp = spec.op !== '평균';
    const out = l.map(([k, x, n]) => (sumUp ? [k, x, pct(x)] : [k, x, n]));
    if (rest.length) out.push([`그 밖의 ${rest.length}개`, sumUp ? r2(rest.reduce((s, x) => s + x[1], 0)) : '-', sumUp ? pct(rest.reduce((s, x) => s + x[1], 0)) : rest.reduce((s, x) => s + x[2], 0)]);
    return { title: spec.title, head: [spec.group + (spec.unit === '값' ? '' : `(${spec.unit})`), spec.op === '건수' ? '건수' : `${spec.value} ${spec.op}`, sumUp ? '비율' : '건수'], rows: out, used: use.length - skipped, skipped, groups: all, where: spec.where ? `${spec.where} = ${spec.is}` : '' };
  }

  // 글에 나온 숫자가 근거 자료에 있는지 본다. 없는 숫자만 돌려준다.
  // ponytail: 모양만 비교한다(뜻이 맞는지는 사람이 본다). 10 이하 정수는 "2가지"처럼 세는 말이 많아 넘긴다.
  const NUM = /\d[\d,]*(?:\.\d+)?%?/g;
  const clean = t => { const p = t.endsWith('%'), n = Number(t.replace(/[,%]/g, '')); return [n, p]; };
  function strange(text, ground) {
    const ok = new Set((String(ground).match(NUM) || []).map(t => clean(t)[0]));
    return [...new Set((String(text).match(NUM) || []).filter(t => { const [n, p] = clean(t); return !ok.has(n) && (p || n > 10 || !Number.isInteger(n)); }))];
  }

  const need = (p, j) => {
    const out = STEPS[j].f.filter(([k]) => !(p.f[k] || '').trim() && !p.un[k]).map(x => x[1]);
    if (j === 2 && !p.file && !p.nofile) out.push('자료 넣기');
    if (j === 3 && !p.finds.some(x => x.on)) out.push('확인한 내용 1개 이상');
    if (j === 4) { const on = p.hyps.filter(h => h.on); if (!on.length) out.push('확인할 가설 1개 이상'); if (on.some(h => !h.method.trim() || !h.yes.trim())) out.push('고른 가설의 확인 방법과 맞다고 볼 기준'); }
    if (j === 5) { const d = p.dec; if (!p.boss.trim()) out.push('보고받을 사람'); if (!d.v) out.push('결정'); else if (d.v === '중단') out.push('중단으로 결정함 (결정을 바꾸면 이어갈 수 있어요)'); else if (d.stale) out.push('앞 내용이 바뀌어 다시 결정 받기'); }
    if (j === 6) { if (!p.reqs.some(r => r.on)) out.push('요구사항 1개 이상'); if (!p.apv.trim()) out.push('승인할 사람'); if (p.appr.st !== 'ok') out.push(p.appr.st === 'redo' ? '다시 승인 받기' : '승인'); }
    if (j === 7) { const g = gaps(p); if (!p.tasks.length) out.push('할 일 1개 이상'); if (p.tasks.some(t => !t.n.trim() || !t.team.trim() || t.team === '팀 미정' || !t.s || !t.e)) out.push('이름·팀·시작일·마감일이 빈 할 일'); if (g.length) out.push(`참여할 팀에 없는 팀: ${g.join(', ')}`); }
    if (j === 8) { const n = p.tasks.filter(t => !t.owner.trim()).length; if (n) out.push(`담당자 없는 할 일 ${n}개`); }
    if (j === 9) out.push(...left(p).map(x => x.t));
    return out;
  };
  const teams = p => (p.f.teams || '').split(',').map(x => x.trim()).filter(Boolean);
  const gaps = p => [...new Set(p.tasks.map(t => t.team.trim()).filter(t => t && t !== '팀 미정' && !teams(p).includes(t)))];
  // 시작을 막는 것: 1~8단계의 남은 필수 항목과 "확인 필요"(F7)
  const left = p => STEPS.slice(0, -1).flatMap((s, j) => [...need(p, j).map(t => ({ j, t })), ...s.f.filter(([k]) => p.un[k] && !(p.f[k] || '').trim()).map(([k, n]) => ({ j, k, t: `${n} (확인 필요)` }))]);

  // 팀 순서 바꾸기: i번째를 j 자리로. 자리를 벗어나면 그대로
  const move = (l, i, j) => { const out = [...l]; if (j >= 0 && j < l.length) out.splice(j, 0, ...out.splice(i, 1)); return out; };
  const state = p => p.done ? '끝남' : p.dec.v === '중단' ? '중단' : p.closed ? '마무리 중' : p.started ? '진행 중' : '설정 중';
  // 대시보드의 알릴 일. v 는 눌렀을 때 갈 화면
  function alerts(p, today) {
    const out = [], add = (t, v) => out.push({ t, v }), st = state(p);
    if (st === '설정 중') { if (p.appr.st === 'redo') add('PRD 승인을 다시 받아야 해요', 'setup'); else if (p.dec.stale) add('1차 보고 결정을 다시 받아야 해요', 'setup'); else if (need(p, p.i).length) add(`설정이 ${p.i && p.i < 9 ? p.i + '단계 ' : ''}${STEPS[p.i].n}에서 멈춰 있어요`, 'setup'); }
    if (st === '마무리 중') add('종료 보고와 회고가 남았어요', 'rep');
    if (st !== '진행 중') return out;
    const open = p.tasks.filter(t => t.st < 3), late = open.filter(t => t.e < today).length, none = open.filter(t => !t.owner.trim()).length;
    if (late) add(`마감이 지난 할 일이 ${late}개 있어요`, 'kanban'); if (none) add(`담당자 없는 할 일이 ${none}개 있어요`, 'team'); if (p.props.length) add(`확인할 AI 제안이 ${p.props.length}개 있어요`, 'queue');
    return out;
  }

  // 마무리(10~13): 회고를 마치려면 남은 것. 판정은 고른 가설마다 결과와 이유가 있어야 한다(F5, F23)
  const unjudged = p => p.hyps.filter(h => h.on && !(h.v && (h.vwhy || '').trim())).length;
  const wrapNeed = p => { const open = p.tasks.filter(t => t.st < 3).length, u = unjudged(p); return [...(open ? [`남은 할 일 ${open}개`] : []), ...(p.closed ? [] : ['프로젝트 종료']), ...(u ? [`판정하지 않은 가설 ${u}개`] : [])]; };
  const endMd = p => [`# ${p.f.name || '프로젝트'} - 종료 보고`, '## 처음 문제', list([['받은 일', p.raw], ['누가', p.f.who], ['문제', p.f.what], ['그대로 두면', p.f.harm]]), '## 나온 결과', p.result.trim() || Q, '## 가설 판정',
    ...p.hyps.filter(h => h.on).map(h => `### ${one(h.title)}\n${list([['맞다고 볼 기준', h.yes], ['판정', h.v], ['이유', h.vwhy]])}`), '## 앞으로의 방향', p.next.trim() || '적지 않음'].join('\n\n') + '\n';

  // PM 임시 결정(2026-12-28, 대표가 바꿀 수 있음): 중단 중에는 승인 기록을 막고, 종료한 뒤에는 할 일을 잠그고, "내 일"은 담당자가 내 이름인 할 일
  const apprMsg = p => p.dec.v === '중단' ? '중단된 프로젝트예요. 5단계 결정을 바꾸면 이어갈 수 있어요' : '';
  const lockMsg = p => p.closed ? '종료된 프로젝트예요' : '';
  const mine = (pairs, name) => name.trim() ? pairs.filter(([, t]) => t.owner.trim() === name.trim()) : pairs;

  // 조직도(F21): 이름, 직책, 부서, 상위 조직만 남긴다(Q8). 열이 없으면 null
  function orgParse(headers, rows) {
    const at = ['이름', '직책', '부서', '상위조직'].map(k => headers.findIndex(h => h.replace(/\s/g, '') === k));
    if (at.includes(-1)) return null;
    return rows.map(r => { const [n, t, d, up] = at.map(i => (r[i] || '').trim()); return { n, t, d, up }; }).filter(x => x.n);
  }
  // 내 보고 라인: 내 부서의 장부터 상위 조직으로 올라가며(R9)
  function orgLine(org, name) {
    const me = org.find(x => x.n === name.trim()), out = [], seen = new Set();
    for (let d = me?.d; d && !seen.has(d); d = org.find(x => x.d === d)?.up) { seen.add(d); out.push(...org.filter(x => x.d === d && x !== me && /(장|이사|대표)$/.test(x.t))); }
    return out;
  }

  // 날짜는 다 적은 것만 받는다. 타이핑하는 중에는 0002년 같은 값이 온다
  const okDate = v => /^\d{4}-\d{2}-\d{2}$/.test(v) && v >= '2000' && !isNaN(Date.parse(v));
  const moveDate = (t, k, v) => { if (!okDate(v) || v === t[k]) return false; t[k] = v; if (t.s > t.e) t[k === 's' ? 'e' : 's'] = v; return true; };
  const agentOwned = (p, t) => p.agents.includes(t.owner.trim()); // 에이전트는 "검토"까지만(PRD 7장)
  // 에이전트가 맡은 "완료"는 "검토"로 돌린다. 종료한 프로젝트의 기록은 건드리지 않는다. 돌린 할 일을 돌려준다
  const reopenAgent = p => (p.closed ? [] : p.tasks.filter(t => t.st === 3 && agentOwned(p, t))).map(t => Object.assign(t, { st: 2, pr: 90 }));
  // 관리자가 등록한 에이전트 [{ n, role, off }] (F29). 프로젝트의 p.agents 에는 이름만 남는다
  const agentErr = (list, name, self) => { const n = name.trim().toLowerCase(); return !n ? '이름을 적어 주세요.' : list.some((a, j) => j !== self && a.n.toLowerCase() === n) ? '이미 있는 이름이에요. 다른 이름을 적어 주세요.' : ''; };
  const isOff = (list, name) => list.some(a => a.off && a.n === name.trim());
  const pickable = (list, p) => list.filter(a => !a.off && !p.agents.includes(a.n)).map(a => a.n);
  // 할 일 담당자를 바꾼 뒤에 부른다. 사용 중지한 에이전트는 새로 맡기지 않고, 등록한 에이전트면 프로젝트에 더한다
  function takeOwner(list, p, t, was) {
    const n = t.owner.trim(); if (n === was.trim()) return '';
    if (isOff(list, n)) { t.owner = was; return 'off'; }
    if (!list.some(a => a.n === n) || p.agents.includes(n)) return '';
    p.agents.push(n); return 'add';
  }
  // 이름을 고치면 끝나지 않은 프로젝트만 따라 바꾼다. 바뀐 프로젝트를 돌려준다
  const renameAgent = (ps, old, neu) => ps.filter(p => !p.closed && p.agents.includes(old)).map(p => { p.agents = [...new Set(p.agents.map(a => (a === old ? neu : a)))]; [...p.tasks, ...(p.props || [])].forEach(t => { if (t.owner.trim() === old) t.owner = neu; }); return p; });
  // p.f.teams 를 next 로 바꾸기 전에 부른다. 빠지는 팀의 안 끝난 일은 지우지 않고 담당자만 비운다. 비운 개수를 돌려준다
  function dropTeams(p, next) {
    const gone = teams(p).filter(t => !next.includes(t)), hit = p.tasks.filter(t => gone.includes(t.team) && t.st < 3 && t.owner);
    hit.forEach(t => { t.owner = ''; }); return hit.length;
  }
  const judgeMsg = p => p.done ? '종료된 프로젝트예요' : ''; // 회고까지 끝나면 판정도 잠근다

  /* ---------- 1차 보고서(7장), PRD(12장) ---------- */
  // 본문은 간단한 마크다운. 1~6단계에서 정한 값은 여기서 옮기고, AI가 쓰는 칸은 p.ai, 사람이 고친 장은 p.dx 에 있다.
  const DOCS = { report: '1차 보고서', prd: 'PRD' }, AIAT = { report: { 0: 'summary', 3: 'proposal', 5: 'risk' }, prd: { 6: 'nfr' } };
  const APPR = { wait: '기다리는 중', ok: '승인받음', redo: '다시 승인 필요' };
  const Q = '확인 필요', one = v => String(v ?? '').replace(/\s*\n\s*/g, ' ').replace(/\|/g, '/').trim() || Q;
  const table = (head, rows) => [head, head.map(() => '---'), ...(rows.length ? rows : [head.map(() => Q)])].map(r => `| ${r.join(' | ')} |`).join('\n');
  const list = l => l.map(([k, v]) => `- ${k}: ${one(v)}`).join('\n');
  function docs(p, k) {
    const f = p.f, a = p.ai || {}, on = p.hyps.filter(h => h.on), dec = p.dec.v, miss = unsure(p);
    let l;
    if (k === 'report') l = [
      ['보고 요약', '1~4단계', a.summary || Q],
      ['문제', '1단계', list([['받은 일', p.raw], ['누가', f.who], ['문제', f.what], ['그대로 두면', f.harm]])],
      ['확인한 자료', '2·3단계', [list([['받은 자료', f.src], ['자료 기준', f.rule], ['파일', p.file ? `${p.file.name} (${p.file.sum.rows.toLocaleString('ko-KR')}행)` : '없음']]),
        ...(p.finds.some(x => x.on) ? ['### 확인한 내용\n' + p.finds.filter(x => x.on).map(x => `- ${one(x.text)} (근거: ${one(x.from)})`).join('\n')] : []),
        ...p.tables.map(t => `### ${one(t.title)}\n` + table(t.head.map(one), t.rows.map(r => r.map(c => one(typeof c === 'number' ? c.toLocaleString('ko-KR') : c)))))].join('\n\n')],
      ['제안', '4단계', a.proposal || Q],
      ['확인할 가설', '4단계', table(['가설', '확인하는 방법', '맞다고 볼 기준'], on.map(h => [one(h.title), one(h.method), one(h.yes)]))],
      ['위험', '3·4단계', [a.risk || Q, ...miss.map(x => `- ${x}: ${Q}`)].join('\n')],
      ['결정', '5단계', list([['보고받을 사람', p.boss], ['결정', dec]])]];
    else l = [
      ['기본 정보', '기본 정보', list([['프로젝트', f.name], ['작성일', p.at], ['승인할 사람', p.apv]])],
      ['개요', '1·5단계', list([['설명', f.desc], ['문제', f.what], ['5단계 결정', dec]])],
      ['문제', '1~3단계', docs(p, 'report').slice(1, 3).map(x => x.t).join('\n\n')],
      ['해결 방안', '4·5단계', `${docs(p, 'report')[3].t}\n\n${list([['5단계 결정', dec]])}`],
      ['가설 및 지표', '4단계', table(['가설', '맞다고 볼 기준', '아니라고 볼 기준'], on.map(h => [one(h.title), one(h.yes), one(h.no_rule)]))],
      ['기능적 요구사항', '6단계', table(['번호', '요구사항', '완료 조건'], p.reqs.filter(r => r.on).map((r, j) => [j + 1, one(r.t), one(r.c)]))],
      ['비기능적 요구사항', '2·6단계', [a.nfr || Q, ...(p.file?.removed.length ? [`- 개인정보: 받은 파일에서 개인정보로 보이는 열(${p.file.removed.map(one).join(', ')})은 뺐어요.`] : [])].join('\n')],
      ['디자인 요구사항', '6단계', Q],
      ['출시 및 운영', '5단계', list([['5단계 결정', dec], ['나머지', Q]])],
      ['일정 및 담당', '7·8단계', p.tasks.length ? table(['할 일', '기간', '담당'], p.tasks.map(t => [one(t.n), `${t.s} ~ ${t.e}`, one(t.owner || '담당자 없음')])) : '7·8단계에서 정하면 채워져요.'],
      ['승인', '6단계', table(['승인할 사람', '상태', '날짜'], [[one(p.apv), APPR[p.appr.st] || '승인 전', p.appr.at || '-']])],
      ['남은 질문', '3·4단계', [...miss.map(x => `- ${x}: ${Q}`), ...p.hyps.filter(h => !h.on).map(h => `- 고르지 않은 가설: ${one(h.title)}`)].join('\n') || '없어요.']];
    return l.map(([h, src, g], j) => ({ h: `${j + 1} ${h}`, src, g, t: p.dx[k][j] ?? g, edited: p.dx[k][j] != null, ai: AIAT[k][j] }));
  }
  const md = (p, k) => [`# ${p.f.name || DOCS[k]} - ${DOCS[k]}`, ...docs(p, k).map(x => `## ${x.h}\n\n${x.t}`)].join('\n\n') + '\n';

  // 결정·승인 때의 내용. 결정 칸, 일정, 승인 칸은 "앞 내용"이 아니라서 뺀다
  const sig = (p, k) => JSON.stringify([docs(p, k).filter((_, j) => !(k === 'report' ? [6] : [9, 10]).includes(j)).map(x => [x.g, x.t]), k === 'report' ? p.boss : '']);
  // 앞 내용이 바뀌었으면 결정과 승인을 푼다(Q9). 중단은 사람이 바꾸기 전까지 그대로(Q11). 이력에 남길 말을 돌려준다
  function settle(p) {
    const out = [], d = p.dec, a = p.appr;
    if (d.v && d.v !== '중단' && !d.stale && d.sig !== sig(p, 'report')) { d.stale = 1; out.push('앞 내용이 바뀌어 1차 보고 결정을 다시 받아야 해요'); }
    if ((a.st === 'ok' || a.st === 'wait') && a.sig !== sig(p, 'prd')) { a.st = 'redo'; a.at = ''; out.push('앞 내용이 바뀌어 PRD 승인을 다시 받아야 해요'); }
    return out;
  }

  // 모른다고 둔 필수 항목. 프로젝트를 시작하기 전까지 채워야 한다(2026-12-28 결정)
  const unsure = p => STEPS.flatMap(s => s.f).filter(([k]) => p.un[k] && !(p.f[k] || '').trim()).map(x => x[1]);

  // ---------- 일정·업무량(T004). 날짜는 'YYYY-MM-DD', 근무일은 월~금 ----------
  const dayN = s => Date.parse(s) / 864e5, dayS = n => new Date(n * 864e5).toISOString().slice(0, 10);
  const isWork = s => { const w = new Date(dayN(s) * 864e5).getUTCDay(); return w > 0 && w < 6; };
  const nextWork = s => { while (!isWork(s)) s = dayS(dayN(s) + 1); return s; };
  const addWork = (s, k) => { let d = nextWork(s); for (let i = 0; i < k; i++) d = nextWork(dayS(dayN(d) + 1)); return d; };
  const workdays = (s, e) => { const out = []; if (!okDate(s) || !okDate(e)) return out; for (let n = dayN(s); n <= dayN(e); n++) if (isWork(dayS(n))) out.push(dayS(n)); return out; };
  const weekOf = (s, ws = 1) => dayS(dayN(s) - ((new Date(dayN(s) * 864e5).getUTCDay() - ws + 7) % 7)); // 그 주의 첫날. ws: 1 월요일, 0 일요일
  // 하루 시간 = h ÷ 근무일 수. 근무일이 없으면 시작일에 전부. h가 비었으면 나누지 않는다
  const spread = t => { const h = num(t.h); if (h === null) return []; const d = workdays(t.s, t.e); return d.length ? d.map(x => [x, h / d.length]) : [[t.s, h]]; };
  // 사람별·날짜별 시간. 완료한 일은 빼고, 시간이 빈 일은 unsized로 따로 센다. 같은 이름은 프로젝트를 합친다
  // 과부하: 하루 가능 시간(dayHours)을 넘거나, 한 주(월~금 5일) 가능 시간을 넘으면. 담당자 없음은 과부하로 보지 않는다
  function load(tasks, from, to, dayHours, ws = 1) {
    const people = {}, days = {}; let unsized = 0;
    tasks.forEach(t => {
      if (t.st === 3) return;
      if (num(t.h) === null) { unsized++; return; }
      const who = (t.owner || '').trim() || '담당자 없음', per = people[who] ||= { days: {}, weeks: {}, total: 0, over: false };
      spread(t).forEach(([d, h]) => { if (d < from || d > to) return; per.days[d] = (per.days[d] || 0) + h; const w = weekOf(d, ws); per.weeks[w] = (per.weeks[w] || 0) + h; per.total += h; days[d] = (days[d] || 0) + h; });
    });
    Object.entries(people).forEach(([who, per]) => { per.over = who !== '담당자 없음' && (Object.values(per.days).some(h => h > dayHours) || Object.values(per.weeks).some(h => h > dayHours * 5)); });
    return { people, days, unsized, dayHours };
  }
  // 뒤 일 밀기: 앞 일의 마감이 뒤 일의 시작과 같거나 늦으면, 뒤 일을 다음 근무일로 밀고 근무일 수는 그대로 둔다.
  // 연쇄로 이어지고 당기지는 않는다. 완료한 일은 건드리지 않는다. 순환이 있어도 한 번씩만 본다. 바뀐 것 [id, 전 시작, 전 마감, 새 시작, 새 마감]을 돌려주고 tasks를 바꾼다
  function push(tasks, id) {
    const out = [], seen = new Set([id]);
    const go = pid => { const pre = tasks.find(x => x.id === pid); if (!pre || !okDate(pre.e)) return;
      tasks.filter(x => x.after === pid).forEach(x => {
        if (seen.has(x.id) || x.st === 3 || !okDate(x.s) || !okDate(x.e) || !(pre.e >= x.s)) return; seen.add(x.id);
        const n = Math.max(1, workdays(x.s, x.e).length), s0 = x.s, e0 = x.e; x.s = nextWork(dayS(dayN(pre.e) + 1)); x.e = addWork(x.s, n - 1);
        out.push([x.id, s0, e0, x.s, x.e]); go(x.id); }); };
    go(id); return out;
  }
  // 먼저 끝나야 하는 일을 고를 때 순환이 생기면 막고 이유를 돌려준다. 빈 값은 괜찮다
  function cycle(tasks, id, pid) {
    if (!pid) return ''; if (pid === id) return '자기 자신은 먼저 끝나야 하는 일로 고를 수 없어요.';
    for (let c = pid, k = 0; c && k <= tasks.length; k++) { if (c === id) return '이 일이 끝나야 저 일이 시작하는 순환이 생겨요. 다른 일을 골라 주세요.'; c = (tasks.find(x => x.id === c) || {}).after; }
    return '';
  }
  // 제안을 넣었을 때의 결과. 원본(all)은 바꾸지 않고 복사본에서 계산한다.
  // all: 모든 진행 프로젝트의 할 일. q: 제안 {of: 바꿀 일 id(새 일이면 ''), id, n, team, owner, s, e, h, after}. o: {dayHours, ws: 주 시작 요일, end: 프로젝트 마감, proj: 이 프로젝트의 할 일}
  function preview(all, q, o) {
    const cp = all.map(t => ({ ...t })), id = q.of || q.id;
    let t = cp.find(x => x.id === id); if (!t) { t = { id, st: 0, pr: 0 }; cp.push(t); }
    Object.assign(t, { n: q.n ?? t.n, team: q.team ?? t.team, owner: q.owner ?? t.owner ?? '', s: q.s ?? t.s, e: q.e ?? t.e, h: q.h ?? t.h ?? '', after: q.after ?? t.after ?? '' });
    const pushed = push(cp, id);
    const changed = cp.filter(y => { const x = all.find(z => z.id === y.id); return !x || x.s !== y.s || x.e !== y.e; }).map(y => { const x = all.find(z => z.id === y.id) || {}; return [y.id, x.s || '', x.e || '', y.s, y.e]; });
    const owner = (t.owner || '').trim(), mon = okDate(t.s) && okDate(t.e) ? weekOf(t.s, o.ws) : '', sun = mon ? dayS(dayN(weekOf(t.e, o.ws)) + 6) : ''; // 일이 걸친 주 가운데 가장 바쁜 주를 센다
    const week = list => { if (!owner || !mon) return null; const L = load(list, mon, sun, o.dayHours, o.ws), per = L.people[owner]; return { hours: per ? Math.max(0, ...Object.values(per.weeks)) : 0, cap: o.dayHours * 5, over: !!(per && per.over) }; };
    const ids = new Set([id, ...(o.proj || []).map(x => x.id)]), endOk = list => !o.end || list.every(x => !ids.has(x.id) || !okDate(x.e) || x.e <= o.end);
    const wk = { before: week(all), after: week(cp) }, warn = [];
    if (!endOk(cp)) warn.push(`끝내야 하는 날 ${o.end}을 넘겨요`);
    if (wk.after && wk.after.over) warn.push(`${owner}님의 가능 시간을 넘어요(하루 ${o.dayHours}시간, 한 주 ${wk.after.cap}시간)`);
    return { changed, moved: changed.filter(c => c[0] !== id), pushed: pushed.length, wk, endOk: endOk(cp), endBefore: endOk(all), over: !!(wk.after && wk.after.over), warn };
  }

  const api = { DOCS, APPR, docs, md, sig, settle, move, state, alerts, unjudged, wrapNeed, endMd, okDate, moveDate, agentOwned, reopenAgent, agentErr, isOff, pickable, takeOwner, renameAgent, dropTeams, judgeMsg, apprMsg, lockMsg, mine, orgParse, orgLine, unsure, teams, gaps, left, STEPS, profile, calc, strange, need, dateOf, workdays, spread, load, push, cycle, preview, nextWork, addWork, isWork, weekOf };
  if (typeof module !== 'undefined') module.exports = api; else root.Flow = api;
})(this);
