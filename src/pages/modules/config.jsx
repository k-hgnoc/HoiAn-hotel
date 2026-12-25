import StatusBadge from '../../components/common/StatusBadge'
import { supabase } from '../../services/supabase'
import { setBookingStatus } from '../../services/bookingService'
import { STATUS, REQUEST_TYPE_LABELS } from '../../utils/status'
import { ROLE_LABELS } from '../../utils/roles'
import { formatVND, formatDate } from '../../utils/format'
import { run, must } from './CrudPage'
import { safeUrl } from '../../utils/security'

const f = (k, l, t, extra) => ({ k, l, t, ...extra })
const req = { req: true }
const pick = (k, l, obj, extra) => f(k, l, null, { opts: Object.entries(obj).map(([v, x]) => [v, Array.isArray(x) ? x[0] : x]), ...extra })
const ref = (k, l, table, cols, label, extra) => f(k, l, null, { from: [table, cols, label], ...extra })
const badge = (kind, key = 'status') => (r) => <StatusBadge kind={kind} value={r[key]} />
const money = (k) => (r) => formatVND(r[k])
const update = (table, id, data) => must(supabase.from(table).update(data).eq('id', id))
const step = (table, label, from, to, key = 'status') => ({ label, show: (r) => r[key] === from, run: (r) => update(table, r.id, { [key]: to }) })

const personName = (p) => p && (p.employees?.full_name || p.employees?.[0]?.full_name || p.full_name || p.email)
const staff = ref('assigned_to', 'Người phụ trách', 'profiles', 'id, full_name, email, role, employees(full_name)', (p) => p.role !== 'customer' && `${personName(p)} – ${ROLE_LABELS[p.role]}`)
const photos = (l = 'Hình ảnh') => f('images', l, 'images')
const proof = (table) => ({ label: 'Ảnh hoàn thành', prefill: true, fields: [photos('Ảnh đã làm xong')], run: (r, d) => update(table, r.id, d) })
const thumbs = (r) => r.images?.length ? <span className="flex gap-1">{r.images.map((u) => <a key={u} href={safeUrl(u)} target="_blank" rel="noopener noreferrer"><img src={u} alt="" className="h-10 w-10 rounded object-cover" /></a>)}</span> : null
const room = (extra) => ref('room_id', 'Phòng', 'rooms', 'id, code, name', (r) => `${r.code} – ${r.name}`, extra)
const DEPTS = { housekeeping: 'Vệ sinh', service: 'Phục vụ', kitchen: 'Bếp', reception: 'Lễ tân' }
const CATEGORIES = REQUEST_TYPE_LABELS
const assigneeCol = ['Phụ trách', (r) => personName(r.assignee)]

// Đặt phòng tại quầy: tạo booking + chi tiết phòng; nếu phòng bị trùng lịch thì hủy booking vừa tạo
async function createBooking({ room_id, ...b }) {
  const r = await run(supabase.from('rooms').select('price, capacity').eq('id', room_id).single())
  if (b.check_out <= b.check_in) throw new Error('Ngày trả phải sau ngày nhận.')
  if (b.guests > r.capacity) throw new Error(`Phòng chỉ chứa tối đa ${r.capacity} khách.`)
  const nights = (new Date(b.check_out) - new Date(b.check_in)) / 86400000
  const saved = await must(supabase.from('bookings').insert({ ...b, status: 'confirmed', total_estimated: nights * r.price }))
  try {
    await must(supabase.from('booking_details').insert({ booking_id: saved.id, room_id, price_per_night: r.price, check_in: b.check_in, check_out: b.check_out }))
  } catch (e) {
    await update('bookings', saved.id, { status: 'cancelled' })
    throw e
  }
}

async function createRequest({ service_id, quantity, ...d }) {
  const s = await run(supabase.from('services').select('category, price').eq('id', service_id).single())
  const department = ['food', 'drink'].includes(s.category) ? 'kitchen' : s.category === 'cleaning' ? 'housekeeping' : 'service'
  const saved = await must(supabase.from('service_requests').insert({ ...d, department, request_type: s.category }))
  await must(supabase.from('service_details').insert({ request_id: saved.id, service_id, quantity, unit_price: s.price }))
}

