// Kiểm tra các quy tắc tính tiền và khung giờ:  npm test
const test = require('node:test');
const assert = require('node:assert');
const L = require('./public/js/logic.js');

const m = L.toMin;

test('tiền cọc 40% và số tiền còn lại', () => {
  assert.equal(L.depositOf(450000), 180000);
  assert.equal(450000 - L.depositOf(450000), 270000);
  assert.equal(L.depositOf(155000), 62000);
});

test('hoàn cọc: từ 12 tiếng trở lên hoàn 100%, dưới 12 tiếng hoàn 50%', () => {
  assert.equal(L.refundOf(180000, 30), 180000);
  assert.equal(L.refundOf(180000, 12), 180000);
  assert.equal(L.refundOf(180000, 11.99), 90000);
  assert.equal(L.refundOf(180000, 0.5), 90000);
});

test('khung giờ phải nằm gọn trong ca đã duyệt', () => {
  assert.ok(L.isFree(m('09:00'), 60, ['sang'], []));
  assert.ok(L.isFree(m('11:00'), 60, ['sang'], []));          // kết thúc đúng 12:00
  assert.ok(!L.isFree(m('11:30'), 60, ['sang', 'chieu'], [])); // vắt qua giờ nghỉ trưa
  assert.ok(!L.isFree(m('09:00'), 60, ['chieu'], []));         // không đăng ký ca sáng
  assert.ok(!L.isFree(m('09:00'), 60, [], []));                // nghỉ cả ngày
});

test('không trùng lịch hẹn đã có', () => {
  const busy = [[m('10:00'), m('11:00')]];
  assert.ok(!L.isFree(m('09:30'), 60, ['sang'], busy));
  assert.ok(!L.isFree(m('10:30'), 30, ['sang'], busy));
  assert.ok(L.isFree(m('09:00'), 60, ['sang'], busy));  // kết thúc sát lúc lịch kia bắt đầu
  assert.ok(L.isFree(m('11:00'), 60, ['sang'], busy));  // bắt đầu sát lúc lịch kia kết thúc
});

test('lưới khung giờ hiển thị theo ca', () => {
  assert.equal(L.SLOT_TIMES[0], '08:00');
  assert.ok(L.SLOT_TIMES.includes('11:30'));
  assert.ok(!L.SLOT_TIMES.includes('12:00'));
  assert.equal(L.SLOT_TIMES.at(-1), '21:30');
});
