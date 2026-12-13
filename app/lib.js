// 순수 함수 모음: CSV 파싱, 개인정보 의심 열 탐지, 분류별 집계. 브라우저와 node 양쪽에서 동작.
(function (root) {
  function parseCSV(text) {
    text = text.replace(/^﻿/, '');
    const rows = []; let row = [], f = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true;
      else if (c === ',') { row.push(f); f = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); f = ''; rows.push(row); row = []; }
      else f += c;
    }
    if (f !== '' || row.length) { row.push(f); rows.push(row); }
    const body = rows.filter(r => r.some(x => x.trim() !== ''));
    if (!body.length) return { headers: [], rows: [] };
    return { headers: body.shift().map(s => s.trim()), rows: body };
  }

  const HEAD = /이름|성명|성함|고객명|name|전화|휴대|연락처|phone|tel|mobile|이메일|메일|email|주소|address|주민|rrn|ssn|생년|birth|계좌|카드번호/i;
  const VALS = [
    ['이메일', /[\w.+-]+@[\w-]+\.[\w.-]+/],
    ['전화번호', /(^|\D)01[016-9][-\s]?\d{3,4}[-\s]?\d{4}(\D|$)/],
    ['주민등록번호', /(^|\D)\d{6}-?[1-4]\d{6}(\D|$)/],
  ];
  // 반환: [{col, name, reasons[]}]. 열 이름 또는 값 형식으로 의심되면 포함.
  function detectPII(headers, rows) {
    const out = [];
    headers.forEach((h, col) => {
      const reasons = [];
      if (HEAD.test(h)) reasons.push('열 이름이 개인정보 항목처럼 보입니다');
      for (const [label, re] of VALS) {
        const n = rows.reduce((a, r) => a + (re.test(r[col] || '') ? 1 : 0), 0);
        if (n > 0) reasons.push(`값 ${n}건이 ${label} 형식입니다`);
      }
      if (reasons.length) out.push({ col, name: h, reasons });
    });
    return out;
  }

  // 분류 열 추천: 이름이 분류 계열이면 우선, 아니면 값 종류가 적은(2~20) 첫 열.
  function guessCategoryCol(headers, rows, skip = []) {
    const byName = headers.findIndex((h, i) => !skip.includes(i) && /분류|카테고리|유형|category|type/i.test(h));
    if (byName >= 0) return byName;
    return headers.findIndex((h, i) => {
      if (skip.includes(i)) return false;
      const k = new Set(rows.map(r => (r[i] || '').trim())).size;
      return k >= 2 && k <= 20;
    });
  }

  // [{label,count}] 건수 내림차순. 빈 값은 '(빈 값)'.
  function aggregate(rows, col) {
    const m = new Map();
    rows.forEach(r => { const k = (r[col] || '').trim() || '(빈 값)'; m.set(k, (m.get(k) || 0) + 1); });
    return [...m].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count);
  }

  // 사람이 고친 항목(label 변경·excluded)을 반영: 같은 이름은 합치고 제외 항목은 분모에서 뺀다.
  function finalize(items) {
    const m = new Map();
    items.filter(i => !i.excluded).forEach(i => { const k = i.label.trim() || '(빈 값)'; m.set(k, (m.get(k) || 0) + i.count); });
    const total = [...m.values()].reduce((a, b) => a + b, 0);
    return { total, items: [...m].map(([label, count]) => ({ label, count, pct: total ? count / total * 100 : 0 })).sort((a, b) => b.count - a.count) };
  }

  function avgBy(rows, catCol, numCol) {
    const s = new Map();
    rows.forEach(r => { const v = parseFloat(r[numCol]); if (isNaN(v)) return; const k = (r[catCol] || '').trim() || '(빈 값)'; const a = s.get(k) || [0, 0]; a[0] += v; a[1]++; s.set(k, a); });
    return new Map([...s].map(([k, [t, n]]) => [k, t / n]));
  }

  const api = { parseCSV, detectPII, guessCategoryCol, aggregate, finalize, avgBy };
  if (typeof module !== 'undefined') module.exports = api; else root.PMLib = api;
})(this);
