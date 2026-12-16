// AI đọc ảnh chuyển khoản / tin nhắn và phân loại. Chỉ người đã đăng nhập mới gọi được.
import {userFrom,askClaude,askTool,vnToday,sb} from '../lib/server.js';
import {promptParse,promptCat,fromAI,effectiveCats} from '../lib/parse.js';
import {TOOL,listOf,norm} from '../lib/aitool.js';

async function logAI(uid,info){try{await sb('settings?user_id=eq.'+uid,{method:'PATCH',body:{last_ai:{at:Date.now(),...info}},headers:{Prefer:'return=minimal'}})}catch(e){}}

export default async function handler(req,res){
 if(req.method!=='POST') return res.status(405).json({error:'Chỉ nhận POST'});
 try{
  const user=await userFrom(req);
  if(!user) return res.status(401).json({error:'Chưa đăng nhập'});
  const b=typeof req.body==='string'?JSON.parse(req.body):(req.body||{});
  const cats=effectiveCats(Array.isArray(b.cats)?b.cats.slice(0,80):null),ids=cats.filter(c=>!c.hidden).map(c=>c.id);
  if(b.mode==='cat'){
   const v=await askClaude(promptCat(String(b.note||'').slice(0,120),+b.amt||0,b.dir,cats));
   return res.status(200).json({cat:v&&ids.includes(v.cat)?v.cat:null});
  }
  const imgs=(Array.isArray(b.images)?b.images:b.image?[b.image]:[]).slice(0,3);
  let prompt=promptParse(imgs.length>0,String(b.text||'').slice(0,1000),vnToday(),cats);
  if(imgs.length>1)prompt='Các ảnh đính kèm là các phần (từ trên xuống dưới) của CÙNG MỘT ảnh chụp màn hình, đọc gộp lại như một giao dịch.\n'+prompt;
  prompt+='\nGọi công cụ ghi_giao_dich. Ảnh biên lai/biến động số dư → 1 giao dịch với số tiền chính (thường in to nhất, có dấu - hoặc +), không lấy số dư hay phí. Hoá đơn có dòng TỔNG → 1 giao dịch theo tổng. Ảnh có nhiều đơn hàng/món/dòng giao dịch riêng mà không có tổng chung → loai = danh_sach, liệt kê từng khoản. Bỏ qua giá gốc bị gạch ngang, chỉ lấy giá thực trả.';
  // Ảnh dùng model mạnh hơn để đọc chữ nhỏ; lỗi thì thử lại bằng model nhẹ
  const models=imgs.length?[process.env.AI_IMAGE_MODEL||'claude-sonnet-5-5',process.env.AI_MODEL||'claude-haiku-5-5']:[process.env.AI_MODEL||'claude-haiku-5-5'];
  let v=null,lastErr=null;
  for(const m of models){
   try{
    v=await askTool(prompt,imgs,TOOL,m);
    const txs=listOf(v).slice(0,30).map(x=>fromAI(norm(x),imgs.length?'img':'text',ids)).filter(Boolean);
    await logAI(user.id,{model:m,n:txs.length,raw:JSON.stringify(v).slice(0,1500)});
    if(txs.length)return res.status(200).json({txs,tx:txs[0],kind:txs.length>1?'list':'single',model:m});
   }catch(e){lastErr=e;await logAI(user.id,{model:m,error:String(e.message||e).slice(0,500)})}
  }
  if(!v&&lastErr)throw lastErr;
  return res.status(200).json({tx:null,txs:[],reason:(v&&v.ly_do)||'AI không tìm thấy số tiền trong ảnh.'});
 }catch(e){
  return res.status(500).json({error:String(e.message||e)});
 }
}
