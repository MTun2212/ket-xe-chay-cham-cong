# 🛵 Kẹt Xe Chạy Chấm Công (Morning Rush Arcade)

**Game arcade Windows siêu gọn nhẹ (~1 MB), miễn phí 100%, chơi offline 60 FPS** về nỗi đau kinh điển mỗi sáng của người trẻ Việt Nam: ngủ nướng quá tay → vặn ga lách xe buýt #19, đọc vị Ninja Lead xi-nhan trái rẽ phải, né ổ gà ngập nước, săn **Cà Phê Sữa Đá** & **Bánh Mì Nóng** để quẹt vân tay chấm công kịp **08:30**!

- **Publisher:** Tun's Studio
- **Platform:** Windows 10 / 11 (x64) — Microsoft Store MSIX Desktop Bridge
- **Size:** ~1.0 MB (Native C# x64 WebView2 host + 100% offline Canvas 2D & procedural Web Audio API)
- **Privacy:** 100% Offline, Zero Telemetry, Zero Ads, Zero In-App Purchases ([Privacy Policy](https://mtun2212.github.io/ket-xe-chay-cham-cong/privacy.html))

## ✨ Tính năng chính (v1.2.0 — Phố Hà Nội Sôi Động, Nghị Định 168 & Buy Me a Coffee)
- **3 chế độ chơi:** *Chạy Chấm Công 08:30* (4 chặng 2.5 km), *Kẹt Xe Vô Tận (Cấp Số Nhân)*, và *Sáng Noel Vẫn Đi Làm (25/12)*.
- **6+ kịch bản hài hước chuẩn giao thông Việt Nam (đều trừ điểm nếu vi phạm):**
  1. **Leo vỉa hè** (chạy lên lề né kẹt xe → người đi bộ la ó, trừ điểm liên tục & ăn Camera AI).
  2. **Vượt đèn đỏ** (trừ -450đ + ước tính phạt Nghị định 168; dừng đúng vạch ăn +180đ gương mẫu).
  3. **Vượt đèn vàng** (trừ -220đ + dồn toa phanh gấp).
  4. **Bị phạt nguội** (Camera AI 4K chớp flash `TÁCH!` khi quá tốc độ 50 km/h, leo lề hoặc vượt đèn).
  5. **Bị CSGT thổi còi bắt dừng xe, lập biên bản** (bấm `Space` ký biên bản để chạy tiếp).
  6. **Va chạm Anh Xăm Trổ đi SH** — dừng xe với câu phốt huyền thoại *"Mày biết bố mày là ai không?!"* (nhấn `Space` liên tục xin lỗi đại ca!).
  7. **Đặc sản bổ sung:** Ninja Lead xi-nhan trái rẽ phải, Shipper vừa chạy vừa xem map, Boss Chó Vàng chạy ngang đường & Xe Buýt #19!
- **Độ khó tăng theo cấp số nhân** (`x1.0 → x2.8 → x5.0+` hiển thị trực tiếp trên HUD).
- **Điều khiển linh hoạt:** Bàn phím (`←/→/↑/↓` hoặc `A/D/W/S`, `Space` bấm còi / bật Nitro Phin / xin lỗi, `P`/`Esc` tạm dừng, `F11` toàn màn hình) hoặc kéo chuột / cảm ứng.
- **Gara 4 dòng xe & 10 thành tựu:** Wave Chiến, Vision Thanh Lịch, Cub 50 Huyền Thoại, Winner X Đua KPI — mở khóa hoàn toàn miễn phí bằng Xu Cà Phê.
- **Nhạc nền vui nhộn & Âm thanh phố Hà Nội:** Nhạc nền 4 nhạc cụ giai điệu ngũ cung vui tươi kết hợp tiếng còi xe máy, còi hơi xe buýt, còi giục đèn đỏ & hiệu ứng xe lướt qua âm thanh nổi 100% offline (có nút bật/tắt riêng *Nhạc vui* & *Phố Hà Nội*).
- **Ủng hộ tác giả (Buy Me a Coffee):** Nút tự nguyện mời cà phê (100% không khóa tính năng hay bán vật phẩm).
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
