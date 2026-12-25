# HƯỚNG DẪN CÀI ĐẶT VÀ CHẠY DỰ ÁN – Hội An Family Hotel

Tài liệu này giúp người khác chạy được dự án **từ máy trống**. Có 2 mức, chọn theo nhu cầu:

| Mức | Dùng khi | Cần | Thời gian |
|---|---|---|---|
| **A. Chạy chế độ Demo** | Chỉ muốn xem giao diện | Node.js | ~3 phút |
| **B. Chạy đầy đủ với Supabase** | Muốn dùng đủ chức năng (đặt phòng, đăng nhập thật, lưu dữ liệu) | Node.js + tài khoản Supabase miễn phí | ~20 phút |

> Tổng quan kỹ thuật, kiến trúc, CSDL: xem [`README.md`](./README.md).

---

## 1. Yêu cầu trước khi cài

| Cần có | Phiên bản | Kiểm tra | Dùng cho |
|---|---|---|---|
| **Node.js** | 18 trở lên (đã thử với 22) | `node -v` | Chạy dự án |
| **npm** | đi kèm Node.js | `npm -v` | Cài thư viện |
| **Trình duyệt** | Chrome / Edge / Firefox bản mới | – | Xem ứng dụng |
| **Kết nối Internet** | – | – | Tải thư viện, Google Fonts, Supabase |
| **Tài khoản Supabase** | miễn phí tại https://supabase.com | – | Chỉ cần cho **Mức B** |
| **Giải nén RAR** | WinRAR / 7-Zip / The Unarchiver | – | Nếu nhận dự án dạng `.rar` |
| **Supabase CLI** | *tùy chọn* | `npx supabase --version` | Chỉ để deploy Edge Function tạo nhân viên trong app (Bước B7) |

Cài Node.js: tải bản **LTS** tại https://nodejs.org rồi cài như phần mềm bình thường. Mở lại terminal sau khi cài.

---

## 2. Lấy mã nguồn

1. Giải nén `hoian-hotel.rar`. Sẽ có thư mục `hoian-hotel/`.
2. Mở terminal (PowerShell / CMD / Terminal) và đi vào thư mục đó:

```bash
cd đường-dẫn/hoian-hotel
```

> Thư mục **không** có `node_modules` là bình thường, bước dưới sẽ cài.
> Đừng chạy lệnh từ thư mục cha; phải đứng cùng cấp với file `package.json`.

---

## 3. MỨC A – Chạy chế độ Demo (không cần Supabase)

### A1. Cài thư viện

```bash
npm install
```

Chờ vài phút. Cuối cùng thấy dòng kiểu `added ... packages` là xong (cảnh báo `npm notice`/`deprecated` có thể bỏ qua).

### A2. Bảo đảm KHÔNG có file `.env`

Chế độ demo chỉ bật khi chưa có `.env`. Nếu thư mục có file `.env` thì đổi tên hoặc xóa đi:

```bash
# Windows PowerShell
Rename-Item .env .env.bak
# macOS / Linux
mv .env .env.bak
```

### A3. Chạy

```bash
npm run dev
```

Terminal in ra địa chỉ, mở: **http://localhost:5173**

### A4. Dùng thử

- Trang công khai: `/`, `/rooms`, `/services`.
- Vào **http://localhost:5173/login** → có nút chọn vai trò (Chủ khách sạn, Lễ tân, ...). Chọn **Chủ khách sạn** để xem Dashboard với số liệu mẫu.
- Những trang cần dữ liệu thật (Lễ tân, Vệ sinh, báo cáo, cổng khách hàng...) sẽ hiện thông báo *"cần cấu hình Supabase"*. Đó là hành vi đúng của chế độ demo.

Dừng server: nhấn `Ctrl + C`.

---

## 4. MỨC B – Chạy đầy đủ với Supabase

### B1. Tạo project Supabase

1. Vào https://supabase.com → **Sign in** (đăng nhập bằng GitHub/Email).
2. **New project** → đặt tên (vd `hoian-hotel`), đặt **mật khẩu database** (lưu lại), region chọn **Southeast Asia (Singapore)**.
3. Chờ 1–2 phút cho project khởi tạo xong.

### B2. Chạy các file SQL (đúng thứ tự)

Vào menu trái **SQL Editor → New query**. Với **từng file** dưới đây: mở file trong thư mục `supabase/`, copy **toàn bộ** nội dung, dán vào, bấm **Run**, chờ báo `Success`.

