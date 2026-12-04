/**
 * MapLibre entry point. MapLibre v6 locates its web worker relative to
 * import.meta.url, which breaks once a bundler relocates the library.
 * The worker is self-contained, so it is shipped as a static asset and
 * registered explicitly – this works in dev, in the production build and
 * under any base path (e.g. GitHub Pages).
 */
import { setWorkerUrl } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";

setWorkerUrl(new URL(workerUrl, window.location.href).href);

export { Map } from "maplibre-gl";
export type { GeoJSONSource, Map as MLMap } from "maplibre-gl";
