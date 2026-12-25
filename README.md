# 🛵 Kẹt Xe Chạy Chấm Công (Morning Rush Arcade)

**Game arcade Windows siêu gọn nhẹ (~1 MB), miễn phí 100%, chơi offline 60 FPS** về nỗi đau kinh điển mỗi sáng của người trẻ Việt Nam: ngủ nướng quá tay → vặn ga lách xe buýt #19, đọc vị Ninja Lead xi-nhan trái rẽ phải, né ổ gà ngập nước, săn **Cà Phê Sữa Đá** & **Bánh Mì Nóng** để quẹt vân tay chấm công kịp **08:30**!

- **Publisher:** Tun's Studio
- **Platform:** Windows 10 / 11 (x64) — Microsoft Store MSIX Desktop Bridge
- **Size:** ~1.0 MB (Native C# x64 WebView2 host + 100% offline Canvas 2D & procedural Web Audio API)
- **Privacy:** 100% Offline, Zero Telemetry, Zero Ads, Zero In-App Purchases ([Privacy Policy](https://mtun2212.github.io/ket-xe-chay-cham-cong/privacy.html))

## ✨ Tính năng chính
- **3 chế độ chơi:** *Chạy Chấm Công 08:30* (4 chặng 2.5 km có mưa rào bất chợt), *Kẹt Xe Vô Tận*, và chế độ đặc biệt *Sáng Noel Vẫn Đi Làm (25/12)*.
- **Điều khiển linh hoạt:** Bàn phím (`←/→/↑/↓` hoặc `A/D/W/S`, `Space` bấm còi / bật Nitro Phin, `P`/`Esc` tạm dừng, `F11` toàn màn hình) hoặc kéo chuột / chạm cảm ứng trực tiếp.
- **Gara 4 dòng xe & 8 thành tựu:** Wave Chiến, Vision Thanh Lịch, Cub 50 Huyền Thoại, Winner X Đua KPI — mở khóa hoàn toàn miễn phí bằng Xu Cà Phê kiếm trong game.
- **Song ngữ tức thì (`VI / EN`)** & âm thanh tổng hợp 100% offline.

## 🛠️ Build & Đóng gói Microsoft Store MSIX
```powershell
# 1. Tạo icon (.ico) & đủ 27 ảnh tài sản Microsoft Store MSIX
python tools\generate_assets.py

# 2. Biên dịch bản chạy Windows x64 (~1 MB)
powershell -ExecutionPolicy Bypass -File tools\Build_Game.ps1

# 3. Đóng gói file .msix & quét Windows Defender
powershell -ExecutionPolicy Bypass -File store_msix\Build_MSIX_Store.ps1
```

## 📄 Giấy phép
Phát hành theo giấy phép [MIT License](LICENSE). Xem thêm [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt).
