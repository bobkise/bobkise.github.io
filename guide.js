/* 화면의 실제 조작과 시연 안내를 연결합니다. */
const scenarioSequence = ['setup','privacy','policy','chart','research'];
const GUIDE_VIDEO_VERSION = '20261117-codex-hq';
const GUIDE_VIDEOS = {
  setup: {title:'실제 설정 화면 미리보기', text:'영상에서는 코덱스 앱의 질문과 응답을 기세웨이 로그에서 확인합니다. 체험 화면에서는 시연용 채팅 예시를 살펴봅니다.'},
  privacy: {title:'실제 개인정보 검사 미리보기', text:'영상처럼 가상의 상담 메모를 검사한 뒤 같은 예문의 채팅 응답과 시연 로그를 확인합니다.'},
  policy: {title:'실제 정책 테스트 미리보기', text:'가상 인사 요청의 차단·허용을 비교합니다. 영상의 로그는 이전에 허용된 별도 요청의 기록입니다.'},
  chart: {title:'의료 활용 화면 미리보기', text:'가상 검사 수치의 개인정보를 검사하고 같은 자료의 응답과 실제 촬영한 로그를 확인합니다.'},
  research: {title:'연구 활용 화면 미리보기', text:'가상 연구 자료의 개인정보 검사, 같은 자료의 응답과 실제 촬영한 로그를 확인합니다.'}
};
const scenarios = [
  {
    key:'setup', category:'처음 설정', title:'모델을 등록하고 앱 연결 준비하기',
    desc:'모델·가상 키·보호 정책을 준비하고 연결 과정을 살펴봅니다.',
    brief:{
      role:'팀의 AI 사용 환경을 처음 설정하는 관리자입니다.',
      situation:'팀의 업무 앱에서 보낸 AI 요청이 기세웨이의 보호를 거치도록 연결을 준비합니다. 여기서 고른 시연 설정은 이후 체험에도 이어집니다. 이 시나리오를 다시 시작하면 이전 시연 설정과 기록이 초기화됩니다.',
      task:'시연 모델을 등록하고 가상 키와 정책팩을 준비한 뒤, 앱 연결에 필요한 설정을 살펴봅니다.',
      flow:['모델 등록','가상 키 발급','정책팩 설정','외부 앱 연결 준비']
    },
    steps:[
      {page:'setupmodels', action:'setup-register-model', title:'먼저 사용할 AI 모델을 정해요', text:'업무 앱이 어떤 AI를 사용할지 기세웨이에 알려주는 단계예요. 목록에서 모델을 골라 등록해 주세요.'},
      {page:'setupmodels', action:'setup-go-keys', title:'이제 접근 방법을 만들어요', text:'모델을 등록했어요. 아무 앱이나 무분별하게 쓰지 않도록 다음 단계에서 사용할 범위를 정한 가상 키를 만듭니다.'},
      {page:'setupkeys', action:'setup-new-key', title:'팀에서 쓸 가상 키 만들기', text:'가상 키는 업무 앱이 기세웨이를 통해 허용된 모델을 사용하도록 구분하는 열쇠예요. 먼저 키 만들기를 눌러 주세요.'},
      {page:'setupkeys', action:'setup-issue-key', title:'키에 연결할 모델 확인', text:'키 이름과 이 키로 사용할 모델을 확인해 주세요. 지금 발급하는 것은 실제 인증 정보가 아닌 시연용 키입니다.'},
      {page:'setupkeys', action:'setup-go-pack', title:'연결 전에 보호 기준도 정해요', text:'모델과 접근 방법이 준비됐어요. 이제 어떤 정보를 가리고 어떤 요청을 확인할지 정책팩을 설정합니다.'},
      {page:'setuppack', action:'setup-apply', title:'보호 규칙을 묶어 적용해요', text:'이 정책팩에는 개인정보 가림과 민감정보 승인 확인 예시가 들어 있어요. 적용하면 다음 체험에서 같은 규칙을 살펴볼 수 있습니다.'},
      {page:'setuppack', action:'setup-go-client', title:'업무 앱과 연결할 차례예요', text:'모델·키·보호 기준을 준비했어요. 업무 앱이 이 경로로 요청하도록 연결 설정을 열어 주세요.'},
      {page:'setupclient', action:'setup-save-chat', title:'앱이 사용할 모델과 키 선택', text:'앱이 어떤 모델에 어떤 키로 접근할지 정합니다. 목록에서 둘을 선택하고 저장해 주세요. 이 선택이 다음 체험에도 이어집니다.'},
      {page:'setupclient', title:'시연 설정 준비 완료', text:'선택한 시연 모델과 가상 키, 보호 정책을 확인했어요. 다음 체험에서 개인정보가 가려지는 모습을 살펴봅니다.'}
    ]
  },
  {
    key:'policy', category:'정책 테스트', title:'민감정보가 포함된 요청의 전송 판단',
    desc:'승인 상태를 바꿔 같은 요청의 차단·허용을 비교합니다.',
    brief:{
      role:'팀의 AI 사용 기준을 관리하는 보안 담당자입니다.',
      situation:'인사팀이 가상 직원의 이름과 정신건강 상담 이력을 외부 AI로 정리하려고 합니다. 민감정보 처리 승인은 아직 확인되지 않았습니다.',
      task:'처음 설정한 정책팩의 규칙으로 같은 요청의 차단·허용을 비교합니다. 설정을 건너뛰었다면 이 화면에서 예시 규칙을 선택합니다.',
      flow:['보호 규칙 확인','차단·허용 비교','결과 로그 확인']
    },
    steps:[
      {page:'test', action:'policy-select', title:'민감정보를 다룰 기준을 확인해요', text:'이 요청에는 이름과 상담 이력이 함께 있어요. 전송하기 전에 확인할 예시 보호 규칙을 선택해 주세요.'},
      {page:'test', action:'policy-run', title:'승인이 없을 때 먼저 시험해요', text:'민감정보는 필요한 확인 없이 보내지 않도록 하는 상황이에요. 승인 미확인 상태에서 시험을 실행해 보세요.'},
      {page:'test', action:'policy-compare', title:'왜 차단됐는지 살펴봐요', text:'승인 상태가 확인되지 않아 시연에서 전송을 막았어요. 같은 요청을 다른 상태로 바꿔 비교해 봅니다.'},
      {page:'test', action:'policy-rerun', title:'승인 상태를 바꿔 비교해요', text:'승인이 확인된 가상 상황으로 바꾸고 다시 시험해 보세요. 무엇이 달라져 결과가 바뀌었는지 볼 수 있어요.'},
      {page:'test', action:'go-logs', title:'판단한 이유를 기록에서 찾아봐요', text:'승인 상태와 그에 따른 판단을 나중에도 확인할 수 있어요. 처리 로그 목록으로 이동해 방금 실행한 시험을 찾아볼게요.'},
      {page:'logs', action:'open-policy', title:'방금 시험한 기록을 선택해요', text:'목록에서 정책 테스트의 결과와 기록 구분을 확인한 뒤 로그를 열어 보세요. 다른 항목은 준비된 예시일 수 있어요.'},
      {page:'detail', title:'정책 테스트 완료', text:'기세웨이는 개인정보 가림뿐 아니라 요청 자체의 전송도 판단합니다. 다음은 의료 분야의 별도 활용 사례입니다.'}
    ]
  },
  {
    key:'privacy', category:'개인정보 검사', title:'AI에 보내기 전, 개인정보를 찾아보기',
    desc:'상담 메모의 연락처를 가리고, 문의와 로그는 남깁니다.',
    brief:{
      role:'고객 문의에 답하는 상담 담당자입니다.',
      situation:'금융 피해 상담에 답하려는 메모에 고객 이름, 전화번호, 이메일이 함께 들어 있습니다.',
      task:'예문을 검사하고 문의 내용이 남는지, 어떤 개인정보가 가려졌는지 확인합니다.',
      flow:['상담 메모 검사','가림 전후 비교','전달 문장 예시','관리자 로그']
    },
    steps:[
      {page:'privacy', action:'privacy-run', title:'필요 없는 개인정보를 먼저 찾아요', text:'상담 안내에는 문의 내용이 필요하지만 고객 연락처까지 보낼 필요는 없어요. 검사를 눌러 섞여 있는 정보를 확인해 보세요.'},
      {page:'privacy', action:'privacy-preview', title:'문의는 남기고 연락처는 가려요', text:'업무 맥락을 유지하면서 불필요한 정보의 노출을 줄이기 위해서예요. AI에 전달될 문장 예시를 확인해 보세요.'},
      {page:'privacy', action:'go-logs', title:'관리자는 무엇을 확인할까요?', text:'가린 문장과 당시의 시연 설정이 기록에 남아요. 처리 로그 목록에서 방금 검사한 결과를 직접 찾아보세요.'},
      {page:'logs', action:'open-privacy', title:'방금 검사한 기록을 찾아요', text:'개인정보 검사 행에서 탐지 건수와 ‘이번 방문에서 실행한 시연’을 확인해 보세요. 로그를 열면 가려진 요청과 결과를 함께 볼 수 있어요.'},
      {page:'detail', title:'요청과 보호 결과를 함께 확인해요', text:'펼쳐진 기록에서 가려진 요청과 탐지 결과를 살펴보고, 이 체험에 선택한 시연 설정도 확인해 보세요.'}
    ]
  },
  {
    key:'chart', category:'의료 활용', title:'연락처를 가리고 진료 초안 확인하기',
    desc:'환자 연락처를 가려도 진료 기록과 검사 수치는 남습니다.',
    brief:{
      role:'외래 진료를 준비하는 의료진입니다.',
      situation:'진료 시작 10분 전입니다. 가상 진료 기록과 검사표에는 필요한 수치와 환자 연락처가 함께 들어 있습니다.',
      task:'파일 두 개를 골라 연락처는 가리고 검사 변화는 남긴 차팅 초안을 확인합니다.',
      flow:['시연 파일 선택','차팅 초안 확인','결과 로그 확인']
    },
    steps:[
      {page:'chat', action:'files', title:'진료 기록과 검사표', text:'두 파일의 검사 수치는 초안에 필요합니다. 미리보기에서 가상 환자 연락처도 함께 들어 있는 것을 볼 수 있습니다.'},
      {page:'chat', action:'send', title:'연락처가 포함된 요청', text:'예시 요청을 보내면 연락처를 가린 차팅 초안과 함께 검사 변화가 표시됩니다.'},
      {page:'chat', action:'go-logs', title:'진료 초안의 처리 기록 살펴보기', text:'환자 연락처는 가리고 검사 변화는 초안에 남겼어요. 처리 로그 목록에서 이 시연의 기록을 찾아볼게요.'},
      {page:'logs', action:'open-chart', title:'외래 차팅 기록을 선택해요', text:'목록에서 방금 실행한 외래 차팅 기록을 찾아 보호 결과와 답변 예시를 확인해 보세요.'},
      {page:'detail', title:'외래 차팅 시연 완료', text:'로그에는 첨부파일과 보호 결과가 요약됩니다. 다음에는 연구자료를 검토합니다.'}
    ]
  },
  {
    key:'research', category:'연구 활용', title:'연락처를 가리고 연구자료 검토하기',
    desc:'담당자 이메일을 가리고 자료 구성과 빠진 값을 확인합니다.',
    brief:{
      role:'보고 회의를 준비하는 연구 담당자입니다.',
      situation:'두 그룹을 비교하려는 요청서에 검토에 필요 없는 담당자 이메일이 들어 있습니다. 연락처를 제외해도 자료 구성과 빠진 값은 확인할 수 있습니다.',
      task:'두 파일을 골라 기세웨이의 연락처 가림과 AI의 검토 답변 예시를 구분해 확인합니다.',
      flow:['연구자료 선택','연락처 가림','검토 답변 예시','결과 로그 확인']
    },
    steps:[
      {page:'research', action:'files', title:'연락처가 섞인 연구 요청서', text:'요청서에 담당자 이메일이 들어 있습니다. 합성 자료의 그룹과 측정값은 검토에 필요한 내용입니다.'},
      {page:'research', action:'send', title:'연락처를 제외한 자료 검토', text:'기세웨이가 이메일을 가리는 예시와 AI가 자료를 정리하는 답변 예시를 함께 보여줍니다.'},
      {page:'research', action:'go-logs', title:'연구자료의 처리 기록 살펴보기', text:'이메일은 가리고 자료 구성과 빠진 값은 남겼어요. 목록에서 이 시연의 기록을 직접 찾아볼게요.'},
      {page:'logs', action:'open-research', title:'연구자료 기록을 선택해요', text:'목록에서 방금 실행한 연구자료 기록을 찾아 보호 결과와 준비된 답변을 살펴보세요.'},
      {page:'detail', title:'연구자료 검토 완료', text:'불필요한 연락처를 가려도 자료 검토를 이어갈 수 있습니다. 다른 시나리오도 다시 체험할 수 있습니다.'}
    ]
  }
].sort((a,b)=>scenarioSequence.indexOf(a.key)-scenarioSequence.indexOf(b.key));

