// AI đọc ảnh chuyển khoản / tin nhắn và phân loại. Chỉ người đã đăng nhập mới gọi được.
import {userFrom,askClaude,askTool,vnToday} from '../lib/server.js';
import {promptParse,promptCat,fromAI,effectiveCats} from '../lib/parse.js';

const TOOL={name:'ghi_giao_dich',description:'Ghi lại một giao dịch đọc được từ ảnh hoặc tin nhắn.',input_schema:{type:'object',properties:{
 amount:{type:'integer',description:'Số tiền của giao dịch, đơn vị VND, số nguyên dương, KHÔNG có dấu chấm/phẩy. Ví dụ 2.250.000 đ → 2250000. Không lấy số dư tài khoản, không lấy phí.'},
 dir:{type:'string',enum:['out','in'],description:'out = tiền ra (chuyển đi, thanh toán), in = tiền vào (nhận tiền)'},
 note:{type:'string',description:'Nội dung chuyển khoản hoặc tên người nhận / cửa hàng, tối đa 60 ký tự, không ghi số tài khoản'},
 date:{type:'string',description:'Ngày giao dịch dạng YYYY-MM-DD, để trống nếu không thấy'},
 time:{type:'string',description:'Giờ giao dịch dạng HH:MM, để trống nếu không thấy'},
 cat:{type:'string',description:'id danh mục phù hợp nhất'},
 ly_do:{type:'string',description:'Chỉ điền khi KHÔNG đọc được số tiền: giải thích ngắn bằng tiếng Việt vì sao'}},
 required:['amount','dir','note','cat']}};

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
  prompt+='\nGọi công cụ ghi_giao_dich. Nếu ảnh có nhiều số tiền, chọn số tiền của giao dịch (thường in to nhất, có dấu - hoặc +), không chọn số dư hay phí. Nếu thật sự không có số tiền, đặt amount = 0 và ghi ly_do.';
  // Ảnh dùng model mạnh hơn để đọc chữ nhỏ; lỗi thì thử lại bằng model nhẹ
  const models=imgs.length?[process.env.AI_IMAGE_MODEL||'claude-sonnet-5-5',process.env.AI_MODEL||'claude-haiku-5-5']:[process.env.AI_MODEL||'claude-haiku-5-5'];
  let v=null,lastErr=null;
  for(const m of models){
   try{v=await askTool(prompt,imgs,TOOL,m);const tx=fromAI(v,imgs.length?'img':'text',ids);if(tx)return res.status(200).json({tx,model:m});}
   catch(e){lastErr=e}
  }
  if(!v&&lastErr)throw lastErr;
  return res.status(200).json({tx:null,reason:(v&&v.ly_do)||'AI không tìm thấy số tiền trong ảnh.'});
 }catch(e){
  return res.status(500).json({error:String(e.message||e)});
 }
}
