// 가상 예시 CSV 생성기. 실행: node app/tools/make-samples.js
// 결과: data/sample-visit-sales-cs.csv (1,240행, 개인정보 없음), data/sample-with-pii.csv (경고 시험용, 가상 값),
//       data/samples.js (file:// 로 열어도 "예시 데이터 쓰기"가 되도록 위 두 CSV를 글자 그대로 담음)
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'data');
let seed = 20261214; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
const pick = a => a[Math.floor(rnd() * a.length)];
// 첫 문장이 가장 자주 나오도록 가중
const weighted = a => a[Math.min(a.length - 1, Math.floor(rnd() ** 2 * a.length))];

const CATS = [ // [건수, 문의유형, 문장들(앞쪽일수록 자주)]
  [412, '일정', ['설치 일정을 알고 싶어요', '배송 날짜가 언제인지 궁금합니다', '설치 기사님이 언제 오시는지 알려 주세요', '제품이 아직 도착하지 않았어요']],
  [287, '사용', ['리모컨 설정 방법이 궁금해요', '전원이 켜지지 않아요', '사용 방법을 다시 알려 주세요', '작동 중에 소리가 나요']],
  [203, '가격', ['할인 조건이 궁금합니다', '가격이 얼마인지 알고 싶어요', '추가 비용이 있나요', '요금 납부 방법을 알려 주세요']],
  [154, '예약', ['상담 시간을 바꾸고 싶어요', '예약한 상담을 다른 날로 옮기고 싶어요', '상담 예약 시간을 변경해 주세요']],
  [96, '교환', ['구매한 제품을 교환하고 싶어요', '환불 절차를 알려 주세요', '반품은 어떻게 하나요']],
  [46, '기타', ['담당자를 바꿔 주세요', '회사 위치가 어디인가요', '감사 인사를 전하고 싶어요']],
];
const UNC = [30, 6, 6]; // 분류 못 함 42건: 빈 내용 30, '.' 6, '??' 6
const REG = ['서울', '경기', '부산', '대구', '인천', '광주', '대전'];
const ST = ['완료', '완료', '완료', '진행', '대기'];

const rows = [];
const date = () => { const d = Math.floor(rnd() * 31); return d < 30 ? `2026-11-${String(d + 1).padStart(2, '0')}` : '2026-12-01'; };
CATS.forEach(([n, type, texts]) => { for (let i = 0; i < n; i++) rows.push([date(), pick(REG), type, weighted(texts), pick(ST)]); });
['', '.', '??'].forEach((t, k) => { for (let i = 0; i < UNC[k]; i++) rows.push([date(), pick(REG), '기타', t, pick(ST)]); });
rows.sort((a, b) => a[0].localeCompare(b[0]) || rnd() - 0.5);

const toCSV = (head, rs) => [head, ...rs].map(r => r.join(',')).join('\n') + '\n';
const main = toCSV(['접수일', '지역', '문의유형', '내용', '처리상태'], rows);

// 경고 시험용: 고객명·연락처·이메일 열이 있는 가상 값 (010-0000-xxxx, example.com 은 실제로 쓰이지 않는 값)
const pii = toCSV(['접수일', '지역', '고객명', '연락처', '이메일', '문의유형', '내용', '처리상태'],
  rows.slice(0, 20).map((r, i) => [r[0], r[1], `가상고객${i + 1}`, `010-0000-${String(1000 + i)}`, `user${i + 1}@example.com`, r[2], r[3], r[4]]));

fs.writeFileSync(path.join(dir, 'sample-visit-sales-cs.csv'), main);
fs.writeFileSync(path.join(dir, 'sample-with-pii.csv'), pii);
fs.writeFileSync(path.join(dir, 'samples.js'), `// make-samples.js가 만든 파일입니다. 직접 고치지 마세요.\nwindow.SAMPLES = ${JSON.stringify({ 'sample-visit-sales-cs.csv': main, 'sample-with-pii.csv': pii })};\n`);
console.log('rows', rows.length);
