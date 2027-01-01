// The tiny buzz GrAte Apex gives on a tap, on phones that can.
export function tapFeedback() {
  try { navigator.vibrate?.(8); } catch { /* not allowed here */ }
}
