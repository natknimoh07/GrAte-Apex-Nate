// Asks once and keeps the answer for a while, because the free limits are shared with learners.
/** `load()` at most once per `ms`. When it fails, the last good answer marked `stale`. */
export function keep(ms, load) {
  let kept = null;
  let loading = null;
  const ask = async (now = Date.now()) => {
    if (kept && now - kept.at < ms) return kept.value;
    loading ??= Promise.resolve().then(() => load(now)).finally(() => { loading = null; });
    try {
      kept = { at: now, value: await loading };
      return kept.value;
    } catch (error) {
      if (kept) return { ...kept.value, stale: true };
      throw error;
    }
  };
  ask.forget = () => { kept = null; };
  return ask;
}

/** The same, with one answer per key (a feature's page). */
export function keepEach(ms, load) {
  const all = new Map();
  return (key) => {
    if (!all.has(key)) all.set(key, keep(ms, (now) => load(key, now)));
    return all.get(key)();
  };
}
