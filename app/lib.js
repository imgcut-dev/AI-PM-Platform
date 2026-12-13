// 순수 함수 모음: CSV 파싱, 개인정보 의심 열 탐지, 집계, 파일 검사. 브라우저와 node 양쪽에서 동작.
(function (root) {
  const MAX_BYTES = 5 * 1024 * 1024;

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

  // 바이트 → 글자. UTF-8(BOM 허용)을 먼저, 실패하면 EUC-KR. 둘 다 실패하면 null.
  function decode(buf) {
    for (const enc of ['utf-8', 'euc-kr']) {
      try { return new TextDecoder(enc, { fatal: true }).decode(buf); } catch (e) { /* 다음 인코딩 */ }
    }
    return null;
  }

  // 파일 조건 검사(개발 리드 확정 2026-12-14). 문제가 있으면 { code } 반환, 통과하면 { headers, rows }.
  // code: ext | size | enc | cols | empty
  function checkFile(name, size, buf) {
    if (!/\.csv$/i.test(name) || size > MAX_BYTES) return { code: name && /\.csv$/i.test(name) ? 'size' : 'ext' };
    const text = decode(buf);
    if (text === null) return { code: 'enc' };
    const { headers, rows } = parseCSV(text);
    if (headers.length < 2) return { code: 'cols' };
    if (!rows.length) return { code: 'empty' };
    return { headers, rows };
  }

  // 개인정보 의심 열 (개발 리드·프로덕트 리드 확정). 열 이름 또는 값 모양이 1건이라도 걸리면 의심 열.
  // 열 이름: 소문자로 바꾸고 공백·_·-·. 를 지운 뒤 키워드가 "포함"되면 의심 (E-Mail, user_email, Phone_No 모두 잡힘)
  const KEYS = ['이름', '성명', '성함', '고객명', '연락처', '전화', '휴대', '핸드폰', '주소', '이메일', '메일', '주민', '생년월일', '계좌', '카드번호', // PRD 한글 15개
    'name', 'phone', 'tel', 'mobile', 'email', 'address', 'birth', 'ssn']; // PRD 영문 8개
  const headHit = h => { const n = h.toLowerCase().replace(/[\s_\-.]/g, ''); return KEYS.some(k => n.includes(k)); };
  // 값 모양: 칸 전체가 번호인 경우(구분자 - . 공백 () 허용, +82·82 → 0)와, 글 속에 번호가 섞인 경우 둘 다 본다.
  const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/;
  const IN_MOBILE = /(?<!\d)(\+82[-.\s]?\(?|\(?0)1[016789]\)?[-.\s]?\d{3,4}[-.\s]?\d{4}(?!\d)/;
  const IN_LAND = /(?<!\d)(\+82[-.\s]?\(?|\(?0)[2-6]\d?\)?[-.\s]?\d{3,4}[-.\s]?\d{4}(?!\d)/;
  const RRN = /(?<!\d)\d{6}-?[1-4]\d{6}(?!\d)/;
  function cellPII(v) { // 맞는 종류 이름 또는 null
    if (v.includes('@') && EMAIL.test(v)) return '이메일';
    if (!/\d/.test(v)) return null;
    if (RRN.test(v)) return '주민등록번호';
    const d = v.replace(/[\s\-.()]/g, '').replace(/^\+?82/, '0');
    if (/^01[016789]\d{7,8}$/.test(d) || IN_MOBILE.test(v)) return '휴대폰 번호';
    if (/^0[2-6]\d{7,9}$/.test(d) || IN_LAND.test(v)) return '일반 전화번호';
    return null;
  }
  // 반환: [{col, name, reasons[]}]. 값은 전체 행을 검사한다.
  function detectPII(headers, rows) {
    const out = [];
    headers.forEach((h, col) => {
      const reasons = [], n = {};
      if (headHit(h)) reasons.push('열 이름이 개인정보 항목처럼 보입니다');
      for (let i = 0; i < rows.length; i++) { const k = cellPII(rows[i][col] || ''); if (k) n[k] = (n[k] || 0) + 1; }
      for (const k in n) reasons.push(`값 ${n[k]}건이 ${k} 형식입니다`);
      if (reasons.length) out.push({ col, name: h, reasons });
    });
    return out;
  }

  // 열 찾기: 이름이 re에 맞는 첫 열, 없으면 -1
  const findCol = (headers, re) => headers.findIndex(h => re.test(h));

  // 분류 열 직접 집계(내용 열이 없을 때). [{label,count,rep}] 건수 내림차순.
  function aggregate(rows, col) {
    const m = new Map();
    rows.forEach(r => { const k = (r[col] || '').trim() || '(빈 값)'; m.set(k, (m.get(k) || 0) + 1); });
    return [...m].map(([label, count]) => ({ label, count, rep: '–' })).sort((a, b) => b.count - a.count);
  }

  const pct = (n, d) => (d ? Math.round(n / d * 1000) / 10 : 0);

  const api = { MAX_BYTES, parseCSV, decode, checkFile, detectPII, findCol, aggregate, pct };
  if (typeof module !== 'undefined') module.exports = api; else root.PMLib = api;
})(this);
