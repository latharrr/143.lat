// Scroll test: steady wheel scroll through a whole page under CPU throttle; reports frame times, long tasks and
// the most videos decoding at once. Usage: node tools/perf-scroll.mjs [url=http://localhost:3144/] [w=390] [h=844] [cpu=4] [runs=2]
// NOGPU=1: software rendering and video decode, like a GPU-less device or CI box (this Mac is too fast otherwise). The site
// detects software WebGL and takes its low-power path, so this measures that path.
// LOWPOWER=1: report 4 CPU cores, so the site takes its low-power path (posters, no 3D, fades instead of parallax).
import { chromium } from 'playwright-core';
const [url = 'http://localhost:3144/', W = '390', H = '844', CPU = '4', RUNS = '2'] = process.argv.slice(2);
const mobile = +W < 768;
const b = await chromium.launch({ channel: 'chrome', headless: true, args: process.env.NOGPU ? ['--disable-gpu'] : [] });
const res = [];
for (let r = 0; r < +RUNS; r++) {
  const ctx = await b.newContext({ viewport: { width: +W, height: +H }, ...(mobile ? { isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : {}) });
  if (process.env.LOWPOWER) await ctx.addInitScript(() => Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 4 }));
  const p = await ctx.newPage();
  await (await ctx.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: +CPU });
  await p.goto(url, { waitUntil: 'load', timeout: 120000 });
  await p.waitForTimeout(4000); // intro + idle-mounted work settles
  await p.evaluate(() => {
    const s = (window.__perf = { f: [], lt: [], maxPlay: 0 });
    new PerformanceObserver(l => l.getEntries().forEach(e => s.lt.push(e.duration))).observe({ type: 'longtask' });
    let last = performance.now();
    const tick = now => {
      s.f.push(now - last); last = now;
      s.maxPlay = Math.max(s.maxPlay, [...document.querySelectorAll('video')].filter(v => !v.paused && v.readyState > 1).length);
      if (!s.stop) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  const total = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  for (let y = 0; y < total; y += 120) { await p.mouse.wheel(0, 120); await p.waitForTimeout(50); }
  await p.waitForTimeout(500);
  const m = await p.evaluate(() => {
    const s = window.__perf; s.stop = true;
    const f = s.f.slice(2), n = f.length, sum = f.reduce((a, c) => a + c, 0);
    return { avgMs: +(sum / n).toFixed(1), slowPct: +((f.filter(x => x > 33.4).length / n) * 100).toFixed(1), longTasks: s.lt.length,
      longTaskMs: Math.round(s.lt.reduce((a, c) => a + c, 0)), maxLongTask: Math.round(Math.max(0, ...s.lt)), maxVideosPlaying: s.maxPlay,
      videosInDom: document.querySelectorAll('video').length, pageHeight: document.documentElement.scrollHeight };
  });
  res.push(m); console.log(`run ${r + 1}`, JSON.stringify(m));
  await ctx.close();
}
await b.close();
