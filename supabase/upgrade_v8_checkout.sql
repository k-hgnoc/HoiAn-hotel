-- Chạy 1 lần trong SQL Editor, SAU upgrade_v7_security.sql
create table public.checkout_requests (
  id         uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  note       text,
  status     text not null default 'pending' check (status in ('pending','completed','cancelled')),
  created_at timestamptz not null default now(),
  handled_at timestamptz,
  handled_by uuid references public.profiles(id) on delete set null
);
-- Mỗi đặt phòng chỉ có 1 yêu cầu đang chờ
create unique index checkout_one_pending on public.checkout_requests(booking_id) where status = 'pending';
-- Không cho truy cập trực tiếp: mọi thao tác đi qua các hàm bên dưới
alter table public.checkout_requests enable row level security;

-- Chi tiết hóa đơn của một đặt phòng (hàm nội bộ)
create function public.checkout_bill(p_booking uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  with rm as (
    select r.code, r.name, d.price_per_night price, (d.check_out - d.check_in) nights
      from booking_details d join rooms r on r.id = d.room_id where d.booking_id = p_booking),
  sv as (
    select s.name, d.quantity qty, d.unit_price price, q.status, q.requested_at at
      from service_requests q join service_details d on d.request_id = q.id join services s on s.id = d.service_id
     where q.booking_id = p_booking and q.status <> 'cancelled'),
  t as (
    select coalesce((select sum(price * nights) from rm), 0) room,
           coalesce((select sum(price * qty) from sv), 0) serv)
  select jsonb_build_object(
    'booking_id', b.id, 'code', b.code, 'booking_status', b.status, 'guest', c.full_name, 'phone', c.phone,
    'check_in', b.check_in, 'check_out', b.check_out, 'guests', b.guests, 'invoice_code', i.code,
    'rooms', (select coalesce(jsonb_agg(to_jsonb(rm)), '[]') from rm),
    'services', (select coalesce(jsonb_agg(to_jsonb(sv) order by sv.at), '[]') from sv),
    'room_charge', coalesce(i.room_charge, t.room), 'service_charge', coalesce(i.service_charge, t.serv),
    'discount', coalesce(i.discount, 0),
    'total', coalesce(i.total, t.room + t.serv),
    'paid', coalesce(i.paid_amount, least(b.deposit, t.room + t.serv)),
    'balance', coalesce(i.balance, t.room + t.serv - least(b.deposit, t.room + t.serv)))
  from bookings b join customers c on c.id = b.customer_id
  left join invoices i on i.booking_id = b.id cross join t
  where b.id = p_booking
$$;

create function public.request_checkout(p_booking uuid, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from bookings where id = p_booking and status = 'checked_in'
                   and customer_id = (my_customer()).id) then
    raise exception 'Chỉ yêu cầu trả phòng được khi đang ở.'; end if;
  insert into checkout_requests (booking_id, note) values (p_booking, left(nullif(trim(p_note), ''), 500))
  on conflict (booking_id) where status = 'pending' do nothing;
end $$;

-- Khách: kỳ đang ở (xem trước hóa đơn) + lịch sử yêu cầu
create function public.my_checkouts() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'current', (select checkout_bill(b.id) from bookings b
                 where b.customer_id = (my_customer()).id and b.status = 'checked_in'
                 order by b.check_in limit 1),
    'requests', (select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'status', q.status, 'note', q.note,
                    'created_at', q.created_at, 'handled_at', q.handled_at, 'bill', checkout_bill(q.booking_id))
                    order by q.created_at desc), '[]')
                  from checkout_requests q join bookings b on b.id = q.booking_id
                 where b.customer_id = (my_customer()).id))
$$;

-- Lễ tân / chủ: mọi yêu cầu đang chờ + 50 yêu cầu đã xử lý gần nhất
create function public.checkout_list() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not coalesce(has_role('owner','receptionist'), false) then
    raise exception 'Bạn không có quyền xem yêu cầu trả phòng.' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'status', q.status, 'note', q.note,
      'created_at', q.created_at, 'handled_at', q.handled_at,
      'handler', (select full_name from profiles where id = q.handled_by),
      'bill', checkout_bill(q.booking_id)) order by q.created_at desc), '[]')
    from (select * from checkout_requests where status = 'pending'
          union all
          (select * from checkout_requests where status <> 'pending' order by handled_at desc limit 50)) q);
