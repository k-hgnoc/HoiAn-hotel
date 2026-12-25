# Bảo mật – Hội An Family Hotel

Tài liệu này mô tả kết quả rà soát bảo mật, những gì đã được gia cố trong mã nguồn, và những việc **bạn phải tự làm** trên Supabase / hosting (mã nguồn không làm thay được).

Kiến trúc được rà soát: React + Vite (trình duyệt) → Supabase (Auth, Postgres + RLS, Storage, Edge Function) và một server Express (`server/`) gọi Gemini cho AI Concierge.

---

## 1. Việc cần làm NGAY (trước khi chạy thật)

| # | Việc | Vì sao |
|---|---|---|
| 1 | **Thu hồi và tạo lại `GEMINI_API_KEY`** tại Google AI Studio | File `.env` chứa khóa thật nằm ngay trong file `.rar` bạn gửi. Bất kỳ ai nhận file đều dùng được khóa và tính tiền vào tài khoản bạn. |
| 2 | **Xóa `.env` khỏi mọi nơi đã chia sẻ** (rar, zip, Git, Drive, chat) | `.gitignore` mới đã chặn `.env*`, nhưng file đã gửi đi thì phải coi là lộ. |
| 3 | **Chạy `supabase/upgrade_v7_security.sql`** trong SQL Editor | Vá các lỗ hổng database (mục 2). Chạy lại nhiều lần vẫn an toàn. |
| 4 | **Xóa hoặc đổi mật khẩu các tài khoản `*@hoian.test`** | `seed_staff.sql` tạo sẵn 5 tài khoản (kể cả Chủ) với mật khẩu cố định `Hoian@123` ghi trong tài liệu. Nếu đã chạy file này trên project thật, ai cũng đăng nhập được bằng quyền Chủ. Migration v7 sẽ in cảnh báo nếu còn các tài khoản này. |
| 5 | **Deploy lại Edge Function** `create-staff` và đặt secret `ALLOWED_ORIGINS` | Bản cũ cho phép mọi website gọi (`Access-Control-Allow-Origin: *`). |
| 6 | Làm các bước trong **mục 4** (cấu hình Supabase Dashboard) | Một số lớp bảo vệ chỉ bật được ở Dashboard. |

---

## 2. Lỗ hổng đã tìm thấy và cách xử lý

Mức độ: **Cao** = khai thác được từ internet, gây mất tiền/dữ liệu; **TB** = cần điều kiện; **Thấp** = giảm rủi ro.

