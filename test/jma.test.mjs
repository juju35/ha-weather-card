// Japan Meteorological Agency, through the JMA Weather integration (https://github.com/glockpete/ha-jma): rain in the
// next hour, weather warnings, and the Japanese translation.
import assert from "node:assert/strict";
import { test } from "node:test";
import { makeHass, NOON } from "./hass.mjs";
import { load, mount } from "./load.mjs";

const lib = load(NOON);
const html = (el) => el.shadowRoot.innerHTML.replace(/<style>[\s\S]*?<\/style>/g, "");
const card = (config = {}, hass = makeHass()) => mount(lib, "weather-plus-card", config, hass);
const plain = (x) => JSON.parse(JSON.stringify(x));

const RAIN = "sensor.jma_tokyo_rain_next_hour";
const OUTLOOK = "sensor.jma_tokyo_rain_outlook";
const WARN = "sensor.jma_tokyo_warning_level";

// The sensors of the JMA integration without the mock's Météo-France ones.
const jma = (lang = "en", changes = {}, { keepFrance = false } = {}) => {
  const h = makeHass(lang, changes);
  if (!keepFrance) {
    delete h.states["sensor.paris_next_rain"];
    delete h.states["sensor.75_weather_alert"];
  }
  return h;
};

// `rain_next_hour`: 13 frames, every 5 minutes from `age` minutes ago; a band of null is a frame that could not be read.
const series = (bands, age = 0) =>
  bands.map((band, i) => ({ time: new Date(NOON.getTime() + (i * 5 - age) * 60000).toISOString(), minutes: i * 5, band, mmh_upper: band ? band * 5 : 0 }));
const bands = (fill, ...at) => {
  const out = Array(13).fill(fill);
  for (const [i, b] of at) out[i] = b;
  return out;
};
const rainHass = (list, age = 0, lang = "en") =>
  jma(lang, { [RAIN]: { state: Math.max(0, ...list.map((b) => b || 0)), unit_of_measurement: "mm/h", series: series(list, age), minutes_to_rain: null, raining_now: false } });
const rainOf = (list, age = 0) => {
  const el = card({}, rainHass(list, age));
  return { el, model: el._rainModel(el._entities()), out: html(el) };
};
const cells = (model) => plain(model.segments.map((s) => [s.k, s.min, s.span, s.level, !!s.na]));

// `warning_level`: 0 nothing in force, else the highest JMA level (2 advisory … 5 emergency warning).
const W = (phenomenon, level, extra = {}) => ({ code: "21", phenomenon, level, status: "発表", name_ja: `${phenomenon}注意報`, name_en: `${phenomenon} advisory`, data_type: "VPWW54", report_time: "2026-12-24T03:00:00+00:00", ...extra });
const warnState = (state, warnings, extra = {}) => ({
  [WARN]: { state, state_class: "measurement", area: "130010", area_name: "東京", jma_url: "https://www.jma.go.jp/bosai/warning/", warnings, headline: null, report_time: "2026-12-24T03:00:00+00:00", area_missing: false, unknown_codes: [], ...extra },
});
const warnHass = (state, warnings, lang = "en", extra = {}) => jma(lang, warnState(state, warnings, extra));

