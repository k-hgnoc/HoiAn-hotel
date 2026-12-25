# Hướng dẫn thiết lập Supabase Cloud

## Bước 1. Tạo project
1. Vào https://supabase.com > Sign in > **New project**.
2. Đặt tên (vd: `hoian-hotel`), đặt mật khẩu database (lưu lại), chọn region **Southeast Asia (Singapore)**.
3. Chờ 1–2 phút cho project khởi tạo xong.

## Bước 2. Chạy schema
1. Menu trái: **SQL Editor** > **New query**.
2. Mở file `supabase/schema.sql`, copy toàn bộ, dán vào, bấm **Run**.
3. Supabase có thể cảnh báo "destructive operations" (do file có lệnh `drop table if exists`). Bấm xác nhận chạy.
4. Kết quả: "Success. No rows returned". Vào **Table Editor** sẽ thấy 17 bảng; `rooms` có 12 phòng, `bookings` có 15 đặt phòng mẫu.

> Chạy lại file này sẽ xóa và tạo lại toàn bộ dữ liệu của hệ thống (không đụng tới tài khoản đăng nhập).

## Bước 3. Tắt tự đăng ký
**Authentication > Sign In / Providers** (hoặc Settings): tắt **Allow new users to sign up**.
Nhân viên chỉ do Owner/quản trị tạo. Nếu bỏ qua bước này, ai cũng tự đăng ký được tài khoản, nhưng tài khoản mới mặc định **chưa kích hoạt** và chỉ có quyền thấp nhất nên vẫn không xem được dữ liệu nào.

## Bước 4. Tạo tài khoản đăng nhập
1. **Authentication > Users > Add user > Create new user**: nhập email + mật khẩu, tích **Auto Confirm User**.
   Tạo 5 tài khoản (khớp email trong `supabase/seed_accounts.sql`), ví dụ `owner@hoian.test`, `letan@hoian.test`, `vesinh@hoian.test`, `phucvu@hoian.test`, `bep@hoian.test`.
2. Quay lại SQL Editor, chạy nội dung file `supabase/seed_accounts.sql`. Mỗi dòng trả về `OK: email -> vai trò`.
3. Nếu thấy lỗi "Chưa có user email …" nghĩa là email chưa tạo hoặc gõ sai.

## Bước 5. Nối React với Supabase
1. **Project Settings > API**: copy **Project URL** và **anon / publishable key**.
2. Trong thư mục dự án, copy `.env.example` thành `.env`:
   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=khóa-của-bạn
   ```
   **Không** dùng `service_role` key.
3. Dừng `npm run dev` (Ctrl+C) và chạy lại. Trang `/login` sẽ chuyển sang ô email/mật khẩu thay cho chế độ demo.
4. Đăng nhập bằng `owner@hoian.test` để xem Dashboard với dữ liệu thật.

## Những gì database đã tự lo
- **Chống đặt trùng phòng**: ràng buộc `no_double_booking`, cùng phòng không thể có 2 đặt phòng giao ngày (ngày trả phòng không tính là đêm ở).
- **Phòng tự đổi trạng thái**: Check-in → `occupied`; Check-out → `cleaning` và tự tạo việc vệ sinh; vệ sinh xong → `available`.
- **Hóa đơn/thanh toán**: ghi nhận thanh toán tự cập nhật `paid_amount`, `balance`, trạng thái hóa đơn; không cho trả vượt tổng tiền.
- **Phân quyền (RLS)**: nhân viên chỉ thấy và chỉ sửa đúng cột được phép (vd: vệ sinh chỉ đổi trạng thái/ghi chú, bếp chỉ đổi trạng thái món). Chỉ Owner sửa vai trò, nên không ai tự nâng quyền.
- **Nhật ký**: thay đổi ở các bảng chính được ghi vào `audit_logs` (chỉ Owner xem).

## Hàm dành cho Customer Portal (khách không cần đăng nhập)
- `get_available_rooms(check_in, check_out, guests)`: phòng còn trống.
- `submit_booking_request(room_id, check_in, check_out, guests, full_name, phone, email, notes)`: tạo yêu cầu trạng thái `pending`, trả về mã đặt phòng.
- `lookup_booking(code, phone)`: tra cứu bằng mã đặt phòng **và** số điện thoại (để người lạ không đoán mã xem được thông tin).

## Lưu ý cho Giai đoạn 4
Tạo tài khoản nhân viên ngay trong app cần quyền `service_role`, không được để ở frontend. Cách đúng là dùng Supabase Edge Function; trước mắt tạo tài khoản bằng Dashboard như Bước 4.
