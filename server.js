// HairBook – máy chủ Node.js: Express phục vụ giao diện (thư mục public) và API, dữ liệu lưu trong MySQL
process.env.TZ ||= 'Asia/Ho_Chi_Minh';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { promisify } = require('util');
const express = require('express');
const mysql = require('mysql2/promise');
const L = require('./public/js/logic.js');

const DB = {
  host: process.env.DB_HOST || '127.0.0.1', // không dùng 'localhost': Node có thể phân giải thành IPv6 ::1
  port: +(process.env.DB_PORT || 3307),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || 'root',
  database: process.env.DB_NAME || 'hairbook',
  dateStrings: true, // giữ ngày giờ dạng chuỗi 'YYYY-MM-DD HH:MM:SS' theo giờ Việt Nam, tránh lệch múi giờ
};
const pool = mysql.createPool(DB);
const scrypt = promisify(crypto.scrypt);

// ---------- Tiện ích ----------
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const stamp = (d = new Date()) => `${ymd(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
const addDays = n => new Date(Date.now() + n * 864e5);
const parse = s => new Date(s.replace(' ', 'T'));
const hoursUntil = s => (parse(s) - Date.now()) / 36e5;
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && ymd(parse(`${s} 00:00`)) === s;
const vnDate = s => `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;
const vnMoney = n => Number(n).toLocaleString('vi-VN') + 'đ';
const fail = (status, message) => Object.assign(new Error(message), { status });
const tokenOf = req => req.headers.cookie?.match(/(?:^|;\s*)sid=(\w+)/)?.[1];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^0\d{9}$/;
const HOME = { customer: '/customer/home.html', staff: '/staff/home.html', manager: '/manager/home.html' };

async function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  return `${salt}:${(await scrypt(pw, salt, 64)).toString('hex')}`;
}

async function checkPassword(pw, stored) {
  const [salt, hash] = stored.split(':');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), await scrypt(pw, salt, 64));
}

// Chạy fn trong một transaction. READ COMMITTED để sau khi khóa, mỗi lần đọc đều thấy dữ liệu mới nhất
async function tx(fn) {
  const db = await pool.getConnection();
  try {
    await db.query('SET TRANSACTION ISOLATION LEVEL READ COMMITTED');
    await db.beginTransaction();
    const result = await fn(db);
    await db.commit();
    return result;
  } catch (e) {
    await db.rollback();
    throw e;
  } finally {
    db.release();
  }
}

const notify = (userId, type, title, body) =>
  pool.query('INSERT INTO notifications (user_id, type, title, body) VALUES (?, ?, ?, ?)', [userId, type, title, body]);

// Kiểm tra phiên đăng nhập (cookie sid) và vai trò được phép
const auth = (...roles) => async (req, res, next) => {
  const token = tokenOf(req);
  const [[user]] = token
    ? await pool.query('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires_at > ?', [token, stamp()])
    : [[]];
  if (!user) throw fail(401, 'Vui lòng đăng nhập');
  if (roles.length && !roles.includes(user.role)) throw fail(403, 'Bạn không có quyền thực hiện thao tác này');
  req.user = user;
  next();
};

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ---------- Tài khoản ----------
const publicUser = ({ password_hash, ...u }) => ({ ...u, home: HOME[u.role] });

async function startSession(res, userId, remember) {
  const token = crypto.randomBytes(32).toString('hex');
  const ms = (remember ? 30 : 1) * 864e5;
  await pool.query('DELETE FROM sessions WHERE expires_at < ?', [stamp()]);
  await pool.query('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)', [token, userId, stamp(new Date(Date.now() + ms))]);
  res.cookie('sid', token, { httpOnly: true, sameSite: 'lax', ...(remember && { maxAge: ms }) });
}

function cleanProfile(b) {
  const fullName = String(b.full_name ?? '').trim();
  const phone = String(b.phone ?? '').trim();
  if (!fullName || fullName.length > 100) throw fail(400, 'Vui lòng nhập họ và tên');
  if (!PHONE.test(phone)) throw fail(400, 'Số điện thoại phải gồm 10 chữ số, bắt đầu bằng 0');
  if (!['Nam', 'Nữ', 'Khác'].includes(b.gender)) throw fail(400, 'Vui lòng chọn giới tính');
  if (b.birthday && !isDate(b.birthday)) throw fail(400, 'Ngày sinh không hợp lệ');
  return [fullName, phone, b.gender, b.birthday || null];
}

