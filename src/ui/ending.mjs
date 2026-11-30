// Shared ending cue times; desktop CSS and XR canvas fades use these durations.
export const FINALE_TIMING = Object.freeze({
  delay: 900,
  interval: 2600,
  fade: 1600,
  titleFade: 2000,
});

export function finaleIds(extra) {
  return [
    ...(extra ? ['stat-0a', 'stat-0b'] : []),
    'stat-1', 'stat-2', 'stat-3', 'stat-src', 'stat-fin',
  ];
}

const bezier = (u, a, b) =>
  3 * (1 - u) * (1 - u) * u * a + 3 * (1 - u) * u * u * b + u * u * u;

// Match CSS ease (cubic-bezier(.25,.1,.25,1)) on the XR clock. The desktop
// surface's CSS transitions may not tick during an immersive session.
export function finaleAlpha(timeline, id, now) {
  if (!timeline) return 0;
  const index = timeline.ids.indexOf(id);
  if (index < 0) return 0;
  const duration = id === 'stat-fin' ? FINALE_TIMING.titleFade : FINALE_TIMING.fade;
  const elapsed = now - timeline.start - FINALE_TIMING.delay - index * FINALE_TIMING.interval;
  const t = Math.max(0, Math.min(1, elapsed / duration));
  if (t === 0 || t === 1) return t;

  let low = 0, high = 1;
  for (let step = 0; step < 16; step++) {
    const mid = (low + high) / 2;
    if (bezier(mid, .25, .25) < t) low = mid;
    else high = mid;
  }
  return bezier((low + high) / 2, .1, 1);
}
