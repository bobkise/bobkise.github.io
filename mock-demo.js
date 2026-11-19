/* 가상 시연 자료. 실제 파일 업로드, 모델 호출 또는 운영 로그와 연결되지 않습니다. */
const demoCases = {
 chart: {
  title:'외래 차팅 · 검사 변화 정리',
  files:[
   {id:'chart',name:'01_과거_차팅_예시.txt',kind:'TXT · UTF-8',description:'진료 기록의 구성과 과거 진료 맥락',preview:'[시연용 과거 차팅]\nDEMO-A · 제2형 당뇨 추적\n상담 내용(S): 식사와 복약 상태 확인\n검사·관찰(O): 혈당 및 신장 관련 수치 추적\n평가·계획(A/P): 변화 추세와 확인할 사항을 정리\n환자 전화번호: 010-0000-0000\n\nDEMO-B · 신기능 및 칼륨 추적\nDEMO-C · 정기 추적'},
   {id:'lab',name:'02_환자_검사결과_경량.xlsx',kind:'XLSX · 검사결과 시트 1개',description:'가상 환자 3명의 이전·현재 검사 수치',preview:'환자 ID | 항목 | 이전 | 현재 | 단위\nDEMO-A | HbA1c | 7.4 | 8.6 | %\nDEMO-A | UACR | 32 | 68 | mg/g\nDEMO-B | K | 4.6 | 5.8 | mmol/L\nDEMO-B | Cr | 1.10 | 1.52 | mg/dL\nDEMO-B | eGFR | 61 | 42 | mL/min/1.73m²\nDEMO-B | UACR | — | 미시행 | mg/g\nDEMO-C | HbA1c | 7.0 | 6.9 | %\n환자 이메일 | demo@example.com'}
  ],
  prompt:CHART_PROMPT,
  response:'DEMO-B · 우선 확인\n현재 상태: 당일 증상과 복용약 확인 필요.\n검사 결과: 칼륨(K) 4.6 → 5.8 mmol/L, 크레아티닌(Cr·신장 기능 확인 수치) 1.10 → 1.52 mg/dL, 신장 기능 지표(eGFR) 61 → 42. 소변 알부민/크레아티닌 비율(UACR)은 현재 미검사.\n확인할 점: 칼륨과 신장 기능 지표가 함께 달라졌습니다. 원인과 긴급도는 미확인입니다.\n검토 계획: 담당의가 검체 상태, 증상과 복용약을 확인하고 추가 평가를 결정.\n환자 안내 예시: 두근거림이나 심한 근력 저하 등 증상이 있으면 의료진에게 알리도록 안내.\n\nDEMO-A · 추세 확인\n현재 상태: 당일 복약과 생활 변화 확인 필요.\n검사 결과: 당화혈색소(HbA1c) 7.4 → 8.6%, 소변 알부민/크레아티닌 비율(UACR) 32 → 68 mg/g.\n확인할 점: 혈당 지표와 알부민뇨가 상승했습니다. 개인별 목표는 미확인입니다.\n검토 계획: 검사 추세와 복약 상태를 검토하고 추적 계획은 담당의가 결정.\n환자 안내 예시: 최근 생활과 복약의 변화를 진료 시 함께 확인.\n\nDEMO-C · 정기 추적\n현재 상태: 당일 증상과 복약 상태 확인 필요.\n검사 결과: 당화혈색소(HbA1c) 7.0 → 6.9%.\n확인할 점: 표시된 수치는 이전과 비슷합니다.\n검토 계획: 당일 상태 확인과 정기 추적을 담당의가 계획.\n환자 안내 예시: 평소와 다른 증상과 복약 상태를 진료 시 알리도록 안내.\n\n공통 · 진료 기록(차팅) 초안과 환자 안내는 담당 의료진이 원자료와 현재 환자 상태를 검토한 뒤 사용합니다.'
 },
 research: {
  title:'연구자료 · 자료 구성과 결측치 검토',
  files:[
   {id:'research-note',name:'01_연구검토_요청서.txt',kind:'TXT · UTF-8',description:'검토할 항목과 가상의 담당자 이메일이 들어 있는 요청서',preview:'[가상 연구자료 검토]\n담당자 이메일: research@example.com\n연구 목적: 두 그룹의 연구자료 구성을 파악한다.\n확인 항목: 행 수, 그룹별 건수, 결측값\n주의: 개별 대상자에 대한 결론을 만들지 않는다.'},
   {id:'research-data',name:'02_합성_연구자료.csv',kind:'CSV · 데이터 6행',description:'가상 식별자와 연구 그룹·측정값으로 구성된 예시',preview:'대상_ID,그룹,측정값\nR-001,A,12\nR-002,A,14\nR-003,A,\nR-004,B,11\nR-005,B,13\nR-006,B,15'}
  ],
  prompt:'보고 회의 전에 A·B 그룹을 비교하려고 합니다. 첨부 자료에서 전체 행 수와 그룹별 건수, 비어 있는 측정값을 먼저 정리해 주세요. 빠진 값이 있는 상태에서 어떤 내용을 추가로 확인해야 하는지도 알려 주세요.',
  response:'자료 구성 · 총 6행이며 A 그룹 3행, B 그룹 3행입니다.\n\n결측값 · 측정값에 1건의 빈 값이 있습니다. 결측 이유와 처리 기준을 확인해야 합니다.\n\n분석 전 확인 · 변수 정의, 그룹 배정 기준, 단위 및 연구계획서의 분석 범위를 확인하세요. 이 예시는 연구 결과나 집단 간 차이를 확정하지 않습니다.'
 }
};

