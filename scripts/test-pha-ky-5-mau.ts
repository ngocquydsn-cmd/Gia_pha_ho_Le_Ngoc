// Phả ký 5 mẫu + view điện thoại: mẫu, tùy chọn, chương, tỷ lệ A4,
// quy tắc responsive 360/390/430px (CSS assertions) và scale mở cây mobile.
import { readFileSync } from 'node:fs';
import {
  PHA_KY_MAU, chuongSeIn, kichThuocTrangIn, laMobile, mauTheoId, tiLeA4, tuyChonMacDinh,
  PK_VUNG_CHAM_TOI_THIEU,
} from '../src/features/in-moi/phaKyMau';
import {
  kepScale, laDienThoai, scaleMoCayDienThoai, scaleVuaManHinh,
} from '../src/utils/mobileTreeView';

let failed = 0, passed = 0;
function check(name: string, cond: boolean) {
  if (cond) passed += 1; else { failed += 1; console.error(`KHÔNG ĐẠT: ${name}`); }
}

// 1. Đúng 5 mẫu, phân biệt màu + bố cục, không trùng tên.
check('đúng 5 mẫu', PHA_KY_MAU.length === 5);
check('5 tên mẫu khác nhau', new Set(PHA_KY_MAU.map((m) => m.ten)).size === 5);
check('5 màu chính khác nhau', new Set(PHA_KY_MAU.map((m) => m.mauChinh)).size === 5);
check('5 bố cục bìa khác nhau', new Set(PHA_KY_MAU.map((m) => m.boCuc)).size === 5);
check('mauTheoId lạ → mẫu đầu', mauTheoId('khong-co').id === PHA_KY_MAU[0].id);

// 2. Tùy chọn mặc định + chương mục.
const tc = tuyChonMacDinh({ tenHo: 'LÊ NGỌC', cauDoiTrai: 'Trái', cauDoiPhai: 'Phải', nam: 2026 });
check('tiêu đề mặc định theo họ', tc.tieuDe === 'GIA PHẢ HỌ LÊ NGỌC');
check('câu đối lấy từ cài đặt', tc.cauDoiTrai === 'Trái' && tc.cauDoiPhai === 'Phải');
check('mặc định A4 dọc, đủ 4 chương', tc.huongGiay === 'doc' && chuongSeIn(tc).length === 4);
const tc2 = { ...tc, chuong: { bia: true, mucLuc: false, thongKe: false, thanhVien: true } };
check('tắt chương thì không in chương đó', chuongSeIn(tc2).join(',') === 'bia,thanh-vien');
const tc3 = { ...tc, chuong: { bia: false, mucLuc: false, thongKe: false, thanhVien: false } };
check('tắt hết vẫn in trang thành viên', chuongSeIn(tc3).join(',') === 'thanh-vien');

// 3. Tỷ lệ A4 dọc/ngang cho live preview + khổ in.
check('A4 dọc 210/297', tiLeA4('doc') === '210 / 297' && kichThuocTrangIn('doc') === 'A4 portrait');
check('A4 ngang 297/210', tiLeA4('ngang') === '297 / 210' && kichThuocTrangIn('ngang') === 'A4 landscape');

// 4. Responsive: 360/390/430 là mobile, 768+ là desktop 2 cột.
for (const w of [360, 390, 430]) check(`${w}px là mobile`, laMobile(w) && laDienThoai(w));
check('768px là desktop', !laMobile(768));
check('vùng chạm tối thiểu 44px', PK_VUNG_CHAM_TOI_THIEU === 44);

const css = readFileSync('src/features/in-moi/PhaKyBook.css', 'utf8');
check('desktop modal 2 cột 380px + 1fr', css.includes('grid-template-columns: 380px minmax(0, 1fr)'));
check('mobile toàn màn hình 100dvh, không tràn ngang', css.includes('height: 100dvh') && css.includes('max-width: 100vw'));
check('mobile 2 tab Tùy chỉnh/Xem trước', css.includes('.pk-tab-mobile') && css.includes('grid-template-columns: 1fr 1fr'));
check('thẻ mẫu vuốt ngang scroll-snap', css.includes('scroll-snap-type: x mandatory') && css.includes('scroll-snap-align: start'));
check('nút Xuất PDF dính đáy mobile', css.includes('position: sticky; bottom: 0'));
check('nút/input cao ≥44px', css.includes('min-height: 44px'));
check('box-sizing + min-width:0 chống overflow-x', css.includes('box-sizing: border-box') && css.includes('min-width: 0'));
check('preview vừa chiều ngang', css.includes('.pk-trang-xem') && css.includes('max-width: 100%'));
check('in chỉ phần sách, ẩn modal', css.includes('.pk-hop { display: none !important; }') && css.includes('.pk-sach { display: block; }'));

const tsx = readFileSync('src/features/in-moi/PhaKyBook.tsx', 'utf8');
check('có nút chuyển Bìa/Thống kê/Trang thành viên',
  tsx.includes("'Bìa'") && tsx.includes("'Thống kê'") && tsx.includes("'Trang thành viên'"));
check('form có tiêu đề/phụ đề/câu đối/người lập/năm/chương/A4',
  ['Tên họ / tiêu đề', 'Phụ đề', 'Câu đối vế trái', 'Người lập', 'Chương mục', 'A4 dọc', 'A4 ngang']
    .every((t) => tsx.includes(t)));
check('preview dùng aspectRatio A4', tsx.includes('aspectRatio: tiLeA4(tc.huongGiay)'));

// 5. View cây điện thoại: mở vừa ngang đọc được, Vừa màn hình ôm hết cây.
for (const w of [360, 390, 430]) {
  const s = scaleMoCayDienThoai(w, 3358); // đời 1–4 gọn họ Lê
  check(`mở cây ${w}px ở sàn đọc được 0,34 (không 0,9 kéo ngang dài)`, s === 0.34);
  const vua = scaleVuaManHinh(w, 700, 8586, 1560); // mở hết 347 người gọn
  check(`Vừa màn hình ${w}px ôm trọn chiều ngang cây mở hết`, 8586 * vua <= w - 24 + 1);
}
check('cây hẹp thì vừa ngang thật', Math.abs(scaleMoCayDienThoai(390, 500) - 0.732) < 0.001);
check('kepScale sàn 0,03 trần 2,2', kepScale(0.01) === 0.03 && kepScale(9) === 2.2);

const canvas = readFileSync('src/components/tree/OrgChartCanvas.tsx', 'utf8');
check('cây mobile mở bằng scaleMoCayDienThoai', canvas.includes('scaleMoCayDienThoai(vw, customLayout.bounds.width)'));
check('có nút Vừa màn hình + Mở hết trên cây mobile',
  canvas.includes('Vừa màn hình') && canvas.includes('onClick={expandAllGenerations}'));
check('chú giải màu nhánh mặc định thu gọn trên điện thoại',
  canvas.includes('window.innerWidth >= 640'));
const controls = readFileSync('src/components/tree/TreeDisplayControls.tsx', 'utf8');
check('nút điều khiển panel điện thoại cao ≥44px', controls.includes('min-h-11 px-3 py-2'));

console.log(`test-pha-ky-5-mau: ${passed} đạt, ${failed} không đạt`);
if (failed > 0) process.exit(1);
