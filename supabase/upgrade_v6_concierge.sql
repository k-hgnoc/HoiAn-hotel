-- Chạy 1 lần trong SQL Editor, SAU upgrade_v5.sql
-- Dữ liệu cho AI Concierge: quán ăn, món đặc sản, điểm tham quan, hoạt động ở Hội An.
-- Khách (anon) chỉ ĐỌC được dòng đang bật; chỉ Owner thêm/sửa/xóa (quản lý ở Admin > Trang chung > Địa điểm Hội An).

create table if not exists local_places (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('restaurant','cafe','specialty','attraction','activity')),
  name text not null,
  description text,
  address text,
  price_range text,            -- vd: "40.000 - 70.000đ/người" (chỉ điền khi chắc chắn)
  distance_from_hotel text,    -- vd: "khoảng 600m, đi bộ 8 phút" (chỉ điền khi đã kiểm tra)
  opening_hours text,          -- vd: "06:00 - 21:00" (chỉ điền khi đã kiểm tra)
  tags text[] not null default '{}',   -- vd: {gia_dinh, chay, re, sang_som, ban_dem}
  recommendation_reason text,
  images text[] not null default '{}',
  is_verified boolean not null default false,  -- true = chủ khách sạn đã kiểm tra thông tin
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_local_places_updated before update on local_places for each row execute function set_updated_at();
create trigger trg_local_places_audit after insert or update or delete on local_places for each row execute function audit_row();

alter table local_places enable row level security;
create policy local_places_read on local_places for select to anon, authenticated using (is_active);
create policy local_places_owner on local_places for all to authenticated
  using (has_role('owner')) with check (has_role('owner'));

-- Dữ liệu khởi tạo: CHỈ tên + mô tả chung, không giờ mở cửa/giá/khoảng cách/địa chỉ quán.
-- Quán ăn cụ thể: chủ khách sạn tự nhập trong trang quản trị để đảm bảo chính xác.
insert into local_places (category, name, description, tags, sort_order) values
 ('attraction','Phố cổ Hội An','Khu phố cổ được UNESCO công nhận là Di sản Văn hóa Thế giới, với nhà cổ, hội quán và đường đi bộ ven sông Hoài.','{van_hoa,chup_anh,di_bo,gia_dinh}',1),
 ('attraction','Chùa Cầu (Cầu Nhật Bản)','Biểu tượng của Hội An, cây cầu có mái che bắc qua một nhánh nhỏ của sông Hoài.','{van_hoa,chup_anh,di_bo}',2),
 ('attraction','Chợ đêm Hội An','Khu chợ đêm bán đồ lưu niệm, đèn lồng và đồ ăn vặt; thường nhộn nhịp vào buổi tối.','{mua_sam,ban_dem,gia_dinh}',3),
 ('attraction','Biển An Bàng','Bãi biển gần trung tâm, phù hợp tắm biển, ngắm hoàng hôn và ăn hải sản.','{bien,gia_dinh,thu_gian}',4),
 ('attraction','Làng rau Trà Quế','Làng trồng rau hữu cơ ngoại ô, có thể trải nghiệm làm nông và học nấu món địa phương.','{trai_nghiem,gia_dinh,van_hoa}',5),
 ('attraction','Rừng dừa Cẩm Thanh','Rừng dừa nước với trải nghiệm đi thuyền thúng.','{trai_nghiem,gia_dinh}',6),
 ('specialty','Cao lầu','Món mì đặc trưng của Hội An: sợi mì dày dai, thịt xíu, rau sống và ít nước dùng.','{dac_san}',10),
 ('specialty','Cơm gà Hội An','Cơm nấu với nước luộc gà, ăn kèm gà xé, rau răm và hành tây muối.','{dac_san}',11),
 ('specialty','Bánh mì','Bánh mì kiểu Hội An với nhiều loại nhân và nước sốt riêng.','{dac_san,re}',12),
 ('specialty','Mì Quảng','Món mì nước ít, ăn kèm thịt, tôm hoặc gà, đậu phộng và bánh tráng.','{dac_san}',13),
 ('specialty','Bánh bao bánh vạc (white rose)','Loại bánh hấp nhân tôm, vỏ trong, là món ăn nhẹ nổi tiếng của Hội An.','{dac_san,an_nhe}',14);
