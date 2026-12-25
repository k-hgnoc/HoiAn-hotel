-- Chạy 1 lần, SAU upgrade_v2.sql
alter table profiles drop constraint profiles_role_check;
alter table profiles add constraint profiles_role_check
  check (role in ('owner','receptionist','housekeeping','service','kitchen','customer'));
alter table customers add column if not exists profile_id uuid unique references profiles(id) on delete set null;

-- Tự đăng ký chỉ có thể thành "customer"; tài khoản khác vẫn chờ Owner kích hoạt
create or replace function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}');
  is_guest boolean := coalesce(new.raw_user_meta_data->>'account_type' = 'customer', false);
  v_name text := coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), new.email);
begin
  insert into profiles (id, email, full_name, phone, role, is_active)
  values (new.id, new.email, v_name, m->>'phone', case when is_guest then 'customer' else 'service' end, is_guest)
  on conflict (id) do nothing;
  if is_guest then
    insert into customers (profile_id, full_name, phone, email) values (new.id, v_name, coalesce(m->>'phone', ''), new.email);
  end if;
  return new;
end $$;

-- Khách không phải nhân viên
create or replace function is_staff() returns boolean language sql stable security definer set search_path = public as
$$ select coalesce(app_role() <> 'customer', false) $$;
drop policy ann_read on announcements;
create policy ann_read on announcements for select to authenticated using (is_staff());
drop policy incidents_ins on incident_reports;
create policy incidents_ins on incident_reports for insert to authenticated with check (is_staff() and reported_by = auth.uid());

create table reviews (id uuid primary key default gen_random_uuid(), booking_id uuid not null unique references bookings(id) on delete cascade,
  guest_name text not null, rating int not null check (rating between 1 and 5), comment text,
  images text[] not null default '{}', reply text, created_at timestamptz not null default now());
create table feedback (id uuid primary key default gen_random_uuid(), guest_name text not null, content text not null,
  images text[] not null default '{}', created_at timestamptz not null default now());
alter table reviews enable row level security;
alter table feedback enable row level security;
create policy reviews_read on reviews for select to anon, authenticated using (true);
create policy reviews_owner on reviews for all to authenticated using (has_role('owner')) with check (has_role('owner'));
create policy feedback_staff on feedback for select to authenticated using (has_role('owner','receptionist'));

create or replace function my_customer() returns customers language sql stable security definer set search_path = public as
$$ select * from customers where profile_id = auth.uid() and app_role() = 'customer' $$;

create function book_my_room(p_room_id uuid, p_check_in date, p_check_out date, p_guests int, p_notes text default null)
returns table (booking_code text) language plpgsql security definer set search_path = public as $$
declare c customers := my_customer(); r rooms; v_id uuid; v_code text;
begin
  if c.id is null then raise exception 'Vui lòng đăng nhập tài khoản khách.'; end if;
  if p_check_in is null or p_check_out is null or p_check_in < current_date or p_check_out <= p_check_in then
    raise exception 'Ngày nhận/trả phòng không hợp lệ.'; end if;
  select * into r from rooms where id = p_room_id and status <> 'maintenance';
  if r.id is null or p_guests is null or p_guests < 1 or p_guests > r.capacity then raise exception 'Phòng hoặc số khách không hợp lệ.'; end if;
  insert into bookings (customer_id, check_in, check_out, guests, total_estimated, source, notes, created_by)
  values (c.id, p_check_in, p_check_out, p_guests, (p_check_out - p_check_in) * r.price, 'online', p_notes, auth.uid())
  returning id, code into v_id, v_code;
  insert into booking_details (booking_id, room_id, price_per_night) values (v_id, r.id, r.price);
  return query select v_code;
end $$;

create function my_request(p_booking uuid, p_kind text, p_service uuid default null, p_qty int default 1, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare c customers := my_customer(); s services; v_room uuid; v_id uuid; v_type text;
begin
  select d.room_id into v_room from bookings b join booking_details d on d.booking_id = b.id
   where b.id = p_booking and b.customer_id = c.id and b.status = 'checked_in' limit 1;
  if v_room is null then raise exception 'Chỉ gửi yêu cầu được khi đang ở.'; end if;
  if p_kind = 'order' then
    select * into s from services where id = p_service and is_active;
    if s.id is null or p_qty is null or p_qty not between 1 and 20 then raise exception 'Món hoặc số lượng không hợp lệ.'; end if;
    v_type := s.category;
  elsif p_kind in ('reception', 'checkout') then v_type := 'other';
  elsif p_kind = 'cleaning' then v_type := 'cleaning';
  else raise exception 'Yêu cầu không hợp lệ.'; end if;
  insert into service_requests (booking_id, room_id, department, request_type, description, created_by)
  values (p_booking, v_room, case when v_type in ('food','drink') then 'kitchen' when v_type = 'cleaning' then 'housekeeping' else 'service' end,
    v_type, concat_ws(': ', case p_kind when 'reception' then 'Gọi lễ tân' when 'checkout' then 'Xin trả phòng' when 'cleaning' then 'Đặt dọn phòng' end, p_note), auth.uid())
  returning id into v_id;
  if s.id is not null then
    insert into service_details (request_id, service_id, quantity, unit_price) values (v_id, s.id, p_qty, s.price);
  end if;
end $$;

create function cancel_my_booking(p_booking uuid) returns void language plpgsql security definer set search_path = public as $$
declare c customers := my_customer();
begin
  update bookings set status = 'cancelled' where id = p_booking and customer_id = c.id and status = 'pending';
  if not found then raise exception 'Chỉ hủy được đặt phòng đang chờ xác nhận.'; end if;
end $$;

create function my_review(p_booking uuid, p_rating int, p_comment text, p_images text[]) returns void
language plpgsql security definer set search_path = public as $$
declare c customers := my_customer();
begin
  if not exists (select 1 from bookings where id = p_booking and customer_id = c.id and status = 'checked_out') then
    raise exception 'Chỉ đánh giá được sau khi trả phòng.'; end if;
  insert into reviews (booking_id, guest_name, rating, comment, images) values (p_booking, c.full_name, p_rating, p_comment, coalesce(p_images, '{}'));
end $$;

create function my_feedback(p_content text, p_images text[]) returns void
language plpgsql security definer set search_path = public as $$
declare c customers := my_customer();
begin
  if c.id is null or length(trim(coalesce(p_content, ''))) < 2 then raise exception 'Vui lòng nhập nội dung góp ý.'; end if;
  insert into feedback (guest_name, content, images) values (c.full_name, p_content, coalesce(p_images, '{}'));
end $$;

create function my_stays() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'code', b.code, 'status', b.status, 'check_in', b.check_in,
    'check_out', b.check_out, 'total', b.total_estimated,
    'rooms', (select string_agg(r.name, ', ') from booking_details d join rooms r on r.id = d.room_id where d.booking_id = b.id),
    'reviewed', exists (select 1 from reviews v where v.booking_id = b.id),
    'requests', (select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'status', q.status, 'note', q.description,
        'items', (select jsonb_agg(jsonb_build_object('name', s.name, 'qty', d.quantity, 'progress', d.kitchen_status))
                  from service_details d join services s on s.id = d.service_id where d.request_id = q.id))
        order by q.requested_at desc), '[]') from service_requests q where q.booking_id = b.id)
    ) order by b.created_at desc), '[]')
  from bookings b where b.customer_id = (my_customer()).id
$$;
