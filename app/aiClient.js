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
    sentence: ({ who, what, harm }, v) => ({ text: v % 2 ? `[누가] ${who} / [현상] ${what} / [손해] ${harm}` : aiClient.compose(who, what, harm) }),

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

    // 확인한 분석 → 가설 4개. 숫자(건수·비율)는 확인된 분석표에서 가져오고, 문장·검증 방법·판정 기준은 가상 응답.
    // v: [다시 요청]을 누를 때마다 판정 기준 숫자만 바뀜
    hypotheses: ({ items, den, request }, v) => {
      const rel = relatedLabel(items, request);
      const top = items.find(i => i !== rel && i.label !== '기타') || items[0];
      const sec = rel || items.find(i => i !== top && i.label !== '기타') || items[1] || top;
      const hi = [50, 60, 40][v % 3], lo = [30, 40, 20][v % 3], mon = [30, 40, 20][v % 3];
      const ev = i => `${i.label} ${fmt(i.count)}건(${pct(i.count, den)}%)`;
      const M = (name, time, data, trust, burden, rec) => ({ name, time, data, trust, burden, rec: !!rec });
      const h1 = { title: /배송|설치/.test(top.label) ? '배송·설치 일정 안내가 부족해 고객이 따로 문의한다' : `고객에게 필요한 안내가 부족해 '${top.label}'이(가) 많다`,
        evidence: `${ev(top)}이(가) 가장 많음`,
        methods: [M('문의 100건을 읽고 "안내 못 받음"과 "받았지만 재문의"로 나누기', '0.5일', '추가 없음', '중', '없음', 1), M('안내(알림) 발송 기록과 문의 대조', '1일', '안내(알림) 발송 기록', '높음', 'CSV 1개'), M('고객 인터뷰 3명', '3일', '없음', '중', '없음')],
        extraData: ['안내(알림) 발송 기록 (방법 B용)'], rules: { yes: `"안내 못 받음" ${hi}% 이상`, no: `${lo}% 미만`, hold: `${lo}~${hi}%: 인터뷰 추가` } };
      const h2 = { title: /예약/.test(sec.label) ? '고객이 상담 시간을 바꾸기 어려워 여러 번 전화한다' : `'${sec.label}'을(를) 겪는 고객이 같은 내용을 여러 번 문의한다`,
        evidence: `${ev(sec)}.${rel ? ' 요청과 직접 관련' : ''}`,
        methods: [M(`'${sec.label}' 100건 읽기`, '0.5일', '추가 없음', '낮음', '없음', 1), M('같은 고객의 월간 문의 횟수 집계', '1일', '익명 고객 번호 열', '높음', 'CSV 열 추가'), M('영업팀 인터뷰 2~3명', '2일', '없음', '중', '없음')],
        extraData: ['익명 고객 번호가 있는 상담 기록 (방법 B용)'], rules: { yes: `월 3회 이상 문의 고객 ${mon}% 이상`, no: '10% 미만', hold: `10~${mon}%: 보류` } };
      const h3 = { title: /예약/.test((rel || {}).label || '') ? '상담 예약 기능이 없어서 문의가 늘었다 (요청의 전제)' : '요청이 말한 원인 때문에 문의가 늘었다 (요청의 전제)', weak: true,
        evidence: rel ? `분석 결과만으로는 알 수 없음. ${rel.label} 관련 문의는 ${pct(rel.count, den)}%뿐이라 확인이 필요함` : '분석 결과만으로는 알 수 없음. 요청과 관련된 분류를 찾지 못해 확인이 필요함',
        methods: [M('월별 문의 건수 추이 확인', '0.5일', '최근 6개월 월별 문의 건수', '중', 'CSV 1개', 1), M('영업팀 인터뷰 2~3명', '2일', '없음', '중', '없음'), M('요청한 기능 시범 운영(A/B)', '2주 이상', '없음', '높음', '개발 필요(부담 큼)')],
        extraData: ['최근 6개월 월별 문의 건수'], rules: { yes: '관련 문의가 월별로 계속 늘면 맞음', no: '늘지 않으면 아님', hold: '일부 달만 늘면 보류' } };
      const h4 = { title: '문의 증가는 방문 판매 건수가 늘어서이고 문의 비율은 그대로다', evidence: '분석에서 방문 판매 건수(분모)를 아직 월별로 보지 못함',
        methods: [M('월별 문의 ÷ 방문 판매 건수 비교', '0.5일', '월별 방문 판매 건수', '높음', 'CSV 1개', 1), M('영업팀 인터뷰 2명', '1일', '없음', '낮음', '없음')],
        extraData: ['최근 6개월 월별 방문 판매 건수'], rules: { yes: '비율 변화 ±10% 이내면 맞음', no: '±10% 초과면 아님', hold: '자료 부족이면 보류' } };
      // 5~9단계가 읽는 이름도 함께 채움: method(추천 방법), rule(맞음 기준), extra(추가 데이터 문구)
      const list = [h1, h2, h3, h4].map(h => ({ weak: false, ...h, method: h.methods.find(m => m.rec).name, rule: h.rules.yes, extra: h.extraData.join(', ') }));
      return { items: list };
    },
  };

  // 시험용: 주소에 ?fail=chat,analysis,hypotheses 를 붙이면 해당 AI 호출이 처음 한 번 실패합니다(오류 화면 확인용).
  const failOnce = new Set((typeof location !== 'undefined' ? new URLSearchParams(location.search).get('fail') || '' : '').split(',').filter(Boolean));

  // task: 'chat' | 'sentence' | 'analysis' | 'hypotheses'
  async function aiClient(task, payload, variant = 0) {
    await wait(task === 'analysis' ? 1800 : 700); // 진행 상태를 보여 주기 위한 지연
    if (failOnce.delete(task)) throw new Error('AI가 응답하지 못했습니다');
    return { virtual: true, ...mock[task](payload, variant) };
  }
  aiClient.compose = (who, what, harm) => `${who}${josa(who, '이', '가')} ${what}. 그 결과 ${harm}.`;
  aiClient.classify = classify; aiClient.relatedLabel = relatedLabel;
  if (typeof module !== 'undefined') module.exports = aiClient; else root.aiClient = aiClient;
})(this);
