// Bộ đọc giao dịch dùng chung cho giao diện (trình duyệt) và máy chủ (Vercel /api)
export const CATS=[['an','Ăn uống'],['cho','Chợ & siêu thị'],['dilai','Đi lại'],['nha','Nhà cửa & hóa đơn'],['con','Con cái & học hành'],['mua','Mua sắm'],['suckhoe','Sức khỏe'],['hieuhi','Hiếu hỉ'],['giaitri','Giải trí & du lịch'],['tietkiem','Tiết kiệm & bảo hiểm'],['khac','Khác'],['noibo','Chuyển nội bộ'],['luong','Lương'],['thuong','Thưởng'],['hoantien','Hoàn tiền'],['lai','Lãi & đầu tư'],['thu','Nhận chuyển khoản']];
export const CN=Object.fromEntries(CATS);
export const INCOME=['luong','thuong','hoantien','lai','thu'];
export const SPEND=CATS.map(c=>c[0]).filter(k=>k!=='noibo'&&!INCOME.includes(k));
const K=a=>new RegExp('\\b('+a.join('|')+')\\b');
export const KW=[
 ['noibo',K(['chuyen tk','chuyen sang tk','nap vi','nap momo','nap zalopay','rut tien','rut atm','tk cua toi','thanh toan sk','thanh toan sao ke','thanh toan so du','tt sao ke','tt the','thanh toan the tin dung','thanh toan du no','tra no the'])],
 ['tietkiem',K(['tiet kiem','gui tiet kiem','chung khoan','dau tu','mua vang','bao hiem','prudential','manulife','aia'])],
 ['nha',K(['tien dien','tien nuoc','hoa don','evn','internet','wifi','fpt(?! ?shop)','vnpt','viettel','tien nha','thue nha','phi quan ly','phi dich vu','gas','sua nha','giup viec'])],
 ['con',K(['hoc phi','hoc them','truong','lop','sach','vo','do choi','sua bot','bim','tieng anh','ielts','nang khieu','hoc boi','piano','dong phuc'])],
 ['suckhoe',K(['thuoc','nha thuoc','long chau','pharmacity','an khang','kham','benh vien','phong kham','nha khoa','xet nghiem','gym','yoga','vitamin'])],
 ['hieuhi',K(['cuoi','mung cuoi','dam cuoi','phong bi','dam hieu','dam ma','vieng','sinh nhat','qua tang','mung tho','thoi noi','day thang','tan gia','le chua','cung chua'])],
 ['dilai',K(['xang','do xang','grab(?! ?food)','xanh sm','taxi','gui xe','ve xe','ve tau','ve may bay','vietjet','vietnam airlines','bamboo','vetc','epass','cau duong','sua xe','rua xe','bao duong','xe om','mai linh'])],
 ['cho',K(['di cho','sieu thi','winmart','vinmart','bach hoa xanh','coopmart','big c','lotte mart','aeon','mm mega','rau','thit','hoa qua','trai cay'])],
 ['mua',K(['shopee(?! ?food)','lazada','tiki','tiktok shop','quan ao','giay','tui xach','my pham','uniqlo','zara','dien may xanh','the gioi di dong','fpt shop','cellphones','ikea'])],
 ['giaitri',K(['phim','cgv','lotte cinema','bhd','netflix','spotify','youtube','karaoke','game','du lich','khach san','resort','homestay','agoda','booking','traveloka','massage','spa'])],
 ['an',K(['pho','bun','mien','com','chao','banh mi','banh cuon','xoi','an sang','an trua','an toi','an vat','lau','nuong','oc','che','kem','tra sua','tra chanh','sinh to','nuoc mia','ca phe','cafe','coffee','cf','highlands','phuc long','starbucks','katinat','trung nguyen','kfc','lotteria','jollibee','mcdonald','pizza','gong cha','grab ?food','shopee ?food','be ?food','baemin','nha hang','quan an','bia','nuoc','an uong','buffet','sushi'])]];
export const THU=K(['luong','thuong','hoan tien','hoan lai','refund','cashback','tien lai','lai tiet kiem','co tuc','nhan','nhan tien','nhan ck','duoc chuyen','duoc tra','tra lai','thu nhap','thu tien','thu no','ban hang','ban duoc','tien ve','tien vao','salary','bonus'])
// Danh mục khoản thu theo nội dung
export const KW_IN=[
 ['noibo',K(['chuyen tk','chuyen sang tk','tk cua toi','rut tiet kiem','tat toan'])],
 ['luong',K(['luong','tra luong','salary','payroll','phu cap'])],
 ['thuong',K(['thuong','bonus','thuong tet','thang 13'])],
 ['hoantien',K(['hoan tien','hoan lai','refund','cashback','hoan phi','tra lai tien'])],
 ['lai',K(['tien lai','lai tiet kiem','lai suat','co tuc','chung khoan','dau tu','loi nhuan'])]];
