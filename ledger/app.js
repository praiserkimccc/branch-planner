{
/* ───── 기본값 ───── */
const YEAR=2027,MIN=YEAR+'-01-01',MAX=YEAR+'-12-31';
const TYPES=['현금','체크카드','신용카드','충전머니','저축','투자','연금','보증금','포인트','대출'],DEBT=t=>t==='신용카드'||t==='대출';
const DEFCAT={income:['월급','부수입','용돈','상여','금융소득'].map((n,i)=>({id:'i'+(i+1),n})).concat({id:'settle',n:'정산'},{id:'iprj',n:'프로젝트'},{id:'ietc',n:'기타'}),
 expense:['식비','카페비','교통/차량','문화생활','마트/편의점','패션/미용','생활용품','주거/통신','건강','보험','교육','경조사/회비','가족','선물','헌금'].map((n,i)=>({id:'e'+(i+1),n})).concat({id:'eprj',n:'프로젝트'},{id:'eetc',n:'기타'})};
const HOL={'01-01':'신정','02-06':'설 연휴','02-07':'설날','02-08':'설 연휴','02-09':'대체공휴일','03-01':'삼일절','05-01':'노동절','05-03':'대체공휴일','05-05':'어린이날','05-13':'부처님오신날','06-06':'현충일','07-17':'제헌절','07-19':'대체공휴일','08-15':'광복절','08-16':'대체공휴일','09-14':'추석 연휴','09-15':'추석','09-16':'추석 연휴','10-03':'개천절','10-04':'대체공휴일','10-09':'한글날','10-11':'대체공휴일','12-25':'성탄절','12-27':'대체공휴일'};
const HOLX={'2026-12-25':'성탄절','2028-01-01':'신정','2028-01-26':'설 연휴','2028-01-27':'설날','2028-01-28':'설 연휴'};
const THEMES={base:['기본','#45657C','#A6BBCC'],navy:['네이비','#2B3A5E','#A9B4CC'],purple:['퍼플','#514C89','#B9B6DA'],aqua:['아쿠아','#2F7F86','#85CED1']};
const WD='일월화수목금토';
/* 배포용 베타: 기록을 보는 사람의 브라우저에만 저장한다 */
const BETA=!!window.BRANCH_BETA,LK='branch-ledger-beta:';
const localDb=()=>{const subs=[],read=c=>{try{return JSON.parse(localStorage.getItem(LK+c))||{}}catch{return{}}},snap=c=>{const d=read(c);return{docs:Object.keys(d).map(id=>({id,data:()=>d[id]})),metadata:{fromCache:false}}},
 save=(c,f)=>{const d=read(c);f(d);try{localStorage.setItem(LK+c,JSON.stringify(d))}catch{throw{code:'quota_exceeded'}}subs.forEach(q=>q[0]===c&&q[1](snap(c)))};
 localStorage.setItem(LK+'test','1');localStorage.removeItem(LK+'test');
 addEventListener('storage',e=>{if(e.key?.startsWith(LK))subs.forEach(q=>LK+q[0]===e.key&&q[1](snap(q[0])))});
 return{collection:p=>{const c=p.split('/').pop();return{onSnapshot(f){subs.push([c,f]);setTimeout(()=>f(snap(c)),0)},doc:id=>({set:async v=>save(c,d=>{d[id]=v}),delete:async()=>save(c,d=>{delete d[id]})})}}}};
const USE=n=>window.CLOUD.use(n);
let DLOK=!BETA;
/* ───── 도구 ───── */
const $=s=>document.querySelector(s),V=$('#V'),dlg=$('#dlg');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const p2=n=>String(n).padStart(2,'0'),iso=d=>d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate());
const D=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c)},add=(s,n)=>{const d=D(s);d.setDate(d.getDate()+n);return iso(d)};
const wd=s=>D(s).getDay(),ymEnd=ym=>{const[a,b]=ym.split('-').map(Number);return ym+'-'+p2(new Date(a,b,0).getDate())};
const today=()=>iso(new Date()),clamp=s=>s<MIN?MIN:s>MAX?MAX:s,hol=s=>HOLX[s]||(s.startsWith(YEAR+'-')?HOL[s.slice(5)]||'':'');
const off=s=>wd(s)===0||wd(s)===6||!!hol(s),dcls=s=>wd(s)===0||hol(s)?'rd':wd(s)===6?'st':'';
const kd=s=>{const d=D(s);return `${d.getMonth()+1}월 ${d.getDate()}일 (${WD[d.getDay()]})`};
const won=n=>(n<0?'−':'')+Math.abs(n).toLocaleString('ko-KR'),sg=n=>(n>0?'+':'')+won(n);
const sh=n=>{const a=Math.abs(n),s=n<0?'−':'';return s+(a>=1e8?+(a/1e8).toFixed(1)+'억':a>=1e4?+(a/1e4).toFixed(1)+'만':a.toLocaleString('ko-KR'))};
const num=s=>{s=String(s??'').replace(/−/g,'-');const n=parseInt(s.replace(/[^\d]/g,''),10)||0;return /^\s*-/.test(s)?-n:n};
/* ───── 예산 기간 ─────
   예산만 달마다 s일(31은 말일)에 시작한다. n이 'e'면 끝나는 달, 's'면 시작하는 달의 이름을 붙이고, w면 주말·공휴일일 때 앞 평일에 시작한다.
   BM은 올해와 겹치는 예산 달이다. 월간·통계의 달(MON)과 잔액은 달력 그대로다 */
