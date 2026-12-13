// AI 호출은 이 함수 하나(aiClient)로만 합니다.
// 지금은 모두 가상 응답입니다(CEO 결정 2026-12-14). 네트워크 호출·API 키·환경변수를 쓰지 않습니다.
//
// ▶ 실제 AI를 연결할 자리(데모 이후, 키 승인 뒤):
//   아래 aiClient 안에서 mock[task] 대신 서버(키를 숨긴 프록시)로 payload를 보내고,
//   mock[task]와 같은 모양의 결과를 돌려주면 화면 코드는 바꾸지 않아도 됩니다.
//   브라우저 코드에 키를 직접 넣지 않습니다.
(function (root) {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const P = typeof require !== 'undefined' ? require('./lib.js') : root.PMLib;
  const pct = (n, d) => P.pct(n, d);
  const fmt = n => n.toLocaleString('en-US');
  const josa = (w, a, b) => { const c = w.trim().slice(-1).charCodeAt(0); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? a : b; };

  // ---- 가상 분류 규칙 (실제 AI 대신 키워드로 나눔). 앞에서부터 처음 맞는 분류 ----
  const RULES = [
    ['상담 예약 변경 요청', /예약|상담 시간/],
    ['환불·교환 요청', /환불|교환|반품/],
    ['가격·할인 문의', /가격|할인|비용|요금/],
    ['배송·설치 일정 문의', /설치|배송|일정|도착/],
    ['제품 사용법 문의', /사용|설정|리모컨|전원|작동|고장/],
  ];
  // 내용이 비었거나 한글·영문·숫자가 2자 미만이면 null(분류 못 함), 규칙에 안 맞으면 '기타'
  function classify(text) {
    const t = (text || '').trim();
    if ((t.match(/[가-힣A-Za-z0-9]/g) || []).length < 2) return null;
    const r = RULES.find(([, re]) => re.test(t));
    return r ? r[0] : '기타';
  }

  const STOP = ['문의', '요청', '기타'];
  // 처음 요청과 관련된 분류: 분류 이름 속 낱말(2자 이상)이 요청 글에 들어 있으면 관련
  function relatedLabel(items, request) {
    return items.find(i => i.label.split(/[·\s,/]+/).some(w => w.length >= 2 && !STOP.includes(w) && request.includes(w))) || null;
  }

  const mock = {
    // 패널 대화: 답변을 칸에 넣을 문장으로 정리
    chat: ({ answer }) => ({ field: answer.trim().replace(/[.。]+$/, '') }),

    // 세 칸 → 정리된 문제 문장
    sentence: ({ who, what, harm }) => ({ text: `${who}${josa(who, '이', '가')} ${what}. 그 결과 ${harm}.` }),

    // CSV → 분류별 건수. 건수는 CSV에서 실제로 센 값이고, 분류를 나누는 규칙만 가상입니다.
    analysis: ({ headers, rows }) => {
      const cc = P.findCol(headers, /내용|content|message|본문/i);
      const out = new Map(); let unc = new Map();
      const add = (m, label, rep) => { const e = m.get(label) || { count: 0, reps: new Map() }; e.count++; e.reps.set(rep, (e.reps.get(rep) || 0) + 1); m.set(label, e); };
      if (cc >= 0) {
        rows.forEach(r => { const t = (r[cc] || '').trim(), l = classify(t); l ? add(out, l, t) : add(unc, '미분류', t || '–'); });
      } else { // 내용 열이 없으면 분류/유형 열을 그대로 씀
        const col = P.findCol(headers, /분류|유형|카테고리|category|type/i);
        if (col < 0) throw new Error('분류할 열을 찾지 못했습니다');
        rows.forEach(r => { const l = (r[col] || '').trim(); l ? add(out, l, '–') : add(unc, '미분류', '–'); });
      }
      const rep = e => [...e.reps].sort((a, b) => b[1] - a[1])[0][0];
      const items = [...out].map(([label, e]) => ({ label, count: e.count, rep: rep(e) })).sort((a, b) => b.count - a.count);
      // '기타'는 항상 맨 아래
      items.sort((a, b) => (a.label === '기타') - (b.label === '기타'));
      const u = unc.get('미분류');
      return { total: rows.length, items, uncls: { count: u ? u.count : 0, rep: u ? '내용이 비었거나 읽을 수 없음' : '–' }, byContent: cc >= 0 };
    },

    // 확인한 분석 → 가설 3개 (V: 다시 요청할 때마다 판정 기준 숫자만 바뀜)
    hypotheses: ({ items, den, request }, v) => {
      const rel = relatedLabel(items, request);
      const top = items.find(i => i !== rel && i.label !== '기타') || items[0];
      const sec = rel || items.find(i => i !== top && i.label !== '기타') || items[1] || top;
      const half = [50, 60, 40][v % 3], mon = [30, 40, 20][v % 3];
      const ev = i => `${i.label} ${fmt(i.count)}건(${pct(i.count, den)}%)`;
      const H1 = /배송|설치/.test(top.label)
        ? { title: '배송·설치 일정 안내가 부족해 고객이 따로 문의한다', method: '일정 문의 100건을 읽고 "안내를 못 받음" vs "안내를 받았지만 다시 묻는 경우"로 나눈다', rule: `"안내를 못 받음"이 ${half === 50 ? '절반' : half + '%'} 이상이면 맞음` }
        : { title: `고객에게 필요한 안내가 부족해 '${top.label}'이(가) 많다`, method: `'${top.label}' 100건을 읽고 "안내를 못 받음" vs "안내를 받았지만 다시 묻는 경우"로 나눈다`, rule: `"안내를 못 받음"이 ${half === 50 ? '절반' : half + '%'} 이상이면 맞음` };
      const H2 = /예약/.test(sec.label)
        ? { title: '고객이 상담 시간을 바꾸기 어려워 여러 번 전화한다', method: '예약 변경 요청 고객이 같은 달에 몇 번 문의했는지 센다 (개인정보 없이 건수만)', rule: `한 달에 3번 이상 문의한 비율이 ${mon}% 이상이면 맞음` }
        : { title: `'${sec.label}'을(를) 겪는 고객이 같은 내용을 여러 번 문의한다`, method: `'${sec.label}' 고객이 같은 달에 몇 번 문의했는지 센다 (개인정보 없이 건수만)`, rule: `한 달에 3번 이상 문의한 비율이 ${mon}% 이상이면 맞음` };
      const list = [
        { title: H1.title, evidence: `근거: ${ev(top)}이(가) 가장 많음`, method: H1.method, rule: H1.rule, weak: false },
        { title: H2.title, evidence: `근거: ${ev(sec)}.${rel ? ` 요청(${request.slice(0, 20)}${request.length > 20 ? '…' : ''})과 직접 관련` : ''}`, method: H2.method, rule: H2.rule, weak: false },
        { title: '요청이 말한 원인 때문에 문의가 늘었다 (요청의 전제)',
          evidence: rel ? `근거: 분석 결과만으로는 알 수 없음. 요청과 관련된 분류는 ${pct(rel.count, den)}%뿐이라 먼저 확인이 필요함` : '근거: 분석 결과만으로는 알 수 없음. 요청과 관련된 분류를 찾지 못해 먼저 확인이 필요함',
          method: '영업팀 인터뷰 2~3명 + 월별 문의 건수 추이 확인', rule: '관련 문의가 월별로 늘어난 달이 있으면 보류에서 맞음으로 변경', weak: true },
      ];
      const M = [
        { extra: '문의 원문 중 "안내를 받았는지" 알 수 있는 기록(안내 발송 이력)', methods: [
          { name: '문의 100건 직접 읽기', time: '반나절', trust: '중간', data: '원문 100건(이미 있음)' },
          { name: '고객 인터뷰 3~5명', time: '2~3일', trust: '높음', data: '인터뷰 동의를 받은 고객' },
          { name: '안내 문구를 바꾼 뒤 문의 건수 비교', time: '2주', trust: '높음', data: '안내 변경 전후 문의 건수' } ] },
        { extra: '같은 고객의 반복 문의를 셀 수 있는 익명 구분값(개인정보 아님)', methods: [
          { name: '같은 달 문의 횟수 세기', time: '1일', trust: '중간', data: '익명 구분값, 접수일' },
          { name: '상담 담당자 5명 인터뷰', time: '2일', trust: '중간', data: '–' },
          { name: '통화 기록 샘플 10건 확인', time: '2일', trust: '낮음', data: '통화 기록(개인정보 제외)' } ] },
        { extra: '최근 6개월 월별 문의 건수, 영업팀이 요청한 근거 자료', methods: [
          { name: '월별 문의 건수 추이 보기', time: '반나절', trust: '중간', data: '최근 6개월 접수일' },
          { name: '영업팀 인터뷰 2~3명', time: '2일', trust: '중간', data: '–' },
          { name: '예약 안내를 임시로 붙여 보기(A/B)', time: '2주', trust: '높음', data: '실험 전후 문의 건수' } ] },
      ];
      list.forEach((x, k) => Object.assign(x, M[k]));
      return { items: list };
    },
    // 가설 더 만들기 (4·5번째). 분석 결과에 없는 열이 필요하면 "필요한 추가 데이터"로 안내
    more: ({ items, den }, v) => {
      const big = items.filter(i => i.label !== '기타');
      const t = big[2] || big[big.length - 1] || items[0];
      return { items: [
        { title: `'${t.label}'은(는) 특정 지역이나 상품에 몰려 있다`, evidence: `근거: ${t.label} ${fmt(t.count)}건(${pct(t.count, den)}%). 지역·상품별로는 아직 나누지 않음`,
          method: '지역·상품별로 건수를 나눠 한 곳에 절반 이상 몰리는지 본다', rule: `한 지역(또는 상품)이 ${[50, 60, 40][v % 3]}% 이상이면 맞음`, weak: false,
          extra: '지역, 상품 열이 있는 상담 기록', methods: [
            { name: '지역·상품별 건수 나누기', time: '반나절', trust: '중간', data: '지역·상품 열' },
            { name: '해당 지역 담당 영업 인터뷰', time: '2일', trust: '중간', data: '–' } ] },
        { title: '처리가 늦어질수록 같은 문의가 다시 들어온다', evidence: '근거: 분석 결과에는 처리 시간·재문의 정보가 없어 알 수 없음',
          method: '처리 일수와 재문의 여부를 짝지어 비교한다', rule: `처리 7일 초과 건의 재문의 비율이 7일 이하보다 ${[10, 15, 5][v % 3]}%p 이상 높으면 맞음`, weak: true,
          extra: '접수일·처리완료일(또는 처리 일수), 재문의 여부', methods: [
            { name: '처리 일수별 재문의 비율 비교', time: '1일', trust: '중간', data: '처리 일수, 재문의 여부' },
            { name: '재문의 고객 인터뷰 3명', time: '2~3일', trust: '높음', data: '인터뷰 동의를 받은 고객' } ] },
      ] };
    },
    // 데이터 상담: 문제 문장과 답을 바탕으로 모을 데이터 안내
    dataAdvice: ({ have, period }) => ({
      text: `말씀해 주신 "${have}"(${period})를 기준으로, 다음 순서로 확인하길 권합니다.`,
      items: ['문의를 종류별로 나눈 건수 (예: 일정·가격·사용법)', '같은 기간의 전체 건수 — 비율의 분모', '처리 상태(완료·진행·대기)와 접수일'] }),
  };

  // 시험용: 주소에 ?fail=chat,analysis,hypotheses 를 붙이면 해당 AI 호출이 처음 한 번 실패합니다(오류 화면 확인용).
  const failOnce = new Set((typeof location !== 'undefined' ? new URLSearchParams(location.search).get('fail') || '' : '').split(',').filter(Boolean));

  // task: 'chat' | 'sentence' | 'analysis' | 'hypotheses'
  async function aiClient(task, payload, variant = 0) {
    await wait(task === 'analysis' ? 1800 : 700); // 진행 상태를 보여 주기 위한 지연
    if (failOnce.delete(task)) throw new Error('AI가 응답하지 못했습니다');
    return { virtual: true, ...mock[task](payload, variant) };
  }
  aiClient.classify = classify; aiClient.relatedLabel = relatedLabel;
  if (typeof module !== 'undefined') module.exports = aiClient; else root.aiClient = aiClient;
})(this);
