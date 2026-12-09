# Sổ chi 🐷

App chi tiêu cá nhân: tự nhận thông báo biến động số dư VCB (qua MacroDroid trên Android), đọc ảnh chuyển khoản bằng AI, ghi nhanh bằng tin nhắn hoặc giọng nói, dashboard realtime trên điện thoại và máy tính.

- **Giao diện:** `index.html` (PWA, cài được như app trên Android)
- **Máy chủ:** `api/ingest.js` (nhận thông báo VCB), `api/ai.js` (AI đọc ảnh, phân loại), `api/config.js`
- **Cơ sở dữ liệu:** Supabase, cấu trúc trong `supabase/schema.sql`
- Không cần cài thư viện, không cần build.

---

## Hướng dẫn triển khai (làm một lần, khoảng 20 phút)

### Bước 1 – Tạo cơ sở dữ liệu Supabase
1. Vào https://supabase.com → **Start your project** → đăng nhập bằng GitHub.
2. **New project**: đặt tên `so-chi`, đặt mật khẩu database (lưu lại), Region chọn **Southeast Asia (Singapore)** → **Create**.
3. Khi project tạo xong: menu trái **SQL Editor** → **New query** → dán toàn bộ nội dung file `supabase/schema.sql` → **Run**. Thấy "Success" là được.
4. Menu trái **Project Settings → API Keys** (hoặc **API**), ghi lại 3 thứ:
   - **Project URL** (dạng `https://xxxx.supabase.co`, ở mục Data API / Project Settings → API)
   - Khóa công khai: **anon public** (hoặc **Publishable key**)
   - Khóa bí mật: **service_role** (hoặc **Secret key**) – ⚠️ tuyệt đối không chia sẻ khóa này.

### Bước 2 – Lấy khóa AI của Claude
1. Vào https://console.anthropic.com → đăng nhập → **Settings → Billing**: nạp ít tiền trả trước.
2. **API Keys → Create Key** → đặt tên `so-chi` → sao chép khóa (`sk-ant-...`).

### Bước 3 – Đưa lên Vercel
1. Vào https://vercel.com → **Sign up / Log in with GitHub**.
2. **Add New… → Project** → chọn repo **so-chi** → **Import**.
3. **Framework Preset:** `Other`. Không cần sửa gì khác.
4. Mở **Environment Variables**, thêm 4 biến:

   | Tên | Giá trị |
   |---|---|
   | `SUPABASE_URL` | Project URL ở bước 1 |
   | `SUPABASE_ANON_KEY` | khóa anon / publishable |
   | `SUPABASE_SERVICE_ROLE_KEY` | khóa service_role / secret |
   | `ANTHROPIC_API_KEY` | khóa `sk-ant-...` ở bước 2 |

5. Bấm **Deploy**. Xong sẽ có địa chỉ dạng `https://so-chi-xxxx.vercel.app`.
   (Có thể đổi tên đẹp hơn ở **Settings → Domains**, ví dụ `so-chi-vania.vercel.app`.)

### Bước 4 – Hoàn tất đăng nhập
1. Quay lại Supabase → **Authentication → URL Configuration** → **Site URL** dán địa chỉ Vercel → **Save**.
2. Mở địa chỉ Vercel trên máy tính → nhập email + mật khẩu → **Tạo tài khoản lần đầu** → mở email, bấm xác nhận → quay lại **Đăng nhập**.
3. Sau khi đã có tài khoản, **khóa đăng ký mới** để không ai khác tạo được tài khoản: Supabase → **Authentication → Sign In / Providers** → tắt **Allow new users to sign up**.

### Bước 5 – Cài lên điện thoại Android
Mở địa chỉ Vercel bằng **Chrome** → đăng nhập → bấm **⋮** → **Cài đặt ứng dụng** (hoặc **Thêm vào màn hình chính**). App Sổ chi có icon heo đất, mở toàn màn hình như app thật.

### Bước 6 – Tự động nhận thông báo VCB
Trong app, kéo xuống cuối → **Tự động nhận thông báo VCB (MacroDroid)** → sao chép địa chỉ nhận và làm theo 5 bước hướng dẫn ngay trong app.

### Bước 7 (tuỳ chọn) – Chuyển dữ liệu từ bản cũ trên Claude
Ở bản cũ bấm **Sao chép CSV tháng này** → ở bản mới mở **Nhập dữ liệu từ bản cũ** → dán → **Nhập**. Làm lần lượt từng tháng.

---

## Bảo mật
- Mỗi tài khoản chỉ đọc/sửa được dữ liệu của chính mình (Row Level Security trong Supabase).
- Khóa bí mật Supabase và khóa Claude chỉ nằm trên máy chủ Vercel, trình duyệt không thấy.
- Địa chỉ nhận MacroDroid có mã bí mật riêng, đổi được bất cứ lúc nào bằng nút **Đổi mã**.
- Chỉ lưu 4 số cuối tài khoản; mọi tin có OTP đều bị bỏ qua.

## Chi phí
- Vercel (gói Hobby) và Supabase (gói Free): miễn phí cho mức dùng cá nhân.
- Claude API: trả theo lượt; mặc định dùng model `claude-haiku-5-5` (rẻ nhất). Đổi model bằng biến `AI_MODEL` nếu muốn.

## Xử lý sự cố
- **Trang báo "Chưa cấu hình SUPABASE_URL…"**: thiếu biến môi trường ở Vercel → thêm rồi **Redeploy**.
- **Nút "Ảnh chuyển khoản" bị mờ**: thiếu `ANTHROPIC_API_KEY`.
- **MacroDroid gửi mà không thấy giao dịch**: mở địa chỉ nhận trên trình duyệt, nếu thấy `{"ok":true,...}` là máy chủ chạy; kiểm tra lại quyền thông báo và tối ưu pin của MacroDroid. Xem log ở Vercel → Project → **Logs**.
