/** Seen always wins. Delivery is a stored receipt, independent of current presence. */
export function deliveryState(seen: boolean, delivered: boolean, pending?: string) {
  if (pending) return pending === "failed" ? "failed" : "sending";
  return seen ? "seen" : delivered ? "delivered" : "sent";
}
