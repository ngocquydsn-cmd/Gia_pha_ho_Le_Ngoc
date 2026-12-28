// Lệnh 060 (27/12/2026): họ đã nhập dữ liệu thật vẫn thấy họ Mẫu lúc mở web
// hoặc khi Supabase lỗi/tạm dừng. Kiểm: đã nối Supabase thì app bắt đầu rỗng,
// màn chờ/lỗi che app khi chưa có dữ liệu; bảng trống (cài mới) vẫn nạp họ Mẫu;
// chạy không Supabase như cũ.
// Lệnh 060b: cổng không phụ thuộc realtimeStatus; tự tải lại khi có mạng;
// Service Worker không trả vỏ index.html cũ khi offline; chữ chờ tĩnh.
import { readFileSync } from 'node:fs';
import { canChoDuLieu, laLoiTai, CHO_TAI_LAI_KHI_CO_MANG_MS } from '../src/features/tai-du-lieu/choDuLieu';

let failed = 0, passed = 0;
function check(name: string, cond: boolean) {
  if (cond) passed += 1; else { failed += 1; console.error(`KHÔNG ĐẠT: ${name}`); }
}
type TT = { isSupabaseConfigured: boolean; members: unknown[]; loading: boolean };
const st = (o: Partial<TT>): TT => ({ isSupabaseConfigured: true, members: [], loading: false, ...o });

check('đang tải, chưa có dữ liệu: che app, màn chờ', canChoDuLieu(st({ loading: true })) && !laLoiTai(st({ loading: true })));
check('tải xong mà chưa có dữ liệu (lỗi): che app, màn lỗi', canChoDuLieu(st({})) && laLoiTai(st({})));
check('đã có dữ liệu: không che', !canChoDuLieu(st({ members: [1] })) && !canChoDuLieu(st({ members: [1], loading: true })));
check('chạy không Supabase: không che', !canChoDuLieu(st({ isSupabaseConfigured: false })) && !canChoDuLieu(st({ isSupabaseConfigured: false, loading: true })));
// 060b: anh Hán thử tắt wifi → bật wifi, kênh realtime nối lại ghi 'connected'
// đè lỗi; cổng cũ (dựa realtimeStatus) mở ra 0 người. Cổng mới không đọc realtimeStatus.
const sauKhiCoMang = { ...st({}), realtimeStatus: 'connected' } as TT & { realtimeStatus: string };
check('060b: lỗi tải rồi realtime nối lại vẫn che, vẫn màn lỗi', canChoDuLieu(sauKhiCoMang) && laLoiTai(sauKhiCoMang));
check('060b: cài mới bảng trống: store nạp họ Mẫu nên không che (Admin vẫn thấy nút nạp mẫu)', !canChoDuLieu(st({ members: new Array(44).fill(0) })));
check('060b: chờ một chút mới tự tải lại khi có mạng', CHO_TAI_LAI_KHI_CO_MANG_MS >= 1000 && CHO_TAI_LAI_KHI_CO_MANG_MS <= 5000);

const store = readFileSync('src/hooks/useGenealogyStore.ts', 'utf8');
check('store: nối Supabase thì bắt đầu rỗng', store.includes('return isSupabaseConfigured ? [] : bundledMembers;'));
check('store: lỗi tải không còn hiện CSV gốc', !store.includes('Đang hiển thị dữ liệu CSV gốc'));
check('store: bảng trống (cài mới) vẫn nạp họ Mẫu', /setMembers\(bundledMembers\);\s*setSupabaseNeedsSeed\(true\)/.test(store));
check('store: chạy không Supabase vẫn đọc localStorage', store.includes('localStorage.getItem(LS_MEMBERS_KEY)'));

const app = readFileSync('src/App.tsx', 'utf8');
const iGate = app.indexOf('if (canChoDuLieu(store)) return <ManChoDuLieu loi={laLoiTai(store)} />');
check('App gọi màn chờ dữ liệu', iGate > 0);
check('App: màn chờ sau cổng mật khẩu', iGate > app.indexOf("if (store.role === 'guest')"));
check('App: màn chờ trước trang xác nhận', app.indexOf('if (confirmationRootId)') > iGate);

const man = readFileSync('src/features/tai-du-lieu/ManChoDuLieu.tsx', 'utf8');
check('màn lỗi có nút Thử lại', man.includes('Thử lại') && man.includes('window.location.reload()'));
check('màn lỗi nhắc Restore project Supabase tạm dừng', man.includes('Restore'));
check('060b: màn lỗi nhắc người cài mới kiểm schema.sql và biến', man.includes('schema.sql') && man.includes('VITE_SUPABASE_URL'));
check('060b: màn lỗi tự tải lại khi có mạng', man.includes("addEventListener('online'") && man.includes("removeEventListener('online'"));
check('060b: cổng không còn đọc realtimeStatus', !readFileSync('src/features/tai-du-lieu/choDuLieu.ts', 'utf8').includes('realtimeStatus ===') && !app.includes("loi={store.realtimeStatus"));

const sw = readFileSync('public/sw.js', 'utf8');
check('060b: Service Worker đổi tên bộ nhớ đệm (dọn vỏ cũ)', !/CACHE_NAME = '[^']*-v2'/.test(sw) && /CACHE_NAME = '[^']*-v3'/.test(sw));
check('060b: điều hướng thành công cập nhật vỏ /index.html', sw.includes("cache.put('/index.html'"));
check('060b: offline lấy bản điều hướng mới nhất trước vỏ', sw.includes("caches.match(request).then((r) => r || caches.match('/index.html'))"));
const html = readFileSync('index.html', 'utf8');
check('060b: index.html có chữ chờ tĩnh trong #root', /<div id="root"><p[^>]*>Đang tải gia phả/.test(html));

console.log(`test-khong-hien-mau-060: ${passed} đạt, ${failed} không đạt`);
if (failed) process.exit(1);
