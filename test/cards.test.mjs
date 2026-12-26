import assert from "node:assert/strict";
import { test } from "node:test";
import { makeHass, NOON } from "./hass.mjs";
import { load, mount } from "./load.mjs";

const lib = load(NOON);
const html = (el) => el.shadowRoot.innerHTML.replace(/<style>[\s\S]*?<\/style>/g, "");
const card = (config = {}, hass = makeHass()) => mount(lib, "weather-plus-card", config, hass);

test("both cards and their editors are registered", () => {
  for (const [tag, cls] of Object.entries(lib.cards)) {
    assert.ok(cls, tag);
    assert.ok(lib.customElements.get(`${tag}-editor`), `${tag}-editor`);
  }
  assert.equal(lib.window.customCards.length, 2);
});

test("discovery: every integration's sensors around the weather entity", () => {
  const ent = lib.wxResolve(makeHass(), "weather.paris");
  assert.equal(ent.uv, "sensor.paris_uv");
  assert.equal(ent.next_rain, "sensor.paris_next_rain");
  assert.equal(ent.alert, "sensor.75_weather_alert");
  assert.equal(ent.vigieau, "sensor.alert_level_in_paris");
  assert.equal(ent.lightning_counter, "sensor.blitzortung_lightning_counter");
  assert.equal(ent.lightning_distance, "sensor.blitzortung_lightning_distance");
  assert.equal(ent.aqi, "sensor.atmo_france_qualite_globale_paris");
  assert.deepEqual(JSON.parse(JSON.stringify(ent.air)), {
    no2: "sensor.atmo_france_dioxyde_d_azote_paris",
    so2: "sensor.atmo_france_dioxyde_de_soufre_paris",
    o3: "sensor.atmo_france_ozone_paris",
    pm10: "sensor.atmo_france_pm10_paris",
    pm25: "sensor.atmo_france_pm25_paris",
  });
  assert.equal(ent.pollen_risk, "sensor.pollens_75_risklevel");
  assert.equal(ent.pollen.length, 8);
  assert.ok(!ent.pollen.includes("sensor.pollens_75_risklevel"));
});

test("discovery: overrides win, a single pollen sensor becomes a list", () => {
  const ent = lib.wxResolve(makeHass(), "weather.paris", { uv: "sensor.other_uv", pollen: "sensor.pollens_75_bouleau" });
  assert.equal(ent.uv, "sensor.other_uv");
  assert.deepEqual([...ent.pollen], ["sensor.pollens_75_bouleau"]);
});

test("discovery: the weather alert is not mistaken for the drought level", () => {
  const h = makeHass("en", { "sensor.75_weather_alert": { state: undefined } });
  delete h.states["sensor.75_weather_alert"];
  const ent = lib.wxResolve(h, "weather.paris");
  assert.equal(ent.alert, undefined);
  assert.equal(ent.vigieau, "sensor.alert_level_in_paris");
});

test("scales: pollen, warnings, drought, rain, UV", () => {
  assert.equal(lib.wxPollenLevel("4"), 4);
  assert.equal(lib.wxPollenLevel("6"), 6);
  assert.equal(lib.wxPollenLevel("x", { Libellé: "Extrêmement élevé" }), 6);
  assert.equal(lib.wxPollenLevel("Très faible"), 1);
  assert.equal(lib.wxPollenLevel("Faible"), 2);
  assert.equal(lib.wxPollenLevel("Very High"), 5);
  assert.equal(lib.wxPollenLevel("x", { Libellé: "Moyen" }), 3);
  assert.equal(lib.wxAlertLevel("Orange"), 3);
  assert.equal(lib.wxAlertLevel("Vert"), 1);
  // Météo-France since Home Assistant 2026.12: English states
  assert.equal(lib.wxAlertLevel("green"), 1);
  assert.equal(lib.wxAlertLevel("yellow"), 2);
  assert.equal(lib.wxAlertLevel("orange"), 3);
  assert.equal(lib.wxAlertLevel("red"), 4);
  assert.equal(lib.wxAlertLevel("whatever"), null);
  assert.equal(lib.wxDroughtLevel("alerte_renforcee"), 3);
  assert.equal(lib.wxDroughtLevel("Crise"), 4);
  assert.equal(lib.wxDroughtLevel("Aucune restriction"), 0);
  assert.equal(lib.wxRainLevel("Temps sec"), 0);
  assert.equal(lib.wxRainLevel("Pluie modérée"), 2);
  assert.equal(lib.wxRainLevel("Pluie forte"), 3);
  assert.deepEqual([0, 2, 3, 6, 8, 11].map(lib.wxUvLevel), [0, 0, 1, 2, 3, 4]);
  assert.deepEqual(JSON.parse(JSON.stringify(lib.wxBearing("fr", 225))), { deg: 225, label: "SO" });
  assert.equal(lib.wxBearing("en", "NW").deg, 315);
});

test("every condition has a scene, by day and by night", () => {
  for (const cond of Object.keys(lib.WX_CONDITIONS)) {
    for (const night of [false, true]) {
      const svg = lib.wxSceneSvg(cond, night);
      assert.match(svg, /^<svg viewBox="0 0 100 80"/, cond);
      assert.doesNotMatch(svg, /undefined|NaN/, cond);
    }
  }
  assert.match(lib.wxSceneSvg("sunny", false), /class="rays"/);
  assert.match(lib.wxSceneSvg("sunny", true), /class="moon"/);
  assert.match(lib.wxSceneSvg("pouring", false), /class="rain heavy"/);
  assert.match(lib.wxSceneSvg("lightning-rainy", false), /class="bolt".*|class="flash"/);
  assert.match(lib.wxSceneSvg("snowy", false), /class="snow"/);
});

test("card: the weather now, the warning in the status pill, the hero chips", () => {
  const out = html(card());
  assert.match(out, /class="scene c-partlycloudy day"/);
  assert.match(out, /<span class="val">17\.4<small>°C<\/small>/);
  assert.match(out, /↑<b>18°<\/b> ↓<b>9°<\/b>/);
  assert.match(out, /Feels like 16°/);
  assert.match(out, /class="st alert" style="--st-color:#fdd835" title="Yellow warning" aria-label="Yellow warning"><span class="dot"><\/span><span class="stt">Yellow warning<\/span>/);
  // The illustrated header: the temperature and the condition under the title, the icon in the warning's colour.
  assert.match(out, /<div class="banner" style="--wx-icon:#fdd835">/);
  // The body shows the temperature big: the subtitle tells the condition (the pill shows the warning) and the
  // feels-like, which the hero no longer repeats.
  assert.match(out, /<div class="sub" title="[^"]*">Partly cloudy · Feels like 16°<\/div>/);
  assert.doesNotMatch(out, /<div class="sub"[^>]*>[^<]*17\.4/);
  assert.doesNotMatch(out, /class="feels"/);
  assert.match(out, /<div class="ground"><\/div>/);
  // The classic header keeps the condition as its subtitle.
  assert.match(html(card({ illustration: false })), /<div class="sub" title="[^"]*">Partly cloudy<\/div>/);
  assert.match(out, /rotate\(45deg\).*18 km\/h SW/);
  assert.match(out, /1014 hPa/);
  assert.match(out, /UV 3/);
  assert.match(out, /Air: fair/);
});

