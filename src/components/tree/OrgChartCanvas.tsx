import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { confirmerLabel } from '../../utils/confirmation';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Crosshair,
  FolderTree,
  GitBranch,
  Link2,
  Maximize2,
  Minimize2,
  Scissors,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Member, doiLabel } from '../../types/genealogy';
import {
  computeEldestSonIds,
  getPersonSymbols,
  hasOcrWarningText,
  isStandaloneDaughterInLaw,
  lifeTextYearsOnly,
} from '../../utils/genealogyRules';
import { SymbolBadges } from './SymbolBadges';
import { TreeControlActions, TreeDisplayControls, TreeDisplayMode } from './TreeDisplayControls';
import {
  AVATAR_PRIMARY_PX,
  AVATAR_WIFE_PX,
  buildOrgTreeLayout,
  CARD_WIDTH,
  expandAncestorsOf,
  fitNameFontSize,
  XAC_NHAN_BADGE_PX,
  getDefaultCollapsedIds,
  PositionedCard,
  ROOT_DRAGON_H,
  ROOT_SCALE,
  wifeRowHeight,
  docMetrics,
  nameWords,
  TreeDensity,
  TreeTextMode,
  verticalCardSize,
} from '../../utils/treeLayout';
import { duongToIds, duongToLines, DuongToLine } from '../../utils/duongTo';
import { roleColors } from '../../utils/roleColors';
import {
  assignBranches,
  branchBgOf,
  branchColorOf,
  branchIndexOf,
  docMauTheoNhanh,
  luuMauTheoNhanh,
  NEUTRAL_BRANCH,
  type BranchInfo,
} from '../../utils/branchColors';
import { duongNoiChoCay } from '../../features/xem-cay/duongNoi';
import { laDienThoai, scaleMoCayDienThoai, scaleVuaManHinh } from '../../utils/mobileTreeView';
import { useMoNhanhChoDuongNoi } from '../../features/xem-cay/useDuongNoiTrenCay';
import { CON_GAI_MOT_O_ONLINE } from '../../features/xem-cay/xemCay';

interface OrgChartCanvasProps {
  members: Member[];
  selectedMemberId: string | null;
  highlightedMemberId: string | null;
  focusedRootId: string | null;
  onSetFocusedRootId: (id: string | null) => void;
  onSelectMember: (member: Member) => void;
  matchingFilterIds: Set<string> | null; // null when no filter active
  pendingTargetIds: Set<string>;
  warningMemberIds: Set<string>;
  focusRequest: { memberId: string; nonce: number } | null;
  /** Bản Nâng cấp: member_id → URL ảnh đại diện (thiếu thì ô như cũ). */
  avatarUrls?: Map<string, string>;
  /** Ẩn thanh chú giải nổi trên cây (App đưa thanh này lên header / nút xổ xuống). */
  hideLegendBar?: boolean;
  /** Đăng ký 3 thao tác Đời 1–4/Mở hết/Thu gọn để App gọi từ header. */
  onRegisterTreeControls?: (actions: TreeControlActions | null) => void;
  // Interactive Admin Edit Mode props (used in Tab Sửa thông tin & Nối nhánh)
  editableMode?: boolean;
  connectingSource?: Member | null;
  onStartConnect?: (member: Member) => void;
  onCompleteConnectToTarget?: (targetHusbandOrFather: Member) => void;
  onCutMemberLink?: (member: Member) => void;
  onMoveSiblingOrder?: (member: Member, direction: 'left' | 'right') => void;
  onQuickFixDoi?: (member: Member) => void;
  /** Lệnh 047: tô sáng đường nối giữa hai người. */
  pathPair?: { a: string; b: string } | null;
}

