/**
 * Project facts shown on the website.
 * Only information that is documented in the project files is filled in.
 * Source: docs/WildFireForecast_Projektbericht.docx (title page).
 * Team names are intentionally empty – the report contains only placeholders.
 * Add them here, e.g. team: ["Vorname Nachname", "Vorname Nachname"].
 */
export const site = {
  github: "https://github.com/WildFireForecast/wildfire-prediction",
  institution: "Fachhochschule Nordwestschweiz (FHNW)",
  module: "Maschinelles Lernen und wissensbasierte Systeme",
  team: [] as string[],
  defaultModel: "3B" as const,
  data: [
    {
      label: "Kondylatos, S. (2025). A dataset for time-series wildfire danger forecasting (Version 1.0). Zenodo.",
      url: "https://doi.org/10.5281/zenodo.17201754",
    },
    {
      label: "Eurostat GISCO – Countries 2024, 1:1 Million (EPSG:4326).",
      url: "https://ec.europa.eu/eurostat/web/gisco/geodata/administrative-units/countries",
    },
  ],
  references: [
    {
      label: "Kondylatos, S., Prapas, I., Camps-Valls, G. & Papoutsis, I. (2023). Mesogeos: A multi-purpose dataset for data-driven wildfire modeling in the Mediterranean. NeurIPS 2023 Datasets and Benchmarks.",
      url: "https://arxiv.org/abs/2306.05144",
    },
    { label: "Orion AI Lab. Mesogeos – project documentation and source code.", url: "https://github.com/Orion-AI-Lab/mesogeos" },
    {
      label: "Chen, T. & Guestrin, C. (2016). XGBoost: A scalable tree boosting system. KDD ’16, 785–794.",
      url: "https://doi.org/10.1145/2939672.2939785",
    },
    {
      label: "Hochreiter, S. & Schmidhuber, J. (1997). Long short-term memory. Neural Computation, 9(8), 1735–1780.",
      url: "https://doi.org/10.1162/neco.1997.9.8.1735",
    },
    {
      label: "Vaswani, A. et al. (2017). Attention is all you need. Advances in Neural Information Processing Systems 30.",
      url: "https://arxiv.org/abs/1706.03762",
    },
    {
      label: "Pedregosa, F. et al. (2011). Scikit-learn: Machine learning in Python. JMLR, 12, 2825–2830.",
      url: "https://jmlr.org/papers/v12/pedregosa11a.html",
    },
  ],
  tools: ["Python · pandas · scikit-learn · XGBoost · PyTorch", "React · TypeScript · Vite · Tailwind CSS · MapLibre GL JS · Motion"],
};