function scenarioLabel(scenario) {
  const number = String(scenarios.indexOf(scenario)+1).padStart(2,'0');
  return `시나리오 ${number} · ${scenario.category}`;
}

const guideWorkspace = $('.workspace');
const scenarioBrief = $('#scenario-brief');
const guideVideo = $('#brief-video-player');
const guideVideoPlaceholder = $('#brief-video-placeholder');
const guideVideoStatus = $('#brief-video-status');
guideVideo.addEventListener?.('error', () => {
  guideVideo.classList.add('hidden');
  guideVideoPlaceholder.classList.remove('hidden');
  guideVideoStatus.textContent = '영상을 불러오지 못했습니다. 다시 열어 주세요.';
});

function loadScenarioVideo(scenario) {
  const video = GUIDE_VIDEOS[scenario.key];
  guideVideo.pause?.();
  guideVideo.src = `videos/${scenario.key}.mp4?v=${GUIDE_VIDEO_VERSION}`;
  guideVideo.poster = `videos/${scenario.key}.jpg?v=${GUIDE_VIDEO_VERSION}`;
  guideVideo.setAttribute?.('aria-label', `${scenario.category} 실제 기세웨이 화면을 편집한 영상`);
  $('#brief-video-title').textContent = video.title;
  $('#brief-video-description').textContent = video.text;
  guideVideoStatus.textContent = '안내 영상을 준비하고 있습니다.';
  guideVideoPlaceholder.classList.add('hidden');
  guideVideo.classList.remove('hidden');
  guideVideo.load?.();
}

