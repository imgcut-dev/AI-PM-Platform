/* 동작 시안 공통 동작. 화면 번호는 body[data-s] (예: s15). 저장은 localStorage(이 브라우저에만). */
(function(){
var P=document.body.getAttribute('data-s')||'';
var $=function(s,r){return (r||document).querySelector(s)},$$=function(s,r){return [].slice.call((r||document).querySelectorAll(s))};
var KEY='aipm-mock:'+P;
var ST={};try{ST=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){}
function save(){try{localStorage.setItem(KEY,JSON.stringify(ST))}catch(e){}}
function txt(el){return (el.textContent||'').replace(/\s+/g,' ').trim()}
var FILE={s01:'s01-projects',s02:'s02-create',s03:'s03-idea',s04:'s04-ai-questions',s05:'s05-problem',s06:'s06-research',s07:'s07-hypotheses',s08:'s08-solutions',s09:'s09-requirements',s10:'s10-plan',s11:'s11-roadmap',s12:'s12-decisions',s13:'s13-my-tasks',s14:'s14-task-detail',s15:'s15-progress',s16:'s16-decision-log',s17:'s17-launch-results',s18:'s18-handoff-overview',s19:'s19-stage-deliverables',s20:'s20-deliverable-new',s21:'s21-deliverable-detail',s22:'s22-review',s23:'s23-versions',s24:'s24-library',s25:'s25-sb-progress',s26:'s26-sb-issues',s27:'s27-sb-decisions',s28:'s28-sb-versions',s29:'s29-sb-quality',s30:'s30-sb-launch',s31:'s31-sb-ops',s32:'s32-sb-handoff'};
function go(f){location.href=(FILE[f]||f)+'.html'}

/* 토스트 */
var tw=document.createElement('div');tw.className='mk-toasts';tw.setAttribute('role','status');tw.setAttribute('aria-live','polite');document.body.appendChild(tw);
function toast(m,kind){var t=document.createElement('div');t.className='mk-toast'+(kind?' '+kind:'');t.textContent=m;tw.appendChild(t);setTimeout(function(){t.remove()},2600)}

/* 대화상자 */
function dialog(o){
  var ov=document.createElement('div');ov.className='mk-ov';
  ov.innerHTML='<div class="mk-dlg" role="dialog" aria-modal="true" aria-label="'+o.title+'"><h3>'+o.title+'</h3>'+(o.body||'')+'<div class="mk-act"><button type="button" class="mk-b" data-x>취소</button><button type="button" class="mk-b p" data-ok>'+(o.ok||'확인')+'</button></div></div>';
  document.body.appendChild(ov);
  var inp=$('input,textarea',ov);if(inp)inp.focus();else $('[data-ok]',ov).focus();
  function close(){ov.remove();document.removeEventListener('keydown',kd)}
  function kd(e){if(e.key==='Escape')close()}
  document.addEventListener('keydown',kd);
  ov.addEventListener('click',function(e){
    if(e.target===ov||e.target.hasAttribute('data-x'))close();
    else if(e.target.hasAttribute('data-ok')){var v=inp?inp.value.trim():'';if(o.need&&!v){inp.classList.add('err');var er=$('.mk-er',ov);er.textContent=o.need;return}close();o.done&&o.done(v)}
  });
}

/* 화면 이동 표 (버튼 이름 → 화면). 화면 번호는 캔버스 순서 */
var NAV={
 s01:{'새 프로젝트':'s02'},
 s02:{'프로젝트 생성':'s03','취소':'s01'},
 s03:{'AI로 구체화 시작하기':'s04'},
 s04:{'답변 저장하고 다음으로':'s05'},
 s05:{'문제 정의 확정하기':'s06'},
 s06:{'검증 계획 수립':'s07'},
 s07:{'검증 계획 수립':'s08'},
 s08:{'선택안으로 진행하기':'s09'},
 s09:{'인간 검토 요청 (PRD)':'s10'},
 s10:{},
 s12:{'승인 (다음 단계로 진행)':'s13'},
 s24:{'관련 업무 열기':'s13'},
 s20:{'등록하기':'s21','취소':'s19'},
 s22:{'승인하고 확정':'s24'},
 s23:{},
 s32:{}
};
var CARDS={s01:'s02'};
var ROWS={s01:'s15',s13:'s14',s19:'s21',s24:'s21',s12:'s16',s23:'s21'};
var CONFIRM=/승인|확정|검토 요청|선택안으로|보류/;
var ADD=/^(추가|등록|업무 추가|요구사항 추가|가설 추가|역할 추가|새 게이트|결정 등록|검토 의견 추가)$/;
var AI=/AI|다시 생성|비교표|미리보기/;

/* 버튼 */
document.addEventListener('click',function(e){
  var b=e.target.closest('.app .btn');if(!b||b.classList.contains('dis')||b.getAttribute('aria-disabled')==='true')return;
  var l=txt(b),nav=(NAV[P]||{})[l];
  if(l==='이전'){e.preventDefault();history.length>1?history.back():go('index');return}
  if(CONFIRM.test(l)&&!nav||(b.classList.contains('p')&&nav&&/승인|확정|검토 요청/.test(l))){
    dialog({title:l,body:'<p>'+(nav?'확정하면 다음 화면으로 이동합니다.':'이 작업은 사람이 결정합니다. 진행할까요?')+'</p>',ok:l.length>10?'진행':l,done:function(){
      if(nav){toast(l+' 완료','ok');setTimeout(function(){go(nav)},500)}else{ST.done=(ST.done||[]);ST.done.push(l);save();mark(b);toast(l+' 처리했습니다 (시안)','ok')}}});return}
  if(nav){go(nav);return}
  if(ADD.test(l)){
    dialog({title:l,body:'<label>이름<input type="text" placeholder="이름을 입력하세요" aria-label="이름"></label><div class="mk-er" role="alert"></div>',ok:'저장',need:'이름을 입력해 주세요. 비워 둘 수 없습니다.',done:function(v){addRow(b,v)}});return}
  if(AI.test(l)){
    var old=b.innerHTML;b.setAttribute('aria-busy','true');b.style.opacity='.5';toast('AI가 만드는 중입니다');
    setTimeout(function(){b.removeAttribute('aria-busy');b.style.opacity='';aiNote(b,l);toast('AI 초안을 만들었습니다. 사람이 검토해 주세요.','ok')},900);return}
  if(/저장/.test(l)){toast('저장했습니다 (이 브라우저에만 저장)','ok');return}
  if(/다운로드/.test(l)){toast('시안에서는 파일이 만들어지지 않습니다');return}
  toast(l+': 시안에서는 화면만 보여 줍니다');
});
function mark(b){b.classList.add('dis');b.setAttribute('aria-disabled','true');if(!/ ✓$/.test(b.textContent))b.appendChild(document.createTextNode(' ✓'))}
function addRow(b,v){
  var card=b.closest('.card')||$('.ct');var t=$('.tbl',card)||$('.tbl');
  if(t){var rows=$$('tr',t);var last=rows[rows.length-1];if(last&&$('td',last)){var c=last.cloneNode(true);var tds=$$('td',c);tds[0].textContent=v;tds.slice(1).forEach(function(x){x.innerHTML='<span class="chip">신규</span>'});last.parentNode.appendChild(c);c.scrollIntoView({block:'nearest'});toast('"'+v+'"을(를) 추가했습니다','ok');return}}
  var li=$('.li',card);if(li){var n=li.cloneNode(true);n.innerHTML='<span class="ck"></span>'+v;li.parentNode.appendChild(n);toast('"'+v+'"을(를) 추가했습니다','ok');return}
  toast('"'+v+'"을(를) 추가했습니다 (시안)','ok')
}
function aiNote(b,l){
  var host=b.closest('.card')||$('.ct');var n=$('.mk-ai',host);if(!n){n=document.createElement('div');n.className='ai mk-ai';host.appendChild(n)}
  n.innerHTML='<span class="bot"><i class="i i-spark" style="width:14px;height:14px"></i></span><div class="f1"><b>'+l.replace(/\s*\(AI\)/,'')+' 결과 (가상 예시)</b><div class="sub" style="color:var(--text)">초안을 만들었습니다. 근거가 없는 내용은 확인 필요로 표시했습니다. 사람이 검토하고 수정해 주세요.</div></div>';
}

/* 탭: 첫 탭은 화면 그대로, 나머지는 빈 화면 규칙으로 표시 */
$$('.tabs').forEach(function(tb){
  var sp=$$('span',tb);var sib=$$('.ct > *').filter(function(x){return x!==tb&&!x.classList.contains('mk-empty')});
  var em=document.createElement('div');em.className='mk-empty';em.hidden=true;tb.parentNode.appendChild(em);
  sp.forEach(function(s,i){s.tabIndex=0;s.setAttribute('role','tab');s.addEventListener('click',pick);s.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();pick.call(s)}});
    function pick(){sp.forEach(function(x){x.classList.remove('on');x.setAttribute('aria-selected','false')});s.classList.add('on');s.setAttribute('aria-selected','true');
      var first=i===0||(sp[0]&&s===sp[0]);
      sib.forEach(function(x){x.hidden=!first});em.hidden=first;
      if(!first)em.innerHTML='<b>자료가 없습니다</b><p>"'+txt(s)+'" 탭은 아직 시안에 없습니다. 실제 화면에서는 이곳에 데이터가 표시됩니다.</p><span class="btn p" role="button" tabindex="0">첫 탭으로 돌아가기</span>';
      var bt=$('.btn',em);if(bt)bt.onclick=function(ev){ev.stopPropagation();sp[0].click()}}});
});

