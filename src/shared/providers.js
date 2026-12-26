// ── Forecast providers (`providers`, #113) ───────────────────────────────────
// Several weather entities for the same place: a tap on the provider's name switches the forecasts between them. The
// choice is this browser's alone; `entity` stays the default.
import { wxFindWeather } from "./discovery.js";

// The providers of a card, `entity` first: [{ id, name }]; none with a single one.
export function wxProviders(hass, config) {
  const out = new Map();
  const add = (p) => {
    const id = typeof p === "string" ? p : p?.entity;
    if (typeof id !== "string" || !id.startsWith("weather.")) return;
    const name = (typeof p === "object" && p.name) || out.get(id)?.name;
    out.set(id, { id, name });
  };
  const others = [].concat(config.providers || []);
  if (!others.length) return [];
  add(config.entity);
  others.forEach(add);
  const list = [...out.values()];
  if (list.length < 2) return [];
  // The integration's own name, unless two entities come from the same one
  const title = ({ id }) => {
    const platform = hass.entities?.[id]?.platform;
    return (platform && hass.localize?.(`component.${platform}.title`)) || "";
  };
  const titles = list.map(title);
  return list.map((p, i) => ({
    id: p.id,
    name: String(p.name || (titles.filter((t) => t === titles[i]).length === 1 && titles[i]) || hass.states[p.id]?.attributes.friendly_name || p.id),
  }));
}

const wxProviderKey = (list) => `weather-plus-card:provider:${list.map((p) => p.id).join()}`;

export function wxStoredProvider(list) {
  try {
    return localStorage.getItem(wxProviderKey(list));
  } catch {
    return null; // No storage: the default one, until another is chosen
  }
}

export function wxStoreProvider(list, id) {
  try {
    if (id === list[0].id) localStorage.removeItem(wxProviderKey(list));
    else localStorage.setItem(wxProviderKey(list), id);
  } catch {
    // Not kept
  }
}

// The weather entity shown by default: `entity`, else the first provider, else the first one of the house.
export function wxDefaultWeather(hass, config) {
  const first = [].concat(config.providers || [])[0];
  return config.entity || (typeof first === "string" ? first : first?.entity) || wxFindWeather(hass);
}

// What is found around the default entity stays with another provider (warnings, station, pollen…), but the readings of
// the default provider's own device: they would pass for the chosen one's.
const WX_OWN_ROLES = ["temperature", "humidity", "apparent_temperature", "dew_point", "pressure", "cloud_cover", "daily_precipitation"];
export function wxWithProvider(hass, ent, id, over = {}) {
  const dev = hass.entities?.[ent.weather]?.device_id;
  const own = (x) => !!dev && typeof x === "string" && hass.entities[x]?.device_id === dev;
  const out = { ...ent, weather: id };
  for (const role of WX_OWN_ROLES) if (!over?.[role] && own(out[role])) out[role] = undefined;
  for (const key of ["wind", "currentWind"]) {
    if (!out[key]) continue;
    const set = [over?.wind_speed, over?.wind_bearing, over?.wind_direction, over?.wind_gust_speed, over?.wind_gust];
    out[key] = Object.fromEntries(Object.entries(out[key]).filter(([, x]) => set.includes(x) || !own(x)));
    if (key === "currentWind" && !Object.keys(out[key]).length) delete out[key];
  }
  return out;
}
