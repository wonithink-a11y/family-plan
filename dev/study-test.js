// 자녀 플래너(공부 추가·완료·복습·시험 나누기·이번 주·루미·백업) 테스트: PLAYWRIGHT_PATH=... node dev/study-test.js  (가짜 Firestore, 외부 연결 없음)
const fs=require('fs'),path=require('path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH||'playwright');
const root=path.join(__dirname,'..'), tmp=path.join(root,'.tmp'); fs.mkdirSync(tmp,{recursive:true});
let html=fs.readFileSync(path.join(root,'index.html'),'utf8').replace(/<script src="https:\/\/www\.gstatic\.com\/firebasejs\/[^"]+"><\/script>/g,'');
html=html.replace('<style>','<script>'+fs.readFileSync(path.join(__dirname,'firestore-stub.js'),'utf8')+'</script>\n<style>');
fs.writeFileSync(path.join(tmp,'index_study.html'),html);
let fails=0; const errs=[], ok=(c,m)=>{console.log((c?'  ✓ ':'  ✗ ')+m);if(!c)fails++;};
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',args:['--no-sandbox','--allow-file-access-from-files']});
  const ctx=await browser.newContext({viewport:{width:1138,height:712}}); ctx.setDefaultTimeout(6000);
  await ctx.addInitScript(()=>{localStorage.setItem('fc','TEST');window.fetch=()=>Promise.resolve(new Response('{}',{status:500}));});
  const page=await ctx.newPage(); page.on('pageerror',e=>errs.push(e.message)); page.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text());});
  await page.clock.setFixedTime(new Date(2027,0,6,16,0));   // 수요일, 달이 바뀌는 계획도 보이는 날짜
  await page.goto('file://'+path.join(tmp,'index_study.html')); await page.waitForTimeout(800);
  const ev=(f,a)=>page.evaluate(f,a), W=ms=>page.waitForTimeout(ms||150), save=async()=>{await page.click('.save-btn');await W(450);};
  await ev(()=>{S.showBanner=false;render();});

  console.log('\n[1] 공부 추가·마침·고치기');
  await page.click('.nav-btn:has-text("공부")'); await W();
  ok(await ev(()=>S.lsSub)==='study'&&/할 공부를 넣어/.test(await page.innerText('.st-list')),'공부 탭의 첫 화면은 플래너, 빈 상태 안내');
  await page.click('.st-day .pl-go.pri'); await W(); await page.click('.save-btn'); await W();
  ok(/무엇을 공부할지/.test(await page.innerText('.sheet')),'내용이 비면 저장하지 않고 안내');
  await page.selectOption('#sf-s','영어'); await page.fill('#sf-t','단어 20개'); await page.click('.sheet .pl-fs button:has-text("3일·7일 뒤")'); await save();
  let r=await ev(()=>stAll().map(t=>[t.d,t.s,t.t,t.m,t.k].join('|')).sort());
  ok(r.join()==='2027-01-06|영어|단어 20개|30|study,2027-01-09|영어|단어 20개 복습|15|review,2027-01-13|영어|단어 20개 복습|15|review','복습이 3일·7일 뒤에 저절로 들어감(PIN 없이) '+r.length);
  ok(await ev(()=>Object.keys(window.__store).filter(k=>/routine\/study-/.test(k)).join())==='families/TEST/routine/study-2027-01','달마다 문서 하나(새 컬렉션 없음)');
  await page.click('.st-row .pl-ck'); await W(); ok(await ev(()=>!!stOn(todayStr())[0].done)&&/1\/1/.test(await page.innerText('.st-day .sec-h'))&&/30분/.test(await page.innerText('.st-sum')),'체크하면 마침, 이번 주 시간에 더해짐');
  await page.click('.st-row .pl-ck'); await W(); ok(await ev(()=>!stOn(todayStr())[0].done),'다시 누르면 취소');
  await page.click('.st-tx'); await W(); await page.fill('#sf-d','2027-02-01'); await page.fill('#sf-t','단어 40개'); await save();
  ok(await ev(()=>stAll().length===3&&stOn('2027-02-01')[0].t==='단어 40개'&&!stOn('2027-01-06').length&&S.stDay==='2027-02-01'),'다른 달로 옮겨도 하나만 남고 그날이 보임');
  await page.click('.st-tx'); await W(); await ev(()=>{window.__askAnswer=[true];}); await page.click('.sheet button:has-text("지우기")'); await W(450); ok(await ev(()=>stAll().length)===2,'지우기');

  console.log('\n[2] 시험 범위를 날짜별로 나누기');
  await ev(()=>{setTab('study');stWrite(stAll().map(t=>[t,true]));}); await W(); await page.click('.st-ex .pl-go'); await W();
  await page.click('.save-btn'); await W(); ok(/시험 이름을/.test(await page.innerText('.sheet'))&&/석 달 안/.test(await page.innerText('.sheet')),'이름·날짜가 없으면 안내');
  await page.fill('#xf-n','중간고사'); await page.fill('#xf-d','2027-02-03'); await page.fill('#xu-0','1단원, 2단원, 3단원'); await page.fill('#xu-1','1단원, 2단원, 3단원, 4단원'); await page.fill('#xd-2','2027-02-04'); await save();
  r=await ev(()=>{const l=stAll(),g=k=>l.filter(t=>t.k===k),n={};l.forEach(t=>n[t.d]=(n[t.d]||0)+1);return{s:g('study').length,r:g('review').length,f:g('final').length,max:Math.max(...Object.values(n)),out:l.filter(t=>t.d<'2027-01-06'||t.d>=(t.s==='영어'?'2027-02-04':'2027-02-03')).length,order:g('study').filter(t=>t.s==='수학').sort((a,b)=>a.d.localeCompare(b.d)).map(t=>t.u).join(),rv:g('review').every(t=>l.some(s=>s.k==='study'&&s.s===t.s&&s.u===t.u&&addDays(s.d,3)<=t.d)),fin:g('final').every(t=>l.every(s=>s.s!==t.s||s.d<=t.d)),x:S.exams.length};});
  ok(r.s===8&&r.f===3&&r.r>=7&&!r.out&&r.x===1,'단원 8개·과목별 전체 복습 3개, 모두 오늘부터 시험 전날까지 '+JSON.stringify(r)); ok(r.max<=3,'하루에 몰리지 않음(최대 '+r.max+'개)'); ok(r.order==='1단원,2단원,3단원,4단원'&&r.rv&&r.fin,'단원 순서대로, 복습은 사흘 뒤, 전체 복습은 맨 뒤');
  ok(/중간고사/.test(await page.innerText('.st-ex'))&&/수학/.test(await page.innerText('.st-ex')),'시험 칸에 과목별 진도');
  await page.click('.st-row .pl-ck'); await W(); const dn=await ev(()=>stAll().filter(t=>t.done).map(t=>t.id+t.u).join());
  await page.click('.st-eh .sec-btn'); await W(); await page.fill('#xf-d','2027-01-20'); await page.fill('#xd-2',''); await page.click('#pf-days button:has-text("일")'); await save();
  r=await ev(()=>{const l=stAll();return{dn:l.filter(t=>t.done).map(t=>t.id+t.u).join(),dup:new Set(l.map(t=>t.s+t.u+t.k)).size===l.length,sun:l.some(t=>!t.done&&new Date(t.d+'T00:00').getDay()===0),late:l.some(t=>t.d>='2027-01-20'),s:l.filter(t=>t.k==='study').length};});
  ok(r.dn===dn&&r.dup&&!r.sun&&!r.late&&r.s===8,'시험을 고치면 마친 것은 두고 남은 것만 다시 나눔(쉬는 요일 제외) '+JSON.stringify(r));
  ok(await ev(()=>{const x={id:'t',d:'2027-01-07',m:30,rv:true,days:[0],subs:[{s:'수학',d:'',u:['가','나','다']}]};const l=stSpread(x,todayStr(),[]);return l.length>=4&&l.every(t=>t.d==='2027-01-06');}),'시험이 내일이어도 빠지는 단원이 없음');

  console.log('\n[3] 밀린 공부·이어서 한 날·이번 주');
  await ev(()=>{const D=n=>addDays(todayStr(),n),d=(n,o)=>[{...stNew({d:D(n),s:'국어',t:'독서'}),...o}];stWrite([d(-1,{done:1}),d(-3,{done:1}),d(-3,{}),d(-5,{}),d(-6,{done:1})]);}); await W();
  ok(await ev(()=>stStreak())===3,'계획이 없던 날은 건너뛰고 이어서 셈'); ok(/2개가 남아/.test(await page.innerText('.st-late')),'지난 공부 안내'); await page.click('.st-late button'); await W(); ok(await ev(()=>!stLate().length&&stOn(todayStr()).filter(t=>t.t==='독서').length===2),'오늘로 옮기기(지난달 것도)');
  await page.click('.st-b:nth-child(5)'); await W(); ok(await ev(()=>S.stDay)==='2027-01-08'&&/금요일/.test(await page.innerText('.st-day .sec-t')),'막대를 누르면 그날 계획'); await page.click('[aria-label="다음 주"]'); await W(); ok(await ev(()=>S.stDay)==='2027-01-15','다음 주로');

  console.log('\n[4] 우리집·일정·브리핑');
  r=await ev(()=>{setTab('stamp');const t=todoToday();return{rows:t.rows.filter(x=>x.s==='공부').length,txt:document.querySelector('.td-row button.td-t').textContent,kid:mbEvents('kid',20).some(e=>e.title==='중간고사 국어·수학·영어'),on:asEventsOn('2027-01-20').some(e=>e.id==='exam')};});
  ok(r.rows===1&&/외 \d+개/.test(r.txt)&&r.kid&&r.on,'오늘 할 일에 공부 한 줄, 시험 날은 딸 일정에 저절로 '+r.txt);
  const n0=await ev(()=>stOn(todayStr()).filter(t=>!t.done).length); await page.click('.td-row:has(button.td-t) .pl-ck'); await W(); ok(await ev(()=>stOn(todayStr()).filter(t=>!t.done).length)===n0-1,'우리집에서 바로 마침'); await page.click('.td-row button.td-t'); await W(); ok(await ev(()=>S.tab+S.lsSub)==='liststudy','누르면 플래너로');
  await ev(()=>{setTab('cal');}); await W(); ok(await ev(()=>[...document.querySelectorAll('.cal-holi-chip')].some(e=>e.textContent==='시험')),'달력에도 시험 표시');

  console.log('\n[5] 루미');
  const L=q=>ev(q=>asLocal(q),q); let a=await L('오늘 공부 뭐야'); ok(/오늘 할 공부는/.test(a),a); a=await L('시험 언제야'); ok(/중간고사는 .*1월 20일.*14일 남/.test(a),a); a=await L('수학 시험 범위 알려줘'); ok(/수학 1단원, 2단원, 3단원, 4단원/.test(a),a);
  a=await L('내일 과학 3단원 문제 풀기 1시간 공부 계획에 넣어 줘'); r=await ev(()=>A.pending&&A.pending.payload); ok(r&&r.subject==='과학'&&r.text==='3단원 문제 풀기'&&r.minutes===60&&r.date==='2027-01-07'&&!(await ev(()=>stOn('2027-01-07').some(t=>t.s==='과학'))),'말로 넣기는 확인을 기다림: '+a);
  await ev(()=>asConfirmPending(true)); await W(); ok(await ev(()=>stOn('2027-01-07').some(t=>t.s==='과학'&&t.m===60)),'확인하면 저장');
  a=await L('국어 공부 다 했어'); await ev(()=>asConfirmPending(true)); await W(); ok(await ev(()=>stOn(todayStr()).filter(t=>t.s==='국어').every(t=>t.done)),'말로 마침 표시: '+a);
  ok(await L('이차방정식 공부하는 방법 알려줘')===null&&await L('공부하기 싫어')===null,'공부 고민·질문은 건드리지 않음');
  a=await L('딸 매주 화요일 오후 5시 영어 학원 등록해 줘'); r=await ev(()=>A.pending.payload); ok(r.repeat==='weekly'&&r.title==='영어 학원'&&r.time==='17:00'&&r.date==='2027-01-12','매주 일정도 말로: '+a); await ev(()=>asConfirmPending(true)); await W(); ok(/영어 학원/.test(await L('딸 1월 26일 일정 알려줘')),'다음 회차에도 나옴');
  await ev(()=>asSetCfg({lumiMode:'readonly'})); ok(await L('내일 과학 공부 넣어 줘')===null,'조회 전용이면 넣지 않음'); await ev(()=>asSetCfg({lumiMode:'full'}));

  console.log('\n[5b] 라디오를 마치면 오늘 공부에 체크');
  const n1=await ev(()=>{const n=stAll().length;setTab('study');return n;}); ok(!/사자성어 5개/.test(await page.innerText('.st-list')),'라디오를 못 여는 가족에게는 안 보임');
  await ev(()=>radioRef().set({key:'TESTKEY',sj:0,my:0})); await W(); ok(/사자성어 5개 듣기[\s\S]*마치면 저절로/.test(await page.innerText('.st-list'))&&await ev(()=>stAll().length)===n1&&!(await ev(()=>todoToday().rows.some(x=>/사자성어 5개/.test(x.text)))),'듣기 전에는 안내 한 줄(기록은 아직 없음)');
  await ev(async()=>{const set={kind:'sj',from:0,items:[1,2,3,4,5]};R.data={sj:Array(20).fill(0),my:[0]};await rdFinish(set);await rdFinish(set,{first:1,total:5});}); await W();
  r=await ev(()=>({l:stAll().filter(t=>t.k==='radio'),n:document.querySelectorAll('.st-list .st-row').length,m:stDay(todayStr()).length})); ok(r.l.length===1&&r.l[0].done&&r.l[0].m===10&&r.n===r.m&&/사자성어 5개 듣기/.test(await page.innerText('.st-row.on:has-text("라디오")')),'다 들으면(문제를 틀려도) 체크, 두 번 들어도 하나');
  await ev(()=>{stToggle(stRdId('sj',todayStr()));}); await W(); ok(await ev(()=>!stOn(todayStr()).some(t=>t.k==='radio'&&t.done)&&!stLate().some(t=>t.k==='radio')),'잘못 체크됐으면 손으로 풀 수 있음');

  console.log('\n[6] 백업에서 되살리기');
  r=await ev(async()=>{const c=JSON.parse(JSON.stringify(await bkRead())), n=stAll().length, lost=stOn(todayStr()).slice(0,2), x=S.exams[0]; await stWrite(lost.map(t=>[t,true]),del=>({[x.id]:del})); await stWrite([[stNew({d:todayStr(),s:'도덕',t:'새로 넣은 것'})]]); await new Promise(r=>setTimeout(r,50)); const mid=stAll().length; await bkRestore(c,'fill'); await new Promise(r=>setTimeout(r,50)); const f=stAll().length; await bkRestore(c,'over'); await new Promise(r=>setTimeout(r,50)); return{n,mid,f,o:stAll().length,ex:S.exams.length,keep:stAll().some(t=>t.s==='도덕')};});
  ok(r.mid===r.n-1&&r.f===r.n+1&&r.o===r.n+1&&r.ex===1&&r.keep,'지워진 공부·시험만 채우고 새로 넣은 것은 남음 '+JSON.stringify(r));

  console.log('\n[7] 화면 (가짜 서버 기준 캡처)');
  for(const [w,h,th] of [[1138,712,'dark'],[1138,712,'light'],[1280,800,'dark'],[390,844,'dark'],[390,844,'light']]){
    await page.setViewportSize({width:w,height:h}); await ev(t=>{S.theme=t;applyPrefs();setTab('study');},th); await W(300);
    const m=await ev(()=>{const s=document.querySelector('.screen');return{x:s.scrollWidth-s.clientWidth,small:[...document.querySelectorAll('.st-cols button')].filter(b=>b.getBoundingClientRect().height<43.5||b.getBoundingClientRect().width<40).length,cut:[...document.querySelectorAll('.st-cols .sec *')].filter(e=>e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline').length,fold:Math.round(document.querySelector('.st-week').getBoundingClientRect().bottom)};});
    ok(m.x<=0&&!m.small&&!m.cut,`${w}×${h} ${th} 넘침·작은 단추 없음 `+JSON.stringify(m)); await page.screenshot({path:path.join(tmp,`study_${w}_${th}.png`)});
    await ev(()=>stExam(S.exams[0].id)); await W(400); ok(await ev(()=>{const b=document.querySelector('.overlay .sheet');return b.scrollWidth<=b.clientWidth+1;}),'시험 시트가 옆으로 넘치지 않음'); await page.screenshot({path:path.join(tmp,`study_sheet_${w}_${th}.png`)}); await ev(()=>closeOverlay()); await W(400);
  }
  console.log('\n[8] 방학 시간표 그림');
  await page.setViewportSize({width:1138,height:712}); await ev(async()=>{const t=[['08:00','08:30','일어나서 씻기'],['08:30','09:00','아침 먹으며 사자성어 듣기','radio'],['09:00','10:30','수학 예습'],['12:00','13:00','점심'],['15:30','17:00','책 읽기'],['17:00','18:00','운동'],['21:00','22:30','자유 시간'],['23:00','','잠자기']];await planRef().set({periods:VAC_DEF,rows:t.map(([s,e,text,go],i)=>({id:'r'+i,s,e,text,days:PLAN_ALL,go:go||''}))});}); await W();
  await page.click('.st-day .pl-go:has-text("방학 시간표")'); await W(); r=await ev(()=>({b:[...document.querySelectorAll('.pb')].map(e=>e.className.match(/pk-(\w+)/)[1]).join(),s:document.querySelectorAll('.pc-s').length,g:document.querySelectorAll('.pb-gap').length,m:document.querySelector('.pc-m').textContent}));
  ok(r.b==='ready,study,study,meal,study,sport,rest,sleep'&&r.s===8&&r.g===4,'적은 글에 맞는 그림이 저절로, 블록과 원이 같은 칸 '+JSON.stringify(r)); ok(/지금책 읽기17:00까지/.test(r.m),'원 가운데에 지금 할 일');
  ok(await ev(()=>{const x=planSpans(planRows(3)).pop();return x.s===1380&&x.e===1440&&x.wrap===480;}),'잠은 다음 날 첫 칸까지 이어 그림');
  await page.click('.pb-gap'); await W(); ok(await ev(()=>S.pf.s==='10:30'&&S.pf.e==='11:30'&&S.pf.days.join()==='1,2,3,4,5'),'빈 시간을 누르면 그 시각으로 적기'); await page.fill('#pf-text','농구'); ok(await ev(()=>document.querySelector('#pf-k .sel').textContent)==='운동','글을 적으면 그림이 따라 바뀜'); await page.click('#pf-k button:has-text("쉬기")'); await page.fill('#pf-text','농구 경기 보기'); await save();
  ok(await ev(()=>{const x=S.plan.rows.find(x=>x.text==='농구 경기 보기');return x&&x.k==='rest'&&planKind(x)==='rest';}),'직접 고른 그림이 먼저'); await page.click('.pb-b[aria-label*="농구 경기"]'); await W(); ok(await ev(()=>S.pf.text)==='농구 경기 보기','블록을 누르면 바로 고치기'); await ev(()=>closeOverlay()); await W(450);
  await ev(()=>{const p=document.querySelector('.pc-0'),b=p.ownerSVGElement.getBoundingClientRect(),k=b.width/340,a=pcPt(14*60+10,110).split(' ');const e=document.elementFromPoint(b.left+a[0]*k,b.top+a[1]*k);e.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:b.left+a[0]*k,clientY:b.top+a[1]*k}));}); await W(); ok(await ev(()=>S.pf.s==='14:00'&&S.pf.e==='15:00'),'원의 빈 곳을 눌러도 그 시각에 적기'); await ev(()=>closeOverlay()); await W(450);
  await page.clock.setFixedTime(new Date(2026,11,29,16,0)); ok(await ev(()=>{S.planSeg=null;setTab('study');return !isVac()&&!!document.querySelector('.st-day [onclick*=openPlan]');}),'방학 전에도 공부 탭에서 방학 시간표로 갈 수 있음'); await page.click('.st-day [onclick*=openPlan]'); await W(); ok(await ev(()=>!!document.querySelector('.pc')&&planSeg()==='plan'),'학기 중에 눌러도 학교가 아니라 방학 시간표가 열림');
  await page.setViewportSize({width:1138,height:712}); await ev(()=>setState({planWeek:true})); await W(); ok(await ev(()=>document.querySelectorAll('.tg-i.pk-study').length>=14&&document.querySelector('.tg').scrollWidth<=document.querySelector('.tg').clientWidth+1),'한 주 보기도 같은 색'); await page.screenshot({path:path.join(tmp,'clock_week.png')}); await page.clock.setFixedTime(new Date(2027,0,6,16,0));
  for(const [w,h,th] of [[1138,712,'dark'],[1138,712,'light'],[1280,800,'dark'],[390,844,'dark'],[390,844,'light']]){
    await page.setViewportSize({width:w,height:h}); await ev(t=>{S.theme=t;applyPrefs();S.planWeek=false;openPlan();},th); await W(300);
    const m=await ev(()=>{const s=document.querySelector('.screen');s.scrollTop=0;return{x:s.scrollWidth-s.clientWidth,small:[...document.querySelectorAll('.pl-day button')].filter(b=>b.getBoundingClientRect().height<43.5).length,cut:[...document.querySelectorAll('.pl-day .sec *')].filter(e=>e.scrollWidth>e.clientWidth+1&&!e.closest('svg')&&getComputedStyle(e).display!=='inline').length};}); ok(m.x<=0&&!m.small&&!m.cut,`${w}×${h} ${th} 넘침·작은 단추 없음 `+JSON.stringify(m));
    await page.screenshot({path:path.join(tmp,`clock_${w}_${th}.png`)}); await ev(()=>planForm('r2')); await W(400); await page.screenshot({path:path.join(tmp,`clock_sheet_${w}_${th}.png`)}); await ev(()=>closeOverlay()); await W(400);
  }
  console.log('\n[9] 원을 보며 예시 넣고 빼기');
  await page.setViewportSize({width:1138,height:712}); await ev(async()=>{S.theme='dark';applyPrefs();S.planEdit=false;S.planWeek=false;S.planDow=null;delete window.__store['families/TEST/meta/plan'];S.plan=null;openPlan();}); await W();
  const segs=()=>ev(()=>document.querySelectorAll('.pc-s').length), exb=t=>`.pb-b[aria-label^="${t}"]`; ok(await segs()===16&&/예시방학 하루16가지/.test(await ev(()=>document.querySelector('.pc-m').textContent)),'만들기 전에도 예시가 원으로 보임'); await page.screenshot({path:path.join(tmp,'pick_empty.png')});
  await page.click('text=예시로 시작'); await W(); ok(await segs()===16&&await ev(()=>!!document.querySelector('.pl-pick')&&document.querySelectorAll('.pb-b[aria-pressed=true]').length===16),'시작하면 바로 넣고 빼는 화면');
  await page.click(exb('책 읽기')); await W(); ok(await segs()===15&&await ev(()=>!S.plan.rows.some(r=>r.text==='책 읽기')&&!!document.querySelector('.pb.off')),'누르면 원에서 빠지고 목록에는 남음'); await page.screenshot({path:path.join(tmp,'pick_edit.png')}); await page.click(exb('책 읽기')); await W(); ok(await segs()===16,'다시 누르면 들어감');
  await ev(()=>{const s=document.querySelector('.screen');s.scrollTop=9999;}); const st0=await ev(()=>document.querySelector('.screen').scrollTop); await page.click(exb('자유 시간')); await W(); const at9=await ev(()=>({t:document.querySelector('.screen').scrollTop,c:document.querySelector('.pl-pick .pc').getBoundingClientRect().top})); ok(st0>200&&Math.abs(at9.t-st0)<70&&at9.c>0&&at9.c<400&&await ev(()=>document.querySelector('.pl-pick>.pc-c').getBoundingClientRect().bottom<=innerHeight),'아래 항목을 눌러도 원이 보이고 자리가 안 튐 '+JSON.stringify({st0,...at9}));
  await ev(()=>planForm(S.plan.rows.find(r=>r.text==='점심').id)); await ev(()=>{S.pf.e='15:00';return planSave();}); await W(450); ok(/시간과 겹쳐요/.test(await page.innerText('.pl-pick .pb-l')),'시간이 겹치면 알려 줌');
  await ev(()=>{window.__q=0;window.__oc=askConfirm;askConfirm=async()=>{window.__q++;return false;};}); await page.click(exb('점심')); await W(); ok(await ev(()=>window.__q===1&&S.plan.rows.some(r=>r.text==='점심')),'고쳐 둔 예시는 빼기 전에 물어봄'); await ev(()=>{askConfirm=window.__oc;});
  for(const [w,h,th] of [[1138,712,'light'],[1280,800,'dark'],[390,844,'dark'],[390,844,'light']]){ await page.setViewportSize({width:w,height:h});
    for(const k of ['edit','empty']){ await ev(([t,k])=>{S.theme=t;applyPrefs();window.__p=window.__p||S.plan;S.plan=k==='empty'?null:window.__p;S.planEdit=true;render();document.querySelector('.screen').scrollTop=0;},[th,k]); await W(200);
      const m=await ev(()=>{const s=document.querySelector('.screen');return{x:s.scrollWidth-s.clientWidth,small:[...document.querySelectorAll('.pl-two button')].filter(b=>b.getBoundingClientRect().height<43.5).length,cut:[...document.querySelectorAll('.pl-two *')].filter(e=>e.scrollWidth>e.clientWidth+1&&!e.closest('svg')&&getComputedStyle(e).display!=='inline').length};}); ok(m.x<=0&&!m.small&&!m.cut,`${k} ${w}×${h} ${th} 넘침 없음 `+JSON.stringify(m)); await page.screenshot({path:path.join(tmp,`pick_${k}_${w}_${th}.png`)}); } }
  console.log('\n[10] 끌어서 옮기기');
  r=await ev(()=>{const L=[{id:'a',s:480,e:540},{id:'b',s:540,e:570},{id:'c',s:600,e:660},{id:'z',s:1380,e:1440,open:true}],f=O=>O.map(x=>x.id+x.s+'-'+x.e).join(' ');
    let bad=0; for(let i=0;i<4000;i++){let t=0;const M=[...'abcdef'].map(id=>{const s=t+10*Math.floor(Math.random()*8),e=s+20+10*Math.floor(Math.random()*9);t=e;return{id,s,e};});M.push({id:'z',s:Math.max(t,1300),e:1440,open:true});const fn=[planMove,planTail,planHead][i%3],O=fn(M,'abcdef'[i%6],10*Math.floor(Math.random()*150)).sort((p,q)=>p.s-q.s);if(O.some((x,k)=>x.s<0||x.e>1440||x.e<=x.s||k&&x.s<O[k-1].e))bad++;}
    return{m:f(planMove(L,'a',560)),u:f(planMove(L,'c',470)),t:f(planTail(L,'a',600)),h:f(planHead(L,'c',550)),bad};});
  ok(r.m==='a540-600 b480-510 c600-660 z1380-1440'&&r.u==='a540-600 b600-630 c470-530 z1380-1440','지나친 칸이 비켜나 자리가 바뀜 '+r.m+' / '+r.u); ok(r.t==='a480-600 b600-630 c630-690 z1380-1440'&&r.h==='a460-520 b520-550 c550-660 z1380-1440','늘리면 이웃 칸이 밀림 '+r.t+' / '+r.h); ok(r.bad===0,'아무렇게나 4000번 옮겨도 겹치거나 하루를 벗어나지 않음');
  await page.setViewportSize({width:1138,height:712}); await ev(async()=>{S.theme='dark';applyPrefs();S.planDow=3;S.planOne=false;await planRef().set({periods:VAC_DEF,rows:planSample()});S.planSeg='plan';planEdit();}); await W();
  const at=async(t,q)=>ev(([t,q])=>{const b=[...document.querySelectorAll('.tl-b')].find(b=>b.querySelector('b').textContent===t);b.scrollIntoView({block:'center'});const r=(q?b.querySelector(q):b).getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2};},[t,q]), tm=t=>ev(t=>{const r=S.plan.rows.filter(r=>r.text===t&&r.days.includes(3))[0];return r.s+'~'+r.e;},t), pull=async(p,dy,dx)=>{await page.mouse.move(p.x,p.y);await page.mouse.down();await page.mouse.move(p.x+(dx||0)/2,p.y+dy/2,{steps:4});await page.mouse.move(p.x+(dx||0),p.y+dy,{steps:4});};
  ok(await ev(()=>document.querySelectorAll('.tl-b').length===16),'고치기를 누르면 끌 수 있는 시간 줄'); await pull(await at('방학 숙제'),60*1.6); await page.screenshot({path:path.join(tmp,'drag_mid.png')}); await page.mouse.up(); await W();
  ok(await tm('방학 숙제')==='15:30~16:30'&&await tm('책 읽기')==='14:30~15:30','끌어서 책 읽기와 자리 바꿈 '+await tm('방학 숙제')); ok((await ev(()=>window.__store['families/TEST/meta/plan'])).rows.some(r=>r.text==='책 읽기'&&r.s==='14:30'),'저장됨');
  await page.click('text=되돌리기'); await W(); ok(await tm('방학 숙제')==='14:30~15:30'&&await tm('책 읽기')==='15:30~16:30','되돌리기');
  await pull(await at('운동 · 친구 만나기','.tl-e'),20*1.6); await page.mouse.up(); await W(); ok(await tm('운동 · 친구 만나기')==='16:30~18:20','아래 끝을 끌어 20분 늘림 '+await tm('운동 · 친구 만나기'));
  ok(await ev(()=>document.querySelectorAll('.pc-h').length===2&&!!document.querySelector('.tl-t')),'움직인 칸이 골라지고 원에 손잡이'); await page.click('.tl-t >> text=짧게'); await W(); ok(await tm('운동 · 친구 만나기')==='16:30~18:10','단추로 10분 줄임'); await page.click('.tl-t >> text=앞으로'); await W(); ok(await tm('운동 · 친구 만나기')==='15:30~17:10'&&await tm('책 읽기')==='17:10~18:10','단추로 앞 칸과 자리 바꿈');
  const ring=m=>ev(m=>{const b=document.querySelector('.pc>svg').getBoundingClientRect(),c=pcPt(m,110).split(' '),k=b.width/340;return{x:b.left+c[0]*k,y:b.top+c[1]*k};},m); let p0=await ring(20*60+30),p1=await ring(20*60); await pull(p0,p1.y-p0.y,p1.x-p0.x); await page.mouse.up(); await W(); ok(await tm('부족한 과목 복습')==='19:30~20:30','원에서 돌려 30분 앞으로 '+await tm('부족한 과목 복습'));
  await page.click('text=수요일만 바꾸기'); await pull(await at('점심','.tl-e'),30*1.6); await page.mouse.up(); await W(); ok(await ev(()=>{const l=S.plan.rows.filter(r=>r.text==='점심');return l.length===2&&l.find(r=>r.days.join()==='3').e==='13:30'&&l.find(r=>r.days.length===6).e==='13:00';}),'이 요일만: 수요일만 길어지고 다른 요일은 그대로');
  await ev(()=>{S.planOne=false;S.planSel=null;render();});
  const cdp=await ctx.newCDPSession(page), T=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]}), swipe=async(p,dy,hold)=>{await T('touchStart',p.x,p.y);await W(hold);for(let i=1;i<=8;i++){await T('touchMove',p.x,p.y+dy*i/8);await W(16);}await T('touchEnd');await W(400);};
  await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true}); const s0=await tm('영어 단어 · 독해'), q0=await at('영어 단어 · 독해','.tl-m'), sc0=await ev(()=>document.querySelector('.screen').scrollTop); await swipe(q0,-90,0); ok(await tm('영어 단어 · 독해')===s0&&await ev(()=>document.querySelector('.screen').scrollTop)>sc0+30,'손가락으로 그냥 밀면 화면만 움직임');
  await swipe(await at('영어 단어 · 독해','.tl-m'),48,400); ok(await tm('영어 단어 · 독해')!==s0,'꾹 누른 뒤 끌면 옮겨짐 '+s0+' → '+await tm('영어 단어 · 독해')); const tap=async(p,hold)=>{await T('touchStart',p.x,p.y);await W(hold);await T('touchEnd');await W(700);}, form=()=>ev(()=>S.overlay==='plan'&&!!document.getElementById('pf-text')&&S.pf.text);
  await ev(()=>{S.planSel=null;render();}); await tap(await at('점심','.tl-m'),40); ok(await form()==='점심','짧게 누르면 내용 고치기가 열리고 바로 닫히지 않음'); await page.fill('#pf-text','점심 도시락'); await page.click('.sheet .save-btn'); await W(450); ok(await ev(()=>[...document.querySelectorAll('.tl-b b')].some(b=>b.textContent==='점심 도시락')),'바꾼 내용이 시간 줄에 나옴');
  await tap(await at('점심 도시락','.tl-m'),500); ok(!await form()&&await ev(()=>document.querySelectorAll('.pc-h').length===2),'꾹 눌렀다 떼면 고르기만 됨'); await tap(await at('점심 도시락','.tl-m'),40); ok(await form()==='점심 도시락','고른 칸도 짧게 누르면 고치기'); await ev(()=>closeOverlay()); await W(450);
  await page.click('.tl-t [aria-label="고르기 끝"]'); await W(); ok(await ev(()=>!document.querySelector('.tl-t')&&!!document.querySelector('.pl-pick .pl-go.pri')),'고르기를 끝내면 끝내기 단추로 돌아옴'); await tap(await ring(14*60+15),40); ok(await form()==='쉬는 시간 · 휴대폰','원의 조각도 짧게 누르면 고치기'); await ev(()=>closeOverlay()); await W(450);
  await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:false});
  for(const [w,h,th] of [[1138,712,'dark'],[1138,712,'light'],[1280,800,'dark'],[390,844,'dark'],[390,844,'light']]){ await page.setViewportSize({width:w,height:h}); await ev(th=>{S.theme=th;applyPrefs();S.planSel=S.plan.rows.find(r=>r.text==='책 읽기'&&r.days.includes(3)).id;render();document.querySelector('.screen').scrollTop=innerWidth<768?1300:700;},th); await W(200);
    const m=await ev(()=>{const s=document.querySelector('.screen'),c=document.querySelector('.pl-pick>.pc-c').getBoundingClientRect();return{x:s.scrollWidth-s.clientWidth,small:[...document.querySelectorAll('.pl-two button:not(.tl-m)')].filter(b=>b.getBoundingClientRect().height<43.5).length,cut:[...document.querySelectorAll('.pl-two *')].filter(e=>e.scrollWidth>e.clientWidth+1&&!e.closest('svg')&&getComputedStyle(e).display!=='inline').length};}); m.tool=await ev(()=>{const r=document.querySelector('.tl-t').getBoundingClientRect(),e=document.elementFromPoint(r.left+r.width/2-20,r.top+20);return !!e&&!!e.closest('.tl-t');}); ok(m.x<=0&&!m.small&&!m.cut&&m.tool,`${w}×${h} ${th} 넘침 없음, 고른 칸 단추가 보임 `+JSON.stringify(m)); await page.screenshot({path:path.join(tmp,`drag_${w}_${th}.png`)}); }
  console.log(errs.length?'\n페이지 오류:\n  '+errs.join('\n  '):'\n페이지 오류: 없음'); await browser.close();
  console.log(fails||errs.length?'\n실패 있음':'\n모든 검사 통과'); process.exit(fails||errs.length?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
