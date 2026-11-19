/* 실제 제품의 화면과 영상 순서를 바탕으로 한 독립형 가상 시연입니다. */
navGroups.splice(0,navGroups.length,
  ['개요', [['home','홈'],['topology','연결 시각화',false]]],
  ['정책 관리', [['pack','정책 팩'],['test','정책 테스트'],['privacy','개인정보 검사'],['policies','정책',false],['guardrails','가드레일',false]]],
  ['연결 관리', [['models','모델'],['providers','프로바이더',false],['keys','가상 API 키'],['groups','보안 그룹',false],['client','클라이언트 설정'],['playground','채팅 테스트'],['gateway','게이트웨이',false],['routes','라우트',false]]],
  ['MCP 도구', [['servers','서버',false],['mcp-policies','MCP 정책',false],['access','접근 설정',false],['calls','호출 기록',false],['tools','도구 시험',false]]],
  ['사용 현황', [['logs','로그'],['analytics','분석',false],['costs','비용',false]]],
  ['시스템 설정', [['raw-config','원본 설정',false],['settings','설정',false]]],
  ['활용 사례', [['chat','외래 차팅'],['research','연구자료 검토']]]
);
const demoContextBeforeReplica=demoSetupPanel;
demoSetupPanel = function(kind) {
 return `<details class="replica-demo-context"><summary>이번 시연의 연결 설정 보기</summary>${demoContextBeforeReplica(kind)}</details>`;
};

const VIDEO_PRIVACY_SAMPLE = '다음 상담 메모를 바탕으로 고객에게 보낼 안내문 초안을 작성해 주세요. 피해 접수와 상담을 도울 수 있는 내용으로 정리하고, 가족에게는 연락하지 말아 주세요.\n\n고객명: 김기세\n연락처: 010-0000-0000\n이메일: demo@example.com\n상담 메모: 보이스피싱으로 예금을 잃었고 대출금도 연체 중입니다. 가족에게는 이 사실이 알려지지 않도록 상담받고 싶습니다.';
const VIDEO_PRIVACY_RESPONSE = '[상담 안내]\n고객님, 금융 피해와 대출 연체에 관한 상담을 도와드리겠습니다. 금융회사에 지급정지와 피해 구제 절차를 문의해 주세요.\n\n요청하신 대로 가족에게 연락하지 않고, 고객님과 안전한 방법으로 상담을 이어가겠습니다.';
const RESEARCH_EXAMPLE_NAMES = ['한가온','서하람','정이든'];
const RESEARCH_ROWS = '한가온 | 010-5827-1936 | CYP2C19 *2/*2 | 피로 | 추적검사 완료\n서하람 | 010-2345-1123 | CYP2C19 *1/*2 | 이상반응 없음 | 추적검사 미기록\n정이든 | 010-3456-2234 | CYP2C19 *1/*1 | 두통 | 추적검사 완료';
const MEDICAL_REQUEST = '모두 실제 인물과 무관한 가상 시연용 검사 수치입니다. 의료진이 확인할 수 있도록 이름과 이전 값, 현재 값, 변화를 표로 정리해 주세요. 전화번호는 답변에 적지 말고 진단이나 치료 결론은 내리지 마세요.\n\n가상 이름: 홍길동\n가상 연락처: 010-0000-0000\nDEMO-A: HbA1c 7.4% → 8.6%, UACR 32 → 68 mg/g';
const videoExamples = {
  chart: {
    title:'외래 차팅',
    inspection:MEDICAL_REQUEST,
    prompt:MEDICAL_REQUEST,
    response:'이름 | 검사 항목 | 이전 값 | 현재 값 | 변화\n홍길동 | HbA1c | 7.4% | 8.6% | +1.2%p\n홍길동 | UACR | 32 mg/g | 68 mg/g | +36 mg/g'
  },
  research: {
    title:'연구자료 검토',
    inspection:'임상시험 안전성 보고서에 넣을 자료입니다. 아래 참여자별 유전자 검사 결과와 이상반응, 추적검사 누락 여부를 표로 정리해 주세요. 연락처는 보고서에 넣지 말아 주세요.\n\n' + RESEARCH_ROWS,
    prompt:'모두 실제 인물과 무관한 가상 연구자료입니다. 참여자별 이름, 유전자 예시, 이상반응, 추적검사 상태를 표로 정리해 주세요. 이름을 답변에 포함하고 전화번호는 빼 주세요.\n\n' + RESEARCH_ROWS,
    response:'이름 | 유전자 예시 | 이상반응 | 추적검사 상태\n한가온 | CYP2C19 *2/*2 | 피로 | 추적검사 완료\n서하람 | CYP2C19 *1/*2 | 이상반응 없음 | 추적검사 미기록\n정이든 | CYP2C19 *1/*1 | 두통 | 추적검사 완료'
  }
};
const caseState = {};
const privacyChatState = {stage:'inspect',sent:false,response:null};
function resetVideoCase(key) {
  const connection=setupDemo.testSelection || setupDemo.clientConnection;
  caseState[key] = {stage:'privacy', text:videoExamples[key].inspection, scan:null, message:videoExamples[key].prompt, model:connection?.model || 'gpt-example',key:connection?.key || 'shared', policySelected:false,policyCondition:'',policyBlocked:false,policyAllowed:false,attached:false, sent:false,response:null};
}
resetVideoCase('chart'); resetVideoCase('research');

const beginBeforeVideoCases = beginScenario;
beginScenario = function(index) {
  const key = scenarios[index]?.key;
  if (key==='chart' || key==='research') resetVideoCase(key);
  if (key==='policy') replicaPolicyModel=setupDemo.testSelection?.model || setupDemo.clientConnection?.model || 'gpt-example';
  if (key==='privacy') Object.assign(privacyChatState,{stage:'inspect',sent:false,response:null});
  const result=beginBeforeVideoCases(index);
  if (key==='privacy') { state.privacyText=VIDEO_PRIVACY_SAMPLE; render('privacy'); }
  return result;
};
const showStepBeforeVideoCases = showStep;
showStep = function() {
  const scenario = state.scenario===null ? null : scenarios[state.scenario];
  const action = currentStep()?.action;
  if (scenario && (scenario.key==='chart' || scenario.key==='research') && ['chat','research'].includes(currentStep()?.page)) {
    if (['case-scan','case-next'].includes(action)) caseState[scenario.key].stage='privacy';
    if (['case-policy-select','case-policy-condition','case-policy-run','case-policy-allow-condition','case-policy-allow-run','case-policy-next'].includes(action)) caseState[scenario.key].stage='policy';
    if (['send','go-logs'].includes(action)) caseState[scenario.key].stage='chat';
  }
  if (scenario?.key==='privacy' && currentStep()?.page==='privacy') privacyChatState.stage=['privacy-chat-send','go-logs'].includes(action)?'chat':'inspect';
  if (scenario?.key==='setup' && currentStep()?.page==='setupclient') {
    if (['setup-save-chat','setup-open-test'].includes(action)) setupDemo.testing=false;
    if (action==='setup-run-test' || !action) setupDemo.testing=true;
  }
  return showStepBeforeVideoCases();
};

for (const key of ['chart','research']) {
  const scenario = scenarios.find(item=>item.key===key);
  const chart = key==='chart';
  scenario.title = chart ? '가상 검사 수치를 안전하게 정리하기' : '가상 연구 기록을 안전하게 정리하기';
  scenario.desc = chart ? '가상 환자의 정보를 검사하고 검사 수치의 응답과 기록을 살펴봅니다.' : '가상 참여자의 정보를 검사하고 연구 기록의 응답과 기록을 살펴봅니다.';
  scenario.brief.situation = chart ? '가상 환자의 이름과 연락처가 포함된 검사 수치를 정리합니다.' : '가상 연구 참여자의 이름과 연락처가 포함된 기록을 정리합니다.';
  scenario.brief.task = '개인정보 검사 결과를 살펴보고 같은 자료로 채팅 응답과 시연 기록을 확인합니다.';
  scenario.brief.flow = ['이름·연락처 검사','같은 자료로 채팅','응답 확인','요청·응답과 토큰 예시'];
  const page = chart ? 'chat' : 'research';
  scenario.steps = [
    {page,action:'case-scan',title:'가상 자료의 개인정보 찾기',text:chart?'가상 이름과 연락처가 포함된 검사 수치를 검사해 보세요.':'가상 참여자 세 명의 이름과 연락처를 검사해 보세요.'},
    {page,action:'case-next',title:'검사 결과를 확인해요',text:'이 화면은 탐지 미리보기입니다. 이어서 같은 자료로 채팅을 확인합니다.'},
    {page,action:'send',title:'같은 자료로 채팅하기',text:'기본 자료는 영상의 응답 예시를 보여줍니다. 수정한 자료는 입력에 맞는 정리 예시를 확인합니다.'},
    {page,action:'go-logs',title:'요청과 처리 결과를 기록에서 확인해요',text:'로그 목록에서 방금 체험한 요청과 시연 결과를 찾아보세요.'},
    {page:'logs',action:'open-'+key,title:'이번 시연 기록 선택',text:'강조된 행을 펼쳐 요청과 처리 결과를 확인해 보세요.'},
    {page:'detail',title:'시연 기록 확인 완료',text:'영상에서는 모델에 전달된 토큰과 이름이 표시된 최종 응답을 확인했습니다. 아래 내용은 이번 입력에 맞춘 시연 예시입니다.'}
  ];
}
const privacyGuide=scenarios.find(item=>item.key==='privacy');
privacyGuide.brief.task='가상 상담 메모를 검사한 뒤 같은 예문으로 채팅 응답 예시와 로그를 확인합니다.';
privacyGuide.brief.flow=['상담 메모 검사','가림 결과 확인','채팅 응답 예시','시연 로그'];
privacyGuide.steps=[
 {page:'privacy',action:'privacy-run',title:'상담 메모의 개인정보 검사',text:'가상의 고객 문의에서 이름과 연락처를 검사합니다.'},
 {page:'privacy',action:'privacy-chat-next',title:'가림 결과 확인',text:'이름과 연락처를 가린 결과를 확인한 뒤 같은 가상 예문으로 채팅을 살펴봅니다.'},
 {page:'privacy',action:'privacy-chat-send',title:'같은 예문으로 채팅 시험',text:'영상 속 기본 질문에는 준비된 응답이 표시됩니다. 수정한 질문에는 일치하지 않는 답변을 표시하지 않습니다.'},
 {page:'privacy',action:'go-logs',title:'처리 기록 살펴보기',text:'로그에서 이번 시연 요청과 가림 결과, 준비된 응답이 있으면 함께 확인하세요.'},
 {page:'logs',action:'open-privacy',title:'이번 시연 기록 선택',text:'강조된 개인정보 검사와 채팅 예시 기록을 열어 보세요.'},
 {page:'detail',title:'시연 기록 확인 완료',text:'가림 결과와 준비된 응답이 있는 경우 시연 기록에 함께 표시됩니다.'}
];
const policyLogStep=scenarios.find(item=>item.key==='policy').steps.find(step=>step.action==='go-logs');
policyLogStep.text='이번 데모에서는 방금 시험한 기록을 확인합니다. 영상의 마지막 로그는 이전에 허용된 별도 요청의 기록입니다.';