end $$;

-- Lễ tân / chủ xác nhận: trả phòng, lập hóa đơn, ghi nhận thu tiền (p_method null = thu sau)
create function public.complete_checkout(p_id uuid, p_method text default null) returns void
language plpgsql security definer set search_path = public as $$
declare q checkout_requests; v_inv uuid; v_bal numeric; v_bill jsonb;
begin
  if not coalesce(has_role('owner','receptionist'), false) then
    raise exception 'Bạn không có quyền xử lý trả phòng.' using errcode = '42501'; end if;
  select * into q from checkout_requests where id = p_id and status = 'pending' for update;
  if q.id is null then raise exception 'Yêu cầu này đã được xử lý.'; end if;

  update bookings set status = 'checked_out' where id = q.booking_id and status = 'checked_in';
  v_inv := create_invoice_for_booking(q.booking_id);

  -- Hóa đơn lập trước đó có thể thiếu món gọi thêm: tính lại
  v_bill := checkout_bill(q.booking_id);
  update invoices set
    room_charge = (select coalesce(sum(price_per_night * (check_out - check_in)), 0) from booking_details where booking_id = q.booking_id),
    service_charge = (select coalesce(sum((x->>'price')::numeric * (x->>'qty')::int), 0) from jsonb_array_elements(v_bill->'services') x)
   where id = v_inv and status in ('unpaid','partial');

  select balance into v_bal from invoices where id = v_inv;
  if p_method is not null and v_bal > 0 then
    insert into payments (invoice_id, amount, method, note) values (v_inv, v_bal, p_method, 'Thanh toán khi trả phòng');
  end if;
  update checkout_requests set status = 'completed', handled_at = now(), handled_by = auth.uid() where id = p_id;
end $$;

-- Khách tự hủy, hoặc lễ tân / chủ từ chối
create function public.cancel_checkout(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update checkout_requests q set status = 'cancelled', handled_at = now(), handled_by = auth.uid()
   where q.id = p_id and q.status = 'pending'
     and (coalesce(has_role('owner','receptionist'), false)
          or exists (select 1 from bookings b where b.id = q.booking_id and b.customer_id = (my_customer()).id));
  if not found then raise exception 'Không hủy được yêu cầu này.'; end if;
end $$;

-- Nếu trả phòng từ trang Đặt phòng thì yêu cầu đang chờ cũng được đóng
create function public.close_checkout() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status in ('checked_out','cancelled') and new.status is distinct from old.status then
    update checkout_requests set handled_at = now(), handled_by = auth.uid(),
      status = case when new.status = 'checked_out' then 'completed' else 'cancelled' end
     where booking_id = new.id and status = 'pending';
  end if;
  return new;
end $$;
create trigger trg_close_checkout after update of status on public.bookings
  for each row execute function public.close_checkout();

revoke all on function public.checkout_bill(uuid) from public, anon, authenticated;
revoke all on function public.request_checkout(uuid, text), public.my_checkouts(), public.checkout_list(),
  public.complete_checkout(uuid, text), public.cancel_checkout(uuid) from public, anon;
grant execute on function public.request_checkout(uuid, text), public.my_checkouts(), public.checkout_list(),
  public.complete_checkout(uuid, text), public.cancel_checkout(uuid) to authenticated;

-- Chuyển các yêu cầu "Xin trả phòng" cũ sang mục mới
insert into public.checkout_requests (booking_id, created_at)
select distinct on (q.booking_id) q.booking_id, q.requested_at from public.service_requests q
  join public.bookings b on b.id = q.booking_id and b.status = 'checked_in'
 where q.description like 'Xin trả phòng%' and q.status in ('pending','in_progress')
 order by q.booking_id, q.requested_at;
update public.service_requests set status = 'cancelled'
 where description like 'Xin trả phòng%' and status in ('pending','in_progress');
