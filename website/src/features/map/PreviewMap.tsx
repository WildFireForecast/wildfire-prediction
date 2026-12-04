import { useState } from "react";
import { useNavigate } from "react-router";
import { MapView } from "./MapView";
import { useData } from "../../lib/DataContext";
import { useSettings } from "../../lib/settings";
import { site } from "../../config/site";
import { useI18n } from "../../i18n/useI18n";
import { MODEL_IDS, type ModelId } from "../../lib/data";
import { NativeSelect } from "../../components/ui";

/** Compact interactive map on the landing page. Clicking a sample opens it in the full map. */
export default function PreviewMap() {
  const { samples } = useData();
  const { theme } = useSettings();
  const { d } = useI18n();
  const nav = useNavigate();
  const [model, setModel] = useState<ModelId>(site.defaultModel);
  const [visible] = useState(() => samples.ids.map((_, i) => i));
  return (
    <>
      <MapView
        samples={samples}
        visible={visible}
        modelA={model}
        mode="score"
        scrollZoom={false}
        basemap="auto"
        theme={theme}
        selected={null}
        onSelect={(i) => i !== null && nav(`/map?model=${model}&sample=${encodeURIComponent(samples.ids[i])}`)}
        label={d.home.previewMapTitle}
        className="absolute inset-0"
      />
      <div className="glass absolute left-4 top-4 z-10 w-[260px] rounded-xl p-2.5">
        <NativeSelect label={d.map.model} value={model} onChange={(v) => setModel(v as ModelId)}>
          {MODEL_IDS.map((m) => (
            <option key={m} value={m}>
              {m} · {d.model.name[m]}
            </option>
          ))}
        </NativeSelect>
      </div>
    </>
  );
}
