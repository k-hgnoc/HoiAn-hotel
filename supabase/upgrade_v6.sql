-- Chạy 1 lần trong SQL Editor, SAU upgrade_v5.sql
alter table employees add column if not exists cccd text, add column if not exists dob date,
  add column if not exists gender text check (gender in ('Nam','Nữ')), add column if not exists address text,
  add column if not exists emergency_contact text, add column if not exists avatar text[] not null default '{}',
  add column if not exists work_status text not null default 'offline' check (work_status in ('online','break','busy','offline'));

create table work_schedules (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees(id) on delete cascade,
  work_date date not null,
  shift text not null check (shift in ('morning','afternoon','night','off')),
  note text,
  unique (employee_id, work_date));
alter table work_schedules enable row level security;
create policy sch_owner on work_schedules for all to authenticated using (has_role('owner')) with check (has_role('owner'));
create policy sch_self on work_schedules for select to authenticated
  using (exists (select 1 from employees e where e.id = employee_id and e.profile_id = auth.uid()));

-- Nhân viên tự sửa hồ sơ (CCCD, vị trí... chỉ Chủ sửa)
create or replace function update_my_profile(p_full_name text, p_phone text, p_address text, p_avatar text[])
returns void language sql security definer set search_path = public as $$
  update profiles set full_name = p_full_name, phone = p_phone, address = p_address, avatar = coalesce(p_avatar,'{}') where id = auth.uid() and is_active;
  update employees set full_name = p_full_name, phone = p_phone, address = p_address, avatar = coalesce(p_avatar,'{}') where profile_id = auth.uid() and is_staff();
$$;
create function set_work_status(p_status text) returns void language sql security definer set search_path = public as
$$ update employees set work_status = p_status where profile_id = auth.uid() and is_staff() $$;

-- Bếp
alter table services add column if not exists stock int check (stock >= 0);  -- null = không giới hạn
alter table service_details add column if not exists done_qty int not null default 0 check (done_qty >= 0),
  add column if not exists accepted_by uuid references profiles(id) on delete set null,
  add column if not exists accepted_at timestamptz, add column if not exists reject_reason text;
alter table service_details drop constraint service_details_kitchen_status_check;
alter table service_details add constraint service_details_kitchen_status_check
  check (kitchen_status in ('waiting','accepted','preparing','done','delivered','rejected'));
drop trigger trg_sdetails_restrict on service_details;
create trigger trg_sdetails_restrict before update on service_details for each row
  execute function restrict_update_columns('owner,receptionist', 'kitchen_status,done_qty,accepted_by,accepted_at,reject_reason');

create function set_stock(p_service uuid, p_stock int) returns void language plpgsql security definer set search_path = public as $$
begin
  if not has_role('owner','kitchen') then raise exception 'Không có quyền.'; end if;
  update services set stock = p_stock where id = p_service and category in ('food','drink');
end $$;
create function use_stock() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update services set stock = stock - new.quantity where id = new.service_id and stock is not null and stock >= new.quantity;
  if not found and exists (select 1 from services where id = new.service_id and stock is not null) then
    raise exception 'Món đã hết hoặc không đủ số lượng.';
  end if;
  return new;
end $$;
create trigger trg_use_stock before insert on service_details for each row execute function use_stock();

-- Món bếp từ chối thì không tính tiền
create function zero_rejected() returns trigger language plpgsql as $$
begin if new.kitchen_status = 'rejected' then new.unit_price := 0; end if; return new; end $$;
create trigger trg_zz_rejected before update on service_details for each row execute function zero_rejected();
notify pgrst, 'reload schema';
