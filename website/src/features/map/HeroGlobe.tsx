import { useEffect, useRef, useState } from "react";
import { Map as MLMap } from "./maplibre";
import { SCORE_STOPS } from "../../lib/colors";
import type { ModelId, Samples } from "../../lib/data";
import { useReducedMotion } from "../../lib/settings";
import { styleFor, type Theme } from "./mapCore";

/**
 * Geographically correct globe (MapLibre globe projection) that rotates
 * and then flies to Italy. Points are the real 775 test samples, coloured
 * by the score of one model – no decorative fake data.
 */
export function HeroGlobe({ samples, model, theme }: { samples: Samples; model: ModelId; theme: Theme }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!ref.current) return;
    const italy: [number, number] = [12.6, 41.6];
    const map = new MLMap({
      container: ref.current,
      style: styleFor("auto", theme),
      center: reduced ? italy : [-25, 22],
      zoom: reduced ? 3.9 : 1.25,
      interactive: false,
      attributionControl: { compact: true },
      fadeDuration: 0,
    });
    let alive = true;
    let raf = 0;
    map.on("style.load", () => {
      map.setProjection({ type: "globe" });
      const dark = theme === "dark";
      // Decorative hero: hide basemap place labels so they do not compete with the headline.
      for (const l of map.getStyle().layers ?? []) {
        if (l.type === "symbol") map.setLayoutProperty(l.id, "visibility", "none");
      }
      try {
        map.setSky({
          "sky-color": dark ? "#06070a" : "#f6f5f1",
          "horizon-color": dark ? "#2a1408" : "#ffd8bf",
          "fog-color": dark ? "#06070a" : "#f6f5f1",
          "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, 1, 5, 0.6, 7, 0],
        } as never);
      } catch {
        /* sky not supported – ignore */
      }
      map.addSource("pts", {
        type: "geojson",
        data: {
          type: "FeatureCollection",
          features: samples.ids.map((_, i) => ({
            type: "Feature",
            geometry: { type: "Point", coordinates: [samples.lon[i], samples.lat[i]] },
            properties: { s: samples.scores[model][i] },
          })),
        },
      });
      const color = ["interpolate", ["linear"], ["get", "s"], ...SCORE_STOPS.flat()];
      map.addLayer({
        id: "glow",
        type: "circle",
        source: "pts",
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 2, 4, 9, 6, 16],
          "circle-color": color,
          "circle-blur": 1,
          "circle-opacity": ["interpolate", ["linear"], ["get", "s"], 0, 0.15, 1, 0.55],
        },
      } as never);
      map.addLayer({
        id: "core",
        type: "circle",
        source: "pts",
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 0.8, 4, 2.6, 6, 4],
          "circle-color": color,
          "circle-stroke-color": dark ? "#06070a" : "#ffffff",
          "circle-stroke-width": 0.4,
        },
      } as never);
    });
    map.once("idle", () => {
      if (!alive) return;
      setReady(true);
      if (reduced) return;
      // short spin, then fly to Italy
      let lng = -25;
      const t0 = performance.now();
      const spin = (t: number) => {
        if (!alive) return;
        const dt = t - t0;
        lng += 0.32;
        map.jumpTo({ center: [lng, 22 + Math.min(dt / 1600, 1) * 14] });
        if (dt < 1600) raf = requestAnimationFrame(spin);
        else map.flyTo({ center: italy, zoom: window.innerWidth < 768 ? 3.6 : 4.15, duration: 4200, curve: 1.3, essential: true });
      };
      raf = requestAnimationFrame(spin);
    });
    const ro = new ResizeObserver(() => map.resize());
    ro.observe(ref.current);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      map.remove();
    };
  }, [samples, model, theme, reduced]);

  return (
    <div className="absolute inset-0">
      <div
        aria-hidden="true"
        className="absolute inset-0 transition-opacity duration-1000"
        style={{
          opacity: ready ? 0 : 1,
          background: "radial-gradient(circle at 60% 50%, color-mix(in oklab, var(--fire) 18%, transparent) 0, transparent 45%)",
        }}
      />
      <div ref={ref} className="absolute inset-0 transition-opacity duration-1000" style={{ opacity: ready ? 1 : 0 }} aria-hidden="true" />
    </div>
  );
}
