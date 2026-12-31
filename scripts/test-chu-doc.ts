// Kiểm chữ dọc trên cây MÀN HÌNH (họ Lê Ngọc chốt 28/12/2026): tên từng từ
// một hàng, ô hẹp lại, cây gọn chiều ngang; mặc định (bản in) giữ chữ ngang.
import type { Member } from '../src/types/genealogy';
import {
  buildOrgTreeLayout,
  CARD_WIDTH,
  docMetrics,
  fitNameFontSize,
  nameWords,
  verticalCardSize,
  verticalPersonHeight,
} from '../src/utils/treeLayout';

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

// Tách từ: 3 từ / 5 từ / 1 từ.
check('Tách tên 3 từ', nameWords('LÊ NGỌC BIỂN').join('/') === 'LÊ/NGỌC/BIỂN');
check('Tách tên 5 từ', nameWords('LÊ NGỌC HỒ KHÁNH NGÂN').length === 5);
check('Tên 1 từ giữ 1 hàng', nameWords('MỌN').length === 1);
check('Tên 5 từ cao hơn tên 3 từ, tên 1 từ thấp nhất',
  verticalPersonHeight(member({ ho_ten: 'LÊ NGỌC HỒ KHÁNH NGÂN' })) >
    verticalPersonHeight(member({ ho_ten: 'LÊ NGỌC BIỂN' })) &&
  verticalPersonHeight(member({ ho_ten: 'MỌN' })) <
    verticalPersonHeight(member({ ho_ten: 'LÊ NGỌC BIỂN' })));

// Kích thước ô dọc: không vợ hẹp nhất, thêm vợ thêm cột, quá 3 cột xuống hàng.
const chong = member({ id: 'D5_001', ho_ten: 'LÊ NGỌC VINH', doi: 5 });
const vo1 = member({ id: 'D5_001_V1', ho_ten: 'NGUYỄN THỊ YẾN', vai_tro: 'vo_dau', gioi_tinh: 'Nu', doi: 5, id_chong: 'D5_001' });
const vo2 = member({ ...vo1, id: 'D5_001_V2', thu_tu: 2 } as Partial<Member>);
const vo3 = member({ ...vo1, id: 'D5_001_V3', thu_tu: 3 } as Partial<Member>);
const vo4 = member({ ...vo1, id: 'D5_001_V4', thu_tu: 4 } as Partial<Member>);
const s0 = verticalCardSize(chong, [], false);
const s1 = verticalCardSize(chong, [vo1], false);
const s2 = verticalCardSize(chong, [vo1, vo2], false);
const s4 = verticalCardSize(chong, [vo1, vo2, vo3, vo4], false);
check('Ô không vợ hẹp hơn hẳn ô ngang 204', s0.width < CARD_WIDTH / 2, `w=${s0.width}`);
check('Ô 1 vợ vẫn hẹp hơn ô ngang', s1.width < CARD_WIDTH, `w=${s1.width}`);
check('Thêm vợ thêm cột rộng dần', s0.width < s1.width && s1.width < s2.width);
check('Nhà 5 người tối đa 3 cột, xuống hàng trong ô',
  s4.columns === 3 && s4.width === s2.width && s4.height > s2.height,
  JSON.stringify(s4));

