// Lệnh 060 (27/12/2026): điều kiện che app bằng màn chờ/lỗi (tách khỏi file giao diện để test chạy bằng Node).
// Lệnh 060b: không dựa vào realtimeStatus nữa. Kênh realtime nối lại (bật wifi)
// ghi 'connected' đè lên lỗi tải, làm cổng mở ra với 0 người (anh Hán thử 27/12).
// Đã nối Supabase thì danh sách chỉ rỗng khi CHƯA tải được (tải thành công mà
// bảng trống thì store nạp họ Mẫu), nên rỗng là che.
export interface TrangThaiTai {
  isSupabaseConfigured: boolean;
  members: readonly unknown[];
  loading: boolean;
}

/** Đã nối Supabase mà chưa có người nào: che app, không hiện họ Mẫu. */
export function canChoDuLieu(s: TrangThaiTai): boolean {
  return s.isSupabaseConfigured && s.members.length === 0;
}

/** Màn che hiện lỗi (kèm Thử lại) khi đã tải xong mà vẫn chưa có dữ liệu. */
export function laLoiTai(s: TrangThaiTai): boolean {
  return canChoDuLieu(s) && !s.loading;
}

/** Chờ sau sự kiện 'online' trước khi tự tải lại trang (mạng vừa có lại chưa ổn). */
export const CHO_TAI_LAI_KHI_CO_MANG_MS = 2000;
