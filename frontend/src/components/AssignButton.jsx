import { Sparkles } from "lucide-react";
import { useRef, useState } from "react";

import { assignCustomer } from "../api/client.js";
import { createKeyKeeper } from "../lib/idempotency.js";

export function AssignButton({ customerId, children, onDone, onError }) {
  const keeper = useRef(null);
  keeper.current ??= createKeyKeeper();
  const [sending, setSending] = useState(false);

  async function assign() {
    setSending(true);
    onError(null);
    try {
      const result = await assignCustomer(customerId, keeper.current.keyFor(customerId));
      keeper.current.succeeded();
      onDone(result);
    } catch (error) {
      onError(error);
    } finally {
      setSending(false);
    }
  }

  return (
    <button type="button" disabled={sending} onClick={assign}>
      <Sparkles size={16} aria-hidden="true" />
      {sending ? "Đang gán…" : children}
    </button>
  );
}