const PLACE_CATEGORIES = { restaurant: 'Nhà hàng / quán ăn', cafe: 'Cà phê & trà', specialty: 'Món đặc sản', attraction: 'Điểm tham quan', activity: 'Hoạt động / trải nghiệm' }
const NOTICE_LEVELS = { info: 'Thông tin', sale: 'Khuyến mãi', warning: 'Quan trọng' }
const live = (r) => { const t = new Date().toLocaleDateString('sv-SE'); return r.is_active && (!r.starts_on || r.starts_on <= t) && (!r.ends_on || r.ends_on >= t) }

const move = (label, from, to) => ({ label, show: (r) => r.status === from, run: (r) => setBookingStatus(r.id, from, to) })

const tasks = {
  title: 'Công việc', table: 'tasks', select: '*, assignee:profiles!tasks_assigned_to_fkey(full_name, email, employees(full_name)), room:rooms(code)',
  cols: [['Công việc', (r) => r.title], ['Phòng', (r) => r.room?.code], assigneeCol, ['Ưu tiên', badge('priority', 'priority')], ['Trạng thái', badge('task')], ['Ảnh', thumbs]],
  actions: [step('tasks', 'Bắt đầu', 'pending', 'in_progress'), step('tasks', 'Hoàn thành', 'in_progress', 'done'), proof('tasks')],
}

