pub fn text<'a>(language: &str, key: &'a str) -> &'a str {
    let vi = language != "en";
    match key {
        "library" => {
            if vi {
                "Thư viện trò chơi"
            } else {
                "Game library"
            }
        }
        "intro" => {
            if vi {
                "Trò chơi của bạn. Một launcher gọn nhẹ."
            } else {
                "Your games. One lightweight launcher."
            }
        }
        "settings" => {
            if vi {
                "Cài đặt"
            } else {
                "Settings"
            }
        }
        "check" => {
            if vi {
                "Kiểm tra cập nhật"
            } else {
                "Check for updates"
            }
        }
        "import" => {
            if vi {
                "Nhập trò chơi"
            } else {
                "Import game"
            }
        }
        "verify" => {
            if vi {
                "Xác minh tệp"
            } else {
                "Verify files"
            }
        }
        "repair" => {
            if vi {
                "Sửa chữa"
            } else {
                "Repair files"
            }
        }
        "install" => {
            if vi {
                "Cài đặt"
            } else {
                "Install"
            }
        }
        "ready" => {
            if vi {
                "Sẵn sàng chơi"
            } else {
                "Ready to play"
            }
        }
        "not-installed" => {
            if vi {
                "Chưa cài đặt"
            } else {
                "Not installed"
            }
        }
        "update" => {
            if vi {
                "Có bản cập nhật"
            } else {
                "Update available"
            }
        }
        "preparing" => {
            if vi {
                "Đang chuẩn bị…"
            } else {
                "Preparing…"
            }
        }
        "downloading" => {
            if vi {
                "Đang tải"
            } else {
                "Downloading"
            }
        }
        "paused" => {
            if vi {
                "Đã tạm dừng"
            } else {
                "Paused"
            }
        }
        "verifying" => {
            if vi {
                "Đang xác minh"
            } else {
                "Verifying files"
            }
        }
        "corrupted" => {
            if vi {
                "Cần sửa chữa"
            } else {
                "Repair required"
            }
        }
        "running" => {
            if vi {
                "Trò chơi đang chạy"
            } else {
                "Game is running"
            }
        }
        "error" => {
            if vi {
                "Không thể hoàn tất thao tác"
            } else {
                "Could not complete the operation"
            }
        }
        "network" | "http" => {
            if vi {
                "Không thể kết nối máy chủ. Kiểm tra kết nối và thử lại."
            } else {
                "Cannot reach the server. Check your connection and try again."
            }
        }
        "disk_space" => {
            if vi {
                "Không đủ dung lượng. Giải phóng dung lượng và thử lại."
            } else {
                "Not enough disk space. Free some space and try again."
            }
        }
        "path_invalid" | "invalid_input" => {
            if vi {
                "Thư mục trò chơi không hợp lệ cho hồ sơ đã chọn."
            } else {
                "The game folder is not valid for the selected profile."
            }
        }
        "checksum" | "manifest" => {
            if vi {
                "Tệp trò chơi cần được xác minh hoặc sửa chữa."
            } else {
                "Game files need verification or repair."
            }
        }
        "permission" | "io" => {
            if vi {
                "Không thể truy cập tệp. Kiểm tra đường dẫn và quyền truy cập."
            } else {
                "Cannot access the files. Check the path and permissions."
            }
        }
        "play" => {
            if vi {
                "Chơi ngay"
            } else {
                "Play now"
            }
        }
        "pause" => {
            if vi {
                "Tạm dừng"
            } else {
                "Pause"
            }
        }
        "resume" => {
            if vi {
                "Tiếp tục"
            } else {
                "Resume"
            }
        }
        "language" => {
            if vi {
                "Ngôn ngữ"
            } else {
                "Language"
            }
        }
        "concurrency" => {
            if vi {
                "Tải đồng thời"
            } else {
                "Concurrent downloads"
            }
        }
        "motion" => {
            if vi {
                "Giảm chuyển động"
            } else {
                "Reduced motion"
            }
        }
        "path" => {
            if vi {
                "Thư mục trò chơi"
            } else {
                "Game folder"
            }
        }
        "choose" => {
            if vi {
                "Chọn thư mục"
            } else {
                "Choose folder"
            }
        }
        "close" => {
            if vi {
                "Đóng"
            } else {
                "Close"
            }
        }
        "diagnostics" => {
            if vi {
                "Chi tiết chẩn đoán"
            } else {
                "Diagnostics"
            }
        }
        "latest" => {
            if vi {
                "Mới nhất"
            } else {
                "Latest"
            }
        }
        "hint" => {
            if vi {
                "Nhập thư mục trò chơi hiện có hoặc cài đặt để bắt đầu."
            } else {
                "Import an existing game folder or install to get started."
            }
        }
        "privacy" => {
            if vi {
                "Không thu thập dữ liệu · Tương thích launcher chính thức"
            } else {
                "No telemetry · Official launcher compatibility"
            }
        }
        "region" => {
            if vi {
                "Máy chủ"
            } else {
                "Server"
            }
        }
        _ => key,
    }
}
