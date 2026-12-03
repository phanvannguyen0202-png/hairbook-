// Tiện ích giao diện dùng chung cho mọi trang (nạp sau logic.js)
const $ = (s, el = document) => el.querySelector(s);
const params = new URLSearchParams(location.search);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const money = n => Number(n || 0).toLocaleString('vi-VN') + 'đ';
const dmy = s => `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;
const hm = s => s.slice(11, 16);
const weekday = s => new Date(s.slice(0, 10) + 'T00:00').toLocaleDateString('vi-VN', { weekday: 'long' });
const hoursUntil = s => (new Date(s.replace(' ', 'T')) - Date.now()) / 36e5;
const ymd = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const initials = name => name.trim().split(/\s+/).slice(-2).map(w => w[0]).join('').toUpperCase();

const ROLE = { customer: 'Khách hàng', staff: 'Nhân viên', manager: 'Quản lý' };
const STATUS = {
  confirmed: ['Đã xác nhận', 'purple'], in_service: ['Đang phục vụ', 'blue'], completed: ['Đã hoàn thành', 'green'],
  cancelled: ['Đã hủy', 'red'], no_show: ['Khách không đến', 'gray'],
};
const SHIFT_STATUS = { pending: ['Chờ duyệt', 'yellow'], approved: ['Đã duyệt', 'green'], rejected: ['Từ chối', 'red'] };
const PAY = { vietqr: 'Chuyển khoản VietQR', momo: 'Ví điện tử MoMo', card: 'Thẻ ATM / Visa / Master' };
const badge = s => `<span class="badge ${STATUS[s][1]}">${STATUS[s][0]}</span>`;
const refundText = a => a.refund_status === 'none' ? '' : ` · Hoàn cọc ${money(a.refund_amount)} (${a.refund_status === 'done' ? 'đã hoàn' : 'chờ xử lý'})`;
const cancelText = a => a.cancel_reason ? `<p class="small muted">Lý do hủy: ${esc(a.cancel_reason)}</p>` : '';

// Gọi API; lỗi được ném ra kèm thông báo tiếng Việt từ máy chủ, hết phiên thì về màn hình chờ
async function api(path, body, method) {
  const res = await fetch('/api' + path, {
    method: method || (body ? 'POST' : 'GET'),
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) location.href = '/';
  if (!res.ok) throw Object.assign(new Error(data.error || 'Có lỗi xảy ra, vui lòng thử lại'), { status: res.status });
  return data;
}

function toast(msg, ok = false) {
  document.querySelector('.toast')?.remove();
  document.body.insertAdjacentHTML('beforeend', `<div class="toast ${ok ? 'ok' : ''}" role="status">${esc(msg)}</div>`);
  setTimeout(() => document.querySelector('.toast')?.remove(), 3500);
}
// Mọi lỗi API chưa được xử lý riêng đều hiện thành thông báo
window.addEventListener('unhandledrejection', e => {
  e.preventDefault();
  toast(e.reason?.message || 'Có lỗi xảy ra');
});

// Bộ biểu tượng nét mảnh (Feather Icons, giấy phép MIT)
const ICONS = {
  home: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
  bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  scissors: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/><line x1="8.12" y1="8.12" x2="12" y2="12"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
  search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  left: '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
  right: '<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>',
  star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
  shuffle: '<polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/>',
  wind: '<path d="M9.59 4.59A2 2 0 1 1 11 8H2m10.59 11.41A2 2 0 1 0 14 16H2m15.73-8.27A2.5 2.5 0 1 1 19.5 12H2"/>',
  info: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
  pin: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
  eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
  play: '<polygon points="5 3 19 12 5 21 5 3"/>',
  edit: '<path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/>',
  trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  cart: '<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>',
  briefcase: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
  trend: '<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
};
const icon = (name, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

// Phần tử tĩnh có data-icon được gắn biểu tượng; nút data-eye bật/tắt hiện mật khẩu
document.querySelectorAll('[data-icon]').forEach(el => el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon)));
document.addEventListener('click', e => {
  const b = e.target.closest('[data-eye]');
  if (!b) return;
  const input = b.previousElementSibling;
  input.type = input.type === 'password' ? 'text' : 'password';
});

const NAV = {
  customer: [['/customer/home.html', 'Trang chủ', 'home'], ['/customer/services.html', 'Dịch vụ', 'scissors'],
    ['/customer/appointments.html', 'Lịch hẹn', 'calendar'], ['/notifications.html', 'Thông báo', 'bell'], ['/account.html', 'Tài khoản', 'user']],
  staff: [['/staff/home.html', 'Lịch phục vụ', 'calendar'], ['/staff/shifts.html', 'Đăng ký ca', 'clock'],
    ['/notifications.html', 'Thông báo', 'bell'], ['/account.html', 'Hồ sơ cá nhân', 'user']],
  manager: [['/manager/home.html', 'Lịch hẹn', 'calendar'], ['/manager/shifts.html', 'Lịch nhân viên', 'users'],
    ['/manager/services.html', 'Dịch vụ', 'scissors'], ['/notifications.html', 'Thông báo', 'bell'], ['/account.html', 'Tài khoản', 'user']],
};

// Dựng thanh bên + thanh trên quanh <main id="main">, chuyển hướng nếu sai vai trò. Trả về người dùng hiện tại
async function layout(role) {
  const me = await api('/me');
  if (role && me.role !== role) {
    location.href = me.home;
    return new Promise(() => {});
  }
  document.body.classList.add('app');
  document.body.insertAdjacentHTML('afterbegin', `
    <aside class="side">
      <a class="brand" href="${me.home}">Hairbook<small>${ROLE[me.role]}</small></a>
      <nav>${NAV[me.role].map(([href, label, ic]) => `<a href="${href}" class="${location.pathname === href ? 'on' : ''}">${icon(ic)}${label}</a>`).join('')}</nav>
      ${me.role === 'customer' ? `<a class="btn primary cta" href="/book.html">${icon('calendar')}Đặt lịch ngay</a>` : ''}
      <button class="logout" id="logout">${icon('logout')}Đăng xuất</button>
    </aside>
    <div class="wrap">
      <header class="top">
        <label class="search">${icon('search')}<input id="search" placeholder="Tìm kiếm..." aria-label="Tìm kiếm"></label>
        <a class="bell" href="/notifications.html" title="Thông báo">${icon('bell')}${me.unread ? `<b>${me.unread}</b>` : ''}</a>
        <div class="me"><b>${esc(me.full_name)}</b><small>${ROLE[me.role]}</small></div>
        <span class="avatar">${esc(initials(me.full_name))}</span>
      </header>
    </div>`);
  $('.wrap').append($('#main'));
  $('#logout').onclick = async () => { await api('/logout', {}); location.href = '/'; };
  // Trang có window.onSearch thì lọc ngay tại chỗ; trang khác (của khách) nhấn Enter để tìm dịch vụ
  $('#search').oninput = e => window.onSearch?.(e.target.value.trim().toLowerCase());
  $('#search').onkeydown = e => {
    if (e.key === 'Enter' && !window.onSearch && me.role === 'customer') location.href = '/customer/services.html?q=' + encodeURIComponent(e.target.value.trim());
  };
  return me;
}

// Nhóm nút lọc dạng "chip"
function tabs(el, onChange) {
  el.onclick = e => {
    const b = e.target.closest('[data-tab]');
    if (!b) return;
    el.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === b));
    onChange(b.dataset.tab);
  };
}

// ---------- Thao tác trên lịch hẹn (dùng ở trang khách, nhân viên, quản lý) ----------
let APPTS = [];

// Nút đổi/hủy lịch theo chính sách 12 tiếng. Quản lý không có "Đổi dịch vụ" (việc đó cần khách thanh toán cọc mới)
function customerActions(a, byManager = false) {
  // Khách không đến nhưng liên hệ lại muốn dời lịch: quản lý xếp lịch mới
  if (byManager && a.status === 'no_show') return `<a class="btn sm" href="/book.html?reschedule=${a.id}">${icon('calendar')} Xếp lịch mới</a>`;
  const h = hoursUntil(a.start_at);
  if (a.status !== 'confirmed' || h <= 0) return '';
  const change = h >= FREE_CANCEL_HOURS
    ? `<a class="btn sm" href="/book.html?reschedule=${a.id}">${icon('calendar')} Đổi lịch</a>`
      + (byManager ? '' : `<a class="btn sm" href="/book.html?change=${a.id}">${icon('scissors')} Đổi dịch vụ</a>`)
    : '<span class="muted small">Đã quá hạn đổi lịch (trước 12 tiếng)</span>';
  return change + `<button class="btn ghost-red sm" data-cancel="${a.id}">${icon('x')} Hủy lịch</button>`;
}

// Nút cập nhật trạng thái phục vụ của nhân viên/quản lý
function serveActions(a) {
  const today = a.start_at.slice(0, 10) === ymd();
  if (a.status === 'confirmed' && today) {
    return `<button class="btn primary sm" data-status="in_service" data-id="${a.id}">${icon('play')} Bắt đầu phục vụ</button>`
      + (hoursUntil(a.start_at) <= 0 ? `<button class="btn sm" data-status="no_show" data-id="${a.id}">Khách không đến</button>` : '');
  }
  if (a.status === 'in_service') return `<button class="btn green sm" data-status="completed" data-id="${a.id}">${icon('check')} Hoàn thành</button>`;
  return '';
}

document.addEventListener('click', async e => {
  const cancel = e.target.closest('[data-cancel]');
  const status = e.target.closest('[data-status]');
  if (cancel) {
    const a = APPTS.find(x => x.id === +cancel.dataset.cancel);
    const h = hoursUntil(a.start_at);
    const msg = `Hủy lịch hẹn ${a.code} (${a.services}, ${hm(a.start_at)} ${dmy(a.start_at)})?\n\n`
      + `Theo chính sách, bạn được hoàn ${money(refundOf(a.deposit, h))} (${h >= FREE_CANCEL_HOURS ? '100%' : '50%'} tiền cọc ${money(a.deposit)}).`;
    const reason = prompt(`${msg}\n\nNhập lý do hủy (không bắt buộc) rồi bấm OK để xác nhận hủy:`, '');
    if (reason === null) return;
    const r = await api(`/appointments/${a.id}/cancel`, { reason });
    toast(`Đã hủy lịch. Tiền hoàn cọc ${money(r.refund)} đang chờ xử lý.`, true);
    window.refresh ? window.refresh() : location.reload();
  } else if (status) {
    if (status.dataset.status === 'no_show' && !confirm('Xác nhận khách không đến? Lịch hẹn sẽ không được hoàn cọc.')) return;
    await api(`/appointments/${status.dataset.id}/status`, { status: status.dataset.status });
    toast('Đã cập nhật trạng thái lịch hẹn', true);
    window.refresh?.();
  }
});
