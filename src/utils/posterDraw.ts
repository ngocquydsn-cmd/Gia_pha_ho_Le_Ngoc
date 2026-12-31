// Vẽ phả đồ khổ lớn theo posterLayout (đơn vị mm). Dùng chung cho trình
// duyệt (printExport.renderPosterCanvas) và script xuất PNG bằng Node
// (@napi-rs/canvas) để hai đường vẽ giống hệt nhau. Lệnh CL 011 lần 3.
import type { Member } from '../types/genealogy';
import { POSTER_MM, POSTER_TITLE_ZONE, POSTER_COUPLET_ZONE, GEN_LABEL, type PosterLabel, type PosterLayout } from './posterLayout';
import { POSTER_FONTS } from './posterFonts';
import {
  assignBranches,
  branchColorOf,
  branchIndexOf,
  NEUTRAL_BRANCH,
  type BranchInfo,
  type BranchPalette,
} from './branchColors';

/** Nhãn đời ô ngang "ĐỜI N" một dòng, chữ trắng căn giữa nền đỏ (lệnh 023). */
export function drawGenLabel(ctx: CanvasRenderingContext2D, label: PosterLabel) {
  const w = label.w ?? GEN_LABEL.w, h = label.h ?? GEN_LABEL.h, r = GEN_LABEL.radiusMm;
  const x = label.cx - w / 2, y = label.cy - h / 2;
  ctx.save();
  ctx.fillStyle = '#b91c1c';
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${GEN_LABEL.fontMm}px "Be Vietnam Pro"`;
  ctx.fillText(label.doi === 0 ? 'THỦY TỔ' : `ĐỜI ${label.doi}`, label.cx, label.cy + GEN_LABEL.fontMm * 0.04);
  ctx.restore();
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ctx = any;


// Tiêu đề trên dải chiếu thư đỏ của ảnh nền không chữ: vẽ chữ vàng
// "GIA PHẢ DÒNG TỘC HỌ <họ của Cụ Tổ>" để bản chia sẻ không trống tên họ.
export interface PosterTextSettings {
  ten_ho?: string; cau_doi_trai?: string; cau_doi_phai?: string;
  /** Màu theo nhánh đời 3 trên bản in (mặc định BẬT; false = màu cũ). */
  mauTheoNhanh?: boolean;
  /** Lệnh 032: khung in đã có sẵn chữ cuộn thư + câu đối (khung Gemini của -Ocach) thì không vẽ chữ đè. */
  khungCoSanChu?: boolean;
}
export const DEFAULT_COUPLET_LEFT = 'Phúc Đức Tổ Tiên Gieo Trồng Từ Kiếp Trước';
export const DEFAULT_COUPLET_RIGHT = 'Nhân Tâm Con Cháu Bồi Đắp Mãi Về Sau';
// Ảnh nền trống chữ (017): app tự viết cuộn thư + câu đối đúng vị trí cuộn thư và cột câu đối.
export function drawPosterTitle(ctx: Ctx, members: Member[], text?: PosterTextSettings) {
  if (text?.khungCoSanChu) return;
  const root = [...members].filter((m) => m.doi >= 1).sort((a, b) => a.doi - b.doi)[0] ?? [...members].sort((a, b) => a.doi - b.doi)[0];
  const surname = (text?.ten_ho?.trim() || (root?.ho_ten ?? '').trim().split(/\s+/)[0] || '').toUpperCase();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#7f1d1d';
  // Chữ chỉ trong phần giấy trơn giữa hai trục cuộn thư (POSTER_TITLE_ZONE,
  // x 1110-1310, y 125-195mm): Barlow Semi Condensed hẹp nên cỡ ~22mm vẫn
  // vừa bề rộng tối đa 190mm; họ dài thì tự co thêm, hai dòng cùng cỡ.
  const titleFont = (s: number) => { ctx.font = `600 ${s}px "Barlow Semi Condensed", "Be Vietnam Pro", sans-serif`; };
  const fitTitle = (t: string) => { let s = 28; titleFont(s); while (s > 10 && ctx.measureText(t).width > POSTER_TITLE_ZONE.maxTextW) { s -= 1; titleFont(s); } return s; };
  const line2 = surname ? `HỌ ${surname}` : '';
  const titleSize = Math.min(fitTitle('GIA PHẢ DÒNG TỘC'), line2 ? fitTitle(line2) : 28);
  titleFont(titleSize);
  const titleCx = (POSTER_TITLE_ZONE.x0 + POSTER_TITLE_ZONE.x1) / 2; // tâm ô giấy, lệch tâm khổ 10mm
  ctx.fillText('GIA PHẢ DÒNG TỘC', titleCx, POSTER_TITLE_ZONE.line1Y);
  if (line2) ctx.fillText(line2, titleCx, POSTER_TITLE_ZONE.line2Y);
  // Câu đối dọc đỏ 2 bên: mỗi từ một dòng trong cột câu đối của khung.
  ctx.fillStyle = '#b91c1c';
  const coupletWords = (t: string) => t.trim().split(/\s+/).filter(Boolean);
  const coupletSize = (words: string[]) => {
    if (!words.length) return 40;
    const step = Math.min(72, 600 / words.length);
    let size = Math.min(40, step * 0.72);
    do { ctx.font = `600 ${size}px "Barlow Semi Condensed", "Be Vietnam Pro", sans-serif`; if (Math.max(...words.map((w) => ctx.measureText(w.toUpperCase()).width)) <= POSTER_COUPLET_ZONE.maxTextW) break; size -= 2; } while (size > 18);
    return size;
  };
  const leftWords = coupletWords(text?.cau_doi_trai?.trim() || DEFAULT_COUPLET_LEFT);
  const rightWords = coupletWords(text?.cau_doi_phai?.trim() || DEFAULT_COUPLET_RIGHT);
  const sharedSize = Math.min(coupletSize(leftWords), coupletSize(rightWords));
  const couplet = (words: string[], cx: number) => {
    if (!words.length) return;
    const top = 300, bottom = 900, step = Math.min(72, (bottom - top) / words.length);
    ctx.font = `600 ${sharedSize}px "Barlow Semi Condensed", "Be Vietnam Pro", sans-serif`;
    const y0 = (top + bottom) / 2 - ((words.length - 1) * step) / 2;
    words.forEach((w, i) => ctx.fillText(w.toUpperCase(), cx, y0 + i * step));
  };
  couplet(leftWords, POSTER_COUPLET_ZONE.leftCx);
  couplet(rightWords, POSTER_COUPLET_ZONE.rightCx);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
}

/**
 * Ngăn của từng người trong khối ghép dọc (anh Hán 16/12/2026: vạch mờ
 * chia ngăn từng người, vạch phải chuẩn). Mỗi người một ngăn cao đúng
 * phần tự nhiên của mình, cách nhau khe 2mm; vạch chia nằm chính giữa
 * khe (personTops[i] − 1), không cắt chữ người trên/người dưới.
 */
export function blockPersonSlots(box: { y: number; h: number; personTops: number[] }) {
  return box.personTops.map((top, i) => {
    const bottom = i + 1 < box.personTops.length ? box.personTops[i + 1] - 2 : box.y + box.h;
    return { top, height: bottom - top, dividerY: i > 0 ? top - 1 : null };
  });
}

/** Thông tin nhánh cho bản in; null khi tắt màu hoặc họ không phân nhánh được. */
export function printBranchInfo(members: Member[], text?: PosterTextSettings): BranchInfo | null {
  if (text?.mauTheoNhanh === false) return null;
  const info = assignBranches(members);
  return info.roots.length >= 2 ? info : null;
}

/**
 * Màu nhánh của một ngăn người trong ô in (người chính + vợ). Thủy tổ/Cụ
 * Tổ (đời 0–1) giữ nền trắng ngà + viền đỏ trang trọng như cũ (null);
 * người trung tính còn lại dùng tông ấm riêng.
 */
export function slotBranchPalette(info: BranchInfo | null, primary: Member): BranchPalette | null {
  if (!info || primary.doi <= 1) return null;
  return branchColorOf(info, primary) ?? NEUTRAL_BRANCH;
}

/** Viền ô in: theo nhánh nếu mọi ngăn cùng một nhánh, không thì đỏ như cũ. */
export function boxBranchBorder(
  info: BranchInfo | null,
  primaries: Member[],
  fallback: string,
): string {
  const palettes = primaries.map((m) => slotBranchPalette(info, m));
  if (!palettes.length || palettes.some((c) => !c)) return fallback;
  const borders = new Set(palettes.map((c) => c!.border));
  return borders.size === 1 ? palettes[0]!.border : fallback;
}

/**
 * Chú giải màu nhánh một hàng ở chân bản in (trên dòng "Khổ 120×240…").
 * Chỉ vẽ khi hàng chú giải không đè ô người nào — bố cục không cho phép
 * thì bỏ qua, không phá khung in.
 */
export function drawBranchLegendStrip(
  ctx: Ctx,
  boxes: { x: number; y: number; w: number; h: number }[],
  info: BranchInfo | null,
): boolean {
  if (!info || info.roots.length < 2) return false;
  const y = POSTER_MM.h - 62;
  const h = 11;
  if (boxes.some((b) => b.y < y + h + 2 && b.y + b.h > y - 2)) return false;
  const label = `Màu nhánh Đời ${info.branchDoi}:`;
  const items = info.roots.map((r, i) => ({
    name: `N${i + 1} ${r.ho_ten}`,
    c: info.colorOfRoot.get(r.id)!,
  }));
  let fs = 6.2;
  const measure = () => {
    ctx.font = `600 ${fs}px "Be Vietnam Pro", sans-serif`;
    return (
      ctx.measureText(label).width +
      items.reduce((sum, it) => sum + 14 + ctx.measureText(it.name).width + 10, 0)
    );
  };
  while (fs > 4 && measure() > POSTER_MM.w - 280) fs -= 0.4;
  if (measure() > POSTER_MM.w - 280) return false;
  let x = (POSTER_MM.w - measure()) / 2;
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${fs}px "Be Vietnam Pro", sans-serif`;
  ctx.fillStyle = '#57534e';
  ctx.fillText(label, x, y + h / 2);
  x += ctx.measureText(label).width + 10;
  for (const it of items) {
    ctx.fillStyle = it.c.bg;
    ctx.strokeStyle = it.c.border;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.rect(x, y + 1.5, 11, h - 3);
    ctx.fill();
    ctx.stroke();
    x += 14;
    ctx.fillStyle = '#292524';
    ctx.fillText(it.name, x, y + h / 2);
    x += ctx.measureText(it.name).width + 10;
  }
  ctx.restore();
  return true;
}

