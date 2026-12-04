import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { Button } from "../../components/ui";
import { useI18n } from "../../i18n/useI18n";
import { useSettings } from "../../lib/settings";

const STEPS: { route: string; target?: string }[] = [
  { route: "/" },
  { route: "/map", target: '[data-tour="map"]' },
  { route: "/map", target: '[data-tour="model-select"]' },
  { route: "/compare", target: '[data-tour="compare-highlights"]' },
  { route: "/compare", target: '[data-tour="detail"]' },
];

type Rect = { x: number; y: number; w: number; h: number } | null;

export function Tour() {
  const { tourOpen, setTourOpen } = useSettings();
  const { d, f } = useI18n();
  const [step, setStep] = useState(0);
  const [rect, setRect] = useState<Rect>(null);
  const nav = useNavigate();
  const loc = useLocation();
  const cardRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => {
    setTourOpen(false);
    try {
      localStorage.setItem("wff.tourSeen", "1");
    } catch {
      /* ignore */
    }
  }, [setTourOpen]);

  useEffect(() => {
    if (tourOpen) setStep(0);
  }, [tourOpen]);

  // Navigate to the step's route.
  useEffect(() => {
    if (!tourOpen) return;
    const s = STEPS[step];
    if (loc.pathname !== s.route) nav(s.route);
  }, [tourOpen, step, loc.pathname, nav]);

  // Track target rectangle.
  useLayoutEffect(() => {
    if (!tourOpen) return;
    const s = STEPS[step];
    let raf = 0;
    let tries = 0;
    const measure = () => {
      const el = s.target ? (Array.from(document.querySelectorAll(s.target)) as HTMLElement[]).find((e) => e.offsetParent !== null) : null;
      if (el) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) {
          if (tries === 0 && (r.top < 0 || r.bottom > window.innerHeight)) el.scrollIntoView({ block: "center", behavior: "smooth" });
          setRect({ x: r.left, y: r.top, w: r.width, h: r.height });
        } else setRect(null);
      } else setRect(null);
      tries++;
      raf = requestAnimationFrame(measure);
    };
    const t = setTimeout(measure, 250);
    return () => {
      clearTimeout(t);
      cancelAnimationFrame(raf);
    };
  }, [tourOpen, step, loc.pathname]);

  useEffect(() => {
    if (!tourOpen) return;
    cardRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") setStep((s) => Math.min(s + 1, STEPS.length - 1));
      if (e.key === "ArrowLeft") setStep((s) => Math.max(s - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tourOpen, close, step]);

  const content = d.tour.steps[step];
  const pad = 8;
  const vw = typeof window !== "undefined" ? window.innerWidth : 1200;
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;
  const cardW = Math.min(360, vw - 32);
  let cardStyle: React.CSSProperties = { left: (vw - cardW) / 2, top: vh / 2 - 110, width: cardW };
  if (rect) {
    const below = rect.y + rect.h + pad + 16;
    const fitsBelow = below + 220 < vh;
    const large = rect.h > vh * 0.5;
    const top = large ? Math.min(vh - 260, Math.max(90, rect.y + 24)) : fitsBelow ? below : Math.max(80, rect.y - pad - 236);
    const left = large ? Math.max(16, Math.min(vw - cardW - 16, rect.x + 24)) : Math.max(16, Math.min(vw - cardW - 16, rect.x + rect.w / 2 - cardW / 2));
    cardStyle = { left, top, width: cardW };
  }

  return (
    <AnimatePresence>
      {tourOpen && (
        <motion.div className="fixed inset-0 z-[100]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          {/* Spotlight */}
          <motion.div
            aria-hidden="true"
            className="pointer-events-auto fixed rounded-2xl"
            onClick={close}
            animate={
              rect
                ? { left: rect.x - pad, top: rect.y - pad, width: rect.w + pad * 2, height: rect.h + pad * 2 }
                : { left: vw / 2, top: vh / 2, width: 0, height: 0 }
            }
            transition={{ type: "spring", stiffness: 260, damping: 32 }}
            style={{ boxShadow: "0 0 0 9999px rgba(3,4,7,0.72), 0 0 0 2px var(--fire)" }}
          />
          <motion.div
            ref={cardRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="tour-title"
            tabIndex={-1}
            key={step}
            initial={{ opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="fixed rounded-2xl border border-line-2 bg-surface p-5 shadow-2xl outline-none"
            style={cardStyle}
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="eyebrow">{f(d.tour.step, { n: step + 1, total: STEPS.length })}</span>
              <button type="button" onClick={close} aria-label={d.common.close} className="rounded-full p-1 text-muted hover:text-fg">
                <X size={16} />
              </button>
            </div>
            <h2 id="tour-title" className="text-lg font-semibold tracking-tight">
              {content.title}
            </h2>
            <p className="mt-2 text-[14px] leading-relaxed text-muted">{content.body}</p>
            <div className="mt-4 flex gap-1.5" aria-hidden="true">
              {STEPS.map((_, i) => (
                <span key={i} className={`h-1 flex-1 rounded-full ${i <= step ? "bg-fire" : "bg-line-2"}`} />
              ))}
            </div>
            <div className="mt-5 flex items-center justify-between gap-2">
              <Button variant="ghost" size="sm" onClick={close}>
                {d.common.skip}
              </Button>
              <div className="flex gap-2">
                {step > 0 && (
                  <Button size="sm" onClick={() => setStep(step - 1)}>
                    {d.common.back}
                  </Button>
                )}
                <Button variant="primary" size="sm" onClick={() => (step === STEPS.length - 1 ? close() : setStep(step + 1))}>
                  {step === STEPS.length - 1 ? d.common.finish : d.common.next}
                </Button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
