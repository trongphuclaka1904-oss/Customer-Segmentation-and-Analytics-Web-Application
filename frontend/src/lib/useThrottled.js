import { useEffect, useRef, useState } from "react";

/**
 * Trả về `value` nhưng đổi nhiều nhất một lần mỗi `delay` mili giây. Giá trị cuối cùng không bao giờ
 * bị bỏ sót, nên khi người dùng ngừng kéo thì kết quả luôn thuộc về đúng chỗ dừng.
 */
export function useThrottled(value, delay) {
  const [latest, setLatest] = useState(value);
  const changedAt = useRef(0);
  useEffect(() => {
    const wait = Math.max(0, changedAt.current + delay - Date.now());
    const timer = setTimeout(() => {
      changedAt.current = Date.now();
      setLatest(value);
    }, wait);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return latest;
}
