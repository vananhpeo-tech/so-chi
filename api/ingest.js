// Địa chỉ nhận thông báo VCB từ MacroDroid: POST /api/ingest?token=MÃ_CỦA_CHỊ
// Nội dung gửi: JSON {"text":"..."} hoặc văn bản thuần.
import {sb,askClaude,bodyText} from '../lib/server.js';
import {parseVCB,isOTP,isVCB,catFor,vcbId,promptCat,mask,effectiveCats,nameRules} from '../lib/parse.js';

export default async function handler(req,res){
 if(req.method==='GET') return res.status(200).json({ok:true,hint:'Gửi POST kèm nội dung thông báo VCB.'});
 if(req.method!=='POST') return res.status(405).json({error:'Chỉ nhận POST'});
 try{
  const token=String(req.query.token||req.headers['x-token']||'').trim();
  if(token.length<20) return res.status(401).json({error:'Thiếu mã nhận'});
  const st=await sb('settings?select=user_id,cats&ingest_token=eq.'+encodeURIComponent(token));
  if(!st||!st.length) return res.status(401).json({error:'Mã nhận không đúng'});
  const uid=st[0].user_id;
  // Ghi lại lần nhận gần nhất để dò lỗi (chỉ lưu 80 ký tự đầu, đã che số tài khoản)
  const note=async(result,extra={})=>{try{await sb('settings?user_id=eq.'+uid,{method:'PATCH',body:{last_ingest:{at:Date.now(),result,preview:mask(bodyText(req)).replace(/\s+/g,' ').slice(0,80),...extra}},headers:{Prefer:'return=minimal'}})}catch(e){}};

  const text=bodyText(req).slice(0,2000);
  if(!text.trim()){await note('empty');return res.status(400).json({error:'Nội dung trống'})}
  if(isOTP(text)){await note('otp');return res.status(200).json({skipped:'otp'})}
  if(!isVCB(text)){await note('not_vcb');return res.status(200).json({skipped:'not_vcb'})}
  const r=parseVCB(text);
  if(!r){await note('no_amount');return res.status(200).json({skipped:'no_amount'})}

  const id=vcbId(r);
  const same=await sb('tx?select=id&id=eq.'+encodeURIComponent(id));
  if(same.length){await note('duplicate');return res.status(200).json({skipped:'duplicate'})}

  // Giao dịch đã ghi bằng ảnh chuyển khoản trong vòng 15 phút: chỉ bổ sung số dư, không ghi trùng
  const near=await sb(`tx?select=id&user_id=eq.${uid}&amt=eq.${r.amt}&dir=eq.${r.dir}&src=eq.img&ts=gte.${r.ts-15*60e3}&ts=lte.${r.ts+15*60e3}&limit=1`);
  if(near.length){
   if(r.bal!=null) await sb('tx?id=eq.'+encodeURIComponent(near[0].id),{method:'PATCH',body:{bal:r.bal}});
   await note('merged');return res.status(200).json({merged:near[0].id});
  }

  const cats=effectiveCats(st[0].cats),ids=cats.filter(c=>!c.hidden).map(c=>c.id),CNx=Object.fromEntries(cats.map(c=>[c.id,c.name]));
  const rules={...nameRules(cats)};for(const x of await sb('rules?select=key,cat&user_id=eq.'+uid))rules[x.key]=x.cat;
  let cat=catFor(r.note,r.dir,rules);
  if(!cat&&process.env.ANTHROPIC_API_KEY){try{const v=await askClaude(promptCat(r.note,r.amt,r.dir,cats));if(v&&ids.includes(v.cat))cat=v.cat}catch(e){}}
  const tx={id,user_id:uid,amt:r.amt,dir:r.dir,cat:cat||(r.dir==='in'?'thu':'khac'),note:r.note,bank_note:r.note,src:'vcb',ts:r.ts,bal:r.bal};
  await sb('tx',{method:'POST',body:tx,headers:{Prefer:'resolution=ignore-duplicates,return=minimal'}});
  await note('ok',{amt:tx.amt,dir:tx.dir});
  return res.status(200).json({ok:true,amt:tx.amt,dir:tx.dir,cat:CNx[tx.cat]||tx.cat,note:tx.note});
 }catch(e){
  return res.status(500).json({error:String(e.message||e)});
 }
}