| Mức | Lỗ hổng | Đã xử lý ở |
|---|---|---|
| **Cao** | Khóa Gemini thật nằm trong `.env` đã gửi đi | Mục 1 (bạn phải thu hồi khóa) |
| **Cao** | **Người chưa đăng nhập lập được hóa đơn.** `create_invoice_for_booking` bỏ qua kiểm quyền khi `auth.uid()` rỗng, và PostgreSQL mặc định cấp EXECUTE cho `anon`. Đã tái hiện trên Postgres thử nghiệm: gọi bằng vai `anon` không bị từ chối. | `upgrade_v7_security.sql` §1, §2 |
| **Cao** | **Mọi hàm `SECURITY DEFINER` đều gọi được bằng `anon` qua `/rest/v1/rpc/…`** (kể cả `set_stock`, `next_booking_code`, `book_my_room`…). Hiện mỗi hàm tự kiểm quyền bên trong, nhưng chỉ cần một hàm mới thiếu kiểm tra là thành lỗ hổng. | v7 §1 (thu hồi EXECUTE, đặt mặc định an toàn cho hàm tạo sau này) |
| **Cao** | **Mã Chủ mặc định** `Hoian@123` trong `seed_staff.sql` | Mục 1.4 + cảnh báo trong v7 §7 |
| **TB** | **Dò thông tin đặt phòng.** `lookup_booking` cho anon thử mã + số điện thoại không giới hạn; mã dạng `HA-YYMM-0001` đoán được từ đầu. | v7 §3: tối đa 5 lần sai / mã / 15 phút và 15 lần sai / IP / 15 phút |
| **TB** | **XSS lưu trữ.** Khách gửi mảng URL ảnh tùy ý qua `my_review`/`my_feedback` (không kiểm tra), rồi trang công khai và trang nhân viên render `<a href={url}>`. URL `javascript:…` chạy mã khi nhân viên bấm. | v7 §4 (chỉ nhận URL ảnh trong bucket `photos`) + `safeUrl()` ở 5 chỗ trong giao diện + CSP chặn thực thi `javascript:` |
| **TB** | **Chiếm kho phòng.** Một tài khoản tự đăng ký đặt được mọi phòng ở mọi ngày với trạng thái `pending`. | v7 §5: tối đa 3 yêu cầu chờ, 30 đêm, trong 365 ngày |
| **TB** | **Chatbot có thể bị lạm dụng làm cháy hóa đơn Gemini**; CORS mặc định cho mọi origin; Health-check lộ cấu hình; không có trần theo ngày. | `server/index.js`, `server/security.js` |
| **TB** | **Prompt injection** (đòi lộ prompt, khóa API, bỏ qua luật) | Lọc trước khi gọi Gemini, bọc tin nhắn khách là dữ liệu không tin cậy, lọc đầu ra (che khóa, bỏ thẻ HTML, chặn rò prompt) |
| **TB** | Edge Function `create-staff`: CORS `*`, luôn trả HTTP 200, mật khẩu tối thiểu 6 ký tự, không kiểm tra đầu vào | Viết lại: CORS theo danh sách, 401/403/400, mật khẩu ≥ 10 ký tự có chữ hoa/thường/số, kiểm tra email/điện thoại/vai trò |
| **TB** | **Chế độ demo** cho chọn vai trò Chủ không cần mật khẩu, bật khi thiếu `.env`. Nếu lỡ deploy bản build thiếu biến môi trường thì giao diện quản trị mở toang (dữ liệu vẫn được RLS bảo vệ). | Demo chỉ tồn tại với `npm run dev` |
| Thấp | Không có header bảo mật (CSP, HSTS, X-Frame-Options…) | `public/_headers`, `vercel.json`, `deploy/nginx.conf.example`, `helmet` cho server |
| Thấp | Tên file upload lấy từ máy khách (`file.name.split('.').pop()`) | Đuôi lấy từ MIME đã kiểm tra; kiểm tra loại/kích thước trước khi tải lên |
| Thấp | Mật khẩu khách tối thiểu 6 ký tự; đăng nhập có thể bấm liên tục | Đăng ký ≥ 8 ký tự có chữ + số; khóa nút đăng nhập sau 5 lần sai |
| Thấp | `TRUNCATE`, `TRIGGER`, `REFERENCES` cấp cho vai `anon`/`authenticated` (TRUNCATE bỏ qua RLS) | v7 §6 |

### Những điểm đã tốt sẵn (giữ nguyên)
- Bật RLS cho tất cả bảng nghiệp vụ; chỉ Chủ được sửa `profiles` nên khách **không tự nâng quyền** (đã kiểm chứng lại).
- Tự đăng ký chỉ ra vai `customer`; tài khoản khác mặc định `is_active = false`.
- Khóa `service_role` không xuất hiện trong frontend; khóa Gemini chỉ ở server (đã kiểm chứng: không có trong bundle trình duyệt).
- Hàm đặt/hủy/đánh giá của khách dùng `my_customer()` nên chỉ thao tác trên dữ liệu của chính họ.
- Chatbot chỉ dùng khóa anon + RLS, chỉ đọc dữ liệu công khai; thẻ gợi ý dựng từ database theo id, id AI bịa ra bị loại.
- Nhật ký kiểm toán (`audit_logs`) tự ghi bằng trigger.

---

## 3. Đã kiểm thử những gì

Chạy trên PostgreSQL 16 dựng giả lập Supabase (schema + v2…v6 + v7), Node 22 và bản build Vite thật:

