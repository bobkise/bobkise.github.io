/* 모든 설정과 응답은 이 브라우저에서만 체험하는 예시입니다. */
const setupDemo = {};
const sampleModels = {
  'gpt-example':'GPT · 시연',
  'claude-example':'Claude · 시연',
  'deepseek-example':'DeepSeek · 시연'
};
const sampleProviders = {'gpt-example':'OpenAI','claude-example':'Anthropic','deepseek-example':'DeepSeek'};
const defaultDemoModel = 'gpt-example';
const registerableModels = ['claude-example','deepseek-example'];
const sampleKeys = {shared:'공용 시연 키',team:'팀 시연 키'};
const demoPolicyPack = {
  name:'개인정보 보호 · 시연',
  rules:{maskPersonalInfo:true, requireSensitiveApproval:true}
};
const setupPages = {
  models: ['setupmodels','모델'],
  keys: ['setupkeys','가상 API 키'],
  pack: ['setuppack','정책팩'],
  client: ['setupclient','외부 앱 연결'],
  playground: ['setupclient','채팅 테스트']
};

function resetSetupDemo() {
  Object.assign(setupDemo,{
    model:'', modelChoice:'', keyDrawer:false, keyModel:'', policyApplied:false, awaitingPackNavigation:false, awaitingClientNavigation:false,
    clientModel:'', clientKey:'', clientMode:'codex', clientConnection:null, testSelection:null
  });
}
function resetDemoProgress() {
  resetSetupDemo();
  resetPolicy();
  Object.assign(state,{
    privacyText:'', scan:null, privacyPreview:false,
    files:[], filePreview:null, chartSent:false, researchSent:false,
    record:'privacy', records:{}, awaitingLogNavigation:false, processing:false, processToken:(state.processToken||0)+1
  });
}
resetSetupDemo();

// 현재 연결 설정을 복사해 각 체험의 결과에도 남깁니다.
function demoSetupSnapshot() {
  const connection = setupDemo.testSelection || setupDemo.clientConnection;
  return {
    registeredModel: sampleModels[setupDemo.model] || null,
    model: connection ? sampleModels[connection.model] : null,
    key: connection ? sampleKeys[connection.key] : null,
    policy: setupDemo.policyApplied ? demoPolicyPack.name : null
  };
}

function demoPrivacyRules() {
  return setupDemo.policyApplied ? demoPolicyPack.rules : {maskPersonalInfo:true};
}

function demoSetupPanel(kind) {
  const setup = demoSetupSnapshot();
  const policyText = setup.policy
    ? kind==='policy' ? '처음 적용한 정책팩에 포함된 민감정보 보호 규칙을 직접 선택해 시험할 수 있습니다.' : '처음 적용한 정책팩의 개인정보 가림 규칙으로 살펴봅니다.'
    : '아직 정책팩을 적용하지 않아 이 화면에서는 준비된 예시 규칙으로 체험합니다.';
  const connectionText = setup.model
    ? (setupDemo.clientConnection?'외부 앱에 저장한 모델과 가상 키를 이어서 보여줍니다.':'채팅 시험에서 선택한 시연 모델과 가상 키를 보여줍니다.')
    : setup.registeredModel ? `등록한 ${setup.registeredModel}은 아직 외부 앱에 연결하지 않았습니다.` : '아직 연결한 모델과 가상 키가 없습니다.';
  return `<section class="demo-context" aria-label="이번 체험의 연결 설정">
    <div class="demo-context-head"><div><span>앞에서 설정한 내용</span><h2>이번 체험에 이어지는 연결</h2></div>${setup.model && setup.policy ? badge('설정 이어짐','green') : badge('일부 설정 전','gray')}</div>
    <dl class="demo-context-grid">
      <div><dt>연결 모델</dt><dd>${esc(setup.model || '연결 전')}</dd></div>
      <div><dt>가상 키</dt><dd>${esc(setup.key || '연결 전')}</dd></div>
      <div><dt>보호 정책</dt><dd>${esc(setup.policy || '설정 전 · 예시 규칙')}</dd></div>
    </dl>
    <p>${esc(connectionText)} ${esc(policyText)} 이 값은 시연용이며 실제 모델 호출이나 전송은 없습니다.</p>
    ${!setup.model || !setup.policy ? '<button class="btn" data-scenario="0">처음 설정하기 →</button>' : ''}
  </section>`;
}

function demoSetupLogRows(setup) {
  return [
    ['연결 모델',setup.model || '연결 전'],
    ['가상 키',setup.key || '연결 전'],
    ['보호 정책',setup.policy || '설정 전 · 예시 규칙']
  ];
}

