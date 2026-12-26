// The forecast providers (`providers`, #113): the name in the header, the list under it, and what stays or changes.
import assert from "node:assert/strict";
import { test } from "node:test";
import { makeHass, NOON } from "./hass.mjs";
import { load, mount } from "./load.mjs";

const lib = load(NOON);
const html = (el) => el.shadowRoot.innerHTML.replace(/<style>[\s\S]*?<\/style>/g, "");
const click = (el, dataset, detail = 1) => el._onClick({ detail, composedPath: () => [{ dataset }] });
const home = (extra = {}) => {
  const hass = makeHass("en", { "weather.other": { state: "pouring", temperature: 9.1, temperature_unit: "°C", friendly_name: "Other provider", supported_features: 3 }, ...extra });
  hass.localize = (key) => (key === "component.meteo_france.title" ? "Météo-France" : "");
  hass.entities = { ...hass.entities, "weather.paris": { ...hass.entities["weather.paris"], platform: "meteo_france" } };
  return hass;
};
const config = { entity: "weather.paris", providers: ["weather.other"] };

test("providers: none without the option, or with a single one", () => {
  for (const c of [{}, { providers: [] }, { entity: "weather.paris", providers: ["weather.paris"] }]) assert.doesNotMatch(html(mount(lib, "weather-plus-card", c, home())), /class="prov"/);
});

test("providers: a tap on the name lists them, another tap plays the chosen one's forecasts", () => {
  const hass = home();
  const el = mount(lib, "weather-plus-card", config, hass);
  assert.match(html(el), /data-action="providers" aria-expanded="false"[^>]*><span>Météo-France<\/span>/);
  assert.doesNotMatch(html(el), /class="providers"/);
  click(el, { action: "providers" });
  assert.match(html(el), /data-id="weather\.paris" aria-pressed="true"[\s\S]*data-id="weather\.other" aria-pressed="false"><span>Other provider/);
  const before = hass.subscriptions.length;
  click(el, { action: "provider", id: "weather.other" });
  assert.deepEqual([...new Set(hass.subscriptions.slice(before).map((s) => s.entity_id))], ["weather.other"]);
  const out = html(el);
  assert.match(out, /<span>Other provider<\/span>/);
  assert.doesNotMatch(out, /class="providers"/);
  // The place keeps its title, the warnings found around the default entity stay
  assert.match(out, /<div class="name">Paris<\/div>/);
  assert.equal(el._entities().weather, "weather.other");
  assert.equal(el._entities().alert, "sensor.75_weather_alert");
  assert.deepEqual(hass.calls, [], "nothing changed in Home Assistant");
});

test("providers: the station stays, the readings of the default provider's own device do not", () => {
  const hass = { states: {}, entities: { "weather.a": { device_id: "a" }, "sensor.a_pressure": { device_id: "a" }, "sensor.st_temp": { device_id: "st" }, "sensor.a_wind": { device_id: "a" } } };
  const ent = { weather: "weather.a", pressure: "sensor.a_pressure", temperature: "sensor.st_temp", alert: "sensor.x", currentWind: { speed: "sensor.a_wind" } };
  const out = lib.wxWithProvider(hass, ent, "weather.b");
  assert.deepEqual([out.weather, out.pressure, out.temperature, out.alert, out.currentWind], ["weather.b", undefined, "sensor.st_temp", "sensor.x", undefined]);
  assert.equal(lib.wxWithProvider(hass, ent, "weather.b", { pressure: "sensor.a_pressure" }).pressure, "sensor.a_pressure", "chosen in the config");
});

test("providers: names of the config first; two entities of one integration by their own names", () => {
  const hass = { states: { "weather.a": { attributes: { friendly_name: "A" } }, "weather.b": { attributes: { friendly_name: "B" } } }, entities: { "weather.a": { platform: "met" }, "weather.b": { platform: "met" } }, localize: () => "Met.no" };
  const names = (providers) => [...lib.wxProviders(hass, { entity: "weather.a", providers })].map((p) => p.name);
  assert.deepEqual(names(["weather.b"]), ["A", "B"]);
  assert.deepEqual(names([{ entity: "weather.b", name: "Second" }, { entity: "weather.a", name: "First" }]), ["First", "Second"]);
});

test("providers: an unavailable one can still be left; a click elsewhere on the card closes the list", () => {
  const el = mount(lib, "weather-plus-card", { ...config, entity: "weather.other", providers: ["weather.paris"] }, home({ "weather.other": { state: "unavailable", friendly_name: "Other provider" } }));
  assert.match(html(el), /class="prov"/);
  click(el, { action: "providers" });
  assert.match(html(el), /class="providers"/);
  const opened = el.events?.length || 0;
  click(el, { more: "weather.other" });
  assert.doesNotMatch(html(el), /class="providers"/);
  assert.equal(el.events?.length || 0, opened, "no more-info");
});