function checkNewPassword({ password, confirm }) {
  if (String(password ?? '').length < 6) throw fail(400, 'Mật khẩu phải có ít nhất 6 ký tự');
  if (password !== confirm) throw fail(400, 'Mật khẩu xác nhận không khớp');
}

const duplicateError = e => fail(409, e.sqlMessage.endsWith("email'") ? 'Email đã được đăng ký' : 'Số điện thoại đã được đăng ký');

app.post('/api/register', async (req, res) => {
  const profile = cleanProfile(req.body);
  const email = String(req.body.email ?? '').trim().toLowerCase();
  if (!EMAIL.test(email)) throw fail(400, 'Email không đúng định dạng');
  checkNewPassword(req.body);
  let r;
  try {
    [r] = await pool.query(
      'INSERT INTO users (role, full_name, phone, gender, birthday, email, password_hash) VALUES (?, ?, ?, ?, ?, ?, ?)',
      ['customer', ...profile, email, await hashPassword(req.body.password)]);
  } catch (e) {
    throw e.code === 'ER_DUP_ENTRY' ? duplicateError(e) : e;
  }
  await startSession(res, r.insertId, true);
  res.json({ home: HOME.customer });
});

app.post('/api/login', async (req, res) => {
  const { role, password = '', remember } = req.body;
  const id = String(req.body.identifier ?? '').trim().toLowerCase();
  const staffNo = role === 'staff' && /^nv\d+$/.test(id) ? +id.slice(2) : 0; // mã nhân viên dạng NV2
  const [[u]] = await pool.query('SELECT * FROM users WHERE role = ? AND (email = ? OR phone = ? OR id = ?)', [role, id, id, staffNo]);
  if (!u || !(await checkPassword(String(password), u.password_hash))) throw fail(400, 'Thông tin đăng nhập không chính xác, vui lòng nhập lại');
  await startSession(res, u.id, role === 'customer' || !!remember); // trang khách không có ô "Ghi nhớ" nên luôn ghi nhớ
  res.json(publicUser(u));
});

app.post('/api/logout', async (req, res) => {
  await pool.query('DELETE FROM sessions WHERE token = ?', [tokenOf(req) ?? '']);
  res.clearCookie('sid').json({});
});

app.get('/api/me', auth(), async (req, res) => {
  const [[{ unread }]] = await pool.query('SELECT COUNT(*) AS unread FROM notifications WHERE user_id = ? AND is_read = 0', [req.user.id]);
  res.json({ ...publicUser(req.user), unread });
});

app.put('/api/me', auth(), async (req, res) => {
  const profile = cleanProfile(req.body);
  if (req.body.password) checkNewPassword(req.body);
  try {
    await pool.query('UPDATE users SET full_name = ?, phone = ?, gender = ?, birthday = ? WHERE id = ?', [...profile, req.user.id]);
  } catch (e) {
    throw e.code === 'ER_DUP_ENTRY' ? duplicateError(e) : e;
  }
  if (req.body.password) await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [await hashPassword(req.body.password), req.user.id]);
  res.json({});
});

// ---------- Dịch vụ và nhân viên ----------
app.get('/api/services', auth(), async (req, res) => {
  const all = req.user.role === 'manager' && req.query.all;
  const [rows] = await pool.query(`SELECT * FROM services ${all ? '' : 'WHERE active = 1'} ORDER BY category, id`);
  res.json(rows);
});

function cleanService(b) {
  const s = {
    name: String(b.name ?? '').trim(),
    category: String(b.category ?? '').trim(),
    description: String(b.description ?? '').trim(),
    duration_min: Number(b.duration_min),
    price: Number(b.price),
    image: String(b.image ?? '').trim() || null,
    active: b.active === false ? 0 : 1,
  };
  if (!s.name || s.name.length > 100 || !s.category || s.category.length > 50) throw fail(400, 'Vui lòng nhập tên và danh mục dịch vụ');
  if (!Number.isInteger(s.duration_min) || s.duration_min < 15 || s.duration_min > 480) throw fail(400, 'Thời lượng phải từ 15 đến 480 phút');
  if (!Number.isInteger(s.price) || s.price < 0) throw fail(400, 'Giá dịch vụ không hợp lệ');
  return s;
}

app.post('/api/services', auth('manager'), async (req, res) => {
  const [r] = await pool.query('INSERT INTO services SET ?', [cleanService(req.body)]);
  res.json({ id: r.insertId });
});

