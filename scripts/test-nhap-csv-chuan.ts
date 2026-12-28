/**
 * Test nhập CSV chuẩn 23 cột + thay toàn bộ (họ Lê Ngọc 28/12/2026):
 * - CSV 23 cột giữ doi=0, trang_thai trống -> chua_ro, chua_xac_minh, id_me.
 * - replaceAll: diff/plan xóa người cũ không có trong file, giữ thu_tu file,
 *   expected version đúng (người mới null, người trùng id = version đã đọc).
 * - Chỉ thêm: id trùng cây hiện tại / tham chiếu không tồn tại = lỗi đỏ.
 * - File Excel STT/đơn giản cũ vẫn đọc được.
 * - File thật họ Lê 347 người (nếu có trên máy): parse đúng 347, D0_001
 *   doi=0, đúng 3 người chua_ro, không lỗi chặn dữ liệu.
 */
import { existsSync, readFileSync } from 'node:fs';
import { isStandardCsvRows, parseGiaPhaRows, parseStandardCsvRows, formatIssue } from '../src/utils/excelImport';
import { parseCSV, parseCSVToMembers } from '../src/utils/csv';
import { applySelectedDiff, buildMemberDiff } from '../src/utils/diffCompare';
// @ts-expect-error module .mjs dùng chung, không có type đầy đủ
import { checkDataRules, newBlockingIssues } from '../src/utils/dataRules.mjs';
import type { Member } from '../src/types/genealogy';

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

const HEAD23 =
  'id,ho_ten,vai_tro,gioi_tinh,doi,id_bo,id_chong,thu_tu,trang_thai,nam_sinh,ngay_mat,ngay_gio_am,thong_tin_chong,nghe_nghiep,noi_cong_tac,hoc_vi,hoc_ham,giai_thuong,so_dien_thoai,dia_chi,ghi_chu,chua_xac_minh,id_me';
const row23 = (cells: Record<number, string>) =>
  Array.from({ length: 23 }, (_, i) => cells[i] ?? '').join(',');
const csvNho = [
  HEAD23,
  row23({ 0: 'D0_001', 1: 'ĐỨC QUẬN CÔNG', 2: 'xuat_dinh', 3: 'Nam', 4: '0', 7: '1', 8: 'da_mat', 11: '19/01', 20: 'Thủy tổ', 21: '0' }),
  row23({ 0: 'D1_001', 1: 'LÊ NGỌC BIỂN', 2: 'xuat_dinh', 3: 'Nam', 4: '1', 5: 'D0_001', 7: '1', 8: 'da_mat', 11: '25/02', 21: '0' }),
  row23({ 0: 'D1_001_V1', 1: 'NGUYỄN THỊ GIAO', 2: 'vo_dau', 3: 'Nu', 4: '1', 6: 'D1_001', 7: '1', 8: 'da_mat', 11: '24/04', 21: '0' }),
  row23({ 0: 'D2_001', 1: 'LÊ NGỌC THIỆN', 2: 'xuat_dinh', 3: 'Nam', 4: '2', 5: 'D1_001', 7: '2', 8: 'con_song', 9: '1950', 21: '1', 22: 'D1_001_V1' }),
  row23({ 0: 'D3_001', 1: 'LÊ THỊ SUM', 2: 'con_gai', 3: 'Nu', 4: '3', 5: 'D2_001', 7: '1', 9: '1920', 21: '1' }),
].join('\n');
const rowsNho = parseCSV(csvNho);

check('Nhận diện CSV chuẩn 23 cột', isStandardCsvRows(rowsNho));
check(
  'File STT không bị nhận nhầm CSV chuẩn',
  !isStandardCsvRows([['STT *', 'Họ và tên *', 'Giới tính *']]),
);

const rReplace = parseStandardCsvRows(rowsNho, [], true);
check('CSV chuẩn: không lỗi', rReplace.errors.length === 0, rReplace.errors.map(formatIssue).join(' | '));
check('CSV chuẩn: đủ 5 người', rReplace.members.length === 5);
const thuyTo = rReplace.members.find((m) => m.id === 'D0_001');
const thien = rReplace.members.find((m) => m.id === 'D2_001');
const sum = rReplace.members.find((m) => m.id === 'D3_001');
check('Thủy tổ doi=0 giữ nguyên', thuyTo?.doi === 0 && thuyTo?.trang_thai === 'da_mat');
check('trang_thai trống -> chua_ro', sum?.trang_thai === 'chua_ro', sum?.trang_thai);
check('chua_xac_minh=1 giữ nguyên', thien?.chua_xac_minh === true && sum?.chua_xac_minh === true);
check('id_me giữ nguyên', thien?.id_me === 'D1_001_V1');
check('thu_tu giữ nguyên', thien?.thu_tu === 2);