// Cây nhỏ có Thủy tổ: dọc hẹp hơn ngang, Thủy tổ vẫn trên cùng, mặc định = ngang.
const members: Member[] = [
  member({ id: 'D0_001', ho_ten: 'ĐỨC QUẬN CÔNG', doi: 0, ngay_gio_am: '19/01' }),
  member({ id: 'D1_001', ho_ten: 'LÊ NGỌC BIỂN', doi: 1, id_bo: 'D0_001', ngay_gio_am: '25/02' }),
  member({ id: 'D1_001_V1', ho_ten: 'NGUYỄN THỊ GIAO', vai_tro: 'vo_dau', gioi_tinh: 'Nu', doi: 1, id_chong: 'D1_001' }),
  member({ id: 'D1_001_V2', ho_ten: 'NGUYỄN THỊ LANG', vai_tro: 'vo_dau', gioi_tinh: 'Nu', doi: 1, id_chong: 'D1_001', thu_tu: 2 }),
];
// 12 con đời 2, mỗi con 1 vợ, mỗi nhà 3 con đời 3: cây đủ rộng để đo thu gọn.
for (let i = 1; i <= 12; i++) {
  const cid = `D2_${String(i).padStart(3, '0')}`;
  members.push(member({ id: cid, ho_ten: `LÊ NGỌC CON${i}`, doi: 2, id_bo: 'D1_001', thu_tu: i, trang_thai: 'con_song', nam_sinh: '1950' }));
  members.push(member({ id: `${cid}_V1`, ho_ten: 'TRẦN THỊ VỢ', vai_tro: 'vo_dau', gioi_tinh: 'Nu', doi: 2, id_chong: cid, trang_thai: 'con_song', nam_sinh: '1952' }));
  for (let j = 1; j <= 3; j++) {
    members.push(member({
      id: `D3_${String(i * 10 + j).padStart(3, '0')}`,
      ho_ten: j === 1 ? 'LÊ NGỌC HỒ KHÁNH NGÂN' : 'LÊ THỊ CHÁU',
      vai_tro: j === 1 ? 'con_gai' : 'xuat_dinh',
      gioi_tinh: j === 1 ? 'Nu' : 'Nam',
      doi: 3, id_bo: cid, thu_tu: j,
      trang_thai: j === 2 ? 'chua_ro' : 'con_song', nam_sinh: '1980',
    }));
  }
}
const ngang = buildOrgTreeLayout(members, new Set(), null, false, undefined, undefined, null, Infinity, 'ngang');
const doc = buildOrgTreeLayout(members, new Set(), null, false, undefined, undefined, null, Infinity, 'doc');
const macDinh = buildOrgTreeLayout(members, new Set());
check('Mặc định (bản in) giữ nguyên chữ ngang',
  macDinh.bounds.width === ngang.bounds.width && macDinh.bounds.height === ngang.bounds.height,
  `${macDinh.bounds.width}x${macDinh.bounds.height} vs ${ngang.bounds.width}x${ngang.bounds.height}`);
check('Chữ dọc thu gọn chiều rộng cây đáng kể',
  doc.bounds.width < ngang.bounds.width * 0.75,
  `doc=${Math.round(doc.bounds.width)} ngang=${Math.round(ngang.bounds.width)}`);
check('Chữ dọc đủ ô như chữ ngang', doc.cards.length === ngang.cards.length,
  `${doc.cards.length} vs ${ngang.cards.length}`);
check('Chữ dọc không ai chưa nối', doc.unlinkedMembers.length === 0);
const toDoc = doc.cardById.get('D0_001');
const cuDoc = doc.cardById.get('D1_001');
check('Thủy tổ vẫn ô lớn trên cùng ở chữ dọc',
  Boolean(toDoc && cuDoc && toDoc.isFounder && toDoc.y < cuDoc.y));
check('Ô Thủy tổ dọc hẹp hơn ô Thủy tổ ngang',
  Boolean(toDoc && ngang.cardById.get('D0_001') && toDoc.width < ngang.cardById.get('D0_001')!.width),
  `doc=${toDoc?.width} ngang=${ngang.cardById.get('D0_001')?.width}`);
// Không ô nào chồng ô khác cùng hàng đời (kiểm mọi cặp giao nhau).
let overlap = 0;
for (let i = 0; i < doc.cards.length; i++) {
  for (let j = i + 1; j < doc.cards.length; j++) {
    const a = doc.cards[i];
    const b = doc.cards[j];
    if (a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height) overlap += 1;
  }
}
check('Chữ dọc không ô nào chồng ô nào', overlap === 0, `overlap=${overlap}`);
// Thu gọn nhánh vẫn chạy ở chữ dọc.
const thuGon = buildOrgTreeLayout(members, new Set(['D1_001']), null, false, undefined, undefined, null, Infinity, 'doc');
check('Thu gọn nhánh ở chữ dọc', thuGon.cards.length === 2, `cards=${thuGon.cards.length}`);
// Xem 1 đời ở chữ dọc.
const motDoi = buildOrgTreeLayout(members, new Set(), null, false, undefined, undefined, 2, Infinity, 'doc');
check('Xem 1 đời ở chữ dọc đủ 12 ô', motDoi.cards.length === 12, `cards=${motDoi.cards.length}`);

// Mật độ "Gọn như bản in" (28/12/2026): hẹp/thấp hơn thoáng, không chồng ô,
// tên dài 5 từ + từ 6 ký tự vẫn vừa cột, Thủy tổ vẫn trên cùng.
const gon = buildOrgTreeLayout(members, new Set(), null, false, undefined, undefined, null, Infinity, 'doc', 'gon');
check('Gọn hẹp hơn thoáng đáng kể', gon.bounds.width < doc.bounds.width * 0.8,
  `gon=${Math.round(gon.bounds.width)} thoang=${Math.round(doc.bounds.width)}`);