app.put('/api/services/:id', auth('manager'), async (req, res) => {
  await pool.query('UPDATE services SET ? WHERE id = ?', [cleanService(req.body), req.params.id]);
  res.json({});
});

app.delete('/api/services/:id', auth('manager'), async (req, res) => {
  await pool.query('UPDATE services SET active = 0 WHERE id = ?', [req.params.id]);
  res.json({});
});

app.get('/api/staff', auth(), async (req, res) => {
  const [rows] = await pool.query("SELECT id, full_name, specialty, experience_years, rating FROM users WHERE role = 'staff' ORDER BY rating DESC, id");
  res.json(rows);
});

// ---------- Lịch trống ----------
// Ca đã duyệt và các khoảng bận (phút trong ngày) của từng nhân viên trong một ngày
async function dayState(db, date, excludeId = 0) {
  const [staff] = await db.query("SELECT id FROM users WHERE role = 'staff'");
  const [shifts] = await db.query("SELECT staff_id, shift FROM shifts WHERE work_date = ? AND status = 'approved'", [date]);
  const [busy] = await db.query(
    `SELECT staff_id, start_at, end_at FROM appointments
     WHERE start_at >= ? AND start_at < ? + INTERVAL 1 DAY AND id <> ? AND status IN ('confirmed', 'in_service', 'completed')`,
    [date, date, excludeId]);
  const state = Object.fromEntries(staff.map(s => [s.id, { shifts: [], busy: [] }]));
  shifts.forEach(r => state[r.staff_id]?.shifts.push(r.shift));
  busy.forEach(r => state[r.staff_id]?.busy.push([L.toMin(r.start_at.slice(11)), L.toMin(r.end_at.slice(11))]));
  return state;
}

// Danh sách id nhân viên còn trống lúc date time trong dur phút (giờ đã qua thì không ai trống)
function freeStaff(state, date, time, dur) {
  if (parse(`${date} ${time}`) <= Date.now()) return [];
  return Object.keys(state).map(Number).filter(id => L.isFree(L.toMin(time), dur, state[id].shifts, state[id].busy));
}

app.get('/api/slots', auth(), async (req, res) => {
  const { date, staff_id } = req.query;
  const dur = Number(req.query.duration);
  if (!isDate(date) || !(dur > 0)) throw fail(400, 'Thiếu ngày hoặc thời lượng');
  const state = await dayState(pool, date, Number(req.query.exclude) || 0);
  res.json(L.SLOT_TIMES.map(time => {
    const free = freeStaff(state, date, time, dur);
    return { time, free: staff_id ? free.includes(Number(staff_id)) : free.length > 0 };
  }));
});

// ---------- Lịch hẹn ----------
const APPT_SQL = `
  SELECT a.*, c.full_name AS customer_name, c.phone AS customer_phone, s.full_name AS staff_name,
    CONCAT('BB-', DATE_FORMAT(a.created_at, '%Y%m%d'), '-', LPAD(a.id, 2, '0')) AS code,
    TIMESTAMPDIFF(MINUTE, a.start_at, a.end_at) AS duration,
    GROUP_CONCAT(sv.name ORDER BY sv.id SEPARATOR ', ') AS services,
    GROUP_CONCAT(sv.id ORDER BY sv.id) AS service_ids
  FROM appointments a
  JOIN users c ON c.id = a.customer_id
  JOIN users s ON s.id = a.staff_id
  JOIN appointment_services x ON x.appointment_id = a.id
  JOIN services sv ON sv.id = x.service_id`;

// Khách chỉ thấy lịch của mình, nhân viên chỉ thấy lịch được phân công, quản lý thấy tất cả
const scope = u => ({ customer: `a.customer_id = ${+u.id}`, staff: `a.staff_id = ${+u.id}` })[u.role] || 'TRUE';

async function getAppt(id, user) {
  const [[a]] = await pool.query(`${APPT_SQL} WHERE a.id = ? AND ${user ? scope(user) : 'TRUE'} GROUP BY a.id`, [id]);
  if (!a) throw fail(404, 'Không tìm thấy lịch hẹn');
  return a;
}

function checkWhen(date, time) {
  if (!isDate(date) || !L.SLOT_TIMES.includes(time)) throw fail(400, 'Ngày giờ hẹn không hợp lệ');
  if (parse(`${date} ${time}`) <= Date.now()) throw fail(400, 'Khung giờ đã qua, vui lòng chọn giờ khác');
}

