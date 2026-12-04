import { useEffect } from "react";
import { NavLink, useLocation, useNavigate } from "react-router";
import { motion } from "motion/react";
import { X } from "lucide-react";
import { ROUTES } from "./Nav";
import { LogoMark } from "./Logo";
import { cx } from "./ui";
import { useI18n } from "../i18n/useI18n";
import { useSettings } from "../lib/settings";

/** Reduced bottom navigation shown in presentation mode; ← → keys switch sections. */
export function PresentationDock() {
  const { presenting, setPresenting } = useSettings();
  const { d } = useI18n();
  const loc = useLocation();
  const nav = useNavigate();

  useEffect(() => {
    if (!presenting) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, select, textarea, [role='slider'], .maplibregl-canvas")) return;
      const i = ROUTES.findIndex((r) => r.path === loc.pathname);
      if (e.key === "ArrowRight" || e.key === "PageDown") {
        e.preventDefault();
        nav(ROUTES[Math.min(i + 1, ROUTES.length - 1)].path);
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        nav(ROUTES[Math.max(i - 1, 0)].path);
      } else if (e.key === "Escape") setPresenting(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [presenting, loc.pathname, nav, setPresenting]);

  useEffect(() => {
    if (presenting) window.scrollTo({ top: 0 });
  }, [loc.pathname, presenting]);

  if (!presenting) return null;
  return (
    <motion.nav
      aria-label={d.present.sections}
      initial={{ y: 40, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className="glass fixed bottom-5 left-1/2 z-[70] flex -translate-x-1/2 items-center gap-1 rounded-full p-1.5 shadow-2xl"
    >
      <span className="px-2">
        <LogoMark size={26} />
      </span>
      {ROUTES.map((r, i) => (
        <NavLink
          key={r.path}
          to={r.path}
          end={r.path === "/"}
          className={({ isActive }) =>
            cx("rounded-full px-4 py-2 text-[15px] font-medium transition-colors", isActive ? "bg-fire text-white" : "text-muted hover:text-fg")
          }
        >
          <span className="mr-1.5 font-mono text-[11px] opacity-60">{i + 1}</span>
          {d.nav[r.key]}
        </NavLink>
      ))}
      <button
        type="button"
        onClick={() => setPresenting(false)}
        aria-label={d.nav.presentExit}
        title={`${d.nav.presentExit} · ${d.present.hint}`}
        className="ml-1 inline-flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-surface-2 hover:text-fg"
      >
        <X size={17} />
      </button>
    </motion.nav>
  );
}
