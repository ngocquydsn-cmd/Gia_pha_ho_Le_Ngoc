import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Printer, X } from 'lucide-react';
import type { Member } from '../../types/genealogy';
import { buildPhaKy, dongNam, type PhaKy, type PhaKyLienKet, type PhaKyMuc, type PhaKyNguoi } from './phaKy';
import {
  PHA_KY_MAU, chuongSeIn, kichThuocTrangIn, mauTheoId, tiLeA4, tuyChonMacDinh,
  type PhaKyTuyChon, type TrangXemTruoc,
} from './phaKyMau';
import './PhaKyBook.css';

// Phả ký theo đời (sách A4) + 5 mẫu bìa/sách tùy chỉnh.
// Desktop: modal lớn 2 cột — trái chọn mẫu + form, phải live preview A4.
// Mobile: toàn màn hình, 2 tab Tùy chỉnh/Xem trước, mẫu vuốt ngang,
// nút Xuất PDF dính đáy. Bấm Xuất PDF = in/lưu PDF (chọn "Lưu dưới dạng
// PDF"); khi in chỉ phần sách .pk-sach được in theo mẫu/tùy chỉnh đã chọn.

interface Props {
  members: Member[];
  tenHo?: string;
  cauDoiTrai?: string;
  cauDoiPhai?: string;
  onClose: () => void;
}

function Ten({ lk }: { lk: PhaKyLienKet }) {
  return lk.coMuc ? (
    <a href={`#pk-${lk.id}`} className="pha-ky-link">{lk.hoTen}</a>
  ) : (
    <span>{lk.hoTen}</span>
  );
}

function DanhSachTen({ ds }: { ds: PhaKyLienKet[] }) {
  return (
    <>
      {ds.map((lk, i) => (
        <span key={lk.id}>{i > 0 && ', '}<Ten lk={lk} /></span>
      ))}
    </>
  );
}

function DongThongTin({ n }: { n: PhaKyNguoi }) {
  const nam = dongNam(n);
  return (
    <>
      {nam && <span className="pha-ky-nam">{nam}</span>}
      {n.gio && <span className="pha-ky-gio"> · Giỗ {n.gio} âm lịch</span>}
    </>
  );
}

function ConThieu({ n }: { n: PhaKyNguoi }) {
  if (n.conThieu.length === 0) return null;
  return <div className="pha-ky-thieu">Còn thiếu: {n.conThieu.join(', ')}</div>;
}

function Muc({ m }: { m: PhaKyMuc }) {
  return (
    <article id={`pk-${m.id}`} className="pha-ky-muc">
      <div className="pha-ky-ten">
        <span className="pha-ky-stt">{m.stt}.</span> {m.hoTen}
        {m.bietDanh && <span className="pha-ky-biet-danh"> ({m.bietDanh})</span>}
        {m.lietSy && <span className="pha-ky-liet-sy"> · Liệt sỹ</span>}
      </div>
      <div className="pha-ky-dong"><DongThongTin n={m} /></div>
      <ConThieu n={m} />
      {(m.bo || m.me) && (
        <div className="pha-ky-dong">
          {m.vaiTroNhan} {m.bo && <>ông <Ten lk={m.bo} /></>}
          {m.bo && m.me && ' và '}
          {m.me && <>bà <Ten lk={m.me} /></>}
        </div>
      )}
      {m.chuaNoiBo && <div className="pha-ky-thieu">Chưa nối được với bố trong gia phả</div>}
      {m.vo.map((v) => (
        <div key={v.id} className="pha-ky-vo">
          <span className="pha-ky-nhan">{v.nhan}:</span> {v.hoTen}
          {v.bietDanh && ` (${v.bietDanh})`}
          {v.lietSy && ' · Liệt sỹ'}
          {(dongNam(v) || v.gio) && ' · '}
          <DongThongTin n={v} />
          <ConThieu n={v} />
        </div>
      ))}
      {m.conTrai.length > 0 && (
        <div className="pha-ky-dong"><span className="pha-ky-nhan">Con trai:</span> <DanhSachTen ds={m.conTrai} /></div>
      )}
      {m.conGai.length > 0 && (
        <div className="pha-ky-dong"><span className="pha-ky-nhan">Con gái:</span> <DanhSachTen ds={m.conGai} /></div>
      )}
    </article>
  );
}

function dongTong(sach: PhaKy): string {
  return `${sach.tong} người · ${sach.soDoi} đời · ${sach.conSong} còn sống · ${sach.daMat} đã mất` +
    (sach.chuaRo > 0 ? ` · ${sach.chuaRo} chưa xác nhận` : '');
}

