-- Chạy 1 lần trong SQL Editor, SAU upgrade_v4.sql
-- Quản lý nội dung TRANG CHUNG: nội dung/ảnh, khuyến mãi, thông báo (banner).
-- Ai cũng đọc được phần đang hiển thị; chỉ Owner thêm/sửa/xóa.

-- 1. Nội dung chung (1 dòng key='general': tiêu đề, giới thiệu, ảnh, liên hệ...)
create table site_content (
  key text primary key,
  value jsonb not null default '{}',
  updated_at timestamptz not null default now()
);

-- 2. Khuyến mãi (hiển thị thành thẻ ưu đãi ở trang chung)
create table promotions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  badge text,                       -- nhãn nổi bật, vd: "-20%", "Tặng bữa sáng"
  description text,
  code text,                        -- mã ưu đãi (khách đọc cho lễ tân / ghi vào ghi chú đặt phòng)
  images text[] not null default '{}',
  starts_on date,
  ends_on date,
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_on is null or starts_on is null or ends_on >= starts_on)
);

-- 3. Thông báo (thanh banner trên cùng trang chung và trang khách hàng)
create table site_notices (
  id uuid primary key default gen_random_uuid(),
  message text not null,
  level text not null default 'info' check (level in ('info', 'sale', 'warning')),
  link_label text,
  link_url text,
  starts_on date,
  ends_on date,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_site_content_updated before update on site_content for each row execute function set_updated_at();
create trigger trg_promotions_updated before update on promotions for each row execute function set_updated_at();
create trigger trg_site_notices_updated before update on site_notices for each row execute function set_updated_at();
create trigger trg_promotions_audit after insert or update or delete on promotions for each row execute function audit_row();
create trigger trg_site_notices_audit after insert or update or delete on site_notices for each row execute function audit_row();

alter table site_content enable row level security;
alter table promotions enable row level security;
alter table site_notices enable row level security;

create policy site_content_read on site_content for select to anon, authenticated using (true);
create policy site_content_owner on site_content for all to authenticated
  using (has_role('owner')) with check (has_role('owner'));

create policy promotions_read on promotions for select to anon, authenticated
  using (is_active and (starts_on is null or starts_on <= current_date) and (ends_on is null or ends_on >= current_date));
create policy promotions_owner on promotions for all to authenticated
  using (has_role('owner')) with check (has_role('owner'));

create policy notices_read on site_notices for select to anon, authenticated
  using (is_active and (starts_on is null or starts_on <= current_date) and (ends_on is null or ends_on >= current_date));
create policy notices_owner on site_notices for all to authenticated
  using (has_role('owner')) with check (has_role('owner'));