function stopScenarioVideo() {
  guideVideo.pause?.();
  guideVideo.removeAttribute?.('src');
  guideVideo.load?.();
}
let pendingScenario = null;
let guideFocused = null;
let guideFrame = 0;
let guideNeedsScroll = false;
let guideCollapsed = false;

function showScenarioBrief(index) {
  const scenario = scenarios[index];
  if (!scenario) return;
  closeGuide();
  $('.shell').inert = true;
  pendingScenario = index;
  const {role, situation, task, flow} = scenario.brief;
  loadScenarioVideo(scenario);
  $('#brief-icon').innerHTML = scenarioIcon(scenario.key);
  $('#brief-label').textContent = scenarioLabel(scenario);
  $('#brief-title').textContent = scenario.title;
  $('#brief-lead').textContent = scenario.desc;
  $('#brief-role').textContent = role;
  $('#brief-situation').textContent = situation;
  $('#brief-task').textContent = task;
  $('#brief-flow').innerHTML = flow.map(item=>`<li>${esc(item)}</li>`).join('');
  landing.classList.add('hidden');
  scenarioBrief.classList.remove('hidden');
  scenarioBrief.scrollTop = 0;
  $('#brief-title').focus?.({preventScroll:true});
}

function closeScenarioOverlays() {
  stopScenarioVideo();
  pendingScenario = null;
  landing.classList.add('hidden');
  scenarioBrief.classList.add('hidden');
  $('.shell').inert = false;
}

