import React, { useEffect, useRef, useState } from 'react';

interface OrderNumberInputProps {
  value: number;
  onCommit: (value: number) => void;
  className?: string;
  ariaLabel?: string;
  /** Giá trị nhỏ nhất (Đời cho phép 0 = Thủy tổ; Thứ tự vẫn từ 1). */
  min?: number;
}

/**
 * Ô nhập Thứ tự/Đời: cho xoá trắng tạm thời khi gõ (không ép về 1 ngay),
 * chạm vào là chọn toàn bộ để gõ đè, chỉ chuẩn hoá khi rời ô.
 * Số hợp lệ được ghi ngay khi gõ để bấm Lưu không cần rời ô trước.
 */
export const OrderNumberInput: React.FC<OrderNumberInputProps> = ({
  value,
  onCommit,
  className,
  ariaLabel,
  min = 1,
}) => {
  const [text, setText] = useState(String(value ?? min));
  const inputRef = useRef<HTMLInputElement>(null);

  // Đồng bộ khi giá trị ngoài thay đổi (đổi người, dịch thứ tự...) mà ô không đang gõ.
  useEffect(() => {
    if (document.activeElement !== inputRef.current) {
      setText(String(value ?? min));
    }
  }, [value]);

  const normalize = () => {
    const parsed = parseInt(text, 10);
    const next = Number.isFinite(parsed) && parsed >= min ? parsed : value ?? min;
    setText(String(next));
    if (next !== value) onCommit(next);
  };

  return (
    <input
      ref={inputRef}
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      aria-label={ariaLabel}
      value={text}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        const raw = e.target.value.replace(/[^0-9]/g, '');
        setText(raw);
        const parsed = parseInt(raw, 10);
        if (Number.isFinite(parsed) && parsed >= min) onCommit(parsed);
      }}
      onBlur={normalize}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          normalize();
          inputRef.current?.blur();
        }
      }}
      className={className}
    />
  );
};
