-- =====================================================================
-- upgrade_v7_security.sql  —  Gia cố bảo mật database
-- Chạy 1 lần trong Supabase SQL Editor, SAU upgrade_v6_concierge.sql.
-- Có thể chạy lại nhiều lần (idempotent).
--
-- Nội dung:
--   1. Khóa quyền EXECUTE: khách chưa đăng nhập (anon) KHÔNG gọi được hàm nội bộ
--   2. Sửa lỗ hổng create_invoice_for_booking (bỏ qua kiểm quyền khi auth.uid() null)
--   3. Chống dò mã đặt phòng + số điện thoại (lookup_booking giới hạn số lần thử)
--   4. Chống XSS lưu trữ qua URL ảnh/nhận xét của khách (reviews, feedback)
--   5. Chống chiếm kho phòng bằng đặt phòng "pending" hàng loạt
--   6. Thu hẹp quyền bảng cho anon, bỏ TRUNCATE/TRIGGER/REFERENCES
--   7. Tự kiểm tra: bảng thiếu RLS, tài khoản thử còn tồn tại
-- =====================================================================

-- ---------------------------------------------------------------------
-- 3 (chuẩn bị). Bảng nhật ký tra cứu — chỉ hàm SECURITY DEFINER đọc/ghi được
-- ---------------------------------------------------------------------
create table if not exists public.lookup_attempts (
  id   bigint generated always as identity primary key,
  at   timestamptz not null default now(),
  ip   text not null default '',
  code text not null default '',
  ok   boolean not null default false
);
create index if not exists lookup_attempts_at_idx   on public.lookup_attempts (at);
create index if not exists lookup_attempts_code_idx on public.lookup_attempts (code, at);
create index if not exists lookup_attempts_ip_idx   on public.lookup_attempts (ip, at);
alter table public.lookup_attempts enable row level security;   -- không có policy = không ai đọc được qua API
revoke all on public.lookup_attempts from anon, authenticated;

-- ---------------------------------------------------------------------
-- 2. create_invoice_for_booking: trước đây "auth.uid() is not null and not has_role(...)"
--    nên người chưa đăng nhập (uid null) bỏ qua kiểm quyền. Nay chỉ cho phép:
--    - Owner / Lễ tân đang hoạt động, hoặc
--    - chạy trực tiếp từ SQL Editor / service_role (không có vai trò JWT).
-- ---------------------------------------------------------------------
create or replace function public.create_invoice_for_booking(p_booking uuid) returns uuid
language plpgsql security definer set search_path = public as
$$
declare v_inv uuid; v_cust uuid; v_room numeric; v_serv numeric;
begin
  if not public.has_role('owner','receptionist')
     and coalesce(auth.role(), '') not in ('', 'service_role') then
    raise exception 'Bạn không có quyền tạo hóa đơn.' using errcode = '42501';
  end if;
  select id into v_inv from public.invoices where booking_id = p_booking;
  if v_inv is not null then return v_inv; end if;

  select customer_id into v_cust from public.bookings where id = p_booking;
  if v_cust is null then raise exception 'Không tìm thấy đặt phòng.'; end if;

  select coalesce(sum(price_per_night * (check_out - check_in)), 0) into v_room
    from public.booking_details where booking_id = p_booking;
  select coalesce(sum(d.quantity * d.unit_price), 0) into v_serv
    from public.service_details d join public.service_requests r on r.id = d.request_id
   where r.booking_id = p_booking and r.status <> 'cancelled';

  insert into public.invoices (booking_id, customer_id, room_charge, service_charge, created_by)
  values (p_booking, v_cust, v_room, v_serv, auth.uid()) returning id into v_inv;
  return v_inv;
end $$;

-- ---------------------------------------------------------------------
-- 3. lookup_booking: giới hạn thử sai theo mã đặt phòng (5 lần / 15 phút)
--    và theo IP (15 lần / 15 phút). Mã dạng HA-YYMM-0001 rất dễ đoán nên
--    số điện thoại là lớp bảo vệ duy nhất — cần chặn dò.
-- ---------------------------------------------------------------------
drop function if exists public.lookup_booking(text, text);
create function public.lookup_booking(p_code text, p_phone text)
returns table (booking_code text, booking_status text, check_in date, check_out date, guests int,
               room_name text, total_estimated numeric, deposit numeric)
language plpgsql volatile security definer set search_path = public as
$$
declare
  v_code text := upper(trim(coalesce(p_code, '')));
  v_phone text := trim(coalesce(p_phone, ''));
  v_ip text := '';
  v_hdr text := nullif(current_setting('request.headers', true), '');
  v_rows int;
