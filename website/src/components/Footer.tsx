import { Link } from "react-router";
import { GithubIcon } from "./icons";
import { Logo } from "./Logo";
import { ROUTES } from "./Nav";
import { Container } from "./ui";
import { useI18n } from "../i18n/useI18n";
import { useSettings } from "../lib/settings";
import { site } from "../config/site";

export function Footer() {
  const { d } = useI18n();
  const { setTourOpen } = useSettings();
  return (
    <footer className="relative mt-24 border-t border-line bg-bg-2">
      <Container className="grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="max-w-sm">
          <Logo />
          <p className="mt-4 text-sm leading-relaxed text-muted">{d.footer.tagline}</p>
          <p className="mt-3 text-[15px] font-medium text-fg-2">{d.common.claim}</p>
        </div>
        <nav aria-label={d.nav.main}>
          <ul className="space-y-2.5 text-sm">
            {ROUTES.map((r) => (
              <li key={r.path}>
                <Link to={r.path} className="text-muted transition-colors hover:text-fg">
                  {d.nav[r.key]}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="space-y-3 text-sm">
          <a href={site.github} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-muted hover:text-fg">
            <GithubIcon size={15} /> GitHub
          </a>
          <div>
            <button type="button" onClick={() => setTourOpen(true)} className="text-muted underline-offset-4 hover:text-fg hover:underline">
              {d.footer.restartTour}
            </button>
          </div>
          <p className="text-muted">{d.footer.data}</p>
        </div>
      </Container>
      <Container className="flex flex-col gap-3 border-t border-line py-6 text-[12px] leading-relaxed text-faint md:flex-row md:justify-between">
        <p className="max-w-3xl">{d.footer.disclaimer}</p>
        <p className="shrink-0">{d.footer.built}</p>
      </Container>
    </footer>
  );
}
