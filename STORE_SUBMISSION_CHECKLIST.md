# Microsoft Store Submission Checklist — Kẹt Xe Chạy Chấm Công v1.2.0

Tài liệu kiểm tra tiêu chuẩn đăng tải trò chơi miễn phí **Kẹt Xe Chạy Chấm Công** lên **Microsoft Store** (Windows 10/11 x64 — định dạng **MSIX Desktop Bridge**, Publisher **Tun's Studio**).

## 1. Hạng mục kỹ thuật, bảo mật & pháp lý đã tự kiểm định đạt chuẩn
- [x] **Siêu gọn nhẹ (~1 MB)**: Native C# x64 WebView2 host (`KetXeChayChamCong.exe` ~18 KB) + toàn bộ trò chơi Canvas 2D & âm thanh tổng hợp Web Audio API chạy 100% cục bộ.
- [x] **PE Security & Manifest (`host/app.manifest`)**: `asInvoker`, `uiAccess="false"`, `dpiAwareness=PerMonitorV2`, `longPathAware=true`, `x64`, `ASLR`, `DEP/NX`, `HighEntropyVA`, không dùng UPX.
- [x] **Quét mã độc Windows Defender (`MpCmdRun.exe`)**: 0 mối đe dọa trên cả EXE và gói `.msix`.
- [x] **Tương thích thư mục chỉ đọc `WindowsApps` & 100% Offline Testable (Policy 10.2.3 & 10.3)**:
  - Mọi dữ liệu lưu cục bộ (điểm cao, Xu Cà Phê, xe mở khóa, thành tựu, âm thanh, WebView2 profile) ghi vào `AppData\Local\KetXeChayChamCong`.
  - Xem & xóa sạch dữ liệu dễ dàng trong nút **Quyền riêng tư (Privacy)** ngay trên màn hình chính.
- [x] **Không quảng cáo, không nạp tiền, không theo dõi (Zero Telemetry)**: Toàn bộ 4 dòng xe & 10 thành tựu mở khóa miễn phí 100%; nút *Buy Me a Coffee* hoàn toàn tự nguyện không khóa tính năng (tuân thủ Policy 10.8.7).
- [x] **Bộ tài sản MSIX hoàn chỉnh (`store_msix\`)**: `AppxManifest.xml` (4-part version `1.2.0.0`, `vi-VN` & `en-US`, chỉ `runFullTrust`), đủ 27 ảnh PNG logo/tile/splash + 7 ảnh chụp màn hình 1920×1080 (`store_msix\Listing\screenshots\`).
- [x] **Privacy Policy URL & Landing Page (`docs/privacy.html`)**: Sẵn sàng trên GitHub Pages (`https://mtun2212.github.io/ket-xe-chay-cham-cong/privacy.html`).

## 2. Quy trình hoàn tất nộp lên Microsoft Partner Center
1. Vào **Microsoft Partner Center → Apps and games → New product → MSIX or PWA app**, giữ tên **Kẹt Xe Chạy Chấm Công** (hoặc tên dự phòng trong `store_msix\Listing\STORE_LISTING_COPY.md`).
2. Vào **Product management → Product Identity**, đối chiếu `Package/Identity/Name` với `store_msix\AppxManifest.xml` (mặc định đang đặt `TunsStudio.KetXeChayChamCong`). Nếu Partner Center cấp chuỗi Name khác, sửa đúng 1 dòng đó rồi chạy lại `powershell -ExecutionPolicy Bypass -File store_msix\Build_MSIX_Store.ps1` (mất 2 giây!).
3. Upload `release\KetXeChayChamCong_v1.2.0_x64.msix` + ảnh icon `store_msix\Assets\StoreListing_Icon_300x300.png` + ảnh screenshots `store_msix\Listing\screenshots\*.png`, dán mô tả từ `store_msix\Listing\STORE_LISTING_COPY.md`, dán Privacy Policy URL `https://mtun2212.github.io/ket-xe-chay-cham-cong/privacy.html`, chọn **Free (\$0)**, khai **Age Rating (IARC → Everyone/3+)** rồi bấm **Submit to the Store**!
