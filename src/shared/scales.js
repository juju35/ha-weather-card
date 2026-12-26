// ── Scales: UV, pollen, warnings, drought, rain ──────────────────────────────
import { wxClamp, wxNorm, wxNum, wxNumber, wxUnavailable } from "./shadow-dom-patching.js";

export const WX_UV = [
  { max: 2, color: "#43a047" },
  { max: 5, color: "#fdd835" },
  { max: 7, color: "#fb8c00" },
  { max: 10, color: "#e53935" },
  { max: Infinity, color: "#8e24aa" },
];
export const wxUvLevel = (v) => (v == null ? null : WX_UV.findIndex((l) => v <= l.max + 0.49));

// Atmo France gives 0 with the label "Indisponible" when a value is not published (tomorrow's until about noon, #105): no
// data, not the lowest level. A 0 without that label stays a real one (no pollen for RNSA).
const wxNotPublished = (state, attrs = {}) => wxNumber(state) === 0 && /^indispo/.test(wxNorm(attrs.Libellé ?? attrs.libelle));

// Pollen on the Atmo scale, 0 none … 6 extremely high: RNSA and Google Pollen (0–5) share its first words, so their
// numbers read the same; words in French or English.
export function wxPollenLevel(state, attrs = {}) {
  if (wxNotPublished(state, attrs)) return null;
  const n = wxNumber(state);
  if (n != null) return wxClamp(Math.round(n), 0, 6);
  const s = wxNorm(attrs.libelle || attrs.Libellé || attrs.category || state);
  if (/extr/.test(s)) return 6;
  if (/tres_eleve|very_high|tres_haut/.test(s)) return 5;
  if (/eleve|high|haut|fort/.test(s)) return 4;
  if (/moyen|moder|medium/.test(s)) return 3;
  if (/tres_faible|very_low/.test(s)) return 1;
  if (/faible|low|bas/.test(s)) return 2;
  if (/nul|none|aucun|^0$/.test(s)) return 0;
  return null;
}

// Météo-France warning colours (also the words of other providers): 1 green … 4 red.
export const WX_ALERT_COLORS = ["", "#43a047", "#fdd835", "#fb8c00", "#e53935"];
export function wxAlertLevel(v) {
  const n = wxNumber(v);
  if (n != null) return n >= 1 && n <= 4 ? n : null;
  const s = wxNorm(v);
  if (/rouge|red/.test(s)) return 4;
  if (/orange/.test(s)) return 3;
  if (/jaune|yellow/.test(s)) return 2;
  if (/vert|green/.test(s)) return 1;
  return null;
}

// The phenomena of a Météo-France warning sensor, by the normalized attribute name.
export const WX_PHENOMENA = [
  { key: "wind", re: /(^|_)(vent|wind)/, icon: "mdi:weather-windy" },
  { key: "rain_flood", re: /(^|_)(pluie|rain)/, icon: "mdi:weather-pouring" },
  { key: "thunderstorm", re: /(^|_)(orage|thunder|storm)/, icon: "mdi:weather-lightning" },
  { key: "flood", re: /(^|_)(inondation|crue|flood)/, icon: "mdi:home-flood" },
  { key: "snow_ice", re: /(^|_)(neige|verglas|snow|ice)(_|$)/, icon: "mdi:weather-snowy-heavy" },
  { key: "heat_wave", re: /(^|_)(canicule|heat)/, icon: "mdi:thermometer-high" },
  { key: "cold_wave", re: /(^|_)(grand_froid|froid|cold)/, icon: "mdi:snowflake-thermometer" },
  { key: "avalanche", re: /(^|_)avalanche/, icon: "mdi:image-filter-hdr" },
  { key: "waves", re: /(^|_)(vague|submersion|wave)/, icon: "mdi:waves" },
];
export const wxPhenomenon = (name) => {
  const n = wxNorm(name);
  return WX_PHENOMENA.find((p) => p.re.test(n));
};