function backToScenarioPicker() {
  openScenarioPicker(pendingScenario);
}

function beginScenario(index) {
  const scenario = scenarios[index];
  if (!scenario) return;
  setupDemo.awaitingPackNavigation = false;
  setupDemo.awaitingClientNavigation = false;
  state.awaitingLogNavigation = false;
  Object.assign(state,{scenario:index, step:0, processToken:(state.processToken||0)+1, processing:false});
  if (scenario.key === 'setup') resetDemoProgress();
  if (scenario.key === 'privacy') Object.assign(state,{privacyText:SAMPLE, scan:null, privacyPreview:false});
  if (scenario.key === 'policy') resetPolicy();
  if (scenario.key === 'chart' || scenario.key === 'research') {
    Object.assign(state,{files:[], filePreview:null, chartSent:false, researchSent:false});
  }
  guideCollapsed = false;
  closeScenarioOverlays();
  showStep();
  content.querySelector('h1')?.focus({preventScroll:true});
}

function closeGuide() {
  state.scenario = null;
  tour.classList.add('hidden');
  guideFocused?.classList.remove('guide-focus');
  guideFocused = null;
  cancelAnimationFrame(guideFrame);
  guideNeedsScroll = false;
  restoreGuideColumn();
}

function openScenarioPicker(previous = state.scenario) {
  stopScenarioVideo();
  closeGuide();
  pendingScenario = null;
  scenarioBrief.classList.add('hidden');
  $('.shell').inert = true;
  $('.sidebar').classList.remove('open');
  landing.classList.remove('hidden');
  const selection = previous === null ? '#landing-title' : `[data-scenario="${previous}"]`;
  $(selection)?.focus?.({preventScroll:true});
}

