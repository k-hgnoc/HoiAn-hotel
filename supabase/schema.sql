-- =====================================================================
-- HỘI AN FAMILY HOTEL – Supabase schema (PostgreSQL)
-- Chạy toàn bộ file này trong Supabase Dashboard > SQL Editor > New query.
-- File có thể chạy lại nhiều lần: lần chạy sau sẽ XÓA và TẠO LẠI toàn bộ
-- bảng của hệ thống (kể cả dữ liệu). Không đụng tới schema auth của Supabase.
-- =====================================================================

create extension if not exists btree_gist;

-- ---------------------------------------------------------------------
-- 0. DỌN SẠCH (cho phép chạy lại)
-- ---------------------------------------------------------------------
drop table if exists public.audit_logs, public.system_settings, public.incident_reports,
  public.payments, public.invoices, public.room_cleaning, public.tasks,
  public.service_details, public.service_requests, public.services,
  public.booking_details, public.bookings, public.customers, public.rooms,
  public.room_types, public.employees, public.profiles cascade;
drop sequence if exists public.booking_seq, public.invoice_seq, public.customer_seq, public.employee_seq;
drop function if exists public.app_role(), public.has_role(text[]), public.my_department(),
  public.set_updated_at(), public.handle_new_user(), public.audit_row(),
  public.restrict_update_columns(), public.assign_role(text, text, text),
  public.get_available_rooms(date, date, int),
  public.submit_booking_request(uuid, date, date, int, text, text, text, text),
  public.lookup_booking(text, text), public.create_invoice_for_booking(uuid),
  public.next_booking_code(), public.next_invoice_code(), public.next_customer_code(),
  public.next_employee_code(), public.sync_booking_details(), public.sync_booking_status(),
  public.bd_fill_dates(), public.sd_fill_price(), public.cleaning_after(), public.set_completed_at(),
  public.recalc_invoice() cascade;

-- ---------------------------------------------------------------------
-- 1. SEQUENCES & HÀM SINH MÃ
-- ---------------------------------------------------------------------
create sequence public.booking_seq;
create sequence public.invoice_seq;
create sequence public.customer_seq;
create sequence public.employee_seq;

create function public.next_booking_code() returns text language sql as
$$ select 'HA-' || to_char(now(), 'YYMM') || '-' || lpad(nextval('public.booking_seq')::text, 4, '0') $$;
create function public.next_invoice_code() returns text language sql as
$$ select 'HD-' || to_char(now(), 'YYMM') || '-' || lpad(nextval('public.invoice_seq')::text, 4, '0') $$;
create function public.next_customer_code() returns text language sql as
$$ select 'KH' || lpad(nextval('public.customer_seq')::text, 5, '0') $$;
create function public.next_employee_code() returns text language sql as
$$ select 'NV' || lpad(nextval('public.employee_seq')::text, 3, '0') $$;

create function public.set_updated_at() returns trigger language plpgsql as
$$ begin new.updated_at = now(); return new; end $$;

