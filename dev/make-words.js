/* 라디오의 어휘·영어 단어 자료 만들기. 저장소가 공개라 사자성어·신화처럼 잠가서(AES-256-GCM) 넣는다.
   열쇠는 사자성어·신화와 다른 새 것(32바이트 base64url)이고 코드·커밋·문서에 절대 적지 않는다.
   1) node dev/make-words.js texts <exam-src> <texts.json>      영어 단어의 우리말 뜻(읽을 글) 뽑기
   2) (exam-src 에서) python3 tools/gen_audio_ko.py gen --tts <supertonic> --asr <sense-voice> --texts <texts.json> --out <뜻 음성 폴더>
   3) RADIO_KEY2=<열쇠> node dev/make-words.js lock <exam-src> <뜻 음성 폴더>
   어휘: 문제은행이 만들어 둔 낱말 음성(낱말·훈음 → 뜻 → 예문)을 그대로 옮긴다. 영어: 발음(낱말·예문) 사이에 우리말 뜻을 넣어 낱말마다 mp3 하나.
   4) node dev/make-words.js list <exam-src>                   문제은행의 '들은 것 기록'용 목록(data-app-fplist.js)
   뜻·예문은 직접 쓴 글이다. 교과서 본문·기출은 다루지 않는다.
   잠그기 전 내용: radio/vc.bin · en.bin {d:[{a,e,c,m,t,L}]}, radio/a/<a>.bin(mp3). t 문장 시작 시각(0.1초), L 화면에 보이는 문장 */
const fs=require('fs'),path=require('path'),crypto=require('crypto'),cp=require('child_process');
const [cmd,srcArg,arg]=process.argv.slice(2), src=path.resolve(srcArg||'../exam-src'), rd=f=>fs.readFileSync(path.join(src,f),'utf8');
const pad=n=>String(n).padStart(4,'0'), fnv=s=>{let h=0x811c9dc5;for(const c of s){h^=c.codePointAt(0);h=Math.imul(h,0x01000193)>>>0;}return h.toString(16).padStart(8,'0');};

/* 영어 단어: 중2-1 → 중2-2 → 중1-2 순서, 같은 낱말은 한 번만 */
function english(){
  const WB=new Function(rd('data-eng-wb.js')+';return WB')(), seen=new Set(), out=[];
  for(const code of 'A1V A2V A3V A4V A5V B5V B6V B7V B8V E5V E6V E7V E8V'.split(' '))
    for(const [w,,ko,,s,f] of WB[code]){const k=w.toLowerCase(); if(seen.has(k))continue; seen.add(k);
      out.push({a:'en'+pad(out.length+1),code:code==='B5V'?'A5V':code,w,ko,say:w.replace(/~/g,'someone').replace(/\s+/g,' ').trim(),sent:s?s.replace('___',f||w):''});}
  return out;
}
const koSay=t=>t.replace(/~/g,' ').replace(/\([^)]*\)/g,'').replace(/100년/g,'백 년').replace(/\bA를/g,'에이를').replace(/\s*[·;\/]\s*/g,', ').replace(/\s+/g,' ').trim()+'.';

/* 어휘: 중2-1 교과서·공통 → 필수 → 심화 → 중1-2 단원 순서 */
function words(){
  global.window={}; const RD=require(path.join(src,'data-app-read.js')); eval(rd('data-voice-ko.js'));
  global.document={head:{insertAdjacentHTML(){}},addEventListener(){}};
  const [all,segs,fill]=new Function(rd('data-app-voca.js')+';return[vocaAll,vocaSegs,vocaFill]')(), seen=new Set(), packs={}, out=[];
  for(const sem of ['2-1','1-2']){global.SEM=sem; for(const x of all('all')){
    if(seen.has(x.w))continue; seen.add(x.w);
    const k='vc:'+x.w, v=window.VKO[k], L=segs(x);
    if(!v||v[1]!==RD.fp(L))throw new Error('음성 없음 또는 글이 바뀜: '+x.w);
    const p=packs[v[0]]||(packs[v[0]]=JSON.parse(rd('audio-priv/ko/'+v[0]+'.json')));
    out.push({a:'vc'+pad(out.length+1),e:x.w,c:x.h||'',m:x.m,t:v[2],L:[x.r?x.w+' · '+x.r:x.w,x.m,fill(x).replace(/<[^>]*>/g,'')],mp3:Buffer.from(p[k],'base64')});
  }}
  return out;
}