// The Japan Meteorological Agency (JMA Weather integration): its `phenomenon` slugs on the phenomena above, plus four the
// other providers do not have. Those have no `re`: they are only reached through this table, so that Météo-France's
// and Niak's attribute names are still read as before.
export const WX_JMA_EXTRA = [
  { key: "landslide", icon: "mdi:landslide" },
  { key: "fog", icon: "mdi:weather-fog" },
  { key: "dry_air", icon: "mdi:water-percent-alert" },
  { key: "frost", icon: "mdi:snowflake-alert" },
];
export const WX_JMA_PHENOMENA = {
  rain: "rain_flood",
  landslide: "landslide",
  tide: "waves",
  wind: "wind",
  wind_snow: "snow_ice",
  snow: "snow_ice",
  wave: "waves",
  thunder: "thunderstorm",
  snow_melting: "snow_ice",
  fog: "fog",
  dry: "dry_air",
  avalanche: "avalanche",
  cold: "cold_wave",
  frost: "frost",
  ice_accretion: "snow_ice",
  snow_accretion: "snow_ice",
};
export const wxJmaPhenomenon = (slug) => {
  const key = Object.hasOwn(WX_JMA_PHENOMENA, slug) ? WX_JMA_PHENOMENA[slug] : undefined;
  return [...WX_PHENOMENA, ...WX_JMA_EXTRA].find((p) => p.key === key);
};
// The JMA Weather warning sensor, recognised by its attributes: the warnings in force and whether its area is known.
export const wxIsJmaWarning = (st) => Array.isArray(st?.attributes.warnings) && "area_missing" in st.attributes;
// Its levels, 2 advisory, 3 warning, 4 danger warning, 5 emergency warning, on the card's four colours (red from 4).
export const wxJmaLevel = (v) => {
  const n = wxNumber(v);
  return n == null || n < 2 ? null : Math.min(4, n);
};
// One of its warnings: the phenomenon on the card's keys (none when this version of the card does not know it), the
// level, and the official name in Japanese or English (what a phenomenon of the card has no words for is shown by).
export const wxJmaWarning = (w, lang) => {
  const level = wxJmaLevel(w?.level);
  // The integration lists what is in force; a lifted one (解除) is left out should it ever show up.
  if (!level || w.status === "解除") return null;
  const ph = wxJmaPhenomenon(w.phenomenon);
  const ja = lang === "ja" ? w.name_ja : "";
  const name = ja || w.name_en || w.name_ja || String(w.phenomenon || "");
  return { key: ph?.key, icon: ph?.icon || "mdi:alert", level, name, official: ph ? ja : name };
};

// A CAP severity (Meteoalarm, NWS) on the warning scale: anything reported is yellow at least.
export function wxSeverityLevel(v) {
  const s = wxNorm(v);
  if (/extreme/.test(s)) return 4;
  if (/severe/.test(s)) return 3;
  if (/moderate|minor/.test(s)) return 2;
  return null;
}

// The phenomenon of a warning's type: a Meteoalarm `awareness_type` ("1; Wind", by its number) or a GeoSphere
// Austria `type` slug (its "storm" is wind, not a thunderstorm).
export const WX_METEOALARM_TYPES = { 1: "wind", 2: "snow_ice", 3: "thunderstorm", 5: "heat_wave", 6: "cold_wave", 7: "waves", 9: "avalanche", 10: "rain_flood", 12: "flood", 13: "rain_flood" };
export const WX_GEOSPHERE_TYPES = { storm: "wind", rain: "rain_flood", snow: "snow_ice", black_ice: "snow_ice", thunderstorm: "thunderstorm", heat: "heat_wave", cold: "cold_wave" };
export function wxWarningType(v) {
  if (v == null || v === "") return null;
  const n = wxNumber(String(v).split(";")[0].trim());
  const key = n != null ? WX_METEOALARM_TYPES[n] : WX_GEOSPHERE_TYPES[wxNorm(v)];
  return key ? WX_PHENOMENA.find((p) => p.key === key) : (wxPhenomenon(String(v).split(";").pop()) ?? null);
}

