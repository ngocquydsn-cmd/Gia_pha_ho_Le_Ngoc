// Kiểm màu theo nhánh đời 3 (họ Lê Ngọc chốt 28/12/2026): gán nhánh cho
// con cháu/vợ/con gái, trung tính cho Thủy tổ/Cụ Tổ/đời trên/chưa nối,
// lùi đời nhánh khi họ thiếu suất đinh đời 3, họ Mẫu không vỡ, bản in
// (poster/VR6) nhận màu + chú giải, tắt màu thì về màu cũ, tương phản chữ.
import { readFileSync } from 'node:fs';
import type { Member } from '../src/types/genealogy';
import {
  assignBranches,
  branchIndexOf,
  branchBgOf,
  branchColorOf,
  BRANCH_PALETTE,
} from '../src/utils/branchColors';
import { parseCSVToMembers } from '../src/utils/csv';
import { layoutPoster, posterChosenOptions } from '../src/utils/posterLayout';
import { drawPoster } from '../src/utils/posterDraw';
import { xepBanInVr6 } from '../src/features/in-moi/ban-in-vr6/kieuVr6';
import { veBanInVr6 } from '../src/features/in-moi/ban-in-vr6/veVr6';
import { noiDungChuThich } from '../src/features/in-moi/ban-in-vr6/kieuVr6';

let passed = 0;
let failed = 0;
function check(label: string, ok: boolean, detail = '') {
  if (ok) { passed += 1; console.log(`ĐẠT ${label}`); }
  else { failed += 1; console.log(`KHÔNG ĐẠT ${label} ${detail}`); }
}

function member(p: Partial<Member>): Member {
  return {
    id: 'T', ho_ten: 'NGƯỜI THỬ', vai_tro: 'xuat_dinh', gioi_tinh: 'Nam', doi: 1,
    id_bo: '', id_chong: '', thu_tu: 1, trang_thai: 'da_mat', nam_sinh: '', ngay_mat: '',
    ngay_gio_am: '', thong_tin_chong: '', nghe_nghiep: '', noi_cong_tac: '', hoc_vi: '',
    hoc_ham: '', giai_thuong: '', so_dien_thoai: '', dia_chi: '', ghi_chu: '',
    chua_xac_minh: false, id_me: '', biet_danh: '', noi_an_tang: '', link_ban_do: '',
    hien_thi_in: true, xac_nhan: 'chua', xac_nhan_boi: '', xac_nhan_luc: null, version: 1,
    ...p,
  } as Member;
}

// Họ nhỏ: Thủy tổ → Cụ Tổ → 2 con đời 2 → mỗi nhà 2 con trai đời 3 (nhánh),
// con gái đời 3, cháu đời 4-5, vợ các đời, người chưa nối.
const M: Member[] = [
  member({ id: 'D0', ho_ten: 'THỦY TỔ', doi: 0 }),
  member({ id: 'D1', ho_ten: 'CỤ TỔ', doi: 1, id_bo: 'D0' }),
  member({ id: 'D1V', ho_ten: 'VỢ CỤ', vai_tro: 'vo_dau', gioi_tinh: 'Nu', doi: 1, id_chong: 'D1' }),
  member({ id: 'A2', ho_ten: 'CON A', doi: 2, id_bo: 'D1', thu_tu: 1 }),
  member({ id: 'A2V', ho_ten: 'VỢ A', vai_tro: 'vo_dau', gioi_tinh: 'Nu', doi: 2, id_chong: 'A2' }),
  member({ id: 'B2', ho_ten: 'CON B', doi: 2, id_bo: 'D1', thu_tu: 2 }),
  member({ id: 'A3a', ho_ten: 'NHÁNH A1', doi: 3, id_bo: 'A2', thu_tu: 1 }),
  member({ id: 'A3aV', ho_ten: 'VỢ A1', vai_tro: 'vo_dau', gioi_tinh: 'Nu', doi: 3, id_chong: 'A3a' }),
  member({ id: 'A3b', ho_ten: 'NHÁNH A2', doi: 3, id_bo: 'A2', thu_tu: 2 }),
  member({ id: 'A3g', ho_ten: 'CON GÁI A', vai_tro: 'con_gai', gioi_tinh: 'Nu', doi: 3, id_bo: 'A2', thu_tu: 3 }),
  member({ id: 'B3', ho_ten: 'NHÁNH B1', doi: 3, id_bo: 'B2', thu_tu: 1 }),
  member({ id: 'A4', ho_ten: 'CHÁU A1', doi: 4, id_bo: 'A3a' }),
  member({ id: 'A4g', ho_ten: 'CHÁU GÁI A1', vai_tro: 'con_gai', gioi_tinh: 'Nu', doi: 4, id_bo: 'A3a', thu_tu: 2 }),
  member({ id: 'A4V', ho_ten: 'VỢ CHÁU A1', vai_tro: 'vo_dau', gioi_tinh: 'Nu', doi: 4, id_chong: 'A4' }),
  member({ id: 'A5', ho_ten: 'CHẮT A1', doi: 5, id_bo: 'A4' }),
  member({ id: 'B4', ho_ten: 'CHÁU B1', doi: 4, id_bo: 'B3' }),
  member({ id: 'XX', ho_ten: 'CHƯA NỐI', doi: 5, id_bo: 'KHONG-CO' }),
  member({ id: 'XV', ho_ten: 'VỢ CHƯA NỐI', vai_tro: 'vo_dau', gioi_tinh: 'Nu', doi: 5, id_chong: '' }),
];
const info = assignBranches(M);
const byId = new Map(M.map((m) => [m.id, m]));
const rootName = (id: string) => info.rootOf.get(id)?.ho_ten ?? null;

