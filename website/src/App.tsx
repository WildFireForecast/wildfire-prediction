import { lazy, Suspense, useEffect } from "react";
import { HashRouter, Route, Routes, useLocation } from "react-router";
import { AnimatePresence, motion } from "motion/react";
import { Nav } from "./components/Nav";
import { Footer } from "./components/Footer";
import { PresentationDock } from "./components/PresentationDock";
import { LinkButton, LoadingBlock } from "./components/ui";
import { Tour } from "./features/tour/Tour";
import { DataProvider } from "./lib/DataContext";
import { SettingsProvider, useSettings } from "./lib/settings";
import { useI18n } from "./i18n/useI18n";

const Overview = lazy(() => import("./pages/Overview"));
const RiskMapPage = lazy(() => import("./pages/RiskMapPage"));
const ComparePage = lazy(() => import("./pages/ComparePage"));
const MethodPage = lazy(() => import("./pages/MethodPage"));
const AboutPage = lazy(() => import("./pages/AboutPage"));

function NotFound() {
  const { d } = useI18n();
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center gap-4 px-6 text-center">
      <span className="font-mono text-sm text-fire-ink">404</span>
      <h1 className="text-3xl font-semibold tracking-tight">{d.common.notFoundTitle}</h1>
      <p className="text-muted">{d.common.notFoundBody}</p>
      <LinkButton to="/" variant="primary">
        {d.common.toOverview}
      </LinkButton>
    </div>
  );
}

function Shell() {
  const loc = useLocation();
  const { d } = useI18n();
  const { presenting } = useSettings();
  const isMap = loc.pathname === "/map";

  useEffect(() => {
    document.title = d.meta.title;
  }, [d]);
  useEffect(() => {
    if (!loc.search.includes("sample")) window.scrollTo({ top: 0 });
  }, [loc.pathname, loc.search]);

  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-full focus:bg-fire focus:px-4 focus:py-2 focus:text-white">
        {d.common.skipToContent}
      </a>
      {!presenting && <Nav />}
      <main id="main" className={presenting ? "" : "pt-[var(--nav-h)]"}>
        <DataProvider>
          <AnimatePresence mode="wait">
            <motion.div
              key={loc.pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            >
              <Suspense fallback={<LoadingBlock className="min-h-[70vh]" />}>
                <Routes location={loc}>
                  <Route path="/" element={<Overview />} />
                  <Route path="/map" element={<RiskMapPage />} />
                  <Route path="/compare" element={<ComparePage />} />
                  <Route path="/method" element={<MethodPage />} />
                  <Route path="/about" element={<AboutPage />} />
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </Suspense>
            </motion.div>
          </AnimatePresence>
        </DataProvider>
      </main>
      {!isMap && !presenting && <Footer />}
      <PresentationDock />
      <Tour />
    </>
  );
}

export default function App() {
  return (
    <HashRouter>
      <SettingsProvider>
        <Shell />
      </SettingsProvider>
    </HashRouter>
  );
}