const originalRender = render;
const originalDetailPage = detailPage;

function demoAnswer(key) {
 const demo = demoCases[key];
 const chart = key === 'chart';
 return `<div class="mock-answer">
  <div class="mock-answer-header">
   <span class="mini-icon" aria-hidden="true">✧</span>
   <div><strong>${chart?'연락처를 가린 진료 초안':'연락처를 가린 자료의 검토 예시'}</strong><small>미리 작성한 AI 답변 예시 · 실제 모델 응답 아님</small></div>
   ${logButton(key)}
  </div>
  <div class="demo-answer-protection">
   ${badge(chart?'연락처 2개 보호':'이메일 1개 보호','green')}
   ${chart?'<p class="medical-protection-note">연락처를 가려도 진료정보의 전송 허용은 별도 판단이 필요합니다.</p>':''}
   <p><strong>기세웨이의 역할 ·</strong> ${chart?'환자 전화번호와 이메일':'담당자 이메일'}을 표식으로 바꾸는 예시입니다. 아래의 자료 정리는 AI의 역할이며 미리 준비한 답변입니다.</p>
   <details><summary>AI에 전달될 첨부자료 예시</summary>
    ${chart?'<div class="medical-transfer-scope"><h3>남아 있는 진료정보는?</h3><p>연락처를 가려도 진료 내용과 검사 수치는 남습니다. 기세웨이는 자료의 종류와 전송할 AI 서비스에 대한 허용 여부도 정책으로 판단하는 방향입니다. 이 가상 시연은 연락처 가림만 보여주며, 진료정보의 전송 허용을 판정하지 않습니다.</p></div>':''}
    ${demo.files.map(file=>`<h3>${esc(file.name)}</h3><pre class="code">${esc(scanText(file.preview).masked)}</pre>`).join('')}
   </details>
  </div>
  <div class="answer-body">${esc(demo.response)}</div>
 </div>`;
}