check('Đời nhánh = 3 khi đủ suất đinh đời 3', info.branchDoi === 3);
check('Người đầu nhánh theo thứ tự cây A1,A2,B1',
  info.roots.map((r) => r.ho_ten).join(',') === 'NHÁNH A1,NHÁNH A2,NHÁNH B1',
  info.roots.map((r) => r.ho_ten).join(','));
check('Con cháu đời 4-5 theo nhánh tổ đời 3',
  rootName('A4') === 'NHÁNH A1' && rootName('A5') === 'NHÁNH A1' && rootName('B4') === 'NHÁNH B1');
check('Vợ theo nhánh nhà chồng, nền nhạt hơn',
  rootName('A3aV') === 'NHÁNH A1' && rootName('A4V') === 'NHÁNH A1' &&
  branchBgOf(info, byId.get('A4V')!) === branchColorOf(info, byId.get('A4')!)!.wifeBg &&
  branchBgOf(info, byId.get('A4')!) === branchColorOf(info, byId.get('A4')!)!.bg);
check('Con gái đời 4 theo nhánh bố', rootName('A4g') === 'NHÁNH A1');
check('Thủy tổ/Cụ Tổ/vợ đời 1/đời 2 trung tính',
  ['D0', 'D1', 'D1V', 'A2', 'A2V', 'B2'].every((id) => !info.rootOf.has(id)));
check('Con gái đời 3 trung tính (chưa thuộc nhánh suất đinh)', !info.rootOf.has('A3g'));
check('Người chưa nối trung tính', !info.rootOf.has('XX') && !info.rootOf.has('XV'));
check('Mỗi nhánh một màu khác nhau',
  new Set(info.roots.map((r) => info.colorOfRoot.get(r.id)!.bg)).size === 3);

// Lùi đời nhánh: chỉ 1 suất đinh đời 3, 2 suất đinh đời 2 → nhánh đời 2.
const lui = assignBranches(M.filter((m) => !['A3b', 'B3', 'B4'].includes(m.id)));
check('Thiếu suất đinh đời 3 thì lùi nhánh về đời 2',
  lui.branchDoi === 2 && lui.roots.map((r) => r.id).join(',') === 'A2,B2',
  `doi=${lui.branchDoi} roots=${lui.roots.map((r) => r.id)}`);
// Họ 1 dòng thẳng: không phân nhánh được.
const thang = assignBranches(M.filter((m) => ['D0', 'D1', 'A2', 'A3a', 'A4'].includes(m.id)));
check('Họ một dòng thẳng không tô màu nhánh', thang.branchDoi === 0 && thang.roots.length === 0);

// Tương phản: chữ đen trên mọi nền nhánh + nền vợ đạt ≥ 7:1 (WCAG AAA chữ thường).
const lum = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contrastBlack = (hex: string) => (lum(hex) + 0.05) / 0.05;
check('Chữ đen trên mọi nền nhánh tương phản ≥ 7:1',
  BRANCH_PALETTE.every((c) => contrastBlack(c.bg) >= 7 && contrastBlack(c.wifeBg) >= 7),
  BRANCH_PALETTE.map((c) => contrastBlack(c.bg).toFixed(1)).join(','));
