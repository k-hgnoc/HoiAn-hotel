# AI Hotel Concierge – hướng dẫn

## Kiến trúc
React (widget nổi) → `POST /api/chatbot/message` (Express, thư mục `server/`) → Supabase (khóa ANON + RLS, chỉ đọc dữ liệu công khai) → Gemini → trả lời + thẻ.
- Khóa Gemini chỉ nằm ở `.env` (`GEMINI_API_KEY`, không có tiền tố `VITE_`).
- Chatbot KHÔNG đọc bảng khách hàng/đặt phòng/hóa đơn; không dùng service_role.
- Thẻ quán/phòng dựng từ database theo `id`; id do AI bịa sẽ bị loại.

## Cài đặt
1. Supabase SQL Editor: chạy lần lượt `supabase/upgrade_v6_concierge.sql` rồi `supabase/upgrade_v6b_concierge_sample.sql` (dữ liệu mẫu đồ án: chính sách suy ra từ hệ thống + 7 quán ăn/cà phê, đều đánh dấu "chưa kiểm tra").
2. `.env`: thêm `GEMINI_API_KEY=...` (xem `.env.example`).
3. `npm install`
4. Hai terminal: `npm run server` (cổng 8787) và `npm run dev`.
5. Kiểm tra: http://localhost:8787/api/chatbot/health → `{"gemini":true,"supabase":true}`.

## Nhập dữ liệu (quan trọng)
Admin → Trang chung:
- Tab "Nội dung & ảnh" → mục "Thông tin cho trợ lý AI": bữa sáng, giặt ủi, đưa đón, tiện ích, chính sách đặt/hủy.
- Tab "Địa điểm Hội An (AI)": thêm quán ăn/cà phê (địa chỉ, giá, khoảng cách, giờ mở cửa – chỉ điền khi chắc chắn, tick "Đã kiểm tra").
Mục nào trống, chatbot sẽ nói "chưa có thông tin" thay vì bịa.

## Câu hỏi thử
- Khách sạn có những dịch vụ gì? / What services does the hotel offer?
- Mình muốn ăn cao lầu gần khách sạn.
- Lên lịch trình 1 ngày ở Hội An cho gia đình có trẻ nhỏ.
- Có phòng nào cho 4 người, giá bao nhiêu?
- Giá bitcoin hôm nay? (ngoài phạm vi → từ chối nhẹ nhàng)

## Triển khai
Khác domain: đặt `CORS_ORIGIN` (server) và `VITE_CONCIERGE_API_URL` (frontend, lúc build). Sau reverse proxy đặt `TRUST_PROXY=1`.

## Giới hạn
- Lịch sử hội thoại lưu trong RAM server (8 lượt, 1 giờ), mất khi restart; trình duyệt lưu bằng sessionStorage.
- Chưa lưu hội thoại vào database.
- Nhận diện ý định bằng từ khóa; rate limit 20 tin/phút/IP.