check('Gọn thấp hơn thoáng', gon.bounds.height < doc.bounds.height,
  `gon=${Math.round(gon.bounds.height)} thoang=${Math.round(doc.bounds.height)}`);
check('Gọn đủ ô, không ai chưa nối',
  gon.cards.length === doc.cards.length && gon.unlinkedMembers.length === 0);
let overlapGon = 0;
for (let i = 0; i < gon.cards.length; i++) {
  for (let j = i + 1; j < gon.cards.length; j++) {
    const a = gon.cards[i];
    const b = gon.cards[j];
    if (a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height) overlapGon += 1;
  }
}
check('Gọn không ô nào chồng ô nào', overlapGon === 0, `overlap=${overlapGon}`);
const toGon = gon.cardById.get('D0_001');
const cuGon = gon.cardById.get('D1_001');
check('Gọn: Thủy tổ vẫn ô lớn trên cùng, Cụ Tổ đời 1 dưới',
  Boolean(toGon && cuGon && toGon.isFounder && toGon.y < cuGon.y && toGon.width > 50));
const g0 = verticalCardSize(chong, [], false, undefined, undefined, 'gon');
const g1 = verticalCardSize(chong, [vo1], false, undefined, undefined, 'gon');
const g4 = verticalCardSize(chong, [vo1, vo2, vo3, vo4], false, undefined, undefined, 'gon');
check('Gọn: ô không vợ 50px, 1 vợ 96px, tối đa 3 cột 142px',
  g0.width === 50 && g1.width === 96 && g4.columns === 3 && g4.width === 142,
  JSON.stringify({ g0, g1, g4 }));
check('Gọn: cột người 44px (ngưỡng chạm điện thoại)',
  docMetrics('gon').personColW === 44 && docMetrics('thoang').personColW === 60);
// Từ dài nhất 6 ký tự phải vừa cột gọn ở cỡ chữ đọc được (>= 8px theo ước lượng node).
const mtGon = docMetrics('gon');
const fontTuDai = fitNameFontSize('PHƯỢNG', mtGon.personColW - 4, mtGon.nameFontPx, mtGon.nameMinFontPx);
check('Gọn: từ 6 ký tự vừa cột, chữ không dưới 8px', fontTuDai >= 8, `font=${fontTuDai}`);
check('Gọn: tên 5 từ cao hơn tên 3 từ, vẫn thấp hơn thoáng',
  verticalPersonHeight(member({ ho_ten: 'LÊ NGỌC HỒ KHÁNH NGÂN' }), { density: 'gon' }) >
    verticalPersonHeight(member({ ho_ten: 'LÊ NGỌC BIỂN' }), { density: 'gon' }) &&
  verticalPersonHeight(member({ ho_ten: 'LÊ NGỌC HỒ KHÁNH NGÂN' }), { density: 'gon' }) <
    verticalPersonHeight(member({ ho_ten: 'LÊ NGỌC HỒ KHÁNH NGÂN' })));
// Thu gọn / xem 1 đời vẫn chạy ở mật độ gọn; chữ ngang bỏ qua mật độ.
const thuGonGon = buildOrgTreeLayout(members, new Set(['D1_001']), null, false, undefined, undefined, null, Infinity, 'doc', 'gon');
check('Gọn: thu gọn nhánh vẫn chạy', thuGonGon.cards.length === 2, `cards=${thuGonGon.cards.length}`);
const motDoiGon = buildOrgTreeLayout(members, new Set(), null, false, undefined, undefined, 2, Infinity, 'doc', 'gon');
check('Gọn: xem 1 đời đủ 12 ô, hẹp hơn thoáng 1 đời',
  motDoiGon.cards.length === 12 && motDoiGon.bounds.width < motDoi.bounds.width);
const ngangGon = buildOrgTreeLayout(members, new Set(), null, false, undefined, undefined, null, Infinity, 'ngang', 'gon');
check('Chữ ngang bỏ qua mật độ (bản in không đổi)',
  ngangGon.bounds.width === ngang.bounds.width && ngangGon.bounds.height === ngang.bounds.height);

console.log(`\ntest-chu-doc: ${passed} đạt, ${failed} không đạt. Rộng dọc=${Math.round(doc.bounds.width)} ngang=${Math.round(ngang.bounds.width)} (${Math.round((1 - doc.bounds.width / ngang.bounds.width) * 100)}% hẹp hơn), cao dọc=${Math.round(doc.bounds.height)} ngang=${Math.round(ngang.bounds.height)}. Gọn: rộng=${Math.round(gon.bounds.width)} cao=${Math.round(gon.bounds.height)}.`);
if (failed > 0) process.exit(1);