// The chips of the page: [classes, tooltip, icon, text].
const chips = (out) =>
  [...out.matchAll(/<span class="chip ([^"]*)"([^>]*)><ha-icon icon="([^"]*)"><\/ha-icon><span class="ct">([^<]*)<\/span>/g)].map((m) => [m[1], m[2].match(/title="([^"]*)"/)?.[1], m[3], m[4]]);
const alertChips = (out) => chips(out).filter(([cls, , , text]) => /(^| )lvl\d/.test(cls) || text === "No weather warning");

// ── Discovery ──
test("jma discovery: the rain and the warning sensors are found by their attributes", () => {
  const h = jma("en", { ...warnState(0, []), [RAIN]: { state: 0, series: series(bands(0)) } });
  const ent = lib.wxResolve(h, "weather.paris");
  assert.equal(ent.next_rain, RAIN);
  assert.equal(ent.alert, WARN);
});

test("jma discovery: the hourly rain outlook (no minutes) is not the rain of the next hour", () => {
  const outlook = [0, 1, 2].map((i) => ({ time: new Date(NOON.getTime() + i * 3600000).toISOString(), band: i, mmh_upper: i * 5 }));
  const h = jma("en", { [OUTLOOK]: { state: 1, series: outlook } });
  assert.equal(lib.wxResolve(h, "weather.paris").next_rain, undefined);
  // Both sensors: the one with the minutes.
  const both = jma("en", { [OUTLOOK]: { state: 1, series: outlook }, [RAIN]: { state: 0, series: series(bands(0)) } });
  assert.equal(lib.wxResolve(both, "weather.paris").next_rain, RAIN);
  // A series that is not a list, or entries without a band, are not it either.
  assert.equal(lib.wxResolve(jma("en", { [RAIN]: { state: 0, series: "none" } }), "weather.paris").next_rain, undefined);
  assert.equal(lib.wxResolve(jma("en", { [RAIN]: { state: 0, series: [{ minutes: 0 }, null] } }), "weather.paris").next_rain, undefined);
});

test("jma discovery: Météo-France keeps priority, and the entities override takes either", () => {
  const h = jma("en", { ...warnState(2, [W("dry", 2)]), [RAIN]: { state: 0, series: series(bands(0)) } }, { keepFrance: true });
  const ent = lib.wxResolve(h, "weather.paris");
  assert.equal(ent.next_rain, "sensor.paris_next_rain");
  assert.equal(ent.alert, "sensor.75_weather_alert");
  const over = lib.wxResolve(h, "weather.paris", { next_rain: RAIN, alert: WARN });
  assert.equal(over.next_rain, RAIN);
  assert.equal(over.alert, WARN);
  const el = card({ entities: { next_rain: RAIN, alert: WARN } }, h);
  assert.match(html(el), /No rain within the hour/);
  assert.match(html(el), /Dry air · yellow/);
});

// ── Rain in the next hour ──
test("jma rain: dry", () => {
  const { model, out } = rainOf(bands(0));
  assert.equal(model.raining, false);
  assert.equal(model.next, null);
  assert.match(out, /No rain within the hour/);
  assert.equal(model.segments.reduce((n, s) => n + s.span, 0), 60);
  // The frame of minute 60 closes the last cell: it is not one.
  assert.deepEqual(plain(model.segments.map((s) => s.k)), ["0", "5", "10", "15", "20", "25", "30", "35", "40", "45", "50", "55"]);
  assert.match(out, /class="rainbar"/);
});

test("jma rain: rain coming, and raining until", () => {
  const coming = rainOf(bands(0, [3, 3], [4, 4], [5, 1]));
  assert.match(coming.out, /Heavy rain in 15 min/);
  assert.equal(coming.model.next, 15);
  assert.deepEqual(cells(coming.model).slice(2, 7), [["10", 10, 5, 0, false], ["15", 15, 5, 2, false], ["20", 20, 5, 3, false], ["25", 25, 5, 1, false], ["30", 30, 5, 0, false]]);
  const now = rainOf(bands(0, [0, 2], [1, 2], [2, 2]));
  assert.match(now.out, /Light rain now, stopping in 15 min/);
  assert.equal(now.model.raining, true);
  const until = rainOf(bands(1, [2, 0]));
  assert.match(until.out, /Light rain now, stopping in 10 min/);
  assert.match(rainOf(bands(3)).out, /Moderate rain now/);
});

test("jma rain: a forecast 12 minutes old counts from its own time and leaves a blank end", () => {
  const { model, out } = rainOf(bands(0, [5, 3]), 12);
  assert.match(out, /Moderate rain in 13 min/);
  // Frames 0 and 5 are gone, 10 (to 15) is 3 minutes from now; the 12 minutes past the forecast stay blank.
  assert.deepEqual(cells(model).slice(0, 3), [["10", 0, 3, 0, false], ["15", 3, 5, 0, false], ["20", 8, 5, 0, false]]);
  assert.deepEqual(cells(model).at(-2), ["55", 43, 5, 0, false]);
  assert.deepEqual(cells(model).at(-1), ["na", 48, 12, 0, true]);
  assert.equal(model.segments.reduce((n, s) => n + s.span, 0), 60);
  // Stale: nothing of it is left.
  const stale = rainOf(bands(0), 75);
  assert.equal(stale.model, null);
  assert.doesNotMatch(stale.out, /rainbar/);
});

test("jma rain: a frame that could not be read lasts as the one before, the unread end stays blank, none at all hides the section", () => {
  // Minute 5 lasts until the next frame read, minute 20.
  const mid = rainOf(bands(0, [2, null], [3, null], [4, 3]));
  assert.deepEqual(cells(mid.model).slice(0, 3), [["0", 0, 5, 0, false], ["5", 5, 15, 0, false], ["20", 20, 5, 2, false]]);
  assert.equal(mid.model.segments.reduce((n, s) => n + s.span, 0), 60);
  assert.match(mid.out, /Moderate rain in 20 min/);

  // The last frames missing: the bar ends 5 minutes after the last frame read, no invented dry weather after it.
  const tail = rainOf(bands(0, ...[6, 7, 8, 9, 10, 11, 12].map((i) => [i, null])));
  assert.deepEqual(cells(tail.model).at(-2), ["25", 25, 5, 0, false]);
  assert.deepEqual(cells(tail.model).at(-1), ["na", 30, 30, 0, true]);
  assert.equal(tail.model.segments.reduce((n, s) => n + s.span, 0), 60);
  assert.match(tail.out, /class="seg na"/);
  // ... and the minutes that pass add to the blank end.
  const old = rainOf(bands(0, ...[6, 7, 8, 9, 10, 11, 12].map((i) => [i, null])), 7);
  assert.deepEqual(cells(old.model).at(-1), ["na", 23, 37, 0, true]);
  assert.equal(old.model.segments.reduce((n, s) => n + s.span, 0), 60);

  // The first frame missing: the one after it starts at once.
  const head = rainOf(bands(0, [0, null], [1, 2]));
  assert.match(head.out, /Light rain now/);
  assert.equal(head.model.segments.reduce((n, s) => n + s.span, 0), 60);

  const none = rainOf(bands(null));
  assert.equal(none.model, null);
  assert.doesNotMatch(none.out, /rainbar|No rain within the hour/);
});

test("jma rain: the bands on the card's levels", () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7, 8].map(lib.wxJmaRainLevel), [0, 1, 1, 2, 3, 3, 3, 3, 3]);
  assert.equal(lib.wxJmaRainLevel(null), null);
  assert.equal(lib.wxJmaRainLevel(undefined), null);
  assert.equal(lib.wxJmaRainLevel("x"), null);
});

