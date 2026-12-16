// Mẫu kết quả có cấu trúc buộc AI trả về, dùng chung cho /api/ai và /api/ingest
export const ITEM={type:'object',properties:{
 amount:{type:'integer',description:'Số tiền VND, số nguyên dương, KHÔNG có dấu chấm/phẩy. Ví dụ 2.250.000 đ → 2250000. Không lấy số dư tài khoản, không lấy phí vận chuyển riêng nếu đã có tổng.'},
 dir:{type:'string',enum:['out','in'],description:'out = tiền ra (chuyển đi, mua, thanh toán), in = tiền vào (nhận tiền, hoàn tiền)'},
 note:{type:'string',description:'Nội dung chuyển khoản, tên sản phẩm hoặc tên người nhận / cửa hàng, tối đa 60 ký tự, không ghi số tài khoản'},
 date:{type:'string',description:'Ngày giao dịch YYYY-MM-DD, để trống nếu không thấy'},
 time:{type:'string',description:'Giờ HH:MM, để trống nếu không thấy'},
 cat:{type:'string',description:'id danh mục phù hợp nhất'}},required:['amount','dir','note','cat']};
export const TOOL={name:'ghi_giao_dich',description:'Ghi lại các giao dịch đọc được từ ảnh hoặc tin nhắn.',input_schema:{type:'object',properties:{
 loai:{type:'string',enum:['mot_giao_dich','danh_sach'],description:'mot_giao_dich: ảnh là MỘT giao dịch (biên lai chuyển khoản, một hoá đơn có tổng tiền). danh_sach: ảnh có NHIỀU khoản riêng lẻ (lịch sử đơn hàng, sao kê nhiều dòng, danh sách sản phẩm không có tổng chung).'},
 giao_dich:{type:'array',items:ITEM,description:'mot_giao_dich: đúng 1 phần tử (dùng số TỔNG nếu hoá đơn có tổng). danh_sach: mỗi khoản một phần tử, theo thứ tự trong ảnh, tối đa 30.'},
 ly_do:{type:'string',description:'Chỉ điền khi KHÔNG đọc được số tiền nào: giải thích ngắn bằng tiếng Việt vì sao'}},
 required:['loai','giao_dich']}};


// AI đôi khi trả danh sách dưới dạng chuỗi JSON, hoặc dùng tên trường khác → chuẩn hoá
export const parseMaybe=x=>{if(typeof x!=='string')return x;try{return JSON.parse(x)}catch(e){return x}};
export function listOf(v){
 v=parseMaybe(v);if(!v)return [];if(Array.isArray(v))return v;
 for(const k of ['giao_dich','items','transactions','danh_sach','list']){const a=parseMaybe(v[k]);if(Array.isArray(a))return a;if(a&&typeof a==='object')return [a]}
 return v.amount!=null||v.so_tien!=null?[v]:[];
}
export function norm(x){x=parseMaybe(x)||{};return {amount:x.amount??x.so_tien??x.price??x.gia??x.tien,dir:x.dir??x.chieu??'out',note:x.note??x.noi_dung??x.name??x.ten??'',date:x.date??x.ngay??'',time:x.time??x.gio??'',cat:x.cat??x.danh_muc??''}}