function showStep() {
  const step = currentStep();
  if (!step) return;
  const changedPage = state.page !== step.page;
  if (step.page === 'detail') state.record = scenarios[state.scenario].key;
  render(step.page);
  if (changedPage) window.scrollTo({top:0,behavior:'instant'});
  queueGuideFocus(true);
}

function onGuidePage(step) {
  return state.page === step.page && (step.page !== 'detail' || state.record === scenarios[state.scenario].key);
}

function completed(action) {
  const step = currentStep();
  if (!step || !onGuidePage(step) || step.action !== action) return false;
  state.step++;
  showStep();
  return true;
}

function openGuideLog(record) {
  const step = currentStep();
  if (!step || !onGuidePage(step) || record !== scenarios[state.scenario].key) return false;
  return completed('open-'+record);
}

const guideTargets = {
  'privacy-run':['[data-action="privacy-run"]','.privacy-actions-demo'],
  'privacy-preview':['[data-action="privacy-preview"]','.privacy-summary'],
  'open-privacy':['[data-log-row="privacy"] [data-record="privacy"]','.log-guide-intro'],
  'policy-select':['#pipa08','.selected-law'],
  'policy-run':['[data-action="policy-run"]','.policy-send-row'],
  'policy-compare':['[data-action="policy-compare"]','.demo-result-actions'],
  'open-policy':['[data-log-row="policy"] [data-record="policy"]','.log-guide-intro'],
  send:['[data-action="send"]','.policy-send-row'],
  'open-chart':['[data-log-row="chart"] [data-record="chart"]','.log-guide-intro'],
  'open-research':['[data-log-row="research"] [data-record="research"]','.log-guide-intro'],
  'setup-register-model':['[data-setup-action="register-model"]','.setup-actions'],
  'setup-go-keys':['[data-setup-action="go-keys"]','.setup-actions'],
  'setup-new-key':['[data-setup-action="new-key"]','.setup-actions'],
  'setup-issue-key':['[data-setup-action="issue-key"]','.setup-actions'],
  'setup-go-client':['[data-setup-action="go-client"]','.setup-actions'],
  'setup-save-chat':['[data-setup-action="save-chat"]','.setup-actions'],
  'setup-go-pack':['[data-setup-action="go-pack"]','.setup-actions'],
  'setup-apply':['[data-setup-action="apply"]','.setup-actions']
};