// Thay toàn bộ: cây hiện tại là họ Mẫu giả (2 người, 1 trùng id D1_001
// version 7, 1 chỉ có ở cây cũ) -> plan xóa người cũ, ghi đúng file.
const cayCu: Member[] = [
  member({ id: 'D1_001', ho_ten: 'MẪU VĂN TỔ', doi: 1, version: 7 }),
  member({ id: 'D9_999', ho_ten: 'MẪU THỊ CŨ', vai_tro: 'con_gai', gioi_tinh: 'Nu', doi: 9, version: 3 }),
];
const diffReplace = buildMemberDiff(cayCu, rReplace.members, { mode: 'replaceAll' });
check('replaceAll: xóa 1 người cũ không có trong file', diffReplace.deletedPeople === 1);
check('replaceAll: thêm 4 người mới', diffReplace.addedPeople === 4, String(diffReplace.addedPeople));
const planReplace = applySelectedDiff(
  cayCu,
  rReplace.members,
  diffReplace,
  new Set(diffReplace.cells.map((c) => c.key)),
  { skipSiblingOrderShift: true },
);
check('plan replaceAll: deleteIds đúng người cũ', planReplace.deleteIds.join() === 'D9_999');
check(
  'plan replaceAll: ghi đủ 5 người trong file',
  planReplace.rowsToWrite.map((m) => m.id).sort().join() === 'D0_001,D1_001,D1_001_V1,D2_001,D3_001',
  planReplace.rowsToWrite.map((m) => m.id).join(),
);
check('expected version người trùng id = version đã đọc (7)', planReplace.expectedVersions.get('D1_001') === 7);
check('expected version người mới = null', planReplace.expectedVersions.get('D0_001') === null);
check(
  'plan replaceAll giữ thu_tu/chua_ro của file',
  planReplace.rowsToWrite.find((m) => m.id === 'D2_001')?.thu_tu === 2 &&
    planReplace.rowsToWrite.find((m) => m.id === 'D3_001')?.trang_thai === 'chua_ro',
);

// Chỉ thêm: id trùng cây hiện tại -> lỗi đỏ, không trả members.
const rThemTrung = parseStandardCsvRows(rowsNho, cayCu, false);
check(
  'Chỉ thêm + trùng id: lỗi đỏ, không nhập',
  rThemTrung.members.length === 0 && rThemTrung.errors.some((e) => e.message.includes('trùng mã')),
  rThemTrung.errors.map(formatIssue).join(' | '),
);
// Chỉ thêm vào cây trống thì được.
const rThem = parseStandardCsvRows(rowsNho, [], false);
check('Chỉ thêm vào cây trống: đạt', rThem.errors.length === 0 && rThem.members.length === 5);

// Tham chiếu bố không tồn tại -> lỗi đỏ cả hai chế độ.
const csvRefSai = parseCSV(
  [HEAD23, row23({ 0: 'D2_001', 1: 'CON LẠC', 2: 'xuat_dinh', 3: 'Nam', 4: '2', 5: 'D1_404', 7: '1', 8: 'con_song', 9: '2000', 21: '0' })].join('\n'),
);
const rRefReplace = parseStandardCsvRows(csvRefSai, [], true);
const rRefThem = parseStandardCsvRows(csvRefSai, [], false);
check('id_bo không tồn tại (thay toàn bộ): lỗi đỏ', rRefReplace.errors.some((e) => e.column === 'id_bo'));
check('id_bo không tồn tại (chỉ thêm): lỗi đỏ', rRefThem.errors.some((e) => e.column === 'id_bo'));
// Chỉ thêm: id_bo trỏ người đã có trên cây thì được.
const rRefCayCu = parseStandardCsvRows(csvRefSai, [member({ id: 'D1_404', doi: 1 })], false);
check('id_bo trỏ người trên cây (chỉ thêm): đạt', rRefCayCu.errors.length === 0, rRefCayCu.errors.map(formatIssue).join(' | '));

// Thiếu cột / giá trị sai -> lỗi đỏ.
const rThieuCot = parseStandardCsvRows(parseCSV('id,ho_ten,vai_tro,gioi_tinh,doi,thu_tu,trang_thai\nD1_001,A,xuat_dinh,Nam,1,1,da_mat'), [], true);
check('Thiếu cột bắt buộc: lỗi đỏ', rThieuCot.errors.length > 0 && rThieuCot.members.length === 0);
const rDoiSai = parseStandardCsvRows(
  parseCSV([HEAD23, row23({ 0: 'D1_001', 1: 'A', 2: 'xuat_dinh', 3: 'Nam', 4: 'x', 7: '1', 8: 'da_mat', 21: '0' })].join('\n')),
  [],
  true,
);
check('doi sai: lỗi đỏ cột doi', rDoiSai.errors.some((e) => e.column === 'doi'));

