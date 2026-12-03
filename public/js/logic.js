// Quy tắc nghiệp vụ dùng chung cho máy chủ (Node) và trình duyệt – theo báo cáo, Chương II
const DEPOSIT_RATE = 0.4;      // đặt cọc 40% tổng tiền dịch vụ
const FREE_CANCEL_HOURS = 12;  // hủy trước 12 tiếng hoàn 100% cọc, sau đó hoàn 50%; đổi lịch chỉ được trước 12 tiếng
const SLOT_STEP = 30;          // các khung giờ cách nhau 30 phút
const SHIFTS = { sang: ['08:00', '12:00'], chieu: ['13:00', '22:00'] }; // giờ ca theo biểu mẫu NV_BM1

const toMin = t => +t.slice(0, 2) * 60 + +t.slice(3, 5);
const toHHMM = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const shiftLabel = s => `Ca ${s === 'sang' ? 'sáng' : 'chiều'} (${SHIFTS[s].join(' – ')})`;
const depositOf = total => Math.round(total * DEPOSIT_RATE);
const refundOf = (deposit, hoursLeft) => (hoursLeft >= FREE_CANCEL_HOURS ? deposit : Math.round(deposit * 0.5));

// Giờ bắt đầu hiển thị cho khách: mỗi 30 phút trong từng ca
const SLOT_TIMES = Object.values(SHIFTS).flatMap(([from, to]) => {
  const out = [];
  for (let m = toMin(from); m < toMin(to); m += SLOT_STEP) out.push(toHHMM(m));
  return out;
});

// Nhân viên rảnh trong [start, start + duration) nếu khoảng đó nằm gọn trong một ca đã duyệt
// và không chồng lên lịch hẹn nào (busy là danh sách [bắt đầu, kết thúc] tính bằng phút)
function isFree(start, duration, shifts, busy) {
  const end = start + duration;
  return shifts.some(s => toMin(SHIFTS[s][0]) <= start && end <= toMin(SHIFTS[s][1]))
    && !busy.some(([from, to]) => from < end && start < to);
}

if (typeof module === 'object') {
  module.exports = { DEPOSIT_RATE, FREE_CANCEL_HOURS, SHIFTS, SLOT_TIMES, toMin, toHHMM, shiftLabel, depositOf, refundOf, isFree };
}