function guideTarget(step) {
  if (!onGuidePage(step)) return {};
  const action = step.action || '';
  let selectors = guideTargets[action];
  if (action === 'files') {
    const files = demoCases[step.page === 'chat' ? 'chart' : 'research'].files;
    const file = files.find(item=>!state.files.includes(item.id));
    if (!file) return {focus:$('.file-chooser'),inline:$('.file-chooser')};
    const control = $(`[data-file="${file.id}"]`);
    const row = control?.closest('.demo-file') || control;
    return {focus:row,inline:row};
  } else if (action === 'go-logs') {
    const inline = {privacy:'.privacy-transfer-actions .privacy-summary',test:'.demo-result-actions',chat:'.mock-answer-header',research:'.mock-answer-header'}[step.page];
    selectors = [state.awaitingLogNavigation?'#navigation [data-page="logs"]':'[data-action="go-logs"]',inline];
  } else if (action === 'policy-rerun') {
    selectors = policySelectionChanged() ? guideTargets['policy-run'] : ['#condition','.law-facts'];
  } else if (action === 'setup-go-pack' && setupDemo.awaitingPackNavigation) {
    selectors = ['#navigation [data-page="pack"]','.setup-actions'];
  } else if (action === 'setup-go-client' && setupDemo.awaitingClientNavigation) {
    selectors = ['#navigation [data-page="client"]','.setup-actions'];
  } else if (action==='setup-register-model' && !setupDemo.modelChoice) {
    selectors = ['#setup-model-choice','.setup-actions'];
  } else if (action==='setup-save-chat' && !setupDemo.clientKey) {
    selectors = [setupDemo.clientModel?'#setup-client-key':'#setup-client-model','.setup-actions'];
  } else if (!action) {
    const result = {detail:'.log-story',setupclient:'.setup-complete'}[step.page];
    selectors = [result,result];
  }
  if (!selectors) return {};
  const control = $(selectors[0]);
  const focus = control?.matches('input[type="checkbox"]')
    ? control.closest('.law-row') || control
    : control;
  const inline = $(selectors[1]);
  return {focus:focus||inline, inline};
}

function canContinueGuide(step) {
  switch (step.action) {
    case 'files': return state.files.length===2;
    case 'privacy-preview': return state.privacyPreview;
    case 'policy-select': return state.selected;
    case 'policy-rerun': return Boolean(state.policyResult && state.policyPrevious && !policySelectionChanged());
    case 'setup-register-model': return Boolean(setupDemo.model);
    case 'setup-new-key': return setupDemo.keyDrawer || Boolean(setupDemo.keyModel);
    case 'setup-issue-key': return Boolean(setupDemo.keyModel);
    case 'setup-apply': return setupDemo.policyApplied;
    case 'setup-save-chat': return Boolean(setupDemo.clientConnection);
    default: return false;
  }
}