/* 체크박스 + 개수 */
$$('.ck').forEach(function(c,i){
  c.setAttribute('role','checkbox');c.tabIndex=0;
  if(ST.ck&&ST.ck[i]!==undefined)c.classList.toggle('on',!!ST.ck[i]);
  c.setAttribute('aria-checked',c.classList.contains('on'));
  function t(){c.classList.toggle('on');c.setAttribute('aria-checked',c.classList.contains('on'));ST.ck=ST.ck||{};ST.ck[i]=c.classList.contains('on')?1:0;save();count(c)}
  c.addEventListener('click',function(e){e.stopPropagation();t()});
  c.addEventListener('keydown',function(e){if(e.key===' '||e.key==='Enter'){e.preventDefault();t()}});
  var li=c.closest('.li');if(li){li.style.cursor='pointer';li.addEventListener('click',function(e){if(e.target!==c)t()})}
});
function count(c){var card=c.closest('.card');if(!card)return;var n=$('.sub.n',card);if(!n)return;
  var all=$$('.ck',card).length,on=$$('.ck.on',card).length;n.textContent=n.textContent.replace(/(\d+)\s*\/\s*(\d+)/,on+' / '+all)}
$$('.card').forEach(function(card){var c=$('.ck',card);if(c)count(c)});

/* 방식 전환 · 카드 선택 · 입력 */
$$('.seg').forEach(function(sg){$$('span',sg).forEach(function(s){s.tabIndex=0;s.addEventListener('click',function(){$$('span',sg).forEach(function(x){x.classList.remove('on')});s.classList.add('on')})})});
if(P==='s08'){var cs=$$('.card').filter(function(c){return $('.h3,.h2',c)&&c.parentNode.classList.contains('g3')||c.parentNode.classList.contains('g2')});
  cs.forEach(function(c){c.style.cursor='pointer';c.addEventListener('click',function(){cs.forEach(function(x){x.classList.remove('hi')});c.classList.add('hi')})})}
