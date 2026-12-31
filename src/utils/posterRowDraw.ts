// Vẽ "Xuất bản in gia phả" hàng ngang (lệnh CL 012) theo posterRowLayout,
// đơn vị mm. Dùng chung trình duyệt + script xuất PNG Node để giống hệt.
// Cách vẽ ô/nhãn/chân trang như bản theo cành 011 (posterDraw), chỉ khác
// line: nét 0,9mm, đỏ/xanh xen kẽ theo nhà, nối theo mẹ đứt nét cam.
import type { Member } from '../types/genealogy';
import { POSTER_MM } from './posterLayout';
import { ROW_GAPS, type RowLayout } from './posterRowLayout';
import { POSTER_FONTS } from './posterFonts';
import {
  boxBranchBorder,
  drawBranchLegendStrip,
  drawBranchTag,
  drawGenLabel,
  drawPosterTitle,
  printBranchInfo,
  slotBranchPalette,
  type PosterTextSettings,
} from './posterDraw';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ctx = any;

export function drawRowPoster(
  ctx: Ctx,
  layout: RowLayout,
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

  // Line gấp khúc vuông góc, vẽ trước ô.
  ctx.lineCap = 'square';
  for (const line of layout.lines) {
    ctx.beginPath();
    for (const seg of line.segments) {
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
    }
    ctx.lineWidth = ROW_GAPS.lineWidth;
    ctx.strokeStyle = line.color;
    ctx.setLineDash(line.motherLink ? [4, 3] : []);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Ô: nền theo màu nhánh đời 3 (vợ nhạt hơn), viền theo nhánh; tắt màu
  // thì nền trắng ngà + viền đỏ như cũ. Chữ giữ màu vai trò.
  // Ô cùng hàng cao bằng nhau (layout đã cho h = chiều cao hàng).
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
    // Khối cột dọc: chia chiều cao theo nội dung từng người (không chia đều —
    // người có vợ nhiều dòng hơn, chia đều làm chữ tràn đáy ô, vd
    // một ô vợ chồng đời sâu tràn năm 2004 ra ngoài, 14/12).
    // Phần tự nhiên = tổng dòng + đệm 4mm; chiều cao dư của hàng chia tỉ lệ.
    const personLines = box.persons.map((person) => {
      const ids = new Set([person.member.id, ...person.wives.map((w) => w.id)]);
      return box.textLines.filter((l) => ids.has(l.memberId));
    });
    const natural = personLines.map(
      (lines) => 4 + lines.reduce((s, l) => s + (l.lineHeightMm ?? l.fontMm * 1.25) + l.gapBeforeMm, 0),
    );
    const naturalTotal = natural.reduce((a, b) => a + b, 0) + (box.persons.length - 1) * 2;
    const slotScale = box.kind === 'block' && naturalTotal > 0 ? box.h / naturalTotal : 1;
    const slotTops: number[] = [];
    const slotHeights: number[] = [];
    {
      let acc = box.y;
      natural.forEach((h, i) => {
        if (i > 0) acc += 2 * slotScale;
        slotTops.push(acc);
        slotHeights.push(h * slotScale);
        acc += h * slotScale;
      });
    }
    if (branchInfo) {
      box.persons.forEach((person, i) => {
        const palette = slotBranchPalette(branchInfo, person.member);
        if (!palette) return;
        const top = box.kind === 'block' ? slotTops[i] : box.y;
        const height = box.kind === 'block' ? slotHeights[i] : box.h;
        ctx.fillStyle = palette.bg;
        ctx.fillRect(box.x + 0.4, top + 0.4, box.w - 0.8, height - 0.8);
        drawBranchTag(ctx, branchInfo, person.member, box.x, top);
      });
    }
    if (box.kind === 'block') {
      ctx.strokeStyle = '#b8ab98';
      ctx.lineWidth = 0.4;
      for (let i = 1; i < slotTops.length; i++) {
        const y = slotTops[i] - 1 * slotScale;
        ctx.beginPath();
        ctx.moveTo(box.x + 1, y);
        ctx.lineTo(box.x + box.w - 1, y);
        ctx.stroke();
      }
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    // Chữ căn giữa chiều cao ô (ô cùng hàng cao bằng nhau); khối cột dọc
    // chia chiều cao theo nội dung từng người, chữ căn giữa phần của mình.
    const drawLines = (
      lines: typeof box.textLines,
      top: number,
      slotH: number,
      person?: (typeof box.persons)[number],
    ) => {
      const totalH = lines.reduce((sum, l) => sum + (l.lineHeightMm ?? l.fontMm * 1.25) + l.gapBeforeMm, 0);
      let cursor = top + Math.max(2, (slotH - totalH) / 2);
      const palette = person ? slotBranchPalette(branchInfo, person.member) : null;
      if (palette && person?.wives.length) {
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
    };
    if (box.kind === 'block') {
      personLines.forEach((lines, i) => drawLines(lines, slotTops[i], slotHeights[i], box.persons[i]));
    } else {
      drawLines(box.textLines, box.y, box.h, box.persons[0]);
    }
    ctx.textAlign = 'left';
  }

  // Nhãn đời ô ngang một dòng ở làn trái (toạ độ layout đã tránh chồng ô/line).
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
    POSTER_MM.h - 38,
  );
  ctx.textAlign = 'left';
}