export const OrgChartCanvas: React.FC<OrgChartCanvasProps> = ({
  members,
  selectedMemberId,
  highlightedMemberId,
  focusedRootId,
  onSetFocusedRootId,
  onSelectMember,
  matchingFilterIds,
  pendingTargetIds,
  warningMemberIds,
  focusRequest,
  avatarUrls,
  hideLegendBar = false,
  onRegisterTreeControls,
  editableMode = false,
  connectingSource = null,
  onStartConnect,
  onCompleteConnectToTarget,
  onCutMemberLink,
  onMoveSiblingOrder,
  onQuickFixDoi,
  pathPair = null,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  const focusedRootMember = useMemo(
    () => (focusedRootId ? members.find((m) => m.id === focusedRootId) ?? null : null),
    [focusedRootId, members]
  );

  // Ký hiệu gia phả: tập ID con trưởng + đích tôn (tính 1 lần cho cả cây).
  const { eldestSonIds, directGrandsonIds } = useMemo(
    () => computeEldestSonIds(members),
    [members]
  );

  // Default open Đời 1 -> Đời 4, collapse from Đời 5 downwards
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() =>
    getDefaultCollapsedIds(members, 1)
  );
  // Thao tác mở/thu vừa bấm (highlight nút) + cờ căn lại khung nhìn sau khi
  // layout mới tính xong (tránh căn theo layout cũ trong closure).
  const [displayMode, setDisplayMode] = useState<TreeDisplayMode>('default');
  const pendingCenterRef = useRef(false);
  // Chữ dọc/ngang trên cây màn hình (họ Lê Ngọc chốt 28/12/2026): mặc định
  // Chữ dọc cho gọn, nhớ lựa chọn trên máy này. Bản in không đổi.
  const [textMode, setTextMode] = useState<TreeTextMode>(() => {
    try {
      return localStorage.getItem('gia_pha_tree_text_mode') === 'ngang' ? 'ngang' : 'doc';
    } catch {
      return 'doc';
    }
  });
  // Màu theo nhánh đời 3 (28/12/2026): mặc định BẬT, nhớ trên máy, dùng
  // chung với bản in (hộp In ấn đọc cùng khóa). Tắt thì về màu cũ.
  const [branchColor, setBranchColor] = useState<boolean>(() => docMauTheoNhanh());
  const changeBranchColor = useCallback((on: boolean) => {
    setBranchColor(on);
    luuMauTheoNhanh(on);
  }, []);
  // Điện thoại: chú giải màu nhánh mặc định thu gọn cho đỡ che cây.
  const [showBranchLegend, setShowBranchLegend] = useState(() => typeof window === 'undefined' || window.innerWidth >= 640);
  const branchInfo = useMemo(() => assignBranches(members), [members]);
  const changeTextMode = useCallback((mode: TreeTextMode) => {
    setTextMode(mode);
    try {
      localStorage.setItem('gia_pha_tree_text_mode', mode);
    } catch {
      /* máy không cho lưu thì thôi, vẫn đổi trong phiên này */
    }
    pendingCenterRef.current = true;
  }, []);
  // Mật độ chữ dọc (28/12/2026): mặc định "Gọn như bản in" — ô hẹp, khoảng
  // cách nhỏ sát bản in theo cành; "Thoáng" là bố cục chữ dọc trước đó.
  // Chỉ áp dụng khi chữ dọc; chữ ngang và bản in giữ nguyên.
  const [density, setDensity] = useState<TreeDensity>(() => {
    try {
      return localStorage.getItem('gia_pha_tree_density') === 'thoang' ? 'thoang' : 'gon';
    } catch {
      return 'gon';
    }
  });
  const changeDensity = useCallback(
    (mode: TreeDensity) => {
      setDensity(mode);
      try {
        localStorage.setItem('gia_pha_tree_density', mode);
      } catch {
        /* máy không cho lưu thì thôi, vẫn đổi trong phiên này */
      }
      // Chọn mật độ là ý muốn xem chữ dọc: đang chữ ngang thì chuyển luôn.
      if (textMode !== 'doc') changeTextMode('doc');
      pendingCenterRef.current = true;
    },
    [textMode, changeTextMode],
  );
  // Chỉ hiển thị một đời (null = xem cây bình thường).
  const [singleDoi, setSingleDoi] = useState<number | null>(null);
  // Đọc singleDoi trong effect focusRequest qua ref (lệnh 020): không để
  // việc bấm "Đời N" làm chạy lại yêu cầu tới người cũ.
  const singleDoiRef = useRef<number | null>(null);
  singleDoiRef.current = singleDoi;
  // Bấm lại đúng đời đang xem vẫn căn về đầu hàng (layout không đổi).
  const [centerTick, setCenterTick] = useState(0);
  const generations = useMemo(() => {
    const maxDoi = Math.max(9, ...members.map((m) => Number(m.doi) || 0));
    return Array.from({ length: maxDoi }, (_, i) => i + 1);
  }, [members]);
  const generationCounts = useMemo(
    () => Object.fromEntries(generations.map((d) => [d, members.filter((m) => m.doi === d).length])),
    [generations, members],
  );

  // Re-initialize default collapse if focusedRootId changes
  useEffect(() => {
    const baseDoi = focusedRootMember ? focusedRootMember.doi : 1;
    setDisplayMode('default');
    setSingleDoi(null);
    pendingCenterRef.current = true;
    setCollapsedIds(getDefaultCollapsedIds(members, baseDoi));
  }, [focusedRootId]); // intentionally only when focusedRootId changes

  useMoNhanhChoDuongNoi(pathPair, members, setCollapsedIds, setSingleDoi);

  const avatarIds = useMemo(
    () => (avatarUrls && avatarUrls.size > 0 ? new Set(avatarUrls.keys()) : undefined),
    [avatarUrls]
  );

  const layout = useMemo(
    () =>
      buildOrgTreeLayout(
        members,
        collapsedIds,
        focusedRootId,
        editableMode,
        undefined,
        avatarIds,
        singleDoi,
        CON_GAI_MOT_O_ONLINE,
        textMode,
        density,
      ),
    [members, collapsedIds, focusedRootId, editableMode, avatarIds, singleDoi, textMode, density]
  );

  const [transform, setTransform] = useState({ x: 40, y: 30, scale: 1 });
  // Lệnh 023: cỡ chữ tên đo bằng phông thật; khi Be Vietnam Pro tải xong (iPhone
  // thường chậm hơn) thì tính lại để tên vừa khung, không bị dấu tích đè.
  const [fontEpoch, setFontEpoch] = useState(0);
  useEffect(() => {
    let alive = true;
    const fonts = typeof document !== 'undefined' ? document.fonts : undefined;
    fonts?.ready.then(() => {
      if (alive) setFontEpoch((v) => v + 1);
    });
    const onDone = () => alive && setFontEpoch((v) => v + 1);
    fonts?.addEventListener?.('loadingdone', onDone);
    return () => {
      alive = false;
      fonts?.removeEventListener?.('loadingdone', onDone);
    };
  }, []);
  const scaleClass = (vw: number) => (vw < 640 ? 'phone' : vw < 1024 ? 'tablet' : 'pc');
  const savedScale = (vw: number): number | null => {
    try {
      const v = Number(localStorage.getItem(`gia_pha_tree_scale_${scaleClass(vw)}`));
      return v >= 0.03 && v <= 2.2 ? v : null;
    } catch { return null; }
  };
  const [viewportSize, setViewportSize] = useState({ width: 1200, height: 800 });
  const [showUnlinkedTray, setShowUnlinkedTray] = useState(false);

  // Drag / Pinch state refs for 60fps interaction without re-binding listeners
  const dragStateRef = useRef<{
    isDragging: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
    noPan: boolean;
  }>({
    isDragging: false,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
    moved: false,
    noPan: false,
  });

  const pinchStateRef = useRef<{
    active: boolean;
    initialDist: number;
    initialScale: number;
    midWorldX: number;
    midWorldY: number;
  }>({
    active: false,
    initialDist: 0,
    initialScale: 1,
    midWorldX: 0,
    midWorldY: 0,
  });

  // Track drag-and-drop connect on PC
  const [dragHoverTargetId, setDragHoverTargetId] = useState<string | null>(null);

  // Observe viewport dimensions for virtualization & centering
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      setViewportSize({ width: el.clientWidth || 1000, height: el.clientHeight || 700 });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const centerOnRoot = useCallback(
    (customLayout = layout) => {
      const el = containerRef.current;
      const vw = el?.clientWidth || viewportSize.width;
      if (customLayout.cards.length === 0) return;

      // Center horizontally on the root card (first card) at comfortable top offset
      const rootCard = customLayout.cards[0];
      // Điện thoại: mở vừa chiều ngang nhất có thể mà vẫn đọc được gốc,
      // không phóng 90% rồi bắt kéo ngang dài (phản hồi 31/12/2026).
      const targetScale = laDienThoai(vw)
        ? scaleMoCayDienThoai(vw, customLayout.bounds.width)
        : savedScale(vw) ?? 1.0;
      const rootCenterX = rootCard.x + rootCard.width / 2;
      const nextX = vw / 2 - rootCenterX * targetScale;
      const nextY = 76; // below the 64px heritage header strip
      setTransform({ x: nextX, y: nextY, scale: targetScale });
    },
    [layout, viewportSize.width]
  );

  // Sau Đời 1–4/Mở hết/Thu gọn (hoặc đổi gốc nhánh): layout mới xong mới
  // căn khung nhìn về Cụ Tổ/gốc nhánh, cây luôn trong tầm nhìn.
  useEffect(() => {
    if (pendingCenterRef.current && layout.cards.length > 0) {
      pendingCenterRef.current = false;
      if (singleDoi) {
        // Hàng một đời rất rộng: mở ở mức phóng đọc được tên/năm (không thu
        // vừa màn hình làm chữ li ti), căn trái, kéo ngang xem tiếp như cây.
        const el = containerRef.current;
        const vw = el?.clientWidth || viewportSize.width;
        const fitScale = (vw - 48) / Math.max(layout.bounds.width, 400);
        const readableScale = vw < 640 ? 0.55 : 1.0;
        const scale = Math.min(readableScale, Math.max(fitScale, readableScale));
        setTransform({
          x: layout.bounds.width * scale <= vw - 48 ? (vw - layout.bounds.width * scale) / 2 : 24,
          y: 76,
          scale,
        });
      } else {
        centerOnRoot(layout);
      }
    }
  }, [layout, centerOnRoot, singleDoi, viewportSize.width, centerTick]);

  // Center on initial mount and when focusedRootId changes
  const didInitCenterRef = useRef(false);
  useEffect(() => {
    if (!didInitCenterRef.current && layout.cards.length > 0) {
      didInitCenterRef.current = true;
      centerOnRoot(layout);
    }
  }, [centerOnRoot, layout]);

  useEffect(() => {
    if (didInitCenterRef.current) {
      const timer = setTimeout(() => centerOnRoot(), 40);
      return () => clearTimeout(timer);
    }
  }, [focusedRootId]);

  const fitEntireTree = useCallback(() => {
    const el = containerRef.current;
    if (!el || layout.cards.length === 0) return;
    const vw = el.clientWidth || 1000;
    const vh = el.clientHeight || 700;
    const nextScale = scaleVuaManHinh(vw, vh, layout.bounds.width, layout.bounds.height);
    const nextX = (vw - layout.bounds.width * nextScale) / 2;
    const nextY = Math.max(20, (vh - layout.bounds.height * nextScale) / 2);
    setTransform({ x: nextX, y: nextY, scale: nextScale });
  }, [layout]);

  // Focus & smoothly pan to requested member ( auto-expanding ancestors if collapsed )
  const pendingFocusIdRef = useRef<string | null>(null);
  // Lệnh 020: mỗi yêu cầu tới người (theo nonce) chỉ xử lý một lần — dữ liệu
  // đổi (realtime, có người xác nhận) không kéo khung nhìn về người cũ.
  const handledFocusNonceRef = useRef<number | null>(null);

  useEffect(() => {
    if (!focusRequest || handledFocusNonceRef.current === focusRequest.nonce) return;
    handledFocusNonceRef.current = focusRequest.nonce;
    const targetId = focusRequest.memberId;
    pendingFocusIdRef.current = targetId;
    const target = members.find((m) => m.id === targetId);
    const viewingDoi = singleDoiRef.current;
    if (viewingDoi && target && target.doi !== viewingDoi) {
      setSingleDoi(null);
      setDisplayMode('default');
    }

    setCollapsedIds((prev) => {
      const expanded = expandAncestorsOf(targetId, members, prev);
      return expanded;
    });
  }, [focusRequest, members]);

  useEffect(() => {
    const targetId = pendingFocusIdRef.current;
    if (!targetId) return;
    const positioned = layout.cardById.get(targetId);
    if (!positioned) return;

    pendingFocusIdRef.current = null;
    const el = containerRef.current;
    const vw = el?.clientWidth || viewportSize.width;
    const vh = el?.clientHeight || viewportSize.height;
    const targetScale = Math.max(transform.scale, vw < 640 ? 1.2 : 1.1);
    const cx = positioned.x + positioned.width / 2;
    const cy = positioned.y + positioned.height / 2;
    setTransform({
      x: vw / 2 - cx * targetScale,
      y: vh / 2 - cy * targetScale,
      scale: targetScale,
    });
  }, [layout, focusRequest, viewportSize.height, viewportSize.width]);

  useEffect(() => {
    if (!didInitCenterRef.current) return;
    const t = setTimeout(() => {
      try {
        localStorage.setItem(
          `gia_pha_tree_scale_${scaleClass(viewportSize.width)}`,
          String(transform.scale),
        );
      } catch { /* ignore */ }
    }, 300);
    return () => clearTimeout(t);
  }, [transform.scale, viewportSize.width]);

  // Wheel zoom around mouse pointer
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      setTransform((prev) => {
        const factor = e.deltaY < 0 ? 1.11 : 0.9;
        const nextScale = Math.min(2.2, Math.max(0.03, prev.scale * factor));
        const worldX = (mouseX - prev.x) / prev.scale;
        const worldY = (mouseY - prev.y) / prev.scale;
        return {
          scale: nextScale,
          x: mouseX - worldX * nextScale,
          y: mouseY - worldY * nextScale,
        };
      });
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, []);

  // Mouse pan handlers
  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    // Lệnh 024: bấm vào tên (vùng data-no-pan) vẫn phải xóa cờ "vừa kéo",
    // kẻo sau một lần kéo cây thì bấm tên không mở được người (chỉ bấm được
    // đầu ô). Vùng no-pan chỉ không kéo cây, không còn return sớm.
    const noPan = Boolean((e.target as HTMLElement).closest('[data-no-pan="true"]'));
    if (!noPan) containerRef.current?.classList.add('tree-dragging');
    dragStateRef.current = {
      isDragging: true,
      startX: e.clientX,
      startY: e.clientY,
      originX: transform.x,
      originY: transform.y,
      moved: false,
      noPan,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.isDragging) return;
    const dx = e.clientX - dragStateRef.current.startX;
    const dy = e.clientY - dragStateRef.current.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      dragStateRef.current.moved = true;
    }
    if (dragStateRef.current.noPan) return;
    setTransform((prev) => ({
      ...prev,
      x: dragStateRef.current.originX + dx,
      y: dragStateRef.current.originY + dy,
    }));
  };

  const handleMouseUp = () => {
    dragStateRef.current.isDragging = false;
    containerRef.current?.classList.remove('tree-dragging');
  };

  // Touch pan & 2-finger pinch zoom for iOS / Android
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const el = containerRef.current;
    if (!el) return;

    if (e.touches.length === 2) {
      dragStateRef.current.isDragging = false;
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      const rect = el.getBoundingClientRect();
      const midX = (t1.clientX + t2.clientX) / 2 - rect.left;
      const midY = (t1.clientY + t2.clientY) / 2 - rect.top;
      pinchStateRef.current = {
        active: true,
        initialDist: Math.max(dist, 10),
        initialScale: transform.scale,
        midWorldX: (midX - transform.x) / transform.scale,
        midWorldY: (midY - transform.y) / transform.scale,
      };
    } else if (e.touches.length === 1) {
      const noPan = Boolean((e.target as HTMLElement).closest('[data-no-pan="true"]'));
      pinchStateRef.current.active = false;
      const t = e.touches[0];
      dragStateRef.current = {
        isDragging: true,
        startX: t.clientX,
        startY: t.clientY,
        originX: transform.x,
        originY: transform.y,
        moved: false,
        noPan,
      };
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const el = containerRef.current;
    if (!el) return;

    if (e.touches.length === 2 && pinchStateRef.current.active) {
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      const rect = el.getBoundingClientRect();
      const midX = (t1.clientX + t2.clientX) / 2 - rect.left;
      const midY = (t1.clientY + t2.clientY) / 2 - rect.top;
      const ratio = dist / pinchStateRef.current.initialDist;
      const nextScale = Math.min(2.2, Math.max(0.03, pinchStateRef.current.initialScale * ratio));
      setTransform({
        scale: nextScale,
        x: midX - pinchStateRef.current.midWorldX * nextScale,
        y: midY - pinchStateRef.current.midWorldY * nextScale,
      });
    } else if (e.touches.length === 1 && dragStateRef.current.isDragging) {
      const t = e.touches[0];
      const dx = t.clientX - dragStateRef.current.startX;
      const dy = t.clientY - dragStateRef.current.startY;
      if (Math.abs(dx) > 10 || Math.abs(dy) > 10) {
        dragStateRef.current.moved = true;
      }
      if (dragStateRef.current.noPan) return;
      setTransform((prev) => ({
        ...prev,
        x: dragStateRef.current.originX + dx,
        y: dragStateRef.current.originY + dy,
      }));
    }
  };

  const lastTapRef = useRef<{ t: number; x: number; y: number } | null>(null);
  const suppressClickUntilRef = useRef(0);
  const pendingSelectRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const wasDrag = dragStateRef.current.moved;
    dragStateRef.current.isDragging = false;
    pinchStateRef.current.active = false;
    if (wasDrag || e.changedTouches.length !== 1) {
      // Vuốt/chụm xong không được để lại click chọn người hay mốc chạm đúp.
      if (wasDrag) {
        suppressClickUntilRef.current = Date.now() + 400;
        lastTapRef.current = null;
      }
      return;
    }
    const t = e.changedTouches[0];
    const now = Date.now();
    const last = lastTapRef.current;
    if (last && now - last.t < 300 && Math.hypot(t.clientX - last.x, t.clientY - last.y) < 24) {
      lastTapRef.current = null;
      suppressClickUntilRef.current = now + 400;
      if (pendingSelectRef.current) { clearTimeout(pendingSelectRef.current); pendingSelectRef.current = null; }
      zoomAt(t.clientX, t.clientY, 1.6);
    } else {
      lastTapRef.current = { t: now, x: t.clientX, y: t.clientY };
    }
  };

  const toggleNodeCollapse = useCallback((memberId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(memberId)) next.delete(memberId);
      else next.add(memberId);
      return next;
    });
  }, []);

  const expandDefaultDoi1To4 = useCallback(() => {
    const baseDoi = focusedRootMember ? focusedRootMember.doi : 1;
    setSingleDoi(null);
    setDisplayMode('default');
    pendingCenterRef.current = true;
    setCollapsedIds(getDefaultCollapsedIds(members, baseDoi));
  }, [focusedRootMember, members]);

  const expandAllGenerations = useCallback(() => {
    setSingleDoi(null);
    setDisplayMode('all');
    pendingCenterRef.current = true;
    setCollapsedIds(new Set());
  }, []);

  const collapseToTop = useCallback(() => {
    const baseDoi = focusedRootMember ? focusedRootMember.doi : 1;
    const next = new Set<string>();
    for (const m of members) {
      if (m.vai_tro === 'xuat_dinh' && m.doi >= baseDoi + 1) {
        next.add(m.id);
      }
    }
    setSingleDoi(null);
    setDisplayMode('collapsed');
    pendingCenterRef.current = true;
    setCollapsedIds(next);
  }, [focusedRootMember, members]);

  const showSingleGeneration = useCallback((doi: number) => {
    setSingleDoi(doi);
    setDisplayMode('single');
    pendingCenterRef.current = true;
    setCenterTick((t) => t + 1);
  }, []);

  // App (header màn rộng / nút xổ xuống điện thoại) gọi 3 thao tác này;
  // trạng thái thu/mở cây vẫn một nguồn duy nhất ở đây.
  useEffect(() => {
    if (!onRegisterTreeControls) return;
    onRegisterTreeControls({
      expandDefault: expandDefaultDoi1To4,
      expandAll: expandAllGenerations,
      collapseTop: collapseToTop,
      showSingleGeneration,
      generations,
      generationCounts,
      singleDoi,
      activeMode: displayMode,
      textMode,
      onTextModeChange: changeTextMode,
      density,
      onDensityChange: changeDensity,
      branchColor,
      onBranchColorChange: changeBranchColor,
    });
    return () => onRegisterTreeControls(null);
  }, [
    onRegisterTreeControls,
    expandDefaultDoi1To4,
    expandAllGenerations,
    collapseToTop,
    showSingleGeneration,
    generations,
    generationCounts,
    singleDoi,
    displayMode,
    textMode,
    changeTextMode,
    density,
    changeDensity,
    branchColor,
    changeBranchColor,
  ]);

  // Viewport culling virtualization for 380–2.000+ cards
  const visibleCards = useMemo(() => {
    if (layout.cards.length <= 280) return layout.cards;
    const pad = 420;
    const minWorldX = (-transform.x - pad) / transform.scale;
    const maxWorldX = (viewportSize.width - transform.x + pad) / transform.scale;
    const minWorldY = (-transform.y - pad) / transform.scale;
    const maxWorldY = (viewportSize.height - transform.y + pad) / transform.scale;

    return layout.cards.filter(
      (c) =>
        c.x + c.width >= minWorldX &&
        c.x <= maxWorldX &&
        c.y + c.height >= minWorldY &&
        c.y <= maxWorldY
    );
  }, [layout.cards, transform.scale, transform.x, transform.y, viewportSize.height, viewportSize.width]);

  // Lệnh 030: "đường về cụ tổ" — sáng ánh kim vàng các ô và đường nối từ
  // cụ tổ xuống ô đang rê chuột (máy tính). Bấm/chạm xem chi tiết một ô thì
  // đường tới ô đó giữ sáng cả sau khi đóng bảng (điện thoại không có rê
  // chuột); bấm/chạm chỗ trống trên cây để tắt. Chỉ trên màn hình, bản in và
  // phả đồ không đổi. Chế độ Sửa & Nối không sáng đường (tránh lẫn viền xanh nối).
  const [hoverPathId, setHoverPathId] = useState<string | null>(null);
  const [stickyPathId, setStickyPathId] = useState<string | null>(null);
  useEffect(() => {
    if (selectedMemberId) setStickyPathId(selectedMemberId);
  }, [selectedMemberId]);
  const onHoverPath = useCallback((id: string | null) => {
    if (id && dragStateRef.current.isDragging && dragStateRef.current.moved) return;
    setHoverPathId(id);
  }, []);
  const connectorById = useMemo(() => {
    const map = new Map<string, DuongToLine>();
    for (const line of layout.connectors) map.set(line.id, line);
    return map;
  }, [layout.connectors]);
  const duongTo = useMemo(() => {
    const noi = editableMode || connectingSource ? null : duongNoiChoCay(layout.cardById, connectorById, pathPair);
    if (noi) return { ...noi, noi: true };
    const target = editableMode || connectingSource ? null : (hoverPathId ?? stickyPathId);
    const ids = duongToIds(layout.cardById, target);
    return { ids: new Set(ids), lines: duongToLines(ids, connectorById), noi: false };
  }, [layout.cardById, connectorById, hoverPathId, stickyPathId, editableMode, connectingSource, pathPair]);
  const clearPathOnEmptyClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('.org-card')) return;
    if (dragStateRef.current.moved) return;
    if (Date.now() < suppressClickUntilRef.current) return;
    setStickyPathId(null);
  };

  const zoomBy = (factor: number) => {
    const el = containerRef.current;
    const cx = (el?.clientWidth || viewportSize.width) / 2;
    const cy = (el?.clientHeight || viewportSize.height) / 2;
    setTransform((prev) => {
      const nextScale = Math.min(2.2, Math.max(0.03, prev.scale * factor));
      const worldX = (cx - prev.x) / prev.scale;
      const worldY = (cy - prev.y) / prev.scale;
      return {
        scale: nextScale,
        x: cx - worldX * nextScale,
        y: cy - worldY * nextScale,
      };
    });
  };

  // Double-click / double-tap: zoom in around the pointer
  const zoomAt = useCallback((clientX: number, clientY: number, factor: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const mouseX = clientX - rect.left;
    const mouseY = clientY - rect.top;
    setTransform((prev) => {
      const nextScale = Math.min(2.2, Math.max(0.03, prev.scale * factor));
      const worldX = (mouseX - prev.x) / prev.scale;
      const worldY = (mouseY - prev.y) / prev.scale;
      return {
        scale: nextScale,
        x: mouseX - worldX * nextScale,
        y: mouseY - worldY * nextScale,
      };
    });
  }, []);

  return (
    <div className="relative flex-1 w-full h-full overflow-hidden bg-[#f7ead0] select-none">
      {/* Heritage header strip — ghim ở đầu cây như cũ (ảnh chiếu thư đỏ).
          Lệnh 023: nằm DƯỚI lớp cây (vùng cây z-[6]) — trước đây băng rồng
          đè lên thẻ khi kéo/phóng to trên điện thoại (che "Đời…").
          Lệnh 025: hiện cả trên máy tính (cao 64px, căn giữa), vẫn nằm dưới thẻ. */}
      <div className="absolute top-0 left-0 right-0 z-[5] flex justify-center pointer-events-none px-1 sm:pt-1">
        <img
          src="/images/ui-title-banner.png"
          alt="Gia phả dòng tộc"
          className="w-full sm:w-auto sm:h-16 h-auto object-contain"
          draggable={false}
        />
      </div>

      {/* Subtle heritage grid pattern */}
      <div
        className="absolute inset-0 pointer-events-none opacity-35"
        style={{
          backgroundImage:
            'radial-gradient(circle, #d6c5a9 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      />

      {/* Active Subtree Focus Banner ("Xem riêng từ nhánh này") */}
      {focusedRootMember && (
        <div className="absolute top-[72px] left-1/2 -translate-x-1/2 z-20 flex items-center gap-2.5 bg-amber-950/95 text-amber-50 px-4 py-2 rounded-full shadow-lg border border-amber-400/50 text-xs sm:text-sm max-w-[92vw]">
          <GitBranch className="w-4 h-4 text-amber-300 shrink-0" />
          <span className="truncate-vn">
            Đang xem riêng nhánh: <strong className="text-amber-200">{focusedRootMember.ho_ten}</strong> (
            {doiLabel(focusedRootMember.doi)})
          </span>
          <button
            type="button"
            onClick={() => onSetFocusedRootId(null)}
            className="ml-1 px-2.5 py-0.5 rounded-full bg-amber-400 text-amber-950 font-semibold hover:bg-amber-300 transition shrink-0 cursor-pointer"
          >
            Xem toàn họ
          </button>
        </div>
      )}

      {/* Active Connect Mode Banner (in Admin Edit Mode) */}
      {editableMode && connectingSource && (
        <div className="absolute top-[72px] left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 bg-red-900 text-white px-4 py-2 rounded-full shadow-xl border-2 border-amber-300 text-xs sm:text-sm max-w-[94vw] animate-pulse">
          <Link2 className="w-4 h-4 text-amber-300 shrink-0" />
          <span className="truncate-vn">
            Đang chọn nhánh nối cho <strong>{connectingSource.ho_ten}</strong> (
            {connectingSource.vai_tro === 'vo_dau' ? 'chạm vào thẻ Chồng màu Đỏ' : 'chạm vào thẻ Bố màu Đỏ'})
          </span>
          <button
            type="button"
            onClick={() => onStartConnect?.(connectingSource)}
            className="px-2 py-0.5 rounded-full bg-white/20 hover:bg-white/30 text-xs font-semibold shrink-0 cursor-pointer"
          >
            Hủy
          </button>
        </div>
      )}

      {/* Top-Left Legend & Quick Generation Controls — chỉ hiện nổi trên cây
          ở tab Sửa (editableMode); màn chính App đưa lên header/nút xổ xuống. */}
      {!hideLegendBar && (
        <div
          data-no-pan="true"
          className="absolute top-[72px] left-3 z-10 bg-white/92 backdrop-blur-sm border border-amber-900/15 rounded-xl px-2.5 py-1.5 shadow-sm"
        >
          <TreeDisplayControls
            actions={{
              expandDefault: expandDefaultDoi1To4,
              expandAll: expandAllGenerations,
              collapseTop: collapseToTop,
              showSingleGeneration,
              generations,
              generationCounts,
              singleDoi,
              activeMode: displayMode,
              textMode,
              onTextModeChange: changeTextMode,
              density,
              onDensityChange: changeDensity,
              branchColor,
              onBranchColorChange: changeBranchColor,
            }}
          />
        </div>
      )}

      {/* Chú giải màu theo nhánh: tên người đầu nhánh đời 3 + ô màu.
          Thu gọn được bằng nút tiêu đề; tắt Màu theo nhánh thì ẩn hẳn. */}
      {branchColor && branchInfo.roots.length >= 2 && (
        <div
          data-no-pan="true"
          className={`absolute left-3 z-10 max-w-[78vw] sm:max-w-xs bg-white/92 backdrop-blur-sm border border-amber-900/15 rounded-xl shadow-sm ${
            layout.unlinkedMembers.length > 0 ? 'bottom-14' : 'bottom-3'
          }`}
        >
          <button
            type="button"
            aria-expanded={showBranchLegend}
            onClick={() => setShowBranchLegend((v) => !v)}
            className="w-full min-h-11 flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs font-bold text-red-900 cursor-pointer"
            title="Chú giải màu theo nhánh"
          >
            <span>Màu nhánh Đời {branchInfo.branchDoi}</span>
            <span aria-hidden="true">{showBranchLegend ? '▾' : '▸'}</span>
          </button>
          {showBranchLegend && (
            <ul className="px-2.5 pb-2 grid grid-cols-1 min-[420px]:grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-stone-800">
              {branchInfo.roots.map((r, ri) => {
                const c = branchInfo.colorOfRoot.get(r.id)!;
                return (
                  <li key={r.id} className="flex items-center gap-1.5 min-w-0" title={`Nhánh ${r.ho_ten}`}>
                    <span
                      className="w-3.5 h-3.5 rounded-sm shrink-0 border-2"
                      style={{ backgroundColor: c.bg, borderColor: c.border }}
                    />
                    <span className="truncate-vn">N{ri + 1} {r.ho_ten}</span>
                  </li>
                );
              })}
              <li className="flex items-center gap-1.5 min-w-0" title="Thủy tổ, Cụ Tổ và các đời trên nhánh">
                <span
                  className="w-3.5 h-3.5 rounded-sm shrink-0 border-2"
                  style={{ backgroundColor: NEUTRAL_BRANCH.bg, borderColor: NEUTRAL_BRANCH.border }}
                />
                <span className="truncate-vn">Đời trên / chưa nối</span>
              </li>
            </ul>
          )}
        </div>
      )}

      {/* Floating Unlinked / Disconnected Members Pill */}
      {layout.unlinkedMembers.length > 0 && (
        <div data-no-pan="true" className="absolute bottom-3 left-3 z-20 max-w-xs sm:max-w-sm">
          <button
            type="button"
            onClick={() => setShowUnlinkedTray((v) => !v)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-400 shadow-md text-xs font-semibold transition cursor-pointer"
          >
            <AlertTriangle className="w-3.5 h-3.5 text-amber-700" />
            <span>Chưa nối nhánh ({layout.unlinkedMembers.length})</span>
          </button>

          {showUnlinkedTray && (
            <div className="mt-1.5 bg-white/95 backdrop-blur border border-amber-300 rounded-xl shadow-xl p-2.5 max-h-52 overflow-y-auto space-y-1.5">
              <div className="text-[11px] text-stone-500 font-medium">
                Các thẻ thiếu mã bố / mã chồng (Admin có thể nối lại trong Tab 🛠️ Sửa & Nối nhánh):
              </div>
              {layout.unlinkedMembers.map((u) => (
                <div
                  key={u.id}
                  onClick={() => onSelectMember(u)}
                  className="flex items-center justify-between gap-2 p-1.5 rounded-lg border border-stone-200 hover:bg-amber-50 cursor-pointer"
                >
                  <div>
                    <div className="font-bold text-stone-900">{u.ho_ten}</div>
                    <div className="text-[10px] text-stone-500">
                      {doiLabel(u.doi)} •{' '}
                      {u.vai_tro === 'vo_dau' ? 'Vợ/Dâu chưa rõ chồng' : 'Chưa nối bố/mẹ'}
                    </div>
                  </div>
                  {editableMode && onStartConnect && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onStartConnect(u);
                      }}
                      className="px-2 py-1 rounded bg-red-700 text-white text-[11px] font-semibold hover:bg-red-800 shrink-0 cursor-pointer"
                    >
                      🔗 Nối
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Bottom-Right Zoom / Pan Controls */}
      <div
        data-no-pan="true"
        className="absolute bottom-3 right-3 z-10 flex flex-col sm:flex-row items-center gap-1 bg-white/95 backdrop-blur border border-stone-300 rounded-xl p-1 shadow-md"
      >
        <button
          type="button"
          onClick={() => zoomBy(1.18)}
          className="zoom-btn rounded-lg hover:bg-stone-100 text-stone-700 cursor-pointer flex items-center justify-center"
          title="Phóng to"
        >
          <ZoomIn className="w-6 h-6" />
        </button>
        <span className="text-sm font-semibold text-stone-600 px-1 min-w-[52px] text-center">
          {Math.round(transform.scale * 100)}%
        </span>
        <button
          type="button"
          onClick={() => zoomBy(0.84)}
          className="zoom-btn rounded-lg hover:bg-stone-100 text-stone-700 cursor-pointer flex items-center justify-center"
          title="Thu nhỏ"
        >
          <ZoomOut className="w-6 h-6" />
        </button>
        <div className="w-full h-px sm:w-px sm:h-4 bg-stone-200" />
        <button
          type="button"
          onClick={() => centerOnRoot()}
          className="zoom-btn rounded-lg hover:bg-stone-100 text-stone-700 cursor-pointer flex items-center justify-center"
          title="Về Cụ Tổ / Gốc nhánh"
        >
          <Crosshair className="w-6 h-6" />
        </button>
        <button
          type="button"
          onClick={fitEntireTree}
          className="zoom-btn rounded-lg hover:bg-stone-100 text-stone-700 cursor-pointer flex items-center justify-center"
          title="Vừa màn hình"
          aria-label="Vừa màn hình"
        >
          <Maximize2 className="w-6 h-6" />
        </button>
        <button
          type="button"
          onClick={fitEntireTree}
          className="min-h-11 px-2 rounded-lg hover:bg-stone-100 text-stone-700 text-xs font-bold cursor-pointer sm:hidden"
          aria-label="Vừa màn hình"
        >
          Vừa màn hình
        </button>
        <button
          type="button"
          onClick={expandAllGenerations}
          className="min-h-11 px-2 rounded-lg hover:bg-stone-100 text-stone-700 text-xs font-bold cursor-pointer sm:hidden"
          aria-label="Mở hết các đời"
        >
          Mở hết
        </button>
      </div>

      {/* Main Pannable & Zoomable Viewport */}
      <div
        ref={containerRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onDoubleClick={(e) => zoomAt(e.clientX, e.clientY, 1.35)}
        onClick={clearPathOnEmptyClick}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className="tree-viewport relative z-[6] w-full h-full cursor-grab active:cursor-grabbing touch-none"
      >
        <div
          style={{
            transform: `translate3d(${transform.x}px, ${transform.y}px, 0) scale(${transform.scale})`,
            transformOrigin: '0 0',
            width: layout.bounds.width,
            height: layout.bounds.height,
            ['--hz' as string]: Math.min(2.5, Math.max(1.15, 16 / (12 * transform.scale))),
          }}
          className="relative will-change-transform"
        >
          {/* Orthogonal SVG Connector Layer */}
          <svg
            width={layout.bounds.width}
            height={layout.bounds.height}
            className="absolute inset-0 pointer-events-none overflow-visible"
          >
            {layout.connectors.map((line) => {
              if (line.isMismatch) {
                return (
                  <line
                    key={line.id}
                    x1={line.x1}
                    y1={line.y1}
                    x2={line.x2}
                    y2={line.y2}
                    stroke="#ea580c"
                    strokeWidth={2.6}
                    strokeDasharray="6 4"
                  />
                );
              }
              if (line.kind === 'spouse') {
                return (
                  <line
                    key={line.id}
                    x1={line.x1}
                    y1={line.y1}
                    x2={line.x2}
                    y2={line.y2}
                    stroke="#44403c"
                    strokeWidth={2.2}
                    strokeDasharray="3 2"
                  />
                );
              }
              return (
                <line
                  key={line.id}
                  x1={line.x1}
                  y1={line.y1}
                  x2={line.x2}
                  y2={line.y2}
                  stroke="#991b1b"
                  strokeOpacity={0.72}
                  strokeWidth={2}
                  strokeLinecap="square"
                />
              );
            })}
            {/* Lệnh 030: đường về cụ tổ — quầng vàng nhạt dưới, nét kim vàng trên. */}
            {duongTo.lines.length > 0 && (
              <g data-duong-to="true">
                {duongTo.lines.map((l) => (
                  <line
                    key={`${l.id}-glow`}
                    x1={l.x1}
                    y1={l.y1}
                    x2={l.x2}
                    y2={l.y2}
                    stroke="#facc15"
                    strokeOpacity={0.45}
                    strokeWidth={10}
                    strokeLinecap="round"
                  />
                ))}
                {duongTo.lines.map((l) => (
                  <line
                    key={l.id}
                    x1={l.x1}
                    y1={l.y1}
                    x2={l.x2}
                    y2={l.y2}
                    stroke="#c9971c"
                    strokeWidth={4}
                    strokeLinecap="round"
                  />
                ))}
              </g>
            )}
          </svg>

          {/* Positioned Member Cards */}
          {visibleCards.map((card) => (
            <OrgMemberCard
              key={card.member.id}
              card={card}
              textMode={textMode}
              density={density}
              branchInfo={branchColor ? branchInfo : null}
              fontEpoch={fontEpoch}
              isSelected={
                selectedMemberId === card.member.id ||
                (card.mergedDaughters ?? []).some((d) => d.id === selectedMemberId) ||
                card.wives.some((w) => w.id === selectedMemberId)
              }
              isHighlighted={
                highlightedMemberId === card.member.id ||
                (card.mergedDaughters ?? []).some((d) => d.id === highlightedMemberId) ||
                card.wives.some((w) => w.id === highlightedMemberId)
              }
              isDimmed={
                (duongTo.noi && !duongTo.ids.has(card.member.id)) ||
                matchingFilterIds !== null &&
                ![
                  card.member.id,
                  ...(card.mergedDaughters ?? []).map((d) => d.id),
                  ...card.wives.map((w) => w.id),
                ].some((id) => matchingFilterIds.has(id))
              }
              onDuongTo={duongTo.ids.has(card.member.id)}
              onHoverPath={onHoverPath}
              hasPending={pendingTargetIds.has(card.member.id)}
              hasWarning={warningMemberIds.has(card.member.id)}
              pendingTargetIds={pendingTargetIds}
              warningMemberIds={warningMemberIds}
              avatarUrls={avatarUrls}
              eldestSonIds={eldestSonIds}
              directGrandsonIds={directGrandsonIds}
              selectedMemberId={selectedMemberId}
              highlightedMemberId={highlightedMemberId}
              editableMode={editableMode}
              connectingSource={connectingSource}
              isDragHoverTarget={dragHoverTargetId === card.member.id}
              onDragHoverTarget={setDragHoverTargetId}
              onToggleCollapse={toggleNodeCollapse}
              onFocusSubtree={onSetFocusedRootId}
              onClickCard={(member) => {
                if (dragStateRef.current.moved) {
                  // Tiêu thụ cờ kéo để không chặn lần chạm chọn tiếp theo.
                  dragStateRef.current.moved = false;
                  return;
                }
                if (Date.now() < suppressClickUntilRef.current) return;
                const lastTap = lastTapRef.current;
                if (lastTap && Date.now() - lastTap.t < 350 && !editableMode) {
                  if (pendingSelectRef.current) clearTimeout(pendingSelectRef.current);
                  pendingSelectRef.current = setTimeout(() => onSelectMember(member), 300);
                  return;
                }
                if (
                  editableMode &&
                  connectingSource &&
                  member.vai_tro === 'xuat_dinh' &&
                  connectingSource.id !== member.id &&
                  onCompleteConnectToTarget
                ) {
                  onCompleteConnectToTarget(member);
                  return;
                }
                onSelectMember(member);
              }}
              onStartConnect={onStartConnect}
              onCompleteConnectToTarget={onCompleteConnectToTarget}
              onCutMemberLink={onCutMemberLink}
              onMoveSiblingOrder={onMoveSiblingOrder}
              onQuickFixDoi={onQuickFixDoi}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

/**
 * Badge nhỏ trạng thái xác nhận cả họ (mục 4) trên ô cây — bổ sung, KHÔNG
 * đổi ký hiệu đã chốt (M/hoa đỏ/hoa xanh/sao/? giữ nguyên). 'chua' không hiện.
 */
function XacNhanBadge({ member }: { member: Member }) {
  // Lệnh 016: chỉ tích xanh cạnh tên khi đã xác nhận; trạng thái cũ
  // cho_duyet/tranh_chap không hiện nữa (xếp vào chưa xác nhận).
  if (member.xac_nhan !== 'da_xac_nhan') return null;
  return (
    <span
      className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full text-[9px] font-extrabold leading-none shrink-0 bg-emerald-600 text-white"
      title={`Đã xác nhận — ${confirmerLabel(member)}${member.xac_nhan_luc ? ` lúc ${new Date(member.xac_nhan_luc).toLocaleString('vi-VN')}` : ''}`}
      data-xac-nhan-canh-ten="true"
    >
      ✓
    </span>
  );
}

interface OrgMemberCardProps {
  card: PositionedCard;
  /** Chữ dọc/ngang trên cây màn hình (mặc định ngang như cũ). */
  textMode?: TreeTextMode;
  /** Mật độ chữ dọc: gọn như bản in / thoáng như cũ. */
  density?: TreeDensity;
  /** Màu theo nhánh; null = tắt, giữ màu cũ. */
  branchInfo?: BranchInfo | null;
  /** Lệnh 023: đổi khi phông tải xong để đo lại cỡ chữ tên. */
  fontEpoch?: number;
  isSelected: boolean;
  isHighlighted: boolean;
  isDimmed: boolean;
  /** Lệnh 030: ô nằm trên đường về cụ tổ đang sáng. */
  onDuongTo?: boolean;
  onHoverPath?: (memberId: string | null) => void;
  hasPending: boolean;
  hasWarning: boolean;
  pendingTargetIds: Set<string>;
  warningMemberIds: Set<string>;
  /** Bản Nâng cấp: member_id → URL ảnh đại diện. */
  avatarUrls?: Map<string, string>;
  /** Ký hiệu gia phả: tập ID con trưởng + đích tôn (tính 1 lần ở component cha). */
  eldestSonIds: Set<string>;
  directGrandsonIds: Set<string>;
  selectedMemberId: string | null;
  highlightedMemberId: string | null;
  editableMode: boolean;
  connectingSource: Member | null;
  isDragHoverTarget: boolean;
  onDragHoverTarget: (id: string | null) => void;
  onToggleCollapse: (id: string, e: React.MouseEvent) => void;
  onFocusSubtree: (id: string) => void;
  onClickCard: (member: Member) => void;
  onStartConnect?: (member: Member) => void;
  onCompleteConnectToTarget?: (target: Member) => void;
  onCutMemberLink?: (member: Member) => void;
  onMoveSiblingOrder?: (member: Member, dir: 'left' | 'right') => void;
  onQuickFixDoi?: (member: Member) => void;
}

const OrgMemberCard: React.FC<OrgMemberCardProps> = React.memo(
  ({
    card,
    textMode = 'ngang',
    density = 'thoang',
    branchInfo = null,
    isSelected,
    isHighlighted,
    isDimmed,
    onDuongTo,
    onHoverPath,
    hasPending,
    hasWarning,
    pendingTargetIds,
    warningMemberIds,
    avatarUrls,
    eldestSonIds,
    directGrandsonIds,
    selectedMemberId,
    highlightedMemberId,
    editableMode,
    connectingSource,
    isDragHoverTarget,
    onDragHoverTarget,
    onToggleCollapse,
    onFocusSubtree,
    onClickCard,
    onStartConnect,
    onCompleteConnectToTarget,
    onCutMemberLink,
    onMoveSiblingOrder,
    onQuickFixDoi,
  }) => {
    const { member } = card;
    const gon = textMode === 'doc' && density === 'gon';
    const mt = docMetrics(density);
    // Con dâu chưa rõ chồng: vẫn ô gia đình kiểu con trai — khung/thanh đỏ,
    // dòng trên đỏ "- CHƯA RÕ CHỒNG" (không phải người thật, không bấm được),
    // con dâu chữ đen ở dưới như dòng vợ.
    const standaloneDaughterInLaw = isStandaloneDaughterInLaw(member);
    const displayWives = standaloneDaughterInLaw ? [member, ...card.wives] : card.wives;

    // Màu vai trò lấy từ một nguồn chung (roleColors) để thẻ phả đồ và
    // khung chi tiết luôn khớp: suất đinh đỏ, vợ/con dâu đen, con gái xanh.
    // Con dâu chưa rõ chồng giữ ô gia đình đỏ như cũ.
    const colors = roleColors(standaloneDaughterInLaw ? 'xuat_dinh' : member.vai_tro);
    const roleTheme = {
      border: colors.borderClass,
      bg: colors.bgClass,
      topBar: colors.topBarClass,
      nameText: colors.nameTextClass,
      roleTag:
        member.vai_tro === 'xuat_dinh'
          ? member.doi === 0
            ? 'Thủy tổ'
            : member.doi === 1
              ? 'Cụ Tổ'
              : 'Suất đinh'
          : member.vai_tro === 'vo_dau'
            ? member.doi === 1 && member.id_chong
              ? 'Vợ Cụ Tổ'
              : !member.id_chong && member.id_bo
                ? 'Con dâu'
                : `Vợ${member.thu_tu > 1 ? `${member.thu_tu}` : '/Dâu'}`
            : 'Con gái',
    };

    // Màu theo nhánh: nền + viền + thanh tiêu đề theo nhánh đời 3 của
    // người chính trong ô; Thủy tổ/Cụ Tổ (ô lớn) giữ màu trang trọng cũ.
    // Người trung tính (đời trên/chưa nối) dùng tông ấm riêng.
    const branchPalette =
      branchInfo && !card.isFounder && member.doi !== 0
        ? branchColorOf(branchInfo, member) ?? NEUTRAL_BRANCH
        : null;

    const canReceiveConnection =
      editableMode &&
      Boolean(connectingSource) &&
      member.vai_tro === 'xuat_dinh' &&
      connectingSource?.id !== member.id;

    // Dòng dưới tên = năm sinh – năm mất (chỉ năm, chuẩn anh chốt 11/12: ai có
    // ngày tháng năm mất thì dưới tên chỉ cần năm sinh - năm mất, ngày giỗ hiện
    // badge bên phải). Ngày/tháng đầy đủ xem trong bảng chi tiết.
    const lifeText = lifeTextYearsOnly(member, true);

    // Tên 1 dòng, chữ tự thu nhỏ vừa khung (chuẩn anh chốt 11/12: TÊN KHÔNG
    // XUỐNG DÒNG). Bề rộng tên = ô trừ đệm, ảnh đại diện và cột phải
    // (pill giỗ / huy hiệu, lấy hàng rộng hơn).
    const primarySymbols = getPersonSymbols(member, eldestSonIds, directGrandsonIds);
    const iconCount =
      (primarySymbols.isDeceased ? 1 : 0) +
      (primarySymbols.flower ? 1 : 0) +
      (primarySymbols.isEldestSon ? 1 : 0) +
      (primarySymbols.needsVerification ? 1 : 0);
    const rightColW = Math.max(
      member.trang_thai === 'da_mat' && member.ngay_gio_am ? 54 : 0,
      iconCount * 17,
    );
    const nameAvailPx =
      CARD_WIDTH -
      24 -
      (avatarUrls?.get(member.id) ? AVATAR_PRIMARY_PX + 6 : 0) -
      (rightColW ? rightColW + 4 : 0) -
      (member.xac_nhan === 'da_xac_nhan' ? XAC_NHAN_BADGE_PX : 0);
    const nameFontSize = fitNameFontSize(member.ho_ten, nameAvailPx, 12);

    const ocrFlag = hasOcrWarningText(member.ghi_chu);

    return (
      <div
        style={{
          left: card.x,
          top: card.y,
          width: card.width / (card.isFounder ? ROOT_SCALE : 1),
          // Cụ Tổ card is laid out at 2x (visual) size but drawn at 1x and scaled
          // with CSS, so all inner text/paddings stay proportional and crisp.
          height: card.isFounder ? card.height / ROOT_SCALE : card.height,
          transform: card.isFounder ? `scale(${ROOT_SCALE})` : undefined,
          transformOrigin: 'top left',
          ...(branchPalette
            ? { backgroundColor: branchPalette.bg, borderColor: branchPalette.border }
            : {}),
        }}
        tabIndex={editableMode ? -1 : 0}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClickCard(member); } }}
        onMouseEnter={(e) => {
          const el = e.currentTarget;
          const vp = el.closest('.tree-viewport')?.getBoundingClientRect();
          if (!vp) return;
          const r = el.getBoundingClientRect();
          const ox = r.left < vp.left + vp.width * 0.15 ? 'left' : r.right > vp.right - vp.width * 0.15 ? 'right' : 'center';
          const oy = r.top < vp.top + vp.height * 0.15 ? 'top' : r.bottom > vp.bottom - vp.height * 0.15 ? 'bottom' : 'center';
          el.style.setProperty('--hz-origin', `${ox} ${oy}`);
        }}
        onPointerEnter={(e) => {
          if (e.pointerType === 'mouse') onHoverPath?.(member.id);
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === 'mouse') onHoverPath?.(null);
        }}
        onClick={() => onClickCard(member)}
        onDragOver={(e) => {
          if (editableMode && member.vai_tro === 'xuat_dinh') {
            e.preventDefault();
            onDragHoverTarget(member.id);
          }
        }}
        onDragLeave={() => {
          if (isDragHoverTarget) onDragHoverTarget(null);
        }}
        onDrop={(e) => {
          if (editableMode && member.vai_tro === 'xuat_dinh') {
            e.preventDefault();
            onDragHoverTarget(null);
            onCompleteConnectToTarget?.(member);
          }
        }}
        className={`org-card group absolute ${gon ? 'rounded-md border' : 'rounded-xl border-2'} shadow-sm flex flex-col justify-between cursor-pointer ${!editableMode && !connectingSource ? 'org-card-zoom' : ''} ${
          branchPalette ? '' : roleTheme.border
        } ${branchPalette ? '' : roleTheme.bg} ${isDimmed && !onDuongTo ? 'opacity-25' : 'opacity-100'} ${onDuongTo ? 'org-card-duong-to' : ''} ${
          isSelected
            ? 'ring-4 ring-amber-400 shadow-lg z-10'
            : isHighlighted
              ? 'ring-4 ring-amber-500 animate-pulse shadow-xl z-10'
              : 'hover:shadow-md'
        } ${
          canReceiveConnection || isDragHoverTarget
            ? 'ring-4 ring-emerald-500 scale-[1.03] z-20'
            : ''
        }`}
      >
        {/* Cụ Tổ: dải cuộn tiêu đề dòng tộc ở trên cùng của thẻ
            (giống băng rôn trang trí ở đầu cây — chỉ thẻ Đời 1). */}
        {card.isFounder && (
          <div
            className="relative overflow-hidden rounded-t-[10px] shrink-0"
            style={{ height: ROOT_DRAGON_H }}
          >
            <img
              src="/images/ui-title-banner.png"
              alt="Gia phả dòng tộc"
              className="w-full h-full object-contain bg-[#f7ead0]"
              draggable={false}
            />
          </div>
        )}

        {/* Card Header Bar */}
        <div
          className={`flex items-center justify-between shrink-0 ${gon ? 'px-1 text-[8.5px]' : 'px-2 text-[10px]'} ${card.isFounder ? '' : gon ? 'rounded-t-[5px]' : 'rounded-t-[10px]'} font-semibold ${branchPalette ? '' : roleTheme.topBar}`}
          style={{
            ...(textMode === 'doc' ? { height: mt.headerH } : { paddingTop: 4, paddingBottom: 4 }),
            ...(branchPalette
              ? { backgroundColor: branchPalette.border, color: branchPalette.onBorder }
              : {}),
          }}
          title={
            branchInfo && branchInfo.rootOf.get(member.id)
              ? `Nhánh ${branchInfo.rootOf.get(member.id)!.ho_ten}`
              : undefined
          }
        >
          <span
            className="truncate-vn"
            title={`${member.doi === 0 ? 'Thủy tổ' : doiLabel(member.doi)} • ${roleTheme.roleTag} • Thứ ${member.thu_tu}`}
          >
            {textMode === 'doc'
              ? member.doi === 0
                ? 'THỦY TỔ'
                : card.isFounder || (member.doi === 1 && member.vai_tro === 'xuat_dinh')
                  ? 'CỤ TỔ'
                  : standaloneDaughterInLaw
                    ? `Đ${member.doi}·Dâu`
                    : card.mergedDaughters?.length
                      ? `Đ${member.doi}·T${member.thu_tu}–${card.mergedDaughters[card.mergedDaughters.length - 1].thu_tu}`
                      : `Đ${member.doi}·T${member.thu_tu}`
              : member.doi === 0
                ? 'THỦY TỔ'
                : `${doiLabel(member.doi)} • ${
                    card.isFounder
                      ? 'CỤ TỔ'
                      : standaloneDaughterInLaw
                        ? 'Con dâu'
                        : member.vai_tro === 'vo_dau'
                          ? roleTheme.roleTag
                          : card.mergedDaughters?.length
                            ? `Thứ ${member.thu_tu}–${card.mergedDaughters[card.mergedDaughters.length - 1].thu_tu}`
                            : `Thứ ${member.thu_tu}`
                  }`}
          </span>
          <div className="flex items-center gap-1 shrink-0">
            {branchInfo && branchIndexOf(branchInfo, member) > 0 && (
              <span
                className={`${gon ? 'px-0.5' : 'px-1'} rounded bg-white/25 font-bold`}
                title={`Nhánh N${branchIndexOf(branchInfo, member)} — ${branchInfo.rootOf.get(member.id)!.ho_ten}`}
              >
                N{branchIndexOf(branchInfo, member)}
              </span>
            )}
            {/* Ngày giỗ KHÔNG hiện trên thanh tiêu đề nữa — chuẩn hóa như dòng vợ
                (anh dặn 11/12): pill "Giỗ X" ở bên phải dòng tên, cùng một kiểu
                cho chồng, con gái và vợ. */}
            {hasPending && (
              <span
                className="w-2 h-2 rounded-full bg-amber-300 inline-block"
                title="Đang có đề xuất chờ duyệt"
              />
            )}
            {(hasWarning || ocrFlag || card.hasMismatchWithParent) && (
              <span
                className="text-amber-300 font-bold"
                title="Cần kiểm tra (OCR / Lệch đời / Đứt nhánh)"
              >
                ⚠
              </span>
            )}
          </div>
        </div>

        {textMode === 'doc' ? (
          <VerticalCardBody
            card={card}
            density={density}
            standaloneDaughterInLaw={standaloneDaughterInLaw}
            displayWives={displayWives}
            primaryNameClass={roleTheme.nameText}
            branchInfo={branchInfo}
            avatarUrls={avatarUrls}
            eldestSonIds={eldestSonIds}
            directGrandsonIds={directGrandsonIds}
            selectedMemberId={selectedMemberId}
            highlightedMemberId={highlightedMemberId}
            pendingTargetIds={pendingTargetIds}
            warningMemberIds={warningMemberIds}
            editableMode={editableMode}
            connectingSource={connectingSource}
            onClickCard={onClickCard}
            onStartConnect={onStartConnect}
            onCutMemberLink={onCutMemberLink}
          />
        ) : (
        <>
        {/* Family rows: husband (red) on top, wives (black) below in thu_tu order.
            Compact name-only rows when the card is crowded in edit mode (3-wife family). */}
        <div className="px-2 py-1 flex-1 flex flex-col justify-center min-h-0">
          {/* Con dâu chưa rõ chồng: dòng chồng đỏ giữ chỗ, không phải người
              thật nên không bấm được (chặn click lan lên ô). */}
          {standaloneDaughterInLaw && (
            <div
              data-no-pan="true"
              aria-hidden="true"
              onClick={(e) => e.stopPropagation()}
              className="rounded px-1 min-h-[19px] flex items-center cursor-default select-none"
            >
              <div className="font-display font-bold leading-[1.45] whitespace-nowrap pt-px text-red-950 text-[12px]">
                - CHƯA RÕ CHỒNG
              </div>
            </div>
          )}
          {/* Husband / primary row */}
          {!standaloneDaughterInLaw && (
          <div
            data-no-pan="true"
            role="button"
            tabIndex={editableMode ? -1 : 0}
            aria-label={`Xem chi tiết ${member.ho_ten}`}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                onClickCard(member);
              }
            }}
            onClick={(e) => {
              e.stopPropagation();
              onClickCard(member);
            }}
            className={`rounded px-1 py-0.5 min-h-[35px] flex flex-col justify-center cursor-pointer touch-manipulation active:bg-amber-100/80 ${
              selectedMemberId === member.id ? 'bg-amber-100/80' : ''
            } ${highlightedMemberId === member.id ? 'bg-amber-200/70' : ''}`}
          >
            <div className="flex items-center gap-1.5">
              {/* Ảnh đại diện tròn (bản Nâng cấp); không có ảnh thì khối tên
                  giữ trọn chiều rộng như cũ. */}
              {avatarUrls?.get(member.id) && (
                <img
                  src={avatarUrls.get(member.id)}
                  alt=""
                  draggable={false}
                  loading="lazy"
                  className="rounded-full object-cover shrink-0 border border-stone-300"
                  style={{ width: AVATAR_PRIMARY_PX, height: AVATAR_PRIMARY_PX }}
                />
              )}
              <div className="flex-1 min-w-0 flex items-start gap-1">
                <div className="flex-1 min-w-0">
                  {/* Tên chồng. Không còn chip "Đã mất" — người đã mất có huy
                      hiệu M (anh dặn 11/12 13:45). */}
                  <div
                    className={`flex items-center gap-1 min-w-0 font-display font-bold leading-[1.45] pt-px ${roleTheme.nameText}`}
                    style={{ fontSize: nameFontSize }}
                    title={member.ho_ten}
                  >
                    {/* Lệnh 023: tên co lại nhường chỗ dấu tích — tích không đè chữ. */}
                    <span className="ten-vn">{member.ho_ten}</span>
                    <XacNhanBadge member={member} />
                  </div>
                  {/* Dòng năm sinh/mất chỉ hiện khi có năm để hiện — người không có năm nào
                      thì huy hiệu M bên phải đã nói trạng thái rồi. */}
                  {!(editableMode && card.wives.length >= 3) &&
                    (member.nam_sinh || member.ngay_mat) && (
                      <div className="flex items-center justify-between gap-1 text-[10px] leading-[14px] text-stone-600">
                        <span className="truncate-vn">{lifeText}</span>
                      </div>
                    )}
                </div>
                {/* Chuẩn hiển thị chung cả app (anh chốt 11/12, lấy dòng vợ
                    một dòng vợ làm chuẩn): cột phải xếp dọc — pill ngày giỗ
                    bên trên, huy hiệu ký hiệu (M / hoa / sao / ?) bên dưới. */}
                <div className="flex flex-col items-end gap-0.5 shrink-0">
                  {member.trang_thai === 'da_mat' && member.ngay_gio_am && (
                    <span
                      className="px-1 rounded bg-black/20 text-[9px] text-stone-700"
                      title={`Đã mất • Giỗ ÂL: ${member.ngay_gio_am}`}
                    >
                      Giỗ {member.ngay_gio_am}
                    </span>
                  )}
                  <SymbolBadges symbols={primarySymbols} />
                </div>
              </div>
            </div>
          </div>
          )}

          {/* Con gái thứ hai gộp chung ô (Vr3): dòng xanh bấm mở chi tiết riêng */}
          {(card.mergedDaughters ?? []).map((d) => (

              <div
                key={d.id}
                data-no-pan="true"
                onClick={(e) => { e.stopPropagation(); onClickCard(d); }}
                className={`border-t border-sky-300/70 rounded px-1 py-0.5 cursor-pointer flex items-center gap-1.5 overflow-hidden ${
                  selectedMemberId === d.id ? 'bg-amber-100/80' : ''
                } ${highlightedMemberId === d.id ? 'bg-amber-200/70' : ''}`}
                style={
                  branchInfo && selectedMemberId !== d.id && highlightedMemberId !== d.id
                    ? { backgroundColor: branchBgOf(branchInfo, d) ?? NEUTRAL_BRANCH.bg }
                    : undefined
                }
              >
                {avatarUrls?.get(d.id) && (
                  <img src={avatarUrls.get(d.id)} alt="" draggable={false} loading="lazy"
                    className="rounded-full object-cover shrink-0 border border-stone-300"
                    style={{ width: AVATAR_WIFE_PX, height: AVATAR_WIFE_PX }} />
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1">
                    <div className="ten-vn font-display font-bold leading-[1.45] pt-px text-sky-950 flex-1"
                      style={{ fontSize: fitNameFontSize(d.ho_ten, CARD_WIDTH - 24 - (avatarUrls?.get(d.id) ? AVATAR_WIFE_PX + 6 : 0) - (d.trang_thai === 'da_mat' && d.ngay_gio_am ? 58 : 0) - (d.xac_nhan === 'da_xac_nhan' ? XAC_NHAN_BADGE_PX : 0), 11) }}
                      title={d.ho_ten}>{d.ho_ten}</div>
                    {d.trang_thai === 'da_mat' && d.ngay_gio_am && (
                      <span className="px-1 rounded bg-black/20 text-[9px] text-stone-700 shrink-0" title={`Đã mất • Giỗ ÂL: ${d.ngay_gio_am}`}>Giỗ {d.ngay_gio_am}</span>
                    )}
                    <XacNhanBadge member={d} />
                    {pendingTargetIds.has(d.id) && <span className="w-2 h-2 rounded-full bg-amber-400 inline-block shrink-0" title="Đang có đề xuất chờ duyệt" />}
                  </div>
                  <div className="flex items-center justify-between gap-1 text-[10px] leading-[14px] text-stone-600">
                    {(d.nam_sinh || d.ngay_mat) && <span className="truncate-vn">{lifeTextYearsOnly(d, true)}</span>}
                    <span className="flex items-center gap-1 shrink-0 ml-auto">
                      <SymbolBadges symbols={getPersonSymbols(d, eldestSonIds, directGrandsonIds)} />
                    </span>
                  </div>
                </div>
              </div>
          ))}

          {/* Wife rows (black text, in thu_tu order). Con dâu chưa rõ chồng
              nằm ở dòng này (dưới dòng đỏ "- CHƯA RÕ CHỒNG"). */}
          {displayWives.map((wife) => {
            const wifeSelected = selectedMemberId === wife.id;
            const wifeHighlighted = highlightedMemberId === wife.id;
            const wifePending = pendingTargetIds.has(wife.id);
            const wifeWarning =
              warningMemberIds.has(wife.id) || hasOcrWarningText(wife.ghi_chu);
            const compactWife = editableMode && displayWives.length >= 3;
            return (
              <div
                key={wife.id}
                data-no-pan="true"
                onClick={(e) => {
                  e.stopPropagation();
                  onClickCard(wife);
                }}
                style={{
                  height: wifeRowHeight(wife, compactWife, Boolean(avatarUrls?.get(wife.id))),
                  ...(branchInfo && !wifeSelected && !wifeHighlighted
                    ? { backgroundColor: branchBgOf(branchInfo, wife) ?? NEUTRAL_BRANCH.wifeBg }
                    : {}),
                }}
                className={`border-t border-stone-300/70 rounded px-1 py-0.5 cursor-pointer flex items-center gap-1.5 overflow-hidden ${
                  wifeSelected ? 'bg-amber-100/80' : ''
                } ${wifeHighlighted ? 'bg-amber-200/70' : ''}`}
              >
                {/* Ảnh đại diện vợ (bản Nâng cấp); có ảnh thì tên được xuống
                    2 dòng và dòng cao thêm (wifeRowHeight) để không bị cắt. */}
                {avatarUrls?.get(wife.id) && (
                  <img
                    src={avatarUrls.get(wife.id)}
                    alt=""
                    draggable={false}
                    loading="lazy"
                    className="rounded-full object-cover shrink-0 border border-stone-300"
                    style={{ width: AVATAR_WIFE_PX, height: AVATAR_WIFE_PX }}
                  />
                )}
                <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1">
                  <div
                    className="ten-vn font-display font-bold leading-[1.45] pt-px text-stone-900 flex-1"
                    style={{
                      fontSize: fitNameFontSize(
                        wife.ho_ten,
                        CARD_WIDTH -
                          24 -
                          (avatarUrls?.get(wife.id) ? AVATAR_WIFE_PX + 6 : 0) -
                          (wife.trang_thai === 'da_mat' && wife.ngay_gio_am ? 58 : 0) -
                          (wife.xac_nhan === 'da_xac_nhan' ? XAC_NHAN_BADGE_PX : 0),
                        11,
                      ),
                    }}
                    title={wife.ho_ten}
                  >
                    {wife.ho_ten}
                  </div>
                  {/* Tên vợ được ưu tiên hiện đủ: không còn nhãn "Vợ N" (anh dặn
                      11/12 13:45: bỏ Vợ 1/2/3). Badge giỗ vẫn ở dòng tên khi có
                      ngày giỗ. Huy hiệu ký hiệu (hoa/M/?) xuống dòng dưới — để
                      dòng tên vợ có trọn chiều rộng, không bị cắt "...". */}
                  {compactWife && (
                    <SymbolBadges
                      symbols={getPersonSymbols(wife, eldestSonIds, directGrandsonIds)}
                    />
                  )}
                  {wife.trang_thai === 'da_mat' && wife.ngay_gio_am && (
                    <span
                      className="px-1 rounded bg-black/20 text-[9px] text-stone-700 shrink-0"
                      title={`Đã mất • Giỗ ÂL: ${wife.ngay_gio_am}`}
                    >
                      Giỗ {wife.ngay_gio_am}
                    </span>
                  )}
                  <XacNhanBadge member={wife} />
                  {wifePending && (
                    <span
                      className="w-2 h-2 rounded-full bg-amber-400 inline-block shrink-0"
                      title="Đang có đề xuất chờ duyệt"
                    />
                  )}
                  {wifeWarning && (
                    <span
                      className="text-amber-500 font-bold text-[10px] shrink-0"
                      title="Cần kiểm tra (OCR / Lệch đời / Đứt nhánh)"
                    >
                      ⚠
                    </span>
                  )}
                  {editableMode && (
                    <>
                      {wife.id_chong && onCutMemberLink && (
                        <button
                          type="button"
                          data-no-pan="true"
                          onClick={(e) => {
                            e.stopPropagation();
                            onCutMemberLink(wife);
                          }}
                          className="p-0.5 rounded bg-rose-100 hover:bg-rose-200 text-rose-800 shrink-0 cursor-pointer"
                          title="Ngắt liên kết chồng hiện tại"
                        >
                          <Scissors className="w-2.5 h-2.5" />
                        </button>
                      )}
                      {onStartConnect && (
                        <button
                          type="button"
                          data-no-pan="true"
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData('text/plain', wife.id);
                            onStartConnect(wife);
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            onStartConnect(wife);
                          }}
                          className={`px-1 py-0.5 rounded font-semibold flex items-center gap-0.5 shrink-0 cursor-pointer ${
                            connectingSource?.id === wife.id
                              ? 'bg-amber-500 text-white'
                              : 'bg-emerald-100 hover:bg-emerald-200 text-emerald-900'
                          }`}
                          title="Kéo thả (PC) hoặc chạm (Điện thoại) để nối vào thẻ Chồng màu Đỏ"
                        >
                          <Link2 className="w-2.5 h-2.5" />
                          <span className="text-[9px]">Nối</span>
                        </button>
                      )}
                    </>
                  )}
                </div>
                {/* Dòng dưới: năm sinh/mất (chỉ năm) bên trái, huy hiệu ký hiệu
                    bên phải. Không còn nhãn "Vợ N" (anh dặn 11/12 13:45) và
                    không còn chữ "Đã mất" — người đã mất có huy hiệu M.
                    Vợ không có năm nào thì chỉ hiện huy hiệu. Huy hiệu để dòng
                    dưới để dòng tên vợ hiện đủ, không bị cắt "..." (chuẩn 09:43). */}
                {!compactWife && (
                  <div className="flex items-center justify-between gap-1 text-[10px] leading-[14px] text-stone-600">
                    {(wife.nam_sinh || wife.ngay_mat) && (
                      <span className="truncate-vn">{lifeTextYearsOnly(wife, true)}</span>
                    )}
                    <span className="flex items-center gap-1 shrink-0 ml-auto">
                      <SymbolBadges
                        symbols={getPersonSymbols(wife, eldestSonIds, directGrandsonIds)}
                      />
                    </span>
                  </div>
                )}
                </div>
              </div>
            );
          })}
        </div>
        </>
        )}

        {/* Hover Quick Subtree Focus Button (Normal Mode) */}
        {!editableMode && card.childrenCount > 0 && (
          <button
            type="button"
            data-no-pan="true"
            onClick={(e) => {
              e.stopPropagation();
              onFocusSubtree(member.id);
            }}
            className="opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity absolute -top-2.5 -right-2 bg-amber-600 hover:bg-amber-700 text-white rounded-full p-1 shadow border border-white cursor-pointer"
            title="Xem riêng từ nhánh này"
          >
            <GitBranch className="w-3 h-3" />
          </button>
        )}

        {/* Admin Interactive Branch-Edit Controls right on card */}
        {editableMode && (
          <div
            data-no-pan="true"
            onClick={(e) => e.stopPropagation()}
            className="flex flex-wrap items-center justify-between gap-0.5 px-1.5 pb-1 text-[10px]"
          >
            <div className="flex items-center gap-0.5">
              {(member.id_bo || member.id_chong) && (
                <button
                  type="button"
                  onClick={() => onCutMemberLink?.(member)}
                  className="px-1.5 py-0.5 rounded bg-rose-100 hover:bg-rose-200 text-rose-800 font-semibold flex items-center gap-0.5 cursor-pointer"
                  title="Ngắt liên kết bố/chồng hiện tại"
                >
                  <Scissors className="w-2.5 h-2.5" />
                </button>
              )}
              {member.doi > 1 || member.vai_tro === 'vo_dau' ? (
                <button
                  type="button"
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/plain', member.id);
                    onStartConnect?.(member);
                  }}
                  onClick={() => onStartConnect?.(member)}
                  className={`px-1.5 py-0.5 rounded font-semibold flex items-center gap-0.5 cursor-pointer ${
                    connectingSource?.id === member.id
                      ? 'bg-amber-500 text-white'
                      : 'bg-emerald-100 hover:bg-emerald-200 text-emerald-900'
                  }`}
                  title="Kéo thả (PC) hoặc chạm (Điện thoại) để nối vào thẻ Cụ Tổ / Suất đinh (Đỏ)"
                >
                  <Link2 className="w-2.5 h-2.5" />
                  <span>Nối</span>
                </button>
              ) : null}
              {card.hasMismatchWithParent && onQuickFixDoi && (
                <button
                  type="button"
                  onClick={() => onQuickFixDoi(member)}
                  className="px-1 py-0.5 rounded bg-orange-500 hover:bg-orange-600 text-white font-bold cursor-pointer"
                  title="Khớp Đời ngay"
                >
                  Khớp Đời
                </button>
              )}
            </div>
            {member.vai_tro !== 'vo_dau' && member.id_bo && (
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => onMoveSiblingOrder?.(member, 'left')}
                  className="p-0.5 rounded bg-stone-200 hover:bg-stone-300 text-stone-800 cursor-pointer"
                  title="Đẩy sang trái (tăng thứ bậc anh/chị)"
                >
                  <ArrowLeft className="w-2.5 h-2.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onMoveSiblingOrder?.(member, 'right')}
                  className="p-0.5 rounded bg-stone-200 hover:bg-stone-300 text-stone-800 cursor-pointer"
                  title="Đẩy sang phải (giảm thứ bậc em)"
                >
                  <ArrowRight className="w-2.5 h-2.5" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* Expand / Collapse Descendants Pill at Bottom of Father Card */}
        {card.childrenCount > 0 && (
          <button
            type="button"
            data-no-pan="true"
            onClick={(e) => onToggleCollapse(member.id, e)}
            className={`absolute left-1/2 -translate-x-1/2 z-10 rounded-full font-bold shadow border transition cursor-pointer whitespace-nowrap ${gon ? '-bottom-2.5 px-1.5 py-0 text-[9px] leading-[16px]' : '-bottom-3.5 px-2 py-0.5 text-[10px]'} ${
              card.isCollapsed
                ? 'bg-red-700 hover:bg-red-800 text-white border-amber-200'
                : 'bg-white hover:bg-stone-100 text-red-900 border-red-300'
            }`}
            title={
              card.isCollapsed
                ? `Mở nhánh (${card.descendantCount} con cháu)`
                : 'Thu gọn nhánh này'
            }
          >
            {card.isCollapsed ? `+${card.descendantCount}` : `−${card.childrenCount}`}
          </button>
        )}
      </div>
    );
  }
);

/** Năm gọn cho cột dọc: "1986", "1986–2050", "1986–" (chi tiết xem bảng người). */
function docLifeText(m: Member): string {
  const yearOf = (v: string) => (String(v || '').match(/\b(1[6-9]\d{2}|20\d{2})\b/) ?? [])[1] ?? '';
  const yB = yearOf(m.nam_sinh);
  const yM = yearOf(m.ngay_mat);
  if (yB && yM) return `${yB}–${yM}`;
  if (yB) return m.trang_thai === 'da_mat' ? `${yB}–` : yB;
  if (yM) return `–${yM}`;
  return '';
}

interface VerticalCardBodyProps {
  card: PositionedCard;
  density?: TreeDensity;
  standaloneDaughterInLaw: boolean;
  displayWives: Member[];
  primaryNameClass: string;
  branchInfo?: BranchInfo | null;
  avatarUrls?: Map<string, string>;
  eldestSonIds: Set<string>;
  directGrandsonIds: Set<string>;
  selectedMemberId: string | null;
  highlightedMemberId: string | null;
  pendingTargetIds: Set<string>;
  warningMemberIds: Set<string>;
  editableMode: boolean;
  connectingSource: Member | null;
  onClickCard: (member: Member) => void;
  onStartConnect?: (member: Member) => void;
  onCutMemberLink?: (member: Member) => void;
}

/**
 * Thân ô chữ dọc (chỉ cây màn hình): mỗi người một cột (thoáng 60px / gọn
 * như bản in 44px), tên từng từ một hàng từ trên xuống, chồng trái vợ phải,
 * tối đa 3 cột rồi xuống hàng trong ô (khớp verticalCardSize ở treeLayout).
 * Dưới tên: năm gọn + hàng trạng thái (pill Giỗ / Chưa xác nhận / huy hiệu;
 * mật độ gọn rút pill thành "Chưa XN" + chú thích đầy đủ khi rê chuột).
 * Bấm từng cột mở đúng người đó.
 */
function VerticalCardBody({
  card,
  density = 'thoang',
  standaloneDaughterInLaw,
  displayWives,
  primaryNameClass,
  branchInfo = null,
  avatarUrls,
  eldestSonIds,
  directGrandsonIds,
  selectedMemberId,
  highlightedMemberId,
  pendingTargetIds,
  warningMemberIds,
  editableMode,
  connectingSource,
  onClickCard,
  onStartConnect,
  onCutMemberLink,
}: VerticalCardBodyProps) {
  const { member } = card;
  const gon = density === 'gon';
  const mt = docMetrics(density);
  const avatarIds = avatarUrls ? new Set(avatarUrls.keys()) : undefined;
  const { columns } = verticalCardSize(
    member,
    card.wives,
    editableMode,
    avatarIds,
    card.mergedDaughters,
    density,
  );
  type Person = {
    m: Member | null; // null = cột giữ chỗ "- CHƯA RÕ CHỒNG"
    kind: 'primary' | 'wife' | 'merged' | 'placeholder';
  };
  const persons: Person[] = standaloneDaughterInLaw
    ? [
        { m: null, kind: 'placeholder' },
        ...displayWives.map((m) => ({ m, kind: 'wife' as const })),
      ]
    : card.mergedDaughters?.length
      ? [
          { m: member, kind: 'primary' as const },
          ...card.mergedDaughters.map((m) => ({ m, kind: 'merged' as const })),
        ]
      : [
          { m: member, kind: 'primary' as const },
          ...displayWives.map((m) => ({ m, kind: 'wife' as const })),
        ];

  return (
    <div
      className="flex-1 min-h-0 grid justify-center content-start"
      style={{
        gridTemplateColumns: `repeat(${columns}, ${mt.personColW}px)`,
        columnGap: mt.colGap,
        rowGap: mt.colGap,
        paddingLeft: mt.cardPadX,
        paddingRight: mt.cardPadX,
      }}
    >
      {persons.map(({ m, kind }, idx) => {
        if (!m) {
          return (
            <div
              key={`placeholder-${idx}`}
              data-no-pan="true"
              aria-hidden="true"
              onClick={(e) => e.stopPropagation()}
              className="rounded px-0.5 flex flex-col items-center cursor-default select-none"
            >
              {['–CHƯA', 'RÕ', 'CHỒNG'].map((w, i) => (
                <span
                  key={i}
                  className="font-display font-bold text-red-950 text-center whitespace-nowrap"
                  style={{ fontSize: gon ? 9.5 : 11, lineHeight: `${mt.nameLineH}px` }}
                >
                  {w}
                </span>
              ))}
              <span style={{ height: mt.lifeLineH + mt.statusLineH }} />
            </div>
          );
        }
        const words = nameWords(m.ho_ten);
        const longest = words.reduce((a, b) => (b.length > a.length ? b : a), '');
        const fontSize = fitNameFontSize(
          longest,
          mt.personColW - (gon ? 4 : 6),
          kind === 'primary' ? mt.nameFontPx : mt.wifeNameFontPx,
          mt.nameMinFontPx,
        );
        const nameClass =
          kind === 'primary'
            ? primaryNameClass
            : kind === 'merged'
              ? 'text-sky-950'
              : 'text-stone-900';
        const symbols = getPersonSymbols(m, eldestSonIds, directGrandsonIds);
        const avatar = avatarUrls?.get(m.id);
        return (
          <div
            key={m.id}
            data-no-pan="true"
            role="button"
            tabIndex={editableMode ? -1 : 0}
            aria-label={`Xem chi tiết ${m.ho_ten}`}
            title={m.ho_ten}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                onClickCard(m);
              }
            }}
            onClick={(e) => {
              e.stopPropagation();
              onClickCard(m);
            }}
            className={`rounded px-0.5 flex flex-col items-center cursor-pointer touch-manipulation active:bg-amber-100/80 ${
              idx % columns !== 0 ? 'border-l border-stone-300/60' : ''
            } ${selectedMemberId === m.id ? 'bg-amber-100/80' : ''} ${
              highlightedMemberId === m.id ? 'bg-amber-200/70' : ''
            }`}
            style={
              branchInfo && selectedMemberId !== m.id && highlightedMemberId !== m.id
                ? {
                    backgroundColor:
                      branchBgOf(branchInfo, m) ??
                      (m.vai_tro === 'vo_dau' ? NEUTRAL_BRANCH.wifeBg : NEUTRAL_BRANCH.bg),
                  }
                : undefined
            }
            data-branch-root={branchInfo?.rootOf.get(m.id)?.id}
          >
            {avatar && (
              <img
                src={avatar}
                alt=""
                draggable={false}
                loading="lazy"
                className="rounded-full object-cover shrink-0 border border-stone-300 mb-1"
                style={{ width: mt.avatarPx, height: mt.avatarPx }}
              />
            )}
            {words.map((w, i) => (
              <span
                key={i}
                className={`font-display font-bold text-center whitespace-nowrap ${nameClass}`}
                style={{ fontSize, lineHeight: `${mt.nameLineH}px` }}
              >
                {w}
              </span>
            ))}
            <span
              className="text-stone-600 whitespace-nowrap"
              style={{ height: mt.lifeLineH, lineHeight: `${mt.lifeLineH}px`, fontSize: mt.lifeFontPx }}
              title={lifeTextYearsOnly(m, true)}
            >
              {docLifeText(m)}
            </span>
            <span
              className="flex items-center justify-center gap-0.5 whitespace-nowrap"
              style={{ height: mt.statusLineH }}
            >
              {m.trang_thai === 'chua_ro' ? (
                <span
                  className="px-0.5 rounded bg-amber-100 border border-amber-400 text-[8px] font-semibold text-amber-900"
                  title="Chưa xác nhận còn sống hay đã mất — chờ họ xác nhận"
                >
                  {gon ? 'Chưa XN' : 'Chưa xác nhận'}
                </span>
              ) : m.trang_thai === 'da_mat' && m.ngay_gio_am ? (
                <span
                  className={`px-0.5 rounded bg-black/20 text-stone-700 ${gon ? 'text-[8px]' : 'text-[9px]'}`}
                  title={`Đã mất • Giỗ ÂL: ${m.ngay_gio_am}`}
                >
                  Giỗ {m.ngay_gio_am}
                </span>
              ) : (
                <SymbolBadges symbols={symbols} />
              )}
              {/* Gọn: pill Giỗ đã nói đã mất, bỏ huy hiệu kèm để vừa cột 44px
                  (ký hiệu đầy đủ xem ở chi tiết người / mật độ Thoáng). */}
              {!gon && m.trang_thai === 'da_mat' && m.ngay_gio_am && (
                <SymbolBadges symbols={symbols} />
              )}
              {!gon && <XacNhanBadge member={m} />}
              {pendingTargetIds.has(m.id) && (
                <span className="w-2 h-2 rounded-full bg-amber-400 inline-block shrink-0" title="Đang có đề xuất chờ duyệt" />
              )}
              {(warningMemberIds.has(m.id) || hasOcrWarningText(m.ghi_chu)) && (
                <span className="text-amber-500 font-bold text-[10px] shrink-0" title="Cần kiểm tra (OCR / Lệch đời / Đứt nhánh)">
                  ⚠
                </span>
              )}
            </span>
            {editableMode && kind === 'wife' && (
              <span className="flex flex-wrap items-center justify-center gap-0.5" style={{ height: mt.wifeEditH }}>
                {m.id_chong && onCutMemberLink && (
                  <button
                    type="button"
                    data-no-pan="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      onCutMemberLink(m);
                    }}
                    className="p-0.5 rounded bg-rose-100 hover:bg-rose-200 text-rose-800 shrink-0 cursor-pointer"
                    title="Ngắt liên kết chồng hiện tại"
                  >
                    <Scissors className="w-2.5 h-2.5" />
                  </button>
                )}
                {onStartConnect && (
                  <button
                    type="button"
                    data-no-pan="true"
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('text/plain', m.id);
                      onStartConnect(m);
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onStartConnect(m);
                    }}
                    className={`px-1 py-0.5 rounded font-semibold flex items-center gap-0.5 shrink-0 cursor-pointer ${
                      connectingSource?.id === m.id
                        ? 'bg-amber-500 text-white'
                        : 'bg-emerald-100 hover:bg-emerald-200 text-emerald-900'
                    }`}
                    title="Kéo thả (PC) hoặc chạm (Điện thoại) để nối vào thẻ Chồng màu Đỏ"
                  >
                    <Link2 className="w-2.5 h-2.5" />
                    <span className="text-[9px]">Nối</span>
                  </button>
                )}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