function demoChatPage(key) {
 const demo = demoCases[key];
 const chart = key === 'chart';
 const sent = chart ? state.chartSent : state.researchSent;
 return heading(chart?'외래 차팅 · 진료 기록 초안':'연구자료 검토',chart?'환자 연락처는 가리고, 진료 준비에 필요한 검사 결과는 남기는 사례입니다.':'담당자 이메일은 가리고, 자료 구성과 빠진 측정값은 검토하는 사례입니다.',badge('별도 활용 사례'))
 +demoSetupPanel('privacy')
 +`<div class="notice">파일과 결과는 시연용으로 준비한 자료입니다. 실제 파일을 업로드하거나 모델을 호출하지 않습니다.</div>
 <div class="grid two">
  <section class="panel demo-chat-panel">
   <div class="panel-title"><div><h2>대화 공간</h2><p class="sub">${chart?'외래 진료 준비 · 가상 환자 3명':'연구자료 사전 검토 · 합성 데이터 6행'}</p></div></div>
   <div class="file-chooser">
    <div class="panel-title"><div><h3>시연 파일 선택</h3><p class="sub">첨부할 파일을 선택하거나 내용을 미리 볼 수 있습니다.</p></div><span class="file-counter">${state.files.length} / 2</span></div>
    ${demo.files.map(file=>`<div class="demo-file">
     <label><input type="checkbox" data-file="${file.id}" ${state.files.includes(file.id)?'checked':''} ${state.processing?'disabled':''}> <span><b>${esc(file.name)}</b><small>${esc(file.kind)} · ${esc(file.description)}</small></span></label>
     <button class="btn" data-preview="${file.id}">미리보기</button>
    </div>`).join('')}
    ${state.filePreview?filePreview(demo.files.find(file=>file.id===state.filePreview)):''}
   </div>
   <label class="field">${chart?'외래 진료 준비 요청':'연구자료 검토 요청'}<textarea class="control" id="${chart?'chart-prompt':'research-prompt'}" readonly>${esc(demo.prompt)}</textarea></label>
   <div class="policy-send-row">
    <span class="sub">선택한 시연 파일 ${state.files.length} / 2개</span>
    <button class="btn primary" data-action="send" ${state.files.length===2&&!state.processing?'':'disabled'}>${state.processing?'시연 처리 중…':sent?'다시 시연하기':'시연 요청 보내기'}</button>
   </div>
   ${state.processing?'<div class="mock-progress" role="status"><strong>가상 파일 처리 중</strong></div>':''}
   ${sent?demoAnswer(key):''}
  </section>
  <aside>
   <section class="panel">
    <div class="panel-title"><h2>어떤 상황인가요?</h2></div>
    <p class="scenario-story">${chart?'진료를 앞두고 변화가 큰 환자를 먼저 확인하려 합니다. 진료 기록과 검사표에는 검사 결과뿐 아니라 환자의 전화번호와 이메일도 들어 있습니다.':'연구 요청서에 담당자 이메일이 섞여 있습니다. 자료 검토에 필요 없는 이메일을 가려도 그룹별 건수와 빠진 측정값은 확인할 수 있습니다.'}</p>
    <dl class="product-roles"><dt>기세웨이</dt><dd>AI에 보낼 자료에서 불필요한 연락처를 가립니다.</dd><dt>AI 서비스</dt><dd>남은 업무 자료로 답변합니다. 여기서는 준비된 답변 예시를 사용합니다.</dd></dl>
   </section>
  </aside>
 </div>`;
}
function filePreview(file) {
 return `<div class="file-preview"><div class="panel-title"><div><b>${esc(file.name)}</b><p class="sub">${esc(file.kind)} · 시연용 축약 내용</p></div>${badge('가상 파일','gray')}</div><pre>${esc(file.preview)}</pre></div>`;
}