export const MODULES = {
  rooms: (role) => ({
    title: 'Phòng', table: 'rooms', card: (r) => ({ title: `${r.code} – ${r.name}`, images: r.images.length ? r.images : r.type?.images, sub: <>{formatVND(r.price)} <StatusBadge kind="room" value={r.status} /></> }), select: '*, type:room_types(name, images)', order: ['code', true],
    cols: [['Mã', (r) => r.code], ['Tên', (r) => r.name], ['Loại', (r) => r.type?.name], ['Giá', money('price')], ['Sức chứa', (r) => r.capacity], ['Trạng thái', badge('room')]],
    fields: [f('code', 'Mã phòng', null, req), f('name', 'Tên phòng', null, req), ref('room_type_id', 'Loại phòng', 'room_types', 'id, name', (t) => t.name, req),
      f('price', 'Giá/đêm', 'number', req), f('capacity', 'Sức chứa', 'number', req), pick('status', 'Trạng thái', STATUS.room), f('description', 'Mô tả', 'area'), photos()],
    editFields: role === 'owner' ? undefined : [pick('status', 'Trạng thái', STATUS.room, req)],
    add: role === 'owner', del: role === 'owner',
  }),
  'room-types': () => ({
    title: 'Loại phòng', table: 'room_types', card: (r) => ({ title: r.name, images: r.images, sub: formatVND(r.base_price) }), del: true,
    cols: [['Tên', (r) => r.name], ['Giá cơ bản', money('base_price')], ['Tối đa', (r) => r.max_guests], ['Tiện nghi', (r) => r.amenities.join(', ')]],
    fields: [f('name', 'Tên', null, req), f('base_price', 'Giá cơ bản', 'number', req), f('max_guests', 'Số khách tối đa', 'number', req),
      f('amenities', 'Tiện nghi (cách nhau bằng dấu phẩy)', 'list'), f('description', 'Mô tả', 'area'), photos()],
  }),
  customers: (role) => ({
    title: 'Khách hàng', table: 'customers', del: role === 'owner',
    cols: [['Mã', (r) => r.code], ['Họ tên', (r) => r.full_name], ['Điện thoại', (r) => r.phone], ['Email', (r) => r.email], ['CCCD/Hộ chiếu', (r) => r.id_number]],
    fields: [f('full_name', 'Họ tên', null, req), f('phone', 'Điện thoại', 'tel', req), f('email', 'Email', 'email'), f('id_number', 'CCCD / Hộ chiếu'), f('address', 'Địa chỉ'), f('notes', 'Ghi chú', 'area')],
  }),
  bookings: () => ({
    title: 'Đặt phòng', table: 'bookings', create: createBooking, edit: false,
    select: '*, customer:customers(full_name, phone), details:booking_details(room:rooms(code, images))',
    card: (r) => ({ title: `${r.code} – ${r.customer?.full_name}`, images: r.details.flatMap((d) => d.room?.images || []), sub: <>{formatDate(r.check_in)} – {formatDate(r.check_out)} <StatusBadge kind="booking" value={r.status} /></> }),
    cols: [['Mã', (r) => r.code], ['Khách', (r) => r.customer?.full_name], ['Phòng', (r) => r.details.map((d) => d.room?.code).join(', ')],
      ['Nhận', (r) => formatDate(r.check_in)], ['Trả', (r) => formatDate(r.check_out)], ['Tạm tính', money('total_estimated')], ['Trạng thái', badge('booking')]],
    fields: [ref('customer_id', 'Khách hàng (thêm ở mục Khách hàng)', 'customers', 'id, full_name, phone', (c) => `${c.full_name} – ${c.phone}`, req), room(req),
      f('check_in', 'Ngày nhận', 'date', req), f('check_out', 'Ngày trả', 'date', req), f('guests', 'Số khách', 'number', { req: true, def: 1 }), f('deposit', 'Đặt cọc', 'number'), f('notes', 'Ghi chú', 'area')],
    actions: [move('Xác nhận', 'pending', 'confirmed'), { label: 'Ghi nhận cọc', prefill: true, show: (r) => ['pending', 'confirmed'].includes(r.status), fields: [f('deposit', 'Tiền cọc đã nhận', 'number', req)], run: (r, d) => update('bookings', r.id, d) }, move('Nhận phòng', 'confirmed', 'checked_in'), move('Trả phòng', 'checked_in', 'checked_out'),
      move('Hủy', 'pending', 'cancelled'), move('Hủy', 'confirmed', 'cancelled'),
      { label: 'Lập hóa đơn', show: (r) => r.status === 'checked_out', run: (r) => run(supabase.rpc('create_invoice_for_booking', { p_booking: r.id })) }],
  }),
  'service-requests': () => ({
    title: 'Yêu cầu dịch vụ', table: 'service_requests', create: createRequest, edit: false,
    select: '*, room:rooms(code), details:service_details(quantity, service:services(name, price, images))',
    card: (r) => ({ title: r.details.map((d) => d.service?.name).join(', ') || 'Yêu cầu', images: r.details.flatMap((d) => d.service?.images || []), sub: <>Phòng {r.room?.code} · {formatVND(r.details.reduce((t, d) => t + d.quantity * (d.service?.price || 0), 0))} <StatusBadge kind="request" value={r.status} /></> }),
    cols: [['Phòng', (r) => r.room?.code], ['Dịch vụ', (r) => r.details.map((d) => `${d.service?.name} ×${d.quantity}`).join(', ')], ['Bộ phận', (r) => DEPTS[r.department]], ['Ghi chú', (r) => r.description], ['Trạng thái', badge('request')]],
    fields: [ref('booking_id', 'Đặt phòng (để tính vào hóa đơn)', 'bookings', 'id, code', (b) => b.code), room(req),
      ref('service_id', 'Dịch vụ', 'services', 'id, name', (s) => s.name, req), f('quantity', 'Số lượng', 'number', { req: true, def: 1 }), f('description', 'Ghi chú', 'area')],
    actions: [step('service_requests', 'Xử lý', 'pending', 'in_progress'), step('service_requests', 'Hoàn thành', 'in_progress', 'completed'), step('service_requests', 'Hủy', 'pending', 'cancelled')],
  }),
  services: () => ({
    title: 'Dịch vụ & thực đơn', table: 'services', del: true,
    cols: [['Tên', (r) => r.name], ['Nhóm', (r) => CATEGORIES[r.category]], ['Giá', money('price')], ['Đang bán', (r) => (r.is_active ? 'Có' : 'Không')]],
    fields: [f('name', 'Tên', null, req), pick('category', 'Nhóm', CATEGORIES, req), f('price', 'Giá', 'number', req), f('is_active', 'Đang bán', 'bool', { def: 'true' }), f('description', 'Mô tả', 'area'), photos('Ảnh món / dịch vụ')],
    card: (r) => ({ title: r.name, images: r.images, sub: formatVND(r.price) }),
  }),
  kitchen: () => ({
    title: 'Bếp', table: 'service_details', add: false, filter: (r) => r.request?.department === 'kitchen' && r.request.status !== 'cancelled',
    card: (r) => ({ title: `${r.service?.name} ×${r.quantity}`, images: r.service?.images, sub: <>Phòng {r.request?.room?.code} <StatusBadge kind="kitchen" value={r.kitchen_status} /></> }),
    select: '*, service:services(name, category, images), request:service_requests(department, status, room:rooms(code))',
    cols: [['Phòng', (r) => r.request?.room?.code], ['Món', (r) => r.service?.name], ['SL', (r) => r.quantity], ['Ghi chú', (r) => r.note], ['Trạng thái', badge('kitchen', 'kitchen_status')]],
    actions: [['Bắt đầu làm', 'waiting', 'preparing'], ['Đã xong', 'preparing', 'done'], ['Đã giao', 'done', 'delivered']]
      .map((a) => step('service_details', ...a, 'kitchen_status')),
  }),
  cleaning: () => ({
    title: 'Vệ sinh phòng', table: 'room_cleaning', select: '*, room:rooms(code), assignee:profiles!room_cleaning_assigned_to_fkey(full_name, email, employees(full_name))',
    cols: [['Phòng', (r) => r.room?.code], assigneeCol, ['Ghi chú', (r) => r.notes], ['Trạng thái', badge('cleaning')], ['Ảnh', thumbs]],
    fields: [room(req), staff, pick('status', 'Trạng thái', STATUS.cleaning), f('notes', 'Ghi chú', 'area')],
  }),
  'cleaning-photos': () => ({ title: 'Ảnh hoàn thành vệ sinh', table: 'room_cleaning', select: '*, room:rooms(code)',
    cols: [['Phòng', (r) => r.room?.code], ['Trạng thái', badge('cleaning')], ['Ảnh', thumbs]], actions: [proof('room_cleaning')] }),
  'dept-requests': () => ({ title: 'Yêu cầu từ khách', table: 'service_requests', add: false, select: '*, room:rooms(code, images)',
    cols: [['Phòng', (r) => r.room?.code], ['Nội dung', (r) => r.description], ['Trạng thái', badge('request')]],
    card: (r) => ({ title: `Phòng ${r.room?.code}`, images: r.room?.images, sub: <>{r.description} <StatusBadge kind="request" value={r.status} /></> }),
    actions: [step('service_requests', 'Nhận việc', 'pending', 'in_progress'), step('service_requests', 'Hoàn thành', 'in_progress', 'completed')] }),
  reviews: (role) => [{ title: 'Đánh giá', table: 'reviews', add: false, edit: role === 'owner', del: role === 'owner', fields: [f('reply', 'Phản hồi của khách sạn', 'area')],
    cols: [['Khách', (r) => r.guest_name], ['Sao', (r) => r.rating], ['Nội dung', (r) => r.comment], ['Phản hồi', (r) => r.reply], ['Ảnh', thumbs]] },
  { title: 'Góp ý', table: 'feedback', cols: [['Ngày', (r) => formatDate(r.created_at)], ['Khách', (r) => r.guest_name], ['Nội dung', (r) => r.content], ['Ảnh', thumbs]] }],
  promotions: () => ({
    title: 'Khuyến mãi', table: 'promotions', del: true, order: ['created_at', false],
    cols: [['Chương trình', (r) => r.title], ['Nhãn', (r) => r.badge], ['Mã', (r) => r.code], ['Từ', (r) => formatDate(r.starts_on)], ['Đến', (r) => formatDate(r.ends_on)], ['Hiển thị', (r) => (live(r) ? 'Đang chạy' : r.is_active ? 'Ngoài thời gian' : 'Đã tắt')]],
    fields: [f('title', 'Tên chương trình', null, req), f('badge', 'Nhãn nổi bật (vd: -20%, Tặng bữa sáng)'), f('description', 'Nội dung ưu đãi', 'area'), f('code', 'Mã ưu đãi (không bắt buộc)'),
      f('starts_on', 'Bắt đầu', 'date'), f('ends_on', 'Kết thúc', 'date'), f('sort_order', 'Thứ tự hiển thị (số nhỏ hiện trước)', 'number', { def: 0 }),
      f('is_active', 'Đang bật', 'bool', { def: 'true' }), photos('Ảnh khuyến mãi')],
    card: (r) => ({ title: r.title, images: r.images, sub: <>{r.badge} · {live(r) ? 'Đang chạy' : r.is_active ? 'Ngoài thời gian' : 'Đã tắt'}</> }),
  }),
  'local-places': () => ({
    title: 'Địa điểm Hội An (cho trợ lý AI)', table: 'local_places', del: true, order: ['sort_order', true],
    cols: [['Tên', (r) => r.name], ['Loại', (r) => PLACE_CATEGORIES[r.category]], ['Giá', (r) => r.price_range], ['Khoảng cách', (r) => r.distance_from_hotel], ['Đã kiểm tra', (r) => (r.is_verified ? 'Có' : 'Chưa')], ['Hiển thị', (r) => (r.is_active ? 'Bật' : 'Tắt')]],
    fields: [pick('category', 'Loại', PLACE_CATEGORIES, req), f('name', 'Tên địa điểm / món', null, req), f('description', 'Mô tả', 'area'),
      f('address', 'Địa chỉ (chỉ điền khi chắc chắn)'), f('price_range', 'Mức giá (vd: 40.000 - 70.000đ/người)'), f('distance_from_hotel', 'Khoảng cách từ khách sạn (vd: 600m, đi bộ 8 phút)'),
      f('opening_hours', 'Giờ mở cửa (vd: 06:00 - 21:00)'), f('tags', 'Nhãn (cách nhau bằng dấu phẩy: gia_dinh, chay, re, ban_dem…)', 'list'),
      f('recommendation_reason', 'Lý do gợi ý cho khách', 'area'), f('sort_order', 'Thứ tự (số nhỏ hiện trước)', 'number', { def: 0 }),
      f('is_verified', 'Đã kiểm tra thông tin là chính xác', 'bool', { def: 'false' }), f('is_active', 'Cho phép trợ lý AI sử dụng', 'bool', { def: 'true' }), photos('Ảnh')],
    card: (r) => ({ title: r.name, images: r.images, sub: <>{PLACE_CATEGORIES[r.category]} · {r.is_verified ? 'Đã kiểm tra' : 'Chưa kiểm tra'}</> }),
  }),
  'site-notices': () => ({
    title: 'Thông báo trang chung', table: 'site_notices', del: true, order: ['created_at', false],
    cols: [['Nội dung', (r) => r.message], ['Loại', (r) => NOTICE_LEVELS[r.level]], ['Từ', (r) => formatDate(r.starts_on)], ['Đến', (r) => formatDate(r.ends_on)], ['Hiển thị', (r) => (live(r) ? 'Đang hiển thị' : r.is_active ? 'Ngoài thời gian' : 'Đã tắt')]],
    fields: [f('message', 'Nội dung thông báo', 'area', req), pick('level', 'Loại', NOTICE_LEVELS, req), f('link_label', 'Chữ trên nút liên kết (vd: Xem ngay)'), f('link_url', 'Đường dẫn (vd: /rooms hoặc https://…)'),
      f('starts_on', 'Bắt đầu', 'date'), f('ends_on', 'Kết thúc', 'date'), f('is_active', 'Đang bật', 'bool', { def: 'true' })],
  }),
  announcements: (role) => ({ title: 'Thông báo', table: 'announcements', add: role === 'owner', edit: role === 'owner', del: role === 'owner',
    fields: [f('title', 'Tiêu đề', null, req), f('content', 'Nội dung', 'area'), photos()],
    cols: [['Ngày', (r) => formatDate(r.created_at)], ['Nội dung', (r) => r.content]], card: (r) => ({ title: r.title, images: r.images, sub: r.content }) }),
  expenses: () => ({ title: 'Chi phí', table: 'expenses', order: ['spent_on', false], del: true,
    cols: [['Ngày', (r) => formatDate(r.spent_on)], ['Khoản', (r) => r.category], ['Số tiền', money('amount')], ['Ghi chú', (r) => r.note], ['Chứng từ', thumbs]],
    fields: [f('spent_on', 'Ngày chi', 'date', req), pick('category', 'Khoản chi', Object.fromEntries(['Nguyên liệu', 'Lương', 'Điện nước', 'Sửa chữa', 'Vật tư', 'Khác'].map((x) => [x, x])), req), f('amount', 'Số tiền', 'number', req), f('note', 'Ghi chú'), photos('Ảnh hóa đơn')] }),
  tasks: () => ({ ...tasks, title: 'Phân công công việc', del: true,
    fields: [f('title', 'Tiêu đề', null, req), pick('department', 'Bộ phận', DEPTS), { ...staff, req: true }, room(), pick('priority', 'Ưu tiên', STATUS.priority), f('due_at', 'Hạn', 'datetime-local'), f('description', 'Mô tả', 'area')] }),
  'my-tasks': () => ({ ...tasks, title: 'Công việc của tôi' }),
  invoices: () => ({
    title: 'Hóa đơn & thanh toán', table: 'invoices', add: false, select: '*, customer:customers(full_name)',
    cols: [['Mã', (r) => r.code], ['Khách', (r) => r.customer?.full_name], ['Tổng', money('total')], ['Đã trả', money('paid_amount')], ['Còn lại', money('balance')],
      ['Trạng thái', (r) => ({ unpaid: 'Chưa trả', partial: 'Trả một phần', paid: 'Đã trả', cancelled: 'Đã hủy' })[r.status]]],
    fields: [f('discount', 'Giảm giá', 'number', req), f('notes', 'Ghi chú', 'area')],
    actions: [{ label: 'Thu tiền', show: (r) => r.balance > 0 && r.status !== 'cancelled',
      fields: [f('amount', 'Số tiền', 'number', req), pick('method', 'Hình thức', { cash: 'Tiền mặt', bank_transfer: 'Chuyển khoản', card: 'Thẻ', other: 'Khác' }, req), f('note', 'Ghi chú')],
      run: (r, d) => must(supabase.from('payments').insert({ ...d, invoice_id: r.id })) }],
  }),
  employees: () => [{
    title: 'Nhân viên', table: 'employees', del: true,
    cols: [['Mã', (r) => r.code], ['Họ tên', (r) => r.full_name], ['Vị trí', (r) => ROLE_LABELS[r.position]], ['Điện thoại', (r) => r.phone], ['Trạng thái', (r) => (r.status === 'active' ? 'Đang làm' : 'Đã nghỉ')]],
    fields: [f('full_name', 'Họ tên', null, req), pick('position', 'Vị trí', Object.fromEntries(Object.entries(ROLE_LABELS).filter(([k]) => k !== 'customer')), req), f('phone', 'Điện thoại', 'tel'), f('email', 'Email', 'email'), f('hire_date', 'Ngày vào làm', 'date'), pick('status', 'Trạng thái', { active: 'Đang làm', inactive: 'Đã nghỉ' })],
  }, {
    title: 'Tài khoản đăng nhập', table: 'profiles',
    create: async (body) => {
      const { data, error } = await supabase.functions.invoke('create-staff', { body })
      if (error) {
        // Hàm trả 4xx/5xx kèm {error}: đọc lời nhắn thật; chỉ báo "chưa deploy" khi hàm không phản hồi
        let detail = null
        try { detail = await error.context.json() } catch { /* không có nội dung JSON */ }
        throw new Error(detail?.error || 'Chưa gọi được hàm create-staff. Hãy deploy Edge Function.')
      }
      if (data?.error) throw new Error(data.error)
    },
    cols: [['Họ tên', (r) => r.full_name], ['Email', (r) => r.email], ['Vai trò', (r) => ROLE_LABELS[r.role]], ['Kích hoạt', (r) => (r.is_active ? 'Có' : 'Không')]],
    fields: [f('full_name', 'Họ tên', null, req), f('email', 'Email', 'email', req), f('password', 'Mật khẩu (từ 10 ký tự, có chữ hoa, chữ thường, số)', 'password', req), f('phone', 'Điện thoại', 'tel'),
      pick('role', 'Vai trò', Object.fromEntries(Object.entries(ROLE_LABELS).filter(([k]) => k !== 'customer')), req)],
    editFields: [f('full_name', 'Họ tên', null, req), pick('role', 'Vai trò', ROLE_LABELS, req), f('is_active', 'Kích hoạt', 'bool', req)],
  }],
  'audit-logs': () => ({
    title: 'Nhật ký hoạt động', table: 'audit_logs',
    cols: [['Thời gian', (r) => new Date(r.created_at).toLocaleString('vi-VN')], ['Thao tác', (r) => r.action], ['Bảng', (r) => r.table_name], ['Mã bản ghi', (r) => r.record_id]],
  }),
  settings: () => ({
    title: 'Cấu hình hệ thống', table: 'system_settings', pk: 'key', order: ['key', true], add: false,
    cols: [['Khóa', (r) => r.key], ['Giá trị', (r) => JSON.stringify(r.value)]],
    fields: [f('value', 'Giá trị (JSON)', 'json', req)],
  }),
}
