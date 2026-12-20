# Khởi động HairBook bằng Docker

Docker chạy hai dịch vụ của HairBook gồm ứng dụng Node.js (`app`) và MySQL (`db`). Mở website ở [localhost:3000](http://localhost:3000). Các bước đặt lịch và xem dữ liệu bằng Workbench có trong [README.md](README.md).

## Mở và tắt mỗi lần dùng

1. Mở **Docker Desktop → Containers** và tìm nhóm **hairbook**.
2. Nếu nhóm đang dừng, bấm **Start** ở dòng **hairbook**. Khi hai dịch vụ chạy, mở [localhost:3000](http://localhost:3000).
3. Khi dùng xong, bấm **Stop** ở dòng **hairbook**. Dữ liệu MySQL được lưu trong volume `hairbook_dbdata`, nên lần sau mở lại vẫn dùng được. [Quản lý nhóm container trong Docker Desktop](https://docs.docker.com/desktop/use-desktop/container/#container-actions)

## Tạo nhóm HairBook lần đầu hoặc build lại

Nếu chưa thấy nhóm **hairbook** trong Docker Desktop, mở terminal trong thư mục `hairbook` có file `docker-compose.yml` và chạy:

```bash
docker compose up -d --build
```

Lệnh này cũng dùng để build lại ứng dụng sau khi sửa mã nguồn. Lần đầu dùng volume mới, HairBook tự tạo bảng và thêm dữ liệu mẫu. Mở Workbench bằng kết nối `127.0.0.1:3307` để xem bảng trong schema `hairbook`.

## Tạo lại dữ liệu mẫu

Khi muốn xóa dữ liệu MySQL của bản Docker và tạo lại từ đầu, chạy từng dòng trong thư mục `hairbook`.

```bash
docker compose down --volumes
docker compose up -d --build
```

Dòng đầu xóa volume `hairbook_dbdata` chứa lịch hẹn, tài khoản và dữ liệu đã lưu của bản Docker. Dòng sau tạo bản mới với dữ liệu mẫu. [Tài liệu Docker Compose](https://docs.docker.com/reference/cli/docker/compose/down/)