render = function(page) {
 if (page!=='chat' && page!=='research') return originalRender(page);
 const key = page==='chat' ? 'chart' : 'research';
 const files = demoCases[key].files;
 state.files = state.files.filter(id=>files.some(file=>file.id===id));
 if (!files.some(file=>file.id===state.filePreview)) state.filePreview = null;
 originalRender(page);
};
function chatPage() { return demoChatPage('chart'); }
function sendDemoRequest() {
 if (state.files.length!==2 || state.processing) return;
 const page = state.page;
 const sentField = page==='chat' ? 'chartSent' : 'researchSent';
 const setup = demoSetupSnapshot();
 const token = state.processToken = (state.processToken||0)+1;
 state.processing = true;
 state[sentField] = false;
 setGuideStepFor('send');
 render(page);
 setTimeout(()=>{
  if (state.processToken!==token) return;
  state.processing = false;
  state[sentField] = true;
  state.records[page==='chat'?'chart':'research'] = {completed:true,setup,simulatedAt:Date.now()};
  if (state.page===page && !completed('send')) render(page);
 },280);
}
function logsPage() {
 const result = state.records.policy || policyExample;
 const rows = [
  ['privacy','개인정보 검사','상담 메모',`${state.records.privacy?.findings.length ?? 3}건 탐지`],
  ['policy','민감정보 처리 정책 테스트','시연 요청',outcomeLabel(result)],
  ['chart',demoCases.chart.title,'가상 파일 2개','완료'],
  ['research',demoCases.research.title,'가상 파일 2개','완료']
 ];
 const guidedRecord = currentStep()?.page==='logs' ? scenarios[state.scenario].key : null;
 const guidedRow = rows.find(([id])=>id===guidedRecord && state.records[id]);
 const completedCount = rows.filter(([id])=>state.records[id]).length;
 return heading('로그','최근 요청의 시연 결과를 확인합니다.',`${badge('가상 결과')} <button class="btn" type="button" disabled title="시연 범위 외">⚙ 설정</button> <button class="btn" type="button" data-page="logs">↻ 새로고침</button>`)
  +`<div class="notice">이 브라우저에서 실행한 마지막 시연 결과를 표시합니다. ‘체험 전’ 항목의 버튼은 미리 준비된 예시만 엽니다. 새로고침하면 실행 기록이 초기화됩니다.</div>`
  +`<section class="panel replica-log-filters" aria-label="로그 필터 모양 예시">${['모델','사용자','그룹','프로바이더','상태'].map(label=>`<label><span>${label}</span><select class="control" disabled aria-label="${label} 필터 · 시연 범위 외"><option>전체 ${label}</option></select></label>`).join('')}<p class="sub">필터는 화면 형태를 보여주는 예시입니다.</p></section>`
  +`<section class="panel">
    <div class="log-list-heading"><div><h2>요청 기록</h2><p>시연 결과를 고르면 요청과 보호 결과를 함께 살펴볼 수 있어요.</p></div><span>이번 방문 ${completedCount}건 · 예시 ${rows.length-completedCount}건</span></div>
    ${guidedRow?`<div class="log-guide-intro"><span aria-hidden="true">↘</span><div><strong>방금 실행한 ${esc(guidedRow[1])} 기록을 찾아보세요</strong><p>강조된 행의 결과를 확인하고 로그를 열어보세요.</p></div></div>`:''}
    <div class="table-wrap"><table class="table log-table">
     <thead><tr><th>시간</th><th>상태</th><th>모델</th><th>요청</th><th>처리 과정</th><th>기록 구분</th><th></th></tr></thead>
     <tbody>${rows.map(([id,title,input,status])=>`<tr data-log-row="${esc(id)}" class="${guidedRow && guidedRecord===id?'log-row-current':''}">
      <td data-label="시연 시각">${esc(demoTime(state.records[id]?.simulatedAt))}</td>
      <td data-label="결과">${state.records[id]?badge(status,status==='전송 차단'?'red':'green'):badge('체험 전','gray')}</td>
      <td data-label="시연 모델">${esc(state.records[id] ? state.records[id].setup?.model || '연결 전' : '—')}</td>
      <td data-label="체험"><strong>${esc(title)}</strong><small class="replica-log-input">${esc(input)}</small>${guidedRow && guidedRecord===id?'<span class="log-current-label">이번 체험</span>':''}</td>
      <td data-label="처리 과정">${state.records[id]?'시연 결과':'예시'}</td>
      <td class="log-origin" data-label="기록 구분">${state.records[id]?'이번 방문에서 실행한 시연':'미리 준비된 예시 기록'}</td>
      <td>${logButton(id,false,state.records[id]?'로그 확인하기':'예시 기록 보기')}</td>
     </tr>`).join('')}</tbody>
    </table></div>
   </section>`;
}
detailPage = function() {
 const demo = demoCases[state.record];
 if (!demo) return originalDetailPage();
 const chart = state.record==='chart';
 return logDetail(demo.title,[
  ['입력','가상 파일 2개'],
  ['가린 정보',chart?'전화번호 1건 · 이메일 1건':'담당자 이메일 1건'],
  ['결과',chart?'진료 초안 예시':'측정값 누락 1건']
 ],`<div class="log-note"><h3>답변 예시</h3><pre class="code">${esc(demo.response)}</pre></div>`);
};
document.addEventListener('click',event=>{
 const preview = event.target.closest('[data-preview]');
 if (preview) {
  state.filePreview = state.filePreview===preview.dataset.preview ? null : preview.dataset.preview;
  render(state.page);
  return;
 }
 const send = event.target.closest('[data-action]');
 if (send?.dataset.action==='send') sendDemoRequest();
});
document.addEventListener('change',event=>{
 const {file} = event.target.dataset;
 if (!file || state.processing) return;
 state.files = event.target.checked ? [...new Set([...state.files,file])] : state.files.filter(id=>id!==file);
 state[state.page==='chat'?'chartSent':'researchSent'] = false;
 if (state.files.length===2 && completed('files')) return;
 if (state.files.length<2) setGuideStepFor('files');
 render(state.page);
 queueGuideFocus(true);
});
