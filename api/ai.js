// AI đọc ảnh chuyển khoản / tin nhắn và phân loại. Chỉ người đã đăng nhập mới gọi được.
import {userFrom,askClaude,askTool,vnToday,sb} from '../lib/server.js';
import {promptParse,promptCat,fromAI,effectiveCats} from '../lib/parse.js';

const ITEM={type:'object',properties:{
 amount:{type:'integer',description:'Số tiền VND, số nguyên dương, KHÔNG có dấu chấm/phẩy. Ví dụ 2.250.000 đ → 2250000. Không lấy số dư tài khoản, không lấy phí vận chuyển riêng nếu đã có tổng.'},
 dir:{type:'string',enum:['out','in'],description:'out = tiền ra (chuyển đi, mua, thanh toán), in = tiền vào (nhận tiền, hoàn tiền)'},
 note:{type:'string',description:'Nội dung chuyển khoản, tên sản phẩm hoặc tên người nhận / cửa hàng, tối đa 60 ký tự, không ghi số tài khoản'},
 date:{type:'string',description:'Ngày giao dịch YYYY-MM-DD, để trống nếu không thấy'},
 time:{type:'string',description:'Giờ HH:MM, để trống nếu không thấy'},
 cat:{type:'string',description:'id danh mục phù hợp nhất'}},required:['amount','dir','note','cat']};
const TOOL={name:'ghi_giao_dich',description:'Ghi lại các giao dịch đọc được từ ảnh hoặc tin nhắn.',input_schema:{type:'object',properties:{
 loai:{type:'string',enum:['mot_giao_dich','danh_sach'],description:'mot_giao_dich: ảnh là MỘT giao dịch (biên lai chuyển khoản, một hoá đơn có tổng tiền). danh_sach: ảnh có NHIỀU khoản riêng lẻ (lịch sử đơn hàng, sao kê nhiều dòng, danh sách sản phẩm không có tổng chung).'},
 giao_dich:{type:'array',items:ITEM,description:'mot_giao_dich: đúng 1 phần tử (dùng số TỔNG nếu hoá đơn có tổng). danh_sach: mỗi khoản một phần tử, theo thứ tự trong ảnh, tối đa 30.'},
 ly_do:{type:'string',description:'Chỉ điền khi KHÔNG đọc được số tiền nào: giải thích ngắn bằng tiếng Việt vì sao'}},
 required:['loai','giao_dich']}};


// AI đôi khi trả danh sách dưới dạng chuỗi JSON, hoặc dùng tên trường khác → chuẩn hoá
const parseMaybe=x=>{if(typeof x!=='string')return x;try{return JSON.parse(x)}catch(e){return x}};
function listOf(v){
 v=parseMaybe(v);if(!v)return [];if(Array.isArray(v))return v;
 for(const k of ['giao_dich','items','transactions','danh_sach','list']){const a=parseMaybe(v[k]);if(Array.isArray(a))return a;if(a&&typeof a==='object')return [a]}
 return v.amount!=null||v.so_tien!=null?[v]:[];
}
function norm(x){x=parseMaybe(x)||{};return {amount:x.amount??x.so_tien??x.price??x.gia??x.tien,dir:x.dir??x.chieu??'out',note:x.note??x.noi_dung??x.name??x.ten??'',date:x.date??x.ngay??'',time:x.time??x.gio??'',cat:x.cat??x.danh_muc??''}}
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