const GENERIC=['chi tieu vcb','tien vao vcb','chi tieu','giao dich','tien vao'];
export const isGeneric=note=>{const n=strip(note).trim();return !n||GENERIC.includes(n)};
export const strip=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[đĐ]/g,'d').toLowerCase();
export const mask=s=>String(s).replace(/\d{8,}/g,x=>'…'+x.slice(-4));
export const hash=s=>{let h=5381;for(const c of s)h=(h*33^c.charCodeAt(0))>>>0;return h.toString(36)};
export const isOTP=t=>/\botp\b|ma xac (thuc|nhan)/.test(strip(t));
export const hasMoney=t=>/\d[\d.,]{2,}\s?(vnd|d)\b/.test(strip(t));
export const isVCB=t=>/(vcb|vietcombank|so du tk|sd tk)/.test(strip(t));
export const vcbId=r=>'vcb_'+hash(r.amt+'|'+r.ts+'|'+(r.bal??''));

export function catFor(note,dir,rules={}){
 const n=strip(note);
 for(const k in rules) if(k&&n.includes(k)) return rules[k];
 if(dir==='in'){for(const [c,r] of KW_IN) if(r.test(n)) return c;return 'thu'}
 for(const [c,r] of KW) if(r.test(n)) return c;
 return null;
}
export const ruleKey=note=>{const n=strip(note);if(GENERIC.includes(n.trim()))return'';return n.replace(/[^a-z ]/g,' ').split(/\s+/).filter(w=>w.length>1).slice(0,3).join(' ')};

// Giờ Việt Nam: máy chủ Vercel chạy giờ UTC nên luôn dựng thời điểm theo UTC+7
const vnTime=(y,mo,d,h=12,mi=0,s=0)=>Date.UTC(y,mo-1,d,h-7,mi,s);

