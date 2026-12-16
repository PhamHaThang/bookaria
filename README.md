# Bookaria - Ứng dụng biên soạn và trải nghiệm sách tương tác AR/AI

Tên đề tài: Phát triển ứng dụng biên soạn và trải nghiệm sách tương tác dựa trên thực tại tăng cường (AR) và trí tuệ nhân tạo (AI).

## Cấu trúc hệ thống (Submodules)

| Thành phần            | Thư mục                  | Vai trò                                                                                | Tài liệu                                                             |
| --------------------- | ------------------------ | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Backend API & Worker  | `bookaria-backend`       | REST API (Express/PostgreSQL), worker tối ưu 3D/AR/PDF, tích hợp AI và benchmark Boki  | [bookaria-backend/README.md](bookaria-backend/README.md)             |
| Studio                | `bookaria-studio`        | Ứng dụng web biên soạn sách, cảnh 3D, luồng tương tác và xuất bản cho tác giả/quản trị | [bookaria-studio/README.md](bookaria-studio/README.md)               |
| Viewer                | `bookaria-viewer`        | Ứng dụng đọc sách 3D và quét AR qua camera cho người đọc                               | [bookaria-viewer/README.md](bookaria-viewer/README.md)               |
| Demo                  | `bookaria-demo`          | Trang xem video giới thiệu quy trình hệ thống (triển khai Cloudflare Pages)            | [bookaria-demo/README.md](bookaria-demo/README.md)                   |
| Worker 3D Generative  | `bookaria-3d-generative` | Dịch vụ sinh mô hình 3D từ ảnh dựa trên Hunyuan3D (Runpod Serverless / local gateway)  | [bookaria-3d-generative/README.md](bookaria-3d-generative/README.md) |
| Dịch vụ giọng đọc TTS | `bookaria-zerotts`       | Dịch vụ Python tạo lời thuyết minh tiếng Việt trên CPU (ZeroTTS)                       | [bookaria-zerotts/README.md](bookaria-zerotts/README.md)             |

## Khởi tạo workspace

Khi clone toàn bộ repo cha kèm các submodule:

```powershell
git clone --recurse-submodules https://github.com/PhamHaThang/bookaria.git
cd bookaria
```

Nếu đã clone repo cha trước đó:

```powershell
git submodule update --init --recursive
```

## Kiểm tra và đồng bộ liên repo

Repo cha hỗ trợ kiểm tra tập trung giữa `bookaria-backend`, `bookaria-studio` và `bookaria-viewer` (không cần cài `node_modules` ở thư mục gốc):

- `pnpm run check:sync`: kiểm tra OpenAPI spec, contract Studio & Viewer, preview runtime, các tệp `src/shared/scene/` dùng chung, vendor hash và phiên bản `zod`/`three`.
- `pnpm run sync`: tự động đồng bộ lại OpenAPI, contract (Studio & Viewer) và preview runtime rồi kiểm tra lại.
- `pnpm run check`: chạy `check:sync` kèm Biome lint và TypeScript typecheck trên cả 3 repo.
- `pnpm run check:submodules`: kiểm tra submodule có thay đổi tracked chưa commit hoặc lệch con trỏ so với repo cha.
- `pnpm run check:all`: chạy đầy đủ đồng bộ, lint/typecheck, build cả 3 repo và kiểm tra submodule.

Bật git hook tự kiểm tra đồng bộ trước khi commit ở repo cha:

```sh
git config core.hooksPath .githooks
```
