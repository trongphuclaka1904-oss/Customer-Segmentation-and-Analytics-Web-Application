import { useLayoutEffect, useRef, useState } from "react";

/** Kích thước thật của một phần tử, tính bằng pixel. Cập nhật khi cửa sổ đổi cỡ. */
export function useSize() {
  const ref = useRef(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ width, height });
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return [ref, size];
}
