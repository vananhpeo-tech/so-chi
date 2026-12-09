import {CATS,CN,SPEND,THU,strip,mask,hash,isOTP,isVCB,vcbId,catFor,ruleKey,parseVCB,parseText,parseMoney} from '/lib/parse.js';
const IC={an:['tools-kitchen-2','#ffe3ec','#b8365f'],cho:['basket','#e2f6d9','#3e7a23'],dilai:['motorbike','#dff0ff','#1f6aa8'],nha:['home-heart','#fff1c9','#8a6200'],con:['school','#e6e4ff','#4a3fb0'],mua:['shopping-bag','#ffe6d6','#b0521b'],suckhoe:['heartbeat','#ffe0e0','#b8323a'],hieuhi:['gift','#fde2f7','#9a2d86'],giaitri:['confetti','#e0f7f7','#1d7d7d'],tietkiem:['pig-money','#d9f6ec','#11674f'],khac:['dots','#efe9ee','#6b5a68'],noibo:['arrows-exchange','#eceaf2','#5a5670'],thu:['coin','#d9f6ec','#11674f']};
const ib=c=>{const i=IC[c]||IC.khac;return `<span class="ib" style="background:light-dark(${i[1]},#2f2733);color:light-dark(${i[2]},${i[1]})"><i class="ti ti-${i[0]}"></i></span>`};
const SRC={vcb:'VCB',text:'Nhắn',img:'Ảnh CK',voice:'Giọng nói',cash:'Tiền mặt',import:'Nhập'};
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Math.round(n||0).toLocaleString('vi-VN');
const pad=n=>String(n).padStart(2,'0');
const hm=ts=>{const d=new Date(ts);return pad(d.getHours())+':'+pad(d.getMinutes())};
const dmy=ts=>{const d=new Date(ts);return pad(d.getDate())+'/'+pad(d.getMonth()+1)};
const sum=a=>a.reduce((s,t)=>s+Number(t.amt),0);
const newId=()=>(crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2));
const newToken=()=>[...crypto.getRandomValues(new Uint8Array(20))].map(b=>b.toString(16).padStart(2,'0')).join('');
const S={tx:[],rules:{},cfg:{budgets:{}},token:''};
let sbc=null,uid=null,AI=false,viaVoice=false,last=null,lastN=0,dupQ=null,shown=150,chan=null;
const T0=new Date();let VM=new Date(T0.getFullYear(),T0.getMonth(),1);
const norm=t=>({...t,amt:Number(t.amt),ts:Number(t.ts),bal:t.bal==null?null:Number(t.bal)});

/* ---------- Lưu trữ: Supabase ---------- */
const upsertLocal=t=>{t=norm(t);const i=S.tx.findIndex(x=>x.id===t.id);if(i>=0)S.tx[i]=t;else S.tx.push(t)};
const store={
 async add(t){const {error}=await sbc.from('tx').insert({...t,user_id:uid});if(error)throw error;upsertLocal(t);render()},
 async upd(id,p){const {error}=await sbc.from('tx').update(p).eq('id',id);if(error)throw error;const t=S.tx.find(x=>x.id===id);if(t)Object.assign(t,p);render()},
 async del(id){const {error}=await sbc.from('tx').delete().eq('id',id);if(error)throw error;S.tx=S.tx.filter(x=>x.id!==id);render()},
 async rule(k,c){S.rules[k]=c;const {error}=await sbc.from('rules').upsert({user_id:uid,key:k,cat:c});if(error)throw error},
 async cfg(){const {error}=await sbc.from('settings').upsert({user_id:uid,budgets:S.cfg.budgets||{}});if(error)throw error}
};
async function api(body){
 const {data:{session}}=await sbc.auth.getSession();
 const r=await fetch('/api/ai',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+(session&&session.access_token)},body:JSON.stringify(body)});
 const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||'Lỗi AI');return j;
}
async function shrink(file){
 const bmp=await createImageBitmap(file);const k=Math.min(1,1600/Math.max(bmp.width,bmp.height));
 const c=document.createElement('canvas');c.width=Math.round(bmp.width*k);c.height=Math.round(bmp.height*k);
 c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.85);
}
async function aiParse(text,file){
 if(!AI) return null;
 try{const j=await api(file?{mode:'parse',image:await shrink(file)}:{mode:'parse',text});return j.tx||null}
 catch(e){toast('AI chưa đọc được: '+e.message);return null}
}
async function aiCat(tx){
 try{const j=await api({mode:'cat',note:tx.note,amt:tx.amt,dir:tx.dir});if(j.cat&&CN[j.cat]&&j.cat!==tx.cat)await store.upd(tx.id,{cat:j.cat})}catch(e){}
 if(last&&last.id===tx.id){last.ai=0;showResult()}
}

