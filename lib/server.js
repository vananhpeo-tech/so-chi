// Tiện ích phía máy chủ: gọi Supabase (REST) và Claude API bằng fetch, không cần thư viện ngoài
const env=k=>{const v=process.env[k];if(!v)throw new Error('Thiếu biến môi trường '+k);return v};

export async function sb(path,{method='GET',body,headers={}}={}){
 const key=env('SUPABASE_SERVICE_ROLE_KEY');
 // Khóa kiểu cũ (JWT, bắt đầu bằng eyJ) gửi kèm Authorization; khóa mới (sb_secret_...) chỉ gửi qua apikey
 const auth=key.startsWith('eyJ')?{Authorization:'Bearer '+key}:{};
 const r=await fetch(env('SUPABASE_URL').replace(/\/$/,'')+'/rest/v1/'+path,{method,headers:{apikey:key,...auth,'Content-Type':'application/json',...headers},body:body?JSON.stringify(body):undefined});
 const txt=await r.text();
 if(!r.ok) throw new Error('Supabase '+r.status+': '+txt.slice(0,200));
 return txt?JSON.parse(txt):null;
}

// Xác minh người dùng từ token đăng nhập của Supabase gửi từ trình duyệt
export async function userFrom(req){
 const h=req.headers.authorization||'';const jwt=h.startsWith('Bearer ')?h.slice(7):'';
 if(!jwt) return null;
 const r=await fetch(env('SUPABASE_URL').replace(/\/$/,'')+'/auth/v1/user',{headers:{apikey:env('SUPABASE_ANON_KEY'),Authorization:'Bearer '+jwt}});
 if(!r.ok) return null;
 const u=await r.json();return u&&u.id?u:null;
}

// Gọi Claude, trả về đối tượng JSON trong câu trả lời (hoặc null)
export async function askClaude(prompt,image){
 const content=[];
 if(image){const m=String(image).match(/^data:(image\/(?:png|jpeg|webp|gif));base64,(.+)$/);if(!m)throw new Error('Ảnh không hợp lệ');content.push({type:'image',source:{type:'base64',media_type:m[1],data:m[2]}})}
 content.push({type:'text',text:prompt});
 const r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'x-api-key':env('ANTHROPIC_API_KEY'),'anthropic-version':'2023-06-01','content-type':'application/json'},
  body:JSON.stringify({model:process.env.AI_MODEL||'claude-haiku-5-5',max_tokens:400,messages:[{role:'user',content}]})});
 const j=await r.json();
 if(!r.ok) throw new Error('Claude API '+r.status+': '+JSON.stringify(j).slice(0,200));
 const text=(j.content||[]).filter(c=>c.type==='text').map(c=>c.text).join('');
 const m=text.match(/\{[\s\S]*\}/);
 try{return m?JSON.parse(m[0]):null}catch(e){return null}
}

export function bodyText(req){
 const b=req.body;
 if(b==null) return '';
 if(typeof b==='string'){try{const j=JSON.parse(b);return String(j.text??j.message??j.body??b)}catch(e){return b}}
 if(Buffer.isBuffer(b)) return b.toString('utf8');
 return String(b.text??b.message??b.body??'');
}
export const vnToday=()=>new Date(Date.now()+7*3600e3).toISOString().slice(0,10);

// Gọi Claude và buộc trả lời bằng "công cụ" có cấu trúc cố định → luôn ra JSON hợp lệ
export async function askTool(prompt,images,tool,model){
 const content=[];
 for(const image of images||[]){const m=String(image).match(/^data:(image\/(?:png|jpeg|webp|gif));base64,(.+)$/);if(!m)throw new Error('Ảnh không hợp lệ');content.push({type:'image',source:{type:'base64',media_type:m[1],data:m[2]}})}
 content.push({type:'text',text:prompt});
 const r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'x-api-key':env('ANTHROPIC_API_KEY'),'anthropic-version':'2023-06-01','content-type':'application/json'},
  body:JSON.stringify({model,max_tokens:800,tools:[tool],tool_choice:{type:'tool',name:tool.name},messages:[{role:'user',content}]})});
 const j=await r.json().catch(()=>({}));
 if(!r.ok){const e=new Error('Claude API '+r.status+': '+JSON.stringify(j).slice(0,300));e.status=r.status;throw e}
 const u=(j.content||[]).find(c=>c.type==='tool_use');
 return u?u.input:null;
}

