# HairBook – Website đặt lịch cắt tóc

Đồ án Nhập môn Công nghệ phần mềm – nhóm 12.
Công nghệ: HTML/CSS/JavaScript (không framework) · Node.js (Express) · MySQL 8 · Docker. Giao diện theo bản Figma của nhóm.

## Chạy bằng Docker (khuyên dùng)

```bash
docker compose up -d --build
```

Mở http://localhost:3000. Lần chạy đầu, máy chủ tự tạo các bảng và dữ liệu mẫu (ca làm đã duyệt cho 14 ngày tới).

- Dừng: `docker compose down`
- Xóa sạch dữ liệu để tạo lại dữ liệu mẫu: `docker compose down -v` rồi chạy lại lệnh trên.

## Chạy khi đang phát triển

```bash
docker compose up -d db   # chỉ chạy MySQL (cổng 3307 trên máy)
npm install
npm start                 # http://localhost:3000 – sửa file trong public/ chỉ cần tải lại trang; sửa server.js thì chạy lại
npm test                  # kiểm thử quy tắc tiền cọc, hoàn cọc, khung giờ
```

Xem dữ liệu bằng MySQL Workbench: host `127.0.0.1`, cổng `3307`, user `root`, mật khẩu `root`, schema `hairbook`.
Workbench có thể vẽ sơ đồ ERD từ CSDL (Database → Reverse Engineer) cho phần "Thiết kế cơ sở dữ liệu" của báo cáo.
Mật khẩu `root/root` chỉ dùng để chạy thử trên máy cá nhân.

## Tài khoản mẫu (mật khẩu đều là `123456`)

| Vai trò    | Đăng nhập bằng |
|------------|----------------|
| Khách hàng | `hanh@gmail.com` hoặc `0901234567` |
| Nhân viên  | `trong@hairbook.com` (hoặc mã `NV2`), `minhanh@hairbook.com`, `giahuy@hairbook.com` |
| Quản lý    | `admin@hairbook.com` |

## Chức năng

- **Khách hàng:** đăng ký, đăng nhập; xem và lọc dịch vụ.
  - Đặt lịch 4 bước: chọn dịch vụ → chọn nhân viên hoặc chọn thời gian → xác nhận → thanh toán cọc 40%.
  - Lịch hẹn của tôi: đổi lịch, đổi dịch vụ, hủy lịch (ghi lý do) kèm số tiền hoàn cọc.
  - Trung tâm thông báo, cập nhật tài khoản.
- **Nhân viên:** lịch phục vụ (bắt đầu phục vụ, hoàn thành, khách không đến), đăng ký ca, thông báo.
- **Quản lý:**
  - Lịch hẹn toàn salon: đổi/hủy lịch, xếp lịch mới cho khách không đến, xác nhận đã hoàn cọc, doanh thu hôm nay.
  - Cài đặt nhắc lịch tự động: gửi trước giờ hẹn bao nhiêu tiếng và nội dung nhắn thêm.
  - Duyệt đăng ký ca và xem lịch tuần của nhân viên.
  - Thêm/sửa/xóa dịch vụ.
- **Hệ thống:**
  - Chống đặt trùng lịch: khóa theo nhân viên trong transaction. Đã thử 5 yêu cầu đặt cùng lúc, chỉ 1 yêu cầu thành công.
  - Tự động nhắc lịch cho khách và nhân viên (mặc định trước 3 tiếng, quản lý chỉnh được).
  - Thông báo khi đặt, đổi, hủy lịch, khi hoàn cọc và khi có kết quả đăng ký ca.

## Quy tắc nghiệp vụ đã chọn (những chỗ báo cáo chưa thống nhất)

- Cọc 40% là bắt buộc. Không làm lựa chọn "thanh toán tại salon" ghi ở mục Thiết kế xử lý 1.
- Về thời hạn hủy và đổi lịch (theo Chương II và màn hình Figma; mục Thiết kế xử lý 3 ghi 2 tiếng nên không dùng):
  - Hủy trước giờ hẹn từ 12 tiếng trở lên được hoàn 100% cọc, dưới 12 tiếng hoàn 50%.
  - Đổi lịch hoặc đổi dịch vụ chỉ được khi còn từ 12 tiếng trở lên.
- Lịch được xác nhận và khóa khung giờ ngay khi trả cọc, không chờ quản lý duyệt, nên không thể bị đúp lịch.
- Đổi dịch vụ = hủy lịch cũ (hoàn 100% cọc) rồi đặt lịch mới với tiền cọc mới, theo sơ đồ hoạt động hủy/đổi lịch.
- Khách không đến thì không được hoàn cọc. Nếu khách liên hệ lại muốn dời lịch, quản lý xếp lịch mới và giữ tiền cọc (theo sơ đồ hoạt động xử lý lịch hẹn).
- Giờ ca theo biểu mẫu NV_BM1: sáng 08:00–12:00, chiều 13:00–22:00. Khung giờ cách nhau 30 phút.
- Tất cả các con số trên nằm ở đầu file `public/js/logic.js` để dễ chỉnh.

## Chưa làm

- **Cổng thanh toán thật** (VietQR, MoMo, OnePay) cần tài khoản doanh nghiệp. Hiện tại bấm "Thanh toán" là ghi nhận đã nhận cọc. Tiền hoàn cọc do quản lý chuyển rồi bấm "Đã hoàn cọc".
- **Gửi Email/SMS:** thông báo hiện trong Trung tâm thông báo của website.
- **Ngoài phạm vi bảng yêu cầu:**
  - Đăng nhập Google, quên mật khẩu, bảo mật 2 lớp.
  - Đánh giá sao (điểm hiện tại là số liệu mẫu).
  - Biểu đồ thống kê, cảnh báo quá tải.

## Cấu trúc thư mục

```
server.js            API, đăng nhập, đặt lịch chống trùng, nhắc lịch tự động, dữ liệu mẫu
db/schema.sql        lược đồ CSDL (8 bảng)
public/js/logic.js   quy tắc tiền cọc, hoàn cọc, giờ ca, khung giờ – dùng chung cho máy chủ và trình duyệt
public/js/app.js     tiện ích giao diện, thanh điều hướng, thao tác lịch hẹn
public/              các trang: index, login, register, book, notifications, account,
                     customer/ (home, services, appointments), staff/ (home, shifts), manager/ (home, shifts, services)
public/img/          hình minh họa cắt từ bản Figma
logic.test.js        kiểm thử quy tắc (npm test)
```
