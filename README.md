# AI Piano Tutor

Ứng dụng luyện đàn Piano với Piano Roll, bàn phím 88 phím và phát MIDI bằng âm thanh Piano thật.

## Công nghệ

- React 19 + TypeScript + Vite
- Tailwind CSS v4

## Cấu trúc thư mục

```
src/
  components/   UI component tái sử dụng
  pages/        Trang (màn hình) của ứng dụng
  hooks/        React hooks
  services/     Logic không phụ thuộc UI (âm thanh, MIDI, cấu hình…)
  types/        Kiểu dữ liệu dùng chung
```

## Bắt đầu

```bash
npm install
cp .env.example .env.local   # tuỳ chọn
npm run dev                  # http://localhost:5173
```

## Scripts

| Lệnh | Mô tả |
| --- | --- |
| `npm run dev` | Chạy dev server |
| `npm run build` | Kiểm tra TypeScript và build production |
| `npm run lint` | Lint bằng oxlint |
