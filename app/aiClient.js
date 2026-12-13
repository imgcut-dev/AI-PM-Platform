// AI 호출은 이 함수 하나로만 합니다. 지금은 모두 가상 응답이며 네트워크 호출·API 키·환경변수를 쓰지 않습니다.
//
// ▶ 실제 AI를 연결할 자리(데모 이후 키 승인 뒤):
//   이 함수 안에서 mock[task] 대신 서버(키를 숨긴 프록시)로 payload를 보내고 같은 모양의 결과를 돌려주면 됩니다.
//   브라우저 코드에 키를 직접 넣지 않습니다.
(function (root) {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const pct = n => (Math.round(n * 10) / 10).toString();

  const mock = {
    // 요청 → 질문 3개
    questions: ({ request }) => ({
      items: [
        '이 문제로 불편을 겪는 사람은 누구인가요? (예: 방문 판매 고객, 상담 담당자)',
        '지금 어떤 일이 벌어지고 있나요? 직접 본 사례나 숫자가 있으면 함께 적어 주세요.',
        '해결하지 않으면 어떤 손해가 생기나요? (예: 해지 증가, 처리 시간 증가)',
      ],
    }),
    // 답변 → 문제 문장 (누가·현상·손해)
    sentence: ({ answers }, v) => {
      const [who, what, harm] = answers.map(s => s.trim().replace(/[.。]$/, ''));
      return { text: v % 2 === 0
        ? `${who}은(는) ${what}. 이로 인해 ${harm}.`
        : `[누가] ${who} / [현상] ${what} / [손해] ${harm}` };
    },
    // 문제에 맞는 데이터 가이드 체크리스트 (고정 내용)
    checklist: () => ({
      groups: [
        { title: '확보할 데이터', items: ['CS 접수 내역 (최근 3개월 이상, 접수일·문의분류 포함)', '전체 접수 건수 — 비율의 분모', '방문 판매 계약 건수 (같은 기간)'] },
        { title: '볼 지표', items: ['문의분류별 건수·비율', '분류별 평균 처리일수', '재문의 비율'] },
        { title: '분석 방법', items: ['분류별 건수 ÷ 전체 건수로 비율 계산 (분모를 함께 적기)', '월별 추이로 일시적 급증인지 확인'] },
        { title: '요청할 팀', items: ['CS팀 — 접수 내역, 분류 기준', '영업팀 — 계약 건수', '개발팀 — 앱 로그인 오류 로그 (필요 시)'] },
      ],
    }),
    // 집계 결과에 대한 해석 문구 (집계 숫자는 CSV에서 실제로 계산한 값)
    analysis: ({ total, items }) => {
      const [a, b] = items;
      return { notes: [
        `전체 ${total}건 중 '${a.label}'이(가) ${a.count}건(${pct(a.pct)}%)으로 가장 많습니다.`,
        b ? `다음은 '${b.label}' ${b.count}건(${pct(b.pct)}%)입니다. 상위 2개 분류가 전체의 ${pct(a.pct + b.pct)}%입니다.` : '',
        '분류 이름과 건수는 사람이 확인해야 합니다. 이름이 모호하거나 합쳐야 할 분류가 있으면 다음 화면에서 고쳐 주세요.',
      ].filter(Boolean) };
    },
    // 사람이 확인한 분석 → 가설·검증 방법·판정 기준
    hypotheses: ({ items, total, request, avgDays }, v) => {
      const top = items[0];
      const words = (request.match(/[가-힣A-Za-z]{2,}/g) || []);
      const related = items.find(i => words.some(w => w.length >= 2 && i.label.includes(w)));
      const out = [];
      if (related) out.push({
        title: v % 2 ? `'${related.label}'은(는) 다수의 요구가 아닐 수 있다` : `처음 요청과 직접 관련된 '${related.label}'은(는) 전체의 ${pct(related.pct)}%에 그친다`,
        method: '같은 분류의 월별 건수를 3개월 이상 비교하고, 계약 건수 대비 비율(분모 보정)도 확인',
        rule: `전체 대비 ${Math.max(5, Math.round(related.pct * 1.5))}% 미만이 3개월 유지되면 "맞음"(요청의 근거가 약함)`,
      });
      out.push({
        title: v % 2 ? `가장 큰 문제 영역은 '${top.label}'일 수 있다` : `'${top.label}'(${pct(top.pct)}%)이(가) 더 큰 문제 영역이다`,
        method: `'${top.label}' 접수 30건을 무작위로 뽑아 분류가 맞는지 재검토하고, 원인별로 다시 나누기`,
        rule: `재검토 후에도 비중이 ${Math.round(top.pct * 0.8)}% 이상이면 "맞음", ${Math.round(top.pct * 0.5)}% 미만이면 "아님"`,
      });
      if (avgDays && avgDays.length) {
        const [lab, d] = avgDays[0];
        out.push({
          title: `'${lab}'은(는) 처리가 오래 걸려 고객 불만으로 이어진다`,
          method: '처리일수가 7일을 넘는 건의 재문의·해지 연결 여부를 CS팀과 함께 확인',
          rule: `평균 처리일수 ${pct(d)}일 이상인 건 중 재문의 비율이 20% 이상이면 "맞음"`,
        });
      }
      return { items: out };
    },
  };

  // task: 'questions' | 'sentence' | 'checklist' | 'analysis' | 'hypotheses'
  async function aiClient(task, payload, variant = 0) {
    await wait(600); // 로딩 상태를 보여 주기 위한 지연
    return { virtual: true, ...mock[task](payload, variant) };
  }
  root.aiClient = aiClient;
})(this);