function renderTour() {
  const step = currentStep();
  if (!step) return;
  const scenario = scenarios[state.scenario];
  const last = state.step === scenario.steps.length - 1;
  const following = last ? scenarios[state.scenario+1] : null;
  const correctPage = onGuidePage(step);
  if (!correctPage) {
    tour.classList.remove('hidden');
    tour.classList.add('is-paused');
    tour.innerHTML = `<div class="tour-top"><span>${esc(scenario.category)} 체험 일시 중지</span><button class="guide-close" data-action="tour-close" aria-label="안내 닫기">×</button></div><p>지금은 다른 화면을 보고 있습니다. 진행하던 ${state.step+1}단계로 돌아갈 수 있습니다.</p><div class="tour-foot"><button data-action="restart">다른 시나리오</button><button class="primary" data-action="tour-return">체험 이어가기 →</button></div>`;
    return;
  }
  tour.classList.remove('is-paused');
  let text = ['privacy-preview','go-logs'].includes(step.action) && step.page==='privacy' && state.scan?.findings.length===0
    ? '이 입력에서 시연 규칙에 해당하는 이름이나 연락처를 찾지 못했습니다. 로그에는 검사 결과가 남습니다.' : step.text;
  if (step.action==='privacy-run') {
    const setup = demoSetupSnapshot();
    const carried = [setup.model && `연결한 ${setup.model}`, setup.policy && `적용한 ${setup.policy} 정책팩`].filter(Boolean);
    if (carried.length) text = `${carried.join('과 ')}을 이어서 살펴봐요. 상담 내용은 남기고 불필요한 고객 연락처는 가리기 위해 검사해 보세요.`;
  }
  if (step.action==='policy-select' && setupDemo.policyApplied) text = '처음 설정한 정책팩에 포함된 민감정보 보호 규칙이에요. 이 요청에 시험할 규칙을 직접 선택해 주세요.';
  if (step.action==='go-logs' && state.awaitingLogNavigation) text = '왼쪽 메뉴에서 강조된 로그를 눌러 주세요. 목록에서 방금 실행한 체험의 기록을 찾아볼 수 있어요.';
  if (step.action==='setup-go-pack' && setupDemo.awaitingPackNavigation) text = '왼쪽 메뉴에서 강조된 정책팩을 눌러 주세요. 그곳에서 요청을 보호할 기준을 정할 수 있어요.';
  if (step.action==='setup-go-client' && setupDemo.awaitingClientNavigation) text = '왼쪽 메뉴에서 강조된 클라이언트 설정을 눌러 주세요. 그곳에서 업무 앱이 사용할 모델과 키를 선택할 수 있어요.';
  if (step.action==='setup-register-model' && setupDemo.model) text = '이미 등록한 모델이 있어요. 그대로 이어가거나 모델 화면의 설정 다시 시작을 눌러 처음부터 바꿀 수 있습니다.';
  if (step.action==='setup-new-key' && setupDemo.keyModel) text = '앞에서 발급한 시연 키가 남아 있어요. 같은 키를 사용해 다음 단계로 이어갑니다.';
  if (step.action==='setup-issue-key' && setupDemo.keyModel) text = '시연 키가 이미 준비돼 있어요. 다음 단계에서 보호 정책을 확인해 주세요.';
  if (step.action==='setup-apply' && setupDemo.packSelected && !setupDemo.policyApplied) text = '선택한 개인정보 보호 정책팩을 시연에 적용해 주세요. 다음 체험에서 이 보호 기준을 살펴봅니다.';
  if (step.action==='setup-apply' && setupDemo.policyApplied) text = '처음 적용한 정책팩이 유지되고 있어요. 같은 보호 기준으로 계속 진행할 수 있습니다.';
  if (step.action==='setup-save-chat' && setupDemo.clientConnection) text = '저장한 모델과 가상 키가 유지되고 있어요. 이 연결을 그대로 사용해 다음 단계로 가세요.';
  const next = last ? '다른 시나리오 둘러보기' : step.next || '다음 단계';
  tour.classList.remove('hidden');
  tour.classList.toggle('is-collapsed',guideCollapsed);
  tour.innerHTML = `
    <div class="tour-top">
      <span>${esc(scenarioLabel(scenario))} <b>${state.step+1} / ${scenario.steps.length}</b></span>
      <div class="tour-controls">
        <button class="guide-toggle" data-guide-toggle aria-controls="guide-body" aria-expanded="${!guideCollapsed}">${guideCollapsed?'펼치기':'접기'}</button>
        <button class="guide-close" data-action="tour-close" aria-label="안내 닫기">×</button>
      </div>
    </div>
    <div class="guide-progress" aria-hidden="true"><span style="width:${((state.step+1)/scenario.steps.length)*100}%"></span></div>
    ${guideCollapsed?`<div class="guide-compact-title">${esc(step.title)}</div>`:''}
    <div class="guide-body" id="guide-body" ${guideCollapsed?'hidden':''}>
      <h3>${esc(step.title)}</h3>
      <p>${esc(text)}</p>
      <div class="tour-foot">
        <button data-action="${last?'restart':'tour-prev'}">${last?following?'다른 시나리오 둘러보기':'시나리오 선택':state.step?'← 이전 단계':'시나리오 선택'}</button>
        ${!correctPage?'<button class="primary" data-action="tour-return">체험으로 돌아가기 →</button>':!step.action||canContinueGuide(step)?`<button class="primary" data-action="tour-next">${esc(following?'다음 · '+following.category:next)} →</button>`:''}
      </div>
    </div>`;
}

