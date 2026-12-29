// 방학 시간표 칸·학교 시간표·급식 테스트: PLAYWRIGHT_PATH=... CHROME_PATH=... node dev/school-test.js  (가짜 Firestore·가짜 나이스 응답. 응답 모양은 2026-12-29 실제 응답을 따름)
const fs=require('fs'),path=require('path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH||'playwright');
const root=path.join(__dirname,'..'), tmp=path.join(root,'.tmp'); fs.mkdirSync(tmp,{recursive:true});
let html=fs.readFileSync(path.join(root,'index.html'),'utf8').replace(/<script src="https:\/\/www\.gstatic\.com\/firebasejs\/[^"]+"><\/script>/g,'');
html=html.replace('<style>','<script>'+fs.readFileSync(path.join(__dirname,'firestore-stub.js'),'utf8')+'</script>\n<style>');
const file=path.join(tmp,'index_school.html'); fs.writeFileSync(file,html);
let fails=0; const errs=[]; const ok=(c,m)=>{console.log((c?'  ✓ ':'  ✗ ')+m);if(!c)fails++;};
const SCH={office:'B10',code:'1234567',name:'시험중학교',kind:'중학교',grade:'1',cls:'3',y:2026};
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',args:['--no-sandbox']});
  async function open(at,vp,o={}){   // at: 화면의 현재 시각
    const ctx=await browser.newContext({viewport:vp||{width:1138,height:712},timezoneId:'Asia/Seoul'}); await ctx.clock.install({time:new Date(at+'+09:00')});
    await ctx.addInitScript(d=>{
      localStorage.setItem('fc','TEST'); window.__req=[]; window.__seed=d.seed||{};
      const T=[['* 기술·가정','과학','수학','영어','영어','사회'],['진로와 직업','사회','동아리활동','음악','수학','영어','국어'],['체육','국어','미술','미술','수학','정보','자율·자치활동'],['수학','기술·가정','기술·가정','과학','국어','체육'],['국어','영어','체육','과학','사회','도덕']];
      const M='보리밥 <br/>우거지순대국 (2.5.6.9.10.13)<br/>알감자조림 (1.5.6.13.18)<br/>요거트과일샐러드 (1.2.5)<br/>고기완자전/양파간장 (1.2.5)<br/>배추김치 (9)';
      window.fetch=async u=>{u=new URL(String(u),location.href); if(u.host!=='open.neis.go.kr')return new Response('{}',{status:500});
        const q=Object.fromEntries(u.searchParams), ep=u.pathname.split('/').pop(); window.__req.push({ep,...q}); if(window.__down||window.__down1===ep)throw new TypeError('Failed to fetch');
        let r=[]; const days=(a)=>[0,1,2,3,4].map(i=>{const d=new Date(+a.slice(0,4),+a.slice(4,6)-1,+a.slice(6)+i);return d.getFullYear()+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0');});
        if(ep==='schoolInfo')r=q.SD_SCHUL_CODE==='1234567'||q.SCHUL_KND_SC_NM==='중학교'&&(q.SCHUL_NM||'').includes('시험')?[{ATPT_OFCDC_SC_CODE:'B10',SD_SCHUL_CODE:'1234567',SCHUL_NM:'시험중학교',SCHUL_KND_SC_NM:'중학교',ORG_RDNMA:'서울특별시 시험구 시험로 1'}]:[];
        else if(/Timetable$/.test(ep))days(q.TI_FROM_YMD).forEach((y,i)=>{const s=y==='20270101'?'신정':T[i][q.PERIO-1]; if(s&&y<'20270108')r.push({ALL_TI_YMD:y,PERIO:q.PERIO,ITRT_CNTNT:s});});   // 공휴일은 실제로도 모든 교시에 이름이 온다
        else if(ep==='mealServiceDietInfo')r=days(q.MLSV_FROM_YMD).filter(y=>y!=='20270101'&&y<'20270108').map(y=>({MLSV_YMD:y,DDISH_NM:M,CAL_INFO:'882.5 Kcal'}));
        else if(ep==='SchoolSchedule')r=[['20261230','학생회장단선거','해당없음'],['20270101','신정','공휴일'],['20270108','겨울방학','휴업일']].filter(x=>x[0]>=q.AA_FROM_YMD&&x[0]<=q.AA_TO_YMD).map(x=>({AA_YMD:x[0],EVENT_NM:x[1],SBTR_DD_SC_NM:x[2]}));
        r=r.slice(0,5);   // 열쇠가 없으면 쪽 번호와 상관없이 앞 5줄만
        return new Response(JSON.stringify(r.length?{[ep]:[{head:[{list_total_count:r.length},{RESULT:{CODE:'INFO-000'}}]},{row:r}]}:{RESULT:{CODE:'INFO-200',MESSAGE:'해당하는 데이터가 없습니다.'}}));};
    },{seed:o.school===false?(o.seed||{}):{'families/TEST/meta/school':SCH,...(o.seed||{})}});
    const page=await ctx.newPage(); page.on('pageerror',e=>errs.push(e.message));
    await page.goto('file://'+file+(o.q||'')); await ctx.clock.runFor(1500); await page.waitForTimeout(150);
    const ev=(f,a)=>page.evaluate(f,a); await ev(()=>{_pinUntil=Date.now()+1e10;window.__askAuto=()=>true;});
    return{ctx,page,ev,run:async ms=>{await ctx.clock.runFor(ms||500);await page.waitForTimeout(60);},strip:()=>ev(()=>document.querySelector('.pl-strip,.w-plan').textContent)};
  }
  const store=(ev,k)=>ev(k=>window.__store['families/TEST/'+k]||null,k);

  console.log('\n[1] 방학 시간표 칸');
  let {ctx,page,ev,run,strip}=await open('2026-12-29T10:00:00',null,{school:false});
  await ev(()=>{_pinUntil=0;window.__pin=0;const f=parentAuth;parentAuth=async()=>{window.__pin++;return false;};window.__pinBack=()=>{parentAuth=f;};});   // PIN을 물으면 막히게 해 둔다
  ok(/사자성어/.test(await strip()),'학교도 시간표도 없으면 띠는 예전 그대로');
  await ev(()=>openPlan()); await page.click('text=빈 원에 적기'); await run(); ok(await ev(()=>!!document.querySelector('.pl-pick .pc')&&document.querySelectorAll('.pb.off').length>8),'빈 원으로 시작: 원과 넣을 예시가 함께 나옴'); await page.click('text=표로 고치기'); await run();
  ok(await ev(()=>S.plan.rows.length===0&&!!S.planEdit&&document.querySelectorAll('button.tg-c').length===7*14),'빈 칸으로 시작: 7일 × 14시간 칸이 바로 나옴');
  await page.click('[aria-label="수요일 14:00에 적기"]'); await run();
  ok(await ev(()=>S.pf.s==='14:00'&&S.pf.e==='15:00'&&S.pf.days.join()==='3'),'빈 칸을 누르면 그 요일·시각이 채워짐');
  await page.fill('#pf-text','피아노'); await page.click('text=평일 모두'); await page.fill('#pf-e','16:30'); await ev(()=>planSave()); await run();
  let p=await store(ev,'meta/plan'); ok(p.rows.length===1&&p.rows[0].days.join()==='1,2,3,4,5'&&p.rows[0].text==='피아노','평일 모두로 저장');
  ok(await ev(()=>document.querySelectorAll('button.tg-i').length===5&&document.querySelectorAll('.tg-c.cont').length===5&&!!document.querySelector('[aria-label="월요일 16:30에 적기"]')),'두 시간 반짜리: 다음 칸은 이어서, 남은 반 시간은 16:30부터 적기');
  await page.click('button.tg-i'); await run(); await page.click('text=이 칸 지우기'); await run(); await run(); ok((await store(ev,'meta/plan')).rows.length===0&&await ev(()=>S.overlay===null),'시트에서 지우기');
  await page.click('[aria-label="월요일 21:00에 적기"]'); await run(); await page.fill('#pf-text','일기'); await ev(()=>planSave()); await run(); await page.click('text=고치기 끝내기'); await page.click('text=한 주 보기'); ok(await ev(()=>!document.querySelector('button.tg-c,button.tg-i')&&document.querySelectorAll('.tg-i').length===1),'한 주 보기는 읽기만');
  await page.click('text=시간표 고치기'); await page.click('text=방학 기간'); await run(); ok(await ev(()=>S.pf.kind==='period'&&window.__pin===0),'만들기·적기·지우기·기간까지 PIN을 묻지 않음'); await ev(()=>closeOverlay()); await run();
  await ev(()=>schPick()); ok(await ev(()=>window.__pin===1&&S.overlay===null),'학교 고르기는 PIN 유지'); await ctx.close();

  console.log('\n[2] 학교 고르기');
  ({ctx,page,ev,run,strip}=await open('2026-12-29T08:00:00',null,{school:false,seed:{'families/TEST/meta/plan':{periods:[{n:'겨울방학',from:'2026-12-31',to:'2027-01-30'}],rows:[]}}})); await ev(()=>openPlan()); await page.click('.pl-seg >> text=학교'); await page.click('.save-btn >> text=학교 고르기'); await run();
  await page.click('.save-btn >> text=찾기'); ok(await ev(()=>!!document.querySelector('.f-err')&&!window.__req.length),'이름이 비면 입력칸 아래 오류');
  await page.fill('#sf-q','없는곳'); await page.click('.save-btn >> text=찾기'); await run(); ok(await ev(()=>/찾는 학교가 없어요/.test(document.querySelector('.sheet').textContent)),'결과 없음 안내');
  await page.selectOption('#sf-area','B10'); await page.fill('#sf-q','시험 중'); await page.press('#sf-q','Enter'); await run(); ok(await ev(()=>window.__req.at(-1).ATPT_OFCDC_SC_CODE==='B10'&&document.querySelectorAll('.sc-res button').length===1),'지역과 이름으로 찾기'); await page.screenshot({path:path.join(tmp,'school_find.png')});
  await page.click('.sc-res button'); await page.click('text=2학년'); await ev(()=>schSave()); ok(await ev(()=>!!document.querySelector('.f-err')),'반이 비면 오류');
  await page.fill('#sf-cls','3반'); await page.click('text=1학년'); ok(await page.inputValue('#sf-cls')==='3반','학년을 바꿔도 적은 반이 남음'); await page.screenshot({path:path.join(tmp,'school_class.png')}); await ev(()=>schSave()); await run(); await run();
  const s=await store(ev,'meta/school'); ok(JSON.stringify(s)===JSON.stringify(SCH),'학교·학년·반 저장 '+JSON.stringify(s));

  console.log('\n[3] 시간표·점심');
  const tt=await ev(()=>document.querySelector('.tg').innerText); ok(/기술·가정/.test(tt)&&!/\*/.test(tt)&&/자율·자치활동/.test(tt),'5줄 제한에도 7교시까지 모두 받음'); ok(await ev(()=>window.__req.filter(r=>r.ep==='misTimetable').every(r=>r.PERIO&&r.TI_TO_YMD-r.TI_FROM_YMD!==0)),'교시별로 한 주씩 요청');
  ok(await ev(()=>{const c=[...document.querySelectorAll('.tg-s')].filter((_,i)=>i%5===4);return c[0].textContent==='신정'&&c.length===7&&c.slice(1).every(x=>!x.textContent);}),'공휴일은 이름만, 빈 8교시 줄 없음');
  const meal=await ev(()=>document.querySelector('.sc-col .sec').innerText); ok(/오늘 점심/.test(meal)&&/우거지순대국/.test(meal)&&!/2\.5\.6/.test(meal)&&/882kcal/.test(meal.replace(/ /g,'')),'오늘 점심(알레르기 번호는 뺌)');
  await page.click('[aria-label^="수요일"]'); ok(await ev(()=>/학생회장단선거/.test(document.querySelector('.sc-col').textContent)),'요일을 누르면 그날 점심과 학교 일정');
  const n0=await ev(()=>window.__req.length); await ev(()=>{for(let i=0;i<5;i++)render();}); await run(); ok(await ev(()=>window.__req.length)===n0,'다시 그려도 또 받지 않음');
  await page.click('text=다음 주'); await run(); ok(await ev(()=>/겨울방학/.test(document.querySelector('.tg').innerText)),'다음 주: 방학 시작일 표시'); await page.click('text=다음 주'); await run(); ok(await ev(()=>/아직 이 주의 시간표를/.test(document.body.innerText)),'아직 없는 주 안내'); await ctx.close();

  console.log('\n[4] 우리집 띠');
  const st=async(at,o)=>{const x=await open(at,null,o); const r=await x.strip(); await x.ctx.close(); return r;};
  const plan=(f,t)=>({seed:{'families/TEST/meta/plan':{periods:[{from:f,to:t}],rows:[{id:'a',s:'00:00',e:'23:59',text:'방학 숙제',days:[0,1,2,3,4,5,6],go:''}]}}});
  const [a,b,c,d,e,f,g]=await Promise.all([st('2026-12-29T08:00:00'),st('2026-12-29T11:00:00'),st('2026-12-29T16:00:00',plan('2026-12-31','2027-01-30')),st('2026-12-31T16:00:00',plan('2027-01-20','2027-02-28')),st('2026-12-29T11:00:00',plan('2026-12-28','2027-02-28')),st('2026-12-29T11:00:00',plan('2027-01-08','2027-02-28')),st('2027-01-20T11:00:00')]), c2=await st('2026-12-29T16:00:00');
  ok(/오늘 시간표진로와 직업 · 사회/.test(a),'아침: 오늘 시간표'); ok(/오늘 점심보리밥, 우거지순대국/.test(b),'점심 전: 오늘 점심'); ok(/내일 시간표체육 · 국어/.test(c),'하교 뒤: 내일 시간표'); ok(!/내일 시간표|체육 · 국어/.test(c2),'방학식 전날에는 내일 수업을 안 보여 줌 '+c2); ok(/월요일 시간표기술·가정/.test(d),'쉬는 날과 주말을 건너뛰어 월요일 '+d);
  ok(/방학 숙제/.test(e)&&!/점심/.test(e),'방학 기간이면 방학 시간표'); ok(/오늘 점심/.test(f),'방학 시작 전이면 학교'); ok(/사자성어/.test(g),'학교 자료가 없으면 라디오 띠');

  console.log('\n[4b] 방학 루틴·오늘 할 일');
  ({ctx,page,ev,run,strip}=await open('2026-12-29T08:40:00',null,{school:false}));
  ok(await ev(()=>/오늘 시간표 확인/.test(document.querySelector('.home-cols').innerText)&&/오늘 정한 일이 없어요/.test(document.querySelector('.home-cols').innerText)),'시간표가 없으면 학기 중 루틴, 할 일은 빈 안내');
  await ev(()=>routineRef().set({items:OLD_ROUTINE.map((t,i)=>({id:'d'+i,text:t}))})); await run(); ok(await ev(()=>S.routineItems.map(x=>x.id).join()==='s0,s1,s2'),'예전 기본 목록이 저장돼 있으면 새 3개로');
  await ev(()=>routineRef().set({items:OLD_ROUTINE.map((t,i)=>({id:'d'+i,text:i?t:'8시 기상'}))})); await run(); ok(await ev(()=>S.routineItems.length===7&&S.routineItems[0].text==='8시 기상'),'직접 고친 목록은 그대로'); await ev(()=>routineRef().set({}));
  await ev(()=>planRef().set({periods:[{from:'2026-12-28',to:'2027-02-28'}],rows:planSample()})); await run();
  const home=()=>ev(()=>document.querySelector('.home-cols').innerText); let hm=await home();
  ok(/방학 아침 루틴/.test(hm)&&/정한 시간에 일어나기/.test(hm)&&!/오늘 시간표 확인|가방/.test(hm)&&!/등교까지/.test(await ev(()=>document.body.innerText)),'방학 기간이면 방학 루틴, 가방·등교 안내 없음');
  ok(await ev(()=>{const r=[...document.querySelectorAll('.td-row')];return r[0].classList.contains('now')&&/사자성어/.test(r[0].textContent)&&/수학/.test(r[1].textContent);}),'할 일은 지금 할 일부터'); ok(/리코더/.test(hm),'요청된 준비물이 있으면 아래에 보임');
  await ev(()=>{Object.keys(window.__store).filter(k=>/preps/.test(k)).forEach(k=>delete window.__store[k]);return prepsCol().doc('z').delete();}); await run(); ok(!/준비물/.test(await home()),'준비물이 없으면 준비물 칸도 없음');
  await page.click('.td-row .pl-ck'); await run(); ok(await ev(()=>/1\/16/.test(document.querySelector('.home-cols').innerText)&&document.querySelector('.td-row').classList.contains('on')),'할 일 체크');
  const n1=await ev(()=>S.reward.stampCount); for(let i=0;i<3;i++)await ev(i=>toggleRoutine('v'+i),i); await run(); ok(await ev(()=>S.reward.stampCount)===n1+1,'방학 루틴을 다 하면 도장 1개');
  await ev(()=>{window.__askAnswer=[[{id:'v0',text:'8시에 일어나기'}]];return editRoutine();}); await run(); const rt=await store(ev,'meta/routine'); ok(rt.vac.length===1&&!rt.items,'방학 루틴 편집은 학기 중 목록을 건드리지 않음');
  await ev(()=>planRef().set({periods:[{from:'2027-01-08',to:'2027-02-28'}],rows:planSample()})); await run(); ok(/오늘 시간표 확인/.test(await home()),'기간이 아니면 학기 중 루틴으로 돌아옴');
  await ev(()=>{window.__askAuto=()=>true;S.plan.rows=[];return planRef().set({periods:[{from:'2027-01-08',to:'2027-02-28'}],rows:[{id:'q',s:'09:00',e:'',text:'옛 칸',days:[1],go:''}]});}); await run(); await ev(()=>planReset()); await run(); ok(await ev(()=>S.plan.rows.length===16&&S.plan.periods[0].from==='2027-01-08'),'예시로 바꾸기: 칸만 바뀌고 기간은 그대로'); await ctx.close();
  ({ctx,page,ev,run,strip}=await open('2026-12-29T08:40:00')); ok(/수업/.test(await ev(()=>document.querySelector('.td-row').textContent))&&/진로와 직업/.test(await ev(()=>document.querySelector('.td-row').textContent)),'학기 중에는 오늘 수업'); await ctx.close();

  console.log('\n[4c] 방학·개학 자동 전환');
  const look=async at=>{const x=await open(at); await x.ev(()=>planRef().set({from:'2026-12-29',to:'2027-02-28',rows:planSample()})); await x.run(); const r=await x.ev(()=>({vac:isVac(),rt:/방학 아침 루틴/.test(document.querySelector('.home-cols').innerText),td:document.querySelector('.home-cols>:nth-child(2)').innerText,kid:mbEvents('kid',30).filter(e=>e.id==='vac').map(e=>e.from+e.title).join('|'),strip:document.querySelector('.pl-now').textContent})); await x.ctx.close(); return r;};
  const D=await Promise.all(['2026-12-29T09:00:00','2026-12-30T09:00:00','2027-01-31T19:00:00','2027-02-01T09:00:00','2027-02-12T16:00:00','2027-02-13T09:00:00','2027-03-01T09:00:00','2027-03-02T09:00:00'].map(look));
  ok(D.map(x=>+x.vac).join('')==='01100110'&&D.every(x=>x.vac===x.rt),'12/29 학기, 12/30~1/31 방학, 2/1~2/12 학기, 2/13~3/1 방학, 3/2 학기 '+D.map(x=>+x.vac).join(''));
  ok(/12월 30일부터 겨울방학/.test(D[0].td)&&/1월 31일까지 · 2월 1일 개학/.test(D[1].td)&&/3월 1일까지 · 3월 2일 개학/.test(D[5].td),'우리집 안내 한 줄'); ok(D[0].kid==='2026-12-30겨울방학 시작'&&D[3].kid==='2027-02-01개학|2027-02-13봄방학 시작|2027-03-02개학'&&/종일\s*개학/.test(D[3].td),'딸 일정에 방학 시작·개학 '+D[3].kid); ok(!/시간표체육|내일 시간표/.test(D[4].strip),'방학 전날에는 내일 시간표를 안 보여 줌 '+D[4].strip);
  ({ctx,page,ev,run,strip}=await open('2026-12-29T10:00:00')); await ev(()=>{S.calY=2027;S.calM=1;}); 
  ok(await ev(async()=>asTool('get_today_info',{}).then(r=>r.schoolStatus==='학기 중'&&r.vacations[1].backToSchool==='2027-03-02')),'루미가 개학일을 앎');
  await ev(()=>openPlan()); await page.click('.pl-seg >> text=방학'); await page.click('text=예시로 시작'); await run(); ok(await ev(()=>S.plan.rows.length===16&&S.plan.periods.length===2&&S.overlay===null),'기간을 묻지 않고 바로 만들어짐');
  await page.click('text=방학 기간'); await run(); await page.waitForTimeout(500); await page.screenshot({path:path.join(tmp,'school_period.png')}); await page.setViewportSize({width:390,height:844}); await page.emulateMedia({colorScheme:'dark'}); await page.waitForTimeout(400); await page.screenshot({path:path.join(tmp,'school_period_390.png')}); ok(await ev(()=>document.documentElement.scrollWidth<=innerWidth&&document.querySelector('.sheet').scrollWidth<=innerWidth),'폰에서 기간 시트가 옆으로 안 넘침'); await page.setViewportSize({width:1138,height:712});
  await page.fill('#vf-1','2027-01-20'); await ev(()=>planSave()); ok(await ev(()=>/겹쳐요/.test(document.querySelector('.sheet').textContent)),'겹치는 기간은 오류'); await page.fill('#vf-1','2027-02-14'); await page.click('text=방학 추가'); await run(); ok(await page.inputValue('#vf-1')==='2027-02-14','추가해도 적은 날짜가 남음'); await page.click('[aria-label="방학 3 빼기"]'); await ev(()=>planSave()); await run();
  ok((await store(ev,'meta/plan')).periods.map(v=>v.n+v.from).join()==='겨울방학2026-12-30,봄방학2027-02-14','고친 기간 저장');
  ok(await ev(()=>{const p=S.plan,f=l=>{S.plan={periods:l,rows:[]};return vacList()[0].from;};const r=[f([{n:'겨울방학',from:'2026-12-31',to:'2027-01-31'}]),f([{n:'겨울방학',from:'2026-12-31',to:'2027-01-20'}])];S.plan=p;return r.join();})==='2026-12-30,2026-12-31','예전 기본값이 저장돼 있어도 12/30부터, 직접 고친 날짜는 그대로');
  await Promise.all([['light',1138,712],['dark',390,844]].map(async([th,w,h])=>{const c=await open('2027-02-10T10:00:00',{width:w,height:h}); await c.page.emulateMedia({colorScheme:th}); await c.ev(()=>{setState({tab:'events',evSub:'cal',calYear:2027,calMonth:1,calDate:'2027-02-15'});}); await c.run(); await c.page.screenshot({path:path.join(tmp,`school_cal_${w}.png`)});
    ok(await c.ev(()=>document.querySelectorAll('.cal-cell.vac').length===16&&/개학/.test(document.querySelector('.cal-grid').textContent)&&/방학 시작/.test(document.querySelector('.cal-grid').textContent)&&/봄방학 · 2월 13일 ~ 3월 1일/.test(document.querySelector('.cal-popup').textContent)),'달력에 방학·개학 '+w); await c.ctx.close();}));
  await ev(()=>{S.events.push({id:'m',title:'중학교 개학식',startDate:'2027-02-01'});}); ok(await ev(()=>!mbEvents('kid',60).some(e=>e.id==='vac'&&e.from==='2027-02-01')),'직접 적은 개학 일정이 있으면 겹치지 않음'); await ctx.close();

  console.log('\n[4d] 우리 반 링크 · 새 학년 반 고르기 · 식단 · e알리미');
  ({ctx,page,ev,run,strip}=await open('2026-12-29T08:00:00',null,{school:false,q:'#sch=B10.1234567.1.3'})); await run(); ok(!(await store(ev,'meta/school')),'확인하기 전에는 저장하지 않음'); await page.click('text=보여 주기'); await run(); await run();
  ok(JSON.stringify(Object.entries(await store(ev,'meta/school')).sort())===JSON.stringify(Object.entries(SCH).sort())&&await ev(()=>location.hash===''),'링크를 누르면 확인 뒤 학교·학년·반 저장, 주소는 지움'); ok(/오늘 시간표/.test(await strip()),'바로 그 반 시간표'); 
  ok(await ev(()=>{const r=[...document.querySelectorAll('.td-row')].map(e=>e.innerText).join('|');return /수업/.test(r)&&/점심\s*보리밥, 우거지순대국/.test(r);}),'오늘 할 일에 수업과 오늘 점심');
  ok(await ev(()=>schMenu('친환경찰보리밥. <br/>아욱된장국.. (5.6.9)<br/>가랏나물* (5.6)<br/>고추잡채./꽃빵 (5)<br/>친환경기장밥# ').join())==='친환경찰보리밥,아욱된장국,가랏나물,고추잡채/꽃빵,친환경기장밥','메뉴 뒤 점·별표 정리');
  ok(await ev(async()=>{const r=await asTool('get_today_info',{});return /사회/.test(r.schoolLessons)&&/보리밥/.test(r.schoolLunch);}),'루미도 오늘 수업·점심을 앎');
  await ev(()=>{window.__op=[];window.open=u=>{window.__op.push(u);};}); await page.click('[aria-label="e알리미 열기"]'); ok(await ev(()=>window.__op[0]==='https://www.ealimi.com/'),'e알리미는 새 창으로');
  await ev(()=>{const f=window.fetch;window.fetch=async u=>{const q=new URL(String(u),location.href).searchParams;if(!q.get('PERIO')||q.get('GRADE')!=='2')return f(u);const a=q.get('TI_FROM_YMD'),b=q.get('TI_TO_YMD'),l=[];for(let y=+a;y<=+b;y++)l.push({ALL_TI_YMD:String(y),PERIO:q.get('PERIO'),ITRT_CNTNT:'과목'+y%100},{ALL_TI_YMD:String(y),PERIO:q.get('PERIO'),ITRT_CNTNT:'과목'+y%100});return new Response(JSON.stringify({misTimetable:[{head:[{list_total_count:l.length}]},{row:l.slice(0,5)}]}));};});
  await ev(()=>{_pinUntil=0;openPlan();}); await page.click('text=반 바꾸기'); await run(); await page.click('.pl-fs >> text=2학년'); await page.screenshot({path:path.join(tmp,'school_cls.png')}); await page.click('.sc-cls >> text="5반"'); await run(); await run();
  const s2=await store(ev,'meta/school'); ok(s2.grade==='2'&&s2.cls==='5'&&s2.name==='시험중학교','PIN 없이 학년·반만 눌러 바로 바뀜(학교는 그대로)');
  await ev(()=>{S.schDay='2026-12-21';render();}); await run(); await run(); ok(await ev(()=>{const c=[...document.querySelectorAll('.tg-s')].map(e=>e.textContent);return c.slice(0,5).join()==='과목21,과목22,과목23,과목24,성탄절'||c.slice(0,4).join()==='과목21,과목22,과목23,과목24';}),'같은 교시가 두 번 올라와 5줄이 넘는 주도 끝 요일까지 나옴 '+await ev(()=>[...document.querySelectorAll('.tg-s')].slice(0,5).map(e=>e.textContent).join())); await ctx.close();
  ({ctx,page,ev,run,strip}=await open('2027-03-02T08:00:00')); ok(/2학년 몇 반인가요/.test(await strip())&&!await ev(()=>/수업/.test((document.querySelector('.td-row')||{innerText:''}).innerText)),'3월 새 학년: 지난 반 시간표 대신 "2학년 몇 반인가요?"');
  await page.click('.pl-now'); await run(); ok(await ev(()=>document.querySelector('.pl-fs .sel').textContent==='2학년'),'누르면 2학년이 골라져 있음'); await page.click('.sc-cls >> text="7반"'); await run(); const s3=await store(ev,'meta/school'); ok(s3.grade==='2'&&s3.cls==='7'&&s3.y===2027&&!/몇 반/.test(await strip()),'반만 누르면 끝'); await ctx.close();
  ({ctx,page,ev,run,strip}=await open('2027-03-02T08:00:00',null,{seed:{'families/TEST/meta/school':{...SCH,grade:'3'}}})); ok(/학교를 새로/.test(await strip()),'졸업하면 학교를 새로 고르라고 안내'); await ctx.close();

  console.log('\n[5] 받지 못했을 때');
  ({ctx,page,ev,run,strip}=await open('2026-12-29T08:00:00')); await ev(()=>openPlan()); await ev(()=>{window.__down=true;_schTry[schId()+'2026-12-28']=0;S.sch.w['2026-12-28'].at=0;render();}); await run(); ok(await ev(()=>/일부 자료를 받지 못했어요/.test(document.body.innerText)&&/우거지순대국/.test(document.body.innerText)),'끊겨도 받아 둔 자료는 남고 안내'); 
  await ev(()=>{window.__down=false;}); await page.click('text=다시 받기'); await run(); ok(await ev(()=>!/받지 못했어요/.test(document.querySelector('.screen').innerText)),'다시 받기'); await ctx.close();

  console.log('\n[6] 화면 (가짜 서버 기준 캡처)');
  await Promise.all([[1138,712],[1280,800],[390,844]].map(async([w,h])=>{
    const {ctx,page,ev,run}=await open('2026-12-29T11:00:00',{width:w,height:h});
    const shot=async(n,th)=>{await run(350); await page.screenshot({path:path.join(tmp,`school_${n}_${w}_${th}.png`)}); const o=await ev(()=>{const r=document.querySelector('.sheet')||document.getElementById('app');return[...r.querySelectorAll('button,.tg-c,.tg-i,.sc-meal li')].filter(e=>{const b=e.getBoundingClientRect();return b.width&&(b.right>innerWidth+1||b.left<-1||e.scrollWidth>e.clientWidth+2);}).map(e=>e.textContent.trim().slice(0,20)).slice(0,3);}); ok(!o.length,`${n} ${w} ${th}: 넘치는 것 없음 ${o}`);};
    for(const th of ['dark','light']){
      await ev(t=>{S.theme=t;applyPrefs();S.tab='stamp';render();},th); await shot('home',th);
      if(w>=1000)ok(await ev(()=>document.documentElement.scrollHeight<=innerHeight+1),`우리집 ${w}: 스크롤 없음`);
      await ev(()=>{S.plan={periods:[{from:'2000-01-01',to:'2099-01-01'}],rows:planSample()};render();}); await shot('vac',th); if(w>=1000){ok(await ev(()=>document.documentElement.scrollHeight<=innerHeight+1),`방학 우리집 ${w}: 스크롤 없음`); await ev(()=>{const w=document.querySelector('.home-cols').firstElementChild;w.style.height='330px';}); ok(await ev(()=>{const c=document.querySelector('.rt-card'),r=[...c.querySelectorAll('.rt-row')].pop().getBoundingClientRect(),b=c.getBoundingClientRect(),s=document.querySelector('.st-card').getBoundingClientRect();return c.scrollHeight<=c.clientHeight+2&&r.bottom<=b.bottom&&s.bottom<=innerHeight&&document.querySelector('.home-r').firstElementChild.clientHeight>150;}),`날씨 칸이 커도 루틴 3줄이 다 보임 ${w}`); await ev(()=>{asSetCfg({homeView:'all'});S.showBanner=false;render();}); await shot('vacall',th); ok(await ev(()=>[...document.querySelectorAll('.hf-col')].every(c=>c.scrollHeight<=c.clientHeight+2)),`방학 가족별 보기 ${w}: 안 잘림 `+await ev(()=>[...document.querySelectorAll('.hf-col')].map(c=>c.scrollHeight-c.clientHeight).join())); await ev(()=>{S.showBanner=true;}); await ev(()=>asSetCfg({homeView:'kid'}));} await ev(()=>{S.plan=null;});
      await ev(()=>openPlan()); await shot('week',th);
      await ev(()=>{S.planSeg='plan';S.plan={periods:[{from:'2027-01-08',to:'2027-02-28'}],rows:PLAN_SAMPLE.map(([s,e,text,days,go],i)=>({id:'r'+i,s,e,text,days,go:go||''}))};S.planEdit=true;render();}); await shot('edit',th); await ev(()=>setState({planWeek:true})); await shot('edittable',th); await ev(()=>{S.planWeek=false;});
      await ev(()=>planForm('r1')); await shot('form',th); await ev(()=>closeOverlay()); await run(); await ev(()=>{S.planEdit=false;S.plan=null;});
    }
    await ctx.close();
    if(w>=1000)for(const l of ['lanes','cards']){const x=await open('2026-12-29T11:00:00',{width:w,height:h},{q:'?view=wall'}); await x.ev(l=>{asSetCfg({wallLayout:l,awakeMode:'always'});render();},l); await x.page.screenshot({path:path.join(tmp,`school_wall_${l}_${w}.png`)});
      ok(/오늘 점심/.test(await x.strip())&&await x.ev(()=>{const k=document.querySelector('.w-kid-in');return !k||k.scrollWidth<=k.clientWidth+1&&/수업/.test(k.innerText)&&/점심/.test(k.innerText);})&&await x.ev(()=>[...document.querySelectorAll('.wall .w-card')].every(e=>e.getBoundingClientRect().bottom<=innerHeight+1)),`벽걸이 ${l} ${w}: 점심이 나오고 카드가 화면 안`); await 
      await x.ev(()=>planRef().set({periods:[{from:'2000-01-01',to:'2099-01-01'}],rows:planSample()})); await x.run(); await x.page.screenshot({path:path.join(tmp,`school_wallvac_${l}_${w}.png`)});
      ok(await x.ev(()=>/오늘 할 일/.test(document.querySelector('.wall').innerText)&&[...document.querySelectorAll('.wall .w-card')].every(e=>e.getBoundingClientRect().bottom<=innerHeight+1&&e.scrollHeight<=e.clientHeight+2)),`방학 벽걸이 ${l} ${w}: 내용이 안 잘림 `+await x.ev(()=>[...document.querySelectorAll('.wall .w-card')].map(e=>e.scrollHeight-e.clientHeight).join())); await x.ctx.close();}
  }));
  console.log('\n페이지 오류:',errs.length?errs.join('\n'):'없음'); await browser.close();
  console.log(fails||errs.length?'\n실패 '+fails:'\n모든 검사 통과'); process.exit(fails||errs.length?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