| Thứ tự | File | Tác dụng |
|:-:|---|---|
| 1 | `supabase/schema.sql` | Tạo 17 bảng lõi, trigger, RLS, hàm, dữ liệu mẫu (12 phòng, 15 đặt phòng mẫu, thực đơn...) |
| 2 | `supabase/upgrade_v2.sql` | Nhiều ảnh, avatar, chi phí, thông báo nội bộ, **bucket Storage `photos`** |
| 3 | `supabase/upgrade_v3.sql` | Vai trò khách hàng, đánh giá, góp ý, các hàm cho cổng khách |
| 4 | `supabase/upgrade_v4.sql` | Bucket ảnh công khai, tiền cọc tự trừ vào hóa đơn, hàm `my_payments` |
| 5 | `supabase/upgrade_v5.sql` | Bảng quản lý trang chung (nội dung, khuyến mãi, thông báo) |

Lưu ý:
- Khi chạy `schema.sql` Supabase có thể cảnh báo *"destructive operations"* (vì file có `drop table if exists`). Bấm xác nhận chạy.
- **Phải chạy đúng thứ tự 1 → 5, không bỏ file nào**, nếu không sẽ thiếu bảng và gặp lỗi khi dùng.
- Kiểm tra: **Table Editor** phải thấy các bảng `rooms` (12 dòng), `bookings`, `site_content`, `promotions`...

### B3. Cấu hình đăng ký tài khoản (QUAN TRỌNG)

Vào **Authentication → Sign In / Providers**:

- **Allow new users to sign up: để BẬT.**
  File `supabase/HUONG_DAN_SUPABASE.md` (bản cũ) có bảo tắt mục này, nhưng **từ khi có cổng khách hàng, khách phải tự đăng ký** nên nếu tắt thì khách không tạo được tài khoản. Tài khoản tự đăng ký chỉ có thể là `customer`; muốn thành nhân viên phải do Owner cấp.
- **Confirm email:** để **tắt** khi chạy thử/làm đồ án (khách đăng ký xong đăng nhập được ngay). Nếu bật, khách phải bấm link trong email trước khi đăng nhập.

### B4. Tạo tài khoản nhân viên

1. **Authentication → Users → Add user → Create new user**.
2. Nhập email + mật khẩu (từ 6 ký tự), **tích “Auto Confirm User”**. Tạo 5 tài khoản, ví dụ:

| Email | Vai trò sẽ gán |
|---|---|
| `owner@hoian.test` | Chủ khách sạn |
| `letan@hoian.test` | Lễ tân |
| `vesinh@hoian.test` | Nhân viên vệ sinh |
| `phucvu@hoian.test` | Nhân viên phục vụ |
| `bep@hoian.test` | Nhân viên bếp |

3. Quay lại **SQL Editor**, mở `supabase/seed_accounts.sql`, copy toàn bộ và **Run**. Mỗi dòng kết quả phải là `OK: email -> vai trò`.
   - Nếu báo `Chưa có user email ...`: email chưa tạo hoặc gõ khác. Nếu bạn dùng email khác với bảng trên, **sửa email trong file `seed_accounts.sql` cho khớp** trước khi chạy.

### B5. Lấy URL và key, tạo file `.env`

1. Supabase: **Project Settings → API**. Copy:
   - **Project URL** (dạng `https://xxxx.supabase.co`)
   - **anon / publishable key**
2. Trong thư mục dự án, tạo `.env` từ file mẫu:

```bash
# Windows PowerShell
Copy-Item .env.example .env
# macOS / Linux
cp .env.example .env
```

3. Mở `.env` và điền:

```env
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=khóa-anon-hoặc-publishable-của-bạn

# Tùy chọn: hiện mã QR VietQR cho khách chuyển khoản
VITE_BANK_ID=
VITE_BANK_ACCOUNT=
VITE_BANK_NAME=
```

| Biến | Bắt buộc | Ý nghĩa |
|---|:-:|---|
| `VITE_SUPABASE_URL` | ✔ | Địa chỉ project Supabase |
| `VITE_SUPABASE_ANON_KEY` | ✔ | Khóa công khai (anon/publishable) |
| `VITE_BANK_ID` | | Mã/BIN ngân hàng theo VietQR (vd `VCB` hoặc `970436`) |
| `VITE_BANK_ACCOUNT` | | Số tài khoản nhận tiền |
| `VITE_BANK_NAME` | | Tên chủ tài khoản |

> ⚠️ **TUYỆT ĐỐI KHÔNG** dùng `service_role` key trong `.env`. Key đó có toàn quyền và sẽ bị lộ ra trình duyệt.
> Để trống 3 biến `VITE_BANK_*` thì khách sẽ thấy dòng *"Thanh toán tại quầy lễ tân"* thay cho mã QR; ứng dụng vẫn chạy bình thường.
> Sau mỗi lần sửa `.env` phải **dừng (Ctrl+C) và chạy lại** `npm run dev`.

### B6. Chạy ứng dụng

```bash
npm install      # bỏ qua nếu đã cài ở Mức A
npm run dev
```

