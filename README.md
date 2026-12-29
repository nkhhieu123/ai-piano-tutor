# AI Piano Tutor

Ứng dụng luyện đàn Piano với Piano Roll, bàn phím 88 phím và phát MIDI bằng âm thanh Piano thật.

## Công nghệ

- React 19 + TypeScript + Vite
- Tailwind CSS v4
- Vitest + Testing Library

## Cấu trúc thư mục

```
src/
  components/   UI component tái sử dụng
  pages/        Trang (màn hình) của ứng dụng
  hooks/        React hooks
  services/     Logic không phụ thuộc UI (âm thanh, MIDI, cấu hình…)
  types/        Kiểu dữ liệu dùng chung
  test/         Cấu hình test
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
| `npm test` | Chạy unit test |
| `npm run lint` | Lint bằng oxlint |

## Âm thanh Piano

Âm thanh được phát bằng [Tone.js](https://tonejs.github.io/) `Sampler` với bộ sample
**Salamander Grand Piano** (Alexander Holm, giấy phép CC-BY 3.0). Mặc định tải từ
`https://tonejs.github.io/audio/salamander/`; có thể tự host bằng cách đặt
`VITE_PIANO_SAMPLE_BASE_URL` trỏ tới thư mục chứa các file `A0.mp3`, `C1.mp3`, `Ds1.mp3`, …

## MIDI

- Mở file `.mid/.midi/.kar` (tối đa 5 MB) bằng nút **Mở MIDI…**, hoặc chọn **Bài mẫu**.
- Mỗi nốt được đọc thành `pitch`, `octave`, `startTime`, `duration`, `velocity`, `track`, `hand`.
- Tay trái/phải được xác định theo thứ tự: tên track (Right/Left, RH/LH, Treble/Bass, tay phải/trái…)
  → cao độ trung bình khi có nhiều track → không xác định (file chỉ có 1 track không tên).
- Hai bài mẫu trong `public/midi/` (*Ode to Joy* và *Twinkle Twinkle*, phạm vi công cộng) được tạo bằng
  `npm run generate:sample`.

## Điều khiển phát nhạc

| Điều khiển | Chức năng |
| --- | --- |
| **Phát / Tạm dừng / Tiếp tục** (phím `Space`) | Tạm dừng giữ nguyên vị trí, tiếp tục đúng chỗ đã dừng |
| **⏮** | Phát lại từ đầu |
| **Tốc độ** | 25%–200% (nhấp đúp để về 100%), áp dụng ngay khi đang phát |
| **Âm lượng** | 0–100% cho cả bàn phím và phát MIDI |
| **Thanh tiến độ / cuộn Piano Roll** | Tua tới vị trí bất kỳ |

Khi hết bài, trình phát dừng ở cuối và nút chính chuyển thành **Phát lại**.

## Microphone

- Bấm biểu tượng micro trên thanh công cụ để bật/tắt. Lần đầu trình duyệt sẽ hỏi quyền truy cập.
- Tín hiệu được đọc liên tục qua Web Audio API (`AnalyserNode`, 2048 mẫu/khung), chỉ dùng để phân tích,
  không phát ra loa. Khử vọng/khử ồn/tự chỉnh mức của trình duyệt được tắt để giữ tín hiệu gốc.
- Nếu từ chối quyền: ứng dụng hiển thị hướng dẫn mở lại quyền và nút **Thử lại**.
- Microphone chỉ hoạt động trên `https://` hoặc `localhost`.

## Phân tích âm thanh

Khi microphone bật, `src/services/analysis/` xử lý liên tục luồng mẫu thô (AudioWorklet, khung 4096 mẫu,
bước 512 mẫu) và hiển thị kết quả dưới khu vực thông tin nốt:

| Bước | Cách làm |
| --- | --- |
| Lọc nhiễu nền | Lọc thông cao 25 Hz, cổng nhiễu tự thích nghi theo mức nền |
| Bắt đầu nốt | Spectral flux với ngưỡng thích nghi |
| Kết thúc nốt | Âm tắt về mức nền / giảm 35 dB so với đỉnh, hoặc có nốt mới |
| Tần số | Thuật toán YIN cho nốt đơn, kèm các đỉnh phổ |
| Nốt nhạc | Gộp các khung của một lần đánh, chọn nốt ổn định nhất, kiểm tra âm bội để không nhầm quãng tám |
| Nguồn âm | Độ tập trung và độ ổn định của các đỉnh phổ sau khoảng 0,2 giây |

Giới hạn hiện tại:

- Nốt nhỏ dần chìm vào nhiễu sẽ được tính là kết thúc sớm hơn lúc nhả phím.
- Hai phím cao nhất (B7, C8) chưa đọc được cao độ ổn định và có thể bị nhận là "Không phải piano".
- Âm rất ngắn được ghi "Chưa rõ"; nhạc cụ khác hoặc tiếng bíp có cao độ cố định có thể bị nhận là piano.

## Luyện tập

Bấm **Bắt đầu luyện tập**: bài đứng yên ở nốt cần đánh, đánh đúng mới chuyển sang nốt kế tiếp, đánh sai thì
giữ nguyên và đếm số lần sai. Có thể chọn tay, quay lại nốt trước, bỏ qua, làm lại từ đầu hoặc tua trên Piano Roll.

| Cách nhận nốt | Đặc điểm |
| --- | --- |
| **Đàn MIDI** | Chính xác tuyệt đối từng phím; hợp âm cần giữ đủ các phím cùng lúc. Cần Chrome, Edge hoặc Firefox |
| **Microphone** | Dùng cho đàn thường; kết luận sau khoảng 0,2 giây, phải đúng cả tên nốt và quãng tám |

Lưu ý khi dùng microphone:

- Hợp âm được kiểm tra theo các nốt đã biết trước. Nốt thiếu hoặc sai trùng âm bội của nốt khác (thường là cách
  một quãng tám hoặc quãng năm) có thể không bị phát hiện. Muốn chắc chắn, hãy tập từng tay hoặc dùng đàn MIDI.
- Nên để loa nhỏ hoặc dùng tai nghe. Phím bấm trên màn hình không được tính là đánh đàn.
- Đánh nhanh hơn khoảng 5–6 nốt mỗi giây có thể bị sót nốt.
