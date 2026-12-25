-- Chạy SAU upgrade_v6_concierge.sql. DỮ LIỆU MẪU CHO ĐỒ ÁN (có thể chạy lại nhiều lần).
-- Chính sách khách sạn: suy ra từ schema.sql / README (đặt phòng -> chờ xác nhận -> cọc VietQR; dịch vụ trong bảng services).
-- Các mục không có trong hệ thống (bữa sáng, giặt ủi, đưa đón) là NỘI DUNG MẪU, hãy sửa lại cho đúng thực tế ở Admin > Trang chung.
-- Quán ăn: tên quán nổi tiếng ở Hội An, địa chỉ/giá chỉ để THAM KHẢO (is_verified = false), chưa có giờ mở cửa.

insert into site_content (key, value) values ('general', jsonb_build_object(
  'ai_booking_policy', 'Khách đặt phòng trên website (cần có tài khoản) hoặc tại quầy. Đơn đặt online ở trạng thái "Chờ xác nhận"; lễ tân xác nhận hoặc từ chối kèm lý do. Sau khi được xác nhận, khách đặt cọc bằng chuyển khoản (quét mã QR VietQR trong mục Thanh toán), khoản cọc được trừ vào hóa đơn khi trả phòng.',
  'ai_cancellation_policy', 'Khách có thể tự hủy trên website khi đơn còn ở trạng thái "Chờ xác nhận". Với đơn đã được xác nhận, vui lòng liên hệ lễ tân để được hỗ trợ hủy phòng.',
  'ai_facilities', 'Phòng có điều hòa, wifi, TV, nước nóng. Phòng Deluxe có ban công hướng phố cổ và minibar; phòng Family có hai giường và bồn tắm. Khách sạn có hỗ trợ hành lý, dọn phòng thêm ngoài giờ, bổ sung khăn tắm và vật dụng cá nhân (miễn phí), thuê xe đạp theo ngày (50.000đ), đặt món ăn và đồ uống tại phòng (cao lầu, cơm gà, mì Quảng, cà phê muối, trà gừng mật ong...).',
  'ai_breakfast', '[Mẫu] Bữa sáng phục vụ từ 07:00 đến 09:30, thực đơn gồm các món Hội An như cao lầu, mì Quảng, cơm gà và cà phê. Khách có thể gọi món trực tiếp trong mục Dịch vụ của tài khoản.',
  'ai_laundry', '[Mẫu] Có dịch vụ giặt ủi theo kg, nhận đồ buổi sáng và trả trong ngày. Vui lòng liên hệ lễ tân để biết giá cụ thể.',
  'ai_transport', '[Mẫu] Khách sạn hỗ trợ thuê xe đạp (50.000đ/ngày) và có thể giúp liên hệ taxi hoặc xe đưa đón sân bay Đà Nẵng. Vui lòng báo lễ tân trước để sắp xếp.'
)) on conflict (key) do update set value = excluded.value || site_content.value;  -- giá trị chủ đã nhập thì được giữ nguyên

insert into local_places (category, name, description, address, price_range, tags, recommendation_reason, sort_order, is_verified)
select v.category, v.name, v.description, v.address, v.price_range, v.tags::text[], v.recommendation_reason, v.sort_order, v.is_verified
from (values
 ('restaurant','Cao Lầu Thanh','Quán cao lầu quen thuộc trong khu phố cổ, phục vụ cao lầu truyền thống với thịt xíu và rau sống.','26 Thái Phiên, Hội An','40.000 - 60.000đ/người','{cao_lau,dac_san,re}','Phù hợp để thử cao lầu đúng vị Hội An với giá dễ chịu.',20,false),
 ('restaurant','Cơm gà Bà Buội','Quán cơm gà nổi tiếng với gà xé, hành tây muối và rau răm.','22 Phan Chu Trinh, Hội An','40.000 - 60.000đ/người','{com_ga,dac_san,gia_dinh}','Món cơm gà là đặc sản đáng thử, khẩu phần vừa phải, hợp cả gia đình.',21,false),
 ('restaurant','Bánh mì Phượng','Tiệm bánh mì nổi tiếng với nhiều loại nhân.','2B Phan Chu Trinh, Hội An','20.000 - 35.000đ/ổ','{banh_mi,re,an_nhe,sang_som}','Lựa chọn nhanh, rẻ cho bữa sáng hoặc ăn nhẹ.',22,false),
 ('restaurant','Nhà hàng Hoa Hồng Trắng (White Rose)','Chuyên bánh bao bánh vạc (white rose) và các món Hội An khác.','533 Hai Bà Trưng, Hội An','60.000 - 150.000đ/người','{banh_bao_banh_vac,dac_san,gia_dinh}','Nơi thích hợp để thử món bánh bao bánh vạc đặc trưng.',23,false),
 ('restaurant','Nhà hàng chay Minh Hiền','Nhà hàng chay với các món Việt nấu từ rau củ.','50 Trần Hưng Đạo, Hội An','50.000 - 100.000đ/người','{chay,an_chay,gia_dinh}','Phù hợp khách ăn chay hoặc cần món nhẹ.',24,false),
 ('cafe','Reaching Out Tea House','Quán trà yên tĩnh bên sông Hoài, nhân viên là người khiếm thính, phục vụ trà và đồ uống.','131 Trần Phú, Hội An','40.000 - 90.000đ/ly','{tra,thu_gian,yen_tinh}','Không gian nhẹ nhàng, hợp để nghỉ chân giữa lịch trình tham quan.',30,false),
 ('cafe','Hội An Roastery','Quán cà phê rang xay, có nhiều lựa chọn cà phê và đồ uống.','135 Trần Phú, Hội An','40.000 - 80.000đ/ly','{ca_phe,thu_gian}','Dành cho người thích thưởng thức cà phê.',31,false)
) as v(category,name,description,address,price_range,tags,recommendation_reason,sort_order,is_verified)
where not exists (select 1 from local_places p where p.name = v.name);