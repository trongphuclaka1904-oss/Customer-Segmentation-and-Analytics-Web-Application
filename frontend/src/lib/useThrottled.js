import { useEffect, useRef, useState } from "react";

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