test("card: forecasts come from weather/subscribe_forecast", () => {
  const h = makeHass();
  const out = html(card({}, h));
  assert.deepEqual(
    h.subscriptions.map((s) => s.forecast_type),
    ["hourly", "daily"],
  );
  assert.equal((out.match(/class="hcol/g) || []).length, 12);
  assert.equal((out.match(/class="drow"/g) || []).length, 5);
  assert.match(out, /<span class="day">Today<\/span>/);
  assert.match(out, /class="nowdot"/);
  assert.match(out, /class="curve"/);
  // The thunderstorm in the hourly forecast is announced.
  assert.match(out, /Storms possible at 6 PM/);
});

test("card: rain in the next hour, alerts, VigiEau, lightning, pollen, UV and sun", () => {
  const out = html(card({}, makeHass("fr")));
  assert.match(out, /Pluie forte dans 15 min/);
  assert.match(out, /class="seg l3" data-k="25" style="flex:10/);
  assert.match(out, /Pluie 60 %/);
  assert.doesNotMatch(out, /Neige 0/);
  assert.match(out, /Vent violent · jaune</);
  assert.match(out, /Orages · jaune</);
  assert.doesNotMatch(out, /Canicule/);
    assert.match(out, /<b>Arrosage<\/b> · Interdit de 9 h à 20 h/);
  assert.match(out, /Foudre à 18 km \(12 impacts\)/);
  assert.match(out, /Sécheresse : alerte</);
  // Pollen: most present first, the absent ones left out.
  const pollen = out.slice(out.indexOf('class="pollen"'));
  assert.ok(pollen.indexOf("Graminées") < pollen.indexOf("Armoise"));
  assert.doesNotMatch(pollen, /Ambroisie/);
  const pol = out.slice(out.indexOf("s-pollen"));
  assert.match(pol, /<span class="uvval" style="--k:#f0e641">3<\/span>.*<b[^>]*>Moyen<\/b><span>Allergiques : garder son traitement à portée · surtout graminées/);
  assert.equal((pol.match(/class="prow"/g) || []).length, 6);
  assert.match(out, /class="chip tint"[^>]*title="Risque pollinique"><ha-icon icon="mdi:flower-pollen"><\/ha-icon><span class="ct">Pollens : moyen/);
  assert.match(out, /Modéré.*Lunettes et crème solaire/);
  assert.match(out, /class="sun up"/);
  assert.match(out, /10 h 28 min de jour/);
});

test("card: sections follow `sections`, and hide without data", () => {
  const out = html(card({ sections: ["pollen", "daily"] }));
  assert.ok(out.indexOf("s-pollen") < out.indexOf("s-daily"));
  assert.doesNotMatch(out, /s-alerts|s-rain|s-hourly|s-uv|s-sun/);
  const h = makeHass();
  for (const id of Object.keys(h.states)) if (id.startsWith("sensor.")) delete h.states[id];
  const bare = html(card({}, h));
  assert.doesNotMatch(bare, /s-pollen|rainbar/);
  // The rain section is left with the totals of the hourly forecast.
  assert.match(bare, /s-rain.*Next 6 h: /);
  // Only the storm of the hourly forecast is left in the alerts.
  assert.match(bare, /s-alerts.*Storms possible at 6 PM<\/span><\/span><\/div><\/div>/);
  assert.match(bare, /s-daily/);
  assert.match(bare, /s-uv/); // from the weather entity's uv_index
});

test("alerts: PyroVeille's wildfires and CrueVeille's flood risk (#101)", () => {
  const calm = { "sensor.75_weather_alert": { state: "Vert", "Vent violent": "Vert", Orages: "Vert" } };
  const make = (fires, risk, lang = "en") => {
    const h = makeHass(lang, calm);
    h.states["binary_sensor.pyroveille_alerte_incendie_proche"] = { entity_id: "binary_sensor.pyroveille_alerte_incendie_proche", state: fires.length ? "on" : "off", attributes: { count: fires.length, radius_km: 30, nearest: fires[0] || null, alerts: fires } };
    h.states["binary_sensor.river_alerte_inondation"] = { entity_id: "binary_sensor.river_alerte_inondation", state: risk === "clear" ? "off" : "on", attributes: { risk_level: risk, alert_reason: "", station_code: "X1", station_name: "Old bridge", water_level_m: 2.314, rise_cm_h: 12.5 } };
    h.states["sensor.river_risk_level"] = { entity_id: "sensor.river_risk_level", state: risk, attributes: { station_code: "X1", station_name: "Old bridge" } };
    return h;
  };
  const near = { id: "1", commune: "Pinewood", status: "active", distance_km: 11.6 };
  const far = { id: "2", commune: "Hilltop", status: "reported", distance_km: 24 };
  const ent = lib.wxResolve(make([near], "warning"), "weather.paris");
  assert.equal(ent.fire, "binary_sensor.pyroveille_alerte_incendie_proche");
  assert.equal(ent.flood, "binary_sensor.river_alerte_inondation");
  // The local risk of flood is not the overall pollen risk.
  assert.equal(ent.pollen_risk, "sensor.pollens_75_risklevel");
  // A pollen sensor that also names its station stays one.
  const pollen = makeHass();
  for (const [id, st] of Object.entries(pollen.states)) if (id.startsWith("sensor.pollens_75")) st.attributes.station_code = "X9";
  const kept = lib.wxResolve(pollen, "weather.paris");
  assert.equal(kept.pollen_risk, "sensor.pollens_75_risklevel");
  assert.equal(kept.pollen.length, 8);
  const one = html(card({}, make([near], "warning")));
  assert.match(one, /s-alerts.*Wildfire 12 km away.*Flood risk: orange/);
  assert.match(one, /title="Pinewood"/);
  assert.match(one, /title="Old bridge · 2\.31 m · \+12\.5 cm\/h"/);
  // The fire takes the status pill, before the flood risk and the lightning.
  assert.match(one, /class="stt">Wildfire 12 km away</);
  assert.match(html(card({}, make([], "critical"))), /class="stt">Flood risk: red</);
  // Two fires, whatever their order; the ones over left out; reported only: orange.
  assert.match(html(card({}, make([far, near], "clear"))), /Wildfires: 2, nearest 12 km away/);
  assert.match(html(card({}, make([far, { ...near, status: "inactive" }], "clear"))), /--st-color:#fb8c00" title="Wildfire 24 km away"/);
  assert.match(html(card({}, make([{ ...near, distance_km: null }], "clear"))), /Wildfires: 1</);
  assert.match(html(card({}, make([near], "watch", "fr"))), /Incendie à 12 km.*Risque de crue : jaune/);
  // Calm: nothing said, and `watch` leaves the pill to the lightning.
  assert.doesNotMatch(html(card({}, make([], "clear"))), /Wildfire|Flood risk/);
  assert.match(html(card({}, make([], "watch"))), /class="stt">Lightning 18 km away</);
  // Turned off, or a sensor of one's own choice.
  assert.doesNotMatch(html(card({ entities: { fire: false } }, make([near], "clear"))), /Wildfire/);
  assert.match(html(card({ entities: { flood: "sensor.river_risk_level" } }, make([], "critical"))), /Flood risk: red/);
});

test("alerts: no flood risk without a recent water level, nor while CrueVeille's alert is off (#103)", () => {
  const make = (state, attributes, risk = "watch") => {
    const h = makeHass("fr");
    h.states["binary_sensor.river_alerte_inondation"] = { entity_id: "binary_sensor.river_alerte_inondation", state, attributes: { risk_level: risk, station_code: "X1", station_name: "Old bridge", ...attributes } };
    h.states["sensor.river_risk_level"] = { entity_id: "sensor.river_risk_level", state: risk, attributes: { station_code: "X1", alert_reason: attributes.alert_reason } };
    return h;
  };
  const silent = { alert_reason: "aucune hauteur d'eau recente", water_level_m: null, rise_cm_h: null };
  const rising = { alert_reason: "niveau en hausse", water_level_m: 0.5, rise_cm_h: 0.4 };
  const own = { entities: { flood: "sensor.river_risk_level" } };
  // The issue's case: the station sends nothing, the alert is off.
  assert.doesNotMatch(html(card({}, make("off", silent))), /Risque de crue/);
  // Alert level set to `watch`: on, but still without data.
  assert.doesNotMatch(html(card({}, make("on", silent))), /Risque de crue/);
  assert.doesNotMatch(html(card(own, make("off", silent))), /Risque de crue/);
  // A slow rise below the chosen alert level says nothing; from that level, it shows.
  assert.doesNotMatch(html(card({}, make("off", rising))), /Risque de crue/);
  assert.match(html(card({}, make("on", rising))), /Risque de crue : jaune/);
  assert.match(html(card(own, make("off", rising))), /Risque de crue : jaune/);
  assert.match(html(card({}, make("on", { water_level_m: 3 }, "warning"))), /Risque de crue : orange/);
});

test("card: red warning, VigiEau crisis and an orange phenomenon pulse", () => {
  const out = html(
    card(
      {},
      makeHass("en", {
        "sensor.75_weather_alert": { state: "Rouge", "Vent violent": "Rouge", Orages: "Orange" },
        "sensor.alert_level_in_paris": { state: "crise" },
      }),
    ),
  );
  assert.match(out, /Red warning/);
  assert.match(out, /chip tint lvl4 pulse[^>]*>.*Strong wind/);
  assert.ok(out.indexOf("Strong wind") < out.indexOf("Thunderstorms"));
  assert.match(out, /Drought: crisis/);
});

test("card: no warning, rain now, clear night, no animation", () => {
  const out = html(
    card(
      { animations: false },
      makeHass("en", {
        "weather.paris": { state: "clear-night" },
        "sun.sun": { state: "below_horizon" },
        "sensor.75_weather_alert": { state: "Vert", "Vent violent": "Vert", Orages: "Vert" },
        "sensor.blitzortung_lightning_counter": { state: 0 },
        "sensor.paris_next_rain": { "1_hour_forecast": { "0 min": "Pluie faible", "5 min": "Pluie faible", "10 min": "Temps sec" } },
      }),
    ),
  );
  assert.match(out, /class="scene c-clear-night night still"/);
  assert.match(out, /No weather warning/);
  assert.match(out, /Light rain now, stopping in 10 min/);
  // No warning: the pill names the condition right after the title, in its colour; the subtitle keeps the temperature
  // (the condition is not repeated). A light theme keeps the day sky (night colours = dark theme only), the scene
  // shows the night, the icon in the condition's colour.
  assert.match(out, /<div class="banner" style="--wx-icon:#5c6bc0">/);
  assert.match(out, /<div class="trow"><div class="name">Paris<\/div><span class="st" style="--st-color:#5c6bc0" title="Clear night" aria-label="Clear night"><span class="dot"><\/span><span class="stt">Clear night<\/span><\/span><\/div><div class="sub" title="[^"]*">Feels like 16°<\/div>/);
  assert.match(out, /<ha-card class="still">/);
  const classic = html(
    card(
      { animations: false, illustration: false },
      makeHass("en", {
        "weather.paris": { state: "clear-night" },
        "sun.sun": { state: "below_horizon" },
        "sensor.75_weather_alert": { state: "Vert", "Vent violent": "Vert", Orages: "Vert" },
        "sensor.blitzortung_lightning_counter": { state: 0 },
      }),
    ),
  );
  assert.match(classic, /class="st" style="--st-color:#5c6bc0" title="Clear night" aria-label="Clear night"><span class="dot"><\/span><span class="stt">Clear night<\/span>/);
});

test("card: night colours with the dark theme only, the real weather by the sun; illustration_theme still wins", () => {
  const up = (dark) => ({ ...makeHass("en", { "weather.paris": { state: "sunny" }, "sun.sun": { state: "above_horizon" } }), themes: { darkMode: dark } });
  const dark = html(card({}, up(true)));
  assert.match(dark, /<div class="banner night" /, "dark theme while the sun is up: night colours");
  // #63: the weather stays the real one — the sun, not the moon, on a sunny day with a dark theme.
  assert.match(dark, /class="scene c-sunny day/, "dark theme while the sun is up: the sunny scene");
  assert.match(dark, /icon="mdi:weather-sunny"/, "dark theme while the sun is up: the sun icon");
  assert.match(html(card({}, up(false))), /<div class="banner" /, "light theme while the sun is up: day");
  const down = (dark) => ({ ...makeHass("en", { "weather.paris": { state: "clear-night" }, "sun.sun": { state: "below_horizon" } }), themes: { darkMode: dark } });
  const lightNight = html(card({}, down(false)));
  assert.match(lightNight, /<div class="banner" /, "light theme after sunset: day colours (charter: dark theme only)");
  assert.match(lightNight, /class="scene c-clear-night night/, "light theme after sunset: the night scene");
  assert.match(html(card({}, down(true))), /<div class="banner night" /, "dark theme after sunset: night colours");
  assert.match(html(card({ illustration_theme: "day" }, up(true))), /<div class="banner" /, "forced day wins");
  assert.match(html(card({ illustration_theme: "night" }, up(false))), /<div class="banner night" /, "forced night wins");
  const mini = mount(lib, "weather-plus-mini-card", {}, up(true));
  assert.match(html(mini), /<div class="banner night" /, "the mini card follows the same rule");
});

test("card: the illustrated header follows illustration_theme, falls back to the dark theme, and only one scene shows", () => {
  const day = html(card({ illustration_theme: "day" }, makeHass("en", { "weather.paris": { state: "clear-night" }, "sun.sun": { state: "below_horizon" } })));
  assert.match(day, /<div class="banner" /);
  assert.match(day, /class="scene c-sunny day"/);
  const night = html(card({ illustration_theme: "night" }));
  assert.match(night, /<div class="banner night" /);
  assert.match(night, /icon="mdi:weather-night-partly-cloudy"/);
  // One scene per card (in the banner), its gradient ids suffixed with the card's number.
  assert.equal((night.match(/class="scene /g) || []).length, 1);
  assert.match(night, /id="wx\d+-sun"/);
  assert.doesNotMatch(night, /id="wx-sun"/);
  const classic = html(card({ illustration: false }));
  assert.doesNotMatch(classic, /class="banner/);
  assert.equal((classic.match(/class="scene /g) || []).length, 1);
});

test("card: a clear night reported while the sun is up reads as sunny", () => {
  const out = html(card({ animations: false }, makeHass("en", { "weather.paris": { state: "clear-night" }, "sensor.75_weather_alert": { state: "Vert", "Vent violent": "Vert", Orages: "Vert" } })));
  assert.match(out, /class="scene c-sunny day still"/);
  assert.match(out, /icon="mdi:weather-sunny"/);
  assert.doesNotMatch(out, /Clear night/);
  assert.equal(lib.wxCondIcon("clear-night", false), "mdi:weather-sunny");
  assert.equal(lib.wxCondIcon("clear-night", true), "mdi:weather-night");
  assert.equal(lib.wxCondIcon("clear-night"), "mdi:weather-night");
});

test("card: lightning nearby goes to the status pill when there is no warning", () => {
  const out = html(card({}, makeHass("en", { "sensor.75_weather_alert": { state: "Vert", "Vent violent": "Vert", Orages: "Vert" } })));
  assert.match(out, /class="st alert" style="--st-color:#7e57c2" title="Lightning 18 km away" aria-label="Lightning 18 km away"><span class="dot"><\/span><span class="stt">Lightning 18 km away<\/span>/);
});

test("card: a section's entry animations play when it first shows only", () => {
  const h = makeHass();
  h.connection = null;
  const el = card({}, h);
  assert.match(html(el), /class="section enter s-rain"/);
  assert.doesNotMatch(html(el), /s-daily/);
  const later = makeHass("en", { "weather.paris": { temperature: 18 } });
  el.hass = later;
  assert.match(html(el), /class="section s-rain"/);
  assert.match(html(el), /class="section enter s-daily"/);
  assert.match(html(el), /<span class="val">18<small>/);
});

test("card: twice-daily forecasts are folded into days", () => {
  const h = makeHass("en", { "weather.paris": { supported_features: 4 } });
  const base = new Date(NOON);
  h.forecasts.twice_daily = [
    { datetime: new Date(base.setHours(12)).toISOString(), is_daytime: true, condition: "sunny", temperature: 19, precipitation_probability: 10 },
    { datetime: new Date(base.setHours(23)).toISOString(), is_daytime: false, condition: "clear-night", temperature: 8 },
  ];
  const out = html(card({}, h));
  assert.deepEqual(
    h.subscriptions.map((s) => s.forecast_type),
    ["twice_daily"],
  );
  assert.match(out, /<span class="lo">8°<\/span>.*<span class="hi">19°<\/span>/);
});

test("unavailable or missing weather entity", () => {
  assert.match(html(card({}, makeHass("en", { "weather.paris": { state: "unavailable" } }))), /Unavailable/);
  assert.match(html(card({ entity: "weather.nowhere" })), /No weather entity found \(weather\.nowhere\)/);
});

test("clicks open the more-info dialog of the entity", () => {
  const el = card();
  el._onClick({ composedPath: () => [{ dataset: { more: "sensor.paris_uv" } }] });
  const ev = el.events.at(-1);
  assert.equal(ev.type, "hass-more-info");
  assert.equal(ev.detail.entityId, "sensor.paris_uv");
});

test("mini card: compact, unfolds into the full card", () => {
  const el = mount(lib, "weather-plus-mini-card", {}, makeHass());
  let out = html(el);
  assert.match(out, /<ha-card class="mini">/);
  assert.match(out, /Heavy rain in 15 min/);
  // The compact body shows the temperature big too: the subtitle tells the condition and the feels-like instead.
  assert.match(out, /<div class="sub" title="[^"]*">Partly cloudy · Feels like 16°<\/div>/);
  assert.match(out, /data-action="zoom"/);
  // Two buttons on the compact card: the full screen one and the detail one.
  assert.equal((out.match(/<button /g) || []).length, 2);
  assert.match(out, /data-action="popup"/);
  assert.match(out, /Strong wind/);
  assert.doesNotMatch(out, /s-daily/);
  el._onClick({ detail: 1, composedPath: () => [{ dataset: { action: "zoom" } }] });
  out = html(el);
  assert.match(out, /class="section enter s-daily"/);
  assert.match(out, /mdi:arrow-collapse/);
  assert.match(out, /data-action="popup".*data-action="zoom"/);
  // The host carries the unfolded state: its preferred width is then the full card's (sections.js, :host::before).
  assert.equal(el.hasAttribute("zoomed"), true);
  // A click in the full screen detail opened from the zoomed view leaves the card zoomed.
  el._onClick({ composedPath: () => [{ dataset: { action: "popup" } }] });
  el._onUnzoom({ composedPath: () => [lib.document.body.children[0]] });
  assert.equal(el._zoomed, true);
  el._onUnzoom({ composedPath: () => [] });
  assert.equal(el._zoomed, false);
  assert.equal(el.hasAttribute("zoomed"), false);
  // A press in the card released outside does not fold it; a tap elsewhere (iOS sends no click for it) does.
  el._onClick({ detail: 1, composedPath: () => [{ dataset: { action: "zoom" } }] });
  el._unzoom.tap({ composedPath: () => [el] });
  assert.equal(el._zoomed, true);
  el._unzoom.tap({ composedPath: () => [] });
  assert.equal(el._zoomed, false);
  // No rewrite under a press: a fold asked meanwhile is drawn on release; a click renders at once.
  el._onClick({ detail: 1, composedPath: () => [{ dataset: { action: "zoom" } }] });
  const open = html(el);
  el._pressing = el._byPointer = true;
  el._unzoom.tap({ composedPath: () => [] });
  assert.equal(html(el), open, "no rewrite under the pointer");
  el._onPressEnd();
  lib.timers.run();
  assert.notEqual(html(el), open, "drawn once released");
  el._pressing = el._byPointer = true;
  const before = html(el);
  el._onClick({ detail: 1, composedPath: () => [{ dataset: { action: "zoom" } }] });
  assert.notEqual(html(el), before, "the click renders at once");
  assert.equal(el._pressing, false);
  // Left unfolded and back: compact.
  el.disconnectedCallback();
  assert.equal(el._zoomed, false);
  assert.equal(el.hasAttribute("zoomed"), false);
  el.connectedCallback();
  el._closePopup();
  assert.doesNotMatch(html(mount(lib, "weather-plus-mini-card", { zoom: false }, makeHass())), /data-action="zoom"/);
});

test("editor: defaults are dropped from the YAML", () => {
  const out = lib.wxCleanConfig(
    { entity: "weather.paris", sections: ["alerts", "rain", "hourly", "daily", "uv", "pollen", "sun"], hours: 12, days: 3, name: "", entities: { uv: "" } },
    { sections: ["alerts", "rain", "hourly", "daily", "uv", "pollen", "sun"], hours: 12, days: 5, animations: true },
    "custom:weather-plus-card",
  );
  assert.deepEqual(JSON.parse(JSON.stringify(out)), { type: "custom:weather-plus-card", entity: "weather.paris", days: 3 });
});

test("labels: lightning without distance, a single strike, no water restriction", () => {
  const out = html(
    card(
      {},
      makeHass("en", {
        "sensor.blitzortung_lightning_counter": { state: 1 },
        "sensor.blitzortung_lightning_distance": { state: "unknown" },
        "sensor.alert_level_in_paris": { state: "aucune" },
      }),
    ),
  );
  assert.match(out, /Lightning: 1 strike</);
  assert.match(out, /No water restriction/);
});

test("name: the provider's boilerplate is left out", () => {
  const n = (friendly_name) => lib.wxWeatherName({ attributes: { friendly_name } });
  assert.equal(n("Météo-France forecast for city Rennes"), "Rennes");
  assert.equal(n("Forecast Home"), "Home");
  assert.equal(n("Prévisions Météo pour Rennes"), "Rennes");
  assert.equal(n("Paris"), "Paris");
});

test("scene: the stars keep their place while they twinkle", () => {
  assert.match(lib.wxSceneSvg("clear-night", true), /<g transform="translate\(16 16\) scale\(1\)"><path d=/);
});

test("hourly: no precipitation row when no hour has any", () => {
  const h = makeHass();
  for (const x of h.forecasts.hourly) {
    x.precipitation_probability = 0;
    x.precipitation = 0;
  }
  assert.doesNotMatch(html(card({}, h)), /class="pcol"/);
});

test("air quality: the Atmo index, its advice and every pollutant", () => {
  const out = html(card({}, makeHass("fr")));
  assert.match(out, /Air : moyen/);
  const air = out.slice(out.indexOf("s-air"), out.indexOf("s-uv"));
  assert.match(air, /<span class="uvval" style="--k:#50ccaa">2<\/span>/);
  assert.match(air, /Pas de précaution particulière · Métropole du Grand Paris/);
  // The most degraded pollutant first, on six dots.
  assert.ok(air.indexOf("NO₂") < air.indexOf("PM2.5"));
  assert.match(air, /title="Dioxyde d&#39;azote · Dégradé"/);
  assert.equal((air.match(/class="prow"/g) || []).length, 5);
  assert.doesNotMatch(out, /Air : mauvais/); // the J+1 copy is not today's index
});

test("air quality: concentrations on the EAQI thresholds, a poor air in the alerts", () => {
  const h = makeHass("en");
  for (const id of Object.keys(h.states)) if (id.includes("atmo_france")) delete h.states[id];
  h.states["sensor.waqi_paris_pm2_5"] = { entity_id: "sensor.waqi_paris_pm2_5", state: "60", attributes: { device_class: "pm25", unit_of_measurement: "µg/m³" } };
  h.states["sensor.waqi_paris_ozone"] = { entity_id: "sensor.waqi_paris_ozone", state: "70", attributes: { device_class: "ozone", unit_of_measurement: "µg/m³" } };
  const out = html(card({}, h));
  assert.match(out, /s-air.*>5<\/span>.*Very poor/);
  assert.match(out, /chip tint pulse[^>]*>.*Air: very poor/);
  assert.match(out, /title="Fine particles PM2.5 · Very poor · 60 µg\/m³"/);
  assert.doesNotMatch(out, /purifier/);
});

test("Niak Weather: official warning, water restrictions and storm sensor", () => {
  const h = makeHass("fr");
  for (const id of ["sensor.75_weather_alert", "sensor.alert_level_in_paris", "sensor.blitzortung_lightning_counter", "sensor.blitzortung_lightning_distance"]) {
    delete h.states[id];
  }
  const add = (id, state, attributes) => (h.states[id] = { entity_id: id, state, attributes });
  add("sensor.niak_weather_vigilance", "orange", { options: ["verte", "jaune", "orange", "rouge"], phenomenes: { "Vagues-submersion": "jaune", Orages: "orange" } });
  add("sensor.niak_weather_restrictions_eau", "crise", { niveau: 4, usages: ["Arrosage des pelouses", "Piscines familiales privées"] });
  add("binary_sensor.niak_weather_orage", "on", { eclairs_20_min: 7, eclair_le_plus_proche_km: 11 });
  add("sensor.niak_weather_pluie_dans", "unknown", { device_class: "duration", minutes: null });
  const ent = lib.wxResolve(h, "weather.paris");
  assert.equal(ent.alert, "sensor.niak_weather_vigilance");
  assert.equal(ent.vigieau, "sensor.niak_weather_restrictions_eau");
  assert.equal(ent.lightning_counter, "binary_sensor.niak_weather_orage");
  assert.equal(ent.next_rain, "sensor.paris_next_rain");
  // Météo-France names its UV sensor "…_forecast_for_city_…_uv".
  h.states["sensor.meteo_france_forecast_for_city_paris_uv"] = { entity_id: "x", state: "4", attributes: {} };
  delete h.states["sensor.paris_uv"];
  assert.equal(lib.wxResolve(h, "weather.paris").uv, "sensor.meteo_france_forecast_for_city_paris_uv");
  const out = html(card({}, h));
  assert.match(out, /Vigilance orange/);
  assert.match(out, /chip tint lvl3 pulse[^>]*>.*Orages/);
  assert.match(out, /Fortes vagues · jaune</);
  assert.match(out, /title="Vigilance vagues-submersion : fortes vagues, submersion du littoral possible · Vigilance jaune"/);
  assert.match(out, /Sécheresse : crise/);
  assert.match(out, /<li><b>Arrosage des pelouses<\/b><\/li>/);
  assert.match(out, /Foudre à 11 km \(7 impacts\)/);
});

test("pollen: Atmo's top level, a high risk in the alerts, the risk from the species without a risk sensor", () => {
  const high = html(card({}, makeHass("en", { "sensor.pollens_75_risklevel": { state: 4 }, "sensor.pollens_75_graminees": { state: 6 } })));
  assert.match(high, /chip tint pulse[^>]*>.*Pollen: high/);
  assert.match(high, /title="Grass · Extremely high"/);
  const h = makeHass("en");
  delete h.states["sensor.pollens_75_risklevel"];
  const out = html(card({}, h));
  assert.match(out, /s-pollen.*<span class="uvval" style="--k:#ff5050">4<\/span>.*High<\/b><span>Allergy sufferers: air the house early, rinse your hair · mostly grass/);
});

test("moon: phase from the date, matching known moons", () => {
  // Full moon on 26 Oct 2026, new moon on 9 Nov 2026 (UTC, ± half a day).
  assert.equal(lib.wxMoonPhase(lib.wxMoonAge(new Date(Date.UTC(2026, 9, 26, 12)))), "full_moon");
  assert.equal(lib.wxMoonPhase(lib.wxMoonAge(new Date(Date.UTC(2026, 10, 9, 12)))), "new_moon");
  assert.equal(lib.wxMoonPhase(lib.wxMoonAge(new Date(Date.UTC(2026, 9, 23, 12)))), "waxing_gibbous");
  assert.equal(lib.wxMoonPhase(lib.wxMoonAge(new Date(Date.UTC(2026, 10, 2, 14)))), "last_quarter");
  assert.ok(lib.wxMoonLight(lib.wxMoonAge(new Date(Date.UTC(2026, 9, 26, 12)))) > 0.98);
  // Waxing crescent: lit on the right, a thin terminator bulging right.
  assert.match(lib.wxMoonLit(24, 24, 17, 4), /A17 17 0 0 1 24 41A\d+\.\d+ 17 0 0 0 24 7Z/);
});

test("moon: section and night scene follow today's phase; the Moon integration names it", () => {
  const h = makeHass("fr", { "sensor.moon_phase": { state: "waxing_gibbous" } });
  h.entities["sensor.moon_phase"] = { entity_id: "sensor.moon_phase", translation_key: "phase" };
  const out = html(card({}, h));
  const moon = out.slice(out.indexOf("s-moon"));
  assert.match(moon, /<b>Gibbeuse croissante<\/b><span>Éclairée à \d+ % · jour \d+ sur 29/);
  assert.match(moon, /data-more="sensor.moon_phase"/);
  assert.ok(moon.indexOf("Pleine lune") < moon.indexOf("Nouvelle lune"));
  const night = html(card({}, makeHass("en", { "weather.paris": { state: "clear-night" }, "sun.sun": { state: "below_horizon" } })));
  assert.match(night, /class="earthshine"/);
});

test("moon: Lunar Phase gives the phase, the light, the day, moonrise / moonset and the next moons", () => {
  const day = (h) => {
    const d = new Date(NOON);
    d.setHours(h, 7, 0, 0);
    return d.toISOString();
  };
  const inDays = (n) => new Date(NOON.getTime() + n * 864e5).toISOString();
  const id = "sensor.maison_phase_de_la_lune";
  const h = makeHass("fr", {
    "sensor.moon_phase": { state: "full_moon" },
    [id]: {
      state: "waxing_crescent",
      friendly_name: "Maison Phase de la lune",
      device_class: "enum",
      moon_age: 4.27,
      illumination_fraction: 19.25,
      moonrise: day(12),
      moonset: day(20),
      next_full_moon: inDays(11),
      next_new_moon: inDays(3),
    },
  });
  h.entities["sensor.moon_phase"] = { entity_id: "sensor.moon_phase", translation_key: "phase" };
  h.entities[id] = { entity_id: id, platform: "lunar_phase", translation_key: "moon_phase" };
  const out = html(card({}, h));
  const moon = out.slice(out.indexOf("s-moon"));
  assert.match(moon, /<b>Premier croissant<\/b><span>Éclairée à 19 % · jour 5 sur 29/, "Lunar Phase wins over Moon");
  assert.match(moon, new RegExp(`data-more="${id}"`));
  assert.match(moon, /title="Lever"><ha-icon icon="mdi:arrow-up-thin"><\/ha-icon>12:07<\/span><span title="Coucher"><ha-icon icon="mdi:arrow-down-thin"><\/ha-icon>20:07</);
  assert.ok(moon.indexOf("Nouvelle lune") < moon.indexOf("Pleine lune"), "the next moons from Lunar Phase, the nearest first");
});

test("moon: Lunar Phase unavailable or set by `entities`, computed values otherwise", () => {
  const id = "sensor.lune";
  const attrs = { moon_age: 20.5, illumination_fraction: 70 };
  const h = makeHass("en", { [id]: { state: "unavailable", ...attrs } });
  const off = html(card({}, h));
  assert.doesNotMatch(off.slice(off.indexOf("s-moon")), /data-more="sensor.lune"/);
  const h2 = makeHass("en", { [id]: { state: "waning_gibbous", ...attrs } });
  const set = html(card({ entities: { lunar_phase: id } }, h2));
  assert.match(set.slice(set.indexOf("s-moon")), /<b>Waning gibbous<\/b><span>70 % lit · day 21 of 29/);
});

const tick = () => new Promise((r) => setTimeout(r, 0));

test("hourly wind: arrow, speed, gusts on hover, strong gusts highlighted", () => {
  const out = html(card());
  assert.equal((out.match(/class="wcol/g) || []).length, 12);
  assert.match(out, /<div class="wcol" title="SW · 18 km\/h · gusts 34 km\/h"><span class="arrow" style="transform:rotate\(45deg\)">/);
  assert.match(out, /<div class="wcol strong" title="W · 38 km\/h · gusts 68 km\/h">/);
});

test("rain totals: today from the provider, the next 6 and 24 hours from the forecast", () => {
  const out = html(card({}, makeHass("fr")));
  assert.match(out, /Aujourd&#39;hui 6,6 mm/);
  assert.match(out, /6 prochaines h : 3,6 mm/);
  assert.match(out, /24 prochaines h : 6 mm/);
});

test("cloud cover and pressure trend from the history", async () => {
  const h = makeHass("en");
  const el = card({}, h);
  assert.match(html(el), /40 % clouds/);
  assert.match(h.apiCalls[0][1], /^history\/period\/.*filter_entity_id=sensor\.paris_pressure&minimal_response&no_attributes$/);
  await tick();
  assert.match(html(el), /class="chip trend up"[^>]*title="Pressure · Rising: \+2\.8 hPa in 3 h"><ha-icon icon="mdi:trending-up">/);
});

test("tomorrow: Atmo's J+1 air and pollen levels next to the titles, a worse tomorrow in the alerts", () => {
  const out = html(card({}, makeHass("fr")));
  assert.match(out, /Qualité de l&#39;air<\/span><span class="chip tint"[^>]*>.*Demain : mauvais/);
  assert.match(out, /Pollens<\/span><span class="chip tint"[^>]*>.*Demain : élevé/);
  assert.match(out, /s-alerts.*Air demain : mauvais.*Pollens demain : élevé/);
});

test("tomorrow: Atmo's J+1 levels not published yet (0, Indisponible) are left out, not read as good (#105)", () => {
  const none = { state: 0, Libellé: "Indisponible" };
  const out = html(card({}, makeHass("fr", { "sensor.atmo_france_qualite_globale_paris_j_1": none, "sensor.pollens_75_risklevel_j_1": none })));
  assert.match(out, /Qualité de l&#39;air<\/span>/);
  assert.match(out, /Pollens<\/span>/);
  assert.doesNotMatch(out, /Demain : /);
  // Today's missing the same way: the index comes from the pollutants that have a level.
  const today = html(card({}, makeHass("en", { "sensor.atmo_france_qualite_globale_paris": none, "sensor.atmo_france_pm10_paris": none })));
  assert.match(today, /s-air.*Moderate/);
  // A 0 without that label is a real one: no pollen tomorrow.
  assert.match(html(card({}, makeHass("fr", { "sensor.pollens_75_risklevel_j_1": { state: 0 } }))), /Demain : nul/);
});

test("astro: sunrise, sunset, dawn, dusk and golden hour in Paris, moonrise and moonset", () => {
  const f = (d) => d.toISOString().slice(11, 16);
  const day = new Date(Date.UTC(2026, 5, 21, 10));
  const s = lib.wxSunTimes(day, 48.8566, 2.3522);
  // Paris, 21 June: sunrise 03:47 UTC, sunset 19:58 UTC, civil twilight 03:04 / 20:41 UTC (± 3 min).
  const near = (d, hhmm) => Math.abs(d - new Date(`2026-06-21T${hhmm}:00Z`)) < 3 * 60000;
  assert.ok(near(s.goldenMorning[0], "03:47"), f(s.goldenMorning[0]));
  assert.ok(near(s.goldenEvening[1], "19:58"), f(s.goldenEvening[1]));
  assert.ok(near(s.dawn, "03:04"), f(s.dawn));
  assert.ok(near(s.dusk, "20:41"), f(s.dusk));
  assert.ok(s.goldenEvening[0] < s.goldenEvening[1]);
  const mo = lib.wxMoonTimes(day, 48.8566, 2.3522);
  assert.ok(mo.rise || mo.set);
});

test("sun and moon sections: dawn, golden hour, dusk; moonrise and moonset", () => {
  const out = html(card({}, makeHass("fr")));
  assert.match(out, /sunextra.*Aube \d\d:\d\d.*Heure dorée \d\d:\d\d.*Crépuscule \d\d:\d\d/);
  assert.match(out, /class="mtimes"><span title="Lever"><ha-icon icon="mdi:arrow-up-thin"><\/ha-icon>(\d\d:\d\d|—)<\/span><span title="Coucher">/);
});

test("full screen detail: opens over the page with 24 hours and 10 days, closes with its button or Escape", () => {
  const h = makeHass("fr");
  h.forecasts.daily = [...h.forecasts.daily, ...h.forecasts.daily.map((d, i) => ({ ...d, datetime: new Date(new Date(d.datetime).getTime() + (i + 7) * 864e5).toISOString() }))];
  const el = card({}, h);
  assert.match(html(el), /data-action="popup" title="Plein écran"/);
  el._onClick({ composedPath: () => [{ dataset: { action: "popup" } }] });
  const doc = lib.document;
  assert.equal(doc.body.children.length, 1);
  assert.equal(doc.body.style.overflow, "hidden");
  assert.equal(lib.window.history.state.weatherPlusPopup, true);
  const pop = doc.body.children[0].shadowRoot.innerHTML;
  assert.match(pop, /class="backdrop"><div class="sheet" role="dialog" aria-modal="true" aria-label="Paris">/);
  assert.match(pop, /data-action="close" title="Fermer"/);
  assert.equal((pop.match(/class="hcol/g) || []).length, 24);
  assert.equal((pop.match(/class="drow"/g) || []).length, 10);
  assert.match(pop, /class="section enter s-daily"/);
  // The card keeps its own lengths.
  assert.equal((html(el).match(/class="drow"/g) || []).length, 5);
  // Updates reach the open popup.
  el.hass = makeHass("fr", { "weather.paris": { temperature: 19 } });
  assert.match(doc.body.children[0].shadowRoot.innerHTML, /<span class="val">19<small>/);
  doc.listeners.keydown({ key: "Escape", composedPath: () => [] });
  assert.equal(doc.body.children.length, 0);
  assert.equal(doc.body.style.overflow, "");
  lib.window.history.flush();
  assert.equal(lib.window.history.state, null);
  assert.doesNotMatch(html(card({ popup: false })), /data-action="popup"/);
});

test("full screen detail: popup_all_sections adds the sections left out of the card, after its own", () => {
  const sections = (out) => [...out.matchAll(/class="section (?:enter )?s-(\w+)/g)].map((x) => x[1]);
  const open = (config) => {
    const el = card(config, makeHass("fr"));
    el._onClick({ composedPath: () => [{ dataset: { action: "popup" } }] });
    const pop = lib.document.body.children[0].shadowRoot.innerHTML;
    lib.document.listeners.keydown({ key: "Escape", composedPath: () => [] });
    lib.window.history.flush();
    return { el, pop };
  };
  const only = open({ sections: ["daily", "sun"] });
  assert.deepEqual(sections(only.pop).sort(), ["daily", "sun"]);
  const all = open({ sections: ["daily", "sun"], popup_all_sections: true });
  const shown = sections(all.pop);
  assert.ok(shown.length > 2 && shown.includes("hourly") && shown.includes("moon"), shown.join());
  // The card keeps its own sections.
  assert.deepEqual(sections(html(all.el)), ["daily", "sun"]);
  // Without the button, nothing changes; the wind rose is read for the full screen only when it can open.
  assert.equal(lib.wxShowsWind({ sections: ["daily"], popup_all_sections: true }), true);
  assert.equal(lib.wxShowsWind({ sections: ["daily"], popup_all_sections: true }, false), false);
  assert.equal(lib.wxShowsWind({ sections: ["daily"], popup_all_sections: true, popup: false }), false);
  // Its history is read only while the full screen is open.
  const h = makeHass("fr");
  const el = card({ sections: ["daily"], popup_all_sections: true }, h);
  const windReads = () => h.apiCalls.filter(([, path]) => /history\/period/.test(path) && !/pressure/.test(path)).length;
  assert.equal(windReads(), 0);
  el._onClick({ composedPath: () => [{ dataset: { action: "popup" } }] });
  assert.equal(windReads(), 1);
  lib.document.listeners.keydown({ key: "Escape", composedPath: () => [] });
  lib.window.history.flush();
  el._windAt = 0;
  const h2 = makeHass("fr", { "weather.paris": { temperature: 19 } });
  el.hass = h2;
  assert.equal(h2.apiCalls.filter(([, path]) => /history\/period/.test(path) && !/pressure/.test(path)).length, 0);
  assert.equal(el._entities().wind, undefined);
  assert.deepEqual(lib.wxPopupSections({ sections: ["moon", "alerts"], popup_all_sections: true }), ["moon", "alerts", "rain", "hourly", "daily", "wind", "air", "uv", "pollen", "sun"]);
});

test("full screen detail: opens again after being closed, by its button or Escape", () => {
  const el = card();
  const doc = lib.document;
  const open = () => el._onClick({ composedPath: () => [{ dataset: { action: "popup" } }] });
  for (let i = 0; i < 3; i++) {
    open();
    assert.equal(doc.body.children.length, 1, `open #${i + 1}`);
    if (i % 2) doc.listeners.keydown({ key: "Escape", composedPath: () => [] });
    else el._closePopup();
    assert.equal(doc.body.children.length, 0, `closed #${i + 1}`);
    assert.equal(el._popup, null);
  }
  // Hourly forecast across, alerts and rain beside the weather now, the rest in columns.
  open();
  const pop = doc.body.children[0].shadowRoot.innerHTML;
  assert.match(pop, /<div class="top"><div class="hero">.*<div class="side"><div class="section enter s-alerts">.*s-rain.*<\/div><\/div><div class="section enter s-hourly">.*<div class="flow"><div class="section enter s-daily">/);
  el._closePopup();
});

// Home Assistant's dialog manager (make-dialog-manager / url-sync-mixin): opening a dialog marks the current entry and
// pushes one; closing it goes back, and the popstate back on the marked entry closes the dialog.
const haDialog = (history) => ({
  open() {
    history.replaceState({ ...history.state, opensDialog: true }, "");
    history.pushState({ dialog: "ha-more-info-dialog" }, "");
  },
  close() {
    history.back();
    history.flush();
  },
});
const morePath = (id) => [{ dataset: { more: id } }, { classList: { contains: (c) => c === "sheet" } }];

test("full screen detail: an entity opens its more-info over the dashboard, after the full screen is closed", () => {
  const el = card();
  const doc = lib.document;
  const history = lib.window.history;
  history.flush();
  const start = history.index;
  el._onClick({ composedPath: () => [{ dataset: { action: "popup" } }] });
  const before = el.events.length;
  // A click on a chip in the sheet: the full screen closes first, the more-info waits for its history entry to go.
  el._onClick({ composedPath: () => morePath("sensor.paris_uv") });
  assert.equal(doc.body.children.length, 0);
  assert.equal(el.events.length, before);
  history.flush();
  const ev = el.events.at(-1);
  assert.equal(el.events.length, before + 1);
  assert.equal(ev.type, "hass-more-info");
  assert.equal(ev.detail.entityId, "sensor.paris_uv");
  // The more-info opens on the dashboard's entry, closing it lands back on the dashboard with nothing left behind.
  assert.equal(history.index, start);
  const ha = haDialog(history);
  ha.open();
  ha.close();
  assert.equal(history.index, start);
  assert.equal(history.state?.weatherPlusPopup, undefined);
  assert.equal(el._popup, null);
  // Only once: a later back does not open it again.
  el._onClick({ composedPath: () => [{ dataset: { action: "popup" } }] });
  history.back();
  history.flush();
  assert.equal(el.events.length, before + 1);
  assert.equal(doc.body.children.length, 0);
});

test("full screen detail: the keyboard opens an entity the same way; without the popup's history entry, at once", () => {
  const el = card();
  const doc = lib.document;
  const history = lib.window.history;
  history.flush();
  el._onClick({ composedPath: () => [{ dataset: { action: "popup" } }] });
  const before = el.events.length;
  doc.listeners.keydown({ key: "Enter", composedPath: () => morePath("weather.paris") });
  assert.equal(doc.body.children.length, 0);
  history.flush();
  assert.equal(el.events.at(-1).detail.entityId, "weather.paris");
  assert.equal(el.events.length, before + 1);
  // Its entry replaced by something else: no back to wait for, the more-info opens straight away.
  el._onClick({ composedPath: () => [{ dataset: { action: "popup" } }] });
  history.replaceState({ other: true }, "");
  el._onClick({ composedPath: () => morePath("sensor.paris_uv") });
  assert.equal(doc.body.children.length, 0);
  assert.equal(el.events.length, before + 2);
  assert.equal(el.events.at(-1).detail.entityId, "sensor.paris_uv");
  history.back();
  history.flush();
  assert.equal(el.events.length, before + 2);
});

test("full screen detail: a dialog opened over it and closed leaves it open; the back button still closes it", () => {
  const el = card();
  const doc = lib.document;
  const history = lib.window.history;
  history.flush();
  el._onClick({ composedPath: () => [{ dataset: { action: "popup" } }] });
  // Any Home Assistant dialog over the full screen (a shortcut, another card): closing it comes back to its entry.
  const ha = haDialog(history);
  ha.open();
  ha.close();
  assert.equal(doc.body.children.length, 1);
  assert.equal(history.state.weatherPlusPopup, true);
  // The back button leaves its entry: it closes.
  history.back();
  history.flush();
  assert.equal(doc.body.children.length, 0);
  assert.equal(el._popup, null);
});

test("full screen detail: stays open when the dashboard moves the card (masonry columns), closes once it is gone", () => {
  const el = card();
  const doc = lib.document;
  const history = lib.window.history;
  history.flush();
  el.isConnected = true;
  el._onClick({ composedPath: () => [{ dataset: { action: "popup" } }] });
  // The masonry view detaches every card and attaches it again when its column count changes (rotation, resize).
  el.isConnected = false;
  el.disconnectedCallback();
  el.isConnected = true;
  el.connectedCallback();
  lib.timers.run();
  history.flush();
  assert.equal(doc.body.children.length, 1);
  assert.equal(history.state.weatherPlusPopup, true);
  // Attached again later than a first detach: a second detach still closes it once the card stays away.
  el.isConnected = false;
  el.disconnectedCallback();
  assert.equal(doc.body.children.length, 1);
  lib.timers.run();
  assert.equal(doc.body.children.length, 0);
  assert.equal(el._popup, null);
  history.flush();
  assert.equal(history.state?.weatherPlusPopup, undefined);
  // Removed for good while closed: nothing left to do.
  el.disconnectedCallback();
  lib.timers.run();
  assert.equal(doc.body.children.length, 0);
});

test("night scenes: the moon with every condition, night-toned clouds", () => {
  for (const cond of ["rainy", "pouring", "lightning-rainy", "snowy", "hail", "cloudy", "fog", "windy", "windy-variant"]) {
    const night = lib.wxSceneSvg(cond, true, { age: 10 });
    assert.match(night, /class="moon"/, cond);
    assert.doesNotMatch(lib.wxSceneSvg(cond, false), /class="moon"/, cond);
  }
  // Rain at night: the moon behind the top cloud, drawn before it, and the cloud in a night tone.
  const rain = lib.wxSceneSvg("rainy", true, { age: 10 });
  assert.ok(rain.indexOf('class="moon"') < rain.indexOf('class="cloud'));
  assert.match(rain, /fill="url\(#wx-cm\)"/);
  assert.match(lib.wxSceneSvg("lightning-rainy", true), /fill="url\(#wx-ck\)"/);
  assert.doesNotMatch(lib.wxSceneSvg("rainy", false), /#wx-c[nmk]\)/);
});

// The mock's rain arrives a quarter of an hour in, and rebuilds the card (see the rain tests): left out where the
// clock moves for something else.
const dryHass = (lang = "en") => makeHass(lang, { "sensor.paris_next_rain": { "1_hour_forecast": null } });

test("minute tick: a rebuild only when something displayed moved, not sixty times an hour", () => {
  const D = lib.window.Date;
  const shift = (ms) => {
    const T = NOON.getTime() + ms;
    lib.window.Date = class extends D {
      constructor(...a) {
        super(...(a.length ? a : [T]));
      }
      static now() {
        return T;
      }
    };
  };
  try {
    const el = card({}, dryHass());
    let renders = 0;
    const render = el._render.bind(el);
    el._render = () => {
      renders++;
      render();
    };
    // An hour of ticks: only the hour rollover re-renders, the sun moves along its arc in place.
    for (let min = 1; min <= 60; min++) {
      shift(min * 60000);
      el._update();
    }
    assert.ok(renders >= 1, "the hour rollover re-renders");
    assert.ok(renders <= 2, `rebuilt ${renders} times in an hour`);
  } finally {
    lib.window.Date = D;
  }
});

test("discovery: invalidated when a tracked entity disappears, even with the state count unchanged", () => {
  const h = makeHass();
  const el = card({}, h);
  assert.equal(el._entities().uv, "sensor.paris_uv");
  // One entity removed, another added in the same update: same count, same registry object.
  const h2 = { ...h, states: { ...h.states } };
  delete h2.states["sensor.paris_uv"];
  h2.states["sensor.somewhere_else"] = { entity_id: "sensor.somewhere_else", state: "1", attributes: {} };
  el.hass = h2;
  assert.notEqual(el._entities().uv, "sensor.paris_uv");
});

const WX_LANGS = ["en", "fr", "de", "es", "sr", "sr-Latn", "it", "nl", "pt", "pl", "ro", "da", "sv", "bg", "ru", "uk", "hu", "sk", "cs", "sl", "lv", "el", "ja"];

test("i18n parity: every language has exactly the keys and placeholders of en, and no empty label", () => {
  const en = lib.WX_I18N.en;
  const vars = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
  assert.deepEqual(Object.keys(lib.WX_I18N).sort(), [...WX_LANGS].sort(), "dictionaries");
  assert.deepEqual(Object.keys(lib.WX_CARDINALS).sort(), [...WX_LANGS].sort(), "compass points");
  for (const lang of WX_LANGS) {
    const t = lib.WX_I18N[lang];
    assert.ok(t, lang);
    assert.deepEqual(Object.keys(t).sort(), Object.keys(en).sort(), lang);
    for (const k of Object.keys(en)) {
      assert.equal(typeof t[k], "string", `${lang}.${k}`);
      assert.ok(t[k].trim(), `${lang}.${k} is empty`);
      assert.deepEqual(vars(t[k]), vars(en[k]), `${lang}.${k}`);
    }
    assert.equal(lib.WX_CARDINALS[lang].length, 16, `${lang} cardinals`);
    assert.ok(lib.WX_CARDINALS[lang].every((c) => c.trim()), `${lang} cardinals not empty`);
  }
});

test("editor: the language option lists every dictionary", () => {
  const editor = lib.document.createElement("weather-plus-card-editor");
  editor.setConfig({});
  editor.hass = makeHass();
  const find = (schema) => {
    for (const s of schema) {
      if (s.name === "language") return s;
      const inner = s.schema && find(s.schema);
      if (inner) return inner;
    }
    return null;
  };
  const options = find(editor._schema("en")).selector.select.options;
  assert.deepEqual(Array.from(options, (o) => o.value), ["", ...WX_LANGS]);
  const labels = Object.fromEntries(options.map((o) => [o.value, o.label]));
  assert.equal(labels.it, "Italiano");
  assert.equal(labels.nl, "Nederlands");
  assert.equal(labels.pt, "Português (Portugal)");
  assert.equal(labels.pl, "Polski");
  assert.equal(labels.ro, "Română");
  assert.equal(labels.uk, "Українська");
  assert.equal(labels.el, "Ελληνικά");
  assert.equal(labels.ja, "日本語");
});

test("i18n: the full language when it has a dictionary, else the part before the dash, else English", () => {
  const lang = (l) => lib.wxLang({}, { language: l });
  assert.equal(lang("fr-FR"), "fr");
  assert.equal(lang("de-CH"), "de");
  assert.equal(lang("sr-Latn"), "sr-Latn");
  assert.equal(lang("sr"), "sr");
  assert.equal(lang("it-IT"), "it");
  assert.equal(lang("nl-BE"), "nl");
  assert.equal(lang("pt"), "pt");
  assert.equal(lang("pt-BR"), "pt", "Brazilian Portuguese falls back on European Portuguese");
  assert.equal(lang("pl-PL"), "pl");
  assert.equal(lang("ro-RO"), "ro");
  assert.equal(lang("sv-FI"), "sv");
  assert.equal(lang("ru-RU"), "ru");
  assert.equal(lang("el-GR"), "el");
  assert.equal(lang("ja"), "ja");
  assert.equal(lang("ja-JP"), "ja");
  assert.equal(lang("ko"), "en");
  assert.equal(lang("constructor"), "en");
  assert.equal(lib.wxLang({ language: "sr-Latn" }, { language: "fr" }), "sr-Latn", "the card's language comes first");
});

test("i18n: Intl gets pt-PT for Portuguese, the full Home Assistant locale, and the card's language first", () => {
  const loc = (config, hass) => lib.wxIntlLang(config, hass);
  assert.equal(loc({}, { language: "pt" }), "pt-PT", "pt alone is European Portuguese");
  assert.equal(loc({}, { language: "pt", locale: { language: "pt" } }), "pt-PT");
  assert.equal(loc({}, { language: "pt-BR" }), "pt-BR", "Brazilian Portuguese keeps its formats");
  assert.equal(loc({}, { language: "fr", locale: { language: "fr-CA" } }), "fr-CA");
  assert.equal(loc({ language: "pt" }, { language: "fr" }), "pt-PT", "the card's language comes first");
  assert.equal(loc({ language: "de" }, { language: "pt-BR" }), "de");
  assert.equal(loc({}, { language: "sr-Latn" }), "sr-Latn");
  assert.equal(loc({}, { language: "ko" }), "en");
  const h = html(card({}, makeHass("pt")));
  assert.ok(!/de (jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)\./.test(h), "no Brazilian dates");
});

test("i18n: Serbian, Cyrillic and Latin, is picked from the Home Assistant language", () => {
  assert.match(html(card({}, makeHass("sr"))), /Прогноза/);
  assert.match(html(card({}, makeHass("sr-Latn"))), /Prognoza/);
  assert.equal(lib.wxBearing("sr", 90).label, "И");
  assert.equal(lib.wxBearing("sr-Latn", 225).label, "JZ");
});

test("i18n: German and Spanish are picked from the Home Assistant language", () => {
  assert.match(html(card({}, makeHass("de"))), /Vorhersage|Wetter/);
  assert.match(html(card({}, makeHass("es"))), /Previsión|Tiempo/);
  assert.equal(lib.wxBearing("de", 90).label, "O");
  assert.equal(lib.wxBearing("es", 270).label, "O");
});

test("i18n: Italian, Dutch, Portuguese and Polish are picked from the Home Assistant language", () => {
  assert.match(html(card({}, makeHass("it"))), /Previsioni/);
  assert.match(html(card({}, makeHass("nl"))), /Verwachting/);
  assert.match(html(card({}, makeHass("pt"))), /Previsão/);
  assert.match(html(card({}, makeHass("pl"))), /Prognoza/);
  assert.equal(lib.wxBearing("it", 270).label, "O");
  assert.equal(lib.wxBearing("nl", 135).label, "ZO");
  assert.equal(lib.wxBearing("pt", 225).label, "SO");
  assert.equal(lib.wxBearing("pl", 315).label, "NW");
});

test("i18n: the 12 languages added in 1.9.8 are picked from the Home Assistant language", () => {
  const want = {
    ro: /Prognoză/,
    da: /Prognose/,
    sv: /Prognos/,
    bg: /Прогноза/,
    ru: /Прогноз/,
    uk: /Прогноз/,
    hu: /Előrejelzés/,
    sk: /Predpoveď/,
    cs: /Předpověď/,
    sl: /Napoved/,
    lv: /Prognoze/,
    el: /Πρόγνωση/,
  };
  for (const [lang, re] of Object.entries(want)) assert.match(html(card({}, makeHass(lang))), re, lang);
  assert.equal(lib.wxBearing("da", 90).label, "Ø");
  assert.equal(lib.wxBearing("ru", 225).label, "ЮЗ");
  assert.equal(lib.wxBearing("hu", 270).label, "Ny");
  assert.equal(lib.wxBearing("cs", 45).label, "SV");
  assert.equal(lib.wxBearing("lv", 135).label, "DA");
  assert.equal(lib.wxBearing("el", 0).label, "Β");
});

test("full screen detail: an update rewrites the card inside the sheet, keeping its scroll and the hourly strip's", () => {
  const el = card();
  el._onClick({ composedPath: () => [{ dataset: { action: "popup" } }] });
  const root = lib.document.body.children[0].shadowRoot;
  const before = root.innerHTML;
  // The browser's parts: replacing the card's markup scrolls the sheet back to the top and resets the hourly strip.
  const strip = { scrollLeft: 0 };
  const sheet = { scrollTop: 640, setAttribute(k, v) { this[k] = v; } };
  const cardEl = {
    className: "",
    set innerHTML(v) {
      this.html = v;
      sheet.scrollTop = 0;
      strip.scrollLeft = 0;
    },
  };
  strip.scrollLeft = 180;
  root.querySelectorAll = (sel) => (sel === ".hscroll" ? [strip] : []);
  el._popupParts = { color: { textContent: "" }, sheet, card: cardEl };
  el.hass = makeHass("en", { "weather.paris": { temperature: 19 } });
  assert.equal(root.innerHTML, before, "the backdrop and the sheet are not rebuilt");
  assert.match(cardEl.html, /<span class="val">19<small>/);
  assert.equal(cardEl.className, "popup");
  assert.equal(sheet.scrollTop, 640);
  assert.equal(strip.scrollLeft, 180);
  assert.match(el._popupParts.color.textContent, /--wx-color/);
  el._closePopup();
  assert.equal(el._popupParts, null);
});

test("sun.sun: its elevation and azimuth do not rebuild the card, the minute tick moves the sun in place", () => {
  const D = lib.window.Date;
  const shift = (ms) => {
    const T = NOON.getTime() + ms;
    lib.window.Date = class extends D {
      constructor(...a) {
        super(...(a.length ? a : [T]));
      }
      static now() {
        return T;
      }
    };
  };
  try {
    const el = card({ sections: ["sun"] });
    let renders = 0;
    const render = el._render.bind(el);
    el._render = () => {
      renders++;
      render();
    };
    for (let i = 1; i <= 5; i++) el.hass = makeHass("en", { "sun.sun": { elevation: 30 + i, azimuth: 200 + i } });
    assert.equal(renders, 0, "sun attributes rebuilt the card");
    // A sun section whose svg records the patched positions.
    const attrs = {};
    const node = (name) => ({ setAttribute: (k, v) => (attrs[`${name}.${k}`] = v) });
    const svg = { querySelector: () => node("done"), querySelectorAll: () => [node("glow"), node("dot")] };
    el.shadowRoot.querySelector = (sel) => (sel === ".sun svg" ? svg : null);
    for (let min = 1; min <= 45; min++) {
      shift(min * 60000);
      el._update();
    }
    assert.ok(renders <= 1, `rebuilt ${renders} times in 45 minutes`);
    assert.match(attrs["done.d"], /^M24 56Q/);
    assert.equal(attrs["glow.cx"], attrs["dot.cx"]);
    assert.ok(attrs["dot.cy"] != null);
  } finally {
    lib.window.Date = D;
  }
});

test("discovery: a configured entity that does not exist does not re-run it on every update", () => {
  const h = makeHass();
  const el = card({ entities: { uv: "sensor.does_not_exist" } }, h);
  const ent = el._entities();
  assert.equal(ent.uv, "sensor.does_not_exist");
  // A state change: same registry, same count.
  el.hass = { ...h, states: { ...h.states, "weather.paris": { ...h.states["weather.paris"], state: "rainy" } } };
  assert.equal(el._entities(), ent);
});

test("forecasts: a late event of the previous subscription does not land in the new entity's", () => {
  const h = makeHass();
  const cbs = [];
  h.connection.subscribeMessage = (cb, msg) => {
    cbs.push([cb, msg]);
    return Promise.resolve(() => {});
  };
  const el = card({}, h);
  const old = cbs.find(([, msg]) => msg.forecast_type === "daily")[0];
  el._subKey = null;
  el._subscribe();
  const fresh = el._fc;
  old({ forecast: [{ datetime: "2000-01-01", temperature: 99 }] });
  assert.equal(el._fc, fresh);
  assert.equal(fresh.daily, undefined);
});

test("daily forecast: a day without temperatures gets no bar instead of NaN %", () => {
  const h = makeHass();
  h.forecasts.daily = h.forecasts.daily.map((d, i) => (i === 1 ? Object.fromEntries(Object.entries(d).filter(([k]) => k !== "temperature" && k !== "templow")) : d));
  const out = html(card({ sections: ["daily"] }, h));
  assert.doesNotMatch(out, /NaN/);
  assert.equal((out.match(/class="fill"/g) || []).length, (out.match(/class="drow"/g) || []).length - 1);
});

test("scene: the raw condition is escaped in its class", () => {
  const h = makeHass();
  h.states["weather.paris"] = { ...h.states["weather.paris"], state: 'odd"<x>' };
  assert.doesNotMatch(html(card({}, h)), /c-odd"/);
});

test("pressure trend: a refresh with the same trend does not rebuild the card; a changed or lost trend does", async () => {
  const D = lib.window.Date;
  const shift = (ms) => {
    const T = NOON.getTime() + ms;
    lib.window.Date = class extends D {
      constructor(...a) {
        super(...(a.length ? a : [T]));
      }
      static now() {
        return T;
      }
    };
  };
  try {
    const h = dryHass();
    const el = card({}, h);
    await tick();
    assert.match(html(el), /class="chip trend up"/);
    let renders = 0;
    const render = el._render.bind(el);
    el._render = () => {
      renders++;
      render();
    };
    // Every 15 minutes the history is fetched again; the same +2.8 hPa leaves the card (and its animations) alone.
    shift(16 * 60000);
    el._update();
    await tick();
    assert.equal(h.apiCalls.length, 2, "the history is fetched again after 15 minutes");
    assert.equal(renders, 0, "an unchanged trend rebuilt the card");
    // The pressure fell: the new trend is shown.
    h.callApi = () => Promise.resolve([[{ state: "1016" }, { state: "1012" }]]);
    shift(32 * 60000);
    el._update();
    await tick();
    assert.equal(renders, 1);
    assert.match(html(el), /class="chip trend down"/);
    // The history no longer has two points: the trend chip goes away.
    h.callApi = () => Promise.resolve([[{ state: "unavailable" }]]);
    shift(48 * 60000);
    el._update();
    await tick();
    assert.equal(renders, 2);
    assert.doesNotMatch(html(el), /class="chip trend/);
    // A failed request keeps the card as it is.
    let failed = 0;
    h.callApi = () => {
      failed++;
      return Promise.reject(new Error("offline"));
    };
    el._trendAt -= 15 * 60000; // due again, without reaching the hour rollover
    el._update();
    await tick();
    assert.equal(failed, 1);
    assert.equal(renders, 2);
  } finally {
    lib.window.Date = D;
  }
});

// Météo-France counts the minutes of its `1_hour_forecast` from `forecast_time_ref`, not from now.
const rainAt = (refMinutesAgo, forecast) =>
  makeHass("en", {
    "sensor.paris_next_rain": {
      forecast_time_ref: refMinutesAgo == null ? undefined : new Date(NOON.getTime() - refMinutesAgo * 60000).toISOString(),
      ...(forecast ? { "1_hour_forecast": forecast } : {}),
    },
  });
const RAIN_15 = { "0 min": "Temps sec", "5 min": "Temps sec", "10 min": "Temps sec", "15 min": "Pluie forte", "20 min": "Temps sec" };

test("rain in the next hour: the minutes count from the forecast's reference time, cells already gone are dropped", () => {
  const el = card({}, rainAt(7, RAIN_15));
  assert.match(html(el), /Heavy rain in 8 min/);
  const r = el._rainModel(el._entities());
  // 0 min (14:03-14:08) is gone; 5 min (14:08-14:13) is half gone: it starts now and lasts 3 min.
  assert.deepEqual(
    JSON.parse(JSON.stringify(r.segments.filter((s) => !s.na).map((s) => [s.min, s.span, s.level]))),
    [
      [0, 3, 0],
      [3, 5, 0],
      [8, 5, 3],
      [13, 40, 0],
    ],
  );
  // The 7 minutes past the end of the forecast stay blank, so the bar still lines up with its 0-60 min ticks.
  assert.deepEqual(
    JSON.parse(JSON.stringify(r.segments.filter((s) => s.na).map((s) => s.span))),
    [7],
  );
  assert.equal(r.segments.reduce((n, s) => n + s.span, 0), 60);
  // Raining: "stopping in" counts from now as well.
  assert.match(html(card({}, rainAt(7, { "0 min": "Pluie faible", "5 min": "Pluie faible", "10 min": "Pluie faible", "15 min": "Temps sec" }))), /Light rain now, stopping in 8 min/);
});

test("rain in the next hour: no or an invalid reference time counts from now, a stale forecast shows no rain bar", () => {
  assert.match(html(card({}, rainAt(null, RAIN_15))), /Heavy rain in 15 min/);
  const bad = makeHass("en", { "sensor.paris_next_rain": { forecast_time_ref: "unknown", "1_hour_forecast": RAIN_15 } });
  assert.match(html(card({}, bad)), /Heavy rain in 15 min/);
  // A reference in the future (a clock ahead of the server's) does not count backwards.
  assert.match(html(card({}, rainAt(-3, RAIN_15))), /Heavy rain in 15 min/);
  // An hour and more old: nothing of it is left to show.
  const stale = card({}, rainAt(75, RAIN_15));
  assert.doesNotMatch(html(stale), /rainbar|Heavy rain/);
  assert.equal(stale._rainModel(stale._entities()), null);
});

test("rain in the next hour: the minute tick updates the text and the bar in place, a rebuild only when the rain starts", () => {
  const D = lib.window.Date;
  const shift = (ms) => {
    const T = NOON.getTime() + ms;
    lib.window.Date = class extends D {
      constructor(...a) {
        super(...(a.length ? a : [T]));
      }
      static now() {
        return T;
      }
    };
  };
  const createElement = lib.document.createElement;
  try {
    const el = mount(lib, "weather-plus-mini-card", {}, makeHass());
    let renders = 0;
    const render = el._render.bind(el);
    el._render = () => {
      renders++;
      render();
    };
    assert.match(html(el), /Heavy rain in 15 min/);
    // The rain texts and the rain bar's cells (keyed by their forecast minute) record what is patched.
    const texts = [{ textContent: "" }, { textContent: "" }];
    const segs = ["0", "5", "10", "15", "20", "25", "35", "45", "55"].map((k) => ({
      dataset: { k },
      style: {},
      attrs: {},
      setAttribute(n, v) {
        this.attrs[n] = v;
      },
      remove() {
        this.removed = true;
      },
    }));
    const bar = {
      querySelectorAll: (sel) => (sel === ".seg" ? segs.filter((s) => !s.removed) : []),
      appendChild(n) {
        segs.push(n);
      },
    };
    lib.document.createElement = () => ({
      style: {},
      attrs: {},
      setAttribute(n, v) {
        this.attrs[n] = v;
        if (n === "data-k") this.dataset = { k: v };
      },
    });
    el.shadowRoot.querySelectorAll = (sel) => (sel === ".rain-text" ? texts : []);
    el.shadowRoot.querySelector = (sel) => (sel === ".rainbar" ? bar : null);
    shift(7 * 60000);
    el._update();
    assert.equal(renders, 0, "the minute tick rebuilt the card");
    assert.deepEqual(
      texts.map((t) => t.textContent),
      ["Heavy rain in 8 min", "Heavy rain in 8 min"],
    );
    // 0 min is gone, 5 min has 3 minutes left, a blank end of 7 minutes keeps the bar on its ticks.
    assert.ok(segs[0].removed);
    assert.equal(segs[1].style.flex, "3");
    assert.match(segs[3].attrs.title, /^8 min/);
    assert.equal(segs.length, 10);
    assert.equal(segs[9].attrs.class, "seg na");
    assert.equal(segs[9].style.flex, "7");
    // The next minute resizes that blank end instead of adding another.
    shift(8 * 60000);
    el._update();
    assert.equal(segs.length, 10);
    assert.equal(segs[9].style.flex, "8");
    assert.equal(texts[0].textContent, "Heavy rain in 7 min");
    // The rain arriving changes the icon and the layout: one rebuild.
    shift(16 * 60000);
    el._update();
    assert.equal(renders, 1);
    assert.match(html(el), /Heavy rain now, stopping in 39 min/);
  } finally {
    lib.document.createElement = createElement;
    lib.window.Date = D;
  }
});

test("refresh: asks every integration of the card for fresh data, one entity at a time", async () => {
  const hass = makeHass("fr");
  const el = card({}, hass);
  let out = html(el);
  assert.match(out, /data-action="refresh" title="Actualiser"/);
  assert.match(out, /data-action="refresh".*data-action="popup"/);
  const click = () => el._onClick({ composedPath: () => [{ dataset: { action: "refresh" } }] });
  click();
  assert.equal(el._refreshing, true);
  // A second click while it runs does nothing.
  click();
  const calls = hass.calls.filter(([d, s]) => d === "homeassistant" && s === "update_entity").map(([, , data]) => data.entity_id);
  assert.ok(calls.every((id) => id in hass.states));
  assert.ok(calls.includes("weather.paris") && calls.includes("sensor.paris_uv"));
  assert.equal(new Set(calls).size, calls.length);
  // Turning at least a moment, then idle again.
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(el._refreshing, true);
  lib.timers.run();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(el._refreshing, false);
  // Rendered while refreshing: the busy button.
  el._refreshing = true;
  el._sig = null;
  el._update();
  out = html(el);
  assert.match(out, /data-action="refresh" title="Actualisation…" aria-label="Actualisation…" data-busy="1"/);
});

test("refresh: one failing entity doesn't stop the others", async () => {
  const hass = makeHass();
  const seen = [];
  hass.callService = (_domain, _service, data) => {
    seen.push(data.entity_id);
    return data.entity_id === "weather.paris" ? Promise.reject(new Error("boom")) : Promise.resolve();
  };
  const el = card({}, hass);
  const done = el._refresh();
  lib.timers.run();
  await new Promise((resolve) => setImmediate(resolve));
  lib.timers.run();
  await done;
  assert.ok(seen.length > 1 && seen.includes("weather.paris"));
  assert.equal(el._refreshing, false);
});

test("refresh: where the button shows", () => {
  assert.doesNotMatch(html(card({ refresh: false })), /data-action="refresh"/);
  // Unavailable weather: refreshing is the way to retry.
  assert.match(html(card({}, makeHass("en", { "weather.paris": { state: "unavailable" } }))), /data-action="refresh"/);
  // Compact mini card: its two buttons only; unfolded, the refresh button too.
  const mini = mount(lib, "weather-plus-mini-card", {}, makeHass());
  assert.doesNotMatch(html(mini), /data-action="refresh"/);
  mini._onClick({ detail: 1, composedPath: () => [{ dataset: { action: "zoom" } }] });
  assert.match(html(mini), /data-action="refresh".*data-action="popup".*data-action="zoom"/);
  // The full screen detail, beside its close button.
  const el = card();
  el._onClick({ composedPath: () => [{ dataset: { action: "popup" } }] });
  assert.match(lib.document.body.children.at(-1).shadowRoot.innerHTML, /data-action="refresh".*data-action="close"/);
  el._closePopup();
  // The editor offers it.
  const editor = lib.document.createElement("weather-plus-card-editor");
  editor.setConfig({});
  editor.hass = makeHass();
  assert.ok(JSON.stringify(editor._schema("en")).includes('"name":"refresh"'));
});

// The card's CSS rules that switch the animations off, as [selector, media] pairs.
const animationOff = (css) => {
  const rules = [];
  const re = /(@media[^{]*\{)?\s*([^{}@]+)\{[^{}]*animation:\s*none\s*!important[^{}]*\}/g;
  for (const m of css.matchAll(re)) for (const sel of m[2].split(",")) rules.push([sel.trim(), (m[1] || "").trim()]);
  return rules;
};

test("refresh: with animations: false the busy icon still turns, the rest of the card stays still", () => {
  const el = card({ animations: false });
  el._refreshing = true;
  el._sig = null;
  el._update();
  const out = el.shadowRoot.innerHTML;
  assert.match(out, /<ha-card class="still">/);
  assert.match(out, /class="zoom refresh"[^>]*data-busy="1"[^>]*><ha-icon icon="mdi:refresh"><\/ha-icon><\/button>/);
  const css = [...out.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join("\n");
  assert.match(css, /\.refresh\[data-busy\] ha-icon \{ animation: wx-spin/);
  const still = animationOff(css).filter(([sel]) => sel.startsWith("ha-card.still"));
  assert.ok(still.length, "animations: false still stops the card's animations");
  // Every "still" rule that reaches all descendants leaves the busy refresh icon (a button > ha-icon) out.
  for (const [sel] of still) {
    if (sel.endsWith("::before")) continue;
    assert.match(sel, /:not\(\.refresh > ha-icon\)/, `${sel} stops the refresh spinner`);
  }
  // The system's reduce motion setting still stops everything, the spinner included.
  assert.ok(animationOff(css).some(([sel, media]) => sel === "ha-card *" && /prefers-reduced-motion: reduce/.test(media)));
});

test("refresh: the folded mini card shows it when the weather is unavailable, as the README says", () => {
  const mini = mount(lib, "weather-plus-mini-card", {}, makeHass("en", { "weather.paris": { state: "unavailable" } }));
  assert.match(html(mini), /data-action="refresh"/);
  assert.doesNotMatch(html(mount(lib, "weather-plus-mini-card", { refresh: false }, makeHass("en", { "weather.paris": { state: "unavailable" } }))), /data-action="refresh"/);
});

test("reduced motion: the system setting stops the card's transitions too, not only its animations", () => {
  const css = lib.WX_STYLES;
  const m = css.match(/@media \(prefers-reduced-motion: reduce\) \{ ha-card \* \{([^}]*)\} \}/);
  assert.ok(m, "a reduced motion rule for the card");
  assert.match(m[1], /animation: none !important/);
  assert.match(m[1], /transition: none !important/);
});

test("i18n: Serbian warning pill agrees with the neuter « upozorenje », Cyrillic and Latin", () => {
  const storm = { "sensor.75_weather_alert": { state: "Orange", Orages: "Orange", "Vent violent": "Jaune" } };
  const pill = (lang, changes) => html(card({}, makeHass(lang, changes))).match(/<span class="stt">([^<]*)<\/span>/)[1];
  assert.equal(pill("sr-Latn", storm), "Narandžasto upozorenje");
  assert.equal(pill("sr", storm), "Наранџасто упозорење");
  const yellow = { "sensor.75_weather_alert": { state: "Jaune", Orages: "Jaune" } };
  assert.equal(pill("sr-Latn", yellow), "Žuto upozorenje");
  assert.equal(pill("sr", yellow), "Жуто упозорење");
  const red = { "sensor.75_weather_alert": { state: "Rouge", Orages: "Rouge" } };
  assert.equal(pill("sr-Latn", red), "Crveno upozorenje");
  assert.equal(pill("sr", red), "Црвено упозорење");
  // The phenomenon chips keep their own adjective.
  assert.match(html(card({}, makeHass("sr-Latn", storm))), /narandžasti/);
});

test("Météo-France warnings read the same in English (Home Assistant 2026.12) as in French", () => {
  const fr = { "sensor.75_weather_alert": { state: "Orange", Orages: "Orange", "Vent violent": "Jaune" } };
  const en = { "sensor.75_weather_alert": { state: "orange", Orages: "orange", "Vent violent": "yellow" } };
  // The same card but for the ids of its SVG gradients (one per card)
  const out = (lang, changes) => html(card({}, makeHass(lang, changes))).replace(/wx\d+-/g, "wx-");
  for (const lang of ["en", "fr"]) assert.equal(out(lang, en), out(lang, fr));
  const green = { "sensor.75_weather_alert": { state: "green", "Vent violent": "green", Orages: "green" } };
  assert.equal(out("en", green), out("en", { "sensor.75_weather_alert": { state: "Vert", "Vent violent": "Vert", Orages: "Vert" } }));
});

test("i18n: the lightning strikes follow each language's plural rules (1, 2, 5, 21, 22)", () => {
  const strikes = (lang, n) => {
    const out = html(
      card(
        {},
        makeHass(lang, {
          "sensor.blitzortung_lightning_counter": { state: n },
          "sensor.blitzortung_lightning_distance": { state: "unknown" },
        }),
      ),
    );
    return out.match(new RegExp(`${lib.WX_I18N[lang].lightning_count.replace("{s}", "([^<]*)")}<`))[1];
  };
  const cases = {
    en: ["1 strike", "2 strikes", "5 strikes", "21 strikes", "22 strikes"],
    fr: ["1 impact", "2 impacts", "5 impacts", "21 impacts", "22 impacts"],
    sr: ["1 удар", "2 удара", "5 удара", "21 удар", "22 удара"],
    "sr-Latn": ["1 udar", "2 udara", "5 udara", "21 udar", "22 udara"],
    pl: ["1 uderzenie", "uderzenia: 2", "uderzenia: 5", "uderzenia: 21", "uderzenia: 22"],
    pt: ["1 descarga", "2 descargas", "5 descargas", "21 descargas", "22 descargas"],
    ru: ["1 удар", "удары: 2", "удары: 5", "21 удар", "удары: 22"],
    uk: ["1 удар", "удари: 2", "удари: 5", "21 удар", "удари: 22"],
    cs: ["1 úder", "údery: 2", "údery: 5", "údery: 21", "údery: 22"],
    lv: ["1 spēriens", "spērieni: 2", "spērieni: 5", "21 spēriens", "spērieni: 22"],
    bg: ["1 удар", "2 удара", "5 удара", "21 удара", "22 удара"],
    ja: ["1回", "2回", "5回", "21回", "22回"],
  };
  for (const [lang, want] of Object.entries(cases)) {
    assert.deepEqual(
      [1, 2, 5, 21, 22].map((n) => strikes(lang, n)),
      want,
      lang,
    );
  }
  // Every language has a singular for 1.
  for (const lang of Object.keys(lib.WX_I18N)) assert.doesNotMatch(strikes(lang, 1), /^\D*$/, lang);
});

// ── Warning banner (warning_entities) ──
const WARN = {
  "binary_sensor.meteoalarm": {
    state: "on",
    awareness_level: "3; orange; Severe",
    awareness_type: "1; Wind",
    headline: "Orange Wind Warning for Bas-Rhin",
    severity: "Severe",
  },
  "sensor.berlin_current_warning_level": {
    state: 2,
    warning_count: 2,
    warning_1_name: "STURMBÖEN",
    warning_1_level: 1,
    warning_1_headline: "Amtliche WARNUNG vor STURMBÖEN",
    warning_2_name: "STARKREGEN",
    warning_2_level: 3,
    warning_2_headline: "Amtliche UNWETTERWARNUNG vor HEFTIGEM STARKREGEN",
  },
  "sensor.nws_alerts": {
    state: 2,
    Alerts: [
      { Event: "Severe Thunderstorm Warning", Headline: "Severe Thunderstorm Warning issued", Severity: "Severe" },
      { Event: "Heat Advisory", Severity: "Minor" },
    ],
  },
};
const WARN_IDS = Object.keys(WARN);

test("warning banner: Meteoalarm, DWD and NWS warnings with their level and title, the highest first", () => {
  const h = makeHass("en", WARN);
  const list = lib.wxWarnings(h, WARN_IDS);
  assert.deepEqual(
    JSON.parse(JSON.stringify(list.map((w) => [w.entity, w.level, w.title]))),
    [
      ["sensor.berlin_current_warning_level", 4, "Amtliche UNWETTERWARNUNG vor HEFTIGEM STARKREGEN"],
      ["binary_sensor.meteoalarm", 3, "Orange Wind Warning for Bas-Rhin"],
      ["sensor.nws_alerts", 3, "Severe Thunderstorm Warning"],
      ["sensor.berlin_current_warning_level", 2, "Amtliche WARNUNG vor STURMBÖEN"],
      ["sensor.nws_alerts", 2, "Heat Advisory"],
    ],
  );
  assert.equal(list.find((w) => w.entity === "binary_sensor.meteoalarm").icon, "mdi:weather-windy");
  assert.equal(list.find((w) => w.entity === "sensor.nws_alerts").icon, "mdi:weather-lightning");

  const el = card({ warning_entities: WARN_IDS }, h);
  const out = html(el);
  assert.match(out, /<div class="warnings" role="status" aria-label="Alerts">/);
  assert.match(out, /class="warning lvl4" style="--k:#e53935" data-more="sensor\.berlin_current_warning_level"[^>]*title="Amtliche UNWETTERWARNUNG vor HEFTIGEM STARKREGEN · Red warning"/);
  assert.match(out, /class="warning lvl3"[^>]*data-more="binary_sensor\.meteoalarm"/);
  // At most 4 rows on the card, the rest counted.
  assert.equal((out.match(/class="warning lvl/g) || []).length, 4);
  assert.match(out, /<div class="warnings-more">\+1<\/div>/);
  // The banner sits under the header, before the scene; the status pill takes the highest level.
  assert.ok(out.indexOf('class="warnings"') < out.indexOf('class="hero"'));
  assert.match(out, /class="st alert" style="--st-color:#e53935"/);
  // The mini card shows the highest one only.
  const mini = html(mount(lib, "weather-plus-mini-card", { warning_entities: WARN_IDS }, h));
  assert.equal((mini.match(/class="warning lvl/g) || []).length, 1);
  // A click on a row opens its entity.
  el._onClick({ composedPath: () => [{ dataset: { more: "binary_sensor.meteoalarm" } }] });
  assert.equal(el.events.at(-1).detail.entityId, "binary_sensor.meteoalarm");
});

test("warning banner: a source that does not answer is told, not taken for a warning lifted (#114)", () => {
  const away = (over) => makeHass("en", { ...WARN, ...over });
  const gone = { state: "unavailable" };
  const note = /class="warnings-away" data-more="([^"]+)"[\s\S]*?<span>([^<]*)<\/span>/;
  const one = { warning_entities: ["binary_sensor.meteoalarm"] };
  assert.doesNotMatch(html(card(one, away({}))), note);
  // The only source: the warning is not kept, the doubt is told, and nothing says there is no warning.
  const all = html(card(one, away({ "binary_sensor.meteoalarm": gone })));
  assert.deepEqual(all.match(note)?.slice(1), ["binary_sensor.meteoalarm", "Warnings temporarily unavailable"]);
  assert.doesNotMatch(all, /Orange Wind Warning|No weather warning/);
  // One of three: the warnings of the others stay.
  const part = html(card({ warning_entities: WARN_IDS }, away({ "binary_sensor.meteoalarm": gone })));
  assert.equal(part.match(note)?.[2], "Warnings only partly available");
  assert.match(part, /class="warning lvl4"/);
  // Unknown, or missing (a typo, an integration still starting), in the mini card too.
  for (const c of [{ warning_entities: ["sensor.nowhere"] }, { entities: { alert: "sensor.nowhere" } }]) {
    assert.match(html(mount(lib, "weather-plus-mini-card", c, away({}))), note);
  }
  // It answers again, with nothing in force: as usual.
  assert.doesNotMatch(html(card(one, away({ "binary_sensor.meteoalarm": { state: "off" } }))), note);
});

test("alerts section: the detected warning sensor away has its chip, without a line under the header (#114)", () => {
  const out = html(card({ sections: ["alerts"] }, makeHass("en", { "sensor.75_weather_alert": { state: "unavailable" } })));
  assert.match(out, /class="chip "[^>]*data-more="sensor\.75_weather_alert"[\s\S]*?Warnings temporarily unavailable/);
  assert.doesNotMatch(out, /class="warnings-away"/);
});

test("warning banner: hidden without warnings; Météo-France phenomena named in the card's language", () => {
  const quiet = makeHass("en", {
    "binary_sensor.meteoalarm": { state: "off" },
    "sensor.berlin_current_warning_level": { state: 0, warning_count: 0 },
    "sensor.nws_alerts": { state: 0, Alerts: [] },
  });
  assert.doesNotMatch(html(card({ warning_entities: WARN_IDS }, quiet)), /class="warnings"/);
  assert.doesNotMatch(html(card({}, makeHass())), /class="warnings"/);
  // A green awareness level is no warning.
  const green = makeHass("en", { "binary_sensor.meteoalarm": { state: "on", awareness_level: "1; green; Minor", headline: "No special awareness" } });
  assert.doesNotMatch(html(card({ warning_entities: ["binary_sensor.meteoalarm"] }, green)), /class="warnings"/);
  // The mock's Météo-France sensor: a yellow wind warning.
  const fr = html(card({ warning_entities: ["sensor.75_weather_alert"], language: "fr" }, makeHass("fr")));
  assert.match(fr, /class="warning lvl2"[^>]*><ha-icon icon="mdi:weather-windy"><\/ha-icon><span class="wt">Vigilance vent violent<\/span>/);
  // A change of a warning entity rebuilds the card.
  const h = makeHass("en", WARN);
  const el = card({ warning_entities: ["binary_sensor.meteoalarm"] }, h);
  assert.match(html(el), /Orange Wind Warning/);
  el.hass = { ...h, states: { ...h.states, "binary_sensor.meteoalarm": { entity_id: "binary_sensor.meteoalarm", state: "off", attributes: {} } } };
  assert.doesNotMatch(html(el), /class="warnings"/);
  // The editor drops an emptied list.
  assert.deepEqual(JSON.parse(JSON.stringify(lib.wxCleanConfig({ warning_entities: [] }, { sections: [] }))), {});
});

test("warning banner: GeoSphere Austria level sensors, its counts skipped, and the alerts section agrees (#64)", () => {
  const h = makeHass("en", {
    "binary_sensor.meteoalarm_home": { state: "on", awareness_level: "3; orange; Severe", awareness_type: "1; Wind", headline: "Sturmwarnung", event: "Sturm" },
    "sensor.home_warnstufe": { state: "orange", device_class: "enum", options: ["none", "yellow", "orange", "red"], type: "storm", level: "orange", start: "2026-11-18T10:00:00+00:00", end: "2026-11-19T06:00:00+00:00", warning_id: 7 },
    "sensor.home_aktive_warnungen": { state: "3", state_class: "measurement", unit_of_measurement: "warnings" },
    "sensor.home_vorwarnstufe": { state: "yellow", device_class: "enum", type: "black_ice", level: "yellow", warning_id: 8 },
    "sensor.home_vorwarnungen": { state: "2", state_class: "measurement", unit_of_measurement: "warnings" },
    "sensor.quiet_warnstufe": { state: "none", device_class: "enum" },
  });
  const ids = ["binary_sensor.meteoalarm_home", "sensor.home_vorwarnstufe", "sensor.home_vorwarnungen", "sensor.home_warnstufe", "sensor.home_aktive_warnungen", "sensor.quiet_warnstufe"];
  const list = lib.wxWarnings(h, ids);
  // The orange storm from GeoSphere is Meteoalarm's orange wind: shown once; the counts are no warning.
  assert.deepEqual(
    JSON.parse(JSON.stringify(list.map((w) => [w.entity, w.level, w.ph, w.icon]))),
    [
      ["binary_sensor.meteoalarm_home", 3, "wind", "mdi:weather-windy"],
      ["sensor.home_vorwarnstufe", 2, "snow_ice", "mdi:weather-snowy-heavy"],
    ],
  );
  // Without Meteoalarm, GeoSphere's storm is a wind warning named in the card's language.
  const geo = lib.wxWarnings(h, ["sensor.home_warnstufe"]);
  assert.equal(geo[0].ph, "wind");
  const el = card({ warning_entities: ["sensor.home_warnstufe"] }, h);
  assert.match(html(el), /class="warning lvl3"[^>]*><ha-icon icon="mdi:weather-windy"><\/ha-icon><span class="wt">[^<]+<\/span>/);
  assert.doesNotMatch(html(el), /<span class="wt">Orange warning<\/span>/);
  // The alerts section (here the detected alert entity, all green) no longer says "no weather warning" while the
  // banner shows one; it still does without one.
  const green = { "sensor.75_weather_alert": { state: "Vert", "Vent violent": "Vert", Orages: "Vert" } };
  const geoGreen = makeHass("en", { ...green, "sensor.home_warnstufe": { state: "orange", device_class: "enum", type: "storm", level: "orange" } });
  assert.doesNotMatch(html(card({ warning_entities: ["sensor.home_warnstufe"] }, geoGreen)), /No weather warning/);
  const geoQuiet = makeHass("en", { ...green, "sensor.home_warnstufe": { state: "none", device_class: "enum" } });
  assert.match(html(card({ warning_entities: ["sensor.home_warnstufe"] }, geoQuiet)), /No weather warning/);
});

test("pause: the animations stop off-screen or in a hidden tab, and go on after", () => {
  const observers = [];
  lib.window.IntersectionObserver = class {
    constructor(cb) {
      this.cb = cb;
      this.targets = [];
      observers.push(this);
    }
    observe(el) {
      this.targets.push(el);
    }
    disconnect() {
      this.disconnected = true;
    }
  };
  try {
    const el = card();
    el.connectedCallback();
    const io = observers.at(-1);
    assert.deepEqual(io.targets, [el]);
    assert.equal(el.hasAttribute("paused"), false);
    io.cb([{ isIntersecting: false }]);
    assert.equal(el.hasAttribute("paused"), true);
    io.cb([{ isIntersecting: true }]);
    assert.equal(el.hasAttribute("paused"), false);
    lib.document.hidden = true;
    lib.document.listeners.visibilitychange();
    assert.equal(el.hasAttribute("paused"), true);
    lib.document.hidden = false;
    lib.document.listeners.visibilitychange();
    assert.equal(el.hasAttribute("paused"), false);
    // Detached: the observer and the listener go.
    el.disconnectedCallback();
    assert.equal(io.disconnected, true);
    assert.equal(lib.document.listeners.visibilitychange, undefined);
    el._closePopup();
  } finally {
    delete lib.window.IntersectionObserver;
    lib.document.hidden = false;
  }
  // The style pauses every animation of the card under [paused].
  assert.match(lib.WX_STYLES, /:host\(\[paused\]\) ha-card \*, :host\(\[paused\]\) ha-card \*::before \{ animation-play-state: paused !important; \}/);
});

test("minute tick: attached again without being detached, the card keeps a single timer", () => {
  const live = new Set();
  let next = 1;
  const { setInterval: si, clearInterval: ci } = lib.window;
  lib.window.setInterval = () => {
    const id = next++;
    live.add(id);
    return id;
  };
  lib.window.clearInterval = (id) => live.delete(id);
  try {
    const el = card();
    el.connectedCallback();
    el.connectedCallback();
    assert.equal(live.size, 1);
    el.disconnectedCallback();
    assert.equal(live.size, 0);
    el._closePopup();
  } finally {
    lib.window.setInterval = si;
    lib.window.clearInterval = ci;
  }
});

// ── Wind rose ────────────────────────────────────────────────────────────────
// A weather station's wind sensors (Netatmo-like), kept out of the mock home.
const STATION = {
  "sensor.garden_wind_direction": { state: "250", device_class: "wind_direction", unit_of_measurement: "°" },
  "sensor.garden_wind_speed": { state: "18", device_class: "wind_speed", unit_of_measurement: "km/h" },
  "sensor.garden_gust_speed": { state: "34", device_class: "wind_speed", unit_of_measurement: "km/h" },
};
// The station's history: 6 hours from the WSW at 12 km/h, then 2 calm hours, then 4 hours from the N at 35 km/h.
const windHistory = (h) => {
  h.callApi = (method, path) => {
    h.apiCalls.push([method, path]);
    if (!path.includes("wind")) return Promise.resolve([[{ state: "1011.2" }, { state: "1014" }]]);
    const start = Date.parse(decodeURIComponent(path.split("/")[2].split("?")[0]));
    const at = (hr) => new Date(start + hr * 3600000).toISOString();
    return Promise.resolve([
      [{ entity_id: "sensor.garden_wind_speed", state: "12", last_changed: at(-1) }, { state: "0", last_changed: at(6) }, { state: "35", last_changed: at(8) }],
      [{ entity_id: "sensor.garden_wind_direction", state: "250", last_changed: at(-2) }, { state: "0", last_changed: at(8) }],
    ]);
  };
  return h;
};

test("wind rose: time-weighted sectors by speed class, calm apart", () => {
  const H = 3600000;
  const r = lib.wxWindRose([[0, 250], [8 * H, 0]], [[0, 12], [6 * H, 0], [8 * H, 35]], 0, 12 * H, "km/h");
  const pct = (x) => Math.round(x * 100);
  assert.equal(pct(r.calm), 17);
  // 250° falls in WSW (sector 11), 12 km/h in the 6–20 class; the north at 35 km/h in 29–39.
  assert.equal(pct(r.bins[11][1]), 50);
  assert.equal(pct(r.bins[0][3]), 33);
  assert.equal(r.speeds, true);
  // m/s: 3.6 km/h each; without speeds, one class and no calm.
  assert.deepEqual([...lib.wxWindRose([[0, 90]], null, 0, H, "m/s").bins[4]], [1]);
  assert.equal(lib.wxWindRose([], null, 0, H, "m/s"), null);
  assert.deepEqual([...lib.wxWindLegend("en", "m/s")], ["< 1.7", "1.7–5.6", "5.6–8.1", "8.1–10.8", "10.8–13.9", "13.9+"]);
});

test("wind rose: off by default, from the station's history when the section is on", async () => {
  const off = makeHass("en", STATION);
  card({}, off);
  assert.ok(!off.apiCalls.some(([, p]) => p.includes("wind")));
  const h = windHistory(makeHass("en", STATION));
  const el = card({ sections: ["wind"], wind_hours: 12 }, h);
  const call = h.apiCalls.find(([, p]) => p.includes("wind"))[1];
  assert.match(call, /filter_entity_id=sensor\.garden_wind_direction,sensor\.garden_wind_speed&minimal_response&no_attributes$/);
  assert.ok(Date.now() - Date.parse(decodeURIComponent(call.split("/")[2].split("?")[0])) >= 12 * 3600000 - 1000);
  await tick();
  const out = html(el);
  assert.match(out, /class="section enter s-wind/);
  assert.match(out, /Wind rose<\/span><span class="wper">Last 12 h<\/span>/);
  assert.match(out, /<span class="wspeed">18<small>km\/h<\/small><\/span><span class="wdir">.*<b>WSW<\/b>/);
  assert.match(out, /gusts 34 km\/h.*Mostly from WSW · 50 %.*Calm 17 %/);
  // Round rings: 50 % in steps of 20 %, up to 60 %.
  assert.match(out, /class="rl"[^>]*>20 %<.*class="rl"[^>]*>60 %</);
  assert.match(out, /data-more="sensor\.garden_wind_direction"/);
  assert.match(out, /class="wunit">km\/h<.*&lt; 6.*6–20.*50\+/);
  // A new reading does not rebuild the card (the marker and the text are patched in place, see _patchWind).
  const sig = el._sig;
  el.hass = { ...h, states: { ...h.states, "sensor.garden_wind_direction": { ...h.states["sensor.garden_wind_direction"], state: "90" } } };
  assert.equal(el._sig, sig);
  assert.equal(el._windNow(el._entities()).b.label, "E");
});

test("wind rose: the weather entity's history without a station; overrides by role", async () => {
  const h = makeHass("fr");
  // No station: the mock home's one is taken away.
  for (const id of Object.keys(h.states)) if (id.startsWith("sensor.garden_")) delete h.states[id];
  h.callApi = (method, path) => {
    h.apiCalls.push([method, path]);
    if (!path.includes("significant_changes_only")) return Promise.resolve([]);
    return Promise.resolve([[{ entity_id: "weather.paris", last_updated: "2000-01-01T00:00:00Z", attributes: { wind_bearing: 180, wind_speed: 22 } }]]);
  };
  const el = card({ sections: ["wind"] }, h);
  assert.ok(h.apiCalls.some(([, p]) => /filter_entity_id=weather\.paris&significant_changes_only=0$/.test(p)));
  await tick();
  assert.match(html(el), /24 dernières heures.*Dominant : S · 100 %/);
  const ent = lib.wxResolve(makeHass("en", STATION), "weather.paris", { wind_speed: "sensor.garden_gust_speed" }, { wind: true });
  assert.equal(ent.wind.direction, "sensor.garden_wind_direction");
  assert.equal(ent.wind.speed, "sensor.garden_gust_speed");
  assert.equal(ent.wind.gust, "sensor.garden_gust_speed");
  assert.ok(!("wind_speed" in ent));
});

// ── A section on its own (#59) ───────────────────────────────────────────────
test("standalone section: no header, no weather now, only the sections asked for", () => {
  const el = card({ sections: ["sun"], show_header: false, show_current: false });
  const out = html(el);
  assert.ok(!/class="banner|class="header|class="hero|data-action="popup"|data-action="refresh"/.test(out), out.slice(0, 400));
  assert.match(out, /^<ha-card><div class="section (enter )?s-sun">/);
  assert.deepEqual({ ...el.getGridOptions() }, { columns: 12, min_columns: 6 });
  // The header alone hidden: the weather now keeps its scene.
  const hero = html(card({ sections: ["sun"], show_header: false }));
  assert.match(hero, /^<ha-card><div class="hero"><div data-more="weather\.paris"><div class="scene/);
  assert.deepEqual({ ...card({ show_header: false }).getGridOptions() }, { columns: 12, min_columns: 9 });
});

test("standalone section: the mini card keeps its header and its weather now; the editor offers both options", () => {
  const out = html(mount(lib, "weather-plus-mini-card", { show_header: false, show_current: false }, makeHass()));
  assert.match(out, /class="banner/);
  assert.match(out, /data-action="zoom"/);
  const names = (tag) => {
    const editor = lib.document.createElement(`${tag}-editor`);
    editor.setConfig({});
    editor.hass = makeHass();
    return JSON.stringify(editor._schema("en"));
  };
  assert.match(names("weather-plus-card"), /"show_header".*"show_current"/);
  assert.ok(!/show_header|show_current/.test(names("weather-plus-mini-card")));
  assert.deepEqual(JSON.parse(JSON.stringify(lib.wxCleanConfig({ show_header: true, show_current: false }, { show_header: true, show_current: true }))), { show_current: false });
});

// ── A weather station's illuminance and solar radiation (#80) ───────────────
const LIGHT = {
  "sensor.living_room_motion_illuminance": { state: "320", device_class: "illuminance", unit_of_measurement: "lx" },
  "sensor.ws90_illuminance": { state: "45230", device_class: "illuminance", unit_of_measurement: "lx" },
  "sensor.ws90_solar_radiation": { state: "612.4", device_class: "irradiance", unit_of_measurement: "W/m²" },
};

test("light: the station's illuminance and solar radiation, an indoor lux sensor left out", () => {
  const ent = lib.wxResolve(makeHass("en", LIGHT), "weather.paris");
  assert.equal(ent.illuminance, "sensor.ws90_illuminance");
  assert.equal(ent.irradiance, "sensor.ws90_solar_radiation");
  const indoor = makeHass("en", { "sensor.living_room_motion_illuminance": LIGHT["sensor.living_room_motion_illuminance"] });
  assert.equal(lib.wxResolve(indoor, "weather.paris").illuminance, undefined);
  // Set by hand, any lux sensor is used.
  assert.equal(lib.wxResolve(indoor, "weather.paris", { illuminance: "sensor.living_room_motion_illuminance" }).illuminance, "sensor.living_room_motion_illuminance");
});

test("light: chips in the weather now, lux past 1 000 in klx, none without a sensor", () => {
  const out = html(card({}, makeHass("en", LIGHT)));
  assert.match(out, /data-more="sensor\.ws90_illuminance"[^>]*>.*?45\.2 klx/);
  assert.match(out, /data-more="sensor\.ws90_solar_radiation"[^>]*>.*?612 W\/m²/);
  const low = html(card({}, makeHass("en", { "sensor.ws90_illuminance": { state: "850", device_class: "illuminance", unit_of_measurement: "lx" } })));
  assert.match(low, />850 lx</);
  assert.ok(!/klx|W\/m²/.test(html(card())));
  const off = html(card({}, makeHass("en", { ...LIGHT, "sensor.ws90_illuminance": { state: "unavailable", device_class: "illuminance", unit_of_measurement: "lx" } })));
  assert.ok(!/ws90_illuminance/.test(off));
});

test("light: the editor picks both sensors under entities", () => {
  const editor = lib.document.createElement("weather-plus-card-editor");
  editor.setConfig({});
  editor.hass = makeHass();
  const group = editor._schema("en").find((s) => s.type === "expandable" && s.name === "entities");
  assert.equal(JSON.stringify(group.schema.slice(-2).map((s) => [s.name, s.selector.entity.device_class])), JSON.stringify([["illuminance", "illuminance"], ["irradiance", "irradiance"]]));
  assert.equal(group.title, "Weather station");
});

test("light: a new reading does not rebuild the card, a chip showing or hiding does", () => {
  const h = makeHass("en", LIGHT);
  const el = card({}, h);
  let renders = 0;
  const render = el._render.bind(el);
  el._render = () => {
    renders++;
    render();
  };
  const set = (id, state) => {
    h.states = { ...h.states, [id]: { ...h.states[id], state } };
    el.hass = h;
  };
  for (const v of ["45000", "45900", "47310"]) set("sensor.ws90_illuminance", v);
  set("sensor.ws90_solar_radiation", "640");
  // No rebuild: the chips are patched in place (checked in a browser by layout-shift.test.mjs).
  assert.equal(renders, 0);
  set("sensor.ws90_illuminance", "unavailable");
  assert.equal(renders, 1);
  assert.ok(!/klx/.test(html(el)));
});

test("light: lux written as a word, a role turned off with false", () => {
  const h = makeHass("en", { ...LIGHT, "sensor.ws90_illuminance": { state: "12500", device_class: "illuminance", unit_of_measurement: "lux" } });
  assert.match(html(card({}, h)), />12\.5 klx</);
  const ent = lib.wxResolve(h, "weather.paris", { illuminance: false, pollen: false, uv: false });
  assert.equal(ent.illuminance, undefined);
  assert.equal(ent.uv, undefined);
  assert.equal(ent.pollen.length, 0);
  assert.equal(ent.irradiance, "sensor.ws90_solar_radiation");
  const out = html(card({ entities: { illuminance: false } }, h));
  assert.ok(!/klx/.test(out) && /W\/m²/.test(out));
  assert.equal(JSON.stringify(lib.wxCleanConfig({ entities: { illuminance: false, uv: "" } }, {}).entities), '{"illuminance":false}');
});

// ── A local outdoor thermometer and hygrometer (#94) ─────────────────────────
const LOCAL = {
  "sensor.garden_temperature": { state: "12.3", device_class: "temperature", unit_of_measurement: "°C" },
  "sensor.garden_humidity": { state: "58", device_class: "humidity", unit_of_measurement: "%" },
};
const LOCAL_CFG = { entities: { temperature: "sensor.garden_temperature", humidity: "sensor.garden_humidity" } };
const mini = (config = {}, hass = makeHass()) => mount(lib, "weather-plus-mini-card", config, hass);

test("local sensors: never detected, the weather entity's readings by default", () => {
  const h = makeHass("en", LOCAL);
  const ent = lib.wxResolve(h, "weather.paris");
  assert.equal(ent.temperature, undefined);
  assert.equal(ent.humidity, undefined);
  const out = html(card({}, h));
  assert.match(out, /class="val">17\.4<small>°C/);
  assert.match(out, />72 %</);
});

test("local sensors: their readings in place of the weather entity's, full and mini card", () => {
  const h = makeHass("en", LOCAL);
  const out = html(card(LOCAL_CFG, h));
  assert.match(out, /class="val">12\.3<small>°C/);
  assert.ok(!/17\.4/.test(out));
  // The humidity chip opens its sensor, the big temperature still the weather entity (its forecast).
  assert.match(out, /data-more="sensor\.garden_humidity"[^>]*>.*?58 %/);
  assert.match(out, /class="big" data-more="weather\.paris"/);
  assert.ok(!/>72 %</.test(out));
  assert.match(html(mini(LOCAL_CFG, h)), /class="val">12\.3<small>°C/);
});

test("local sensors: unavailable, unknown, invalid or out of range fall back to the weather entity", () => {
  for (const [t, hum] of [
    ["unavailable", "unknown"],
    ["abc", "140"],
    ["", "-3"],
  ]) {
    const h = makeHass("en", {
      "sensor.garden_temperature": { ...LOCAL["sensor.garden_temperature"], state: t },
      "sensor.garden_humidity": { ...LOCAL["sensor.garden_humidity"], state: hum },
    });
    const out = html(card(LOCAL_CFG, h));
    assert.match(out, /class="val">17\.4<small>°C/, t);
    assert.match(out, />72 %</, hum);
    assert.ok(!/garden_humidity/.test(out), hum);
  }
  // A sensor that does not exist (renamed, removed).
  assert.match(html(card({ entities: { temperature: "sensor.gone" } })), /class="val">17\.4<small>°C/);
});

test("local sensors: a °F sensor on a °C card and a °C sensor on a °F card are converted", () => {
  assert.equal(lib.wxTempIn(50, "°F", "°C"), 10);
  assert.equal(lib.wxTempIn(10, "°C", "°F"), 50);
  assert.equal(Math.round(lib.wxTempIn(283.15, "K", "°C") * 100) / 100, 10);
  // No unit, or an unknown one: taken as the card's.
  assert.equal(lib.wxTempIn(12, undefined, "°C"), 12);
  assert.equal(lib.wxTempIn(12, "°C", "°C"), 12);
  const f = makeHass("en", { "sensor.garden_temperature": { state: "54.5", device_class: "temperature", unit_of_measurement: "°F" } });
  assert.match(html(card(LOCAL_CFG, f)), /class="val">12\.5<small>°C/);
  const onF = makeHass("en", LOCAL);
  onF.states["weather.paris"] = { ...onF.states["weather.paris"], attributes: { ...onF.states["weather.paris"].attributes, temperature: 63.3, temperature_unit: "°F" } };
  assert.match(html(card(LOCAL_CFG, onF)), /class="val">54\.1<small>°F/);
});

test("local sensors: the editor picks both in the weather station group, the YAML keeps only what is set", () => {
  const editor = lib.document.createElement("weather-plus-mini-card-editor");
  editor.setConfig({});
  editor.hass = makeHass();
  const group = editor._schema("en").find((s) => s.type === "expandable" && s.name === "entities");
  const names = group.schema.map((s) => [s.name, s.selector.entity.device_class]);
  assert.deepEqual(JSON.parse(JSON.stringify(names.slice(0, 2))), [
    ["temperature", "temperature"],
    ["humidity", "humidity"],
  ]);
  assert.equal(lib.WX_I18N.fr.ed_temperature, "Température extérieure");
  assert.equal(JSON.stringify(lib.wxCleanConfig({ entities: { temperature: "sensor.garden_temperature", humidity: "" } }, {}).entities), '{"temperature":"sensor.garden_temperature"}');
});

test("local sensors: a reading that does not change what the card shows does not rebuild it", () => {
  const h = makeHass("en", LOCAL);
  const el = card(LOCAL_CFG, h);
  let renders = 0;
  const render = el._render.bind(el);
  el._render = () => {
    renders++;
    render();
  };
  const set = (id, state) => {
    h.states = { ...h.states, [id]: { ...h.states[id], state } };
    el.hass = h;
  };
  set("sensor.garden_temperature", "12.31");
  set("sensor.garden_humidity", "58.2");
  assert.equal(renders, 0);
  set("sensor.garden_temperature", "12.6");
  assert.equal(renders, 1);
  assert.match(html(el), /class="val">12\.6<small>/);
  set("sensor.garden_humidity", "unavailable");
  assert.equal(renders, 2);
  assert.match(html(el), />72 %</);
});

test("charter: no filled button — an outline on a see-through face, the full screen close button included", () => {
  const css = `${lib.WX_STYLES}\n${lib.WX_POPUP_STYLES}`;
  // Every rule that styles a button of the card (outside of hover), except those posed on the illustrated banner
  // (frosted face kept), leaves its face see-through.
  for (const [, sel, body] of css.matchAll(/([^{}]*(?:\.close|\.zoom|\.btn)[^{}]*)\{([^}]*)\}/g)) {
    if (/:hover|\.banner/.test(sel)) continue;
    const bg = body.match(/background(?:-color)?:\s*([^;]+)/);
    if (bg) assert.equal(bg[1].trim(), "transparent", `${sel.trim()} is filled: ${bg[1]}`);
  }
  const close = lib.WX_POPUP_STYLES.match(/\.close \{([^}]*)\}/)[1];
  assert.match(close, /border: 1px solid color-mix\(in srgb, var\(--primary-text-color, #212121\) 18%, transparent\)/);
  assert.match(close, /box-sizing: border-box/);
});

test("#96: restore numbered characters on load and save without changing order or input", () => {
  const sections = [{ ..."wind" }, "daily", { ..."hourly" }, { ..."rain" }, { ..."sun" }];
  const expected = ["wind", "daily", "hourly", "rain", "sun"];
  assert.deepEqual(Array.from(card({ sections })._config.sections), expected);
  const editor = lib.document.createElement("weather-plus-card-editor");
  editor.setConfig({ sections });
  editor.hass = makeHass();
  assert.deepEqual(Array.from(editor._form.data.sections), expected);
  editor._valueChanged({ stopPropagation() {}, detail: { value: { sections } } });
  assert.deepEqual(Array.from(editor.events.at(-1).detail.config.sections), expected);
  assert.deepEqual(sections[0], { ..."wind" });
  const other = { ..."wind", extra: true };
  assert.equal(lib.wxCleanConfig({ sections: [other] }, {}).sections[0], other);
});

const bresser = () => {
  const sensors = {
    "sensor.station_temperature": { state: "12", device_class: "temperature" },
    "sensor.station_ressenti": { state: "50", device_class: "temperature", unit_of_measurement: "°F" },
    "sensor.station_humidite": { state: "65", device_class: "humidity" },
    "sensor.station_point_de_rosee": { state: "6.5", device_class: "temperature" },
    "sensor.station_vent_vitesse": { state: "4", device_class: "wind_speed", unit_of_measurement: "m/s" },
    "sensor.station_vent_rafales": { state: "36", device_class: "wind_speed", unit_of_measurement: "km/h" },
    "sensor.station_vent_direction": { state: "E" },
    "sensor.station_indoor_temperature": { state: "23", device_class: "temperature" },
  };
  const h = makeHass("en", sensors);
  for (const id of Object.keys(sensors)) h.entities[id].device_id = "bresser";
  return h;
};

test("current station: one device, mixed units, live wind without rose, provider left intact", () => {
  const h = bresser();
  const el = card({}, h);
  const m = el._model();
  assert.equal(m.temp, 12);
  assert.equal(m.humidity, 65);
  assert.equal(m.feels, 10);
  assert.equal(m.dewPoint, 6.5);
  assert.match(html(el), /Dew point.*6\.5°/);
  assert.equal(m.currentWind.b.deg, 90);
  assert.equal(m.currentWind.gust, 10);
  assert.match(html(el), /4 m\/s E/);
  assert.equal(m.cond, "partlycloudy");
  assert.equal(m.a.temperature, 17.4);
  assert.equal(m.a.wind_speed, 18);
  assert.ok(!h.apiCalls.some(([, path]) => path.includes("wind")));
  const id = "sensor.station_vent_vitesse";
  el.hass = { ...h, states: { ...h.states, [id]: { ...h.states[id], state: "7" } } };
  assert.match(html(el), /7 m\/s E/);
});

test("current station: aliases, disabled detection and per-field fallback", () => {
  const h = bresser();
  h.states["sensor.station_ressenti"].state = "unknown";
  h.states["sensor.station_vent_vitesse"].state = "unavailable";
  h.states["weather.paris"].attributes.dew_point = 2;
  const entities = { wind_bearing: "sensor.station_vent_direction", wind_gust_speed: "sensor.station_vent_rafales", dew_point: false };
  const el = card({ entities, sections: ["wind"] }, h);
  const m = el._model();
  assert.equal(m.ent.wind.direction, entities.wind_bearing);
  assert.equal(m.ent.wind.gust, entities.wind_gust_speed);
  assert.equal(m.feels, 15.6);
  assert.equal(m.dewPoint, 2);
  assert.equal(m.currentWind.speed, 18);
  assert.equal(m.currentWind.gust, 36);
  assert.equal(m.currentWind.unit, "km/h");
  assert.equal(m.currentWind.b.label, "E");
});

test("current station: ambiguous devices require a selection, no borrowing missing roles", () => {
  const h = bresser();
  for (const key of ["temperature", "vent_vitesse", "humidite"]) {
    const id = "sensor.other_" + key;
    h.states[id] = h.states["sensor.station_" + key];
    h.entities[id] = { entity_id: id, device_id: "other" };
  }
  assert.equal(lib.wxResolve(h, "weather.paris").temperature, undefined);
  const ent = lib.wxResolve(h, "weather.paris", { temperature: "sensor.other_temperature" });
  assert.equal(ent.humidity, "sensor.other_humidite");
  assert.equal(ent.currentWind.speed, "sensor.other_vent_vitesse");
  assert.equal(ent.currentWind.direction, undefined);
  assert.equal(ent.dew_point, undefined);
});