function setupButton(action,label,{primary=true,disabled=false}={}) {
  return `<button type="button" class="btn${primary?' primary':''}" data-setup-action="${action}"${disabled?' disabled':''}>${label}</button>`;
}

function clientModels() {
  return setupDemo.model ? [defaultDemoModel,setupDemo.model] : [defaultDemoModel];
}

function keysForModel(model) {
  if (!clientModels().includes(model)) return [];
  return setupDemo.keyModel===model ? ['shared','team'] : ['shared'];
}

function setupOptions(ids,labels,selected,placeholder) {
  return `<option value="" disabled${selected?'':' selected'}>${esc(placeholder)}</option>`
    +ids.map(id=>`<option value="${esc(id)}"${id===selected?' selected':''}>${esc(labels[id])}</option>`).join('');
}

function setupModelPage() {
  const {model,modelChoice} = setupDemo;
  return heading('모델','기세웨이를 통해 사용할 AI 모델을 정합니다. 요청에 보호 정책을 적용하기 위한 연결 설정입니다.',badge('가상 설정'))
    +`<section class="panel setup-config-panel">
      <div class="panel-title"><div><h2>모델 등록</h2><p class="sub">${model?'설정을 다시 시작하면 이전 시연 설정과 기록이 초기화됩니다.':'등록한 모델로 팀 시연 키를 발급할 수 있습니다.'}</p></div></div>
      <div class="setup-model-list" aria-label="시연 모델 목록">
        <div class="setup-model-row"><div><strong>${esc(sampleModels[defaultDemoModel])}</strong><small>시연에 미리 준비된 모델</small></div>${badge('기본 예시')}</div>
        ${model?`<div class="setup-model-row"><div><strong>${esc(sampleModels[model])}</strong><small>이번 체험에서 등록한 모델</small></div>${badge('등록 완료','green')}</div>`:''}
      </div>
      ${model?'':`<div class="setup-fields">
        <label class="field" for="setup-model-choice">등록할 모델
          <select class="control" id="setup-model-choice">${setupOptions(registerableModels,sampleModels,modelChoice,'시연 모델 선택')}</select>
        </label>
      </div>`}
      <div class="setup-actions">${model?setupButton('reset-setup','설정 다시 시작',{primary:false})+badge('등록 완료','green')+setupButton('go-keys','가상 키 발급으로 →')
      :setupButton('register-model','시연 모델 등록',{disabled:!modelChoice})}</div>
    </section>`;
}

function demoKeyPage() {
  const model = sampleModels[setupDemo.keyModel || setupDemo.model || defaultDemoModel];
  return heading('가상 API 키','업무 앱이 기세웨이에 요청할 때 쓰는 접근용 키입니다. 사용할 모델의 범위를 정할 수 있습니다.',badge('가상 설정'))
    +`<section class="panel">
      <div class="panel-title"><div><h2>가상 키</h2><p class="sub">이 키로 사용할 모델을 확인할 수 있습니다.</p></div></div>
      ${setupDemo.keyModel?`<div class="setup-key-card">
        <div><strong>${sampleKeys.team}</strong><small>사용 모델 · ${esc(model)}</small></div>${badge('발급 완료','green')}
      </div><div class="setup-actions">${setupDemo.awaitingPackNavigation
        ? '<p class="setup-nav-hint" role="status">왼쪽 메뉴에서 <strong>정책팩</strong>을 눌러 주세요.</p>'
        : setupButton('go-pack','정책팩 설정으로 →')}</div>`
      :setupDemo.keyDrawer?`<div class="setup-summary">
        <div><span>키 이름</span><strong>${sampleKeys.team}</strong></div><div><span>사용 모델</span><strong>${esc(model)}</strong></div>
      </div><div class="setup-actions">${setupButton('cancel-key','취소',{primary:false})}${setupButton('issue-key','시연 키 발급')}</div>`
      :`<div class="setup-actions">${setupButton('new-key','가상 키 만들기')}</div>`}
    </section>`;
}

function demoPackPage() {
  const applied = setupDemo.policyApplied;
  return heading('정책팩 · 보호 규칙 묶음','외부 앱의 AI 요청에 적용할 보호 정책을 한 묶음으로 선택합니다.',badge('가상 설정'))
    +`<section class="panel">
      <div class="panel-title"><div><h2>시연용 정책팩</h2><p class="sub">팀에서 적용할 보호 정책을 하나의 묶음으로 고르는 화면입니다.</p></div></div>
      <div class="setup-key-card">
        <div><strong>개인정보 보호 · 시연</strong><small>이름·연락처 가림과 민감정보 처리 승인 확인을 함께 연습합니다. 적용하면 다음 개인정보 검사와 정책 테스트에 이어집니다.</small></div>
        ${applied?badge('적용 완료','green'):''}
      </div>
      <div class="setup-actions">${applied
        ? setupDemo.awaitingClientNavigation
          ? '<p class="setup-nav-hint" role="status">왼쪽 메뉴에서 <strong>외부 앱 연결</strong>을 눌러 주세요.</p>'
          : setupButton('go-client','외부 앱 연결로 →')
        : setupButton('apply','시연 정책팩 적용')}</div>
    </section>`;
}

