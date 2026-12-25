-- =====================================================================
-- GIAI ĐOẠN 3 — DỮ LIỆU THỬ (chạy trong Supabase SQL Editor, chạy lại nhiều lần được)
-- Không xóa dữ liệu. Mỗi lần chạy:
--   (1) tạo thêm 1 yêu cầu đặt phòng ONLINE trạng thái Pending để thử Xác nhận/Từ chối
--   (2) giao các phiếu vệ sinh chưa có người nhận cho vesinh@hoian.test;
--       nếu vesinh chưa có việc nào thì tạo 1 phiếu thử trên một phòng đang Trống
-- =====================================================================

-- (1) Yêu cầu đặt phòng online Pending (ngày mai -> 2 đêm)
do $$
declare v_room uuid;
begin
  select r.id into v_room
    from public.rooms r
   where r.status = 'available'
     and not exists (
       select 1 from public.booking_details d
        where d.room_id = r.id and d.is_active
          and daterange(d.check_in, d.check_out, '[)') && daterange(current_date + 1, current_date + 3, '[)'))
   order by r.code
   limit 1;

  if v_room is null then
    raise notice 'Không còn phòng trống cho ngày mai - bỏ qua bước tạo yêu cầu đặt phòng.';
    return;
  end if;

  perform 1 from public.submit_booking_request(
    v_room, current_date + 1, current_date + 3, 1,
    'Khách Thử ' || to_char(now(), 'HH24MI'), '0900000001', null, 'Dữ liệu thử Giai đoạn 3');
end $$;

-- (2) Giao việc vệ sinh cho nhân viên vệ sinh
do $$
declare v_hk uuid; v_room uuid; v_active int;
begin
  select id into v_hk from public.profiles where lower(email) = 'vesinh@hoian.test';
  if v_hk is null then
    raise notice 'Không tìm thấy profile vesinh@hoian.test - kiểm tra lại seed_accounts.sql.';
    return;
  end if;

  update public.room_cleaning
     set assigned_to = v_hk
   where assigned_to is null and status in ('pending', 'in_progress');

  select count(*) into v_active from public.room_cleaning
   where assigned_to = v_hk and status in ('pending', 'in_progress', 'awaiting_inspection');

  if v_active = 0 then
    select id into v_room from public.rooms where status = 'available' order by code limit 1;
    if v_room is null then
      raise notice 'Không có phòng Trống để tạo phiếu vệ sinh thử.';
      return;
    end if;
    update public.rooms set status = 'cleaning' where id = v_room;
    insert into public.room_cleaning (room_id, assigned_to, status, notes)
    values (v_room, v_hk, 'pending', 'Phiếu thử Giai đoạn 3');
  end if;
end $$;
