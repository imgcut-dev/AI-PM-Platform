// 화면과 서버가 같이 쓰는 규칙: 단계별 칸, 표 요약, 집계 계산, 숫자 대조. 숫자는 모두 여기서(프로그램이) 계산한다.
(function (root) {
  // [키, 이름, AI에게 주는 뜻, 꼭 필요한지]
  const STEPS = [
    { n: '기본 정보', goal: '프로젝트의 이름, 기한, 함께할 팀을 정해요.', f: [['name', '프로젝트 이름', '받은 일을 짧게 부르는 이름(20자 안팎)', 1], ['desc', '한 줄 설명', '무엇을 하려는 일인지 한 문장', 1], ['end', '끝내야 하는 날', 'YYYY-MM-DD. 사용자가 말한 날짜만 적는다', 1], ['teams', '함께할 팀', '쉼표로 나눈 팀 이름', 1]] },
    { n: '문제 입력', goal: '누가 겪는 일이고, 무엇이 문제이며, 그대로 두면 어떻게 되는지 정리해요.', f: [['who', '누가', '불편이나 손해를 겪는 사람 또는 팀', 1], ['what', '문제', '그 사람에게 실제로 생기는 일. 해결책이 아니다', 1], ['harm', '그대로 두면', '누가 어떤 손해를 보는지', 1]] },
    { n: '데이터 상담', goal: '문제를 확인할 자료를 정하고 넣어요.', f: [['src', '받은 자료', '어디서 받은 어떤 자료인지. 없으면 무엇이 없는지', 1], ['rule', '자료 기준', '자료의 기간과, 어떤 기준으로 모으거나 분류했는지', 1]] },
    { n: '1차 분석', goal: '자료에서 확인한 것과 아직 모르는 것을 나눠요.', f: [] },
    { n: '가설·검증', goal: '원인이나 해결 방향을 가설로 세우고 확인할 방법을 정해요.', f: [] },
  ];
  const LATER = ['1차 보고', 'PRD 초안', '프로젝트 생성', '담당자 배정'];

  const num = v => { const t = String(v ?? '').trim().replace(/,/g, ''); return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : null; };
  const DATE = /^(\d{4})[-./](\d{1,2})[-./](\d{1,2})/;
  const dateOf = v => { const m = String(v ?? '').trim().match(DATE); return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : null; };
  const asksDeadline = text => /언제까지[^.!?]*(?:나요|까요|\?|알려)|(?:기한|마감일|완료일)(?:을|은|이|는)?\s*(?:알려|언제|어떻게 정)/.test(text);
  function deadlineAfter(today, period) {
    const date = new Date(today + 'T00:00:00Z');
    const day = date.getUTCDate();
    if (period === 'month') {
      date.setUTCMonth(date.getUTCMonth() + 1, 1);
      const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
      date.setUTCDate(Math.min(day, last));
    } else date.setUTCDate(day + 7);
    return date.toISOString().slice(0, 10);
  }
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
    return out;
  };

  // 모른다고 둔 필수 항목. 프로젝트를 시작하기 전까지 채워야 한다(2026-12-28 결정)
  const unsure = p => STEPS.flatMap(s => s.f).filter(([k]) => p.un[k] && !(p.f[k] || '').trim()).map(x => x[1]);

  const api = { unsure, STEPS, LATER, profile, calc, strange, need, dateOf, asksDeadline, deadlineAfter };
  if (typeof module !== 'undefined') module.exports = api; else root.Flow = api;
})(this);