/* ---------- Ghi giao dịch ---------- */
async function commit(r,force){
 if(!(r.cat&&CN[r.cat])) r.cat=catFor(r.note,r.dir,S.rules);
 const id=r.src==='vcb'?vcbId(r):newId();
 if(S.tx.some(x=>x.id===id)){msg('Giao dịch VCB này đã được ghi trước đó.');return null}
 if(!force){const dup=S.tx.find(x=>x.dir===r.dir&&x.amt===r.amt&&Math.abs(x.ts-r.ts)<15*60e3&&x.src!==r.src&&['vcb','img'].some(s=>s===x.src||s===r.src));
  if(dup){dupQ={r,dup};showResult();return null}}
 const needAI=!r.cat&&r.dir==='out';
 const tx={id,amt:r.amt,dir:r.dir,cat:r.cat||(r.dir==='in'?'thu':'khac'),note:r.note,src:r.src,ts:r.ts};
 if(r.bal!=null) tx.bal=r.bal;
 try{await store.add(tx)}catch(e){msg('Không lưu được: '+(e.message||'lỗi mạng'));return null}
 last={...tx,ai:needAI&&AI?1:0};showResult();
 if(needAI&&AI) aiCat(tx);
 return tx;
}
async function ingest(text){
 if(isOTP(text)){msg('Tin có mã OTP: đã bỏ qua, không lưu.');return 0}
 const parts=(isVCB(text)?text.split(/(?=S[ốo] d[ưu] TK|SD TK)/i):text.split(/\n+/)).filter(s=>s.trim());
 let n=0;const bad=[];dupQ=null;
 for(const p of parts){
  let r=parseVCB(p)||parseText(p);
  if(!r) r=await aiParse(p);
  if(!r){bad.push(p.trim().slice(0,40));continue}
  if(viaVoice&&r.src==='text') r.src='voice';
  if(await commit(r)) n++;
 }
 lastN=n;if(n)showResult();
 if(bad.length) msg('Chưa thấy số tiền trong: "'+bad.join('", "')+'"');
 return n;
}
const ta=$('#ta');
function msg(s){$('#msg').textContent=s||''}
async function submit(){
 const v=ta.value.trim();if(!v){msg('Nhập khoản chi hoặc dán thông báo VCB trước.');return}
 const b=$('#go');b.disabled=true;b.lastElementChild.textContent='Đang xử lý…';msg('');
 const n=await ingest(v);
 b.disabled=false;b.lastElementChild.textContent='Ghi';
 if(n>0){if(!$('#msg').textContent)ta.value='';viaVoice=false}
}
function chips(cur,dir){return CATS.filter(c=>dir==='in'?['thu','noibo','khac'].includes(c[0]):c[0]!=='thu').map(c=>`<button class="chip${c[0]===cur?' on':''}" data-c="${c[0]}"><i class="ti ti-${IC[c[0]][0]}" aria-hidden="true"></i>${esc(c[1])}</button>`).join('')}
let lastShown=null;function dropCoin(){const c=$('#coin'),p=$('#pig');c.classList.remove('drop');p.classList.remove('bounce');void c.getBoundingClientRect();c.classList.add('drop');p.classList.add('bounce')}
function showResult(){
 const el=$('#res');
 if(dupQ){const{r,dup}=dupQ;el.innerHTML=`<div class="rh"><b class="num">${fmt(r.amt)} đ</b><span>Có vẻ trùng với giao dịch đã ghi lúc ${hm(dup.ts)} ${dmy(dup.ts)} (${esc(SRC[dup.src]||'')}: ${esc(dup.note)}).</span></div><div class="acts"><button class="btn pri" data-act="force">Vẫn ghi</button><button class="btn" data-act="skip">Bỏ qua</button></div>`;return}
 if(!last){el.innerHTML='';return}
 if(lastShown!==last.id){lastShown=last.id;dropCoin()}
 const t=S.tx.find(x=>x.id===last.id);if(t)Object.assign(last,t,{ai:last.ai});
 const b=budgetOf(last.cat),used=catSpent(last.cat);
 el.innerHTML=`<div class="rh"><b class="num amt ${last.dir}">${last.dir==='in'?'+':'−'}${fmt(last.amt)} đ</b><span>${esc(last.note)}</span><span class="src">${esc(SRC[last.src]||'')} · ${hm(last.ts)} ${dmy(last.ts)}${lastN>1?' · và '+(lastN-1)+' giao dịch khác':''}</span></div>
 <div class="src" style="margin-top:6px">${last.ai?'AI đang phân loại…':'Đã xếp vào <b>'+esc(CN[last.cat])+'</b>'+(b?` · đã dùng ${fmt(used)} / ${fmt(b)} đ`:'')+'. Bấm danh mục khác để sửa, app sẽ nhớ cho lần sau.'}</div>
 <div class="chips">${chips(last.cat,last.dir)}</div>
 <div class="acts"><button class="btn" data-act="undo"><i class="ti ti-arrow-back-up"></i>Hoàn tác</button><button class="btn" data-act="flip"><i class="ti ti-arrows-exchange"></i>Đổi thành tiền ${last.dir==='in'?'ra':'vào'}</button></div>`;
}
async function changeCat(id,c){
 const t=S.tx.find(x=>x.id===id);if(!t||t.cat===c)return;
 try{await store.upd(id,{cat:c});const k=ruleKey(t.note);if(k)await store.rule(k,c);toast('Đã chuyển sang '+CN[c]+(k?'. Lần sau "'+k+'" sẽ tự vào đây.':''))}catch(e){toast('Không lưu được thay đổi.')}
}
let tt;function toast(s,act,fn){const el=$('#toast');el.innerHTML='<span>'+esc(s)+'</span>'+(act?`<button class="btn">${esc(act)}</button>`:'');el.classList.add('show');if(act)el.querySelector('button').onclick=()=>{fn();el.classList.remove('show')};clearTimeout(tt);tt=setTimeout(()=>el.classList.remove('show'),5000)}

