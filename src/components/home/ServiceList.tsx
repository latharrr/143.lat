'use client';
// 5. SERVICE INDEX — every service as a row, grouped (Build, Automate, AI, Grow): name, one line, arrow.
// Rows rise in as the list arrives and their rules draw across. Desktop hover: the row floods with ink from the bottom
// and a preview card (the service's real projects, cycled) follows the cursor, leaning with its speed.
// Phones (no hover): tapping a row that has projects opens its preview inline below it; tapping again closes it.
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { gsap, useGSAP, isReduced, isTouch, fadeIn, EASE } from '@/lib/motion';
import { GROUPS, SERVICES, LIST_PREVIEW, serviceHref } from '@/content/services';
import { getProject } from '@/content/work';
import { Clip, useClips } from '@/components/ui/Clip';

// Preview per service: the projects that demonstrate it (cycled while hovered). No project = no preview.
const SHOTS = [...new Set(Object.values(LIST_PREVIEW).flat())].map(getProject);
const Arrow = () => (
  <svg className="sl-arrow" viewBox="0 0 24 24" aria-hidden><path d="M7 17 17 7M9 7h8v8" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
);

export function ServiceList() {
  const root = useRef<HTMLElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const [phone, setPhone] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    const mq = matchMedia('(max-width: 767px)');
    const on = () => { setPhone(mq.matches); if (!mq.matches) setOpen(null); };
    on(); mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  // Previews loop their project's screen recording; a clip plays only while its preview is shown (hidden ones are
  // display:none, closed accordions have no height). Re-scan when the phone accordions render.
  useClips(root, undefined, phone);

  useGSAP(() => {
    const el = root.current!;
    const rows = gsap.utils.toArray<HTMLElement>('.sl-row', el);
    if (isReduced()) return void fadeIn(rows, el);
    rows.forEach(r => {
      gsap.timeline({ scrollTrigger: { trigger: r, start: 'top 92%', once: true } })
        .from(r, { '--rule': 0, duration: 1.2, ease: 'expo.inOut' }, 0)
        .from(r.querySelectorAll('.sl-g, .sl-name, .sl-short, .sl-arrow'), { yPercent: 60, opacity: 0, duration: 0.9, stagger: 0.05, ease: EASE.reveal }, 0.15);
    });

    if (isTouch()) return;
    const c = card.current!;
    const xTo = gsap.quickTo(c, 'x', { duration: 0.6, ease: 'power3.out' });
    const yTo = gsap.quickTo(c, 'y', { duration: 0.6, ease: 'power3.out' });
    const rTo = gsap.quickTo(c, 'rotation', { duration: 0.6, ease: 'power3.out' });
    let lastX = 0, settle = 0, cycle = 0, shown = false;
    const move = (e: PointerEvent) => {
      if (!shown) gsap.set(c, { x: e.clientX, y: e.clientY }); else { xTo(e.clientX); yTo(e.clientY); }
      rTo(gsap.utils.clamp(-12, 12, (e.clientX - lastX) * 0.5)); // lean with horizontal speed, settle when still
      lastX = e.clientX;
      clearTimeout(settle); settle = window.setTimeout(() => rTo(0), 90);
    };
    const show = (slug: string) => {
      c.querySelectorAll<HTMLElement>('[data-shot]').forEach(s => (s.hidden = s.dataset.shot !== slug));
      c.querySelector('figcaption')!.textContent = getProject(slug).name;
    };
    // Hide, then drop the image, so a previous preview can never linger on a row without one.
    const clear = () => c.querySelectorAll<HTMLElement>('[data-shot]').forEach(s => (s.hidden = true));
    const leave = () => { shown = false; clearInterval(cycle); gsap.to(c, { scale: 0.5, opacity: 0, duration: 0.3, ease: 'power3.out', overwrite: 'auto', onComplete: clear }); };
    const enter = (e: PointerEvent) => {
      const list = LIST_PREVIEW[(e.currentTarget as HTMLElement).dataset.slug!] ?? [];
      clearInterval(cycle);
      if (!list.length) return leave();
      move(e);
      shown = true;
      let k = 0;
      show(list[0]);
      if (list.length > 1) cycle = window.setInterval(() => show(list[(k = (k + 1) % list.length)]), 1400);
      gsap.to(c, { scale: 1, opacity: 1, duration: 0.5, ease: 'expo.out', overwrite: 'auto' });
    };
    const links = gsap.utils.toArray<HTMLElement>('.sl-item', el);
    const list = el.querySelector<HTMLElement>('.sl-list')!;
    list.addEventListener('pointermove', move);
    list.addEventListener('pointerleave', leave);
    links.forEach(w => w.addEventListener('pointerenter', enter));
    return () => {
      clearInterval(cycle); clearTimeout(settle);
      list.removeEventListener('pointermove', move);
      list.removeEventListener('pointerleave', leave);
      links.forEach(w => w.removeEventListener('pointerenter', enter));
    };
  }, { scope: root });

  return (
    <section ref={root} className="slist light" aria-labelledby="sl-title">
      <div className="sl-head">
        <h2 id="sl-title">Everything I build</h2>
        <p>Each service has its own page: what you get and how it works.</p>
      </div>
      <ul className="sl-list">
        {GROUPS.flatMap(g => SERVICES.filter(s => s.group === g.name).map((s, i) => {
          const projects = (LIST_PREVIEW[s.slug] ?? []).map(getProject);
          const acc = phone && projects.length > 0; // phones: the row toggles an inline preview instead of navigating
          const isOpen = acc && open === s.slug;
          return (
            <li key={s.slug} className="sl-row">
              <Link className="sl-item" href={serviceHref(s)} data-slug={s.slug} data-title={s.name}
                aria-expanded={acc ? isOpen : undefined} aria-controls={acc ? `sl-acc-${s.slug}` : undefined}
                onClick={acc ? e => { e.preventDefault(); setOpen(isOpen ? null : s.slug); } : undefined}>
                <span className="sl-g">{i === 0 ? g.name : ''}</span>
                <span className="sl-name">{s.name}</span>
                <span className="sl-short">{s.short}</span>
                <Arrow />
              </Link>
              {acc && (
                <div id={`sl-acc-${s.slug}`} className="sl-acc" data-open={isOpen || undefined} inert={!isOpen}>
                  <div>
                    <div className="sl-acc-shots">
                      {projects.slice(0, 2).map(p => (
                        <figure key={p.slug} className={p.device === 'phone' ? 'is-phone' : undefined}>
                          <span><Clip kind={p.device === 'phone' ? 'port' : 'land'} slug={p.slug} sizes="(max-width: 767px) 62vw, 260px" /></span>
                          <figcaption>{p.name}</figcaption>
                        </figure>
                      ))}
                    </div>
                    <Link href={serviceHref(s)} className="sl-acc-link u strong">More about {s.name} →</Link>
                  </div>
                </div>
              )}
            </li>
          );
        }))}
      </ul>
      <div ref={card} className="sl-card" aria-hidden>
        {SHOTS.map(p => (
          <div key={p.slug} data-shot={p.slug} className={p.device === 'phone' ? 'is-phone' : undefined} hidden>
            <Clip kind={p.device === 'phone' ? 'port' : 'land'} slug={p.slug} sizes="(max-width: 767px) 62vw, 320px" />
          </div>
        ))}
        <figcaption />
      </div>
    </section>
  );
}
