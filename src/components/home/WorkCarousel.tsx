'use client';
// 6. SELECTED WORK — an infinite row of devices on plain paper, the centred project's name set huge behind it.
// Scroll (while pinned), drag (with release inertia), horizontal wheel and ←/→ feed velocity; position lerps to
// target (friction 0.9) and snaps when idle. The centred card lifts with a shadow; side cards tilt, shrink and blur.
import { Fragment, useRef, useState } from 'react';
import Link from 'next/link';
import { gsap, useGSAP, ScrollTrigger, useVelocityCarousel, wrapDist, isMobile, isReduced, EASE, lowPower } from '@/lib/motion';
import { PROJECTS, projectLink, type Project } from '@/content/work';
import { getService } from '@/content/services';
import { Clip, useClips } from '@/components/ui/Clip';

const N = PROJECTS.length;

function ItemLink({ p, i, onFocus, setRef }: { p: Project; i: number; onFocus: () => void; setRef: (el: HTMLAnchorElement | null) => void }) {
  const l = projectLink(p);
  const props = {
    ref: setRef, className: `wc-item is-${p.device}`, style: { ['--i' as string]: i }, onFocus, draggable: false,
    'data-cursor': 'View', 'aria-label': `${p.name}: ${l.label}`,
  };
  const body = (
    <>
      <span className="wc-shadow" aria-hidden />
      <span className="wc-device">
        {p.device === 'laptop' && <span className="wc-bar" aria-hidden><i /><i /><i /></span>}
        <span className="wc-screen">
          <Clip kind={p.device === 'phone' ? 'tall' : 'lg'} slug={p.slug} sizes={p.device === 'phone' ? '(max-width: 767px) 45vw, 17vw' : '(max-width: 767px) 70vw, min(32vw, 540px)'} />
        </span>
      </span>
    </>
  );
  return l.external
    ? <a href={l.href} target="_blank" rel="noopener" {...props}>{body}</a>
    : <Link href={l.href} data-title={p.name} {...props}>{body}</Link>;
}