/* ---------- Hiển thị ---------- */
const isCur=()=>VM.getFullYear()===T0.getFullYear()&&VM.getMonth()===T0.getMonth();
const dimOf=()=>new Date(VM.getFullYear(),VM.getMonth()+1,0).getDate();
function monthTx(){const a=VM.getTime(),b=new Date(VM.getFullYear(),VM.getMonth()+1,1).getTime();return S.tx.filter(t=>t.ts>=a&&t.ts<b)}
const isSp=t=>t.dir==='out'&&SPEND.includes(t.cat);
const budgetOf=c=>+(S.cfg.budgets||{})[c]||0;
const catSpent=c=>sum(monthTx().filter(t=>t.dir==='out'&&t.cat===c));
function render(){
 const mt=monthTx(),spent=sum(mt.filter(isSp)),inc=sum(mt.filter(t=>t.dir==='in'&&t.cat==='thu'));
 $('#mlabel').textContent='Tháng '+(VM.getMonth()+1)+'/'+VM.getFullYear();
 $('#slabel').textContent=isCur()?'Đã chi tháng này':'Đã chi tháng '+(VM.getMonth()+1);
 $('#spent').textContent=fmt(spent)+' đ';
 const d0=new Date();d0.setHours(0,0,0,0);const w0=new Date(d0);w0.setDate(w0.getDate()-((w0.getDay()+6)%7));
 $('#sToday').textContent=fmt(sum(S.tx.filter(t=>isSp(t)&&t.ts>=d0.getTime())));
 $('#sWeek').textContent=fmt(sum(S.tx.filter(t=>isSp(t)&&t.ts>=w0.getTime())));
 $('#sInc').textContent=fmt(inc);
 const lb=S.tx.filter(t=>t.bal!=null).sort((a,b)=>b.ts-a.ts)[0];
 $('#sBal').textContent=lb?fmt(lb.bal):'—';$('#sBalL').textContent=lb?'Số dư VCB lúc '+hm(lb.ts)+' '+dmy(lb.ts):'Số dư VCB gần nhất';
 const total=SPEND.reduce((s,c)=>s+budgetOf(c),0),dim=dimOf(),dn=T0.getDate();
 const max=total>0?Math.max(total,spent):Math.max(spent*1.25,1);
 $('#fill').style.width=$('#needle').style.left=(spent/max*100)+'%';
 const pl=$('#plan');if(total&&isCur()){pl.style.display='block';pl.style.left=(total*dn/dim/max*100)+'%'}else pl.style.display='none';
 $('#smax').textContent=total?'Ngân sách '+fmt(total):fmt(max);
 let p;
 if(!total)p='Chưa đặt ngân sách. Nhập hạn mức cho từng danh mục bên dưới để bật thước kế hoạch và cảnh báo.';
 else if(spent>total)p='Đã vượt ngân sách '+fmt(spent-total)+' đ.';
 else if(isCur()){const diff=spent-total*dn/dim,left=(total-spent)/(dim-dn+1);p=(diff>0?'Đang chi nhanh hơn kế hoạch '+fmt(diff)+' đ.':'Đang thấp hơn kế hoạch '+fmt(-diff)+' đ.')+' Có thể chi khoảng '+fmt(left)+' đ/ngày đến hết tháng.'}
 else p='Đã dùng '+Math.round(spent/total*100)+'% ngân sách tháng.';
 $('#pace').textContent=p;
 const hr=new Date().getHours();$('#greet').textContent=hr<11?'Chào buổi sáng chị Vania!':hr<14?'Trưa rồi, chị Vania ăn gì chưa?':hr<18?'Chào buổi chiều chị Vania!':'Buổi tối vui vẻ nha chị Vania!';
 const worry=total&&(spent>total||(isCur()&&spent>total*dn/dim*1.1));
 $('#mouth').setAttribute('d',worry?'M64 98 Q72 91 80 98':'M64 94 Q72 101 80 94');$('#sweat').setAttribute('opacity',worry?'.9':'0');
 for(const c of ['#ch1','#ch2'])$(c).setAttribute('opacity',worry?'.2':'.55');
 if(!(document.activeElement&&document.activeElement.classList.contains('bud'))){
  const rows=SPEND.map(c=>({c,s:sum(mt.filter(t=>t.dir==='out'&&t.cat===c)),b:budgetOf(c)})).sort((a,b)=>b.s-a.s||b.b-a.b);
  $('#cats').innerHTML=rows.map(r=>{const pc=r.b?r.s/r.b*100:0;return `<div class="cat${r.b&&pc>=80?' over':''}"><span style="grid-row:1/span 3;align-self:start">${ib(r.c)}</span><div class="r1"><span class="nm">${esc(CN[r.c])}</span><input class="bud num" data-b="${r.c}" inputmode="text" aria-label="Ngân sách ${esc(CN[r.c])}" placeholder="Hạn mức" value="${r.b?fmt(r.b):''}"></div><div class="r1"><span class="num">${fmt(r.s)} đ</span><span class="warn">${r.b?(pc>=100?'Vượt '+fmt(r.s-r.b)+' đ':Math.round(pc)+'% hạn mức'):''}</span></div>${r.b?`<div class="bar"><i style="width:${Math.min(pc,100)}%"></i></div>`:''}</div>`}).join('');
 }
 $('#csum').textContent='Chuyển nội bộ (không tính vào chi): '+fmt(sum(mt.filter(t=>t.cat==='noibo')))+' đ';
 renderLedger();drawChart();if(last&&!dupQ)showResult();
}
function renderLedger(){
 const q=strip($('#q').value.trim());
 const list=monthTx().filter(t=>!q||strip(t.note+' '+CN[t.cat]+' '+t.amt).includes(q)).sort((a,b)=>b.ts-a.ts);
 if(!list.length){$('#ledger').innerHTML=`<p class="mut">${q?'Không có giao dịch khớp.':'Chưa có giao dịch trong tháng này. Thử một mẫu ở ô Ghi chi tiêu.'}</p>`;$('#more').hidden=true;return}
 let h='',cur='';
 for(const t of list.slice(0,shown)){
  const k=dmy(t.ts);
  if(k!==cur){cur=k;const ds=sum(list.filter(x=>dmy(x.ts)===k&&isSp(x)));h+=`<div class="day"><span>${['CN','T2','T3','T4','T5','T6','T7'][new Date(t.ts).getDay()]}, ${k}</span><span class="num">Chi ${fmt(ds)} đ</span></div>`}
  h+=`<div class="tx">${ib(t.cat)}<div><div class="nt">${esc(t.note)}</div><span class="tm num">${hm(t.ts)} · ${esc(SRC[t.src]||'')}</span> <select data-id="${esc(t.id)}" aria-label="Danh mục">${CATS.map(c=>`<option value="${c[0]}"${c[0]===t.cat?' selected':''}>${esc(c[1])}</option>`).join('')}</select></div><b class="num amt ${t.dir==='in'?'in':''}">${t.dir==='in'?'+':'−'}${fmt(t.amt)}</b><button class="btn ico del" data-del="${esc(t.id)}" aria-label="Xoá giao dịch"><i class="ti ti-trash"></i></button></div>`;
 }
 $('#ledger').innerHTML=h;$('#more').hidden=list.length<=shown;
}
const svg=$('#chart');
function drawChart(){
 const W=svg.clientWidth,H=svg.clientHeight;if(!W)return;
 const dim=dimOf(),arr=Array(dim).fill(0);
 for(const t of monthTx())if(isSp(t))arr[new Date(t.ts).getDate()-1]+=t.amt;
 const total=SPEND.reduce((s,c)=>s+budgetOf(c),0),per=total/dim,mx=Math.max(...arr,per,1);
 const pB=24,pT=22,bw=W/dim,y=v=>H-pB-v/mx*(H-pB-pT);let h='';
 arr.forEach((v,i)=>{const isT=isCur()&&i===T0.getDate()-1,bh=H-pB-y(v);
  h+=`<rect x="${i*bw+bw*.15}" y="${y(v)}" width="${Math.max(1,bw*.7)}" height="${bh}" rx="${Math.min(bw*.35,6)}" style="fill:${isT?'var(--acc)':'var(--pig)'}"><title>Ngày ${i+1}: ${fmt(v)} đ</title></rect>`;
  if(i===0||(i+1)%(W<520?10:5)===0)h+=`<text x="${i*bw+bw/2}" y="${H-6}" text-anchor="middle" style="font-size:12px;fill:var(--mut)">${i+1}</text>`});
 if(per)h+=`<line x1="0" x2="${W}" y1="${y(per)}" y2="${y(per)}" style="stroke:var(--in);stroke-width:2;stroke-dasharray:2 6;stroke-linecap:round"/><text x="${W}" y="${y(per)-6}" text-anchor="end" style="font-size:12px;fill:var(--mut)">Hạn mức/ngày ${fmt(per)}</text>`;
 h+=`<text x="0" y="13" style="font-size:12px;fill:var(--mut)">Cao nhất ${fmt(Math.max(...arr))} đ</text>`;
 svg.innerHTML=h;
}
const chartRO=new ResizeObserver(drawChart);chartRO.observe(svg);
function setStatus(s){const m={live:'Realtime · đã đồng bộ',sync:'Đang kết nối…',off:'Mất kết nối, đang thử lại…'};$('#stxt').textContent=m[s];$('#status').classList.toggle('live',s==='live')}
function updImg(){const b=$('#pick');b.disabled=!AI;b.title=AI?'':'Chưa cấu hình ANTHROPIC_API_KEY trên Vercel'}