// The warnings of the `warning_entities`, yellow (2) and up, the highest first: each { entity, level, title, icon };
// `ph` its phenomenon, which names it in the card's language when it has no title (Météo-France, GeoSphere Austria).
// - Meteoalarm: a binary_sensor, on while there is a warning; `awareness_level` "3; orange; Severe", `headline` / `event`.
// - DWD (Deutscher Wetterdienst): `warning_count`, then `warning_<n>_level` (1 … 4) and `warning_<n>_headline` / `_name`.
// - NWS alerts: an `Alerts` list of { Event, Headline, Severity }.
// - Météo-France: one attribute per phenomenon with its colour.
// - GeoSphere Austria Warnings: a level sensor ("none", "yellow"…) with the featured warning's `type` (storm, rain…);
//   its warning counts are no level and are skipped.
// - Anything else: on, or a level / severity, with a headline, title or event.
// - JMA Weather (Japan): a `warnings` list of { phenomenon, level (2 advisory … 5 emergency), name_ja, name_en }.
// The same warning from two entities (Meteoalarm and its national service) is shown once.
export function wxWarnings(hass, ids, lang) {
  const out = [];
  const add = (entity, level, title, ph) => {
    if (!level || level < 2) return;
    const p = ph || wxPhenomenon(title);
    const w = { entity, level: Math.min(4, level), title: title ? String(title) : "", ph: p?.key, icon: p?.icon || "mdi:alert" };
    if (out.some((x) => x.entity !== entity && x.level === w.level && (w.ph ? x.ph === w.ph : x.title === w.title))) return;
    out.push(w);
  };
  const levelOf = (x) => wxAlertLevel(String(x?.awareness_level ?? "").split(";")[0]) ?? wxAlertLevel(x?.awareness_level) ?? wxSeverityLevel(x?.severity ?? x?.Severity);
  for (const id of [].concat(ids || [])) {
    const st = typeof id === "string" ? hass?.states[id] : null;
    if (wxUnavailable(st) || st.state === "off") continue;
    const a = st.attributes;
    const list = [a.Alerts, a.alerts, a.warnings].find(Array.isArray);
    if (wxIsJmaWarning(st)) {
      // JMA Weather: in Japanese the title is the official name, else the card names the phenomenon. State 0: none in force.
      // Without a name of its own, a phenomenon shows once, at its highest level (snow, wind with snow and snow
      // accretion are all "snow and ice"): the same rule as the alerts chips.
      const seen = new Set();
      const rows = (wxNumber(st.state) > 0 ? list : []).map((x) => wxJmaWarning(x, lang)).filter(Boolean);
      for (const w of rows.sort((x, y) => y.level - x.level)) {
        if (!w.official && w.key && seen.has(w.key)) continue;
        seen.add(w.key);
        add(id, w.level, w.official, { key: w.key, icon: w.icon });
      }
    } else if (list) {
      for (const x of list) {
        if (x && typeof x === "object") add(id, levelOf(x) ?? wxNumber(x.level) ?? wxAlertLevel(x.level), x.Event ?? x.event ?? x.Headline ?? x.headline ?? x.title ?? x.name);
      }
    } else if (a.warning_count != null || a.warning_1_level != null) {
      // DWD: 1 weather warning (yellow) … 4 extreme weather.
      for (let i = 1; i <= (wxNumber(a.warning_count) ?? 9) && a[`warning_${i}_level`] != null; i++) {
        const lvl = wxNumber(a[`warning_${i}_level`]);
        add(id, lvl ? lvl + 1 : null, a[`warning_${i}_headline`] ?? a[`warning_${i}_name`]);
      }
    } else if (Object.keys(a).some((k) => wxPhenomenon(k) && wxAlertLevel(a[k]))) {
      for (const [k, v] of Object.entries(a)) {
        const p = wxPhenomenon(k);
        if (p && !out.some((w) => w.entity === id && w.ph === p.key)) add(id, wxAlertLevel(v), "", p);
      }
    } else {
      // A count (GeoSphere's active / advance warnings, a unit or a state class) is no level.
      const count = a.unit_of_measurement != null || a.state_class != null;
      const lvl = levelOf(a) ?? wxAlertLevel(a.level) ?? (count ? null : wxAlertLevel(st.state)) ?? (st.state === "on" ? 2 : null);
      add(id, lvl, a.headline ?? a.event ?? a.title ?? "", wxWarningType(a.awareness_type) ?? wxWarningType(a.type));
    }
  }
  return out.sort((x, y) => y.level - x.level);
}

