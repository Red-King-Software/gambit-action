// Keeps the main thread busy for 400 ms, so Gambit grades it as very heavy on mobile (Lighthouse multiplies the time by 4).
const end = performance.now() + 400;
while (performance.now() < end) {
  // busy
}
