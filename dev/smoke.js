// 스모크 테스트: node dev/smoke.js  (playwright + google-chrome 필요)
// 1) index.html 의 Firebase CDN 스크립트를 dev/firestore-stub.js (메모리 Firestore) 로 바꿔 .tmp/ 에 복사
// 2) 헤드리스 Chrome 으로 우리집 탭 / 일정 탭 / 벽걸이 화면(?view=wall) 을 열어 스크린샷(.tmp/*.png)을 남기고
// 3) 루틴 전부 체크 → 도장 자동 +1 이 하루 한 번만 일어나는지 확인한다.
const fs=require('fs'),path=require('path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH||'playwright');
const root=path.join(__dirname,'..'), tmp=path.join(root,'.tmp'); fs.mkdirSync(tmp,{recursive:true});
let html=fs.readFileSync(path.join(root,'index.html'),'utf8')
  .replace(/<script src="https:\/\/www\.gstatic\.com\/firebasejs\/[^"]+"><\/script>/g,'');
html=html.replace('<style>','<script>'+fs.readFileSync(path.join(__dirname,'firestore-stub.js'),'utf8')+'</script>\n<style>');
fs.writeFileSync(path.join(tmp,'index.html'),html);
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',args:['--no-sandbox','--allow-file-access-from-files']});
  const errs=[]; const base='file://'+path.join(tmp,'index.html');
  async function open(url,vp,name,fn){
    const ctx=await browser.newContext({viewport:vp,deviceScaleFactor:2});
    await ctx.addInitScript(()=>{localStorage.setItem('fc','TEST');window.prompt=()=>'1234';window.__askAuto=()=>'1234';window.confirm=()=>true;});
    const page=await ctx.newPage();
    page.on('pageerror',e=>errs.push(name+': '+e.message));
    await page.goto(url); await page.waitForTimeout(700); if(fn)await fn(page);
    await page.screenshot({path:path.join(tmp,name+'.png')}); await ctx.close();
  }
  const TABLET={width:1280,height:800}, TABLET_P={width:820,height:1180}, PHONE={width:390,height:1500};
  await open(base,TABLET,'tab_tablet',p=>p.evaluate(()=>setTab('stamp')));          // 기본: 태블릿 가로
  await open(base,TABLET_P,'tab_tablet_portrait',p=>p.evaluate(()=>setTab('stamp')));
  await open(base,PHONE,'tab_phone',p=>p.evaluate(()=>setTab('stamp')));            // 확인용: 폰
  await open(base,TABLET,'events_tablet',p=>p.evaluate(()=>setTab('events')));
  await open(base,{width:390,height:844},'events_phone',p=>p.evaluate(()=>setTab('events')));
  await open(base+'?view=wall',TABLET,'wall_tablet');
  await open(base+'?view=wall',{width:390,height:1100},'wall_phone');
  await open(base,{width:390,height:844},'routine',async p=>{
    await p.evaluate(async()=>{await toggleRoutine('s1');await toggleRoutine('s2');await toggleRoutine('s2');await toggleRoutine('s2');});
    const r=await p.evaluate(()=>({stampCount:window.__store['families/TEST/meta/reward'].stampCount,rtStamps:Object.keys(window.__store).filter(k=>k.includes('/stamps/rt_')).length}));
    console.log('루틴 완료 결과(도장은 쉬는 중. 기대: stampCount 7, rtStamps 0):',JSON.stringify(r));
  });
  // 시계·배터리 줄: 색이 화면과 같고, 태블릿만 전체 화면 설치 정보를 쓴다
  const bar=[]; const look=n=>async p=>{bar.push([n,...await p.evaluate(()=>{const q=s=>document.querySelector(s),c=t=>{S.theme=t;applyPrefs();return q('meta[name=theme-color]').content;};S.tab='stamp';render();const r=[q('link[rel=manifest]').getAttribute('href'),c('light'),c('dark')];if(!KIOSK){setTab('events');r.push(q('meta[name=theme-color]').content);}return r;})].join());};
  await open(base,TABLET,'bar_tablet',look('태블릿')); await open(base,{width:390,height:844},'bar_phone',look('폰')); await open(base+'?view=wall',TABLET,'bar_wall',look('벽걸이'));
  const sys=[]; await open(base,TABLET,'bar_auto',async p=>{await p.evaluate(()=>{S.theme='auto';setTab('stamp');}); for(const m of['light','dark','light']){await p.emulateMedia({colorScheme:m}); await p.waitForTimeout(200); sys.push(await p.evaluate(()=>document.querySelector('meta[name=theme-color]').content));}});
  let fsn; await open(base,TABLET,'bar_full',async p=>{fsn=await p.evaluate(async()=>{let n=0;const mm=window.matchMedia.bind(window),w=()=>new Promise(r=>setTimeout(r,400));Object.defineProperty(navigator,'maxTouchPoints',{value:5});Object.defineProperty(screen,'height',{value:innerHeight+60,configurable:true});document.documentElement.requestFullscreen=async()=>{n++;};const r=[],set=on=>{delete window.__askAuto;window.matchMedia=q=>q.startsWith('(display-mode:standalone)')?{matches:on}:mm(q);};
    const tap=async(el)=>{n=0;el.dispatchEvent(new MouseEvent('click',{bubbles:true}));await w();r.push(n);}; const inp=document.createElement('input');document.body.append(inp);
    set(true);await tap(document.body);await tap(inp);set(false);await tap(document.body);set(true);document.querySelector('link[rel=manifest]').href='manifest-phone.json';await tap(document.body);localStorage.setItem('fullbar','on');await tap(document.body);localStorage.setItem('fullbar','off');document.querySelector('link[rel=manifest]').href='manifest.json';await tap(document.body);localStorage.removeItem('fullbar');Object.defineProperty(screen,'height',{value:innerHeight});await tap(document.body);
    setTab('backup');n=0;document.querySelector('[data-full]').click();await w();r.push('단추'+n+localStorage.getItem('fullbar'));await new Promise(r=>setTimeout(r,900));r.push(/바꿨어요[\s\S]*남는 줄/.test(document.body.innerText));[...document.querySelectorAll('button')].filter(b=>b.textContent.trim()==='확인').pop()?.click();await w();document.documentElement.requestFullscreen=async()=>{throw new Error('막힘');};localStorage.removeItem('fullbar');const f=fullToggle();await new Promise(r=>setTimeout(r,1200));r.push(/막힘/.test(document.body.textContent)&&!localStorage.getItem('fullbar'));return r.join();});});
  let side; await open(base,{width:1138,height:652},'set_cols',async p=>{side=await p.evaluate(()=>['backup','list','events'].map(t=>{setTab(t);if(t==='events')setState({evSub:'list'});const s=document.querySelector('.screen');const w=[...s.querySelectorAll('*')].some(e=>e.getBoundingClientRect().right>innerWidth+1&&getComputedStyle(e).position!=='fixed');return s.scrollWidth-s.clientWidth>1||(t!=='events'&&w)?t:'';}).join(''));});
  let upd; const swName=/CACHE_NAME = '([^']+)'/.exec(fs.readFileSync(path.join(__dirname,'..','sw.js'),'utf8'))[1];
  await open(base,TABLET,'update',async p=>{upd=await p.evaluate(async sw=>{let n=0;_reload=()=>{n++;};let name=sw;const f=window.fetch;window.fetch=async(u,o)=>String(u).startsWith('sw.js')?new Response("const CACHE_NAME = '"+name+"';"):f(u,o);
    const go=async()=>{_updAt=0;await checkUpdate();const r=n;n=0;return r;},r=[APP_CACHE===sw];A.open=false;r.push(await go());name='family-plan-v999';S.overlay='form';r.push(await go());S.overlay=null;r.push(await go());r.push(await go());return r.join();},swName);});
  const want=['태블릿,manifest.json,#F5F4FF,#12162D,#1E2133','폰,manifest-phone.json,#F5F4FF,#12162D,#1E2133','벽걸이,manifest.json,#060811,#060811'];
  const disp=f=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',f),'utf8')).display, barOk=upd==='true,0,0,1,0'&&!side&&fsn==='1,0,0,0,1,0,0,단추1on,true,true'&&bar.join('|')===want.join('|')&&sys.join()==='#F5F4FF,#12162D,#F5F4FF'&&disp('manifest.json')==='fullscreen'&&disp('manifest-phone.json')==='standalone';
  console.log('위아래 줄:',barOk?'정상':'틀림 '+bar.join(' | ')+' 자동 '+sys+' 전체화면 '+fsn+' 옆으로 숨음 '+side+' 새 버전 '+upd); if(!barOk||errs.length)process.exitCode=1;
  console.log('페이지 오류:',errs.length?errs:'없음'); await browser.close();
})();
