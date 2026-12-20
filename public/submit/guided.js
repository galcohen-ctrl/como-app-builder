'use strict';
const $=id=>document.getElementById(id);
const drawer=$('drawer'),work=$('work'),large=$('large'),design=document.querySelector('.design');
const canvas=document.querySelector('.canvas'),resources=$('resources'),scroller=drawer.querySelector('.submission-scroll');
const icon=id=>`<svg aria-hidden="true"><use href="#${id}"/></svg>`;
const mark=(id,kind='done')=>`<span class="mark ${kind}">${icon(id)}</span>`;
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const compact=matchMedia('(max-width:690px)');
const exampleEmail='hello@velvet.example';
const launchParams=new URLSearchParams(location.search);
const fromBuilder=launchParams.get('from')==='review';
const builderName=fromBuilder?launchParams.get('app')?.trim():'';
let builderDesign;
const progressKey=`guided:v1:${builderName?'review:'+builderName:'sample'}`;
const demoMode=launchParams.has('variant')||launchParams.has('view');
const initialDesign={branding:'Velvet Bistro',home:'Welcome back!',rewards:'Your rewards',locations:'Velvet Bistro across Dubai',menu:'Curated by your head chef',more:'Everything else',about:'A neighborhood table for good food and good company.',contact:'',account:true};
const fields={branding:'App name',home:'Greeting',rewards:'Rewards subtitle',locations:'Locations subtitle',menu:'Menu subtitle',more:'More subtitle',about:'About your business',contact:'Support email',account:'Show recent activity'};
let app,state,active='',index=0,editing='',launched=false;
function enlarge(i) {
  index = (i+screens.length)%screens.length;
  $('large-title').textContent = screens[index][1];
  if(!large.open) large.showModal();
  mount($('big-phone'),index);
}
$('preview').onclick=()=>enlarge(0);
$('back').onclick=()=>enlarge(index-1);
$('forward').onclick=()=>enlarge(index+1);
$('shrink').onclick=()=>large.close();
large.onclose=()=>$('big-phone').replaceChildren();
large.onclick=e=>{if(e.target===large)large.close()};


