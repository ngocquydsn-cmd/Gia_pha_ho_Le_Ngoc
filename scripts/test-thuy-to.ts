// Kiểm Thủy tổ doi=0 đứng trên Cụ Tổ đời 1 (tùy biến họ Lê Ngọc 28/12/2026).
import { TRANG_THAI_LABELS, doiLabel, isCuTo, isThuyTo, thuTuHienThi, vaiTroHienThi } from '../src/types/genealogy';
import type { Member } from '../src/types/genealogy';
import { parseCSVToMembers, serializeMembersCsv } from '../src/utils/csv';
import { buildOrgTreeLayout } from '../src/utils/treeLayout';
import { computeStatistics } from '../src/utils/statistics';
import { buildPhaKy } from '../src/features/in-moi/phaKy';
import { branchHeads } from '../src/utils/branchLink';
// @ts-expect-error module .mjs dùng chung, không có type đầy đủ
import { checkDataRules } from '../src/utils/dataRules.mjs';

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

const thuyTo = member({ id: 'D0_001', ho_ten: 'ĐỨC QUẬN CÔNG', doi: 0, ngay_gio_am: '19/01' });
const cuTo = member({ id: 'D1_001', ho_ten: 'LÊ NGỌC BIỂN', doi: 1, id_bo: 'D0_001', ngay_gio_am: '25/02' });
const voCuTo = member({ id: 'D1_001_V1', ho_ten: 'NGUYỄN THỊ GIAO', vai_tro: 'vo_dau', gioi_tinh: 'Nu', doi: 1, id_chong: 'D1_001', ngay_gio_am: '24/4' });
const con = member({ id: 'D2_001', ho_ten: 'LÊ NGỌC THIỆN', doi: 2, id_bo: 'D1_001', id_me: 'D1_001_V1' });
const voCon = member({ id: 'D2_001_V1', ho_ten: 'VỢ THIỆN', vai_tro: 'vo_dau', gioi_tinh: 'Nu', doi: 2, id_chong: 'D2_001', ngay_gio_am: '1/1' });
const chauSong = member({ id: 'D3_001', ho_ten: 'LÊ THỊ SUM', vai_tro: 'con_gai', gioi_tinh: 'Nu', doi: 3, id_bo: 'D2_001', id_me: 'D2_001_V1', trang_thai: 'con_song', nam_sinh: '1920' });
const members = [thuyTo, cuTo, voCuTo, con, voCon, chauSong];

check('Nhận diện Thủy tổ/Cụ Tổ', isThuyTo(thuyTo) && !isCuTo(thuyTo) && isCuTo(cuTo));
check('Nhãn Thủy tổ, không Đời 0', doiLabel(0) === 'Thủy tổ' && vaiTroHienThi(thuyTo) === 'Thủy tổ' && thuTuHienThi(thuyTo) === 'Thủy tổ dòng tộc');
check('Nhãn đời thường giữ nguyên', doiLabel(1) === 'Đời 1' && doiLabel(7) === 'Đời 7');

// CSV doi=0 không bị ép thành 1.
const csv = [
  'id,ho_ten,vai_tro,gioi_tinh,doi,id_bo,id_chong,thu_tu,trang_thai,nam_sinh,ngay_mat,ngay_gio_am,thong_tin_chong,nghe_nghiep,noi_cong_tac,hoc_vi,hoc_ham,giai_thuong,so_dien_thoai,dia_chi,ghi_chu,chua_xac_minh,id_me',
  'D0_001,ĐỨC QUẬN CÔNG,xuat_dinh,Nam,0,,,1,da_mat,,,19/01,,,,,,,,,,0,',
  'D1_001,LÊ NGỌC BIỂN,xuat_dinh,Nam,1,D0_001,,1,da_mat,,,25/02,,,,,,,,,,0,',
].join('\n');
const parsed = parseCSVToMembers(csv);
check('CSV giữ doi=0 và id_bo Thủy tổ', parsed.members[0]?.doi === 0 && parsed.members[1]?.doi === 1 && parsed.members[1]?.id_bo === 'D0_001', JSON.stringify(parsed.members.map((m) => [m.id, m.doi, m.id_bo])));

// Cây: Thủy tổ là gốc, ô trên Cụ Tổ, thẻ lớn (founder) thuộc Thủy tổ.
const layout = buildOrgTreeLayout(members, new Set());
const cardTo = layout.cardById.get('D0_001');
const cardCu = layout.cardById.get('D1_001');
check('Thủy tổ có ô riêng trên Cụ Tổ', Boolean(cardTo && cardCu && cardTo.y < cardCu.y), `y=${cardTo?.y}/${cardCu?.y}`);
check('Thẻ lớn thuộc Thủy tổ khi có doi=0', cardTo?.isFounder === true && cardCu?.isFounder === false);
check('Không ai chưa nối', layout.unlinkedMembers.length === 0, layout.unlinkedMembers.map((m) => m.id).join(','));