/* ---------- Mẫu thử & sự kiện ---------- */
const dd=new Date(),ds=pad(dd.getDate())+'-'+pad(dd.getMonth()+1)+'-'+dd.getFullYear();
const SAMPLES=[['VCB tiền ra',`Số dư TK VCB 0071000123456 -50,000 VND lúc ${ds} 12:05:11. Số dư 8,250,000 VND. Ref MBVCB.11223344.PHO THIN LO DUC`],['VCB tiền vào',`Số dư TK VCB 0071000123456 +25,000,000 VND lúc ${ds} 09:00:02. Số dư 33,250,000 VND. Ref 5501.CONG TY ABC TRA LUONG T${dd.getMonth()+1}`],['phở 50k','phở 50k'],['đổ xăng 80k hôm qua','đổ xăng 80k hôm qua'],['mừng cưới 1tr','mừng cưới em Lan 1tr'],['bún chả 40k tiền mặt','bún chả 40k tiền mặt']];
$('#samples').insertAdjacentHTML('beforeend',SAMPLES.map((s,i)=>`<button class="chip" data-s="${i}">${esc(s[0])}</button>`).join(''));
$('#samples').addEventListener('click',e=>{const b=e.target.closest('[data-s]');if(b){ta.value=SAMPLES[+b.dataset.s][1];viaVoice=false;ta.focus()}});
$('#go').addEventListener('click',submit);
ta.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();submit()}});
ta.addEventListener('input',()=>msg(''));
async function readImages(files){
 if(!AI){msg('Chưa bật AI đọc ảnh (thiếu ANTHROPIC_API_KEY).');return}
 let n=0;for(const f of files){if(!/^image\//.test(f.type))continue;msg('Đang đọc ảnh…');const r=await aiParse('',f);if(r&&await commit(r))n++;else if(!r)toast('Không đọc được số tiền trong ảnh.')}
 lastN=n;if($('#msg').textContent.startsWith('Đang'))msg('');if(n)showResult();
}
$('#pick').addEventListener('click',()=>$('#file').click());
$('#file').addEventListener('change',async e=>{const f=[...e.target.files];e.target.value='';await readImages(f)});
ta.addEventListener('paste',e=>{const f=[...(e.clipboardData&&e.clipboardData.files||[])].filter(x=>/^image\//.test(x.type));if(f.length){e.preventDefault();readImages(f)}});
$('#res').addEventListener('click',async e=>{
 const c=e.target.closest('[data-c]'),a=e.target.closest('[data-act]');
 if(c&&last){await changeCat(last.id,c.dataset.c);last.cat=c.dataset.c;showResult();return}
 if(!a)return;const act=a.dataset.act;
 if(act==='force'&&dupQ){const r=dupQ.r;dupQ=null;await commit(r,true)}
 else if(act==='skip'){dupQ=null;showResult();msg('Đã bỏ qua giao dịch trùng.')}
 else if(act==='undo'&&last){const id=last.id;last=null;showResult();try{await store.del(id);toast('Đã hoàn tác.')}catch(e){toast('Không hoàn tác được.')}}
 else if(act==='flip'&&last){const dir=last.dir==='in'?'out':'in',cat=dir==='in'?'thu':(catFor(last.note,'out',S.rules)||'khac');try{await store.upd(last.id,{dir,cat});last.dir=dir;last.cat=cat;showResult()}catch(e){}}
});
$('#ledger').addEventListener('change',e=>{const s=e.target.closest('select[data-id]');if(s)changeCat(s.dataset.id,s.value)});
$('#ledger').addEventListener('click',async e=>{const b=e.target.closest('[data-del]');if(!b)return;const t=S.tx.find(x=>x.id===b.dataset.del);if(!t)return;const copy={id:t.id,amt:t.amt,dir:t.dir,cat:t.cat,note:t.note,src:t.src,ts:t.ts,bal:t.bal};try{await store.del(t.id);if(last&&last.id===t.id){last=null;showResult()}toast('Đã xoá giao dịch.','Hoàn tác',()=>store.add(copy).catch(()=>{}))}catch(err){toast('Không xoá được.')}});
let bt;$('#cats').addEventListener('change',e=>{const i=e.target.closest('[data-b]');if(!i)return;const v=i.value.trim(),a=v?parseMoney(v):0;S.cfg.budgets=S.cfg.budgets||{};if(a)S.cfg.budgets[i.dataset.b]=a;else delete S.cfg.budgets[i.dataset.b];i.blur();clearTimeout(bt);bt=setTimeout(()=>store.cfg().catch(()=>toast('Không lưu được ngân sách.')),400);render()});
$('#q').addEventListener('input',()=>{shown=150;renderLedger()});
$('#more').addEventListener('click',()=>{shown+=150;renderLedger()});
$('#prev').addEventListener('click',()=>{VM=new Date(VM.getFullYear(),VM.getMonth()-1,1);shown=150;render()});
$('#next').addEventListener('click',()=>{VM=new Date(VM.getFullYear(),VM.getMonth()+1,1);shown=150;render()});
$('#csv').addEventListener('click',async()=>{const q=s=>'"'+String(s).replace(/"/g,'""')+'"';const rows=[['Ngày','Giờ','Loại','Số tiền','Danh mục','Nội dung','Nguồn']].concat(monthTx().sort((a,b)=>a.ts-b.ts).map(t=>[dmy(t.ts)+'/'+new Date(t.ts).getFullYear(),hm(t.ts),t.dir==='in'?'Tiền vào':'Tiền ra',t.amt,CN[t.cat],t.note,SRC[t.src]||'']));try{await navigator.clipboard.writeText(rows.map(r=>r.map(q).join(',')).join('\n'));toast('Đã sao chép CSV, dán vào Excel hoặc Google Sheets.')}catch(e){toast('Trình duyệt chặn sao chép.')}});

// Giọng nói: dùng nhận dạng giọng nói có sẵn của Chrome (tiếng Việt)
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;let rec=null;
if(SR){const b=$('#mic');b.hidden=false;b.addEventListener('click',()=>{
 if(rec){rec.stop();return}
 rec=new SR();rec.lang='vi-VN';rec.interimResults=true;rec.continuous=false;
 rec.onresult=e=>{let fin='',part='';for(const r of e.results){if(r.isFinal)fin+=r[0].transcript;else part+=r[0].transcript}if(part)msg('… '+part);if(fin){ta.value+=(ta.value&&!/\s$/.test(ta.value)?'\n':'')+fin.trim();viaVoice=true;msg('')}};
 rec.onerror=e=>{if(e.error==='not-allowed')msg('Chưa cho phép micro.')};
 rec.onend=()=>{rec=null;b.classList.remove('listen');b.lastElementChild.textContent='Nói'};
 b.classList.add('listen');b.lastElementChild.textContent='Dừng';rec.start();
})}

/* ---------- Cài đặt: địa chỉ nhận MacroDroid, nhập CSV, đăng xuất ---------- */
const hookUrl=()=>S.token?location.origin+'/api/ingest?token='+S.token:'';
function showHook(){$('#hook').value=hookUrl()}
$('#hookcp').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(hookUrl());toast('Đã sao chép địa chỉ nhận.')}catch(e){$('#hook').select()}});
$('#hooknew').addEventListener('click',async()=>{const t=newToken();const {error}=await sbc.from('settings').upsert({user_id:uid,ingest_token:t});if(error){toast('Không đổi được mã.');return}S.token=t;showHook();toast('Đã đổi mã. Nhớ cập nhật lại URL trong MacroDroid.')});
function csvRows(text){const rows=[];let row=[],f='',q=false;for(let i=0;i<text.length;i++){const c=text[i];if(q){if(c==='"'){if(text[i+1]==='"'){f+='"';i++}else q=false}else f+=c}else if(c==='"')q=true;else if(c===','){row.push(f);f=''}else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(f);rows.push(row);row=[];f=''}else f+=c}if(f||row.length){row.push(f);rows.push(row)}return rows.filter(r=>r.length>=4)}
$('#csvgo').addEventListener('click',async()=>{
 const nameToCat=Object.fromEntries(CATS.map(c=>[c[1],c[0]])),nameToSrc=Object.fromEntries(Object.entries(SRC).map(([k,v])=>[v,k]));
 const out=[];
 for(const r of csvRows($('#csvin').value.trim())){
  const dm=String(r[0]).match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);const tm=String(r[1]).match(/(\d{1,2}):(\d{2})/);const amt=+String(r[3]).replace(/\D/g,'');
  if(!dm||!amt)continue;
  const ts=new Date(+dm[3],dm[2]-1,+dm[1],tm?+tm[1]:12,tm?+tm[2]:0).getTime(),dir=/vào/i.test(r[2])?'in':'out';
  out.push({id:'imp_'+hash(r.join('|')),user_id:uid,amt,dir,cat:nameToCat[r[4]]||(dir==='in'?'thu':'khac'),note:mask(r[5]||'').slice(0,80)||'Giao dịch',src:nameToSrc[r[6]]||'import',ts});
 }
 if(!out.length){$('#csvmsg').textContent='Không đọc được dòng nào. Kiểm tra lại nội dung dán.';return}
 const {error}=await sbc.from('tx').upsert(out,{onConflict:'id',ignoreDuplicates:true});
 if(error){$('#csvmsg').textContent='Lỗi: '+error.message;return}
 out.forEach(t=>{delete t.user_id;if(!S.tx.some(x=>x.id===t.id))upsertLocal(t)});render();
 $('#csvmsg').textContent='Đã nhập '+out.length+' giao dịch.';$('#csvin').value='';
});
$('#logout').addEventListener('click',async()=>{await sbc.auth.signOut();location.reload()});

/* ---------- Đăng nhập & khởi động ---------- */
function showLogin(m){$('#app').hidden=true;$('#login').hidden=false;if(m)$('#lmsg').textContent=m}
async function start(session){
 if(uid===session.user.id)return;uid=session.user.id;
 $('#login').hidden=true;$('#app').hidden=false;$('#who').textContent='Đang đăng nhập: '+(session.user.email||'');
 setStatus('sync');render();updImg();
 const [tx,rl,st]=await Promise.all([
  sbc.from('tx').select('id,amt,dir,cat,note,src,ts,bal').order('ts',{ascending:false}).limit(5000),
  sbc.from('rules').select('key,cat'),
  sbc.from('settings').select('budgets,ingest_token').maybeSingle()]);
 if(tx.error){setStatus('off');toast('Không tải được dữ liệu: '+tx.error.message);return}
 S.tx=tx.data.map(norm);
 S.rules={};(rl.data||[]).forEach(r=>S.rules[r.key]=r.cat);
 if(st.data){S.cfg={budgets:st.data.budgets||{}};S.token=st.data.ingest_token||''}
 if(!S.token){const t=newToken();const {error}=await sbc.from('settings').upsert({user_id:uid,ingest_token:t,budgets:S.cfg.budgets||{}});if(!error)S.token=t}
 showHook();render();
 chan=sbc.channel('so-chi-'+uid)
  .on('postgres_changes',{event:'*',schema:'public',table:'tx',filter:'user_id=eq.'+uid},p=>{
    if(p.eventType==='DELETE'){S.tx=S.tx.filter(x=>x.id!==(p.old&&p.old.id))}
    else{const n=p.new;const isNew=!S.tx.some(x=>x.id===n.id);upsertLocal(n);if(isNew&&n.src==='vcb'){last={...norm(n),ai:0};lastN=1;toast('VCB vừa báo: '+(n.dir==='in'?'+':'−')+fmt(n.amt)+' đ · '+CN[n.cat])}}
    render()})
  .on('postgres_changes',{event:'*',schema:'public',table:'settings',filter:'user_id=eq.'+uid},p=>{if(p.new){S.cfg={budgets:p.new.budgets||{}};if(p.new.ingest_token){S.token=p.new.ingest_token;showHook()}render()}})
  .subscribe(s=>setStatus(s==='SUBSCRIBED'?'live':s==='CLOSED'||s==='CHANNEL_ERROR'||s==='TIMED_OUT'?'off':'sync'));
}
$('#lform').addEventListener('submit',async e=>{e.preventDefault();$('#lmsg').textContent='Đang đăng nhập…';
 const {data,error}=await sbc.auth.signInWithPassword({email:$('#lemail').value.trim(),password:$('#lpass').value});
 if(error){$('#lmsg').textContent=/confirm/i.test(error.message)?'Chị mở email để xác nhận tài khoản trước nhé.':'Sai email hoặc mật khẩu.';return}
 $('#lmsg').textContent='';start(data.session)});
$('#lup').addEventListener('click',async()=>{const email=$('#lemail').value.trim(),password=$('#lpass').value;
 if(!email||password.length<6){$('#lmsg').textContent='Nhập email và mật khẩu từ 6 ký tự.';return}
 const {data,error}=await sbc.auth.signUp({email,password,options:{emailRedirectTo:location.origin}});
 if(error){$('#lmsg').textContent='Chưa tạo được: '+error.message;return}
 if(data.session)start(data.session);else $('#lmsg').textContent='Đã tạo tài khoản. Chị mở email, bấm xác nhận rồi quay lại đăng nhập.'});

(async()=>{
 if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
 let cfg;try{cfg=await (await fetch('/api/config')).json()}catch(e){cfg={error:'Không kết nối được máy chủ.'}}
 if(cfg.error||!window.supabase){showLogin(cfg.error||'Không tải được thư viện Supabase.');$('#lform').hidden=true;return}
 AI=!!cfg.ai;
 sbc=window.supabase.createClient(cfg.url,cfg.anon,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
 sbc.auth.onAuthStateChange((ev,s)=>{if(s)start(s);else if(ev==='SIGNED_OUT')showLogin()});
 const {data:{session}}=await sbc.auth.getSession();
 if(session)start(session);else showLogin();
})();
