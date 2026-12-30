# Bookaria — Hướng dẫn sử dụng logo

## Ý tưởng
Hai chữ **OO** trong BOOKARIA là đôi mắt đang nhìn: Bookaria là nơi để đọc và khám phá. Chữ **A** không có thanh ngang giống ngọn núi/trang sách mở. Toàn bộ nét đều một độ dày, hình học thuần.

## Bộ file
| File | Dùng cho |
|---|---|
| `bookaria-wordmark.svg` | Logo chính (ngang): website header, tài liệu |
| `bookaria-stacked.svg` | Logo dọc: poster, bìa, nơi cần tỉ lệ vuông hơn |
| `bookaria-eyes.svg` | Biểu tượng riêng (đôi mắt): avatar, icon, watermark |
| `wordmark/`, `stacked/` | Bản đen / trắng + PNG 1200 px |
| `symbol/` | Bản đen / trắng / vuông, app icon, favicon.ico, bộ icon web/PWA (`head-snippet.html`, `site.webmanifest`) |

## Logo động
- Các GIF ở thư mục gốc có bản đen và trắng cho hiệu ứng chớp mắt và liếc nhìn.
- Trong `logo_anim_intro/`, dùng MP4 `intro` cho mở đầu sáng hoặc tối, `sting` cho đoạn chuyển ngắn và WebM `overlay-alpha` để ghép trên nền trong suốt.
- File `sfx-bookaria-logo-intro.wav` chứa âm thanh mở đầu riêng.
- Dùng `BookariaLogoAnimation.tsx` trong dự án React và Remotion ở 60 fps. Dòng phụ đề tùy chọn ưu tiên BookariaInter, sau đó đến Inter và font hệ thống.

## Màu
- Mực chính: `#111111` (RGB 17,17,17) — trên nền trắng hoặc sáng.
- Nghịch (reversed): trắng `#FFFFFF` trên nền `#111111` hoặc ảnh tối.
- Không dùng gradient, bóng đổ, viền; không đổi màu từng chữ.

## Vùng an toàn & kích thước tối thiểu
- Chừa quanh logo một khoảng bằng chiều cao của chữ **O** (≈ ½ chiều cao chữ hoa).
- Wordmark: rộng tối thiểu **96 px** (màn hình) / **25 mm** (in). Dưới mức đó dùng biểu tượng đôi mắt.
- Biểu tượng đôi mắt: tối thiểu **16 px** (favicon).

## Không được
Kéo giãn, xoay, đổi font, thêm viền/bóng, tách riêng một chữ O, đặt trên nền hoa văn làm giảm tương phản.

## Lưu ý
- Các chữ đã được vẽ thành đường vector (không phụ thuộc font).
- Chưa kiểm tra trùng nhãn hiệu: nên tra cứu cơ sở dữ liệu nhãn hiệu (ví dụ WIPO / cục sở hữu trí tuệ) trước khi đăng ký.
