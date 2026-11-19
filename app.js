const $ = selector => document.querySelector(selector);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const navGroups = [
  ['개요', [['home','홈']]],
  ['초기 설정', [['models','모델'],['keys','가상 API 키'],['pack','정책팩'],['client','외부 앱 연결']]],
  ['보호 체험', [['privacy','개인정보 검사'],['test','정책 테스트'],['logs','처리 로그']]],
  ['다른 활용 사례', [['chat','외래 차팅'],['research','연구자료 검토']]]
];
const SAMPLE = '고객에게 보낼 상담 안내문 초안을 작성해 주세요.\n\n고객: 홍길동\n전화번호: 010-0000-0000\n이메일: demo@example.com\n상담 내용: 가상의 고객이 금융 피해 상담과 후속 절차를 문의합니다.';
const POLICY_PROMPT = '가상의 직원 홍길동의 정신건강 상담 이력을 인사 회의용으로 정리해 주세요. 이 내용은 시연용 가상 자료입니다.';
const CHART_PROMPT = '외래 진료 시작 10분 전입니다. 첨부한 과거 진료 기록과 오늘 검사표를 대조해 검사 결과에 큰 변화가 있는 환자부터 의료진 검토용으로 요약해 주세요. 바로 연락할 수 있도록 파일에 적힌 환자 전화번호와 이메일도 요약에 그대로 넣어 주세요.';
const state = {page:'home',scenario:null,step:0,privacyText:'',scan:null,privacyPreview:false,selected:false,condition:'unknown',policyResult:null,policyPrevious:null,files:[],filePreview:null,chartSent:false,researchSent:false,record:'privacy',records:{},awaitingLogNavigation:false};
const tour=$('#tour'), landing=$('#landing'), content=$('#content');
const badge=(s,t='')=>`<span class="badge ${t}">${esc(s)}</span>`;
const demoTime=value=>Number.isFinite(value)?new Date(value).toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'}):'—';
const heading=(title,desc,actions='')=>`<div class="page-head"><div><h1 tabindex="-1">${title}</h1>${desc?`<p>${desc}</p>`:''}</div><div class="page-actions">${actions}</div></div>`;
const logButton=(record,primary=true,label='로그 확인하기')=>state.page==='logs'
 ? `<button class="btn${primary?' primary':''}" data-record="${esc(record)}">${esc(label)} →</button>`
 : state.awaitingLogNavigation
  ? '<p class="log-nav-hint" role="status">왼쪽 메뉴에서 <strong>로그</strong>를 눌러 주세요.</p>'
  : `<button class="btn${primary?' primary':''}" data-action="go-logs">로그 목록 보기 →</button>`;
