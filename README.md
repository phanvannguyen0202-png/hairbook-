# HairBook – Website đặt lịch cắt tóc

Đồ án Nhập môn Công nghệ phần mềm – nhóm 12.
Công nghệ: HTML/CSS/JavaScript (không framework) · Node.js (Express) · MySQL 8 · Docker. Giao diện theo bản Figma của nhóm.

## Hướng dẫn sử dụng HairBook

Mở [localhost:3000](http://localhost:3000). Ở trang đầu, chọn vai trò rồi đăng nhập. Mật khẩu của các tài khoản mẫu trên website là `123456`.

Nếu website đang tắt, mở **Docker Desktop → Containers** và bấm **Start** tại nhóm **hairbook**. Nếu chưa có nhóm, xem [hướng dẫn tạo nhóm HairBook bằng Docker](KHOI-DONG.md).

| Vai trò | Tài khoản mẫu |
| --- | --- |
| Khách hàng | `hanh@gmail.com` hoặc `0901234567` |
| Nhân viên | `trong@hairbook.com` hoặc mã `NV2`. Có thể dùng thêm `minhanh@hairbook.com` hoặc `giahuy@hairbook.com`. |
| Quản lý | `admin@hairbook.com` |

### Khách hàng

1. Chọn **Khách hàng** và đăng nhập. Có thể bấm **Đăng ký ngay** để tạo tài khoản khách hàng mới.
2. Bấm **Đặt lịch ngay**. Chọn dịch vụ, rồi chọn **Chọn nhân viên** hoặc **Chọn thời gian** để tìm khung giờ trống.
3. Kiểm tra dịch vụ, ngày giờ, nhân viên và tổng chi phí. Đánh dấu ô xác nhận rồi bấm **Xác nhận đặt lịch**.
4. Chọn phương thức thanh toán và bấm **Thanh toán** để ghi nhận tiền cọc 40% trong bản mô phỏng. Màn hình thành công hiển thị mã lịch hẹn.
5. Vào **Lịch hẹn** để xem lại lịch. Tại đây có thể đổi lịch, đổi dịch vụ hoặc hủy lịch theo thời hạn của hệ thống. Kết quả được gửi vào **Thông báo**. Có thể chỉnh thông tin cá nhân trong **Tài khoản**.

### Nhân viên

1. Chọn **Nhân viên** và đăng nhập. Vào **Lịch phục vụ**, dùng các mục **Hôm nay**, **Sắp tới** hoặc **Tất cả** để tìm lịch đã được phân công.
2. Bấm **Bắt đầu phục vụ** khi tiếp khách và **Hoàn thành** sau khi xong. Khi đã đến giờ hẹn, có thể chọn **Khách không đến** nếu phù hợp.
3. Vào **Đăng ký ca**, chọn ngày và ca rồi bấm **Gửi đăng ký**. Xem kết quả duyệt trong **Thông báo**.

### Quản lý

1. Chọn **Quản lý** và đăng nhập. Trong **Quản lý lịch hẹn**, dùng **Hôm nay**, **Sắp tới**, **Chờ hoàn cọc** hoặc **Tất cả** để xem lịch của salon và thực hiện các thao tác có sẵn cho từng lịch.
2. Ở mục **Chờ hoàn cọc**, bấm **Đã hoàn cọc** sau khi đã hoàn tiền cho khách. Doanh thu hôm nay dựa trên các lịch đã hoàn thành.
3. Vào **Lịch nhân viên** để xem lịch tuần và bấm **Duyệt** hoặc **Từ chối** một yêu cầu đăng ký ca.
4. Vào **Dịch vụ** để thêm, sửa hoặc xóa dịch vụ. Trong **Quản lý lịch hẹn**, dùng **Nhắc lịch tự động** để chỉnh thời điểm và nội dung nhắc, rồi bấm **Lưu cài đặt**.

Để thử toàn bộ quy trình, đặt một lịch bằng tài khoản khách hàng và chọn nhân viên Trọng nếu có khung giờ trống. Sau đó đăng xuất, dùng tài khoản Trọng để xem lịch được phân công, rồi dùng tài khoản quản lý để kiểm tra lịch ở mục **Tất cả**.

## Xem dữ liệu trong MySQL Workbench

1. Ở màn hình **MySQL Connections**, mở kết nối **HairBook Docker**. Để tạo kết nối này, bấm **+**, chọn **Standard (TCP/IP)** và nhập host `127.0.0.1`, cổng `3307`, tài khoản `root` và mật khẩu `root` của bản Docker mẫu. Bấm **Test Connection → OK**, rồi mở kết nối vừa tạo. [Tạo kết nối trong MySQL Workbench](https://dev.mysql.com/doc/workbench/en/wb-mysql-connections-new.html)
2. Bấm **Refresh** cạnh **Schemas**, rồi mở **hairbook → Tables**. Nếu thư mục **Tables** đang trống, khởi động HairBook một lần để ứng dụng tạo các bảng và dữ liệu mẫu, rồi làm mới **Schemas**.
3. Nhấp chuột phải vào bảng `appointments` và chọn **Select Rows - Limit 1000** để xem lịch vừa đặt. Đối chiếu giờ hẹn ở cột `start_at`, tiền cọc ở `deposit` và trạng thái ở `status`. Bảng `services` chứa danh sách dịch vụ và bảng `shifts` chứa ca làm.

Có thể dùng **Database → Reverse Engineer** trong Workbench để tạo sơ đồ ERD từ schema `hairbook`.

## Nền tảng kỹ thuật

| Mục trong báo cáo | Cách dùng với HairBook |
| --- | --- |
| HTML, CSS và JavaScript | Mở website trong trình duyệt để chọn dịch vụ, khung giờ và xem tổng tiền cùng số tiền đặt cọc. Xem mã giao diện ở [trang đặt lịch](public/book.html), [CSS](public/css/) và [JavaScript](public/js/). |
| Node.js và Express | Khi khách đặt lịch, giao diện gửi yêu cầu `POST /api/appointments` để máy chủ kiểm tra khung giờ và lưu lịch. Xem [server.js](server.js). |
| MySQL | Dùng Workbench để xem lịch trong bảng `appointments`, dịch vụ trong bảng `services` và ca làm trong bảng `shifts`. Xem [lược đồ cơ sở dữ liệu](db/schema.sql). |
| Docker và Docker Compose | Với bản chạy bằng Docker, mở **Containers** trong Docker Desktop để xem hai dịch vụ `app` và `db` của HairBook. Mở giao diện ở [localhost:3000](http://localhost:3000). Xem [cấu hình Docker Compose](docker-compose.yml). |
| Figma | Mở bản thiết kế Figma của nhóm và đối chiếu các màn hình chọn vai trò, đăng nhập và đặt lịch với website. Xem [hình minh họa dùng trong dự án](public/img/). |
| Git, GitHub và Visual Studio Code | Trong Visual Studio Code, chọn **File → Open Folder** để mở thư mục `hairbook`. Mở **Source Control** để xem các file đã thay đổi. Mở kho dự án trên GitHub để xem lịch sử commit. |

Khi trình bày đồ án, có thể minh họa ba bước liên tiếp. Đặt thử một lịch trên giao diện, chỉ ra API tiếp nhận lịch hẹn trong `server.js`, rồi mở bảng `appointments` trong Workbench để xem bản ghi tương ứng.

## Hoạt động tự động

- Chống đặt trùng lịch bằng khóa theo nhân viên trong giao dịch cơ sở dữ liệu. Khi thử 5 yêu cầu đặt cùng lúc, chỉ 1 yêu cầu thành công.
- Tự động nhắc lịch cho khách và nhân viên. Thời điểm mặc định là trước giờ hẹn 3 tiếng và quản lý có thể chỉnh.
- Gửi thông báo trong website khi đặt, đổi hoặc hủy lịch, khi hoàn cọc và khi có kết quả đăng ký ca.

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
logic.test.js        kiểm thử quy tắc
```