function demoClientPage() {
  const {clientModel,clientKey,clientMode,clientConnection} = setupDemo;
  const keys = keysForModel(clientModel);
  return heading('외부 앱 연결','업무 앱 → 기세웨이의 보호 → AI 모델로 이어지는 연결을 설정합니다. 실제 연결이나 전송은 없습니다.',badge('가상 설정'))
    +`<section class="panel setup-config-panel">
      <div class="panel-title"><div><h2>연결 정보</h2><p class="sub">실제 제품에서 사용할 연결 정보를 확인하는 화면의 예시입니다.</p></div></div>
      <div class="setup-fields setup-client-fields">
        <label class="field" for="setup-gateway-example">게이트웨이 기본 URL
          <input class="control" id="setup-gateway-example" value="시연용 주소 · 실제 연결 없음" readonly>
        </label>
        <label class="field" for="setup-client-model">모델
          <select class="control" id="setup-client-model">${setupOptions(clientModels(),sampleModels,clientModel,'모델 선택')}</select>
        </label>
        <label class="field" for="setup-client-key">가상 키
          <select class="control" id="setup-client-key"${keys.length?'':' disabled'} aria-describedby="setup-key-help">${setupOptions(keys,sampleKeys,clientKey,keys.length?'가상 키 선택':'먼저 모델을 선택하세요')}</select>
        </label>
      </div>
      <p class="sub" id="setup-key-help">선택한 모델에 사용할 수 있는 시연 키가 표시됩니다.</p>
      <div class="setup-client-method">
        <label class="field" for="setup-client-mode">클라이언트 연동 방식
          <select class="control" id="setup-client-mode"><option value="codex" ${clientMode==='codex'?'selected':''}>Codex CLI · 시연</option><option value="chat" ${clientMode==='chat'?'selected':''}>외부 채팅 앱 · 시연</option></select>
        </label>
        <p class="sub">실제 사용에는 운영자가 제공한 연결 주소와 발급된 인증 정보가 필요합니다. 이 화면에서는 실제 값을 생성하거나 표시하지 않습니다.</p>
      </div>
      <div class="setup-actions">${clientConnection?badge('시연 설정 저장됨','green')
      :setupButton('save-chat','시연 연결 저장',{disabled:!keys.includes(clientKey)})}</div>
      ${clientConnection?`<div class="setup-complete" aria-live="polite">
        <div class="setup-complete-heading"><div><span>가상의 연결 준비</span><h3>시연 설정을 확인해요</h3></div>${badge('시연용','green')}</div>
        <p>업무 앱이 보낸 요청을 기세웨이가 보호한 뒤 선택한 AI 모델로 이어가는 설정 예시입니다.</p>
        <ol class="setup-route" aria-label="시연 연결 구성"><li><b>업무 앱</b><small>요청을 보내는 곳</small></li><li><b>기세웨이</b><small>보호 기준 확인</small></li><li><b>시연 모델</b><small>선택한 AI</small></li></ol>
        <dl class="setup-complete-grid">
          <div><dt>사용할 모델</dt><dd>${esc(sampleModels[clientConnection.model])}</dd></div>
          <div><dt>가상 키</dt><dd>${esc(sampleKeys[clientConnection.key])}</dd></div>
          <div><dt>보호 정책</dt><dd>${esc(setupDemo.policyApplied?demoPolicyPack.name:'설정 전 · 예시 규칙')}</dd></div>
        </dl>
        <p class="setup-complete-next">실제 연결이나 모델 호출은 없습니다. 다음 개인정보 검사에서 이 시연 설정과 보호 결과를 함께 확인합니다.</p>
      </div>`:''}
    </section>`;
}