if(cmd==='texts'){
  const T=english().map(x=>{const t=koSay(x.ko); return{k:'en:'+x.a,f:fnv(t),t:[t],p:['m']};});
  fs.writeFileSync(arg,JSON.stringify(T)); console.log('영어 뜻',T.length,'개'); process.exit(0);
}
/* 문제은행이 '들은 것'을 받을 때 쓰는 이름 목록(라디오 순서 그대로). 사자성어·신화 순서는 make-radio.js 와 같게 */
if(cmd==='list'){
  global.window={}; eval(rd('hjx.js'));
  const lv=s=>s.l<3?0:s.l<4?1:2, sj=window.HJX.sj.map((s,k)=>[s,k]).sort((x,y)=>lv(x[0])-lv(y[0])||x[1]-y[1]).map(x=>x[0].e);
  const my=rd('data-myth.js'),i=my.indexOf('const S=['),j=my.indexOf('].map(([id,ch',i), m=eval(my.slice(i+8,j+1)).map(x=>x[2]);
  const F={v:words().map(x=>x.e),e:english().map(x=>x.w),s:sj,m};
  fs.writeFileSync(path.join(src,'data-app-fplist.js'),'/* 패밀리 플랜 라디오가 들려주는 순서(어휘 v · 영어 e · 사자성어 s · 신화 m). family-plan 의 `node dev/make-words.js list` 로 만든다. 손으로 고치지 않는다 */\nwindow.FPL='+JSON.stringify(F)+';\n');
  console.log(Object.entries(F).map(([k,v])=>k+' '+v.length).join(', ')); process.exit(0);
}
if(cmd!=='lock'){console.error('쓰는 법은 파일 머리말');process.exit(1);}
const KEY=Buffer.from(process.env.RADIO_KEY2||'','base64url'); if(KEY.length!==32){console.error('RADIO_KEY2(32바이트 base64url)가 필요해요');process.exit(1);}
const out=path.join(__dirname,'..','radio'); fs.mkdirSync(path.join(out,'a'),{recursive:true});
let bytes=0;
function lock(name,buf){const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',KEY,iv);c.setAAD(Buffer.from(name));const b=Buffer.concat([iv,c.update(buf),c.final(),c.getAuthTag()]);bytes+=b.length;fs.writeFileSync(path.join(out,name+'.bin'),b);}
const SR=24000;
const pcm=b=>{const r=cp.execFileSync('ffmpeg',['-loglevel','error','-i','pipe:0','-f','s16le','-ac','1','-ar',String(SR),'pipe:1'],{input:b,maxBuffer:1<<26});return Float32Array.from(new Int16Array(r.buffer,r.byteOffset,r.length>>1),v=>v/32768);};
function level(x){let s=0,n=0,pk=0;for(const v of x){const a=Math.abs(v);if(a>.01){s+=v*v;n++;}if(a>pk)pk=a;}const g=n?Math.min(.1/Math.sqrt(s/n),.89/pk):1;return x.map(v=>v*g);}
function join(parts){
  const at=[],all=[]; let pos=0;
  parts.forEach((x,i)=>{if(i){const g=new Float32Array(SR*.7|0);all.push(g);pos+=g.length;} at.push(Math.round(pos/SR*10)); all.push(level(x));pos+=x.length;});
  const s=new Int16Array(pos); let o=0; for(const x of all){for(let i=0;i<x.length;i++)s[o+i]=Math.max(-1,Math.min(1,x[i]))*32767; o+=x.length;}
  return{t:at,mp3:cp.execFileSync('ffmpeg',['-loglevel','error','-f','s16le','-ac','1','-ar',String(SR),'-i','pipe:0','-b:a','40k','-f','mp3','pipe:1'],{input:Buffer.from(s.buffer),maxBuffer:1<<26})};
}
const vc=words().map(({mp3,...x})=>{lock('a/'+x.a,mp3);return x;});
const clips={}, clip=(code,t)=>{const p=clips[code]||(clips[code]=JSON.parse(rd((fs.existsSync(path.join(src,'audio/f',code+'.json'))?'audio/f/':'audio-priv/f/')+code+'.json')));const b=p[fnv(t)];if(!b)throw new Error('발음 없음: '+t);return pcm(Buffer.from(b,'base64'));};
const en=english().map(x=>{
  const ko=pcm(fs.readFileSync(path.join(arg,'en_'+x.a+'.mp3')));
  const {t,mp3}=join([clip(x.code,x.say),ko,...(x.sent?[clip(x.code,x.sent)]:[])]);
  lock('a/'+x.a,mp3); return{a:x.a,e:x.w,c:'',m:x.ko,t,L:[x.w,x.ko,...(x.sent?[x.sent]:[])]};
});
for(const [n,d] of [['vc',vc],['en',en]])lock(n,Buffer.from(JSON.stringify({d})));
console.log('어휘',vc.length,'영어',en.length,'합계',Math.round(bytes/1048576)+'MB');