check('In đen trắng vẫn phân biệt nhánh bằng nhãn N1..N6 + chú giải tên',
  info.roots.every((r, i) => branchIndexOf(info, r) === i + 1) &&
  BRANCH_PALETTE.slice(0, 6).every((c) => lum(c.border) < 0.25));

// Họ Mẫu thật trong repo: gán nhánh không vỡ, 2 nhánh đời 3.
const mau = parseCSVToMembers(readFileSync('data/gia-pha-mau.csv', 'utf8')).members;
const mauInfo = assignBranches(mau);
check('Họ Mẫu: 2 nhánh đời 3, đa số có màu',
  mauInfo.branchDoi === 3 && mauInfo.roots.length === 2 && mauInfo.rootOf.size >= 30,
  `roots=${mauInfo.roots.length} colored=${mauInfo.rootOf.size}/${mau.length}`);

// --- Bản in nhận màu: ghi lại fillStyle khi vẽ poster + VR6 ---
function fakeCtx() {
  const fills: string[] = [];
  const texts: string[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ctx: any = {
    fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: 'left',
    textBaseline: 'alphabetic', lineCap: 'square',
    save() {}, restore() {}, beginPath() {}, closePath() {}, moveTo() {}, lineTo() {},
    arcTo() {}, arc() {}, rect() {}, clip() {}, setLineDash() {}, stroke() {},
    fill() { fills.push(String(ctx.fillStyle)); },
    fillRect() { fills.push(String(ctx.fillStyle)); },
    drawImage() {},
    fillText(t: string) { texts.push(String(t)); },
    measureText(t: string) { return { width: String(t).length * 3 }; },
    createLinearGradient() { return { addColorStop() {} }; },
  };
  return { ctx, fills, texts };
}

const posterOpts = posterChosenOptions(mau);
check('Họ Mẫu xếp được bản in poster', Boolean(posterOpts));
if (posterOpts) {
  const layout = layoutPoster(mau, posterOpts);
  const on = fakeCtx();
  drawPoster(on.ctx, layout, mau, null, '28/12/2026', { mauTheoNhanh: true });
  const branchBgs = new Set([...mauInfo.colorOfRoot.values()].map((c) => c.bg));
  check('Bản in poster tô nền theo nhánh',
    on.fills.some((f) => branchBgs.has(f)), [...new Set(on.fills)].join(','));
  const off = fakeCtx();
  drawPoster(off.ctx, layout, mau, null, '28/12/2026', { mauTheoNhanh: false });
  check('Tắt màu: poster về nền cũ, không còn màu nhánh',
    !off.fills.some((f) => branchBgs.has(f)));
}

const vr6Layout = xepBanInVr6(mau).layout;
const vr6On = fakeCtx();
veBanInVr6(vr6On.ctx, vr6Layout, mau, null, { khungCoSanChu: true, mauTheoNhanh: true });
const mauBgs = new Set([...mauInfo.colorOfRoot.values()].flatMap((c) => [c.bg, c.wifeBg]));
check('Bản in VR6 tô nền theo nhánh (kể cả nền vợ nhạt)',
  vr6On.fills.some((f) => mauBgs.has(f)));
const vr6Off = fakeCtx();
veBanInVr6(vr6Off.ctx, vr6Layout, mau, null, { khungCoSanChu: true, mauTheoNhanh: false });
check('Tắt màu: VR6 về màu cũ', !vr6Off.fills.some((f) => mauBgs.has(f)));

const chuThich = noiDungChuThich(mau, { mauTheoNhanh: true });
check('Ô chú thích VR6 có chú giải nhánh + tên người đầu nhánh',
  chuThich.some((l) => l.text.includes('Nền ô theo nhánh Đời 3')) &&
  chuThich.some((l) => l.segments?.some((seg) => seg.text === `N1 ${mauInfo.roots[0].ho_ten}`)));
check('Tắt màu: chú thích VR6 không còn dòng nhánh',
  !noiDungChuThich(mau, { mauTheoNhanh: false }).some((l) => l.text.includes('Nền ô theo nhánh')));

console.log(`\ntest-mau-nhanh: ${passed} đạt, ${failed} không đạt.`);
if (failed > 0) process.exit(1);
