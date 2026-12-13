// 실행: node app/test.js  (집계·개인정보 탐지·CSV 파싱 자체 확인)
const assert = require('assert'), fs = require('fs'), L = require('./lib.js');
const rd = f => L.parseCSV(fs.readFileSync(__dirname + '/data/' + f, 'utf8'));

const s = rd('sample-visit-sales-cs.csv');
assert.strictEqual(s.rows.length, 120);
assert.deepStrictEqual(L.detectPII(s.headers, s.rows), [], '예시 CSV에 개인정보 의심 열이 없어야 함');
const col = L.guessCategoryCol(s.headers, s.rows);
assert.strictEqual(s.headers[col], '문의분류');
const f = L.finalize(L.aggregate(s.rows, col));
assert.strictEqual(f.total, 120);
assert.deepStrictEqual(f.items[0], { label: '해지·청약철회 요청', count: 30, pct: 25 });
assert.strictEqual(f.items.find(i => i.label === '앱 로그인 어려움').count, 7);

const p = rd('sample-with-pii.csv');
assert.deepStrictEqual(L.detectPII(p.headers, p.rows).map(x => x.name), ['고객명', '연락처', '이메일']);
// 열 이름이 평범해도 값으로 탐지
assert.strictEqual(L.detectPII(['메모'], [['010-1234-5678'], ['x']]).length, 1);

assert.deepStrictEqual(L.parseCSV('﻿a,b\r\n"x,1","y ""q"""\r\n').rows, [['x,1', 'y "q"']]);
// 수정 반영: 이름 합치기 + 제외
const e = L.finalize([{ label: 'A', count: 3 }, { label: 'A', count: 1 }, { label: 'B', count: 4, excluded: true }, { label: 'C', count: 4 }]);
assert.deepStrictEqual(e, { total: 8, items: [{ label: 'A', count: 4, pct: 50 }, { label: 'C', count: 4, pct: 50 }] });
console.log('OK');