const LABS=[(YEAR-1)+'-12',...[...Array(12)].map((_,i)=>YEAR+'-'+p2(i+1)),(YEAR+1)+'-01',(YEAR+1)+'-02'],PDEF={s:1,n:'s',w:false},autoName=s=>s>15?'e':'s';let PR=PDEF,PER={},BM=[];
const ymAdd=(m,n)=>iso(new Date(+m.slice(0,4),+m.slice(5)-1+n,1)).slice(0,7);
const periods=c=>{const st=m=>{const q=ymAdd(m,c.s>1&&c.n==='e'?-1:0);let d=q+'-'+p2(Math.min(c.s,+ymEnd(q).slice(8)));if(c.w)while(off(d))d=add(d,-1);return d},o={};for(const m of LABS){const a=st(m),z=add(st(ymAdd(m,1)),-1);if(z>=MIN&&a<=MAX)o[m]=[a,z]}return o};
const setPer=c=>{PR=c;PER=periods(c);BM=Object.keys(PER)},inP=(d,m)=>!!PER[m]&&d>=PER[m][0]&&d<=PER[m][1],pOf=d=>BM.find(m=>inP(d,m))||(d<MIN?BM[0]:BM.at(-1));
const mn=ym=>(ym.startsWith(YEAR+'-')?'':ym.slice(0,4)+'년 ')+ +ym.slice(5)+'월',md=d=>+d.slice(5,7)+'월 '+ +d.slice(8)+'일',span=(a,z)=>md(a)+' ~ '+md(z),custom=()=>PR.s!==1||PR.w,dayN=s=>s>=31?'말일':s+'일';
const nid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const tagsOf=s=>[...new Set(String(s||'').split(/[\s,#]+/).filter(Boolean))];
/* 입력창이 열려 있으면 알림도 그 안에 두어야 누를 수 있다 */
let tt;const TE=$('#toast'),toast=(m,undo)=>{const t=TE;(dlg.open?dlg:document.body).append(t);t.innerHTML=`<span>${esc(m)}</span>`+(undo?'<button>되돌리기</button>':'');t.classList.add('on');if(undo)t.querySelector('button').onclick=()=>{t.classList.remove('on');undo()};clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),undo?8000:3500)};

/* ───── 저장소: 사람마다 비공개 공간에 저장 ───── */
const COL={},MON=[...Array(12)].map((_,i)=>YEAR+'-'+p2(i+1));
const NAMES=['conf','assets','starts','recur','fav','proj',...MON.map(m=>'tx-'+m)];NAMES.forEach(n=>COL[n]=new Map());
let db=null,root='',ready=false,mem=false,seen=new Set(),stale='';
const col=n=>db.collection(root+n);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const run=async f=>{try{return await f()}catch(e){if(e?.code!=='unavailable')throw e;await wait(500+Math.random()*700);return f()}};
const chain={};
const seq=(k,f)=>chain[k]=(chain[k]||Promise.resolve()).catch(()=>{}).then(f);
const clean=o=>JSON.parse(JSON.stringify(o));
async function put(n,id,data){data=clean(data);delete data.id;if(mem){COL[n].set(id,data);sync();return}return seq(n+id,()=>run(()=>col(n).doc(id).set(data)))}
async function del(n,id){if(mem){COL[n].delete(id);sync();return}return seq(n+id,()=>run(()=>col(n).doc(id).delete()))}
const guard=async(f,msg)=>{try{await f();if(msg)toast(msg);return true}catch(e){toast(e?.code==='quota_exceeded'?'저장 공간이 가득 찼어요.':'저장하지 못했어요. 연결을 확인하고 다시 시도해 주세요.');return false}};

/* ───── 계산 ───── */
let A=[],AM={},ST=[],TX=[],TM={},RC=[],RM={},FV=[],CAT=DEFCAT,CM={},SM={},RF={},GP={},PJ=[],PM={},SET={},FREE=[],UI={},TY=TYPES;
function derive(){
 const arr=n=>[...COL[n]].map(([id,d])=>({...d,id}));
 /* 자산 종류의 순서: ui.ty에 정한 것이 먼저, 나머지는 기본 순서 */
 {const o=COL.conf.get('ui')?.ty,l=Array.isArray(o)?[...new Set(o)].filter(t=>TYPES.includes(t)):[];TY=[...l,...TYPES.filter(t=>!l.includes(t))]}
 A=arr('assets').sort((a,b)=>TY.indexOf(a.t)-TY.indexOf(b.t)||(a.ord||0)-(b.ord||0));AM=Object.fromEntries(A.map(a=>[a.id,a]));
 ST=arr('starts').sort((a,b)=>a.d<b.d?-1:1);
 RC=arr('recur').sort((a,b)=>a.day-b.day||(a.n<b.n?-1:1));
 FV=arr('fav').sort((a,b)=>(a.ord||0)-(b.ord||0));
 const m={};for(const y of MON)for(const t of arr('tx-'+y))if(!m[t.id]||(m[t.id].u||0)<(t.u||0))m[t.id]={...t,col:'tx-'+y};
 TM=m;TX=Object.values(m).sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:(a.u0||a.u||0)-(b.u0||b.u||0));
 RM={};for(const t of TX)if(t.r)RM[t.r+t.rm]=t;
 CAT=COL.conf.get('cats')||DEFCAT;if(CAT!==DEFCAT&&CAT.v!==3){/* 기타·프로젝트가 생기기 전에 저장한 목록 */const etc=(l,id)=>CAT.v===2||l.some(c=>c.n==='기타')?l:[...l,{id,n:'기타'}],
  prj=(l,id)=>{if(l.some(c=>c.id===id))return l;const q=l.slice(),i=q.findIndex(c=>c.n==='기타');q.splice(i<0?q.length:i,0,{id,n:'프로젝트'});return q};CAT={income:prj(etc(CAT.income,'ietc'),'iprj'),expense:prj(etc(CAT.expense,'eetc'),'eprj')}}
 /* 프로젝트의 소분류는 프로젝트 목록에서 온다: 수입은 i~id, 지출은 e~id */
 PJ=arr('proj').sort((a,b)=>(a.ord||0)-(b.ord||0));PM=Object.fromEntries(PJ.map(p=>[p.id,p]));
 {const w=(l,id,x)=>l.map(c=>c.id===id?{...c,s:PJ.map(p=>({id:x+'~'+p.id,n:p.n,h:!!p.done}))}:c);CAT={income:w(CAT.income,'iprj','i'),expense:w(CAT.expense,'eprj','e')}}
 CM={};SM={};for(const k of['income','expense'])for(const c of CAT[k]){CM[c.id]={...c,k};for(const q of c.s||[])SM[q.id]={...q,p:c.id}}
 CM.refund={id:'refund',n:'환불',k:'income'};CM.point={id:'point',n:'적립',k:'income'};RF={};GP={};for(const t of TX){if(t.c==='refund'&&t.of)(RF[t.of]||=[]).push(t);if(t.gp)(GP[t.gp]||=[]).push(t)}
 UI=COL.conf.get('ui')||{};{const c=COL.conf.get('period');setPer(c&&c.s>=1&&c.s<=31?{s:+c.s,n:c.n==='e'?'e':'s',w:!!c.w}:PDEF)}
 SET={};FREE=[];for(const t of TX)if(t.k==='out'&&t.st>0)SET[t.id]={t,want:t.st,got:0,from:[]};
 for(const t of TX)if(t.k==='in'&&t.c==='settle'){if(SET[t.sl]){SET[t.sl].got+=t.a;SET[t.sl].from.push(t)}else FREE.push(t)}
}
const startAt=d=>{let r=null;for(const s of ST)if(s.d<=d)r=s;return r};
function balances(d){const s=startAt(d);if(!s)return null;const b={};for(const a of A)b[a.id]=(s.o||{})[a.id]||0;
 for(const t of TX){if(t.by||t.d<s.d||t.d>d)continue;if(t.k==='in')b[t.s]=(b[t.s]||0)+t.a;else{b[t.s]=(b[t.s]||0)-t.a;if(t.k==='tr')b[t.t]=(b[t.t]||0)+t.a}}return b}
const total=b=>b?Object.values(b).reduce((x,y)=>x+y,0):null;
/* inc0·exp0은 누가 냈든 전부, incOf·expOf는 내 돈만. by는 프로젝트 돈을 낸 다른 사람이고, 그 기록에는 내 자산이 없다 */
const inc0=t=>t.k==='in'&&t.c!=='settle'&&t.c!=='refund'&&t.c!=='point'?t.a:0,incOf=t=>t.by?0:inc0(t),byN=t=>t.by?pjOf(t)?.who?.find(w=>w.id===t.by)?.n||'다른 사람':'나',rfOf=id=>(RF[id]||[]).reduce((a,t)=>a+t.a,0),exp0=t=>t.k==='out'?Math.max(0,t.a-(t.st||0)-rfOf(t.id)):0,expOf=t=>t.by?0:exp0(t);
const sums=l=>{const r={inc:0,exp:0,tr:0,so:0,si:0,rf:0,pt:0};for(const t of l){r.inc+=incOf(t);r.exp+=expOf(t);if(t.k==='tr')r.tr+=t.a;r.so+=t.k==='out'?t.st||0:0;if(t.k==='in'&&t.c==='settle')r.si+=t.a;if(t.c==='refund')r.rf+=t.a;if(t.c==='point')r.pt+=t.a}return r};
/* 만족도: g 좋아요, m 보통, b 후회 */
const SAT={g:['😊','좋아요'],m:['😐','보통'],b:['😥','후회']};
const budAt=ym=>{let b=null;for(const v of COL.conf.get('bud')?.v||[])if(v.m<=ym&&(!b||v.m>b.m))b=v;return b&&(b.t||Object.values(b.c||{}).some(Boolean))?b:null};
/* 예산에는 프로젝트를 넣지 않는다 (프로젝트는 예산이 따로 있다) */
const budSum=(ym,skip)=>{const b=budAt(ym);if(!b)return null;const m={};let all=0;for(const t of TX)if(t.k==='out'&&inP(t.d,ym)&&t.c!=='eprj'&&t.id!==skip){const e=expOf(t);m[t.c]=(m[t.c]||0)+e;all+=e}
 const rows=[...CAT.expense.map(c=>c.id)].filter(id=>b.c?.[id]).map(id=>({id,b:b.c[id],sp:m[id]||0}));const own=rows.reduce((a,q)=>[a[0]+q.b,a[1]+q.sp],[0,0]);return{rows,m,t:b.t||own[0],sp:b.t?all:own[1],full:!!b.t}};
const satOf=l=>{const x={g:0,m:0,b:0,no:[]};for(const t of l)if(expOf(t)>0){if(SAT[t.f])x[t.f]+=expOf(t);else x.no.push(t)}return x};
/* 나눠 적기: 한 번에 낸 돈을 여러 줄로. 줄마다 기록 하나이고 gp가 같다. gv는 사준 것 */
const grp=t=>t?.gp&&GP[t.gp]?.length>1?GP[t.gp]:null,gvOf=l=>l.reduce((a,t)=>a+(t.gv?expOf(t):0),0);
const between=(a,b)=>TX.filter(t=>t.d>=a&&t.d<=b);
const cn=id=>CM[id]?.n||'(삭제된 분류)',an=id=>AM[id]?.n||'(삭제된 자산)',isPrj=c=>c==='iprj'||c==='eprj',pjOf=t=>isPrj(t.c)&&t.sc?PM[t.sc.slice(2)]:null,itOf=t=>t.pi?pjOf(t)?.items?.find(q=>q.id===t.pi):null,sn=t=>t.sc&&SM[t.sc]?.p===t.c?SM[t.sc].n:'';
const badSet=()=>Object.values(SET).filter(s=>s.want!==s.got);
const isBad=t=>(SET[t.id]&&SET[t.id].want!==SET[t.id].got)||FREE.includes(t)||(t.sl&&SET[t.sl]&&SET[t.sl].want!==SET[t.sl].got);
const setMsg=s=>{const d=s.want-s.got;return d>0?`${won(d)}원 덜 받음`:d<0?`${won(-d)}원 더 받음`:'정산 맞음'};
const byCat=l=>{const m={};for(const t of l){const e=expOf(t);if(e)m[t.c]=(m[t.c]||0)+e}return Object.entries(m).sort((a,b)=>b[1]-a[1])};
const byInc=l=>{const m={};for(const t of l){const e=incOf(t);if(e)m[t.c]=(m[t.c]||0)+e}return Object.entries(m).sort((a,b)=>b[1]-a[1])};

/* ───── 화면 이동 ───── */
let view='today',cur=clamp(today()),asof=null;
const F={q:'',k:'',f:'',gv:false,from:MIN,to:MAX,as:[],cs:[],ss:[],desc:true,n:200};
const RD={};
const ICO={talk:'<path d="M12 4c5 0 9 3.200 9 7.300s-4 7.300-9 7.300c-.9 0-1.800-.1-2.600-.3L5 20.500l.9-3.500C4.100 15.700 3 13.600 3 11.300 3 7.200 7 4 12 4z"/>',help:'<circle cx="12" cy="12" r="9"/><path d="M9.500 9.500a2.500 2.500 0 1 1 3.700 2.200c-.8.450-1.200.9-1.200 1.800M12 16.800h.01"/>',proj:'<path d="M3 7.500A2.500 2.500 0 0 1 5.500 5H9l2.200 2.500h7.300A2.500 2.500 0 0 1 21 10v7a2.500 2.500 0 0 1-2.500 2.500h-13A2.500 2.500 0 0 1 3 17z"/>',today:'<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',month:'<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M8 3v4M16 3v4M3 10h18"/>',week:'<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M8 3v4M16 3v4M3 10h18M7 15.5h10"/>',day:'<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M8 3v4M16 3v4M3 10h18M11 14h2v3h-2z"/>',list:'<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M9 8h6M9 12h6M9 16h3"/>',assets:'<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 10h18M15 15h2.5"/>',stats:'<path d="M4 20v-6h3.5v6zM10.2 20V9h3.6v11zM16.5 20V4H20v16z"/>',recur:'<path d="M4 11a8 8 0 0 1 14-4l2 2M20 4v5h-5M20 13a8 8 0 0 1-14 4l-2-2M4 20v-5h5"/>',settle:'<path d="M4 8h15l-4-4M20 16H5l4 4"/>',export:'<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>',setup:'<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/>',search:'<circle cx="11" cy="11" r="7"/><path d="M20.5 20.5L16 16"/>',bell:'<path d="M6 17V11a6 6 0 0 1 12 0v6l1.5 1.5h-15zM10 21h4"/>',moon:'<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/>',sun:'<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',more:'<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.4"/>',star:'<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.500 9.700l5.900-.8z"/>'};
const ic=k=>`<svg class="svg" viewBox="0 0 24 24" aria-hidden="true">${ICO[k]}</svg>`;
const EMO={i1:'💰',i2:'💼',i3:'💵',i4:'🎉',i5:'📈',refund:'↩️',point:'⭐',iprj:'📁',eprj:'📁',settle:'🤝',ietc:'📌',e1:'🍚',e2:'☕',e3:'🚌',e4:'🎬',e5:'🛒',e6:'👕',e7:'🧻',e8:'🏠',e9:'💊',e10:'☂️',e11:'📚',e12:'💐',e13:'👪',e14:'🎁',e15:'🙏',eetc:'📌'};
const emo=id=>EMO[id]||'🏷️',tone=id=>'c'+([...String(id)].reduce((a,c)=>a*7+c.charCodeAt(0),0)%6);
const TONE={iprj:'c5',eprj:'c5',e1:'c3',e2:'c0',e3:'c1',e4:'c5',e5:'c2',e6:'c5',e7:'c4',e8:'c1',e9:'c4',e10:'c1',e15:'c5'};const tn=id=>TONE[id]||tone(id);
const atToday=f=>{const c=cur;cur=clamp(today());try{return f()}finally{cur=c}};
const isDark=()=>(UI.mode||document.documentElement.dataset.theme||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'))==='dark';
const NAV=[['today','오늘'],['month','월간'],['week','주간'],['day','일간'],['list','내역'],['assets','자산'],['stats','통계'],['proj','프로젝트'],['recur','정기 지출'],['settle','정산'],['export','내보내기'],['setup','설정'],['help','도움말']];
const href=(v,d)=>'#'+(['month','recur','stats'].includes(v)?v+'-'+(d||cur).slice(0,7):['week','day'].includes(v)?v+'-'+(d||cur):v);
let PO='',PH=false,PD=false,pv='';
function route(){const h=location.hash.slice(1),m=h.match(/^([a-z]+)(?:-(\d{4})-(\d\d)(?:-(\d\d))?)?$/);if(m&&NAV.some(n=>n[0]===m[1])){view=m[1];if(m[2]){const ym=m[2]+'-'+m[3];if(m[4])cur=clamp(ym+'-'+m[4]);else if(cur.slice(0,7)!==ym)cur=clamp(ym+'-01')}}if(pv!==view){pv=view;PH=PD=false;PO=''}if(view==='today')cur=clamp(today());draw();scrollTo(0,0)}
const go=(v,d)=>{const h=href(v,d);if(location.hash===h)route();else location.hash=h};
addEventListener('hashchange',route);
/* 켜 둔 채 날이 바뀌면 오늘도 바뀌게 */
let dayNow=today();const dayCheck=()=>{const n=today();if(document.hidden||n===dayNow)return;const was=view==='today';dayNow=n;if(!ready)return;if(was)go('today');else sync()};document.addEventListener('visibilitychange',dayCheck);setInterval(dayCheck,30000);
const weekStart=s=>add(s,-wd(s));

/* ───── 그리기 ───── */
let pend=false,down=false,dq=false;
addEventListener('pointerdown',()=>down=true,true);for(const n of['pointerup','pointercancel'])addEventListener(n,()=>setTimeout(()=>{down=false;if(dq){dq=false;draw()}},0),true);
function sync(){derive();if(saving&&RSMSG.startsWith('복원하는'))return;if(['favs','rate','aord'].includes(DL?.kind))paint();if(V.contains(document.activeElement)&&/INPUT|SELECT/.test(document.activeElement.tagName)&&document.activeElement.type!=='checkbox'){pend=true;return}draw()}
V.addEventListener('focusout',()=>setTimeout(()=>{if(pend&&!(V.contains(document.activeElement)&&/INPUT|SELECT/.test(document.activeElement.tagName))){pend=false;draw()}},0));
/* 글씨체: 이름, 화면용, PDF용(보통·굵게) */
const FONTS={'':['페이퍼로지','Paperlogy',['Paperlogy-4Regular','Paperlogy-7Bold']],pre:['프리텐다드','Pretendard,Paperlogy',['Pretendard-Regular','Pretendard-Bold']],fre:['프리젠테이션','Freesentation,Paperlogy',['Freesentation-4Regular','Freesentation-7Bold']],iro:['이롭게 바탕체',"'Iropke Batang',Paperlogy",['IropkeBatang-Medium','IropkeBatang-Medium']]};
function theme(){const t=THEMES[UI.theme]||THEMES.base,s=document.documentElement.style;s.setProperty('--main',t[1]);s.setProperty('--soft',t[2]);s.setProperty('--font',(FONTS[UI.font]||FONTS[''])[1]);s.colorScheme=UI.mode||''}
/* 금액이 칸보다 길면 그 줄의 금액을 같은 크기로 줄이고, 11px보다 작아져야 하면 칸을 세로로 쌓는다 */
const fit=()=>{const st=(e,k)=>parseFloat(getComputedStyle(e)[k])||0;for(const g of V.querySelectorAll('.sum')){const l=[...g.querySelectorAll('b')];if(!l.length)continue;const need=()=>{l.forEach(b=>b.style.fontSize='');return Math.min(1,...l.map(b=>{const p=b.parentNode,o=g.classList.contains('one')?p.firstElementChild.offsetWidth+10:0;return b.offsetWidth?(p.clientWidth-st(p,'paddingLeft')-st(p,'paddingRight')-o)/b.offsetWidth:1}))};
 g.classList.remove('one');let k=need();if(k<1&&st(l[0],'fontSize')*k<11){g.classList.add('one');k=need()}if(k<1){const z=Math.floor(st(l[0],'fontSize')*k*10)/10;l.forEach(b=>b.style.fontSize=z+'px')}}};
addEventListener('resize',fit);document.fonts?.addEventListener?.('loadingdone',fit);
function draw(){
 if(!ready)return;if(down){dq=true;return}theme();
 if(!ST.length){document.body.classList.add('su1');$('#L').innerHTML=$('#P').innerHTML='';$('#T').innerHTML=`<b>브랜치 가계부${BETA?' <i class="beta">베타</i>':''}</b>`;$('#fab').hidden=true;setupView();return}
 document.body.classList.remove('su1');
 $('#fab').hidden=view==='setup'||view==='help';
 const bad=badSet().length+FREE.length;
 const dueN=atToday(()=>recDue().length),dot=(on,t)=>on?`<i class="dot" title="${t}"></i>`:'',ym0=cur.slice(0,7);
 $('#T').innerHTML=`<b class="desk">브랜치 가계부${BETA?' <i class="beta">베타</i>':''}</b><span class="yr desk">${YEAR}년</span><span class="mob"><b>브랜치 가계부</b><small>${YEAR}년${BETA?' · 베타':''}</small></span>`;
 $('#I').innerHTML=`${BETA?`<button data-act="fb" aria-label="피드백 쓰기" title="피드백 쓰기">${ic('talk')}</button>`:''}<button data-act="find" aria-label="검색" title="검색">${ic('search')}</button><button data-act="bell" aria-label="챙길 일" title="챙길 일">${ic('bell')}${dot(dueN||bad,'챙길 일 있음')}</button><button data-act="help" aria-label="도움말" title="도움말">${ic('help')}</button><button data-act="mode" aria-label="${isDark()?'밝은 화면':'어두운 화면'}으로" title="${isDark()?'밝은 화면':'어두운 화면'}으로">${ic(isDark()?'sun':'moon')}</button>`;
 $('#L').innerHTML=NAV.map(([v,n])=>`<a href="${href(v)}" ${['month','week','day','proj'].includes(v)?`data-act="navp" data-v="${v}"`:''} class="${v===view?'on':''} ${v==='help'?'mo':''}" ${v===view?'aria-current="page"':''}>${ic(v)}${n}${dot(v==='settle'&&bad,'안 맞는 정산 있음')}${dot(v==='today'&&view!=='today'&&dueN,'챙길 정기 항목 있음')}</a>`).join('');
 const inB=['today','list','assets','stats'];$('#B').innerHTML=[['today','홈'],['list','내역'],['assets','자산'],['stats','통계']].map(([v,n])=>`<a href="${href(v)}" class="${v===view?'on':''}">${ic(v)}${n}${dot(v==='today'&&view!=='today'&&dueN,'챙길 정기 항목 있음')}</a>`).join('')+`<button data-act="more2" class="${inB.includes(view)?'':'on'}">${ic('more')}더보기${dot(bad&&view!=='settle','안 맞는 정산 있음')}</button>`;
 $('#tagl').innerHTML=[...new Set(TX.flatMap(t=>t.g||[]))].slice(-60).map(t=>`<option value="${esc(t)}">`).join('');
 const ph=strip();$('#P').innerHTML=ph;document.body.classList.toggle('hp',!!ph);
 V.innerHTML=(stale?`<div class="al w"><span>${esc(stale)}</span></div>`:'')+VIEWS[view]();
 if(view==='list')results();fit();
 for(const n of document.querySelectorAll('#L .on'))if(innerWidth<1200)n.parentNode.scrollLeft=n.offsetLeft-n.parentNode.clientWidth/2+30;
}
const txRow=(t,as)=>{ // as: 자산 필터가 하나일 때 그 자산 입장에서 표시
 const bad=isBad(t);let am,ct,bd,sub=[];
 if(t.k==='tr'){ct='🔄 이동';bd=`${esc(an(t.s))} → ${esc(an(t.t))}`;
  am=as===t.s?`<span class="out num">−${won(t.a)}</span><small>이동 출금</small>`:as===t.t?`<span class="in num">+${won(t.a)}</span><small>이동 입금</small>`:`<span class="num"><span class="out">−${won(t.a)}</span></span><small class="in num" style="color:var(--in)">+${won(t.a)}</small>`}
 else{ct=emo(t.c)+' '+esc(cn(t.c));bd=esc(t.n||sn(t)||cn(t.c));if(sn(t)&&t.n)sub.push(esc(sn(t)));if(itOf(t))sub.push(esc(itOf(t).n));sub.push(t.by?`<b style="font-weight:500;color:var(--mt)">${esc(byN(t))}</b>${t.k==='in'?'에게 들어옴':' 냄'} · 내 ${t.k==='in'?'수입':'지출'} 아님`:esc(an(t.s)));am=t.by?`<span class="num">${t.k==='in'?'+':'−'}${won(t.a)}</span>`:t.k==='in'?`<span class="in num">+${won(t.a)}</span>`:`<span class="out num">−${won(t.a)}</span>`;
  const rf=t.k==='out'?rfOf(t.id):0;if(rf)sub.push('환불 '+won(rf)+'원');if(t.c==='refund')sub.push(TM[t.of]?'원래 지출 '+kd(TM[t.of].d):'원래 지출 없음');if(t.st>0||rf)am+=`<small class="num">내 지출 ${won(expOf(t))}</small>`;if(t.st>0){sub.push(`<span class="${bad?'out':''}">정산 ${won(t.st)}원 · ${setMsg(SET[t.id])}</span>`)}
  if(t.k==='in'&&t.c==='settle')sub.push(FREE.includes(t)?'<span class="out">연결된 지출 없음</span>':'↔ '+esc(SET[t.sl].t.n||cn(SET[t.sl].t.c)))}
 if(t.k==='tr'&&t.cx)sub.push(TM[t.cx]?'충전 · '+esc(TM[t.cx].n||sn(TM[t.cx])||cn(TM[t.cx].c))+' 낼 때':'충전');if(t.gv)sub.push('사준 것');if(grp(t))sub.push(won(grp(t).reduce((a,q)=>a+q.a,0))+'원 중');if(t.k==='out'&&chOf(t.id))sub.push('충전 '+won(chOf(t.id).a)+'원 함께');if(t.k==='out'&&ptOf(t.id))sub.push('포인트 '+won(ptOf(t.id).a)+'원 적립');if(t.k==='out'&&SAT[t.f])sub.push(SAT[t.f].join(' '));if(t.g?.length)sub.push(t.g.map(g=>'#'+esc(g)).join(' '));if(t.r)sub.push('정기');
 return `<button class="tx${bad?' w':''}" data-act="edit" data-id="${esc(t.id)}"><span class="ct ${t.k==='tr'?'cx':tn(t.c)}" data-act="pick" data-c="${esc(t.k==='tr'?'':t.c)}" title="이 분류만 보기">${ct}</span><span class="bd">${bd}${sub.length?`<small>${sub.join(' · ')}</small>`:''}</span><span class="am">${am}</span></button>`};
const tile=(c,l,v)=>`<div class="${c}"><span>${l}</span><b class="num">${v==null?'–':v+'<em>원</em>'}</b></div>`;
const sumBox=(s,lab,bal)=>`<div class="sum${lab?'':' t3'}">${tile('ti','총수입',won(s.inc))}${tile('to','총지출',won(s.exp))}${tile('','수입 − 지출',sg(s.inc-s.exp))}${lab?tile('ta',lab,bal==null?null:won(bal)):''}</div>
 <p class="mu">${s.tr||s.so||s.si||s.rf||s.pt?`총수입·총지출에서 뺀 금액: 이동 ${won(s.tr)}원, 정산 낸 돈 ${won(s.so)}원, 정산 받은 돈 ${won(s.si)}원${s.rf?`, 환불 ${won(s.rf)}원`:''}${s.pt?`, 포인트 적립 ${won(s.pt)}원`:''}`:'시작금액, 이동, 정산은 총수입·총지출에 넣지 않아요.'}</p>`;
const nav=(v,p,n)=>`<div class="acts"><a class="btn g sm" aria-label="이전" href="${href(v,clamp(p))}">◀</a><button class="btn g sm" data-act="today">오늘</button><a class="btn g sm" aria-label="다음" href="${href(v,clamp(n))}">▶</a></div>`;
const alerts=(ym,noRec)=>{const b=badSet(),n=b.length+FREE.length,L=noRec?[]:recList(ym).filter(r=>!r.done&&!r.skip);
 return(n?`<div class="al w"><span><b>정산이 맞지 않아요.</b> ${b.length?`덜 받거나 더 받은 정산 ${b.length}건`:''}${b.length&&FREE.length?', ':''}${FREE.length?`지출에 연결되지 않은 정산 입금 ${FREE.length}건`:''}</span><a class="btn r sm" href="#settle">정산 확인</a></div>`:'')+
 (L.length?`<div class="al"><span>${+ym.slice(5)}월 정기 항목 중 아직 입력하지 않은 것이 ${L.length}개 있어요.</span><a class="btn sm" href="${href('recur',ym+'-01')}">정기 입력하기</a></div>`:'')};
const subSum=(c,l,fn)=>{const m={};for(const t of l)if(t.c===c&&sn(t)){const v=fn(t);if(v)m[t.sc]=(m[t.sc]||0)+v}return Object.entries(m).sort((a,b)=>b[1]-a[1])};
const bars=(l,k,tx)=>{const mx=l[0]?.[1]||1,tot=l.reduce((a,b)=>a+b[1],0);return l.map(([c,v])=>{const q=subSum(c,tx,k==='in'?incOf:expOf),gv=k==='in'?0:gvOf(tx.filter(t=>t.c===c));return `<button class="bar" data-act="catlist" data-c="${esc(c)}"><span>${emo(c)} ${esc(cn(c))}</span><u><i style="width:${Math.max(1,v/mx*100)}%;${k==='in'?'background:var(--in)':''}"></i></u><span class="num">${won(v)} <span class="mu">${Math.round(v/tot*100)}%</span></span>${q.length?`<small>${q.map(([i,n])=>`${esc(SM[i].n)} <span class="num">${won(n)}</span>`).join(' · ')}</small>`:''}${gv?`<small>내 것 <span class="num">${won(v-gv)}</span> · 사준 것 <span class="num">${won(gv)}</span></small>`:''}</button>`}).join('')};

const addBtns='<div class="adds"><button class="btn bo" data-act="new" data-k="out">+ 지출</button><button class="btn bi" data-act="new" data-k="in">+ 수입</button><button class="btn bt" data-act="new" data-k="tr">+ 이동</button></div>';
const none=t=>`<div class="none"><i><svg viewBox="0 0 40 40" fill="none" stroke="var(--mt)" stroke-width="2" stroke-linejoin="round"><circle cx="24" cy="11" r="6" fill="#FFD97A" stroke="#D9A520"/><path d="M6 14.500h25a3 3 0 0 1 3 3V32a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3z" fill="var(--paper)"/><path d="M27 21.500h9v6.500h-9a3.250 3.250 0 0 1 0-6.500z" fill="var(--tint)"/></svg></i><span><b>아직 기록이 없어요.</b><span>${t}의 수입이나 지출을 기록해 보세요.</span></span></div>`;
const favChip=(f,act)=>`<button type="button" class="fav ${tn(f.c)}" data-act="${act}" data-id="${esc(f.id)}" title="${esc(cn(f.c))}">${emo(f.c)} <b>${esc(f.n)}</b>${f.a?` <span class="num">${won(f.a)}원</span>`:''}</button>`;
const recRow=(r,now)=>{const id=esc(r.id),y=r.ym,o=!r.done&&!r.skip&&off(r.date);let nx=r.date,pv=r.date;if(o){while(off(nx))nx=add(nx,1);while(off(pv))pv=add(pv,-1)}
  return `<div class="rc ${r.done||r.skip?'ok':''}"><span class="n"><button class="lk" data-act="redit" data-id="${id}">${esc(r.n||cn(r.c))}</button><small>매월 ${r.day>=31?'말일':r.day+'일'} · ${r.k==='tr'?`이동 · ${esc(an(r.s))} → ${esc(an(r.t))}`:`${r.k==='in'?'수입':'지출'} · ${esc(cn(r.c))}${sn(r)?' › '+esc(sn(r)):''} · ${esc(an(r.s))}`}</small>${now&&r.date<now?`<small class="out">${kd(r.date)} · ${Math.round((D(now)-D(r.date))/864e5)}일 지났어요</small>`:''}</span>
  ${r.done?`<span class="${dcls(r.date)}">${kd(r.date)}</span><span class="num" style="text-align:right">${won(r.amt)}</span><span class="acts"><button class="btn g sm" data-act="edit" data-id="${esc(r.done.id)}">입력됨 · 수정</button></span>`:r.skip?`<span class="mu">${+y.slice(5)}월은 건너뜀</span><span></span><span class="acts"><button class="btn g sm" data-act="rskip" data-ym="${y}" data-id="${id}">되돌리기</button></span>`:
  `<input type="date" id="rd-${id}-${y}" data-rd="${id}" data-ym="${y}" min="${MIN}" max="${MAX}" value="${r.date}" aria-label="입력할 날짜"><input class="amt" inputmode="numeric" id="ra-${id}-${y}" data-ra="${id}" data-ym="${y}" value="${won(r.amt)}" aria-label="금액"><span class="acts"><button class="btn sm" data-act="rput" data-ym="${y}" data-id="${id}">입력</button><button class="ic" data-act="rskip" data-ym="${y}" data-id="${id}" title="이 달은 입력하지 않기">건너뛰기</button></span>${o?`<span class="hint">${kd(r.date)}은 ${hol(r.date)||'주말'}이에요.${pv>=MIN?`<button class="ic" data-act="rmv" data-ym="${y}" data-id="${id}" data-d="${pv}">앞 평일 ${+pv.slice(5,7)}/${+pv.slice(8)}</button>`:''}${nx<=MAX?`<button class="ic" data-act="rmv" data-ym="${y}" data-id="${id}" data-d="${nx}">다음 평일 ${+nx.slice(5,7)}/${+nx.slice(8)}</button>`:''}</span>`:''}`}</div>`};
const ttl=t=>`<h1>${t}</h1>`;
/* 메뉴 바로 밑의 얇은 줄: 월, 그리고 주 또는 일 */
const strip=()=>{if(PH||!['month','week','day','stats','recur'].includes(view))return'';const ym=cur.slice(0,7),a=ym+'-01',z=ymEnd(ym),b=(on,c,d,t,x='')=>`<button class="${on?'on':''} ${c}" ${on?'aria-current="true"':''} data-act="pgo" data-d="${d}" ${x}>${t}</button>`;
 let h=`<div class="pm" aria-label="월 선택">${MON.map((m,i)=>{const e=ymEnd(m),d=view==='day'?(m+cur.slice(7)>e?e:m+cur.slice(7)):m+'-01';return b(m===ym,'',d,i+1+'월')}).join('')}</div>`;
 if(view==='week'){let q='';for(let w=weekStart(a),n=1;w<=z;w=add(w,7),n++)q+=b(w===weekStart(cur),'',w<a?a:w,n+'주',`title="${kd(w)} – ${kd(add(w,6))}"`);h+=`<div class="pw" aria-label="주 선택">${q}</div>`}
 if(view==='day'){h+=`<div class="pdh"><button data-act="pday" aria-expanded="${PD}">${+cur.slice(8)}일 <span aria-hidden="true">${PD?'▲':'▼'}</span></button></div>`;
  if(PD){const has=new Set(between(a,z).map(t=>t.d));let q=[...WD].map((x,i)=>`<span class="${i===0?'rd':i===6?'st':''}">${x}</span>`).join('')+'<span></span>'.repeat(wd(a));for(let d=a;d<=z;d=add(d,1))q+=b(d===cur,d===cur?'':dcls(d),d,D(d).getDate()+(has.has(d)?'<i></i>':''),`aria-label="${kd(d)}${has.has(d)?' 기록 있음':''}"`);h+=`<div class="pd">${q}</div>`}}
 return h};
const satBox=ym=>{const l=TX.filter(t=>t.d.startsWith(ym)&&expOf(t)>0);if(!l.length)return'';const x=satOf(l),i=MON.indexOf(ym),pv=i>0?satOf(TX.filter(t=>t.d.startsWith(MON[i-1]))):null,all=sums(l).exp,mx=Math.max(x.g,x.m,x.b,1),df=pv?x.b-pv.b:0,rated=x.g+x.m+x.b,bad=l.filter(t=>t.f==='b').sort((a,b)=>expOf(b)-expOf(a));
 return `<section class="sec"><div class="acts"><h2 style="flex:1">${i+1}월 후회비용</h2><b class="out num rg">${won(x.b)}원</b></div>${rated?`<p class="mu">${x.b?`이 달 지출의 ${Math.round(x.b/all*100)}%예요.`:'후회한 지출이 없어요.'}${pv&&(pv.b||pv.g||pv.m)&&df?` 지난달보다 ${won(Math.abs(df))}원 ${df>0?'늘었어요':'줄었어요'}.`:''}</p><div>${Object.entries(SAT).map(([k,[e,n]])=>`<button class="bar" data-act="satl" data-ym="${ym}" data-v="${k}"><span>${e} ${n}</span><u><i style="width:${x[k]?Math.max(1,x[k]/mx*100):0}%;background:var(--s${k})"></i></u><span class="num">${won(x[k])}</span></button>`).join('')}</div>`:''}
 ${bad.length?`<div><p class="mu">가장 크게 후회한 지출</p>${bad.slice(0,3).map(t=>txRow(t)).join('')}</div>`:''}${x.no.length?`<div class="acts"><span class="mu" style="flex:1">만족도를 고르지 않은 지출이 ${x.no.length}건 있어요.</span><button class="btn g sm" data-act="rate" data-ym="${ym}">만족도 고르기</button></div>`:''}</section>`};
/* 오늘 화면에는 말일과 다음 달 1~3일에만 */
const budLeft=(b,sp)=>sp>b?`<span class="out">${won(sp-b)}원 넘었어요</span>`:`${won(b-sp)}원 남음`;
const budRow=(q,ym)=>`<button class="pit bd" data-act="catlist" data-m="${ym}" data-c="${esc(q.id)}"><b>${emo(q.id)} ${esc(cn(q.id))}</b><span class="num">${won(q.sp)} <span class="mu">/ ${won(q.b)}</span></span>${pbar(q.sp,q.b)}<small>${budLeft(q.b,q.sp)}</small></button>`;
const budBox=(ym,brief)=>{const x=budSum(ym),m=mn(ym),per=`<p class="mu">${span(...PER[ym])} <button class="btn lnk sm" data-act="per">기간 바꾸기</button></p>`;if(!x)return brief?'':`<section class="sec"><div class="acts"><h2 style="flex:1">${m} 예산</h2><button class="btn g sm" data-act="bud" data-ym="${ym}">예산 정하기</button></div>${per}<p class="mu">식비 40만 원처럼 분류별로 정해 두면 얼마나 남았는지 보여 드려요.</p></section>`;
 const left=x.t-x.sp,now=today(),days=inP(now,ym)?Math.round((D(PER[ym][1])-D(now))/864e5)+1:0,rows=brief?x.rows.slice().sort((a,b)=>b.sp/b.b-a.sp/a.b).slice(0,3):x.rows;
 return `<section class="sec"><div class="acts"><h2 style="flex:1">${m} 예산</h2>${brief?`<a class="btn lnk sm" href="${href('month',ym+'-01')}">월간에서 모두 보기</a>`:`<button class="btn lnk sm" data-act="bud" data-ym="${ym}">예산 수정</button>`}</div>${brief&&!custom()?'':per}<div><div class="pit" style="border:0;padding-top:0"><b>${x.full?'전체':'예산을 정한 분류 합계'}</b><span class="num"><b>${won(x.sp)}</b> <span class="mu">/ ${won(x.t)}</span></span>${pbar(x.sp,x.t)}<small>${budLeft(x.t,x.sp)}${days&&left>0?` · 남은 ${days}일 동안 하루 ${won(Math.floor(left/days))}원`:''}</small></div>${rows.map(q=>budRow(q,ym)).join('')}</div>${brief?'':'<p class="mu">프로젝트로 쓴 돈은 예산에 넣지 않아요.</p>'}</section>`};
const budMsg=x=>{if(x.sp||x.k!=='out'||!x.c||x.c==='eprj'||!x.d)return'';const b=budSum(pOf(x.d),x.id);if(!b)return'';const q=b.rows.find(r=>r.id===x.c),l=q?q.b-q.sp:b.full?b.t-b.sp:null;if(l==null)return'';const my=Math.max(0,(x.a||0)-(x.so?x.st||0:0)-(x.id?rfOf(x.id):0)),e=l-my;return `${q?esc(cn(x.c)):'한 달 전체'} 예산 ${l<0?'초과 중':won(l)+'원 남음'}${my?` → <b class="${e<0?'out':''}">${e<0?won(-e)+'원 넘어요':won(e)+'원'}</b>`:''}`};
const budDraw=()=>{const e=$('#d-bud');if(e&&DL?.kind==='tx')e.innerHTML=budMsg(DL.x)};
const givLine=(ym,l)=>{const g=gvOf(l),e=sums(l).exp;return g?`<button class="lk" data-act="givl" data-ym="${ym}">이 중 사준 돈 ${won(g)}원 (${Math.round(g/e*100)}%)</button>`:''};
const satWhen=()=>cur===ymEnd(cur.slice(0,7))?cur.slice(0,7):+cur.slice(8)<=3&&cur.slice(0,7)>MON[0]?MON[MON.indexOf(cur.slice(0,7))-1]:'';
let SO='',PB=null;
const subEd=(k,c)=>`<div class="sube">${(c.s||[]).map((q,i)=>`<div class="${q.h?'h':''}"><input id="sn-${esc(q.id)}" data-sn="${esc(q.id)}" data-k="${k}" data-c="${esc(c.id)}" value="${esc(q.n)}" aria-label="소분류 이름"><button class="ic" aria-label="위로" data-act="smove" data-k="${k}" data-c="${esc(c.id)}" data-i="${i}" data-n="-1" ${i?'':'disabled'}>▲</button><button class="ic" aria-label="아래로" data-act="smove" data-k="${k}" data-c="${esc(c.id)}" data-i="${i}" data-n="1" ${i<c.s.length-1?'':'disabled'}>▼</button><button class="ic" data-act="sbdel" data-k="${k}" data-c="${esc(c.id)}" data-i="${i}">${q.h?'다시 쓰기':subUsed(q.id)?'숨기기':'삭제'}</button></div>`).join('')}<form data-sadd="${esc(c.id)}" data-k="${k}"><input id="snew" placeholder="${esc(c.n)}의 새 소분류" aria-label="새 소분류 이름"><button class="btn sm">추가</button></form></div>`;
const subUsed=id=>[...TX,...RC,...FV].some(t=>t.sc===id);
const pjSum=p=>{const l=TX.filter(t=>pjOf(t)===p),it=p.items||[],sp=l.reduce((a,t)=>a+exp0(t),0),b=p.b||it.reduce((a,q)=>a+(q.b||0),0),who=[{id:'',n:'나'},...(p.who||[])].map(w=>{const q=l.filter(t=>(t.by||'')===w.id);return{...w,sp:q.reduce((a,t)=>a+exp0(t),0),inc:q.reduce((a,t)=>a+inc0(t),0)}});return{l,it,b,sp,who,inc:l.reduce((a,t)=>a+inc0(t),0),left:b-sp,by:id=>l.filter(t=>(itOf(t)?.id||'')===id).reduce((a,t)=>a+exp0(t),0)}};
const pbar=(sp,b)=>`<u class="pb"><i class="${b&&sp>b?'ov':''}" style="width:${b?Math.min(100,sp/b*100):0}%"></i></u>`;
const pjWhen=p=>{const f=d=>{const x=D(d);return `${x.getFullYear()}.${x.getMonth()+1}.${x.getDate()}`},n=p.d2&&!p.done?Math.round((D(p.d2)-D(today()))/864e5):null;return[p.d1||p.d2?p.d1&&p.d2?`${f(p.d1)} ~ ${f(p.d2)}`:p.d1?f(p.d1)+' 시작':'목표일 '+f(p.d2):'',n==null?'':n>0?`D-${n}`:n===0?'D-DAY':`${-n}일 지남`].filter(Boolean).join(' · ')};
const pjLeft=x=>x.b?x.left<0?`<span class="out">예산보다 ${won(-x.left)}원 더 썼어요</span>`:`${won(x.left)}원 남음 · ${Math.round(x.sp/x.b*100)}% 사용`:'예산을 아직 정하지 않았어요';
/* 도움말: [제목, 바로 가기, 내용] */
const HELP=[
['기록하기','today','기록하러 가기',[
 '<b>+ 기록</b>을 누르고 수입, 지출, 이동 중에서 골라요. 날짜, 금액, 자산, 분류만 정하면 저장할 수 있고 내용과 태그는 비워도 돼요.',
 '분류는 <b>눌러서 선택</b>을 누르면 펼쳐져요. 없는 분류는 그 자리에서 바로 추가할 수 있어요.',
 '이미 적은 기록은 <b>내용이나 금액</b>을 누르면 고치거나 지울 수 있어요. 분류 이름을 누르면 그 분류만 모아 보여 줘요.',
 '잘못 지웠을 때는 바로 뜨는 <b>되돌리기</b>를 누르세요.']],
['나눠 적기와 사준 것','month-','월간 보기',[
 '한 번에 낸 돈 안에 내가 먹은 것과 사준 것이 섞여 있으면, 지출을 적을 때 분류 밑의 <b>나눠 적기</b>를 누르세요.',
 '결제한 금액은 한 번만 적고, 줄마다 금액과 <b>내 것</b>, <b>사준 것</b>을 골라요. 한 줄에 적으면 나머지는 저절로 채워져요.',
 '줄마다 분류를 다르게 할 수 있어서, 식비와 생활용품이 섞인 마트 영수증에도 쓸 수 있어요. 전부 사준 거라면 나누지 말고 <b>사준 것</b>만 누르세요.',
 '사준 돈도 총지출과 예산에 들어가요. 돌려받을 돈이라면 정산으로 적으세요.']],
['이동','',"",[
 '내 자산끼리 돈을 옮길 때 써요. 출금 자산에서는 빠지고 입금 자산에는 더해져요.',
 '카드값을 낼 때도 이동으로 적어요. 출금은 통장이나 체크카드, 입금은 신용카드예요. 지출로 또 적으면 두 번 쓴 것이 돼요.',
 '이동은 총수입과 총지출에 들어가지 않아요.']],
['대출','assets','자산 보기',[
 '자산에서 <b>대출</b>을 추가하고 남은 원금을 갚을 금액으로 적어요. 가진 돈이 아니라 <b>갚을 돈</b>에 더해져요.',
 '갚을 때는 둘로 나눠 적어요. <b>원금</b>은 통장에서 대출로 이동, <b>이자</b>는 지출이에요. 원금은 총지출에 들어가지 않고 남은 대출만 줄어요.',
 '새로 빌렸다면 대출에서 통장으로 이동해요. 빌린 돈은 총수입에 들어가지 않아요.',
 '매달 같은 날 갚는다면 <b>정기 지출</b>에 원금(이동)과 이자(지출)를 하나씩 등록해 두면 편해요.']],
['보증금','assets','자산 보기',[
 '전세나 월세 보증금처럼 나중에 돌려받을 돈이에요. 이미 냈다면 자산에서 <b>보증금</b>을 추가하고 시작금액에 적어요.',
 '새로 낼 때는 통장에서 보증금으로, 돌려받을 때는 보증금에서 통장으로 <b>이동</b>해요. 총수입과 총지출에는 들어가지 않아요.',
 '수리비처럼 떼인 돈이 있으면 그만큼만 보증금에서 <b>지출</b>로 적어요. 월세와 관리비는 돌려받지 않으니 통장에서 지출로 적어요.',
 '대출로 냈다면 보증금과 <b>대출</b>을 둘 다 등록해야 순자산이 맞아요.']],
['포인트 적립','assets','자산 보기',[
 '지출을 적을 때 <b>포인트 적립</b>을 누르면 쌓인 포인트도 함께 적을 수 있어요. 금액을 직접 적거나 1%, 3%처럼 골라요.',
 '포인트 자산이 없으면 그 자리에서 새로 만들 수 있어요. 네이버페이처럼 충전머니에 쌓이는 포인트는 충전머니를 고르세요.',
 '적립한 포인트는 자산에만 더해지고 총수입에는 넣지 않아요. 나중에 포인트로 내면 그때 지출로 적으세요.']],
['충전머니','assets','자산 보기',[
 '네이버페이, 카카오페이, 쿠팡처럼 충전해서 쓰는 돈이에요. 자산에서 충전머니로 하나씩 만들어 두세요.',
 '지출의 자산으로 충전머니를 고르면 남은 돈을 보고, 모자라면 <b>충전도 함께 적기</b>가 저절로 켜져요. 금액은 1만 원 단위로 채워지고 바꿀 수 있어요.',
 '예를 들어 2만 원을 충전해 1만 5천 원을 쓰면, 통장에서 2만 원이 빠지고 충전머니에 5천 원이 남아요. 총지출에는 1만 5천 원만 들어가요.',
 '충전만 했다면 이동으로 적으세요.']],
['환불','list','내역 보기',[
 '환불받은 지출을 열고 아래의 <b>환불</b>을 누르세요. 일부만 환불받았다면 금액을 고치면 돼요.',
 '환불한 만큼 원래 지출이 줄고, 돌려받은 자산의 잔액이 늘어요. 총수입에는 들어가지 않아요.']],
['정산','settle','정산 보기',[
 '여럿이 쓴 돈을 먼저 냈다면, 지출을 적을 때 <b>돌려받을 돈이 있어요</b>를 켜고 금액을 적어요.',
 '예를 들어 4만 원을 내고 3만 원을 받을 거라면 총지출에는 내 몫 1만 원만 들어가요.',
 '돈을 받으면 정산 화면에서 <b>받은 돈 입력</b>을 눌러요. 받을 돈과 받은 돈이 다르면 빨갛게 표시돼요.',
 '끝내 덜 받았다면 <b>받은 만큼으로 맞추기</b>를 누르세요. 모자란 금액이 내 지출로 바뀌어요.']],
['정기 지출','recur','정기 지출 보기',[
 '매달 나가는 돈을 한 번 등록해 두면, 그날부터 오늘 화면 맨 위에 떠요. <b>입력</b>을 눌러야 기록돼요.',
 '주말이나 공휴일이면 앞뒤 평일로 옮길 수 있어요. 날짜와 금액은 그 달만 따로 바꿀 수 있어요.',
 '이번 달에 안 나가면 <b>건너뛰기</b>를 눌러요. 월급이나 매달 적금에 넣는 돈도 등록할 수 있어요.']],
['자주 쓰는 지출','today','오늘 화면으로',[
 '커피나 교통비처럼 자주 적는 지출을 등록해 두면, 눌러서 내용과 금액을 한 번에 채울 수 있어요.',
 '금액이 매번 다르면 금액을 비워 두고 등록하세요.']],
['월 예산','month-','월간 보기',[
 '월간 화면의 <b>예산 정하기</b>에서 전체나 분류별로 정해요. 적고 싶은 분류에만 적으면 돼요.',
 '남은 예산은 오늘과 월간 화면에 보이고, 지출을 적을 때도 분류 밑에 나와요.',
 '한 번 정하면 다음 달에도 이어져요. 도중에 바꿔도 지난달까지의 예산은 그대로예요. 프로젝트로 쓴 돈은 넣지 않아요.',
 '월급날부터 시작하고 싶으면 예산의 <b>기간 바꾸기</b>를 눌러요. 25일로 고르면 12월 25일부터 1월 24일까지를 한 달 예산으로 계산해요. 월간과 통계는 달력의 달 그대로예요.']],
['분류와 소분류','setup','설정으로',[
 '설정에서 분류를 추가하고, 이름을 바꾸고, 끌어서 순서를 바꿀 수 있어요.',
 '분류 옆의 <b>소분류</b>를 눌러 식비 아래에 외식, 배달을 두는 식으로 나눠요. 소분류는 고르지 않아도 저장돼요.',
 '이미 쓴 분류는 기록을 지키기 위해 삭제 대신 숨기기로 나와요.']],
['프로젝트','proj','프로젝트 보기',[
 '결혼 준비나 여행처럼 목적이 있는 돈을 모아요. 총예산을 정하고, 예식장, 스드메처럼 항목별로 나눌 수도 있어요.',
 '기록할 때 분류에서 <b>프로젝트</b>를 고르고 프로젝트 이름을 누르면 쌓여요.',
 '배우자나 부모님 계좌에서 나간 돈은 <b>누가 냈나요</b>에서 사람을 골라요. 프로젝트 합계에는 들어가고, 내 총지출과 자산에는 들어가지 않아요.',
 '내가 낸 돈은 그 달의 총수입과 총지출에 들어가요.']],
['만족도와 후회비용','stats-','통계 보기',[
 '지출마다 😊 좋아요, 😐 보통, 😥 후회를 고를 수 있어요. 나중에 골라도 돼요.',
 '후회로 고른 지출의 합계가 <b>후회비용</b>이에요. 말일과 다음 달 1~3일에는 오늘 화면에도 떠요.',
 '월간이나 통계에서 <b>만족도 고르기</b>를 누르면 그 달 지출을 한꺼번에 고를 수 있어요.']],
['월간·주간·일간·통계','month-','월간 보기',[
 '메뉴를 누르면 바로 밑에서 월, 주, 일을 고를 수 있어요. 같은 메뉴를 한 번 더 누르면 그 줄이 숨어요.',
 '월간에서 날짜를 누르면 일간으로, 왼쪽의 1주, 2주를 누르면 주간으로 가요.',
 '통계에서는 열두 달의 수입과 지출을 견주어 볼 수 있어요.']],
['검색과 필터','list','내역 보기',[
 '돋보기를 누르고 내용, 태그, 분류, 자산, 금액으로 찾아요.',
 '자산, 분류, 소분류, 만족도, 기간을 골라 원하는 기록만 볼 수 있어요. 여러 조건을 함께 골라도 돼요. 식비 같은 대분류를 고르면 그 아래에 소분류가 나와요.']],
['자산과 시작점','assets','자산 보기',[
 '잔액은 시작금액에 그 뒤의 기록을 더하고 빼서 계산해요. 신용카드와 대출은 갚을 금액을 적어요.',
 '오래 쉬었다가 다시 쓸 때는 <b>새 시작점으로 재설정</b>을 눌러 그날의 실제 금액을 적으세요. 이전 기록과 그때의 잔액은 바뀌지 않아요.',
 '자산 화면의 <b>순서 바꾸기</b>에서 현금, 체크카드 같은 종류와 그 안의 자산 순서를 정해요. 기록할 때 고르는 목록도 같은 순서로 나와요.',
 '더는 안 쓰는 자산은 수정에서 숨길 수 있어요.']],
['엑셀과 PDF로 저장','export','내보내기',[
 '달이나 기간을 골라 저장해요. 내역 화면에서는 검색하거나 필터를 건 결과만 저장할 수 있어요.',
 '엑셀의 요약 시트는 내역 시트를 고치면 다시 계산돼요.']],
['백업과 복원','export','내보내기',[
 '내보내기 화면 아래의 <b>백업 파일 저장</b>을 누르면 가계부 전체가 파일 하나로 저장돼요. 한 달에 한 번쯤 해 두면 좋아요.',
 '문제가 생기면 <b>백업에서 복원</b>으로 그 파일을 고르세요. 가계부가 백업한 때로 바뀌고, 그 뒤에 적은 기록은 사라져요.']],
['저장과 화면','setup','설정으로',[
 BETA?'저장을 누른 기록은 지금 쓰는 브라우저에만 보관돼요. 다른 기기나 브라우저에서는 보이지 않아요.':'저장을 누른 기록은 <b>가계부 암호</b>로 잠근 뒤 내 계정에 보관돼요. 다른 기기에서도 같은 계정과 가계부 암호로 열면 이어 쓸 수 있어요.',
 '가계부 암호와 복구 코드를 둘 다 잃어버리면 만든 사람도 기록을 되살릴 수 없어요. 설정의 <b>계정과 가계부 암호</b>에서 바꿀 수 있어요.',
 '설정에서 색, 밝기, 글씨체를 바꿀 수 있어요. 글씨체는 페이퍼로지, 프리텐다드, 프리젠테이션, 이롭게 바탕체 중에 고르고, PDF도 고른 글씨체로 저장돼요. 지금은 2027년 1월부터 12월까지 쓸 수 있어요.']]];
/* 백업: 저장소의 모든 문서를 그대로 담는다 */
let RSOLD=null,RSMSG='',RS=null;
const dump=()=>Object.fromEntries(NAMES.map(n=>[n,Object.fromEntries([...COL[n]].filter(([id])=>!(n==='conf'&&id==='bk')))]));
const count=d=>({tx:MON.reduce((a,m)=>a+Object.keys(d['tx-'+m]||{}).length,0),as:Object.keys(d.assets||{}).length,pj:Object.keys(d.proj||{}).length});
/* 파일은 믿지 않고, 아는 모양만 받는다 */
function readBackup(txt){let j;try{j=JSON.parse(txt)}catch{throw'파일을 읽을 수 없어요. 백업 파일이 맞는지 확인해 주세요.'}if(j?.app!=='branch-ledger'||!j.data||typeof j.data!=='object')throw'브랜치 가계부의 백업 파일이 아니에요.';
 const o={},obj=v=>v&&typeof v==='object'&&!Array.isArray(v),nn=v=>typeof v==='number'&&isFinite(v),dd=v=>/^\d{4}-\d\d-\d\d$/.test(v);let bad=0;
 for(const n of NAMES){o[n]={};for(const[id,v]of Object.entries(j.data[n]||{})){let ok=/^[\w.~:@+-]{1,150}$/.test(id)&&id!=='.'&&id!=='..'&&obj(v);
  if(ok&&n.startsWith('tx-'))ok=['in','out','tr'].includes(v.k)&&dd(v.d)&&v.d.slice(0,7)===n.slice(3)&&nn(v.a)&&v.a>=0&&typeof v.s==='string'&&(v.st==null||nn(v.st))&&(v.by==null||typeof v.by==='string')&&(v.gp==null||/^[\w.~:@+-]{1,120}$/.test(v.gp))&&(v.g==null||Array.isArray(v.g)&&v.g.every(g=>typeof g==='string'));
  if(ok&&n==='assets')ok=TYPES.includes(v.t)&&typeof v.n==='string';if(ok&&n==='starts')ok=dd(v.d)&&(v.o==null||obj(v.o)&&Object.values(v.o).every(nn));
  if(ok&&n==='recur')ok=['in','out','tr'].includes(v.k)&&v.day>=1&&v.day<=31&&nn(v.a)&&Object.values(v.mv||{}).every(dd);if(ok&&n==='fav')ok=typeof v.n==='string'&&typeof v.c==='string'&&nn(v.a||0);
  if(ok&&n==='proj')ok=typeof v.n==='string'&&Array.isArray(v.items||[])&&(v.items||[]).every(q=>obj(q)&&nn(q.b||0))&&(v.who==null||Array.isArray(v.who)&&v.who.every(w=>obj(w)&&typeof w.id==='string'&&typeof w.n==='string'));
  if(ok&&n==='conf'&&id==='period')ok=v.s>=1&&v.s<=31&&['s','e'].includes(v.n);if(ok&&n==='conf'&&id==='cats')ok=[v.income,v.expense].every(l=>Array.isArray(l)&&l.every(c=>obj(c)&&typeof c.id==='string'&&typeof c.n==='string'&&(c.s==null||Array.isArray(c.s)&&c.s.every(obj))));if(ok&&n==='conf'&&id==='bud')ok=Array.isArray(v.v)&&v.v.every(q=>obj(q)&&LABS.includes(q.m)&&nn(q.t||0)&&(q.c==null||obj(q.c)&&Object.values(q.c).every(nn)));
  if(ok)o[n][id]=v;else bad++}}
 if(!Object.keys(o.starts).length||!Object.keys(o.assets).length)throw'백업 파일에 자산이나 시작점이 없어서 복원할 수 없어요.';return{data:o,at:String(j.at||'').slice(0,10),bad}}
const same=(a,b)=>{const f=v=>v&&typeof v==='object'?Array.isArray(v)?v.map(f):Object.fromEntries(Object.keys(v).sort().map(k=>[k,f(v[k])])):v;return JSON.stringify(f(a))===JSON.stringify(f(b))};
async function restore(data){const job=[];for(const n of NAMES)for(const[id,v]of Object.entries(data[n]||{}))if(!COL[n].has(id)||!same(COL[n].get(id),v))job.push([n,id,v]);
 for(const n of NAMES)for(const id of COL[n].keys())if(!(id in(data[n]||{}))&&!(n==='conf'&&id==='bk'))job.push([n,id]);
 const say=t=>{RSMSG=t;const e=$('#rs-p');if(e)e.textContent=t};let i=0,done=0;
 const one=async([n,id,v],k=0)=>{try{await(v?put(n,id,v):del(n,id))}catch(e){if(e?.code!=='resource_exhausted'||k>6)throw e;await wait(1500*(k+1));return one([n,id,v],k+1)}};
 const lane=async()=>{while(i<job.length){const q=job[i++];await one(q);done++;if(done%10===0)say(`복원하는 중… ${done} / ${job.length}`)}};
 say(`복원하는 중… 0 / ${job.length}`);try{/* 쓰기를 모두 마친 뒤에 지운다 */const del0=job.findIndex(q=>!q[2]),cut=del0<0?job.length:del0,all=job.slice();for(const part of[all.slice(0,cut),all.slice(cut)]){job.length=0;job.push(...part);i=0;await Promise.all([lane(),lane(),lane()])}say('');return true}catch(e){say('복원이 중간에 멈췄어요. 연결을 확인하고 같은 파일로 다시 복원하면 이어서 끝낼 수 있어요.');toast('복원을 끝내지 못했어요.');return false}}
/* 베타를 둘러볼 때 쓰는 예시 */
const SAMPLE=()=>{const d=Object.fromEntries(NAMES.map(n=>[n,{}])),Y=YEAR+'-';let c=0;d.starts.s1={d:MIN,m:'',o:{a1:80000,a2:1500000,a3:-120000,a4:3000000}};
 [['a1','현금','지갑'],['a2','체크카드','생활비 통장'],['a3','신용카드','신용카드'],['a4','저축','적금'],['a5','충전머니','페이']].forEach(([i,t,n],k)=>d.assets[i]={t,n,m:'',ord:k});
 const E=clean(DEFCAT);E.v=3;E.expense[0].s=[{id:'x1',n:'외식'},{id:'x2',n:'배달'}];d.conf.cats=E;d.conf.bud={v:[{m:MON[0],t:0,c:{e1:300000,e2:50000}}]};
 const T=(dd,o)=>{const{id='x'+(++c),...q}=o;d['tx-'+Y+dd.slice(0,2)][id]={k:'out',d:Y+dd,s:'a2',g:[],u:++c,u0:c,...q}};
 T('01-01',{a:6500,c:'e2',n:'새해 첫 커피',f:'g'});T('01-01',{id:'q1',a:48000,c:'e1',sc:'x1',s:'a3',n:'친구들과 저녁',st:36000,g:['모임'],f:'g'});T('01-02',{k:'in',a:24000,c:'settle',n:'저녁 정산',sl:'q1'});
 T('01-04',{id:'g1',gp:'g1',a:6000,c:'e2',n:'내 커피'});T('01-04',{id:'g2',gp:'g1',a:12000,c:'e2',n:'친구들 커피',gv:1});T('01-05',{a:23000,c:'e1',sc:'x2',s:'a3',n:'야식 배달',f:'b'});
 T('01-06',{id:'h1-c',k:'tr',a:20000,s:'a2',t:'a5',cx:'h1'});T('01-06',{id:'h1',a:15000,s:'a5',c:'e5',n:'편의점'});T('01-08',{a:59000,c:'e6',s:'a3',n:'세일 티셔츠',f:'b'});T('01-10',{k:'tr',a:300000,t:'a4'});T('01-12',{a:300000,c:'eprj',sc:'e~p1',pi:'i1',n:'항공권',f:'g'});T('01-13',{a:200000,c:'eprj',sc:'e~p1',pi:'i2',by:'w1',s:'',n:'숙소 예약금'});T('01-15',{a:62000,c:'e5',n:'장보기',f:'m'});T('01-25',{k:'in',a:2300000,c:'i1',n:'월급'});
 d.proj.p1={n:'제주 여행',b:800000,items:[{id:'i1',n:'항공권',b:350000},{id:'i2',n:'숙소',b:300000}],who:[{id:'w1',n:'부모님'}],d1:'',d2:Y+'03-20',m:'',ord:1};d.recur.r1={k:'out',n:'통신비',day:1,a:45000,c:'e8',s:'a2',g:[]};d.recur.r2={k:'out',n:'보험료',day:20,a:70000,c:'e10',s:'a2',g:[]};
 d.fav.f1={n:'커피',a:4500,c:'e2',s:'a2',g:[],ord:1};d.fav.f2={n:'버스',a:1500,c:'e3',s:'a2',g:[],ord:2};return d};
const betaNote=()=>`<div class="al" style="display:block"><b>베타 버전이에요</b><ul style="margin:6px 0 0;padding-left:18px"><li>적은 기록은 <b>지금 쓰는 브라우저에만</b> 저장돼요. 만든 사람도 볼 수 없고, 다른 기기와 이어지지 않아요.</li><li>베타는 나중에 닫혀요. 그때 적은 기록도 볼 수 없게 되니 <b>둘러보는 용도</b>로 써 주세요.</li>${/KAKAOTALK|Instagram/i.test(navigator.userAgent)?'<li>카톡이나 인스타그램 안에서 열면 기록이 남지 않을 수 있어요. 메뉴에서 <b>다른 브라우저로 열기</b>를 눌러 주세요.</li>':''}</ul></div>`;
const VIEWS={
help(){const go=v=>v.endsWith('-')?href(v.slice(0,-1)):'#'+v;return `<div class="head"><h1>도움말</h1></div>
 <section class="sec" style="margin-top:0"><h2>이것만 알면 바로 쓸 수 있어요</h2><ol class="h3s"><li><b>자산을 확인해요</b><span>현금, 카드, 저축에 지금 있는 금액이 맞는지 봐요.</span><a class="btn g sm" href="#assets">자산 보기</a></li><li><b>쓸 때마다 적어요</b><span>+ 기록을 누르고 금액, 분류, 자산을 골라요.</span><button class="btn g sm" data-act="new">+ 기록하기</button></li><li><b>월말에 돌아봐요</b><span>어디에 썼는지, 후회한 돈은 얼마인지 봐요.</span><a class="btn g sm" href="${href('month')}">월간 보기</a></li></ol></section>
 <section class="sec"><h2>총수입과 총지출에 들어가는 돈</h2><div class="hin"><div class="ti"><b>들어가요</b><span>월급, 부수입 같은 수입</span><span>내가 쓴 지출 (정산할 돈은 뺀 내 몫)</span><span>프로젝트의 수입과 지출</span></div><div><b>들어가지 않아요</b><span>시작금액</span><span>이동</span><span>정산으로 내고 받은 돈</span><span>환불받은 돈 (그만큼 지출이 줄어요)</span></div></div><p class="mu">들어가지 않는 돈도 자산의 잔액에는 모두 반영돼요.</p></section>
 <section class="sec"><h2>기능별 설명</h2><div class="hl">${HELP.map(([t,v,l,b])=>`<details><summary>${t}</summary><ul>${b.map(x=>`<li>${x}</li>`).join('')}</ul>${v?`<a class="btn g sm" href="${go(v)}">${l}</a>`:''}</details>`).join('')}</div></section>`},
proj(){const p=PM[PO];if(p){const x=pjSum(p),no=x.by('');if(PB&&!x.who.some(w=>w.id===PB))PB=null;const l=(PB==null?x.l:x.l.filter(t=>(t.by||'')===PB)).slice().reverse();
  return `<div class="head"><button class="btn g sm" data-act="popen" data-id="">← 모두 보기</button><h1>${esc(p.n)}</h1>${p.done?'<span class="hol" style="background:var(--grid);color:var(--mute)">완료</span>':''}<span class="sp"></span><div class="acts"><button class="btn g sm" data-act="pedit" data-id="${esc(p.id)}">예산·정보 수정</button><button class="btn g sm" data-act="pdone" data-id="${esc(p.id)}">${p.done?'다시 진행':'완료하기'}</button></div></div>
  ${pjWhen(p)||p.m?`<p class="mu" style="margin:-8px 0 14px">${[esc(pjWhen(p)),esc(p.m||'')].filter(Boolean).join(' · ')}</p>`:''}
  <div class="sum">${tile('','예산',x.b?won(x.b):null)}${tile('to','쓴 돈',won(x.sp))}${tile(x.b&&x.left<0?'to':'ta',x.b&&x.left<0?'예산 초과':'남은 예산',x.b?won(Math.abs(x.left)):null)}${tile('ti','들어온 돈',won(x.inc))}</div>${x.b?pbar(x.sp,x.b):''}<p class="mu" style="margin-top:6px">${pjLeft(x)}</p>
  <section class="sec"><div class="acts"><h2 style="flex:1">예산 항목</h2><button class="btn lnk sm" data-act="pedit" data-id="${esc(p.id)}">항목 편집</button></div>${x.it.length?`<div>${x.it.map(q=>{const v=x.by(q.id),d=(q.b||0)-v;return `<div class="pit"><b>${esc(q.n)}</b><span class="num">${won(v)}${q.b?` <span class="mu">/ ${won(q.b)}</span>`:''}</span>${q.b?pbar(v,q.b):''}${q.b?`<small class="${d<0?'out':''}">${d<0?won(-d)+'원 초과':won(d)+'원 남음'}</small>`:''}</div>`}).join('')}${no?`<div class="pit"><b class="mu">항목을 고르지 않은 지출</b><span class="num">${won(no)}</span></div>`:''}</div>`:'<p class="empty">예식장, 드레스처럼 항목별로 예산을 나누면 어디에 얼마 남았는지 볼 수 있어요.</p>'}</section>
  <section class="sec"><div class="acts"><h2 style="flex:1">누가 얼마 냈나</h2><button class="btn lnk sm" data-act="pedit" data-id="${esc(p.id)}">사람 편집</button></div>${x.who.length>1?`<div>${x.who.map(w=>`<button class="pit bd" data-act="pby" data-v="${esc(w.id)}" aria-pressed="${PB===w.id}" ${PB===w.id?'style="background:var(--tint)"':''}><b>${esc(w.n)}</b><span class="num">${won(w.sp)}원 <span class="mu">${x.sp?Math.round(w.sp/x.sp*100):0}%</span></span>${pbar(w.sp,x.sp)}${w.inc?`<small>들어온 돈 ${won(w.inc)}원</small>`:''}</button>`).join('')}</div><p class="mu">위의 쓴 돈은 모두 합한 금액이에요. 총수입·총지출과 자산에는 내 돈만 들어가요.</p>`:'<p class="empty">배우자나 부모님처럼 다른 사람 계좌에서 나간 돈도 함께 모을 수 있어요. 사람을 추가하면 기록할 때 누가 냈는지 고를 수 있어요.</p>'}</section>
  <section class="sec"><div class="acts"><h2 style="flex:1">${PB!=null?esc(x.who.find(w=>w.id===PB)?.n||'')+' ':'모아 둔 '}기록 ${l.length}건</h2>${PB!=null?'<button class="btn lnk sm" data-act="pby" data-v="*">모두 보기</button>':''}${x.l.length?`<button class="btn lnk sm" data-act="plist" data-id="${esc(p.id)}">내역에서 보기·저장</button>`:''}</div><div class="adds"><button class="btn bo" data-act="pnewtx" data-k="out" data-id="${esc(p.id)}">+ 지출</button><button class="btn bi" data-act="pnewtx" data-k="in" data-id="${esc(p.id)}">+ 수입</button></div><div>${l.map((t,i)=>(i&&l[i-1].d===t.d?'':`<div class="dgrp"><a class="${dcls(t.d)}" href="${href('day',t.d)}">${kd(t.d)}</a></div>`)+txRow(t)).join('')||'<p class="empty">아직 모인 기록이 없어요.</p>'}</div></section>`}
 const card=p=>{const x=pjSum(p);return `<button class="pcard" data-act="popen" data-id="${esc(p.id)}"><span class="acts"><b style="flex:1">📁 ${esc(p.n)}</b><span class="mu">${esc(pjWhen(p))}</span></span><span class="num"><b class="big">${won(x.sp)}원</b>${x.b?` <span class="mu">/ 예산 ${won(x.b)}원</span>`:''}</span>${x.b?pbar(x.sp,x.b):''}<small>${pjLeft(x)}${x.inc?` · 들어온 돈 ${won(x.inc)}원`:''}</small>${x.who.length>1?`<small>${x.who.filter(w=>w.sp).map(w=>`${esc(w.n)} ${won(w.sp)}원`).join(' · ')}</small>`:''}</button>`},on=PJ.filter(p=>!p.done),dn=PJ.filter(p=>p.done);
 return `<div class="head"><h1>프로젝트</h1><span class="sp"></span><button class="btn sm" data-act="pnew">+ 새 프로젝트</button></div>${on.length?`<div class="pgrid">${on.map(card).join('')}</div>`:`<div class="al"><span>결혼 준비나 여행처럼 목적이 있는 돈을 한곳에 모아요. 예산을 세워 두고, 기록할 때 분류에서 <b>프로젝트</b>를 고르면 여기에 쌓여요.</span><button class="btn sm" data-act="pnew">첫 프로젝트 만들기</button></div>`}${dn.length?`<section style="margin-top:26px"><h2 style="margin-bottom:12px">완료한 프로젝트</h2><div class="pgrid" style="opacity:.75">${dn.map(card).join('')}</div></section>`:''}`},
month(){const ym=cur.slice(0,7),a=ym+'-01',z=ymEnd(ym),l=between(a,z),rt=recTodo(a,z),s=sums(l),t0=today();let c='',d=weekStart(a),w=0;
 while(d<=z){c+=`<a class="wk" href="${href('week',d<MIN?MIN:d)}" aria-label="${++w}주 주간 보기">${w}주</a>`;
  for(let i=0;i<7;i++,d=add(d,1)){const x=d.slice(0,7)!==ym,q=x?[]:l.filter(t=>t.d===d),r=sums(q),h=hol(d),mv=q.filter(t=>t.k==='tr').length,out=d<MIN||d>MAX;
   c+=`<${out?'span':'a'} class="c ${x?'x':''} ${d===t0?'td':''} ${q.some(isBad)?'wn':''}" ${out?'':`href="${href('day',d)}"`} aria-label="${kd(d)}${h?' '+h:''}"><span class="dn ${dcls(d)}"><b>${D(d).getDate()}</b>${h?`<small>${h}</small>`:''}</span>${r.inc?`<span class="in num"><span class="fl">+${won(r.inc)}</span><span class="sh">+${sh(r.inc)}</span></span>`:''}${r.exp?`<span class="out num"><span class="fl">−${won(r.exp)}</span><span class="sh">−${sh(r.exp)}</span></span>`:''}${!x&&rt.some(r=>r.date===d)?`<span class="tr">정기 ${rt.filter(r=>r.date===d).length}</span>`:''}${mv?`<span class="tr">이동 ${mv}</span>`:''}${r.so||r.si?`<span class="tr">정산</span>`:''}${r.rf?`<span class="tr">환불</span>`:''}</${out?'span':'a'}>`}}
 const e=byCat(l),n=byInc(l);
 return `<div class="head">${ttl(`${YEAR}년 ${+ym.slice(5)}월`)}<span class="sp"></span>${nav('month',add(a,-1).slice(0,7)+'-01',add(z,1))}</div>${sumBox(s)}${alerts(ym)}
 <div class="cal"><span class="wd"></span>${[...WD].map((x,i)=>`<span class="wd ${i===0?'rd':i===6?'st':''}">${x}</span>`).join('')}${c}</div>
 <div class="two"><section class="sec"><div class="acts"><h2 style="flex:1">어디에 썼나</h2>${givLine(ym,l)}</div><div>${e.length?bars(e,'out',l):'<p class="empty">이 달의 지출을 기록하면 분류별로 보여 드려요.</p>'}</div></section><section class="sec"><h2>어디서 들어왔나</h2><div>${n.length?bars(n,'in',l):'<p class="empty">이 달의 수입을 기록하면 분류별로 보여 드려요.</p>'}</div></section></div>${ym===MON[0]&&PER[LABS[0]]?budBox(LABS[0]):''}${PER[ym]?budBox(ym):''}${ym===MON[11]?BM.filter(m=>m>ym).map(m=>budBox(m)).join(''):''}${satBox(ym)}`},
week(){const a=weekStart(cur),z=add(a,6),l=between(a,z),ds=[...Array(7)].map((_,i)=>add(a,i));
 return `<div class="head">${ttl(`${D(a).getMonth()+1}.${D(a).getDate()} – ${D(z).getMonth()+1}.${D(z).getDate()}`)}<a class="btn g sm" href="${href('month')}">${+cur.slice(5,7)}월 보기</a><span class="sp"></span>${nav('week',add(a,-7),add(a,7))}</div>${sumBox(sums(l))}
 <div class="card" style="margin-top:18px">${ds.map(d=>{const q=l.filter(t=>t.d===d),r=sums(q),o=d<MIN||d>MAX;return `<div class="day ${o?'x':''} ${d===today()?'td':''}"><div><a class="dh ${dcls(d)}" ${o?'':`href="${href('day',d)}"`}><b>${D(d).getDate()}</b>${WD[wd(d)]}<small>${hol(d)}</small></a>${r.inc?`<div class="in num">+${won(r.inc)}</div>`:''}${r.exp?`<div class="out num">−${won(r.exp)}</div>`:''}</div><div>${q.map(t=>txRow(t)).join('')}${o?'':`<button class="lk" data-act="new" data-d="${d}">+ 기록</button>`}</div></div>`}).join('')}</div>`},
today(){const t0=today(),ym=cur.slice(0,7),q=between(cur,cur),d=sums(q),is=cur===t0,due=recDue();
 return `<div class="head"><h1>${is?'오늘, ':''}${kd(cur)}</h1>${hol(cur)?`<span class="hol">${hol(cur)}</span>`:''}</div>
 ${t0<MIN?`<div class="al"><span>아직 ${YEAR}년이 되기 전이라 1월 1일을 먼저 보여 드려요. ${YEAR}년부터는 그날그날의 오늘이 열려요.</span></div>`:''}${due.length?`<section class="due"><div class="acts"><h2 style="flex:1">${is?'오늘':'이날'} 챙길 정기 항목 ${due.length}개</h2>${due.length>1?'<button class="btn r sm" data-act="rdue">모두 입력</button>':''}</div>${due.map(r=>recRow(r,cur)).join('')}</section>`:''}${alerts(ym,true)}
 <section class="sec key" style="margin-top:0"><div class="acts"><h2 style="flex:1">오늘 쓰고 받은 돈</h2><span>수입 <b class="in num">${won(d.inc)}원</b> · 지출 <b class="out num">${won(d.exp)}원</b></span></div><div>${q.length?q.map(t=>txRow(t)).join(''):none(is?'오늘':'이날')}</div>${addBtns}</section>${budBox(pOf(cur),true)}${satWhen()?satBox(satWhen()):''}
 <section class="sec"><div class="acts"><h2 style="flex:1">자주 쓰는 지출</h2>${FV.length?'<button class="btn lnk sm" data-act="favs">편집</button><button class="btn lnk sm" data-act="fnew">+ 추가</button>':''}</div>${FV.length?`<div class="favs">${FV.map(f=>favChip(f,'fuse')).join('')}</div>`:'<div class="al" style="margin:0"><span>커피나 교통비처럼 자주 적는 지출을 등록해 두면, 눌러서 바로 채울 수 있어요.</span><button class="btn sm" data-act="favs">+ 추가</button></div>'}</section>`},
day(){const q=between(cur,cur),a=weekStart(cur),rt=recTodo(cur,cur);
 return `<div class="head">${ttl(kd(cur))}${hol(cur)?`<span class="hol">${hol(cur)}</span>`:''}<span class="sp"></span>${nav('day',add(cur,-1),add(cur,1))}</div>
 <div class="wks">${[...Array(7)].map((_,i)=>{const d=add(a,i),x=sums(between(d,d)),o=!okd(d);return `<${o?'span':'a'} class="${d===cur?'on':''} ${o?'x':''}" ${o?'':`href="${href('day',d)}"`} ${d===cur?'aria-current="date"':''} aria-label="${kd(d)}"><small class="${dcls(d)}">${WD[i]}</small><b class="${dcls(d)}">${D(d).getDate()}</b><i class="num">${x.exp?'−'+sh(x.exp):x.inc?'+'+sh(x.inc):''}</i></${o?'span':'a'}>`}).join('')}</div>
 ${sumBox(sums(q))}
 <div class="acts" style="margin:14px 0"><a class="btn g sm" href="${href('week')}">이 주 보기</a><a class="btn g sm" href="${href('month')}">${+cur.slice(5,7)}월 보기</a></div>
 <section class="sec key" style="margin-top:0"><div>${q.length?q.map(t=>txRow(t)).join(''):none('이날')}</div>${addBtns}</section>${rt.length?`<section class="sec" style="gap:4px"><h2>이날 예정된 정기 항목</h2><div>${rt.map(r=>recRow(r)).join('')}</div></section>`:''}`},
list(){const n=F.as.length+F.cs.length+(F.k?1:0)+(F.f?1:0)+(F.gv?1:0)+(F.from!==MIN||F.to!==MAX?1:0);
 return `<div class="head"><h1>내역</h1><span class="sp"></span><div class="acts"><button class="btn g sm" data-act="xl" data-f="1">결과 엑셀로</button><button class="btn g sm" data-act="pdf" data-f="1">결과 PDF로</button></div></div>
 <div class="card" style="display:grid;gap:12px"><input id="q" type="search" placeholder="내용, 태그, 분류, 자산, 금액으로 검색" value="${esc(F.q)}" aria-label="전체 검색">
 <div class="chips">${[['','전체'],['in','수입'],['out','지출'],['tr','이동']].map(([k,t])=>`<button class="chip ${F.k===k?'on':''}" data-act="fk" data-k="${k}">${t}</button>`).join('')}</div><div class="chips"><button class="chip ${F.gv?'on':''}" data-act="fgv">사준 것</button>${Object.entries(SAT).map(([k,[e,n]])=>`<button class="chip ${F.f===k?'on':''}" data-act="ff" data-v="${k}">${e} ${n}</button>`).join('')}</div><div class="chips"><button class="chip" data-act="fsort">${F.desc?'최신순':'오래된순'}</button>${n||F.q?'<button class="chip" data-act="fclear">조건 지우기</button>':''}</div>
 <details class="flt" id="fa" ${F.oa||F.as.length?'open':''}><summary>자산${F.as.length?': '+esc(F.as.map(an).join(', ')):''}</summary><div class="chips">${A.map(a=>`<button class="chip ${F.as.includes(a.id)?'on':''}" data-act="fas" data-v="${esc(a.id)}">${esc(a.n)}</button>`).join('')}</div></details>
 <details class="flt" id="fc" ${F.oc||F.cs.length?'open':''}><summary>분류${F.cs.length?': '+esc(F.cs.map(c=>cn(c)+(F.ss.some(q=>SM[q]?.p===c)?' › '+F.ss.filter(q=>SM[q]?.p===c).map(q=>SM[q].n).join('·'):'')).join(', ')):''}</summary><div style="display:grid;gap:10px"><div class="f">수입</div><div class="chips">${CAT.income.map(fchip).join('')}</div><div class="f">지출</div><div class="chips">${CAT.expense.map(fchip).join('')}</div>${F.cs.filter(c=>CM[c]?.s?.length).map(c=>`<div class="f">${esc(cn(c))} 소분류</div><div class="chips">${CM[c].s.map(q=>`<button class="chip ${F.ss.includes(q.id)?'on':''}" data-act="fss" data-v="${esc(q.id)}">${esc(q.n)}</button>`).join('')}</div>`).join('')}</div></details>
 <div class="fg"><label class="f">시작일<input type="date" id="ff" min="${MIN}" max="${MAX}" value="${F.from}"></label><label class="f">종료일<input type="date" id="ft" min="${MIN}" max="${MAX}" value="${F.to}"></label></div></div><div id="res" class="card" style="margin-top:18px"></div>`},
assets(){const d=asof||(today()>=MIN&&today()<=MAX?today():MAX),b=balances(d),s=startAt(d),vis=A.filter(a=>!a.h),hid=A.filter(a=>a.h);let plus=0,minus=0;for(const v of Object.values(b||{}))v<0?minus+=v:plus+=v;
 const row=a=>{const v=b?b[a.id]:null;return `<div class="ar"><span class="nm"><b>${esc(a.n)}</b><small>${s?`시작금액 ${won((s.o||{})[a.id]||0)}원`:''}${a.m?' · '+esc(a.m):''}</small></span><span class="v num ${v<0?'out':''}">${v==null?'–':won(v)}</span><span class="acts"><button class="ic" data-act="alist" data-id="${esc(a.id)}">내역</button><button class="ic" data-act="aedit" data-id="${esc(a.id)}">수정</button></span></div>`};
 return `<div class="head"><h1>자산</h1><span class="sp"></span><button class="btn sm" data-act="anew">+ 자산 추가</button>${vis.length>1?'<button class="btn g sm" data-act="aord">순서 바꾸기</button>':''}<button class="btn g sm" data-act="reset">새 시작점으로 재설정</button></div>
 <div class="sum t3">${tile('ta','순자산',b?won(plus+minus):null)}${tile('ti','가진 돈',won(plus))}${tile('to','갚을 돈',won(-minus))}</div>
 <div class="acts" style="margin:12px 0"><label class="f" style="display:flex;align-items:center;gap:8px"><span class="mu" style="white-space:nowrap">기준일</span><input type="date" id="asof" min="${MIN}" max="${MAX}" value="${d}"></label><button class="btn g sm" data-act="asof" data-d="${ymEnd(cur.slice(0,7))}">${+cur.slice(5,7)}월 말</button><button class="btn g sm" data-act="asof" data-d="${MAX}">기록 전체</button></div>
 ${b?'':`<div class="al"><span>이 날짜는 첫 시작점(${kd(ST[0].d)})보다 앞이라 잔액이 없어요.</span></div>`}
 <div class="two as">${TY.map(t=>{const g=vis.filter(a=>a.t===t);return g.length?`<section class="sec" style="gap:4px"><h2>${t}</h2><div>${g.map(row).join('')}</div></section>`:''}).join('')}</div>
 ${hid.length?`<section class="sec" style="gap:4px"><h2>숨긴 자산</h2><div>${hid.map(row).join('')}</div></section>`:''}
 <section class="sec"><h2>시작점</h2><p class="mu">잔액은 기준일 바로 앞의 시작점부터 계산해요. 새 시작점을 만들어도 이전 기록과 그때의 잔액은 그대로 남아요.</p><div>${ST.map((x,i)=>`<div class="ar"><span class="nm"><b>${YEAR}년 ${kd(x.d)}</b><small>${i===0?'첫 시작':'재설정'}${x.m?' · '+esc(x.m):''}${s?.id===x.id?' · 지금 적용 중':''}</small></span><span class="v num">${won(Object.values(x.o||{}).reduce((p,c)=>p+c,0))}</span><span class="acts"><button class="ic" data-act="sedit" data-id="${esc(x.id)}">수정</button>${ST.length>1?`<button class="ic" data-act="sdel" data-id="${esc(x.id)}">삭제</button>`:''}</span></div>`).join('')}</div></section>`},
stats(){const ym=cur.slice(0,7),rows=MON.map(m=>({m,...sums(TX.filter(t=>t.d.startsWith(m)))})),mx=Math.max(1,...rows.flatMap(r=>[r.inc,r.exp])),i=MON.indexOf(ym),t=rows[i],pv=rows[i-1],l=TX.filter(t=>t.d.startsWith(ym)),e=byCat(l),n=byInc(l),df=pv?t.exp-pv.exp:0,Y=sums(TX);
 return `<div class="head">${ttl(`${i+1}월 통계`)}</div><section class="sec" style="margin-top:0"><div class="acts"><h2 style="flex:1">${YEAR}년 한눈에</h2><span>총수입 <b class="in num">${won(Y.inc)}원</b> · 총지출 <b class="out num">${won(Y.exp)}원</b></span></div><div>${rows.map((r,k)=>`<a class="yb ${r.m===ym?'on':''}" href="${href('stats',r.m+'-01')}" aria-label="${k+1}월 수입 ${won(r.inc)}원, 지출 ${won(r.exp)}원"><b>${k+1}월</b><u><i style="width:${r.inc/mx*100}%;background:var(--in)"></i></u><span class="in num">${won(r.inc)}</span><u><i style="width:${r.exp/mx*100}%;background:var(--out)"></i></u><span class="out num">${won(r.exp)}</span></a>`).join('')}</div></section>
 <div class="two"><section class="sec"><div><div class="acts"><h2 style="flex:1">${i+1}월 지출</h2>${givLine(ym,l)}</div>${pv&&(pv.exp||t.exp)?`<p class="mu">${df?`지난달보다 ${won(Math.abs(df))}원 ${df>0?'더':'덜'} 썼어요.`:'지난달과 똑같이 썼어요.'}</p>`:''}</div><div>${e.length?bars(e,'out',l):'<p class="empty">이 달에 쓴 돈이 없어요.</p>'}</div></section><section class="sec"><h2>${i+1}월 수입</h2><div>${n.length?bars(n,'in',l):'<p class="empty">이 달에 들어온 돈이 없어요.</p>'}</div></section></div>${satBox(ym)}`},
recur(){const ym=cur.slice(0,7),L=recList(ym),todo=L.filter(r=>!r.done&&!r.skip),sm=l=>l.reduce((a,r)=>a+(r.k==='out'?r.amt:0),0);
 return `<div class="head">${ttl(`${+ym.slice(5)}월 정기 항목`)}<span class="sp"></span><button class="btn g sm" data-act="rnew">+ 정기 항목 추가</button>${todo.length?`<button class="btn r sm" data-act="rall">남은 ${todo.length}개 모두 입력</button>`:''}</div>
 ${L.length?`<p class="mu">정기 지출 합계 ${won(sm(L.filter(r=>!r.skip)))}원, 그중 입력한 금액 ${won(sm(L.filter(r=>r.done)))}원. 날짜와 금액은 입력하기 전에 이 달만 바꿀 수 있어요.</p>`:''}
 <div class="card" style="margin-top:14px">${L.length?L.map(r=>recRow(r)).join(''):`<div class="al"><span>보험료, 통신비, 헌금처럼 매달 나가는 항목을 한 번 등록해 두면, 달마다 [입력]만 눌러 기록할 수 있어요.</span><button class="btn sm" data-act="rnew">첫 정기 항목 추가</button></div>`}</div>`},
settle(){const all=Object.values(SET).sort((a,b)=>a.t.d<b.t.d?1:-1),bad=all.filter(s=>s.want!==s.got),ok=all.filter(s=>s.want===s.got),w=all.reduce((a,s)=>a+s.want,0),g=TX.filter(t=>t.k==='in'&&t.c==='settle').reduce((a,t)=>a+t.a,0);
 const card=s=>{const d=s.want-s.got;return `<div style="padding:8px 0">${txRow(s.t)}<div class="acts" style="padding:6px"><span class="mu" style="flex:1 1 180px">${kd(s.t.d)} · 받을 돈 ${won(s.want)}원 / 받은 돈 ${won(s.got)}원</span>${d>0?`<button class="btn sm" data-act="sget" data-id="${esc(s.t.id)}">받은 돈 입력</button>`:''}${d&&s.got&&s.got<=s.t.a?`<button class="btn g sm" data-act="sfit" data-id="${esc(s.t.id)}" title="차액을 내 지출에 반영">받은 만큼으로 맞추기</button>`:''}</div>${s.from.length?`<div style="padding-left:16px">${s.from.map(t=>txRow(t)).join('')}</div>`:''}</div>`};
 return `<div class="head"><h1>정산</h1></div><div class="sum t3">${tile('','받을 돈',won(w))}${tile('ti','받은 돈',won(g))}${tile(w===g?'ta':'to','차이',won(w-g))}</div>
 ${!all.length&&!FREE.length?`<div class="al"><span>여럿이 쓴 돈을 먼저 냈다면, 지출을 기록할 때 <b>정산할 금액</b>을 적어 주세요. 그 금액은 총지출에서 빠지고, 돌려받은 돈과 맞는지 여기서 확인할 수 있어요.</span></div>`:''}
 ${FREE.length?`<section class="sec"><h2 class="out">어느 지출의 정산인지 모르는 입금</h2><p class="mu">눌러서 정산할 지출을 골라 주세요.</p><div style="display:grid;gap:6px">${FREE.map(t=>txRow(t)).join('')}</div></section>`:''}
 ${bad.length?`<section class="sec"><h2 class="out">아직 맞지 않는 정산</h2><div>${bad.map(card).join('')}</div></section>`:''}${ok.length?`<section class="sec"><h2>맞게 끝난 정산</h2><div>${ok.map(card).join('')}</div></section>`:''}`},
export(){const[a,b]=XR();return `<div class="head"><h1>내보내기</h1></div>${DLOK?'':'<div class="al"><span>베타를 링크로 열면 엑셀, PDF, 백업 파일을 저장할 수 없어요. 어떤 기능인지만 봐 주세요.</span></div>'}<div class="sec" style="margin-top:0"><div class="chips">${MON.map((m,i)=>`<button class="chip ${a===m+'-01'&&b===ymEnd(m)?'on':''}" data-act="xr" data-a="${m}-01" data-b="${ymEnd(m)}">${i+1}월</button>`).join('')}<button class="chip ${a===MIN&&b===MAX?'on':''}" data-act="xr" data-a="${MIN}" data-b="${MAX}">${YEAR}년 전체</button></div>
 <div class="fg"><label class="f">시작일<input type="date" id="xa" min="${MIN}" max="${MAX}" value="${a}"></label><label class="f">종료일<input type="date" id="xb" min="${MIN}" max="${MAX}" value="${b}"></label></div>
 ${sumBox(sums(between(a,b)),'종료일 자산',total(balances(b)))}<p>기록 ${between(a,b).length}건을 저장해요.</p>
 <div class="acts"><button class="btn" data-act="xl">엑셀로 저장</button><button class="btn" data-act="pdf">PDF로 저장</button></div>
 <p class="mu">엑셀에는 월별 요약, 내역, 분류별, 자산별, 정산 시트가 들어가고, 요약은 내역을 고치면 다시 계산돼요. 검색하거나 필터를 건 결과만 저장하려면 <a href="#list" style="color:var(--mt)">내역</a>에서 저장하세요.</p></div>
 <section class="sec"><h2>백업과 복원</h2><p>기록, 자산, 분류, 예산, 프로젝트까지 가계부 전체를 파일 하나로 저장해요. 엑셀과 달리 이 파일로는 가계부를 되살릴 수 있어요.</p><p class="mu">${COL.conf.get('bk')?.d?'마지막 백업: '+esc(COL.conf.get('bk').d):'아직 백업한 적이 없어요.'}</p><div class="acts"><button class="btn" data-act="backup">백업 파일 저장</button><label class="btn g" style="cursor:pointer">백업에서 복원<input type="file" id="rs-file" accept=".json,application/json" style="position:absolute;width:1px;height:1px;opacity:0"></label>${RSOLD?'<button class="btn g" data-act="rsundo">복원하기 전으로 되돌리기</button>':''}</div><p class="mu" id="rs-p" role="status">${esc(RSMSG)}</p></section>`},
setup(){const blk=(k,t)=>`<section class="sec"><div class="acts"><h2 style="flex:1">${t}</h2><button class="ic" data-act="csort" data-k="${k}" data-m="az">가나다순</button><button class="ic" data-act="csort" data-k="${k}" data-m="use">많이 쓴 순</button></div><div data-ck="${k}">${CAT[k].map((c,i)=>`<div class="li ${c.h?'h':''}" data-cid="${esc(c.id)}"><button class="grip" aria-label="${esc(c.n)} 끌어서 옮기기"></button><input class="n" id="cn-${esc(c.id)}" data-cn="${esc(c.id)}" data-k="${k}" value="${esc(c.n)}" aria-label="분류 이름" ${c.id==='settle'||isPrj(c.id)?'readonly':''}><button class="ic" aria-label="위로" data-act="cmove" data-k="${k}" data-i="${i}" data-n="-1" ${i?'':'disabled'}>▲</button><button class="ic" aria-label="아래로" data-act="cmove" data-k="${k}" data-i="${i}" data-n="1" ${i<CAT[k].length-1?'':'disabled'}>▼</button>${c.id==='settle'||isPrj(c.id)?'<span class="mu" style="min-width:38px;text-align:center">고정</span>':`<button class="ic" data-act="cdel" data-k="${k}" data-i="${i}">${c.h?'다시 쓰기':TX.some(t=>t.c===c.id)||[...RC,...FV].some(t=>t.c===c.id)?'숨기기':'삭제'}</button>`}${c.id==='settle'?'':isPrj(c.id)?'<a class="ic" style="display:grid;place-items:center;color:inherit;text-decoration:none" href="#proj">프로젝트 관리</a>':`<button class="ic" data-act="sopen" data-c="${esc(c.id)}" aria-expanded="${SO===c.id}">소분류${c.s?.length?' '+c.s.length:''} ${SO===c.id?'▲':'▼'}</button>${SO===c.id?subEd(k,c):''}`}</div>`).join('')}</div><form class="acts" data-cadd="${k}"><input id="new-${k}" placeholder="새 분류 이름" aria-label="새 분류 이름" style="flex:1"><button class="btn sm">추가</button></form></section>`;
 return `<div class="head"><h1>설정</h1></div><section class="sec" style="margin-top:0"><h2>화면</h2><div class="chips">${Object.entries(THEMES).map(([k,t])=>`<button class="chip ${(UI.theme||'base')===k?'on':''}" data-act="theme" data-t="${k}"><span style="display:inline-block;width:14px;height:14px;border-radius:50%;background:${t[2]};border:3px solid ${t[1]};vertical-align:-3px;margin-right:7px;box-shadow:0 0 0 1px #fff"></span>${t[0]}</button>`).join('')}</div><div class="chips">${[['','기기 설정대로'],['light','밝게'],['dark','어둡게']].map(([k,t])=>`<button class="chip ${(UI.mode||'')===k?'on':''}" data-act="setmode" data-m="${k}">${t}</button>`).join('')}</div><p class="mu">글씨체</p><div class="chips" style="margin-top:0">${Object.entries(FONTS).map(([k,[t,f]])=>`<button class="chip ${(UI.font||'')===k?'on':''}" aria-pressed="${(UI.font||'')===k}" style="font-family:${f}" data-act="font" data-f="${k}">${t}</button>`).join('')}</div></section><div class="two">${blk('income','수입 분류')}${blk('expense','지출 분류')}</div>
 <section class="sec"><div class="acts"><h2 style="flex:1">예산 기간</h2><button class="btn g sm" data-act="per">바꾸기</button></div><p>예산은 매달 <b>${dayN(PR.s)}</b>에 시작해요.${PR.w?' 주말이나 공휴일이면 앞 평일에 시작해요.':''} ${mn(pOf(cur))} 예산은 ${span(...PER[pOf(cur)])}이에요.</p></section>
 <section class="sec"><h2>자산과 시작점</h2><p>자산 추가와 시작금액 수정, 재설정은 <a href="#assets" style="color:var(--mt)">자산</a>에서 할 수 있어요.</p></section><section class="sec"><h2>자주 쓰는 지출</h2><div><button class="btn g sm" data-act="favs">추가하거나 편집하기</button></div></section>${BETA?`<section class="sec"><h2>베타</h2>${betaNote()}<div class="acts"><button class="btn sm" data-act="fb">피드백 쓰기</button><button class="btn bo sm" data-act="wipe">모두 지우고 새로 시작</button></div></section>`:''}${window.CLOUD.settings()}`}
};
const fchip=c=>`<button class="chip ${F.cs.includes(c.id)?'on':''}" data-act="fcs" data-v="${esc(c.id)}">${emo(c.id)} ${esc(c.n)}</button>`;
let xr=null;const XR=()=>xr||[cur.slice(0,7)+'-01',ymEnd(cur.slice(0,7))];
/* 아직 입력하지 않은 정기 항목. 날짜를 옮기면 다른 달로 넘어갈 수 있어 앞뒤 달도 본다 */
const recTodo=(a,b)=>MON.filter(m=>m>=add(a,-45).slice(0,7)&&m<=add(b,45).slice(0,7)).flatMap(m=>recList(m)).filter(r=>!r.done&&!r.skip&&r.date>=a&&r.date<=b).sort((x,y)=>x.date<y.date?-1:x.date>y.date?1:0);
/* 그날 챙길 것: 이번 달에 지난 것과, 지난달 말 7일 안에 놓친 것까지 */
const recDue=()=>{const w=add(cur,-7),m=cur.slice(0,7)+'-01',s=startAt(cur);return s?recTodo([w<m?w:m,s.d].sort()[1],cur):[]};
function recList(ym){return RC.filter(r=>!r.h||TM['r-'+r.id+'-'+ym]).map(r=>{const done=RM[r.id+ym],skip=!done&&(r.sk||[]).includes(ym),o=RD[r.id+ym]||{},last=+ymEnd(ym).slice(8);return{...r,ym,done,skip,date:done?done.d:(r.mv||{})[ym]||ym+'-'+p2(Math.min(r.day,last)),amt:done?done.a:o.a??r.a}})}
function found(){const q=F.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
 let l=TX.filter(t=>t.d>=F.from&&t.d<=F.to&&(!F.k||t.k===F.k)&&(!F.f||t.f===F.f)&&(!F.gv||t.gv)&&(!F.as.length||F.as.includes(t.s)||t.k==='tr'&&F.as.includes(t.t))&&(!F.cs.length||t.k!=='tr'&&(F.cs.includes(t.c)||F.cs.includes('settle')&&t.st>0)));
 if(F.ss.length&&F.cs.length)l=l.filter(t=>{const w=F.ss.filter(i=>SM[i]?.p===t.c);return !w.length||w.includes(t.sc)});
 if(q.length)l=l.filter(t=>{const h=[t.n,...(t.g||[]).map(g=>'#'+g),t.k==='tr'?'이동 이체':cn(t.c)+' '+sn(t)+' '+(itOf(t)?.n||''),t.by?byN(t):an(t.s),t.k==='tr'?an(t.t):'',t.a,won(t.a),t.st?'정산':'',SAT[t.f]?.[1]||'',t.gv?'사준 것':'',t.d,kd(t.d),t.k==='in'?'수입':t.k==='out'?'지출':''].join(' ').toLowerCase();return q.every(w=>h.includes(w))});
 return F.desc?l.slice().reverse():l}
function results(){const l=found(),s=sums(l),as=F.as.length===1?F.as[0]:null;let h=`<div class="al"><span><b>${l.length}건</b> · 총수입 <b class="in num">${won(s.inc)}</b> · 총지출 <b class="out num">${won(s.exp)}</b>${s.tr?` · 이동 ${won(s.tr)}`:''}${s.so||s.si?` · 정산 낸 돈 ${won(s.so)} / 받은 돈 ${won(s.si)}`:''}`;
 if(as){let i=0,o=0;for(const t of l){if(t.k==='in'||t.k==='tr'&&t.t===as)i+=t.a;else o+=t.a}h+=`<br><span class="mu">${esc(an(as))}에 들어온 돈 ${won(i)}원, 나간 돈 ${won(o)}원 (이동·정산 포함)</span>`}
 h+='</span></div>';let d='';for(const t of l.slice(0,F.n)){if(t.d!==d){d=t.d;h+=`<div class="dgrp"><a class="${dcls(d)}" href="${href('day',d)}">${kd(d)}${hol(d)?' '+hol(d):''}</a></div>`}h+=txRow(t,as)}
 if(l.length>F.n)h+=`<div class="acts" style="justify-content:center;padding:12px"><button class="btn g" data-act="more">더 보기 (${l.length-F.n}건 남음)</button></div>`;
 if(!l.length)h+=`<p class="empty">${TX.length?'조건에 맞는 기록이 없어요.':'아직 기록이 없어요. 아래 [+ 기록]으로 시작해 보세요.'}</p>`;$('#res').innerHTML=h}

/* ───── 처음 시작 ───── */
let SU={d:clamp(today()),m:'',v:2,rows:[]};
const suFocus=(row,f)=>{const e=$('#su-'+f+SU.rows.indexOf(row));if(e){e.focus({preventScroll:true});e.scrollIntoView({block:'nearest'})}};
function setupView(){SU.rows.sort((a,b)=>TYPES.indexOf(a.t)-TYPES.indexOf(b.t));V.innerHTML=`<div class="head"><h1>브랜치 가계부 시작하기</h1></div><p style="max-width:60ch">쓰고 있는 자산과 지금 들어 있는 금액을 적어 주세요. 이 금액이 시작점이 되고, 총수입에는 들어가지 않아요. 나중에 언제든 바꾸거나 새로 시작할 수 있어요.</p>${BETA?`<div style="margin-top:16px">${betaNote()}<div class="acts"><button class="btn r" data-act="sample">예시 가계부로 둘러보기</button><span class="mu">아니면 아래에서 내 자산으로 직접 시작해 보세요.</span></div></div>`:''}
 <div class="fg" style="margin:18px 0;max-width:420px"><label class="f">시작일<input type="date" id="su-d" min="${MIN}" max="${MAX}" value="${SU.d}"></label></div>
 <div class="f" style="margin-bottom:18px"><span class="mu">자산 추가</span><div class="chips">${TYPES.map(t=>`<button class="chip" data-act="suadd" data-t="${t}">+ ${t}</button>`).join('')}</div></div>
 ${SU.rows.length?'':'<p class="al">위에서 쓰고 있는 자산을 누르면 여기에 입력 칸이 생겨요. 같은 종류를 여러 개 추가해도 돼요.</p>'}
 ${SU.rows.map((r,i)=>`<div class="su"><select class="t" id="su-t${i}" data-su="t" data-i="${i}" aria-label="종류">${TYPES.map(t=>`<option ${t===r.t?'selected':''}>${t}</option>`).join('')}</select><input class="n" id="su-n${i}" data-su="n" data-i="${i}" value="${esc(r.n)}" placeholder="이름 (예: 국민 체크카드)" aria-label="이름"><input class="a amt" id="su-o${i}" data-su="o" data-i="${i}" inputmode="text" value="${esc(r.o)}" placeholder="${DEBT(r.t)?'갚을 금액':'시작금액'}" aria-label="${DEBT(r.t)?'갚을 금액':'시작금액'}"><input class="m" id="su-m${i}" data-su="m" data-i="${i}" value="${esc(r.m)}" placeholder="메모" aria-label="메모"><button class="ic x" data-act="surm" data-i="${i}" aria-label="빼기">✕</button></div>`).join('')}
 <div class="acts" style="margin-top:18px"><button class="btn r" data-act="sugo" ${SU.rows.length?'':'disabled'}>이대로 시작하기</button></div>${BETA?'':`<p class="mu" style="margin-top:18px">예전에 저장한 백업 파일이 있나요? <label style="color:var(--mt);text-decoration:underline;cursor:pointer">백업에서 복원<input type="file" id="rs-file" accept=".json,application/json" style="position:absolute;width:1px;height:1px;opacity:0"></label></p>`}<p class="mu" id="rs-p" role="status">${esc(RSMSG)}</p><p class="err" id="su-e" role="alert" style="margin-top:10px"></p>`}

/* ───── 입력창 ───── */
let DL=null;const F0=()=>dlg.querySelector('form');
function open(kind,x){DL={kind,x:clean(x)};paint();if(!dlg.open)dlg.showModal();const a=dlg.querySelector('[data-auto]');if(a&&matchMedia('(hover:hover)').matches)a.focus()}
const close=()=>{DL=null;document.body.append(TE);dlg.close()};dlg.addEventListener('close',()=>{if(!dlg.open){DL=null;if(dlg.contains(TE))document.body.append(TE)}});
const opt=(l,v)=>l.map(a=>`<option value="${esc(a.id)}" ${a.id===v?'selected':''}>${esc(a.n)}</option>`).join('');
const aopts=(v,no)=>TY.map(t=>{const g=A.filter(a=>a.t===t&&a.id!==no&&(!a.h||a.id===v));return g.length?`<optgroup label="${t}">${opt(g,v)}</optgroup>`:''}).join('');
const head=t=>`<div class="dt"><h2>${t}</h2><button type="button" class="ic" data-act="close" aria-label="닫기">✕</button></div>`;
const foot=(d,more='')=>`<p class="err" role="alert" id="de"></p><div class="foot">${d}<span class="sp"></span>${more}<button class="btn r" id="dsave">저장</button></div>`;
const cats=(k,x)=>`<div class="f"><span class="mu" id="d-cl">분류</span><button type="button" class="pickb ${x.c?'':'no'}" id="d-c" data-act="dco" aria-expanded="${!!x.co}" aria-labelledby="d-cl d-c"><span>${x.c?emo(x.c)+' '+esc(cn(x.c)):'눌러서 선택'}</span><span aria-hidden="true">${x.co?'▲':'▼'}</span></button>
 ${x.co?`<div class="box"><div class="chips">${CAT[k].filter(c=>!c.h||c.id===x.c).map(c=>`<button type="button" class="chip ${c.id===x.c?'on':''}" data-act="dc" data-v="${esc(c.id)}" aria-pressed="${c.id===x.c}">${emo(c.id)} ${esc(c.n)}</button>`).join('')}</div><div class="acts" style="flex-wrap:nowrap"><input id="d-cn" data-f="cn" autocomplete="off" value="${esc(x.cn)}" placeholder="새 분류 이름" aria-label="새 분류 이름"><button type="button" class="btn sm" style="flex:none" data-act="dcadd">+ 추가</button></div></div>`:''}
 ${x.c&&!x.co&&x.c!=='settle'&&CM[x.c]?`<div class="subs">${(CM[x.c].s||[]).filter(q=>!q.h||q.id===x.sc).map(q=>`<button type="button" class="chip ${q.id===x.sc?'on':''}" data-act="ds" data-v="${esc(q.id)}" aria-pressed="${q.id===x.sc}">${esc(q.n)}</button>`).join('')}${x.so2?`<span class="sadd"><input id="d-sn" data-f="sn" autocomplete="off" value="${esc(x.sn)}" placeholder="${isPrj(x.c)?'새 프로젝트 이름':'새 소분류 이름'}" aria-label="새 이름"><button type="button" class="btn sm" data-act="dsadd">추가</button></span>`:`<button type="button" class="chip add" data-act="dso">${isPrj(x.c)?'+ 새 프로젝트':'+ 소분류'}</button>`}</div>`:''}${DL?.kind==='tx'&&!x.co&&!x.ln&&!x.sp&&pjOf(x)?`<div class="subs"><span class="mu">${x.k==='in'?'누구에게 들어왔나요':'누가 냈나요'}</span>${chip('dby','',!x.by,'나')}${(pjOf(x).who||[]).map(w=>chip('dby',w.id,x.by===w.id,esc(w.n))).join('')}${x.nw==null?'<button type="button" class="chip add" data-act="dnw">+ 다른 사람</button>':`<span class="sadd"><input id="d-nw" data-f="nw" autocomplete="off" maxlength="30" value="${esc(x.nw)}" placeholder="예: 배우자, 부모님" aria-label="낸 사람 이름"><button type="button" class="btn sm" data-act="dnwadd">추가</button></span>`}</div>${x.by?`<p class="mu">프로젝트 합계에는 들어가고, 내 총${x.k==='in'?'수입':'지출'}과 자산에는 넣지 않아요.</p>`:''}`:''}${DL?.kind==='tx'&&x.k==='out'&&!x.co&&pjOf(x)?.items?.length?`<div class="subs"><span class="mu">예산 항목</span>${pjOf(x).items.map(q=>`<button type="button" class="chip ${q.id===x.pi?'on':''}" data-act="dpi" data-v="${esc(q.id)}" aria-pressed="${q.id===x.pi}">${esc(q.n)}</button>`).join('')}</div>`:''}</div>`;
const seg=(k,ed)=>`<div class="seg">${[['in','수입'],['out','지출'],['tr','이동']].map(([v,n])=>`<button type="button" class="${k===v?'on':''}" data-act="dk" data-v="${v}">${n}</button>`).join('')}</div>`;
const amtF=(x,l='금액')=>`<label class="f">${l}<input class="amt" id="d-a" data-f="a" data-auto inputmode="numeric" autocomplete="off" style="font-size:24px;font-weight:700" placeholder="0" value="${x.a?won(x.a):''}"></label>`;
const asF=x=>x.k==='tr'?`<div class="fg"><label class="f">출금 자산<select id="d-s" data-f="s"><option value="">선택</option>${aopts(x.s)}</select></label><label class="f">입금 자산<select id="d-t" data-f="t"><option value="">선택</option>${aopts(x.t)}</select></label></div>`:`<label class="f">자산<select id="d-s" data-f="s"><option value="">선택</option>${aopts(x.s)}</select></label>`;
const isFav=x=>FV.some(f=>f.c===x.c&&f.n===((x.n||'').trim()||cn(x.c)));
const favOf=f=>({n:f.n,c:f.c,sc:f.sc||'',g:(f.g||[]).join(' '),...(f.a?{a:f.a}:{}),...(AM[f.s]&&!AM[f.s].h?{s:f.s}:{})});
const favHints=()=>{const m={};for(const t of TX)if(t.k==='out'&&!t.r&&!t.by&&!isFav(t)){const k=t.c+'|'+(t.n||'');(m[k]||={t,q:0}).q++;m[k].t=t}return Object.values(m).filter(v=>v.q>1).sort((a,b)=>b.q-a.q).slice(0,5)};
const lnk=(v,n)=>`<a href="${href(v)}" data-v="${v}" class="${v===view?'on':''}">${ic(v)}${n}</a>`;
const itSum=x=>{const t=x.items.reduce((a,q)=>a+(q.b||0),0);return t?`항목 합계 ${won(t)}원${x.b?x.b===t?'으로 총예산과 같아요.':x.b>t?`, 아직 나누지 않은 예산 ${won(x.b-t)}원`:`으로 총예산보다 ${won(t-x.b)}원 많아요.`:'이 총예산이 돼요.'}`:'총예산만 정해도 되고, 항목별로 나눠도 돼요.'};
/* 충전머니로 낸 지출: 충전(이동)을 함께 적는다. 이동의 id는 지출 id + '-c' */
const isCh=x=>x.k==='out'&&!x.ln&&AM[x.s]?.t==='충전머니',chOf=id=>id?TM[id+'-c']:null;
const ck=x=>x.gp||x.id;
/* 포인트 적립: 지출과 함께 적는다. 수입 모양의 기록(분류 point)이고 id는 지출 id + '-p'. 총수입에는 넣지 않는다 */
const ptOf=id=>id?TM[id+'-p']:null,ptA=x=>A.filter(a=>(a.t==='포인트'||a.t==='충전머니')&&(!a.h||a.id===x.pts)).sort((a,b)=>(a.t!=='포인트')-(b.t!=='포인트'));
const ptDef=x=>{const ok=new Set(ptA(x).map(a=>a.id)),l=TX.filter(t=>t.c==='point'&&ok.has(t.s)),q=l.filter(t=>(TM[t.of]||GP[t.of]?.[0])?.s===x.s).at(-1)||l.at(-1);return q?.s||ptA(x).find(a=>a.t==='포인트')?.id||'+'};
const ptBox=x=>{if(x.k!=='out'||x.by||x.ln||!x.pt)return'';if(!x.pts)x.pts=ptDef(x);return `<div class="box"><div class="fg"><label class="f">적립된 포인트<input class="amt" id="d-pta" data-f="pta" inputmode="numeric" autocomplete="off" value="${x.pta?won(x.pta):''}" placeholder="0"></label><label class="f">어디에 쌓였나요<select id="d-pts" data-f="pts">${ptA(x).map(a=>`<option value="${esc(a.id)}" ${a.id===x.pts?'selected':''}>${esc(a.n)}</option>`).join('')}<option value="+" ${x.pts==='+'?'selected':''}>+ 새 포인트 만들기</option></select></label></div>${x.pts==='+'?`<label class="f">새 포인트 이름<input id="d-ptn" data-f="ptn" autocomplete="off" value="${esc(x.ptn||'')}" placeholder="예: 네이버페이 포인트"></label>`:''}${x.a>0?`<div class="chips">${[.5,1,3,5,10].map(p=>[p,Math.floor(x.a*p/100)]).filter(q=>q[1]>0).map(([p,v])=>`<button type="button" class="chip" data-act="dpta" data-n="${v}">${p}% (${won(v)})</button>`).join('')}</div>`:''}<p class="mu">고른 자산에 더해지고, 총수입에는 넣지 않아요.</p></div>`};
const ptDraw=()=>{const e=$('#d-pt');if(e&&DL?.kind==='tx')e.innerHTML=ptBox(DL.x)};
/* 이 기록(과 묶음, 충전)을 적기 직전의 잔액 */
const chBal=x=>{const st=startAt(x.d);if(!st)return 0;const own=new Set([x.id,ck(x)&&ck(x)+'-c',ck(x)&&ck(x)+'-p',...(x.sp||[]).map(q=>q.id),...(x.drop||[])].filter(Boolean)),f=TX.findIndex(t=>own.has(t.id));let b=(st.o||{})[x.s]||0;
 TX.forEach((t,i)=>{if(own.has(t.id)||t.d<st.d||t.d>x.d||f>=0&&TX[f].d===x.d&&t.d===x.d&&i>f)return;if(t.k==='in'){if(t.s===x.s)b+=t.a}else{if(t.s===x.s)b-=t.a;if(t.k==='tr'&&t.t===x.s)b+=t.a}});return b};
const chFrom=x=>{for(const f of[t=>t.t===x.s,t=>AM[t.t]?.t==='충전머니'])for(let i=TX.length-1;i>=0;i--){const t=TX[i];if(t.k==='tr'&&f(t)&&t.s!==x.s&&AM[t.s]&&!AM[t.s].h)return t.s}return(A.find(a=>a.t==='체크카드'&&!a.h)||A.find(a=>a.id!==x.s&&!a.h))?.id||''};
const chSync=x=>{const need=x.a-chBal(x);if(!x.cgt)x.cg=x.a>0&&need>0;if(x.cg&&!x.cat)x.ca=need>0?Math.ceil(need/10000)*10000:10000;if(!x.cf||x.cf===x.s)x.cf=chFrom(x)};
const chMsg=x=>{const b=chBal(x),e=b+(x.cg?x.ca||0:0)-x.a;return `${esc(an(x.s))}: 지금 ${won(b)}원${x.cg?` + 충전 ${won(x.ca||0)}원`:''} − 지출 ${won(x.a)}원 = <b class="${e<0?'out':''}">${e<0?won(-e)+'원 모자라요':won(e)+'원 남아요'}</b>`};
const chBox=x=>{if(!isCh(x))return'';chSync(x);const need=x.a-chBal(x),q=[...new Set([need>0?need:0,need>0?Math.ceil(need/10000)*10000:10000,30000,50000,100000])].filter(v=>v>0&&v>=need).slice(0,4);
 return `<div class="box"><label style="display:flex;gap:10px;align-items:center"><input type="checkbox" id="d-cg" data-f="cg" ${x.cg?'checked':''}> 충전도 함께 적기</label>${x.cg?`<div class="fg"><label class="f">충전한 금액<input class="amt" id="d-ca" data-f="ca" inputmode="numeric" autocomplete="off" value="${x.ca?won(x.ca):''}" placeholder="0"></label><label class="f">어디에서 충전했나요<select id="d-cf" data-f="cf"><option value="">선택</option>${aopts(x.cf,x.s)}</select></label></div><div class="chips">${q.map(v=>`<button type="button" class="chip" data-act="dca" data-n="${v}">${won(v)}${v===need?' (딱 맞게)':''}</button>`).join('')}</div>`:''}<p class="mu" id="d-cm">${chMsg(x)}</p></div>`};
const chDraw=()=>{budDraw();spSync();const e=$('#d-ch');if(e&&DL?.kind==='tx')e.innerHTML=chBox(DL.x);ptDraw()};
const budSpent=ym=>{const m={};for(const t of TX)if(t.k==='out'&&inP(t.d,ym))m[t.c]=(m[t.c]||0)+expOf(t);return m};
const prevM=ym=>BM[BM.indexOf(ym)-1];
const budHint=x=>{const c=Object.values(x.c).reduce((a,v)=>a+(v||0),0),d=(x.t||0)-c;return `<div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px"><b>분류별 합계</b><b class="num" style="font-size:19px">${won(c)}원</b></div><div class="mu">${!x.t?c?'전체 예산을 비워 두어서 이 합계가 한 달 예산이 돼요.':'분류별로 적으면 여기에 자동으로 더해져요.':d<0?`<span class="out">전체 예산보다 ${won(-d)}원 많아요.</span>`:d?`전체 예산에서 ${won(d)}원을 더 나눌 수 있어요.`:'전체 예산과 딱 맞아요.'}</div>`};
const spCalc=x=>{const q=x.sp.find(q=>!q.t);if(q)q.a=Math.max(0,(x.a||0)-x.sp.reduce((a,o)=>a+(o===q?0:o.a||0),0));return x.sp.reduce((a,o)=>a+(o.a||0),0)};
const spMsg=x=>{const t=spCalc(x),d=(x.a||0)-t,g=x.sp.reduce((a,q)=>a+(q.gv?q.a||0:0),0);return `${d?`<b class="out">${d>0?won(d)+'원이 남아요':won(-d)+'원이 더 많아요'}</b>`:x.a?'<b class="in">딱 맞아요</b>':'위에 결제한 금액을 적어 주세요'}${g?` · 내 것 ${won(t-g)}원, 사준 것 ${won(g)}원`:''}`};
const spSync=()=>{const x=DL?.x;if(DL?.kind!=='tx'||!x.sp)return;const m=$('#d-spm');if(!m)return;m.innerHTML=spMsg(x);x.sp.forEach((q,i)=>{const e=$('#d-sa'+i);if(e&&document.activeElement!==e)e.value=q.a?won(q.a):''})};
const spCats=q=>`<option value="">분류 선택</option>`+CAT.expense.filter(c=>!c.h||c.id===q.c).map(c=>{const l=(c.s||[]).filter(z=>!z.h||z.id===q.sc),o=(v,n)=>`<option value="${esc(v)}" ${v===q.c+'|'+(q.sc||'')?'selected':''}>${esc(n)}</option>`;return(isPrj(c.id)?'':o(c.id+'|',emo(c.id)+' '+c.n))+l.map(z=>o(c.id+'|'+z.id,emo(c.id)+' '+c.n+' › '+z.n)).join('')}).join('');
const spBox=x=>`<div class="box"><div class="acts"><b style="flex:1">나눠 적기</b><button type="button" class="chip" data-act="speven">똑같이 나누기</button><button type="button" class="chip" data-act="spoff">나누지 않기</button></div>
 ${(spCalc(x),x.sp).map((q,i)=>`<div class="spr"><select id="d-sc${i}" data-sp="c" data-i="${i}" aria-label="${i+1}번째 분류">${spCats(q)}</select><input class="amt" id="d-sa${i}" data-sp="a" data-i="${i}" inputmode="numeric" autocomplete="off" value="${q.a?won(q.a):''}" placeholder="0" aria-label="${i+1}번째 금액"><button type="button" class="ic" data-act="spdel" data-i="${i}" ${x.sp.length>2?'':'disabled'} aria-label="${i+1}번째 줄 빼기">✕</button><input id="d-sm${i}" data-sp="n" data-i="${i}" autocomplete="off" value="${esc(q.n)}" placeholder="내용" aria-label="${i+1}번째 내용"><span class="gv"><button type="button" class="${q.gv?'':'on'}" data-act="spgv" data-i="${i}" data-v="" aria-pressed="${!q.gv}">내 것</button><button type="button" class="${q.gv?'on':''}" data-act="spgv" data-i="${i}" data-v="1" aria-pressed="${!!q.gv}">사준 것</button></span></div>`).join('')}
 <div class="acts"><button type="button" class="chip add" data-act="spadd">+ 줄 추가</button><span class="mu" id="d-spm">${spMsg(x)}</span></div></div>`;
const rfMax=x=>{const t=TM[x.of];return t?expOf(t)+(x.id?TM[x.id]?.a||0:0):x.a};
const chip=(act,v,on,t)=>`<button type="button" class="chip ${on?'on':''}" aria-pressed="${!!on}" data-act="${act}" data-v="${esc(v)}">${t}</button>`;
const DLG={
aord(){const T=TY.filter(t=>A.some(a=>a.t===t&&!a.h)),mv=(act,k,i,n,nm)=>n>1?`<span class="acts" style="flex:none;gap:6px">${[[-1,'▲','위로',!i],[1,'▼','아래로',i===n-1]].map(([d,s,l,off])=>`<button type="button" class="ic" id="${act}${d}${esc(k)}" data-act="${act}" data-id="${esc(k)}" data-n="${d}" aria-label="${esc(nm)} ${l}" ${off?'disabled':''}>${s}</button>`).join('')}</span>`:'';
 return `<form>${head('자산 순서')}<p class="mu">자주 쓰는 종류를 위로 올려 두세요. 기록할 때 고르는 목록도 이 순서로 나와요.</p><div>${T.map((t,i)=>{const g=A.filter(a=>a.t===t&&!a.h);return `<div class="ot"><div class="acts"><b style="flex:1">${t}</b>${mv('tmove',t,i,T.length,t)}</div>${g.map((a,k)=>`<div class="acts"><span class="mu" style="flex:1;overflow-wrap:anywhere">${esc(a.n)}</span>${mv('amove',a.id,k,g.length,a.n)}</div>`).join('')}</div>`}).join('')}</div><div class="foot"><span class="sp"></span><button type="button" class="btn r" data-act="close">닫기</button></div></form>`},
period(x){const c={s:+x.s,n:x.n,w:!!x.w},P=periods(c),t=clamp(today()),k=Object.keys(P),i=Math.max(0,k.findIndex(m=>t>=P[m][0]&&t<=P[m][1]));
 return `<form>${head('예산 기간')}<p>월급날처럼 예산을 새로 시작할 날을 골라 주세요.</p><label class="f">매달 시작하는 날<select id="d-ps" data-f="ps">${[...Array(31)].map((_,q)=>`<option value="${q+1}" ${c.s===q+1?'selected':''}>${q===30?'말일':q+1+'일'}${q?'':' (달력 그대로)'}</option>`).join('')}</select></label><div class="chips">${[1,10,15,20,25,31].map(q=>chip('pers',q,c.s===q,dayN(q))).join('')}</div>
 <label style="display:flex;gap:10px;align-items:center"><input type="checkbox" id="d-pw" data-f="pw" ${c.w?'checked':''}> 주말이나 공휴일이면 앞 평일에 시작하기</label>
 ${c.s>1?`<div class="f"><span class="mu">예산 이름</span><div class="chips">${chip('pern','e',c.n==='e','끝나는 달로')}${chip('pern','s',c.n==='s','시작하는 달로')}</div></div>`:''}
 <div class="al" style="margin:0;display:block"><b>이렇게 나뉘어요</b><ul style="margin:6px 0 0;padding-left:18px">${k.slice(i,i+3).map(m=>`<li>${mn(m)} 예산: ${span(...P[m])}</li>`).join('')}</ul></div><p class="mu">예산만 이 기간으로 계산해요. 월간, 통계, 자산은 달력의 달 그대로이고, 적은 기록도 바뀌지 않아요.</p>${foot('')}</form>`},
fb(x){return `<form>${head('피드백 쓰기')}<p class="mu">편하게 적고 <b>복사하기</b>를 누른 다음, 이 링크를 보내 준 사람에게 붙여 넣어 보내 주세요. 가계부에 적은 기록은 들어가지 않아요.</p>${[['a1','좋았던 점'],['a2','불편하거나 헷갈린 점'],['a3','있었으면 하는 기능']].map(([k,t])=>`<label class="f">${t}<textarea id="d-${k}" data-f="${k}" rows="3">${esc(x[k])}</textarea></label>`).join('')}<p class="err" id="de" role="alert"></p><div class="foot"><span class="sp"></span><button type="button" class="btn r" data-act="fbcopy">복사하기</button></div></form>`},
wipe(){return `<form>${head('모두 지우기')}<p>이 브라우저에 저장된 기록과 자산, 설정을 모두 지우고 처음 화면으로 돌아가요. <b>되돌릴 수 없어요.</b></p><div class="foot"><span class="sp"></span><button type="button" class="btn g" data-act="close">취소</button><button type="button" class="btn bo" data-act="wipego">모두 지우기</button></div></form>`},
restore(){if(!RS)return `<form>${head('복원')}<p>파일을 다시 골라 주세요.</p></form>`;const a=count(RS.data),b=count(dump());return `<form>${head('백업에서 복원')}<p><b>${esc(RS.at||'날짜 모름')}</b>에 저장한 백업이에요.</p><div class="hin"><div><b>지금</b><span>기록 ${b.tx}건</span><span>자산 ${b.as}개 · 프로젝트 ${b.pj}개</span></div><div class="ti"><b>복원하면</b><span>기록 ${a.tx}건</span><span>자산 ${a.as}개 · 프로젝트 ${a.pj}개</span></div></div>${ST.length?'<p>지금 내용이 백업한 때로 <b>모두 바뀌어요.</b> 백업한 뒤에 적은 기록은 사라져요.</p>':''}${RS.bad?`<p class="err">읽을 수 없는 항목 ${RS.bad}개는 빼고 복원해요.</p>`:''}<p class="mu">끝날 때까지 이 화면을 닫지 마세요. 복원한 뒤 내보내기 화면에서 되돌릴 수 있지만, 가계부를 닫거나 새로고침하면 되돌릴 수 없어요.</p><p class="err" id="de" role="alert"></p><div class="foot"><span class="sp"></span><button type="button" class="btn g" data-act="close">취소</button><button type="button" class="btn r" data-act="rsgo">복원하기</button></div></form>`},
budget(x){const m=mn(x.ym),pm=prevM(x.ym),l=pm?budSpent(pm):{};return `<form>${head(m+' 예산')}<p class="mu">${custom()?span(...PER[x.ym])+'에 쓸 돈이에요. ':''}${m}부터 다음에 바꿀 때까지 매달 똑같이 적용돼요. 지난달까지의 예산은 바뀌지 않아요.</p>${amtF({a:x.t},'한 달 전체 예산 · 내가 쓸 수 있는 돈').replace('data-auto','').replace('data-f="a"','data-f="bt"').replace('font-size:24px','font-size:20px').replace('placeholder="0"','placeholder="선택"')}<p class="mu" style="margin-top:-8px">직접 적는 칸이에요. 비워 두면 아래의 분류별 합계가 한 달 예산이 돼요.</p><div class="al" style="margin:0;position:sticky;top:8px;z-index:1"><div id="d-bh" style="flex:1">${budHint(x)}</div></div><div>${CAT.expense.filter(c=>c.id!=='eprj'&&(!c.h||x.c[c.id])).map(c=>`<div class="ar" style="grid-template-columns:minmax(0,1fr) minmax(0,150px);padding:6px 2px"><span class="nm">${emo(c.id)} ${esc(c.n)}${l[c.id]?`<small>지난달 ${won(l[c.id])}원</small>`:''}</span><input class="amt" id="d-b-${esc(c.id)}" data-b="${esc(c.id)}" inputmode="numeric" autocomplete="off" value="${x.c[c.id]?won(x.c[c.id]):''}" placeholder="–" aria-label="${esc(c.n)} 예산"></div>`).join('')}</div><p class="mu">분류 수정은 <span class="pho">더보기-</span>설정에서 가능합니다.</p>${foot('')}</form>`},
refund(x){const t=TM[x.of];return `<form>${head(x.id?'환불 수정':'환불')}<p>${t?`${emo(t.c)} <b>${esc(t.n||sn(t)||cn(t.c))}</b> · ${kd(t.d)} · ${won(t.a)}원`:'원래 지출을 찾을 수 없어요.'}</p><div class="fg"><label class="f">환불받은 날<input type="date" id="d-d" data-f="d" min="${t?t.d:MIN}" max="${MAX}" value="${x.d}"></label>${amtF(x,'환불받은 금액')}</div><div class="chips"><button type="button" class="chip" data-act="rfall">남은 금액 전부 (${won(rfMax(x))})</button></div><label class="f">돌려받은 자산<select id="d-s" data-f="s">${aopts(x.s)}</select></label>
 <p class="mu">환불한 만큼 ${t?+t.d.slice(5,7)+'월의 ':''}총지출과 ${t?esc(cn(t.c)):'분류'} 합계가 줄어요. 총수입에는 넣지 않아요.</p>${foot(x.id?'<button type="button" class="btn g" data-act="rfdel">삭제</button>':'')}</form>`},
proj(x){return `<form>${head(x.id?'프로젝트 수정':'새 프로젝트')}<label class="f">이름<input id="d-n" data-f="n" data-auto autocomplete="off" value="${esc(x.n)}" placeholder="예: 결혼 준비"></label>${amtF(x,'총예산').replace('data-auto','').replace('data-f="a"','data-f="b"').replace(/value="[^"]*"/,`value="${x.b?won(x.b):''}"`)}
 <div class="f"><span class="mu">예산 항목 (선택)</span>${x.items.map((q,i)=>`<div class="pir"><input id="d-in${i}" data-it="n" data-i="${i}" autocomplete="off" value="${esc(q.n)}" placeholder="항목 (예: 예식장)" aria-label="항목 이름"><input class="amt" id="d-ib${i}" data-it="b" data-i="${i}" inputmode="numeric" value="${q.b?won(q.b):''}" placeholder="예산" aria-label="항목 예산"><button type="button" class="ic" data-act="pidel" data-i="${i}" aria-label="항목 빼기">✕</button></div>`).join('')}<div><button type="button" class="chip add" data-act="piadd">+ 항목</button></div><p class="mu" id="d-isum">${itSum(x)}</p></div>
 <div class="f"><span class="mu">함께 돈을 내는 사람 (선택)</span>${x.who.map((w,i)=>`<div class="acts" style="flex-wrap:nowrap"><input id="d-wh${i}" data-wh="${i}" autocomplete="off" maxlength="30" value="${esc(w.n)}" placeholder="예: 배우자, 부모님" aria-label="사람 이름">${TX.some(t=>t.by===w.id)?'<span class="mu" style="flex:none">기록 있음</span>':`<button type="button" class="ic" data-act="pwdel" data-i="${i}" aria-label="사람 빼기">✕</button>`}</div>`).join('')}<div><button type="button" class="chip add" data-act="pwadd">+ 사람</button></div></div>
 <div class="fg"><label class="f">시작일 (선택)<input type="date" id="d-d1" data-f="d1" value="${esc(x.d1)}"></label><label class="f">목표일 (선택)<input type="date" id="d-d2" data-f="d2" value="${esc(x.d2)}"></label></div><label class="f">메모<input id="d-m" data-f="m" autocomplete="off" value="${esc(x.m)}"></label>${foot(x.id&&!pjUsed(x.id)?'<button type="button" class="btn g" data-act="pdel">삭제</button>':'')}</form>`},
rate(x){const l=satOf(TX.filter(t=>t.d.startsWith(x.ym))).no;return `<form>${head(+x.ym.slice(5)+'월 만족도 고르기')}${l.length?`<p class="mu">남은 지출 ${l.length}건. 누르면 바로 저장돼요.</p><div>${l.map(t=>`<div class="rt"><span class="nm">${emo(t.c)} ${esc(t.n||cn(t.c))}<small>${kd(t.d)} · ${won(expOf(t))}원</small></span><span class="sat">${Object.entries(SAT).map(([k,[e,n]])=>`<button type="button" class="chip s${k}" data-act="rset" data-id="${esc(t.id)}" data-v="${k}">${e} ${n}</button>`).join('')}</span></div>`).join('')}</div>`:'<p class="empty">이 달 지출의 만족도를 모두 골랐어요.</p>'}</form>`},
more2(){return `<form>${head('더보기')}<div class="more">${NAV.filter(n=>!['today','list','assets','stats'].includes(n[0])).map(([v,n])=>lnk(v,n)).join('')}<button type="button" data-act="favs">${ic('star')}자주 쓰는 지출</button>${BETA?`<button type="button" data-act="fb">${ic('talk')}피드백 쓰기</button>`:''}</div></form>`},
bell(){const due=atToday(recDue),b=badSet(),t0=clamp(today()),up=recTodo(add(t0,1),clamp(add(t0,7))),li=l=>l.map(r=>`<div class="ar" style="grid-template-columns:minmax(0,1fr) auto"><span class="nm">${esc(r.n)}<small>${kd(r.date)}</small></span><span class="num">${r.amt?won(r.amt)+'원':''}</span></div>`).join('');
 return `<form>${head('챙길 일')}${b.length||FREE.length?`<div class="al w" style="margin:0"><span><b>정산이 맞지 않아요.</b> ${b.length+FREE.length}건을 확인해 주세요.</span><a class="btn sm" href="#settle">정산 확인</a></div>`:''}${due.length?`<div><div class="acts"><h2 style="flex:1">지금 입력할 정기 항목</h2><a class="btn sm" href="#today">입력하러 가기</a></div>${li(due)}</div>`:''}${up.length?`<div><h2>앞으로 7일 안에</h2>${li(up)}</div>`:''}${b.length||FREE.length||due.length||up.length?'':'<p class="empty">지금은 챙길 일이 없어요.</p>'}${!BETA&&TX.length>20&&(!COL.conf.get('bk')?.d||(D(today())-D(COL.conf.get('bk').d))/864e5>30)?`<div class="al" style="margin:0"><span>${COL.conf.get('bk')?.d?'백업한 지 한 달이 넘었어요.':'아직 백업한 적이 없어요.'}</span><a class="btn sm" href="#export">백업하기</a></div>`:''}</form>`},
favs(){const h=favHints();return `<form>${head('자주 쓰는 지출')}<div>${FV.map((f,i)=>`<div class="ar" style="grid-template-columns:minmax(0,1fr) auto"><span class="nm"><b>${esc(f.n)}</b><small>${esc(cn(f.c))} · ${esc(an(f.s))}${f.a?' · '+won(f.a)+'원':''}</small></span><span class="acts" style="grid-column:auto"><button type="button" class="ic" aria-label="위로" data-act="fmove" data-i="${i}" data-n="-1" ${i?'':'disabled'}>▲</button><button type="button" class="ic" aria-label="아래로" data-act="fmove" data-i="${i}" data-n="1" ${i<FV.length-1?'':'disabled'}>▼</button><button type="button" class="ic" data-act="fedit" data-id="${esc(f.id)}">수정</button></span></div>`).join('')||'<p class="empty">아직 등록한 항목이 없어요.</p>'}</div>
 ${h.length?`<div class="f"><span class="mu">기록에 여러 번 나온 지출 (누르면 등록돼요)</span><div class="chips">${h.map(v=>`<button type="button" class="chip" data-act="fhint" data-id="${esc(v.t.id)}">+ ${esc(v.t.n||cn(v.t.c))} <span class="mu">${v.q}번</span></button>`).join('')}</div></div>`:''}<div class="foot"><span class="sp"></span><button type="button" class="btn r" data-act="fnew">+ 새로 추가</button></div></form>`},
fav(x){return `<form>${head(x.id?'자주 쓰는 지출 수정':'자주 쓰는 지출 추가')}<label class="f">내용<input id="d-n" data-f="n" data-auto autocomplete="off" value="${esc(x.n)}" placeholder="예: 아메리카노"></label>${amtF(x,'금액 (매번 다르면 비워 두세요)').replace('data-auto','')}${asF(x)}${cats('expense',x)}<label class="f">태그<input id="d-g" data-f="g" autocomplete="off" value="${esc(x.g)}" placeholder="띄어쓰기로 여러 개"></label>${foot(x.id?'<button type="button" class="btn g" data-act="fdel">삭제</button>':'')}</form>`},
tx(x){const e=!!x.id,o=x.k==='out',s0=x.c==='settle'&&x.k==='in',cand=Object.values(SET).filter(s=>s.want!==s.got||s.t.id===x.sl).sort((a,b)=>a.t.d<b.t.d?1:-1);
 return `<form>${head(e?'기록 수정':'새 기록')}${x.ln?`<div class="al" style="margin:0"><span>한 번에 낸 ${won(grp(x).reduce((a,q)=>a+q.a,0))}원 중 한 줄이에요. 날짜와 자산은 묶음에서 고쳐요.</span><button type="button" class="btn sm" data-act="gedit">묶음 전체 고치기</button></div>`:x.grp?'':seg(x.k)}${o&&!e&&!x.sp&&FV.length?`<div class="f"><button type="button" class="pickb" id="d-fo" data-act="dfo" aria-expanded="${!!x.fo}"><span>자주 쓰는 지출에서 고르기</span><span aria-hidden="true">${x.fo?'▲':'▼'}</span></button>${x.fo?`<div class="favs">${FV.map(f=>favChip(f,'dfuse')).join('')}</div>`:''}</div>`:''}<div class="fg"><label class="f">날짜<input type="date" id="d-d" data-f="d" min="${MIN}" max="${MAX}" value="${x.d}"></label>${amtF(x)}</div>
 <div class="chips">${[1000,5000,10000,50000,100000].map(n=>`<button type="button" class="chip" data-act="dplus" data-n="${n}">+${sh(n)}</button>`).join('')}<button type="button" class="chip" data-act="dplus" data-n="0">지우기</button></div>
 ${x.by?'':asF(x)}
 ${x.k==='out'?`<div id="d-ch">${chBox(x)}</div>`:''}
 ${x.k==='tr'?'':(x.sp?spBox(x):cats(o?'expense':'income',x))}${o&&!x.by?`<div class="subs" style="margin-top:-6px">${x.sp?'':`<button type="button" class="chip ${x.gv?'on':''}" data-act="dgv" aria-pressed="${!!x.gv}">사준 것</button>`}${x.ln?'':`<button type="button" class="chip ${x.pt?'on':''}" data-act="dpt" aria-pressed="${!!x.pt}">포인트 적립</button>`}${x.ln||x.sp?'':'<button type="button" class="chip add" data-act="spon">나눠 적기</button>'}</div><div id="d-pt">${ptBox(x)}</div>`:''}${o?`<p class="mu" id="d-bud" style="margin-top:-8px">${budMsg(x)}</p>`:''}
 ${x.k==='tr'?'<p class="mu">출금 자산에서는 나간 돈, 입금 자산에서는 들어온 돈으로 자동 기록돼요. 총수입·총지출에는 넣지 않아요.</p>':x.sp?'':`<label class="f">내용<input id="d-n" data-f="n" autocomplete="off" value="${esc(x.n)}" placeholder="무엇에 관한 기록인가요"></label>`}
 ${o&&!x.by?`<div class="f"><span class="mu">만족도 (나중에 골라도 돼요)</span><div class="sat">${Object.entries(SAT).map(([k,[e,n]])=>`<button type="button" class="chip s${k} ${x.f===k?'on':''}" data-act="df" data-v="${k}" aria-pressed="${x.f===k}">${e} ${n}</button>`).join('')}</div></div>`:''}
 ${o&&!x.sp&&!x.by?`<label id="d-fvl" style="display:${isFav(x)?'none':'flex'};gap:10px;align-items:center"><input type="checkbox" id="d-fv" data-f="fv" ${x.fv?'checked':''}> 자주 쓰는 지출에도 등록</label>`:''}
 ${o&&x.sp?'<p class="mu">돌려받을 돈이 있는 줄은 저장한 뒤 그 줄을 눌러 정산을 적어 주세요.</p>':''}${o&&!x.sp&&!x.by?`<div class="box"><label style="display:flex;gap:10px;align-items:center"><input type="checkbox" id="d-so" data-f="so" ${x.so?'checked':''}> 돌려받을 돈이 있어요 (정산)</label>${x.so?`<div class="acts"><label class="f" style="flex:1">정산할 금액<input class="amt" id="d-st" data-f="st" inputmode="numeric" value="${x.st?won(x.st):''}" placeholder="0"></label><button type="button" class="btn g sm" data-act="dst" style="align-self:end">전액</button></div><p class="mu" id="d-my">${myMsg(x)}</p>`:''}</div>`:''}
 ${s0?`<div class="box"><label class="f">어느 지출의 정산인가요<select id="d-sl" data-f="sl"><option value="">나중에 연결</option>${cand.map(s=>`<option value="${esc(s.t.id)}" ${s.t.id===x.sl?'selected':''}>${kd(s.t.d)} ${esc(s.t.n||cn(s.t.c))} · 남은 ${won(s.want-s.got)}원</option>`).join('')}</select></label><p class="mu">정산으로 받은 돈은 잔액에만 더하고 총수입에는 넣지 않아요.</p></div>`:''}
 <label class="f">태그<input id="d-g" data-f="g" autocomplete="off" value="${esc(x.g)}" placeholder="띄어쓰기로 여러 개 (예: 여행 팀모임)"></label>${tagChips(x)}
 ${foot(e?'<button type="button" class="btn g" data-act="ddel">삭제</button><button type="button" class="btn g" data-act="dcopy">복사</button>'+(o&&!x.sp&&!x.by?'<button type="button" class="btn g" data-act="refund">환불</button>':''):'',e?'':'<button type="button" class="btn g" data-act="dmore">저장하고 하나 더</button>')}</form>`},
asset(x){const s=ST.find(s=>s.id===x.sid)||ST[ST.length-1];return `<form>${head(x.id?'자산 수정':'자산 추가')}<div class="f"><span class="mu">종류</span><div class="chips">${TYPES.map(t=>`<button type="button" class="chip ${x.ty===t?'on':''}" data-act="dty" data-v="${t}">${t}</button>`).join('')}</div></div><label class="f">이름<input id="d-n" data-f="n" data-auto value="${esc(x.n)}" placeholder="예: 국민 체크카드"></label>
 <label class="f">${DEBT(x.ty)?'갚을 금액':'시작금액'} (${kd(s.d)} 시작점 기준)<input class="amt" id="d-o" data-f="o" inputmode="text" value="${esc(x.o)}" placeholder="0"></label><label class="f">메모<input id="d-m" data-f="m" value="${esc(x.m)}"></label>
 ${x.id?`<label style="display:flex;gap:10px;align-items:center"><input type="checkbox" id="d-h" data-f="h" ${x.h?'checked':''}> 숨기기 (기록과 잔액은 그대로 남아요)</label>`:''}
 ${foot(x.id&&!TX.some(t=>t.s===x.id||t.t===x.id)&&![...RC,...FV].some(t=>t.s===x.id||t.t===x.id)?'<button type="button" class="btn g" data-act="adel">삭제</button>':'')}</form>`},
start(x){return `<form>${head(x.id?'시작점 수정':'새 시작점으로 재설정')}${x.id?'':'<p>이 날짜부터 잔액을 새로 계산해요. 이전 기록과 이전 잔액은 바뀌지 않아요.</p>'}<div class="fg"><label class="f">시작일<input type="date" id="d-d" data-f="d" min="${MIN}" max="${MAX}" value="${x.d}"></label><label class="f">메모<input id="d-m" data-f="m" value="${esc(x.m)}" placeholder="예: 6월부터 다시"></label></div>
 <div class="acts"><span class="mu" style="flex:1">그날을 시작할 때 실제로 있는 금액을 적어 주세요.</span>${x.id?'':'<button type="button" class="ic" data-act="sfill">계산된 잔액 넣기</button><button type="button" class="ic" data-act="szero">모두 0</button>'}</div>
 <div>${A.filter(a=>!a.h||x.o[a.id]).map(a=>`<div class="ar" style="grid-template-columns:minmax(0,1fr) minmax(0,170px)"><span class="nm">${esc(a.n)}<small>${a.t}${DEBT(a.t)?' · 갚을 금액':''}</small></span><input class="amt" id="d-o-${esc(a.id)}" data-o="${esc(a.id)}" inputmode="text" value="${esc(x.o[a.id]??'')}" placeholder="0" aria-label="${esc(a.n)} 금액"></div>`).join('')}</div>${foot('')}</form>`},
recur(x){return `<form>${head(x.id?'정기 항목 수정':'정기 항목 추가')}${seg(x.k)}<label class="f">이름<input id="d-n" data-f="n" data-auto value="${esc(x.n)}" placeholder="예: 통신비"></label><div class="fg"><label class="f">매월<select id="d-day" data-f="day">${[...Array(31)].map((_,i)=>`<option value="${i+1}" ${+x.day===i+1?'selected':''}>${i===30?'말일 (31일)':i+1+'일'}</option>`).join('')}</select></label>${amtF(x,'기본 금액').replace('data-auto','')}</div>${asF(x)}${x.k==='tr'?'':cats(x.k==='out'?'expense':'income',x)}<label class="f">태그<input id="d-g" data-f="g" value="${esc(x.g)}" placeholder="띄어쓰기로 여러 개"></label>
 ${x.id?'<p class="mu">여기서 바꾼 내용은 앞으로 입력할 때 적용되고, 이미 입력한 기록은 바뀌지 않아요.</p>':''}${foot(x.id?'<button type="button" class="btn g" data-act="rdel">삭제</button>':'')}</form>`}
};
const myMsg=x=>`총지출에는 내 몫 ${won(Math.max(0,(x.a||0)-(x.st||0)-(x.id?rfOf(x.id):0)))}원만 들어가요.`;
const tagChips=x=>{const m={};for(const t of TX)for(const g of t.g||[])m[g]=(m[g]||0)+1;const l=Object.entries(m).sort((a,b)=>b[1]-a[1]).slice(0,8);return l.length?`<div class="chips">${l.map(([g])=>`<button type="button" class="chip" data-act="dg" data-v="${esc(g)}">#${esc(g)}</button>`).join('')}</div>`:''};
function paint(){if(!DL)return;setTimeout(()=>{if(DL?.kind==='tx'&&DL.x.ln)for(const i of['#d-d','#d-s']){const e=$(i);if(e)e.disabled=true}},0);const y=dlg.scrollTop;const ti=dlg.contains(TE);dlg.innerHTML=DLG[DL.kind](DL.x);if(ti)dlg.append(TE);dlg.scrollTop=y;F0().onsubmit=e=>{e.preventDefault();save(false)}}
const ofoc=(k,d)=>{const e=n=>document.getElementById(k+n+d.id),b=e(d.n);(b&&!b.disabled?b:e(-d.n))?.focus({preventScroll:true})};
const lastAsset=k=>{for(let i=TX.length-1,b=null;i>=0;i--)if(TX[i].k===k&&AM[TX[i].s]&&!AM[TX[i].s].h){let t=TX[i];for(const q of TX)if(q.k===k&&(q.u||0)>(t.u||0)&&AM[q.s]&&!AM[q.s].h)t=q;return t.s}return A.find(a=>!a.h)?.id||''};
const newTx=o=>({k:'out',d:['day','week','month'].includes(view)&&(view==='day'||!(today()>=MIN&&today().slice(0,7)===cur.slice(0,7)))?cur:clamp(today()),a:0,c:'',n:'',g:'',st:0,so:false,sl:'',t:'',...o,s:o?.s||lastAsset(o?.k||'out')});
const editTx=t=>({...t,g:(t.g||[]).join(' '),so:t.st>0,n:t.n||'',c:t.c||'',t:t.t||'',sl:t.sl||'',...(chOf(ck(t))?{cg:true,ca:chOf(ck(t)).a,cf:chOf(ck(t)).s}:{cg:false}),...(ptOf(ck(t))?{pt:true,pta:ptOf(ck(t)).a,pts:ptOf(ck(t)).s}:{}),cgt:true,cat:true,ln:!!grp(t)});
const grpTx=gp=>{const l=GP[gp],t=l[0],x=editTx({...t,a:l.reduce((a,q)=>a+q.a,0)}),c=chOf(gp);return{...x,ln:false,so:false,st:0,grp:true,sp:l.map(q=>({id:q.id,a:q.a,c:q.c,sc:q.sc||'',n:q.n||'',gv:!!q.gv,t:true})),g:[...new Set(l.flatMap(q=>q.g||[]))].join(' '),...(c?{cg:true,ca:c.a,cf:c.s}:{cg:false})}};
const crd=(a,v)=>DEBT(a)?-v:v;const opStr=(ty,v)=>v?won(crd(ty,v)):'';
const fail=m=>{const e=$('#de');if(e)e.textContent=m;return false};
const okd=d=>d>=MIN&&d<=MAX;
async function writeTx(x,old){const id=x.id||nid(),rec={k:x.k,d:x.d,a:x.a,s:x.s,g:Array.isArray(x.g)?x.g:tagsOf(x.g),u:Date.now(),u0:old?.u0||old?.u||Date.now()};
 if(x.k==='tr'){rec.t=x.t;if(x.cx)rec.cx=x.cx}else{rec.c=x.c;if(x.sc&&SM[x.sc]?.p===x.c){rec.sc=x.sc;if(x.k==='out'&&itOf(x))rec.pi=x.pi;if(x.by&&pjOf(x)?.who?.some(w=>w.id===x.by)){rec.by=x.by;rec.s=''}}rec.n=(x.n||'').trim()}if(x.k==='out'&&x.st>0&&x.so!==false)rec.st=x.st;if(x.k==='out'&&SAT[x.f])rec.f=x.f;if(x.k==='in'&&x.c==='settle'&&x.sl)rec.sl=x.sl;if(x.k==='in'&&(x.c==='refund'||x.c==='point')&&x.of)rec.of=x.of;if(x.k==='out'&&x.gv)rec.gv=1;if(x.k==='out'&&x.gp)rec.gp=x.gp;if(x.u0n&&!old)rec.u0=x.u0n;if(x.r){rec.r=x.r;rec.rm=x.rm}
 const c='tx-'+x.d.slice(0,7);await put(c,id,rec);if(old&&old.col!==c)await del(old.col,id);return id}
const favRec=x=>({n:(x.n||'').trim()||sn(x)||cn(x.c),a:x.a||0,c:x.c,...(x.sc?{sc:x.sc}:{}),s:x.s,g:tagsOf(x.g),ord:x.ord??Date.now()});
const pjUsed=id=>[...TX,...RC,...FV].some(t=>isPrj(t.c)&&t.sc?.slice(2)===id);
let saving=false;
async function save(more){if(!DL||saving||['favs','rate','aord','more2','bell','restore','fb','wipe'].includes(DL.kind))return;const{kind,x}=DL;let job;
 if(kind==='tx'||kind==='recur'||kind==='fav'){
  if(kind==='tx'&&!okd(x.d))return fail(`날짜는 ${YEAR}년 안에서 골라 주세요.`);
  if(kind!=='tx'&&!x.n.trim())return fail('이름을 적어 주세요.');
  if(!(x.a>0)&&kind==='tx')return fail('금액을 적어 주세요.');
  if(kind==='tx'&&x.sp){if(x.sp.some(q=>!q.c))return fail('줄마다 분류를 골라 주세요.');if(x.sp.some(q=>!(q.a>0)))return fail('금액이 빈 줄이 있어요.');const t=x.sp.reduce((a,q)=>a+q.a,0);if(t!==x.a)return fail(`나눈 금액의 합계가 ${won(t)}원이에요. 결제한 ${won(x.a)}원과 맞춰 주세요.`);const w=x.sp.find(q=>q.id&&TM[q.id]&&q.a<(TM[q.id].st||0)+rfOf(q.id));if(w)return fail(`정산이나 환불한 금액보다 작은 줄이 있어요. (${won(w.a)}원)`)}
  if(x.k!=='tr'&&!x.sp&&!x.c){x.co=true;paint();return fail('분류를 골라 주세요.')}if(x.k!=='tr'&&!x.sp&&isPrj(x.c)&&!pjOf(x))return fail('어느 프로젝트인지 골라 주세요.');if(x.by&&x.id&&rfOf(x.id))return fail('환불이 있는 지출이에요. 환불을 먼저 삭제해 주세요.');if(!x.s&&!x.by)return fail(x.k==='tr'?'출금 자산을 골라 주세요.':'자산을 골라 주세요.');
  if(x.k==='tr'){if(!x.t)return fail('입금 자산을 골라 주세요.');if(x.t===x.s)return fail('출금 자산과 입금 자산이 같아요.')}
  if(kind==='tx'){if(x.k==='out'&&x.so){if(!(x.st>0))return fail('정산할 금액을 적거나 정산 체크를 꺼 주세요.');if(x.st>x.a)return fail('정산할 금액이 지출 금액보다 커요.')}
   if(!x.sp&&x.id&&rfOf(x.id)){if(x.k!=='out')return fail('환불이 있는 지출이에요. 환불을 먼저 삭제해 주세요.');if(x.a-(x.so?x.st:0)<rfOf(x.id))return fail(`이미 환불받은 ${won(rfOf(x.id))}원보다 작게 적을 수 없어요.`)}const ch=isCh(x)&&x.cg;if(ch){if(!(x.ca>0))return fail('충전한 금액을 적거나 충전 체크를 꺼 주세요.');if(!x.cf)return fail('어디에서 충전했는지 골라 주세요.');if(x.cf===x.s)return fail('충전한 곳과 충전머니가 같아요.')}
   const pt=x.k==='out'&&!x.by&&!x.ln&&x.pt;if(pt){if(!(x.pta>0))return fail('적립된 포인트를 적거나 포인트 적립을 꺼 주세요.');if(x.pts==='+'&&!(x.ptn||'').trim())return fail('새 포인트의 이름을 적어 주세요.')}
   job=async()=>{const id=x.id||(x.nid||=nid()),key=x.gp||id,c0=chOf(key);
    if(!x.ln){if(ch)await writeTx({id:key+'-c',k:'tr',d:x.d,a:x.ca,s:x.cf,t:x.s,g:c0?.g||[],cx:key},c0);else if(c0)await del(c0.col,c0.id)}
    if(x.sp){const t0=Date.now();let i=0;for(const q of x.sp){const old=TM[q.id]||null,b=old||{};q.nid=q.id||q.nid||(i===0&&!TM[key]?key:key+'-'+nid());await writeTx({...b,k:'out',id:q.nid,gp:key,d:x.d,s:x.s,g:x.g,a:q.a,c:q.c,sc:q.sc,n:q.n,gv:q.gv,pi:b.sc===q.sc?b.pi:'',f:x.ft||!old?x.f:b.f,u0n:t0+i},old);i++}}
    else await writeTx({...x,id},x.id?TM[x.id]:null);
    if(!x.ln){const p0=ptOf(key);if(pt){let s=x.pts;if(s==='+'){s=x.pnid||=nid();await put('assets',s,{t:'포인트',n:x.ptn.trim(),m:'',ord:Date.now()})}const q=x.sp?.[0]||x;await writeTx({id:key+'-p',k:'in',c:'point',d:x.d,a:x.pta,s,g:p0?.g||[],of:key,n:(q.n||'').trim()||sn(q)||cn(q.c)},p0)}else if(p0)await del(p0.col,p0.id)}
    for(const d of x.drop||[]){const t=TM[d];if(t)await del(t.col,d)}
    if(x.k==='out'&&!x.sp&&x.fv&&!isFav(x))await put('fav',nid(),favRec(x))}}
  else if(kind==='fav')job=()=>put('fav',x.id||nid(),favRec(x));
  else job=()=>put('recur',x.id||nid(),{k:x.k,n:x.n.trim(),day:+x.day,a:x.a||0,s:x.s,g:tagsOf(x.g),...(x.k==='tr'?{t:x.t}:{c:x.c,...(x.sc?{sc:x.sc}:{})}),...(x.sk?{sk:x.sk}:{}),...(x.mv&&RC.find(r=>r.id===x.id)?.day===+x.day?{mv:x.mv}:{})})}
 if(kind==='budget'){const c={};for(const[k,v]of Object.entries(x.c))if(v)c[k]=v;job=async()=>{const v=(COL.conf.get('bud')?.v||[]).filter(q=>q.m!==x.ym);v.push({m:x.ym,t:x.t||0,c});v.sort((a,b)=>a.m<b.m?-1:1);await put('conf','bud',{v});COL.conf.set('bud',clean({v}));derive()}}
 if(kind==='period')job=async()=>{const v={s:+x.s,n:+x.s>1?x.n:'s',w:!!x.w};await put('conf','period',v);COL.conf.set('period',v);derive();draw()};
 if(kind==='refund'){const t=TM[x.of];if(!okd(x.d))return fail(`날짜는 ${YEAR}년 안에서 골라 주세요.`);if(t&&x.d<t.d)return fail('환불받은 날이 지출한 날보다 앞이에요.');if(!(x.a>0))return fail('금액을 적어 주세요.');if(x.a>rfMax(x))return fail(`환불은 ${won(rfMax(x))}원까지 적을 수 있어요.`);if(!x.s)return fail('자산을 골라 주세요.');job=()=>writeTx({...x,id:x.id||(x.nid||=nid()),k:'in',c:'refund',g:x.g||[]},x.id?TM[x.id]:null)}
 if(kind==='proj'){const n=x.n.trim();if(!n)return fail('이름을 적어 주세요.');if(PJ.some(p=>p.n===n&&p.id!==x.id))return fail('같은 이름의 프로젝트가 있어요.');if(x.items.some(q=>!q.n.trim()&&q.b))return fail('예산 항목의 이름을 적어 주세요.');if(x.who.some(w=>!w.n.trim()&&TX.some(t=>t.by===w.id)))return fail('기록이 있는 사람의 이름은 비울 수 없어요.');{const l=x.who.map(w=>w.n.trim()).filter(Boolean);if(l.includes('나')||new Set(l).size<l.length)return fail('사람 이름이 겹쳐요. "나"는 이미 들어 있어요.')}if(x.d1&&x.d2&&x.d1>x.d2)return fail('목표일이 시작일보다 앞이에요.');const id=x.id||nid();
  job=async()=>{const d={n,b:x.b||0,items:x.items.filter(q=>q.n.trim()).map(q=>({id:q.id,n:q.n.trim(),b:q.b||0})),who:x.who.filter(w=>w.n.trim()).map(w=>({id:w.id,n:w.n.trim()})),d1:x.d1||'',d2:x.d2||'',m:(x.m||'').trim(),ord:x.ord??Date.now(),...(x.done?{done:true}:{})};await put('proj',id,d);COL.proj.set(id,clean(d));derive();PO=id}}
 if(kind==='asset'){if(!x.n.trim())return fail('이름을 적어 주세요.');const s=ST.find(s=>s.id===x.sid),id=x.id||nid();job=async()=>{await put('assets',id,{t:x.ty,n:x.n.trim(),m:x.m.trim(),h:!!x.h,ord:x.ord??Date.now()});const v=crd(x.ty,num(x.o));if(((s.o||{})[id]||0)!==v)await put('starts',s.id,{...s,o:{...(s.o||{}),[id]:v}})}}
 if(kind==='start'){if(!okd(x.d))return fail(`날짜는 ${YEAR}년 안에서 골라 주세요.`);if(ST.some(s=>s.d===x.d&&s.id!==x.id))return fail('같은 날짜의 시작점이 이미 있어요.');const o={};for(const a of A){const v=num(x.o[a.id]);if(v)o[a.id]=crd(a.t,v)}job=()=>put('starts',x.id||nid(),{d:x.d,m:x.m.trim(),o})}
 saving=true;const b=$('#dsave');b.disabled=true;b.textContent='저장 중…';
 const ok=await guard(job);saving=false;if(!ok){if(b.isConnected){b.disabled=false;b.textContent='저장'}return}
 if(more){open('tx',newTx({k:x.k,d:x.d,s:x.s,t:x.k==='tr'?x.t:''}));toast('저장했어요.')}
 else{close();if(kind==='fav')open('favs',{});toast(kind==='tx'&&x.d<ST[0].d?'저장했어요. 첫 시작일보다 앞이라 잔액에는 들어가지 않아요.':'저장했어요.')}}
dlg.addEventListener('click',e=>{const a=e.target.closest('a[href^="#"]');if(!a)return;e.preventDefault();const h=a.getAttribute('href');close();if(location.hash===h)route();else location.hash=h});
/* 고른 칸이 따라오는 합계 상자에 가려지지 않게 */
dlg.addEventListener('focusin',e=>{if(!e.target.dataset.b)return;const go=()=>{const c=$('#d-bh')?.parentNode;if(!c||!e.target.isConnected)return;const d=c.getBoundingClientRect().bottom+10-e.target.getBoundingClientRect().top;if(d>0)dlg.scrollTop-=d};go();setTimeout(go,300)});
dlg.addEventListener('keydown',e=>{if(['d-cn','d-sn','d-nw'].includes(e.target.id)&&e.key==='Enter'){e.preventDefault();if(!e.isComposing)e.target.id==='d-nw'?ACT.dnwadd():e.target.id==='d-cn'?ACT.dcadd():ACT.dsadd()}});
dlg.addEventListener('input',e=>{const f=e.target.dataset.f,o=e.target.dataset.o,x=DL?.x;if(!x)return;
 if(f==='ps'){x.s=+e.target.value;x.n=autoName(x.s);return paint()}if(f==='pw'){x.w=e.target.checked;return paint()}if(e.target.dataset.wh){x.who[+e.target.dataset.wh].n=e.target.value;return}
 if(e.target.dataset.sp){const q=x.sp[+e.target.dataset.i],w=e.target.dataset.sp;if(w==='n')q.n=e.target.value;else if(w==='c'){const[c,sc]=e.target.value.split('|');q.c=c||'';q.sc=sc||''}else{q.a=Math.abs(num(e.target.value));q.t=true;e.target.value=q.a?won(q.a):'';spSync()}return}
 if(e.target.dataset.b||f==='bt'){const v=Math.abs(num(e.target.value));e.target.value=v?won(v):'';if(f==='bt')x.t=v;else x.c[e.target.dataset.b]=v;$('#d-bh').innerHTML=budHint(x);return}
 if(e.target.dataset.it){const q=x.items[+e.target.dataset.i];if(e.target.dataset.it==='n')q.n=e.target.value;else{q.b=Math.abs(num(e.target.value));e.target.value=q.b?won(q.b):''}$('#d-isum').textContent=itSum(x);return}
 if(o){x.o[o]=e.target.value;return}if(!f)return;
 if(f==='b'){x.b=Math.abs(num(e.target.value));e.target.value=x.b?won(x.b):'';$('#d-isum').textContent=itSum(x);return}
 if(f==='a'||f==='st'){x[f]=Math.abs(num(e.target.value));e.target.value=x[f]?won(x[f]):'';const m=$('#d-my');if(m)m.textContent=myMsg(x);if(f==='a')chDraw();else budDraw()}
 else if(f==='so'){x.so=e.target.checked;paint()}else if(f==='cg'){x.cg=e.target.checked;x.cgt=true;chDraw()}else if(f==='ca'){x.ca=Math.abs(num(e.target.value));x.cat=true;e.target.value=x.ca?won(x.ca):'';$('#d-cm').innerHTML=chMsg(x)}else if(f==='pta'){x.pta=Math.abs(num(e.target.value));e.target.value=x.pta?won(x.pta):''}else if(f==='pts'){x.pts=e.target.value;ptDraw();if(x.pts==='+')$('#d-ptn').focus()}else if(f==='h'||f==='fv')x[f]=e.target.checked;else{x[f]=e.target.value;if(f==='s'){x.cat=x.cat&&!!x.id;x.cf='';if(!x.id)x.cgt=false}if(f==='s'||f==='d')chDraw()}const v=f==='n'&&$('#d-fvl');if(v)v.style.display=isFav(x)?'none':'flex'});
dlg.addEventListener('change',e=>{if((e.target.dataset.f==='o'||e.target.dataset.o)&&e.target.value){const v=num(e.target.value);e.target.value=won(v);if(e.target.dataset.o)DL.x.o[e.target.dataset.o]=e.target.value;else DL.x.o=e.target.value}});

/* ───── 동작 ───── */
const putProj=(id,d)=>guard(async()=>{await put('proj',id,d);const{id:_,...o}=clean(d);COL.proj.set(id,o);derive()});
const setCats=f=>{const c=clean({income:CAT.income,expense:CAT.expense});f(c);for(const l of[c.income,c.expense])for(const q of l)if(isPrj(q.id))delete q.s;c.v=3;return guard(async()=>{await put('conf','cats',c);COL.conf.set('cats',c);derive()})};
const rput=async(r,ym)=>writeTx({id:'r-'+r.id+'-'+ym,k:r.k,d:r.date,a:r.amt,c:r.c,sc:r.sc,s:r.s,t:r.t,n:r.n,g:r.g||[],r:r.id,rm:ym},null);
const recPutAll=async l=>{const ok=l.filter(r=>r.amt>0&&okd(r.date));await guard(async()=>{for(const r of ok)await rput(r,r.ym)},`${ok.length}개를 입력했어요.`+(ok.length<l.length?` 금액이 없는 ${l.length-ok.length}개는 남겨 두었어요.`:''))};
const recMove=async(id,ym,d)=>{const{id:_,...o}=RC.find(r=>r.id===id);if((o.mv||{})[ym]===d)return;if(await guard(()=>put('recur',id,{...o,mv:{...(o.mv||{}),[ym]:d}}))){draw();if(d>cur&&['today','day'].includes(view))toast(`${kd(d)}로 옮겼어요. 그날 다시 보여 드릴게요.`)}};
const tog=(l,v)=>{const i=l.indexOf(v);i<0?l.push(v):l.splice(i,1)};
const clrBy=x=>{if(x.by){x.by='';x.s=x.s0||lastAsset(x.k)}delete x.nw};
const ACT={
 per(){open('period',PR)},pers(d){Object.assign(DL.x,{s:+d.v,n:autoName(+d.v)});paint()},pern(d){DL.x.n=d.v;paint()},
 dby(d){const x=DL.x;if(d.v){if(!x.by)x.s0=x.s;Object.assign(x,{by:d.v,s:'',so:false,st:0,cg:false,pt:false,gv:false,f:'',fv:false})}else clrBy(x);paint()},dnw(){DL.x.nw='';paint();$('#d-nw').focus()},
 async dnwadd(){const x=DL.x,p=pjOf(x),n=(x.nw||'').trim();if(!p)return;if(!n)return fail('이름을 적어 주세요.');const o=n==='나'?{id:''}:(p.who||[]).find(w=>w.n===n),id=o?o.id:'w'+nid();if(!o){const{id:pid,...q}=p;if(!await putProj(pid,{...q,who:[...(p.who||[]),{id,n}]}))return}if(DL?.x!==x)return;delete x.nw;ACT.dby({v:id})},
 pby(d){PB=d.v==='*'||PB===d.v?null:d.v;draw()},pwadd(){DL.x.who.push({id:'w'+nid(),n:''});paint();$('#d-wh'+(DL.x.who.length-1)).focus()},pwdel(d){DL.x.who.splice(+d.i,1);paint()},
 fb(){open('fb',{a1:'',a2:'',a3:'',from:NAV.find(n=>n[0]===view)?.[1]||''})},
 async fbcopy(){const x=DL.x,l=[['좋았던 점',x.a1],['불편하거나 헷갈린 점',x.a2],['있었으면 하는 기능',x.a3]].filter(q=>q[1].trim());if(!l.length)return fail('한 칸이라도 적어 주세요.');const u=navigator.userAgent,t='[브랜치 가계부 베타 피드백]\n'+l.map(q=>q[0]+': '+q[1].trim()).join('\n')+`\n(보던 화면: ${x.from}, 기기: ${/iPhone|iPad/.test(u)?'아이폰·아이패드':/Android/.test(u)?'안드로이드':/Mac/.test(u)?'맥':'컴퓨터'})`;try{await navigator.clipboard.writeText(t);close();toast('복사했어요. 카톡이나 문자에 붙여 넣어 보내 주세요.')}catch{fail('복사하지 못했어요. 적은 내용을 직접 골라 복사해 주세요.')}},
 wipe(){open('wipe',{})},wipego(){try{for(const k of Object.keys(localStorage))if(k.startsWith(LK))localStorage.removeItem(k)}catch{}for(const n of NAMES)COL[n]=new Map();close();SU={d:clamp(today()),m:'',v:2,rows:[]};PO='';RSOLD=null;location.hash='';sync()},
 async sample(_,b){b.disabled=true;const ok=await restore(SAMPLE());if(ok){cur=clamp(today());go('today');sync();toast('예시 가계부를 열었어요. 마음껏 눌러 보세요.')}else b.disabled=false},
 dgv(){DL.x.gv=!DL.x.gv;paint()},
 spon(){const x=DL.x;if(x.id&&rfOf(x.id)&&!TM[x.id])return;const b={c:x.c,sc:x.sc||'',gv:false};x.sp=[{...b,id:x.id||'',a:0,n:x.n||'',t:false,gv:!!x.gv},{...b,a:0,n:'',t:false,gv:!x.gv}];x.co=false;if(x.id)x.sp[0].t=false;paint();$('#d-sa1').focus({preventScroll:true})},
 spoff(){const x=DL.x,q=x.sp[0];if(x.sp.slice(1).some(o=>o.id&&rfOf(o.id)))return fail('환불이 있는 줄이 있어요. 환불을 먼저 삭제해 주세요.');x.drop=[...(x.drop||[]),...x.sp.slice(1).map(o=>o.id).filter(Boolean)];if(q.id)x.id=q.id;const t=TM[x.id];Object.assign(x,{sp:null,grp:false,c:q.c,sc:q.sc,n:q.n,gv:q.gv,st:t?.st||0,so:t?.st>0,pi:t?.pi||''});paint()},
 spadd(){const l=DL.x.sp,p=l[l.length-1];l.push({c:p.c,sc:p.sc,gv:p.gv,a:0,n:'',t:false});paint();$('#d-sa'+(l.length-1)).focus({preventScroll:true})},
 spdel(d){const x=DL.x,q=x.sp[+d.i];if(q.id&&rfOf(q.id))return fail('환불이 있는 줄이에요. 환불을 먼저 삭제해 주세요.');if(q.id)x.drop=[...(x.drop||[]),q.id];x.sp.splice(+d.i,1);if(x.sp.every(o=>o.t))x.sp[0].t=false;paint()},
 spgv(d){DL.x.sp[+d.i].gv=!!d.v;paint()},speven(){const x=DL.x,n=x.sp.length,e=Math.floor((x.a||0)/n);if(!x.a)return fail('결제한 금액을 먼저 적어 주세요.');x.sp.forEach((q,i)=>{q.a=i?e:x.a-e*(n-1);q.t=!!i});paint()},
 gedit(){open('tx',grpTx(DL.x.gp))},givl(d){Object.assign(F,{q:'',k:'out',f:'',gv:true,as:[],cs:[],ss:[],from:d.ym+'-01',to:ymEnd(d.ym)});go('list')},
 async backup(_,b){if(!DLOK)return toast('베타를 링크로 열면 파일을 저장할 수 없어요.');const d=today(),o={app:'branch-ledger',v:1,at:d,data:dump()};b.disabled=true;try{const blob=new Blob([JSON.stringify(o)],{type:'application/json'}),fn=`브랜치 가계부 백업 ${d}.json`;window.__last={fn,blob};const dl=await USE?.('downloads');if(!dl)toast('이 화면에서는 파일을 저장할 수 없어요. 브라우저에서 열어 주세요.');else{await dl.save({filename:fn,data:blob});await guard(()=>put('conf','bk',{d}),'백업 파일을 저장했어요.')}}catch(e){if(e?.code!=='declined')toast('백업 파일을 저장하지 못했어요.')}finally{if(b.isConnected)b.disabled=false}},
 async rsgo(){if(!RS||saving)return;const q=RS,old=ST.length?dump():null,first=!ST.length;RS=null;close();saving=true;const ok=await restore(q.data);saving=false;if(old)RSOLD=old;if(ok){PO='';cur=clamp(today());toast('백업한 때로 복원했어요.');if(first)go('today')}sync()},
 async rsundo(){if(!RSOLD||saving)return;saving=true;const ok=await restore(RSOLD);saving=false;if(ok){RSOLD=null;toast('복원하기 전으로 되돌렸어요.')}sync()},
 bud(d){const b=budAt(d.ym);open('budget',{ym:d.ym,t:b?.t||0,c:{...(b?.c||{})}})}, help(){go('help')}, popen(d){PO=d.id;PB=null;draw();scrollTo(0,0)},pnew(){open('proj',{n:'',b:0,items:[],who:[],d1:'',d2:'',m:''})},pedit(d){const p=PM[d.id];open('proj',{b:0,d1:'',d2:'',m:'',...p,items:p.items||[],who:p.who||[]})},
 piadd(){DL.x.items.push({id:nid(),n:'',b:0});paint();$('#d-in'+(DL.x.items.length-1)).focus()},pidel(d){DL.x.items.splice(+d.i,1);paint()},
 pdone(d){const{id,...p}=PM[d.id];if(p.done)delete p.done;else p.done=true;putProj(id,p).then(ok=>ok&&toast(p.done?'완료한 프로젝트로 옮겼어요. 기록은 그대로 있어요.':'다시 진행 중으로 바꿨어요.'))},
 async pdel(){const{id,...p}=PM[DL.x.id];if(await guard(()=>del('proj',id))){PO='';close();toast('프로젝트를 삭제했어요.',()=>guard(()=>put('proj',id,p)))}},
 pnewtx(d){const o=d.k==='out',x=newTx({k:d.k,d:okd(today())?today():cur,c:o?'eprj':'iprj',sc:(o?'e~':'i~')+d.id});if(PB){x.by=PB;x.s0=x.s;x.s=''}open('tx',x)},plist(d){Object.assign(F,{q:'',k:'',f:'',gv:false,as:[],cs:['eprj','iprj'],ss:['e~'+d.id,'i~'+d.id],from:MIN,to:MAX,oc:true});go('list')},
 navp(d){if(view===d.v&&d.v==='proj'){PO='';draw()}else if(view===d.v){PH=!PH;draw()}},pgo(d){PD=false;go(view,d.d)},pday(){PD=!PD;draw()},more2(){open('more2',{})},bell(){open('bell',{})},find(){if(view==='list')$('#q').focus();else{go('list');setTimeout(()=>$('#q')?.focus(),80)}},
 mode(){const m=isDark()?'light':'dark';guard(()=>put('conf','ui',{...UI,mode:m}))},font(d){const u={...UI};if(d.f)u.font=d.f;else delete u.font;guard(()=>put('conf','ui',u))},setmode(d){const u={...UI};if(d.m)u.mode=d.m;else delete u.mode;guard(()=>put('conf','ui',u))},
 new(d){const o={};if(d.d)o.d=d.d;if(d.k)o.k=d.k;open('tx',newTx(o))},
 dpt(){const x=DL.x;x.pt=!x.pt;paint();if(x.pt)$('#d-pta')?.focus()},dpta(d){DL.x.pta=+d.n;ptDraw()},
 edit(d){let t=TM[d.id];if(!t)return;if(t.c==='point'){const q=TM[t.of]||GP[t.of]?.[0];if(q){t=q;if(grp(q))return open('tx',grpTx(q.gp))}}if(t.c==='refund')open('refund',{...t});else open('tx',editTx(t))},
 refund(){const t=TM[DL.x.id],n=clamp(today());if(!t)return;const left=expOf(t);if(!left)return fail('더 환불받을 금액이 없어요.');open('refund',{of:t.id,d:n<t.d?t.d:n,a:left,s:t.s,n:t.n||sn(t)||cn(t.c)})},rfall(){const x=DL.x;x.a=rfMax(x);paint()},
 async rfdel(){const t=TM[DL.x.id];if(t&&await guard(()=>del(t.col,t.id))){close();const{id,col,...q}=t;toast('환불을 삭제했어요.',()=>guard(()=>put(col,id,q)))}},close,today(){go(view,clamp(today()))},
 dk(d){const x=DL.x;if(x.k===d.v)return;clrBy(x);x.k=d.v;x.sp=null;x.gv=false;x.f='';x.c='';x.sc='';x.pi='';x.so2=false;x.co=false;x.cn='';x.so=false;x.st=0;x.sl='';paint()},df(d){const x=DL.x;x.ft=true;x.f=x.f===d.v?'':d.v;for(const b of dlg.querySelectorAll('[data-act=df]')){const o=b.dataset.v===x.f;b.classList.toggle('on',o);b.setAttribute('aria-pressed',o)}},
 rate(d){open('rate',{ym:d.ym})},rset(d){const t=TM[d.id];if(t)guard(()=>writeTx({...t,f:d.v},t))},satl(d){Object.assign(F,{q:'',k:'out',gv:false,as:[],cs:[],ss:[],f:d.v,from:d.ym+'-01',to:ymEnd(d.ym)});go('list')},
 dco(){DL.x.co=!DL.x.co;paint();$('#d-c').focus({preventScroll:true})},dpi(d){const x=DL.x;x.pi=x.pi===d.v?'':d.v;paint()},ds(d){const x=DL.x;x.sc=x.sc===d.v?'':d.v;x.pi='';clrBy(x);if(isPrj(x.c))return paint();for(const b of dlg.querySelectorAll('[data-act=ds]')){const o=b.dataset.v===x.sc;b.classList.toggle('on',o);b.setAttribute('aria-pressed',o)}},dso(){DL.x.so2=true;DL.x.sn='';paint();$('#d-sn').focus()},
 async dsadd(){const x=DL.x,k=x.k==='in'?'income':'expense',n=(x.sn||'').trim();if(!n){fail('새 이름을 적어 주세요.');return $('#d-sn').focus()}
  if(isPrj(x.c)){const p0=PJ.find(p=>p.n===n),pid=p0?p0.id:nid();if(!p0&&!await putProj(pid,{n,b:0,items:[],ord:Date.now()}))return;if(DL?.x!==x)return;x.sc=(k==='income'?'i~':'e~')+pid;x.pi='';clrBy(x);x.so2=false;x.sn='';paint();if(!p0)toast('프로젝트를 만들었어요. 예산은 프로젝트 메뉴에서 정할 수 있어요.');return}
  const old=(CM[x.c].s||[]).find(q=>q.n===n),id=old?old.id:'s'+nid(),c0=x.c;
  if((!old||old.h)&&!await setCats(c=>{const m=c[k].find(q=>q.id===c0);m.s=m.s||[];if(old)delete m.s.find(q=>q.id===id).h;else m.s.push({id,n})}))return;if(DL?.x!==x||x.c!==c0)return;x.sc=id;x.so2=false;x.sn='';paint()},
 dc(d){if(DL.x.c!==d.v){DL.x.sc=DL.x.pi='';clrBy(DL.x)}DL.x.so2=false;DL.x.c=d.v;DL.x.co=false;paint();$('#d-c').focus({preventScroll:true})},
 async dcadd(){const x=DL.x,k=x.k==='in'?'income':'expense',n=(x.cn||'').trim();if(!n){fail('새 분류 이름을 적어 주세요.');return $('#d-cn').focus()}
  const old=CAT[k].find(c=>c.n===n),id=old?old.id:'c'+nid();if((!old||old.h)&&!await setCats(c=>{if(old)delete c[k].find(q=>q.id===id).h;else c[k].push({id,n})}))return;
  if(DL?.x!==x)return;if(x.c!==id){x.sc='';clrBy(x)}x.so2=false;x.c=id;x.cn='';x.co=false;paint();$('#d-c').focus({preventScroll:true});if(!old)toast(`'${n}' 분류를 추가했어요.`)},
 pick(d){if(view!=='list')Object.assign(F,{q:'',k:'',f:'',gv:false,as:[],cs:[],ss:[],from:MIN,to:MAX});F.ss=[];if(d.c)F.cs=[d.c];else{F.cs=[];F.k='tr'}F.oc=!!d.c;go('list')},dty(d){DL.x.ty=d.v;paint()},
 dplus(d){const n=+d.n;DL.x.a=n?DL.x.a+n:0;$('#d-a').value=DL.x.a?won(DL.x.a):'';const m=$('#d-my');if(m)m.textContent=myMsg(DL.x);chDraw()},
 dca(d){DL.x.ca=+d.n;DL.x.cat=true;chDraw()},
 dst(){DL.x.st=DL.x.a;$('#d-st').value=won(DL.x.st);$('#d-my').textContent=myMsg(DL.x)},
 dg(d){const l=tagsOf(DL.x.g);tog(l,d.v);DL.x.g=l.join(' ');$('#d-g').value=DL.x.g},dmore(){save(true)},
 dfo(){DL.x.fo=!DL.x.fo;paint();$('#d-fo').focus({preventScroll:true})},dfuse(d){clrBy(DL.x);Object.assign(DL.x,{sp:null},favOf(FV.find(f=>f.id===d.id)),{fo:false,co:false});paint();$(DL.x.a?'#dsave':'#d-a').focus({preventScroll:true})},
 fuse(d){const x=newTx({k:'out',...favOf(FV.find(f=>f.id===d.id))});open('tx',x)},favs(){open('favs',{})},
 fnew(){open('fav',{k:'out',n:'',a:0,c:'',s:lastAsset('out'),g:''})},fedit(d){const f=FV.find(f=>f.id===d.id);open('fav',{...f,k:'out',g:(f.g||[]).join(' ')})},
 fhint(d){const t=TM[d.id];guard(()=>put('fav',nid(),favRec({...t,g:(t.g||[]).join(' ')})),'등록했어요.')},
 fmove(d){const g=FV.slice(),i=+d.i,j=i+ +d.n;if(!g[j])return;[g[i],g[j]]=[g[j],g[i]];guard(async()=>{for(let n=0;n<g.length;n++)if(g[n].ord!==n)await put('fav',g[n].id,{...g[n],ord:n})})},
 async fdel(){const{id,...f}=FV.find(f=>f.id===DL.x.id);if(await guard(()=>del('fav',id))){open('favs',{});toast('삭제했어요. 이미 적은 기록은 남아요.',()=>guard(()=>put('fav',id,f)))}},
 dcopy(){const x=DL.x;delete x.gp;delete x.drop;x.ln=x.grp=false;if(x.sp)for(const q of x.sp)delete q.id;x.cgt=x.cat=false;delete x.nid;delete x.pnid;x.f='';delete x.id;delete x.r;delete x.rm;delete x.u0;x.so=false;x.st=0;x.sl='';x.d=clamp(today());paint();toast('복사했어요. 날짜를 확인하고 저장하세요.')},
 async ddel(){const x=DL.x,t=TM[x.id];if(!t)return close();const l=x.grp?GP[x.gp].slice():[t],left=x.grp?0:(grp(t)?.length||1)-1,c=left?null:chOf(ck(t)),p=left?null:ptOf(ck(t)),rf=l.flatMap(q=>RF[q.id]||[]);if(await guard(async()=>{for(const q of[...l,...(c?[c]:[]),...(p?[p]:[]),...rf])await del(q.col,q.id)})){close();const m=[c?'충전':'',p?'포인트 적립':'',rf.length?'환불':''].filter(Boolean).join(', ');toast(m?`함께 적은 기록(${m})까지 삭제했어요.`:l.length>1?`${l.length}줄을 모두 삭제했어요.`:'삭제했어요.',()=>guard(async()=>{for(const q of[...l,...(c?[c]:[]),...(p?[p]:[]),...rf]){const{id,col,...o}=q;await put(col,id,o)}}))}},
 fgv(){F.gv=!F.gv;draw()},ff(d){F.f=F.f===d.v?'':d.v;draw()},fk(d){F.k=d.k;draw()},fsort(){F.desc=!F.desc;draw()},fclear(){Object.assign(F,{q:'',k:'',f:'',gv:false,from:MIN,to:MAX,as:[],cs:[],ss:[]});draw()},fas(d){tog(F.as,d.v);F.oa=true;draw()},fss(d){tog(F.ss,d.v);F.oc=true;draw()},fcs(d){F.ss=F.ss.filter(q=>SM[q]?.p!==d.v);tog(F.cs,d.v);F.oc=true;draw()},more(){F.n+=300;results()},
 catlist(d){const ym=cur.slice(0,7),P=d.m&&PER[d.m];Object.assign(F,{q:'',k:'',f:'',gv:false,as:[],cs:[d.c],ss:[],from:P?clamp(P[0]):ym+'-01',to:P?clamp(P[1]):ymEnd(ym)});go('list')},
 alist(d){Object.assign(F,{q:'',k:'',f:'',gv:false,as:[d.id],cs:[],ss:[],from:MIN,to:MAX});go('list')},asof(d){asof=d.d;draw()},
 anew(){open('asset',{ty:'체크카드',n:'',o:'',m:'',sid:ST[ST.length-1].id})},
 aedit(d){const a=AM[d.id],s=startAt(asof||(okd(today())?today():MAX))||ST[0];open('asset',{id:a.id,ty:a.t,n:a.n,m:a.m||'',h:a.h,ord:a.ord,sid:s.id,o:opStr(a.t,(s.o||{})[a.id]||0)})},
 async adel(){const{id,...a}=AM[DL.x.id];if(await guard(()=>del('assets',id))){close();toast('자산을 삭제했어요.',()=>guard(()=>put('assets',id,a)))}},
 aord(){open('aord',{})},
  /* 연달아 눌러도 밀리지 않게 화면을 먼저 바꾸고 저장한다. 실패하면 되돌린다 */
  async tmove(d){const T=TY.filter(t=>A.some(a=>a.t===t&&!a.h)),i=T.indexOf(d.id),j=i+ +d.n;if(i<0||!T[j])return;[T[i],T[j]]=[T[j],T[i]];const old=COL.conf.get('ui'),u={...UI,ty:[...T,...TY.filter(t=>!T.includes(t))]};COL.conf.set('ui',u);sync();ofoc('tmove',d);if(!await guard(()=>put('conf','ui',u))){old?COL.conf.set('ui',old):COL.conf.delete('ui');sync()}},
  async amove(d){const a=AM[d.id],g=A.filter(x=>x.t===a?.t&&!x.h),i=g.indexOf(a),j=i+ +d.n;if(i<0||!g[j])return;[g[i],g[j]]=[g[j],g[i]];const ch=g.map((x,n)=>[x,n]).filter(([x,n])=>x.ord!==n),bare=({id,...x})=>x;for(const[x,n]of ch)COL.assets.set(x.id,{...bare(x),ord:n});sync();ofoc('amove',d);if(!await guard(async()=>{for(const[x,n]of ch)await put('assets',x.id,{...bare(x),ord:n})})){for(const[x]of ch)COL.assets.set(x.id,bare(x));sync()}},
 reset(){const d=clamp(today()),o={},b=balances(d<=ST[0].d?MAX:add(d,-1))||{};open('start',{d:d<=ST[ST.length-1].d?clamp(add(ST[ST.length-1].d,1)):d,m:'',o:{}});ACT.sfill()},
 sfill(){const b=balances(add(DL.x.d,-1))||{};for(const a of A)DL.x.o[a.id]=opStr(a.t,b[a.id]||0);paint()},szero(){for(const a of A)DL.x.o[a.id]='';paint()},
 sedit(d){const s=ST.find(s=>s.id===d.id),o={};for(const a of A)o[a.id]=opStr(a.t,(s.o||{})[a.id]||0);open('start',{id:s.id,d:s.d,m:s.m||'',o})},
 async sdel(d){const{id,...s}=ST.find(s=>s.id===d.id);if(await guard(()=>del('starts',id)))toast('시작점을 삭제했어요. 잔액이 앞 시작점부터 이어져요.',()=>guard(()=>put('starts',id,s)))},
 rnew(){open('recur',{k:'out',n:'',day:1,a:0,c:'',s:lastAsset('out'),t:'',g:''})},redit(d){const r=RC.find(r=>r.id===d.id);open('recur',{...r,g:(r.g||[]).join(' '),t:r.t||'',c:r.c||''})},
 async rdel(){const{id,...r}=RC.find(r=>r.id===DL.x.id);if(await guard(()=>del('recur',id))){close();toast('정기 항목을 삭제했어요. 이미 입력한 기록은 남아요.',()=>guard(()=>put('recur',id,r)))}},
 rmv(d){recMove(d.id,d.ym,d.d)},
 async rskip(d){const f=RC.find(r=>r.id===d.id),on=(f.sk||[]).includes(d.ym),{id,...o}=f;if(await guard(()=>put('recur',id,{...o,sk:on?f.sk.filter(m=>m!==d.ym):[...(f.sk||[]),d.ym]}))&&!on)toast(`${+d.ym.slice(5)}월은 건너뛰어요.`,()=>guard(()=>put('recur',id,o)))},
 async rdue(){const l=recDue();await recPutAll(l)},
 rput(d){const ym=d.ym,r=recList(ym).find(r=>r.id===d.id);if(!r||r.done)return;if(!(r.amt>0))return toast('금액을 적어 주세요.');if(!okd(r.date))return toast('날짜를 확인해 주세요.');guard(()=>rput(r,ym),`${kd(r.date)}에 입력했어요.`)},
 async rall(){await recPutAll(recList(cur.slice(0,7)).filter(r=>!r.done&&!r.skip))},
 sget(d){const s=SET[d.id];const n=clamp(today());open('tx',newTx({k:'in',c:'settle',sl:d.id,d:n<s.t.d?s.t.d:n,a:s.want-s.got,s:s.t.s,n:(s.t.n||cn(s.t.c))+' 정산'}))},
 sfit(d){const s=SET[d.id],old=s.t;guard(()=>writeTx({...old,st:s.got},old)).then(ok=>ok&&toast('차액을 내 지출에 반영했어요.',()=>guard(()=>writeTx(old,old))))},
 xr(d){xr=[d.a,d.b];draw()},xl(d,b){exp('xl',d.f,b)},pdf(d,b){exp('pdf',d.f,b)},
 theme(d){guard(()=>put('conf','ui',{...UI,theme:d.t}))},
 cmove(d){setCats(c=>{const l=c[d.k],i=+d.i,j=i+ +d.n;[l[i],l[j]]=[l[j],l[i]]})},
 sopen(d){SO=SO===d.c?'':d.c;draw()},smove(d){setCats(c=>{const l=c[d.k].find(q=>q.id===d.c).s,i=+d.i,j=i+ +d.n;[l[i],l[j]]=[l[j],l[i]]})},
 sbdel(d){setCats(c=>{const l=c[d.k].find(q=>q.id===d.c).s,x=l[+d.i];if(x.h)delete x.h;else if(subUsed(x.id))x.h=true;else l.splice(+d.i,1)})},
 cdel(d){setCats(c=>{const l=c[d.k],x=l[+d.i];if(x.h)delete x.h;else if(TX.some(t=>t.c===x.id)||[...RC,...FV].some(t=>t.c===x.id))x.h=true;else l.splice(+d.i,1)})},
 csort(d){const n={};for(const t of TX)if(t.c)n[t.c]=(n[t.c]||0)+1;setCats(c=>c[d.k].sort((a,b)=>d.m==='az'?a.n.localeCompare(b.n,'ko'):(n[b.id]||0)-(n[a.id]||0)))},
 suadd(d){const w={id:'a'+nid(),t:d.t,n:SU.rows.some(r=>r.t===d.t)?'':d.t,o:'',m:'',on:true};SU.rows.push(w);setupView();suFocus(w,'n');document.activeElement.select?.()},surm(d){SU.rows.splice(+d.i,1);setupView()},
 async sugo(_,b){const l=SU.rows.filter(r=>r.on);const e=m=>$('#su-e').textContent=m;if(!okd(SU.d))return e(`시작일은 ${YEAR}년 안에서 골라 주세요.`);if(!l.length)return e('자산을 하나 이상 추가해 주세요.');if(l.some(r=>!r.n.trim()))return e('이름이 빈 자산이 있어요.');
  b.disabled=true;cur=SU.d;l.forEach((r,i)=>r.id='a'+(i+1));const o={};for(const r of l){const v=num(r.o);if(v)o[r.id]=crd(r.t,v)}
  if(await guard(async()=>{let i=0;for(const r of l)await put('assets',r.id,{t:r.t,n:r.n.trim(),m:r.m.trim(),ord:i++});await put('starts','s1',{d:SU.d,m:'',o})})){go('today')}else b.disabled=false}
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b&&!b.disabled)ACT[b.dataset.act]?.(b.dataset,b)});
V.addEventListener('toggle',e=>{if(e.target.id==='fa')F.oa=e.target.open;if(e.target.id==='fc')F.oc=e.target.open},true);
V.addEventListener('input',e=>{const t=e.target,s=t.dataset;if(t.id==='q'){F.q=t.value;F.n=200;results()}
 if(s.su){const r=SU.rows[+s.i];if(s.su==='t'){if(TYPES.includes(r.n))r.n=t.value;r.t=t.value;setupView();suFocus(r,'t')}else r[s.su]=t.value}if(t.id==='su-d')SU.d=t.value;
 if(s.ra){const k=s.ra+s.ym;RD[k]={...RD[k],a:Math.abs(num(t.value))};t.value=RD[k].a?won(RD[k].a):''}});
V.addEventListener('change',async e=>{const t=e.target,s=t.dataset;
 if(t.id==='rs-file'){const f=t.files[0];t.value='';if(!f)return;try{if(f.size>40e6)throw'파일이 너무 커요. 백업 파일이 맞는지 확인해 주세요.';RS=readBackup(await f.text());open('restore',{})}catch(x){RSMSG=typeof x==='string'?x:'파일을 읽지 못했어요.';const q=$('#rs-p');if(q)q.textContent=RSMSG;toast(RSMSG)}return}
 if(t.id==='ff'||t.id==='ft'){F[t.id==='ff'?'from':'to']=t.value||(t.id==='ff'?MIN:MAX);results()}
 if(t.id==='asof'&&okd(t.value)){asof=t.value;draw()}if((t.id==='xa'||t.id==='xb')&&okd(t.value)){const r=XR().slice();r[t.id==='xa'?0:1]=t.value;if(r[0]>r[1])r[t.id==='xa'?1:0]=t.value;xr=r;draw()}
 if(s.rd&&okd(t.value))recMove(s.rd,s.ym,t.value)
 if(s.su==='o'&&t.value){t.value=won(num(t.value));SU.rows[+s.i].o=t.value}
 if(s.sn){const v=t.value.trim();if(!v){t.value=SM[s.sn].n;return}if(v!==SM[s.sn].n)setCats(c=>{c[s.k].find(x=>x.id===s.c).s.find(x=>x.id===s.sn).n=v})}
 if(s.cn){const v=t.value.trim();if(!v){t.value=cn(s.cn);return}if(v!==cn(s.cn))setCats(c=>{c[s.k].find(x=>x.id===s.cn).n=v})}});
V.addEventListener('submit',e=>{e.preventDefault();const sd=e.target.dataset;if(sd.sadd){const i=e.target.querySelector('input'),v=i.value.trim();if(!v)return;const ex=(CM[sd.sadd].s||[]).find(q=>q.n===v);if(ex&&!ex.h)return toast('이미 있는 소분류예요.');i.value='';i.blur();setCats(c=>{const m=c[sd.k].find(x=>x.id===sd.sadd);m.s=m.s||[];if(ex)delete m.s.find(q=>q.id===ex.id).h;else m.s.push({id:'s'+nid(),n:v})}).then(()=>setTimeout(()=>$('#snew')?.focus(),60));return}const k=sd.cadd;if(!k)return;const i=e.target.querySelector('input'),v=i.value.trim();if(!v)return;const ex=CAT[k].find(c=>c.n===v);if(ex&&!ex.h)return toast('이미 있는 분류예요.');i.value='';i.blur();setCats(c=>{const h=c[k].find(x=>x.n===v);if(h)delete h.h;else c[k].push({id:'c'+nid(),n:v})})});
/* 분류 끌어서 정렬 */
V.addEventListener('pointerdown',e=>{const g=e.target.closest('.grip');if(!g)return;const li=g.closest('.li'),box=li.parentNode,k=box.dataset.ck;e.preventDefault();g.setPointerCapture(e.pointerId);li.classList.add('drag');
 const mv=ev=>{const o=[...box.children].filter(x=>x!==li).find(x=>{const r=x.getBoundingClientRect();return ev.clientY<r.top+r.height/2});if((o||null)!==li.nextElementSibling)box.insertBefore(li,o||null)};
 const up=()=>{g.removeEventListener('pointermove',mv);li.classList.remove('drag');const ids=[...box.children].map(x=>x.dataset.cid);if(ids.join()!==CAT[k].map(c=>c.id).join())setCats(c=>c[k].sort((a,b)=>ids.indexOf(a.id)-ids.indexOf(b.id)))};
 g.addEventListener('pointermove',mv);g.addEventListener('pointerup',up,{once:true});g.addEventListener('pointercancel',up,{once:true})});

/* ───── 엑셀·PDF ───── */
const libs={},lib=u=>libs[u]||=new Promise((r,j)=>{const s=document.createElement('script');s.src=u;s.onload=r;s.onerror=()=>{delete libs[u];j(new Error('lib'))};document.head.append(s)});
const J='js/';
function pack(filtered){let a,b,l;if(filtered){l=found().slice().sort((x,y)=>x.d<y.d?-1:x.d>y.d?1:0);a=F.from;b=F.to}else{[a,b]=XR();l=between(a,b)}
 const rows=[];for(const t of l){const w=WD[wd(t.d)],g=(t.g||[]).map(x=>'#'+x).join(' ');
  if(t.k==='tr'){rows.push([t.d,w,'이동 출금','이동','',an(t.s)+' → '+an(t.t),an(t.s),0,t.a,0,0,0,g],[t.d,w,'이동 입금','이동','',an(t.s)+' → '+an(t.t),an(t.t),t.a,0,0,0,0,g])}
  else rows.push([t.d,w,t.c==='refund'?'환불':t.c==='point'?'포인트 적립':t.k==='in'?'수입':'지출',cn(t.c),sn(t)+(itOf(t)?' · '+itOf(t).n:''),t.n||'',t.by?byN(t)+' (내 자산 아님)':an(t.s),t.k==='in'?t.a:0,t.k==='out'?t.a:0,incOf(t),expOf(t),t.k==='out'?t.st||0:t.c==='settle'?t.a:0,g,SAT[t.f]?.[1]||'',t.gv?'사준 것':''])}
 const ms=MON.filter(m=>m>=a.slice(0,7)&&m<=b.slice(0,7)).map(m=>{const q=l.filter(t=>t.d.startsWith(m));return{m,...sums(q),bad:satOf(q).b}});
 /* 재설정이 있으면 시작점마다 따로 계산 */
 const segs=filtered?[]:ST.map((x,i)=>({x,f:x.d>a?x.d:a,z:ST[i+1]&&add(ST[i+1].d,-1)<b?add(ST[i+1].d,-1):b})).filter(g=>g.f<=g.z);
 const as=segs.flatMap(({x,f,z})=>{const e=balances(z),pre=f>x.d?balances(add(f,-1)):Object.fromEntries(A.map(q=>[q.id,(x.o||{})[q.id]||0]));return A.map(q=>{let i=0,o=0;for(const t of l)if(t.d>=f&&t.d<=z){if(t.k==='in'&&t.s===q.id||t.k==='tr'&&t.t===q.id)i+=t.a;if(t.k!=='in'&&t.s===q.id)o+=t.a}return[q.t,q.n,pre[q.id]||0,i,o,e[q.id]||0,q.m||'',f.slice(5).replace('-','/')+'~'+z.slice(5).replace('-','/')]}).filter(r=>r[2]||r[3]||r[4]||r[5])});
 const mid=segs.length>1?'재설정한 시작점마다 기간을 나누어 계산했습니다.':'';
 const seen=new Set(l.map(t=>t.id)),se=Object.values(SET).filter(s=>seen.has(s.t.id)).map(s=>[s.t.d,s.t.n||cn(s.t.c),s.t.a,s.want,s.got,s.want-s.got,setMsg(s)]).concat(FREE.filter(t=>seen.has(t.id)).map(t=>[t.d,t.n||'정산 입금',0,0,t.a,-t.a,'연결된 지출 없음']));
 const pj=filtered?[]:PJ.flatMap(p=>{const x=pjSum(p),no=x.by('');return[[p.n,'전체',x.b,x.sp,x.inc],...x.it.map(q=>[p.n,q.n,q.b||0,x.by(q.id),0]),...(x.it.length&&no?[[p.n,'(항목 없음)',0,no,0]]:[]),...(x.who.length>1?x.who.map(w=>[p.n,'낸 사람: '+w.n,0,w.sp,w.inc]):[])]});
 const bg=filtered?[]:BM.filter(m=>PER[m][0]<=b&&PER[m][1]>=a&&(between(...PER[m]).length||inP(today(),m))).flatMap(m=>{const x=budSum(m),M=m;if(custom())m=m+' ('+span(...PER[M])+')';return x?[[m,x.full?'전체':'예산 합계',x.t,x.sp],...x.rows.map(q=>[m,cn(q.id),q.b,q.sp])]:[]});
 return{bg,pj,a,b,l,rows,ms,as,sat:satOf(l),end:filtered?null:total(balances(b)),se,s:sums(l),mid,name:'브랜치 가계부 '+(filtered?'검색 결과':a===MIN&&b===MAX?YEAR+'년':a.slice(0,7)===b.slice(0,7)&&a.endsWith('-01')&&b===ymEnd(b.slice(0,7))?a.slice(0,7):a+'_'+b)}}
async function mkXl(P){await lib(J+'exceljs.min.js');const W=new ExcelJS.Workbook(),M='#,##0;[Red]-#,##0;"-"',main=(THEMES[UI.theme]||THEMES.base)[1].slice(1);
 const sheet=(n,hd,wid)=>{const s=W.addWorksheet(n,{views:[{state:'frozen',ySplit:1}],pageSetup:{orientation:'landscape',fitToPage:true,fitToWidth:1,fitToHeight:0,paperSize:9}});s.columns=wid.map(w=>({width:w}));const r=s.addRow(hd);r.height=22;r.eachCell(c=>{c.font={bold:true,color:{argb:'FFFFFFFF'}};c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF'+main}};c.alignment={horizontal:'center',vertical:'middle'}});return s};
 const tot=r=>{r.font={bold:true};r.eachCell(c=>c.border={top:{style:'thin'}})};
 const S=sheet('요약',['월','총수입','총지출','수입 − 지출','이동 (제외)','정산 낸 돈 (제외)','정산 받은 돈 (제외)','후회비용'],[12,15,15,15,15,19,19,14]),N=P.rows.length+1,rg=c=>`내역!$${c}$2:$${c}$${Math.max(N,2)}`;
 P.ms.forEach((m,i)=>{const r=i+2,q=`$A${r}`,mo=`LEFT(${rg('A')},7)=${q}`,f=(c,x)=>`SUMPRODUCT((${mo})*${x||''}${rg(c)})`;
  S.addRow([m.m,{formula:f('J'),result:m.inc},{formula:f('K'),result:m.exp},{formula:`B${r}-C${r}`,result:m.inc-m.exp},{formula:f('I',`(${rg('C')}="이동 출금")*`),result:m.tr},{formula:f('L',`(${rg('C')}="지출")*`),result:m.so},{formula:f('L',`(${rg('C')}="수입")*`),result:m.si},{formula:f('K',`(${rg('N')}="후회")*`),result:m.bad}])});
 const e=P.ms.length+1;tot(S.addRow(['합계',...['B','C','D','E','F','G','H'].map((c,i)=>({formula:`SUM(${c}2:${c}${e})`,result:[P.s.inc,P.s.exp,P.s.inc-P.s.exp,P.s.tr,P.s.so,P.s.si,P.sat.b][i]}))]));for(let c=2;c<9;c++)S.getColumn(c).numFmt=M;
 const T=sheet('내역',['날짜','요일','구분','분류','소분류','내용','자산','들어온 돈','나간 돈','총수입 반영','총지출 반영','정산 금액','태그','만족도','사준 것'],[12,6,11,14,14,30,18,14,14,14,14,14,20,9,10]);P.rows.forEach(r=>T.addRow(r));for(let c=8;c<13;c++)T.getColumn(c).numFmt=M;T.autoFilter={from:'A1',to:'O1'};
 const C=sheet('분류별',['구분','분류','소분류',...P.ms.map(m=>+m.m.slice(5)+'월'),'합계'],[8,16,16,...P.ms.map(()=>12),14]);
 const cr=(a,sel,fn)=>{const v=P.ms.map(m=>P.l.filter(x=>sel(x)&&x.d.startsWith(m.m)).reduce((q,x)=>q+fn(x),0)),z=v.reduce((q,w)=>q+w,0);if(!z)return;const w=C.addRow([...a,...v,0]);w.getCell(v.length+4).value={formula:`SUM(D${w.number}:${C.getColumn(v.length+3).letter}${w.number})`,result:z};return w};
 for(const[k,t,fn]of[['income','수입',incOf],['expense','지출',expOf]])for(const c of CAT[k]){if(c.id==='settle')continue;const w=cr([t,c.n,c.s?.length?'전체':''],x=>x.c===c.id,fn);if(w&&c.s?.length){w.font={bold:true};for(const q of c.s)cr([t,c.n,q.n],x=>x.c===c.id&&x.sc===q.id,fn);cr([t,c.n,'(소분류 없음)'],x=>x.c===c.id&&!sn(x),fn)}}
 for(let c=4;c<=P.ms.length+4;c++)C.getColumn(c).numFmt=M;
 if(P.as.length){const Q=sheet('자산별',['종류','이름','처음 금액','들어온 돈','나간 돈','마지막 잔액','기간','메모'],[12,20,15,15,15,15,15,30]);P.as.forEach(r=>{const n=Q.rowCount+1;Q.addRow([r[0],r[1],r[2],r[3],r[4],{formula:`C${n}+D${n}-E${n}`,result:r[5]},r[7],r[6]])});const n=Q.rowCount;if(!P.mid)tot(Q.addRow(['합계','',...['C','D','E','F'].map((c,i)=>({formula:`SUM(${c}2:${c}${n})`,result:P.as.reduce((a,r)=>a+r[i+2],0)}))]));for(let c=3;c<7;c++)Q.getColumn(c).numFmt=M;if(P.mid)Q.addRow([P.mid])}
 if(P.se.length){const Q=sheet('정산',['날짜','내용','지출 금액','받을 돈','받은 돈','차이','상태'],[12,28,14,14,14,14,20]);P.se.forEach(r=>{const x=Q.addRow(r);if(r[5])x.eachCell(c=>{c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFFFE3DE'}};c.font={bold:true,color:{argb:'FFB4443A'}}})});for(let c=3;c<7;c++)Q.getColumn(c).numFmt=M}
 if(P.bg.length){const Q=sheet('예산',['월','분류','예산','쓴 돈','남은 예산'],[custom()?38:12,18,15,15,15]);P.bg.forEach(v=>Q.addRow([...v,{formula:`C${Q.rowCount+1}-D${Q.rowCount+1}`,result:v[2]-v[3]}]));for(let c=3;c<6;c++)Q.getColumn(c).numFmt=M}
 if(P.pj.length){const Q=sheet('프로젝트',['프로젝트','예산 항목','예산','쓴 돈','남은 예산','들어온 돈'],[22,22,15,15,15,15]);P.pj.forEach(v=>{const w=Q.addRow([v[0],v[1],v[2],v[3],v[2]?{formula:`C${Q.rowCount+1}-D${Q.rowCount+1}`,result:v[2]-v[3]}:'',v[4]]);if(v[1]==='전체')w.font={bold:true}});for(let c=3;c<7;c++)Q.getColumn(c).numFmt=M;Q.addRow([]);Q.addRow(['프로젝트는 고른 기간과 상관없이 모든 기록을 합한 금액입니다.'])}
 return new Blob([await W.xlsx.writeBuffer()])}
let fonts;
async function mkPdf(P){await lib(J+'jspdf.umd.min.js');await lib(J+'jspdf.plugin.autotable.min.js');
 const ft=(FONTS[UI.font]||FONTS[''])[2];if(fonts?.k!==ft[0])fonts=Object.assign(await Promise.all(ft.map(async n=>{const r=await fetch('fonts/'+n+'.ttf');if(!r.ok)throw new Error('font');const u=new Uint8Array(await r.arrayBuffer());let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(s)})),{k:ft[0]});
 const d=new jspdf.jsPDF({unit:'mm',format:'a4'});fonts.forEach((f,i)=>{d.addFileToVFS('p'+i+'.ttf',f);d.addFont('p'+i+'.ttf','P',i?'bold':'normal')});
 const main=(THEMES[UI.theme]||THEMES.base)[1],n=v=>(v<0?'-':'')+Math.abs(v).toLocaleString('ko-KR');let y=20;
 d.setFont('P','bold');d.setFontSize(20);d.setTextColor('#2D2F36');d.text('브랜치 가계부',14,y);d.setFont('P','normal');d.setFontSize(11);d.setTextColor('#6C707A');d.text(P.a+' ~ '+P.b+(P.name.includes('검색')?' · 검색 결과':''),196,y,{align:'right'});y+=6;
 const cells=[['총수입',n(P.s.inc)],['총지출',n(P.s.exp)],['수입 - 지출',n(P.s.inc-P.s.exp)],...(P.end!=null?[['마지막 자산',n(P.end)]]:[])],w=182/cells.length;d.setFillColor(main);d.roundedRect(14,y,182,20,2.5,2.5,'F');d.setTextColor('#ffffff');cells.forEach(([a,b],i)=>{d.setFont('P','normal');d.setFontSize(10);d.text(a,18+w*i,y+7);d.setFont('P','bold');d.setFontSize(14);d.text(b,18+w*i,y+15)});y+=26;
 d.setFont('P','normal');d.setFontSize(9);d.setTextColor('#6C707A');d.text(`총수입·총지출에서 뺀 금액: 이동 ${n(P.s.tr)}, 정산 낸 돈 ${n(P.s.so)}, 정산 받은 돈 ${n(P.s.si)}${P.s.rf?', 환불 '+n(P.s.rf):''}  (단위: 원)`,14,y);y+=9;
 const tab=(t,hd,body,rt,o={})=>{if(!body.length)return;if(y>262){d.addPage();y=20}d.setFont('P','bold');d.setFontSize(12.5);d.setTextColor('#2D2F36');d.text(t,14,y);
  d.autoTable({startY:y+3,head:[hd],body,margin:{left:14,right:14,bottom:16,top:16},styles:{font:'P',fontSize:9,cellPadding:1.7,textColor:'#2D2F36',lineColor:'#E0E3E8',lineWidth:{bottom:.2},overflow:'linebreak'},headStyles:{fillColor:main,textColor:'#fff',fontStyle:'bold'},theme:'plain',columnStyles:Object.fromEntries(rt.map(i=>[i,{halign:'right'}])),didParseCell:c=>{if(c.section==='head'&&rt.includes(c.column.index))c.cell.styles.halign='right';o.cell?.(c)},...o.opt});y=d.lastAutoTable.finalY+10};
 if(P.ms.length>1)tab('월별 요약',['월','총수입','총지출','수입 - 지출'],P.ms.filter(m=>m.inc||m.exp||m.tr||m.si||m.so).map(m=>[m.m,n(m.inc),n(m.exp),n(m.inc-m.exp)]),[1,2,3]);
 tab('지출 분류',['분류','금액','비율'],byCat(P.l).map(([c,v])=>[cn(c),n(v),Math.round(v/P.s.exp*100)+'%']),[1,2]);tab('수입 분류',['분류','금액','비율'],byInc(P.l).map(([c,v])=>[cn(c),n(v),Math.round(v/P.s.inc*100)+'%']),[1,2]);
 if(P.sat.g||P.sat.m||P.sat.b)tab('만족도',['만족도','건수','금액'],Object.entries(SAT).map(([k,v])=>[v[1]+(k==='b'?' (후회비용)':''),P.l.filter(t=>t.f===k&&expOf(t)>0).length+'건',n(P.sat[k])]),[1,2]);
 tab('자산별',['기간','종류','이름','처음 금액','들어온 돈','나간 돈','마지막 잔액'],P.as.map(r=>[r[7],r[0],r[1],n(r[2]),n(r[3]),n(r[4]),n(r[5])]),[3,4,5,6]);if(P.mid&&P.as.length){d.setFont('P','normal');d.setFontSize(9);d.setTextColor('#6C707A');d.text(P.mid,14,y-5);y+=3}
 tab('정산',['날짜','내용','받을 돈','받은 돈','차이','상태'],P.se.map(r=>[r[0],r[1],n(r[3]),n(r[4]),n(r[5]),r[6]]),[2,3,4],{cell:c=>{if(c.section==='body'&&P.se[c.row.index][5]){c.cell.styles.fillColor='#FFE9E5';c.cell.styles.textColor='#B4443A';c.cell.styles.fontStyle='bold'}}});
 tab('예산',['월','분류','예산','쓴 돈','남은 예산'],P.bg.map(v=>[v[0],v[1],n(v[2]),n(v[3]),n(v[2]-v[3])]),[2,3,4]);
 tab('프로젝트 (모든 기간 합계)',['프로젝트','예산 항목','예산','쓴 돈','남은 예산','들어온 돈'],P.pj.map(v=>[v[0],v[1],v[2]?n(v[2]):'',n(v[3]),v[2]?n(v[2]-v[3]):'',v[4]?n(v[4]):'']),[2,3,4,5]);
 tab('내역',['날짜','구분','분류','내용','자산','들어온 돈','나간 돈','태그'],P.rows.map(r=>[r[0].slice(5).replace('-','/')+' '+r[1],r[2],r[3]+(r[4]?' > '+r[4]:''),r[5].replace('→','>')+(r[14]?(r[5]?' ':'')+'(사준 것)':''),r[6],r[7]?n(r[7]):'',r[8]?n(r[8]):'',r[12]]),[5,6],{opt:{styles:{font:'P',fontSize:8.2,cellPadding:1.4,textColor:'#2D2F36',lineColor:'#E0E3E8',lineWidth:{bottom:.2},overflow:'linebreak'},columnStyles:{0:{cellWidth:17},1:{cellWidth:18},2:{cellWidth:23},5:{halign:'right',cellWidth:21},6:{halign:'right',cellWidth:21},7:{cellWidth:22}}}});
 const c=d.getNumberOfPages();for(let i=1;i<=c;i++){d.setPage(i);d.setFont('P','normal');d.setFontSize(8.5);d.setTextColor('#6C707A');d.text(`${i} / ${c}`,105,290,{align:'center'})}return d.output('blob')}
async function exp(kind,filtered,b){if(!DLOK)return toast('베타를 링크로 열면 파일을 저장할 수 없어요.');const P=pack(filtered);if(!P.l.length&&!P.as.length)return toast('저장할 기록이 없어요.');const tx=b.textContent;b.disabled=true;b.textContent='만드는 중…';
 try{const blob=await(kind==='xl'?mkXl:mkPdf)(P),fn=P.name+(kind==='xl'?'.xlsx':'.pdf');window.__last={fn,blob};const dl=await USE?.('downloads');if(!dl){toast('이 화면에서는 파일을 저장할 수 없어요. 브라우저에서 열어 주세요.')}else{await dl.save({filename:fn,data:blob});toast('파일을 저장했어요.')}}
 catch(e){console.error(e);if(e?.code!=='declined')toast('파일을 만들지 못했어요. 잠시 뒤 다시 눌러 주세요.')}finally{if(b.isConnected){b.disabled=false;b.textContent=tx}}}

/* ───── 시작 ───── */
const HV=[...'conf assets starts recur'.split(' ')];let hot=null;
function begin(){if(ready)return;ready=true;derive();if(hot){try{if(hot.F)Object.assign(F,{ss:[]},hot.F);if(hot.SU){SU=hot.SU;if(SU.v!==2){SU.v=2;SU.rows=SU.rows.filter(r=>r.on&&(r.n!==r.t||r.o||r.m))}}if(hot.RD)Object.assign(RD,hot.RD)}catch{}}route();if(hot?.DL&&ST.length)open(hot.DL.kind,hot.DL.x);hot=null}
async function boot(d){hot=d&&Object.keys(d).length?d:null;
 let user;try{[db,user]=USE?await Promise.all([USE('db'),USE('user')]):[null,null]}catch{db=null}
 const id=db&&user?await user.id():null;
 if(!id){db=null;mem=true;stale=BETA?'이 브라우저에서는 저장이 막혀 있어요. 지금 적는 내용은 창을 닫으면 사라져요. 다른 브라우저로 열어 주세요.':'저장 공간을 열지 못했어요. 지금 적는 내용은 이 창을 닫으면 사라져요.';begin();return}
 root='data/users/'+id+'/book/';const late=setTimeout(()=>{stale='저장된 기록을 불러오는 데 시간이 걸리고 있어요. 보이는 내용이 최신이 아닐 수 있어요.';if(ready)draw();else $('#boot').textContent='저장된 기록을 불러오는 데 시간이 걸리고 있어요. 연결을 확인해 주세요.'},10000);
 let q=0;const later=()=>{if(!q)q=requestAnimationFrame(()=>{q=0;sync()})};
 for(const n of NAMES)col(n).onSnapshot(s=>{COL[n]=new Map(s.docs.map(x=>[x.id,x.data()]));if(!s.metadata.fromCache)seen.add(n);
   if(seen.size===NAMES.length){clearTimeout(late);if(stale){stale=''}}
   if(ready)later();else if(seen.size===NAMES.length)begin()},
  ()=>{clearTimeout(late);stale='기록 저장소와 연결이 끊겼어요. 페이지를 새로 열어 주세요.';if(ready)draw();else $('#boot').textContent=stale})}
if(BETA)USE('downloads').then(v=>{DLOK=!!v;if(DLOK&&ready&&view==='export')draw()}).catch(()=>{});
boot();
}