function Bia({ sach, tc, ngayIn }: { sach: PhaKy; tc: PhaKyTuyChon; ngayIn: string }) {
  const mau = mauTheoId(tc.mauId);
  return (
    <div className={`pk-bia pk-bia-${mau.boCuc}`}>
      {mau.boCuc === 'huy-hieu' && <div className="pk-huy-hieu" aria-hidden="true">{(sach.tenHo || 'H').charAt(0)}</div>}
      <div className="pha-ky-bia-tieu-de">{tc.tieuDe || `GIA PHẢ HỌ ${sach.tenHo}`}</div>
      {tc.phuDe && <div className="pha-ky-bia-phu">{tc.phuDe}</div>}
      {(tc.cauDoiTrai || tc.cauDoiPhai) && (
        <div className="pk-cau-doi">
          {tc.cauDoiTrai && <div>{tc.cauDoiTrai}</div>}
          {tc.cauDoiPhai && <div>{tc.cauDoiPhai}</div>}
        </div>
      )}
      <div className="pha-ky-bia-so">{dongTong(sach)}</div>
      {(tc.nguoiLap || tc.namLap) && (
        <div className="pk-nguoi-lap">
          {tc.nguoiLap && <>Người lập: {tc.nguoiLap}</>}
          {tc.nguoiLap && tc.namLap && ' · '}
          {tc.namLap && <>Năm {tc.namLap}</>}
        </div>
      )}
      <div className="pha-ky-bia-ngay">In ngày {ngayIn}</div>
    </div>
  );
}

function MucLuc({ sach }: { sach: PhaKy }) {
  return (
    <>
      <h2 className="pha-ky-muc-luc-tieu-de">Mục lục</h2>
      <ol className="pha-ky-muc-luc">
        {sach.cacDoi.map((d) => (
          <li key={d.doi}>
            <a href={`#pk-doi-${d.doi}`} className="pha-ky-link">{d.doi > 0 ? `Đời thứ ${d.doi}` : 'Thủy tổ'}</a>{' '}
            <span className="pha-ky-so-nguoi">({d.soNguoi} người)</span>
          </li>
        ))}
      </ol>
      <p className="pha-ky-chu-thich">
        Sách chỉ ghi năm sinh, năm mất và ngày giỗ âm lịch. Dòng “Còn thiếu” là thông tin con cháu cần bổ sung.
      </p>
    </>
  );
}