// File Excel STT cũ vẫn đọc được như trước.
const sttRows = [
  ['STT *', 'Họ và tên *', 'Giới tính *', 'Đời', 'Bố (STT)', 'Tên bố (nếu không biết STT)', 'Mẹ (STT)', 'Chồng (STT)', 'Năm sinh', 'Trạng thái', 'Năm mất', 'Ngày giỗ âm', 'Biệt danh', 'Nơi an táng', 'Ghi chú'],
  [1, 'MẪU VĂN TỔ', 'Nam', 1, '', '', '', '', '', 'Đã mất', '', '15/01', '', '', ''],
  [2, 'MẪU VĂN AN', 'Nam', '', 1, '', '', '', 1880, 'Đã mất', 1950, '24/01', '', '', ''],
];
const rStt = parseGiaPhaRows(sttRows, []);
check('File STT cũ: vẫn thêm 2 người, không lỗi', rStt.errors.length === 0 && rStt.added.length === 2,
  rStt.errors.map(formatIssue).join(' | '));

// File thật họ Lê 347 người (chỉ có trên máy họ Lê; máy khác bỏ qua).
const lePath = `${process.env.HOME ?? ''}/workspace/your_files/Gia-pha-ho-Le-Ngoc-23-cot.csv`;
if (existsSync(lePath)) {
  const leText = readFileSync(lePath, 'utf8');
  const leRows = parseCSV(leText.replace(/^\uFEFF/, ''));
  check('Họ Lê: nhận diện CSV chuẩn', isStandardCsvRows(leRows));
  const rLe = parseStandardCsvRows(leRows, cayCu, true);
  check('Họ Lê: parse không lỗi', rLe.errors.length === 0, rLe.errors.map(formatIssue).slice(0, 5).join(' | '));
  check('Họ Lê: đúng 347 người', rLe.members.length === 347, String(rLe.members.length));
  const d0 = rLe.members.find((m) => m.id === 'D0_001');
  check('Họ Lê: D0_001 doi=0', d0?.doi === 0, JSON.stringify(d0 && [d0.id, d0.doi, d0.ho_ten]));
  check(
    'Họ Lê: đúng 3 người chua_ro',
    rLe.members.filter((m) => m.trang_thai === 'chua_ro').length === 3,
    rLe.members.filter((m) => m.trang_thai === 'chua_ro').map((m) => m.ho_ten).join(', '),
  );
  // So với parseCSVToMembers gốc: không mất trường nào.
  const goc = parseCSVToMembers(leText.replace(/^\uFEFF/, ''));
  check(
    'Họ Lê: khớp parseCSVToMembers từng người',
    JSON.stringify(rLe.members) === JSON.stringify(goc.members),
  );
  // Luật dữ liệu: không lỗi chặn mới so với cây Mẫu (R4/R5b/R6 chỉ cảnh báo).
  const blocking = newBlockingIssues(cayCu, rLe.members) as { rule: string; message: string }[];
  check('Họ Lê: không lỗi chặn dữ liệu mới', blocking.length === 0,
    blocking.map((i) => `${i.rule}: ${i.message}`).slice(0, 5).join(' | '));
  const rules = checkDataRules(rLe.members) as { issues: { level: string; rule: string }[] };
  check(
    'Họ Lê: R4/R5b/R6 chỉ cảnh báo',
    rules.issues.filter((i) => i.level === 'block').length === 0,
    rules.issues.filter((i) => i.level === 'block').map((i) => i.rule).join(','),
  );
  // Plan thay toàn bộ từ cây Mẫu giả: xóa người cũ, ghi 347 (trừ người
  // trùng id mà mọi ô giống hệt — ở đây D1_001 khác tên nên vẫn ghi).
  const diffLe = buildMemberDiff(cayCu, rLe.members, { mode: 'replaceAll' });
  const planLe = applySelectedDiff(cayCu, rLe.members, diffLe, new Set(diffLe.cells.map((c) => c.key)), {
    skipSiblingOrderShift: true,
  });
  check('Họ Lê plan: xóa người Mẫu cũ', planLe.deleteIds.join() === 'D9_999');
  check('Họ Lê plan: ghi 347 người', planLe.rowsToWrite.length === 347, String(planLe.rowsToWrite.length));
  const thuTuGiu = planLe.rowsToWrite.every(
    (m) => m.thu_tu === rLe.members.find((x) => x.id === m.id)?.thu_tu,
  );
  check('Họ Lê plan: thu_tu giữ nguyên như file', thuTuGiu);
} else {
  console.log('BỎ QUA kiểm file họ Lê 347 người (không có file trên máy này)');
}

console.log(`\n${passed} ĐẠT, ${failed} KHÔNG ĐẠT`);
process.exit(failed > 0 ? 1 : 0);