// "Chọn ngẫu nhiên": lấy một nhân viên đang trống; còn chọn đích danh thì kiểm tra lại trong holdSlot
async function pickStaff(staffId, date, time, dur, excludeId) {
  if (staffId) return Number(staffId);
  const free = freeStaff(await dayState(pool, date, excludeId), date, time, dur);
  if (!free.length) throw fail(409, 'Khung giờ này đã kín lịch, vui lòng chọn giờ khác');
  return free[Math.floor(Math.random() * free.length)];
}

// Khóa dòng của nhân viên rồi mới kiểm tra lịch trống: hai yêu cầu đặt cùng một nhân viên sẽ chạy
// lần lượt, yêu cầu sau thấy lịch của yêu cầu trước → không bao giờ bị đúp lịch
async function holdSlot(db, staffId, date, time, dur, excludeId = 0) {
  const [[staff]] = await db.query("SELECT id FROM users WHERE id = ? AND role = 'staff' FOR UPDATE", [staffId]);
  if (!staff) throw fail(400, 'Nhân viên không tồn tại');
  if (!freeStaff(await dayState(db, date, excludeId), date, time, dur).includes(staffId)) {
    throw fail(409, 'Khung giờ vừa có người đặt hoặc nhân viên không làm ca này, vui lòng chọn giờ khác');
  }
  return [`${date} ${time}:00`, `${date} ${L.toHHMM(L.toMin(time) + dur)}:00`];
}

async function lockAppt(db, id, user) {
  const [[a]] = await db.query('SELECT * FROM appointments WHERE id = ? FOR UPDATE', [id]);
  if (!a || (user.role === 'customer' && a.customer_id !== user.id) || (user.role === 'staff' && a.staff_id !== user.id)) {
    throw fail(404, 'Không tìm thấy lịch hẹn');
  }
  return a;
}

// Hủy lịch và tính tiền hoàn cọc. forChange = hủy để đổi dịch vụ, chỉ được trước 12 tiếng (hoàn 100%)
async function cancelAppt(db, id, user, reason, forChange = false) {
  const a = await lockAppt(db, id, user);
  const hours = hoursUntil(a.start_at);
  if (a.status !== 'confirmed' || hours <= 0) throw fail(400, 'Lịch hẹn này không thể hủy');
  if (forChange && hours < L.FREE_CANCEL_HOURS) throw fail(400, `Chỉ được đổi lịch trước giờ hẹn ${L.FREE_CANCEL_HOURS} tiếng`);
  const refund = L.refundOf(a.deposit, hours);
  await db.query(
    "UPDATE appointments SET status = 'cancelled', cancelled_at = ?, cancel_reason = ?, refund_amount = ?, refund_status = ? WHERE id = ?",
    [stamp(), reason || null, refund, refund ? 'pending' : 'none', a.id]);
  return a.id;
}

async function notifyAppt(a, kind, oldStaffId, reminderNote = '') {
  const when = `${a.start_at.slice(11, 16)} ngày ${vnDate(a.start_at)}`;
  const [toCustomer, toStaff] = {
    booking: [
      [`Xác nhận đặt lịch thành công: ${a.services}`,
        `Mã ${a.code} · Chuyên viên ${a.staff_name} · ${when}. Tổng ${vnMoney(a.total)}, đã cọc ${vnMoney(a.deposit)}, còn lại ${vnMoney(a.total - a.deposit)} thanh toán tại salon.`],
      [`Lịch hẹn mới: ${a.customer_name}`, `${a.services} lúc ${when}. SĐT khách: ${a.customer_phone}.`],
    ],
    change: [
      [`Lịch hẹn ${a.code} đã được đổi`, `Thời gian mới: ${when} · Chuyên viên ${a.staff_name}.`],
      [`Lịch hẹn thay đổi: ${a.customer_name}`, `${a.services} chuyển sang ${when}.`],
    ],
    cancel: [
      [`Đã hủy lịch hẹn ${a.code}`, a.refund_amount ? `Số tiền hoàn cọc ${vnMoney(a.refund_amount)} đang chờ xử lý.` : 'Lịch hẹn không được hoàn cọc.'],
      [`Lịch hẹn bị hủy: ${a.customer_name}`,
        `${a.services} lúc ${when} đã bị hủy, khung giờ được giải phóng.${a.cancel_reason ? ` Lý do: ${a.cancel_reason}.` : ''}`],
    ],
    reminder: [
      [`Nhắc lịch hẹn sắp tới: bắt đầu lúc ${a.start_at.slice(11, 16)}`, `Bạn có lịch ${a.services} lúc ${when} với chuyên viên ${a.staff_name}. ${reminderNote}`.trim()],
      [`Sắp đến giờ phục vụ: ${a.customer_name}`, `${a.services} lúc ${when}.`],
    ],
  }[kind];
  await notify(a.customer_id, kind, ...toCustomer);
  await notify(a.staff_id, kind, ...toStaff);
  if (oldStaffId && oldStaffId !== a.staff_id) {
    await notify(oldStaffId, 'change', `Lịch hẹn đã chuyển sang nhân viên khác: ${a.customer_name}`, `${a.services} – lịch ${a.code}.`);
  }
}

