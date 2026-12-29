// 도장 10개 보상(함께 정하기) 테스트: PLAYWRIGHT_PATH=... node dev/shop-test.js  (가짜 Firestore, 외부 연결 없음)
const fs=require('fs'),path=require('path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH||'playwright');
const root=path.join(__dirname,'..'), tmp=path.join(root,'.tmp'); fs.mkdirSync(tmp,{recursive:true});
let html=fs.readFileSync(path.join(root,'index.html'),'utf8').replace(/<script src="https:\/\/www\.gstatic\.com\/firebasejs\/[^"]+"><\/script>/g,'');
html=html.replace('<style>','<script>'+fs.readFileSync(path.join(__dirname,'firestore-stub.js'),'utf8')+'</script>\n<style>');
fs.writeFileSync(path.join(tmp,'index_shop.html'),html);
let fails=0; const errs=[];
const ok=(c,m)=>{console.log((c?'  ✓ ':'  ✗ ')+m);if(!c)fails++;};
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',args:['--no-sandbox','--allow-file-access-from-files']});
  const ctx=await browser.newContext({viewport:{width:1280,height:800},deviceScaleFactor:1});
  await ctx.addInitScript(()=>{localStorage.setItem('fc','TEST');const real=window.fetch.bind(window);window.fetch=(u,o)=>String(u).includes('open-meteo')||String(u).includes('apis.data.go.kr')?Promise.resolve(new Response('{}',{status:500})):real(u,o);});
  const page=await ctx.newPage(); page.on('pageerror',e=>errs.push(e.message)); page.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text());});
  await page.goto('file://'+path.join(tmp,'index_shop.html')); await page.waitForTimeout(900);
  const ev=(f,a)=>page.evaluate(f,a);
  await ev(()=>{STAMP_ON=true;render();});   // 도장은 쉬는 중(2026-12-30). 되살렸을 때도 되는지 켜고 검사한다
  const wait=ms=>page.waitForTimeout(ms);
  const cp=id=>ev(i=>window.__store['families/TEST/coupons/'+i]||null,id);
  const toasts=()=>ev(()=>[...document.querySelectorAll('.nt-t')].map(e=>e.textContent).join(' | '));
  const clear=()=>ev(()=>{document.querySelectorAll('#nt-stack,#nt-center').forEach(e=>e.remove());});

  const sheet=()=>ev(()=>[...document.querySelectorAll('.ticket')].map(t=>({t:t.querySelector('.ticket-t').textContent,b:[...t.querySelectorAll('.use-btn')].map(x=>x.textContent).join()})));
  console.log('\n[1] 도장 10개 → 보상이 "정하기 전"으로 생김');
  await ev(async()=>{await rewardRef().set({stampCount:9,couponsIssued:1,pinHash:await sha256Hex('1234')},{merge:true});}); await wait(300);   // 시드의 PIN 해시를 '1234' 것으로 맞춤
  await clear(); await ev(()=>{_pinUntil=0;window.__askAnswer=['1234','통합 테스트'];return stampFlow();}); await wait(600);
  const c2=await cp('cp2'); ok(c2&&c2.pick===true&&c2.usedAt===null&&await ev(()=>S.reward.couponsIssued)===2,'10개째에 보상이 하나 생기고 아직 정하지 않은 상태');
  ok(/10개 완성![\s\S]*함께 정해 보세요/.test(await ev(()=>(document.querySelector('#nt-center')||{textContent:''}).textContent)),'축하 안내에 "보상을 함께 정해 보세요"');
  ok(await ev(()=>{const p=document.querySelector('.st-card .sec-pill'),r=p.getBoundingClientRect(),b=document.querySelector('.st-card .st-btn').getBoundingClientRect();return p.textContent==='보상 정하기'&&r.right<=b.left;}),'우리집 도장 칸에 "보상 정하기"(단추와 안 겹침)');
  ok(await ev(()=>!/최근 도장/.test(document.body.innerText)&&document.querySelectorAll('.st-card').length===1),'우리집에는 도장 관련이 한 칸뿐(최근 도장은 시트로)');

  console.log('\n[2] 시트: 보상 + 최근 도장');
  await ev(()=>openCoupons()); await wait(400); let tk=await sheet();
  ok(tk.some(x=>x.t==='아직 정하지 않았어요'&&x.b==='함께 정하기')&&tk.some(x=>x.t==='책 구입권'&&x.b==='고치기,사용하기'),'새 보상은 [함께 정하기], 예전 것은 이름 그대로');
  ok(/최근 도장[\s\S]*통합 테스트/.test(await ev(()=>document.querySelector('#ov').innerText)),'같은 시트에서 최근 도장도 보임');

  console.log('\n[3] 함께 정하기(PIN 없음)');
  await ev(()=>{_pinUntil=0;decideReward('cp2');}); await wait(300); ok(/어떤 보상으로/.test(await ev(()=>(document.querySelector('.ask-box')||{textContent:''}).textContent)),'PIN을 묻지 않고 바로 적는 창'); await page.click('.ask-cancel'); await wait(300);
  await ev(()=>{window.__askAnswer=[null];return decideReward('cp2');}); ok((await cp('cp2')).pick===true,'취소하면 그대로');
  await clear(); await ev(()=>useCoupon('cp2')); ok(/함께 정해 주세요/.test(await toasts())&&!(await cp('cp2')).usedAt,'정하기 전에는 사용할 수 없음');
  await clear(); await ev(()=>{window.__askAnswer=['  토요일에 친구와 영화 보기 '];return decideReward('cp2');}); await wait(300); tk=await sheet();
  ok((await cp('cp2')).title==='토요일에 친구와 영화 보기'&&(await cp('cp2')).pick===false&&/보상을 정했어요/.test(await toasts()),'적은 그대로 저장');
  ok(tk.some(x=>x.t==='토요일에 친구와 영화 보기'&&x.b==='고치기,사용하기')&&await ev(()=>couponPending())===0,'시트가 바로 바뀜');
  await ev(()=>{window.__askAnswer=['주말 캠핑'];return decideReward('cp2');}); ok((await cp('cp2')).title==='주말 캠핑','쓰기 전에는 고칠 수 있음');

  console.log('\n[4] 다른 기기가 먼저 바꿨으면 덮어쓰지 않음');
  await ev(()=>{window.__p=decideReward('cp2');}); await wait(350); await ev(()=>couponsCol().doc('cp2').update({title:'콘서트'})); await wait(150);
  await clear(); await ev(()=>{const i=document.querySelector('.ask-box input');i.value='다른 것';i.dispatchEvent(new Event('input',{bubbles:true}));[...document.querySelectorAll('.ask-box button')].find(b=>b.textContent.trim()==='정하기').click();}); await wait(500);
  ok((await cp('cp2')).title==='콘서트'&&/먼저 바꿨어요/.test(await toasts()),'먼저 저장된 것이 유지되고 안내');

  console.log('\n[5] 사용');
  await ev(()=>{_pinUntil=0;window.__askAuto=k=>k==='confirm'?true:'1234';return useCoupon('cp2');}); await wait(300); ok((await cp('cp2')).usedAt>0,'사용 처리됨');
  await ev(()=>{window.__askAnswer=['바꾸기'];return decideReward('cp2');}); ok((await cp('cp2')).title==='콘서트','사용한 보상은 고칠 수 없음'); await ev(()=>{window.__askAuto=null;window.__askAnswer=[];});
  ok(await ev(()=>{closeOverlay();setTab('backup');return true;})&&(await wait(500),!/구입권/.test(await ev(()=>document.body.innerText))),'설정의 구입권 종류 편집은 없어짐'); await ev(()=>setTab('stamp'));

  console.log('\n[10] 화면 확인 (가짜 서버 기준 캡처)');
  for(const [w,h,th] of [[1138,712,'dark'],[1138,712,'light'],[390,844,'dark'],[390,844,'light']]){
    await page.setViewportSize({width:w,height:h}); await ev(t=>{S.theme=t;applyPrefs();if(S.overlay)closeOverlay();},th); await wait(500);
    await ev(async()=>{await couponsCol().doc('cp9').set({id:'cp9',no:9,title:'보상',pick:true,issuedAt:Date.now(),usedAt:null});}); await wait(250);
    await ev(()=>openCoupons()); await wait(450);
    await page.screenshot({path:path.join(tmp,`shop_coupons_${w}_${th}.png`)});
    ok(await ev(()=>{const b=document.querySelector('.overlay .sheet');if(!b)return false;const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&!/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(b.textContent);}),`보상 시트가 화면 안, 이모지 없음 ${w}×${h} ${th}`);
    await ev(()=>{decideReward('cp9');}); await wait(350);
    ok(await ev(()=>{const b=document.querySelector('.ask-box');if(!b)return false;const r=b.getBoundingClientRect();return r.bottom<=innerHeight&&r.top>=0;}),`함께 정하기 시트가 화면 안 ${w}×${h} ${th}`);
    await page.screenshot({path:path.join(tmp,`shop_pick_${w}_${th}.png`)});
    await page.click('.ask-cancel'); await wait(300);
    await ev(async()=>{await couponsCol().doc('cp9').delete();}); await wait(250);
  }

  console.log(errs.length?'\n페이지 오류:\n  '+errs.join('\n  '):'\n페이지 오류: 없음');
  await browser.close();
  console.log(fails||errs.length?'\n실패 있음':'\n모든 검사 통과'); process.exit(fails||errs.length?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
