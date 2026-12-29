/* 아침 라디오 자료 만들기: node dev/make-radio.js <exam-src 폴더>
   문제은행 저장소(비공개)의 직접 쓴 사자성어·신화 글과 미리 만든 읽기 음성을 radio/ 로 옮긴다.
   교과서 본문·기출(textbook/, data-21-hist-read.js 등)은 공개하면 안 되므로 여기서 절대 다루지 않는다.
   나오는 것: radio/sj.json {d:[{a,c,e,l,m,x,g,t,L}]}, radio/my.json {d:[{a,e,q,t,L}]}, radio/a/<a>.mp3
     a 파일 이름, c 한자, e 음(제목), l 단계, m 뜻, x 예문, g 뜻이 겹치는 묶음(오답 보기에서 뺌), t 문장 시작 시각(0.1초), L 문장, q [문제, 정답, 오답3, 풀이] */
const fs=require('fs'),path=require('path');
const src=path.resolve(process.argv[2]||'../exam-src'),out=path.join(__dirname,'..','radio');
const rd=f=>fs.readFileSync(path.join(src,f),'utf8');
global.window={}; const RD=require(path.join(src,'data-app-read.js')); eval(rd('hjx.js')); eval(rd('data-voice-ko.js'));
const myth=rd('data-myth.js'),i=myth.indexOf('const S=['),j=myth.indexOf('].map(([id,ch',i),M=eval(myth.slice(i+8,j+1));
// 뜻이 겹치는 성어 묶음(문제은행 SJSIM)
const hj=rd('data-hanja.js'); const a0=hj.indexOf('const SJSIM=['),a1=hj.indexOf('const sjGrp',a0);
const SIM=new Function(hj.slice(a0,a1)+';return SJSIM;')();
const near=e=>{const s=new Set();SIM.forEach(g=>{const w=g.split(' ');if(w.includes(e))w.forEach(x=>x!==e&&s.add(x));});return s;};
fs.mkdirSync(path.join(out,'a'),{recursive:true});
const packs={}; let miss=[],bytes=0;
function audio(key,L,name){
  const v=window.VKO[key]; if(!v||v[1]!==RD.fp(L)){miss.push(key);return null;}
  const p=packs[v[0]]||(packs[v[0]]=JSON.parse(rd('audio-priv/ko/'+v[0]+'.json'))); if(!p[key]){miss.push(key);return null;}
  const b=Buffer.from(p[key],'base64'); bytes+=b.length; fs.writeFileSync(path.join(out,'a',name+'.mp3'),b); return v[2];
}
const line=L=>L.map(x=>x[1]||x[2]), pad=n=>String(n).padStart(3,'0');
const lv=s=>s.l<3?0:s.l<4?1:2;                       // 중학교 → 고등학교 → 더 알아보기 순서
const deck=window.HJX.sj.map((s,k)=>[s,k]).sort((x,y)=>lv(x[0])-lv(y[0])||x[1]-y[1]).map(x=>x[0]);
const names=new Set(deck.map(s=>s.e));
const sj=deck.map((s,k)=>{const L=RD.sj(s),a='sj'+pad(k+1),g=new Set([...near(s.e),...(s.sim||[])].filter(e=>names.has(e)));
  return{a,c:s.c,e:s.e,l:lv(s),m:s.m,x:s.x,g:[...g],t:audio('sj:'+s.e,L,a),L:line(L)};});
const my=M.map((x,k)=>{const L=RD.my({t:x[2],s:x[5]}),a='my'+pad(k+1);return{a,e:x[2],q:x[8],t:audio('my:'+x[0],L,a),L:line(L)};});
if(my.some(x=>!Array.isArray(x.q)||!x.q.length||x.q.some(q=>q[2].length!==3||q[2].includes(q[1]))))throw new Error('신화 문제 모양이 달라요');
for(const [n,d] of [['sj',sj],['my',my]])fs.writeFileSync(path.join(out,n+'.json'),'{"d":[\n'+d.map(x=>JSON.stringify(x)).join(',\n')+'\n]}\n');
console.log('사자성어',sj.length,'신화',my.length,'음성',Math.round(bytes/1048576)+'MB','음성 없음',miss.length,miss.slice(0,5));