$$('.in').forEach(function(x){if(!$('i',x)||txt(x)){x.setAttribute('contenteditable','true');x.setAttribute('role','textbox');x.spellcheck=false}});

/* 표 행 → 상세 화면, 로고·뒤로 */
if(ROWS[P]){$$('.tbl tr').forEach(function(r){if($('td',r)){r.classList.add('mk-row');r.tabIndex=0;r.addEventListener('click',function(e){if(e.target.closest('.btn,.ck,a'))return;go(ROWS[P])});r.addEventListener('keydown',function(e){if(e.key==='Enter')go(ROWS[P])})}})}
if(CARDS[P]){$$('.ct .card.hi').forEach(function(c){if(txt(c).length>8){c.style.cursor='pointer';c.tabIndex=0;c.addEventListener('click',function(e){if(e.target.closest('.btn'))return;go(CARDS[P])});c.addEventListener('keydown',function(e){if(e.key==='Enter')go(CARDS[P])})}})}
var lg=$('.app .logo');if(lg){lg.style.cursor='pointer';lg.addEventListener('click',function(){go('s01')})}
var bk=$('.top .i-arrow');if(bk){bk.style.cursor='pointer';bk.setAttribute('role','button');bk.setAttribute('aria-label','뒤로');bk.tabIndex=0;bk.addEventListener('click',function(){history.length>1?history.back():go('s01')})}
$$('.ni.bt').forEach(function(n){/* AI 질문 이동은 링크로 처리 */});
})();
