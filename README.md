# Đồ án tốt nghiệp - Phát triển ứng dụng biên soạn và trải nghiệm sách tương tác dựa trên thực tại tăng cường và trí tuệ nhân tạo

## Kiểm tra & đồng bộ liên repo

Repo cha hỗ trợ kiểm tra tập trung giữa `bookaria-backend`, `bookaria-studio` và `bookaria-viewer` (không cần cài `node_modules` ở thư mục gốc):

- `pnpm run check:sync` — Kiểm tra OpenAPI spec, contract Studio & Viewer, preview runtime, các tệp `src/shared/scene/` dùng chung, vendor hash và phiên bản `zod`/`three`.
- `pnpm run sync` — Tự động đồng bộ lại OpenAPI, contract (Studio & Viewer) và preview runtime rồi kiểm tra lại.
- `pnpm run check` — Chạy `check:sync` kèm Biome lint & TypeScript typecheck trên cả 3 repo.
- `pnpm run check:submodules` — Kiểm tra submodule có thay đổi tracked chưa commit hoặc lệch con trỏ so với repo cha.
- `pnpm run check:all` — Chạy đầy đủ đồng bộ, lint/typecheck, build cả 3 repo và kiểm tra submodule.

Bật git hook tự kiểm tra đồng bộ trước khi commit ở repo cha:

```sh
git config core.hooksPath .githooks
```
