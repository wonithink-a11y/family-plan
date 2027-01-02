// 방학 시간표·아침 라디오 테스트: PLAYWRIGHT_PATH=... CHROME_PATH=... node dev/radio-test.js  (가짜 Firestore·가짜 소리·가짜 음성 인식, 외부 연결 없음)
const fs=require('fs'),path=require('path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH||'playwright');
const root=path.join(__dirname,'..'), tmp=path.join(root,'.tmp'); fs.mkdirSync(tmp,{recursive:true});
let html=fs.readFileSync(path.join(root,'index.html'),'utf8').replace(/<script src="https:\/\/www\.gstatic\.com\/firebasejs\/[^"]+"><\/script>/g,'');
html=html.replace('<style>','<script>'+fs.readFileSync(path.join(__dirname,'firestore-stub.js'),'utf8')+'</script>\n<style>');
const file=path.join(tmp,'index_radio.html'); fs.writeFileSync(file,html);
const W=['작심삼일','십중팔구','일석이조','일거양득','동문서답','이심전심','죽마고우','역지사지','자업자득','고진감래','유비무환','다다익선'];
const sj=W.map((e,i)=>({a:'sj'+String(i+1).padStart(3,'0'),c:'作心三日',e,h:['지을','마음','석','날'],l:0,m:'시험용 뜻 '+(i+1),x:'시험 예문 '+(i+1)+'에 '+e+'이 들어간다.',g:e==='일석이조'?['일거양득']:[],t:[0,20,40],L:[e,'글자 풀이','시험 문장이에요.']}));
const my=[1,2].map(i=>({a:'my00'+i,e:'시험 신화 '+i,t:[0,30],L:['시험 신화 '+i,'옛날 옛날에.'],q:[['무엇을 주었나요?','낫',['번개','활','창'],'낫이에요.'],['어디인가요?','크레타섬',['델포이','트로이','이타카섬'],'크레타섬이에요.']]}));
const crypto=require('crypto'), KEY=crypto.randomBytes(32), K=KEY.toString('base64url');
const lock=(n,b)=>{const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',KEY,iv);c.setAAD(Buffer.from(n));return Buffer.concat([iv,c.update(b),c.final(),c.getAuthTag()]).toString('base64');};
const bins={sj:lock('sj',JSON.stringify({d:sj})),my:lock('my',JSON.stringify({d:my}))}; [...sj,...my].forEach(x=>{bins['a/'+x.a]=lock('a/'+x.a,'mp3');});
// 어휘·영어 단어는 다른 열쇠(key2)로 잠근다
const KEY2=crypto.randomBytes(32), K2=KEY2.toString('base64url');
const lock2=(n,b)=>{const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',KEY2,iv);c.setAAD(Buffer.from(n));return Buffer.concat([iv,c.update(b),c.final(),c.getAuthTag()]).toString('base64');};
for(const k of ['vc','en']){const d=Array.from({length:23},(_,i)=>({a:k+String(i+1).padStart(4,'0'),e:(k==='vc'?'낱말':'word')+(i+1),c:'',m:'뜻 '+(i+1),t:[0,20,40],L:['낱말'+(i+1),'뜻 '+(i+1),'예문']})); bins[k]=lock2(k,JSON.stringify({d})); d.forEach(x=>{bins['a/'+x.a]=lock2('a/'+x.a,'mp3');});}
let fails=0; const errs=[]; const ok=(c,m)=>{console.log((c?'  ✓ ':'  ✗ ')+m);if(!c)fails++;};
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',args:['--no-sandbox','--allow-file-access-from-files']});
  async function open(q,vp,nokey){
    const ctx=await browser.newContext({viewport:vp||{width:1138,height:712}});
    await ctx.addInitScript(d=>{
      localStorage.setItem('fc','TEST'); window.__RD_WAIT=0; window.__AS_SILENCE=30; window.__AS_IDLE=60; window.__said=[]; window.__srcs=[]; window.__heard=[]; window.__opened=[]; if(d.K)window.__seed={'families/TEST/meta/radio':{key:d.K,key2:d.K2}};
      if(/radio=/.test(location.search))window.__reply=()=>R.q?(R.q.a+1)+'번':'';
      window.open=u=>{window.__opened.push(u);return null;};
      window.fetch=u=>{u=String(u);const m=u.match(/radio\/(.+)\.bin/);if(m&&m[1][0]==='a')window.__srcs.push(m[1]);return Promise.resolve(m&&!window.__noRadio?new Response(Uint8Array.from(atob(d.bins[m[1]]),c=>c.charCodeAt(0))):new Response('{}',{status:500}));};
      window.Audio=class{constructor(){this.currentTime=0;}load(){}pause(){clearTimeout(this.t);}play(){if(!/^blob:/.test(this.src))throw new Error('blob 아님');if(window.__block){const e=new Error('x');e.name='NotAllowedError';return Promise.reject(e);}
        if(window.__noMp3){setTimeout(()=>this.onerror&&this.onerror(),5);return Promise.reject(Object.assign(new Error('x'),{name:'NotSupportedError'}));}
        if(!window.__hold)this.t=setTimeout(()=>{this.currentTime=4.1;this.ontimeupdate&&this.ontimeupdate();setTimeout(()=>this.onended&&this.onended(),15);},15);return Promise.resolve();}};
      Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>[],cancel(){},speak(u){window.__said.push(u.text);setTimeout(()=>u.onend&&u.onend(),1);}}});
      window.SpeechSynthesisUtterance=class{constructor(t){this.text=t;}};
      window.SpeechRecognition=window.webkitSpeechRecognition=class{start(){const say=window.__reply?window.__reply():window.__heard.shift();setTimeout(()=>{this.onstart&&this.onstart();if(say)this.onresult&&this.onresult({resultIndex:0,results:[Object.assign([{transcript:say}],{isFinal:true})]});},3);}stop(){setTimeout(()=>this.onend&&this.onend(),1);}abort(){this.stop();}};
    },{bins,K:nokey?'':K,K2});
    const page=await ctx.newPage(); page.on('pageerror',e=>errs.push(e.message)); page.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text());});
    await page.goto('file://'+file+(q||'')); await page.waitForTimeout(600);
    const ev=(f,a)=>page.evaluate(f,a); return{ctx,page,ev,until:(f,a)=>page.waitForFunction(f,a,{timeout:12000}).then(()=>true,()=>false)};
  }
  const right=()=>{window.__reply=()=>R.q?(R.q.a+1)+'번':'';};
  const store=(ev,k)=>ev(k=>window.__store['families/TEST/'+k]||null,k);
  const day=ev=>ev(()=>window.__store['families/TEST/routine/plan-'+todayStr()]||null);

  let {ctx,page,ev,until}=await open();
  console.log('\n[1] 시간표 만들기·고치기');
  await ev(()=>{window.__askAuto=k=>k==='confirm'?true:'1234';return rewardRef().set({pinHash:null},{merge:true});});
  ok(/오늘의 사자성어 5개/.test(await ev(()=>document.querySelector('.pl-strip').textContent)),'시간표가 없으면 우리집 띠에 아침 라디오만');
  await ev(()=>openPlan()); ok(await ev(()=>/방학 하루 만들기/.test(document.body.innerText)),'일정 탭 > 시간표: 없을 때 만들기 단추');
  await ev(()=>{VAC_DEF.length=0;return planCreate();}); await page.waitForTimeout(100);   // 정해 둔 방학이 없을 때는 기간부터 묻는다
  await ev(()=>{S.pf.list[0].to='2000-01-01';render();return planSave();}); ok(await ev(()=>!!document.querySelector('.f-err'))&&!await store(ev,'meta/plan'),'끝 날짜가 앞서면 입력칸 아래 오류, 저장 안 함');
  await ev(()=>{S.pf.list[0].to=asYmd(asAddDays(new Date(),40));return planSave();}); await page.waitForTimeout(400);
  const p=await store(ev,'meta/plan'); ok(p&&p.rows.length===16&&p.rows.every(r=>r.id),'예시 시간표 16칸 저장');
  await ev(()=>planForm('')); await ev(()=>Object.assign(S.pf,{text:'새 할 일',s:'00:00',e:'23:59',days:[0,1,2,3,4,5,6],go:'hist'})); await ev(()=>planSave()); await page.waitForTimeout(400);
  ok(await ev(()=>S.plan.rows.length===17&&S.plan.rows[0].text==='새 할 일'),'칸 추가, 시간순 정렬');
  await ev(()=>{const r=S.plan.rows.find(x=>x.text==='책 읽기');return planDel(r.id);}); ok(await ev(()=>S.plan.rows.length===16),'칸 지우기');
  await ev(()=>planForm(S.plan.rows[0].id)); await page.waitForTimeout(80); await page.fill('#pf-text','입력 중'); await ev(()=>renderKeep()); await ev(()=>rewardRefresh());
  ok(await page.inputValue('#pf-text')==='입력 중','입력 중에 동기화가 와도 글자가 남음'); await ev(()=>closeOverlay()); await page.waitForTimeout(350);

  console.log('\n[2] 하루 체크');
  const id=await ev(()=>S.plan.rows.find(r=>r.text==='새 할 일').id), st0=await ev(()=>S.reward.stampCount);
  await ev(i=>planToggle(i),id); ok((await day(ev)).done[id]===true,'직접 체크'); await ev(i=>planToggle(i),id); ok((await day(ev)).done[id]===null,'체크 해제');
  await ev(()=>rdMark('hist')); ok(await ev(i=>planDone(S.plan.rows.find(r=>r.id===i)),id),'역사 완료가 오면 연결된 칸이 저절로 체크'); await ev(i=>planToggle(i),id); ok(!await ev(i=>planDone(S.plan.rows.find(r=>r.id===i)),id),'저절로 된 체크도 손으로 풀 수 있음');
  await ev(()=>{S.tab='stamp';render();}); ok(await ev(()=>!!document.querySelector('.pl-strip .pl-ck')&&/지금/.test(document.querySelector('.pl-strip').textContent)),'우리집 띠에 지금 할 일과 체크 단추');
  ok(await ev(()=>S.plan.rows.every(r=>r.id)&&planNow(new Date(2000,0,1,9,0))!==undefined),'시각 계산 오류 없음');
  await ev(()=>planGo('hist')); ok((await ev(()=>window.__opened[0])).endsWith('#hist'),'역사 단추는 문제은행 주소#hist 로 엶');

  console.log('\n[3] 말 알아듣기');
  const cmd=t=>ev(t=>{const c=radioCmd(t);return c?c.kind+(c.quiz?'?':''):'';},t);
  for(const [t,w] of [['사자성어 들려줘','sj'],['사자성어 5개씩 듣고 문제도 내줘','sj'],['사자성어 문제 내 줘','sj?'],['신화 한 편 읽어 줘','my'],['아침 라디오 틀어 줘','all'],['사자성어랑 신화 들려줘','all'],['역사 교과서 읽어 줘','hist'],['역사 수행평가 다음 주 금요일 등록해 줘',''],['사자성어 숙제 준비물 추가',''],['작심삼일이 무슨 뜻이야',''],['역사 문제 내 줘',''],['신화가 뭐야','']])ok(await cmd(t)===w,`"${t}" → ${w||'라디오 아님'}`);
  const mt=(t,o)=>ev(([t,o])=>rdMatch(t,o),[t,o]), O=['동문서답','이심전심','죽마고우','역지사지'];
  ok(await mt('3번',O)===2&&await mt('두 번째',O)===1&&await mt('정답은 역지사지요',O)===3&&await mt('동문 서답',O)===0&&await mt('이심전신',O)===1,'번호·차례·답 이름·한 글자 다른 인식까지'); ok(await mt('음 글쎄',O)===-1&&await mt('동문서답 아니면 이심전심',O)===-1,'애매하면 고르지 않음');

  console.log('\n[4] "사자성어 들려줘" → 5개 듣기 → 말로 답 → 완료');
  await ev(right); await ev(()=>{asOpen();A.mode='chat';asEnterChat();return asChatSend('사자성어 들려줘',true);});
  ok(await until(()=>R.phase==='done'),'듣기와 문제를 지나 끝까지 감'); ok(await ev(()=>!A.open),'대화 창은 닫힘');
  ok((await ev(()=>window.__srcs.slice())).join()==='a/sj001,a/sj002,a/sj003,a/sj004,a/sj005','미리 만든 음성 5개를 차례로 재생');
  let d=await day(ev), rad=await store(ev,'meta/radio'); ok(d.sj&&d.sj.n===5&&d.sj.first===5&&rad.sj===5,'완료 저장, 다음 자리는 6번째부터 '+JSON.stringify(rad));
  ok(await ev(()=>planDone(S.plan.rows.find(r=>r.go==='radio'))),'시간표의 아침 라디오 칸이 저절로 완료'); ok(await ev(()=>S.reward.stampCount)===st0,'도장 수는 그대로');

  console.log('\n[5] 틀리면 다시 나옴, 다시 듣기는 자리를 안 옮김');
  await ev(()=>{window.__n=0;window.__reply=()=>{if(!R.q||R.phase!=='quiz')return '';window.__n++;return R.q.re||window.__n===1?((R.q.a+1)%4+1)+'번':(R.q.a+1)+'번';};rdRun({kind:'sj',quiz:true});});
  ok(await until(()=>R.phase==='done'),'다시 나온 문제를 또 틀려도 끝남'); d=await day(ev); ok(await ev(()=>window.__n)===6&&d.sj.first===4&&d.sj.total===5,'5문제 + 틀린 1문제 다시, 한 번에 맞힌 것 4개'); ok((await store(ev,'meta/radio')).sj===5,'같은 5개를 다시 풀면 자리는 그대로');
  await ev(right); await ev(()=>{window.__srcs=[];rdRun({kind:'sj',more:true});}); await until(()=>R.phase==='done'); ok((await store(ev,'meta/radio')).sj===10&&/sj006/.test(await ev(()=>window.__srcs[0])),'"5개 더"는 다음 5개, 자리도 옮김');
  ok(await ev(()=>[...document.querySelectorAll('.rd-act button')].some(b=>b.textContent==='사자성어 5개 더 듣기')),'끝 화면에 "5개 더 듣기" 단추');
  ok(await ev(()=>!!_rdHush),'라디오가 열려 있는 동안 작은 소리를 계속 냄');
  await ev(()=>{rdClose();}); ok(await ev(()=>!_rdHush),'닫으면 작은 소리도 끔'); await ev(()=>{radioOpen({});});
  const bad=await ev(()=>{let n=0;for(let i=0;i<300;i++)for(const q of rdMake('sj',R.data.sj.slice(0,5))){const r=q.o[q.a];if(new Set(q.o).size!==4||(r==='일석이조'&&q.o.includes('일거양득'))||(r==='일거양득'&&q.o.includes('일석이조'))||q.t.includes(r))n++;}return n;}); ok(bad===0,'보기 4개가 서로 다르고, 뜻이 겹치는 성어·답이 문제에 안 나옴(1500문제)');

  console.log('\n[5b] 어휘·영어 단어: 10개씩, 더 듣기, 말로 시키기');
  for(const [t,w] of [['어휘 들려줘','vc'],['영어 단어 들려줘','en'],['영단어 틀어 줘','en'],['영어 어휘 읽어 줘','en'],['어휘 더 들려줘','vc+'],['어휘랑 영어 단어 들려줘','all'],['영어 단어 문제 내 줘',''],['영어 수행평가 알려줘','']])ok(await ev(t=>{const c=radioCmd(t);return c?c.kind+(c.more?'+':''):'';},t)===w,`"${t}" → ${w||'라디오 아님'}`);
  await ev(()=>{window.__reply=()=>'';window.__srcs=[];window.__said=[];rdRun({kind:'vc'});}); ok(await until(()=>R.phase==='done'),'어휘는 문제 없이 듣기만');
  d=await day(ev); ok(d.vc.n===10&&(await store(ev,'meta/radio')).vc===10&&(await ev(()=>window.__srcs.length))===10,'10개 듣고 다음 자리는 11번째');
  ok(await ev(()=>[...document.querySelectorAll('.rd-act button')].some(b=>b.textContent==='어휘 10개 더 듣기')),'끝 화면에 "어휘 10개 더 듣기"');
  await ev(()=>{window.__srcs=[];[...document.querySelectorAll('.rd-act button')].find(b=>b.textContent==='어휘 10개 더 듣기').click();}); await until(()=>R.phase==='done'); ok((await store(ev,'meta/radio')).vc===20&&await ev(()=>window.__srcs[0])==='a/vc0011','누르면 다음 10개');
  await page.waitForTimeout(200); await ev(()=>{let n=0;window.__srcs=[];window.__reply=()=>n++?'':'더 들려줘';rdVoiceTap();}); ok(await until(()=>R.phase==='done'&&S.radio.vc===30),'말로 "더 들려줘" → 같은 수만큼 다음');
  await page.waitForTimeout(200); await ev(()=>{window.__reply=()=>'';rdHome();}); await ev(()=>{let n=0;window.__reply=()=>n++?'':'영어 단어';rdVoiceTap();}); ok(await until(()=>R.phase==='done'&&R.kind==='en')&&(await store(ev,'meta/radio')).en===10,'고르기 화면에서 "영어 단어"라고 말하면 시작');
  ok(await ev(()=>stAll().some(t=>t.t==='영어 단어 10개 듣기'&&t.done)),'공부 기록에 남음');
  await page.waitForTimeout(200); await ev(()=>{window.__reply=()=>'';rdHome();}); ok(await ev(()=>/어휘 10개/.test(document.querySelector('.rd-list').textContent)&&[...document.querySelectorAll('.rd-it button')].some(b=>b.textContent==='10개 더')),'고르기 화면에 "10개 더"');
  const href=()=>ev(()=>{const a=[...document.querySelectorAll('#rd-root a')].find(x=>/들은 것 보기/.test(x.textContent));return a?a.getAttribute('href'):'';});
  ok(/#fp-v30-e10(-s\d+)?(-m\d+)?$/.test(await href()),'고르기 화면에 문제은행 기록 링크 '+await href());
  await ev(()=>{rdRun({kind:'en',more:true});}); await until(()=>R.phase==='done'&&S.radio.en===20); ok(await until(()=>[...document.querySelectorAll('#rd-root a')].some(a=>/#fp-v30-e20/.test(a.getAttribute('href')))),'끝 화면 링크에 방금 들은 개수까지'); await ev(()=>rdHome());
  await ev(()=>{window.__reply=()=>'그만';rdVoiceTap();}); ok(await until(()=>!R.open),'"그만"이라고 하면 닫힘'); await ev(()=>{window.__reply=()=>'';return radioOpen({});}); await ev(right);

  console.log('\n[5c] 사자성어 "이야기만": 바꾸기 전까지 문제 없이');
  await ev(()=>rdHome()); const seg=()=>ev(()=>[...document.querySelectorAll('.rd-seg:not(.rd-cnt) button')].map(b=>b.textContent+':'+b.getAttribute('aria-pressed')).join());
  ok(await seg()==='문제도 풀기:true,이야기만:false','처음에는 문제도 풀기');
  await ev(()=>document.querySelectorAll('.rd-seg button')[1].click()); ok(await until(()=>S.radio.noq===true)&&(await store(ev,'meta/radio')).noq===true&&await seg()==='문제도 풀기:false,이야기만:true','이야기만을 고르면 가족 기록에 저장');
  const sj0=(await store(ev,'meta/radio')).sj; await ev(()=>{window.__reply=()=>'';rdRun({kind:'sj',more:true});}); ok(await until(()=>R.phase==='play'&&!!R.end)&&await ev(()=>!/바로 문제 풀기/.test(document.getElementById('rd-root').textContent)),'듣는 화면에 문제 단추 없음');
  ok(await until(()=>R.phase==='done')&&(await store(ev,'meta/radio')).sj===sj0+5&&(await store(ev,'meta/radio')).noq===true,'문제 없이 끝까지 들으면 완료, 설정은 그대로');
  await ev(()=>{window.__asked=false;rdRun({kind:'all',more:true});}); ok(await until(()=>R.phase==='quiz'&&!!R.q)&&await ev(()=>R.kind==='my'&&!R.res.find(r=>r.kind==='sj').total),'이어서 모두 듣기: 사자성어는 듣기만, 신화 문제는 그대로'); await ev(()=>rdClose()); await page.waitForTimeout(150); await ev(()=>radioOpen({}));
  await ev(()=>{rdRun({kind:'sj',quiz:true});}); ok(await until(()=>R.phase==='quiz'&&R.kind==='sj'),'"문제만"은 그대로 문제를 냄'); await ev(()=>rdClose()); await page.waitForTimeout(150); await ev(()=>radioOpen({}));
  await ev(()=>document.querySelectorAll('.rd-seg button')[0].click()); ok(await until(()=>S.radio.noq===false),'다시 문제도 풀기'); await ev(right);

  console.log('\n[5d] 왼쪽 칸으로 이어 들을 것 고르기(실제 누르기)');
  await ev(()=>rdHome()); const picks=()=>ev(()=>[...document.querySelectorAll('.rd-pick')].map(b=>+(b.getAttribute('aria-checked')==='true')).join('')), big=()=>ev(()=>document.querySelector('.rd-big span').firstChild.textContent);
  ok(await picks()==='1111'&&await big()==='이어서 모두 듣기','처음에는 모두 고름');
  await page.click('.rd-seg button >> nth=1'); ok(await until(()=>S.radio.noq===true),'문제 선택 단추가 손가락 누르기로 바뀜'); await page.click('.rd-seg button >> nth=0'); await until(()=>S.radio.noq===false);
  await page.click('.rd-pick >> nth=2'); await page.click('.rd-pick >> nth=3'); ok(await until(()=>String(S.radio.off)==='en,my')&&await picks()==='1100'&&await big()==='고른 것 이어 듣기'&&String((await store(ev,'meta/radio')).off)==='en,my','눌러서 빼면 가족 기록에 남음');
  const before=await store(ev,'meta/radio'); await ev(()=>{window.__reply=()=>R.q&&R.phase==='quiz'?(R.q.a+1)+'번':'';}); await page.click('.rd-big'); ok(await until(()=>R.phase==='done')&&await ev(()=>R.res.map(r=>r.kind).join())==='sj,vc','고른 것만 이어서 들음'); const after=await store(ev,'meta/radio'); ok(after.en===before.en&&after.my===before.my,'뺀 것은 자리가 그대로');
  await page.waitForTimeout(150); await ev(()=>rdHome()); await page.click('.rd-pick >> nth=0'); await page.click('.rd-pick >> nth=1'); ok(await until(()=>!!document.querySelector('.rd-big:disabled'))&&await big()==='들을 것을 골라 주세요','다 빼면 큰 단추는 안 눌림');
  await ev(()=>{rdRun({kind:'all'});}); ok(await until(()=>R.phase==='home'&&/골라 주세요/.test(R.note)),'말로 "라디오" 해도 안내만');
  await page.click('.rd-pick >> nth=1'); await until(()=>rdKinds().join()==='vc'); ok(await ev(()=>{S.planDay={vc:{n:10}};const a=rdDoneToday();S.planDay={sj:{n:5}};return a&&!rdDoneToday();}),'사자성어를 뺀 날은 고른 것을 들으면 아침 라디오 완료');
  for(const i of [0,2,3]){await page.click(`.rd-pick >> nth=${i}`);} ok(await until(()=>String(S.radio.off)==='')&&await picks()==='1111','다시 모두 고름'); await ev(()=>{S.planDay=null;rdClose();return radioOpen({});}); await ev(right);

  console.log('\n[5e] 어휘·영어 단어 10개/20개(실제 누르기)');
  await ev(()=>rdHome()); const pos=(await store(ev,'meta/radio')).vc; await page.click('.rd-cnt >> nth=0 >> text=20개'); ok(await until(()=>S.radio.cnt&&S.radio.cnt.vc===20)&&(await store(ev,'meta/radio')).cnt.vc===20&&await ev(()=>/어휘 20개/.test(document.querySelector('.rd-list').textContent)&&/영어 단어 10개/.test(document.querySelector('.rd-list').textContent)),'어휘만 20개로, 가족 기록에 저장');
  await ev(()=>{window.__srcs=[];window.__reply=()=>'';rdRun({kind:'vc',more:true});}); ok(await until(()=>R.phase==='done')&&(await page.waitForTimeout(150),(await store(ev,'meta/radio')).vc===pos+20)&&await ev(()=>window.__srcs.length)===20,'20개를 듣고 다음 자리는 20개 뒤');
  ok(await ev(()=>[...document.querySelectorAll('.rd-act button')].some(b=>b.textContent==='어휘 20개 더 듣기')&&stAll().some(t=>t.t==='어휘 20개 듣기')),'끝 화면 "20개 더", 공부 기록도 20개');
  await page.waitForTimeout(150); await ev(()=>rdHome()); await page.click('.rd-cnt >> nth=0 >> text=10개'); ok(await until(()=>S.radio.cnt.vc===10),'다시 10개'); await ev(right);

  console.log('\n[5f] 문제은행을 열면 들은 것이 함께 간다');
  const opened=f=>ev(s=>{window.__opened=[];eval(s);return window.__opened[0];},f); const n=await ev(()=>fpRec());
  ok(/^-v\d+-e\d+/.test(n)&&(await opened("asOpenExam(false)")).endsWith('#fpa'+n),'루미의 문제은행 단추 '+n);
  ok((await opened("planGo('exam')")).endsWith('#fpa'+n)&&(await opened("planGo('hist')")).endsWith('#fpa'+n+'-hist'),'공부·역사 듣기 단추도 같이 보냄');
  await ev(()=>rdHome()); ok((await ev(()=>[...document.querySelectorAll('#rd-root a')].map(a=>a.getAttribute('href')))).some(h=>h.endsWith('#fpa'+n+'-hist')),'라디오의 역사 교과서 열기 링크도');

  console.log('\n[6] 신화, 소리·마이크가 안 될 때');
  await ev(()=>{window.__noMp3=true;window.__said=[];rdRun({kind:'my'});}); ok(await until(()=>R.phase==='done')&&(await day(ev)).my&&(await ev(()=>window.__said)).includes('옛날 옛날에.'),'mp3 를 못 받으면 기기 음성으로 읽고 완료까지');
  await ev(()=>{window.__noMp3=false;window.__reply=()=>'음 글쎄';rdRun({kind:'my',quiz:true});}); ok(await until(()=>R.phase==='quiz'&&!R.mic&&/눌러/.test(R.note)),'세 번 못 알아들으면 단추로 안내');
  for(let i=0;i<2;i++){await until(()=>!!R.ans);await ev(()=>{const b=document.querySelectorAll('.rd-os button')[R.q.a];b.click();});await page.waitForTimeout(60);} ok(await until(()=>R.phase==='done'),'단추로 답해도 완료');
  await ev(()=>{window.__block=true;rdRun({kind:'sj'});}); ok(await until(()=>/재생 단추/.test(R.note)),'자동 재생이 막히면 재생 단추 안내'); await ev(()=>{window.__block=false;rdToggle();}); ok(await until(()=>R.i>=1),'누르면 이어서 재생');
  const b0=(await store(ev,'meta/radio')).sj; await ev(()=>rdClose()); await page.waitForTimeout(150); ok(await ev(()=>!document.getElementById('rd-root')&&!A.listening)&&(await store(ev,'meta/radio')).sj===b0,'닫으면 멈추고 완료로 치지 않음');
  await ev(()=>{R.data=null;window.__noRadio=true;return radioOpen({});}); ok(/불러오지 못했어요/.test(await ev(()=>document.getElementById('rd-root').textContent)),'자료가 없으면 안내만 하고 앱은 그대로'); await ev(()=>{rdClose();window.__noRadio=false;});

  console.log('\n[7] Gemini 도구·실시간');
  ok(await ev(async()=>{const r=await asTool('play_radio',{kind:'my'});const g=A.radioGo;A.radioGo=null;return r.status==='opened'&&g.kind==='my';}),'play_radio 도구가 라디오를 예약'); ok(await ev(async()=>Array.isArray((await asTool('get_today_info',{})).timetable)),'오늘 요약에 시간표 포함');
  await ctx.close();

  console.log('\n[8] 주소로 들어오기');
  ({ctx,page,ev,until}=await open('?done=hist')); ok((await day(ev)||{}).hist&&!/done=/.test(await ev(()=>location.search)),'?done=hist → 완료로 표시하고 주소에서 지움'); await ctx.close();
  ({ctx,page,ev,until}=await open('?view=wall&radio=all')); ok(await until(()=>R.phase==='done'),'?radio=all → 사자성어와 신화를 이어서'); d=await day(ev); ok(d.sj&&d.my&&/view=wall/.test(await ev(()=>location.search)),'둘 다 완료, 벽걸이 주소는 유지'); await ctx.close();

  console.log('\n[8a] 사자성어 훈음');
  ({ctx,page,ev,until}=await open('')); await ev(()=>{window.__hold=true;_pinUntil=Date.now()+1e7;radioOpen({kind:'sj',start:true});}); await until(()=>R.phase==='play'&&!!R.end);
  ok(await ev(()=>{const it=R.items[R.i],s=[...document.querySelectorAll('.rd-hun span')].map(x=>x.textContent);return s.length===4&&s.join('|')===['지을','마음','석','날'].map((h,i)=>h+' '+it.e[i]).join('|');}),'한자 아래에 글자마다 훈음'); await ctx.close();

  console.log('\n[8a-2] 건너뛰기(실제 누르기)');
  ({ctx,page,ev,until}=await open('')); await ev(()=>{delete window.__askAuto;return radioOpen({});}); await until(()=>R.phase==='home');
  const row=()=>ev(()=>document.querySelector('.rd-it b+small').textContent), was=await row();
  await page.click('.rd-it >> nth=0 >> text=건너뛰기'); await page.click('.ask-ov button:has-text("건너뛰기")');
  ok(await until(()=>(S.radio||{}).sj===5)&&(await store(ev,'meta/radio')).sj===5&&await row()!==was&&!((await day(ev))||{}).sj,'다음 묶음으로 넘어가고 오늘 완료로는 치지 않음'); await ctx.close();

  console.log('\n[8a-3] 오래된 기록을 들고 있어도 같은 것이 또 나오지 않음(네 가지)');
  ({ctx,page,ev,until}=await open('')); await ev(()=>radioOpen({})); await until(()=>R.phase==='home'&&R.data.vc);
  for(const k of ['sj','vc','en','my']){
    const r=await ev(async k=>{const n=rdCnt(k); await radioRef().set({[k]:n},{merge:true});
      S.radio={...S.radio,[k]:0}; S.planDay={done:{},[k]:{from:0}}; S.routineDate='2000-01-01';   // 어제부터 켜 둔 화면
      const run=rdRun({kind:k}); await new Promise(r=>setTimeout(r,300)); const e=R.items[0]&&R.items[0].e, want=R.data[k][n%R.data[k].length].e, day=S.routineDate===todayStr(); rdStop(); return{e,want,day};},k);
    ok(r.e===r.want&&r.day,k+': 서버의 다음 자리부터 틀고 오늘 날짜로 바꿈');
  }
  const no=await ev(async()=>{const old=radioRef; radioRef=()=>({get:async()=>{throw new Error('offline');}}); S.radio=undefined; await rdRun({kind:'sj'}); radioRef=old; return{p:R.phase,n:R.note===RD_NOPOS};});
  ok(no.p==='home'&&no.n,'가족 기록을 못 받았으면 처음 것부터 틀지 않고 알림'); await ctx.close();

  console.log('\n[8a-4] 오늘 들은 것으로 남은 옛 묶음');
  ({ctx,page,ev,until}=await open('')); await ev(()=>{delete window.__askAuto;return radioOpen({});}); await until(()=>R.phase==='home');
  const stale=await ev(async()=>{await radioRef().set({sj:10},{merge:true}); await planDayRef(todayStr()).set({done:{},sj:{from:0,n:5}}); await radioOpen({}); return{from:rdSet('sj').from,seen:rdSeen('sj'),want:R.data.sj.length>10?10:10%R.data.sj.length};});
  ok(stale.from===stale.want&&!stale.seen,'들은 자리와 안 맞는 오늘 기록은 버리고 다음 것을 보여 줌');
  await ev(async()=>{await radioRef().set({sj:5},{merge:true}); await radioOpen({});});
  ok(await ev(()=>rdSet('sj').from===0&&rdSeen('sj')),'방금 들은 것은 그대로 ‘다시’');
  await page.click('.rd-it >> nth=0 >> text=건너뛰기'); await page.click('.ask-ov button:has-text("건너뛰기")');
  ok(await until(()=>!S.planDay.sj&&rdSet('sj').from===5)&&(await store(ev,'meta/radio')).sj===5,'오늘 들은 것도 건너뛰면 다음 묶음, 자리는 두 번 넘기지 않음'); await ctx.close();

  console.log('\n[8b] 열쇠');
  ({ctx,page,ev,until}=await open('',null,true)); await ev(()=>{_pinUntil=Date.now()+1e7;return radioOpen({});}); ok(await ev(()=>R.phase==='lock'&&/아직 열지 않았어요/.test(document.getElementById('rd-root').textContent)),'열기 전 안내'); await page.screenshot({path:path.join(tmp,'radio_lock.png')});
  const msg=f=>ev(s=>{const keep=S.radio; eval(s); rdRender(); const t=document.getElementById('rd-root').textContent; S.radio=keep; rdRender(); return t;},f);
  ok(/아직 받지 못했어요/.test(await msg('S.radio=undefined'))&&/링크로 열리지 않아요/.test(await msg("S.radio={key:'x'}")),'기록을 못 받음·링크가 안 맞음을 나눠 알림');
  ok(await ev(()=>!/열쇠/.test(document.getElementById('rd-root').textContent)&&typeof rdSetKey==='undefined'),'열쇠 넣는 화면이 없음');
  ok(await ev(()=>{const a=document.querySelector('#rd-root a.rd-big');return!!a&&a.textContent==='라디오 열기'&&a.getAttribute('href').endsWith('#radio');}),'잠긴 화면의 라디오 열기 단추 → 문제은행 #radio');
  await ev(()=>{location.hash='rk=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx';}); await page.waitForTimeout(300); ok(!(await store(ev,'meta/radio')||{}).key&&await ev(()=>R.phase==='lock'&&!location.hash),'틀린 링크는 저장하지 않음');
  await ev(k=>{location.hash='rk='+k;},K); ok(await until(()=>R.phase==='home')&&(await store(ev,'meta/radio')).key===K&&await ev(()=>!location.hash),'열기 링크: 저장하고 바로 열림, 주소에서 지움');
  ok(await ev(()=>/한 번 누르면 열려요/.test(document.querySelector('.rd-list').textContent)&&[...document.querySelectorAll('.rd-it a.pl-go')].filter(a=>a.getAttribute('href').endsWith('#radio')).length===2),'어휘·영어는 열기 전에는 안내와 열기 단추');
  await ev(k=>{location.hash='rk2='+k;},K2); ok(await until(()=>!!(R.data&&R.data.vc)&&[...document.querySelectorAll('.rd-it b')].some(b=>b.textContent==='어휘 10개')&&!document.querySelector('.rd-list').textContent.includes('한 번 누르면'))&&(await store(ev,'meta/radio')).key2===K2,'어휘·영어 링크: key2 저장, 바로 열림');
  ok(await ev(async k=>{const keep=S.radio; S.radio={}; R.data=null; await radioOpen({}); const r=R.phase==='home'&&!!R.data.vc&&JSON.parse(localStorage.getItem('fp_rk')).key===k; S.radio=keep; rdRender(); return r;},K),'가족 기록에 없어도 이 기기에 둔 것으로 열림');
  const x2=await open('#rk='+K,null,true); ok(await x2.until(()=>R.open&&R.phase==='home')&&(await store(x2.ev,'meta/radio')).key===K,'앱이 꺼져 있을 때 링크로 열어도 됨'); await x2.ctx.close();
  await ev(right); await ev(()=>{rdRun({kind:'sj'});}); await until(()=>R.phase==='done'); ok((await store(ev,'meta/radio')).key===K&&(await store(ev,'meta/radio')).sj===5,'완료를 저장해도 열쇠가 남음'); await ctx.close();

  console.log('\n[9] 화면 (가짜 서버 기준 캡처)');
  await Promise.all([[1138,712],[1280,800],[390,844]].map(async([w,h])=>{
    let {ctx,page,ev,until}=await open('',{width:w,height:h});
    await ev(()=>{window.__askAuto=()=>'1234';window.__hold=true;_pinUntil=Date.now()+1e7;asSetCfg({radioMic:false});return planRef().set({periods:[{from:'2000-01-01',to:'2099-01-01'}],rows:PLAN_SAMPLE.map(([s,e,text,days,go],i)=>({id:'r'+i,s,e,text,days:PLAN_ALL,go:go||''})).concat({id:'n',s:'00:00',e:'23:59',text:'문제은행에서 역사 교과서 소리 내어 읽기',days:PLAN_ALL,go:'hist'})});});
    for(const th of ['dark','light']){
      await ev(t=>{S.theme=t;applyPrefs();S.tab='stamp';render();},th); await page.waitForTimeout(250);
      const shot=async n=>{await page.screenshot({path:path.join(tmp,`radio_${n}_${w}_${th}.png`)});const o=await ev(()=>{const r=document.querySelector('.rd-ov')||document.querySelector('.sheet')||document.getElementById('app');const out=[...r.querySelectorAll('button,.pl-txt,.rd-e,.rd-q')].filter(e=>{const b=e.getBoundingClientRect();return b.width&&(b.right>innerWidth+1||b.left<-1);}).length;return{out,sc:r.classList.contains('rd-ov')&&r.scrollHeight>r.clientHeight+1};});ok(!o.out&&!(o.sc&&w>=1000),`${n} ${w}×${h} ${th}: 옆으로 안 넘침${w>=1000?', 라디오는 스크롤 없음':''}`);};
      await shot('home'); if(w>=1000){await ev(()=>{asSetCfg({homeView:'all'});render();}); await shot('homeall'); await ev(()=>{asSetCfg({homeView:'kid'});});}
      await ev(()=>openPlan()); await shot('plan'); await ev(()=>{S.planEdit=true;render();}); await shot('planedit'); await ev(()=>planForm('r1')); await page.waitForTimeout(350); ok(await ev(()=>!!document.getElementById('pf-text')),'칸 고치기 시트가 열림'); await shot('planform'); await ev(()=>{closeOverlay();S.planEdit=false;}); await page.waitForTimeout(350);
      await ev(()=>radioOpen({})); await shot('rdhome'); await ev(()=>{const was=S.radio;S.radio={...was,sj:5,vc:10,en:10,my:1};R.res=[{kind:'vc',n:10},{kind:'en',n:10}];R.phase='done';rdRender();window.__was=was;}); await shot('rddone'); await ev(()=>{R.phase='home';rdRender();}); await shot('rdhomefull'); await ev(()=>{S.radio=window.__was;R.phase='home';rdRender();}); await ev(()=>{rdRun({kind:'sj'});}); await until(()=>R.phase==='play'&&!!R.end); await shot('rdplay'); await ev(()=>rdMove(9)); await until(()=>R.phase==='quiz'&&!!R.ans); await page.waitForTimeout(60); await shot('rdquiz'); await ev(()=>rdClose());
    }
    await ctx.close();
    if(w>=1000){({ctx,page,ev,until}=await open('?view=wall',{width:w,height:h})); await ev(()=>{asSetCfg({awakeMode:'always'});return planRef().set({periods:[{from:'2000-01-01',to:'2099-01-01'}],rows:[{id:'n',s:'00:00',e:'23:59',text:'아침 먹으며 사자성어 듣기',days:PLAN_ALL,go:'radio'}]});}); await page.waitForTimeout(200);
      for(const l of ['lanes','cards']){await ev(l=>{asSetCfg({wallLayout:l});render();},l); await page.screenshot({path:path.join(tmp,`radio_wall_${l}_${w}.png`)}); ok(await ev(()=>{const b=innerHeight;return [...document.querySelectorAll('.wall .w-card')].every(e=>e.getBoundingClientRect().bottom<=b+1&&e.scrollHeight<=e.clientHeight+2);}),`벽걸이 ${l} ${w}×${h}: 카드가 화면 안에 있고 내용이 안 잘림`);} await ctx.close();}
  }));

  console.log('\n[9b] 우리집 "오늘의 사자성어" = 라디오가 오늘 들려주는 5개');
  {const {ctx,page,ev,until}=await open(''); const seen=()=>ev(()=>[...document.querySelectorAll('.wd-ic .wd-i b')].map(e=>e.textContent).join()), set=()=>ev(()=>rdSet('sj').items.map(x=>x.e).join());
    await until(()=>!!R.data); await page.waitForTimeout(100); const a=await seen(); ok(a===W.slice(0,5).join()&&a===await set(),'앱을 열면 저절로 오늘의 5개가 나옴: '+a);
    await ev(()=>{asSetCfg({radioMic:false});return radioOpen({});}); await ev(()=>{rdRun({kind:'sj'});}); await until(()=>R.phase==='quiz'&&!!R.ans); await ev(()=>rdClose()); await page.waitForTimeout(200); ok(await seen()===a&&await ev(()=>S.radio.sj)===5,'끝까지 듣기만 하고 문제를 그만둬도 완료, 오늘은 같은 5개');
    await ev(()=>{S.planDay=null;render();}); ok(await seen()===W.slice(5,10).join(),'다음 날에는 다음 5개'); await ctx.close();}
  {const {ctx,page,ev}=await open('',null,true); await page.waitForTimeout(300); ok(await ev(()=>!R.data&&document.querySelectorAll('.wd-ic .wd-i').length===5),'라디오가 안 열린 기기에서는 앱에 든 사자성어 5개'); await ctx.close();}

  if(fs.existsSync(path.join(root,'radio'))){
    console.log('\n[10] 실제 라디오 자료(잠긴 파일)');
    const all=['sj','my',...['vc','en'].filter(n=>fs.existsSync(path.join(root,'radio',n+'.bin'))),...fs.readdirSync(path.join(root,'radio/a')).map(f=>'a/'+f.replace('.bin',''))], rd=n=>fs.readFileSync(path.join(root,'radio',n+'.bin'));
    ok(!fs.readdirSync(path.join(root,'radio')).concat(fs.readdirSync(path.join(root,'radio/a'))).some(f=>!/^a$|\.bin$/.test(f)),'잠그지 않은 파일이 없음');
    ok(all.every(n=>{const b=rd(n);return new Set(b.subarray(0,4096)).size>200&&!b.includes('ID3\x04')&&!b.includes('사자성어');}),'파일 '+all.length+'개가 모두 암호문으로 보임');
    if(process.env.RADIO_KEY){   // 열쇠가 있을 때만 내용까지 확인
      const un=n=>{const b=rd(n),d=crypto.createDecipheriv('aes-256-gcm',Buffer.from(process.env.RADIO_KEY,'base64url'),b.subarray(0,12));d.setAAD(Buffer.from(n));d.setAuthTag(b.subarray(-16));return Buffer.concat([d.update(b.subarray(12,-16)),d.final()]);};
      const S=JSON.parse(un('sj')).d,M=JSON.parse(un('my')).d; ok(S.every(x=>x.e&&x.m&&x.t.length===x.L.length&&Array.isArray(x.g))&&M.every(x=>x.q.every(q=>q[2].length===3)&&x.t.length===x.L.length),`사자성어 ${S.length}개·신화 ${M.length}편 모양이 맞음`);
      ok([...S,...M].every(x=>un('a/'+x.a).subarray(0,3).toString()==='ID3'),'음성이 모두 풀림');
    }
    if(process.env.RADIO_KEY2){
      const un=n=>{const b=rd(n),d=crypto.createDecipheriv('aes-256-gcm',Buffer.from(process.env.RADIO_KEY2,'base64url'),b.subarray(0,12));d.setAAD(Buffer.from(n));d.setAuthTag(b.subarray(-16));return Buffer.concat([d.update(b.subarray(12,-16)),d.final()]);};
      for(const n of ['vc','en']){const L=JSON.parse(un(n)).d; ok(L.length>100&&L.every(x=>x.e&&x.m&&x.t.length===x.L.length)&&L.every(x=>un('a/'+x.a).subarray(0,3).toString()==='ID3'),n+' '+L.length+'개 모양·음성');}
    }
  }
  console.log(errs.length?'\n페이지 오류:\n  '+errs.join('\n  '):'\n페이지 오류: 없음'); await browser.close();
  console.log(fails||errs.length?'\n실패 있음':'\n모든 검사 통과'); process.exit(fails||errs.length?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
