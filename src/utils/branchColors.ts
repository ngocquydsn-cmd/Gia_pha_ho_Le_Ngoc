// Màu theo nhánh (họ Lê Ngọc chốt 28/12/2026, theo mẫu phả đồ chữ dọc
// mỗi nhánh một màu chạy xuống con cháu): áp dụng cây màn hình (chữ dọc +
// chữ ngang) và mọi bản in cây chính 120×240. Phả ký dạng sách không đổi.
//
// Định nghĩa nhánh TỔNG QUÁT (không hardcode họ nào): nhánh = tổ tiên
// suất đinh ở ĐỜI 3 của mỗi người. Họ không có đủ suất đinh đời 3 để
// phân nhánh (< 2 người) thì lùi về đời sâu nhất ≤ 3 có ≥ 2 suất đinh;
// không đời nào đủ thì không tô màu nhánh (màu trung tính như cũ).
// - Suất đinh/con gái: theo chuỗi id_bo lên tới người đầu nhánh đời 3.
// - Vợ/con dâu: theo nhánh nhà chồng, nền nhạt hơn một bậc.
// - Trên đời nhánh (Thủy tổ, Cụ Tổ, đời 2, vợ đời 1–2), con gái đời 3
//   (chưa thuộc nhánh suất đinh nào) và người chưa nối: trung tính.
import type { Member } from '../types/genealogy';

export interface BranchPalette {
  /** Nền ô người trong nhánh (nhẹ, chữ đen/đỏ/xanh vẫn đọc rõ khi in). */
  bg: string;
  /** Nền vợ/con dâu cùng nhánh — nhạt hơn bg một bậc. */
  wifeBg: string;
  /** Viền ô + thanh tiêu đề: đậm để phân biệt cả khi in đen trắng. */
  border: string;
  /** Chữ trên nền border (thanh tiêu đề). */
  onBorder: string;
}

/**
 * 12 tông nhẹ phân biệt rõ, xếp xen kẽ nóng/lạnh để nhánh kề nhau không
 * lẫn. Nền đều rất nhạt (tương phản với chữ đen > 10:1), viền đủ đậm để
 * in đen trắng vẫn khác độ xám nhau. Hơn 12 nhánh thì quay vòng bảng màu
 * (chú giải vẫn ghi tên người đầu nhánh).
 */
export const BRANCH_PALETTE: BranchPalette[] = [
  { bg: '#fde3e0', wifeBg: '#fff1ef', border: '#b3402f', onBorder: '#ffffff' }, // đỏ gạch
  { bg: '#d9f0e3', wifeBg: '#edf8f1', border: '#2e7d4f', onBorder: '#ffffff' }, // xanh lá
  { bg: '#dbeafe', wifeBg: '#eff6ff', border: '#2f5fb3', onBorder: '#ffffff' }, // xanh dương
  { bg: '#fdf0cd', wifeBg: '#fff8e1', border: '#9a6b12', onBorder: '#ffffff' }, // vàng nghệ
  { bg: '#e9e2fb', wifeBg: '#f4f0fe', border: '#6d4fc2', onBorder: '#ffffff' }, // tím
  { bg: '#fbe0f1', wifeBg: '#fef0f8', border: '#b03a7a', onBorder: '#ffffff' }, // hồng
  { bg: '#d7f0ec', wifeBg: '#ebf8f5', border: '#1f7a6d', onBorder: '#ffffff' }, // xanh ngọc
  { bg: '#eef3c8', wifeBg: '#f7fae3', border: '#6b7d1a', onBorder: '#ffffff' }, // xanh nõn
  { bg: '#ffe5d0', wifeBg: '#fff3e8', border: '#b85a17', onBorder: '#ffffff' }, // cam
  { bg: '#d9f2fb', wifeBg: '#edf9fe', border: '#1c7ea6', onBorder: '#ffffff' }, // xanh da trời
  { bg: '#f3e2d3', wifeBg: '#faf1e8', border: '#8a5a2b', onBorder: '#ffffff' }, // nâu đất
  { bg: '#e2e8f0', wifeBg: '#f1f5f9', border: '#475569', onBorder: '#ffffff' }, // xám xanh
];

/** Màu trung tính cho người trên đời nhánh / chưa nối (trang trọng, ấm). */
export const NEUTRAL_BRANCH: BranchPalette = {
  bg: '#f7f0dd', wifeBg: '#fbf7ea', border: '#8a6d3b', onBorder: '#ffffff',
};

export interface BranchInfo {
  /** Đời làm gốc nhánh (3, hoặc lùi 2/1); 0 = họ không phân nhánh được. */
  branchDoi: number;
  /** Người đầu nhánh theo thứ tự cây (để chú giải + gán màu ổn định). */
  roots: Member[];
  /** memberId → người đầu nhánh của họ; thiếu = trung tính. */
  rootOf: Map<string, Member>;
  /** rootId → màu của nhánh. */
  colorOfRoot: Map<string, BranchPalette>;
}