Mở **http://localhost:5173**.

### B7. (Tùy chọn) Deploy Edge Function để tạo nhân viên ngay trong app

Màn hình **Nhân viên & tài khoản → Tài khoản đăng nhập → Thêm mới** gọi Edge Function `create-staff`. Nếu bỏ qua bước này thì ứng dụng vẫn chạy, chỉ là nút tạo tài khoản sẽ báo *"Chưa gọi được hàm create-staff"*; khi đó cứ tạo tài khoản bằng cách ở B4.

Cần Supabase CLI (qua `npx`, không cần cài toàn cục). `<project-ref>` là đoạn đầu của Project URL (`https://<project-ref>.supabase.co`):

```bash
npx supabase login
npx supabase link --project-ref <project-ref>
npx supabase functions deploy create-staff
```

Hàm tự dùng biến môi trường `SUPABASE_URL` và `SUPABASE_SERVICE_ROLE_KEY` do Supabase cung cấp phía server, **không cần tự khai báo**.

---

## 5. Kiểm tra chạy đúng (checklist nghiệm thu)

Sau Mức B, làm lần lượt:

| # | Làm gì | Kết quả đúng |
|:-:|---|---|
| 1 | Mở `/login` | Hiện ô **Email / Mật khẩu** (không còn nút chọn vai trò demo) |
| 2 | Đăng nhập `owner@hoian.test` | Vào `/admin/dashboard`, có số liệu: 12 phòng, doanh thu, biểu đồ |
| 3 | Menu **Phòng** → thử thêm/sửa/tải ảnh | Lưu được; ảnh hiện (bucket `photos` đã công khai) |
| 4 | Đăng xuất, vào `/account` → **Đăng ký ngay** → tạo tài khoản khách | Vào được cổng khách (`/account`) |
| 5 | Khách: **Lịch đặt phòng** → chọn 2 ngày → **Tìm phòng trống** → **Đặt phòng** | Nhận mã dạng `HA-YYMM-NNNN`, trạng thái "Chờ xác nhận" |
| 6 | Đăng nhập `letan@hoian.test` → `/admin/reception` | Thấy yêu cầu vừa đặt, bấm **Xác nhận** được |
| 7 | Lễ tân: **Đặt phòng → Nhận phòng**, rồi **Trả phòng** | Phòng chuyển "Cần vệ sinh" và xuất hiện phiếu ở **Vệ sinh phòng** |
| 8 | Đặt cùng phòng, cùng ngày lần nữa | Báo *"Phòng đã có người đặt trong khoảng thời gian này"* |

Dữ liệu thử thêm (tùy chọn): chạy `supabase/phase3_test_data.sql` trong SQL Editor để tạo 1 yêu cầu đặt phòng online đang chờ và giao phiếu vệ sinh cho `vesinh@hoian.test`. File chạy lại nhiều lần được, không xóa dữ liệu.

---

## 6. Build và triển khai (tùy chọn)

### 6.1. Build bản production

```bash
npm run build      # tạo thư mục dist/
npm run preview    # chạy thử bản build tại http://localhost:4173
```

Có cảnh báo *"Some chunks are larger than 500 kB"* là bình thường, không phải lỗi.

### 6.2. Đưa lên hosting (Vercel / Netlify)

