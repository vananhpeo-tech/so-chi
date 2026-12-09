// AI đọc ảnh chuyển khoản / tin nhắn và phân loại. Chỉ người đã đăng nhập mới gọi được.
import {userFrom,askClaude,vnToday} from '../lib/server.js';
import {promptParse,promptCat,fromAI,CN} from '../lib/parse.js';

export default async function handler(req,res){
 if(req.method!=='POST') return res.status(405).json({error:'Chỉ nhận POST'});
 try{
  const user=await userFrom(req);
  if(!user) return res.status(401).json({error:'Chưa đăng nhập'});
  const b=typeof req.body==='string'?JSON.parse(req.body):(req.body||{});
  if(b.mode==='cat'){
   const v=await askClaude(promptCat(String(b.note||'').slice(0,120),+b.amt||0,b.dir));
   return res.status(200).json({cat:v&&CN[v.cat]?v.cat:null});
  }
  const img=b.image||null;
  const v=await askClaude(promptParse(!!img,String(b.text||'').slice(0,1000),vnToday()),img);
  return res.status(200).json({tx:fromAI(v,img?'img':'text')});
 }catch(e){
  return res.status(500).json({error:String(e.message||e)});
 }
}
