// View cây gia phả trên điện thoại: mở cây ở mức vừa chiều ngang nhất có
// thể mà vẫn đọc được gốc Thủy tổ–đời đầu, thay vì phóng 90–100% rồi bắt
// kéo ngang dài. Chỉ tính toán để test bằng Node.

export const DT_BE_RONG_TOI_DA = 640; // dưới mức này coi là điện thoại
export const DT_SCALE_TOI_THIEU = 0.03; // thu đủ để "Vừa màn hình" ôm hết cây mở hết
export const DT_SCALE_MO_CAY_SAN = 0.34; // sàn đọc được khi mới mở (đời 1–4 gọn)
export const DT_SCALE_MO_CAY_TRAN = 0.8;

export function laDienThoai(beRongPx: number): boolean {
  return beRongPx > 0 && beRongPx < DT_BE_RONG_TOI_DA;
}

/**
 * Mức phóng khi mở cây trên điện thoại: vừa chiều ngang nếu cây hẹp,
 * nhưng không nhỏ hơn sàn 0,34 (chữ còn nhận ra, gốc ở giữa màn hình)
 * và không lớn hơn 0,8 (không tràn ngang quá mức ngay khi mở).
 * Vd đời 1–4 gọn rộng 3.358px trên màn 390px → 0,34, thấy ~1.147px cây.
 */
export function scaleMoCayDienThoai(beRongManPx: number, beRongCayPx: number): number {
  const vuaNgang = (beRongManPx - 24) / Math.max(beRongCayPx, 400);
  return Math.min(DT_SCALE_MO_CAY_TRAN, Math.max(DT_SCALE_MO_CAY_SAN, vuaNgang));
}

/** Mức phóng "Vừa màn hình": ôm trọn cây đang mở, kể cả mở hết 347 người. */
export function scaleVuaManHinh(
  beRongManPx: number, beCaoManPx: number, beRongCayPx: number, beCaoCayPx: number,
): number {
  const sx = (beRongManPx - 24) / Math.max(beRongCayPx, 400);
  const sy = (beCaoManPx - 48) / Math.max(beCaoCayPx, 300);
  return Math.min(1.1, Math.max(DT_SCALE_TOI_THIEU, Math.min(sx, sy)));
}

export function kepScale(scale: number): number {
  return Math.min(2.2, Math.max(DT_SCALE_TOI_THIEU, scale));
}