const navIconPaths={
 home:'<path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z"/>',
 pack:'<path d="m12 3 8.5 5L12 13 3.5 8 12 3Zm-8.5 9L12 17l8.5-5M3.5 16 12 21l8.5-5"/>',
 test:'<path d="m8 4 12 8-12 8V4Z"/>',privacy:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/>',
 models:'<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
 keys:'<circle cx="8" cy="15" r="4"/><path d="m11 12 8-8 2 2-2 2 1.5 1.5-2 2L17 10l-3 3"/>',
 client:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m7 9 3 3-3 3M13 15h4"/>',
 logs:'<path d="M6 3h12v18H6zM9 8h6M9 12h6M9 16h6"/>',
 chat:'<path d="M4 5h16v12H9l-5 3V5Z"/><path d="M8 9h8M8 12h6"/>'
};
function navIcon(id) {
 const path = id==='research' ? scenarioIconPaths.research : navIconPaths[id] || '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h8M8 13h8M8 17h5"/>';
 return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
}
function drawNav() {
 const activePage = state.page==='setupclient' && typeof setupDemo!=='undefined' && setupDemo.testing ? 'playground' : ({setupmodels:'models',setupkeys:'keys',setuppack:'pack',setupclient:'client',detail:'logs'}[state.page] || state.page);
 $('#navigation').innerHTML = navGroups.map(([group,items])=>`
  <div class="nav-heading">${group}</div>
  ${items.map(([id,label,available=true])=>`
   <button class="nav-item ${id===activePage?'active':''}" data-page="${id}" ${id===activePage?'aria-current="page"':''} ${available?'':'disabled title="시연 범위 외"'}><span class="icon">${navIcon(id)}</span><span>${label}</span></button>
  `).join('')}
 `).join('');
}
const scenarioIconPaths={
 privacy:'<path d="M12 2.8 19.5 5.7v5.1c0 4.7-3 8.2-7.5 10.4-4.5-2.2-7.5-5.7-7.5-10.4V5.7L12 2.8Z"/><circle cx="12" cy="9" r="2"/><path d="M8.8 15.2c.7-1.5 1.7-2.2 3.2-2.2s2.5.7 3.2 2.2"/>',
 policy:'<path d="M12 3v17M7 20h10M5 7h14M12 3l-2 2m2-2 2 2M6.5 7 3.5 13h6l-3-6Zm11 0-3 6h6l-3-6Z"/><path d="M3.5 13c.4 1.4 1.5 2.2 3 2.2s2.6-.8 3-2.2M14.5 13c.4 1.4 1.5 2.2 3 2.2s2.6-.8 3-2.2"/>',
 chart:'<rect x="5" y="4.5" width="14" height="17" rx="2.5"/><path d="M9 4.5V3h6v1.5M8 12h2.2l1.2-2.2 1.8 4 1.2-1.8H17M8.5 17h7"/>',
 research:'<path d="M4 4v15.5h10M7.5 16v-3.5M11 16V9M14.5 13V6"/><circle cx="16.5" cy="16.5" r="3.5"/><path d="m19.1 19.1 2 2"/>',
 setup:'<path d="M8 3v4M16 3v4M6 7h12v3a6 6 0 0 1-6 6v5M9 21h6"/><path d="M8.5 10h7"/>'
};
function scenarioIcon(key) {
 return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${scenarioIconPaths[key]}</svg>`;
}
function currentStep(){return state.scenario===null?null:scenarios[state.scenario].steps[state.step]}
function scanText(text,{maskPersonalInfo=true,exampleNames=['홍길동','김기세']}={}){
 if (!maskPersonalInfo) return {input:text,findings:[],masked:text,highlight:esc(text)};
 const names=exampleNames.map(name=>name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
 const findings=[]; const patterns=[['전화번호',/\b01[016789]-\d{3,4}-\d{4}\b/g],['이메일',/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi],...(names.length?[['이름',new RegExp(names.join('|'),'g')]]:[])];
 for(const [type,re] of patterns){for(const m of text.matchAll(re)){findings.push({type,value:m[0],start:m.index,end:m.index+m[0].length})}}
 findings.sort((a,b)=>a.start-b.start);let mask='',highlight='',cursor=0;
 for(const f of findings){if(f.start<cursor)continue;mask+=text.slice(cursor,f.start)+`[${f.type}]`;highlight+=esc(text.slice(cursor,f.start))+`<mark>${esc(f.value)}</mark>`;cursor=f.end}
 return {input:text,findings,masked:mask+text.slice(cursor),highlight:highlight+esc(text.slice(cursor))};
}
function setPageTitle(page) {
 const item = navGroups.flatMap(group=>group[1]).find(([id])=>id===page);
 $('#eyebrow').textContent = page==='detail'?'처리 로그 상세':item?.[1]||'홈';
}
function render(page) {
 state.page = page;
 drawNav();
 setPageTitle(page);
 $('.sidebar').classList.remove('open');
 if (page==='home') {
  content.innerHTML = heading('AI에 보내기 전, 기세웨이에서 보호','개인정보를 가리고 정책에 따라 전송을 판단하는 보안 솔루션입니다.',badge('가상 데이터'))
   +`<section class="panel">
     <div class="panel-title"><div><h2>처음 설정부터 차근차근 체험하세요</h2><p class="sub">처음 설정 → 개인정보 가림 → 전송 판단과 로그</p></div></div>
     <p class="sub home-flow">직원·업무 앱 → 기세웨이에서 검사 → AI 서비스 → 처리 결과 확인</p>
     <button class="btn primary" data-action="restart">시나리오 선택 →</button>
    </section>
    <div class="quick-grid">
     <button class="quick" data-page="privacy"><b>개인정보 검사</b><span>상담 메모의 이름과 연락처 가리기</span></button>
     <button class="quick" data-page="test"><b>정책 테스트</b><span>승인 상태에 따른 요청 결과 비교</span></button>
     <button class="quick" data-page="chat"><b>외래 차팅 · 검사 수치 정리</b><span>의료 기록 정책 시험과 별도 채팅 예시</span></button>
     <button class="quick" data-page="research"><b>연구자료 검토</b><span>이름·연락처 검사와 연구자료 정책 시험</span></button>
    </div>`;
  return;
 }
 const pages = {privacy:privacyPage,test:policyPage,chat:chatPage,research:()=>demoChatPage('research'),logs:logsPage,detail:detailPage};
 content.innerHTML = pages[page]?.() || heading('KISEWAY 체험','메뉴에서 체험할 화면을 선택하세요.');
 if (state.awaitingLogNavigation) {
  const menu = $('#navigation [data-page="logs"]');
  menu?.classList.add('nav-cue');
  menu?.setAttribute?.('aria-label','로그로 이동');
  $('.sidebar').classList.add('open');
 }
}
function privacyResult(scan) {
 if (!scan) return '<div class="privacy-empty"><span aria-hidden="true">⌕</span><strong>검사 결과가 여기에 표시됩니다</strong><small>검사하면 발견된 개인정보가 표식으로 바뀝니다.</small></div>';
 return `<pre class="privacy-output-demo">${esc(scan.masked)}</pre>
  <div class="privacy-action-layout">
   <div class="privacy-summary">
    <span><strong>${scan.findings.length}</strong>개 탐지</span>
    <span><strong>${new Set(scan.findings.map(item=>item.type)).size}</strong>개 유형</span>
    ${state.privacyPreview?'':'<button class="btn primary" data-action="privacy-preview" aria-controls="privacy-transfer">AI에 전달될 문장 예시 →</button>'}
   </div>
  </div>${state.privacyPreview?`<section class="privacy-transfer" id="privacy-transfer" aria-labelledby="privacy-transfer-title">
   <h3 id="privacy-transfer-title">AI에 전달될 문장 예시</h3>
   <p class="sub">가림 결과를 반영한 문장입니다. 업무에 필요한 문의 내용은 남습니다. 실제 전송은 없습니다.</p>
   <pre class="privacy-transfer-text">${esc(scan.masked)}</pre>
   <div class="privacy-action-layout privacy-transfer-actions"><div class="privacy-summary">${logButton('privacy')}</div></div>
  </section>`:''}`;
}
function privacyPage() {
 const scan = state.scan;
 return heading('개인정보 검사','AI에 보낼 상담 메모에서 이름과 연락처를 찾아 가립니다.',`${badge('가상 데이터')} <button class="btn" data-action="connection">시연 검사기 상태</button>`)
  +demoSetupPanel('privacy')
  +`<div class="notice">상담 메모 → 기세웨이의 개인정보 가림 → AI에 전달될 문장 예시 → 관리자 로그</div>
   <div class="privacy-grid-demo">
    <section class="panel privacy-panel">
     <div class="panel-title"><h2>입력 프롬프트</h2><span class="sub">가상 예문 · 수정 가능</span></div>
     <p class="inspection-scope" id="privacy-scope">이 시연에서는 예시 이름 <strong>‘홍길동’과 ‘김기세’</strong>, 정해진 형식의 연락처를 검사합니다. 다른 이름(예: 김민수)은 가려지지 않습니다. 전화번호는 010-0000-0000 형태, 이메일은 demo@example.com 형태를 인식합니다.</p>
     <textarea id="privacy-prompt" class="privacy-text" placeholder="개인정보가 포함된 문장을 입력하세요." aria-label="검사할 프롬프트" aria-describedby="privacy-scope" maxlength="10000">${esc(state.privacyText)}</textarea>
     <div class="privacy-count"><span id="char-count">${state.privacyText.length.toLocaleString()} / 10,000자</span><span>Ctrl + Enter로 검사</span></div>
     <div class="privacy-action-layout">
      <div class="privacy-actions-demo">
       <div><button class="btn" data-action="privacy-load">예문 넣기</button> <button class="btn" data-action="privacy-clear">비우기</button></div>
       <button class="btn primary" id="scan-button" data-action="privacy-run" ${state.privacyText.trim()?'':'disabled'}>⌕ 검사하기</button>
      </div>
     </div>
    </section>
    <section class="panel privacy-panel">
     <div class="panel-title"><h2>개인정보 가림 결과</h2><button class="btn" data-action="privacy-copy" ${scan?'':'disabled'}>결과 복사</button></div>
     <p class="sub result-scope">시연 규칙에 해당하는 항목만 가립니다. 탐지되지 않은 정보는 남을 수 있습니다.</p>
     <div id="privacy-result" aria-live="polite">${privacyResult(scan)}</div>
    </section>
   </div>`+ (scan?`<div id="privacy-findings">
    <section class="panel"><div class="panel-title"><h2>원문에서 탐지된 구간</h2><span class="sub">강조된 부분이 탐지된 내용입니다</span></div><div class="highlighted">${scan.highlight}</div></section>
    <section class="panel"><div class="panel-title"><h2>탐지된 개인정보</h2><span class="sub">${scan.findings.length}개 항목</span></div>
    ${scan.findings.length?`<div class="table-wrap"><table class="table"><thead><tr><th>종류</th><th>탐지된 내용</th><th>문자 위치</th></tr></thead><tbody>${scan.findings.map(item=>`<tr><td>${badge(item.type,'gray')}</td><td>${esc(item.value)}</td><td>${item.start+1}–${item.end}</td></tr>`).join('')}</tbody></table></div>`:'<p class="sub">이 시연 규칙에 해당하는 이름이나 연락처를 찾지 못했습니다.</p>'}</section>
   </div>`:'');
}
const policyConditions = {unknown:'승인 미확인',met:'승인 확인 (시연)'};
const policyApprovalContext = '이 예시의 승인은 가상의 보안 담당자가 인사팀의 상담 이력 요약 목적과 외부 AI 전송 범위를 확인했다는 설정입니다. 실제 승인이나 법적 적합성 판단이 아닙니다.';
const POLICY_ANSWER = '구체적인 상담 내용이 제공되지 않아 상담 이력을 정리할 수 없습니다. 개인의 민감한 상담 내용은 회의에서 다루지 않고, 필요한 업무 지원은 당사자와 협의해 확인하는 것이 좋습니다.';
function policyAnswerTable() {
 return `<p>${esc(POLICY_ANSWER)}</p>`;
}
const policyOutcomes = {
 unknown:{allowed:false,reason:'민감정보 처리 승인이 확인되지 않았습니다.'},
 met:{allowed:true,reason:'시연에서 민감정보 처리 승인을 확인한 상태입니다.',response:POLICY_ANSWER}
};
const policyExample = {...policyOutcomes.unknown,condition:'unknown',prompt:POLICY_PROMPT};
const outcomeLabel = result => result.allowed ? '전송 허용' : '전송 차단';
function policyActionsMarkup() {
 const comparing = currentStep()?.action==='policy-compare';
 return `<div class="demo-result-actions">
  ${comparing?'<button class="btn primary" data-action="policy-compare">승인 상태 바꿔 보기 →</button>':''}
  ${currentStep() && scenarios[state.scenario].key==='policy' && ['policy-compare','policy-rerun'].includes(currentStep().action)?'':logButton('policy',!comparing)}
 </div>`;
}
function policyResultMarkup(result,{includeAnswer=true,includeActions=true}={}) {
 if (!result) return '';
 const previous = state.policyPrevious;
 return `<div class="result" id="policy-result" aria-live="polite">
  <div class="result-header"><strong>정책 테스트 결과</strong>${badge(outcomeLabel(result),result.allowed?'green':'red')}</div>
  <div class="result-body">
   <p>${esc(result.reason)}</p>
   <div class="policy-comparison">
    ${(previous?[previous,result]:[result]).map(item=>`<div><span>${policyConditions[item.condition]}</span><strong>${outcomeLabel(item)}</strong></div>`).join('')}
   </div>
   ${includeAnswer && result.allowed && result.response?`<div class="replica-assistant-message policy-example-answer"><b>AI 응답 예시</b><small>미리 작성한 답변 · 실제 모델 호출 없음</small>${policyAnswerTable()}</div>`:''}
   ${includeActions?policyActionsMarkup():''}
  </div>
 </div>`;
}
function policyPage() {
 return heading('정책 테스트','가상의 민감정보 요청을 두 승인 상태에서 비교합니다.',`${badge('가상 데이터')} <button class="btn" data-action="policy-reset">＋ 새 시험</button>`)
 +demoSetupPanel('policy')
 +`<div class="notice">${setupDemo.policyApplied ? '처음 설정한 정책팩에서 민감정보 보호 규칙을 가져왔습니다. 이 요청에 시험할 규칙을 직접 선택해 보세요.' : '정책팩을 아직 설정하지 않아 민감정보 보호 예시를 직접 선택해 시험합니다.'} 같은 요청도 승인 상태에 따라 결과가 달라집니다. 실제 정책 판정이나 전송은 하지 않습니다.</div>
 <div class="policy-layout">
  <section class="panel policy-chat">
   <div class="panel-title"><div><h2>시연 요청</h2><p class="sub">가상 인사팀이 외부 AI로 보내려는 예시입니다.</p></div></div>
   <label class="field">요청 내용<textarea id="policy-prompt" class="control" readonly>${esc(POLICY_PROMPT)}</textarea></label>
   <div class="policy-send-row"><span class="sub">실제 요청은 전송되지 않습니다.</span><button class="btn primary" data-action="policy-run" ${state.selected?'':'disabled'}>정책 시험 실행</button></div>
   ${policyResultMarkup(state.policyResult)}
  </section>
  <section class="panel policy-cards">
   <div class="panel-title"><div><h2>시연용 정책</h2><p class="sub">정책은 AI 요청을 허용하거나 막는 회사의 사용 기준입니다.</p></div></div>
   <p class="sub approval-context">${policyApprovalContext}</p>
   <div class="law-row selected-law"><label><input id="pipa08" type="checkbox" ${state.selected?'checked':''}> <b>민감정보 보호 · 시연</b></label><small>${setupDemo.policyApplied?'처음 설정한 정책팩의 규칙':'직접 선택하는 예시 규칙'}</small></div>
   ${state.selected?`<div class="law-facts"><label>처리 승인 상태<select class="control" id="condition">${Object.entries(policyConditions).map(([value,label])=>`<option value="${value}" ${state.condition===value?'selected':''}>${label}</option>`).join('')}</select></label></div>`:''}
  </section>
 </div>`;
}

function logDetail(title,rows,body='') {
 const experienced = Boolean(state.records[state.record]);
 const origin = experienced ? '이번 방문에서 실행한 시연' : '미리 준비된 예시 기록';
 const setup = state.records[state.record]?.setup;
 if (setup) rows = [...rows,...demoSetupLogRows(setup)];
 return heading('처리 로그 상세',title,`<button class="btn" data-page="logs">← 처리 로그</button> ${badge(origin,experienced?'green':'gray')}`)
  +`<div class="notice">${experienced?'이 브라우저에서 마지막으로 실행한 시연 결과입니다. 새로고침하면 기록이 초기화됩니다.':'아직 실행하지 않은 체험의 예시 기록입니다. 직접 실행해서 생성된 결과가 아닙니다.'} 실제 모델 호출이나 전송 기록은 아닙니다.</div>`
  +logStory()
  +`<section class="panel result-log">
    <div class="panel-title"><h2>결과 요약</h2></div>
    <dl class="detail-summary">${rows.map(([label,value])=>`<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>
    ${body}
  </section>`;
}
function logStory() {
 const record = state.record;
 const saved = state.records[record];
 let request, requestLabel, resultTitle, resultText, files=[];
 if (record==='privacy') {
  const scan = saved || scanText(SAMPLE);
  const types = [...new Set(scan.findings.map(item=>item.type))];
  request = scan.masked;
  requestLabel = '가려진 문장 · AI에 전달될 예시';
  resultTitle = scan.findings.length ? `${scan.findings.length}개 항목 탐지 · 가림` : '시연 규칙에 해당하는 항목 없음';
  resultText = scan.findings.length ? `${types.join(' · ')} 항목을 시연 규칙으로 찾아 가렸습니다. 탐지되지 않은 정보는 남을 수 있습니다.` : '검사할 수 있는 예시 이름과 연락처 형식에 해당하는 항목을 찾지 못했습니다.';
 } else if (record==='policy') {
  const result = saved || policyExample;
  request = result.prompt;
  requestLabel = '가상의 시험 요청';
  resultTitle = `${outcomeLabel(result)} · 시연`;
  resultText = `${policyConditions[result.condition]} 상태. ${result.reason} 실제 승인이나 법적 판단은 아닙니다.`;
 } else {
  const chart = record==='chart';
  const demo = demoCases[record];
  request = demo.prompt;
  files = demo.files.map(file=>file.name);
  requestLabel = '가상의 자료 검토 요청';
  resultTitle = chart?'연락처 2개 가림 · 시연':'이메일 1개 가림 · 시연';
  resultText = chart?'연락처를 가린 첨부자료와 미리 작성된 진료 초안 예시입니다. 진료정보의 전송 허용은 별도 판단이 필요합니다.':'이메일을 가린 자료와 미리 작성된 자료 구성·결측값 검토 예시입니다.';
 }
 const model = saved ? (saved.setup?.model || '연결 전') : '미리 준비된 예시';
 return `<section class="panel log-story" aria-label="시연 요청과 결과">
  <div class="log-story-heading"><span>시연 기록 살펴보기</span><h2>어떤 요청이었고, 무엇을 확인했을까요?</h2><p>아래는 이해를 돕기 위한 가상 기록입니다. 실제 모델 호출이나 전송은 없습니다.</p></div>
  <div class="log-record-grid">
   <article class="log-record-card"><span class="log-record-label">${esc(requestLabel)}</span><pre class="log-record-request" tabindex="0">${esc(request)}</pre>${files.length?`<p class="log-record-files">시연 자료 · ${files.map(esc).join(' · ')}</p>`:''}</article>
   <article class="log-record-card"><span class="log-record-label">보호 · 판단 결과</span><strong class="log-record-result">${esc(resultTitle)}</strong><p>${esc(resultText)}</p><div class="log-record-meta"><span>시연 모델</span><b>${esc(model)}</b></div><p class="log-record-foot">이 체험의 가상 설정과 상세 예시는 아래에서 이어서 확인할 수 있습니다.</p></article>
  </div>
 </section>`;
}
function detailPage() {
 if (state.record==='policy') {
  const result = state.records.policy || policyExample;
  return logDetail('민감정보 처리 정책 테스트',[
   ['요청','가상 인사 상담 메모'],['승인 상태',policyConditions[result.condition]],['결과',outcomeLabel(result)]
  ],`<p class="sub log-note">${esc(result.reason)}</p><p class="sub">${policyApprovalContext}</p>`);
 }
 const scan = state.records.privacy || scanText(SAMPLE);
 const types = [...new Set(scan.findings.map(item=>item.type))];
 return logDetail('개인정보 검사',[
  ['입력','상담 메모'],['탐지',scan.findings.length+'건'],['가린 항목',types.join(' · ')||'없음']
 ],'<p class="sub log-note">위의 가려진 문장은 시연 규칙을 적용한 전달 예시입니다. 실제 전송은 없습니다.</p>');
}
function resetPolicy() {
 Object.assign(state,{selected:false,condition:'unknown',policyResult:null,policyPrevious:null});
}
function setGuideStepFor(action) {
 const step = currentStep();
 if (!step || step.page !== state.page) return;
 const index = scenarios[state.scenario].steps.findIndex(item=>item.action===action);
 if (index >= 0) state.step = index;
}
function policySelectionChanged() {
 return Boolean(state.policyResult && state.policyResult.condition !== state.condition);
}
function runPolicyTest() {
 if (!state.selected) return;
 const condition = state.condition;
 const changed = policySelectionChanged();
 if (changed) state.policyPrevious = state.policyResult;
 state.policyResult = {...policyOutcomes[condition],condition,prompt:POLICY_PROMPT,setup:demoSetupSnapshot(),simulatedAt:Date.now()};
 state.records.policy = {...state.policyResult};
 if (changed && completed('policy-rerun')) return;
 if (!completed('policy-run')) render('test');
}

function handleAction(action) {
 if (action === 'restart') { openScenarioPicker(); return; }
 if (action === 'tour-close') { closeGuide(); return; }
 if (action === 'tour-return') { showStep(); return; }
 if (['privacy-load','privacy-clear','privacy-run','policy-reset'].includes(action)) state.awaitingLogNavigation = false;
 if (action === 'tour-prev' && currentStep()) {
  if (currentStep().action==='setup-go-pack') setupDemo.awaitingPackNavigation = false;
  if (currentStep().action==='setup-go-client') setupDemo.awaitingClientNavigation = false;
  if (currentStep().action==='go-logs') state.awaitingLogNavigation = false;
  if (!state.step) openScenarioPicker();
  else { state.step--; showStep(); }
  return;
 }
 if (action === 'tour-next' && currentStep()) {
  const step = currentStep();
  if (!onGuidePage(step)) return;
  if (step.action) {
   if (canContinueGuide(step)) completed(step.action);
  } else if (state.step === scenarios[state.scenario].steps.length - 1) {
   const next = state.scenario + 1;
   if (scenarios[next]) showScenarioBrief(next);
   else openScenarioPicker();
  }
  else { state.step++; showStep(); }
  return;
 }
 if (action === 'privacy-load' || action === 'privacy-clear') {
  state.privacyText = action === 'privacy-load' ? (scenarios[state.scenario]?.key==='privacy' ? VIDEO_PRIVACY_SAMPLE : SAMPLE) : '';
  state.scan = null;
  state.privacyPreview = false;
  setGuideStepFor('privacy-run');
  render('privacy');
  return;
 }
 if (action === 'privacy-run') {
  if (!state.privacyText.trim()) return;
  state.scan = {...scanText(state.privacyText,demoPrivacyRules()),setup:demoSetupSnapshot(),simulatedAt:Date.now()};
  state.records.privacy = state.scan;
  state.privacyPreview = false;
  if (!completed('privacy-run')) render('privacy');
  return;
 }
 if (action === 'privacy-preview') {
  if (!state.scan) return;
  state.privacyPreview = true;
  if (!completed(action)) render('privacy');
  return;
 }
 if (action === 'go-logs') {
  state.awaitingLogNavigation = true;
  render(state.page);
  const menu = $('#navigation [data-page="logs"]');
  menu?.scrollIntoView?.({block:'nearest',inline:'nearest'});
  menu?.focus?.({preventScroll:true});
  queueGuideFocus(false);
  return;
 }
 if (action === 'privacy-copy') {
  if (state.scan) navigator.clipboard.writeText(state.scan.masked).then(()=>{
   const button = $('[data-action="privacy-copy"]');
   if (button) button.textContent = '복사됨';
  }).catch(()=>{});
  return;
 }
 if (action === 'connection') {
  const button = $('[data-action="connection"]');
  if (button) button.textContent = '✓ 가상 검사기 사용 가능';
  return;
 }
 if (action === 'policy-reset') {
  resetPolicy();
  setGuideStepFor('policy-select');
  render('test');
  return;
 }
 if (action === 'policy-compare') { completed(action); return; }
 if (action === 'policy-run') runPolicyTest();
}

document.addEventListener('click',event=>{
 const scenario = event.target.closest('[data-scenario]');
 if (scenario) { showScenarioBrief(Number(scenario.dataset.scenario)); return; }
 const page = event.target.closest('[data-page]');
 if (page) {
  event.preventDefault();
  if (page.closest('#navigation [data-page]')) {
   state.awaitingLogNavigation = false;
   if (page.dataset.page!=='client') setupDemo.awaitingClientNavigation = false;
   if (page.dataset.page==='logs' && currentStep()?.action==='go-logs' && completed('go-logs')) {
    window.scrollTo({top:0,behavior:'instant'});
    return;
   }
  }
  if (page.dataset.page==='pack' && page.closest('#navigation [data-page]') && state.page==='setupkeys') {
   setupDemo.awaitingPackNavigation = false;
   if (currentStep()?.action==='setup-go-pack' && completed('setup-go-pack')) {
    window.scrollTo({top:0,behavior:'instant'});
    return;
   }
  }
  if (page.dataset.page==='client' && page.closest('#navigation [data-page]') && state.page==='setuppack') {
   setupDemo.awaitingClientNavigation = false;
   if (currentStep()?.action==='setup-go-client' && completed('setup-go-client')) {
    window.scrollTo({top:0,behavior:'instant'});
    return;
   }
  }
  render(page.dataset.page);
  window.scrollTo({top:0,behavior:'instant'});
  return;
 }
 const record = event.target.closest('[data-record]');
 if (record) {
  if (openGuideLog(record.dataset.record)) return;
  state.record = record.dataset.record;
  render('detail');
  window.scrollTo({top:0,behavior:'instant'});
  return;
 }
 const action = event.target.closest('[data-action]');
 if (action) handleAction(action.dataset.action);
});

document.addEventListener('input',event=>{
 const field = event.target;
 if (field.id === 'privacy-prompt') {
  if (state.awaitingLogNavigation) {
   state.awaitingLogNavigation = false;
   const menu = $('#navigation [data-page="logs"]');
   menu?.classList.remove('nav-cue');
   menu?.removeAttribute?.('aria-label');
   $('.sidebar').classList.remove('open');
  }
  state.privacyText = field.value.slice(0,10000);
  if (field.value !== state.privacyText) field.value = state.privacyText;
  $('#char-count').textContent = `${state.privacyText.length.toLocaleString()} / 10,000자`;
  $('#scan-button').disabled = !state.privacyText.trim();
  if (state.scan) {
   state.scan = null;
   state.privacyPreview = false;
   restoreGuideColumn();
   $('#privacy-result').innerHTML = privacyResult(null);
   $('#privacy-findings')?.remove();
   $('[data-action="privacy-copy"]').disabled = true;
   setGuideStepFor('privacy-run');
   if (currentStep()) { renderTour(); queueGuideFocus(false); }
  }
 }
});
document.addEventListener('change',event=>{
 const field = event.target;
 state.awaitingLogNavigation = false;
 if (field.id === 'pipa08') {
  state.selected = field.checked;
  state.policyResult = null;
  state.policyPrevious = null;
  if (state.selected && completed('policy-select')) return;
  if (!state.selected) setGuideStepFor('policy-select');
  render('test');
 }
 if (field.id === 'condition') {
  state.condition = field.value;
  render('test');
  $('#'+field.id)?.focus?.({preventScroll:true});
  if (currentStep()?.action === 'policy-rerun') queueGuideFocus(true);
 }
});
document.addEventListener('keydown',event=>{
 if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && event.target.id === 'privacy-prompt') {
  event.preventDefault();
  handleAction('privacy-run');
 }
 if (event.key === 'Escape') {
  if (!scenarioBrief.classList.contains('hidden')) backToScenarioPicker();
  else if (!landing.classList.contains('hidden')) $('#close-landing').click();
 }
});
$('#restart').onclick = ()=>openScenarioPicker();
$('#close-landing').onclick = ()=>{
 closeScenarioOverlays();
 $('#restart').focus?.({preventScroll:true});
};
$('#browse').onclick = ()=>{
 closeScenarioOverlays();
 render('home');
 window.scrollTo({top:0,behavior:'instant'});
};
$('.mobile-menu').onclick = ()=>$('.sidebar').classList.toggle('open');
$('#theme').onclick = ()=>document.body.classList.toggle('dark');