- **SQL (13 nhóm kiểm thử):** `anon` bị từ chối khi gọi `create_invoice_for_booking`, `set_stock`, `my_stays`, `next_booking_code`; vẫn gọi được `get_available_rooms`, đọc `rooms`/`services`; bị từ chối đọc `customers`, `bookings`, `invoices`; dò SĐT sai lần thứ 6 bị khóa; `javascript:` bị constraint từ chối; đặt phòng lần 4 / 45 đêm / 400 ngày sau bị chặn; khách không tự nâng quyền; **lễ tân vẫn lập được hóa đơn; SQL Editor vẫn chạy được**. Chạy v7 hai lần liên tiếp không lỗi.
- **Server:** header bảo mật, CORS (origin lạ bị từ chối), 415/400/413, injection tiếng Anh và tiếng Việt kể cả chèn ký tự ẩn, **6 câu hỏi bình thường không bị chặn nhầm**, hạn mức ngày theo IP.
- **Frontend:** build production thành công; 22 kiểm thử đơn vị cho `safeUrl`, mật khẩu, upload, khóa đăng nhập, lọc đầu ra.

**Chưa kiểm thử được (cần bạn thử sau khi áp dụng):** chạy trên Supabase thật (môi trường thử là Postgres thuần, không có PostgREST/GoTrue), Edge Function trên Deno (mới kiểm tra cú pháp TypeScript), gọi Gemini thật.

### Cách tự kiểm tra sau khi áp dụng
1. Mở trình duyệt ẩn danh, gọi `POST https://<project>.supabase.co/rest/v1/rpc/create_invoice_for_booking` với header `apikey: <anon key>` và body `{"p_booking":"<uuid bất kỳ>"}`. Kết quả đúng: lỗi `permission denied`.
2. Vào Dashboard → **Advisors → Security Advisor**, xử lý mọi mục màu đỏ.
3. Tra cứu đặt phòng với SĐT sai 6 lần liên tiếp: lần 6 phải báo "thử quá nhiều lần".
4. Đăng nhập tài khoản khách, thử `update profiles set role='owner'` qua Supabase client: phải không có hàng nào bị đổi.
5. Kiểm tra header: https://securityheaders.com

---

## 4. Cấu hình Supabase Dashboard (làm thủ công)

**Authentication**
- *Sign In / Providers → Email*: bật **Confirm email**. Đặt **Minimum password length ≥ 8** và yêu cầu chữ + số.
- Bật **Leaked password protection** (so mật khẩu với danh sách bị lộ; cần gói Pro trở lên).
- *Attack Protection*: bật **CAPTCHA** (Cloudflare Turnstile hoặc hCaptcha) cho đăng ký và đăng nhập. Đây là cách chống dò mật khẩu và đăng ký hàng loạt hiệu quả nhất; khóa nút ở giao diện chỉ làm chậm người dùng thường, kẻ tấn công gọi thẳng API sẽ bỏ qua.
- *Rate Limits*: giữ giới hạn mặc định hoặc siết chặt hơn.
- *URL Configuration*: **Site URL** = tên miền thật; **Redirect URLs** chỉ liệt kê tên miền thật (xóa `localhost` khi chạy thật).
- Tài khoản Chủ: dùng mật khẩu dài, duy nhất. (Ứng dụng hiện chưa có giao diện bật xác thực 2 lớp; nếu cần, bổ sung TOTP MFA của Supabase là hạng mục tiếp theo.)

**Database / API**
- Bật **backup hằng ngày** (gói Pro) hoặc tự `pg_dump` định kỳ; thử khôi phục ít nhất một lần.
- *Settings → API*: chỉ để lộ schema `public`. **Không bao giờ** đặt khóa `service_role` vào biến `VITE_*` hay mã chạy trên trình duyệt.
- Chạy lại **Security Advisor** sau mỗi lần đổi schema.

**Storage**
- Bucket `photos` đang **công khai** (ai có URL xem được ảnh) và giới hạn 5MB, chỉ JPG/PNG/WEBP, mỗi người chỉ ghi vào thư mục mang `user id` của mình. Phù hợp ảnh phòng/món ăn. **Không** dùng bucket này cho giấy tờ tùy thân (CCCD, hộ chiếu): hãy tạo bucket riêng, không công khai, và dùng signed URL.

**Edge Function `create-staff`**
```bash
npx supabase secrets set ALLOWED_ORIGINS=https://khachsan.example
npx supabase functions deploy create-staff
```

---

## 5. Triển khai

