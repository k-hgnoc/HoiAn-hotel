-- Chạy SAU khi đã tạo 5 user trong Supabase Dashboard > Authentication > Users > Add user
-- (nhập email + mật khẩu, tích "Auto Confirm User").
-- Đổi email bên dưới cho khớp với email bạn đã tạo.
select public.assign_role('owner@hoian.test',        'owner',        'Chủ khách sạn');
select public.assign_role('letan@hoian.test',        'receptionist', 'Lễ tân');
select public.assign_role('vesinh@hoian.test',       'housekeeping', 'Nhân viên vệ sinh');
select public.assign_role('phucvu@hoian.test',       'service',      'Nhân viên phục vụ');
select public.assign_role('bep@hoian.test',          'kitchen',      'Nhân viên bếp');