test("jma rain: the mini card and the full card share the same rain", () => {
  const h = rainHass(bands(0, [2, 4]));
  assert.match(html(mount(lib, "weather-plus-mini-card", { sections: ["rain"] }, h)), /Heavy rain in 10 min/);
});

// ── Warnings ──
test("jma warnings: nothing in force is the 'no weather warning' chip", () => {
  const el = card({}, warnHass(0, []));
  const m = el._alertModel(el._entities());
  assert.deepEqual(plain(m), { entity: WARN, level: 1, phenomena: [] });
  assert.deepEqual(alertChips(html(el)).map((c) => c[3]), ["No weather warning"]);
  // Not even when the list still holds a lifted one.
  const lifted = card({}, warnHass(0, [W("dry", 2, { status: "解除" })]));
  assert.deepEqual(plain(lifted._alertModel(lifted._entities()).phenomena), []);
});

test("jma warnings: a lifted warning (解除) in the list of a sensor with others in force is left out, chip and banner", () => {
  const h = warnHass(3, [W("wind", 3), W("dry", 2, { status: "解除" })]);
  const el = card({ warning_entities: [WARN] }, h);
  assert.deepEqual(alertChips(html(el)).map((c) => c[3]), ["Strong wind · orange"]);
  assert.equal((html(el).match(/class="warning lvl/g) || []).length, 1);
  assert.equal(lib.wxWarnings(h, [WARN]).length, 1);
});

test("jma warnings: a dry air advisory is a yellow chip and the pill", () => {
  const el = card({}, warnHass(2, [W("dry", 2, { name_ja: "乾燥注意報", name_en: "Dry air advisory" })]));
  const out = html(el);
  assert.deepEqual(alertChips(out), [["tint lvl2", "Dry air warning · Yellow warning", "mdi:water-percent-alert", "Dry air · yellow"]]);
  assert.match(out, /class="st alert" style="--st-color:#fdd835"[^>]*><span class="dot"><\/span><span class="stt">Yellow warning<\/span>/);
  assert.doesNotMatch(out, /No weather warning/);
});

test("jma warnings: level 3 is orange, levels 4 and 5 are red", () => {
  const level = (n) => {
    const el = card({}, warnHass(n, [W("wind", n)]));
    return [alertChips(html(el))[0][0], el._alertModel(el._entities()).phenomena[0].level, html(el).match(/<span class="stt">([^<]*)</)[1]];
  };
  assert.deepEqual(level(3), ["tint lvl3 pulse", 3, "Orange warning"]);
  assert.deepEqual(level(4), ["tint lvl4 pulse", 4, "Red warning"]);
  assert.deepEqual(level(5), ["tint lvl4 pulse", 4, "Red warning"]);
  // The pill takes the highest of the warnings.
  const mixed = card({}, warnHass(3, [W("dry", 2), W("rain", 3)]));
  assert.match(html(mixed), /<span class="stt">Orange warning<\/span>/);
});

test("jma warnings: two phenomena on one key keep the highest", () => {
  const el = card({}, warnHass(3, [W("snow", 2), W("wind_snow", 3), W("ice_accretion", 2)]));
  assert.deepEqual(plain(el._alertModel(el._entities()).phenomena.map((p) => [p.key, p.level])), [["snow_ice", 3]]);
  assert.deepEqual(alertChips(html(el)).map((c) => c[3]), ["Snow and ice · orange"]);
});

test("jma warnings: the 16 phenomena are named in every language", () => {
  const map = { rain: "rain_flood", landslide: "landslide", tide: "waves", wind: "wind", wind_snow: "snow_ice", snow: "snow_ice", wave: "waves", thunder: "thunderstorm", snow_melting: "snow_ice", fog: "fog", dry: "dry_air", avalanche: "avalanche", cold: "cold_wave", frost: "frost", ice_accretion: "snow_ice", snow_accretion: "snow_ice" };
  assert.equal(Object.keys(map).length, 16);
  for (const lang of Object.keys(lib.WX_I18N)) {
    const t = lib.WX_I18N[lang];
    for (const [phenomenon, key] of Object.entries(map)) {
      const el = card({ language: lang }, warnHass(2, [W(phenomenon, 2)], lang));
      const m = el._alertModel(el._entities());
      assert.equal(m.phenomena.length, 1, `${lang} ${phenomenon}`);
      assert.equal(m.phenomena[0].key, key, `${lang} ${phenomenon}`);
      const chip = alertChips(html(el))[0];
      assert.ok(chip, `${lang} ${phenomenon}`);
      assert.equal(chip[3], t.ph_level.replace("{p}", t[`ph_${key}`]).replace("{l}", t.lvlw_2), `${lang} ${phenomenon}`);
      assert.doesNotMatch(chip[3], /ph_|lvlw_/);
    }
  }
  assert.deepEqual(
    plain(["landslide", "fog", "dry", "frost"].map((p) => [p, lib.wxJmaPhenomenon(p).key, lib.wxJmaPhenomenon(p).icon])),
    [["landslide", "landslide", "mdi:landslide"], ["fog", "fog", "mdi:weather-fog"], ["dry", "dry_air", "mdi:water-percent-alert"], ["frost", "frost", "mdi:snowflake-alert"]],
  );
});

test("jma warnings: the new phenomena do not change how other providers' attributes are read", () => {
  const key = (name) => lib.wxPhenomenon(name)?.key;
  assert.equal(key("Vent violent"), "wind");
  assert.equal(key("fog"), undefined);
  assert.equal(key("frost"), undefined);
  assert.equal(key("dry"), undefined);
  assert.equal(key("landslide"), undefined);
  assert.equal(key("Brouillard"), undefined);
});

test("jma warnings: a phenomenon the card does not know keeps its own name", () => {
  const unknown = W("volcano", 3, { name_ja: "火山警報", name_en: "Volcano warning" });
  const el = card({}, warnHass(3, [unknown]));
  const m = el._alertModel(el._entities());
  assert.equal(m.phenomena.length, 1);
  assert.equal(m.phenomena[0].icon, "mdi:alert");
  assert.deepEqual(alertChips(html(el)).map((c) => [c[2], c[3], c[1]]), [["mdi:alert", "Volcano warning · orange", "Volcano warning · Orange warning"]]);
  const ja = card({ language: "ja" }, warnHass(3, [unknown], "ja"));
  assert.match(html(ja), /火山警報/);
  assert.doesNotMatch(html(ja), /Volcano/);
  // Two unknown ones both stay.
  const two = card({}, warnHass(3, [unknown, W("meteor", 2, { name_en: "Meteor advisory" })]));
  assert.equal(two._alertModel(two._entities()).phenomena.length, 2);
});

test("jma warnings: an unknown or unavailable sensor is no alert at all, never 'no warning'", () => {
  for (const state of ["unknown", "unavailable"]) {
    const el = card({}, warnHass(state, [], "en", { area_missing: true }));
    assert.equal(el._entities().alert, WARN);
    assert.equal(el._alertModel(el._entities()), null);
    assert.doesNotMatch(html(el), /No weather warning/);
    assert.deepEqual(alertChips(html(el)), []);
  }
});

// ── Warning banner ──
test("jma banner: the phenomenon's icon and title in the card's language, two warnings from one sensor both show", () => {
  const list = [W("dry", 2, { name_ja: "乾燥注意報", name_en: "Dry air advisory" }), W("wind", 3, { name_ja: "強風警報", name_en: "Wind warning" })];
  const rows = lib.wxWarnings(warnHass(3, list), [WARN]);
  assert.deepEqual(plain(rows.map((w) => [w.entity, w.level, w.ph, w.icon, w.title])), [
    [WARN, 3, "wind", "mdi:weather-windy", ""],
    [WARN, 2, "dry_air", "mdi:water-percent-alert", ""],
  ]);
  const banner = (lang, config = {}) => html(card({ warning_entities: [WARN], ...config }, warnHass(3, list, lang)));
  const en = banner("en");
  assert.equal((en.match(/class="warning lvl/g) || []).length, 2);
  assert.match(en, /class="warning lvl3"[^>]*><ha-icon icon="mdi:weather-windy"><\/ha-icon><span class="wt">Strong wind warning<\/span>/);
  assert.match(en, /class="warning lvl2"[^>]*><ha-icon icon="mdi:water-percent-alert"><\/ha-icon><span class="wt">Dry air warning<\/span>/);
  assert.match(banner("fr"), /<span class="wt">Vigilance air sec<\/span>/);
  // Japanese: the official name, which says 注意報 / 警報.
  const ja = banner("ja");
  assert.match(ja, /<span class="wt">強風警報<\/span>/);
  assert.match(ja, /<span class="wt">乾燥注意報<\/span>/);
  assert.match(ja, /title="強風警報 · /);
  assert.doesNotMatch(ja, /Strong wind|Dry air/);
  // A click opens the sensor.
  const el = card({ warning_entities: [WARN] }, warnHass(3, list));
  el._onClick({ composedPath: () => [{ dataset: { more: WARN } }] });
  assert.equal(el.events.at(-1).detail.entityId, WARN);
});

test("jma banner: phenomena on one key show once outside Japanese, at their highest level; in Japanese each keeps its official name", () => {
  const list = [W("snow", 2, { name_ja: "大雪注意報" }), W("wind_snow", 3, { name_ja: "風雪警報" }), W("snow_accretion", 2, { name_ja: "着雪注意報" }), W("dry", 2, { name_ja: "乾燥注意報" })];
  const rows = (lang) => lib.wxWarnings(warnHass(3, list, lang), [WARN], lang).map((w) => [w.level, w.ph, w.title]);
  assert.deepEqual(plain(rows("en")), [[3, "snow_ice", ""], [2, "dry_air", ""]]);
  assert.deepEqual(plain(rows("ja")), [[3, "snow_ice", "風雪警報"], [2, "snow_ice", "大雪注意報"], [2, "snow_ice", "着雪注意報"], [2, "dry_air", "乾燥注意報"]]);
});

test("jma banner: an unknown phenomenon is shown under its own name; nothing in force, nothing shown", () => {
  const unknown = W("volcano", 4, { name_ja: "火山警報", name_en: "Volcano warning" });
  const out = html(card({ warning_entities: [WARN] }, warnHass(4, [unknown])));
  assert.match(out, /class="warning lvl4"[^>]*><ha-icon icon="mdi:alert"><\/ha-icon><span class="wt">Volcano warning<\/span>/);
  assert.match(html(card({ warning_entities: [WARN], language: "ja" }, warnHass(4, [unknown], "ja"))), /<span class="wt">火山警報<\/span>/);
  assert.doesNotMatch(html(card({ warning_entities: [WARN] }, warnHass(0, []))), /class="warnings"/);
  assert.doesNotMatch(html(card({ warning_entities: [WARN] }, warnHass("unknown", [], "en", { area_missing: true }))), /class="warnings"/);
  // The chip says nothing twice: with the banner, no "no warning" chip.
  assert.doesNotMatch(html(card({ warning_entities: [WARN] }, warnHass(2, [W("dry", 2)]))), /No weather warning/);
});

test("jma banner: other providers' warnings read as before", () => {
  const h = makeHass("en", { "sensor.nws_alerts": { state: 2, Alerts: [{ Event: "Heat Advisory", Severity: "Minor" }] } });
  assert.deepEqual(plain(lib.wxWarnings(h, ["sensor.nws_alerts"]).map((w) => [w.level, w.title, w.ph, w.icon])), [[2, "Heat Advisory", "heat_wave", "mdi:thermometer-high"]]);
  // A list of `warnings` of another integration has no JMA keys: still the generic reading.
  const other = makeHass("en", { "sensor.other_warnings": { state: 1, warnings: [{ title: "Gale warning", level: 3 }] } });
  assert.deepEqual(plain(lib.wxWarnings(other, ["sensor.other_warnings"]).map((w) => [w.level, w.title])), [[3, "Gale warning"]]);
});

test("jma: the mini card shows the highest warning", () => {
  const h = warnHass(3, [W("dry", 2), W("rain", 3)]);
  const mini = html(mount(lib, "weather-plus-mini-card", { warning_entities: [WARN] }, h));
  assert.equal((mini.match(/class="warning lvl/g) || []).length, 1);
  assert.match(mini, /class="warning lvl3"/);
});

// ── Japanese ──
test("japanese: picked from the Home Assistant language, region included", () => {
  assert.equal(lib.wxLang({}, { language: "ja" }), "ja");
  assert.equal(lib.wxLang({}, { language: "ja-JP" }), "ja");
  assert.equal(lib.wxLang({ language: "ja" }, { language: "fr" }), "ja");
  assert.equal(lib.wxIntlLang({}, { language: "ja-JP" }), "ja-JP");
  assert.equal(lib.wxIntlLang({}, { language: "ja" }), "ja");
  assert.deepEqual(plain(["北", "北北東", "北東", "東北東", "東", "東南東", "南東", "南南東", "南", "南南西", "南西", "西南西", "西", "西北西", "北西", "北北西"]), plain(lib.WX_CARDINALS.ja));
  assert.equal(lib.wxBearing("ja", 90).label, "東");
  assert.equal(lib.wxBearing("ja", 225).label, "南西");
});

test("japanese: the card and the mini card render in Japanese, with the hour and the date in the Japanese format", () => {
  const h = makeHass("ja");
  const out = html(card({}, h));
  assert.match(out, /予報/);
  assert.match(out, /湿度/);
  assert.match(out, /1時間先までの雨/);
  assert.doesNotMatch(out, /Humidity|Forecast/);
  assert.match(html(mount(lib, "weather-plus-mini-card", {}, h)), /湿度|風/);
  // A rain headline and the status of a yellow warning in Japanese.
  const rain = card({}, rainHass(bands(0, [3, 3]), 0, "ja"));
  assert.match(html(rain), /15分後に/);
  const warn = html(card({}, warnHass(2, [W("dry", 2, { name_ja: "乾燥注意報" })], "ja")));
  assert.match(warn, /<span class="stt">[^<]*黄色[^<]*<\/span>/);
  assert.match(warn, /乾燥 · 黄/);
  // The tooltip of the chip is the official name.
  assert.match(warn, /title="乾燥注意報 · /);
  // Hours and dates in the Japanese way.
  assert.match(out, /1[5-9]時/);
  assert.match(out, /\d+月\d+日/);
});
