/* 브랜치 가계부 웹사이트: 로그인(플래너와 같은 계정), 암호화, 저장, 기기 연동

   - 가계부 암호는 서버로 보내지 않는다. 무작위 마스터 키를 가계부 암호와 복구 코드로 각각 감싸서 '_key' 줄에 저장한다.
   - 기록은 문서 하나를 한 줄로, 브라우저에서 AES-GCM으로 잠근 뒤에 보낸다. 줄 이름(rid)도 HMAC으로 바꿔 어떤 달의 어떤 기록인지 드러나지 않는다.
   - 서버에 남는 것은 이메일, 줄의 개수와 대략의 크기, 저장한 시각뿐이다. */
{
const URL_='https://khyjigbprmemmlzeazip.supabase.co',KEY='sb_publishable_xRnpU_dGzqaJ-ATtXssb6w_mQFhEYT4',T='ledger_docs',ITER=600000;
const sb=window.supabase.createClient(URL_,KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const C=crypto.subtle,te=new TextEncoder(),td=new TextDecoder(),rnd=n=>crypto.getRandomValues(new Uint8Array(n));
const b64=u=>{let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(s)},un64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const cat=(a,b)=>{const u=new Uint8Array(a.length+b.length);u.set(a);u.set(b,a.length);return u};

/* ───── 암호화 ───── */
const seal=async(k,data,aad)=>{const iv=rnd(12);return b64(cat(iv,new Uint8Array(await C.encrypt({name:'AES-GCM',iv,additionalData:te.encode(aad)},k,data))))};
const unseal=async(k,s,aad)=>{const u=un64(s);return new Uint8Array(await C.decrypt({name:'AES-GCM',iv:u.subarray(0,12),additionalData:te.encode(aad)},k,u.subarray(12)))};
const passKey=async(pw,salt,it)=>C.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:it},await C.importKey('raw',te.encode(pw.normalize('NFC')),'PBKDF2',false,['deriveKey']),{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
const hk=async(raw,info,alg,use)=>C.deriveKey({name:'HKDF',hash:'SHA-256',salt:new Uint8Array(32),info:te.encode(info)},await C.importKey('raw',raw,'HKDF',false,['deriveKey']),alg,false,use);
const AES={name:'AES-GCM',length:256},HM={name:'HMAC',hash:'SHA-256',length:256};
const working=async m=>({enc:await hk(m,'ledger-enc',AES,['encrypt','decrypt']),mac:await hk(m,'ledger-rid',HM,['sign'])});
/* 복구 코드: 160비트를 헷갈리는 글자(I, L, O, U)가 없는 32글자로 */
const AB='0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const mkCode=()=>[...rnd(32)].map(b=>AB[b&31]).join('').replace(/(.{4})(?=.)/g,'$1-'),normCode=s=>s.toUpperCase().replace(/[^0-9A-Z]/g,'').replace(/O/g,'0').replace(/[IL]/g,'1');
const codeKey=c=>hk(te.encode(normCode(c)),'ledger-recovery',AES,['encrypt','decrypt']);
const wrapPass=async(m,pw)=>{const s=rnd(16);return{it:ITER,s:b64(s),p:await seal(await passKey(pw,s,ITER),m,uid+'|pass')}};
const wrapCode=async(m,c)=>({r:await seal(await codeKey(c),m,uid+'|code')});
/* 가계부 암호나 복구 코드로 마스터 키를 연다. 틀리면 null */
const openMaster=async(k,x)=>{if(normCode(x).length===32)try{return await unseal(await codeKey(x),k.r,uid+'|code')}catch{}try{return await unseal(await passKey(x,un64(k.s),k.it),k.p,uid+'|pass')}catch{return null}};
const ridOf=async(n,id)=>b64(new Uint8Array(await C.sign('HMAC',W.mac,te.encode(n+'/'+id))).subarray(0,18)).replace(/\+/g,'-').replace(/\//g,'_');
/* 길이로 금액이나 내용을 짐작하지 못하게 256바이트 단위로 채운다 */
const lock=async(n,id,v,rid)=>{const u=te.encode(JSON.stringify([n,id,v])),p=new Uint8Array(Math.ceil((u.length+1)/256)*256).fill(32);p.set(u);return'v1.'+await seal(W.enc,p,uid+'|'+rid)};
const unlock=async(rid,body)=>JSON.parse(td.decode(await unseal(W.enc,body.slice(3),uid+'|'+rid)));

/* ───── 이 기기에 두는 것: 꺼내 볼 수 없는 형태의 열쇠와, 잠긴 그대로의 기록 사본 ───── */
const idb=new Promise((r,j)=>{const q=indexedDB.open('branch-ledger',1);q.onupgradeneeded=()=>q.result.createObjectStore('kv');q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error)});idb.catch(()=>{});
const kv=async(mode,f)=>{try{const d=await idb;return await new Promise((r,j)=>{const t=d.transaction('kv',mode),q=f(t.objectStore('kv'));t.oncomplete=()=>r(q.result);t.onerror=t.onabort=()=>j(t.error)})}catch{return undefined}};
const kget=k=>kv('readonly',s=>s.get(k)),kset=(k,v)=>kv('readwrite',s=>s.put(v,k)),kdel=k=>kv('readwrite',s=>s.delete(k));

/* ───── 저장소 ───── */
let uid='',email='',W=null,K=null,R=new Map(),M=new Map(),bad=0,lastPw='',leaving=false,busy=false;const subs=new Map(),wseq=new Map();
const fail=e=>{const x=new Error(e?.message||'db');x.code=!e?.code||/fetch|network/i.test(e.message||'')?'unavailable':e.code;return x};
const ok=r=>{if(r.error)throw fail(r.error);return r};
const at=n=>{if(!M.has(n))M.set(n,new Map());return M.get(n)};
const snap=n=>({docs:[...at(n)].map(([id,q])=>({id,data:()=>q.v})),metadata:{fromCache:false}}),fire=n=>busy||subs.get(n)?.(snap(n));
let ct;const keep=()=>{clearTimeout(ct);ct=setTimeout(()=>!leaving&&kset('rows-'+uid,[...R]),800)};
const NM=new Map();/* rid → [n,id] */
async function take(rid,row){try{const[n,id,v]=await unlock(rid,row.body);return{rid,row,n,id,v}}catch{return{rid,row,bad:true}}}
function drop(rid){const q=NM.get(rid);R.delete(rid);if(q){NM.delete(rid);at(q[0]).delete(q[1]);return q[0]}}
function place(x){if(x.bad){const n=drop(x.rid);R.set(x.rid,x.row);return n}R.set(x.rid,x.row);NM.set(x.rid,[x.n,x.id]);at(x.n).set(x.id,{v:Object.freeze(x.v)});return x.n}
const page=async(sel)=>{const o=[];for(let i=0;;i+=1000){const{data}=ok(await sb.from(T).select(sel).neq('rid','_key').order('rid').range(i,i+999));o.push(...data);if(data.length<1000)return o}};
/* 서버와 맞춘다. 먼저 개수와 마지막 저장 시각만 보고, 달라졌을 때만 바뀐 줄을 받는다 */
let sig='',pulling=null;
const pull=()=>pulling||=(async()=>{try{
 const w0=new Map(wseq),q=ok(await sb.from(T).select('updated_at',{count:'exact'}).order('updated_at',{ascending:false}).limit(1)),s=q.count+'|'+(q.data[0]?.updated_at||'');if(s===sig)return;
 const meta=await page('rid,updated_at'),now=new Map(meta.map(m=>[m.rid,m.updated_at])),need=meta.filter(m=>R.get(m.rid)?.updated_at!==m.updated_at).map(m=>m.rid);let rows=[];
 if(need.length>300)rows=await page('rid,body,updated_at');else for(let i=0;i<need.length;i+=50)rows.push(...ok(await sb.from(T).select('rid,body,updated_at').in('rid',need.slice(i,i+50))).data);
 rows=rows.filter(r=>R.get(r.rid)?.updated_at!==r.updated_at);const got=[];for(let i=0;i<rows.length;i+=200)got.push(...await Promise.all(rows.slice(i,i+200).map(r=>take(r.rid,{body:r.body,updated_at:r.updated_at}))));
 const mine=rid=>wseq.get(rid)!==w0.get(rid),ch=new Set();let race=false;/* 받는 사이에 이 기기에서 저장한 줄은 건드리지 않는다 */
 for(const rid of[...R.keys()])if(!now.has(rid)){if(mine(rid))race=true;else ch.add(drop(rid))}
 for(const x of got)if(mine(x.rid))race=true;else ch.add(place(x));
 bad=[...R.keys()].filter(r=>!NM.has(r)).length;sig=race?'':s;keep();for(const n of ch)if(n)fire(n)}finally{pulling=null}})();
const db={collection:p=>{const n=p.split('/').pop();return{
 onSnapshot(f){subs.set(n,f);setTimeout(()=>f(snap(n)),0)},
 doc:id=>({
  async set(v){const rid=await ridOf(n,id),body=await lock(n,id,v,rid),q=(wseq.get(rid)||0)+1;wseq.set(rid,q);
   const{data}=ok(await sb.from(T).upsert({user_id:uid,rid,body},{onConflict:'user_id,rid'}).select('updated_at').single());wseq.set(rid,(wseq.get(rid)||0)+1);place({rid,row:{body,updated_at:data.updated_at},n,id,v:JSON.parse(JSON.stringify(v))});fire(n);keep()},
  async delete(){const rid=await ridOf(n,id);wseq.set(rid,(wseq.get(rid)||0)+1);ok(await sb.from(T).delete().eq('user_id',uid).eq('rid',rid));wseq.set(rid,(wseq.get(rid)||0)+1);drop(rid);fire(n);keep()}})}}};
const poll=()=>{if(W&&!document.hidden&&!leaving&&!busy)pull().catch(()=>{})};

/* ───── 화면 ───── */
const V=()=>$('#V');
const page_=(t,html)=>{V().innerHTML=`<section class="sec lg"><h1>${t}</h1>${html}</section>`;scrollTo(0,0)};
const fld=(id,l,type,ac,ph='')=>`<label class="f">${l}<input id="${id}" type="${type}" autocomplete="${ac}" placeholder="${ph}" required></label>`;
const err='<p class="err" id="lge" role="alert"></p>',say=m=>{const e=$('#lge');if(e)e.textContent=m};
const work=async(b,t,f)=>{const o=b.textContent;b.disabled=true;b.textContent=t;say('');try{await f()}catch(e){say(e?.say||'연결하지 못했어요. 인터넷을 확인하고 다시 시도해 주세요.')}finally{if(b.isConnected){b.disabled=false;b.textContent=o}}};
const no=m=>{throw{say:m}};
const onForm=f=>{$('.lg form').onsubmit=e=>{e.preventDefault();e.stopPropagation();f(e.target.querySelector('button[type=submit]'))}};

const login=()=>new Promise(done=>{let up=false;const draw=()=>{page_('브랜치 가계부',`<p>${up?'브랜치 플래너와 예산 가계부도 같은 계정으로 쓸 수 있어요.':'<b>브랜치 플래너나 예산 가계부에서 쓰는 이메일과 비밀번호</b>로 그대로 들어올 수 있어요.'}</p>
 <form>${fld('lg-e','이메일','email','email')}${fld('lg-p',up?'비밀번호 (6자 이상)':'비밀번호','password',up?'new-password':'current-password')}${up?fld('lg-q','비밀번호 한 번 더','password','new-password')+'<p class="mu">비밀번호를 잊으면 스스로 찾을 수 없으니 꼭 기억해 주세요.</p>':''}${err}<button class="btn" type="submit">${up?'회원가입':'로그인'}</button></form><button class="lk" type="button" id="lg-s">${up?'이미 계정이 있어요 → 로그인':'처음이에요 → 회원가입'}</button>
 <p class="mu">자산과 수입, 지출을 함께 보는 가계부예요. 기록은 나만 아는 가계부 암호로 잠가서 저장해요.</p>`);
 $('#lg-s').onclick=()=>{up=!up;draw()};onForm(b=>work(b,'확인하는 중…',async()=>{const e=$('#lg-e').value.trim(),p=$('#lg-p').value;if(up&&p!==$('#lg-q').value)no('비밀번호 두 칸이 서로 달라요.');
  const{data,error}=up?await sb.auth.signUp({email:e,password:p}):await sb.auth.signInWithPassword({email:e,password:p});
  if(error){const t=(error.code||'')+' '+(error.message||'');no(/invalid_credentials|Invalid login/i.test(t)?'이메일이나 비밀번호가 맞지 않아요.':/already|exists/i.test(t)?'이미 가입된 이메일이에요. 로그인해 주세요.':/weak|at least|should/i.test(t)?'비밀번호는 6자 이상으로 정해 주세요.':/email/i.test(t)&&/invalid/i.test(t)?'이메일 주소를 확인해 주세요.':/rate|429/i.test(t)?'잠시 뒤에 다시 시도해 주세요.':'지금은 로그인할 수 없어요. 잠시 뒤에 다시 시도해 주세요.')}
  if(!data.session)no('가입 확인 메일을 확인한 뒤 로그인해 주세요.');lastPw=p;done(data.session)}))};draw()});

const badPass=p=>p.length<8?'가계부 암호는 8자 이상으로 정해 주세요.':/^\d+$/.test(p)&&p.length<12?'숫자로만 정하려면 12자 이상이어야 해요. 글자를 섞는 게 더 안전해요.':/^(.)\1+$/.test(p)?'같은 글자만 반복하면 쉽게 풀려요.':p===lastPw?'로그인 비밀번호와 다르게 정해 주세요.':'';
const showCode=(code,html)=>new Promise(r=>{page_('복구 코드를 적어 두세요',`<p>가계부 암호를 잊었을 때 기록을 여는 <b>하나뿐인 방법</b>이에요. 다시 보여 드릴 수 없으니 종이나 비밀번호 앱에 옮겨 주세요.</p><p class="code num" id="lg-c">${code.split('-').map(x=>`<span>${x}</span>`).join(' ')}</p><div><button class="btn g" type="button" id="lg-cp">복사하기</button></div><p class="mu">가계부 암호와 복구 코드를 둘 다 잃어버리면, 만든 사람도 기록을 되살릴 수 없어요.</p><form><label class="ck"><input type="checkbox" id="lg-k" required> 복구 코드를 안전한 곳에 적어 두었어요</label>${err}<button class="btn" type="submit">${html}</button></form>`);
 $('#lg-cp').onclick=async e=>{try{await navigator.clipboard.writeText(code);e.target.textContent='복사했어요'}catch{e.target.textContent='길게 눌러 복사해 주세요'}};onForm(()=>r())});
/* 처음: 가계부 암호 만들기 */
const setup=()=>new Promise(done=>{page_('가계부 암호 만들기',`<p>돈 기록은 이 암호로 잠근 뒤에 저장해요. 그래서 <b>만든 사람도 관리 화면에서 내용을 볼 수 없어요.</b></p><ul class="flow"><li>로그인 비밀번호와 다르게 정해 주세요.</li><li>브랜치 예산 가계부를 쓰고 있어도 이 암호는 따로 정해요.</li><li>기기마다 처음 한 번만 물어봐요.</li><li>잊으면 다음 화면의 복구 코드로만 열 수 있어요.</li></ul><form>${fld('lg-n','가계부 암호 (8자 이상)','password','new-password')}${fld('lg-m','한 번 더','password','new-password')}${err}<button class="btn" type="submit">암호 정하기</button></form>`);
 onForm(b=>work(b,'잠그는 중…',async()=>{const p=$('#lg-n').value,m=badPass(p);if(m)no(m);if(p!==$('#lg-m').value)no('두 칸이 서로 달라요.');
  const ms=rnd(32),code=mkCode(),k={v:1,...await wrapPass(ms,p),...await wrapCode(ms,code)},{error}=await sb.from(T).insert({user_id:uid,rid:'_key',body:JSON.stringify(k)});
  if(error){if(error.code==='23505'){alertReload();return}throw error}K=k;const w=await working(ms);ms.fill(0);await showCode(code,'가계부 시작하기');done(w)}))});
const alertReload=()=>{page_('다른 기기에서 먼저 정했어요','<p>방금 다른 기기에서 가계부 암호를 정했어요. 그 암호로 열어 주세요.</p><form><button class="btn" type="submit">다시 열기</button></form>');onForm(()=>location.reload())};
/* 이 기기에서 처음 열 때 */
const ask=()=>new Promise(done=>{page_('가계부 암호',`<p>${esc(email)}의 가계부를 이 기기에서 열어요.</p><form>${fld('lg-u','가계부 암호 또는 복구 코드','password','off')}<label class="ck"><input type="checkbox" id="lg-r" checked> 이 기기에서는 다시 묻지 않기</label><p class="mu">여럿이 쓰는 컴퓨터라면 꺼 주세요.</p>${err}<button class="btn" type="submit">열기</button></form><div class="acts"><button class="lk" type="button" id="lg-x">둘 다 잊었어요</button><span class="sp"></span><button class="lk" type="button" id="lg-o">다른 계정으로 로그인</button></div>`);
 $('#lg-o').onclick=()=>leave(true);$('#lg-x').onclick=()=>wipeAsk(()=>ask().then(done));
 onForm(b=>work(b,'여는 중…',async()=>{const m=await openMaster(K,$('#lg-u').value);if(!m)no('암호가 맞지 않아요. 대문자와 소문자, 띄어쓰기를 확인해 주세요.');const w=await working(m);m.fill(0);done({...w,once:!$('#lg-r').checked})}))});
const wipeAsk=back=>{page_('가계부를 지우고 새로 시작하기',`<p>가계부 암호와 복구 코드를 모두 잊었다면 기록을 열 방법이 없어요. 저장된 <b>가계부 기록을 모두 지우고</b> 새 암호로 다시 시작할 수 있어요.</p><p class="out"><b>지우면 되돌릴 수 없어요.</b></p><p>브랜치 플래너와 예산 가계부의 내용, 로그인 계정은 그대로예요.</p><form><label class="f">계속하려면 아래 칸에 <b>모두 지우기</b>라고 적어 주세요<input id="lg-w" autocomplete="off" required></label>${err}<div class="acts"><button class="btn g" type="button" id="lg-b">취소</button><button class="btn bo" type="submit">가계부 기록 지우기</button></div></form>`);
 $('#lg-b').onclick=back;onForm(b=>work(b,'지우는 중…',async()=>{if($('#lg-w').value.trim()!=='모두 지우기')no('"모두 지우기"라고 똑같이 적어 주세요.');ok(await sb.from(T).delete().eq('user_id',uid));await forget();location.reload()}))};
const forget=async()=>{leaving=true;clearTimeout(ct);await kdel('key-'+uid);await kdel('rows-'+uid)};
const leave=async out=>{await forget();if(out)try{await sb.auth.signOut({scope:'local'})}catch{}location.reload()};
/* 암호 바꾸기, 복구 코드 새로 만들기: 지금 암호나 복구 코드를 알아야 한다 */
const change=pw=>{busy=true;document.querySelectorAll('.fab,#B,#L,#P,#I').forEach(e=>e.style.display='none');page_(pw?'가계부 암호 바꾸기':'복구 코드 새로 만들기',`<p>${pw?'기록은 그대로 두고 여는 암호만 바꿔요. 다른 기기에서는 다음에 새로 열 때 바뀐 암호를 물어봐요.':'새 코드를 만들면 예전 복구 코드는 쓸 수 없게 돼요.'}</p><form>${fld('lg-u','지금 가계부 암호 또는 복구 코드','password','off')}${pw?fld('lg-n','새 가계부 암호 (8자 이상)','password','new-password')+fld('lg-m','새 암호 한 번 더','password','new-password'):''}${err}<div class="acts"><button class="btn g" type="button" id="lg-b">취소</button><button class="btn" type="submit">${pw?'바꾸기':'새로 만들기'}</button></div></form>`);
 $('#lg-b').onclick=()=>location.reload();onForm(b=>work(b,'확인하는 중…',async()=>{if(pw){const p=$('#lg-n').value,m=badPass(p);if(m)no(m);if(p!==$('#lg-m').value)no('새 암호 두 칸이 서로 달라요.')}
  K=JSON.parse(ok(await sb.from(T).select('body').eq('rid','_key').single()).data.body);const m=await openMaster(K,$('#lg-u').value);if(!m)no('지금 암호가 맞지 않아요.');
  const code=pw?'':mkCode(),k={...K,...pw?await wrapPass(m,$('#lg-n').value):await wrapCode(m,code)};m.fill(0);ok(await sb.from(T).update({body:JSON.stringify(k)}).eq('user_id',uid).eq('rid','_key').select('rid').single());
  if(pw){page_('가계부 암호를 바꿨어요','<p>이제 새 암호로 열어 주세요. 복구 코드는 전과 같아요.</p><form><button class="btn" type="submit">가계부로 돌아가기</button></form>');onForm(()=>location.reload())}else{await showCode(code,'가계부로 돌아가기');location.reload()}}))};
document.addEventListener('click',e=>{const a=e.target.closest('[data-cl]')?.dataset.cl;if(a==='pass')change(true);if(a==='code')change(false);if(a==='lock')leave(false);if(a==='out')leave(true);if(a==='wipe'){busy=true;document.querySelectorAll('.fab,#B,#L,#P,#I').forEach(x=>x.style.display='none');wipeAsk(()=>location.reload())}});
const settings=()=>`<section class="sec"><h2>계정과 가계부 암호</h2><p>${esc(email)} · 브랜치 플래너, 예산 가계부와 같은 계정이에요.</p><p class="mu">기록은 이 브라우저에서 잠근 뒤에 저장해서, 다른 이용자는 물론 만든 사람도 관리 화면에서 내용을 볼 수 없어요. 이메일과 저장한 시각, 기록의 개수는 잠기지 않아요. 엑셀과 백업으로 내려받은 파일도 잠기지 않으니 조심해서 보관해 주세요.</p>${bad?`<p class="err">열지 못한 기록이 ${bad}개 있어요. 지우지 않고 그대로 두었어요.</p>`:''}<div class="acts"><button class="btn g" data-cl="pass">가계부 암호 바꾸기</button><button class="btn g" data-cl="code">복구 코드 새로 만들기</button><button class="btn g" data-cl="lock">이 기기에서 잠그기</button><button class="btn g" data-cl="out">로그아웃</button></div><p class="mu">로그아웃하면 이 브라우저의 브랜치 플래너와 예산 가계부에서도 로그아웃돼요.</p><div class="acts"><a class="btn g" href="../">브랜치 플래너 열기</a><a class="btn g" href="../budget/">예산 가계부 열기</a><button class="lk" data-cl="wipe">가계부 기록 모두 지우기</button></div></section>`;

/* ───── 시작 ───── */
const start=(async()=>{
 if(!window.isSecureContext||!C){page_('이 브라우저에서는 열 수 없어요','<p>기록을 잠그는 기능을 쓸 수 없는 브라우저예요. 최신 크롬이나 사파리로 열어 주세요.</p>');return new Promise(()=>{})}
 const s=(await sb.auth.getSession()).data.session||await login();uid=s.user.id;email=s.user.email||'';
 sb.auth.onAuthStateChange((ev,q)=>{if(!leaving&&(ev==='SIGNED_OUT'||q&&q.user.id!==uid)){leaving=true;location.reload()}});
 for(;;)try{const k=ok(await sb.from(T).select('body').eq('rid','_key').maybeSingle()).data;K=k&&JSON.parse(k.body);break}catch{await new Promise(r=>{page_('연결하지 못했어요','<p>인터넷을 확인하고 다시 시도해 주세요. 계속 안 되면 서버가 잠시 쉬고 있는 것일 수 있어요.</p><form><button class="btn" type="submit">다시 시도</button></form>');onForm(r)})}
 const dev=K&&await kget('key-'+uid);
 if(dev?.enc&&dev.p===K.p.slice(0,24))W=dev;else{const w=K?await ask():await setup();W={enc:w.enc,mac:w.mac,p:K.p.slice(0,24)};if(!w.once)await kset('key-'+uid,W);else await kdel('key-'+uid)}lastPw='';
 V().innerHTML='<p class="mu" id="boot">가계부를 여는 중…</p>';
 const c=await kget('rows-'+uid);if(Array.isArray(c))for(let i=0;i<c.length;i+=200)(await Promise.all(c.slice(i,i+200).map(([rid,row])=>take(rid,row)))).forEach(x=>x.bad||place(x));
 for(;;)try{await pull();break}catch{await new Promise(r=>{page_('기록을 불러오지 못했어요','<p>인터넷을 확인하고 다시 시도해 주세요. 저장된 기록은 그대로 있어요.</p><form><button class="btn" type="submit">다시 시도</button></form>');onForm(r)});V().innerHTML='<p class="mu" id="boot">가계부를 여는 중…</p>'}
 setInterval(poll,60000);document.addEventListener('visibilitychange',poll);addEventListener('online',poll)})();
const dl={async save({filename,data}){const a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}};
window.CLOUD={use:async n=>{if(n==='downloads')return dl;await start;return n==='user'?{id:async()=>uid}:db},settings};
}
