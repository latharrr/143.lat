'use client';
// 3. SERVICES — one stage, four tabs (Build, Automate, AI, Grow). No pin: the section is one screen tall.
// While it's on screen the tabs advance on their own: the active word fills with ink like a progress bar. Hovering the
// stage pauses it; picking a tab yourself stops autoplay for good (WCAG 2.2.2).
// A new scene wipes up over the old one (clip-path) and its screens rise in. Screens tilt toward the mouse and drift
// with scroll at their own depth. Reduced motion: no autoplay, instant switch.
import { useRef, useState } from 'react';
import Link from 'next/link';
import { gsap, useGSAP, ScrollTrigger, isReduced, lowPower, MQ, EASE } from '@/lib/motion';
import { GROUPS, SERVICES, serviceHref, type Group } from '@/content/services';
import { getProject } from '@/content/work';
import { Magnetic } from '@/components/ui/Magnetic';
import { Browser, Phone } from './Mockups';
import { Clip, useClips } from '@/components/ui/Clip';

// Screens per scene: [project slug, frame, depth, position class, optional screenshot override].
type Mock = [string, 'browser' | 'phone', number, string, string?];
const MOCKS: Record<Group, Mock[]> = {
  Build: [['sola', 'browser', 0.8, 'm1'], ['spraykart', 'browser', 1.0, 'm4'], ['second-crack', 'browser', 1.3, 'm3'], ['tulips-oven', 'phone', 1.6, 'm2']], // m4 is desktop-only
  Automate: [['linkedin-autopilot', 'browser', 0.7, 'm1'], ['proofmart', 'browser', 1.3, 'm3'], ['saathi', 'phone', 1.6, 'm2']],
  AI: [['rumour-mill', 'browser', 0.7, 'm1', '/work/rumour-mill/ask.webp'], ['linkedin-autopilot', 'browser', 1.5, 'm3']],
  Grow: [['yourprofessionals', 'browser', 0.7, 'm1'], ['tulips-oven', 'phone', 1.6, 'm2']],
};
// Scenes whose screens loop their project clip (public/cards land- / tall-). Only the visible scene plays.
const PLAY: Group[] = ['Build', 'Automate'];
const STEP = 7; // seconds per tab while autoplaying
const host = (u?: string) => (u ? u.replace(/^https?:\/\/(www\.)?/, '') : 'internal tool');

function Screen({ m, play }: { m: Mock; play: boolean }) {
  const [slug, frame, depth, cls, img] = m;
  const p = getProject(slug);
  const tag = p.recreated ? <span className="mk-tag">Recreated UI</span> : null;
  return (
    <div className={`sc-mock ${cls}`} data-depth={depth}>
      {frame === 'phone'
        ? (play ? <Phone><Clip kind="tall" slug={slug} sizes="(max-width: 767px) 19vw, 6.5vw" /></Phone> : <Phone src={p.mobile!} />)
        : <Browser src={img ?? p.desktop} url={img ? `${host(p.live)}/ask` : host(p.live)}>{play && !img ? <Clip kind="land" slug={slug} sizes="(max-width: 767px) 52vw, 22vw" /> : undefined}</Browser>}
      <span className="sc-mock-cap">{p.name.replace('Website for ', '')}{img ? ' · AI module' : ''}{tag}</span>
    </div>
  );
}

