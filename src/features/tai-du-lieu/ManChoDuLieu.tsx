// Lệnh 060 (27/12/2026): họ đã nhập dữ liệu thật vẫn thấy họ Mẫu lúc mở web
// hoặc khi Supabase lỗi/tạm dừng. Đã nối Supabase thì app bắt đầu rỗng; màn
// này che app cho tới khi tải xong, tải lỗi thì báo lỗi kèm nút Thử lại.
// Bảng members còn trống (cài mới) thì app vẫn hiện họ Mẫu như trước.
// App.tsx chỉ thêm một dòng gọi màn này.
// Lệnh 060b: đang ở màn lỗi mà máy có mạng lại thì tự tải lại trang.
import { useEffect } from 'react';
import { CHO_TAI_LAI_KHI_CO_MANG_MS } from './choDuLieu';

export { canChoDuLieu, laLoiTai } from './choDuLieu';

export function ManChoDuLieu({ loi }: { loi: boolean }) {
  useEffect(() => {
    if (!loi) return;
    let hen: ReturnType<typeof setTimeout> | undefined;
    const coMang = () => {
      clearTimeout(hen);
      hen = setTimeout(() => window.location.reload(), CHO_TAI_LAI_KHI_CO_MANG_MS);
    };
    window.addEventListener('online', coMang);
    return () => {
      window.removeEventListener('online', coMang);
      clearTimeout(hen);
    };
  }, [loi]);

  return (
    <div className="h-dvh w-screen flex flex-col items-center justify-center bg-[#fdf8ef] text-stone-900 px-6 text-center">
      {loi ? (
        <div className="max-w-md">
          <div className="text-lg font-bold text-red-800">Chưa tải được dữ liệu gia phả</div>
          <p className="text-sm text-stone-700 mt-2">
            Kiểm tra mạng rồi bấm Thử lại (có mạng lại thì app tự tải lại). Nếu vẫn lỗi, Admin vào supabase.com mở
            project của họ: project đang tạm dừng (Paused, gói miễn phí tự dừng sau 1 tuần không dùng) thì bấm Restore,
            chờ vài phút rồi thử lại. Mới cài lần đầu thì kiểm đã chạy file supabase/schema.sql và 2 biến
            VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY trên Vercel.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 px-5 py-2 rounded-xl bg-red-800 hover:bg-red-900 text-white text-sm font-bold cursor-pointer"
          >
            Thử lại
          </button>
        </div>
      ) : (
        <div className="text-base font-semibold text-stone-700">Đang tải dữ liệu gia phả…</div>
      )}
    </div>
  );
}
