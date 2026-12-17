// Địa chỉ nhận thông báo VCB / thẻ từ MacroDroid: POST /api/ingest?token=MÃ_CỦA_CHỊ
// Nội dung gửi: JSON {"text":"..."} hoặc văn bản thuần.
import {sb,askClaude,askTool,bodyText,vnToday} from '../lib/server.js';
import {strip,parseVCB,isOTP,isVCB,hasMoney,acctOf,catFor,vcbId,promptCat,promptParse,fromAI,mask,effectiveCats,nameRules} from '../lib/parse.js';
import {TOOL,listOf,norm} from '../lib/aitool.js';

export default async function handler(req,res){
 if(req.method==='GET') return res.status(200).json({ok:true,hint:'Gửi POST kèm nội dung thông báo VCB.'});
 if(req.method!=='POST') return res.status(405).json({error:'Chỉ nhận POST'});
 try{
  const token=String(req.query.token||req.headers['x-token']||'').trim();
  if(token.length<20) return res.status(401).json({error:'Thiếu mã nhận'});
  const st=await sb('settings?select=user_id,cats,ingest_log&ingest_token=eq.'+encodeURIComponent(token));
  if(!st||!st.length) return res.status(401).json({error:'Mã nhận không đúng'});
  const uid=st[0].user_id;
  // Nhật ký 20 tin gần nhất để dò lỗi (đã che số tài khoản)
  const note=async(result,extra={})=>{try{const e={at:Date.now(),result,preview:mask(bodyText(req)).replace(/\s+/g,' ').slice(0,160),...extra};const log=[e,...(Array.isArray(st[0].ingest_log)?st[0].ingest_log:[])].slice(0,20);await sb('settings?user_id=eq.'+uid,{method:'PATCH',body:{last_ingest:e,ingest_log:log},headers:{Prefer:'return=minimal'}})}catch(e){}};

  const text=bodyText(req).slice(0,2000);
  if(!text.trim()){await note('empty');return res.status(400).json({error:'Nội dung trống'})}
  if(isOTP(text)){await note('otp');return res.status(200).json({skipped:'otp'})}
  const cats=effectiveCats(st[0].cats),ids=cats.filter(c=>!c.hidden).map(c=>c.id),CNx=Object.fromEntries(cats.map(c=>[c.id,c.name]));

  let r=isVCB(text)?parseVCB(text):null,via='rule';
  // Thông báo thẻ (Visa…) hoặc mẫu tin lạ có số tiền: nhờ AI đọc
  if(!r&&hasMoney(text)&&process.env.ANTHROPIC_API_KEY){
   try{const v=await askTool(promptParse(false,text,vnToday(),cats)+'\nĐây là thông báo biến động của ngân hàng hoặc thẻ (Visa/Mastercard). Gọi công cụ ghi_giao_dich với đúng 1 giao dịch: số tiền giao dịch (không phải số dư, không phải hạn mức), nơi chi tiêu ghi vào note.',[],TOOL,process.env.AI_MODEL||'claude-haiku-5-5');
    const x=listOf(v)[0];const t=x?fromAI(norm(x),'vcb',ids):null;
    if(t){r={...t,bal:null,acct:acctOf(text)};via='ai'}}catch(e){}
  }
  if(!r){await note(isVCB(text)||hasMoney(text)?'no_amount':'not_vcb');return res.status(200).json({skipped:'no_amount'})}
  if(!r.acct)r.acct=acctOf(text);

  // Thông báo huỷ giao dịch thẻ: đánh dấu khoản chi gốc là đã huỷ (không tính vào chi tiêu), không ghi thêm
  if(/\bhuy (gd|giao dich)\b/.test(strip(text))){
   const q=`tx?select=id,note&user_id=eq.${uid}&amt=eq.${r.amt}&dir=eq.out&ts=gte.${Date.now()-4*864e5}${r.acct?'&acct=eq.'+encodeURIComponent(r.acct):''}&cat=neq.noibo&order=ts.desc&limit=1`;
   const o=await sb(q);
   if(o.length){await sb('tx?id=eq.'+encodeURIComponent(o[0].id),{method:'PATCH',body:{cat:'noibo',note:('[Đã huỷ] '+o[0].note).slice(0,80)}});await note('voided');return res.status(200).json({voided:o[0].id})}
   await note('void_nomatch');return res.status(200).json({skipped:'void_nomatch'});
  }
  const id=vcbId(r);
  const same=await sb('tx?select=id&id=eq.'+encodeURIComponent(id));
  if(same.length){await note('duplicate');return res.status(200).json({skipped:'duplicate'})}

  // Giao dịch đã ghi bằng ảnh chuyển khoản trong vòng 15 phút: chỉ bổ sung số dư, không ghi trùng
  const near=await sb(`tx?select=id&user_id=eq.${uid}&amt=eq.${r.amt}&dir=eq.${r.dir}&src=eq.img&ts=gte.${r.ts-15*60e3}&ts=lte.${r.ts+15*60e3}&limit=1`);
  if(near.length){
   await sb('tx?id=eq.'+encodeURIComponent(near[0].id),{method:'PATCH',body:{...(r.bal!=null?{bal:r.bal}:{}),...(r.acct?{acct:r.acct}:{})}});
   await note('merged');return res.status(200).json({merged:near[0].id});
  }

  const rules={...nameRules(cats)};for(const x of await sb('rules?select=key,cat&user_id=eq.'+uid))rules[x.key]=x.cat;
  let cat=catFor(r.note,r.dir,rules)||(r.cat&&ids.includes(r.cat)?r.cat:null);
  if(!cat&&process.env.ANTHROPIC_API_KEY){try{const v=await askClaude(promptCat(r.note,r.amt,r.dir,cats));if(v&&ids.includes(v.cat))cat=v.cat}catch(e){}}
  const tx={id,user_id:uid,amt:r.amt,dir:r.dir,cat:cat||(r.dir==='in'?'thu':'khac'),note:r.note,bank_note:r.note,src:'vcb',ts:r.ts,bal:r.bal,acct:r.acct||null};
  await sb('tx',{method:'POST',body:tx,headers:{Prefer:'resolution=ignore-duplicates,return=minimal'}});
  await note('ok',{amt:tx.amt,dir:tx.dir,via});
  return res.status(200).json({ok:true,amt:tx.amt,dir:tx.dir,cat:CNx[tx.cat]||tx.cat,note:tx.note,acct:tx.acct});
 }catch(e){
  return res.status(500).json({error:String(e.message||e)});
 }
}