**Biến môi trường server chatbot (production)**
```
NODE_ENV=production
CORS_ORIGIN=https://khachsan.example        # đúng domain website, không để trống
TRUST_PROXY=1                                # nếu chạy sau Nginx/Render/Railway/Cloudflare
GEMINI_API_KEY=...                           # khóa MỚI
CHATBOT_IP_DAILY_LIMIT=150                   # tùy chọn
CHATBOT_DAILY_LIMIT=3000                     # tùy chọn: trần chi phí mỗi ngày
```
Trong Google AI Studio / Cloud Console, đặt thêm **hạn mức chi tiêu và cảnh báo ngân sách** cho khóa Gemini: đây là lớp bảo vệ cuối nếu mọi lớp khác thất bại.

**Frontend:** `npm run build`, rồi chọn đúng một cách đặt header:
- Netlify / Cloudflare Pages: dùng `public/_headers` (tự được chép vào `dist/`).
- Vercel: dùng `vercel.json`.
- VPS: dùng `deploy/nginx.conf.example`.

CSP trong các file trên cho phép: chính domain, `*.supabase.co`, Google Fonts, `img.vietqr.io` (mã QR). **Nếu bạn tách server chatbot sang domain khác** (đặt `VITE_CONCIERGE_API_URL`), thêm domain đó vào `connect-src`. Nếu dùng ảnh từ CDN khác, thêm vào `img-src`. Sai CSP sẽ làm chức năng đó im lặng ngừng chạy: kiểm tra tab Console của trình duyệt sau khi deploy.

---

## 6. Giới hạn đã biết (nói thẳng)

- **Khóa tra cứu đặt phòng có thể bị lợi dụng để khóa người khác:** kẻ xấu cố tình nhập sai 5 lần vào một mã đặt phòng sẽ khiến mã đó bị khóa tra cứu 15 phút (khách vẫn liên hệ lễ tân được). Đây là đánh đổi có chủ ý để chặn dò số điện thoại.
- **Giới hạn tốc độ và hạn mức chatbot lưu trong bộ nhớ** của một tiến trình Node: restart server thì đếm lại từ đầu; chạy nhiều bản sao thì mỗi bản đếm riêng. Quy mô khách sạn nhỏ thì đủ; nếu mở rộng, chuyển sang Redis.
- **Lọc prompt injection bằng từ khóa không thể chặn 100%.** Lớp bảo vệ thật là thiết kế: chatbot chỉ đọc dữ liệu công khai bằng khóa anon, không có quyền ghi, không thấy dữ liệu khách; nên kể cả bị "lừa", kẻ tấn công không lấy được gì ngoài thông tin vốn đã công khai.
- **Khóa đăng nhập ở giao diện** chỉ là rào cản mềm (sessionStorage). Hãy bật CAPTCHA (mục 4).
- Khách tự đăng ký vẫn có thể tạo nhiều tài khoản để vượt giới hạn 3 yêu cầu chờ. Bật xác nhận email + CAPTCHA để làm khó việc này, và lễ tân nên hủy các yêu cầu `pending` quá hạn.
- Chưa có: xác thực 2 lớp (MFA) cho nhân viên, quy trình xoay vòng khóa tự động, giám sát/cảnh báo tập trung.

---

## 7. Danh sách file thay đổi

Mới: `supabase/upgrade_v7_security.sql`, `server/security.js`, `src/utils/security.js`, `public/_headers`, `vercel.json`, `deploy/nginx.conf.example`, `SECURITY.md`.

Sửa: `supabase/functions/create-staff/index.ts`, `server/index.js`, `server/gemini.js`, `server/prompt.js`, `src/contexts/AuthContext.jsx`, `src/services/supabase.js`, `src/components/common/ImageInput.jsx`, `src/components/common/Reviews.jsx`, `src/components/public/NoticeBar.jsx`, `src/pages/modules/config.jsx`, `src/pages/modules/CrudPage.jsx`, `src/pages/customer-portal/HomePage.jsx`, `src/pages/customer-portal/AccountPage.jsx`, `src/pages/portal/AuthForm.jsx`, `.gitignore`, `.env.example`, `package.json` (thêm `helmet`), `package-lock.json`.

Sau khi giải nén đè lên dự án: `npm install` (để cài `helmet`), rồi thực hiện mục 1.
