-- Chạy 1 lần, SAU upgrade_v3.sql
update storage.buckets set public = true where id = 'photos';
-- Muốn đặt phòng phải có tài khoản
revoke execute on function submit_booking_request(uuid, date, date, int, text, text, text, text) from public, anon;
-- Khi lập hóa đơn, tự trừ tiền cọc đã nhận
create function apply_deposit() returns trigger language plpgsql security definer set search_path = public as $$
declare v numeric;
begin
  select least(deposit, new.total) into v from bookings where id = new.booking_id;
  if v > 0 then insert into payments (invoice_id, amount, method, note) values (new.id, v, 'bank_transfer', 'Tiền cọc'); end if;
  return null;
end $$;
create trigger trg_deposit after insert on invoices for each row execute function apply_deposit();
create function my_payments() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('code', i.code, 'booking', b.code, 'total', i.total, 'paid', i.paid_amount,
    'balance', i.balance, 'status', i.status,
    'payments', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'amount', p.amount, 'at', p.paid_at) order by p.paid_at), '[]')
                 from payments p where p.invoice_id = i.id)) order by i.issued_at desc), '[]')
  from invoices i join bookings b on b.id = i.booking_id where i.customer_id = (my_customer()).id
$$;