// Validator: R2/R3/R4 không báo Thủy tổ/Cụ Tổ; đời 3 sinh 1920 còn sống chỉ R5b.
const rules = checkDataRules(members, { nowYear: 2026 });
check('R2/R3/R4 = 0 với Thủy tổ', rules.counts.R2 === 0 && rules.counts.R3 === 0 && rules.counts.R4 === 0, JSON.stringify(rules.issues));
check('Đời 3 sinh 1920 còn sống: R5b cảnh báo, không R5a chặn', rules.counts.R5a === 0 && rules.issues.some((i: { rule: string; memberId: string }) => i.rule === 'R5b' && i.memberId === 'D3_001'), JSON.stringify(rules.issues));
const noBirth = members.map((m) => (m.id === 'D3_001' ? { ...m, nam_sinh: '' } : m));
check('Đời 3 còn sống thiếu năm sinh vẫn chặn R5a', checkDataRules(noBirth, { nowYear: 2026 }).counts.R5a === 1);
const tooOld = members.map((m) => (m.id === 'D3_001' ? { ...m, nam_sinh: '1900' } : m));
check('Đời 3 còn sống 126 tuổi vẫn chặn R5a', checkDataRules(tooOld, { nowYear: 2026 }).counts.R5a === 1);

// Thống kê: hàng Thủy tổ riêng, tổng khớp.
const stats = computeStatistics(members);
check('Thống kê có hàng doi=0 và tổng khớp', stats.byGeneration[0]?.[0] === 0 && stats.total === 6);

// Phả ký: Thủy tổ đầu sách, số đời chỉ đếm đời >=1.
const sach = buildPhaKy(members);
check('Phả ký Thủy tổ trước đời 1, soDoi=3', sach.cacDoi[0]?.doi === 0 && sach.cacDoi[1]?.doi === 1 && sach.soDoi === 3, JSON.stringify(sach.cacDoi.map((d) => d.doi)));

// Nối chi: Thủy tổ là gốc cây chính, không liệt kê đầu chi chưa nối.
check('Thủy tổ không bị liệt kê đầu chi chưa nối', branchHeads(members).length === 0, branchHeads(members).map((h) => h.head.id).join(','));

// Trạng thái chưa xác nhận: ô trống trong file <-> chua_ro trong app.
const csvBlank = [
  'id,ho_ten,vai_tro,gioi_tinh,doi,id_bo,id_chong,thu_tu,trang_thai,nam_sinh,ngay_mat,ngay_gio_am,thong_tin_chong,nghe_nghiep,noi_cong_tac,hoc_vi,hoc_ham,giai_thuong,so_dien_thoai,dia_chi,ghi_chu,chua_xac_minh,id_me',
  'D3_011,LÊ THỊ SUM,con_gai,Nu,3,D2_003,,2,,1920,,,,,,,,,,,1,D2_003_V1',
  'D3_012,NGƯỜI CÓ GIỖ,con_gai,Nu,3,D2_003,,3,,1930,,1/1,,,,,,,,,,0,D2_003_V1',
  'D3_013,NGƯỜI SỐNG,con_gai,Nu,3,D2_003,,4,con_song,1934,,,,,,,,,,,0,D2_003_V1',
].join('\n');
const parsedBlank = parseCSVToMembers(csvBlank);
check('CSV trang_thai trống -> chua_ro', parsedBlank.members[0]?.trang_thai === 'chua_ro', parsedBlank.members[0]?.trang_thai);
check('CSV trống nhưng có ngày giỗ -> da_mat', parsedBlank.members[1]?.trang_thai === 'da_mat');
check('CSV con_song giữ nguyên', parsedBlank.members[2]?.trang_thai === 'con_song');
check('Nhãn chua_ro là Chưa xác nhận', TRANG_THAI_LABELS.chua_ro === 'Chưa xác nhận');
const exported = serializeMembersCsv(parsedBlank.members);
const reimported = parseCSVToMembers(exported.replace(/^\uFEFF/, ''));
check('Xuất CSV chua_ro để trống, nhập lại vẫn chua_ro',
  !exported.includes('chua_ro') && reimported.members[0]?.trang_thai === 'chua_ro',
  exported.split('\n')[1]);
const unknownMembers = members.map((m) => (m.id === 'D3_001' ? { ...m, trang_thai: 'chua_ro' as const } : m));
const rulesUnknown = checkDataRules(unknownMembers, { nowYear: 2026 });
check('Validator bỏ qua R5 cho chua_ro, đếm unknown riêng',
  rulesUnknown.counts.R5a === 0 && !rulesUnknown.issues.some((i: { rule: string; memberId: string }) => i.rule === 'R5b' && i.memberId === 'D3_001')
  && rulesUnknown.stats.unknown === 1 && rulesUnknown.stats.alive === 0,
  JSON.stringify(rulesUnknown.stats));
const statsUnknown = computeStatistics(unknownMembers);
check('Thống kê chua_ro riêng, alive+deceased+unknown=total',
  statsUnknown.unknown === 1 && statsUnknown.alive + statsUnknown.deceased + statsUnknown.unknown === statsUnknown.total
  && statsUnknown.unknownTotals.con_gai === 1);
const sachUnknown = buildPhaKy(unknownMembers);
check('Phả ký đếm chuaRo riêng', sachUnknown.chuaRo === 1 && sachUnknown.conSong === 0);

console.log(`\n${passed} đạt, ${failed} không đạt`);
if (failed) process.exit(1);