/** Nhãn nhỏ "N1" góc trên trái ngăn — in đen trắng vẫn biết nhánh nào. */
export function drawBranchTag(
  ctx: Ctx,
  info: BranchInfo | null,
  primary: Member,
  x: number,
  y: number,
) {
  if (!info) return;
  const idx = branchIndexOf(info, primary);
  const palette = slotBranchPalette(info, primary);
  if (!idx || !palette) return;
  ctx.save();
  ctx.font = '700 3.4px "Be Vietnam Pro", sans-serif';
  ctx.fillStyle = palette.border;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`N${idx}`, x + 1.2, y + 0.8);
  ctx.restore();
}

export function drawPoster(
  ctx: Ctx,
  layout: PosterLayout,
  members: Member[],
  frameImg: unknown | null,
  dateStr: string,
  text?: PosterTextSettings,
) {
  const fontSpec = POSTER_FONTS[layout.font];
  ctx.fillStyle = '#f7ead0';
  ctx.fillRect(0, 0, POSTER_MM.w, POSTER_MM.h);
  if (frameImg) ctx.drawImage(frameImg, 0, 0, POSTER_MM.w, POSTER_MM.h);
  drawPosterTitle(ctx, members, text);
  const mmFont = (weight: number, mm: number, family = fontSpec.family) => {
    ctx.font = `${weight} ${mm}px "${family}", "Be Vietnam Pro", sans-serif`;
  };

  // Line gấp khúc vuông góc, vẽ trước ô. Nét 1,2mm đỏ đậm; nối theo mẹ đứt nét cam.
  ctx.lineCap = 'square';
  for (const line of layout.lines) {
    ctx.beginPath();
    for (const seg of line.segments) {
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
    }
    ctx.lineWidth = 1.2;
    if (line.motherLink) {
      ctx.strokeStyle = '#ea580c';
      ctx.setLineDash([4, 3]);
    } else {
      ctx.strokeStyle = '#b91c1c';
      ctx.setLineDash([]);
    }
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Ô/khối: nền theo màu nhánh đời 3 (vợ nhạt hơn một bậc), viền theo
  // nhánh; tắt màu thì nền trắng ngà + viền đỏ như cũ. Chữ giữ màu vai
  // trò: chồng đỏ, vợ đen, con gái xanh dương.
  const branchInfo = printBranchInfo(members, text);
  const byId = new Map(members.map((m) => [m.id, m]));
  for (const box of layout.boxes) {
    ctx.fillStyle = '#fffdf5';
    ctx.strokeStyle = boxBranchBorder(branchInfo, box.persons.map((pp) => pp.member), '#b91c1c');
    ctx.lineWidth = box.doi <= 4 ? 0.7 : 0.5;
    ctx.beginPath();
    ctx.rect(box.x, box.y, box.w, box.h);
    ctx.fill();
    ctx.stroke();
    // Khối ghép: vạch mờ chia ngăn từng người, nằm giữa khe 2mm giữa
    // hai ngăn (blockPersonSlots). Chữ vẽ riêng trong ngăn của từng
    // người, căn giữa ngăn — trước đây vẽ dồn một mạch nên chữ trôi
    // lên trên, vạch càng xuống càng lệch cắt vào tên, đáy ô thừa trống.
    const slots = blockPersonSlots(box);
    if (branchInfo) {
      box.persons.forEach((person, i) => {
        const palette = slotBranchPalette(branchInfo, person.member);
        const slot = slots[i];
        if (!palette || !slot) return;
        ctx.fillStyle = palette.bg;
        ctx.fillRect(box.x + 0.4, slot.top + 0.4, box.w - 0.8, slot.height - 0.8);
        drawBranchTag(ctx, branchInfo, person.member, box.x, slot.top);
      });
    }
    if (box.kind === 'block') {
      ctx.strokeStyle = '#b8ab98';
      ctx.lineWidth = 0.4;
      for (const slot of slots) {
        if (slot.dividerY === null) continue;
        ctx.beginPath();
        ctx.moveTo(box.x + 1, slot.dividerY);
        ctx.lineTo(box.x + box.w - 1, slot.dividerY);
        ctx.stroke();
      }
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const personLines = box.persons.map((person) => {
      const ids = new Set([person.member.id, ...person.wives.map((w) => w.id)]);
      return box.textLines.filter((l) => ids.has(l.memberId));
    });
    personLines.forEach((lines, i) => {
      const slot = slots[i] ?? { top: box.y, height: box.h };
      const totalH = lines.reduce((s, l) => s + (l.lineHeightMm ?? l.fontMm * 1.25) + l.gapBeforeMm, 0);
      let cursor = slot.top + Math.max(2, (slot.height - totalH) / 2);
      // Dải nền nhạt hơn cho phần vợ trong ngăn (cùng tông nhà chồng).
      const palette = slotBranchPalette(branchInfo, box.persons[i]?.member as Member);
      if (palette && box.persons[i]?.wives.length) {
        let y = cursor;
        let wifeTop: number | null = null;
        let wifeBottom = 0;
        for (const line of lines) {
          y += line.gapBeforeMm;
          const lh = line.lineHeightMm ?? line.fontMm * 1.25;
          if (line.kind === 'wife' || (line.kind === 'life' && byId.get(line.memberId)?.vai_tro === 'vo_dau')) {
            if (wifeTop === null) wifeTop = y - line.gapBeforeMm;
            wifeBottom = y + lh;
          }
          y += lh;
        }
        if (wifeTop !== null) {
          ctx.fillStyle = palette.wifeBg;
          ctx.fillRect(box.x + 0.4, wifeTop, box.w - 0.8, wifeBottom - wifeTop);
        }
      }
      for (const line of lines) {
        cursor += line.gapBeforeMm;
        const person = byId.get(line.memberId);
        const color =
          line.kind === 'placeholder' || line.kind === 'martyr' ? '#e60000'
          : line.kind === 'wife' || line.kind === 'note' ? '#1c1917'
          : person?.vai_tro === 'con_gai' ? '#0000cc'
          : line.kind === 'life' && person?.vai_tro === 'vo_dau' ? '#1c1917'
          : '#e60000';
        mmFont(fontSpec.weight, line.fontMm);
        ctx.fillStyle = color;
        ctx.fillText(line.text, box.x + box.w / 2, cursor + line.fontMm * fontSpec.capHeightEm + line.fontMm * 0.12);
        cursor += (line.lineHeightMm ?? line.fontMm * 1.25);
      }
    });
    ctx.textAlign = 'left';
  }

  // Huy hiệu số đời trên đầu mỗi khung (bổ sung 012): tròn đỏ chữ trắng,
  // đường kính 5mm, chỉ số đời; chữ số cao ~3mm (Be Vietnam Pro cap 0,74em
  // × 4,1mm ≈ 3,03mm), đậm 700 — đúng weight printExport đã nạp/kiểm font.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  for (const badge of layout.badges) {
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.arc(badge.cx, badge.cy, badge.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    mmFont(700, 4.1, 'Be Vietnam Pro');
    ctx.fillText(badge.doi === 0 ? 'Tổ' : String(badge.doi), badge.cx, badge.cy + 1.52);
  }

  // Nhãn đời ô ngang: toạ độ từ posterLayout (đã tránh chồng ô/line,
  // script kiem-pha-do kiểm cùng toạ độ này).
  for (const label of layout.labels) drawGenLabel(ctx, label);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  drawBranchLegendStrip(ctx, layout.boxes, branchInfo);

  // Chân trang trong khung, phía trên viền hoa văn.
  mmFont(600, 5.5, 'Be Vietnam Pro');
  ctx.fillStyle = '#57534e';
  ctx.textAlign = 'center';
  ctx.fillText(
    `Khổ 120×240 cm • ${members.length} người • In ngày ${dateStr}`,
    POSTER_MM.w / 2,
    POSTER_MM.h - 38, // trên viền hoa văn, dưới vùng cây
  );
  ctx.textAlign = 'left';
}