app.get('/api/appointments', auth(), async (req, res) => {
  const now = stamp();
  // sắp tới trước, theo thời gian gần nhất; sau đó là các lịch đã qua
  const [rows] = await pool.query(
    `${APPT_SQL} WHERE ${scope(req.user)} GROUP BY a.id ORDER BY a.start_at < ?, ABS(TIMESTAMPDIFF(SECOND, ?, a.start_at))`,
    [now, now]);
  res.json(rows);
});

app.get('/api/appointments/:id', auth(), async (req, res) => res.json(await getAppt(req.params.id, req.user)));

// Đặt lịch + ghi nhận tiền cọc. replace_id: đổi dịch vụ = hủy lịch cũ (hoàn 100% cọc) và đặt lịch mới trong cùng transaction
app.post('/api/appointments', auth('customer'), async (req, res) => {
  const { service_ids, staff_id, date, time, pay_method, note, replace_id } = req.body;
  checkWhen(date, time);
  if (!['vietqr', 'momo', 'card'].includes(pay_method)) throw fail(400, 'Vui lòng chọn phương thức thanh toán');
  const ids = [...new Set((Array.isArray(service_ids) ? service_ids : []).map(Number))];
  const [services] = ids.length ? await pool.query('SELECT * FROM services WHERE active = 1 AND id IN (?)', [ids]) : [[]];
  if (!services.length || services.length !== ids.length) throw fail(400, 'Vui lòng chọn dịch vụ hợp lệ');
  const dur = services.reduce((t, s) => t + s.duration_min, 0);
  const total = services.reduce((t, s) => t + s.price, 0);
  const staffId = await pickStaff(staff_id, date, time, dur, Number(replace_id) || 0);

  const [newId, oldId] = await tx(async db => {
    const oldId = replace_id ? await cancelAppt(db, replace_id, req.user, 'Đổi sang dịch vụ khác', true) : 0;
    const [start, end] = await holdSlot(db, staffId, date, time, dur);
    const [r] = await db.query(
      'INSERT INTO appointments (customer_id, staff_id, start_at, end_at, total, deposit, pay_method, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [req.user.id, staffId, start, end, total, L.depositOf(total), pay_method, String(note ?? '').trim().slice(0, 255) || null]);
    await db.query('INSERT INTO appointment_services (appointment_id, service_id, price, duration_min) VALUES ?',
      [services.map(s => [r.insertId, s.id, s.price, s.duration_min])]);
    return [r.insertId, oldId];
  });
  if (oldId) await notifyAppt(await getAppt(oldId), 'cancel');
  const a = await getAppt(newId);
  await notifyAppt(a, 'booking');
  res.json(a);
});

// Đổi giờ / nhân viên (giữ nguyên dịch vụ và tiền cọc) – chỉ trước giờ hẹn 12 tiếng
app.put('/api/appointments/:id', auth('customer', 'manager'), async (req, res) => {
  const { staff_id, date, time } = req.body;
  checkWhen(date, time);
  const old = await getAppt(req.params.id, req.user);
  const staffId = await pickStaff(staff_id, date, time, old.duration, old.id);
  await tx(async db => {
    const a = await lockAppt(db, old.id, req.user);
    // Khách không đến nhưng liên hệ lại muốn dời lịch: quản lý xếp lịch mới (sơ đồ hoạt động xử lý lịch hẹn)
    const missed = req.user.role === 'manager' && a.status === 'no_show';
    if (a.status !== 'confirmed' && !missed) throw fail(400, 'Lịch hẹn này không thể đổi');
    if (!missed && hoursUntil(a.start_at) < L.FREE_CANCEL_HOURS) throw fail(400, `Chỉ được đổi lịch trước giờ hẹn ${L.FREE_CANCEL_HOURS} tiếng`);
    const [start, end] = await holdSlot(db, staffId, date, time, old.duration, a.id);
    await db.query("UPDATE appointments SET staff_id = ?, start_at = ?, end_at = ?, status = 'confirmed', reminded = 0 WHERE id = ?",
      [staffId, start, end, a.id]);
  });
  const a = await getAppt(old.id);
  await notifyAppt(a, 'change', old.staff_id);
  res.json(a);
});

app.post('/api/appointments/:id/cancel', auth('customer', 'manager'), async (req, res) => {
  const reason = String(req.body.reason ?? '').trim().slice(0, 255);
  const id = await tx(db => cancelAppt(db, req.params.id, req.user, reason));
  const a = await getAppt(id);
  await notifyAppt(a, 'cancel');
  res.json({ refund: a.refund_amount });
});

// Nhân viên/quản lý cập nhật trạng thái phục vụ. Khóa: trạng thái mới, giá trị: trạng thái bắt buộc trước đó
const NEXT_FROM = { in_service: 'confirmed', completed: 'in_service', no_show: 'confirmed' };

app.post('/api/appointments/:id/status', auth('staff', 'manager'), async (req, res) => {
  const { status } = req.body;
  const a = await getAppt(req.params.id, req.user);
  if (!NEXT_FROM[status] || a.status !== NEXT_FROM[status]) throw fail(400, 'Không thể chuyển lịch hẹn sang trạng thái này');
  if (a.status === 'confirmed' && a.start_at.slice(0, 10) !== ymd(new Date())) throw fail(400, 'Chỉ cập nhật được lịch hẹn của ngày hôm nay');
  if (status === 'no_show' && hoursUntil(a.start_at) > 0) throw fail(400, 'Chưa đến giờ hẹn');
  const [r] = await pool.query('UPDATE appointments SET status = ? WHERE id = ? AND status = ?', [status, a.id, a.status]);
  if (!r.affectedRows) throw fail(409, 'Lịch hẹn vừa được cập nhật, vui lòng tải lại trang');
  res.json({});
});

// Quản lý xác nhận đã chuyển tiền hoàn cọc cho khách (phiếu QL_BM1)
app.post('/api/appointments/:id/refund', auth('manager'), async (req, res) => {
  const [r] = await pool.query("UPDATE appointments SET refund_status = 'done' WHERE id = ? AND refund_status = 'pending'", [req.params.id]);
  if (!r.affectedRows) throw fail(400, 'Không có khoản hoàn cọc nào đang chờ');
  const a = await getAppt(req.params.id);
  await notify(a.customer_id, 'refund', `Đã hoàn cọc ${vnMoney(a.refund_amount)}`, `Lịch hẹn ${a.code} – ${a.services}. Tiền đã được chuyển về tài khoản của bạn.`);
  res.json({});
});

// ---------- Ca làm việc ----------
app.get('/api/shifts', auth('staff', 'manager'), async (req, res) => {
  const from = isDate(req.query.from) ? req.query.from : ymd(new Date());
  const to = isDate(req.query.to) ? req.query.to : ymd(addDays(30));
  const [rows] = await pool.query(
    `SELECT sh.*, u.full_name AS staff_name FROM shifts sh JOIN users u ON u.id = sh.staff_id
     WHERE sh.work_date BETWEEN ? AND ? ${req.user.role === 'staff' ? `AND sh.staff_id = ${+req.user.id}` : ''}
     ORDER BY sh.work_date, sh.shift, u.full_name`, [from, to]);
  res.json(rows);
});

app.post('/api/shifts', auth('staff'), async (req, res) => {
  const { date } = req.body;
  const note = String(req.body.note ?? '').trim().slice(0, 255);
  const list = (Array.isArray(req.body.shifts) ? req.body.shifts : []).filter(s => Object.hasOwn(L.SHIFTS, s));
  if (!isDate(date) || date < ymd(new Date())) throw fail(400, 'Vui lòng chọn ngày từ hôm nay trở đi');
  if (!list.length) throw fail(400, 'Vui lòng chọn ít nhất một ca');
  for (const s of list) {
    // đăng ký lại ca từng bị từ chối thì chuyển về chờ duyệt; ca đã có thì giữ nguyên (không trùng ca)
    await pool.query(
      `INSERT INTO shifts (staff_id, work_date, shift, note) VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE status = IF(status = 'rejected', 'pending', status), note = ?`,
      [req.user.id, date, s, note || null, note || null]);
  }
  const [managers] = await pool.query("SELECT id FROM users WHERE role = 'manager'");
  for (const m of managers) {
    await notify(m.id, 'shift', `Yêu cầu đăng ký ca: ${req.user.full_name}`, `${list.map(L.shiftLabel).join(', ')} ngày ${vnDate(date)}${note ? ` – ${note}` : ''}.`);
  }
  res.json({});
});

app.post('/api/shifts/:id', auth('manager'), async (req, res) => {
  const { status } = req.body;
  if (!['approved', 'rejected'].includes(status)) throw fail(400, 'Trạng thái không hợp lệ');
  const [r] = await pool.query("UPDATE shifts SET status = ? WHERE id = ? AND status = 'pending'", [status, req.params.id]);
  if (!r.affectedRows) throw fail(409, 'Yêu cầu này đã được xử lý');
  const [[sh]] = await pool.query('SELECT * FROM shifts WHERE id = ?', [req.params.id]);
  await notify(sh.staff_id, 'shift',
    `${L.shiftLabel(sh.shift)} ngày ${vnDate(sh.work_date)} ${status === 'approved' ? 'đã được duyệt' : 'bị từ chối'}`,
    status === 'approved' ? 'Ca làm đã được cập nhật vào lịch làm việc của bạn.' : 'Vui lòng đăng ký ca khác hoặc liên hệ quản lý.');
  res.json({});
});

// ---------- Thông báo ----------
app.get('/api/notifications', auth(), async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 100', [req.user.id]);
  res.json(rows);
});