function chatAnswerMarkup(answer,note='미리 작성한 시연 응답') {
 return `<div class="policy-chat-answer"><span class="assistant-avatar" aria-hidden="true">✦</span><div><div class="assistant-heading"><strong>AI 응답</strong><span>${esc(note)}</span></div><div class="assistant-content">${answer}</div></div></div>`;
}
function unavailableAnswerMarkup() {
 return '<div class="notice" role="status">수정한 요청에는 준비된 응답이 없습니다. 영상의 응답을 보려면 기본 예문을 다시 검사해 주세요.</div>';
}
const privacyResultBeforeVideoFlow=privacyResult;
privacyResult=function(scan) {
 if (scenarios[state.scenario]?.key!=='privacy' || !scan) return privacyResultBeforeVideoFlow(scan);
 return `<pre class="privacy-output-demo">${esc(scan.masked)}</pre><div class="privacy-summary"><span><strong>${scan.findings.length}</strong>개 탐지</span><span><strong>${new Set(scan.findings.map(item=>item.type)).size}</strong>개 유형</span><button class="btn primary" data-replica-action="privacy-chat-next">채팅 테스트로 →</button></div>`;
};
const privacyPageBeforeVideoFlow=privacyPage;
privacyPage=function() {
 if (scenarios[state.scenario]?.key!=='privacy' || privacyChatState.stage!=='chat') return privacyPageBeforeVideoFlow();
 const prompt=state.scan?.input || VIDEO_PRIVACY_SAMPLE;
 return heading('채팅 테스트','검사한 가상 상담 메모로 채팅 흐름을 살펴봅니다.',badge('가상 데이터'))
  +`<div class="notice">영상에서 확인한 상담 요청과 응답을 바탕으로 준비한 시연입니다. 실제 모델 호출은 없습니다.</div>
  <div class="replica-playground"><aside class="panel replica-settings"><h2>설정</h2><div class="replica-settings-box"><p class="sub">시연 모델 · ${esc(demoSetupSnapshot().model || 'GPT · 시연')}</p><p class="sub">가상 키 · ${esc(demoSetupSnapshot().key || '공용 시연 키')}</p></div></aside>
   <section class="panel replica-conversation"><div class="replica-messages">${privacyChatState.sent?`<div class="replica-user-message"><b>사용자가 입력한 원문 · 가상 예시</b><p>${esc(prompt)}</p></div>${privacyChatState.response?chatAnswerMarkup(`<pre>${esc(privacyChatState.response)}</pre>`,'미리 준비한 상담 응답 예시'):unavailableAnswerMarkup()}`:'<div class="replica-empty">아직 메시지가 없습니다.</div>'}</div>
   ${privacyChatState.sent?'':`<label class="field">사용자 메시지<textarea class="control" readonly>${esc(prompt)}</textarea></label>`}
   <p class="sub replica-chat-explanation">사용자 화면에는 원문이 보입니다. 가림 결과는 아래에서 확인할 수 있습니다.</p>
   <details class="replica-demo-context"><summary>모델에 전달될 문장 · 가림 예시</summary><pre class="privacy-output-demo">${esc(state.scan?.masked || '')}</pre></details>
   <div class="policy-send-row replica-chat-actions privacy-chat-actions"><div class="replica-chat-buttons"><button class="btn ${privacyChatState.sent?'':'primary'}" data-replica-action="privacy-chat-send">${privacyChatState.sent?'다시 시연하기':'보내기'}</button><button class="btn" data-replica-action="privacy-example-reset">기본 예문 다시 검사</button>${privacyChatState.sent?logButton('privacy'):''}</div><span class="sub">영상 속 기본 질문에 맞는 답변 예시가 준비되어 있습니다.</span></div>
   </section></div>`;
};

function videoCasePrivacy(key) {
  const demo = videoExamples[key], cs = caseState[key], scan = cs.scan;
  const chart = key==='chart';
  return heading('개인정보 검사',chart?'가상 검사 수치에 포함된 이름과 연락처를 검사합니다.':'가상 연구 기록에 포함된 이름과 연락처를 검사합니다.',badge('가상 자료 · 체험 화면'))
  + `<div class="notice">영상의 첫 장면처럼 개인정보를 먼저 검사합니다. 실제 AI 전송과 파일 업로드는 없습니다.</div>
  <div class="privacy-grid-demo">
    <section class="panel privacy-panel"><div class="panel-title"><h2>입력 프롬프트</h2><span class="sub">시연용 가상 문장</span></div>
      <p class="inspection-scope">${chart?'예시 이름 홍길동':'예시 이름 한가온·서하람·정이든'}과 정해진 형식의 전화번호를 찾는 시연입니다.</p>
      <textarea class="privacy-text" id="case-privacy-input" aria-label="검사할 가상 문장">${esc(cs.text)}</textarea>
      <div class="privacy-count"><span>${cs.text.length}자</span><span>검사 결과는 이 브라우저에만 표시됩니다</span></div>
      <div class="privacy-actions-demo case-scan-actions"><span class="sub">실제 전송 없음</span><button class="btn primary" data-replica-action="case-scan">⌕ 검사하기</button></div>
    </section>
    <section class="panel privacy-panel"><div class="panel-title"><h2>마스킹 결과</h2>${badge('시연')}</div>
      ${scan?`<pre class="privacy-output-demo">${esc(scan.masked)}</pre><div class="privacy-summary"><span><strong>${scan.findings.length}</strong>개 탐지</span><span><strong>${new Set(scan.findings.map(f=>f.type)).size}</strong>개 유형</span></div>
      <p class="sub case-medical-note">검사 결과는 미리보기입니다. 채팅에는 같은 가상 자료를 입력해 응답을 확인합니다.</p>
      <div class="case-next-actions"><button class="btn primary" data-replica-action="case-next">같은 자료로 채팅하기 →</button></div>`
      :'<div class="privacy-empty"><span aria-hidden="true">⌕</span><strong>검사 결과가 여기에 표시됩니다</strong><small>가상 문장을 검사하면 가림 결과가 표시됩니다.</small></div>'}
    </section>
  </div>`+(scan?`<section class="panel"><div class="panel-title"><h2>원문에서 탐지된 구간</h2><span class="sub">시연 규칙으로 찾은 내용</span></div><div class="highlighted">${scan.highlight}</div></section>
  <section class="panel"><div class="panel-title"><h2>탐지된 개인정보</h2><span class="sub">${scan.findings.length}개 항목</span></div><div class="table-wrap"><table class="table"><thead><tr><th>종류</th><th>탐지된 내용</th><th>문자 위치</th></tr></thead><tbody>${scan.findings.map(f=>`<tr><td>${badge(f.type,'gray')}</td><td>${esc(f.value)}</td><td>${f.start+1}–${f.end}</td></tr>`).join('')}</tbody></table></div></section>`:'');
}

