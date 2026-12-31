// Phả ký 5 mẫu: định nghĩa mẫu bìa/sách + tùy chọn tùy chỉnh + quy tắc
// responsive. Chỉ tính toán (không React) để test chạy thẳng bằng Node.
// Mẫu áp thật cho cả khung xem trước lẫn bản in/PDF qua lớp CSS pk-mau-<id>
// và biến màu trong PhaKyBook.css.

export type PhaKyMauId = 'truyen-thong' | 'hoang-gia' | 'thanh-nha' | 'hien-dai' | 'co-dien';
export type HuongGiay = 'doc' | 'ngang';
export type TrangXemTruoc = 'bia' | 'thong-ke' | 'thanh-vien';

export interface PhaKyMau {
  id: PhaKyMauId;
  ten: string;
  moTa: string;
  /** Màu chính (tiêu đề, viền), màu nền bìa, màu nhấn phụ. */
  mauChinh: string;
  mauNen: string;
  mauNhan: string;
  /** Bố cục bìa: khung đôi / dải trên / tối giản / lệch trái / huy hiệu tròn. */
  boCuc: 'khung-doi' | 'dai-tren' | 'toi-gian' | 'lech-trai' | 'huy-hieu';
}

export const PHA_KY_MAU: PhaKyMau[] = [
  {
    id: 'truyen-thong', ten: 'Truyền thống', moTa: 'Đỏ son, khung đôi, chữ trang trọng',
    mauChinh: '#7f1d1d', mauNen: '#fff7ed', mauNhan: '#b45309', boCuc: 'khung-doi',
  },
  {
    id: 'hoang-gia', ten: 'Hoàng gia', moTa: 'Vàng đồng trên nền nâu trầm, dải trên',
    mauChinh: '#713f12', mauNen: '#fefce8', mauNhan: '#a16207', boCuc: 'dai-tren',
  },
  {
    id: 'thanh-nha', ten: 'Thanh nhã', moTa: 'Xanh ngọc, tối giản, nhiều khoảng trắng',
    mauChinh: '#134e4a', mauNen: '#f0fdfa', mauNhan: '#0f766e', boCuc: 'toi-gian',
  },
  {
    id: 'hien-dai', ten: 'Hiện đại', moTa: 'Xanh dương, lệch trái, nét thẳng',
    mauChinh: '#1e3a8a', mauNen: '#eff6ff', mauNhan: '#2563eb', boCuc: 'lech-trai',
  },
  {
    id: 'co-dien', ten: 'Cổ điển', moTa: 'Tím trầm, huy hiệu tròn giữa bìa',
    mauChinh: '#4c1d95', mauNen: '#f5f3ff', mauNhan: '#7c3aed', boCuc: 'huy-hieu',
  },
];

export function mauTheoId(id: string): PhaKyMau {
  return PHA_KY_MAU.find((m) => m.id === id) ?? PHA_KY_MAU[0];
}

export interface PhaKyTuyChon {
  mauId: PhaKyMauId;
  tieuDe: string;
  phuDe: string;
  cauDoiTrai: string;
  cauDoiPhai: string;
  nguoiLap: string;
  namLap: string;
  huongGiay: HuongGiay;
  chuong: { bia: boolean; mucLuc: boolean; thongKe: boolean; thanhVien: boolean };
}

export function tuyChonMacDinh(opts: {
  tenHo: string;
  cauDoiTrai?: string;
  cauDoiPhai?: string;
  nam?: number;
}): PhaKyTuyChon {
  return {
    mauId: 'truyen-thong',
    tieuDe: `GIA PHẢ HỌ ${opts.tenHo}`.trim(),
    phuDe: 'Phả ký theo đời',
    cauDoiTrai: opts.cauDoiTrai ?? '',
    cauDoiPhai: opts.cauDoiPhai ?? '',
    nguoiLap: '',
    namLap: String(opts.nam ?? new Date().getFullYear()),
    huongGiay: 'doc',
    chuong: { bia: true, mucLuc: true, thongKe: true, thanhVien: true },
  };
}

/** Tỷ lệ khung xem trước đúng A4: dọc 210×297, ngang 297×210. */
export function tiLeA4(huong: HuongGiay): string {
  return huong === 'doc' ? '210 / 297' : '297 / 210';
}

export function kichThuocTrangIn(huong: HuongGiay): string {
  return huong === 'doc' ? 'A4 portrait' : 'A4 landscape';
}

/** Các chương sẽ in, theo thứ tự sách; ít nhất một chương luôn bật. */
export function chuongSeIn(tc: PhaKyTuyChon): string[] {
  const ds: string[] = [];
  if (tc.chuong.bia) ds.push('bia');
  if (tc.chuong.mucLuc) ds.push('muc-luc');
  if (tc.chuong.thongKe) ds.push('thong-ke');
  if (tc.chuong.thanhVien) ds.push('thanh-vien');
  return ds.length > 0 ? ds : ['thanh-vien'];
}

/**
 * Quy tắc responsive kiểm được bằng test: dưới 768px là mobile (toàn màn
 * hình, 2 tab, thẻ mẫu vuốt ngang, nút Xuất PDF dính đáy); từ 768px là
 * desktop 2 cột. Vùng chạm tối thiểu 44px; bề rộng nội dung không vượt
 * khung ở 360–430px nhờ box-sizing + min-width:0 + overflow-x hidden.
 */
export const PK_DIEM_NGAT_MOBILE = 768;
export const PK_VUNG_CHAM_TOI_THIEU = 44;
export function laMobile(beRongPx: number): boolean {
  return beRongPx < PK_DIEM_NGAT_MOBILE;
}