function restoreGuideColumn() {
  if (tour.parentElement && tour.parentElement !== guideWorkspace) guideWorkspace.append(tour);
}

const renderDemoPage = render;
render = function(page) {
  restoreGuideColumn();
  renderDemoPage(page);
  if (currentStep()) {
    const scenario = scenarios[state.scenario];
    if (!onGuidePage(currentStep()) && state.step===scenario.steps.length-1 && !currentStep().action) {
      closeGuide();
      return;
    }
    renderTour();
    queueGuideFocus(false);
  }
};

function queueGuideFocus(scroll) {
  if (!currentStep()) return;
  guideNeedsScroll ||= scroll;
  cancelAnimationFrame(guideFrame);
  guideFrame = requestAnimationFrame(()=>{
    const bringIntoView = guideNeedsScroll;
    guideNeedsScroll = false;
    placeGuide(bringIntoView);
  });
}

function placeGuide(scroll) {
  const step = currentStep();
  if (!step || tour.classList.contains('hidden')) return;
  const {focus, inline} = guideTarget(step);
  if (guideFocused !== focus) {
    guideFocused?.classList.remove('guide-focus');
    guideFocused = focus;
    guideFocused?.classList.add('guide-focus');
  }
  if (inline) {
    if (inline.nextElementSibling !== tour) inline.after(tour);
  } else if (content.firstElementChild !== tour) {
    content.prepend(tour);
  }
  if (!scroll || !focus || (step.action==='setup-go-pack' && setupDemo.awaitingPackNavigation) || (step.action==='setup-go-client' && setupDemo.awaitingClientNavigation) || (step.action==='go-logs' && state.awaitingLogNavigation)) return;
  const target = focus.getBoundingClientRect();
  const card = step.page==='detail' ? target : tour.getBoundingClientRect();
  const header = $('.topbar').getBoundingClientRect().bottom + 12;
  const bottom = window.innerHeight - 12;
  let top = Math.min(target.top, card.top);
  let end = Math.max(Math.min(target.bottom, target.top + 120), card.bottom);
  if (end - top > bottom - header) {
    top = target.top;
    end = Math.min(target.bottom, target.top + 120);
  }
  if (top < header) window.scrollBy({top:top-header,behavior:'instant'});
  else if (end > bottom) window.scrollBy({top:end-bottom,behavior:'instant'});
}

document.addEventListener('click',event=>{
  if (!event.target.closest('[data-guide-toggle]')) return;
  guideCollapsed = !guideCollapsed;
  renderTour();
  tour.querySelector('[data-guide-toggle]')?.focus({preventScroll:true});
  queueGuideFocus(false);
});
$('#brief-start').onclick = ()=>beginScenario(pendingScenario);
$('#brief-back').onclick = backToScenarioPicker;
$('#scenario-list').innerHTML = scenarios.map((scenario,index)=>`
  ${index===0?'<h3 class="scenario-group-title">추천 체험 · 처음 설정부터 보호 확인까지</h3>':index===3?'<h3 class="scenario-group-title">다른 활용 사례 · 의료와 연구</h3>':''}
  <button class="scenario" data-scenario="${index}">
    <span class="scenario-icon">${scenarioIcon(scenario.key)}</span>
    <span><span class="scenario-label">${esc(scenarioLabel(scenario))}</span><h3>${esc(scenario.title)}</h3><p>${esc(scenario.desc)}</p></span>
    <span class="scenario-arrow" aria-hidden="true">↗</span>
  </button>`).join('');

const linkedScenario = new URLSearchParams(window.location.search).get('scenario');
const linkedIndex = scenarios.findIndex(scenario=>scenario.key===linkedScenario);
if (linkedIndex >= 0) {
  render('home');
  showScenarioBrief(linkedIndex);
} else {
  render('home');
  openScenarioPicker();
}