app.post('/api/notifications/read', auth(), async (req, res) => {
  await pool.query('UPDATE notifications SET is_read = 1 WHERE user_id = ?', [req.user.id]);
  res.json({});
});

// Quản lý cài đặt nhắc lịch tự động: gửi trước giờ hẹn bao nhiêu tiếng, nội dung nhắn thêm
const reminderSettings = async () => (await pool.query('SELECT hours, message FROM reminder_settings WHERE id = 1'))[0][0];

app.get('/api/reminder', auth('manager'), async (req, res) => res.json(await reminderSettings()));

app.put('/api/reminder', auth('manager'), async (req, res) => {
  const hours = Number(req.body.hours);
  const message = String(req.body.message ?? '').trim();
  if (!Number.isInteger(hours) || hours < 1 || hours > 24) throw fail(400, 'Thời điểm gửi phải từ 1 đến 24 tiếng trước giờ hẹn');
  if (message.length > 255) throw fail(400, 'Nội dung nhắc lịch tối đa 255 ký tự');
  await pool.query('UPDATE reminder_settings SET hours = ?, message = ? WHERE id = 1', [hours, message]);
  res.json({});
});

app.use('/api', (req, res) => res.status(404).json({ error: 'Không tìm thấy' }));
app.use((err, req, res, next) => {
  if (!err.status) console.error(err);
  res.status(err.status || 500).json({ error: err.status ? err.message : 'Lỗi máy chủ, vui lòng thử lại' });
});

