# 5~9단계 연결 계약 (`app/later/`)

두 번째 워커는 **이 폴더 안의 파일만** 만듭니다(커밋은 개발 워커가 합니다). `app/app.js`·`index.html`은 고치지 않습니다.
5단계 검증 결과·1차 보고 → 6 PRD 초안 → 7 프로젝트 생성(간트) → 8 담당자·업무 배정 → 9 일정 관리·시작. 전부 **가상 데이터**, 눌러 볼 수 있는 화면입니다.

## 파일
| 파일 | 역할 |
|---|---|
| `later/steps.js` | 필수. `window.PMLaterSteps = [ ...단계 5개 ]` 를 넣음. 다른 파일이 필요하면 이 파일 맨 위에서 `<script>`를 만들어 불러오면 됨 |
| `later/steps.css` | 선택. 5~9단계 전용 스타일(이미 `index.html`이 불러옴). 클래스 이름은 `l-`로 시작해 충돌을 피함 |

`index.html`은 `steps.js`보다 **앞에** `style.css`(공통 부품: `.card .chip .btn .banner .tbl .ai .prog .row .sub .small .mono …`)를 불러옵니다. 색은 `style.css`의 변수(`--brand`, `--ok` …)만 쓰고 새 색을 만들지 않습니다.

## 단계 객체
```js
window.PMLaterSteps = [
  {
    id: 'report',               // 영문 소문자, 단계끼리 겹치지 않게
    title: '검증 결과·1차 보고', // 위 단계 막대에 보이는 이름. 8자 안팎으로 짧게
    render(el, ctx) {           // el = 본문 영역(<main>) 안을 직접 그리면 됨(el.innerHTML = ...). 단계로 들어올 때와 ctx.refresh() 때마다 호출
    },
    chat: {                     // 오른쪽 AI 패널 대본(모두 가상 응답). 패널 코드는 공통이고 이 값만 바뀜
      ctx: '검증 결과 · 가설별 판정',           // 패널 위 "보는 화면: …" 문구
      greet: [{ w: 'ai', t: '검증 결과를 입력하면 …' }], // 처음 보이는 말. w 는 'ai' | 'me'
      qa: { '맞음·아님은 어떻게 정하나요?': '판정 기준에 …' }, // 추천 질문 칩(키) → 답(값)
      fallback: '지금은 가상 응답이라 …',        // 칩이 아닌 말에 대한 답. 생략하면 공통 문구
    },
    primary(ctx) {              // 선택. 하단 주요 버튼을 바꾸고 싶을 때만. 생략하면 "다음: {다음 단계 title}"
      return { label: '1차 보고 공유', ok: true, why: '' };   // ok:false 면 비활성, why 는 이유 문구
    },
  },
  // … 모두 5개, 위 순서대로
];
```
- 단계 막대 순서 = 배열 순서. 앞 단계(4 가설·검증)에서 **[검증 계획 저장]**을 누르기 전에는 5단계 이후가 잠겨 있습니다. 5~9단계끼리는 자유롭게 오갑니다.
- 하단 막대의 **이전 단계 / 다음 단계 버튼은 공통**이라 단계 안에 같은 버튼을 두지 않습니다(디자인 결정 2026-12-14).
- 모든 AI 말에는 패널이 "가상 응답" 배지를 붙입니다. 본문에 AI 제안을 보이면 `<span class="chip ai">가상 응답</span>`을 같이 쓰세요.

## `ctx` (render 의 두 번째 인자)
읽기 전용으로 취급하고, 단계 안 임시 값은 `ctx.state`에 둡니다.
```js
ctx = {
  problem: {                       // 1단계에서 확정한 문제
    request, background,           // 받은 요청 / 요청한 사람·배경(없으면 '')
    who, what, harm,               // 누가 / 무엇이 / 어떤 손해
    sentence,                      // 정리된 문제 문장 한 줄
    dataHave, dataPeriod,          // 데이터 상담 답(없으면 '')
  },
  analysis: {                      // 3단계에서 사람이 [확인]한 집계
    fileName, sample,              // 파일 이름 / 예시 데이터 여부(true면 "샘플 데이터")
    total, den, uncls,             // 전체 건수 / 분모(분류 가능 건수) / 미분류 건수  예) 1240, 1198, 42
    related,                       // 처음 요청과 관련된 분류 이름(없으면 null)
    items: [ { label, count, pct, rep } ],  // 분류 이름 / 건수 / 비율(분모 기준, 소수 첫째 자리 숫자) / 대표 문의. 건수 내림차순
  },
  hypotheses: [ /* 4단계 가설 전부 */ ],
  selected:   [ /* 그중 사람이 채택한 것. 모양은 아래 */ ],
  state: {},                       // 이 단계 전용 저장소(단계를 떠났다 돌아와도 유지, 새로고침하면 사라짐): ctx.state.report = {...}
  step: { index, id, title },      // 현재 단계 (index 는 0부터, 전체 9단계 기준)
  next(), prev(), go(id),          // 이동. go('prd') 처럼 id 로
  refresh(),                       // 하단 막대와 본문을 다시 그림(primary 가 바뀌었을 때 등)
  say(text),                       // AI 패널에 AI 말 하나 추가(가상 응답)
}
```
가설 하나의 모양:
```js
{ id: 'H-1', title, evidence, method, rule, weak,   // 가설 문장 / 근거 / 추천 검증 방법 / 판정 기준(숫자 문구) / 근거 약함 여부
  extra,                                            // 필요한 추가 데이터 문구
  methods: [ { name, time, trust, data } ] }        // 검증 방법 비교: 방법 / 걸리는 시간 / 믿을 만한 정도 / 필요한 데이터
```
예시(샘플 데이터를 끝까지 진행했을 때): 문제 문장 `방문 판매 상담을 받는 고객이 … 그 결과 …`, 분류 6개(배송·설치 일정 문의 412건 34.4% …, 분모 1198), 채택 가설 1~5개.
화면을 먼저 만들 때는 `ctx`가 없어도 그려지게 두고, 개발 확인용으로 파일 안에 같은 모양의 예시 `ctx`를 두면 `app/later/preview.html`처럼 따로 열어 볼 수 있습니다(선택).

## 하지 않는 것
저장(서버·localStorage), 실제 초대·알림 발송, 실제 AI 호출. 새 색·새 컴포넌트(디자인 가이드 v0.3 값만).

## 5~9단계 시험용 주소 (두 번째 워커 추가)
- `?fail=report,prd,schedule` — 주소 끝에 붙이면 해당 가상 AI 호출이 **처음 한 번 실패**해 오류 화면(배너 + [다시 요청])을 볼 수 있습니다. `aiClient.js`의 `?fail=chat,analysis,hypotheses`와 같은 방식입니다.
  - `report`: 5단계 1차 보고 초안 / `prd`: 6단계 PRD 초안 / `schedule`: 7단계 일정 만들기
  - 예) `index.html?fail=report,prd,schedule`
- 오류 화면에서 [다시 요청]을 누르면 두 번째부터는 성공합니다. 각 호출은 가상으로 약 0.9초 "작성 중"(스켈레톤)을 보입니다.
- 다른 화면의 오류는 `aiClient.js` 쪽 `?fail` 값(chat, analysis, hypotheses)을 씁니다. 두 값을 쉼표로 함께 써도 됩니다.