begin
  if v_code = '' or v_phone = '' or length(v_code) > 32 or length(v_phone) > 20 then
    raise exception 'Vui lòng nhập mã đặt phòng và số điện thoại hợp lệ.';
  end if;
  if v_hdr is not null then
    begin
      v_ip := left(trim(split_part(coalesce(v_hdr::json ->> 'x-forwarded-for', ''), ',', 1)), 64);
    exception when others then v_ip := '';
    end;
  end if;

  if (select count(*) from public.lookup_attempts
       where at > now() - interval '15 minutes' and not ok and code = v_code) >= 5
     or (v_ip <> '' and (select count(*) from public.lookup_attempts
       where at > now() - interval '15 minutes' and not ok and ip = v_ip) >= 15) then
    raise exception 'Bạn đã thử quá nhiều lần. Vui lòng đợi 15 phút rồi thử lại hoặc liên hệ lễ tân.'
      using errcode = '54000';
  end if;

  return query
    select b.code, b.status, b.check_in, b.check_out, b.guests,
           (select string_agg(r.name, ', ') from public.booking_details d
              join public.rooms r on r.id = d.room_id where d.booking_id = b.id),
           b.total_estimated, b.deposit
      from public.bookings b join public.customers c on c.id = b.customer_id
     where upper(b.code) = v_code and c.phone = v_phone;
  get diagnostics v_rows = row_count;

  insert into public.lookup_attempts (ip, code, ok) values (v_ip, v_code, v_rows > 0);
  if random() < 0.02 then
    delete from public.lookup_attempts where at < now() - interval '2 days';
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 4. Chống XSS lưu trữ: khách tự gửi mảng ảnh (text[]) qua RPC my_review / my_feedback,
--    sau đó trang công khai và trang nhân viên render nó trong <a href>. Giá trị
--    "javascript:..." sẽ chạy mã khi có người bấm. Chỉ chấp nhận URL ảnh trong bucket 'photos'.
-- ---------------------------------------------------------------------
create or replace function public.is_safe_image_urls(u text[]) returns boolean
language sql immutable set search_path = public as
$$
  select coalesce(cardinality(u), 0) <= 6
     and not exists (
       select 1 from unnest(coalesce(u, '{}')) x
        where length(x) > 300
           or x !~ '^https://[^/[:space:]]+/storage/v1/object/public/photos/[A-Za-z0-9._/-]+$')
$$;

alter table public.reviews  drop constraint if exists reviews_images_safe;
alter table public.reviews  add  constraint reviews_images_safe
  check (public.is_safe_image_urls(images)) not valid;
alter table public.reviews  drop constraint if exists reviews_comment_len;
alter table public.reviews  add  constraint reviews_comment_len
  check (comment is null or length(comment) <= 2000) not valid;
alter table public.feedback drop constraint if exists feedback_images_safe;
alter table public.feedback add  constraint feedback_images_safe
  check (public.is_safe_image_urls(images)) not valid;
alter table public.feedback drop constraint if exists feedback_content_len;
alter table public.feedback add  constraint feedback_content_len
  check (length(content) <= 3000) not valid;

-- Gửi đánh giá/góp ý: kiểm tra đầu vào + giới hạn tần suất (chống spam trang công khai)
create or replace function public.my_review(p_booking uuid, p_rating int, p_comment text, p_images text[]) returns void
language plpgsql security definer set search_path = public as $$
declare c customers := my_customer();
begin
  if c.id is null then raise exception 'Vui lòng đăng nhập tài khoản khách.'; end if;
  if p_rating is null or p_rating not between 1 and 5 then raise exception 'Số sao không hợp lệ.'; end if;
  if length(coalesce(p_comment, '')) > 2000 then raise exception 'Nhận xét quá dài (tối đa 2000 ký tự).'; end if;
  if not public.is_safe_image_urls(p_images) then raise exception 'Ảnh đính kèm không hợp lệ.'; end if;
  if not exists (select 1 from bookings where id = p_booking and customer_id = c.id and status = 'checked_out') then
    raise exception 'Chỉ đánh giá được sau khi trả phòng.'; end if;
  insert into reviews (booking_id, guest_name, rating, comment, images)
  values (p_booking, c.full_name, p_rating, nullif(trim(p_comment), ''), coalesce(p_images, '{}'));
end $$;

create or replace function public.my_feedback(p_content text, p_images text[]) returns void
language plpgsql security definer set search_path = public as $$
declare c customers := my_customer();
begin
  if c.id is null or length(trim(coalesce(p_content, ''))) < 2 then raise exception 'Vui lòng nhập nội dung góp ý.'; end if;
  if length(p_content) > 3000 then raise exception 'Nội dung quá dài (tối đa 3000 ký tự).'; end if;
  if not public.is_safe_image_urls(p_images) then raise exception 'Ảnh đính kèm không hợp lệ.'; end if;
  if (select count(*) from feedback where guest_name = c.full_name and created_at > now() - interval '1 day') >= 5 then
    raise exception 'Bạn đã gửi quá nhiều góp ý hôm nay. Vui lòng thử lại vào ngày mai.'; end if;
  insert into feedback (guest_name, content, images) values (c.full_name, trim(p_content), coalesce(p_images, '{}'));
end $$;