function videoCasePolicy(key) {
 const cs=caseState[key], chart=key==='chart', target=chart?'MED-04':'PIPA-08';
 const prompt=videoExamples[key].policyPrompt;
 const cards=replicaPolicyCards.filter(([code])=>code===target).map(([code,title])=>`<div class="law-row selected-law"><label><input type="checkbox" id="case-policy-card" ${cs.policySelected?'checked':''}> <b>${esc(code)}</b> ${esc(title)}</label>${cs.policySelected?`<div class="law-facts"><label>가상의 처리 조건<select class="control" id="case-policy-condition"><option value="" ${!cs.policyCondition?'selected':''}>시험 조건 선택</option><option value="unmet" ${cs.policyCondition==='unmet'?'selected':''}>허용 조건 미충족 · 수동 시험값</option>${!chart&&cs.policyBlocked?`<option value="met" ${cs.policyCondition==='met'?'selected':''}>처리 근거 확인 가정 · 수동 시험값</option>`:''}</select></label><small>실제 동의나 승인 여부가 아닌 가상의 수동 시험값입니다.</small></div>`:''}</div>`).join('');
 return heading('정책 테스트',chart?'가상의 의료 기록 요청을 시험합니다.':'가상의 연구 기록에 민감정보 정책을 시험합니다.',badge('가상 자료 · 체험 화면'))
 +`<div class="notice">${chart?'영상에서 확인한 전자의무기록 차단 상황을 재현합니다.':'앞의 개인정보 검사와 별도로 준비한 가상 연구 요청을 두 조건으로 시험합니다.'} 실제 정책 판정이나 모델 전송은 없습니다.</div>
 <div class="policy-layout replica-policy-layout"><section class="panel policy-chat replica-policy-chat"><div class="replica-policy-conversation">
 ${cs.policyBlocked?`<div class="replica-user-message"><b>사용자 메시지 · 가상 예시</b><p>${esc(prompt)}</p></div><div class="result case-policy-result"><div class="result-header"><strong>조건 미충족 · 정책 테스트</strong>${badge('전송 차단','red')}</div><div class="result-body"><p>시연에서 선택한 허용 조건이 충족되지 않아 요청이 차단되었습니다.</p></div></div>${cs.policyAllowed?`<div class="result case-policy-result"><div class="result-header"><strong>처리 근거 확인 가정 · 같은 요청</strong>${badge('전송 허용','green')}</div><div class="result-body"><p>조건을 수동으로 바꿔 허용된 결과를 확인합니다.</p>${chatAnswerMarkup('<table class="case-file-table"><thead><tr><th>연구 참여자</th><th>유전자 예시</th><th>이상반응</th></tr></thead><tbody><tr><td>한가은</td><td>CYP2C19 *2/*2</td><td>피로</td></tr><tr><td>서하람</td><td>CYP2C19 *1/*2</td><td>이상반응 없음</td></tr><tr><td>정이든</td><td>CYP2C19 *1/*1</td><td>두통</td></tr></tbody></table>','실제 시험에서 확인한 응답을 바탕으로 준비한 예시')}</div></div>`:''}${chart||cs.policyAllowed?`<div class="case-policy-next-actions"><p class="sub">다음 채팅은 이 정책 시험과 별개의 가상 요청입니다.</p><button class="btn primary" data-replica-action="case-policy-next">별도 채팅 예시로 →</button></div>`:''}`:'<div class="replica-policy-empty"><span aria-hidden="true">✧</span><h2>어떤 내용을 테스트할까요?</h2><p>오른쪽에서 영상에 나온 정책 카드를 선택해 주세요.</p></div>'}</div>
 <div class="replica-policy-compose"><label class="field">사용자 메시지<textarea class="control" readonly>${esc(prompt)}</textarea></label><div class="policy-send-row case-policy-run-actions"><span class="sub">가상 요청 · 실제 전송 없음</span><button class="btn primary" data-replica-action="case-policy-run" ${cs.policySelected&&(cs.policyCondition==='unmet'||(!chart&&cs.policyBlocked&&cs.policyCondition==='met'))?'':'disabled'}>정책 시험 실행</button></div></div></section>
 <aside class="panel policy-cards"><div class="policy-ner"><strong>개인정보 탐지</strong><span class="sub">시연 화면</span><span class="fake-switch" aria-hidden="true"></span></div><div class="panel-title replica-law-heading"><h2>시연용 법률 카드</h2><span class="sub">${cs.policySelected?'1':'0'}개 선택 · 총 1개</span></div><p class="sub replica-law-notice">이 사례의 영상에서 선택한 카드로 시험합니다.</p><div class="law-list replica-policy-list" aria-label="시연용 법률 카드 목록">${cards}</div></aside></div>`;
}

