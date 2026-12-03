-- Lược đồ CSDL HairBook (MySQL 8). Máy chủ tự chạy file này khi khởi động.

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  role ENUM('customer', 'staff', 'manager') NOT NULL,
  full_name VARCHAR(100) NOT NULL,
  email VARCHAR(120) NOT NULL UNIQUE,
  phone VARCHAR(15) UNIQUE,
  gender ENUM('Nam', 'Nữ', 'Khác'),
  birthday DATE,
  password_hash VARCHAR(200) NOT NULL,
  specialty VARCHAR(100),       -- nhân viên: tay nghề
  experience_years TINYINT,     -- nhân viên: số năm kinh nghiệm
  rating DECIMAL(2, 1),         -- nhân viên: điểm đánh giá hiển thị cho khách
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sessions (
  token CHAR(64) PRIMARY KEY,
  user_id INT NOT NULL,
  expires_at DATETIME NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS services (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  category VARCHAR(50) NOT NULL,
  description TEXT,
  duration_min INT NOT NULL,
  price INT NOT NULL,           -- đồng
  image VARCHAR(255),
  rating DECIMAL(2, 1),
  active TINYINT(1) NOT NULL DEFAULT 1   -- "xóa" = ẩn, để giữ lịch sử lịch hẹn
);

-- Đăng ký ca của nhân viên, quản lý duyệt. Mỗi nhân viên chỉ có một bản ghi cho mỗi ca/ngày (không trùng ca)
CREATE TABLE IF NOT EXISTS shifts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  staff_id INT NOT NULL,
  work_date DATE NOT NULL,
  shift ENUM('sang', 'chieu') NOT NULL,
  status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
  note VARCHAR(255),
  UNIQUE KEY uq_shift (staff_id, work_date, shift),
  FOREIGN KEY (staff_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS appointments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  customer_id INT NOT NULL,
  staff_id INT NOT NULL,
  start_at DATETIME NOT NULL,
  end_at DATETIME NOT NULL,
  total INT NOT NULL,           -- tổng tiền dịch vụ
  deposit INT NOT NULL,         -- tiền cọc 40% đã thanh toán
  pay_method ENUM('vietqr', 'momo', 'card') NOT NULL,
  status ENUM('confirmed', 'in_service', 'completed', 'cancelled', 'no_show') NOT NULL DEFAULT 'confirmed',
  refund_amount INT NOT NULL DEFAULT 0,
  refund_status ENUM('none', 'pending', 'done') NOT NULL DEFAULT 'none',
  reminded TINYINT(1) NOT NULL DEFAULT 0,
  note VARCHAR(255),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  cancelled_at DATETIME,
  cancel_reason VARCHAR(255),
  INDEX idx_staff_time (staff_id, start_at),
  FOREIGN KEY (customer_id) REFERENCES users(id),
  FOREIGN KEY (staff_id) REFERENCES users(id)
);

-- Một lịch hẹn có thể gồm nhiều dịch vụ; lưu giá và thời lượng tại thời điểm đặt
CREATE TABLE IF NOT EXISTS appointment_services (
  appointment_id INT NOT NULL,
  service_id INT NOT NULL,
  price INT NOT NULL,
  duration_min INT NOT NULL,
  PRIMARY KEY (appointment_id, service_id),
  FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE CASCADE,
  FOREIGN KEY (service_id) REFERENCES services(id)
);

-- Nhắc lịch tự động: gửi trước giờ hẹn bao nhiêu tiếng và nội dung nhắn thêm (quản lý cài đặt)
CREATE TABLE IF NOT EXISTS reminder_settings (
  id TINYINT PRIMARY KEY,
  hours TINYINT NOT NULL,
  message VARCHAR(255) NOT NULL
);
INSERT IGNORE INTO reminder_settings (id, hours, message) VALUES (1, 3, 'Vui lòng có mặt trước 10–15 phút. Hỗ trợ: 1900 8888.');

CREATE TABLE IF NOT EXISTS notifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  type ENUM('booking', 'reminder', 'change', 'cancel', 'refund', 'shift') NOT NULL,
  title VARCHAR(200) NOT NULL,
  body TEXT,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