export function ServicesShowcase() {
  const root = useRef<HTMLDivElement>(null);
  const [cur, setCur] = useState(0);
  const curRef = useRef(0);
  const prev = useRef(0);
  const auto = useRef<gsap.core.Tween | null>(null);
  const manual = useRef(false);
  const n = GROUPS.length;
  const sync = useClips(root, v => v.closest('.sc-scene') === root.current!.querySelectorAll('.sc-scene')[curRef.current]);
  const go = (k: number, user = false) => { if (user) manual.current = true; curRef.current = ((k % n) + n) % n; setCur(curRef.current); };

  // Scene change: wipe the new scene up over the old one, then fill the new tab's word (--p 0 → 1).
  useGSAP(() => {
    const el = root.current!;
    const scenes = gsap.utils.toArray<HTMLElement>('.sc-scene', el);
    const tabs = gsap.utils.toArray<HTMLElement>('.sc-tab', el);
    const from = prev.current;
    prev.current = cur;
    sync.current();
    gsap.set(tabs, { '--p': 0 });
    scenes.forEach((s, k) => gsap.set(s, { zIndex: k === cur ? 2 : k === from ? 1 : 0 }));
    if (from !== cur && !isReduced()) {
      const s = scenes[cur];
      gsap.timeline({ onComplete: () => gsap.set(scenes[from], { zIndex: 0 }) })
        .fromTo(s, { clipPath: 'inset(100% 0% 0% 0% round 16px)' }, { clipPath: 'inset(0% 0% 0% 0% round 16px)', duration: 0.9, ease: 'expo.inOut' })
        .fromTo(s.querySelectorAll('.sc-mock > .mk'), { y: 90, rotation: 2 }, { y: 0, rotation: 0, duration: 1.1, stagger: 0.07, ease: EASE.reveal }, 0.25)
        .fromTo(s.querySelectorAll('.sc-copy > *, .sc-copy li'), { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8, stagger: 0.05, ease: EASE.reveal }, 0.35);
    }
    auto.current?.kill();
    if (isReduced() || manual.current) { gsap.set(tabs[cur], { '--p': 1 }); return; }
    auto.current = gsap.to(tabs[cur], { '--p': 1, duration: STEP, ease: 'none', paused: !el.dataset.live || el.matches(':hover'), onComplete: () => go(cur + 1) });
  }, { scope: root, dependencies: [cur] });

  useGSAP(() => {
    const el = root.current!;
    // Autoplay only while the stage is on screen and not hovered.
    const run = (on: boolean) => { if (on) el.dataset.live = '1'; else delete el.dataset.live; if (auto.current) auto.current.paused(!on || el.matches(':hover')); };
    ScrollTrigger.create({ trigger: el, start: 'top 70%', end: 'bottom 30%', onToggle: t => run(t.isActive) });
    const pause = () => auto.current?.pause();
    const resume = () => { if (el.dataset.live) auto.current?.resume(); };
    const frame = el.querySelector<HTMLElement>('.sc-box')!;
    frame.addEventListener('pointerenter', pause);
    frame.addEventListener('pointerleave', resume);

    gsap.matchMedia(el).add(MQ.full, () => {
      if (lowPower()) return;
      // Depth drift with scroll, deeper screens further.
      gsap.utils.toArray<HTMLElement>('.sc-mock', el).forEach(m => {
        const d = Number(m.dataset.depth);
        gsap.fromTo(m, { y: 40 * d }, { y: -40 * d, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } });
      });
      if (!matchMedia('(hover: hover)').matches) return;
      // Mouse: screens tilt toward the pointer, deeper screens shift further.
      const groups = gsap.utils.toArray<HTMLElement>('.sc-mocks', el).map(g => ({
        rx: gsap.quickTo(g, 'rotationX', { duration: 0.8, ease: 'power3.out' }),
        ry: gsap.quickTo(g, 'rotationY', { duration: 0.8, ease: 'power3.out' }),
      }));
      const shifts = gsap.utils.toArray<HTMLElement>('.sc-mock', el).map(m => ({ d: Number(m.dataset.depth), x: gsap.quickTo(m, 'x', { duration: 0.9, ease: 'power3.out' }) }));
      const move = (e: PointerEvent) => {
        const nx = e.clientX / innerWidth - 0.5, ny = e.clientY / innerHeight - 0.5;
        groups.forEach(g => { g.ry(nx * 10); g.rx(-ny * 7); });
        shifts.forEach(s => s.x(nx * 14 * s.d));
      };
      el.addEventListener('pointermove', move);
      return () => el.removeEventListener('pointermove', move);
    });
    return () => { frame.removeEventListener('pointerenter', pause); frame.removeEventListener('pointerleave', resume); };
  }, { scope: root });

  // Tabs: ←/→ move between them (WAI-ARIA tabs pattern).
  const onKey = (e: React.KeyboardEvent) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const k = ((cur + d) % n + n) % n;
    go(k, true);
    root.current!.querySelectorAll<HTMLElement>('.sc-tab')[k].focus();
  };

  return (
    <section className="showcase" aria-labelledby="sc-title">
      <div ref={root} className="sc-stage">
        <div className="sc-labels">
          <h2 id="sc-title">From idea to launch. In weeks.</h2>
          <p>13 services. One developer.</p>
        </div>
        <div className="sc-tabs" role="tablist" aria-label="Services" onKeyDown={onKey}>
          {GROUPS.map((g, i) => (
            <button key={g.name} id={`sc-tab-${i}`} className="sc-tab" role="tab" aria-selected={i === cur} aria-controls={`sc-panel-${i}`}
              tabIndex={i === cur ? 0 : -1} onClick={() => go(i, true)}>
              {g.name}<b aria-hidden>{g.name}</b><i aria-hidden />
            </button>
          ))}
        </div>
        <div className="sc-box">
          {GROUPS.map((g, i) => {
            const list = SERVICES.filter(s => s.group === g.name);
            return (
              <div key={g.name} id={`sc-panel-${i}`} role="tabpanel" aria-labelledby={`sc-tab-${i}`} inert={i !== cur}
                className={`sc-scene sc-scene-${g.name.toLowerCase()}${i === cur ? ' is-on' : ''}`}>
                <div className="sc-copy">
                  <p className="sc-line">{g.line}</p>
                  <ul>{list.map(s => <li key={s.slug}><Link href={serviceHref(s)} className="u" data-title={s.name}>{s.name}</Link></li>)}</ul>
                </div>
                <div className="sc-mocks" aria-hidden>{MOCKS[g.name].map(m => <Screen key={m[0] + m[3]} m={m} play={PLAY.includes(g.name)} />)}</div>
              </div>
            );
          })}
        </div>
        <div className="sc-coda">
          <p>One person from first call to launch. You talk to the person who builds it.</p>
          <Magnetic><Link href="/work" className="btn btn-lav" data-title="Work">View work</Link></Magnetic>
        </div>
      </div>
    </section>
  );
}