// Số tài khoản / số thẻ (chỉ giữ 4 số cuối). Thẻ có tiền tố "the:"
export function acctOf(t){
 const sn=strip(t);
 const card=sn.match(/\b(?:the|so the|visa|mastercard|master|jcb|tdqt)\b[^0-9]{0,25}([0-9][0-9x*.…\s]{2,22}[0-9]{3,4})\b/);
 const tk=sn.match(/(?:so du tk|sd tk|\btk\b|tai khoan)\s*(?:vcb)?\s*[:#]?\s*([0-9x*.…]{3,})/);
 if(tk&&!/\bthe\b.*\bthanh toan\b|\bvisa\b/.test(sn.slice(0,(tk.index||0)))){const d=tk[1].replace(/\D/g,'');if(d.length>=3)return d.slice(-4)}
 if(card){const d=card[1].replace(/\D/g,'');if(d.length>=3)return 'the:'+d.slice(-4)}
 return null;
}
const REFCODE=/^(?=[A-Z0-9]*\d)(?=[A-Z0-9]*[A-Z])[A-Z0-9]{10,}$/;
export function parseVCB(t){
 const n=String(t).replace(/\s+/g,' ').trim(), sn=strip(n);
 if(!isVCB(n)) return null;
 const m=sn.match(/([+-])\s?(\d[\d.,]*)\s?(vnd|d)\b/); if(!m) return null;
 const amt=+m[2].replace(/[.,]/g,''); if(!amt) return null;
 const after=sn.slice(m.index+m[0].length);
 const b=after.match(/(?:so du|sd)\s*:?\s*(\d[\d.,]*)\s?(?:vnd|d)\b/);
 let ts=Date.now(),d;
 if((d=sn.match(/(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?/))) ts=vnTime(+d[3],+d[2],+d[1],+d[4],+d[5],+(d[6]||0));
 else if((d=sn.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?\s+(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/))) ts=vnTime(+d[6],+d[5],+d[4],+d[1],+d[2],+(d[3]||0));
 const r=n.match(/(?:\bRef\b|Nội dung|Noi dung|\bND\b)\s*:?\s*(.+)$/i);
 let note='';
 if(r) note=r[1].split('.').map(s=>s.trim()).filter(s=>/[A-Za-zÀ-ỹ]/.test(s)&&!/^(MBVCB|IBVCB|IBFT|VCB|FT\w*|CT|ZP\w*)$/i.test(s)).join(' ').replace(/\bCT tu\b.*$/i,'').split(/\s+/).filter(w=>!REFCODE.test(w)).join(' ').trim();
 const dir=m[1]==='+'?'in':'out';
 note=mask(note).slice(0,80)||(dir==='in'?'Tiền vào VCB':'Chi tiêu VCB');
 return {amt,dir,ts,bal:b?+b[1].replace(/[.,]/g,''):null,note,src:'vcb',acct:acctOf(n)};
}

const UNIT={k:1e3,'nghìn':1e3,'ngàn':1e3,nghin:1e3,ngan:1e3,'triệu':1e6,trieu:1e6,tr:1e6,'củ':1e6,cu:1e6,m:1e6};
export function parseMoney(s){const r=parseText(String(s));return r?r.amt:0}
export function parseText(raw){
 const t=String(raw).trim(), sn=strip(t); let day=0, base=null, rest=t;
 if(/\bhom qua\b/.test(sn)) day=-1; else if(/\bhom kia\b/.test(sn)) day=-2;
 const dm=t.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
 if(dm){const y=dm[3]?(dm[3].length===2?2000+ +dm[3]:+dm[3]):new Date().getFullYear();base=new Date(y,dm[2]-1,+dm[1],12,0);rest=rest.replace(dm[0],' ')}
 rest=rest.replace(/h[ôo]m (qua|kia|nay)/ig,' ').replace(/\b\d{1,2}[:h]\d{2}\b/g,' ');
 // "1tr rưỡi" = 1,5tr; "1 triệu 2" = 1tr2; "500 nghìn rưỡi" = 500,5k
 rest=rest.replace(/(\d+)\s?(triệu|trieu|tr|củ|cu)\s+r[ưu][ỡo]i\b/giu,(m,a,u)=>a+','+'5'+u)
  .replace(/(\d+)\s?(triệu|trieu|tr|củ|cu)\s+(\d{1,3})(?![\p{L}\d.,])/giu,(m,a,u,b)=>a+u+b);
 const re=/([+-])?\s?(\d+(?:[.,]\d+)*)\s?(k|nghìn|ngàn|nghin|ngan|triệu|trieu|tr|củ|cu|m|vnđ|vnd|đồng|dong|đ)?(\d{1,3})?(?![\p{L}\d])/giu;
 let best=null;
 for(const m of rest.matchAll(re)){
  const u=(m[3]||'').toLowerCase(), s=m[2], mul=UNIT[u]||1; let v;
  if(mul===1){v=/^\d{1,3}([.,]\d{3})+$/.test(s)?+s.replace(/[.,]/g,''):parseFloat(s.replace(',','.'));if(!u&&v<1000)v*=/^\d{1,3}[.,]\d{1,2}$/.test(s)?1e6:1000}
  else{v=parseFloat(s.replace(',','.'))*mul;if(m[4])v+=(+m[4])/10**m[4].length*mul}
  const c={v:Math.round(v),sign:m[1],unit:!!u,str:m[0]};
  if(!best||(c.unit&&!best.unit)||(c.unit===best.unit&&c.v>best.v)) best=c;
 }
 if(!best||!(best.v>0)) return null;
 const cash=/tien mat/.test(sn);
 // Tiền vào: có dấu +, hoặc từ khoá nhận/lương/hoàn tiền... và không mở đầu bằng động từ chi tiền
 const outVerb=/^(mua|tra|chi|chuyen cho|chuyen khoan cho|gui|dong|nop|cho|bieu|mung|dat|thanh toan)\b/.test(sn.replace(/^[+\-\s]+/,''));
 const giveTo=/\b(cho|tang|bieu)\b/.test(sn)&&!/\b(nhan|duoc)\b/.test(sn);
 const dir=best.sign==='+'||/^\+/.test(t)||(!outVerb&&!giveTo&&THU.test(sn))?'in':'out';
 const note=rest.replace(best.str,' ').replace(/ti[ềe]n m[ặa]t/ig,' ').replace(/\s+/g,' ').replace(/^[\s,.:;+\-]+|[\s,.:;\-]+$/g,'').trim();
 const d=base||new Date(); if(day) d.setDate(d.getDate()+day);
 return {amt:best.v,dir,ts:d.getTime(),note:mask(note).slice(0,80)||(dir==='in'?'Tiền vào':'Chi tiêu'),src:cash?'cash':'text'};
}

// ---- Danh mục do người dùng tự tạo / đổi tên / ẩn (lưu trong settings.cats) ----
const BASE_CATS=CATS.map(c=>[...c]);
const BASE_CN=Object.fromEntries(BASE_CATS);
const BASE_IN=[...INCOME];
const grp=c=>c.type==='both'?3:c.type==='in'?(c.builtin?4:5):c.id==='khac'?2:(c.builtin?0:1);
export function effectiveCats(list){
 const base=BASE_CATS.map(([id,name])=>({id,name,type:BASE_IN.includes(id)?'in':id==='noibo'?'both':'out',builtin:true,hidden:false}));
 const L=Array.isArray(list)?list.filter(c=>c&&typeof c.id==='string'):[];
 const by=Object.fromEntries(L.map(c=>[c.id,c]));
 const out=base.map(b=>{const o=by[b.id];return o?{...b,name:String(o.name||b.name).slice(0,40),hidden:!!o.hidden&&b.id!=='khac'&&b.id!=='thu',icon:o.icon,color:o.color}:b});
 for(const c of L) if(!BASE_CN[c.id]&&/^c_[a-z0-9]{3,20}$/.test(c.id)) out.push({id:c.id,name:String(c.name||'Danh mục').slice(0,40),type:c.type==='in'?'in':'out',builtin:false,hidden:!!c.hidden,icon:c.icon,color:c.color});
 return out.map((c,i)=>[c,i]).sort((a,b)=>grp(a[0])-grp(b[0])||a[1]-b[1]).map(x=>x[0]);
}
// Tên danh mục tự tạo cũng dùng làm từ khoá: nội dung có "ông bà nội" → danh mục "Ông bà nội"
export const nameRules=cats=>Object.fromEntries(cats.filter(c=>!c.builtin&&!c.hidden).map(c=>[strip(c.name).replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim(),c.id]).filter(([k])=>k.length>=3));
export const catList=(cats=effectiveCats())=>cats.filter(c=>!c.hidden).map(c=>c.id+': '+c.name+(c.type==='in'?' (khoản thu)':c.type==='both'?' (chuyển giữa tài khoản của chính mình)':'')).join('; ');
export function promptParse(isImage,text,today,cats=effectiveCats()){
 const ins=cats.filter(c=>!c.hidden&&c.type!=='out').map(c=>c.id).join(', ');
 return `Trích xuất MỘT giao dịch tài chính cá nhân ở Việt Nam từ ${isImage?'ảnh chụp màn hình chuyển khoản / hoá đơn đính kèm':'tin nhắn dưới đây'}. Hôm nay là ${today}.
Trả về DUY NHẤT JSON đúng dạng: {"amount": số nguyên VND, "dir": "out" hoặc "in", "note": "nội dung chuyển khoản hoặc tên người nhận / cửa hàng, tối đa 60 ký tự, KHÔNG ghi số tài khoản", "date": "YYYY-MM-DD" hoặc null, "time": "HH:MM" hoặc null, "cat": id danh mục}.
Quy tắc chiều tiền: "in" khi chị là người NHẬN tiền (ảnh biến động số dư có dấu +, chữ "Nhận tiền", "Tiền vào", "Ghi có", "+...VND", người khác chuyển cho chị, lương, hoàn tiền); "out" khi chị là người chuyển/chi tiền (dấu -, "Chuyển tiền thành công", "Ghi nợ", hoá đơn thanh toán).
Danh mục (id: tên): ${catList(cats)}. Với khoản thu chọn một trong: ${ins}. Nếu không thấy số tiền thì amount = 0.${isImage?'':'\nTin nhắn: """'+text+'"""'}`;
}
export function promptCat(note,amt,dir,cats=effectiveCats()){
 return `Phân loại giao dịch chi tiêu cá nhân ở Việt Nam vào đúng MỘT danh mục. Danh mục (id: tên): ${catList(cats)}.
Giao dịch: "${note}", ${amt} VND, ${dir==='in'?'tiền vào':'tiền ra'}. Chỉ trả về JSON {"cat":"<id>"}.`;
}
// Chuyển kết quả AI thành giao dịch; ngày giờ AI trả về hiểu theo giờ Việt Nam
// Số tiền AI trả về có thể là số hoặc chữ ("2.250.000", "2,25tr", "-50,000 VND")
export function toAmt(a){
 if(typeof a==='number')return Math.round(Math.abs(a));
 const s=String(a||'').trim();if(!s)return 0;
 if(/(tr|triệu|trieu|k|nghìn|nghin|ngàn|ngan|củ)\b/i.test(s)){const p=parseText(s);return p?p.amt:0}
 const d=s.replace(/[.,]\d{1,2}$/,'').replace(/[^\d]/g,'');return d?+d:0;
}
export function fromAI(v,src,ids){
 if(!v)return null;const amount=toAmt(v.amount);
 if(!(amount>0)) return null;v={...v,amount};
 let ts=Date.now();
 if(v.date&&/^\d{4}-\d{2}-\d{2}$/.test(v.date)){const [y,mo,dd]=v.date.split('-').map(Number);const [h,mi]=(/^\d{1,2}:\d{2}$/.test(v.time||'')?v.time:'12:00').split(':').map(Number);ts=vnTime(y,mo,dd,h,mi)}
 return {amt:Math.round(v.amount),dir:v.dir==='in'?'in':'out',ts,note:mask(String(v.note||'')).slice(0,80)||'Giao dịch',cat:(ids?ids.includes(v.cat):!!CN[v.cat])?v.cat:null,src};
}
