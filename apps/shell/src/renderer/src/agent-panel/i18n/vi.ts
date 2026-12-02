import type { zh } from './zh'

export const vi = {
  title: 'Tác nhân',
  toggle: 'Bảng tác nhân',
  close: 'Đóng bảng tác nhân',
  agentClaude: 'Tác nhân Claude',
  agentCodex: 'Tác nhân Codex',
  agentLabel: 'Tác nhân',
  chooseFolder: 'Chọn thư mục…',
  changeFolder: 'Đổi thư mục',
  noFolder: 'Chọn thư mục mà tác nhân sẽ làm việc.',
  intro:
    '{agent} chạy trên máy tính này bằng tài khoản đăng nhập của chính bạn và làm việc trong thư mục này. Tác nhân sẽ hỏi trước khi chạy lệnh hoặc thay đổi tệp.',
  introCodex:
    '{agent} chạy trên máy tính này bằng tài khoản đăng nhập của chính bạn và làm việc trong thư mục này. Tác nhân có thể thay đổi tệp trong thư mục này và sẽ hỏi trước khi chạy các lệnh không chỉ đọc.',
  placeholder: 'Yêu cầu tác nhân làm việc với các tệp trong thư mục này',
  send: 'Gửi',
  stop: 'Dừng',
  newChat: 'Cuộc trò chuyện mới',
  starting: 'Đang khởi động tác nhân…',
  working: 'Đang làm việc…',
  permissionAsk: 'Tác nhân xin phép',
  allowOnce: 'Cho phép một lần',
  deny: 'Từ chối',
  allowed: 'Đã cho phép',
  denied: 'Đã từ chối',
  dropped: 'Chưa trả lời: lượt đã kết thúc',
  toolRunning: 'Đang chạy',
  toolDone: 'Xong',
  toolFailed: 'Thất bại',
  stopped: 'Đã dừng.',
  ended: 'Tác nhân đã dừng. Tin nhắn tiếp theo của bạn sẽ bắt đầu cuộc trò chuyện mới.',
  editsNote:
    'Tệp đã thay đổi. Các tab Markdown và HTML không có thay đổi chưa lưu sẽ tự làm mới; hãy mở lại các tài liệu khác để thấy thay đổi, và tránh lưu bản đang mở đè lên chúng.',
} satisfies Record<keyof typeof zh, string>