const renderBeforeSetup = render;
const setupViews = {
  setupmodels: setupModelPage,
  setupkeys: demoKeyPage,
  setuppack: demoPackPage,
  setupclient: demoClientPage
};
render = function(page) {
  const setup = Object.values(setupPages).find(([route])=>route===page) || setupPages[page];
  if (!setup) return renderBeforeSetup(page);
  const [route,title] = setup;
  state.page = route;
  drawNav();
  $('#eyebrow').textContent = route==='setupclient' && setupDemo.testing?'채팅 테스트':title;
  $('.sidebar').classList.remove('open');
  content.innerHTML = setupViews[route]();
  if (route==='setupkeys' && setupDemo.awaitingPackNavigation) {
    const menu = $('#navigation [data-page="pack"]');
    menu?.classList.add('nav-cue');
    menu?.setAttribute?.('aria-label','정책팩으로 이동');
    $('.sidebar').classList.add('open');
  }
  if (route==='setuppack' && setupDemo.awaitingClientNavigation) {
    const menu = $('#navigation [data-page="client"]');
    menu?.classList.add('nav-cue');
    menu?.setAttribute?.('aria-label','클라이언트 설정으로 이동');
    $('.sidebar').classList.add('open');
  }
};

const setupActions = {
  'register-model': ()=>{
    if (setupDemo.model || !registerableModels.includes(setupDemo.modelChoice)) return false;
    setupDemo.model = setupDemo.modelChoice;
    setupDemo.keyModel = '';
    setupDemo.keyDrawer = false;
    if (setupDemo.clientKey==='team') {
      setupDemo.clientKey = '';
      clearSavedConnection();
    }
  },
  'new-key': ()=>{ setupDemo.keyDrawer = true; },
  'cancel-key': ()=>{
    setupDemo.keyDrawer = false;
    setGuideStepFor('setup-new-key');
  },
  'issue-key': ()=>{
    if (!setupDemo.keyDrawer) return false;
    setupDemo.keyModel = setupDemo.model || defaultDemoModel;
    setupDemo.keyDrawer = false;
  },
  apply: ()=>{ setupDemo.policyApplied = true; resetPolicy(); },
  'save-chat': ()=>{
    const {clientModel,clientKey} = setupDemo;
    if (!keysForModel(clientModel).includes(clientKey)) return false;
    setupDemo.clientConnection = {model:clientModel,key:clientKey};
  }
};
const setupDestinations = {'go-keys':'setupkeys','go-pack':'setuppack','go-client':'setupclient'};

document.addEventListener('click',event=>{
  const button = event.target.closest('[data-setup-action]');
  if (!button) return;
  const action = button.dataset.setupAction;
  if (action === 'reset-setup') {
    resetDemoProgress();
    if (currentStep() && scenarios[state.scenario].key === 'setup') {
      state.step = 0;
      showStep();
    } else render('setupmodels');
    return;
  }
  if (action === 'go-pack' && state.page === 'setupkeys') {
    setupDemo.awaitingPackNavigation = true;
    render('setupkeys');
    $('#navigation [data-page="pack"]')?.focus?.({preventScroll:true});
    queueGuideFocus(false);
    return;
  }
  if (action === 'go-client' && state.page === 'setuppack') {
    setupDemo.awaitingClientNavigation = true;
    render('setuppack');
    const menu = $('#navigation [data-page="client"]');
    menu?.scrollIntoView?.({block:'nearest',inline:'nearest'});
    menu?.focus?.({preventScroll:true});
    queueGuideFocus(false);
    return;
  }
  if (setupActions[action]?.()===false) return;
  if (completed('setup-'+action)) return;
  const destination = setupDestinations[action];
  if (destination) window.scrollTo({top:0,behavior:'instant'});
  render(destination || state.page);
});

function clearSavedConnection() {
  setupDemo.clientConnection = null;
}

document.addEventListener('change',event=>{
  const {id,value} = event.target;
  if (id==='setup-model-choice') {
    setupDemo.modelChoice = registerableModels.includes(value) ? value : '';
    const registerButton = $('[data-setup-action="register-model"]');
    if (registerButton) registerButton.disabled = !setupDemo.modelChoice;
    const provider = $('#setup-provider-name');
    if (provider) provider.value = sampleProviders[setupDemo.modelChoice] || '';
    queueGuideFocus(false);
    return;
  }
  if (id==='setup-client-model') {
    setupDemo.clientModel = clientModels().includes(value) ? value : '';
    if (!keysForModel(setupDemo.clientModel).includes(setupDemo.clientKey)) setupDemo.clientKey = '';
  } else if (id==='setup-client-key') {
    setupDemo.clientKey = keysForModel(setupDemo.clientModel).includes(value) ? value : '';
  } else if (id==='setup-client-mode') {
    setupDemo.clientMode = ['codex','chat'].includes(value) ? value : 'codex';
  } else return;

  clearSavedConnection();
  setGuideStepFor('setup-save-chat');
  render('setupclient');
  $('#'+id)?.focus?.({preventScroll:true});
});
