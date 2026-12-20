'use strict';

// The public videos are silent. Each cue also identifies its matching numbered still.
const clips={
  'apple-account':{title:'Apple Developer',duration:22.9,cues:[
    ['account',0,'Account','Choose Account at the top right.'],
    ['signin',2.95,'Sign in to Apple Developer','Use your own Apple Account on Apple’s site.'],
    ['enroll',7.05,'Enroll today','Look under Join the Apple Developer Program.'],
    ['web',10,'Continue enrollment on the web','Look below the section about the Apple Developer app.'],
    ['entity',12.95,'Company / Organization','Choose this only if your business is a legal entity.'],
    ['payment',15.9,'Place Your Order','Check the annual membership fee before paying Apple.'],
    ['identity',18.85,'Upload ID','If Apple requests ID, respond only through Apple.']
  ]},
  'apple-invite':{title:'App Store Connect',duration:14.57,cues:[
    ['invite',0,'Users and Access','Open Users and Access in App Store Connect.'],
    ['people',2.95,'People','Choose People, then the plus button.'],
    ['appleInvite',7.05,'Invite','Check the address and role with Como before inviting.']
  ]},
  'apple-key':{title:'App Store Connect',duration:10.47,cues:[
    ['appleAccess',0,'Users and Access','The account holder can check access here.'],
    ['handoff',4.1,'Apple handoff','The private details are hidden. Use only samples in this demo.']
  ]},
  'google-account':{title:'Play Console',duration:15.25,cues:[
    ['signup',0,'A company or business','Under An organization, choose your type and Get started.'],
    ['developerName',4.1,'Developer name','Enter the name Members know, then choose Next.'],
    ['payments',8.2,'Create or select payments profile','Use the payments profile for your organization.'],
    ['duns',11.15,'D-U-N-S business info','Compare the legal name and address before confirming.']
  ]},
  'google-verification':{title:'Play Console verification',duration:20,cues:[
    ['verify',0,'Verification request','On Home, look for open verification requests.'],
    ['documents',4,'Submit for review','Submit only the documents Google requests in Play Console.'],
    ['website',8,'Send verification request','Ask the website owner to approve in Search Console.'],
    ['codes',12,'Verify','Confirm contact details only on Google’s site.'],
    ['outcomes',16,'Action needed · In review · Verified','Check your own status. These are examples.']
  ]},
  'google-invite':{title:'Play Console access',duration:16,cues:[
    ['manage',0,'Manage account','From Home, use Manage account or the business icon on the left.'],
    ['permissions',4,'Users and permissions','Choose Users and permissions.'],
    ['newInvite',8,'Invite new users','Check the access list before inviting Como.'],
    ['googleInvite',12,'Invite user','Use only the email and permissions confirmed by Como.']
  ]},
  cloud:{title:'Google Cloud',duration:23.4,cues:[
    ['cloudPanel',0,'My First Project','Select the project name at the top of Google Cloud.'],
    ['cloud',2.95,'New project','Search for your project before creating a new one.'],
    ['cloudName',5.9,'Project name','Choose a name, review the project ID and select Create.'],
    ['cloudAccess',10,'IAM & Admin → IAM','Open IAM for your app’s project.'],
    ['grant',14.1,'Grant access','Check the project ID before choosing Grant access.'],
    ['role',17.05,'New principals','Use only the address and role Como confirmed for your app.']
  ]},
  firebase:{title:'Firebase',duration:20.47,cues:[
    ['firebaseStart',0,'Create a new Firebase project','If the app is already listed, open it instead.'],
    ['firebase',2.95,'Add Firebase to Google Cloud project','Use the link below the name field.'],
    ['picker',5.9,'Select a Google Cloud project','Choose the project with the same ID as in Google Cloud.'],
    ['firebaseAccess',8.85,'Users and permissions','Open the gear next to Project Overview.'],
    ['firebaseMember',12.95,'Add member','Check whether Como is listed. Don’t invite anyone twice.']
  ]}
};
const media={home:'./media/demo-home.jpg',rewards:'./media/demo-rewards.jpg'};
const wideExamples={},closeExamples={},guideFrames={};