-- ---------------------------------------------------------------------
-- 5. book_my_room: thêm giới hạn chống "giữ chỗ ảo" — một tài khoản tự đăng ký có thể
--    đặt tất cả phòng ở các ngày xa để khóa kho phòng. Nay: tối đa 3 yêu cầu đang chờ,
--    tối đa 30 đêm, nhận phòng trong vòng 365 ngày.
-- ---------------------------------------------------------------------
create or replace function public.book_my_room(p_room_id uuid, p_check_in date, p_check_out date, p_guests int, p_notes text default null)
returns table (booking_code text) language plpgsql security definer set search_path = public as $$
declare c customers := my_customer(); r rooms; v_id uuid; v_code text;
begin
  if c.id is null then raise exception 'Vui lòng đăng nhập tài khoản khách.'; end if;
  if p_check_in is null or p_check_out is null or p_check_in < current_date or p_check_out <= p_check_in then
    raise exception 'Ngày nhận/trả phòng không hợp lệ.'; end if;
  if p_check_out - p_check_in > 30 then raise exception 'Mỗi lần đặt tối đa 30 đêm. Vui lòng liên hệ lễ tân cho kỳ lưu trú dài hơn.'; end if;
  if p_check_in > current_date + 365 then raise exception 'Chỉ nhận đặt phòng trong vòng 365 ngày tới.'; end if;
  if length(coalesce(p_notes, '')) > 500 then raise exception 'Ghi chú quá dài (tối đa 500 ký tự).'; end if;
  if (select count(*) from bookings where customer_id = c.id and status = 'pending') >= 3 then
    raise exception 'Bạn đang có 3 yêu cầu chờ xác nhận. Vui lòng đợi khách sạn xác nhận hoặc hủy bớt trước khi đặt thêm.'; end if;
  select * into r from rooms where id = p_room_id and status <> 'maintenance';
  if r.id is null or p_guests is null or p_guests < 1 or p_guests > r.capacity then raise exception 'Phòng hoặc số khách không hợp lệ.'; end if;
  insert into bookings (customer_id, check_in, check_out, guests, total_estimated, source, notes, created_by)
  values (c.id, p_check_in, p_check_out, p_guests, (p_check_out - p_check_in) * r.price, 'online', nullif(trim(p_notes), ''), auth.uid())
  returning id, code into v_id, v_code;
  insert into booking_details (booking_id, room_id, price_per_night) values (v_id, r.id, r.price);
  return query select v_code;
end $$;

-- ---------------------------------------------------------------------
-- 1. Khóa EXECUTE. Mặc định PostgreSQL cấp EXECUTE cho PUBLIC (và Supabase cấp thêm cho anon),
--    nên mọi hàm SECURITY DEFINER đều gọi được qua /rest/v1/rpc/... mà không cần đăng nhập.
--    Nay: anon chỉ gọi được 2 hàm tra cứu công khai; còn lại cần đăng nhập
--    (và mỗi hàm vẫn tự kiểm tra vai trò bên trong).
-- ---------------------------------------------------------------------
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prokind = 'f'
       and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')   -- bỏ qua hàm của extension
  loop
    execute format('revoke execute on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated, service_role', f.sig);
  end loop;
end $$;

grant execute on function public.get_available_rooms(date, date, int) to anon;
grant execute on function public.lookup_booking(text, text)           to anon;
revoke execute on function public.assign_role(text, text, text) from authenticated;   -- chỉ SQL Editor / service_role

-- Hàm tạo sau này cũng mặc định không mở cho anon
alter default privileges in schema public revoke execute on functions from public, anon;

-- ---------------------------------------------------------------------
-- 6. Quyền bảng: anon chỉ SELECT những bảng thật sự có policy công khai.
--    TRUNCATE bỏ qua RLS nên không cấp cho ai qua API.
-- ---------------------------------------------------------------------
do $$
declare t record;
begin
  revoke all on all tables in schema public from anon;
  for t in select distinct tablename from pg_policies
            where schemaname = 'public' and 'anon' = any(roles) and cmd in ('SELECT', 'ALL')
  loop
    execute format('grant select on public.%I to anon', t.tablename);
  end loop;
end $$;
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon;
revoke all on public.lookup_attempts from anon, authenticated;

-- ---------------------------------------------------------------------
-- 7. Tự kiểm tra (chỉ in cảnh báo, không sửa dữ liệu)
-- ---------------------------------------------------------------------
do $$
declare t record; n int;
begin
  for t in select c.relname from pg_class c join pg_namespace s on s.oid = c.relnamespace
            where s.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity
  loop
    raise warning '[BẢO MẬT] Bảng public.% CHƯA bật Row Level Security — bật ngay: alter table public.% enable row level security;', t.relname, t.relname;
  end loop;

  begin
    select count(*) into n from auth.users where email ilike '%@hoian.test';
    if n > 0 then
      raise warning '[BẢO MẬT] Còn % tài khoản thử (*@hoian.test) dùng mật khẩu mẫu trong seed_staff.sql. XÓA hoặc ĐỔI MẬT KHẨU trước khi chạy thật.', n;
    end if;
  exception when others then null;
  end;
end $$;