function ThongKe({ sach }: { sach: PhaKy }) {
  return (
    <>
      <h2 className="pha-ky-doi-tieu-de">Thống kê dòng họ</h2>
      <p className="pk-tk-tong">{dongTong(sach)}</p>
      <table className="pk-tk-bang">
        <thead><tr><th>Đời</th><th>Số người</th></tr></thead>
        <tbody>
          {sach.cacDoi.map((d) => (
            <tr key={d.doi}>
              <td>{d.doi > 0 ? `Đời thứ ${d.doi}` : 'Thủy tổ'}</td>
              <td>{d.soNguoi}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

const TRANG_XEM: { id: TrangXemTruoc; ten: string }[] = [
  { id: 'bia', ten: 'Bìa' },
  { id: 'thong-ke', ten: 'Thống kê' },
  { id: 'thanh-vien', ten: 'Trang thành viên' },
];

export function PhaKyBook({ members, tenHo, cauDoiTrai, cauDoiPhai, onClose }: Props) {
  const sach = useMemo(() => buildPhaKy(members, { tenHo }), [members, tenHo]);
  const ngayIn = new Date().toLocaleDateString('vi-VN');
  const [tc, setTc] = useState<PhaKyTuyChon>(() =>
    tuyChonMacDinh({ tenHo: sach.tenHo, cauDoiTrai, cauDoiPhai }));
  const [trangXem, setTrangXem] = useState<TrangXemTruoc>('bia');
  const [tabMobile, setTabMobile] = useState<'tuy-chinh' | 'xem-truoc'>('tuy-chinh');
  const mau = mauTheoId(tc.mauId);
  const chuong = chuongSeIn(tc);
  const doiXemTruoc = sach.cacDoi.find((d) => d.doi >= 1 && d.muc.length > 0) ?? sach.cacDoi[0];

  const sua = (patch: Partial<PhaKyTuyChon>) => setTc((cu) => ({ ...cu, ...patch }));
  const suaChuong = (k: keyof PhaKyTuyChon['chuong'], v: boolean) =>
    setTc((cu) => ({ ...cu, chuong: { ...cu.chuong, [k]: v } }));

  useEffect(() => {
    document.body.classList.add('pha-ky-mo');
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('pha-ky-mo');
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const xuatPdf = () => window.print();

  const formTuyChinh = (
    <div className="pk-form">
      <div className="pk-form-tieu-de">Chọn mẫu</div>
      <div className="pk-mau-ds" role="radiogroup" aria-label="Chọn mẫu Phả ký">
        {PHA_KY_MAU.map((m) => (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={tc.mauId === m.id}
            className={`pk-mau-the${tc.mauId === m.id ? ' pk-mau-chon' : ''}`}
            onClick={() => sua({ mauId: m.id })}
          >
            <span className="pk-mau-anh" style={{ background: m.mauNen, borderColor: m.mauChinh }}>
              <span className="pk-mau-vach" style={{ background: m.mauChinh }} />
              <span className="pk-mau-vach pk-mau-vach-ngan" style={{ background: m.mauNhan }} />
            </span>
            <span className="pk-mau-ten">{m.ten}</span>
            <span className="pk-mau-mo-ta">{m.moTa}</span>
          </button>
        ))}
      </div>

      <div className="pk-form-tieu-de">Tùy chỉnh bìa</div>
      <label className="pk-o">Tên họ / tiêu đề
        <input value={tc.tieuDe} onChange={(e) => sua({ tieuDe: e.target.value })} />
      </label>
      <label className="pk-o">Phụ đề
        <input value={tc.phuDe} onChange={(e) => sua({ phuDe: e.target.value })} />
      </label>
      <label className="pk-o">Câu đối vế trái
        <input value={tc.cauDoiTrai} onChange={(e) => sua({ cauDoiTrai: e.target.value })} />
      </label>
      <label className="pk-o">Câu đối vế phải
        <input value={tc.cauDoiPhai} onChange={(e) => sua({ cauDoiPhai: e.target.value })} />
      </label>
      <div className="pk-o-hang">
        <label className="pk-o">Người lập
          <input value={tc.nguoiLap} onChange={(e) => sua({ nguoiLap: e.target.value })} placeholder="Họ tên người lập" />
        </label>
        <label className="pk-o pk-o-nam">Năm
          <input value={tc.namLap} inputMode="numeric" onChange={(e) => sua({ namLap: e.target.value })} />
        </label>
      </div>

      <div className="pk-form-tieu-de">Chương mục</div>
      {([
        ['bia', 'Bìa'], ['mucLuc', 'Mục lục'], ['thongKe', 'Thống kê'], ['thanhVien', 'Trang thành viên theo đời'],
      ] as [keyof PhaKyTuyChon['chuong'], string][]).map(([k, ten]) => (
        <label key={k} className="pk-tich">
          <input type="checkbox" checked={tc.chuong[k]} onChange={(e) => suaChuong(k, e.target.checked)} />
          {ten}
        </label>
      ))}

      <div className="pk-form-tieu-de">Khổ giấy</div>
      <div className="pk-huong" role="radiogroup" aria-label="Hướng giấy A4">
        {([['doc', 'A4 dọc'], ['ngang', 'A4 ngang']] as const).map(([v, ten]) => (
          <button
            key={v} type="button" role="radio" aria-checked={tc.huongGiay === v}
            className={`pk-nut-chon${tc.huongGiay === v ? ' pk-nut-chon-on' : ''}`}
            onClick={() => sua({ huongGiay: v })}
          >{ten}</button>
        ))}
      </div>
      <p className="pk-goi-y">Bấm Xuất PDF rồi chọn máy in “Lưu dưới dạng PDF”. Mẫu và tùy chỉnh ở đây áp vào file PDF.</p>
    </div>
  );

  const xemTruoc = (
    <div className="pk-xem">
      <div className="pk-xem-chuyen" role="tablist" aria-label="Chuyển trang xem trước">
        {TRANG_XEM.map((t) => (
          <button
            key={t.id} type="button" role="tab" aria-selected={trangXem === t.id}
            className={`pk-nut-chon${trangXem === t.id ? ' pk-nut-chon-on' : ''}`}
            onClick={() => setTrangXem(t.id)}
          >{t.ten}</button>
        ))}
      </div>
      <div
        className={`pk-trang-xem pk-mau-${mau.id}`}
        style={{
          aspectRatio: tiLeA4(tc.huongGiay),
          ['--pk-chinh' as string]: mau.mauChinh,
          ['--pk-nen' as string]: mau.mauNen,
          ['--pk-nhan' as string]: mau.mauNhan,
        }}
      >
        <div className="pk-trang-noi-dung">
          {trangXem === 'bia' && <Bia sach={sach} tc={tc} ngayIn={ngayIn} />}
          {trangXem === 'thong-ke' && <ThongKe sach={sach} />}
          {trangXem === 'thanh-vien' && doiXemTruoc && (
            <>
              <h2 className="pha-ky-doi-tieu-de">
                {doiXemTruoc.doi > 0 ? `Đời thứ ${doiXemTruoc.doi}` : 'Thủy tổ'}
                <span className="pha-ky-so-nguoi"> · {doiXemTruoc.soNguoi} người</span>
              </h2>
              {doiXemTruoc.muc.slice(0, 6).map((m) => <Muc key={m.id} m={m} />)}
              {doiXemTruoc.muc.length > 6 && <p className="pk-goi-y">… và {doiXemTruoc.muc.length - 6} mục nữa trong bản PDF.</p>}
            </>
          )}
        </div>
      </div>
      <p className="pk-goi-y pk-xem-chu">Xem trước tỷ lệ đúng A4 {tc.huongGiay === 'doc' ? 'dọc' : 'ngang'} · mẫu {mau.ten}</p>
    </div>
  );

  return createPortal(
    <div className="pha-ky" role="dialog" aria-modal="true" aria-label="Phả ký theo đời">
      {/* Khổ giấy theo lựa chọn, chỉ áp khi in phần sách */}
      <style>{`@media print { @page { size: ${kichThuocTrangIn(tc.huongGiay)}; margin: 15mm 14mm; } }`}</style>

      <div className="pk-hop">
        <div className="pk-dau">
          <div className="pk-dau-ten">Phả ký theo đời — sách A4</div>
          <button type="button" className="pk-nut-dong" onClick={onClose} aria-label="Đóng Phả ký">
            <X className="w-5 h-5" /> Đóng
          </button>
        </div>

        <div className="pk-tab-mobile" role="tablist" aria-label="Tùy chỉnh hoặc xem trước">
          {([['tuy-chinh', 'Tùy chỉnh'], ['xem-truoc', 'Xem trước']] as const).map(([v, ten]) => (
            <button
              key={v} type="button" role="tab" aria-selected={tabMobile === v}
              className={`pk-tab${tabMobile === v ? ' pk-tab-on' : ''}`}
              onClick={() => setTabMobile(v)}
            >{ten}</button>
          ))}
        </div>

        <div className="pk-than">
          <div className={`pk-cot-trai${tabMobile === 'tuy-chinh' ? ' pk-hien' : ''}`}>{formTuyChinh}</div>
          <div className={`pk-cot-phai${tabMobile === 'xem-truoc' ? ' pk-hien' : ''}`}>{xemTruoc}</div>
        </div>

        <div className="pk-chan">
          <button type="button" className="pk-nut-xuat" onClick={xuatPdf}>
            <Printer className="w-5 h-5" /> Xuất PDF
          </button>
        </div>
      </div>

      {/* Phần sách thật để in/PDF: ẩn trên màn hình, hiện khi in */}
      <div
        className={`pk-sach pk-mau-${mau.id}`}
        style={{
          ['--pk-chinh' as string]: mau.mauChinh,
          ['--pk-nen' as string]: mau.mauNen,
          ['--pk-nhan' as string]: mau.mauNhan,
        }}
      >
        {chuong.includes('bia') && (
          <div className="pha-ky-trang pha-ky-bia"><Bia sach={sach} tc={tc} ngayIn={ngayIn} /></div>
        )}
        {chuong.includes('muc-luc') && (
          <div className="pha-ky-trang pk-trang-moi"><MucLuc sach={sach} /></div>
        )}
        {chuong.includes('thong-ke') && (
          <section className="pha-ky-trang pk-trang-moi"><ThongKe sach={sach} /></section>
        )}
        {chuong.includes('thanh-vien') && sach.cacDoi.map((d) => (
          <section key={d.doi} id={`pk-doi-${d.doi}`} className="pha-ky-trang pha-ky-doi">
            <h2 className="pha-ky-doi-tieu-de">
              {d.doi > 0 ? `Đời thứ ${d.doi}` : 'Thủy tổ'}
              <span className="pha-ky-so-nguoi"> · {d.soNguoi} người</span>
            </h2>
            {d.muc.map((m) => <Muc key={m.id} m={m} />)}
          </section>
        ))}
      </div>
    </div>,
    document.body,
  );
}