function sampleSVG(width,height,content){
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="Arial,sans-serif" fill="#202037">${content}</svg>`;
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
}
function focusExample(context,label,hint){
  const safe=text=>text.replaceAll('&','&amp;').replaceAll('<','&lt;');
  return sampleSVG(960,380,`<rect width="960" height="380" fill="#f0f4f8"/>
    <rect x="20" y="20" width="920" height="340" rx="18" fill="white"/>
    <g text-anchor="middle">
      <text x="480" y="90" font-size="30" fill="#505864">${safe(context)} · Example</text>
      <rect x="64" y="129" width="832" height="110" rx="12" stroke="#e99b00" stroke-width="6" fill="#fffaf0"/>
      <text x="480" y="199" font-size="40" font-weight="bold">${safe(label)}</text>
      <text x="480" y="303" font-size="27">${safe(hint)}</text>
    </g>`);
}
for(const [key,clip] of Object.entries(clips)){
  clip.src=`./media/guide/${key}.mp4`;
  clip.cues.forEach(([art,start,label,hint],i)=>{
    media[art]=wideExamples[art]=`./media/guide/stills/${key}-${i+1}.jpg`;
    closeExamples[art]=focusExample(clip.title,label,hint);
    guideFrames[art]={key,start,label};
  });
}
const appleWide=wideExamples;
// The access walkthroughs start at the relevant scene of the public project videos.
clips.cloudAccess={...clips.cloud,start:guideFrames.cloudAccess.start};
clips.firebaseAccess={...clips.firebase,start:guideFrames.firebaseAccess.start};

// Fixed fictional examples only. Never embed a Merchant’s form values or uploaded files.
const examples=(()=>{
  const box=(x,y,w,h,fill='#fff',radius=14)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="${fill}"/>`;
  const text=(x,y,value,size=28,color='#202037',bold=false)=>`<text x="${x}" y="${y}" font-size="${size}" fill="${color}" font-weight="${bold?700:400}">${value}</text>`;
  const center=(x,y,...args)=>`<g text-anchor="middle">${text(x,y,...args)}</g>`;
  const highlight=(x,y,w,h)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="13" fill="none" stroke="#262aff" stroke-width="5"/>`;
  const plum='#602253',cream='#fff3dd';
  const tile=(x,y,s)=>box(x,y,s,s,plum,s/4)+center(x+s/2,y+s*.66,'VB',s*.46,cream,true);
  const sample=body=>sampleSVG(840,460,box(0,0,840,460,'#eef0f7')+body);
  const phone=(x,body)=>`<g transform="translate(${x} 22)">${box(0,0,234,416,'#202037',29)}${box(7,7,220,402,'#fff',23)}${box(82,17,70,8,'#202037',4)}${body}</g>`;
  const art=(x,y,w,h)=>box(x,y,w,h,plum,8)+center(x+w/2,y+h*.46,'Velvet Bistro',w*.117,cream,true)+center(x+w/2,y+h*.72,'A table for regulars',w*.074,cream);
  const shots=[
    ['Rewards','200 points','Show QR code'],
    ['My Gifts','Free coffee','View Gift'],
    ['Menu','Brunch','View menu']
  ].map(([title,value,action],i)=>phone(37+i*266,
    center(117,80,title,29,plum,true)+box(19,109,196,149,cream)+center(117,185,value,27,plum,true)+
    box(23,282,188,58,plum)+center(117,319,action,21,'white',true))).join('');
  const result={};
  for(const store of ['apple','google']){
    const apple=store==='apple',accent=apple?'#1459bc':'#00644f';
    const page=box(26,26,788,408)+text(64,85,apple?'App Store':'Google Play',31,accent,true)+
      tile(66,135,110)+text(207,185,'Velvet Bistro',43,'#202037',true)+text(207,226,'Food &amp; Drink',25,'#565b71')+
      box(616,158,148,60,accent,30)+center(690,198,apple?'GET':'Install',28,'white',true);
    const benefit=text(68,328,'Earn points on every visit and choose your next Gift.',29);
    result[store+'Name']=sample(page+benefit+highlight(193,136,313,67));
    result[store+'Icon']=sample(page+benefit+highlight(57,126,128,128));
    result[store+'Description']=sample(page+benefit+text(68,390,'Velvet Bistro serves brunch in a neighborhood café.',29)+highlight(50,277,740,139));
    result[store+'Phone']=sample(center(420,87,apple?'iPhone':'Android',31,'#454967',true)+
      ['Calendar','Velvet','Notes'].map((label,i)=>{
        const x=140+i*220;
        return (i===1?tile(x,144,120):box(x,144,120,120,'#fff',30)+center(x+60,224,i?'Aa':'12',49,'#565b71',true))+
          center(x+60,325,label,33);
      }).join('')+highlight(330,282,180,64));
    result[store+'Shots']=sample(shots);
    if(!apple)result.short=sample(page+benefit+highlight(50,277,740,84)+text(68,410,'About this app',27,accent,true));
  }
  result.keywords=sample(box(34,62,772,336)+text(78,143,'App Store keywords',39,'#202037',true)+
    highlight(76,187,688,88)+text(98,243,'brunch,coffee,dining,points,rewards',34)+text(78,340,'Members won’t see this list.',28,'#565b71'));
  result.banner=sample(art(60,54,720,352)+highlight(50,44,740,372));
  result.header=sample(['Search','Page header','Search'].map((label,i)=>phone(37+i*266,
    center(117,73,label,25,'#202037',true)+art(17,i===1?103:189,200,i===1?86:133)+
    tile(24,i===1?218:108,53)+text(87,i===1?251:141,'Velvet Bistro',19,'#202037',true)+
    highlight(13,i===1?99:185,208,i===1?94:141))).join(''));
  result.launch=sample(phone(303,tile(68,128,98)+center(117,273,'Velvet Bistro',28,plum,true)));
  result.push=sample(box(50,121,740,218)+tile(88,167,58)+highlight(77,156,80,80)+
    text(179,208,'Velvet Bistro',33,'#202037',true)+text(88,289,'Your coffee Gift is ready.',34));
  return result;
})();

const guides={
  overview:[
    ['home','Business accounts','Check whether your business already has Apple and Google Play developer accounts. Start early: each store verifies your business separately.'],
    ['enroll','Apple Developer','Check for an active membership before enrolling. Only someone authorized to sign for the business should enroll it.'],
    ['duns','D-U-N-S number','For an organization, compare the legal name and address in your business records with your D-U-N-S record.'],
    ['verify','Google Play','Check Play Console Home for verification requests. Submit any requested documents directly to Google.'],
    ['cloudPanel','Google Cloud','Find the project for your app in Google Cloud. Save the project ID, not the project name.'],
    ['firebase','Firebase','Add Firebase to that same Cloud project. Compare both project IDs before granting access.'],
    ['invite','Access and review','After approval, invite Como to each store. Once Como checks access, review your store page and launch plan before sending them to Como.'],
    ['rewards','When your app is live','Como builds, tests and submits the app for store review. Once it’s live, share the download link with your Members.']
  ],
  apple:[
    ['account','Start enrollment','Choose Account on Apple Developer and sign in. If your business has no membership, look for Enroll today.'],
    ['entity','Choose your business type','Choose Company / Organization only for a legal entity. If you’re a sole proprietor, check which name will appear as the seller before you pay.'],
    ['identity','Respond to Apple','Match your legal details to your business records. If Apple requests ID, send it only through Apple.'],
    ['payment','Confirm your membership','After Apple verifies you, review the agreement and fee. Wait for confirmation that your membership is active.']
  ],
  google:[
    ['signup','Register your business','Start with your business Google account. Choose the organization type, add your public developer name and check your payments profile.'],
    ['verify','Find open requests','Look for verification tasks on Play Console Home. Signing in doesn’t mean your account is verified.'],
    ['documents','Check documents','If Google asks, submit proof of identity and business registration directly in Play Console.'],
    ['website','Confirm your website','Check the address and request verification. Ask the website owner to approve it in Search Console if needed.'],
    ['codes','Verify contact details','Confirm any outstanding email or phone details. Enter verification codes only with Google.'],
    ['outcomes','Check your status','If Google is reviewing your account, you can keep working here. Only confirm approval when Google says you’re verified and no checks remain.']
  ],
  'google-invite':clips['google-invite'].cues.map(([art,,label,words])=>[art,label,words]),
  fire:[
    ['cloudPanel','Find your project','Open the project list in Google Cloud. Create a project only if your app doesn’t have one. Copy the project ID.'],
    ['firebase','Connect Firebase','Use Add Firebase to Google Cloud project. Choose your existing project rather than creating a second one.'],
    ['picker','Compare project IDs','In Firebase, open Project settings, then General. Compare the project ID with the one in Google Cloud. Similar names aren’t enough.']
  ]
};
function total(key){return guides[key].length}
function guideLabel(key){return `${total(key)} steps`}
function clock(value){
  const seconds=Math.round(value);
  return `${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;
}

// This classic script runs before guided.js defines its $ helper and page bindings.
const watch=document.getElementById('watch');
const closeWatch=document.getElementById('close-watch');
closeWatch.setAttribute('aria-label','Close guide');
closeWatch.onclick=()=>watch.close();
watch.onclick=event=>{if(event.target===watch)watch.close()};
watch.onclose=()=>{
  stopMedia();
  document.getElementById('watch-content').replaceChildren();
};
function stopMedia(except){
  document.querySelectorAll('#resources video, #watch video').forEach(video=>{
    if(video!==except)video.pause();
  });
}

function videoExample(key,label,collapsed,start=clips[key].start||0){
  const clip=clips[key],box=document.createElement('div');
  box.className='clips';
  const caption=esc(label)+(start?'':` (${clock(clip.duration)})`);
  const player=`<video controls playsinline preload="${collapsed?'none':'metadata'}" aria-label="${esc(label)}"></video>`;
  box.innerHTML=collapsed?`<details><summary>${icon('next')}${caption}</summary>${player}</details>`:`${player}<p>${caption}</p>`;
  const video=box.querySelector('video'),details=box.querySelector('details');
  const first=clip.cues.findIndex(([,at])=>at===start);
  video.poster=media[clip.cues[first][0]];
  video.onloadedmetadata=()=>{if(start)video.currentTime=start};
  video.onplay=()=>stopMedia(video);
  if(details)details.ontoggle=()=>{if(!details.open)video.pause()};
  video.src=clip.src;
  if(window.VTTCue&&video.addTextTrack){
    const track=video.addTextTrack('captions','English','en');
    clip.cues.forEach(([,at,,words],i)=>{
      track.addCue(new VTTCue(at,clip.cues[i+1]?.[1]??clip.duration,words));
    });
    track.mode='showing';
  }
  const transcript=document.createElement('details');
  transcript.innerHTML=`<summary>${icon('next')}Read the video steps</summary><ol>${clip.cues.map(([,,label,words])=>`<li><b>${esc(label)}</b>: ${esc(words)}</li>`).join('')}</ol>`;
  (details||box).append(transcript);
  video.onerror=()=>{
    video.hidden=true;
    transcript.open=true;
    transcript.querySelector('summary').textContent='Video unavailable. Read the steps instead.';
  };
  return box;
}
function walkthrough(key,label,standalone=false){
  resources.append(videoExample(key,label,!standalone&&resources.childElementCount>0));
}

function guide(key,heading,start=0){
  const holder=document.createElement('div'),overview=key==='overview',steps=guides[key];
  const images=overview?['home','rewards']:[steps[start][0]];
  const title=heading.replace(/^Watch the walkthrough$/,'Start the guide').replace(/^Watch from /,'Start at ');
  holder.className='guide';
  holder.innerHTML=`<button type="button" class="poster ${overview?'feature':'lesson'}" ${overview?'aria-haspopup="dialog" aria-controls="watch"':''}>
    <i class="playbutton">${icon('next')}</i><span><b>${esc(title)}</b><small>${start?`Step ${start+1} of ${steps.length}`:guideLabel(key)}</small></span>
    ${images.map(name=>`<img alt="" src="${media[name]}">`).join('')}</button>`;
  (overview?work:resources).append(holder);
  holder.querySelector('button').onclick=()=>{
    stopMedia();
    const box=overview?$('watch-content'):holder;
    box.innerHTML=`<div class="story">
      <div class="visual"><img alt=""></div>
      <div role="status" aria-atomic="true"><div class="player"><b></b></div>
      <p class="transcript"></p></div></div>
      <div class="chapters"><button type="button" class="prev" aria-label="Previous guide step">${icon('next')}</button>
      <select aria-label="Guide step"></select><button type="button" aria-label="Next guide step">${icon('next')}</button></div>`;
    const select=box.querySelector('select'),image=box.querySelector('img');
    const [prev,next]=box.querySelectorAll('.chapters button');
    steps.forEach(([,name],i)=>select.add(new Option(`${i+1}. ${name}`,i)));
    function showStep(n){
      const [art,name,words]=steps[n],frame=guideFrames[art];
      select.value=String(n);
      image.src=media[art];
      image.alt=frame?`${clips[frame.key].title}: ${frame.label}`:`Velvet Bistro ${art} screen`;
      image.className=frame?'':'handset';
      box.querySelector('.player b').textContent=`${n+1} of ${steps.length} · ${name}`;
      box.querySelector('.transcript').textContent=words;
      const focus=document.activeElement;
      prev.disabled=n===0;
      next.disabled=n===steps.length-1;
      if((prev.disabled&&focus===prev)||(next.disabled&&focus===next))select.focus();
      if(!overview){
        box.querySelector('video')?.pause();
        box.querySelector('.clips')?.remove();
        box.append(videoExample(frame.key,`Watch ${clips[frame.key].title} video`,true,frame.start));
      }
    }
    prev.onclick=()=>showStep(select.selectedIndex-1);
    next.onclick=()=>showStep(select.selectedIndex+1);
    select.onchange=()=>showStep(select.selectedIndex);
    showStep(start);
    if(overview)watch.showModal();
    select.focus();
  };
}
