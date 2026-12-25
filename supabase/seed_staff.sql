-- DỮ LIỆU THỬ NGHIỆM (CCCD, SĐT đều là giả). Chạy SAU upgrade_v6.sql. Mật khẩu tài khoản mới: Hoian@123
do $$
declare r record; v uuid; n int := 0; e record; d int; t text;
begin
  for r in select * from (values
    ('owner','owner','Nguyễn Văn Phúc','Nam'),
    ('letan','receptionist','Trần Thị Mai','Nữ'), ('letan2','receptionist','Lê Hoàng Nam','Nam'), ('letan3','receptionist','Phạm Thu Trang','Nữ'),
    ('bep','kitchen','Võ Văn Hùng','Nam'), ('bep2','kitchen','Đặng Thị Lan','Nữ'),
    ('phucvu','service','Huỳnh Minh Khoa','Nam'), ('phucvu2','service','Ngô Thị Hạnh','Nữ'), ('phucvu3','service','Bùi Quốc Đạt','Nam'), ('phucvu4','service','Đỗ Ngọc Ánh','Nữ'),
    ('vesinh','housekeeping','Nguyễn Thị Hoa','Nữ'), ('vesinh2','housekeeping','Trương Thị Cúc','Nữ'), ('vesinh3','housekeeping','Phan Văn Bình','Nam'),
    ('vesinh4','housekeeping','Lý Thị Sen','Nữ'), ('vesinh5','housekeeping','Hồ Thị Đào','Nữ'), ('vesinh6','housekeeping','Mai Văn Tài','Nam')
  ) x(u, role, name, gender) loop
    n := n + 1;
    select id into v from auth.users where email = r.u || '@hoian.test';
    if v is null then
      v := gen_random_uuid();
      insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
        created_at, updated_at, confirmation_token, recovery_token, email_change, email_change_token_new)
      values ('00000000-0000-0000-0000-000000000000', v, 'authenticated', 'authenticated', r.u || '@hoian.test',
        extensions.crypt('Hoian@123', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}',
        jsonb_build_object('full_name', r.name), now(), now(), '', '', '', '');
      insert into auth.identities (id, user_id, provider_id, provider, identity_data, created_at, updated_at, last_sign_in_at)
      values (gen_random_uuid(), v, v::text, 'email', jsonb_build_object('sub', v::text, 'email', r.u || '@hoian.test'), now(), now(), now());
    end if;
    update profiles set full_name = r.name, role = r.role, is_active = true, phone = '0905' || lpad((n*13579)::text, 6, '0'),
      address = (array['Cẩm Phô','Minh An','Sơn Phong','Cẩm Châu'])[n%4+1] || ', Hội An' where id = v;
    insert into employees (profile_id, full_name, email, position) values (v, r.name, r.u || '@hoian.test', r.role)
      on conflict (profile_id) do update set full_name = excluded.full_name, position = excluded.position;
    update employees set gender = r.gender, cccd = '049' || lpad((n*7654321)::text, 9, '0'),
      dob = date '1985-01-01' + n*397, phone = '0905' || lpad((n*13579)::text, 6, '0'),
      address = (12+n) || ' ' || (array['Trần Phú','Lê Lợi','Nguyễn Thái Học','Hai Bà Trưng'])[n%4+1] || ', Hội An',
      emergency_contact = 'Người thân – 0935' || lpad((n*24680)::text, 6, '0'),
      hire_date = date '2022-03-01' + n*45, work_status = 'online' where profile_id = v;
  end loop;

  -- Lịch 4 tuần: từ thứ Hai tuần trước
  for e in select id, row_number() over (order by code) as i from employees loop
    for d in 0..27 loop
      insert into work_schedules (employee_id, work_date, shift)
      values (e.id, date_trunc('week', current_date)::date - 7 + d,
        case when (d + e.i) % 7 = 0 then 'off' else (array['morning','afternoon','night'])[(e.i + d/7) % 3 + 1] end)
      on conflict do nothing;
    end loop;
  end loop;

  if exists (select 1 from tasks where description = 'Dữ liệu mẫu v6') then return; end if;

  -- Công việc: mỗi nhân viên phục vụ / vệ sinh / lễ tân 6 việc
  for e in select profile_id, position, row_number() over (order by code) as i from employees where position in ('service','housekeeping','receptionist') loop
    for d in 1..6 loop
      t := case e.position
        when 'service' then (array['Phục vụ bữa sáng','Giao món lên phòng','Chuyển hành lý cho khách','Sắp xếp bàn ăn sân vườn','Bổ sung nước suối','Giao xe đạp cho khách'])[d]
        when 'housekeeping' then (array['Thay ga gối','Lau dọn hành lang','Vệ sinh phòng tắm','Bổ sung khăn và đồ dùng','Giặt ủi khăn tắm','Tổng vệ sinh sảnh'])[d]
        else (array['Đón khách nhận phòng','Gọi xác nhận đặt phòng','Đối soát tiền mặt cuối ca','Cập nhật sổ bàn giao','Đặt tour cho khách','Kiểm tra phòng sắp đến'])[d] end;
      insert into tasks (title, description, department, assigned_to, room_id, priority, status, due_at)
      values (t, 'Dữ liệu mẫu v6', case e.position when 'receptionist' then 'reception' else e.position end, e.profile_id,
        (select id from rooms order by code offset (e.i + d) % 12 limit 1),
        (array['low','medium','high'])[(d+e.i)%3+1], (array['pending','pending','in_progress','done','done','pending'])[d], now() + (d || ' hours')::interval);
    end loop;
  end loop;

  -- Phiếu vệ sinh phòng cho từng nhân viên vệ sinh
  for e in select profile_id, row_number() over (order by code) as i from employees where position = 'housekeeping' loop
    for d in 1..4 loop
      insert into room_cleaning (room_id, assigned_to, status, notes)
      values ((select id from rooms order by code offset (e.i*4 + d) % 12 limit 1), e.profile_id,
        (array['pending','in_progress','cleaned','awaiting_inspection'])[d],
        (array['Khách vừa trả phòng','Thay toàn bộ ga gối','Đã bổ sung đồ dùng','Chờ lễ tân kiểm tra'])[d]);
    end loop;
  end loop;

  -- Yêu cầu phục vụ + đơn bếp
  for d in 1..16 loop
    insert into service_requests (room_id, department, request_type, description)
    values ((select id from rooms order by code offset d % 12 limit 1),
      case when d <= 8 then 'kitchen' else 'service' end, case when d <= 8 then 'food' else 'supplies' end,
      case when d <= 8 then 'Giao tại phòng' else (array['Thêm khăn tắm','Mang hành lý xuống sảnh','Xin thêm nước suối','Thuê 2 xe đạp'])[d%4+1] end)
    returning id into v;
    if d <= 8 then
      insert into service_details (request_id, service_id, quantity, note, kitchen_status, done_qty)
      select v, s.id, d%3+1, (array['Ít cay','Không hành','Giao sau 30 phút',null])[d%4+1],
        (array['waiting','waiting','accepted','preparing','done','delivered','waiting','preparing'])[d],
        case when d in (5,6) then d%3+1 else 0 end
      from services s where s.category in ('food','drink') order by s.name offset d % 6 limit 1;
    end if;
  end loop;
  update services set stock = 30 where category in ('food','drink');
end $$;