/** Thứ tự cây của người đầu nhánh: theo thứ tự của bố rồi của chính mình. */
function rootOrder(members: Member[]): (a: Member, b: Member) => number {
  const byId = new Map(members.map((m) => [m.id, m]));
  const chain = (m: Member): number[] => {
    const out: number[] = [];
    let cur: Member | undefined = m;
    const seen = new Set<string>();
    while (cur && !seen.has(cur.id)) {
      seen.add(cur.id);
      out.unshift(cur.thu_tu || 999);
      cur = cur.id_bo ? byId.get(cur.id_bo) : undefined;
    }
    return out;
  };
  const cache = new Map(members.map((m) => [m.id, chain(m)]));
  return (a, b) => {
    const ca = cache.get(a.id) ?? [];
    const cb = cache.get(b.id) ?? [];
    for (let i = 0; i < Math.max(ca.length, cb.length); i++) {
      const d = (ca[i] ?? 0) - (cb[i] ?? 0);
      if (d) return d;
    }
    return a.id.localeCompare(b.id);
  };
}

/**
 * Gán nhánh cho mọi người. Hàm thuần, không phụ thuộc họ cụ thể.
 * Vợ theo chồng (id_chong); con dâu chưa rõ chồng nối theo id_bo (bố
 * chồng) thì theo nhánh của bố chồng nếu bố chồng đã thuộc một nhánh.
 */
export function assignBranches(members: Member[]): BranchInfo {
  const byId = new Map(members.map((m) => [m.id, m]));
  let branchDoi = 0;
  for (const doi of [3, 2, 1]) {
    if (members.filter((m) => m.doi === doi && m.vai_tro === 'xuat_dinh').length >= 2) {
      branchDoi = doi;
      break;
    }
  }
  const roots = branchDoi
    ? members
        .filter((m) => m.doi === branchDoi && m.vai_tro === 'xuat_dinh')
        .sort(rootOrder(members))
    : [];
  const colorOfRoot = new Map(
    roots.map((r, i) => [r.id, BRANCH_PALETTE[i % BRANCH_PALETTE.length]]),
  );
  const rootIds = new Set(roots.map((r) => r.id));

  // Tổ tiên suất đinh ở đời nhánh của một người (đi theo id_bo).
  const rootForLineage = (start: Member | undefined): Member | null => {
    let cur = start;
    const seen = new Set<string>();
    while (cur && !seen.has(cur.id)) {
      seen.add(cur.id);
      if (rootIds.has(cur.id)) return cur;
      if (cur.doi <= branchDoi) return null; // đã qua đời nhánh mà không gặp gốc
      cur = cur.id_bo ? byId.get(cur.id_bo) : undefined;
    }
    return null;
  };

  const rootOf = new Map<string, Member>();
  if (branchDoi) {
    for (const m of members) {
      let root: Member | null = null;
      if (m.vai_tro === 'vo_dau') {
        const husband = m.id_chong ? byId.get(m.id_chong) : undefined;
        root = rootForLineage(husband);
        // Con dâu chưa rõ chồng, nối theo bố chồng: bố chồng thuộc nhánh
        // nào thì nhà chồng tương lai thuộc nhánh đó (bố chồng là gốc
        // nhánh thì chính nhánh đó).
        if (!root && !husband && m.id_bo) root = rootForLineage(byId.get(m.id_bo));
      } else {
        root = rootForLineage(m);
      }
      if (root) rootOf.set(m.id, root);
    }
  }
  return { branchDoi, roots, rootOf, colorOfRoot };
}

/** Màu nhánh của một người; null = trung tính (không tô theo nhánh). */
export function branchColorOf(info: BranchInfo, member: Member): BranchPalette | null {
  const root = info.rootOf.get(member.id);
  return root ? info.colorOfRoot.get(root.id) ?? null : null;
}

/** Số thứ tự nhánh (1..n) để gắn nhãn N1, N2… — in đen trắng vẫn phân biệt. */
export function branchIndexOf(info: BranchInfo, member: Member): number {
  const root = info.rootOf.get(member.id);
  return root ? info.roots.findIndex((r) => r.id === root.id) + 1 : 0;
}

/** Nền theo vai trò: vợ/con dâu nhạt hơn một bậc so với nhà chồng. */
export function branchBgOf(info: BranchInfo, member: Member): string | null {
  const c = branchColorOf(info, member);
  if (!c) return null;
  return member.vai_tro === 'vo_dau' ? c.wifeBg : c.bg;
}

// --- Bật/tắt dùng chung cây màn hình + bản in ---------------------------
// Một lựa chọn duy nhất, nhớ trên máy: nút "Màu theo nhánh" ở điều khiển
// cây và ô tích trong hộp In ấn cùng đọc/ghi khóa này. Mặc định BẬT.
export const BRANCH_COLOR_KEY = 'gia_pha_mau_theo_nhanh';

export function docMauTheoNhanh(): boolean {
  try {
    return localStorage.getItem(BRANCH_COLOR_KEY) !== '0';
  } catch {
    return true;
  }
}

export function luuMauTheoNhanh(on: boolean): void {
  try {
    localStorage.setItem(BRANCH_COLOR_KEY, on ? '1' : '0');
  } catch {
    /* máy không cho lưu thì thôi, vẫn đổi trong phiên này */
  }
}