// The warning sources that do not answer (#114): `away` the entity ids, `all` when none is left to say there is no
// warning. A warning seen before is not kept: only the doubt is told.
export function wxWarningsAway(hass, ids) {
  const list = [...new Set(ids)].filter(Boolean);
  const away = list.filter((id) => wxUnavailable(hass?.states[id]));
  return { away, all: away.length > 0 && away.length === list.length };
}

// VigiEau / Propluvia drought levels: 0 none … 4 crisis.
export const WX_VG_COLORS = ["#43a047", "#fdd835", "#fb8c00", "#e53935", "#8e24aa"];
export function wxDroughtLevel(v) {
  const n = wxNumber(v);
  if (n != null) return wxClamp(Math.round(n), 0, 4);
  const s = wxNorm(v);
  if (/crise|crisis/.test(s)) return 4;
  if (/renforc|reinforced|enhanced/.test(s)) return 3;
  if (/alerte|alert/.test(s)) return 2;
  if (/vigilance/.test(s)) return 1;
  if (/aucun|pas_de|none|no_|normal/.test(s)) return 0;
  return null;
}

// CrueVeille's local risk of flood, on the colours of the weather warnings: 1 clear (green), 2 watch, 3 warning, 4 critical.
export const WX_FLOOD_RISKS = ["clear", "watch", "warning", "critical"];
export function wxFloodLevel(st) {
  const i = WX_FLOOD_RISKS.indexOf(st?.attributes?.risk_level ?? st?.state);
  return i < 0 ? null : i + 1;
}
// Whether that risk is worth a chip (#103). CrueVeille answers `watch` too when its station gives no recent water level
// ("aucune hauteur d'eau recente"): no data, not a risk. And its alert stays off below the level chosen in its options.
export function wxFloodActive(st) {
  const a = st?.attributes || {};
  if (st?.state === "off") return false;
  const noData = ("water_level_m" in a && wxNumber(a.water_level_m) == null) || /^aucune hauteur/i.test(a.alert_reason || "");
  return !(noData && wxFloodLevel(st) === 2);
}

// Air quality on the European / Atmo index: 1 good … 6 extremely poor. An index sensor gives it directly (Atmo 1–6,
// or a US AQI 0–500 mapped onto it); a concentration in µg/m³ is placed on the EAQI thresholds of its pollutant.
export const WX_AQ_COLORS = ["", "#50f0e6", "#50ccaa", "#f0e641", "#ff5050", "#960032", "#872181"];
export const WX_EAQI = { pm25: [10, 20, 25, 50, 75], pm10: [20, 40, 50, 100, 150], o3: [50, 100, 130, 240, 380], no2: [40, 90, 120, 230, 340], so2: [100, 200, 350, 500, 750] };
export const wxStep = (v, limits) => 1 + limits.filter((l) => v > l).length;
export function wxAirLevel(st, pollutant) {
  const v = wxNum(st);
  const a = st?.attributes;
  if (v == null || wxNotPublished(v, a)) return null;
  const index = a.device_class === "aqi" || a.Libellé != null || a.libelle != null || !a.unit_of_measurement;
  if (index) return v <= 6 ? wxClamp(Math.round(v), 1, 6) : wxStep(v, [50, 100, 150, 200, 300]);
  return pollutant && WX_EAQI[pollutant] ? wxStep(v, WX_EAQI[pollutant]) : null;
}

// Outdoor pollutants, by entity id or device class; indoor sensors (an air purifier's PM2.5) are left out by requiring an
// air quality integration (Atmo France, WAQI, AirVisual, Google Air Quality, Airly, sensor.community…).
export const WX_POLLUTANTS = [
  ["pm25", /(^|_)(pm_?2_?5|pm25)(_|$)/, "pm25"],
  ["pm10", /(^|_)pm_?10(_|$)/, "pm10"],
  ["o3", /(^|_)(ozone|o3)(_|$)/, "ozone"],
  ["no2", /(^|_)(dioxyde_d_azote|no2|nitrogen_dioxide)(_|$)/, "nitrogen_dioxide"],
  ["so2", /(^|_)(dioxyde_de_soufre|so2|sulphur_dioxide|sulfur_dioxide)(_|$)/, "sulphur_dioxide"],
];
export const WX_AIR_SOURCE = /atmo|waqi|airvisual|air_quality|airparif|airly|openaq|google_air|qualite_de_l_air|luftdaten|sensor_community|nam_/;
export const WX_AIR_PLATFORMS = /atmo|waqi|airvisual$|google_air|airly|openaq|luftdaten|nam$|accuweather|openweathermap|pirateweather/;