// ---------- Nhắc lịch tự động ----------
async function sendReminders() {
  const { hours, message } = await reminderSettings();
  const now = new Date();
  const [rows] = await pool.query(
    `${APPT_SQL} WHERE a.status = 'confirmed' AND a.reminded = 0 AND a.start_at > ? AND a.start_at <= ? GROUP BY a.id`,
    [stamp(now), stamp(new Date(+now + hours * 36e5))]);
  for (const a of rows) {
    const [r] = await pool.query('UPDATE appointments SET reminded = 1 WHERE id = ? AND reminded = 0', [a.id]);
    if (r.affectedRows) await notifyAppt(a, 'reminder', 0, message);
  }
}

// ---------- Dữ liệu mẫu (chỉ tạo khi CSDL còn trống) ----------
async function seed() {
  const [[{ n }]] = await pool.query('SELECT COUNT(*) AS n FROM users');
  if (n) return;
  const pw = await hashPassword('123456');
  await pool.query(
    'INSERT INTO users (role, full_name, email, phone, gender, specialty, experience_years, rating, password_hash) VALUES ?', [[
      ['manager', 'Văn Nguyên', 'admin@hairbook.com', '0900000001', 'Nam', null, null, null, pw],
      ['staff', 'Phú Trọng', 'trong@hairbook.com', '0900000002', 'Nam', 'Chuyên viên cắt tóc', 5, 4.9, pw],
      ['staff', 'Minh Anh', 'minhanh@hairbook.com', '0900000003', 'Nữ', 'Chuyên viên tạo kiểu', 3, 4.8, pw],
      ['staff', 'Gia Huy', 'giahuy@hairbook.com', '0900000004', 'Nam', 'Chuyên viên làm tóc', 4, 4.7, pw],
      ['customer', 'Hồng Hạnh', 'hanh@gmail.com', '0901234567', 'Nữ', null, null, null, pw],
    ]]);
  await pool.query('INSERT INTO services (name, category, description, duration_min, price, image, rating) VALUES ?', [[
    ['Cắt và tạo kiểu', 'Cắt tóc', 'Trải nghiệm dịch vụ cắt tóc chuyên nghiệp, tư vấn kiểu dáng phù hợp với khuôn mặt và phong cách của bạn.', 60, 450000, '/img/cut.png', 4.9],
    ['Cắt tóc nam', 'Cắt tóc', 'Cắt, gội và vuốt sáp tạo kiểu gọn gàng cho phái mạnh.', 30, 150000, '/img/stylist.png', 4.8],
    ['Uốn tóc', 'Làm tóc', 'Uốn xoăn sóng tự nhiên, giữ nếp lâu và hạn chế hư tổn.', 90, 650000, '/img/curl.png', 4.9],
    ['Duỗi tóc', 'Làm tóc', 'Duỗi thẳng suôn mượt, phục hồi độ bóng cho mái tóc.', 90, 600000, '/img/straight.png', 4.9],
    ['Gội & sấy tạo kiểu', 'Làm tóc', 'Gội đầu thư giãn, massage da đầu và sấy tạo kiểu.', 30, 100000, '/img/salon.png', 4.7],
  ]]);
  const [users] = await pool.query('SELECT id, email, role FROM users');
  const idOf = email => users.find(u => u.email === email).id;
  const staffIds = users.filter(u => u.role === 'staff').map(u => u.id);

  // Ca làm 14 ngày tới đã duyệt sẵn để khách đặt lịch được ngay; thêm 2 ca chờ duyệt để demo phần quản lý
  const shifts = [];
  for (let d = 0; d < 14; d++) for (const id of staffIds) for (const s of Object.keys(L.SHIFTS)) shifts.push([id, ymd(addDays(d)), s, 'approved']);
  shifts.push([staffIds[1], ymd(addDays(14)), 'sang', 'pending'], [staffIds[2], ymd(addDays(15)), 'chieu', 'pending']);
  await pool.query('INSERT INTO shifts (staff_id, work_date, shift, status) VALUES ?', [shifts]);

  const [[svc]] = await pool.query("SELECT * FROM services WHERE name = 'Cắt và tạo kiểu'");
  for (const [day, time, status] of [[-1, '10:00', 'completed'], [1, '15:00', 'confirmed']]) {
    const date = ymd(addDays(day));
    const [r] = await pool.query(
      'INSERT INTO appointments (customer_id, staff_id, start_at, end_at, total, deposit, pay_method, status, reminded) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [idOf('hanh@gmail.com'), idOf('trong@hairbook.com'), `${date} ${time}:00`, `${date} ${L.toHHMM(L.toMin(time) + svc.duration_min)}:00`,
        svc.price, L.depositOf(svc.price), 'vietqr', status, day < 0 ? 1 : 0]);
    await pool.query('INSERT INTO appointment_services (appointment_id, service_id, price, duration_min) VALUES (?, ?, ?, ?)',
      [r.insertId, svc.id, svc.price, svc.duration_min]);
  }
  console.log('Đã tạo dữ liệu mẫu – mật khẩu mọi tài khoản: 123456');
}

async function start() {
  const conn = await mysql.createConnection({ ...DB, multipleStatements: true });
  await conn.query(fs.readFileSync(path.join(__dirname, 'db', 'schema.sql'), 'utf8'));
  await conn.end();
  await seed();
  const port = process.env.PORT || 3000;
  await new Promise((resolve, reject) => {
    app.listen(port, error => {
      if (error) reject(error);
      else resolve();
    });
  });
  console.log(`HairBook đang chạy tại http://localhost:${port}`);
  const remind = () => sendReminders().catch(console.error);
  remind();
  setInterval(remind, 60 * 1000);
}

start().catch(e => {
  console.error('Không khởi động được máy chủ:', e.message);
  process.exit(1);
});