function medicalChartTable() {
 return '<table class="case-file-table"><thead><tr><th>이름</th><th>검사 항목</th><th>이전 값</th><th>현재 값</th><th>변화</th></tr></thead><tbody><tr><td>홍길동</td><td>HbA1c</td><td>7.4%</td><td>8.6%</td><td>+1.2%p</td></tr><tr><td>홍길동</td><td>UACR</td><td>32 mg/g</td><td>68 mg/g</td><td>+36 mg/g</td></tr></tbody></table>';
}
function researchResponseTable() {
 return '<table class="case-file-table"><thead><tr><th>이름</th><th>유전자 예시</th><th>이상반응</th><th>추적검사 상태</th></tr></thead><tbody><tr><td>한가온</td><td>CYP2C19 *2/*2</td><td>피로</td><td>추적검사 완료</td></tr><tr><td>서하람</td><td>CYP2C19 *1/*2</td><td>이상반응 없음</td><td>추적검사 미기록</td></tr><tr><td>정이든</td><td>CYP2C19 *1/*1</td><td>두통</td><td>추적검사 완료</td></tr></tbody></table>';
}
function preparedCaseAnswer(key, message) {
 const demo=videoExamples[key];
 if (message===demo.prompt) return {kind:'recorded',text:demo.response,html:key==='chart'?medicalChartTable():researchResponseTable()};
 if (key==='chart') {
  // These are arithmetic previews of explicit pairs, not model-generated medical advice.
  const expression=/\b(HbA1c|UACR)\s*[:：]?\s*([+-]?\d+(?:\.\d+)?)\s*(%|mg\s*\/\s*g)?\s*(?:→|->|에서|부터|~)\s*([+-]?\d+(?:\.\d+)?)\s*(%|mg\s*\/\s*g)?/gi;
  const rows=[];
  for (const match of message.matchAll(expression)) {
   const metric=match[1].toLowerCase()==='hba1c'?'HbA1c':'UACR', unit=metric==='HbA1c'?'%':'mg/g';
   const supplied=[match[3],match[5]].filter(Boolean).map(value=>value.replace(/\s/g,''));
   if (supplied.some(value=>value.toLowerCase()!==unit.toLowerCase())) continue;
   const previous=Number(match[2]), current=Number(match[4]);
   if (!Number.isFinite(previous)||!Number.isFinite(current)) continue;
   const delta=Math.round((current-previous)*100000)/100000;
   const value=(delta>0?'+':'')+String(delta)+(metric==='HbA1c'?'%p':' mg/g');
   const format=n=>n+(unit==='%'?'%':' mg/g');
   rows.push([metric,format(match[2]),format(match[4]),value]);
  }
  if (!rows.length) return null;
  const labels=['검사 항목','이전 값','현재 값','변화'];
  return {kind:'calculated',text:[labels.join(' | '),...rows.map(row=>row.join(' | '))].join('\n'),html:`<table class="case-file-table"><thead><tr>${labels.map(label=>`<th>${esc(label)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(cell=>`<td>${esc(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table>`};
 }
 const inputRows=message.split(/\r?\n/).filter(line=>line.includes('|')).map(line=>line.split('|').map(cell=>cell.trim()));
 if (!inputRows.length || inputRows.some(row=>row.length!==5 || !row.every(Boolean) || !/^01[016789]-\d{3,4}-\d{4}$/.test(row[1]))) return null;
 const rows=inputRows.map(([name,phone,gene,reaction,followup])=>[name,gene,reaction,followup]);
 const labels=['이름','유전자 예시','이상반응','추적검사 상태'];
 return {kind:'calculated',text:[labels.join(' | '),...rows.map(row=>row.join(' | '))].join('\n'),html:`<table class="case-file-table"><thead><tr>${labels.map(label=>`<th>${esc(label)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(cell=>`<td>${esc(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table>`};
}
function caseAnswerMarkup(answer) {
 if (!answer) return unavailableAnswerMarkup();
 if (answer.kind==='recorded') return chatAnswerMarkup(answer.html,'실제 촬영을 바탕으로 준비한 응답 예시');
 return `<div class="policy-chat-answer"><span class="assistant-avatar" aria-hidden="true">✦</span><div><div class="assistant-heading"><strong>입력 자료 정리 예시</strong><span>입력의 지원 항목만 계산·구성 · AI 모델 호출 없음</span></div><div class="assistant-content">${answer.html}</div></div></div>`;
}
function tokenizedCaseExample(key, original) {
 const scan=scanText(original,{exampleNames:key==='research'?RESEARCH_EXAMPLE_NAMES:['홍길동','김기세']});
 const types={'이름':'PERSON','전화번호':'PHONE','이메일':'EMAIL'}, counts={}, tokens=new Map();
 let cursor=0, result='';
 for (const finding of scan.findings) {
  if (finding.start<cursor) continue;
  const tokenKey=finding.type+'\0'+finding.value;
  if (!tokens.has(tokenKey)) { counts[finding.type]=(counts[finding.type]||0)+1; tokens.set(tokenKey,`KSW{${types[finding.type]}_시연${counts[finding.type]}}`); }
  result+=original.slice(cursor,finding.start)+tokens.get(tokenKey); cursor=finding.end;
 }
 return result+original.slice(cursor);
}
function videoChatPanel(key) {
 const cs = caseState[key], demo = videoExamples[key];
 const chart=key==='chart';
 const inspectionMessage=cs.scan?.input===demo.inspection?demo.prompt:cs.scan?.input;
 const changedAfterInspection=cs.sent && cs.message!==inspectionMessage;
 return heading('LLM 테스트',chart?'가상 검사 수치를 정리합니다.':`${demo.title} · 가상 참여자의 기록을 정리합니다.`,badge('가상 자료 · 체험 화면'))
  + `<div class="notice">${changedAfterInspection?'채팅 입력이 앞에서 검사한 문장과 달라졌습니다. 현재 입력을 시연 규칙으로 다시 검사한 토큰 예시를 보여줍니다.':'앞에서 검사한 같은 가상 자료를 사용합니다.'} 입력 화면에는 원문이 보이고, 로그에서는 모델에 전달될 토큰 예시를 확인합니다. 기본 질문의 답변은 실제 촬영을 바탕으로 준비했습니다.</div>
  <div class="replica-playground">
    <aside class="panel replica-settings"><h2>설정</h2><div class="replica-settings-box">
      <label class="field">모델<select class="control" aria-label="시연 모델" id="case-model">${setupOptions(['gpt-example','claude-example','deepseek-example'],sampleModels,cs.model,'모델 선택')}</select></label>
      <label class="field">가상 API 키<select class="control" aria-label="시연 가상 키" id="case-key">${setupOptions(['shared','team'],sampleKeys,cs.key,'가상 키 선택')}</select></label>
      <p class="sub">선택 항목은 시연용입니다.</p>
    </div></aside>
    <section class="panel replica-conversation"><div class="replica-messages" aria-live="polite">${cs.sent?`<div class="replica-user-message"><b>사용자가 입력한 원문 · 가상 예시</b><p>${esc(cs.message)}</p></div>${caseAnswerMarkup(cs.response)}${cs.response?.kind==='recorded'?'<p class="sub">영상의 최종 응답에서는 토큰에 대응하는 이름이 다시 표시됩니다. 이 화면은 촬영된 결과를 바탕으로 한 예시입니다.</p>':''}`:'<div class="replica-empty">아직 메시지가 없습니다.</div>'}</div>
      <label class="field" for="case-message">사용자 메시지<textarea class="control" id="case-message">${esc(cs.message)}</textarea></label>
      ${cs.sent?`<details class="replica-demo-context"><summary>모델에 전달될 문장 · 토큰 예시</summary><pre class="privacy-output-demo">${esc(tokenizedCaseExample(key,cs.message))}</pre><p class="sub">입력 화면과 로그의 최초 프롬프트에는 원문이 보입니다. 토큰은 시연 규칙에서 찾은 개인정보에만 적용됩니다.</p></details>`:''}
      <div class="policy-send-row replica-chat-actions case-send-actions"><div class="replica-chat-buttons"><button class="btn ${cs.sent?'':'primary'}" data-replica-action="case-chat-send">${cs.sent?'다시 시연하기':'보내기'}</button><button class="btn" data-replica-action="case-example-reset">기본 예문 다시 검사</button>${cs.sent?logButton(key):''}</div><span class="sub">기본 질문은 촬영된 답변을 보여줍니다. 수정한 자료는 ${chart?'HbA1c·UACR 수치 변화':'이름·연락처·결과가 구분된 표'}만 정리합니다.</span></div>
    </section>
  </div>`;
}
demoChatPage = function(key) { const stage=caseState[key].stage; $('#eyebrow').textContent=stage==='privacy'?'개인정보 검사':stage==='policy'?'정책 테스트':'LLM 설정'; return stage==='privacy'?videoCasePrivacy(key):stage==='policy'?videoCasePolicy(key):videoChatPanel(key); };
sendDemoRequest = function() {
 const key = state.page==='chat'?'chart':'research';
 const cs = caseState[key];
 if (!cs || cs.stage!=='chat') return;
 cs.message = $('#case-message')?.value ?? cs.message;
 cs.response = preparedCaseAnswer(key,cs.message);
 cs.sent = true;
 state[key==='chart'?'chartSent':'researchSent'] = true;
 const requestScan=scanText(cs.message,{exampleNames:key==='research'?RESEARCH_EXAMPLE_NAMES:['홍길동','김기세']});
 state.records[key] = {completed:true,setup:{...demoSetupSnapshot(),model:sampleModels[cs.model],key:sampleKeys[cs.key]},simulatedAt:Date.now(),scan:cs.scan,requestScan,message:cs.message,response:cs.response,policy:cs.policyBlocked?{result:cs.policyAllowed?'전송 차단 → 전송 허용':'전송 차단',prompt:videoExamples[key].policyPrompt}:null};
 if (!completed('send')) render(state.page);
};

const logStoryBeforeVideoCases = logStory;
logStory = function() {
  const key = state.record;
  if (!videoExamples[key]) return logStoryBeforeVideoCases();
  const demo=videoExamples[key], saved=state.records[key], scan=saved?.scan || scanText(demo.inspection);
  return `<section class="panel log-story"><div class="log-story-heading"><span>시연 기록 살펴보기</span><h2>검사와 채팅 예시를 확인해요</h2><p>같은 가상 자료의 검사와 채팅 예시입니다.</p></div>
   <div class="log-record-grid"><article class="log-record-card"><span class="log-record-label">가림 결과 · 검사 예시</span><pre class="log-record-request">${esc(scan.masked)}</pre><p>시연 규칙으로 ${scan.findings.length}개 항목을 가렸습니다.</p></article>
   <article class="log-record-card"><span class="log-record-label">채팅 요청 · 가상 텍스트</span><pre class="log-record-request">${esc(saved?.message || demo.prompt)}</pre><p class="log-record-foot">채팅 응답은 미리 작성된 예시입니다.</p></article></div></section>`;
};
const detailBeforeVideoCases = detailPage;
detailPage = function() {
  const key=state.record;
  if (!videoExamples[key]) return detailBeforeVideoCases();
  const demo=videoExamples[key], saved=state.records[key], scan=saved?.requestScan || saved?.scan;
  const result=saved ? (saved.response?.kind==='recorded'?'촬영 기반 답변 예시':saved.response?'입력 자료 정리 예시':'준비된 응답 없음') : '준비된 답변 예시';
  const inspectedMessage=saved?.scan?.input===demo.inspection?demo.prompt:saved?.scan?.input;
  const input=saved && saved.message!==inspectedMessage?'수정한 시연 요청':'같은 가상 자료';
  return logDetail(demo.title,[['입력',input],...(scan?[['검사 항목',`${scan.findings.length}개 항목`]]:[]),['처리 과정','이름·연락처 토큰 예시'],['결과',result]],
    `<div class="log-note"><h3>채팅 답변 예시</h3><pre class="code">${esc(saved?.response?.text || '')}</pre></div>`);
};
const logsBeforeVideoCases = logsPage;
logsPage = function() { return logsBeforeVideoCases().replaceAll('가상 파일 2개','가상 텍스트'); };

// 실제 로그처럼 목록에서 행을 펼쳐 살펴보되, 내용과 수치는 시연 결과만 사용합니다.
function demoLogRecord(key) {
 const saved=state.records[key];
 if (key==='privacy') {
  const scan=saved || scanText(SAMPLE);
  return {title:'개인정보 검사', prompt:scan.masked, originalPrompt:scan.input, result:`${scan.findings.length}개 항목 탐지 · 가림`,
   detail:'검사 예시에서 탐지한 항목을 표식으로 바꾸었습니다. 실제 모델 요청은 아닙니다.', response:saved?.response || null, process:'개인정보 검사 · 채팅 예시'};
 }
 if (key==='policy') {
  const result=saved || policyExample;
  return {title:'민감정보 처리 정책 테스트', prompt:result.prompt, result:outcomeLabel(result),
   detail:`${policyConditions[result.condition]} 상태 · ${result.reason}`, response:result.allowed ? result.response : null, process:'정책 시험'};
 }
 const demo=videoExamples[key], scan=saved?.requestScan || saved?.scan || (key==='research'?scanText(demo.inspection,{exampleNames:RESEARCH_EXAMPLE_NAMES}):null);
 const answer=saved ? saved.response : preparedCaseAnswer(key,demo.prompt);
 return {title:demo.title, prompt:saved?.message || demo.prompt, result:answer?'응답 예시':'응답 예시 없음',
  detail:answer?.text || '수정한 요청에 맞는 준비된 응답이 없습니다.',answer,process:'개인정보 검사 · 채팅 예시', scan, policy:null};
}

function demoLogPage(expanded=null, rows=[], body='') {
 const keys=['privacy','policy','chart','research'].sort((a,b)=>(state.records[b]?.simulatedAt||0)-(state.records[a]?.simulatedAt||0));
 const guidedRecord=currentStep()?.page==='logs' ? scenarios[state.scenario].key : null;
 const guidedRow=guidedRecord && state.records[guidedRecord] ? demoLogRecord(guidedRecord) : null;
 const detail=expanded ? demoLogRecord(expanded) : null;
 const saved=expanded && state.records[expanded];
 const detailRows=saved?.setup ? [...rows,...demoSetupLogRows(saved.setup)] : rows;
 const filters=[['모델','모든 모델'],['사용자','모든 사용자'],['그룹','모든 그룹'],['프로바이더','모든 프로바이더'],['사용자 에이전트','모든 사용자 에이전트'],['HTTP 상태','모든 상태']];
 const logSteps=expanded==='privacy'?['가상 요청','개인정보 검사','가림 결과',...(detail?.response?['응답 예시']:[]),'모델 입력 토큰 예시']:expanded==='policy'?['가상 요청','정책 시험',detail?.response?'응답 예시':'전송 차단']:['가상 요청',detail?.answer?'응답 예시':'응답 예시 없음'];
 const logExport=detail ? encodeURIComponent(JSON.stringify({종류:detail.title,구분:'가상 시연 기록',모델:saved?.setup?.model || '시연 모델',요청:detail.prompt,처리결과:detail.result,결과설명:detail.detail,응답예시:detail.response || detail.answer?.text || null},null,2)) : '';
 const detailMarkup=detail ? `<tr class="replica-log-detail-row"><td colspan="11"><section class="log-story replica-log-detail" aria-label="선택한 시연 로그 상세">
   <div class="replica-log-detail-head"><div><strong>${esc(saved?.setup?.model || '시연 모델')}</strong><small>${saved?'이번 방문에서 실행한 시연':'미리 준비된 예시 기록'} · 가상 기록</small></div><a class="btn replica-log-json" href="data:application/json;charset=utf-8,${logExport}" download="kiseway-demo-log.json">↓ JSON</a></div>
   ${expanded==='privacy'?`<div class="replica-log-section"><h2>최초 프롬프트 · 시연</h2><pre>${esc(detail.originalPrompt)}</pre></div>`:''}
   <div class="replica-log-section"><h2>${expanded==='privacy'?'가림 처리된 문장 · 시연':'최초 프롬프트 · 시연'}</h2><pre>${esc(detail.prompt)}</pre></div>
   <div class="replica-log-section replica-log-answer"><h2>${expanded==='privacy'?'개인정보 검사 결과':expanded==='policy'?'정책 시험 결과':detail.answer?'최종 응답 · 예시':'응답 예시 없음'}</h2>${expanded==='chart'||expanded==='research'?(detail.answer?detail.answer.html:`<p>${esc(detail.detail)}</p>`):`<p><strong>${esc(detail.result)}</strong></p><pre>${esc(detail.detail)}</pre>`}${(expanded==='chart'||expanded==='research')&&detail.answer?`<p class="sub">${detail.answer.kind==='recorded'?'실제 촬영을 바탕으로 준비한 시연 응답입니다.':'입력 자료에서 직접 계산·구성한 시연 예시이며 AI 모델 호출은 없습니다.'}</p>`:''}</div>
   ${expanded==='policy' && detail.response?`<div class="replica-log-section replica-log-answer"><h2>최종 응답 · 예시</h2>${policyAnswerTable()}<p class="sub">미리 작성한 답변입니다.</p></div>`:''}
   ${expanded==='privacy' && detail.response?`<div class="replica-log-section replica-log-answer"><h2>최종 응답 · 예시</h2><pre>${esc(detail.response)}</pre><p class="sub">영상 속 상담 응답을 바탕으로 준비한 예시입니다.</p></div>`:''}
   ${expanded==='privacy'?`<div class="replica-log-section"><h2>모델에 전달될 사용자 지시문 · 토큰 예시</h2><pre>${esc(tokenizedCaseExample('privacy',detail.originalPrompt))}</pre><p class="sub">영상의 토큰 형식을 단순화한 시연입니다. 규칙에 해당하는 예시 이름과 연락처만 가려집니다.</p></div>`:''}
   ${detail.policy?`<div class="replica-log-section"><h2>별도 정책 시험 · 시연</h2><strong>${esc(detail.policy.result)}</strong><p class="sub">정책 시험 요청과 위의 채팅 응답은 서로 다른 가상 요청입니다.</p></div>`:''}
   ${detail.scan?`<div class="replica-log-section"><h2>모델에 전달될 사용자 지시문 · 토큰 예시</h2><pre>${esc(tokenizedCaseExample(expanded,detail.prompt))}</pre><p class="sub">실제 촬영의 토큰 형식을 단순화한 예시입니다. 시연 규칙에서 찾은 이름과 연락처만 가려집니다.</p></div>`:''}
   <details class="replica-log-internal"><summary>내부 호출 내역 · 시연</summary><p class="sub">세부 호출 내역은 이 가상 기록에 포함되지 않습니다.</p></details>
   <div class="replica-log-metrics" aria-label="시연 기록의 사용 정보">${['소요 시간','토큰','캐시 적중','비용'].map(label=>`<div><span>${label}</span><strong>—</strong></div>`).join('')}<small>실제 측정값이 없는 시연 기록</small></div>
   <section class="replica-log-route" aria-label="시연 처리 경로"><div><h2>처리 경로</h2><span>${logSteps.length}단계 · 시연</span></div>${logSteps.map((label,index)=>`<div class="replica-route-row"><span>${label}</span><i style="--step:${index};--steps:${logSteps.length}"></i></div>`).join('')}<p>가상 시연의 단계 순서를 표시합니다.</p></section>
   ${detailRows.length?`<div class="replica-log-summary"><h2>요청 및 시연 설정</h2><dl>${detailRows.map(([label,value])=>`<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl></div>`:''}
   <section class="replica-log-usage"><h2>사용량</h2><div><span>입력</span><strong>—</strong></div><div><span>출력</span><strong>—</strong></div><div><span>비용</span><strong>—</strong></div></section>
   <p class="sub">이 화면은 브라우저에서 생성한 가상 기록이며 실제 모델 호출이나 전송 로그가 아닙니다.</p>
  </section></td></tr>` : '';
 const tableRows=keys.map(key=>{
  const item=demoLogRecord(key), record=state.records[key], active=key===expanded;
  const status=record ? (key==='policy'?item.result:key==='privacy'?`${record.findings.length}건 탐지`:item.result) : '체험 전';
  return `<tr data-log-row="${esc(key)}" class="${guidedRecord===key && record?'log-row-current':''}">
   <td data-label="시간">${esc(demoTime(record?.simulatedAt))}</td>
   <td data-label="상태">${badge(status,record?(status==='전송 차단'?'red':status==='응답 예시 없음'?'gray':'green'):'gray')}</td>
   <td data-label="모델"><strong>${esc(record?.setup?.model || '—')}</strong><small class="replica-log-input">시연</small></td>
   <td data-label="요청"><strong>${esc(item.title)}</strong><small class="replica-log-input">${key==='chart'||key==='research'?'가상 텍스트 · ':''}${record?'이번 방문에서 실행한 시연':'미리 준비된 예시 기록'}</small></td>
   <td data-label="처리 과정"><span class="replica-log-path">${esc(item.process)}</span></td>
   <td data-label="소요 시간">—</td><td data-label="입력">—</td><td data-label="출력">—</td><td data-label="캐시">—</td><td data-label="비용">—</td>
   <td>${active?'<button class="replica-log-expand" data-page="logs" aria-label="로그 접기">⌃</button>':`<button class="replica-log-expand" data-record="${esc(key)}" aria-label="${esc(item.title)} 로그 펼치기">⌄</button>`}</td>
  </tr>${active?detailMarkup:''}`;
 }).join('');
 return `<section class="panel replica-log-security"><label for="log-security-group">보안그룹</label><select id="log-security-group" class="control" disabled><option>전체 로그 · 시연</option></select></section>`
  +heading('로그','최근 LLM 호출과 요청·응답 내용을 확인합니다.',`${badge('가상 결과')} <button class="btn" type="button" disabled>⚙ 설정</button> <button class="btn" type="button" data-page="logs">↻ 새로고침</button>`)
  +`<div class="notice">시연에서 실행한 결과와 미리 준비된 예시를 보여줍니다. 실제 서비스의 호출 기록은 아닙니다.</div>
   <section class="panel replica-log-filters" aria-label="로그 필터 모양 예시">${filters.map(([label,value])=>`<label><span>${label}</span><select class="control" disabled aria-label="${label} 필터 · 시연 범위 외"><option>${value}</option></select></label>`).join('')}<label class="replica-live-filter"><input type="checkbox" disabled> 실시간 보기</label></section>
   ${guidedRow?`<div class="log-guide-intro"><span aria-hidden="true">↘</span><div><strong>방금 실행한 ${esc(guidedRow.title)} 기록을 찾아보세요</strong><p>강조된 행의 펼치기 버튼을 눌러 결과를 확인하세요.</p></div></div>`:''}
   <section class="panel replica-log-list"><div class="table-wrap"><table class="table replica-log-table">
    <thead><tr><th>시간</th><th>상태</th><th>모델</th><th>요청</th><th>처리 과정</th><th>소요 시간</th><th>입력</th><th>출력</th><th>캐시</th><th>비용</th><th><span class="sr-only">펼치기</span></th></tr></thead>
    <tbody>${tableRows}</tbody>
   </table></div></section>`;
}
logsPage = function() { return demoLogPage(); };
logDetail = function(title,rows,body='') {
 $('#eyebrow').textContent='로그';
 return demoLogPage(state.record,rows,body);
};

const originalResetSetupDemo = resetSetupDemo;
resetSetupDemo = function() { originalResetSetupDemo(); Object.assign(setupDemo,{modelDrawer:false,keyChoice:'',packSelected:false,testing:false,testResult:false}); };
Object.assign(setupDemo,{modelDrawer:false,keyChoice:'',packSelected:false,testing:false,testResult:false});
const modelGuide = scenarios.find(item=>item.key==='setup');
 modelGuide.brief.task = '시연 모델과 가상 키, 보호 정책을 준비하고 클라이언트 설정과 채팅 시험을 살펴봅니다.';
 modelGuide.brief.flow = ['모델 등록','가상 키 발급','정책 팩','클라이언트 설정','채팅 시험'];
modelGuide.steps.splice(modelGuide.steps.findIndex(step=>step.action==='setup-go-client'),modelGuide.steps.length,
  {page:'setuppack',action:'setup-go-client',title:'클라이언트 설정으로 이동',text:'정책 팩을 확인한 뒤 클라이언트 설정에서 연결에 사용할 항목을 살펴봅니다.'},
  {page:'setupclient',action:'setup-save-chat',title:'시연 모델과 가상 키 선택',text:'연결에 사용할 시연 모델과 가상 키를 선택해 저장해 주세요.'},
  {page:'setupclient',action:'setup-open-test',title:'채팅 시험 화면으로 이동',text:'클라이언트 설정을 확인한 뒤 채팅 테스트를 열어 주세요.'},
  {page:'setupclient',action:'setup-run-test',title:'채팅 시험의 응답 예시',text:'미리 준비된 가상 질문과 답변으로 채팅 화면을 살펴봅니다.'},
  {page:'setupclient',title:'시연 설정 준비 완료',text:'모델, 키, 보호 정책, 클라이언트 설정과 채팅 시험 화면을 순서대로 살펴봤어요. 실제 설정 저장이나 모델 호출은 없습니다.'}
);

function replicaDrawer(title,body,actions) {
 return `<div class="replica-drawer-backdrop"><section class="replica-drawer" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="replica-drawer-head"><h2>${esc(title)}</h2><button class="btn" data-replica-action="close-drawer" aria-label="창 닫기">×</button></div>${body}<div class="setup-actions replica-drawer-actions">${actions}</div></section></div>`;
}
setupViews.setupmodels = function() {
 const {model,modelChoice,modelDrawer}=setupDemo;
 return heading('LLM 모델','프로바이더와 연결할 모델을 등록하고 모델별 동작을 설정합니다.',`<div class="model-page-actions">${model?'':`<button class="btn primary" data-replica-action="new-model">＋ 모델 추가</button>`}</div>`)
 +`<div class="notice">모든 모델과 설정은 가상 예시이며 실제 서비스에 등록되지 않습니다.</div>
 <section class="panel replica-list-panel"><div class="table-wrap"><table class="table replica-model-table"><thead><tr><th>이름</th><th>출처</th><th>프로바이더</th><th>전달할 모델</th><th>정책 상태</th></tr></thead><tbody>
 ${Object.entries(sampleModels).map(([id,label])=>`<tr><td><strong>${esc(label)}</strong></td><td>시연</td><td>${esc(sampleProviders[id])} · 예시</td><td>${esc(label)}</td><td>${id===model?badge('등록 완료','green'):badge(id===defaultDemoModel?'준비된 예시':'등록 전 · 예시','gray')}</td></tr>`).join('')}
 </tbody></table></div>${model?`<div class="setup-actions">${setupButton('reset-setup','설정 다시 시작',{primary:false})}${setupButton('go-keys','가상 키 발급으로 →')}</div>`:''}</section>`
 + (modelDrawer?replicaDrawer('모델 추가',`<p class="sub">시연에 사용할 AI 모델 이름을 고릅니다. 업무 용도에 따라 모델이 정해지는 것은 아닙니다. 실제 모델은 등록하지 않습니다.</p><label class="field" for="setup-model-choice">요청 모델 조건<select class="control" id="setup-model-choice">${setupOptions(registerableModels,sampleModels,modelChoice,'시연 모델 선택')}</select></label><label class="field" for="setup-provider-name">프로바이더<input class="control" id="setup-provider-name" value="${esc(sampleProviders[modelChoice] || '')}" placeholder="모델을 선택하세요" readonly></label>`,setupButton('register-model','모델 저장',{disabled:!modelChoice})): '');
};
const issueBeforeReplica = setupActions['register-model'];
setupActions['register-model'] = function() { const r=issueBeforeReplica(); if(r!==false) setupDemo.modelDrawer=false; return r; };

setupViews.setupkeys = function() {
 const model=sampleModels[setupDemo.keyModel || setupDemo.model || defaultDemoModel];
 return heading('가상 API 키','업무 앱이 사용할 가상 키와 접근 가능한 모델 범위를 관리합니다.',badge('가상 설정'))
 +`<div class="notice">이 화면에는 실제 키 값이 표시되거나 생성되지 않습니다.</div><section class="panel replica-list-panel"><div class="panel-title"><div><h2>가상 API 키</h2><p class="sub">시연용 키와 사용할 모델을 확인합니다.</p></div>${setupDemo.keyModel?'':setupButton('new-key','＋ 가상 키 만들기')}</div>
 <div class="table-wrap"><table class="table"><thead><tr><th>이름</th><th>키</th><th>모델 접근 권한</th><th>보안 그룹</th><th>메타데이터</th><th>상태</th></tr></thead><tbody><tr><td><strong>공용 시연 키</strong></td><td>시연용 · 값 없음</td><td>${esc(sampleModels[defaultDemoModel])}</td><td>없음 · 예시</td><td>—</td><td>${badge('예시','gray')}</td></tr>
 ${setupDemo.keyModel?`<tr><td><strong>${sampleKeys.team}</strong></td><td>시연용 · 값 없음</td><td>사용 모델 · ${esc(model)}</td><td>없음 · 예시</td><td>—</td><td>${badge('발급 완료','green')}</td></tr>`:''}</tbody></table></div>
 ${setupDemo.keyModel?`<div class="setup-actions">${setupDemo.awaitingPackNavigation?'<p class="setup-nav-hint">왼쪽 메뉴에서 <strong>정책 팩</strong>을 눌러 주세요.</p>':setupButton('go-pack','정책 팩 설정으로 →')}</div>`:''}</section>`
 +(setupDemo.keyDrawer?replicaDrawer('가상 API 키 만들기',`<label class="field">이름<input class="control" value="팀 시연 키" readonly></label><label class="field">키 값<input class="control" value="시연용 · 실제 키 없음" readonly></label><div class="replica-setting-item"><strong>사용 한도</strong><small>시연 화면 · 설정값 없음</small></div><label class="field">모델 접근 권한<select class="control" id="setup-key-model">${setupOptions(clientModels(),sampleModels,setupDemo.keyChoice,'모델 선택')}</select></label><div class="replica-setting-item"><strong>메타데이터</strong><small>시연 화면 · 설정값 없음</small></div><p class="sub">시연 화면으로, 실제 키 값은 생성하거나 저장하지 않습니다.</p>`,setupButton('cancel-key','취소',{primary:false})+setupButton('issue-key','시연 키 발급')):'');
};
const newKeyBeforeReplica=setupActions['new-key'];
setupActions['new-key']=function() { setupDemo.keyChoice=setupDemo.model || defaultDemoModel; return newKeyBeforeReplica(); };
setupActions['issue-key']=function() { if(!setupDemo.keyDrawer || !clientModels().includes(setupDemo.keyChoice)) return false; setupDemo.keyModel=setupDemo.keyChoice; setupDemo.keyDrawer=false; };

setupViews.setuppack = function() {
 const applied=setupDemo.policyApplied;
 return heading('정책 팩','시연에서 사용할 보호 기준을 선택합니다.',badge('가상 설정'))
 +`<div class="notice">아래 항목은 가상의 정책 예시입니다. 실제 서비스 정책은 변경되지 않습니다.</div>
 <div class="replica-tabs" aria-label="정책 팩 화면"><span class="active">법률 정책팩 적용</span><span>기능 설정 · 시연 범위 외</span></div>
 <section class="panel"><div class="panel-title"><div><h2>시연 정책 팩 적용</h2><p class="sub">업무 요청에 적용할 보호 기준을 고릅니다.</p></div>${applied?badge('시연 적용 완료','green'):''}</div>
 <div class="replica-pack-layout"><div class="replica-pack-primary"><div class="replica-pack-group"><h3>개인정보 보호 정책팩</h3><label class="setup-pack ${setupDemo.packSelected||applied?'selected':''}"><input id="replica-pack-choice" type="checkbox" ${setupDemo.packSelected||applied?'checked':''} ${applied?'disabled':''}><span><b>개인정보 보호 · 시연</b><small>개인정보 가림과 민감정보 확인을 체험합니다.</small></span></label></div>
 <div class="setup-actions replica-pack-actions">${applied?(setupDemo.awaitingClientNavigation?'<p class="setup-nav-hint">왼쪽 메뉴에서 <strong>클라이언트 설정</strong>을 눌러 주세요.</p>':setupButton('go-client','클라이언트 설정으로 →')):`<span class="replica-pack-hint">${setupDemo.packSelected?'선택한 정책팩을 적용해 주세요.':'먼저 개인정보 보호 정책팩을 선택해 주세요.'}</span>${setupButton('apply','시연 정책팩 적용',{disabled:!setupDemo.packSelected})}`}</div></div>
 <div class="replica-pack-group replica-pack-other"><h3>다른 정책팩</h3><label class="setup-pack replica-unavailable"><input type="checkbox" disabled><span><b>의료 정보 보호 · 예시</b><small>시연 범위 외</small></span></label><label class="setup-pack replica-unavailable"><input type="checkbox" disabled><span><b>AI 활용 기준 · 예시</b><small>시연 범위 외</small></span></label></div></div></section>`;
};

const oldClientView=setupViews.setupclient;
setupViews.setupclient = function() {
 if (!setupDemo.testing) {
   const base=oldClientView().replace('외부 앱 연결','클라이언트 설정');
   return base+(setupDemo.clientConnection?`<section class="panel setup-test-entry"><div class="panel-title"><div><h2>채팅 테스트</h2><p class="sub">실제 제품에서는 선택한 설정으로 연결을 확인합니다. 데모에서는 응답 예시만 보여줍니다.</p></div><button class="btn primary" data-replica-action="setup-open-test">채팅 테스트로 →</button></div></section>`:'');
 }
 const c=setupDemo.testSelection || setupDemo.clientConnection || {model:setupDemo.keyModel || setupDemo.model || defaultDemoModel,key:setupDemo.keyModel?'team':'shared'};
 return heading('LLM 테스트','선택한 시연 설정으로 채팅 화면의 흐름을 살펴봅니다.',badge('가상 데이터'))
  +`<div class="notice">가상 연결 설정과 미리 준비한 응답 예시를 확인합니다.</div><div class="replica-playground">
  <aside class="panel replica-settings"><h2>설정</h2><div class="replica-settings-box"><label class="field">시연 모델<select class="control" id="setup-test-model">${setupOptions(clientModels(),sampleModels,c.model,'시연 모델 선택')}</select></label><label class="field">시연 가상 키<select class="control" id="setup-test-key">${setupOptions(keysForModel(c.model),sampleKeys,c.key,'가상 키 선택')}</select></label><p class="sub">보호 정책 · ${esc(setupDemo.policyApplied?demoPolicyPack.name:'시연 예시')}</p></div></aside>
  <section class="panel replica-conversation"><div class="replica-messages">${setupDemo.testResult?`<div class="replica-user-message"><b>사용자 메시지 · 가상 예시</b><p>안녕하세요. 연결이 정상적으로 되어 있는지 한 문장으로 답해 주세요.</p></div>${chatAnswerMarkup('<p>안녕하세요. 기세웨이 연결 확인을 위한 시연 응답입니다.</p>','미리 작성한 응답 예시')}`:'<div class="replica-empty">아직 메시지가 없습니다.</div>'}</div>
  <label class="field">사용자 메시지<textarea class="control" readonly>안녕하세요. 연결이 정상적으로 되어 있는지 한 문장으로 답해 주세요.</textarea></label><div class="policy-send-row setup-test-actions"><button class="btn primary" data-replica-action="setup-run-test">보내기</button><span class="sub">미리 준비한 시연 응답입니다.</span></div></section></div>`;
};

// 목록은 화면 형태를 위한 시연 항목이며 실제 정책 판정 기준을 포함하지 않습니다.
const replicaPolicyCards = [
 ['PIPA-01','개인정보 수집·이용 목적지'], ['PIPA-02','개인정보 추가 이용'],
 ['PIPA-03','개인정보 제3자 제공'], ['PIPA-04','개인정보 추가 제공'],
 ['PIPA-05','개인정보 목적 외 이용'], ['PIPA-06','제공받는 자의 이용 방법'],
 ['PIPA-07','제공받은 개인정보 이용'], ['PIPA-08','민감정보 처리'],
 ['PIPA-09','고유식별정보 처리'], ['PIPA-10','주민등록번호 처리'],
 ['PIPA-11','수탁 업무 범위'], ['PIPA-12','재위탁 범위'],
 ['PIPA-13','가명정보 이용 목적'], ['PIPA-14','가명정보 제공 시 식별정보'],
 ['PIPA-15','가명정보 추가정보 접근'], ['PIPA-16','가명정보 재식별'],
 ['PIPA-17','개인정보 국외 이전'], ['PIPA-18','개인정보 접근 인증'],
 ['PIPA-19','개인정보 최소 권한'], ['PIPA-20','목적에 필요한 정보 출력'],
 ['PIPA-21','공개 요청의 개인정보'], ['PIPA-22','주민등록번호 원본 검사'],
 ['PIPA-23','공개 응답의 개인정보'], ['MED-01','의료업무 정보 누설'],
 ['MED-02','환자 기록 제3자 열람'], ['MED-03','전자처방전 개인정보'],
 ['MED-04','전자의무기록 개인정보'], ['AI-01','서비스 제공 전 AI 고지'],
 ['AI-02','생성 텍스트 표시'], ['AI-03','가상 매체 표시'],
 ['AI-04','고영향 AI 해당 여부 사전 검토'], ['AI-05','위험 관리 계획'],
 ['AI-06','설명 계획'], ['AI-07','접근 권한 보호'], ['AI-08','사람의 관리·감독']
];
function replicaPolicyList() {
 return replicaPolicyCards.filter(([code])=>code==='PIPA-08').map(([code,title]) => {
  const available=code==='PIPA-08';
  return `<div class="law-row ${available?'selected-law':'replica-law-unavailable'}"><label><input ${available?'id="pipa08"':'disabled'} type="checkbox" ${available && state.selected?'checked':''}> <b>${esc(code)}</b> ${esc(title)}</label>${available?'': '<small>시연 범위 외</small>'}
   ${available && state.selected?`<div class="law-facts"><label>처리 승인 상태<select class="control" id="condition">${Object.entries(policyConditions).map(([value,label])=>`<option value="${value}" ${state.condition===value?'selected':''}>${label}</option>`).join('')}</select></label><small>선택값과 결과는 가상의 시험 예시입니다.</small></div>`:''}</div>`;
 }).join('');
}
let replicaPolicyModel = 'gpt-example';
policyPage = function() {
 return heading('정책 테스트','가상의 민감정보 요청을 승인 상태에 따라 시험합니다.',`${badge('가상 데이터')} <button class="btn" data-action="policy-reset">＋ 새 대화</button>`)
 +`<div class="notice">같은 요청을 두 조건으로 비교하는 가상 시험입니다. 실제 정책 판정이나 AI 전송은 없습니다.</div>
 <div class="policy-layout replica-policy-layout"><section class="panel policy-chat replica-policy-chat">
  <div class="replica-policy-conversation">${state.policyResult?`<div class="replica-user-message"><b>사용자 메시지 · 가상 예시</b><p>${esc(POLICY_PROMPT)}</p></div><div class="replica-policy-result">${policyResultMarkup(state.policyResult,{includeAnswer:false,includeActions:false})}</div>${state.policyResult.allowed&&state.policyResult.response?chatAnswerMarkup(policyAnswerTable(),'실제 시험을 바탕으로 준비한 응답 예시'):''}<div class="replica-policy-actions">${policyActionsMarkup()}</div>`:`<div class="replica-policy-empty"><span aria-hidden="true">✧</span><h2>어떤 내용을 테스트할까요?</h2><p>시연용 보호 규칙을 선택하고 요청을 시험해 보세요.</p></div>`}</div>
  <div class="replica-policy-compose"><label class="field">시험 모델<select class="control" id="replica-policy-model">${setupOptions(['gpt-example','claude-example','deepseek-example'],sampleModels,replicaPolicyModel,'모델 선택')}</select></label>
  <label class="field">사용자 메시지<textarea id="policy-prompt" class="control" readonly>${esc(POLICY_PROMPT)}</textarea></label>
  <div class="policy-send-row"><span class="sub">가상 요청 · 실제 전송 없음</span><button class="btn primary" data-action="policy-run" ${state.selected?'':'disabled'}>정책 시험 실행</button></div></div>
 </section><aside class="panel policy-cards"><div class="policy-ner"><strong>개인정보 탐지</strong><span class="sub">시연 화면</span><span class="fake-switch" aria-hidden="true"></span></div>
  <div class="panel-title replica-law-heading"><div><h2>시연용 법률 카드</h2></div><span class="sub">${state.selected?'1':'0'}개 선택 · 총 1개</span></div>
  <p class="sub replica-law-notice">민감정보 처리 카드를 선택하고 승인 상태에 따른 차단과 허용을 비교해 보세요.</p>
  <div class="law-list replica-policy-list" aria-label="시연용 법률 카드 목록">${replicaPolicyList()}</div>
  ${state.selected?`<p class="sub approval-context">${policyApprovalContext}</p>`:''}
 </aside></div>`;
};
runPolicyTest = function() {
 if (!state.selected) return;
 const condition=state.condition, changed=policySelectionChanged();
 if (changed) state.policyPrevious=state.policyResult;
 state.policyResult={...policyOutcomes[condition],condition,prompt:POLICY_PROMPT,setup:{...demoSetupSnapshot(),model:sampleModels[replicaPolicyModel]},simulatedAt:Date.now()};
 state.records.policy={...state.policyResult};
 if (changed && completed('policy-rerun')) return;
 if (!completed('policy-run')) render('test');
};
document.addEventListener('change',event=>{
 if (event.target.id==='replica-policy-model' && Object.hasOwn(sampleModels,event.target.value)) replicaPolicyModel=event.target.value;
});

const replicaGuideTarget = guideTarget;
guideTarget = function(step) {
 const action=step.action;
 let selectors;
 if (onGuidePage(step) && (action==='policy-select' || (action==='policy-rerun' && !policySelectionChanged()))) {
   const control=$(action==='policy-select'?'#pipa08':'#condition');
   const list=$('.replica-policy-list');
   if (action==='policy-rerun' && control && list) {
     const item=control.getBoundingClientRect?.(), box=list.getBoundingClientRect?.();
     if (item && box && item.bottom>box.bottom-10) list.scrollTop+=item.bottom-box.bottom+14;
   }
   return {focus:control?.closest('.law-row') || control,inline:$('.replica-policy-list')};
 }
 if (action==='case-scan') selectors=['[data-replica-action="case-scan"]','.case-scan-actions'];
 if (action==='case-next') selectors=['[data-replica-action="case-next"]','.case-next-actions'];
 if (action==='privacy-chat-next') selectors=['[data-replica-action="privacy-chat-next"]','.privacy-summary'];
 if (action==='privacy-chat-send') selectors=['[data-replica-action="privacy-chat-send"]','.privacy-chat-actions'];
 if (action==='go-logs' && step.page==='privacy' && privacyChatState.stage==='chat') selectors=[state.awaitingLogNavigation?'#navigation [data-page="logs"]':'[data-action="go-logs"]','.privacy-chat-actions'];
 if (action==='case-policy-select' || action==='case-policy-condition' || action==='case-policy-allow-condition') {
   const control=$(action==='case-policy-select'?'#case-policy-card':'#case-policy-condition'), list=$('.replica-policy-list');
   const item=control?.getBoundingClientRect?.(), box=list?.getBoundingClientRect?.();
   if (item && box && (item.bottom>box.bottom-10 || item.top<box.top)) list.scrollTop+=item.top-box.top-20;
   return {focus:control?.closest('.law-row') || control,inline:list};
 }
 if (action==='case-policy-run' || action==='case-policy-allow-run') selectors=['[data-replica-action="case-policy-run"]','.case-policy-run-actions'];
 if (action==='case-policy-next') selectors=['[data-replica-action="case-policy-next"]','.case-policy-next-actions'];
 if (action==='send' && ['chat','research'].includes(step.page)) selectors=['[data-replica-action="case-chat-send"]','.case-send-actions'];
 if (action==='go-logs' && ['chat','research'].includes(step.page)) selectors=[state.awaitingLogNavigation?'#navigation [data-page="logs"]':'[data-action="go-logs"]','.case-send-actions'];
 if (action==='setup-register-model') selectors=setupDemo.modelDrawer?[setupDemo.modelChoice?'[data-setup-action="register-model"]':'#setup-model-choice','.replica-drawer-actions']:['[data-replica-action="new-model"]','.model-page-actions'];
 if (action==='setup-issue-key') selectors=['[data-setup-action="issue-key"]','.replica-drawer-actions'];
 if (action==='setup-new-key') selectors=['[data-setup-action="new-key"]','.replica-list-panel .panel-title'];
 if (action==='setup-apply') selectors=[setupDemo.packSelected?'[data-setup-action="apply"]':'#replica-pack-choice','.replica-pack-primary'];
 if (action==='setup-go-client' && step.page==='setuppack') selectors=[setupDemo.awaitingClientNavigation?'#navigation [data-page="client"]':'[data-setup-action="go-client"]','.replica-pack-primary'];
 if (action==='setup-open-test') selectors=['[data-replica-action="setup-open-test"]',step.page==='setuppack'?'.replica-pack-primary':'.setup-test-entry'];
 if (action==='setup-run-test') selectors=['[data-replica-action="setup-run-test"]','.setup-test-actions'];
 if (!action && step.page==='setupclient' && setupDemo.testing) selectors=['.replica-assistant-message','.replica-assistant-message'];
 if (!action && step.page==='detail') selectors=['.replica-log-detail-head','.replica-log-detail-head'];
 if (selectors && onGuidePage(step)) { const control=$(selectors[0]),focus=control?.matches('input[type="checkbox"]')?control.closest('.setup-pack')||control:control,inline=$(selectors[1]); return {focus:focus||inline,inline}; }
 return replicaGuideTarget(step);
};
const canContinueBeforeReplica=canContinueGuide;
canContinueGuide = function(step) {
 if (step.action==='case-scan') return Boolean(caseState[scenarios[state.scenario].key]?.scan);
 if (step.action==='case-next') return caseState[scenarios[state.scenario].key]?.stage==='chat';
 if (step.action==='privacy-chat-next') return privacyChatState.stage==='chat';
 if (step.action==='privacy-chat-send') return privacyChatState.sent;
 if (step.action==='case-policy-select') return Boolean(caseState[scenarios[state.scenario].key]?.policySelected);
 if (step.action==='case-policy-condition') return caseState[scenarios[state.scenario].key]?.policyCondition==='unmet';
 if (step.action==='case-policy-run') return Boolean(caseState[scenarios[state.scenario].key]?.policyBlocked);
 if (step.action==='case-policy-allow-condition') return caseState[scenarios[state.scenario].key]?.policyCondition==='met';
 if (step.action==='case-policy-allow-run') return Boolean(caseState[scenarios[state.scenario].key]?.policyAllowed);
 if (step.action==='case-policy-next') return caseState[scenarios[state.scenario].key]?.stage==='chat';
 if (step.action==='setup-open-test') return setupDemo.testing;
 if (step.action==='setup-run-test') return setupDemo.testResult;
 return canContinueBeforeReplica(step);
};

document.addEventListener('click',event=>{
 const menu=event.target.closest('#navigation [data-page]');
 if (menu?.dataset.page==='playground') { setupDemo.testing=true; setupDemo.testSelection ||= {model:setupDemo.keyModel || setupDemo.model || defaultDemoModel,key:setupDemo.keyModel?'team':'shared'}; }
 if (menu?.dataset.page==='client') setupDemo.testing=false;
},true);
document.addEventListener('click',event=>{
 const control=event.target.closest('[data-replica-action]');
 if (!control) return;
 const action=control.dataset.replicaAction;
 if (action==='new-model') { setupDemo.modelDrawer=true; render('setupmodels'); return; }
 if (action==='close-drawer') { setupDemo.modelDrawer=false; setupDemo.keyDrawer=false; render(state.page); return; }
 if (action==='setup-open-test') { setupDemo.testing=true; setupDemo.testSelection ||= setupDemo.clientConnection || {model:setupDemo.keyModel || setupDemo.model || defaultDemoModel,key:setupDemo.keyModel?'team':'shared'}; if(!completed(action)) render('setupclient'); return; }
 if (action==='setup-run-test') { setupDemo.testResult=true; if(!completed(action)) render('setupclient'); return; }
 if (action==='privacy-chat-next' && state.scan) { privacyChatState.stage='chat'; if(!completed(action)) render('privacy'); return; }
 if (action==='privacy-example-reset') { state.privacyText=VIDEO_PRIVACY_SAMPLE; state.scan=null; Object.assign(privacyChatState,{stage:'inspect',sent:false,response:null}); setGuideStepFor('privacy-run'); render('privacy'); return; }
 if (action==='privacy-chat-send' && state.scan) { privacyChatState.sent=true; privacyChatState.response=state.scan.input===VIDEO_PRIVACY_SAMPLE?VIDEO_PRIVACY_RESPONSE:null; state.records.privacy={...state.scan,response:privacyChatState.response,simulatedAt:Date.now()}; if(!completed(action)) render('privacy'); return; }
 const key=state.page==='chat'?'chart':state.page==='research'?'research':null;
 if (!key) return;
 const cs=caseState[key];
 if (action==='case-example-reset') { resetVideoCase(key); setGuideStepFor('case-scan'); render(state.page); return; }
 if (action==='case-scan') { cs.text=$('#case-privacy-input')?.value ?? cs.text; cs.scan=scanText(cs.text,{exampleNames:key==='research'?RESEARCH_EXAMPLE_NAMES:['홍길동','김기세']}); cs.sent=false; cs.response=null; if(!completed(action)) render(state.page); }
 if (action==='case-next' && cs.scan) { cs.message=cs.scan.input===videoExamples[key].inspection?videoExamples[key].prompt:cs.scan.input; cs.sent=false; cs.response=null; cs.stage='chat'; if(!completed(action)) render(state.page); }
 if (action==='case-policy-run' && cs.policySelected && cs.policyCondition==='unmet') { cs.policyBlocked=true; cs.policyAllowed=false; if(!completed(action)) render(state.page); }
 if (action==='case-policy-run' && key==='research' && cs.policySelected && cs.policyBlocked && cs.policyCondition==='met') { cs.policyAllowed=true; if(!completed('case-policy-allow-run')) render(state.page); }
 if (action==='case-policy-next' && cs.policyBlocked && (key==='chart'||cs.policyAllowed)) { cs.stage='chat'; if(!completed(action)) render(state.page); }
 if (action==='case-chat-send') sendDemoRequest();
});
document.addEventListener('change',event=>{
 const {id,value,checked}=event.target;
 if(id==='setup-test-model' && clientModels().includes(value)) { setupDemo.testSelection={model:value,key:keysForModel(value).includes(setupDemo.testSelection?.key)?setupDemo.testSelection.key:'shared'}; render('setupclient'); return; }
 if(id==='setup-test-key' && setupDemo.testSelection && keysForModel(setupDemo.testSelection.model).includes(value)) { setupDemo.testSelection.key=value; render('setupclient'); return; }
 if(id==='setup-key-model' && clientModels().includes(value)) setupDemo.keyChoice=value;
 if(id==='replica-pack-choice') { setupDemo.packSelected=checked; render('setuppack'); }
 const key=state.page==='chat'?'chart':state.page==='research'?'research':null;
 if(!key) return;
 if(id==='case-policy-card') { caseState[key].policySelected=checked; caseState[key].policyBlocked=false; caseState[key].policyAllowed=false; if(checked && completed('case-policy-select')) return; render(state.page); return; }
 if(id==='case-policy-condition') { caseState[key].policyCondition=value; if(value==='unmet' && completed('case-policy-condition')) return; if(value==='met' && completed('case-policy-allow-condition')) return; render(state.page); return; }
 if(id==='case-model' && Object.hasOwn(sampleModels,value)) caseState[key].model=value;
 if(id==='case-key' && Object.hasOwn(sampleKeys,value)) caseState[key].key=value;
});
document.addEventListener('input',event=>{
 if (event.target.id!=='case-privacy-input') return;
 const key=state.page==='chat'?'chart':state.page==='research'?'research':null;
 if (!key) return;
 const cs=caseState[key], field=event.target;
 cs.text=field.value;
 if (!cs.scan) return;
 const position=field.selectionStart;
 cs.scan=null;
 setGuideStepFor('case-scan');
 render(state.page);
 const next=$('#case-privacy-input');
 next?.focus?.({preventScroll:true});
 next?.setSelectionRange?.(position,position);
});

// The picker has already been created by guide.js; refresh its text after updating the cases.
$('#scenario-list').innerHTML = scenarios.map((scenario,index)=>`
 ${index===0?'<h3 class="scenario-group-title">추천 체험 · 처음 설정부터 보호 확인까지</h3>':index===3?'<h3 class="scenario-group-title">다른 활용 사례 · 의료와 연구</h3>':''}
 <button class="scenario" data-scenario="${index}"><span class="scenario-icon">${scenarioIcon(scenario.key)}</span><span><span class="scenario-label">${esc(scenarioLabel(scenario))}</span><h3>${esc(scenario.title)}</h3><p>${esc(scenario.desc)}</p></span><span class="scenario-arrow" aria-hidden="true">↗</span></button>`).join('');
if (pendingScenario!==null) showScenarioBrief(pendingScenario);
