import { useEffect, useState } from "react";
import { GithubIcon } from "./icons";
import { Link, NavLink, useLocation } from "react-router";
import { AnimatePresence, motion } from "motion/react";
import { Compass, Menu, Moon, Presentation, Sun, X } from "lucide-react";
import { Logo } from "./Logo";
import { IconButton, Segmented, cx } from "./ui";
import { useI18n } from "../i18n/useI18n";
import { useSettings } from "../lib/settings";
import { site } from "../config/site";

export const ROUTES = [
  { path: "/", key: "overview" },
  { path: "/map", key: "map" },
  { path: "/compare", key: "compare" },
  { path: "/method", key: "method" },
  { path: "/about", key: "about" },
] as const;

export function LangSwitch({ className }: { className?: string }) {
  const { lang, setLang } = useSettings();
  const { d } = useI18n();
  return (
    <Segmented
      className={className}
      size="sm"
      label={d.nav.language}
      value={lang}
      onChange={setLang}
      options={[
        { value: "de", label: "DE", title: "Deutsch" },
        { value: "en", label: "EN", title: "English" },
      ]}
    />
  );
}

export function DetailSwitch({ className }: { className?: string }) {
  const { detail, setDetail } = useSettings();
  const { d } = useI18n();
  return (
    <span data-tour="detail" className={className}>
      <Segmented
        size="sm"
        label={d.nav.detail}
        value={detail}
        onChange={setDetail}
        options={[
          { value: "simple", label: d.nav.simple, title: d.common.simpleHint },
          { value: "scientific", label: d.nav.scientific, title: d.common.scientificHint },
        ]}
      />
    </span>
  );
}

export function ThemeButton() {
  const { theme, setTheme } = useSettings();
  const { d } = useI18n();
  return (
    <IconButton label={theme === "dark" ? d.nav.themeToLight : d.nav.themeToDark} onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={theme}
          initial={{ rotate: -90, opacity: 0, scale: 0.6 }}
          animate={{ rotate: 0, opacity: 1, scale: 1 }}
          exit={{ rotate: 90, opacity: 0, scale: 0.6 }}
          transition={{ duration: 0.25 }}
          className="inline-flex"
        >
          {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
        </motion.span>
      </AnimatePresence>
    </IconButton>
  );
}

export function Nav() {
  const { d } = useI18n();
  const { setPresenting, setTourOpen } = useSettings();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const loc = useLocation();

  useEffect(() => setOpen(false), [loc.pathname]);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
  }, [open]);

  return (
    <header
      className={cx(
        "fixed inset-x-0 top-0 z-[60] h-[var(--nav-h)] transition-[background,border-color,backdrop-filter] duration-500",
        scrolled || open ? "glass border-x-0 border-t-0" : "border-b border-transparent",
      )}
    >
      <div className="mx-auto flex h-full max-w-[1600px] items-center gap-4 px-5 sm:px-8">
        <Link to="/" className="shrink-0 rounded-lg" aria-label="WildFireForecast – Home">
          <Logo />
        </Link>

        <nav aria-label={d.nav.main} className="mx-auto hidden lg:block">
          <ul className="flex items-center gap-1">
            {ROUTES.map((r) => (
              <li key={r.path}>
                <NavLink
                  to={r.path}
                  end={r.path === "/"}
                  data-tour={r.key === "compare" ? "nav-compare" : r.key === "method" ? "nav-method" : undefined}
                  className={({ isActive }) =>
                    cx(
                      "relative block rounded-full px-3.5 py-2 text-[13.5px] font-medium transition-colors",
                      isActive ? "text-fg" : "text-muted hover:text-fg",
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <motion.span
                          layoutId="nav-pill"
                          className="absolute inset-0 -z-10 rounded-full bg-surface-2 ring-1 ring-line"
                          transition={{ type: "spring", stiffness: 420, damping: 38 }}
                        />
                      )}
                      {d.nav[r.key]}
                    </>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="ml-auto flex items-center gap-1.5 lg:ml-0">
          <DetailSwitch className="hidden xl:inline-flex" />
          <LangSwitch className="hidden sm:inline-flex" />
          <ThemeButton />
          <span className="hidden md:inline-flex">
            <IconButton label={d.nav.tour} onClick={() => setTourOpen(true)}>
              <Compass size={17} />
            </IconButton>
          </span>
          <span className="hidden md:inline-flex">
            <IconButton label={d.nav.present} onClick={() => setPresenting(true)}>
              <Presentation size={17} />
            </IconButton>
          </span>
          <a
            href={site.github}
            target="_blank"
            rel="noreferrer"
            aria-label={d.nav.github}
            title={d.nav.github}
            className="hidden h-9 w-9 items-center justify-center rounded-full text-fg-2 transition-colors hover:bg-surface-2 hover:text-fg md:inline-flex"
          >
            <GithubIcon size={17} />
          </a>
          <IconButton label={open ? d.nav.menuClose : d.nav.menu} className="lg:hidden" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
            {open ? <X size={19} /> : <Menu size={19} />}
          </IconButton>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-x-0 top-[var(--nav-h)] bottom-0 overflow-y-auto bg-bg/98 px-5 pb-10 pt-4 backdrop-blur-xl lg:hidden"
          >
            <nav aria-label={d.nav.main}>
              <ul className="flex flex-col">
                {ROUTES.map((r, i) => (
                  <motion.li key={r.path} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.04 * i }}>
                    <NavLink
                      to={r.path}
                      end={r.path === "/"}
                      className={({ isActive }) =>
                        cx("flex items-center justify-between border-b border-line py-4 text-2xl font-semibold tracking-tight", isActive ? "text-fg" : "text-muted")
                      }
                    >
                      {d.nav[r.key]}
                      <span className="eyebrow">0{i + 1}</span>
                    </NavLink>
                  </motion.li>
                ))}
              </ul>
            </nav>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <DetailSwitch />
              <LangSwitch />
            </div>
            <div className="mt-6 flex flex-wrap gap-2">
              <button type="button" onClick={() => { setOpen(false); setTourOpen(true); }} className="inline-flex h-10 items-center gap-2 rounded-full border border-line-2 px-4 text-sm">
                <Compass size={16} /> {d.nav.tour}
              </button>
              <button type="button" onClick={() => { setOpen(false); setPresenting(true); }} className="inline-flex h-10 items-center gap-2 rounded-full border border-line-2 px-4 text-sm">
                <Presentation size={16} /> {d.nav.present}
              </button>
              <a href={site.github} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-2 rounded-full border border-line-2 px-4 text-sm">
                <GithubIcon size={16} /> GitHub
              </a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