-- ---------------------------------------------------------------------
-- 2. BẢNG
-- ---------------------------------------------------------------------
-- 2.1 profiles: liên kết auth.users, lưu role
create table public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  full_name  text not null default '',
  email      text,
  role       text not null default 'service'
             check (role in ('owner','receptionist','housekeeping','service','kitchen')),
  is_active  boolean not null default false,   -- tài khoản mới phải được Owner kích hoạt
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2.2 employees
create table public.employees (
  id         uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles(id) on delete set null,
  code       text not null unique default public.next_employee_code(),
  full_name  text not null,
  phone      text,
  email      text,
  position   text not null check (position in ('owner','receptionist','housekeeping','service','kitchen')),
  hire_date  date not null default current_date,
  status     text not null default 'active' check (status in ('active','inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2.3 room_types / rooms
create table public.room_types (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  description text,
  base_price  numeric(12,0) not null check (base_price >= 0),
  max_guests  int not null check (max_guests > 0),
  amenities   text[] not null default '{}',
  image_url   text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.rooms (
  id           uuid primary key default gen_random_uuid(),
  code         text not null unique,
  name         text not null,
  room_type_id uuid not null references public.room_types(id) on delete restrict,
  price        numeric(12,0) not null check (price >= 0),
  capacity     int not null check (capacity > 0),
  description  text,
  image_url    text,
  status       text not null default 'available'
               check (status in ('available','reserved','occupied','cleaning','maintenance')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index rooms_status_idx on public.rooms(status);
create index rooms_type_idx on public.rooms(room_type_id);

-- 2.4 customers
create table public.customers (
  id         uuid primary key default gen_random_uuid(),
  code       text not null unique default public.next_customer_code(),
  full_name  text not null check (length(trim(full_name)) >= 2),
  phone      text not null,
  email      text,
  address    text,
  id_number  text,            -- CCCD / Hộ chiếu
  notes      text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index customers_phone_idx on public.customers(phone);
create index customers_name_idx on public.customers(lower(full_name));

-- 2.5 bookings / booking_details
create table public.bookings (
  id              uuid primary key default gen_random_uuid(),
  code            text not null unique default public.next_booking_code(),
  customer_id     uuid not null references public.customers(id) on delete restrict,
  check_in        date not null,
  check_out       date not null,
  guests          int not null default 1 check (guests > 0),
  deposit         numeric(12,0) not null default 0 check (deposit >= 0),
  total_estimated numeric(12,0) not null default 0 check (total_estimated >= 0),
  status          text not null default 'pending'
                  check (status in ('pending','confirmed','checked_in','checked_out','cancelled')),
  source          text not null default 'counter' check (source in ('counter','online')),
  notes           text,
  created_by      uuid references public.profiles(id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  check (check_out > check_in)
);
create index bookings_dates_idx on public.bookings(check_in, check_out);
create index bookings_status_idx on public.bookings(status);
create index bookings_customer_idx on public.bookings(customer_id);
create index bookings_created_idx on public.bookings(created_at desc);

create table public.booking_details (
  id              uuid primary key default gen_random_uuid(),
  booking_id      uuid not null references public.bookings(id) on delete cascade,
  room_id         uuid not null references public.rooms(id) on delete restrict,
  price_per_night numeric(12,0) not null check (price_per_night >= 0),
  -- 3 cột dưới được trigger đồng bộ từ bookings, phục vụ chống trùng lịch
  check_in        date not null,
  check_out       date not null,
  is_active       boolean not null default true,
  created_at      timestamptz not null default now(),
  unique (booking_id, room_id),
  -- CHỐNG ĐẶT TRÙNG PHÒNG: cùng phòng không được có 2 khoảng ngày giao nhau
  constraint no_double_booking exclude using gist
    (room_id with =, daterange(check_in, check_out, '[)') with &&) where (is_active)
);
create index booking_details_booking_idx on public.booking_details(booking_id);
create index booking_details_room_idx on public.booking_details(room_id);

-- 2.6 services / service_requests / service_details
create table public.services (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  category    text not null check (category in ('food','drink','cleaning','luggage','supplies','other')),
  price       numeric(12,0) not null default 0 check (price >= 0),
  description text,
  image_url   text,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.service_requests (
  id           uuid primary key default gen_random_uuid(),
  booking_id   uuid references public.bookings(id) on delete set null,
  room_id      uuid references public.rooms(id) on delete set null,
  department   text not null check (department in ('kitchen','housekeeping','service')),
  request_type text not null check (request_type in ('food','drink','cleaning','luggage','supplies','other')),
  description  text,
  status       text not null default 'pending'
               check (status in ('pending','in_progress','completed','cancelled')),
  assigned_to  uuid references public.profiles(id) on delete set null,
  requested_at timestamptz not null default now(),
  completed_at timestamptz,
  created_by   uuid references public.profiles(id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index service_requests_dept_idx on public.service_requests(department, status);
create index service_requests_booking_idx on public.service_requests(booking_id);

create table public.service_details (
  id             uuid primary key default gen_random_uuid(),
  request_id     uuid not null references public.service_requests(id) on delete cascade,
  service_id     uuid not null references public.services(id) on delete restrict,
  quantity       int not null default 1 check (quantity > 0),
  unit_price     numeric(12,0) not null check (unit_price >= 0),  -- trigger tự lấy giá hiện hành nếu bỏ trống
  note           text,
  -- chờ chế biến / đang chế biến / hoàn thành / đã giao
  kitchen_status text not null default 'waiting'
                 check (kitchen_status in ('waiting','preparing','done','delivered')),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index service_details_request_idx on public.service_details(request_id);

-- 2.7 tasks / room_cleaning / incident_reports
create table public.tasks (
  id           uuid primary key default gen_random_uuid(),
  title        text not null check (length(trim(title)) >= 2),
  description  text,
  department   text check (department in ('housekeeping','service','kitchen','reception')),
  assigned_to  uuid references public.profiles(id) on delete set null,
  room_id      uuid references public.rooms(id) on delete set null,
  priority     text not null default 'medium' check (priority in ('low','medium','high')),
  status       text not null default 'pending'
               check (status in ('pending','in_progress','done','cancelled')),
  due_at       timestamptz,
  completed_at timestamptz,
  created_by   uuid references public.profiles(id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index tasks_assignee_idx on public.tasks(assigned_to, status);
create index tasks_status_idx on public.tasks(status);

create table public.room_cleaning (
  id           uuid primary key default gen_random_uuid(),
  room_id      uuid not null references public.rooms(id) on delete cascade,
  booking_id   uuid references public.bookings(id) on delete set null,
  assigned_to  uuid references public.profiles(id) on delete set null,
  -- chờ vệ sinh / đang vệ sinh / đã vệ sinh / chờ kiểm tra
  status       text not null default 'pending'
               check (status in ('pending','in_progress','cleaned','awaiting_inspection')),
  notes        text,
  assigned_at  timestamptz not null default now(),
  completed_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index room_cleaning_assignee_idx on public.room_cleaning(assigned_to, status);
create index room_cleaning_room_idx on public.room_cleaning(room_id);

create table public.incident_reports (
  id          uuid primary key default gen_random_uuid(),
  type        text not null check (type in ('equipment','supply','incident','ingredient','support')),
  room_id     uuid references public.rooms(id) on delete set null,
  title       text not null check (length(trim(title)) >= 2),
  description text,
  status      text not null default 'open' check (status in ('open','in_progress','resolved')),
  reported_by uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index incident_reports_status_idx on public.incident_reports(status);

-- 2.8 invoices / payments
create table public.invoices (
  id             uuid primary key default gen_random_uuid(),
  code           text not null unique default public.next_invoice_code(),
  booking_id     uuid not null unique references public.bookings(id) on delete restrict,
  customer_id    uuid not null references public.customers(id) on delete restrict,
  room_charge    numeric(12,0) not null default 0 check (room_charge >= 0),
  service_charge numeric(12,0) not null default 0 check (service_charge >= 0),
  discount       numeric(12,0) not null default 0 check (discount >= 0),
  total          numeric(12,0) generated always as (room_charge + service_charge - discount) stored,
  paid_amount    numeric(12,0) not null default 0 check (paid_amount >= 0),
  balance        numeric(12,0) generated always as (room_charge + service_charge - discount - paid_amount) stored,
  status         text not null default 'unpaid' check (status in ('unpaid','partial','paid','cancelled')),
  issued_at      timestamptz not null default now(),
  notes          text,
  created_by     uuid references public.profiles(id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check (discount <= room_charge + service_charge)
);
create index invoices_customer_idx on public.invoices(customer_id);
create index invoices_status_idx on public.invoices(status);

create table public.payments (
  id          uuid primary key default gen_random_uuid(),
  invoice_id  uuid not null references public.invoices(id) on delete restrict,
  amount      numeric(12,0) not null check (amount > 0),
  method      text not null default 'cash' check (method in ('cash','bank_transfer','card','other')),
  paid_at     timestamptz not null default now(),
  received_by uuid default auth.uid() references public.profiles(id) on delete set null,
  note        text,
  created_at  timestamptz not null default now()
);
create index payments_paid_at_idx on public.payments(paid_at desc);
create index payments_invoice_idx on public.payments(invoice_id);

-- 2.9 audit_logs / system_settings
create table public.audit_logs (
  id         uuid primary key default gen_random_uuid(),
  actor_id   uuid,
  action     text not null,
  table_name text not null,
  record_id  uuid,
  old_data   jsonb,
  new_data   jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_created_idx on public.audit_logs(created_at desc);
create index audit_logs_table_idx on public.audit_logs(table_name);

create table public.system_settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 3. HÀM PHÂN QUYỀN (dùng trong RLS)
-- ---------------------------------------------------------------------
-- Vai trò của người đang đăng nhập; NULL nếu chưa đăng nhập hoặc tài khoản bị khóa
create function public.app_role() returns text
language sql stable security definer set search_path = public as
$$ select role from public.profiles where id = auth.uid() and is_active $$;

create function public.has_role(variadic roles text[]) returns boolean
language sql stable security definer set search_path = public as
$$ select coalesce(public.app_role() = any(roles), false) $$;

-- Bộ phận tương ứng với vai trò nhân viên
create function public.my_department() returns text
language sql stable security definer set search_path = public as
$$ select case public.app_role()
     when 'housekeeping' then 'housekeeping' when 'service' then 'service'
     when 'kitchen' then 'kitchen' end $$;

-- ---------------------------------------------------------------------
-- 4. TRIGGER
-- ---------------------------------------------------------------------
-- 4.1 updated_at
do $$
declare t text;
begin
  foreach t in array array['profiles','employees','room_types','rooms','customers','bookings',
    'services','service_requests','service_details','tasks','room_cleaning','incident_reports','invoices']
  loop
    execute format('create trigger trg_%1$s_updated before update on public.%1$s
                    for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- 4.2 Tạo profile khi có user mới trong auth.users (mặc định quyền thấp nhất + chưa kích hoạt)
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as
$$
begin
  insert into public.profiles (id, email, full_name, role, is_active)
  values (new.id, new.email,
          coalesce(nullif(new.raw_user_meta_data->>'full_name', ''), new.email),
          'service', false)
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- 4.3 booking_details: lấy ngày + trạng thái từ bookings
create function public.bd_fill_dates() returns trigger
language plpgsql security definer set search_path = public as
$$
begin
  select b.check_in, b.check_out, b.status <> 'cancelled'
    into new.check_in, new.check_out, new.is_active
  from public.bookings b where b.id = new.booking_id;
  return new;
end $$;
create trigger trg_bd_fill before insert on public.booking_details
  for each row execute function public.bd_fill_dates();

-- 4.4 bookings đổi ngày/trạng thái -> đồng bộ chi tiết + cập nhật trạng thái phòng
create function public.sync_booking_status() returns trigger
language plpgsql security definer set search_path = public as
$$
begin
  update public.booking_details
     set check_in = new.check_in, check_out = new.check_out, is_active = (new.status <> 'cancelled')
   where booking_id = new.id;

  if new.status is distinct from old.status then
    if new.status = 'checked_in' then
      update public.rooms set status = 'occupied'
       where id in (select room_id from public.booking_details where booking_id = new.id);
    elsif new.status = 'checked_out' then
      update public.rooms set status = 'cleaning'
       where id in (select room_id from public.booking_details where booking_id = new.id);
      insert into public.room_cleaning (room_id, booking_id, status)
        select room_id, new.id, 'pending' from public.booking_details where booking_id = new.id;
    end if;
  end if;
  return new;
end $$;
create trigger trg_booking_sync after update of status, check_in, check_out on public.bookings
  for each row execute function public.sync_booking_status();

-- 4.5 service_details: tự lấy đơn giá hiện hành
create function public.sd_fill_price() returns trigger
language plpgsql security definer set search_path = public as
$$
begin
  if new.unit_price is null then
    select price into new.unit_price from public.services where id = new.service_id;
  end if;
  return new;
end $$;
create trigger trg_sd_price before insert on public.service_details
  for each row execute function public.sd_fill_price();

-- 4.6 completed_at tự động
create function public.set_completed_at() returns trigger language plpgsql as
$$
begin
  if new.status in ('done','completed','cleaned') and old.status is distinct from new.status then
    new.completed_at = now();
  elsif new.status not in ('done','completed','cleaned') then
    new.completed_at = null;
  end if;
  return new;
end $$;
create trigger trg_tasks_done before update on public.tasks
  for each row execute function public.set_completed_at();
create trigger trg_requests_done before update on public.service_requests
  for each row execute function public.set_completed_at();
create trigger trg_cleaning_done before update on public.room_cleaning
  for each row execute function public.set_completed_at();

-- 4.7 Vệ sinh xong -> phòng trở lại Available
create function public.cleaning_after() returns trigger
language plpgsql security definer set search_path = public as
$$
begin
  if new.status = 'cleaned' and old.status is distinct from 'cleaned' then
    update public.rooms set status = 'available' where id = new.room_id and status = 'cleaning';
  end if;
  return new;
end $$;
create trigger trg_cleaning_after after update on public.room_cleaning
  for each row execute function public.cleaning_after();

-- 4.8 Thanh toán -> cập nhật paid_amount & trạng thái hóa đơn
create function public.recalc_invoice() returns trigger
language plpgsql security definer set search_path = public as
$$
declare v_id uuid := coalesce(new.invoice_id, old.invoice_id);
        v_paid numeric; v_total numeric;
begin
  select coalesce(sum(amount), 0) into v_paid from public.payments where invoice_id = v_id;
  select total into v_total from public.invoices where id = v_id;
  if v_paid > v_total then
    raise exception 'Số tiền thanh toán vượt quá tổng hóa đơn.' using errcode = '23514';
  end if;
  update public.invoices
     set paid_amount = v_paid,
         status = case when status = 'cancelled' then status
                       when v_paid = 0 then 'unpaid'
                       when v_paid >= v_total then 'paid' else 'partial' end
   where id = v_id;
  return null;
end $$;
create trigger trg_payments_recalc after insert or update or delete on public.payments
  for each row execute function public.recalc_invoice();

-- 4.9 Nhật ký hoạt động
create function public.audit_row() returns trigger
language plpgsql security definer set search_path = public as
$$
begin
  if tg_op = 'DELETE' then
    insert into public.audit_logs (actor_id, action, table_name, record_id, old_data)
    values (auth.uid(), tg_op, tg_table_name, (to_jsonb(old)->>'id')::uuid, to_jsonb(old));
    return old;
  elsif tg_op = 'UPDATE' then
    insert into public.audit_logs (actor_id, action, table_name, record_id, old_data, new_data)
    values (auth.uid(), tg_op, tg_table_name, (to_jsonb(new)->>'id')::uuid, to_jsonb(old), to_jsonb(new));
    return new;
  else
    insert into public.audit_logs (actor_id, action, table_name, record_id, new_data)
    values (auth.uid(), tg_op, tg_table_name, (to_jsonb(new)->>'id')::uuid, to_jsonb(new));
    return new;
  end if;
end $$;
do $$
declare t text;
begin
  foreach t in array array['profiles','employees','room_types','rooms','customers','bookings',
    'services','tasks','invoices','payments']
  loop
    execute format('create trigger trg_%1$s_audit after insert or update or delete on public.%1$s
                    for each row execute function public.audit_row()', t);
  end loop;
end $$;

-- 4.10 Giới hạn cột nhân viên được sửa: chỉ cột được liệt kê (vai trò "privileged" sửa tự do)
--      Truyền qua trigger: argv[0] = vai trò sửa tự do (csv), argv[1] = cột nhân viên được sửa (csv)
create function public.restrict_update_columns() returns trigger
language plpgsql security definer set search_path = public as
$$
declare
  privileged text[] := string_to_array(tg_argv[0], ',');
  allowed    text[] := string_to_array(tg_argv[1], ',') || array['updated_at'];
  r text := public.app_role();
begin
  if auth.uid() is null or r = any(privileged) then return new; end if;   -- SQL Editor / Owner
  if (to_jsonb(new) - allowed) is distinct from (to_jsonb(old) - allowed) then
    raise exception 'Bạn chỉ được cập nhật: %', tg_argv[1] using errcode = '42501';
  end if;
  return new;
end $$;
create trigger trg_tasks_restrict before update on public.tasks
  for each row execute function public.restrict_update_columns('owner', 'status,completed_at');
create trigger trg_cleaning_restrict before update on public.room_cleaning
  for each row execute function public.restrict_update_columns('owner,receptionist', 'status,notes,completed_at');
create trigger trg_requests_restrict before update on public.service_requests
  for each row execute function public.restrict_update_columns('owner,receptionist', 'status,completed_at');
create trigger trg_sdetails_restrict before update on public.service_details
  for each row execute function public.restrict_update_columns('owner,receptionist', 'kitchen_status');

-- ---------------------------------------------------------------------
-- 5. ROW LEVEL SECURITY
-- ---------------------------------------------------------------------
alter table public.profiles         enable row level security;
alter table public.employees        enable row level security;
alter table public.room_types       enable row level security;
alter table public.rooms            enable row level security;
alter table public.customers        enable row level security;
alter table public.bookings         enable row level security;
alter table public.booking_details  enable row level security;
alter table public.services         enable row level security;
alter table public.service_requests enable row level security;
alter table public.service_details  enable row level security;
alter table public.tasks            enable row level security;
alter table public.room_cleaning    enable row level security;
alter table public.incident_reports enable row level security;
alter table public.invoices         enable row level security;
alter table public.payments         enable row level security;
alter table public.audit_logs       enable row level security;
alter table public.system_settings  enable row level security;

-- profiles: xem hồ sơ mình; Owner/Lễ tân xem danh bạ; CHỈ Owner sửa (nên không ai tự nâng quyền)
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.has_role('owner','receptionist'));
create policy profiles_update_owner on public.profiles for update to authenticated
  using (public.has_role('owner')) with check (public.has_role('owner'));

-- employees
create policy employees_owner on public.employees for all to authenticated
  using (public.has_role('owner')) with check (public.has_role('owner'));
create policy employees_self on public.employees for select to authenticated
  using (profile_id = auth.uid());

-- room_types, rooms: công khai đọc (Customer Portal), Owner ghi; Lễ tân đổi trạng thái phòng
create policy room_types_read on public.room_types for select to anon, authenticated using (true);
create policy room_types_owner on public.room_types for all to authenticated
  using (public.has_role('owner')) with check (public.has_role('owner'));
create policy rooms_read on public.rooms for select to anon, authenticated using (true);
create policy rooms_owner on public.rooms for all to authenticated
  using (public.has_role('owner')) with check (public.has_role('owner'));
create policy rooms_reception_update on public.rooms for update to authenticated
  using (public.has_role('receptionist')) with check (public.has_role('receptionist'));

-- customers, bookings, booking_details: Owner + Lễ tân (xóa: chỉ Owner)
create policy customers_rw on public.customers for select to authenticated
  using (public.has_role('owner','receptionist'));
create policy customers_ins on public.customers for insert to authenticated
  with check (public.has_role('owner','receptionist'));
create policy customers_upd on public.customers for update to authenticated
  using (public.has_role('owner','receptionist')) with check (public.has_role('owner','receptionist'));
create policy customers_del on public.customers for delete to authenticated
  using (public.has_role('owner'));

create policy bookings_sel on public.bookings for select to authenticated
  using (public.has_role('owner','receptionist'));
create policy bookings_ins on public.bookings for insert to authenticated
  with check (public.has_role('owner','receptionist'));
create policy bookings_upd on public.bookings for update to authenticated
  using (public.has_role('owner','receptionist')) with check (public.has_role('owner','receptionist'));
create policy bookings_del on public.bookings for delete to authenticated
  using (public.has_role('owner'));

create policy bdetails_sel on public.booking_details for select to authenticated
  using (public.has_role('owner','receptionist'));
create policy bdetails_ins on public.booking_details for insert to authenticated
  with check (public.has_role('owner','receptionist'));
create policy bdetails_upd on public.booking_details for update to authenticated
  using (public.has_role('owner','receptionist')) with check (public.has_role('owner','receptionist'));
create policy bdetails_del on public.booking_details for delete to authenticated
  using (public.has_role('owner','receptionist'));

-- services: dịch vụ đang hoạt động đọc công khai; Owner quản lý
create policy services_read on public.services for select to anon, authenticated using (is_active);
create policy services_owner on public.services for all to authenticated
  using (public.has_role('owner')) with check (public.has_role('owner'));

-- service_requests: Owner/Lễ tân toàn bộ; nhân viên thấy yêu cầu của bộ phận mình hoặc được giao
create policy requests_sel on public.service_requests for select to authenticated
  using (public.has_role('owner','receptionist')
         or department = public.my_department() or assigned_to = auth.uid());
create policy requests_ins on public.service_requests for insert to authenticated
  with check (public.has_role('owner','receptionist'));
create policy requests_upd on public.service_requests for update to authenticated
  using (public.has_role('owner','receptionist')
         or department = public.my_department() or assigned_to = auth.uid());
create policy requests_del on public.service_requests for delete to authenticated
  using (public.has_role('owner'));

create policy sdetails_sel on public.service_details for select to authenticated
  using (public.has_role('owner','receptionist')
         or exists (select 1 from public.service_requests r
                    where r.id = request_id and r.department = public.my_department()));
create policy sdetails_ins on public.service_details for insert to authenticated
  with check (public.has_role('owner','receptionist'));
create policy sdetails_upd on public.service_details for update to authenticated
  using (public.has_role('owner','receptionist')
         or (public.has_role('kitchen') and exists (select 1 from public.service_requests r
                    where r.id = request_id and r.department = 'kitchen')));
create policy sdetails_del on public.service_details for delete to authenticated
  using (public.has_role('owner'));

-- tasks: Owner toàn quyền; nhân viên chỉ thấy/cập nhật việc được giao (trigger giới hạn cột)
create policy tasks_owner on public.tasks for all to authenticated
  using (public.has_role('owner')) with check (public.has_role('owner'));
create policy tasks_staff_sel on public.tasks for select to authenticated
  using (assigned_to = auth.uid()
         or (assigned_to is null and department = public.my_department()));
create policy tasks_staff_upd on public.tasks for update to authenticated
  using (assigned_to = auth.uid()) with check (assigned_to = auth.uid());

-- room_cleaning
create policy cleaning_mgr on public.room_cleaning for all to authenticated
  using (public.has_role('owner','receptionist')) with check (public.has_role('owner','receptionist'));
create policy cleaning_hk_sel on public.room_cleaning for select to authenticated
  using (public.has_role('housekeeping') and assigned_to = auth.uid());
create policy cleaning_hk_upd on public.room_cleaning for update to authenticated
  using (public.has_role('housekeeping') and assigned_to = auth.uid())
  with check (public.has_role('housekeeping') and assigned_to = auth.uid());

-- incident_reports: mọi nhân viên đang hoạt động được báo cáo; xem báo cáo của mình; Owner/Lễ tân xử lý
create policy incidents_ins on public.incident_reports for insert to authenticated
  with check (public.app_role() is not null and reported_by = auth.uid());
create policy incidents_sel on public.incident_reports for select to authenticated
  using (reported_by = auth.uid() or public.has_role('owner','receptionist'));
create policy incidents_upd on public.incident_reports for update to authenticated
  using (public.has_role('owner','receptionist')) with check (public.has_role('owner','receptionist'));
create policy incidents_del on public.incident_reports for delete to authenticated
  using (public.has_role('owner'));

-- invoices, payments: Owner + Lễ tân (xóa: Owner)
create policy invoices_sel on public.invoices for select to authenticated
  using (public.has_role('owner','receptionist'));
create policy invoices_ins on public.invoices for insert to authenticated
  with check (public.has_role('owner','receptionist'));
create policy invoices_upd on public.invoices for update to authenticated
  using (public.has_role('owner','receptionist')) with check (public.has_role('owner','receptionist'));
create policy invoices_del on public.invoices for delete to authenticated
  using (public.has_role('owner'));

create policy payments_sel on public.payments for select to authenticated
  using (public.has_role('owner','receptionist'));
create policy payments_ins on public.payments for insert to authenticated
  with check (public.has_role('owner','receptionist'));
create policy payments_upd on public.payments for update to authenticated
  using (public.has_role('owner')) with check (public.has_role('owner'));
create policy payments_del on public.payments for delete to authenticated
  using (public.has_role('owner'));

-- audit_logs, system_settings: chỉ Owner đọc; audit chỉ ghi qua trigger
create policy audit_owner_sel on public.audit_logs for select to authenticated
  using (public.has_role('owner'));
create policy settings_owner on public.system_settings for all to authenticated
  using (public.has_role('owner')) with check (public.has_role('owner'));

-- ---------------------------------------------------------------------
-- 6. HÀM NGHIỆP VỤ (RPC)
-- ---------------------------------------------------------------------
-- 6.1 Customer Portal: danh sách phòng còn trống theo ngày
create function public.get_available_rooms(p_check_in date, p_check_out date, p_guests int default 1)
returns table (room_id uuid, room_code text, room_name text, type_name text, price numeric,
               capacity int, description text, image_url text, amenities text[])
language sql stable security definer set search_path = public as
$$
  select r.id, r.code, r.name, t.name, r.price, r.capacity,
         coalesce(r.description, t.description), coalesce(r.image_url, t.image_url), t.amenities
  from public.rooms r join public.room_types t on t.id = r.room_type_id
  where p_check_out > p_check_in
    and r.status <> 'maintenance'
    and r.capacity >= greatest(coalesce(p_guests, 1), 1)
    and not exists (
      select 1 from public.booking_details d
      where d.room_id = r.id and d.is_active
        and daterange(d.check_in, d.check_out, '[)') && daterange(p_check_in, p_check_out, '[)'))
  order by r.price, r.code
$$;

-- 6.2 Customer Portal: gửi yêu cầu đặt phòng (trạng thái Pending)
create function public.submit_booking_request(
  p_room_id uuid, p_check_in date, p_check_out date, p_guests int,
  p_full_name text, p_phone text, p_email text default null, p_notes text default null)
returns table (booking_code text, booking_status text)
language plpgsql security definer set search_path = public as
$$
declare
  v_room public.rooms%rowtype; v_customer uuid; v_booking uuid; v_code text;
begin
  if p_check_in is null or p_check_out is null or p_check_in < current_date or p_check_out <= p_check_in then
    raise exception 'Ngày nhận/trả phòng không hợp lệ.';
  end if;
  if length(trim(coalesce(p_full_name, ''))) < 2 then
    raise exception 'Vui lòng nhập họ tên.';
  end if;
  if coalesce(p_phone, '') !~ '^[0-9+ ().-]{8,15}$' then
    raise exception 'Số điện thoại không hợp lệ.';
  end if;
  select * into v_room from public.rooms where id = p_room_id and status <> 'maintenance';
  if not found then raise exception 'Phòng không tồn tại hoặc đang bảo trì.'; end if;
  if coalesce(p_guests, 0) < 1 or p_guests > v_room.capacity then
    raise exception 'Số khách vượt sức chứa của phòng (tối đa %).', v_room.capacity;
  end if;

  select id into v_customer from public.customers where phone = trim(p_phone) order by created_at limit 1;
  if v_customer is null then
    insert into public.customers (full_name, phone, email)
    values (trim(p_full_name), trim(p_phone), nullif(trim(coalesce(p_email, '')), ''))
    returning id into v_customer;
  end if;

  insert into public.bookings (customer_id, check_in, check_out, guests, total_estimated, status, source, notes)
  values (v_customer, p_check_in, p_check_out, p_guests, v_room.price * (p_check_out - p_check_in),
          'pending', 'online', nullif(trim(coalesce(p_notes, '')), ''))
  returning id, code into v_booking, v_code;

  insert into public.booking_details (booking_id, room_id, price_per_night)
  values (v_booking, p_room_id, v_room.price);

  return query select v_code, 'pending'::text;
exception when exclusion_violation then
  raise exception 'Phòng đã có người đặt trong khoảng thời gian này. Vui lòng chọn ngày khác.';
end $$;

-- 6.3 Customer Portal: tra cứu yêu cầu bằng mã đặt phòng + số điện thoại
create function public.lookup_booking(p_code text, p_phone text)
returns table (booking_code text, booking_status text, check_in date, check_out date, guests int,
               room_name text, total_estimated numeric, deposit numeric)
language sql stable security definer set search_path = public as
$$
  select b.code, b.status, b.check_in, b.check_out, b.guests,
         (select string_agg(r.name, ', ') from public.booking_details d
            join public.rooms r on r.id = d.room_id where d.booking_id = b.id),
         b.total_estimated, b.deposit
  from public.bookings b join public.customers c on c.id = b.customer_id
  where upper(b.code) = upper(trim(p_code)) and c.phone = trim(p_phone)
$$;

-- 6.4 Lễ tân/Owner: tạo hóa đơn từ đặt phòng (tiền phòng + dịch vụ đã dùng)
create function public.create_invoice_for_booking(p_booking uuid) returns uuid
language plpgsql security definer set search_path = public as
$$
declare v_inv uuid; v_cust uuid; v_room numeric; v_serv numeric;
begin
  if auth.uid() is not null and not public.has_role('owner','receptionist') then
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

-- 6.5 Gán vai trò cho tài khoản đã tạo trong Authentication (chỉ chạy được trong SQL Editor)
create function public.assign_role(p_email text, p_role text, p_full_name text default null)
returns text language plpgsql security definer set search_path = public as
$$
declare v_id uuid;
begin
  select id into v_id from auth.users where lower(email) = lower(p_email);
  if v_id is null then
    raise exception 'Chưa có user email %. Hãy tạo trong Authentication > Users trước.', p_email;
  end if;
  insert into public.profiles (id, email, full_name, role, is_active)
  values (v_id, p_email, coalesce(p_full_name, p_email), p_role, true)
  on conflict (id) do update
    set role = excluded.role, is_active = true,
        full_name = coalesce(p_full_name, public.profiles.full_name);
  insert into public.employees (profile_id, full_name, email, position)
  values (v_id, coalesce(p_full_name, p_email), p_email, p_role)
  on conflict (profile_id) do update set position = excluded.position;
  return 'OK: ' || p_email || ' -> ' || p_role;
end $$;
revoke all on function public.assign_role(text, text, text) from public, anon, authenticated;

grant execute on function public.get_available_rooms(date, date, int) to anon, authenticated;
grant execute on function public.submit_booking_request(uuid, date, date, int, text, text, text, text) to anon, authenticated;
grant execute on function public.lookup_booking(text, text) to anon, authenticated;
grant execute on function public.create_invoice_for_booking(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 7. DỮ LIỆU MẪU
-- ---------------------------------------------------------------------
insert into public.room_types (name, description, base_price, max_guests, amenities) values
 ('Standard', 'Phòng tiêu chuẩn nhìn ra sân vườn, nội thất gỗ mộc mạc.', 450000, 2,
   array['Điều hòa','Wifi','TV','Nước nóng']),
 ('Deluxe', 'Phòng rộng có ban công hướng phố cổ, giường gỗ chạm khắc.', 650000, 3,
   array['Điều hòa','Wifi','TV','Ban công','Minibar']),
 ('Family', 'Phòng gia đình hai giường, phù hợp nhóm bốn khách.', 950000, 4,
   array['Điều hòa','Wifi','TV','Hai giường','Bồn tắm']);

insert into public.rooms (code, name, room_type_id, price, capacity, description)
select v.code, v.name, t.id, t.base_price, t.max_guests, t.description
from (values
  ('101','Phòng 101 – Sân vườn','Standard'), ('102','Phòng 102 – Sân vườn','Standard'),
  ('103','Phòng 103 – Sân vườn','Standard'), ('104','Phòng 104 – Sân vườn','Standard'),
  ('105','Phòng 105 – Sân vườn','Standard'), ('106','Phòng 106 – Sân vườn','Standard'),
  ('201','Phòng 201 – Phố cổ','Deluxe'),     ('202','Phòng 202 – Phố cổ','Deluxe'),
  ('203','Phòng 203 – Phố cổ','Deluxe'),     ('204','Phòng 204 – Phố cổ','Deluxe'),
  ('301','Phòng 301 – Gia đình','Family'),   ('302','Phòng 302 – Gia đình','Family')
) as v(code, name, typ) join public.room_types t on t.name = v.typ;

insert into public.services (name, category, price, description) values
 ('Cao lầu Hội An',     'food',     55000, 'Món đặc sản với mì cao lầu, thịt xá xíu và rau sống.'),
 ('Cơm gà Hội An',      'food',     50000, 'Cơm gà xé phay, hành tây, rau răm.'),
 ('Mì Quảng',           'food',     50000, 'Mì Quảng tôm thịt, bánh tráng mè.'),
 ('Cà phê muối',        'drink',    35000, 'Cà phê pha muối kiểu Hội An.'),
 ('Nước suối',          'drink',    15000, 'Chai 500ml.'),
 ('Trà gừng mật ong',   'drink',    30000, 'Ấm trà nóng.'),
 ('Dọn phòng thêm',     'cleaning', 0,     'Dọn phòng ngoài giờ quy định.'),
 ('Hỗ trợ hành lý',     'luggage',  0,     'Mang hành lý lên phòng hoặc ra sảnh.'),
 ('Bổ sung khăn tắm',   'supplies', 0,     'Thêm khăn tắm, dép, vật dụng cá nhân.'),
 ('Thuê xe đạp',        'other',    50000, 'Thuê theo ngày, kèm khóa.');

insert into public.system_settings (key, value) values
 ('hotel', '{"name":"Hội An Family Hotel","phone":"0235 000 000","checkin_time":"14:00","checkout_time":"12:00"}'),
 ('tax', '{"vat_percent":0}');

-- Booking, hóa đơn, thanh toán, công việc mẫu để Dashboard có số liệu
do $$
declare
  names text[] := array['Nguyễn Minh Anh','Trần Quốc Bảo','Lê Thu Hà','Phạm Gia Huy',
                        'Sarah Johnson','Võ Thanh Tâm','Đặng Hoài Nam','Emma Laurent'];
  codes text[] := array['101','102','103','104','105','106'];
  cust uuid[] := '{}'; c uuid; i int; n int := 0; x record;
  v_room public.rooms%rowtype; v_b uuid; v_inv uuid; v_ci date; v_co date; v_nights int;
begin
  for i in 1..array_length(names, 1) loop
    insert into public.customers (full_name, phone, address)
    values (names[i], '09' || lpad((10000000 + i * 1111111)::text, 8, '0'), 'Hội An, Quảng Nam')
    returning id into c;
    cust := cust || c;
  end loop;

  -- 10 lượt đã trả phòng trong ~10 ngày qua (có hóa đơn và thanh toán đủ)
  for i in 0..9 loop
    n := n + 1;
    select * into v_room from public.rooms where code = codes[(i % 6) + 1];
    v_nights := 1 + (i % 3); v_co := current_date - i; v_ci := v_co - v_nights;
    insert into public.bookings (code, customer_id, check_in, check_out, guests, total_estimated, status)
    values ('HA-SEED-' || lpad(n::text, 3, '0'), cust[(i % 8) + 1], v_ci, v_co, 2,
            v_nights * v_room.price, 'checked_out') returning id into v_b;
    insert into public.booking_details (booking_id, room_id, price_per_night) values (v_b, v_room.id, v_room.price);
    insert into public.invoices (booking_id, customer_id, room_charge, service_charge)
    values (v_b, cust[(i % 8) + 1], v_nights * v_room.price, (i % 4) * 60000) returning id into v_inv;
    insert into public.payments (invoice_id, amount, method, paid_at)
    select id, total, case when i % 2 = 0 then 'cash' else 'bank_transfer' end,
           v_co::timestamp + interval '11 hours'
    from public.invoices where id = v_inv;
  end loop;

  -- Đặt phòng hiện tại và sắp tới
  for x in select * from (values
      ('201', 1, -1, 2, 2, 'checked_in', 'counter', 0),
      ('202', 5,  0, 3, 3, 'checked_in', 'counter', 0),
      ('203', 2,  0, 1, 2, 'confirmed',  'counter', 300000),
      ('301', 3,  3, 5, 4, 'confirmed',  'counter', 500000),
      ('302', 4,  7, 9, 3, 'pending',    'online',  0)
    ) as t(room, ci, d_in, d_out, guests, status, source, deposit)
  loop
    n := n + 1;
    select * into v_room from public.rooms where code = x.room;
    insert into public.bookings (code, customer_id, check_in, check_out, guests, deposit,
                                 total_estimated, status, source)
    values ('HA-SEED-' || lpad(n::text, 3, '0'), cust[x.ci], current_date + x.d_in, current_date + x.d_out,
            x.guests, x.deposit, (x.d_out - x.d_in) * v_room.price, x.status, x.source)
    returning id into v_b;
    insert into public.booking_details (booking_id, room_id, price_per_night) values (v_b, v_room.id, v_room.price);
  end loop;

  update public.rooms set status = 'occupied'    where code in ('201','202');
  update public.rooms set status = 'cleaning'    where code = '101';
  update public.rooms set status = 'maintenance' where code = '106';

  insert into public.room_cleaning (room_id, booking_id, status)
  select r.id, b.id, 'pending' from public.rooms r, public.bookings b
  where r.code = '101' and b.code = 'HA-SEED-001';

  -- Yêu cầu món ăn cho bếp
  insert into public.service_requests (booking_id, room_id, department, request_type, description)
  select b.id, d.room_id, 'kitchen', 'food', 'Phục vụ tại phòng'
  from public.bookings b join public.booking_details d on d.booking_id = b.id
  where b.code in ('HA-SEED-011','HA-SEED-012');
  insert into public.service_details (request_id, service_id, quantity, note)
  select q.id, s.id, 2, case when s.name = 'Mì Quảng' then 'Ít cay' else null end
  from public.service_requests q cross join public.services s
  where q.department = 'kitchen' and s.name in ('Cao lầu Hội An','Mì Quảng');

  insert into public.tasks (title, description, department, priority, status, due_at) values
   ('Dọn phòng 101 sau check-out', 'Thay ga, kiểm tra minibar.', 'housekeeping', 'high', 'pending', now() + interval '2 hours'),
   ('Bổ sung nước suối khu sảnh', null, 'service', 'medium', 'in_progress', now() + interval '4 hours'),
   ('Kiểm tra điều hòa phòng 302', 'Khách đặt tuần sau.', 'service', 'high', 'pending', now() + interval '1 day');
end $$;

notify pgrst, 'reload schema';
