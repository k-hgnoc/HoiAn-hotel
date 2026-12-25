
# Hội An Family Hotel – Hệ thống quản lý khách sạn

> Ứng dụng web quản lý khách sạn gia đình tại Hội An: đặt phòng online, vận hành lễ tân – buồng phòng – bếp – phục vụ, hóa đơn thanh toán, báo cáo doanh thu và trang giới thiệu công khai.
>
> **Hướng dẫn cài đặt & chạy:** xem [`HUONGDAN.md`](./HUONGDAN.md)

---

## Mục lục

1. [Tổng quan đồ án](#1-tổng-quan-đồ-án)
2. [Công nghệ và công cụ sử dụng](#2-công-nghệ-và-công-cụ-sử-dụng)
3. [Kiến trúc hệ thống](#3-kiến-trúc-hệ-thống)
4. [Vai trò và phân quyền](#4-vai-trò-và-phân-quyền)
5. [Chức năng theo từng vai trò](#5-chức-năng-theo-từng-vai-trò)
6. [Luồng nghiệp vụ chính](#6-luồng-nghiệp-vụ-chính)
7. [Thiết kế cơ sở dữ liệu](#7-thiết-kế-cơ-sở-dữ-liệu)
8. [Bảo mật](#8-bảo-mật)
9. [Cấu trúc thư mục](#9-cấu-trúc-thư-mục)
10. [Các kỹ thuật đáng chú ý trong mã nguồn](#10-các-kỹ-thuật-đáng-chú-ý-trong-mã-nguồn)
11. [Sơ đồ route](#11-sơ-đồ-route)
12. [Hạn chế và hướng phát triển](#12-hạn-chế-và-hướng-phát-triển)

---

## 1. Tổng quan đồ án

### 1.1. Bài toán

Một khách sạn gia đình nhỏ (12 phòng, 3 loại phòng) cần một hệ thống để:

- Khách đặt phòng trực tuyến, gọi món, yêu cầu dọn phòng, xem hóa đơn mà không phải gọi điện hay ra quầy.
- Nhân viên mỗi bộ phận chỉ thấy đúng việc của mình (lễ tân, vệ sinh, phục vụ, bếp).
- Chủ khách sạn theo dõi doanh thu, chi phí, phòng, nhân viên và chỉnh sửa nội dung trang web mà không cần lập trình viên.

### 1.2. Mục tiêu

| Mục tiêu | Cách đạt được |
|---|---|
| Không đặt trùng phòng | Ràng buộc `EXCLUDE USING gist` ở tầng database |
| Phân quyền chặt, không phụ thuộc frontend | Row Level Security (RLS) của PostgreSQL |
| Tự động hóa quy trình | Trigger: check-in/out đổi trạng thái phòng, tự tạo phiếu vệ sinh, tự cập nhật hóa đơn |
| Không cần viết backend riêng | Supabase (PostgreSQL + Auth + Storage + Edge Function) làm Backend-as-a-Service |
| Thêm module quản lý nhanh | Cấu hình CRUD khai báo trong một file (`config.jsx`) |

### 1.3. Phạm vi

- **Có:** đặt phòng, quản lý phòng/loại phòng, khách hàng, dịch vụ & thực đơn, yêu cầu dịch vụ, bếp, vệ sinh phòng, phân công công việc, hóa đơn & thanh toán (tiền mặt/chuyển khoản/thẻ), chi phí, báo cáo, đánh giá & góp ý, khuyến mãi, thông báo, nhật ký hoạt động, quản lý nội dung trang chung.
- **Không có:** cổng thanh toán online tự động (chỉ hiển thị mã QR VietQR, thu tiền do nhân viên ghi nhận), gửi email/SMS, ứng dụng di động native.

---

## 2. Công nghệ và công cụ sử dụng

### 2.1. Frontend

| Công nghệ | Phiên bản | Vai trò |
|---|---|---|
| **React** | 18.3 | Xây dựng giao diện theo component, dùng hooks và Context API |
| **Vite** | 5.4 | Công cụ build và dev server (HMR nhanh, cấu hình `@vitejs/plugin-react`) |
| **React Router DOM** | 6.26 | Định tuyến SPA, route lồng nhau (`<Outlet>`), route bảo vệ |
| **Tailwind CSS** | 3.4 | CSS utility-first; theme riêng (màu `forest`, `gold`, `wood`, `ivory`, font Playfair Display + Be Vietnam Pro) |
| **PostCSS + Autoprefixer** | 8.4 / 10.4 | Xử lý CSS cho Tailwind |
| **Recharts** | 2.12 | Biểu đồ Area/Pie/Bar trên Dashboard và trang Báo cáo |
| **Lucide React** | 0.447 | Bộ icon |
| **Google Fonts** | – | Playfair Display (tiêu đề), Be Vietnam Pro (nội dung, hỗ trợ tiếng Việt) |

### 2.2. Backend (Supabase – Backend-as-a-Service)

| Thành phần | Công dụng trong đồ án |
|---|---|
| **PostgreSQL** | Lưu dữ liệu; dùng constraint, trigger, function PL/pgSQL, RLS, extension `btree_gist` |
| **Supabase Auth** | Đăng nhập email/mật khẩu, phát JWT; khách tự đăng ký, nhân viên do chủ tạo |
| **PostgREST (qua `@supabase/supabase-js` 2.45)** | Truy vấn bảng bằng API tự sinh, gọi hàm bằng `supabase.rpc()` |
| **Supabase Storage** | Bucket `photos` (công khai, tối đa 5 MB, JPG/PNG/WEBP) lưu ảnh phòng, món ăn, ảnh minh chứng, avatar |
| **Edge Function (Deno / TypeScript)** | `create-staff`: tạo tài khoản nhân viên bằng `service_role` key một cách an toàn phía server |

### 2.3. Dịch vụ ngoài

- **VietQR** (`img.vietqr.io`): sinh ảnh mã QR chuyển khoản theo số tiền và nội dung (mã đặt phòng / mã hóa đơn).

### 2.4. Công cụ phát triển

| Công cụ | Dùng để |
|---|---|
| Node.js 18+ (đã thử với 22) và npm | Cài thư viện, chạy `dev` / `build` / `preview` |
| Supabase Dashboard (SQL Editor, Authentication, Storage, Table Editor) | Tạo schema, tạo user, kiểm tra dữ liệu |
| Supabase CLI (tùy chọn) | Deploy Edge Function |
| Trình duyệt hiện đại + DevTools | Chạy và gỡ lỗi |

### 2.5. Scripts npm

```bash
npm run dev       # chạy dev server (http://localhost:5173)
npm run build     # build production ra thư mục dist/
npm run preview   # chạy thử bản build
```

---

## 3. Kiến trúc hệ thống

### 3.1. Mô hình tổng thể

Ứng dụng là **SPA (Single Page Application)** kết nối trực tiếp tới Supabase; **không có server trung gian tự viết**. Mọi quy tắc nghiệp vụ và bảo mật được đặt ở database để dù ai gọi API trực tiếp cũng không vượt được quyền.

```mermaid
flowchart LR
    subgraph Browser["Trình duyệt (React SPA)"]
        UI["Pages / Layouts"]
        CTX["AuthContext / PortalContext"]
        SVC["services/*, hooks/*"]
        UI --> CTX --> SVC
    end

    subgraph Supabase["Supabase Cloud"]
        AUTH["Auth (JWT)"]
        REST["PostgREST API + RPC"]
        DB[("PostgreSQL<br/>RLS + Trigger + Function")]
        STO["Storage: bucket photos"]
        EDGE["Edge Function: create-staff"]
        REST --> DB
        AUTH --> DB
        EDGE -->|service_role| AUTH
    end

    SVC -->|anon key + JWT| REST
    SVC --> AUTH
    SVC --> STO
    SVC -->|functions.invoke| EDGE
    UI -.->|ảnh QR| VQR["img.vietqr.io"]
```

### 3.2. Phân tầng trong frontend

| Tầng | Thư mục | Trách nhiệm |
|---|---|---|
| Trình bày | `src/pages`, `src/layouts`, `src/components` | Giao diện, form, bảng |
| Trạng thái chung | `src/contexts` | `AuthContext` (phiên + hồ sơ + vai trò), `PortalContext` (dữ liệu cổng khách), `Toast` |
| Truy cập dữ liệu | `src/hooks`, `src/services` | Truy vấn Supabase, tự làm mới, chuyển đổi dữ liệu |
| Tiện ích | `src/utils` | Vai trò/route, nhãn trạng thái, định dạng tiền/ngày, dịch lỗi, dữ liệu demo |

### 3.3. Chế độ Demo

Khi **chưa có file `.env`**, `isSupabaseConfigured = false`, `supabase = null`. Ứng dụng vẫn chạy: trang `/login` hiển thị nút chọn vai trò (lưu vào `localStorage`), Dashboard Owner dùng dữ liệu mẫu trong `utils/demoData.js`. Các trang cần dữ liệu thật hiển thị thông báo yêu cầu cấu hình Supabase. Chế độ này phù hợp để xem nhanh giao diện, **không ghi dữ liệu**.

### 3.4. Cơ chế làm mới dữ liệu

Không dùng WebSocket/Realtime mà dùng **polling**:

- Dashboard Lễ tân và trang Vệ sinh: làm mới mỗi 60 giây và khi quay lại tab (`visibilitychange`).
- Cổng khách hàng: làm mới mỗi 30 giây để thấy tiến trình món ăn/yêu cầu.
- Làm mới ngầm (`silent`) thất bại thì giữ nguyên dữ liệu cũ, không làm hỏng màn hình.

---

## 4. Vai trò và phân quyền

### 4.1. Sáu vai trò

| Vai trò | Mã | Trang chủ sau đăng nhập | Cách có tài khoản |
|---|---|---|---|
| Chủ khách sạn | `owner` | `/admin/dashboard` | Tạo trong Supabase / Edge Function |
| Lễ tân | `receptionist` | `/admin/reception` | Owner tạo |
| Nhân viên vệ sinh | `housekeeping` | `/admin/my-cleaning` | Owner tạo |
| Nhân viên phục vụ | `service` | `/admin/my-tasks` | Owner tạo |
| Nhân viên bếp | `kitchen` | `/admin/kitchen` | Owner tạo |
| Khách hàng | `customer` | `/account` | Tự đăng ký trên web |

### 4.2. Hai lớp phân quyền

1. **Frontend (điều hướng):** `src/utils/roles.js` là *nguồn duy nhất* cho cả menu lẫn route. `ProtectedRoute` chuyển hướng người sai quyền về trang chủ của vai trò đó.
2. **Database (bảo vệ dữ liệu thật):** RLS + trigger giới hạn cột. Frontend chỉ để tiện dùng, kể cả sửa code ở trình duyệt cũng không đọc/ghi được dữ liệu trái quyền.

### 4.3. Ma trận truy cập màn hình quản trị

| Màn hình | Owner | Lễ tân | Vệ sinh | Phục vụ | Bếp |
|---|:-:|:-:|:-:|:-:|:-:|
| Tổng quan (Dashboard) | ✔ | | | | |
| Lễ tân | ✔ | ✔ | | | |
| Đặt phòng | ✔ | ✔ | | | |
| Phòng | ✔ (đủ quyền) | ✔ (chỉ đổi trạng thái) | | | |
| Loại phòng | ✔ | | | | |
| Khách hàng | ✔ | ✔ | | | |
| Yêu cầu dịch vụ | ✔ | ✔ | | | |
| Dịch vụ & thực đơn | ✔ | | | | |
| Bếp | ✔ | | | | ✔ |
| Vệ sinh phòng (quản lý) | ✔ | ✔ | | | |
| Công việc vệ sinh (của tôi) | | | ✔ | | |
| Công việc của tôi | | | | ✔ | |
| Phân công công việc | ✔ | | | | |
| Hóa đơn & thanh toán | ✔ | ✔ | | | |
| Chi phí | ✔ | | | | |
| Đánh giá & góp ý | ✔ | ✔ | | | |
| Trang chung (nội dung, khuyến mãi, thông báo) | ✔ | | | | |
| Báo cáo | ✔ | | | | |
| Nhân viên & tài khoản | ✔ | | | | |
| Nhật ký hoạt động | ✔ | | | | |
| Cấu hình hệ thống | ✔ | | | | |
| Hồ sơ của tôi | ✔ | ✔ | ✔ | ✔ | ✔ |

---

## 5. Chức năng theo từng vai trò

### 5.1. Khách vãng lai (không đăng nhập)

- Xem trang giới thiệu `/`, danh sách loại phòng `/rooms`, dịch vụ & thực đơn `/services`.
- Xem thanh thông báo, thẻ khuyến mãi, đánh giá của khách trước.
- Nội dung (banner, giới thiệu, liên hệ, giờ nhận/trả phòng) do Owner chỉnh trong `/admin/site`.

### 5.2. Khách hàng (`/account`)

| Trang | Chức năng |
|---|---|
| Tổng quan | Kỳ lưu trú hiện tại, đặt phòng sắp tới, số dư cần thanh toán |
| Lịch đặt phòng | Chọn ngày trên lịch tháng → tìm phòng trống → đặt; xem phòng đã đặt, hủy khi còn "Chờ xác nhận"; đánh giá sau khi trả phòng; xem hóa đơn |
| Dịch vụ | Khi **đang lưu trú**: gọi món/đồ uống (giỏ hàng, ghi chú), yêu cầu dọn phòng, gọi lễ tân, xin trả phòng; theo dõi tiến trình món (chờ → đang làm → xong → đã giao) |
| Cá nhân | Sửa họ tên, điện thoại, địa chỉ, ảnh đại diện, đổi mật khẩu; gửi góp ý |
| Thanh toán | Mã QR VietQR cho tiền cọc/hóa đơn còn nợ |

### 5.3. Lễ tân (`/admin/reception` + các module)

- Bảng điều khiển: số phòng theo trạng thái, **yêu cầu đặt phòng chờ xác nhận** (xác nhận / từ chối kèm lý do), khách đến hôm nay, khách đi hôm nay (gồm quá hạn), yêu cầu dịch vụ mới, phòng **chờ kiểm tra** sau vệ sinh (duyệt → phòng về "Trống").
- Đặt phòng tại quầy; ghi nhận tiền cọc; nhận phòng; trả phòng; hủy; **lập hóa đơn**; thu tiền.
- Quản lý khách hàng, giao phiếu vệ sinh, xem đánh giá/góp ý, đổi trạng thái phòng.

### 5.4. Nhân viên vệ sinh (`/admin/my-cleaning`)

- Danh sách phiếu vệ sinh **được giao cho mình**: Chờ vệ sinh → Đang vệ sinh → Chờ kiểm tra / Đã vệ sinh.
- Đính kèm ảnh hoàn thành, ghi chú, **báo sự cố** (thiết bị hỏng, thiếu vật tư...).
- Xem thông báo nội bộ, yêu cầu từ khách thuộc bộ phận vệ sinh.

### 5.5. Nhân viên phục vụ (`/admin/my-tasks`)

- Xem việc được giao, bấm Bắt đầu / Hoàn thành, đính kèm ảnh minh chứng.
- Nhận yêu cầu từ khách thuộc bộ phận phục vụ (hành lý, vật dụng, hỗ trợ lễ tân).

### 5.6. Nhân viên bếp (`/admin/kitchen`)

- Danh sách món khách gọi: **Bắt đầu làm → Đã xong → Đã giao**. Khách thấy tiến trình ngay trên cổng của mình.

### 5.7. Chủ khách sạn (`/admin/dashboard` và toàn bộ module)

- Dashboard: 8 chỉ số (tổng phòng, đang dùng, trống, cần vệ sinh, khách hiện tại, đặt phòng hôm nay, doanh thu ngày/tháng), biểu đồ doanh thu 14 ngày, biểu đồ cơ cấu trạng thái phòng, đặt phòng gần đây, công việc tồn.
- CRUD phòng, loại phòng, dịch vụ, nhân viên, tài khoản (kích hoạt/khóa, đổi vai trò), chi phí, công việc.
- **Báo cáo** theo Tuần/Tháng/Quý/Năm: doanh thu đã thu, chi phí, giá trị đặt món, món doanh thu cao nhất, cơ cấu chi tiêu, lượt khách theo tháng và theo thứ.
- **Trang chung:** nội dung & ảnh, khuyến mãi (có thời gian bắt đầu/kết thúc), thông báo banner.
- Nhật ký hoạt động (audit log), cấu hình hệ thống (JSON).

---

## 6. Luồng nghiệp vụ chính

### 6.1. Vòng đời đặt phòng

```mermaid
stateDiagram-v2
    [*] --> pending: Khách đặt online / lễ tân tạo
    pending --> confirmed: Lễ tân xác nhận
    pending --> cancelled: Từ chối / khách hủy
    confirmed --> checked_in: Nhận phòng
    confirmed --> cancelled: Hủy
    checked_in --> checked_out: Trả phòng
    checked_out --> [*]
    cancelled --> [*]
```

Lưu ý: đặt phòng tại quầy được tạo ở trạng thái `confirmed`; đặt online bắt đầu ở `pending`.

### 6.2. Luồng đặt phòng online → thanh toán → đánh giá

```mermaid
sequenceDiagram
    actor K as Khách
    participant W as Web (React)
    participant DB as Supabase (RPC/Trigger)
    actor LT as Lễ tân

    K->>W: Đăng ký tài khoản (account_type = customer)
    W->>DB: auth.signUp
    DB-->>DB: trigger handle_new_user → profiles(role=customer) + customers
    K->>W: Chọn ngày + số khách
    W->>DB: rpc get_available_rooms
    DB-->>W: Danh sách phòng trống
    K->>W: Chọn phòng, gửi yêu cầu
    W->>DB: rpc book_my_room
    DB-->>DB: INSERT bookings(pending) + booking_details<br/>EXCLUDE chặn trùng lịch
    DB-->>W: Mã đặt phòng HA-YYMM-0001
    LT->>DB: Xem danh sách pending (tự làm mới 60s)
    LT->>DB: Xác nhận (UPDATE status pending → confirmed)
    K->>W: Quét QR VietQR đặt cọc
    LT->>DB: Ghi nhận tiền cọc
    LT->>DB: Nhận phòng (confirmed → checked_in)
    DB-->>DB: trigger: rooms.status = occupied
    LT->>DB: Trả phòng (checked_in → checked_out)
    DB-->>DB: trigger: rooms.status = cleaning<br/>+ tạo room_cleaning(pending)
    LT->>DB: Lập hóa đơn (rpc create_invoice_for_booking)
    DB-->>DB: trigger apply_deposit: trừ tiền cọc
    LT->>DB: Thu tiền (INSERT payments)
    DB-->>DB: trigger recalc_invoice: paid_amount, trạng thái
    K->>W: Đánh giá kỳ nghỉ (rpc my_review)
```

### 6.3. Luồng gọi món / dịch vụ trong thời gian lưu trú

1. Khách **đang `checked_in`** chọn món → `rpc my_request` tạo `service_requests` + `service_details` (đơn giá lấy tại thời điểm đặt).
2. Hệ thống tự chọn bộ phận: món ăn/đồ uống → `kitchen`; dọn phòng → `housekeeping`; còn lại → `service`.
3. Bếp cập nhật `kitchen_status`: `waiting → preparing → done → delivered`.
4. Khi lập hóa đơn, `service_charge` = tổng `quantity × unit_price` của các yêu cầu **không bị hủy** thuộc đặt phòng đó.

### 6.4. Luồng vệ sinh phòng

```mermaid
stateDiagram-v2
    direction LR
    [*] --> pending: Trả phòng (trigger tự tạo)
    pending --> in_progress: Nhân viên vệ sinh bắt đầu
    in_progress --> awaiting_inspection: Báo xong, chờ kiểm tra
    awaiting_inspection --> cleaned: Lễ tân duyệt
    in_progress --> cleaned: Hoàn tất trực tiếp
    cleaned --> [*]: trigger: phòng → available
```

### 6.5. Trạng thái phòng

`available` (Trống) · `reserved` (Đã đặt) · `occupied` (Đang ở) · `cleaning` (Cần vệ sinh) · `maintenance` (Bảo trì – không hiện trong kết quả tìm phòng của khách).

### 6.6. Trạng thái hóa đơn

`unpaid → partial → paid` (và `cancelled`). Hệ thống **không cho thanh toán vượt tổng hóa đơn**.

---

## 7. Thiết kế cơ sở dữ liệu

Tổng cộng **24 bảng**: 17 bảng lõi (`schema.sql`) + 7 bảng mở rộng (`upgrade_v2`, `v3`, `v5`).

### 7.1. Sơ đồ quan hệ (ERD rút gọn)

```mermaid
erDiagram
    PROFILES ||--o| EMPLOYEES : "hồ sơ nhân viên"
    PROFILES ||--o| CUSTOMERS : "tài khoản khách"
    ROOM_TYPES ||--o{ ROOMS : "gồm"
    CUSTOMERS ||--o{ BOOKINGS : "đặt"
    BOOKINGS ||--|{ BOOKING_DETAILS : "gồm"
    ROOMS ||--o{ BOOKING_DETAILS : "được đặt"
    BOOKINGS ||--o| INVOICES : "lập"
    INVOICES ||--o{ PAYMENTS : "thanh toán"
    BOOKINGS ||--o{ SERVICE_REQUESTS : "phát sinh"
    SERVICE_REQUESTS ||--|{ SERVICE_DETAILS : "gồm"
    SERVICES ||--o{ SERVICE_DETAILS : "là"
    ROOMS ||--o{ ROOM_CLEANING : "cần dọn"
    PROFILES ||--o{ ROOM_CLEANING : "phụ trách"
    PROFILES ||--o{ TASKS : "được giao"
    PROFILES ||--o{ INCIDENT_REPORTS : "báo cáo"
    BOOKINGS ||--o| REVIEWS : "được đánh giá"
```

### 7.2. Danh sách bảng

| Nhóm | Bảng | Nội dung |
|---|---|---|
| Tài khoản | `profiles`, `employees` | Hồ sơ gắn `auth.users`, vai trò, kích hoạt; thông tin nhân sự |
| Phòng | `room_types`, `rooms` | Loại phòng (giá cơ bản, tiện nghi, ảnh), phòng cụ thể (giá, sức chứa, trạng thái) |
| Khách & đặt phòng | `customers`, `bookings`, `booking_details` | Khách, đơn đặt, chi tiết phòng–ngày |
| Dịch vụ | `services`, `service_requests`, `service_details` | Danh mục món/dịch vụ, yêu cầu, dòng chi tiết (số lượng, đơn giá, tiến trình bếp) |
| Vận hành | `tasks`, `room_cleaning`, `incident_reports` | Công việc, phiếu vệ sinh, báo cáo sự cố |
| Tài chính | `invoices`, `payments`, `expenses` | Hóa đơn, thanh toán, chi phí |
| Phản hồi | `reviews`, `feedback` | Đánh giá sau lưu trú, góp ý |
| Nội dung | `site_content`, `promotions`, `site_notices`, `announcements` | Nội dung trang chung, khuyến mãi, banner, thông báo nội bộ |
| Hệ thống | `audit_logs`, `system_settings` | Nhật ký thay đổi, cấu hình |

### 7.3. Mã tự sinh

| Đối tượng | Định dạng | Ví dụ |
|---|---|---|
| Đặt phòng | `HA-YYMM-NNNN` | `HA-2612-0001` |
| Hóa đơn | `HD-YYMM-NNNN` | `HD-2612-0001` |
| Khách hàng | `KHNNNNN` | `KH00001` |
| Nhân viên | `NVNNN` | `NV001` |

Sinh bằng `SEQUENCE` + hàm `next_*_code()` làm giá trị mặc định của cột.

### 7.4. Ràng buộc quan trọng

- **Chống đặt trùng phòng:** `booking_details` có `EXCLUDE USING gist (room_id WITH =, daterange(check_in, check_out, '[)') WITH &&) WHERE (is_active)`. Khoảng `[)` nghĩa là ngày trả phòng *không* tính là đêm ở, nên khách sau có thể nhận phòng đúng ngày khách trước trả.
- `CHECK (check_out > check_in)`, `CHECK` giá/số lượng không âm, `CHECK` trạng thái thuộc danh sách hợp lệ ở mọi bảng.
- Hóa đơn: `total` và `balance` là **cột sinh tự động** (`GENERATED ALWAYS AS ... STORED`), `discount ≤ tổng tiền`.
- `ON DELETE RESTRICT` cho dữ liệu tài chính/đặt phòng để không mất lịch sử; `CASCADE` cho dữ liệu phụ thuộc hoàn toàn.

### 7.5. Trigger (tự động hóa)

| Trigger / hàm | Khi nào | Làm gì |
|---|---|---|
| `set_updated_at` | UPDATE các bảng chính | Cập nhật `updated_at` |
| `handle_new_user` | Có user mới trong `auth.users` | Tạo `profiles`: khách tự đăng ký → `customer` (kích hoạt luôn); còn lại → `service`, **chưa kích hoạt** |
| `bd_fill_dates` | INSERT `booking_details` | Sao chép ngày + trạng thái từ `bookings` (phục vụ chống trùng) |
| `sync_booking_status` | UPDATE `bookings` | Đồng bộ chi tiết; `checked_in` → phòng `occupied`; `checked_out` → phòng `cleaning` + tạo phiếu vệ sinh |
| `sd_fill_price` | INSERT `service_details` | Tự lấy đơn giá hiện hành nếu bỏ trống |
| `set_completed_at` | UPDATE tasks / requests / cleaning | Tự đặt/xóa `completed_at` |
| `cleaning_after` | Phiếu vệ sinh → `cleaned` | Phòng `cleaning` → `available` |
| `recalc_invoice` | Thêm/sửa/xóa `payments` | Tính lại `paid_amount`, đổi trạng thái hóa đơn, chặn trả vượt |
| `apply_deposit` | INSERT `invoices` | Tự tạo khoản thanh toán "Tiền cọc" bằng số cọc đã nhận |
| `audit_row` | Thay đổi ở các bảng chính | Ghi `audit_logs` (ai, thao tác, dữ liệu cũ/mới dạng JSON) |
| `restrict_update_columns` | UPDATE `tasks`, `room_cleaning`, `service_requests`, `service_details` | Nhân viên chỉ được sửa đúng cột cho phép (VD: vệ sinh chỉ sửa `status, notes, completed_at, images`) |
| `sync_cover` | INSERT/UPDATE `images` | Ảnh đầu tiên làm ảnh đại diện (`image_url`) |

### 7.6. Hàm RPC (gọi từ frontend)

| Hàm | Đối tượng gọi | Mục đích |
|---|---|---|
| `get_available_rooms(check_in, check_out, guests)` | Khách (cả chưa đăng nhập) | Danh sách phòng trống theo ngày, sức chứa |
| `book_my_room(room, check_in, check_out, guests, notes)` | Khách đã đăng nhập | Tạo đặt phòng `pending` |
| `cancel_my_booking(booking)` | Khách | Chỉ hủy được khi còn `pending` |
| `my_request(booking, kind, service, qty, note)` | Khách đang `checked_in` | Gọi món / dọn phòng / gọi lễ tân / xin trả phòng |
| `my_review(booking, rating, comment, images)` | Khách | Chỉ đánh giá sau `checked_out` |
| `my_feedback(content, images)` | Khách | Gửi góp ý |
| `my_stays()` / `my_payments()` | Khách | Lịch lưu trú (kèm yêu cầu, tiến trình món) / hóa đơn + thanh toán, dạng JSON |
| `update_my_profile(...)` | Mọi người dùng | Tự sửa hồ sơ, **không đụng được vai trò** |
| `create_invoice_for_booking(booking)` | Owner, Lễ tân | Lập hóa đơn = tiền phòng + dịch vụ đã dùng |
| `lookup_booking(code, phone)` | Công khai | Tra cứu bằng mã **và** SĐT (người lạ không đoán mã được) |
| `assign_role(email, role, name)` | Chỉ chạy trong SQL Editor | Gán vai trò cho user vừa tạo |

---

## 8. Bảo mật

| Lớp | Biện pháp |
|---|---|
| Xác thực | Supabase Auth (JWT). Frontend chỉ dùng **anon/publishable key**; `service_role` key **không bao giờ** nằm trong code frontend |
| Phân quyền dữ liệu | **RLS bật trên mọi bảng**. Hàm `app_role()`, `has_role(...)`, `my_department()` (security definer) dùng trong policy |
| Tài khoản mới | Mặc định quyền thấp nhất, **chưa kích hoạt**; tài khoản bị khóa (`is_active = false`) bị đăng xuất ngay và `app_role()` trả `NULL` |
| Chống leo thang quyền | Chỉ Owner được `UPDATE profiles`; khách tự đăng ký chỉ có thể thành `customer` |
| Giới hạn cột | Trigger `restrict_update_columns` chặn nhân viên sửa cột ngoài phạm vi |
| Hàm `SECURITY DEFINER` | Luôn đặt `set search_path = public` để tránh tấn công chiếm search path |
| Tra cứu công khai | `lookup_booking` yêu cầu cả mã đặt phòng và số điện thoại |
| Upload ảnh | Chỉ người dùng đăng nhập, chỉ vào thư mục mang `user_id` của mình, giới hạn loại file và 5 MB |
| Tạo tài khoản nhân viên | Qua Edge Function kiểm tra người gọi là Owner đang hoạt động; lỗi giữa chừng thì xóa user vừa tạo (rollback thủ công) |
| Truy vết | `audit_logs` ghi mọi thay đổi bảng chính, chỉ Owner xem |
| Lỗi thân thiện | `utils/errors.js` dịch mã lỗi Postgres (23P01 trùng phòng, 42501 không quyền, 23505, 23503, 23514) sang tiếng Việt, không lộ thông tin nội bộ |
| Bí mật | `.env` nằm trong `.gitignore` |

---

## 9. Cấu trúc thư mục

```
hoian-hotel/
├── index.html                  # Điểm vào HTML, nạp Google Fonts
├── package.json                # Thư viện và scripts
├── vite.config.js              # Cấu hình Vite + plugin React
├── tailwind.config.js          # Theme: màu, font, bo góc, đổ bóng
├── postcss.config.js
├── .env.example                # Mẫu biến môi trường
├── HUONGDAN.md                 # Hướng dẫn cài đặt & chạy
├── README.md                   # Tài liệu này
│
├── src/
│   ├── main.jsx                # Khởi tạo: BrowserRouter > AuthProvider > ToastProvider > App
│   ├── App.jsx                 # Khai báo toàn bộ route
│   ├── index.css               # Tailwind + class dùng chung (.card, .btn-*, .input, .chip, .tab)
│   │
│   ├── layouts/                # PublicLayout, PortalLayout (khách), AdminLayout (nhân viên)
│   ├── contexts/               # AuthContext, PortalContext
│   ├── hooks/                  # useDashboardData, useReceptionData, useMyCleaning, useSite, useOnlineStatus
│   ├── services/               # supabase.js (client), bookingService, cleaningService, incidentService
│   ├── utils/                  # roles.js, status.js, errors.js, format.js, dates.js, hotelInfo.js, demoData.js
│   │
│   ├── components/
│   │   ├── common/             # Modal, Toast, FormField, ImageInput, Sidebar, ProtectedRoute, StatusBadge...
│   │   ├── dashboard/          # StatCard, Panel, NewRequestList
│   │   ├── bookings/           # PendingBookingList, BookingMiniList
│   │   ├── rooms/              # RoomStatusGrid, CleaningTaskCard
│   │   ├── portal/             # MonthCalendar, PaymentsPanel, ServiceOrderModal, StayCard
│   │   └── public/             # NoticeBar, PageBanner, Promotions, SectionHeading
│   │
│   └── pages/
│       ├── public/             # AboutPage (/), RoomsPage, ServicesPage
│       ├── auth/               # LoginPage (nhân viên)
│       ├── portal/             # Cổng khách: Overview, Bookings, Services, Profile, AuthForm
│       ├── dashboard/          # OwnerDashboard
│       ├── reception/          # ReceptionDashboard
│       ├── housekeeping/       # MyCleaningPage
│       └── modules/            # config.jsx (khai báo CRUD), CrudPage, ModulePage, ReportsPage, SitePage, ProfilePage
│
└── supabase/
    ├── schema.sql              # Bảng, trigger, RLS, RPC, dữ liệu mẫu (chạy đầu tiên)
    ├── upgrade_v2.sql          # Ảnh nhiều tấm, avatar, thông báo, chi phí, bucket Storage
    ├── upgrade_v3.sql          # Vai trò customer, đánh giá, góp ý, RPC cho cổng khách
    ├── upgrade_v4.sql          # Bucket công khai, bắt buộc có tài khoản để đặt phòng, tiền cọc, my_payments
    ├── upgrade_v5.sql          # Quản lý trang chung: site_content, promotions, site_notices
    ├── seed_accounts.sql       # Gán vai trò cho 5 tài khoản nhân viên
    ├── phase3_test_data.sql    # Dữ liệu thử (booking pending, phiếu vệ sinh) – tùy chọn
    ├── HUONG_DAN_SUPABASE.md   # Hướng dẫn Supabase (bản gốc giai đoạn đầu)
    └── functions/create-staff/index.ts   # Edge Function tạo tài khoản nhân viên
```

> Ghi chú: một số file thuộc giai đoạn trước hiện không còn được nối vào route (`src/pages/customer-portal/*`, `layouts/CustomerLayout.jsx`, `pages/dashboard/RoleHome.jsx`, `components/common/PlaceholderPage.jsx`). Có thể xóa mà không ảnh hưởng ứng dụng.

---

## 10. Các kỹ thuật đáng chú ý trong mã nguồn

### 10.1. Một nguồn sự thật cho vai trò, menu và route

`utils/roles.js` khai báo mảng `ROUTES` (path, nhãn, icon, vai trò được vào). Từ đó:
- `Sidebar` sinh menu qua `menuForRole(role)`.
- `App.jsx` sinh `<Route>` và bọc `ProtectedRoute roles={...}`.

Thêm một màn hình mới chỉ cần thêm một dòng ở `ROUTES` và một khai báo ở `PAGES`/`MODULES`.

### 10.2. CRUD điều khiển bằng cấu hình

`pages/modules/config.jsx` chứa đối tượng `MODULES`; mỗi module chỉ khai báo: bảng, câu `select` (kèm join), cột hiển thị, trường form, hành động theo trạng thái (VD: nút "Xác nhận" chỉ hiện khi `status = pending`), có hiện thẻ ảnh hay bảng. `CrudPage` đọc cấu hình và tự dựng: tìm kiếm, bảng/thẻ, modal thêm–sửa, ô chọn dữ liệu liên kết (`ref`), tải ảnh, xác nhận xóa, toast. Nhờ vậy **hơn 20 màn hình quản trị dùng chung một component** thay vì viết lặp.

### 10.3. Xử lý đồng thời an toàn

`bookingService.setBookingStatus(id, from, to)` cập nhật kèm điều kiện `.eq('status', from)`. Nếu hai lễ tân cùng bấm xử lý một đặt phòng, người đến sau nhận thông báo "đã được xử lý trước đó" thay vì ghi đè. Hàm `must()` trong `CrudPage` báo lỗi khi RLS khiến câu lệnh không tác động dòng nào (tránh "thành công giả").

### 10.4. Đặt phòng tại quầy có bù trừ

`createBooking` tạo `bookings` rồi `booking_details`; nếu bước hai lỗi (VD: trùng lịch do ràng buộc `EXCLUDE`), tự chuyển đặt phòng vừa tạo sang `cancelled` để không để lại dữ liệu mồ côi.

### 10.5. Trải nghiệm người dùng

- `Toast` cho phản hồi, `ConfirmDialog` cho thao tác nguy hiểm, `Spinner`/`ErrorState`/`EmptyState` cho mọi trạng thái tải.
- `OfflineBanner` + `useOnlineStatus` báo mất mạng; thông báo lỗi phân biệt "mất mạng" và "lỗi quyền/dữ liệu".
- Giao diện responsive; cổng khách có thanh điều hướng dưới cùng trên điện thoại; hỗ trợ focus-visible và `aria-*`.
- `useSite` dùng cache + danh sách listener để mọi trang cập nhật ngay khi Owner lưu nội dung, nội dung thiếu thì dùng giá trị mặc định (`SITE_DEFAULTS`).

### 10.6. Tính toán báo cáo

`ReportsPage` lấy dữ liệu theo trang 1000 dòng (không bị cắt do giới hạn của PostgREST), gom nhóm phía client theo Tuần (bắt đầu thứ Hai) / Tháng / Quý / Năm bằng hàm `key()` và hiển thị 12 mốc gần nhất.

---

## 11. Sơ đồ route

| Đường dẫn | Layout | Truy cập | Nội dung |
|---|---|---|---|
| `/` | Public | Mọi người | Giới thiệu, khuyến mãi, đánh giá |
| `/rooms` | Public | Mọi người | Loại phòng |
| `/services` | Public | Mọi người | Dịch vụ & thực đơn |
| `/login` | – | Nhân viên | Đăng nhập (demo: chọn vai trò) |
| `/account` | Portal | Khách | Tổng quan (chưa đăng nhập → form đăng nhập/đăng ký) |
| `/account/bookings` | Portal | Khách | Đặt phòng, phòng đã đặt, hóa đơn (`?tab=mine`, `?tab=invoices`) |
| `/account/services` | Portal | Khách | Gọi món, dọn phòng, gọi lễ tân |
| `/account/profile` | Portal | Khách | Hồ sơ, góp ý |
| `/admin` | Admin | Nhân viên | Tự chuyển tới trang chủ của vai trò |
| `/admin/<path>` | Admin | Theo `ROUTES` | `dashboard`, `reception`, `bookings`, `rooms`, `room-types`, `customers`, `service-requests`, `services`, `kitchen`, `cleaning`, `my-cleaning`, `my-tasks`, `tasks`, `invoices`, `expenses`, `reviews`, `site`, `reports`, `employees`, `audit-logs`, `settings`, `profile` |
| `*` | – | – | Chuyển về `/` |

Hành vi chuyển hướng: chưa đăng nhập vào `/admin/*` → `/login`; sai vai trò → trang chủ của vai trò đó; nhân viên vào `/account` → `/admin/...`; khách vào `/admin` → bị chặn về `/account`.

---

## 12. Hạn chế và hướng phát triển

### Hạn chế hiện tại

1. **Chưa có thanh toán trực tuyến tự động:** VietQR chỉ hiển thị mã, nhân viên phải đối soát và ghi nhận thủ công.
2. **Cập nhật bằng polling** (30–60 giây) thay vì Realtime nên có độ trễ.
3. **Chưa có thông báo ngoài hệ thống** (email/SMS/push) khi đặt phòng được xác nhận.
4. **Bundle JS lớn** (~1 MB, ~280 KB gzip), chưa tách mã (code-splitting) theo route.
5. **Danh sách CRUD giới hạn 200 dòng và tìm kiếm phía client**; chưa phân trang phía server.
6. **Chưa có kiểm thử tự động** (unit/integration/e2e).
7. Một đặt phòng ở giao diện hiện tại gắn với **một phòng** (database vốn đã hỗ trợ nhiều phòng/đặt phòng qua `booking_details`).
8. Thông tin liên hệ mặc định trong `utils/hotelInfo.js` còn là giá trị mẫu (đã đánh dấu `TODO`), Owner cần cập nhật trong `/admin/site`.

### Hướng phát triển

- Tích hợp cổng thanh toán (VNPay, MoMo, PayOS) kèm webhook tự xác nhận.
- Dùng Supabase Realtime thay polling; gửi email xác nhận qua Edge Function.
- Hỗ trợ đặt nhiều phòng trong một đơn, giá theo mùa, mã khuyến mãi áp dụng tự động.
- Đa ngôn ngữ (Việt/Anh) cho khách quốc tế.
- Tách mã theo route (`React.lazy`), thêm test (Vitest, Playwright), CI/CD triển khai lên Vercel/Netlify.
- Xuất báo cáo PDF/Excel.

---

## Tài liệu liên quan

- [`HUONGDAN.md`](./HUONGDAN.md) – cài đặt môi trường, thiết lập Supabase, chạy và triển khai
- [`supabase/HUONG_DAN_SUPABASE.md`](./supabase/HUONG_DAN_SUPABASE.md) – hướng dẫn Supabase bản gốc

# HoiAn-hotel
Family Hotel Management System – A web-based hotel management platform built with React, Node.js, Supabase and AI chatbot integration.

