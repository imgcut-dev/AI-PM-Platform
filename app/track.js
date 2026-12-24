/* 방문 기록(GTM·GA4)용 이벤트를 dataLayer에 남긴다. 입력한 글·이메일·이름·파일 이름은 넣지 않는다 */
window.dataLayer = window.dataLayer || [];
(() => {
  const seen = new Set(); let step = 1, mute = false; // mute: 화면이 [다음]을 대신 누르는 동안(예시 프로젝트 열기)은 남기지 않음
  const T = window.track = (event, data) => { if (!mute) window.dataLayer.push({ event, ...data }); };
  T.once = (event, key = event, data) => { if (mute || seen.has(key)) return; seen.add(key); T(event, data); }; // [처음부터] 전까지 한 번만
  T.step = n => { step = n; T.once('step_view', 'step' + n, { step: n }); if (n === 6) T.once('prd_draft_view'); };
  T.ai = retry => T('ai_request', { step, retry: !!retry });
  T.confirm = () => T('ai_confirm', { step });
  T.reset = () => { seen.clear(); T.step(1); };
  T.mute = v => { mute = v; };
})();
