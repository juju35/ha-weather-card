// The forecast providers hour by hour (#123): laid on the real hours, nothing guessed, nothing else changed.
import assert from "node:assert/strict";
import { test } from "node:test";
import { makeHass, NOON } from "./hass.mjs";
import { load, mount } from "./load.mjs";

const lib = load(NOON);
const html = (el) => el.shadowRoot.innerHTML.replace(/<style>[\s\S]*?<\/style>/g, "");
const click = (el, dataset, detail = 1) => el._onClick({ detail, composedPath: () => [{ dataset }] });
const HOUR = 3600000;
const start = new Date(NOON).setMinutes(0, 0, 0);
const at = (i) => new Date(start + i * HOUR).toISOString();
const config = { entity: "weather.paris", sections: ["hourly"], providers: [{ entity: "weather.paris", name: "First" }, { entity: "weather.other", name: "<i>Second</i>" }, { entity: "weather.daily", name: "Third" }] };
const home = (of = {}, other = {}) => {
  const hass = makeHass("en", {
    "weather.other": { state: "rainy", temperature: 50, temperature_unit: "°F", precipitation_unit: "in", supported_features: 3, ...other },
    "weather.daily": { state: "rainy", temperature: 9, temperature_unit: "°C", supported_features: 1 },
  });
  hass.open = 0;
  hass.connection.subscribeMessage = (cb, msg) => {
    hass.subscriptions.push(msg);
    hass.open++;
    cb({ type: msg.forecast_type, forecast: (msg.forecast_type === "hourly" && of[msg.entity_id]) || hass.forecasts[msg.forecast_type] });
    return Promise.resolve(() => hass.open--);
  };
  return hass;
};
const rows = (el) =>
  Object.fromEntries(
    [...html(el).match(/<tbody>([\s\S]*)<\/tbody>/)[1].matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map(([, tr]) => [
      tr.match(/<span>(.*?)<\/span>/)[1],
      [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1].replace(/<[^>]+>/g, "|").replace(/\|+/g, "|")),
    ]),
  );

const of = {
  "weather.paris": [-1, 0, 1, 2].map((i) => ({ datetime: at(i), temperature: 10 + i, precipitation: i === 1 ? 1.25 : 0, precipitation_probability: 90 })),
  "weather.other": [
    { datetime: at(0), temperature: 50, precipitation: 0.1 },
    { datetime: at(2), temperature: 59, precipitation_probability: 40 },
  ],
};

test("compare: a column for each hour, empty where a provider says nothing, a chance apart from the amounts", () => {
  const el = mount(lib, "weather-plus-card", config, home(of));
  click(el, { action: "providers" });
  assert.match(html(el), /data-action="compare"/);
  click(el, { action: "compare" });
  const r = rows(el);
  assert.equal(r.First.length, 24);
  assert.deepEqual(r.First.slice(0, 4), ["|10°|0|", "|11°|1.3|", "|12°|0|", ""]);
  // °F and inches brought to the units of the provider chosen; 15:00 is missing, 16:00 only has a chance
  assert.deepEqual(r["&lt;i&gt;Second&lt;/i&gt;"].slice(0, 4), ["|10°|2.5|", "", "|15°|40 %|", ""]);
  assert.match(html(el), /class="cmp-pc" title="Chance of precipitation">40 %/);
  assert.match(html(el), /<small>2 h<\/small>/);
  assert.deepEqual(r.Third, ["|No hourly forecast|"]);
  assert.match(html(el), /Precipitation \(mm\)/);
  click(el, { action: "compare-hours", hours: "48" });
  assert.equal(rows(el).First.length, 48);
});

test("compare: closed, the card is as before, and nothing is followed any more", async () => {
  const hass = home(of);
  const el = mount(lib, "weather-plus-card", config, hass);
  await new Promise((r) => setImmediate(r)); // the pressure's trend
  const before = html(el);
  const open = hass.open;
  click(el, { action: "providers" });
  click(el, { action: "compare" });
  assert.equal(hass.open, open + 2, "the two providers with hours");
  click(el, { more: "weather.paris" });
  assert.match(html(el), /class="compare"/, "a tap elsewhere leaves it open");
  click(el, { action: "compare-close" });
  await new Promise((r) => setImmediate(r));
  assert.equal(hass.open, open);
  assert.ok(html(el) === before, "the same card");
  assert.equal(el._entities().weather, "weather.paris");
  assert.deepEqual(hass.calls, []);
});

test("compare: an unavailable provider says so, and the list takes the place of the comparison", () => {
  const el = mount(lib, "weather-plus-card", config, home(of, { state: "unavailable" }));
  click(el, { action: "providers" });
  click(el, { action: "compare" });
  assert.match(html(el), /class="cmp-no"[^>]*><span>Unavailable/);
  click(el, { action: "providers" });
  assert.doesNotMatch(html(el), /class="compare"/);
  assert.match(html(el), /class="providers"/);
});

test("compare: the hours follow a time zone at half past, and the clock going back", () => {
  const { wxCompareHours } = lib;
  const t = Date.UTC(2026, 9, 25, 8, 40);
  assert.equal(wxCompareHours(t, 2, "Asia/Kolkata")[0], Date.UTC(2026, 9, 25, 8, 30));
  // 2026-10-25, 02:00 twice in Paris: still an hour a column
  const h = wxCompareHours(Date.UTC(2026, 9, 24, 23, 5), 4, "Europe/Paris");
  assert.deepEqual([...h].map((x, i) => (i ? x - h[i - 1] : 0)), [0, HOUR, HOUR, HOUR]);
});
