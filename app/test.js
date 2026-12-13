// 실행: node app/test.js
// 자체 확인: 파일 조건·개인정보 열 탐지·분류별 집계·가설 문구가 명세대로 나오는지 assert 로 본다.
const assert = require('assert'), fs = require('fs'), L = require('./lib.js'), ai = require('./aiClient.js');
const buf = f => fs.readFileSync(__dirname + '/data/' + f);
const load = f => { const b = buf(f); return L.checkFile(f, b.length, b); };

// 1) 예시 CSV: 통과(개인정보 열 없음), 1,240행·5열
const s = load('sample-visit-sales-cs.csv');
assert.strictEqual(s.rows.length, 1240); assert.strictEqual(s.headers.length, 5);
assert.deepStrictEqual(L.detectPII(s.headers, s.rows), []);

// 2) 경고용 CSV: 고객명·연락처·이메일 열이 의심 열
const p = load('sample-with-pii.csv');
assert.deepStrictEqual(L.detectPII(p.headers, p.rows).map(x => x.name), ['고객명', '연락처', '이메일']);
// 열 이름이 평범해도 값 모양으로 탐지 (휴대폰·일반 전화·주민번호·이메일)
for (const v of ['010-1234-5678', '02-123-4567', '900101-1234567', 'a@b.co'])
  assert.strictEqual(L.detectPII(['메모'], [[v], ['x']]).length, 1, v);
assert.strictEqual(L.detectPII(['Phone'], [['x']]).length, 1); // 영문 열 이름, 대소문자 무관

// 3) 파일 조건: 확장자·크기·인코딩·열·행
const T = (n, b, size) => L.checkFile(n, size ?? b.length, b).code;
assert.strictEqual(T('a.xlsx', Buffer.from('a,b\n1,2')), 'ext');
assert.strictEqual(T('A.CSV', Buffer.from('a,b\n1,2'), L.MAX_BYTES + 1), 'size');
assert.strictEqual(T('a.csv', Buffer.from([0xff, 0xfe, 0x80, 0x81])), 'enc'); // UTF-8도 EUC-KR도 아님
assert.strictEqual(T('a.csv', Buffer.from('a\n1')), 'cols');
assert.strictEqual(T('a.csv', Buffer.from('a,b\n')), 'empty');
assert.strictEqual(T('a.CSV', Buffer.from('﻿a,b\n1,2')), undefined); // BOM 허용, 대문자 확장자 허용
assert.deepStrictEqual(L.checkFile('k.csv', 9, Buffer.from([0xc1, 0xa2, 0x2c, 0xb3, 0xaa, 0x0a, 0x31, 0x2c, 0x32])).headers, ['접', '나']); // EUC-KR 로 다시 읽기

// 4) 분류별 집계: 시안 수치와 같아야 함 (1,240 = 1,198 + 미분류 42)
(async () => {
  const r = await ai('analysis', { headers: s.headers, rows: s.rows });
  assert.deepStrictEqual(r.items.map(i => [i.label, i.count]), [
    ['배송·설치 일정 문의', 412], ['제품 사용법 문의', 287], ['가격·할인 문의', 203], ['상담 예약 변경 요청', 154], ['환불·교환 요청', 96], ['기타', 46]]);
  assert.strictEqual(r.uncls.count, 42);
  assert.strictEqual(r.items.reduce((a, i) => a + i.count, 0), 1198);
  assert.strictEqual(r.items[0].rep, '설치 일정을 알고 싶어요');
  assert.strictEqual(L.pct(412, 1198), 34.4);
  assert.strictEqual(ai.relatedLabel(r.items, '상담 예약 기능을 새로 만들어 달라는 요청').label, '상담 예약 변경 요청');
  // 내용 열이 없으면 분류 열을 그대로 집계
  const c = await ai('analysis', { headers: ['유형'], rows: [['a'], ['a'], ['b'], ['']] });
  assert.deepStrictEqual([c.items.map(i => i.count), c.uncls.count], [[2, 1], 1]);
  // 가설 3개, 3번째는 근거 약함
  const h = await ai('hypotheses', { items: r.items, den: 1198, request: '상담 예약 기능을 새로 만들어 달라는 요청' });
  assert.strictEqual(h.items.length, 3); assert.ok(h.items[2].weak && !h.items[0].weak);
  assert.ok(h.items[1].evidence.includes('154건(12.9%)'));
  console.log('OK');
})();