function mountGallery(){
  screens.forEach(([key,title],i)=>{
    const fig=document.createElement('figure');
    fig.id='screen-'+key;
    fig.innerHTML=`<figcaption><b>${esc(title)}</b></figcaption><div class="phone"></div>`;
    $('gallery').append(fig);
    mount(fig.querySelector('.phone'),i);
  });
}
function syncDesign(){
  document.querySelector('.business').textContent=app.branding;
  syncPhones();
  for(const [key,title] of screens){
    const missing=key==='contact'&&!app.contact;
    const heading=$('screen-'+key).querySelector('figcaption');
    heading.innerHTML=`<b>${esc(title)}</b>`+(missing?'':`<span class="status">${icon('check')}Ready</span>`)+
      `<button data-edit="${key}" class="${missing?'fix':''}" aria-label="${missing?'Add email for':'Edit'} ${esc(title)}">${missing?'Add email':'Edit'}</button>`;
  }
}
function stopEditing(){
  document.querySelector('.editor')?.remove();
  editing='';
}
function edit(key){
  if(launched)review();
  stopEditing();
  editing=key;
  const fig=$('screen-'+(key==='branding'?'home':key));
  const form=document.createElement('form');
  form.className='editor';
  const input=key==='account'?`<input type="checkbox" ${app.account?'checked':''}>`:
    `<input required type="${key==='contact'?'email':'text'}" maxlength="${key==='branding'?30:key==='about'?300:90}" value="${esc(app[key])}" ${key==='contact'?'placeholder="hello@yourbusiness.com"':''}>`;
  form.innerHTML=`<label>${fields[key]}${input}</label>`+
    (key==='contact'&&!app.contact?`<button type="button" class="text">Use ${exampleEmail}</button>`:'')+
    `<div class="between"><button type="button" class="secondary">Cancel</button><button class="primary">Save</button></div>`;
  fig.append(form);
  const field=form.querySelector('input');
  if(form.querySelector('.text'))form.querySelector('.text').onclick=()=>{field.value=exampleEmail;field.focus()};
  form.querySelector('.secondary').onclick=stopEditing;
  field.oninput=()=>field.setCustomValidity('');
  form.onsubmit=e=>{
    e.preventDefault();
    const value=key==='account'?field.checked:field.value.trim();
    if(value===''){field.setCustomValidity('Enter a value to continue.');field.reportValidity();return}
    if(value!==app[key]){
      if(!sentToComo()){
        if(key==='contact'&&state.listing.support===app.contact)state.listing.support=value;
        for(const copy of Object.values(state.listing.copy)){
          if(key==='branding'&&copy.name===app.branding)copy.name=value;
          if(key==='about'&&copy.business===app.about)copy.business=value;
        }
        state.confirmed=false;
      }
      app[key]=value;
    }
    stopEditing();syncDesign();rail();
    if(!state.started&&app.contact)setMoment('B');
    else saveProgress();
    fig.querySelector('button').focus({preventScroll:true});
  };
  fig.scrollIntoView({block:'start'});
  field.focus({preventScroll:true});
}
const names={overview:'How launch works',accounts:'Check my accounts',apple:'Apple',google:'Google Play',cloud:'Cloud & Firebase',access:'Como access check',listing:'Store page',plan:'Plan your launch',send:'Review & send'};
const launchStages=['Accounts & access',names.listing,names.plan,names.send];
const stores=['apple','google'];
const initialCheck=()=>stores.every(key=>state[key]==='new')&&!state.cloud;
const canReviseAnswers=()=>stores.every(key=>['existing','setup','unsure'].includes(state[key]));
const approved=key=>['approved','invited','done'].includes(state[key]);
const prerequisites=()=>stores.every(key=>approved(key)&&state[key]==='done')&&state.cloud;
const canList=()=>prerequisites()&&state.access&&!!app.contact;
const canPlan=()=>canList()&&state.confirmed;
const sentToComo=()=>!!state.receipt;
const canSend=()=>canPlan()&&state.countries.size>0&&state.planReady&&!sentToComo();
const pending=key=>['agency','waiting'].includes(state[key]);
function next(){
  if(state.firstStore&&!pending(state.firstStore)&&state[state.firstStore]!=='done')return state.firstStore;
  for(const key of stores)if(state[key]!=='done'&&!pending(key))return key;
  if(!state.cloud)return 'cloud';
  if(!prerequisites())return '';
  if(!state.access)return state.requested?'':'access';
  if(!app.contact)return 'contact';
  if(!state.confirmed)return 'listing';
  if(sentToComo())return '';
  return canSend()?'send':'plan';
}
function status(key){
  if(stores.includes(key)){
    if(key==='google'&&['setup','existing'].includes(state.google)&&playLabels[playPage()]){
      return ['todo',playLabels[playPage()]];
    }
    if(key==='apple'&&state.apple==='setup'&&appleLabels[applePage()])return ['todo',appleLabels[applePage()]];
    if(key==='apple'&&state.apple==='waiting'&&state.activating)return ['wait','Waiting for activation'];
    if(key==='apple'&&state.apple==='done'&&!state.access)return ['done','Details shared'];
    const labels={new:'Check your account',unsure:'Find your account',setup:'Finish setup',existing:'Check approval',waiting:`Waiting for ${key==='apple'?'Apple':'Google'}`,agency:'Waiting on website owner',approved:'Invite Como',invited:'Share Apple details',done:'Invitation sent'};
    return [state[key]==='done'?'done':pending(key)?'wait':'todo',state.access?'Access confirmed':labels[state[key]]];
  }
  if(key==='cloud')return state.cloud?['done',state.access?'Access confirmed':'Setup reported']:['todo',cloudPages[state.cloudPage].label];
  if(key==='access')return state.access?['done','Access confirmed']:state.requested?['wait','With your Como contact']:prerequisites()?['todo','Ask Como to check']:['lock','After setup and invitations'];
  if(key==='listing')return !canList()?['lock',!state.access?'After Como confirms access':'Add your support email first']:state.confirmed?['done','Confirmed']:['todo','Review your app details'];
  if(key==='plan'){
    if(!canPlan())return ['lock','After the store page'];
    return state.planReady?['done','Countries selected']:['todo','Choose countries'];
  }
  if(sentToComo())return ['wait','With your Como contact'];
  return canSend()?['todo','Ready for your Como contact']:['lock','After you plan your launch'];
}
function taskRow(key){
  let [kind,label]=status(key);
  if(kind==='todo'&&next()===key)kind='start';
  const symbol={lock:'lock',done:'check',start:'ready',todo:'circle',wait:'clock'}[kind];
  const disabled=kind==='lock'||(key==='plan'&&sentToComo());
  return `<button class="task" data-task="${key}" aria-controls="drawer" ${active===key?'aria-current="step"':''} ${disabled?'disabled':''}>
    ${mark(symbol,kind)}<span><b>${esc(names[key])}</b><small>${label}</small></span>${disabled?'':icon('next')}</button>`;
}
function rail(){
  canvas.inert=launched;
  const sent=sentToComo();
  $('back-design').hidden=!launched||sent;
  $('open-status').hidden=!sent;
  $('open-status').disabled=launched&&active==='send';
  $('open-status').classList.toggle('needs-action',!!state.actionAt);
  $('open-status').querySelector('use').setAttribute('href',state.actionAt?'#warn':'#clock');
  $('launch-label').textContent=launchProgress().label;
  $('launch').hidden=sent;
  $('summary').innerHTML=sent?`<span>App screens</span>${icon('next')}`:
    (app.contact?mark('check'):mark('warn','need'))+`<span>Setup${launched?`<small>${app.contact?'Design reviewed':'Contact us needs an email'}</small>`:''}</span>`+icon('next');
  $('pages').innerHTML=[['branding','Branding'],...screens].map(([key,name])=>{
    const missing=key==='contact'&&!app.contact;
    return `<button class="step" data-edit="${key}">${missing?mark('warn','need'):mark('check')}${esc(name)}${missing?'<span class="fix">Add email</span>':''}</button>`;
  }).join('');
  const action=$('next-action');
  action.hidden=launched||sent;
  const title=s=>`<h1>${mark('star','current')}${s}</h1>`;
  if(sent){
    $('launch').replaceChildren();
    action.replaceChildren();
  }else if(!launched){
    $('launch').innerHTML=title('Review your app')+`<p class="rail-copy">Try the screens as a Member. ${app.contact?'You can still make changes after you start submission.':'Contact us needs a support email. You can add it now or come back later.'}</p>`;
    action.innerHTML=`<button class="primary" id="start">${state.started?'Continue submission':'Prepare for the stores'}${icon('arrow')}</button>`;
    $('start').onclick=()=>prepare(state.started?resumeTask(true):'overview');
  }else if(['listing','plan','send'].includes(active)){
    $('launch').innerHTML=title('Review &amp; submit')+
      `<button class="task" data-task="access">${mark('check')}<span>Accounts &amp; access</span>${icon('next')}</button>`+
      taskRow('listing')+taskRow('plan')+taskRow('send');
    action.replaceChildren();
  }else if(active==='accounts'||(active==='overview'&&initialCheck())){
    $('launch').innerHTML=title('Review &amp; submit')+
      `<ol class="stage-map">${launchStages.map((label,i)=>`<li ${active==='accounts'&&!i?'aria-current="step"':''}><span>${i+1}</span>${esc(label)}</li>`).join('')}</ol>`;
    action.replaceChildren();
  }else{
    $('launch').innerHTML=title('Review &amp; submit')+
      `<button class="task" data-task="overview" aria-controls="drawer" ${active==='overview'?'aria-current="step"':''}>${mark('play','start')}How launch works</button>`+
      ['apple','google','cloud','access','listing','plan','send'].map(taskRow).join('');
    action.replaceChildren();
  }
  $('simulate').hidden=sent?active==='listing':!(launched&&prerequisites()&&state.requested&&!state.access);
  $('simulate').textContent=sent?'Operations':'Demo: Como confirms access';
  $('demo-note').hidden=!$('simulate').hidden;
}
document.querySelector('main').addEventListener('click',e=>{
  const button=e.target.closest('button');
  if(!button)return;
  if(button.dataset.edit)edit(button.dataset.edit);
  const key=button.dataset.task;
  if(key&&key!==active)showTask(key);
});
function resumeTask(fromReview=false){
  const last=state.lastTask;
  if(fromReview&&last==='listing'&&canList())return 'listing';
  if(fromReview&&(stores.includes(last)||last==='cloud'))return last;
  if(initialCheck()||last==='accounts')return 'accounts';
  if(last&&last!=='overview'&&status(last)[0]==='todo')return last;
  const recommended=next();
  if(recommended==='contact')return 'access';
  return recommended||stores.find(pending)||(state.access?'send':'access');
}
function review(){
  endReviewEdit();
  if(active)state.lastTask=active;
  stopMedia();
  $('help').hidePopover();
  launched=false;active='';
  drawer.inert=true;
  drawer.classList.remove('open');
  design.open=!compact.matches;
  rail();
  document.querySelector('.steps').scrollTop=0;
  if(sentToComo())state.hasReturned=true;
  setMoment(sentToComo()?'return':app.contact?'B':'A');
  if(state.started)$(sentToComo()?'open-status':'start').focus({preventScroll:true});
}
function prepare(key){
  stopEditing();
  launched=state.started=true;
  design.open=false;
  document.querySelector('.steps').scrollTop=0;
  showTask(key);
}
function intro(title,words){
  work.innerHTML=`<h3>${title}</h3><p>${words}</p>`;
}
function append(html){work.insertAdjacentHTML('beforeend',html)}
function primary(label,action,note=''){
  $('send').innerHTML=`<button class="primary">${label}${icon('arrow')}</button>${note?`<small>${note}</small>`:''}`;
  $('send').querySelector('button').onclick=action;
}
function choices(options){
  const list=document.createElement('div');list.className='choices';
  for(const [label,fn] of options){
    const button=document.createElement('button');
    button.innerHTML=esc(label)+icon('next');button.onclick=fn;list.append(button);
  }
  work.append(list);
}
function link(label,fn){
  const b=document.createElement('button');b.className='text';b.textContent=label;b.onclick=fn;work.append(b);
}
function overview(){
  work.classList.add('welcome');
  intro(`Let’s get ${esc(app.branding)} ready for launch`,'Connect your store accounts, prepare your store page and plan your launch. You’ll review everything before sending it to Como.');
  guide('overview','See how launch works');
  const prep=[
    ['business','Business details','Have your registered business name, address and registration documents handy. Apple or Google may also ask for proof of identity.'],
    ['number','D‑U‑N‑S number','A nine-digit number that identifies your business. For an organization, check that the name and address match your registration. <a href="https://developer.apple.com/enroll/duns-lookup/" target="_blank" rel="noopener noreferrer">Look up your number</a>'],
    ['contact','Work email &amp; phone','Use contact details you can access. The stores may send a verification code or call to confirm your details.'],
    ['website','Website access','Have your website address handy. If an agency manages it, they may need to approve Google’s verification request.'],
    ['payment','Payment card','Only for new paid memberships. In the US, Apple charges US$99 a year and Google Play charges US$25 once. Check for an existing account before paying.'],
    ['materials','Store page materials',`<span><strong>Have ready:</strong> A short description of your business and app, a public support email, and links to your support page and privacy policy.</span>
      <span><strong>From your design:</strong> App and notification icons, opening screen, screenshots and Google Play graphic. No artwork files needed.</span>
      <span><strong>Optional uploads:</strong> Custom screenshots for either store, plus images or videos for the App Store header and search results.</span>`]
  ];
  append(`<h4>What to have handy <small>Select for details</small></h4>
    <div class="prep">${prep.map(([id,title])=>`<button aria-expanded="false" aria-controls="prep-info">${icon(id+'-icon')}<span>${title}</span></button>`).join('')}</div>
    <p class="prep-info" id="prep-info" aria-live="polite" hidden></p>`);
  const buttons=work.querySelectorAll('.prep button');
  buttons.forEach((button,i)=>button.onclick=()=>{
    const expand=button.getAttribute('aria-expanded')!=='true';
    buttons.forEach(b=>b.setAttribute('aria-expanded',String(expand&&b===button)));
    $('prep-info').innerHTML=expand?prep[i][2]:'';
    $('prep-info').hidden=!expand;
    if(expand)$('send').scrollIntoView({block:'nearest'});
  });
  if(initialCheck()){
    primary('Check my accounts',()=>showTask('accounts'),'You can start without everything.');
  }else recommend();
}
function accountCheck(){
  work.classList.add('account-check');
  intro('Which accounts do you already have?',`Choose the accounts ${esc(app.branding)} uses to publish apps. A personal Apple or Google login alone doesn’t count.`);
  const answers=state.accountDraft;
  const options=[['existing','Yes'],['setup','No'],['unsure','Not sure']];
  const providers={
    apple:['ios-device','Apple Developer','For the App Store'],
    google:['play-console','Google Play Console','For Android apps']
  };
  append(`<div class="account-questions">${stores.map(key=>{
    const [symbol,name,detail]=providers[key];
    return `<fieldset aria-labelledby="${key}-name">
      <div class="provider">${icon(symbol)}<div><b id="${key}-name">${name}</b><small>${detail}</small></div></div>
      <div class="options">${options.map(([value,label])=>
        `<label><input type="radio" name="${key}" value="${value}" ${answers[key]===value?'checked':''}><span>${label}</span></label>`
      ).join('')}</div>
    </fieldset>`;
  }).join('')}</div><p class="route" id="recommendation" role="status"></p>`);

  function update(){
    const missing=stores.filter(key=>!answers[key]);
    if(missing.length){
      $('recommendation').textContent=missing.length===2?'Not sure? We’ll help you find out before you pay.':`Choose an answer for ${providers[missing[0]][1]} to continue.`;
      $('send').innerHTML='<button class="primary" disabled>Continue</button>';
      return;
    }
    const first=stores.find(key=>answers[key]==='unsure')||stores.find(key=>answers[key]==='existing')||'apple';
    const apple=first==='apple';
    const [label,reason]={
      unsure:[`Find my ${names[first]} account`,'Let’s check for an existing account before you create another one.'],
      existing:[apple?'Check Apple membership':'Check Google Play status',apple?'Skip enrollment. First, check that your Apple Developer membership is active.':'Skip registration. First, check whether Google has verified your business.'],
      setup:['Set up Apple Developer','Start Apple enrollment first. You can set up Google Play while Apple reviews your business.']
    }[answers[first]];
    $('recommendation').textContent=reason;
    primary(label,()=>{
      if(state.apple!==answers.apple)resetAppleGuide();
      if(state.google!==answers.google)resetPlayGuide();
      for(const key of stores)state[key]=answers[key];
      state.firstStore=first;
      state.lastTask=first;
      showTask(first);
    });
  }
  work.querySelector('.account-questions').onchange=e=>{
    answers[e.target.name]=e.target.value;
    update();
  };
  update();
}
function recommend(){
  const key=next();
  const text={apple:state.apple==='new'?'Start with Apple':'Continue with Apple',google:'Continue with Google Play',cloud:'Connect Cloud & Firebase',access:'Request access check',contact:'Add support email',listing:'Review store page',plan:names.plan,send:'Review submission'};
  if(key&&active!==key)primary(text[key],()=>showTask(key));
  else if(!key&&stores.some(pending)&&!pending(active))primary('Check account status',()=>showTask(stores.find(pending)));
}
const appleLabels={
  account:'Open Apple Developer',signin:'Sign in',enroll:'Find enrollment',web:'Continue on the web',
  entity:'Choose a business type',eligibility:'Check eligibility',business:'Enter business details',
  result:'Check Apple’s response',documents:'Reply to Apple',payment:'Review membership fee',
  activation:'Check membership',membership:'Check membership',waiting:'Waiting for Apple'
};
const appleSteps=['account','signin','enroll','web','entity','business'];
const shot=$('apple-shot');
shot.querySelector('button').onclick=()=>shot.close();
shot.onclick=e=>{if(e.target===shot)shot.close()};
function openExample(art,caption,closeUp){
  $('shot-title').textContent=caption;
  const img=shot.querySelector('img');
  function select(detail){
    img.src=detail?closeExamples[art]:wideExamples[art];
    img.alt=caption;
    $('whole').setAttribute('aria-pressed',String(!detail));
    $('detail').setAttribute('aria-pressed',String(detail));
  }
  $('whole').onclick=()=>select(false);
  $('detail').onclick=()=>select(true);
  select(closeUp);
  shot.showModal();
}
function showExample(art,caption,source){
  append(`<button type="button" class="example ${art}" aria-label="Enlarge example: ${esc(caption)}" aria-haspopup="dialog">
    <img alt="${esc(caption)}" src="${wideExamples[art]}">${icon('zoom-in')}</button>
    <div class="context-example"><span>${source}</span><button aria-haspopup="dialog">Show close-up</button></div>`);
  work.querySelector('.example').onclick=()=>openExample(art,caption,false);
  work.querySelector('.context-example button').onclick=()=>openExample(art,caption,true);
}
const appleContext={
  account:['Why Apple needs this','Your business needs an Apple Developer membership to publish its iPhone app. First, check whether you already have one.'],
  signin:['Apple Account or membership?','Your Apple Account lets you sign in. The Developer Program membership lets your business publish apps.'],
  enroll:['Where you are','You’re in the Account area on Apple’s site. Look below the tools for the option to join the Developer Program.'],
  web:['Where you are','Apple may suggest its app first. Look below that section for the option to continue in your browser.'],
  entity:['Why this matters','The choice on Apple’s enrollment form determines whose name Members see as the seller.'],
  eligibility:['Before you continue','Confirm which name will appear on the App Store before purchasing a membership.'],
  business:['What Apple checks','Apple compares the information on your form with your company’s legal registration.'],
  result:['What happens next','Apple checks your business before offering payment. Your app hasn’t gone to the App Store yet.'],
  documents:['Where to respond','Apple may ask for more information during enrollment. This example shows one possible request, not a required step for everyone.'],
  payment:['What you’re paying for','This is the annual Apple Developer membership. Apple will confirm activation separately.'],
  activation:['What to look for','Look for membership confirmation from Apple, not just the receipt for your purchase.'],
  membership:['What to look for','Check the organization listed on your membership. A personal Apple login is not enough.'],
  waiting:['While you wait','You can keep working in App Builder. The guide shows the next part of enrollment when Apple replies.']
};
function resetAppleGuide(){
  state.applePage='';
  state.appleTrail=[];
  state.activating=false;
}
function applePage(){
  return state.applePage||({setup:'account',existing:'membership',waiting:'waiting'})[state.apple];
}
// Keep navigation separate from what the Merchant has already reported to Como.
function storePage(key){
  return (key==='apple'?applePage():playPage())||state[key];
}
function storeTrail(key){
  return key==='apple'?state.appleTrail:state.play.trail;
}
function openStorePage(key,page){
  if(key==='apple')state.applePage=page;
  else state.play.page=page;
  showTask(key);
}
function moveStore(key,page,answer){
  storeTrail(key).push(storePage(key));
  if(answer){
    state[key]=answer;
    if(canReviseAnswers())state.accountDraft[key]=answer;
  }
  openStorePage(key,page);
}
function previousStep(){
  if(active==='listing'){
    if(state.listing.editingReview){
      endReviewEdit();
      return visitListing(listingSteps().length-1);
    }
    if(state.actionAt)return showTask('send');
    if(state.listing.returnToArtwork!=null)return visitListing(state.listing.returnToArtwork,state.listing.editingReview);
    if(state.listing.cursor===0)return showTask('access');
    return visitListing(state.listing.cursor-1);
  }
  if(active==='send'&&!sentToComo())return showTask('plan');
  if(active==='plan'||active==='send')return visitListing(listingSteps().length-1);
  if(active==='cloud'&&state.cloudTrail.length){
    state.cloudPage=state.cloudTrail.pop();
    return showTask('cloud');
  }
  if(stores.includes(active)){
    const previous=storeTrail(active).pop();
    if(previous)return openStorePage(active,previous);
    if(canReviseAnswers())return showTask('accounts');
  }
  showTask('overview');
}
function providerProgress(key){
  const isStore=stores.includes(key);
  $('provider-progress').hidden=!isStore&&key!=='cloud'&&key!=='listing';
  $('step-progress').textContent='';
  if(key==='plan'||(key==='send'&&!sentToComo())){
    $('step-progress').textContent=key==='plan'?'Step 3 of 4':'Step 4 of 4';
    return;
  }
  if(key==='listing'){
    if(state.listing.editingReview||state.actionAt){
      $('provider-title').textContent=state.listing.editingReview?'Editing store page':'Store page';
      $('provider-remaining').textContent='';
      $('provider-stages').replaceChildren();
      return;
    }
    const steps=listingSteps();
    const current=steps[state.listing.cursor];
    const section=steps.filter(item=>item.stage===current.stage);
    const step=section.length===1?null:[section.indexOf(current)+1,section.length];
    renderProgress(key,['Basics','Store text','Artwork','Support','Review'],current.stage,false,step);
    if(current.key==='review'){
      $('provider-remaining').textContent='Step 2 of 4';
      $('step-progress').textContent='';
    }
    return;
  }
  if(key==='cloud'){
    const {stage}=cloudPages[state.cloudPage];
    let {step}=cloudPages[state.cloudPage];
    if(state.cloudPage==='id'&&state.cloudTrail.includes('create'))step=[4,4];
    if(state.cloudPage==='id'&&!state.cloudTrail.includes('find'))step=[1,1];
    if(['match','mismatch'].includes(state.cloudPage)&&!state.cloudTrail.includes('choose'))step=[2,2];
    if(state.cloudPage==='confirm'&&!state.cloudTrail.includes('invite'))step=[2,2];
    return renderProgress(key,['Google Cloud','Firebase','Como access'],stage,state.cloud,step);
  }
  if(!isStore)return;

  const apple=key==='apple',page=storePage(key);
  const stages=apple?['Enrollment','Verification','Invite Como','Share details']:['Registration','Verification','Invite Como'];
  const steps=apple?appleSteps:registration;
  const position=steps.indexOf(page);
  const finished=page==='done';
  let stage=1;
  if(position>=0||['new','unsure','eligibility'].includes(page))stage=0;
  if(page==='approved')stage=2;
  if(page==='invited'||finished)stage=stages.length-1;

  // Only enrollment and registration have a fixed sequence. Provider checks can branch or repeat.
  renderProgress(key,stages,stage,finished,position>=0?[position+1,steps.length]:null);
}
function renderProgress(key,stages,stage,finished,step){
  const after=stages.length-stage-1;
  $('provider-title').textContent=stores.includes(key)?`${names[key]} setup`:names[key];
  $('provider-remaining').textContent=finished?'No steps left for you':after===0?'Final stage':
    `${after} ${after===1?'stage':'stages'} after this`;
  $('provider-stages').innerHTML=stages.map((name,i)=>{
    const past=finished||i<stage;
    return `<li ${past?'class="past"':i===stage?'aria-current="step"':''}>
      <span class="node" aria-hidden="true">${past?icon('check'):i+1}</span>
      <span class="stage-name">${name}</span></li>`;
  }).join('');
  const remaining=step?step[1]-step[0]:0;
  $('step-progress').textContent=step
    ?`Step ${step[0]} of ${step[1]}${remaining?` · ${remaining} left`:''}`
    :finished?status(key)[1]:`Stage ${stage+1} of ${stages.length}`;
}
function appleGuide(change){
  work.classList.add('apple-steps');
  const page=applePage();
  const developer='https://developer.apple.com/';
  const membership=developer+'account/';
  const external=(href,label)=>`<a href="${href}" target="_blank" rel="noopener noreferrer">${label}${icon('external')}</a>`;
  const go=destination=>moveStore('apple',destination);
  function wait(activating){
    state.activating=activating;
    moveStore('apple','waiting','waiting');
  }
  function show(title,words,art,chapter,tip){
    intro(title,words);
    $('help').querySelector('b').textContent=appleLabels[page];
    $('help').querySelector('p').textContent=tip;
    if(art)showExample(art,appleLabels[page]+' · Apple example',art==='identity'?'Apple email example':'Apple Developer example');
    const [context,reason]=appleContext[page];
    resources.innerHTML=`<p class="apple-purpose"><strong>${context}</strong><br>${reason}</p>
      <div class="apple-video-label"><b>Apple setup guide</b><span>Optional video</span></div>`;
    guide('apple',chapter?`Watch from ${['','account type','verification','membership'][chapter]}`:'Watch the walkthrough',chapter);
  }
  function question(title,options){
    append(`<h4>${title}</h4>`);
    const row=document.createElement('div');
    row.className='answers';
    for(const [label,destination] of options){
      const b=document.createElement('button');
      b.className='secondary';
      b.innerHTML=esc(label)+icon('next');
      b.onclick=()=>go(destination);
      row.append(b);
    }
    work.append(row);
  }
  function helpWith(label,words){
    append(`<details><summary>${icon('next')}${label}</summary><p class="hint">${words}</p></details>`);
  }
  if(page==='account'){
    show('Find the Account menu',`${external(developer,'Open Apple Developer')} in a new tab. Choose <b>Account</b> at the top right, then come back here.`,'account',0,
      'On a smaller screen, look in Apple’s menu for Account. If someone else manages your business’s apps, check with them before starting a new enrollment.');
    question('What do you see after choosing Account?',[['A sign-in page','signin'],['I’m signed in','enroll']]);
    helpWith('I can’t find Account',`Go straight to ${external(membership,'your Apple Developer account')}. On a phone, Account may be inside the menu.`);
    append('<p class="hint">US membership is $99 a year. No payment is due at this step.</p>');
    return;
  }
  if(page==='signin'){
    show('Sign in on Apple’s site','Sign in with your own Apple Account. If you don’t have one, choose <b>Create yours now</b> on Apple’s page.','signin',0,
      'Apple Account is the new name for Apple ID. The person enrolling a company must be authorized to sign agreements for it.');
    primary('I’m signed in',()=>go('enroll'));
    helpWith('I need help signing in',`Apple requires two-factor authentication. Use ${external('https://support.apple.com/apple-account','Apple Account support')} if you can’t sign in. Never share your password or codes with Como.`);
    return;
  }
  if(page==='enroll'){
    show('Look for “Enroll today”','Look under <b>Join the Apple Developer Program</b>. If you see membership details instead, you may already be enrolled.','enroll',0,
      'A personal Apple Account alone is not a developer membership. If the business has an existing membership, check it rather than starting again.');
    question('What does Apple show?',[['Enroll today','web'],['Membership details','membership']]);
    link('I already applied',()=>go('result'));
    return;
  }
  if(page==='web'){
    show('Continue in your browser','Choose <b>Enroll today</b>, then <b>Continue enrollment on the web</b> if Apple gives you a choice.','web',0,
      'Apple also supports enrollment in its app in some regions. The screens here show the web route. If Apple takes you straight to the business type, continue here.');
    primary('I see the business type options',()=>go('entity'));
    helpWith('The page looks different',`Apple may show <b>Start your enrollment</b> instead. Follow the ${external(developer+'programs/enroll/','Apple enrollment page')} until it asks for your entity type.`);
    return;
  }
  if(page==='entity'){
    show('Choose your business type','Apple calls this your <b>entity type</b>. Choose <b>Company / Organization</b> only if your business is a legal entity that can sign agreements.','entity',1,
      'A restaurant name or a branch is not necessarily a legal entity. The registered name appears as the seller on the App Store.');
    choices([['I chose Company / Organization',()=>go('business')],['I’m a sole proprietor or I’m not sure',()=>go('eligibility')]]);
    return;
  }
  if(page==='eligibility'){
    show('Check before you enroll',`Apple treats sole proprietors as individuals. Your personal legal name may appear as the seller. Check ${external(developer+'help/account/membership/program-enrollment/','Apple’s requirements')} with your Como contact before you pay.`,null,1,
      'Your Como contact can help confirm which publishing route fits your business. You can work on Google Play while you wait.');
    if(state.google!=='done'&&!pending('google'))primary('Continue with Google Play',()=>showTask('google'));
    return;
  }
  if(page==='business'){
    show('Enter your business details','Use the information on your registration documents. Only someone authorized to sign for the company should submit Apple’s form.',null,2,
      'Use the registered company name, not a branch or trade name. Apple may contact someone at your business to confirm your authority.');
    append(`<ul class="records">
      <li>${icon('business-icon')}<span>Legal name and address<small>Match your D‑U‑N‑S record.</small></span></li>
      <li>${icon('contact-icon')}<span>Work email and phone<small>Use your company’s email domain.</small></span></li>
      <li>${icon('website-icon')}<span>Public business website<small>Use the company website, not a social profile.</small></span></li>
    </ul>`);
    helpWith('I need my D‑U‑N‑S number',`It’s a nine-digit identifier for your company. ${external(developer+'enroll/duns-lookup/','Look up your business with Apple')} before requesting a new one.`);
    primary('I submitted my details to Apple',()=>go('result'),'This is account enrollment. Your app hasn’t been sent.');
    return;
  }
  if(page==='result'){
    show('What did Apple tell you?',`Check your email or ${external(membership,'your Apple account')}. For organizations, Apple verifies the business before it asks for membership payment.`,null,2,
      'If Apple hasn’t replied yet, choose the waiting option. Only report active membership after Apple confirms it.');
    choices([['I’m waiting for Apple',()=>wait(false)],['Apple requested documents',()=>go('documents')],['Apple invited me to pay',()=>go('payment')],['I already paid or my membership is active',()=>go('activation')]]);
    return;
  }
  if(page==='documents'){
    show('Reply to Apple’s request','Check exactly what Apple requested. This example shows an ID request. Provide documents only through Apple, never in App Builder.','identity',2,
      'Apple may request additional business documents or an identity check. If you’re unsure the request is genuine, check directly with Apple Developer Support.');
    primary('I replied to Apple',()=>wait(false));
    return;
  }
  if(page==='payment'){
    show('Review your membership fee','Follow Apple’s invitation, review the agreement and confirm the price before paying on Apple’s site. US membership is $99 a year. Prices vary by region.','payment',3,
      'This is Apple’s annual developer membership, not a Como charge. If you already paid, check your membership status instead of purchasing again.');
    primary('I’ve paid Apple',()=>go('activation'));
    return;
  }
  if(page==='waiting'){
    show(state.activating?'Waiting for activation':'Waiting for Apple',
      state.activating?'Watch for Apple’s membership confirmation. You don’t need to pay again.':'Apple will email you about your enrollment. Wait for their response before paying or inviting Como.',null,state.activating?3:2,
      'Your app is not in store review. You can return here when Apple replies. You can still work on your design, Google Play or Cloud & Firebase.');
    link('I heard back from Apple',()=>go(state.activating?'activation':'result'));
    if(state.google!=='done'&&!pending('google'))append('<p>While you wait, you can work on Google Play.</p>');
    else if(!state.cloud)append('<p>While you wait, you can connect Cloud &amp; Firebase.</p>');
    recommend();
    return;
  }
  const paid=page==='activation';
  show('Is your membership active?',`Check ${external(membership,'Apple Developer')} for an active membership for ${esc(app.branding)}. ${paid?'Payment alone doesn’t confirm activation.':'Signing in alone doesn’t mean you’re enrolled.'}`,null,3,
    'Check the membership details for the correct organization. If you see more than one team, check with the business owner before choosing.');
  choices([['Apple confirmed my membership is active',()=>change('approved')],
    [paid?'I’m waiting for activation':'Apple is still reviewing',()=>wait(paid)],
    ...(!paid?[['I still need to enroll',()=>change('setup')]]:[])]);
}
function appleHandoff(){
  document.querySelector('.stage').classList.add('handoff-state');
  $('help').querySelector('b').textContent='Share your Apple details';
  $('help').querySelector('p').textContent='Your Como contact can help if you don’t have the requested file. Don’t put keys, passwords or personal documents in a support message.';
  const sharing=state.sharing;
  if(sharing.sent){
    intro('Apple details shared','Your invitation and Apple details are ready for your Como contact to check. This doesn’t submit your app or confirm access.');
    append('<p class="note" role="status">Demo receipt · One sample file and two IDs. Nothing was sent.</p>');
    recommend();
    return;
  }
  intro('Share your Apple details','Your invitation is sent. Add the Apple file and both IDs here so your Como contact can check access. No email needed.');
  append(`<div class="handoff">
    <div id="apple-file" class="file-slot">
      ${icon('lock')}<div><b id="file-name">Apple key file (.p8)</b>
      <small id="file-status" role="status">Only the requested file belongs here.</small>
      <button class="text" id="attach-file"></button></div>
    </div>
    <div class="fields">
      <label>Key ID<input id="key-ref" readonly placeholder="Sample only"></label>
      <label>Issuer ID<input id="issuer-ref" readonly placeholder="Sample only"></label>
    </div>
    <button class="text" id="use-ids"></button>
  </div><p class="hint">Demo only. Use the samples, not real account details.</p>`);
  walkthrough('apple-key','Apple handoff walkthrough');
  primary('Share with Como',()=>{
    if(!sharing.file||!sharing.ids)return;
    sharing.sent=true;
    resetAppleGuide();
    state.apple='done';
    showTask('apple');
  });
  function update(){
    $('apple-file').classList.toggle('attached',sharing.file);
    $('file-name').textContent=sharing.file?'Apple-sample.p8':'Apple key file (.p8)';
    $('file-status').textContent=sharing.file?'Sample attached. Not sent yet.':'Only the requested file belongs here.';
    $('attach-file').textContent=sharing.file?'Remove file':'Attach sample file';
    $('key-ref').value=sharing.ids?'Demo Key ID':'';
    $('issuer-ref').value=sharing.ids?'Demo Issuer ID':'';
    $('use-ids').textContent=sharing.ids?'Clear IDs':'Use sample IDs';
    $('send').querySelector('button').disabled=!sharing.file||!sharing.ids;
  }
  $('attach-file').onclick=()=>{sharing.file=!sharing.file;update()};
  $('use-ids').onclick=()=>{sharing.ids=!sharing.ids;update()};
  update();
}
const playLabels={
  signup:'Choose account type',name:'Add developer name',profile:'Link payments profile',business:'Check business details',
  home:'Check Play Console',tasks:'Action needed',documents:'Confirm your business',website:'Verify website',
  ask:'Contact website owner',agency:'Waiting on website owner',reply:'Check website status',
  retry:'Check website address',contact:'Check contact details',status:'Check account status',waiting:'Waiting for Google'
};
const registration=['signup','name','profile','business'];
const consoleHome='https://play.google.com/console/';
const playLink=(label,url=consoleHome)=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${label}${icon('external')}</a>`;
function resetPlayGuide(){
  state.play={page:'',trail:[],websiteConfirmed:false};
}
function playPage(){
  return state.play.page||({setup:'signup',existing:'home',agency:'agency',waiting:'waiting'})[state.google];
}
function playGuide(change){
  work.classList.add('apple-steps','play-steps');
  const play=state.play,page=playPage();
  const title=playLabels[page];
  const go=to=>moveStore('google',to);
  const record=(status,to)=>moveStore('google',to,status);
  function show(question,action,art,chapter,why,tip){
    intro(question,action);
    $('help').querySelector('b').textContent=title;
    $('help').querySelector('p').textContent=tip||why;
    if(art)showExample(art,`${title} · Play Console example`,'Play Console example');
    resources.innerHTML=`<p class="apple-purpose"><strong>${chapter===0?'Before you register':'What this means'}</strong><br>${why}</p>
      <div class="apple-video-label"><b>Google Play guide</b><span>Optional video</span></div>`;
    guide('google',['Watch the walkthrough','Find open requests','Review documents','Check the website','Verify contact details','Read your status'][chapter],chapter);
  }
  function helpWith(label,body){
    append(`<details class="website-help"><summary>${icon('next')}${label}</summary><p class="hint">${body}</p></details>`);
  }
  function otherWork(){
    const key=next();
    if(!key||key==='google'){
      append('<p class="hint">No other setup task needs you right now. Come back when you have an update.</p>');
    }else{
      recommend();
      $('send').insertAdjacentHTML('afterbegin','<small style="margin:0 0 8px">While you wait</small>');
    }
  }
  function websiteDone(){
    play.websiteConfirmed=true;
    record('existing','status');
  }
  if(page==='signup'){
    show('Choose an organization account',`${playLink('Open Play Console sign-up',consoleHome+'signup')} with your business Google account. Under <b>An organization</b>, select <b>A company or business</b> and choose <b>Get started</b>.`,'signup',0,
      `This account publishes ${esc(app.branding)} on Android. Google charges a one-time US$25 registration fee. Don’t pay again if your business already has an account.`,
      'A Gmail address alone is not a Play developer account. If someone else published an app for your business, check with them before registering.');
    primary('I see the developer name field',()=>go('name'));
    link('I already have a Play Console account',()=>change('existing'));
    helpWith('I see a different page',`Google may show its agreement and registration fee first. Check the ${playLink('account types','https://support.google.com/googleplay/android-developer/answer/13634885')} before continuing. If you see Play Console Home, use the existing account option.`);
    return;
  }
  if(page==='name'){
    show('Choose your public name',`In the developer name field, enter the name customers know, such as <b>${esc(app.branding)}</b>. Select <b>Next</b>.`,'developerName',0,
      'This is the name Members see on Google Play. Google asks for the registered legal name separately.');
    primary('I entered the developer name',()=>go('profile'));
    return;
  }
  if(page==='profile'){
    show('Link your payments profile','Choose <b>Create or select payments profile</b>. Use the profile for your organization or create one with its registered name and address.','payments',0,
      'Google uses this profile to check your business identity. Only the Play account owner can link it.',
      'If you can’t select a profile, ask the Play account owner to check the organization and the permissions on the profile.');
    primary('I linked the business profile',()=>go('business'));
    return;
  }
  if(page==='business'){
    show('Match your business details','Compare the legal name and address in the payments profile with your D‑U‑N‑S record. If they match, choose <b>Confirm</b> and finish registration in Play Console.','duns',0,
      'Your D‑U‑N‑S number identifies the legal business. Google may ask for matching documents later. Finishing registration does not verify the account.');
    helpWith('The details don’t match',`Check the number and the legal entity before confirming. ${playLink('Google’s verification guide','https://support.google.com/googleplay/android-developer/answer/10841920')} explains the documents required.`);
    primary('I finished registration',()=>record('existing','home'));
    return;
  }
  if(page==='home'){
    show('Find Google’s requests',`${playLink('Open Play Console')} and choose <b>Home</b>. Look for a verification request for your business. If there is one, open it.`,'verify',1,
      'Signing in is not proof of verification. Only complete the checks Google actually asks for.');
    choices([['I see a verification request',()=>go('tasks')],['I see a status or no open requests',()=>go('status')]]);
    link('I still need to register',()=>change('setup'));
    return;
  }
  if(page==='tasks'){
    show('What is Google asking for?',`Choose the request you see on ${playLink('Play Console Home')}. You can come back for the others.`,'verify',1,
      'Google may request different checks for each business. The examples here show where to look, not your live results.');
    choices([['Identity or business documents',()=>go('documents')],
      ['Website ownership',()=>go('website')],
      ['Email or phone number',()=>go('contact')]]);
    link('Check the account status instead',()=>go('status'));
    return;
  }
  if(page==='documents'){
    show('Confirm your business','Open Google’s request. Upload only the documents Google lists, directly in <b>Play Console</b>. Check the legal details, then choose <b>Submit for review</b>.','documents',2,
      'The account owner handles this with Google. Don’t send identity documents to Como, even through Get help.');
    helpWith('Which documents count?',`Requirements depend on your country. ${playLink('See what Google accepts','https://support.google.com/googleplay/android-developer/answer/15633622')}.`);
    primary('I sent the documents to Google',()=>record('existing','status'));
    link('See other verification requests',()=>go('tasks'));
    return;
  }
  if(page==='website'||page==='retry'){
    const retry=page==='retry';
    show(retry?'Check the website address':'Verify your website',`In ${playLink('Account details',consoleHome+'contact-details')}, check your public website address. ${retry?'Correct the address or confirm the owner before trying again.':'Choose <b>Send verification request</b> if you haven’t already.'}`,'website',3,
      'Google contacts the registered website owner in Search Console. If the same Google account owns both, approval can be automatic.',
      'A social media profile is not a business website. Ask whoever manages your site to check that it’s registered with Google Search Console.');
    append('<h4>What does Play Console show?</h4>');
    choices([['Owner approval pending',()=>{play.websiteConfirmed=false;go('ask')}],['Website verified',websiteDone]]);
    if(!retry)link('The request failed',()=>go('retry'));
    helpWith('We don’t know who owns the site',`Ask your website agency or web team who manages it in Search Console. ${playLink('See Google’s website guide','https://support.google.com/googleplay/android-developer/answer/13205715')}.`);
    return;
  }
  if(page==='ask'){
    show('Ask your website owner','Google sent the request to the registered owner. If your agency manages the website, send them this reminder.','',3,
      'Copying this message doesn’t send it. You can also ask the person who manages your website in-house.');
    append(`<div class="agency-message"><p id="message">Hi, can you approve the website request for ${esc(app.branding)} in Google Search Console? It’s for our Google Play account. Please let me know when it’s done.</p>
      <button id="copy-request" class="text">Copy message</button><small role="status"></small></div>`);
    $('copy-request').onclick=async e=>{
      const box=e.currentTarget.parentElement;
      const message=box.querySelector('p'),note=box.querySelector('small');
      try{
        await navigator.clipboard.writeText(message.textContent);
        note.textContent='Copied. Paste it into your email or chat.';
      }catch(error){
        console.warn('Clipboard unavailable:',error.message);
        getSelection().selectAllChildren(message);
        note.textContent='Copy the selected text with your keyboard.';
      }
    };
    primary('I’ve asked my website owner',()=>record('agency','agency'));
    link('The owner already approved it',()=>go('reply'));
    return;
  }
  if(page==='agency'){
    show('Waiting for your website owner','You’ve asked for approval. Watch for an email or Play Console message confirming the website connection.','',3,
      'Your agency can confirm ownership of the website. Only Google can verify the developer account.');
    link('Check for a website update',()=>go('reply'));
    helpWith('The request didn’t arrive',`Ask the owner to check Search Console and their email. Confirm the address in ${playLink('Account details',consoleHome+'contact-details')} before sending another request.`);
    otherWork();
    return;
  }
  if(page==='reply'){
    show('Did Google confirm the website?',`Check ${playLink('Account details',consoleHome+'contact-details')} or your Play Console inbox. An agency reply alone doesn’t tell you what Google recorded.`,'website',3,
      'Your previous status stays in place until you report a change. Website approval is separate from account verification.');
    choices([['Google confirmed the website',websiteDone],['Still pending',()=>record('agency','agency')],['Google says the request failed',()=>record('existing','retry')]]);
    return;
  }
  if(page==='contact'){
    show('Check your contact details','In Play Console, choose <b>Verify</b> beside each flagged address or number. Enter the code only on Google’s site.','codes',4,
      'Google requires identity and website verification before an organization can verify its phone. Don’t share verification codes with Como.');
    primary('I checked my contact details',()=>record('existing','status'));
    link('Phone verification isn’t available',()=>go('tasks'));
    return;
  }
  if(page==='waiting'){
    show('Google is reviewing your account','You reported that your account is in review. Check your inbox for a decision or a request for more information.','',5,
      'This is a check of your developer account, not your app. You can invite Como when Google confirms verification.');
    link('I have an update from Google',()=>go('status'));
    otherWork();
    return;
  }
  if(page==='status'){
    show('Check your account status',`Choose the result shown for your developer account on ${playLink('Play Console Home')}.`,'outcomes',5,
      play.websiteConfirmed?'Google confirmed your website. Your developer account may still need identity or phone checks.':'This illustration shows possible results. Report the one shown for your business in Play Console.');
    if(play.websiteConfirmed)work.querySelector('h3').insertAdjacentHTML('beforebegin',`<div class="status-line site">${icon('check')}Website confirmed only</div>`);
    choices([['Action needed',()=>record('existing','tasks')],['In review',()=>record('waiting','waiting')],['Verified — no checks left',()=>change('approved')]]);
  }
}
function storeTask(key){
  const apple=key==='apple',name=names[key],stage=storePage(key);
  const change=value=>{
    moveStore(key,'',value);
  };
  if(apple&&appleLabels[stage])return appleGuide(change);
  if(!apple&&playLabels[stage])return playGuide(change);
  const fee=apple?'US$99 a year':'US$25 once';
  if(stage==='new'||stage==='unsure'){
    if(stage==='unsure'){
      intro('Check before you pay',`Search your work email for ${apple?'Apple Developer Program':'Google Play Console'} or check with the person who last managed the app.`);
      choices([['I found our account',()=>change('existing')],['We need a new account',()=>change('setup')]]);
    }else{
      intro(`Do you have ${apple?'an Apple':'a Google Play'} developer account?`,`Use your business account. A new US account costs ${fee}, paid directly to ${apple?'Apple':'Google'}.`);
      choices([['Yes, check my account',()=>change('existing')],['No, help me get started',()=>change('setup')],['I’m not sure',()=>change('unsure')]]);
    }
    guide(key,`How to set up ${name}`);
    return;
  }
  if(stage==='approved'){
    if(apple&&state.apple==='invited'){
      intro('Invitation sent','You marked the Apple invitation as sent. You don’t need to send it again. Como will check access separately.');
      walkthrough('apple-invite','Apple invitation walkthrough');
      primary('Continue to Apple details',()=>moveStore('apple',''));
      return;
    }
    intro(`Invite Como to ${name}`,apple?
      'You’ve confirmed account approval. The account owner can now send the invitation from App Store Connect. Check the email address and permissions with your Como contact.':
      'In Play Console, open <b>Manage account → Users and permissions → Invite new users</b>. Enter the email address and select only the permissions your Como contact confirmed.');
    if(apple)walkthrough('apple-invite','Show me how to invite Como');
    else{
      append('<p class="hint">Only switch on <b>Make this user an account admin</b> if your Como contact confirms that full access is needed. Check the details, then select <b>Invite user</b>.</p>');
      guide('google-invite','Show me how to invite Como');
    }
    append(`<p><a target="_blank" rel="noopener noreferrer" href="${apple?'https://appstoreconnect.apple.com/':'https://play.google.com/console/'}">Open ${apple?'App Store Connect':'Play Console'}</a></p>`);
    primary('I sent the invitation',()=>{
      if(apple)return change('invited');
      resetPlayGuide();
      state.google='done';
      advance();
    },'Como will confirm access separately.');
    return;
  }
  if(apple&&(stage==='invited'||(state.sharing.sent&&!state.access)))return appleHandoff();
  intro(state.access?'Access confirmed':'Invitation sent',state.access?`Your Como contact confirmed access to ${name}.`:`You confirmed your ${name} account and sent the invitation. Your Como contact still needs to check access.`);
  guide(key,`${name} setup guide`);
  walkthrough(`${key}-invite`,'Invitation walkthrough');
  recommend();
}
function advance(){
  showTask(resumeTask());
}
const cloudPages={
  intro:{stage:0,label:'How it works'},
  open:{stage:0,label:'Open the project list',step:[1,3]},
  find:{stage:0,label:'Find your project',step:[2,3]},
  create:{stage:0,label:'Create a project',step:[3,4]},
  id:{stage:0,label:'Save the project ID',step:[3,3]},
  firebase:{stage:1,label:'Open Firebase',step:[1,4]},
  add:{stage:1,label:'Use your Cloud project',step:[2,4]},
  choose:{stage:1,label:'Choose the project',step:[3,4]},
  match:{stage:1,label:'Compare project IDs',step:[4,4]},
  mismatch:{stage:1,label:'Check the project',step:[4,4]},
  access:{stage:2,label:'Check project access',step:[1,3]},
  invite:{stage:2,label:'Add Como',step:[2,3]},
  confirm:{stage:2,label:'Confirm setup',step:[3,3]},
  done:{stage:2,label:'Setup reported'}
};
function cloudTask(){
  work.classList.add('apple-steps','cloud-steps');
  const page=state.cloudPage;
  const {label,stage}=cloudPages[page];
  const brand=esc(app.branding);
  const project=`<div class="project-reference">${icon('cloud-project')}<div><small>Project ID for ${brand}</small><b>${esc(state.project)}</b></div></div>`;
  const consoleLink=playLink('Open Google Cloud','https://console.cloud.google.com/welcome');
  const firebaseLink=playLink('Open Firebase','https://console.firebase.google.com/');
  function go(destination){
    if(destination==='id')state.projectDraft=state.project;
    state.cloudTrail.push(page);
    state.cloudPage=destination;
    showTask('cloud');
  }
  function show(title,action,art,why,tip){
    intro(title,action);
    $('help').querySelector('b').textContent=label;
    $('help').querySelector('p').textContent=tip||why;
    if(art){
      const source=stage===1||art==='firebaseAccess'?'Firebase':'Google Cloud';
      showExample(art,`${label} · ${source} example`,`${source} example`);
    }
    resources.innerHTML=`<p class="apple-purpose"><strong>${page==='intro'?'Why your app needs this':'What to look for'}</strong><br>${why}</p>`;
    if(stage===2){
      if(page==='access')walkthrough('firebaseAccess','Find Users and permissions in Firebase',true);
      if(page==='invite')walkthrough('cloudAccess','Find project access in Google Cloud',true);
    }else{
      resources.insertAdjacentHTML('beforeend','<div class="apple-video-label"><b>Cloud &amp; Firebase guide</b><span>Optional video</span></div>');
      const start=stage===0?0:page==='match'||page==='mismatch'?2:1;
      guide('fire',['Watch the walkthrough','Connect Firebase','Compare the IDs'][start],start);
    }
  }
  function explain(title,words){
    append(`<details><summary>${icon('next')}${title}</summary><p class="hint">${words}</p></details>`);
  }
  function proceed(text,destination){primary(text,()=>go(destination))}
  if(page==='intro'){
    show('One project for your app',`A project is where Google keeps the settings for ${brand}. You’ll use the same one in Google Cloud and Firebase.`,null,
      'Firebase adds services such as notifications to your app. Como uses the project ID to match your app to the right Google project.',
      'Start with the Google account you use for your business. If you already see this app in Firebase, it already has a Google Cloud project.');
    append(`<ol class="project-path">
      <li>${icon('cloud-project')}<div><b>Google Cloud</b><small>Find your app’s project or create one.</small></div></li>
      <li>${icon('linked-project')}<div><b>Firebase</b><small>Add Firebase to that same project.</small></div></li>
      <li>${icon('project-access')}<div><b>Como access</b><small>Check whether Como can access the project.</small></div></li>
    </ol>`);
    if(pending('google'))resources.querySelector('.apple-purpose').append(' You can do this while you wait for Google Play.');
    proceed('Find my project','open');
    $('send').insertAdjacentHTML('beforeend','<button class="text" id="known-ID">I already have the project ID</button>');
    $('known-ID').onclick=()=>go('id');
  }else if(page==='open'){
    show('Open the project list',`${consoleLink} in a new tab. Sign in with your business Google account. At the top, select the project name or <b>Select a project</b>.`,'cloudPanel',
      'The button sits next to Google Cloud. Our example says “My First Project.” Yours may show a different name.',
      'If Google asks you to choose an account, use the one you use for your business. Return here after you see the project list.');
    proceed('I see the project list','find');
    explain('I don’t see the button',`Check that you’re in Google Cloud, not Play Console. You can also ${playLink('open the project list directly','https://console.cloud.google.com/cloud-resource-manager')}.`);
  }else if(page==='find'){
    show('Look for your app',`Search for <b>${brand}</b> in the list. If you recognize your app’s project, select it.`,'cloud',
      'Only use New project if you’re sure the app doesn’t have one. An app already in Firebase also appears in Google Cloud.');
    append('<h4>What do you see?</h4>');
    choices([['I found my app’s project',()=>go('id')],['I need a new project',()=>go('create')]]);
    explain('I’m not sure which one to use','Check the Google account shown at the top right. If you expected to see a project, check with Como Support before creating another one.');
  }else if(page==='create'){
    show('Name the new project',`Choose <b>New project</b>. Enter a name you’ll recognize, such as <b>${brand}</b>. Review the details and choose <b>Create</b>.`,'cloudName',
      'Google suggests a project ID below the name. That ID becomes permanent when you create the project. You’ll copy it on the next screen.',
      'If Google asks for an organization or billing details you don’t recognize, pause here and email Como Support before continuing.');
    proceed('Google created my project','id');
    explain('Create isn’t available','Check that you’re signed in with your business account. If Google asks for permissions you don’t have, contact Como Support from this step.');
  }else if(page==='id'){
    show('Copy the project ID',`${consoleLink} and select the project for ${brand}. Under <b>Welcome</b>, copy the value beside <b>Project ID</b>.`,null,
      'Look for a mix of lowercase letters, numbers and hyphens. Don’t copy the project name, the all-numeric project number or an API key.');
    append(`<div class="id-example" aria-label="Example Google Cloud details"><span>Project name</span><span>Velvet Bistro</span><strong>Project ID</strong><strong>velvet-bistro-app</strong></div>
      <label for="project">Google Cloud project ID</label>
      <input id="project" placeholder="Paste the ID here" autocomplete="off" autocapitalize="off" spellcheck="false" required aria-describedby="project-note project-error" value="${esc(state.projectDraft??state.project)}">
      <p class="error" id="project-error" role="alert" hidden></p>
      <p class="hint" id="project-note">Enter it once. We’ll show it again in Firebase setup.</p>`);
    const field=$('project');
    field.oninput=()=>{
      state.projectDraft=field.value;
      field.removeAttribute('aria-invalid');
      $('project-error').hidden=true;
    };
    link('Use demo project ID',()=>{field.value='velvet-bistro-app';field.oninput();field.focus()});
    primary('Use this project',()=>{
      const id=field.value.trim();
      if(!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(id)){
        $('project-error').textContent='Copy the Project ID, not the name or number. Use 6–30 lowercase letters, digits or hyphens. Start with a letter and don’t end with a hyphen.';
        $('project-error').hidden=false;
        field.setAttribute('aria-invalid','true');
        field.focus();
        return;
      }
      const oldStep=state.cloudTrail.indexOf('id');
      if(oldStep!==-1)state.cloudTrail.length=oldStep;
      state.project=state.projectDraft=id;
      go('firebase');
    });
  }else if(page==='firebase'){
    show('Find the project in Firebase',`${firebaseLink} with the same Google account. Look for the project you just selected in Google Cloud.`,'firebaseStart',
      'If it’s listed, open it. If not, choose “Create a new Firebase project.” The next screen lets you use your existing Cloud project.');
    append(project);
    choices([['I opened my existing project',()=>go('match')],['I chose “Create a new Firebase project”',()=>go('add')]]);
  }else if(page==='add'){
    show('Use the project you already have','Leave the name field empty. At the bottom, choose <b>Add Firebase to Google Cloud project</b>.','firebase',
      'The name field creates a different project. Use the link below it to keep your app’s settings together.');
    proceed('I see a list of Cloud projects','choose');
    explain('I can’t find the link',`Check the bottom of the project creation page in ${playLink('Firebase','https://console.firebase.google.com/')}. If you’re already on a project overview, check the project ID instead.`);
    link('I’m already in my project',()=>go('match'));
  }else if(page==='choose'){
    show('Choose the same project',`Search for the project by name. Select the one with the ID below, choose <b>Open project</b> and follow Google’s prompts to add Firebase.`,'picker',
      'Double-check the project first. Adding Firebase can’t be fully undone. If billing is enabled on this Cloud project, it carries over to Firebase.');
    append(project);
    proceed('Firebase opened the project','match');
    explain('My project isn’t listed','Check that the Google account in both tabs is the same. If you’re still unsure, don’t create a duplicate. Email Como Support below.');
  }else if(page==='match'){
    show('Do the project IDs match?',`In ${playLink('Firebase','https://console.firebase.google.com/')}, open the gear next to <b>Project Overview</b>. Choose <b>Project settings</b> and compare the Project ID under <b>General</b> with this one.`,null,
      'The names may look similar. The exact same project ID in both places confirms you’re looking at one project.');
    append(project);
    choices([['Yes, the IDs match',()=>go('access')],['No, they’re different',()=>go('mismatch')]]);
  }else if(page==='mismatch'){
    show('Let’s find the right project','Don’t invite Como yet. Open the project list in Firebase and choose the project with this ID.',null,
      'If the ID shown here was copied incorrectly, you can replace it without starting again.');
    append(project);
    proceed('Compare the IDs again','match');
    link('Correct the Cloud project ID',()=>go('id'));
  }else if(page==='access'){
    show('Check who has access',`In ${playLink('Firebase','https://console.firebase.google.com/')}, open the gear next to <b>Project Overview</b>. Choose <b>Users and permissions</b>.`,'firebaseAccess',
      'Google Cloud and Firebase share project access. Check the list for the email address Como gave you. If it’s already there, don’t add it twice.');
    append('<h4>Is Como listed for this project?</h4>');
    choices([['Yes, Como is listed',()=>go('confirm')],['No, I need to add Como',()=>go('invite')]]);
    explain('I don’t know the address','Email Como Support below to confirm the project invitation address and role. The support inbox is not the address to invite.');
  }else if(page==='invite'){
    show('Add Como to this project',`In ${playLink('Google Cloud','https://console.cloud.google.com/iam-admin/iam')}, select this project and choose <b>Grant access</b>. Use only the email and role Como confirmed for your app, then choose <b>Save</b>.`,'grant',
      'If you don’t have the invitation address and role, pause and email Como Support. Don’t use the support inbox or guess which role to choose.');
    append(project);
    proceed('I saved the access settings','confirm');
  }else if(page==='confirm'){
    show('Check the project before you finish','Confirm that you saw the same ID in Google Cloud and Firebase and that Como is listed for this project.',null,
      'This records what you saw. Your Como contact will check access separately before the store page opens.');
    append(project);
    primary('Confirm project setup',()=>{
      state.cloud=true;
      state.cloudPage='done';
      state.cloudTrail=[];
      showTask('cloud');
    });
    link('The project ID is wrong',()=>go('id'));
  }else if(page==='done'){
    show(state.access?'Como confirmed access':'Project setup reported',state.access?'Your Como contact has checked access to this project.':'You confirmed the project ID and access settings. Como hasn’t checked access yet.',null,
      state.access?'You can review your store page once the app details are complete.':'The project is separate from Google Play approval. Both stores and this project must be ready before Como checks access.');
    append(project);
    if(!state.requested)link('Review the project again',()=>{
      state.cloud=false;
      state.cloudPage='id';
      showTask('cloud');
    });
    if(state.requested&&!state.access)primary('View access check',()=>showTask('access'));
    else if(!next()&&stores.some(pending))primary('Check store status',()=>showTask(stores.find(pending)));
    else recommend();
  }
  $('send').insertAdjacentHTML('beforeend','<button class="text email-shortcut" id="email-step" aria-haspopup="dialog">'+icon('mail-outline')+'Email Como Support</button>');
  $('email-step').onclick=openSupportEmail;
}
function accessTask(){
  const title=state.access?'Como confirmed access':state.requested?'Your Como contact is checking access':'Ask Como to check access';
  intro(title,state.access?'Both invitations and the project have been checked. This is not final approval of your app.':
    state.requested?'You’re all set for now. Your store page unlocks once your Como contact confirms access. You can still review your screens.':
    'Your Como contact will check both store invitations, the Apple handoff and your Cloud & Firebase project before you prepare the store page.');
  append(`<dl><div><dt>Apple</dt><dd>${state.access?'Confirmed':'Invitation sent'}</dd></div><div><dt>Google Play</dt><dd>${state.access?'Confirmed':'Invitation sent'}</dd></div><div><dt>Cloud &amp; Firebase</dt><dd>${esc(state.project)}</dd></div></dl>`);
  if(!state.requested)primary('Ask Como to check',()=>{
    if(!prerequisites())return;
    state.requested=true;showTask('access');
  },'This won’t submit your app.');
  else if(state.access&&canList())primary('Review store page',()=>showTask('listing'));
  else if(state.access)recommend();
}
const placement=$('placement');
const languages={en:'English',fr:'French',es:'Spanish',ar:'Arabic',de:'German',it:'Italian',pt:'Portuguese',he:'Hebrew',nl:'Dutch',tr:'Turkish',pl:'Polish',ja:'Japanese',zh:'Chinese'};
const defaultShots=[0,1,2,3];
const storeNames={apple:'App Store',google:'Google Play'};
const fieldSpecs={
  name:['App name',30],shortName:['Name on the phone',12],short:['Google Play short description',80],
  description:['About the app',4000],business:['About the business',4000],keywords:['App Store keywords',100],
  support:['Support email',0,'email'],website:['Support website',0,'url'],privacy:['Privacy policy',0,'url']
};
const localized=['name','description','business','short','keywords'];
function initialListing(){
  return {
    store:'apple',locale:'en',primary:'en',cursor:0,shortName:Array.from(app.branding.split(/\s+/)[0]).slice(0,12).join(''),support:app.contact,
    website:'https://velvet.example/support',privacy:'https://velvet.example/privacy',
    copy:{en:{name:app.branding,description:`Check your points, explore Gifts and find your nearest ${app.branding}.`,business:app.about,
      short:`Earn points and enjoy Gifts at ${app.branding}.`,keywords:'dining,restaurant,rewards,menu'}},
    shots:{apple:[...defaultShots],google:[...defaultShots]},art:{icon:null,header:null,search:null,banner:null}
  };
}
function iconText(branding){
  return esc(branding.split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase());
}
function storeIcon(branding=app.branding,fields=state.listing){
  if(!fields.art.icon&&builderDesign?.logo)return `<img class="store-icon brand-logo" alt="App icon" src="${esc(builderDesign.logo)}">`;
  return fields.art.icon?`<img class="store-icon" alt="App icon" src="${fields.art.icon.url}">`:`<span class="store-icon" aria-label="App icon">${iconText(branding)}</span>`;
}
function showPlacement(url,title,description){
  $('placement-title').textContent=title;
  placement.querySelector('img').src=url;
  placement.querySelector('img').alt=title;
  placement.querySelector('p').textContent=description;
  placement.showModal();
}
placement.querySelector('.close').onclick=()=>placement.close();
function storeMedia(asset,cls=''){
  return asset.video?`<video class="${cls}" src="${asset.url}" controls muted playsinline preload="metadata"></video>`:
    `<img class="${cls}" src="${asset.url}" alt="${esc(asset.name)}">`;
}
function bannerExample(copy=state.listing.copy[state.listing.locale],appIcon=storeIcon()){
  return `<div class="banner-example" role="img" aria-label="Google Play feature graphic from your app">
    <div class="banner-inner">${appIcon}<div><b dir="auto">${esc(copy.name)}</b><small dir="auto">${esc(copy.short)}</small></div></div></div>`;
}
function fieldProblem(key,value){
  if(!value.trim())return ({
    description:'Describe what Members can do in your app.',business:'Add a sentence about your business.',
    name:'Enter the app name.',shortName:'Enter a name for the phone icon.',short:'Add a short description for Google Play.',
    keywords:'Add search terms for the App Store.',support:'Enter a public support email.',
    website:'Enter your support website.',privacy:'Enter the link to your privacy policy.'
  })[key];
  if(key==='keywords'){
    if(new TextEncoder().encode(value).length>100)return 'Shorten the keywords to 100 bytes. Accented letters may take more than one byte.';
    if(value.split(',').some(term=>term.trim().length<3))return 'Use commas between search terms. Each term needs at least three characters.';
  }else if(fieldSpecs[key][1]&&value.length>fieldSpecs[key][1]){
    return `Use up to ${fieldSpecs[key][1]} characters.`;
  }
  if(key==='support'&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))return 'Enter a public support email, like hello@velvet.example.';
  if(key==='website'||key==='privacy'){
    if(!URL.canParse(value)||!/^https:\/\/[^\s]+$/i.test(value)||!new URL(value).hostname.includes('.'))return 'Enter the full link, starting with https://.';
  }
  return '';
}
const listingQuestions={
  name:['What should your app be called?','We used the name from your design. Members will find your app under this name in both stores.','Name'],
  shortName:['What goes under the icon?','Use a short name that Members will recognize on their phone. This won’t change the store name.','Phone'],
  icon:['Is this the right app icon?','We used the icon from your design. Members will see it in both stores and on their phone.','Icon'],
  languages:['Which languages do you need?','Choose the languages for your store page. You’ll review the text in each one. This won’t change the app itself.'],
  description:['What can Members do in your app?','Start the description with a reason to install your app. This paragraph appears in both stores.','Description'],
  business:['How would you introduce your business?','This second paragraph follows the app description in both stores. Together they can be up to 4,000 characters.','Description'],
  short:['What’s the main reason to install?','Sum up the benefit in one sentence. Google Play shows this before the full description.','short','google'],
  keywords:['How might people search for your app?','Separate terms with commas. Only Apple sees this list. Leave out your app name and other brands.','keywords','apple'],
  appleShots:['Which screens should appear on the App Store?','We started with four screens from your app. Put the one Members will find most useful first.','Shots','apple'],
  googleShots:['Which screens should appear on Google Play?','Choose the order for Android. These changes won’t affect your App Store screenshots.','Shots','google'],
  banner:['Use this Google Play graphic?','Google Play needs a wide image and may show it outside the listing. We made one from your design.','banner','google'],
  header:['Add an App Store header?','This optional image or video sits above your app name on supported devices. Your listing works without it.','header','apple'],
  search:['Add artwork for App Store search?','This optional image or video can appear in search results. It’s separate from your page header.','header','apple'],
  launch:['How will the app open?','Como prepares this opening screen from your design. Members see it briefly while the app loads. No file needed.','launch'],
  push:['Will Members recognize your notifications?','This icon comes from your app design. There’s no extra file to prepare.','push'],
  support:['Where can Members email you?','Use a public support inbox. This won’t change the private contact for your launch.'],
  website:['Where can Members get help?','Link to a page on your website where Members can find contact details or get support.'],
  privacy:['Where is your privacy policy?','Use a public link that explains how your business handles Member data. It should open without signing in.'],
  review:['Review your store page','Check the preview and artwork below. Select a pencil to edit a detail.']
};
function listingSteps(){
  const f=state.listing,codes=Object.keys(f.copy);
  const steps=[{key:'name',locale:codes[0],stage:0}];
  function add(stage,keys,locale){
    for(const key of keys)steps.push({stage,key,locale});
  }
  add(0,['shortName','icon','languages']);
  for(const code of codes)add(1,code===codes[0]?localized.slice(1):localized,code);
  add(2,['appleShots','googleShots','banner','header','search','launch','push']);
  add(3,['support','website','privacy']);
  add(4,['review']);
  return steps;
}
function visitListing(cursor,editingReview=false,returnToArtwork=null){
  if(editingReview&&!state.reviewOriginal){
    state.reviewOriginal=state.listing;
    state.listing=structuredClone(state.listing);
  }
  Object.assign(state.listing,{cursor,editingReview,returnToArtwork});
  showTask('listing');
}
function changedDetails(current,previous){
  const changes=[];
  const codes=Object.keys(current.copy);
  if(current.primary!==previous.primary||codes.length!==Object.keys(previous.copy).length||codes.some(code=>!previous.copy[code]))changes.push('Listing languages');
  for(const code of codes){
    if(!previous.copy[code])continue;
    for(const key of localized){
      if(current.copy[code][key]!==previous.copy[code][key]){
        const label=key==='name'?'Store name':fieldSpecs[key][0];
        changes.push(codes.length>1?`${label} (${languages[code]})`:label);
      }
    }
  }
  for(const key of ['shortName','support','website','privacy']){
    if(current[key]!==previous[key])changes.push(fieldSpecs[key][0]);
  }
  for(const key of Object.keys(current.art)){
    if(current.art[key]?.url!==previous.art[key]?.url)changes.push(storeArtRules[key][0]);
  }
  for(const key of stores){
    const a=current.shots[key],b=previous.shots[key];
    if(a.length!==b.length||a.some((item,i)=>(item.url??item)!==(b[i]?.url??b[i])))changes.push(`${storeNames[key]} screenshots`);
  }
  return changes;
}
function endReviewEdit(save=false){
  const original=state?.reviewOriginal;
  if(!original)return;
  const draft=state.listing;
  if(save){
    draft.store=original.store;
    draft.locale=draft.copy[original.locale]?original.locale:draft.primary;
    if(state.confirmed&&changedDetails(draft,original).length)state.confirmed=false;
    if(state.actionAt)state.changes=changedDetails(draft,state.asSent);
  }else state.listing=original;
  state.reviewOriginal=null;
  releaseUnusedAssets(listingAssets(save?original:draft));
}
function questionError({key,locale}){
  const f=state.listing;
  if(key==='appleShots'&&!f.shots.apple.length)return 'Choose at least one screenshot.';
  if(key==='googleShots'&&f.shots.google.length<2)return 'Choose at least two Google Play screenshots.';
  if(!fieldSpecs[key])return '';
  const data=locale?f.copy[locale]:f;
  const error=fieldProblem(key,data[key].trim());
  if(error)return error;
  if(key==='business'&&data.description.trim().length+data.business.trim().length+2>4000)
    return 'Shorten the two paragraphs to 4,000 characters in total.';
  return '';
}
function listingChanged(){
  if(!state.reviewOriginal&&state.confirmed){state.confirmed=false;rail()}
}
function updateReviewAction(){
  const more=listingSteps().some((item,i)=>i!==state.listing.cursor&&questionError(item));
  $('send').querySelector('.primary').innerHTML=(more?'Continue':'Save &amp; return')+icon('arrow');
  if($('translation-note'))$('translation-note').hidden=!more;
}
function listingTask(){
  const f=state.listing,steps=listingSteps(),step=steps[f.cursor];
  const {key,locale}=step;
  const [question,tip,,store]=listingQuestions[key];
  const review=key==='review';
  if(store)f.store=store;
  if(review&&f.reviewTarget)f.store=f.reviewTarget.store;
  if(!review)f.locale=locale||(f.editingReview?f.locale:f.primary);
  if(f.editingReview)$('step-head').hidden=true;
  work.classList.add('listing');
  if(review&&state.actionAt){
    $('back-step').innerHTML=icon('next')+'Launch status';
    intro('Update your store page',state.changes.length?'Keep editing or send all your changes to your Como contact for review.':'Use the pencil beside the detail your Como contact mentioned in their email.');
  }else intro(question,tip);
  append(`<div id="store-fields"></div><p id="store-error" class="form-error" role="alert" hidden></p>`);
  const action=event=>{
    if(review){
      if(state.actionAt&&!state.changes.length)return showTask('send');
      const missing=listingSteps().findIndex(item=>questionError(item));
      if(missing>=0){
        visitListing(missing,true);
        return storeError(questionError(steps[missing]),work.querySelector('input:not([type=file]),textarea'));
      }
      if(!canList())return showTask('access');
      if(state.actionAt)return sendListings(event);
      state.confirmed=true;
      return showTask(sentToComo()?'send':'plan');
    }
    if(control)data[key]=control.value.trim();
    const error=questionError(step);
    if(error)return storeError(error,control);
    if(f.returnToArtwork!=null)return visitListing(f.returnToArtwork,f.editingReview);
    const updated=listingSteps();
    if(f.editingReview){
      const firstMissing=updated.findIndex(item=>questionError(item));
      if(firstMissing>=0)return visitListing(firstMissing,true);
      endReviewEdit(true);
      return visitListing(updated.length-1);
    }
    visitListing(f.cursor+1);
  };
  const reviewLabel=!state.actionAt?'Confirm store page':state.changes.length?'Send changes to Como':'Back to launch status';
  primary(review?reviewLabel:'Continue',action,
    review&&!sentToComo()?'Next, choose where to launch. Nothing is sent yet.':'');
  if(review&&state.actionAt&&state.changes.length){
    const count=state.changes.length;
    $('send').insertAdjacentHTML('beforeend',`<small class="saved-copy" role="status">${icon('check')}${count} ${count===1?'change':'changes'} saved in Builder. Not sent yet.</small>`);
  }
  if(f.editingReview){
    if(key==='languages')append('<p class="hint" id="translation-note">You’ll add the text for each new language before saving.</p>');
    updateReviewAction();
    $('send').insertAdjacentHTML('beforeend','<button class="secondary" id="cancel-edit">Cancel</button>');
    $('cancel-edit').onclick=previousStep;
  }
  $('send').insertAdjacentHTML('beforeend',`<button class="text email-shortcut" id="listing-help">${icon('mail-outline')}Email Como Support</button>`);
  $('listing-help').onclick=openSupportEmail;
  const data=locale?f.copy[locale]:f;
  let control;
  if(fieldSpecs[key]){
    control=listingField(key,data[key]);
    if(locale&&Object.keys(f.copy).length>1){
      work.querySelector('.field-label').firstChild.insertData(0,languages[locale]+' · ');
      if(step.stage===1){
        append(`<button class="store-link" id="manage-languages">Change languages</button>`);
        $('manage-languages').onclick=()=>visitListing(steps.findIndex(item=>item.key==='languages'),f.editingReview);
      }
    }
    control.addEventListener('input',()=>{
      data[key]=control.value;
      listingChanged();
      storeError('');
      updateListingText(key,control.value);
    });
    if(control.tagName==='INPUT')control.onkeydown=e=>{
      if(e.key==='Enter'&&!e.isComposing){e.preventDefault();action()}
    };
  }else if(review){
    const missing=steps.findIndex(item=>questionError(item));
    if(missing>=0){
      storeError(questionError(steps[missing]));
      const item=steps[missing],value=(item.locale?f.copy[item.locale]:f)[item.key];
      $('send').querySelector('.primary').innerHTML=(typeof value==='string'&&value.trim()?'Fix invalid details':'Fix missing details')+icon('arrow');
    }
  }else listingControls(step);
  listingPreview(step);
}
function updateListingText(key,value){
  const target=resources.querySelector(`[data-value="${key}"]`);
  if(!target)return;
  const text=key==='keywords'?value.split(',').map(word=>word.trim()).find(Boolean):value;
  target.textContent=text||fieldSpecs[key][0];
  target.classList.toggle('missing-text',!text);
  if(key==='shortName')target.title=target.textContent;
}
function homeScreen(apple){
  const tile=(color,svg)=>`<svg class="app-art" viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" fill="${color}"/>${svg}</svg>`;
  const weather=tile('#3989e6','<circle cx="30" cy="16" r="8" fill="#ffda4b"/><path d="M14 36a7 7 0 0 1-1-14 10 10 0 0 1 19-1 7.5 7.5 0 1 1 1 15Z"/>');
  const notes=tile('#fff','<path fill="#f8bd31" d="M0 0h48v13H0z"/><path stroke="#c3c6d2" stroke-width="1.2" d="M7 21h34M7 28h34M7 35h29"/>');
  const camera=tile('#c4c8cf','<path fill="#292d38" d="M7 19q0-4 4-4h6l3-4h8l3 4h6q4 0 4 4v14q0 4-4 4H11q-4 0-4-4Z"/><circle cx="24" cy="26" r="9" fill="#9097a6"/><circle cx="24" cy="26" r="7" fill="#181f2c"/><circle cx="21" cy="23" r="2" fill="#63799e"/><circle cx="36" cy="19" r="1.7" fill="#ffde93"/>');
  const phone=tile(apple?'#32be5d':'#3976de','<path d="M12 9c-5 4-1 14 7 22 7 7 16 11 20 5l1-3-9-6-4 3c-4-2-7-5-9-9l3-4-6-9Z"/>');
  const chat=tile(apple?'#2bc968':'#4596ef','<path d="M24 10c-9 0-16 6-16 13 0 5 3 9 8 11l-3 5 9-3h2c9 0 16-6 16-13s-7-13-16-13"/>');
  const browser=tile('#fdfdff','<circle cx="24" cy="24" r="19" fill="#419cf0"/><path d="M11 37l10-16L37 11 27 27Z"/><path d="M21 21l16-10-10 16Z" fill="#f34643"/>');
  const music=tile('#ee4262','<path d="M19 14l17-4v20a5 5 0 1 1-3-4.4V17l-11 2.6V34a5 5 0 1 1-3-4.5Z"/>');
  const app=(image,name)=>`<div class="app-tile">${image}<b>${name}</b></div>`;
  return `<div class="phone-bottom ${apple?'ios':'android'}" aria-label="${apple?'iPhone':'Android'} home screen">
    <div class="apps">${app(weather,'Weather')}<div class="app-tile">${storeIcon()}<b data-focus="shortName"><span data-value="shortName" dir="auto"></span></b></div>${app(notes,'Notes')}${app(camera,'Camera')}</div>
    <div class="dots" aria-hidden="true"><i></i><i></i><i></i></div>
    <div class="dock" aria-hidden="true">${phone}${apple?browser+chat:chat+browser}${music}</div>
    ${apple?'':`<div class="phone-search" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/></svg><svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4"/></svg></div>`}
  </div>`;
}
function listingPlacement(key,showLabel=true){
  const f=state.listing,{art}=f,name=esc(f.copy[f.locale].name);
  const panel=(label,html)=>showLabel?`<b class="placement-label">${label}</b>${html}`:html;
  if(key==='launch'){
    const image=builderDesign?.launch?`<img class="launch-image" alt="Opening screen" src="${esc(builderDesign.launch)}">`:`${storeIcon()}<b dir="auto">${name}</b>`;
    return panel('Opening screen',`<div class="app-output"><div class="opening" data-focus="launch">${image}</div></div>`);
  }
  if(key==='push')return panel('Notification',`<div class="app-output"><div class="notification">${storeIcon()}<div><b dir="auto">${name}</b><small>Your Gift is ready.</small></div></div></div>`);
  if(key==='keywords')return panel('App Store search example',`<div class="screen-band" data-focus="keywords">${icon('zoom-in')}<span data-value="keywords" dir="auto"></span></div>`);
  if(key==='search')return panel('App Store search results',`<div class="listing-art" data-focus="search">${art.search?storeMedia(art.search):'Optional search artwork'}</div>`);
  if(key==='banner')return panel('Google Play feature graphic',`<div data-focus="banner">${art.banner?storeMedia(art.banner,'listing-banner'):bannerExample()}</div>`);
  return '';
}
function mountListing(){
  const value=k=>`<span data-value="${k}" dir="auto"></span>`;
  const paragraph=k=>`<div class="review-copy" data-focus="${k}">${value(k)}</div>`;
  resources.innerHTML=`<div class="listing-toolbar"></div>
    <article class="store-preview">
      <div class="listing-sheet" tabindex="0">
        <div class="review-visual">
          <div class="listing-art" data-focus="header" hidden></div>
          <div class="store-identity"><div><h4 data-focus="name">${value('name')}</h4><small data-focus="languages"></small></div><span class="download" aria-hidden="true"></span></div>
          <div class="shots" role="group" aria-label="Screenshots"></div>
        </div>
        <div class="review-details">
          <div class="store-section"><h4 id="description-title"></h4>${paragraph('short')}${paragraph('description')}${paragraph('business')}</div>
          <div class="store-section"><h4>Support and privacy</h4>
            ${['support','website','privacy'].map(k=>`<div class="support-line" data-focus="${k}"><b>${fieldSpecs[k][0]}</b>${value(k)}</div>`).join('')}
          </div>
        </div>
      </div>
      <div class="store-placement"></div>
    </article>`;
}
function revealListingField(sheet,focus){
  if(!focus||!sheet.contains(focus)){sheet.scrollTop=0;return}
  const frame=sheet.getBoundingClientRect(),box=focus.getBoundingClientRect();
  if(box.top<frame.top+10||box.height>frame.height-20)sheet.scrollTop+=box.top-frame.top-14;
  else if(box.bottom>frame.bottom-10)sheet.scrollTop+=box.bottom-frame.bottom+14;
}
function reviewListing(page){
  const f=state.listing,{art,store,locale}=f,apple=store==='apple';
  const steps=listingSteps();
  const pencil=(key,label=fieldSpecs[key]?.[0]||storeArtRules[key][0])=>
    `<button type="button" class="edit-field" data-field="${key}" title="Edit ${label}" aria-label="Edit ${label}">${icon('edit-pencil')}</button>`;
  const extra=(key,label,preview,editLabel=label)=>`<div class="review-extra">
    <div class="extra-label">${label}${pencil(key,editLabel)}</div>${preview}</div>`;
  const text=value=>value?`<div class="extra-value" dir="auto">${esc(value)}</div>`:'<small>Missing</small>';
  const optional=(key,label)=>extra(key,label,art[key]?
    `<div class="listing-art" data-focus="${key}">${storeMedia(art[key])}</div>`:'<small>Not added (optional)</small>');
  const identity=page.querySelector('.store-identity');
  identity.insertAdjacentHTML('beforeend',pencil('icon'));
  const editable=['name','languages','description','business','support','website','privacy'];
  if(!apple)editable.push('short');
  if(apple&&art.header)editable.push('header');
  for(const key of editable){
    page.querySelector(`[data-focus="${key}"]`).insertAdjacentHTML('beforeend',pencil(key,key==='languages'?'Listing languages':undefined));
  }
  const shotsLabel=storeNames[store]+' screenshots';
  page.querySelector('.shots').insertAdjacentHTML('beforebegin',
    `<div class="review-shots-head"><b>${shotsLabel}</b>${pencil(store+'Shots',shotsLabel)}</div>`);
  const placement=page.querySelector('.store-placement');
  placement.innerHTML=`<div class="review-extras">
    <section aria-labelledby="phone-review"><h4 id="phone-review">On the phone</h4>
      ${extra('push','Notification icon',listingPlacement('push',false))}
      ${extra('shortName','Name on the phone',`<div class="phone-label">${storeIcon()}${text(f.shortName)}</div>`)}
      ${extra('launch','Opening screen',listingPlacement('launch',false))}
    </section>
    <section aria-labelledby="apple-review"><h4 id="apple-review">App Store</h4>
      ${extra('keywords','Private keywords',text(f.copy[locale].keywords.split(',').map(term=>term.trim()).join(', ')),'Private App Store keywords')}
      ${apple&&art.header?'':optional('header','Product page header')}
      ${optional('search','Search artwork')}
    </section>
    <section aria-labelledby="google-review"><h4 id="google-review">Google Play</h4>
      ${extra('banner','Feature graphic (banner)',listingPlacement('banner',false),'Google Play feature graphic')}
      ${apple?extra('short','Short description',text(f.copy[locale].short),'Google Play short description'):''}
    </section>
  </div>`;
  for(const button of page.querySelectorAll('.edit-field')){
    button.onclick=()=>{
      const key=button.dataset.field;
      const index=steps.findIndex(item=>item.key===key&&(!item.locale||item.locale===locale));
      f.reviewTarget={key,store};
      visitListing(index,true);
    };
  }
  if(!f.hintShown){
    f.hintShown=true;
    if(!document.body.classList.contains('keyboard')){
      const target=Math.random()<.5?'name':store+'Shots';
      page.querySelector(`[data-field="${target}"]`).classList.add('edit-hint');
    }
  }
}
function listingPreview(step){
  const {key}=step,f=state.listing,{art,store,locale}=f,copy=f.copy[locale];
  const apple=store==='apple',review=key==='review',phone=key==='shortName';
  const selected=phone?(f.phonePreview??store):store;
  const labels=phone?{apple:'iPhone',google:'Android'}:storeNames;
  const [,,example,fixedStore]=listingQuestions[key];
  if(!resources.querySelector('.listing-sheet'))mountListing();
  const page=resources.querySelector('.store-preview'),sheet=page.querySelector('.listing-sheet');
  sheet.querySelectorAll('.edit-field,.review-shots-head').forEach(item=>item.remove());
  sheet.tabIndex=review?-1:0;
  const previous=page.querySelector('.jf-phone-editing');
  if(previous){
    previous.classList.remove('jf-phone-editing');
    delete previous.dataset.currentField;
  }
  page.className=`store-preview ${selected}${phone?' phone-only':''}`;
  page.setAttribute('aria-label',review?'Store page review':labels[selected]+(phone?' home screen':' preview'));
  if(review){
    sheet.setAttribute('role','group');
    sheet.setAttribute('aria-label',labels[selected]+' preview');
  }else{
    sheet.removeAttribute('role');
    sheet.removeAttribute('aria-label');
  }
  sheet.hidden=phone;
  const languageSwitch=review&&Object.keys(f.copy).length>1;
  const guide=review?'':example?`<button class="example-link" id="show-example">${icon('zoom-in')}See an example</button>`:'<b>Preview</b>';
  const title=languageSwitch?`<select id="preview-language" aria-label="Preview language">${Object.keys(f.copy).map(code=>`<option value="${code}" ${code===locale?'selected':''}>${languages[code]}</option>`).join('')}</select>`:guide;
  resources.querySelector('.listing-toolbar').innerHTML=`${title}<div class="store-switch" role="group" aria-label="Preview ${phone?'phone':'store'}">
    ${stores.map(k=>`<button data-store="${k}" aria-pressed="${selected===k}" ${fixedStore&&k!==store?'disabled':''}>${labels[k]}</button>`).join('')}</div>`;
  const header=sheet.querySelector('[data-focus=header]');
  header.hidden=!apple||(!art.header&&key!=='header');
  header.innerHTML=header.hidden?'':art.header?storeMedia(art.header):'Optional header';
  const identity=sheet.querySelector('.store-identity');
  const iconSource=art.icon?.url||(builderDesign?.logo?'builder-logo':app.branding);
  if(identity.dataset.iconSource!==iconSource){
    identity.querySelector('.store-icon')?.remove();
    identity.insertAdjacentHTML('afterbegin',storeIcon());
    identity.dataset.iconSource=iconSource;
  }
  identity.querySelector('.download').textContent=apple?'GET':'Install';
  const codes=[f.primary,...Object.keys(f.copy).filter(code=>code!==f.primary)];
  identity.querySelector('small').textContent=codes.map(code=>languages[code]).join(' · ');
  sheet.querySelector('.shots').dataset.focus=store+'Shots';
  sheet.querySelector('[data-focus=short]').hidden=apple;
  $('description-title').textContent=apple?'Description':'About this app';
  listingShots(store,sheet.querySelector('.shots'));
  page.querySelector('.store-placement').innerHTML=phone?homeScreen(selected==='apple'):listingPlacement(key);
  for(const el of resources.querySelectorAll('[data-value]')){
    const k=el.dataset.value;
    updateListingText(k,localized.includes(k)?copy[k]:f[k]);
  }
  if(!review){
    const focus=page.querySelector(key==='icon'?'.store-identity .store-icon':key==='push'?'.notification .store-icon':`[data-focus="${key}"]`);
    focus.classList.add('jf-phone-editing');
    focus.dataset.currentField=key;
    if(!phone)revealListingField(sheet,focus);
  }else{
    sheet.scrollTop=0;
    reviewListing(page);
    for(const field of sheet.querySelectorAll('.support-line')){
      const k=field.dataset.focus;
      field.classList.toggle('changed',!!state.actionAt&&f[k]!==state.asSent[k]);
    }
  }
  resources.querySelectorAll('[data-store]').forEach(button=>button.onclick=()=>{
    if(phone)f.phonePreview=button.dataset.store;
    else f.store=button.dataset.store;
    listingPreview(step);
    resources.querySelector('[aria-pressed=true]').focus({preventScroll:true});
  });
  if(languageSwitch)$('preview-language').onchange=e=>{
    f.locale=e.target.value;
    listingPreview(step);
    $('preview-language').focus({preventScroll:true});
  };
  if(example)$('show-example').onclick=()=>{
    const [title,caption]=exampleNotes[example];
    showPlacement(examples[example]||examples[selected+example],title+' · Como example',caption);
  };
}
function listingShots(store,shots,listing=state.listing){
  const items=listing.shots[store];
  // Keep the live phone frames mounted until the actual selection changes.
  const signature=JSON.stringify(items.map(item=>typeof item==='number'?item:item.url));
  if(shots.dataset.selection===signature)return;
  shots.dataset.selection=signature;
  shots.replaceChildren();
  for(const item of items){
    const button=document.createElement('button');
    button.className='shot-preview';
    const builtIn=typeof item==='number',title=builtIn?screens[item][1]:item.name;
    button.setAttribute('aria-label',`Preview ${title}`);
    button.innerHTML=builtIn?'<span class="phone" inert></span>':storeMedia(item);
    shots.append(button);
    if(builtIn)mount(button.firstElementChild,item);
    button.onclick=()=>builtIn?enlarge(item):showPlacement(item.url,title,storeNames[store]+' screenshot');
  }
  if(!shots.childElementCount)shots.textContent='Choose a screen to preview it here.';
}
const exampleNotes={
  Name:['Name in the store','The highlighted title is what people search for.'],
  Phone:['Name on the phone','The shorter label sits below the icon after installation.'],
  Icon:['App icon','This is the picture people tap to open the app.'],
  Shots:['Store screenshots','Show the app in use. Put the most useful screens first.'],
  Description:['Full description','Start with the app, then introduce the business.'],
  keywords:['Search keywords','Only Apple sees this field. Separate search terms with commas.'],
  short:['Short description','Google shows this before someone opens the full description.'],
  banner:['Feature graphic','This older example highlights the banner. Google decides where to show it.'],
  header:['Header and search results','The center example is a page header. The outside examples show search artwork.'],
  launch:['Opening screen','This appears briefly when a Member opens the app.'],
  push:['Notification icon','The small icon identifies your business when a notification arrives.']
};
function listingField(key,value){
  const [label,max,type]=fieldSpecs[key];
  const control=document.createElement(['description','business'].includes(key)?'textarea':'input');
  const wrapper=document.createElement('label');
  wrapper.innerHTML=`<span class="field-label">${label}<small></small></span>`;
  control.name=key;
  control.required=true;
  control.dir='auto';
  if(type)control.type=type;
  if(type==='email'){
    control.autocomplete='email';
    control.inputMode='email';
    control.spellcheck=false;
    control.placeholder='hello@business.example';
  }
  if(control.tagName==='TEXTAREA')control.rows=3;
  if(max&&key!=='keywords')control.maxLength=max;
  control.value=value;
  const count=()=>{
    if(!max)return;
    const size=key==='keywords'?new TextEncoder().encode(control.value).length:control.value.length;
    const meter=wrapper.querySelector('small');
    meter.textContent=`${size}/${max}${key==='keywords'?' bytes':''}`;
    meter.classList.toggle('over',size>max);
  };
  control.oninput=()=>{count();control.removeAttribute('aria-invalid');control.removeAttribute('aria-describedby')};
  count();
  wrapper.append(control);
  $('store-fields').append(wrapper);
  return control;
}
function storeError(text,control){
  const error=$('store-error');
  error.hidden=!text;
  error.textContent=text;
  if(control){
    control.setAttribute('aria-invalid','true');
    control.setAttribute('aria-describedby','store-error');
    control.focus();
  }else if(text)error.scrollIntoView({block:'nearest'});
}
const storeArtRules={
  icon:['App icon','Use a square PNG with a solid background, at least 512 × 512 px. For best results, start at 1024 × 1024 px or larger.'],
  banner:['Google Play feature graphic','Use a 1024 × 500 px PNG. Keep the important part centered.'],
  header:['Product page header','3840 × 1646 px. PNG or video.'],
  search:['Search results','3:2, from 1920 × 1280 to 3840 × 2560 px. PNG, JPEG or video.']
};
async function readListingMedia(slot,file){
  const video=/\.(mov|m4v|mp4)$/i.test(file.name);
  const optional=slot==='header'||slot==='search';
  const png=/\.png$/i.test(file.name);
  if(optional&&/\.gif$/i.test(file.name)){
    throw Error('The App Store doesn’t accept GIFs here. Export your animation as a 5–30 second MP4, M4V or MOV video.');
  }
  if(video?!optional:!png&&(!/\.jpe?g$/i.test(file.name)||['icon','banner','header'].includes(slot))){
    throw Error(`Choose a supported file. ${storeArtRules[slot]?.[1]||'Use PNG or JPEG screenshots.'}`);
  }
  if(slot==='google'&&file.size>8*1024*1024)throw Error('Google Play screenshots can be up to 8 MB each.');
  const url=URL.createObjectURL(file);
  try{
    const asset=document.createElement(video?'video':'img');
    if(video){
      asset.preload='metadata';
      await new Promise((resolve,reject)=>{
        asset.onloadedmetadata=resolve;
        asset.onerror=()=>reject(Error('This video won’t preview. Try an MP4 with H.264 video.'));
        asset.src=url;
      });
      if(!Number.isFinite(asset.duration)||asset.duration<5||asset.duration>30)throw Error('Use a video between 5 and 30 seconds.');
    }else{
      const bytes=new Uint8Array(await file.slice(0,26).arrayBuffer());
      if(png?bytes[0]!==137||bytes[1]!==80:bytes[0]!==255||bytes[1]!==216)throw Error('File type doesn’t match the extension. Export the image again.');
      if(png&&bytes[25]!==2)throw Error('Use a 24-bit RGB PNG without transparency or an alpha channel.');
      asset.src=url;
      await asset.decode().catch(()=>{throw Error('This image won’t open. Export it again as a PNG or JPEG.')});
    }
    const w=video?asset.videoWidth:asset.naturalWidth,h=video?asset.videoHeight:asset.naturalHeight;
    const small=Math.min(w,h),big=Math.max(w,h);
    const universal=optional&&!video&&png&&w===5244&&h===2950;
    const dimensions=`${w} × ${h}`;
    if(slot==='apple'&&!['1179x2556','1206x2622','1260x2736','1290x2796','1320x2868','1284x2778','1242x2688','1170x2532','1125x2436','1080x2340'].includes(`${small}x${big}`)){
      throw Error(`${dimensions} px isn’t a supported iPhone size in this demo. Try 1179 × 2556 px, or the landscape equivalent.`);
    }
    if(slot==='google'&&(small<320||big>3840||big>small*2.3))throw Error(`${dimensions} px doesn’t fit Google Play. Try 1080 × 1920 px.`);
    if(!universal&&((slot==='icon'&&(w!==h||w<512))||(slot==='banner'&&(w!==1024||h!==500))||
        (slot==='header'&&(w!==3840||h!==1646))||(slot==='search'&&(w<1920||w>3840||2*w!==3*h)))){
      throw Error(`${dimensions} px doesn’t fit. ${storeArtRules[slot][1]}`);
    }
    return {name:file.name,url,file,video,dimensions,universal,smallIcon:slot==='icon'&&w<1024};
  }catch(error){
    URL.revokeObjectURL(url);
    throw error;
  }
}
function listingAssets(fields){
  return [...Object.values(fields.art),...fields.shots.apple,...fields.shots.google].filter(a=>a?.url);
}
function releaseUnusedAssets(assets){
  // The draft and the original can refer to the same uploaded artwork.
  const keep=new Set([state.listing,state.reviewOriginal,state.asSent].filter(Boolean).flatMap(listingAssets).map(item=>item.url));
  for(const item of assets)if(item?.url&&!keep.has(item.url))URL.revokeObjectURL(item.url);
}
function listingControls(step){
  const {key}=step,draft=state.listing,store=draft.store,apple=store==='apple';
  let fields=$('store-fields');
  const save=$('send').querySelector('.primary');
  function refresh(){
    listingChanged();
    storeError('');
    listingPreview(step);
  }
  function requirements(text){
    fields.insertAdjacentHTML('beforeend',`<details class="media-spec"><summary>${icon('next')}File requirements</summary><p>${text}</p></details>`);
  }
  function button(label,fn,cls='store-link'){
    const el=document.createElement('button');
    el.type='button';el.textContent=label;el.className=cls;el.onclick=fn;
    return el;
  }
  function fileButton(slot,multiple,apply){
    const label=document.createElement('label');
    label.className='file-choose';
    label.textContent=multiple?'Upload screenshots':draft.art[slot]?'Replace file':({icon:'Use my own icon',banner:'Use my own graphic',header:'Add header',search:'Add search artwork'})[slot];
    const input=document.createElement('input');
    input.type='file';input.multiple=multiple;
    input.accept=multiple?'.png,.jpg,.jpeg':slot==='header'?'.png,.mov,.m4v,.mp4':slot==='search'?'.jpg,.jpeg,.png,.mov,.m4v,.mp4':'.png';
    input.setAttribute('aria-label',multiple?'Add custom screenshots':`Choose ${storeArtRules[slot][0]} file`);
    input.onchange=async()=>{
      const files=[...input.files];
      if(!files.length)return;
      storeError('');
      const original=save.innerHTML,added=[];
      save.disabled=true;
      fields.inert=true;
      save.textContent='Checking…';
      try{
        for(const file of files)added.push(await readListingMedia(slot,file));
        if(!fields.isConnected||active!=='listing')return;
        save.innerHTML=original;
        apply(added);
      }catch(error){
        if(fields.isConnected&&active==='listing')storeError(error.message);
      }
      finally{
        releaseUnusedAssets(added);
        fields.inert=false;input.value='';save.disabled=false;
        if(save.textContent==='Checking…')save.innerHTML=original;
      }
    };
    label.append(input);return label;
  }
  function drawArtwork(){
    fields.replaceChildren();
    const file=draft.art[key],optional=key==='header'||key==='search';
    const replace=next=>{
      const old=listingAssets(draft);
      draft.art[key]=next;
      releaseUnusedAssets(old);
      drawArtwork();
      refresh();
    };
    if(file){
      fields.innerHTML=`<div class="saved-art">${esc(file.name)}<small>${file.dimensions} px</small></div>`;
      if(file.smallIcon)fields.insertAdjacentHTML('beforeend','<p class="form-error">This may look blurry. Use a 1024 × 1024 px original if you have one.</p>');
    }
    fields.append(fileButton(key,false,([item])=>replace(item)));
    if(file)fields.append(button(optional?'Remove':'Use app design',()=>replace(null)));
    if(file?.universal){
      const other=key==='header'?'search':'header';
      if(!draft.art[other])fields.append(button('Use for both placements',()=>{draft.art[other]=file;replace(file)}));
    }
    requirements(storeArtRules[key][1]+' Use RGB images without transparency.'+(optional?
      ' One 5244 × 2950 PNG can cover both placements. Keep important details centered. For motion, use separate MP4, M4V or MOV videos, 5–30 seconds at 30 or 60 fps. The App Store doesn’t accept GIFs here. Avoid price claims, web addresses and other store logos.':''));
    if(!draft.editingReview){
      const label=file?'Continue':optional?'Skip for now':key==='icon'?'Use this icon':'Use this graphic';
      save.innerHTML=label+icon('arrow');
    }
  }
  function drawShots(){
    const list=draft.shots[store],limit=apple?10:8;
    fields.replaceChildren();
    function updateShots(){
      drawShots();refresh();
    }
    list.forEach((item,i)=>{
      const row=document.createElement('div');row.className='picker-row';
      const builtIn=typeof item==='number',label=builtIn?screens[item][1]:item.name;
      row.innerHTML=`<span class="slot-number">${i+1}</span>${builtIn?'':storeMedia(item)}<span class="shot-label">${esc(label)}</span>`;
      for(const [direction,delta] of [['earlier',-1],['later',1],['remove',0]]){
        const control=button('',()=>{
          if(delta===0)releaseUnusedAssets(list.splice(i,1));
          else [list[i],list[i+delta]]=[list[i+delta],list[i]];
          updateShots();
        },'');
        control.setAttribute('aria-label',`${direction==='remove'?'Remove':'Move'} ${label}${delta?' '+direction:''}`);
        control.innerHTML=icon(delta?'next':'cross');
        if(delta)control.style.transform=`rotate(${delta*90}deg)`;
        control.disabled=i+delta<0||i+delta>=list.length;
        row.append(control);
      }
      fields.append(row);
    });
    const available=screens.map(([,label],i)=>({label,i})).filter(x=>!list.includes(x.i));
    if(available.length&&list.length<limit){
      const row=document.createElement('div');row.className='picker-row';
      const select=document.createElement('select');select.setAttribute('aria-label','Screen to add');
      for(const {label,i} of available)select.add(new Option(label,i));
      row.append(select,button('Add screen',()=>{list.push(Number(select.value));updateShots()}));fields.append(row);
    }
    fields.append(fileButton(store,true,items=>{
      if(items.length+list.length>limit)throw Error(`Keep up to ${limit} screenshots. Remove some first.`);
      list.push(...items);updateShots();
    }));
    if(list.length!==defaultShots.length||list.some((item,i)=>item!==defaultShots[i])){
      fields.append(button('Reset to app screens',()=>{draft.shots[store]=[...defaultShots];releaseUnusedAssets(list);updateShots()}));
    }
    requirements((apple?'Use 1–10 iPhone images. Recommended: 1179 × 2556 px.':'Use 2–8 phone images. Recommended: 1080 × 1920 px, up to 8 MB each.')+
      ' Use RGB PNG or JPEG images without transparency. Show the app in use without prices, rankings or store badges. Pictures are shared across languages.');
  }
  function drawLanguages(){
    fields.replaceChildren();
    function updateLanguages(){
      draft.locale=draft.primary;
      drawLanguages();
      if(draft.editingReview)updateReviewAction();
      refresh();
    }
    for(const code of Object.keys(draft.copy)){
      const row=document.createElement('div');row.className='lang-row';
      row.innerHTML=`<span>${languages[code]}</span>`;
      if(code===draft.primary)row.insertAdjacentHTML('beforeend','<strong>Primary</strong>');
      else row.append(button('Make primary',()=>{draft.primary=code;updateLanguages()}),button('Remove',()=>{
        delete draft.copy[code];
        updateLanguages();
      }));
      fields.append(row);
    }
    const remaining=Object.keys(languages).filter(code=>!draft.copy[code]);
    if(!remaining.length)return;
    const select=document.createElement('select');select.setAttribute('aria-label','Language to add');
    for(const code of remaining)select.add(new Option(languages[code],code));
    const row=document.createElement('div');row.className='lang-select';
    row.append(select,button('Add language',()=>{
      draft.copy[select.value]={name:app.branding,description:'',business:'',keywords:'',short:''};
      updateLanguages();
    },'secondary'));fields.append(row);
  }
  if(key==='languages')drawLanguages();
  else if(key.endsWith('Shots')){
    fields.innerHTML=`<details class="screen-options"><summary>${icon('next')}Change screenshots or order</summary><div></div></details>`;
    if(draft.editingReview||questionError(step))fields.firstChild.open=true;
    fields=fields.querySelector('div');
    drawShots();
    if(!draft.editingReview)save.innerHTML='Use these screens'+icon('arrow');
  }
  else if(storeArtRules[key])drawArtwork();
  else if(key==='push'||key==='launch'){
    fields.append(button('Change the app icon',()=>visitListing(listingSteps().findIndex(item=>item.key==='icon'),draft.editingReview,draft.editingReview?null:draft.cursor)));
  }
}
// Shared individually named storefronts in Apple's localization and Google Play's free-app tables.
const regionNames=new Intl.DisplayNames(['en'],{type:'region'});
const countryCodes=`AE AG AL AM AO AR AT AU AZ BA BE BF BG BH BJ BM BO BR BS BW BY BZ CA CD CG CH CI CL CM CN CO CR CV CY CZ DE DK DM DO DZ EC EE EG ES FI FJ FM FR GA GB GD GE GH GM GR GT GW HK HN HR HU ID IE IL IN IQ IS IT JM JO JP KE KG KH KN KR KW KY KZ LA LB LC LK LR LT LU LV LY MA MD MK ML MM MN MO MT MU MV MX MY MZ NA NE NG NI NL NO NP NZ OM PA PE PG PH PK PL PT PY QA RO RS RU RW SA SB SC SE SG SI SK SL SN SR SV TC TD TH TJ TM TN TO TR TT TW TZ UA UG US UY UZ VE VG VN VU YE ZA ZM ZW`.split(' ');
const countryName=code=>regionNames.of(code);
const countrySearch=value=>value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f.'’]/g,'').replace(/&/g,'and').trim();
const countryAliases={US:['USA','United States of America'],GB:['UK','Great Britain'],AE:['UAE'],NL:['Holland'],TR:['Turkey','Türkiye'],KR:['Republic of Korea'],MO:['Macau'],CZ:['Czech Republic'],CI:['Ivory Coast'],SA:['KSA']};
const markets=countryCodes.map(code=>({code,name:countryName(code),terms:[countryName(code),...(countryAliases[code]||[])].map(countrySearch)}))
  .sort((a,b)=>a.name.localeCompare(b.name,'en'));
const euCountries=new Set('AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE'.split(' '));
function countryTask(){
  const selected=state.countries;
  work.classList.add('country-step');
  intro('Plan your launch','Choose where Members can download your app. You’ll confirm launch timing with your Como contact by email.');
  append(`<div class="country-picker">
    <div>
      <label for="country-search">Choose one or more countries or regions</label>
      <div class="country-search">
        <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
        <input type="search" id="country-search" aria-label="Search countries or regions" placeholder="Search countries or regions" autocomplete="off" spellcheck="false" aria-controls="country-options">
      </div>
      <div class="sr" id="country-results" role="status"></div>
      <span id="country-keys" class="sr">Use the up and down arrows to move between countries and Space to select or remove one.</span>
      <div id="country-options" role="group" aria-label="Countries and regions" aria-describedby="country-keys" tabindex="-1"></div>
    </div>
    <section class="country-summary" aria-labelledby="country-count">
      <div class="country-app">${storeIcon()}<div><b dir="auto">${esc(state.listing.copy[state.listing.primary].name)}</b><small>App Store and Google Play</small></div></div>
      <h4 id="country-count" aria-live="polite"></h4>
      <div id="country-selection"></div>
      <p class="hint">Both stores use only the countries and regions you select. Availability depends on a Member’s store account country, not their current location.</p>
      <details id="country-disclosure" hidden>
        <summary>${icon('next')}What the stores show publicly</summary>
        <p class="hint" id="eu-trader">In the EU, Apple displays a verified trader’s address, phone number and email on the app page.</p>
        <p class="hint">In the European Economic Area and the UK, Google Play shows whether the developer is a trader. Check your declaration in your developer account.</p>
      </details>
    </section>
  </div>`);
  primary('Continue to review',()=>{
    if(!selected.size||!canPlan())return;
    state.planReady=true;
    showTask('send');
  });
  const search=$('country-search'),options=$('country-options'),selection=$('country-selection');
  const nextButton=$('send').querySelector('.primary');
  function updateSelection(){
    nextButton.disabled=!selected.size;
    $('country-count').textContent=selected.size?`${selected.size} selected`:'No countries selected yet';
    selection.innerHTML=[...selected].map(code=>`<button type="button" data-code="${code}" aria-label="Remove ${esc(countryName(code))}">${esc(countryName(code))}${icon('cross')}</button>`).join('');
    const eu=[...selected].some(code=>euCountries.has(code));
    $('eu-trader').hidden=!eu;
    $('country-disclosure').hidden=!eu&&!['GB','NO','IS'].some(code=>selected.has(code));
  }
  function changeSelection(code,checked){
    if(checked)selected.add(code);
    else selected.delete(code);
    state.planReady=false;
    updateSelection();
    rail();
    saveProgress();
  }
  function filter(){
    const query=countrySearch(search.value);
    const exact=m=>m.code===query.toUpperCase()||m.terms.includes(query);
    const matches=markets.filter(m=>exact(m)||m.terms.some(term=>term.includes(query)));
    if(query)matches.sort((a,b)=>Number(exact(b))-Number(exact(a)));
    $('country-results').textContent=query?`${matches.length} results`:'';
    options.innerHTML=matches.map(({code,name},i)=>
      `<label><input type="checkbox" value="${code}" tabindex="${i?-1:0}" ${selected.has(code)?'checked':''}>${esc(name)}</label>`).join('')||
      '<p class="hint">No match. Try another name or ask your Como contact about this country.</p>';
    options.scrollTop=0;
  }
  search.oninput=filter;
  search.onkeydown=e=>{
    if(e.key==='ArrowDown'&&options.querySelector('input')){
      e.preventDefault();
      options.querySelector('input[tabindex="0"]').focus();
    }
  };
  options.onfocusin=e=>{
    if(e.target===options)return;
    options.querySelector('input[tabindex="0"]').tabIndex=-1;
    e.target.tabIndex=0;
  };
  options.onkeydown=e=>{
    if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;
    e.preventDefault();
    const row=e.target.parentElement;
    if(e.key==='ArrowUp'&&!row.previousElementSibling)return search.focus();
    const nextRow=e.key==='ArrowDown'?row.nextElementSibling:row.previousElementSibling;
    nextRow?.querySelector('input').focus();
  };
  options.onchange=e=>changeSelection(e.target.value,e.target.checked);
  selection.onclick=e=>{
    const button=e.target.closest('button');
    if(!button)return;
    const box=options.querySelector(`input[value="${button.dataset.code}"]`);
    if(box)box.checked=false;
    changeSelection(button.dataset.code,false);
    search.focus();
  };
  filter();
  updateSelection();
}
function captureReceipt(at,id=null){
  const f=state.listing;
  state.opsLocale=f.primary;
  state.receipt={id,at,icon:storeIcon(),design:{...app},name:f.copy[f.primary].name,shortName:f.shortName,
    countries:[...state.countries].map(countryName).join(', '),
    languages:Object.keys(f.copy).map(code=>languages[code]).join(', ')};
}
function acceptChanges(at,id){
  const prior=state.asSent;
  const {design:submitted,at:firstSent}=state.receipt;
  captureReceipt(firstSent,id);
  state.receipt.design=submitted;
  state.receipt.icon=storeIcon(submitted.branding);
  state.revision={at,changes:state.changes};
  state.asSent=null;
  state.actionAt=null;
  state.reviewStartedAt=null;
  state.changes=[];
  state.confirmed=true;
  releaseUnusedAssets(listingAssets(prior));
}
function receiptTime(label,date){
  return `<time datetime="${date.toISOString()}">${label} ${esc(date.toLocaleString('en',{dateStyle:'medium',timeStyle:'short'}))}</time>`;
}
function bothStoresLive(){
  return stores.every(key=>state.live[key]);
}
function liveAppRecord({receipt,live,listing}){
  return {
    live,app,name:receipt.name,countries:receipt.countries,
    logo:listing.art.icon?.file||builderDesign?.logo,
    copy:listing.copy[listing.primary],shots:listing.shots,design:receipt.design,
    screens:screens.map(([key,label])=>({key,label})),
  };
}
function enterEditor(){
  location.assign(`../?flow=edit${demoMode?'&launch=demo':''}`);
}
function launchProgress(){
  if(state.actionAt)return {label:'Action needed',title:'Your store page needs an update',update:'Update requested',at:state.actionAt};
  if(bothStoresLive())return {label:'Live in both stores',title:'Your app is live!',update:'Confirmed live',at:new Date(Math.max(...Object.values(state.live)))};
  if(state.testedAt)return {label:'Launch in progress',title:'Your launch is in progress',update:'Testing completed',at:state.testedAt};
  if(state.buildStartedAt)return {label:'In preparation',title:'Como is preparing your app',update:'Preparation started',at:state.buildStartedAt};
  if(state.approvedAt)return {label:'Como review complete',title:'Como has reviewed your app',update:'Review completed',at:state.approvedAt};
  if(state.reviewStartedAt)return {label:'In review with Como',title:'Como is reviewing your app',update:'Review started',at:state.reviewStartedAt};
  if(state.revision)return {label:'Changes sent to Como',title:'Changes sent to Como',update:'Sent',at:state.revision.at};
  return {label:'Sent to Como',title:state.hasReturned?'Your app is with Como':'Sent to Como for review'};
}
function launchReceipt(progress){
  const r=state.receipt;
  append(`<div class="receipt-emblem" aria-hidden="true">${r.icon}${mark('clock','wait')}</div>
    <h3>${progress.title}</h3>
    <p class="sent-for"><bdi>${esc(r.name)}</bdi></p>
    ${receiptTime(progress.update,progress.at)}
    <p class="follow-up">Como has finished testing your app. We’ll share both download links here when your app is available in both stores.</p>
    <p class="progress-note">${icon('mail-outline')}<span>Your Como contact will email you about the launch and training. There’s nothing to do in Builder right now.</span></p>
    <details><summary>${icon('next')}View launch details</summary><dl>
      <div><dt>First sent to Como</dt><dd>${receiptTime('',r.at)}</dd></div>
      ${state.revision?`<div><dt>Last changes</dt><dd>${receiptTime('',state.revision.at)}</dd></div>`:''}
      <div><dt>Countries and regions</dt><dd>${esc(r.countries)}</dd></div>
    </dl></details>`);
  work.querySelector('details').ontoggle=e=>{
    if(e.target.open)e.target.scrollIntoView({block:'nearest'});
  };
  primary('Back to Builder',review);
}
function receiptTask(){
  const r=state.receipt,progress=launchProgress(),{title,update,at}=progress;
  work.classList.add('receipt');
  if(state.testedAt)return launchReceipt(progress);
  if(state.actionAt){
    append(`<div class="receipt-emblem" aria-hidden="true">${r.icon}${mark('warn','need')}</div>
      <h3>${title}</h3>
      <p class="sent-for"><bdi>${esc(r.name)}</bdi> · App Store and Google Play</p>
      ${receiptTime(update,at)}
      <p class="follow-up">Your Como contact has paused the review. Nothing has been sent to Apple or Google.</p>
      <div class="correction-summary">${icon('mail-outline')}<span><b>Check your email from Como</b>Open your store page and use the pencil beside the detail mentioned in the email.</span></div>
      ${state.changes.length?'<p class="correction-hint">Your edits are saved in Builder. Open your store page to send them to Como.</p>':''}`);
    primary(state.changes.length?'Review changes':'Open store page',()=>visitListing(listingSteps().length-1));
    $('send').insertAdjacentHTML('beforeend','<button class="text" id="correction-back">Back to Builder</button>');
    $('correction-back').onclick=review;
    return;
  }
  const justReturned=state.revision&&!state.reviewStartedAt;
  append(`<div class="receipt-emblem" aria-hidden="true">${r.icon}${state.hasReturned&&!justReturned?mark('clock','wait'):mark('check')}</div>
    <h3>${title}</h3>
    <p class="sent-for"><bdi>${esc(r.name)}</bdi> · App Store and Google Play</p>
    ${state.revision?'':receiptTime(state.hasReturned?'Sent to Como':'',r.at)}
    ${at?receiptTime(update,at):''}
    ${justReturned?`<p class="updated-details"><b>Updated:</b> ${esc(state.revision.changes.join(', '))}</p>
      <p class="follow-up">Your Como contact will check the changes. There’s nothing else you need to do right now.</p>
      <p>Nothing has been sent to Apple or Google.</p>`:
    `<p class="follow-up">${state.approvedAt?`${state.buildStartedAt?'Our team is building and testing your app.':'Next, our team will build and test your app.'} We’ll wait for you to confirm launch timing by email before we submit to Apple or Google.`:'You’re all set for now. Your Como contact will email you to plan training and confirm when to send your app to the stores.'}</p>
    <p>We’ll let you know when your app is live.</p>`}
    <details><summary>${icon('next')}View submission details</summary><dl>
      ${r.id?`<div><dt>Request</dt><dd>${esc(r.id)}</dd></div>`:''}
      ${state.revision?`<div><dt>First sent</dt><dd>${receiptTime('',r.at)}</dd></div>
        <div><dt>Last changes</dt><dd>${receiptTime('',state.revision.at)}</dd></div>`:''}
      <div><dt>Store name</dt><dd dir="auto">${esc(r.name)}</dd></div>
      <div><dt>Name on the phone</dt><dd dir="auto">${esc(r.shortName)}</dd></div>
      <div><dt>Listing languages</dt><dd>${esc(r.languages)}</dd></div>
      <div><dt>Countries and regions</dt><dd>${esc(r.countries)}</dd></div>
    </dl></details>`);
  const details=work.querySelector('details');
  details.ontoggle=()=>{if(details.open)details.scrollIntoView({block:'nearest'})};
  primary('Back to Builder',review);
}
function celebrateSend(){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const emblem=work.querySelector('.receipt-emblem');
  for(const side of [-1,1]){
    for(const [i,[x,y]] of [[54,-31],[72,-12],[93,-32],[111,0],[85,8],[58,23]].entries()){
      const piece=document.createElement('i');
      piece.className='paper';
      piece.style.cssText=`--x:${side*x}px;--y:${y}px;--spin:${side*(30+i*53)}deg;--delay:${(i%3)*50}ms`;
      piece.onanimationend=e=>{if(e.animationName==='settle')piece.remove()};
      emblem.prepend(piece);
    }
  }
}
function sendTask(){
  if(sentToComo())return receiptTask();
  intro('Review &amp; send',`Check the launch details for <bdi>${esc(state.listing.copy[state.listing.primary].name)}</bdi>. Both listings go to Como for review, not to Apple or Google.`);
  const countries=`<div class="country-line"><dt>Countries and regions</dt><dd>${esc([...state.countries].map(countryName).join(', '))}<button id="edit-countries" aria-label="Edit countries and regions">${icon('edit-pencil')}</button></dd></div>`;
  append(`<dl>${countries}${stores.map(k=>`<div><dt>${storeNames[k]}</dt><dd>Ready to send</dd></div>`).join('')}</dl>`);
  append(`<p class="note launch-email">${icon('mail-outline')}<span>Your Como contact will email you about launch timing. We’ll wait for your confirmation before submitting to either store.</span></p>`);
  $('edit-countries').onclick=()=>showTask('plan');
  append('<p id="archive-error" class="submission-error" role="alert" hidden></p>');
  primary('Send to Como for review',sendListings);
}
function submissionData(listing,at){
  return {app:state.receipt?.design||app,listing,countries:[...state.countries].map(countryName),
    project:state.project,at,requestId:state.receipt?.id};
}
function sampleSubmission(){
  if(state.receipt&&!state.receipt.id)return submissionData(state.asSent||state.listing,state.receipt.at);
}
function showSubmittedFiles(event){
  guidedArchive.show(state.receipt.id,event.currentTarget,sampleSubmission());
}
async function sendListings(event){
  const returning=!!state.actionAt;
  if(returning?!state.changes.length||state.reviewOriginal:!canSend())return;
  const send=event.currentTarget,original=send.innerHTML,at=new Date();
  const page=document.querySelector('main'),footer=document.querySelector('.lab');
  const error=$(returning?'store-error':'archive-error');
  error.hidden=true;
  send.textContent='Saving submission…';
  page.inert=footer.inert=true;
  try{
    const id=await guidedArchive.save(submissionData(state.listing,at),sampleSubmission());
    if(returning)acceptChanges(at,id);
    else captureReceipt(at,id);
  }catch(problem){
    error.textContent=`Nothing was sent. Couldn’t save the files in this browser. ${problem.message}`;
    error.hidden=false;
    send.innerHTML=original;
    return;
  }finally{
    page.inert=footer.inert=false;
    if(!error.hidden)error.scrollIntoView({block:'nearest'});
  }
  showTask('send');
  if(!returning&&event.detail)celebrateSend();
}
const help={
  overview:'You can work on both developer accounts and Cloud & Firebase in parallel. Choose “Review my app” to check your screens at any time.',
  accounts:'Choose Yes if your business already has a developer account for that store. Choose Not sure if someone else managed it. These answers only tailor the guidance. They don’t verify an account or give Como access.',
  apple:'Check your Apple Developer membership with the account holder. If you need help with the invitation, ask your Como contact to confirm the address and permissions.',
  google:'Look for open requests on Play Console Home. If someone else manages your website, they may need to approve the request in Search Console.',
  cloud:'Check that Google Cloud and Firebase show the same project ID. Use one project for both.',
  access:'Your Como contact checks the store invitations and project access. If an invitation has expired, ask which one to resend.',
  listing:'The blue outline shows what you’re changing. You can go back without losing your work. Confirming your store page doesn’t send or publish anything.',
  plan:'Choose the countries or regions where Members have their store accounts. This does not change your listing languages. If a country is missing, ask your Como contact to check availability.',
  send:'Your Como contact reviews each listing before our submission team starts. Reply to their email to confirm launch timing. Apple and Google review apps separately, so your app may appear in each store on a different day.'
};
const mailDialog=$('support-mail');
const supportContacts=[
  ['USA','usasupport@como.example'],
  ['France','frsupport@como.example'],
  ['UK','uksupport@como.example'],
  ['EMEA / GCC / APAC','emeasupport@como.example'],
  ['Genius Loyalty Support','hrposloyalty@como.example']
];
function openSupportEmail(){
  const context=active==='cloud'?cloudPages[state.cloudPage].label:work.querySelector('h3').textContent;
  const subject=`App Builder: ${names[active]} — ${context}`;
  const body=`Hello Como Support,\r\n\r\nI need help with ${names[active]} in App Builder.\r\nCurrent step: ${context}\r\nWhat I see on my screen: `;
  $('help').hidePopover();
  $('mail-context').textContent=`${names[active]}: ${context}`;
  $('mail-contacts').replaceChildren(...supportContacts.map(([label,address])=>{
    const a=document.createElement('a');
    a.href=`mailto:${address}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    a.title=address;
    a.innerHTML=label+icon('external');
    return a;
  }));
  mailDialog.showModal();
}
$('email-help').onclick=openSupportEmail;
mailDialog.querySelector('button').onclick=()=>mailDialog.close();
mailDialog.onclick=e=>{if(e.target===mailDialog)mailDialog.close()};
function supportForm(){
  const context=work.querySelector('h3').textContent;
  const step=active+':'+context;
  const support=$('support');
  if(state.requests.has(step)){
    support.innerHTML=`<strong>Help request prepared</strong><p role="status">${esc(context)}${state.requests.get(step).screenshot?' · Sample screenshot attached':''}</p><small>Demo only. Nothing was sent.</small><button class="text">Edit request</button>`;
    support.querySelector('button').onclick=()=>{
      const previous=state.requests.get(step);
      state.requests.delete(step);
      draft(previous);
      support.querySelector('select').focus();
    };
    return;
  }
  function draft({reason='',screenshot=false}={}){
    support.innerHTML=`<form novalidate>
      <label>What’s happening?
        <select required name="reason">
          <option value="">Choose an issue</option>
          <option>My screen looks different</option>
          <option>I don’t have access</option>
          <option>I need help with this step</option>
        </select>
      </label>
      <p id="reason-error" role="alert" hidden>Choose an issue so we know how to help.</p>
      <small>We’ll include this step: ${esc(context)}.</small>
      <button class="text" type="button" id="attach-shot"></button>
      <img hidden alt="Example screenshot for the support request">
      <small>Optional. Never include keys, passwords, codes or ID documents.</small>
      <button class="primary">Send help request</button>
      <small>Demo only. Nothing is sent.</small>
    </form>`;
    const form=support.querySelector('form'), select=form.elements.reason;
    select.value=reason;
    select.onchange=()=>{
      $('reason-error').hidden=true;
      select.removeAttribute('aria-invalid');
      select.removeAttribute('aria-describedby');
    };
    const img=form.querySelector('img');
    img.src=work.querySelector('.example:not(.identity,.payment,.signin) img')?.src||(active==='google'?media.verify:active==='cloud'?media.picker:active==='apple'?appleWide.account:media.home);
    function update(){
      img.hidden=!screenshot;
      $('attach-shot').textContent=screenshot?'Remove screenshot':'Add sample screenshot';
    }
    $('attach-shot').onclick=()=>{screenshot=!screenshot;update()};
    form.onsubmit=e=>{
      e.preventDefault();
      if(!select.value){
        $('reason-error').hidden=false;
        select.setAttribute('aria-invalid','true');
        select.setAttribute('aria-describedby','reason-error');
        select.focus();
        return;
      }
      state.requests.set(step,{reason:select.value,screenshot});
      supportForm();
      support.querySelector('button').focus();
    };
    update();
  }
  draft();
}
$('help').addEventListener('beforetoggle',event=>{
  if(event.newState==='open'){
    $('get-help').focus({preventScroll:true});
    supportForm();
  }
});
$('help').addEventListener('keydown',event=>{
  if(event.key!=='Tab')return;
  const controls=$('help').querySelectorAll('button,select');
  const first=controls[0],last=controls[controls.length-1];
  if(event.target===(event.shiftKey?first:last)){
    event.preventDefault();
    (event.shiftKey?last:first).focus();
  }
});
function showTask(key){
  const receipt=key==='send'&&sentToComo();
  if(key==='contact')return edit('contact');
  if(key==='accounts'&&!initialCheck()&&!canReviseAnswers())return;
  if(!['overview','accounts'].includes(key)&&status(key)[0]==='lock')return;
  if(key!=='listing')endReviewEdit();
  stopMedia();
  $('help').hidePopover();
  active=key;
  drawer.classList.toggle('listing-mode',key==='listing');
  drawer.classList.toggle('final-mode',key==='plan'||(key==='send'&&!receipt));
  if(receipt)design.open=!compact.matches;
  $('step-head').hidden=receipt||(!['accounts','cloud','plan','send','listing'].includes(key)&&!stores.includes(key));
  providerProgress(key);
  if(!$('step-head').hidden){
    const destination=key==='listing'?(state.listing.cursor?'Previous step':'Como access check'):
      key==='plan'?'Store page':key==='send'?(sentToComo()?'Store page':names.plan):key==='cloud'?(state.cloudTrail.length?'Previous step':'Launch overview'):
      key==='accounts'?'Launch overview':storeTrail(key).length?'Previous step':canReviseAnswers()?'Account answers':'Launch overview';
    $('back-step').innerHTML=icon('next')+destination;
  }
  $('drawer-title').textContent=receipt?'Launch status':names[key];
  $('help').querySelector('b').textContent=$('drawer-title').textContent;
  const inReview=key==='listing'&&listingSteps()[state.listing.cursor].key==='review';
  $('help').querySelector('p').textContent=key==='google'&&storePage(key)==='approved'?
    'If you’re missing the invitation email address or permission list, ask your Como contact before sending. Don’t copy the example address or access settings.':receipt&&state.testedAt?
    'Your Como contact coordinates timing by email. Both store links will appear together when the app is available.':inReview&&state.actionAt?
    'Use a pencil to edit each detail. Save & return updates your draft only. When you’re done, choose Send changes to Como.':inReview?
    'Use a pencil to edit a detail. Choose Save & return to keep your changes, or Cancel to discard them. Confirming your store page doesn’t send anything.':help[key];
  const stage=resources.parentElement;
  stage.classList.remove('handoff-state');
  stage.classList.toggle('reviewing',inReview);
  if(inReview)resources.after($('send'));
  else if($('send').parentElement===stage)work.after($('send'));
  $('send').replaceChildren();
  work.classList.remove('welcome','account-check','apple-steps','play-steps','cloud-steps','listing','country-step','receipt');
  work.replaceChildren();
  if(key!=='listing')resources.replaceChildren();
  if(stores.includes(key))storeTask(key);
  else ({overview,accounts:accountCheck,cloud:cloudTask,access:accessTask,listing:listingTask,plan:countryTask,send:sendTask})[key]();
  rail();
  scroller.scrollTop=0;
  drawer.inert=false;drawer.classList.add('open');
  const title=work.querySelector('h3');
  title.tabIndex=-1;
  if(!$('provider-progress').hidden)title.setAttribute('aria-describedby','provider-title provider-stages provider-remaining step-progress');
  const target=inReview&&state.listing.reviewTarget&&resources.querySelector(`[data-field="${state.listing.reviewTarget.key}"]`);
  if(target){
    target.focus({preventScroll:true});
    target.scrollIntoView({block:'nearest'});
  }else title.focus({preventScroll:true});
  if(inReview)delete state.listing.reviewTarget;
  const playMoment=storePage('google')==='approved'?'googleInvite':state.google==='agency'?'E':state.google==='waiting'?'pending':
    ['website','ask','retry'].includes(playPage())?'website':state.google==='existing'?'verify':'play';
  const moments={overview:'C',accounts:'check',apple:state.apple==='invited'||state.apple==='done'?'handoff':'D',listing:inReview?'storeReview':'G',plan:'H',send:sentToComo()?'I':'reviewSend',access:'F',google:playMoment,
    cloud:['cloud','firebase','permissions'][cloudPages[state.cloudPage].stage]};
  setMoment(receipt&&state.hasReturned?'launchStatus':moments[key]||'D');
}
$('back-design').onclick=review;
$('open-status').onclick=()=>prepare('send');
$('back-step').onclick=previousStep;
function toggleOperations(open){
  $('ops').hidden=!open;
  document.querySelector('.top').hidden=open;
  document.querySelector('main').hidden=open;
  if(!open)$('ops-record').replaceChildren();
}
async function showArchive(record,current){
  const search=record.querySelector('input[type=search]'),result=record.querySelector('[role=status]');
  const body=record.querySelector('tbody');
  let files;
  try{
    files=await guidedArchive.list();
  }catch(error){
    result.textContent=`Couldn’t load saved files: ${error.message}`;
    return;
  }
  if(!body.isConnected)return;
  for(const item of files){
    if(item.id===current.id){
      body.rows[0].dataset.businessName=item.businessName;
      body.rows[0].querySelector('.ops-file').textContent=`Files (${item.count})`;
      continue;
    }
    const row=body.insertRow();
    row.innerHTML=`<th scope="row"><bdi>${esc(item.name)}</bdi><br><small>${esc(item.business)} · ${esc(item.id)}</small></th>
      <td data-label="Sent to Como">${receiptTime('',new Date(item.at))}</td>
      <td data-label="Stores">${item.ready.map(key=>storeNames[key]).join(', ')}</td>
      <td data-label="Launch status">Archived</td><td data-label="Next action">Original files retained</td>
      <td data-label="Assets"></td>`;
    row.dataset.businessName=item.businessName;
    const button=document.createElement('button');
    button.className='ops-file';
    button.textContent=`Files (${item.count})`;
    button.onclick=()=>guidedArchive.show(item.id,button);
    row.lastElementChild.replaceChildren(button);
  }
  function filter(){
    const query=search.value.trim().toLowerCase();
    let count=0;
    for(const row of body.rows){
      row.hidden=!`${row.cells[0].textContent} ${row.dataset.businessName||''}`.toLowerCase().includes(query);
      if(!row.hidden)count++;
    }
    result.textContent=count?`${count} ${count===1?'request':'requests'}`:'No matching requests.';
  }
  search.oninput=filter;
  filter();
}
function availabilityPanel(){
  if(!state.testedAt)return `<section>
    <div class="ops-between"><h3>Store availability</h3><span class="ops-tag hold">On hold</span></div>
    <p>Confirm timing with the Merchant by email before submitting. Testing alone doesn’t make the app live.</p>
  </section>`;
  const ready=bothStoresLive();
  return `<section id="availability">
    <div class="ops-between" tabindex="-1"><h3>Store availability</h3><span class="ops-tag ${ready?'done':''}">${ready?'Both live':Object.keys(state.live).length?'1 of 2 live':'Not confirmed'}</span></div>
    ${ready?'':'<p>Check timing with the CSM in the launch email thread. Mark a store live only after verifying that Members can download the app there.</p>'}
    ${stores.map(key=>`<div class="availability-row"><div><b>${storeNames[key]}</b>${state.live[key]?receiptTime('Confirmed',state.live[key]):''}</div>
      ${state.live[key]?`<span class="ops-tag done">${icon('check')}Live</span>`:`<button type="button" data-live="${key}" aria-label="Mark ${storeNames[key]} live">Mark live</button>`}</div>`).join('')}
    <p class="launch-next" role="status">${icon(ready?'mail-outline':'clock')}<span>${ready?'<b>CSM: email the Merchant</b>Both links are visible in Builder. Share the launch news, invite feedback and coordinate training. No email was sent automatically.':'<b>Merchant view: Launch in progress</b>Builder keeps both links hidden until both stores are live.'}</span></p>
  </section>`;
}
function openOperations(view='process'){
  $('help').hidePopover();
  toggleOperations(true);
  $('simulate').hidden=false;
  $('demo-note').hidden=true;
  $('simulate').textContent='Merchant view';
  const r=state.receipt,f=state.asSent||state.listing,record=$('ops-record');
  const progress=launchProgress();
  const received=state.revision&&!state.reviewStartedAt&&!state.actionAt;
  for(const tab of $('ops').querySelectorAll('[data-view]')){
    if(tab.dataset.view===view)tab.setAttribute('aria-current','page');
    else tab.removeAttribute('aria-current');
    tab.onclick=()=>openOperations(tab.dataset.view);
  }
  setMoment('csm',view);
  $('ops-page').scrollTop=0;
  if(view==='queue'){
    const remaining=stores.filter(key=>!state.live[key]);
    const nextAction=bothStoresLive()?'CSM: Email the Merchant':
      state.testedAt?`Submission team: Verify ${remaining.map(k=>storeNames[k]).join(' and ')}`:
      received?'CSM: Review changes':state.actionAt?'Merchant: Update store page':
      state.buildStartedAt?'Submission team: Build and test both versions':state.approvedAt?'Submission team: Start preparation':
      state.reviewStartedAt?'CSM: Review both listings':'CSM: Start review';
    const label=received?'Changes received':remaining.length===1?'1 of 2 live':progress.label;
    record.innerHTML=`<h2 tabindex="-1">All submissions</h2>
      <div class="ops-filter"><input type="search" aria-label="Search by business, ID or request" placeholder="Search by business, ID or request"><small role="status">Loading submissions…</small></div>
      <table><thead><tr><th>Business</th><th>Sent to Como</th><th>Stores</th><th>Launch status</th><th>Next action</th><th>Assets</th></tr></thead>
      <tbody><tr><th scope="row"><button class="ops-link" id="ops-open"><bdi>${esc(r.name)}</bdi>${icon('next')}</button><br><small>48213 · ${r.id?esc(r.id):'Sample'}</small></th>
      <td data-label="Sent to Como">${receiptTime('',state.revision?.at||r.at)}</td><td data-label="Stores">App Store and Google Play</td>
      <td data-label="Launch status"><span class="ops-tag ${bothStoresLive()?'done':''}">${label}</span></td><td data-label="Next action">${nextAction}</td>
      <td data-label="Assets"><button id="submitted-files" class="ops-file">${r.id?'Files':'Sample files'}</button></td></tr></tbody></table>
      <p>Files are saved in this browser only. <a href="./index.html?view=ops">Open the earlier Operations demo</a></p>`;
    $('ops-open').onclick=()=>openOperations();
    $('submitted-files').onclick=showSubmittedFiles;
    showArchive(record,r);
    record.querySelector('h2').focus({preventScroll:true});
    return;
  }
  const data=view==='data';
  const row=(label,val)=>`<div><dt>${label}</dt><dd dir="auto">${esc(val)}</dd></div>`;
  record.innerHTML=`<div class="ops-business">${r.icon}<div><h2 tabindex="-1"><bdi>${esc(r.name)}</bdi></h2>
    <small>Business 48213${r.id?' · '+esc(r.id):''}</small>${receiptTime(state.revision?'First sent to Como':'Sent to Como',r.at)}</div>
    <button id="submitted-files" class="ops-file">${r.id?'Submitted files':'Sample files'}</button></div>
    <div class="ops-columns">
      <section class="ops-panel">
        <div class="ops-between"><h3>Submitted listings</h3>
          ${Object.keys(f.copy).length>1?`<select id="ops-locale" aria-label="Listing language">${Object.keys(f.copy).map(code=>`<option value="${code}">${esc(languages[code])}</option>`).join('')}</select>`:`<small>${esc(r.languages)}</small>`}
        </div>
        <div class="ops-stores">${stores.map(k=>`<button data-platform="${k}">${storeNames[k]} (${f.shots[k].length})</button>`).join('')}</div>
        <div class="ops-shots" role="group" aria-label="Submitted screenshots"></div>
        <div id="ops-copy"></div>
        <div class="public-address"><span>Public support email</span><bdi>${esc(f.support)}</bdi></div>
      </section>
      <div class="ops-panel" id="ops-side"></div>
    </div>`;
  const side=$('ops-side');
  $('submitted-files').onclick=showSubmittedFiles;
  async function updateProcess(changes,sectionIndex){
    const next={...state,...changes};
    const live=changes.live&&stores.every(key=>next.live[key]);
    const footer=document.querySelector('.lab');
    $('ops').inert=footer.inert=true;
    try{
      // Commit the editor handoff and the second store update together before showing success.
      if(!demoMode||live)await fileStore.run('readwrite',store=>{
        let request;
        if(!demoMode)request=store.put({app,state:next,active,view},progressKey);
        if(live)request=store.put(liveAppRecord(next),fileStore.liveKey(demoMode));
        return request;
      });
    }catch(error){
      storageError(error);
      return;
    }finally{
      $('ops').inert=footer.inert=false;
    }
    $('progress-error').hidden=true;
    state=next;
    showProcess();
    const section=side.children[sectionIndex];
    section.querySelector('.ops-between').focus({preventScroll:true});
    section.scrollIntoView({block:'nearest'});
  }
  if(data){
    side.innerHTML=`<h3>Application data</h3><dl>
      ${row('Store name',r.name)}${row('Name on the phone',r.shortName)}
      ${row('Countries and regions',r.countries)}${row('Listing languages',r.languages)}
      ${row('Public support email',f.support)}${row('Support website',f.website)}${row('Privacy policy',f.privacy)}
      ${row('Firebase project',state.project)}${row('Como access','Confirmed')}
      </dl><button class="ops-link" id="ops-process">Process status${icon('next')}</button>`;
    $('ops-process').onclick=()=>openOperations();
  }else showProcess();
  function showProcess(){
    const reviewing=!!state.reviewStartedAt,approved=!!state.approvedAt,building=!!state.buildStartedAt;
    side.innerHTML=`<section>
      <div class="ops-between" tabindex="-1"><h3>CSM review</h3><span class="ops-tag ${state.actionAt?'hold':approved?'done':''}">${state.actionAt?'Action needed':approved?'Approved for preparation':reviewing?'In review':received?'Changes received':'Awaiting review'}</span></div>
      ${state.revision&&!state.actionAt&&!approved?`<p><b>Updated:</b> ${esc(state.revision.changes.join(', '))}</p>
        <div class="update-time">${receiptTime('Received',state.revision.at)}</div>`:''}
      ${state.actionAt?`<p><b>Waiting for the Merchant</b></p>
        <p>Send the details in your existing launch email thread. The Merchant sees “Action needed” in Builder. No email was sent automatically.</p>
        ${receiptTime('Marked',state.actionAt)}`:approved?receiptTime('Approved',state.approvedAt):`<p>Check both listings and the launch countries. Approval lets the submission team build and test, not submit to the stores.</p>
        <p><b>Countries and regions:</b> ${esc(r.countries)}</p>
        ${reviewing?'<p>Need a correction? Mark the status here, then email the Merchant separately.</p>':''}
        <div class="correct-actions"><button class="ops-action" id="ops-review">${reviewing?'Approve for preparation':received?'Review changes':'Start review'}</button>
        ${reviewing?'<button class="ops-action flag-request" id="ops-flag">Mark action needed</button>':''}</div>`}
    </section>
    <section>
      <div class="ops-between" tabindex="-1"><h3>Submission team</h3><span class="ops-tag ${state.testedAt?'done':''}">${state.actionAt?'Paused':state.testedAt?'Testing complete':building?'In preparation':approved?'Ready to prepare':'Waiting for CSM'}</span></div>
      ${state.testedAt?receiptTime('Completed',state.testedAt):building?
        `${receiptTime('Started',state.buildStartedAt)}<p>Once both builds pass testing, post the update for the CSM. Builder will show “Launch in progress”.</p><button class="ops-action" id="ops-tested">Mark testing complete</button>`:
        approved?'<p>Prepare the iOS and Android builds and test them. You can start while the CSM confirms timing.</p><button class="ops-action" id="ops-build">Start build and testing</button>':'<p>Preparation starts after the CSM approves both listings.</p>'}
    </section>
    ${availabilityPanel()}`;
    if($('ops-flag'))$('ops-flag').onclick=()=>updateProcess({actionAt:new Date(),asSent:structuredClone(state.listing)},0);
    if(!approved&&!state.actionAt)$('ops-review').onclick=()=>updateProcess(reviewing?{approvedAt:new Date()}:{reviewStartedAt:new Date()},0);
    if(approved&&!building)$('ops-build').onclick=()=>updateProcess({buildStartedAt:new Date()},1);
    if($('ops-tested'))$('ops-tested').onclick=()=>updateProcess({testedAt:new Date()},2);
    side.querySelectorAll('[data-live]').forEach(button=>button.onclick=()=>{
      const key=button.dataset.live;
      if(!state.testedAt||state.live[key])return;
      updateProcess({live:{...state.live,[key]:new Date()}},2);
    });
  }
  function showStore(store){
    state.opsStore=store;
    const copy=f.copy[state.opsLocale],apple=store==='apple',art=f.art;
    for(const tab of record.querySelectorAll('[data-platform]')){
      tab.setAttribute('aria-pressed',String(tab.dataset.platform===store));
      tab.onclick=()=>showStore(tab.dataset.platform);
    }
    listingShots(store,record.querySelector('.ops-shots'),f);
    const media=apple?['header','search'].filter(k=>art[k]).map(k=>`<b>${k==='header'?'Product page header':'Search artwork'}</b>${storeMedia(art[k])}`).join(''):
      art.banner?storeMedia(art.banner):bannerExample(copy,r.icon);
    $('ops-copy').innerHTML=`<h3 dir="auto">${esc(copy.name)}</h3>
      ${apple?'':`<p dir="auto"><b>${esc(copy.short)}</b></p>`}
      <p dir="auto">${esc(copy.description)}</p><p dir="auto">${esc(copy.business)}</p>
      ${apple?`<p><b>Private keywords:</b> <bdi>${esc(copy.keywords.split(',').map(term=>term.trim()).join(', '))}</bdi></p>`:''}
      ${media?`<details><summary>${icon('next')}${apple?'App Store artwork':'Google Play feature graphic'}</summary><div class="ops-media">${media}</div></details>`:''}`;
  }
  if($('ops-locale')){
    $('ops-locale').value=state.opsLocale;
    $('ops-locale').onchange=e=>{state.opsLocale=e.target.value;showStore(state.opsStore)};
  }
  showStore(state.opsStore);
  record.querySelector('h2').focus({preventScroll:true});
}
$('ops-submissions').onclick=()=>openOperations('queue');
$('simulate').onclick=()=>{
  if(sentToComo()){
    if($('ops').hidden)openOperations();
    else if(bothStoresLive())enterEditor();
    else{
      toggleOperations(false);
      state.hasReturned=true;
      prepare('send');
    }
    return;
  }
  if(!state.requested||!prerequisites())return;
  state.access=true;
  advance();
};
const scenes={A:'Review · one fix',B:'Review · ready',C:'Welcome',check:'Account check',D:'Apple setup',handoff:'Apple handoff',play:'Google Play setup',verify:'Play verification',website:'Website ownership',E:'Waiting on agency',pending:'Google review',cloud:'Cloud & Firebase',firebase:'Add Firebase',permissions:'Project access',F:'Como access check',G:'Store page',storeReview:'Store page · review',H:'Plan your launch',reviewSend:'Review & send',I:'Sent to Como',return:'Back in Builder',launchStatus:'Launch status'};
scenes.googleInvite='Google Play invitation';
scenes.csm='Operations · CSM';
scenes.correction='CSM · In review';
scenes.actionNeeded='Action needed';
scenes.changes='Review saved changes';
scenes.testing='Build and testing';
scenes.tested='Testing complete';
scenes.oneLive='One store live';
scenes.bothLive='Both stores live';
scenes.liveApp='First login after launch';
const keys=Object.keys(scenes);
function merchantScreen(){
  if(!launched)return 'review';
  if(active==='listing'){
    const step=listingSteps()[state.listing.cursor];
    return step.key==='review'?'listing':`listing:${step.key}`;
  }
  if(active==='send')return sentToComo()?'status':'send';
  if(stores.includes(active)){
    const page=storePage(active);
    if(page==='approved'||page==='done')return active+'-invite';
    if(active==='apple'&&page==='invited')return 'apple-key';
    if(active==='google'&&page==='home')return 'google-account';
    return `${active}-account:${page}`;
  }
  if(active==='cloud')return `cloud:${state.cloudPage}`;
  return active;
}
function storageError(error){
  $('progress-error').hidden=false;
  $('progress-error').textContent=`Progress couldn’t be saved or restored in this browser. ${error.message}`;
}
function saveProgress(){
  if(demoMode||state.reviewOriginal)return;
  const view=$('ops').hidden?null:$('ops').querySelector('[data-view][aria-current]')?.dataset.view;
  guidedArchive.set(progressKey,{app,state,active,view}).catch(storageError);
}
function resumeProgress(saved){
  app=saved.app;
  state={live:{},changes:[],...saved.state};
  const urls=new Map();
  for(const listing of [state.listing,state.asSent].filter(Boolean)){
    for(const asset of new Set(listingAssets(listing))){
      if(!urls.has(asset.url))urls.set(asset.url,URL.createObjectURL(asset.file));
      asset.url=urls.get(asset.url);
    }
  }
  if(state.receipt){
    state.receipt.icon=storeIcon(state.receipt.design.branding,state.asSent||state.listing);
    state.hasReturned=true;
  }
  syncDesign();
  if(saved.view&&state.receipt){
    openOperations(saved.view);
    return;
  }
  if(bothStoresLive())return enterEditor();
  if(saved.active)prepare(saved.active);
  else review();
}
function setMoment(key,view){
  if(demoMode){
    const url=new URL(location.href);
    url.searchParams.set('variant',key);
    if(view)url.searchParams.set('view',view);
    else url.searchParams.delete('view');
    history.replaceState(null,'',url);
  }else saveProgress();
  document.body.dataset.commentScreen=view?`submit:ops:${view==='queue'?'recent':view}`:`submit:merchant:${merchantScreen()}`;
}
function scene(key){
  toggleOperations(false);
  stopEditing();
  endReviewEdit();
  for(const listing of [state?.listing,state?.asSent].filter(Boolean)){
    for(const item of listingAssets(listing))URL.revokeObjectURL(item.url);
  }
  const playScene={play:'setup',verify:'existing',website:'existing',E:'agency',pending:'waiting',googleInvite:'approved'}[key];
  const cloudScene={cloud:'intro',firebase:'firebase',permissions:'access'}[key];
  const correction=['correction','actionNeeded','changes'].includes(key);
  const launchScene=['testing','tested','oneLive','bothLive','liveApp'].includes(key);
  const returning=key==='return'||key==='launchStatus'||key==='csm'||correction||launchScene;
  const i='ABCDEFGHI'.indexOf(returning?'I':cloudScene?'F':playScene?'E':key==='check'||key==='handoff'?'D':key==='storeReview'?'G':key==='reviewSend'?'H':key);
  const planned=key==='reviewSend'||i===8;
  app={...initialDesign,contact:i===0?'':initialDesign.contact||exampleEmail};
  if(!demoMode&&builderDesign?.fields&&i===2)app.contact=initialDesign.contact;
  state={started:i>=2,accountDraft:{},appleTrail:[],apple:i>=4?'done':'new',google:i>=5?'done':i===4?'agency':'new',
    sharing:{file:i>=4,ids:i>=4,sent:i>=4},requests:new Map(),
    project:i>=5?'velvet-bistro-app':'',cloud:i>=5,cloudPage:i>=5?'done':'intro',cloudTrail:[],
    requested:i>=5,access:i>=6,confirmed:i>=7,
    countries:new Set(correction||launchScene?['AE']:planned?['CA','US']:[]),planReady:planned,
    live:{},changes:[],
    receipt:null,hasReturned:returning,reviewStartedAt:null,approvedAt:null,buildStartedAt:null,opsStore:'apple',
    listing:initialListing()};
  if(i===8){
    const sentAt=new Date();
    if(returning)sentAt.setDate(sentAt.getDate()-1);
    captureReceipt(sentAt);
  }
  if(state.confirmed||key==='storeReview')state.listing.cursor=listingSteps().length-1;
  if(correction||launchScene){
    const ago=minutes=>new Date(Date.now()-minutes*60000);
    state.reviewStartedAt=ago(240);
    state.listing.hintShown=true;
    if(key==='actionNeeded'||key==='changes'){
      state.actionAt=ago(120);
      state.asSent=structuredClone(state.listing);
      if(key==='changes'){
        state.listing.support='support@velvet.example';
        state.changes=changedDetails(state.listing,state.asSent);
        state.confirmed=false;
      }
    }
    if(launchScene){
      state.approvedAt=ago(210);
      state.buildStartedAt=ago(180);
      if(key!=='testing')state.testedAt=ago(90);
      if(['oneLive','bothLive','liveApp'].includes(key))state.live.apple=ago(40);
      if(key==='bothLive'||key==='liveApp')state.live.google=ago(5);
    }
  }
  resetPlayGuide();
  if(cloudScene){
    state.cloud=false;
    state.requested=false;
    state.cloudPage=cloudScene;
    if(key==='cloud')state.project='';
    else state.cloudTrail=['intro','open','find','id'];
    if(key==='permissions')state.cloudTrail.push('firebase','add','choose','match');
  }
  if(playScene){
    state.google=playScene;
    state.cloud=false;
    state.project='';
    if(key==='website')state.play.page='website';
    state.play.trail=({play:['new'],verify:['new'],website:['home','tasks'],E:['home','tasks','website','ask'],pending:['home','status'],googleInvite:['home','status']})[key];
  }
  if(key==='D'||key==='handoff'){
    state.apple=key==='handoff'?'invited':'setup';
    if(key==='handoff')state.appleTrail=['approved'];
    state.google='unsure';
    state.accountDraft={apple:'setup',google:'unsure'};
  }
  syncDesign();
  document.querySelector('.canvas').scrollTop=0;
  if(key==='liveApp'||key==='bothLive'){
    return guidedArchive.set(fileStore.liveKey(true),liveAppRecord(state)).then(()=>{
      if(key==='liveApp')location.replace('../?flow=edit&launch=demo');
      else openOperations();
    });
  }
  if(key==='changes')prepare('listing');
  else if(i<2||key==='return')review();
  else prepare(cloudScene?'cloud':key==='check'?'accounts':planned?'send':['overview','apple','google','access','listing','plan'][i-2]);
  if(key==='csm'||key==='correction'||launchScene)openOperations(['queue','data'].includes(launchParams.get('view'))?launchParams.get('view'):'process');
  else setMoment(key);
}
$('restart').onclick=()=>scene('A');
document.addEventListener('pointerdown',()=>document.body.classList.remove('keyboard'),true);
document.addEventListener('keydown',e=>{
  if(document.querySelector('.lab').inert||$('ops').inert)return;
  if(e.target.closest('[data-comment-overlay]')||document.body.classList.contains('hc-mode')||document.querySelector('#hc-modal,.hc-cbubble,.hc-ann-panel,.hc-img-modal'))return;
  document.body.classList.add('keyboard');
  if(document.querySelector('dialog[open]:not(#large)'))return;
  if($('help').matches(':popover-open'))return;
  if(e.key==='Escape'&&!large.open){
    if(!$('ops').hidden)$('simulate').click();
    else if(active==='listing'&&state.listing.editingReview)previousStep();
    else if(editing)stopEditing();else if(active)review();
  }
  if(e.altKey||e.metaKey||e.ctrlKey||e.target.closest('input,textarea,select,video'))return;
  if(active==='listing'&&!large.open&&['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault();
    if(state.listing.editingReview||state.actionAt)return;
    if(e.key==='ArrowLeft')previousStep();
    else if(state.listing.cursor<listingSteps().length-1)$('send').querySelector('.primary')?.click();
    return;
  }
  if(large.open&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){
    e.preventDefault();
    enlarge(index+(e.key==='ArrowLeft'?-1:1));
  }
});
async function startSubmission(){
  if(builderName){
    initialDesign.branding=builderName;
    builderDesign=await window.ComoImageTools.loadDesign(builderName);
    if(builderDesign){
      for(const key of Object.keys(initialDesign)){
        const value=builderDesign.fields?.[key];
        if(key!=='branding'&&typeof value===typeof initialDesign[key])initialDesign[key]=value;
      }
      for(const key of ['logo','launch']){
        if(!/^data:image\/(png|jpeg|webp|gif);base64,/i.test(builderDesign[key]))builderDesign[key]='';
      }
      for(const [key,token] of [['dark','--app-background'],['cream','--app-foreground']]){
        const color=builderDesign.colors?.[key];
        if(color&&CSS.supports('color',color))document.documentElement.style.setProperty(token,color);
      }
    }
    if(document.referrer&&new URL(document.referrer).origin===location.origin&&history.length>1){
      $('builder-link').onclick=e=>{e.preventDefault();history.back()};
    }
  }
  mountGallery();
  if(!demoMode){
    // A new Builder handoff supersedes the draft, but a reload resumes the same handoff.
    const resume=!fromBuilder||history.state?.guided;
    history.replaceState({guided:true},'',location.href);
    if(resume){
      const saved=await guidedArchive.get(progressKey).catch(storageError);
      if(saved)return resumeProgress(saved);
    }
  }
  const requested=launchParams.get('variant');
  return scene(keys.includes(requested)?requested:launchParams.get('view')==='ops'?'csm':'C');
}
startSubmission().catch(error=>{
  console.error('Could not load app submission',error);
  const notice=document.createElement('p');
  notice.setAttribute('role','alert');
  notice.textContent='Could not open this app. Return to Builder and try again. '+error.message;
  canvas.replaceChildren(notice);
  $('simulate').disabled=true;
});