export function WorkCarousel() {
  const root = useRef<HTMLElement>(null);
  const items = useRef<HTMLAnchorElement[]>([]);
  const [centre, setCentre] = useState(0);
  const centreRef = useRef(0);

  const car = useVelocityCarousel(N, pos => {
    const m = isMobile();
    const spacing = m ? 62 : 26; // vw between items
    const blur = isReduced() || lowPower() ? 0 : m ? 1.5 : 3;
    items.current.forEach((el, i) => {
      if (!el) return;
      const d = wrapDist(i, pos, N);
      const a = Math.min(Math.abs(d), 1);
      gsap.set(el, {
        xPercent: -50, yPercent: -50,
        x: `${d * spacing}vw`,
        y: `${Math.min(d * d, 4) * (m ? 2 : 3) - (1 - a) * 2}vh`, // shallow arc; centre card lifts 2vh
        rotation: gsap.utils.clamp(-8, 8, d * 5),
        scale: 1 - a * 0.22,
        // Hidden items skip the blur and are not painted at all.
        filter: !blur || a < 0.02 || Math.abs(d) > 2.6 ? 'none' : `blur(${(a * blur).toFixed(2)}px)`,
        autoAlpha: Math.abs(d) > 2.6 ? 0 : 1,
        zIndex: 10 - Math.round(Math.abs(d)),
      });
      (el.firstElementChild as HTMLElement).style.opacity = String(1 - a); // lift shadow
      el.tabIndex = Math.abs(d) < 0.5 ? 0 : -1;
    });
    const c = ((Math.round(pos) % N) + N) % N;
    if (c !== centreRef.current) { centreRef.current = c; setCentre(c); }
  });

  // Only the centred project plays its recording; side cards keep their poster.
  useClips(root, v => v.closest('.wc-item') === items.current[centreRef.current]);

  // Info + giant name react to the new centre: the name's letters rise out of a mask.
  useGSAP(() => {
    if (isReduced()) return;
    gsap.fromTo('.wi-panel.is-on > *', { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.4, stagger: 0.04, ease: EASE.reveal });
    gsap.fromTo('.wn.is-on i', { yPercent: 110 }, { yPercent: 0, duration: 0.8, stagger: 0.018, ease: EASE.reveal });
  }, { scope: root, dependencies: [centre] });

  useGSAP(() => {
    const sec = root.current!;
    const stage = sec.querySelector<HTMLElement>('.wc-stage')!;
    // Scroll drives the carousel while the section is sticky inside .wc-pin (CSS, no GSAP pin-spacer, so no layout
    // shift); .wc-pin's extra height (220vh, phones 150vh) is the scroll distance for one loop.
    gsap.matchMedia(sec).add('(prefers-reduced-motion: no-preference)', () => {
      let last = 0;
      ScrollTrigger.create({
        trigger: sec.parentElement, start: 'top top', end: 'bottom bottom',
        onUpdate: s => { car.push((s.progress - last) * (N - 1)); last = s.progress; },
      });
    });
    // ←/→ while the section is on screen (and focus isn't in a form field).
    let inView = false;
    const io = new IntersectionObserver(([e]) => (inView = e.intersectionRatio > 0.5), { threshold: [0, 0.5, 1] });
    io.observe(sec);
    const onKey = (e: KeyboardEvent) => {
      if (!inView || e.altKey || e.metaKey || e.ctrlKey || (e.target as HTMLElement).closest('input, textarea, select, [contenteditable]')) return;
      if (e.key === 'ArrowRight') { car.push(1); e.preventDefault(); }
      if (e.key === 'ArrowLeft') { car.push(-1); e.preventDefault(); }
    };
    // Drag with release inertia (velocity of the last ~100 ms), and click suppression after a real drag.
    let down = false, startX = 0, lastX = 0, lastT = 0, vel = 0, moved = 0;
    const unit = () => innerWidth * (isMobile() ? 0.62 : 0.26);
    const onDown = (e: PointerEvent) => { down = true; startX = lastX = e.clientX; lastT = performance.now(); vel = 0; moved = 0; };
    const onMove = (e: PointerEvent) => {
      if (!down) return;
      const now = performance.now(), dx = e.clientX - lastX;
      vel = 0.8 * (dx / Math.max(1, now - lastT)) + 0.2 * vel; // px per ms, smoothed
      lastX = e.clientX; lastT = now; moved = Math.abs(e.clientX - startX);
      car.push(-dx / unit());
    };
    const onUp = () => {
      if (!down) return;
      down = false;
      if (performance.now() - lastT < 100) car.push(gsap.utils.clamp(-2.5, 2.5, (-vel * 260) / unit())); // fling
    };
    const onClick = (e: MouseEvent) => { if (moved > 6) { e.preventDefault(); e.stopPropagation(); } };
    const onWheel = (e: WheelEvent) => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { e.preventDefault(); car.push(e.deltaX / 600); } };
    addEventListener('keydown', onKey);
    stage.addEventListener('pointerdown', onDown);
    addEventListener('pointermove', onMove);
    addEventListener('pointerup', onUp);
    stage.addEventListener('click', onClick, true);
    stage.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      io.disconnect();
      removeEventListener('keydown', onKey);
      stage.removeEventListener('pointerdown', onDown);
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerup', onUp);
      stage.removeEventListener('click', onClick, true);
      stage.removeEventListener('wheel', onWheel);
    };
  }, { scope: root });

  return (
    <div className="wc-pin">
    <section ref={root} className="work" aria-labelledby="wc-title">
      <div className="wc-top">
        <h2 id="wc-title" className="wc-title">Selected work</h2>
        <p className="wc-hint">Drag, scroll or use the arrow keys</p>
      </div>
      {/* The centred project's name, huge, behind the devices. Letters are split so they can rise in one by one. */}
      <div className="wc-names" aria-hidden>
        {PROJECTS.map((p, i) => (
          <p key={p.slug} className={`wn${i === centre ? ' is-on' : ''}`}>
            {p.name.replace('Website for ', '').split(' ').map((w, k) => <Fragment key={k}>{k > 0 && ' '}<span>{[...w].map((ch, j) => <i key={j}>{ch}</i>)}</span></Fragment>)}
          </p>
        ))}
      </div>
      <div className="wc-stage" data-cursor="Drag">
        {PROJECTS.map((w, i) => (
          <ItemLink key={w.slug} p={w} i={i} onFocus={() => car.goTo(i)} setRef={el => { if (el) items.current[i] = el; }} />
        ))}
      </div>
      {/* Every project's info sits in one grid cell and only the centred one is visible, so the box keeps the size of
          the tallest entry and nothing moves when the centre changes (no layout shift). */}
      <div className="wc-info" aria-live="polite">
        {PROJECTS.map((p, i) => {
          const l = projectLink(p);
          return (
            <div key={p.slug} className={`wi-panel${i === centre ? ' is-on' : ''}`}>
              <p className="wi-name"><span className="sr-only">{p.name}</span>{p.recreated && <span className="tag-recreated">Recreated UI</span>}</p>
              <p className="wi-result">{p.oneLine}</p>
              {p.note && <p className="wi-note">{p.note}</p>}
              <ul className="wi-tags">{p.services.map(s => <li key={s}>{getService(s)!.name}</li>)}</ul>
              {l.external
                ? <a className="wi-link u strong" href={l.href} target="_blank" rel="noopener">{l.label} ↗</a>
                : <Link className="wi-link u strong" href={l.href} data-title={p.name}>{l.label} →</Link>}
            </div>
          );
        })}
      </div>
      <div className="wc-nav">
        <button onClick={() => car.push(-1)} aria-label="Previous project"><svg viewBox="0 0 24 24" aria-hidden><path d="M19 12H5m6-6-6 6 6 6" /></svg></button>
        <button onClick={() => car.push(1)} aria-label="Next project"><svg viewBox="0 0 24 24" aria-hidden><path d="M5 12h14m-6-6 6 6-6 6" /></svg></button>
      </div>
    </section>
    </div>
  );
}
