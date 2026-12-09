// Trả về thông tin công khai để giao diện kết nối Supabase (anon key vốn được phép công khai)
export default function handler(req,res){
 const url=process.env.SUPABASE_URL,anon=process.env.SUPABASE_ANON_KEY;
 res.setHeader('Cache-Control','no-store');
 if(!url||!anon) return res.status(500).json({error:'Chưa cấu hình SUPABASE_URL và SUPABASE_ANON_KEY trên Vercel.'});
 res.status(200).json({url,anon,ai:!!process.env.ANTHROPIC_API_KEY});
}