export function wxFindPollutants(hass, sensors) {
  const out = new Map();
  for (const id of sensors) {
    if (!id.startsWith("sensor.")) continue;
    const st = hass.states[id];
    const oid = wxNorm(id.split(".")[1]);
    if (/pollen|concentration_(ambroisie|armoise|aulne|bouleau|gramin|olivier)/.test(oid)) continue;
    const outdoor = WX_AIR_SOURCE.test(oid) || WX_AIR_PLATFORMS.test(hass.entities?.[id]?.platform || "");
    if (!outdoor) continue;
    const dc = st.attributes.device_class;
    const hit = WX_POLLUTANTS.find(([, re, d]) => re.test(oid) || dc === d);
    if (hit && !out.has(hit[0])) out.set(hit[0], id);
  }
  return Object.fromEntries(out);
}

// Météo-France "rain in the next hour" words, and other providers' intensities.
export const WX_RAIN_COLORS = ["transparent", "#90caf9", "#42a5f5", "#1565c0"];
export function wxRainLevel(v) {
  const n = wxNumber(v);
  if (n != null) return n <= 0 ? 0 : n < 1 ? 1 : n < 4 ? 2 : 3;
  const s = wxNorm(v);
  if (/forte|heavy|fort/.test(s)) return 3;
  if (/moder|medium/.test(s)) return 2;
  if (/faible|light|pluie|rain/.test(s)) return 1;
  return 0;
}

// JMA Weather's rain of the next hour: `series` holds a frame every 5 minutes (`minutes` 0 … 60) with a `band` of
// intensity, null for a frame that could not be read. (Its hourly `rain_outlook` has no `minutes`.) A band on the card's
// levels by its lower bound: 0 none, 1 (0-1 mm/h) and 2 (1-5) light, 3 (5-10) moderate, 4 and up (10 mm/h and more, "rather
// heavy rain" for the agency) heavy.
export const wxIsJmaRain = (st) => Array.isArray(st?.attributes.series) && st.attributes.series.some((e) => typeof e?.minutes === "number" && "band" in e);
export function wxJmaRainLevel(band) {
  const n = wxNumber(band);
  return n == null ? null : n <= 0 ? 0 : n <= 2 ? 1 : n === 3 ? 2 : 3;
}

// The cells of a "rain in the next hour" sensor, Météo-France's `1_hour_forecast` or JMA's `series`, as
// { ref, cells: [{ key, level }] by minute, to }: the instant its minute 0 counts from (NaN when unknown), and the minute
// where its last cell stops. JMA's frames that could not be read are left out: the cell before lasts until the next one
// read, and when the last ones are missing the forecast ends 5 minutes after the last one read. The first one read starts
// at minute 0, so that the bar still starts now.
export function wxRainCells(st) {
  const a = st?.attributes;
  const f = a?.["1_hour_forecast"];
  if (f && typeof f === "object") {
    const cells = Object.entries(f)
      .map(([k, v]) => ({ key: Number.parseInt(k, 10), level: wxRainLevel(v) }))
      .filter((p) => Number.isFinite(p.key))
      .sort((x, y) => x.key - y.key);
    return { ref: Date.parse(a.forecast_time_ref), cells, to: 60 };
  }
  if (!wxIsJmaRain(st)) return null;
  const frames = a.series.filter((e) => typeof e?.minutes === "number" && Number.isFinite(Date.parse(e.time)));
  const cells = frames
    .filter((e) => e.minutes >= 0 && e.minutes < 60 && wxJmaRainLevel(e.band) != null)
    .map((e) => ({ key: e.minutes, level: wxJmaRainLevel(e.band) }))
    .sort((x, y) => x.key - y.key);
  const to = cells.length ? Math.min(60, cells[cells.length - 1].key + 5) : 60;
  if (cells.length) cells[0].key = 0;
  return { ref: frames.length ? Date.parse(frames[0].time) - frames[0].minutes * 60000 : Number.NaN, cells, to };
}