1. Đẩy mã lên GitHub (file `.env` đã nằm trong `.gitignore`, **không** đẩy lên).
2. Tạo project trên Vercel/Netlify, chọn repo.
3. Cấu hình:
   - Build command: `npm run build`
   - Output directory: `dist`
   - **Environment Variables:** thêm `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (và `VITE_BANK_*` nếu dùng).
4. **Quan trọng – SPA rewrite:** app dùng React Router nên cần chuyển mọi đường dẫn về `index.html`, nếu không F5 ở `/rooms` sẽ lỗi 404.
   - Vercel: tạo `vercel.json`
     ```json
     { "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }
     ```
   - Netlify: tạo `public/_redirects` với nội dung
     ```
     /*  /index.html  200
     ```
5. Trong Supabase: **Authentication → URL Configuration**, thêm địa chỉ website đã deploy vào **Site URL** / **Redirect URLs** (cần khi bật xác nhận email).

> Biến `VITE_*` được **nhúng vào code lúc build**, nên đổi biến trên hosting xong phải **build lại (redeploy)**.

---

## 7. Xử lý lỗi thường gặp

| Triệu chứng | Nguyên nhân | Cách xử lý |
|---|---|---|
| `npm: command not found` / `node` không nhận | Chưa cài Node.js hoặc chưa mở lại terminal | Cài Node LTS, mở terminal mới |
| `npm error enoent ... package.json` | Đang đứng sai thư mục | `cd` vào thư mục có `package.json` |
| `/login` vẫn hiện nút chọn vai trò | Chưa có `.env`, hoặc chưa restart | Tạo `.env` đủ 2 biến, dừng và chạy lại `npm run dev` |
| Đăng nhập báo *"Email hoặc mật khẩu không đúng"* | Sai mật khẩu hoặc chưa tạo user | Kiểm tra ở Authentication → Users |
| Đăng nhập báo *"Tài khoản chưa xác nhận email"* | Tạo user mà không tích Auto Confirm | Vào Users → xác nhận thủ công, hoặc tạo lại có tích Auto Confirm |
| Đăng nhập được nhưng bị đẩy ra ngoài, không vào được | Chưa chạy `seed_accounts.sql` nên `profiles.is_active = false` | Chạy `seed_accounts.sql` (xem B4) |
| Trang báo *"Không tải được dữ liệu. Kiểm tra bảng ... (RLS)"* | Thiếu bảng (quên chạy file SQL) hoặc sai quyền | Chạy đủ 5 file SQL đúng thứ tự (B2) |
| Trang Trang chung báo *"Chưa có bảng site_content"* | Chưa chạy `upgrade_v5.sql` | Chạy `upgrade_v5.sql` |
| Khách không đăng ký được | Đã tắt "Allow new users to sign up" | Bật lại (B3) |
| Khách đăng ký xong không vào được | Đang bật "Confirm email" | Tắt hoặc bấm link xác nhận trong email |
| Tải ảnh lên lỗi / ảnh không hiện | Chưa chạy `upgrade_v2.sql` + `upgrade_v4.sql`, hoặc file > 5 MB / sai định dạng | Chạy 2 file đó; chỉ dùng JPG/PNG/WEBP ≤ 5 MB. Kiểm tra Storage → bucket `photos` là **Public** |
| Nút tạo tài khoản nhân viên báo *"Chưa gọi được hàm create-staff"* | Chưa deploy Edge Function | Làm bước B7, hoặc tạo user ở Dashboard |
| Khách không gọi món được | Chỉ gọi được khi **đang lưu trú** | Lễ tân phải bấm **Nhận phòng** cho đặt phòng đó trước |
| F5 ở `/rooms`, `/account`... bị 404 khi deploy | Thiếu SPA rewrite | Làm bước 6.2 mục 4 |
| Cổng `5173` đã bị dùng | Có tiến trình khác | Vite tự đổi cổng khác (xem địa chỉ trong terminal), hoặc `npm run dev -- --port 3000` |
| Lỗi mạng *"Không kết nối được máy chủ"* | Mất Internet hoặc sai `VITE_SUPABASE_URL` | Kiểm tra URL có đúng dạng `https://xxxx.supabase.co`, không thừa dấu cách/dấu `/` |

### Làm lại từ đầu (reset database)

`schema.sql` có thể chạy lại, nhưng nó **chỉ xóa 17 bảng lõi**; các bảng thêm ở file upgrade (`announcements`, `expenses`, `reviews`, `feedback`, `site_content`, `promotions`, `site_notices`) vẫn còn và sẽ gây lỗi *"already exists"* khi chạy lại `upgrade_v2/v3/v5`. Cách sạch và đỡ rủi ro nhất: **tạo một project Supabase mới** rồi làm lại từ B2.

---

## 8. Lưu ý bảo mật khi chia sẻ dự án

- **Không gửi/commit file `.env`.** Khi nén dự án để nộp bài hoặc gửi người khác, xóa `.env` (chỉ giữ `.env.example`) và bỏ cả `node_modules/`, `dist/` cho nhẹ.
- Nếu lỡ gửi `.env` có chứa key thật, vào Supabase **Project Settings → API** để đổi (rotate) key.
- Chỉ dùng **anon/publishable key** ở frontend. `service_role` key chỉ tồn tại phía server (Edge Function).
- Đổi mật khẩu các tài khoản thử (`*@hoian.test`) trước khi đưa ứng dụng chạy thật.

---

## 9. Tóm tắt lệnh (sao chép nhanh)

```bash
# --- Lần đầu ---
cd hoian-hotel
npm install
cp .env.example .env        # Windows: Copy-Item .env.example .env   → rồi điền URL + key
npm run dev                 # mở http://localhost:5173

# --- Build & chạy thử bản production ---
npm run build
npm run preview

# --- (Tùy chọn) Deploy Edge Function ---
npx supabase login
npx supabase link --project-ref <project-ref>
npx supabase functions deploy create-staff
```

Thứ tự SQL trong Supabase SQL Editor:
`schema.sql` → `upgrade_v2.sql` → `upgrade_v3.sql` → `upgrade_v4.sql` → `upgrade_v5.sql` → *(tạo 5 user trong Authentication)* → `seed_accounts.sql` → *(tùy chọn)* `phase3_test_data.sql`
