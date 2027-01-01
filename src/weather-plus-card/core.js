/*
 * weather-plus-card and its mini card: the weather now in an animated scene, then the sections of `sections`
 * (alerts, rain in the next hour, hourly and daily forecasts, UV, pollen, sun), each from the integration that has it.
 */

export const WX_FC_DAILY = 1;
export const WX_FC_HOURLY = 2;
export const WX_FC_TWICE = 4;
// Each card's own number, suffixed to the ids of its banner's gradients so that several cards never share one.
export let wxUid = 0;

// A twice-daily forecast folded into days: the day's high, the night's low, the daytime condition.
export function wxFoldTwiceDaily(list, tz) {
  const days = [];
  for (const f of list || []) {
    let day = days.find((x) => wxSameDay(x.datetime, f.datetime, tz));
    if (!day) {
      day = { ...f, templow: f.templow ?? f.temperature };
      days.push(day);
    }
    if (f.is_daytime !== false) {
      day.condition = f.condition;
      day.temperature = Math.max(day.temperature ?? -Infinity, f.temperature ?? -Infinity);
    }
    const lo = f.templow ?? f.temperature;
    if (lo != null) day.templow = Math.min(day.templow ?? Infinity, lo);
    day.precipitation_probability = Math.max(day.precipitation_probability ?? 0, f.precipitation_probability ?? 0) || day.precipitation_probability;
  }
  return days;
}

// The number of entities of a `hass.states` object, counted once per object (every state change replaces it):
// the hass setter runs on each update, and Object.keys() over a large instance allocates a lot for nothing.
export const WX_STATE_COUNTS = new WeakMap();
export function wxStatesCount(states) {
  let n = WX_STATE_COUNTS.get(states);
  if (n === undefined) {
    n = Object.keys(states).length;
    WX_STATE_COUNTS.set(states, n);
  }
  return n;
}

// Minimum time the refresh icon turns, in ms.
export const WX_REFRESH_MIN = 600;

// Every entity id the card tracks.
// The status pill's place, decided by measurement after each render and each new width (the same rule on every
// card): on the title row, right after the title, only when the whole title and the pill's whole label fit there;
// otherwise on its own line under the subtitle (clamped to one line), the title whole on its row (cut only when it
// does not fit alone). When the label is still cut there, or the text block leaves the banner or runs over its lawn
// strip, the pill keeps its dot alone, on the title row (its label stays in title and aria-label). A card of 200 px
// or less shows the dot alone anyway (CSS), beside the title.
// A text's whole width (px, fractional), cut or not: its text measured by a range, which neither the ellipsis nor the
// box clips — scrollWidth and clientWidth are whole pixels, so a text cut by less than one went unseen.
export const wxTextWidth = (el) => {
  let w = 0;
  try {
    const range = el.ownerDocument.createRange();
    range.selectNodeContents(el);
    w = range.getBoundingClientRect().width;
  } catch {
    // No range (an old engine): the box's measures below.
  }
  return Math.max(w, el.scrollWidth > el.clientWidth ? el.scrollWidth : el.getBoundingClientRect().width);
};
export const wxPlacePill = (head, row, ground) => {
  if (!head) return;
  head.removeAttribute("data-wrap");
  head.removeAttribute("data-dot");
  const pill = row.querySelector(":scope > .st");
  const text = pill?.querySelector(".stt");
  if (!text?.getBoundingClientRect || text.getBoundingClientRect().width <= 1) return;
  const name = row.querySelector(".name");
  const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
  const title = name && getComputedStyle(name).display !== "none" ? wxTextWidth(name) + gap : 0;
  if (title + pill.getBoundingClientRect().width <= row.getBoundingClientRect().width + 0.05) return;
  head.setAttribute("data-wrap", "");
  const box = row.parentElement.getBoundingClientRect();
  const frame = head.getBoundingClientRect();
  const out = ground && (box.bottom > ground.getBoundingClientRect().top + 0.5 || box.top < frame.top - 0.5);
  if (wxTextWidth(text) > text.getBoundingClientRect().width + 0.05 || out) {
    head.removeAttribute("data-wrap");
    head.setAttribute("data-dot", "");
  }
};

// An illuminance in its sensor's unit, lux (lx) from 1 000 in klx (1 decimal under 100 klx): "850 lx", "45.2 klx".
export function wxFmtLux(fmt, { v, unit }) {
  const u = unit || "lx";
  // "lux", the word some integrations write, reads as lx.
  if (/^(lx|lux)$/i.test(u) && Math.abs(v) >= 1000) return `${wxFmtNum(fmt, v / 1000, Math.abs(v) < 100000 ? 1 : 0)} klx`;
  return `${wxFmtNum(fmt, v, u.toLowerCase() === "klx" && Math.abs(v) < 100 ? 1 : 0)} ${u}`;
}

export const wxEntIds = (ent) => [...Object.values(ent), ...Object.values(ent.air || {}), ...Object.values(ent.wind || {}), ...Object.values(ent.currentWind || {})].flat().filter((id) => typeof id === "string");

// Runs `write` (which replaces the markup under `scope`) keeping what the viewer was doing: the scroll of `scope`, of
// the hourly strips, and the focused control (found again by its action or entity) when `keepFocus` (the keyboard:
// put back after a mouse click or a tap, the focus would draw the focus ring).
export function wxKeepView(root, scope, write, keepFocus = true) {
  const top = scope.scrollTop;
  const strips = [...(root.querySelectorAll?.(".hscroll") || [])].map((el) => el.scrollLeft);
  const a = keepFocus ? root.activeElement : null;
  const key = a?.dataset && (a.dataset.action || a.dataset.more) ? [a.localName, a.className, a.dataset.action, a.dataset.more] : null;
  write();
  if (top) scope.scrollTop = top;
  [...(root.querySelectorAll?.(".hscroll") || [])].forEach((el, i) => {
    if (strips[i]) el.scrollLeft = strips[i];
  });
  if (key && !(root.activeElement?.isConnected ?? false)) {
    const el = [...(root.querySelectorAll?.("[data-action], [data-more]") || [])].find(
      (n) => n.localName === key[0] && n.className === key[1] && n.dataset.action === key[2] && n.dataset.more === key[3],
    );
    el?.focus?.({ preventScroll: true });
  }
}

export class WeatherPlusCard extends WxElement {
  static get defaults() {
    return WX_DEFAULTS;
  }

  static getConfigElement() {
    // biome-ignore lint/complexity/noThisInStatic: each card class has its own tag, set by wxRegister
    return document.createElement(`${this.tag}-editor`);
  }

  static getStubConfig(hass) {
    const id = wxFindWeather(hass);
    return id ? { entity: id } : {};
  }

  setConfig(config) {
    if (!config) throw new Error("Invalid configuration");
    if (config.sections != null && !Array.isArray(config.sections)) throw new Error("sections must be a list");
    this._config = wxSectionConfig({ ...this.constructor.defaults, ...config });
    // show_title / show_subtitle: the header's title / subtitle, hidden by the stylesheet
    this.toggleAttribute?.("hide-title", config.show_title === false);
    this.toggleAttribute?.("hide-subtitle", config.show_subtitle === false);
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" });
      this.shadowRoot.addEventListener("click", (ev) => this._onClick(ev));
      this._watchPress(this.shadowRoot);
      this.shadowRoot.addEventListener("keydown", (ev) => {
        this._byPointer = false;
        if ((ev.key === "Enter" || ev.key === " ") && ev.target?.dataset?.more) {
          ev.preventDefault();
          this._onClick(ev);
        }
      });
    }
    this._sig = null;
    this._ent = null;
    this._picked = undefined;
    if (this._cmpOpen) this._openCompare(false);
    this._update();
  }

  set hass(hass) {
    const prev = this._hass;
    this._hass = hass;
    // The detected entities only change with the registry or the set of states; a swap that keeps the count
    // (one entity added, another removed in the same update) shows as a tracked id disappearing. Only the ids that
    // existed when they were resolved count: a configured entity that does not exist must not re-run the discovery
    // on every update.
    const gone = () => this._ent && (this._entPresent || []).some((id) => !(id in hass.states));
    if (!prev || prev.entities !== hass.entities || wxStatesCount(prev.states) !== wxStatesCount(hass.states) || gone()) this._ent = null;
    this._subscribe();
    if (this._cmpOpen) this._followCompare();
    this._update();
  }

  get hass() {
    return this._hass;
  }

  connectedCallback() {
    clearTimeout(this._detachTimer);
    this._subscribe();
    // The sun's course, the "in N min" of the rain and the current hour move with the clock. Cleared first: a card
    // attached again without being detached (a reconnect) keeps a single timer.
    clearInterval(this._tick);
    this._tick = setInterval(() => this._update(), 60000);
    this._watchVisibility();
    // A new width (the card's or its detail's, or the web font loaded): the status pill is fitted again, in the next
    // frame.
    if (typeof ResizeObserver === "function") {
      this._resize ??= new ResizeObserver(() => {
        if (this._fitFrame) cancelAnimationFrame(this._fitFrame);
        this._fitFrame = requestAnimationFrame(() => this._fitPill());
      });
      this._resize.observe(this);
    }
    if (typeof document !== "undefined") document.fonts?.ready?.then(() => this._fitPill());
  }

  disconnectedCallback() {
    clearInterval(this._tick);
    this._tick = null;
    this._resize?.disconnect();
    if (this._fitFrame) cancelAnimationFrame(this._fitFrame);
    this._pressing = false;
    if (this._onPressEnd) {
      window.removeEventListener("pointerup", this._onPressEnd, true);
      window.removeEventListener("pointercancel", this._onPressEnd, true);
    }
    this._unwatchVisibility();
    this._openProviders(false);
    this._openCompare(false);
    this._unsubscribe();
    // The masonry view detaches every card and attaches it again when its column count changes (a phone turned to
    // landscape, a resized window): the full screen detail only closes if the card does not come back.
    clearTimeout(this._detachTimer);
    this._detachTimer = setTimeout(() => {
      if (!this.isConnected) this._closePopup();
    }, 1000);
  }

  // ── Pause ──
  // The animations stop while the card is off-screen or the tab hidden ([paused] on the host, see sections.js), and
  // go on where they were when it shows again.
  _watchVisibility() {
    this._unwatchVisibility();
    this._onVisibility = () => this._applyPause();
    document.addEventListener?.("visibilitychange", this._onVisibility);
    if (typeof IntersectionObserver === "function") {
      this._io = new IntersectionObserver((entries) => {
        this._offscreen = !entries.at(-1).isIntersecting;
        this._applyPause();
      });
      this._io.observe(this);
    }
    this._applyPause();
  }

  _unwatchVisibility() {
    if (this._onVisibility) document.removeEventListener?.("visibilitychange", this._onVisibility);
    this._onVisibility = null;
    this._io?.disconnect();
    this._io = null;
    this._offscreen = false;
  }

  _applyPause() {
    const hidden = !!document.hidden;
    this.toggleAttribute("paused", hidden || !!this._offscreen);
    // The full screen detail is on screen whenever it is open: only a hidden tab pauses it.
    this._popup?.toggleAttribute?.("paused", hidden);
  }

  getCardSize() {
    return 3 + 2 * (this._config?.sections?.length || 0);
  }

  _compact() {
    return false;
  }

  _zoomButton() {
    return "";
  }

  _defaultId() {
    return wxDefaultWeather(this._hass, this._config);
  }

  _providers() {
    return this._config.providers ? wxProviders(this._hass, this._config) : [];
  }

  // The provider chosen in this browser, while it is one of the card's and exists; `entity` otherwise.
  _weatherId() {
    const list = this._providers();
    if (!list.length) return this._defaultId();
    if (this._picked === undefined) this._picked = wxStoredProvider(list);
    return list.some((p) => p.id === this._picked) && this._hass.states[this._picked] ? this._picked : this._defaultId();
  }

  // The name of the provider before the subtitle, which gives way to it: it opens the list of the others, under the header.
  _providerButton() {
    const list = this._providers();
    if (!list.length) return "";
    const id = this._weatherId();
    const name = wxEsc(list.find((p) => p.id === id)?.name || id);
    const label = wxEsc(this._t("provider"));
    return `<button class="prov" data-action="providers" aria-expanded="${!!this._provOpen}" title="${label}" aria-label="${label}: ${name}"><span>${name}</span><ha-icon icon="${this._provOpen ? "mdi:chevron-up" : "mdi:chevron-down"}"></ha-icon></button>`;
  }

  _providerMenu() {
    if (this._cmpOpen) return this._compareView();
    if (!this._provOpen) return "";
    const id = this._weatherId();
    const rows = this._providers().map(
      (p) =>
        `<button class="provider" data-action="provider" data-id="${wxEsc(p.id)}" aria-pressed="${p.id === id}"><span>${wxEsc(p.name)}</span>${p.id === id ? '<ha-icon icon="mdi:check"></ha-icon>' : ""}</button>`,
    );
    rows.push(`<button class="provider cmp-open" data-action="compare"><span>${wxEsc(this._t("compare"))}</span><ha-icon icon="mdi:table-large"></ha-icon></button>`);
    return `<div class="providers" role="group" aria-label="${wxEsc(this._t("provider"))}">${rows.join("")}</div>`;
  }

  // ── The providers hour by hour, in place of their list (#123) ──
  // Their hourly forecasts are followed only while it is open; the provider chosen and the sections stay as they are.
  _compareView() {
    const now = Date.now();
    const tf = wxTimeOpts(this._hass);
    const count = this._cmpHours || WX_COMPARE_HOURS[0];
    const hours = wxCompareHours(now, count, tf.timeZone);
    const unitsOf = (id) => ({ temp: this._hass.states[id]?.attributes.temperature_unit || "", rain: this._hass.states[id]?.attributes.precipitation_unit || "mm" });
    const list = this._providers();
    const units = unitsOf(this._weatherId());
    const rows = list.map(({ id, name }) => {
      const st = this._hass.states[id];
      const fc = this._cmpFc?.[id];
      if (wxUnavailable(st)) return { name, state: "off" };
      if (!((st.attributes.supported_features || 0) & WX_FC_HOURLY)) return { name, state: "none" };
      if (!fc) return { name, state: "wait" };
      return { name, state: fc.length ? "ok" : "none", ...wxCompareCells(fc, hours, unitsOf(id), units) };
    });
    return wxCompareHtml(this, { rows, hours, count, units, fmt: this._fmtLang(), lang: this._fmtLang(), tf });
  }

  _openCompare(on) {
    if (!!this._cmpOpen === on) return;
    this._cmpOpen = on;
    this._onCmpKey ??= (ev) => {
      if (ev.key !== "Escape") return;
      ev.stopPropagation();
      this._openCompare(false);
      this._focusProvider();
    };
    window[on ? "addEventListener" : "removeEventListener"]("keydown", this._onCmpKey, true);
    this._followCompare();
    this._sig = null;
    this._update();
  }

  // One subscription for each provider able to give its hours, for as long as the comparison is open.
  _followCompare() {
    const ids = this._cmpOpen && this._hass?.connection?.subscribeMessage && this.isConnected !== false ? this._providers().map((p) => p.id).filter((id) => (this._hass.states[id]?.attributes.supported_features || 0) & WX_FC_HOURLY) : [];
    const key = ids.join();
    if (key === (this._cmpKey || "")) return;
    this._cmpKey = key;
    for (const p of this._cmpSubs || []) p.then((u) => typeof u === "function" && u()).catch(() => {});
    const fc = {};
    this._cmpFc = fc;
    this._cmpSubs = ids.map((id) =>
      Promise.resolve(
        this._hass.connection.subscribeMessage(
          (ev) => {
            if (this._cmpFc !== fc) return;
            fc[id] = ev?.forecast || [];
            this._cmpv = (this._cmpv || 0) + 1;
            this._update();
          },
          { type: "weather/subscribe_forecast", forecast_type: "hourly", entity_id: id },
        ),
      ).catch(() => {
        if (this._cmpFc !== fc) return;
        fc[id] = [];
        this._cmpv = (this._cmpv || 0) + 1;
        this._update();
      }),
    );
  }

  // Open: a click elsewhere on the page or Escape closes it.
  _openProviders(on) {
    if (!!this._provOpen === on) return;
    if (on) this._openCompare(false);
    this._provOpen = on;
    this._provWatch ??= wxWatchOutside(
      (ev) => {
        const path = ev.composedPath();
        return !path.includes(this) && !(this._popup && path.includes(this._popup));
      },
      () => this._openProviders(false),
    );
    this._onProvKey ??= (ev) => {
      if (ev.key !== "Escape") return;
      ev.stopPropagation();
      this._openProviders(false);
      this._focusProvider();
    };
    if (on) {
      this._provWatch.on();
      window.addEventListener("keydown", this._onProvKey, true);
    } else {
      this._provWatch.off();
      window.removeEventListener("keydown", this._onProvKey, true);
    }
    this._sig = null;
    this._update();
  }

  _focusProvider() {
    (this._popup?.shadowRoot || this.shadowRoot).querySelector?.(".prov")?.focus?.({ preventScroll: true });
  }

  _pickProvider(id) {
    const list = this._providers();
    if (!list.some((p) => p.id === id)) return;
    this._picked = id;
    wxStoreProvider(list, id);
    this._ent = null;
    this._subscribe();
    this._openProviders(false);
  }

  _entities() {
    if (!this._ent || this._ent.weather !== this._weatherId()) {
      const id = this._weatherId();
      this._ent = wxResolve(this._hass, this._defaultId(), this._config.entities, { wind: this._windShown() });
      if (id !== this._ent.weather) this._ent = wxWithProvider(this._hass, this._ent, id, this._config.entities);
      // The warning banner's entities, tracked like the detected ones (signature, refresh).
      const warnings = [].concat(this._config.warning_entities || []).filter((id) => typeof id === "string" && id);
      if (warnings.length) this._ent.warnings = warnings;
      this._entPresent = wxEntIds(this._ent).filter((id) => id in this._hass.states);
    }
    return this._ent;
  }

  // ── Forecasts (weather/subscribe_forecast; the legacy `forecast` attribute otherwise) ──
  _subscribe() {
    const hass = this._hass;
    const id = this._config && hass ? this._weatherId() : null;
    const st = id && hass.states[id];
    if (!st || !hass.connection?.subscribeMessage || this.isConnected === false) return;
    const f = st.attributes.supported_features || 0;
    const key = `${id}:${f}`;
    if (this._subKey === key) return;
    this._unsubscribe();
    this._subKey = key;
    // Each subscription writes to its own object: a late event of the previous one (unsubscribing is asynchronous)
    // cannot land in the forecasts of the new entity.
    const fc = {};
    this._fc = fc;
    const types = [];
    if (f & WX_FC_HOURLY) types.push("hourly");
    if (f & WX_FC_DAILY) types.push("daily");
    else if (f & WX_FC_TWICE) types.push("twice_daily");
    this._subs = types.map((type) =>
      Promise.resolve(
        hass.connection.subscribeMessage(
          (ev) => {
            if (this._fc !== fc) return;
            fc[type] = ev?.forecast || [];
            this._fcv = (this._fcv || 0) + 1;
            this._update();
          },
          { type: "weather/subscribe_forecast", forecast_type: type, entity_id: id },
        ),
      ).catch(() => null),
    );
  }

  _unsubscribe() {
    for (const p of this._subs || []) p.then((u) => typeof u === "function" && u()).catch(() => {});
    this._subs = [];
    this._subKey = null;
  }

  // ── Sun and moon events of the day, for Home Assistant's location (computed once a day) ──
  _astro() {
    const lat = Number(this._hass.config?.latitude);
    const lon = Number(this._hass.config?.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || (lat === 0 && lon === 0)) return null;
    const now = new Date();
    const tz = wxTimeOpts(this._hass).timeZone;
    const key = `${wxDayKey(now, tz)}:${tz}:${lat}:${lon}`;
    if (this._astroKey !== key) {
      this._astroKey = key;
      this._astroCache = { sun: wxSunTimes(now, lat, lon, tz), moon: wxMoonTimes(now, lat, lon, tz) };
    }
    return this._astroCache;
  }

  _windShown() {
    return wxShowsWind(this._config, !!this._popup);
  }

  _windHours() {
    return Math.round(wxClamp(Number(this._config.wind_hours) || WX_WIND_HOURS, 1, 168));
  }

  // The wind of the station's sensors, else of the weather entity: its direction, speed, gusts and their unit.
  _windNow(ent, w = ent.wind || ent.currentWind || {}) {
    const a = this._st(ent.weather)?.attributes || {};
    const lang = this._lang();
    const speed = this._st(w.speed);
    const gust = this._st(w.gust);
    const providerUnit = a.wind_speed_unit || "km/h";
    const nSpeed = wxNum(speed);
    const unit = (nSpeed != null && nSpeed >= 0 && speed.attributes.unit_of_measurement) || providerUnit;
    const reading = (sensor, fallback) => {
      const n = wxNum(sensor);
      const local = n != null && n >= 0;
      const value = local ? n : wxNumber(fallback);
      const from = local ? sensor.attributes.unit_of_measurement || unit : providerUnit;
      return value == null ? null : value * wxKmhFactor(from) / wxKmhFactor(unit);
    };
    return {
      b: wxBearing(lang, this._st(w.direction)?.state) ?? wxBearing(lang, a.wind_bearing),
      speed: reading(speed, a.wind_speed),
      gust: reading(gust, a.wind_gust_speed),
      unit,
    };
  }

  // ── Wind rose: the history of the station's direction and speed (the weather entity's otherwise), every 15 minutes ──
  _fetchWind(ent) {
    if (!ent.wind || !this._hass.callApi) return;
    const w = ent.wind;
    const hours = this._windHours();
    const ids = w.direction ? [w.direction, w.speed].filter(Boolean) : [ent.weather];
    const key = `${ids.join()}:${hours}`;
    if (this._windFor === key && Date.now() - this._windAt < 15 * 60000) return;
    this._windFor = key;
    this._windAt = Date.now();
    const end = Date.now();
    const start = end - hours * 3600000;
    const weather = !w.direction;
    const path = `history/period/${new Date(start).toISOString()}?filter_entity_id=${ids.join(",")}${weather ? "&significant_changes_only=0" : "&minimal_response&no_attributes"}`;
    Promise.resolve(this._hass.callApi("GET", path))
      .then((res) => {
        if (this._windFor !== key) return;
        // One list per entity, in no set order: only its first entry carries the entity_id.
        const byId = Object.fromEntries((res || []).filter((l) => l?.length).map((l) => [l[0].entity_id, l]));
        const t = (x) => Math.max(start, Date.parse(x.last_updated || x.last_changed) || start);
        const series = (id, read) => (byId[id] || []).map((x) => [t(x), read(x)]).filter(([, v]) => v != null);
        let dirs;
        let speeds;
        let unit;
        if (weather) {
          dirs = series(ent.weather, (x) => wxBearing("en", x.attributes?.wind_bearing)?.deg ?? null);
          speeds = series(ent.weather, (x) => wxNumber(x.attributes?.wind_speed));
          unit = this._st(ent.weather)?.attributes.wind_speed_unit || "km/h";
        } else {
          dirs = series(w.direction, (x) => wxBearing("en", x.state)?.deg ?? null);
          speeds = w.speed ? series(w.speed, (x) => wxNumber(x.state)) : null;
          unit = this._st(w.speed)?.attributes.unit_of_measurement || "km/h";
        }
        const rose = dirs.length ? wxWindRose(dirs, speeds?.length ? speeds : null, start, end, unit) : null;
        const prev = JSON.stringify(this._wind || null);
        this._wind = rose ? { key, rose, unit } : null;
        // Not in the signature: rebuild only when the rose changed.
        if (prev !== JSON.stringify(this._wind)) {
          this._sig = null;
          this._update();
        }
      })
      .catch(() => {});
  }

  _windModel(ent) {
    if (!ent.wind || !this._wind || this._wind.key.split(":")[0] !== (ent.wind.direction ? [ent.wind.direction, ent.wind.speed].filter(Boolean) : [ent.weather]).join()) return null;
    const now = this._windNow(ent);
    return { rose: this._wind.rose, unit: now.unit || this._wind.unit, now, hours: this._windHours(), entity: ent.wind.direction || ent.weather };
  }

  // The current wind on the rose, in place: the station reports every minute or so, the rose stays as drawn.
  _patchWind(ent) {
    if (!ent.wind) return;
    const now = this._windNow(ent);
    const fmt = this._fmtLang();
    for (const root of [this.shadowRoot, this._popup?.shadowRoot]) {
      const speed = root?.querySelector?.(".s-wind .wspeed");
      if (!speed) continue;
      const sp = wxWindSpeed(fmt, now.speed, now.unit);
      if (speed.firstChild?.nodeType === 3 && speed.firstChild.textContent !== sp) speed.firstChild.textContent = sp;
      if (now.b) {
        wxSetAttr(root.querySelector(".s-wind .wmark"), "transform", `rotate(${now.b.deg.toFixed(0)} 110 110)`);
        const arrow = root.querySelector(".s-wind .wdir .arrow");
        const turn = `rotate(${((now.b.deg + 180) % 360).toFixed(0)}deg)`;
        if (arrow && arrow.style.transform !== turn) arrow.style.transform = turn;
        wxSetText(root.querySelector(".s-wind .wdir b"), now.b.label);
      }
      const gust = root.querySelector(".s-wind .wgust .ct");
      if (gust && now.gust != null) wxSetText(gust, this._t("gusts", { v: `${wxFmtNum(fmt, now.gust, 0)} ${now.unit}` }));
    }
  }

  // Writes the station's illuminance and solar radiation into their chips, on the card and the full screen detail.
  _patchLight(light) {
    if (!light) return;
    const texts = this._lightTexts(light);
    for (const root of [this.shadowRoot, this._popup?.shadowRoot]) {
      for (const [k, x] of [
        ["lux", light.lux],
        ["irr", light.irr],
      ]) {
        if (!x) continue;
        // The text node itself, so that no node is replaced (as the wind's speed).
        for (const el of root?.querySelectorAll?.(`.chip.light[data-more="${x.entity}"] .ct`) || []) {
          if (el.firstChild?.nodeType === 3) {
            if (el.firstChild.data !== texts[k]) el.firstChild.data = texts[k];
          } else wxSetText(el, texts[k]);
        }
      }
    }
  }

  // ── Pressure trend over 3 hours, from the recorder's history (fetched every 15 minutes) ──
  _fetchTrend(id) {
    if (!id || !this._hass.callApi || (this._trendFor === id && Date.now() - this._trendAt < 15 * 60000)) return;
    this._trendFor = id;
    this._trendAt = Date.now();
    const start = new Date(Date.now() - 3 * 3600000).toISOString();
    const weather = id.startsWith("weather.");
    const path = `history/period/${start}?filter_entity_id=${id}${weather ? "&significant_changes_only=0" : "&minimal_response&no_attributes"}`;
    Promise.resolve(this._hass.callApi("GET", path))
      .then((res) => {
        const pts = (res?.[0] || []).map((x) => wxNumber(weather ? x.attributes?.pressure : x.state)).filter((v) => v != null);
        // The delta is in the unit of its source: the weather entity's pressure_unit, or the pressure sensor's own.
        const a = this._hass.states[id]?.attributes || {};
        const unit = (weather ? a.pressure_unit : a.unit_of_measurement) || "hPa";
        const prev = this._trend;
        this._trend = pts.length >= 2 ? { delta: pts.at(-1) - pts[0], unit, id } : null;
        // The trend is not in the signature: rebuild only when it changed, so the 15-minute refresh does not restart
        // every animation and rewrite the full screen detail for nothing.
        if (prev?.delta !== this._trend?.delta || prev?.unit !== this._trend?.unit || prev?.id !== this._trend?.id) {
          this._sig = null;
          this._update();
        }
      })
      .catch(() => {});
  }

  // ── Model ──
  // No rewrite of the card (or of its full screen detail) between the press and the release: Home Assistant updates
  // the card several times a second, and a rewrite under the pointer replaces the element pressed, so that the click
  // lands on the card itself and does nothing. The pending render is done once released (after the click). The focus
  // is only kept across rewrites for the keyboard (see wxKeepView).
  _watchPress(root) {
    this._onPressEnd ??= () => {
      window.removeEventListener("pointerup", this._onPressEnd, true);
      window.removeEventListener("pointercancel", this._onPressEnd, true);
      setTimeout(() => {
        this._pressing = false;
        if (this._dirty) this._update();
      }, 0);
    };
    root.addEventListener("pointerdown", () => {
      this._byPointer = true;
      this._pressing = true;
      window.addEventListener("pointerup", this._onPressEnd, true);
      window.addEventListener("pointercancel", this._onPressEnd, true);
    });
  }

  _update() {
    if (!this._config || !this._hass || !this.shadowRoot) return;
    if (this._pressing) {
      this._dirty = true;
      return;
    }
    this._dirty = false;
    const ent = this._entities();
    const hass = this._hass;
    // sun.sun: only what the card shows of it. Its elevation and azimuth change every few minutes and would rebuild
    // the card (restarting every animation) for nothing.
    // Track the current wind once in display units. Rose-only readings are patched in place (_patchWind).
    // The station's light too (#80): its illuminance changes on nearly every reading; only a chip showing, hiding or
    // changing unit rebuilds, its value is patched in place (_patchLight).
    // A local thermometer and hygrometer (#94) by the values the card shows, not their raw readings.
    const windIds = new Set([...Object.values(ent.wind || {}), ...Object.values(ent.currentWind || {}), ent.illuminance, ent.irradiance, ent.temperature, ent.humidity].filter(Boolean));
    const light = this._lightModel(ent);
    const lightSig = light && [light.lux?.unit ?? null, light.irr?.unit ?? null];
    const wa = hass.states[ent.weather]?.attributes || {};
    const local = ent.temperature || ent.humidity ? this._localModel(ent, wa, this._tempUnit(wa)) : null;
    const localSig = local && [local.temp == null ? null : Math.round(local.temp * 10), local.humidity == null ? null : Math.round(local.humidity), !!local.humidityEntity];
    const states = wxEntIds(ent).filter((id) => !windIds.has(id)).map((id) => {
      const s = hass.states[id];
      if (!s) return null;
      if (id === ent.sun) return [id, s.state, s.attributes.next_rising, s.attributes.next_setting];
      return [id, s.state, s.attributes];
    });
    this._fetchTrend(ent.pressure || ent.weather);
    this._fetchWind(ent);
    // The clock only enters the signature through the hourly/daily rollover (and the astro day) on the hour, and
    // through the rain starting, stopping or leaving the forecast, so the minute tick does not rebuild the shadow root
    // (restarting every animation); the sun moves along its arc and the rain counts down in place.
    const rain = this._rainModel(ent);
    const rainSig = rain && [rain.raining, rain.next != null];
    const windSig = ent.currentWind && this._windNow(ent, ent.currentWind);
    const sig = JSON.stringify([this._fmtLang(), this._providers(), wxTimeOpts(hass), this._zoomed, !!this._popup, !!hass.themes?.darkMode, this._fcv, this._cmpOpen && [this._cmpHours, this._cmpv, this._providers().map((p) => hass.states[p.id]?.state === "unavailable")], Math.floor(Date.now() / 3600000), rainSig, lightSig, localSig, windSig, states]);
    if (sig === this._sig) {
      this._patchSun(this._sunModel(ent));
      this._patchRain(rain);
      this._patchWind(ent);
      this._patchLight(light);
      return;
    }
    this._sig = sig;
    this._render();
  }

  // Moves the sun's dot and the course done on the sun section of the card and of the full screen detail.
  _patchSun(sun) {
    if (!sun?.up) return;
    const { x, y, d } = wxSunPoint(sun.frac);
    for (const root of [this.shadowRoot, this._popup?.shadowRoot]) {
      const svg = root?.querySelector?.(".sun svg");
      if (!svg) continue;
      wxSetAttr(svg.querySelector(".done"), "d", d);
      for (const c of svg.querySelectorAll("circle")) {
        wxSetAttr(c, "cx", x);
        wxSetAttr(c, "cy", y);
      }
    }
  }

  // Counts the rain down: its text on the card, the mini card and the full screen detail, and the cells of its bar
  // (keyed by their forecast minute): the ones gone are removed, the others resized, the blank end added once the
  // forecast no longer reaches the end of the hour.
  _patchRain(rain) {
    if (!rain) return;
    for (const root of [this.shadowRoot, this._popup?.shadowRoot]) {
      for (const el of root?.querySelectorAll?.(".rain-text") || []) wxSetText(el, rain.headline);
      const bar = root?.querySelector?.(".rainbar");
      if (!bar) continue;
      const byKey = new Map(rain.segments.map((s) => [s.k, s]));
      for (const el of bar.querySelectorAll(".seg")) {
        const s = byKey.get(el.dataset.k);
        byKey.delete(el.dataset.k);
        if (!s) {
          el.remove();
          continue;
        }
        if (el.style.flexGrow !== String(s.span)) el.style.flex = String(s.span);
        if (!s.na) wxSetAttr(el, "title", wxRainSegTitle(this, s));
      }
      for (const s of byKey.values()) {
        if (!s.na) continue;
        const el = document.createElement("span");
        el.setAttribute("class", "seg na");
        el.setAttribute("data-k", "na");
        el.style.flex = String(s.span);
        bar.appendChild(el);
      }
    }
  }

  _st(id) {
    return id ? this._hass.states[id] : undefined;
  }

  _num(id) {
    return wxNum(this._st(id));
  }

  _sunModel(ent) {
    const sun = this._st(ent.sun);
    if (!sun?.attributes.next_rising || !sun.attributes.next_setting) return null;
    const nr = new Date(sun.attributes.next_rising);
    const ns = new Date(sun.attributes.next_setting);
    const up = sun.state === "above_horizon";
    // Up: next_rising is tomorrow's, so today's is about the same time a calendar day earlier.
    const rise = new Date(nr);
    if (up) rise.setDate(rise.getDate() - 1);
    const set = ns;
    const now = Date.now();
    return { up, rise, set, frac: (now - rise) / (set - rise || 1) };
  }

  // Météo-France counts the minutes of its forecast from `forecast_time_ref`, JMA Weather from the time of its frames
  // (see wxRainCells): they are moved to count from now, the cells already gone are dropped and the one under way starts
  // now. The minutes past the end of the forecast stay as a blank cell (`na`), so that the bar keeps lining up with its
  // 0-60 min ticks.
  _rainModel(ent) {
    const src = wxRainCells(this._st(ent.next_rain));
    if (!src) return null;
    const { cells, to } = src;
    const off = Number.isFinite(src.ref) ? Math.max(0, Math.floor((Date.now() - src.ref) / 60000)) : 0;
    const pts = cells
      .map((p, i) => ({ k: String(p.key), min: Math.max(0, p.key - off), end: (cells[i + 1]?.key ?? to) - off, level: p.level }))
      .filter((p) => p.end > 0);
    if (!pts.length) return null;
    const segments = pts.map((p) => ({ k: p.k, min: p.min, span: Math.max(1, p.end - p.min), level: p.level }));
    const blank = 60 - (to - off);
    if (blank > 0) segments.push({ k: "na", min: 60 - blank, span: blank, level: 0, na: true });
    const runLevel = (from) => {
      let lvl = 0;
      for (let i = from; i < pts.length && pts[i].level > 0; i++) lvl = Math.max(lvl, pts[i].level);
      return lvl;
    };
    const raining = pts[0].level > 0;
    let headline;
    let next = null;
    if (raining) {
      const v = this._t(`rain_${runLevel(0)}`);
      const stop = pts.find((p) => p.level === 0);
      headline = stop ? this._t("rain_now_until", { v, n: stop.min }) : this._t("rain_now", { v });
    } else {
      const i = pts.findIndex((p) => p.level > 0);
      if (i >= 0) {
        next = pts[i].min;
        headline = this._t("rain_in", { v: this._t(`rain_${runLevel(i)}`), n: next });
      } else headline = this._t("rain_none");
    }
    return { segments, raining, next, headline };
  }

  _alertModel(ent) {
    const st = this._st(ent.alert);
    if (wxUnavailable(st)) return null;
    if (wxIsJmaWarning(st)) return this._jmaAlertModel(ent, st);
    const byKey = new Map();
    // Météo-France: one attribute per phenomenon; Niak Weather: a `phenomenes` map.
    const ph = st.attributes.phenomenes && typeof st.attributes.phenomenes === "object" ? st.attributes.phenomenes : st.attributes;
    for (const [k, v] of Object.entries(ph)) {
      const p = wxPhenomenon(k);
      const level = wxAlertLevel(v);
      if (!p || !level) continue;
      if ((byKey.get(p.key)?.level || 0) < level) byKey.set(p.key, { key: p.key, icon: p.icon, level });
    }
    return { entity: ent.alert, level: wxAlertLevel(st.state) || 1, phenomena: [...byKey.values()] };
  }

  // JMA Weather: its level is 0 with nothing in force, else the highest warning's (2 advisory … 5 emergency warning).
  // A phenomenon the card has no words for keeps its official name; in Japanese, the official name is the tooltip.
  _jmaAlertModel(ent, st) {
    const n = wxNumber(st.state);
    if (n == null) return null;
    const byKey = new Map();
    for (const x of n > 0 ? st.attributes.warnings : []) {
      const w = wxJmaWarning(x, this._lang());
      const key = w && (w.key ?? `jma_${x.phenomenon}`);
      if (!w || (byKey.get(key)?.level || 0) >= w.level) continue;
      byKey.set(key, { key, icon: w.icon, level: w.level, label: w.key ? undefined : w.name, title: w.official || undefined });
    }
    return { entity: ent.alert, level: wxJmaLevel(n) ?? 1, phenomena: [...byKey.values()] };
  }

  _droughtModel(ent) {
    const st = this._st(ent.vigieau);
    if (wxUnavailable(st)) return null;
    const a = st.attributes;
    const level = wxDroughtLevel(st.state) ?? wxDroughtLevel(a.niveau ?? a.level ?? a.alert_level ?? a.niveau_gravite);
    if (level == null) return null;
    let list = a.restrictions ?? a.usages ?? [];
    if (list && !Array.isArray(list) && typeof list === "object") list = Object.entries(list).map(([usage, text]) => ({ usage, text }));
    const restrictions = (Array.isArray(list) ? list : [])
      .map((r) =>
        typeof r === "string"
          ? { usage: r }
          : { usage: r.usage ?? r.thematique ?? r.categorie ?? r.nom ?? r.name ?? "", text: r.text ?? r.restriction ?? r.description ?? r.niveau ?? "" },
      )
      .filter((r) => r.usage);
    return { entity: ent.vigieau, level, restrictions };
  }

  // The fires around the home, the ones over left out: how many, the nearest one's distance and town; null without any.
  _fireModel(ent) {
    const st = this._st(ent.fire);
    if (wxUnavailable(st) || !Array.isArray(st.attributes.alerts)) return null;
    const fires = st.attributes.alerts.filter((f) => f && typeof f === "object" && f.status !== "inactive");
    if (!fires.length) return null;
    const dist = (f) => wxNumber(f.distance_km) ?? Number.POSITIVE_INFINITY;
    const near = fires.reduce((a, b) => (dist(b) < dist(a) ? b : a));
    const d = Number.isFinite(dist(near)) ? `${wxFmtNum(this._fmtLang(), dist(near), 0)} km` : "";
    const n = fires.length;
    return {
      entity: ent.fire,
      text: n > 1 ? this._t(d ? "fires_near" : "fires", { n, d }) : d ? this._t("fire_near", { d }) : this._t("fires", { n }),
      title: String(near.commune || near.title || ""),
      // Reported, not confirmed yet: orange instead of red.
      color: WX_ALERT_COLORS[fires.some((f) => f.status !== "reported") ? 4 : 3],
    };
  }

  // The local risk of flood from watch up, with its river station and the water's rise; null when clear, when
  // CrueVeille's alert is off, or when its station gives no water level.
  _floodModel(ent) {
    const st = this._st(ent.flood);
    const level = wxUnavailable(st) ? null : wxFloodLevel(st);
    if (level == null || level < 2 || !wxFloodActive(st)) return null;
    const a = st.attributes;
    const water = wxNumber(a.water_level_m);
    const rise = wxNumber(a.rise_cm_h);
    const parts = [a.station_name, water != null && `${wxFmtNum(this._fmtLang(), water, 2)} m`, rise != null && `${rise > 0 ? "+" : ""}${wxFmtNum(this._fmtLang(), rise, 1)} cm/h`];
    return { entity: ent.flood, level, text: this._t("flood_risk", { v: this._t(`lvlw_${level}`) }), title: parts.filter(Boolean).join(" · ") };
  }

  // The moon: its phase drawn from its age, named by the Moon integration when it is there (same phase, its words);
  // mirrored in the southern hemisphere. Lunar Phase, when it is there, gives the age, the light, moonrise / moonset
  // and the next full and new moons; what it lacks is computed as without it.
  _moonModel(ent) {
    const now = new Date();
    const lp = this._st(ent.lunar_phase);
    const lunar = wxUnavailable(lp) ? null : lp.attributes;
    const num = (v) => (v == null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
    const date = (v) => {
      const d = v ? new Date(v) : null;
      return d && !Number.isNaN(d.getTime()) ? d : null;
    };
    const lunarAge = num(lunar?.moon_age);
    const age = lunarAge != null && lunarAge >= 0 && lunarAge < WX_SYNODIC ? lunarAge : wxMoonAge(now);
    const st = this._st(ent.moon);
    const lunarPhase = lunar ? wxNorm(lp.state) : null;
    const named = wxUnavailable(st) ? null : wxNorm(st.state);
    const phase = WX_MOON_PHASES.includes(lunarPhase) ? lunarPhase : WX_MOON_PHASES.includes(named) ? named : wxMoonPhase(age);
    const lit = num(lunar?.illumination_fraction);
    const inDays = (d) => new Date(now.getTime() + d * 864e5);
    const future = (v) => {
      const d = date(v);
      return d && d.getTime() > now.getTime() - 864e5 ? d : null;
    };
    const computed = this._astro()?.moon || null;
    const rise = date(lunar?.moonrise);
    const set = date(lunar?.moonset);
    return {
      age,
      phase,
      light: lit != null && lit >= 0 && lit <= 100 ? lit / 100 : wxMoonLight(age),
      flip: Number(this._hass.config?.latitude) < 0,
      nextFull: future(lunar?.next_full_moon) || inDays((WX_SYNODIC / 2 - age + WX_SYNODIC) % WX_SYNODIC),
      nextNew: future(lunar?.next_new_moon) || inDays(WX_SYNODIC - age),
      entity: lunar ? ent.lunar_phase : ent.moon,
      times: rise || set ? { rise: rise || computed?.rise || null, set: set || computed?.set || null } : computed,
    };
  }

  // Precipitation: today's total from the provider, and the sums of the hourly forecast over the next 6 and 24 hours.
  _rainTotals(ent, hourly, unit) {
    // From the start of the current hour: the next 6 hours are this one and the 5 after it.
    const from = new Date();
    from.setMinutes(0, 0, 0);
    const sum = (h) =>
      hourly
        .filter((x) => {
          const t = new Date(x.datetime).getTime();
          return t >= from.getTime() && t < from.getTime() + h * 3600000;
        })
        .reduce((acc, x) => acc + (wxNumber(x.precipitation) || 0), 0);
    const hasAmounts = hourly.some((x) => x.precipitation != null);
    const today = this._num(ent.daily_precipitation);
    // A forecast sum of 0 is no rain: null, so the chips and this gate agree on hiding it.
    const next = (h) => (hasAmounts ? sum(h) || null : null);
    const out = {
      unit: this._st(ent.daily_precipitation)?.attributes.unit_of_measurement || unit,
      today,
      next6: next(6),
      next24: next(24),
    };
    return out.today != null || out.next6 != null || out.next24 != null ? out : null;
  }

  _airModel(ent) {
    const pollutants = Object.entries(ent.air || {})
      .map(([key, id]) => {
        const st = this._st(id);
        if (wxUnavailable(st)) return null;
        const level = wxAirLevel(st, key);
        if (level == null) return null;
        const unit = st.attributes.unit_of_measurement;
        return { key, entity: id, level, value: unit && unit !== "AQI" ? `${wxFmtNum(this._fmtLang(), wxNum(st), 0)} ${unit}` : null };
      })
      .filter(Boolean);
    const st = this._st(ent.aqi);
    let level = wxUnavailable(st) ? null : wxAirLevel(st);
    if (level == null && pollutants.length) level = Math.max(...pollutants.map((p) => p.level));
    if (level == null) return null;
    const zone = st?.attributes["Nom de la zone"] || st?.attributes.zone || "";
    const ahead = this._st(wxAheadOf(this._hass, ent.aqi));
    return { level, value: wxNum(st), entity: ent.aqi || pollutants[0]?.entity, zone, pollutants, tomorrow: ahead ? wxAirLevel(ahead) : null };
  }

  _pollenModel(ent) {
    const ids = ent.pollen || [];
    const riskSt = this._st(ent.pollen_risk);
    const risk = wxUnavailable(riskSt) ? null : wxPollenLevel(riskSt.state, riskSt.attributes);
    const items = ids
      .map((id) => {
        const st = this._st(id);
        if (wxUnavailable(st)) return null;
        const level = wxPollenLevel(st.state, st.attributes);
        if (level == null) return null;
        const species = wxSpecies(wxNorm(id.split(".")[1])) || wxSpecies(wxNorm(st.attributes.friendly_name)) || "tree";
        return { entity: id, species, level };
      })
      .filter(Boolean)
      .sort((a, b) => b.level - a.level);
    if (!items.length && risk == null) return null;
    // The overall risk when a sensor gives it, else the most present species.
    const level = risk ?? Math.max(0, ...items.map((x) => x.level));
    const ahead = this._st(wxAheadOf(this._hass, ent.pollen_risk));
    return { items, level, entity: risk != null ? ent.pollen_risk : items[0]?.entity, tomorrow: ahead ? wxPollenLevel(ahead.state, ahead.attributes) : null };
  }

  // A weather station's illuminance and solar radiation (#80), in their sensor's unit: lux past 1 000 read in klx.
  _lightModel(ent) {
    const read = (id) => {
      const st = this._st(id);
      const v = wxNum(st);
      return v == null ? null : { v, unit: st.attributes.unit_of_measurement || "", entity: id };
    };
    const lux = read(ent.illuminance);
    const irr = read(ent.irradiance);
    return lux || irr ? { lux, irr } : null;
  }

  _lightTexts({ lux, irr }) {
    const fmt = this._fmtLang();
    return { lux: lux ? wxFmtLux(fmt, lux) : null, irr: irr ? `${wxFmtNum(fmt, irr.v, 0)} ${irr.unit || "W/m²"}` : null };
  }

  _tempUnit(a) {
    return a.temperature_unit || this._hass.config?.unit_system?.temperature || "°C";
  }

  // Convert each observation independently, leaving the provider and forecasts untouched.
  _localModel(ent, a, tempUnit) {
    const temperature = (role) => {
      const st = this._st(ent[role]);
      const n = wxNum(st);
      return n == null ? wxNumber(a[role]) : wxTempIn(n, st.attributes.unit_of_measurement, tempUnit);
    };
    const h = this._num(ent.humidity);
    const humidity = h != null && h >= 0 && h <= 100 ? h : null;
    return {
      temp: temperature("temperature"),
      feels: temperature("apparent_temperature"),
      dewPoint: temperature("dew_point"),
      humidity: humidity ?? wxNumber(a.humidity),
      humidityEntity: humidity != null ? ent.humidity : undefined,
    };
  }

  // `wide`: the full screen detail, which shows more hours and days.
  _model(wide = false) {
    const hass = this._hass;
    const ent = this._entities();
    const lang = this._lang();
    const tf = wxTimeOpts(hass);
    const st = this._st(ent.weather);
    const a = st.attributes;
    const sun = this._sunModel(ent);
    // sun.sun decides day or night when there is one; a "clear-night" while the sun is up then reads as sunny.
    const night = sun ? !sun.up : st.state === "clear-night";
    const cond = wxDayCond(st.state, night);
    const tempUnit = this._tempUnit(a);
    const fc = this._fc || {};
    const now = Date.now();
    const local = this._localModel(ent, a, tempUnit);

    // Daylight hours of the day, to draw the hourly icons by day or by night.
    const tod = (d) => d.getHours() * 60 + d.getMinutes();
    const isNight = (d) => (sun ? tod(d) < tod(sun.rise) || tod(d) >= tod(sun.set) : d.getHours() < 7 || d.getHours() >= 21);
    const hourly = (fc.hourly || [])
      .filter((x) => new Date(x.datetime).getTime() > now - 3600000)
      .slice(0, Math.max(0, Number(this._config.hours) || 0, wide ? 24 : 0))
      .map((x) => ({ ...x, night: x.is_daytime != null ? !x.is_daytime : isNight(new Date(x.datetime)) }));
    const dailyAll = fc.daily || (fc.twice_daily ? wxFoldTwiceDaily(fc.twice_daily, tf.timeZone) : a.forecast || []);
    // From today's local midnight (in the server time zone when the profile uses it): a provider serving yesterday's
    // entry (a legacy `forecast` attribute, for one) must not show it next to "Today".
    const dayStart = wxDayStart(new Date(), tf.timeZone).getTime();
    const daily = dailyAll
      .filter((x) => new Date(x.datetime).getTime() >= dayStart || wxSameDay(x.datetime, new Date(), tf.timeZone))
      .slice(0, Math.max(0, Number(this._config.days) || 0, wide ? 10 : 0));
    const today = dailyAll.find((x) => wxSameDay(x.datetime, new Date(), tf.timeZone));

    const uvSensor = this._num(ent.uv);
    const uvV = uvSensor ?? wxNumber(a.uv_index);
    const hourlyUv = (fc.hourly || []).filter((x) => wxSameDay(x.datetime, new Date(), tf.timeZone)).map((x) => x.uv_index);
    const uvMax = this._num(ent.uv_max) ?? wxNumber(today?.uv_index) ?? (hourlyUv.some((v) => v != null) ? Math.max(...hourlyUv.filter((v) => v != null)) : null);
    const uv = uvV != null ? { v: uvV, level: wxUvLevel(uvV), max: uvMax, entity: uvSensor != null ? ent.uv : ent.weather } : null;

    const lst = this._st(ent.lightning_counter);
    const ldist = this._st(ent.lightning_distance);
    let lightning = null;
    if (lst?.attributes.eclairs_20_min != null) {
      // A storm sensor carrying its own strikes and the nearest one's distance (Niak Weather).
      lightning = {
        count: wxNumber(lst.attributes.eclairs_20_min),
        dist: wxNumber(lst.attributes.eclair_le_plus_proche_km),
        unit: "km",
        entity: ent.lightning_counter,
      };
    } else if (wxNum(lst) != null) {
      lightning = { count: wxNum(lst), dist: wxNum(ldist), unit: ldist?.attributes.unit_of_measurement || "km", entity: ent.lightning_counter };
    }
    const storm = WX_STORM.has(cond) ? null : hourly.find((x, i) => i > 0 && WX_STORM.has(x.condition));

    const chances = {};
    for (const k of ["rain_chance", "snow_chance", "freeze_chance"]) {
      const v = this._num(ent[k]);
      if (v != null) chances[k] = v;
    }

    return {
      lang,
      fmt: this._fmtLang(),
      tf,
      ent,
      st,
      a,
      cond,
      night,
      color: wxCondColor(cond, night),
      temp: local.temp,
      humidity: local.humidity,
      humidityEntity: local.humidityEntity,
      feels: local.feels,
      dewPoint: local.dewPoint,
      currentWind: this._windNow(ent, ent.currentWind || {}),
      tempUnit,
      hi: wxNumber(today?.temperature),
      lo: wxNumber(today?.templow),
      hourly,
      daily,
      uv,
      air: this._airModel(ent),
      rain: this._rainModel(ent),
      chances,
      alerts: this._alertModel(ent),
      warnings: wxWarnings(hass, ent.warnings, lang),
      // The sources the config names, plus the detected warning sensor when it has a doubt to add in its section.
      warningsAway: wxWarningsAway(hass, [...(ent.warnings || []), this._config.entities?.alert]),
      alertAway: !!ent.alert && wxUnavailable(this._st(ent.alert)),
      vigieau: this._droughtModel(ent),
      fire: this._fireModel(ent),
      flood: this._floodModel(ent),
      lightning,
      storm: storm ? wxTime(this._fmtLang(), storm.datetime, true, tf) : null,
      pollen: this._pollenModel(ent),
      sun,
      moon: this._moonModel(ent),
      totals: this._rainTotals(ent, fc.hourly || [], a.precipitation_unit || "mm"),
      clouds: this._num(ent.cloud_cover) ?? wxNumber(a.cloud_coverage),
      light: this._lightModel(ent),
      trend: this._trend?.id === (ent.pressure || ent.weather) ? this._trend : null,
      sunTimes: this._astro()?.sun || null,
      wind: this._windModel(ent),
    };
  }

  // The status pill: the highest weather warning, else a fire nearby, a flood risk from orange, lightning nearby, else
  // the condition.
  _status(m) {
    const top = Math.max(0, ...(m.alerts?.phenomena || []).map((p) => p.level), ...m.warnings.map((w) => w.level));
    if (top >= 2) return { text: this._t("vigilance_level", { v: this._t(`lvl_${top}`) }), color: WX_ALERT_COLORS[top], alert: true };
    if (m.fire) return { text: m.fire.text, color: m.fire.color, alert: true };
    if (m.flood?.level >= 3) return { text: m.flood.text, color: WX_ALERT_COLORS[m.flood.level], alert: true };
    if (m.lightning?.count > 0 && m.lightning.dist != null) {
      return { text: this._t("lightning_near", { d: `${wxFmtNum(m.fmt, m.lightning.dist, 0)} ${m.lightning.unit}` }), color: WX_BOLT_COLOR, alert: true };
    }
    return { text: wxCondLabel(m.lang, m.cond), color: m.color, alert: false };
  }

  _fmtTemp(m, t, digits = 1) {
    return `${wxFmtNum(m.fmt, t, digits)}°`;
  }

  // The title: the place, which stays the same whatever the provider.
  _name(st) {
    return this._config.name || wxWeatherName(this._st(this._defaultId()) || st) || this._t("title");
  }

  // ── Render ──
  _render() {
    const c = this._config;
    const ent = this._entities();
    const st = this._st(ent.weather);
    const still = c.animations === false;
    // The mini card's class in every state: its narrow layout (no badge, a smaller gap) holds when unavailable too.
    const cls = [this._compact() ? "mini" : "", still ? "still" : ""].filter(Boolean).join(" ");
    const haCard = `<ha-card${cls ? ` class="${cls}"` : ""}>`;
    if (!st) {
      wxMorph(this.shadowRoot, `<style>${WX_STYLES}</style>${haCard}<div class="empty"><ha-icon icon="mdi:weather-cloudy-alert"></ha-icon>${wxEsc(
        c.entity ? `${this._t("no_weather")} (${c.entity})` : this._t("no_weather"),
      )}</div></ha-card>`);
      return;
    }
    if (wxUnavailable(st)) {
      const name = this._name(st);
      const off = this._t("unavailable");
      const header = this._illustrated()
        ? this._banner(
            { name, ent, still, cond: "unknown", night: this._bannerNight(null), sky: this._bannerNight(null), icon: "mdi:weather-cloudy-alert", color: WX_IDLE, status: { text: off, color: WX_IDLE, alert: false, show: true } },
            `${this._refreshButton()}${this._zoomButton()}`,
          )
        : `<div class="header"><div class="badge"><ha-icon icon="mdi:weather-cloudy-alert"></ha-icon></div>` +
          this._titles(wxEsc(ent.weather), name, "", { text: off, color: WX_IDLE, alert: false }) +
          `${this._refreshButton()}${this._zoomButton()}</div>`;
      wxMorph(this.shadowRoot, `<style>${WX_STYLES}</style><style>:host{--wx-color:${WX_IDLE}}</style>${haCard}${header}${this._providerMenu()}</ha-card>`);
      this._closePopup();
      return;
    }
    const m = this._model();
    m.name = this._name(st);
    m.status = this._status(m);
    m.still = still;
    m.illustrated = this._illustrated();
    // The compact mini card keeps its two buttons; refresh shows once it is unfolded.
    const buttons = `${this._compact() ? "" : this._refreshButton()}${this._popupButton()}${this._zoomButton()}`;
    const head =
      `<style>${WX_STYLES}</style><style>:host{--wx-color:${m.color}}</style>` +
      haCard +
      (!this._headerShown() ? "" : m.illustrated ? this._bannerOf(m, buttons) : this._header(m, { sub: m.status.alert && !this._compact(), buttons }));
    const body = `${head}${this._headerShown() ? this._providerMenu() : ""}${this._warningBanner(m, this._compact() ? 1 : 4)}${this._compact() ? this._miniBody(m) : this._fullBody(m)}</ha-card>`;
    wxKeepView(
      this.shadowRoot,
      this.shadowRoot,
      () => {
        wxMorph(this.shadowRoot, body);
      },
      !this._byPointer,
    );
    this._fitPill();
    if (this._popup) this._renderPopup();
  }

  // The status pill: a dot and the status text, in the status colour (a warning's, the lightning's, else the condition's).
  _pill(status) {
    return `<span class="st${status.alert ? " alert" : ""}" style="--st-color:${status.color}" title="${wxEsc(status.text)}" aria-label="${wxEsc(status.text)}"><span class="dot"></span><span class="stt">${wxEsc(status.text)}</span></span>`;
  }

  // The titles: the name and the status pill on the title row (the pill right after the name), the subtitle under
  // them. Where the pill goes is measured after each render (see wxPlacePill).
  _titles(more, name, sub, status) {
    const line = sub ? `<div class="sub" title="${wxEsc(sub)}">${wxEsc(sub)}</div>` : "";
    const prov = this._providerButton();
    return (
      `<div class="titles" data-more="${more}"><div class="trow"><div class="name">${wxEsc(name)}</div>${status ? this._pill(status) : ""}</div>` +
      `${prov ? `<div class="srow">${prov}${line}</div>` : line}</div>`
    );
  }

  // The header shared by the card and its full screen detail: badge, titles (the condition as a subtitle when
  // `sub`), the status pill, then the caller's buttons (popup/zoom, or close).
  _header(m, { sub = false, buttons = "" } = {}) {
    return (
      `<div class="header"><div class="badge" data-more="${wxEsc(m.ent.weather)}"><ha-icon icon="${wxCondIcon(m.cond, m.night)}"></ha-icon></div>` +
      // The condition as a subtitle only when the pill shows a warning (else the pill already names it).
      this._titles(wxEsc(m.ent.weather), m.name, sub && m.status.alert ? wxCondLabel(m.lang, m.cond) : "", m.status) +
      `${buttons}</div>`
    );
  }

  // show_header: false / show_current: false (full card only): its sections on their own, without the header (and its
  // buttons) or the weather now. The mini card keeps both: its header holds the detail button.
  _headerShown() {
    return this.constructor.mini || this._config.show_header !== false;
  }

  _currentShown() {
    return this.constructor.mini || this._config.show_current !== false;
  }

  // ── Illustrated header ──
  // `illustration: false` keeps the classic header (and the scene in the body).
  _illustrated() {
    return this._config.illustration !== false;
  }

  // `illustration_theme: day | night` forces the banner; null when it follows Home Assistant (auto).
  _forcedNight() {
    const theme = this._config.illustration_theme;
    return theme === "night" ? true : theme === "day" ? false : null;
  }

  // Night colours of the banner (its sky, lawn and buttons): forced by `illustration_theme`, else Home Assistant's
  // dark theme only (the ha-* charter); the scene itself still follows the real day or night by sun.sun.
  _bannerNight(_m) {
    const forced = this._forcedNight();
    if (forced != null) return forced;
    return !!this._hass?.themes?.darkMode;
  }

  // The banner of the card from its model: the weather now (scene, icon, colour) by the real day or night — the sun
  // stays the sun on a dark theme (#63) — on a sky in the theme's colours; the icon in the status colour (a
  // warning's or the lightning's when there is one, else the condition's).
  _bannerOf(m, buttons) {
    const night = this._forcedNight() ?? m.night;
    const cond = wxDayCond(m.st.state, night);
    // The body shows the temperature big (every layout): the subtitle tells the feels-like instead, after the
    // condition when a warning takes the pill (else the pill names the condition).
    const feels = m.feels != null ? this._t("feels_like", { v: this._fmtTemp(m, m.feels, 0) }) : "";
    return this._banner(
      {
        name: m.name,
        sub: [m.status.alert ? wxCondLabel(m.lang, cond) : "", feels].filter(Boolean).join(" · "),
        ent: m.ent,
        still: m.still,
        moon: m.moon,
        cond,
        night,
        sky: this._bannerNight(m),
        icon: wxCondIcon(cond, night),
        color: m.status.alert ? m.status.color : wxCondColor(cond, night),
        status: m.status,
      },
      buttons,
    );
  }

  // The 90px banner: the title, its status pill and the subtitle on the sky at the left, the card's animated scene at
  // the right, a lawn strip edge to edge at the bottom, the buttons on one line in the top right corner.
  _banner(b, buttons) {
    this._uid ||= ++wxUid;
    const more = wxEsc(b.ent.weather);
    const scene = wxScene(b.cond, b.night, b.still, b.moon).replace(/(id="|url\(#)wx-/g, `$1wx${this._uid}-`);
    return (
      `<div class="banner${b.sky ? " night" : ""}" style="--wx-icon:${b.color}">` +
      `<div class="bscene" data-more="${more}">${scene}</div>` +
      `<div class="htext"><div class="badge" data-more="${more}"><ha-icon icon="${b.icon}"></ha-icon></div>` +
      `${this._titles(more, b.name, b.sub, b.status)}</div>` +
      (buttons ? `<div class="hbtns">${buttons}</div>` : "") +
      '<div class="ground"></div></div>'
    );
  }

  // The banner of the `warning_entities` under the header: one row per warning, in its level's colour, the highest
  // first (`max` rows); nothing when there is none.
  _warningBanner(m, max) {
    const note = this._warningsAwayNote(m);
    if (!m.warnings.length) return note;
    const rows = m.warnings.slice(0, max).map((w) => {
      const level = this._t("vigilance_level", { v: this._t(`lvl_${w.level}`) });
      const title = w.title || (w.ph ? this._t(`ph_title_${w.ph}`) : level);
      return (
        `<div class="warning lvl${w.level}" style="--k:${WX_ALERT_COLORS[w.level]}" data-more="${wxEsc(w.entity)}" role="button" tabindex="0" title="${wxEsc(`${title} · ${level}`)}">` +
        `<ha-icon icon="${w.icon}"></ha-icon><span class="wt">${wxEsc(title)}</span></div>`
      );
    });
    const more = m.warnings.length - max;
    return `<div class="warnings" role="status" aria-label="${wxEsc(this._t("s_alerts"))}">${rows.join("")}${more > 0 ? `<div class="warnings-more">+${more}</div>` : ""}</div>${note}`;
  }

  // A discreet line while a source named in the config does not answer: no warning shown is then no all-clear (#114).
  _warningsAwayNote(m) {
    const { away, all } = m.warningsAway;
    if (!away.length) return "";
    const text = this._t(all ? "warnings_away" : "warnings_partly_away");
    return (
      `<div class="warnings-away" data-more="${wxEsc(away[0])}" role="button" tabindex="0" title="${wxEsc(`${text} · ${away.join(", ")}`)}">` +
      `<ha-icon icon="mdi:cloud-question-outline"></ha-icon><span>${wxEsc(text)}</span></div>`
    );
  }

  // The hero shared by the card and its full screen detail: the scene, the big temperature, the feels-like
  // (always in the detail; on the card only when it differs, and not under the illustrated header, whose subtitle
  // tells it) and the chips.
  _hero(m, { feelsAlways = false, scene = true } = {}) {
    const show = m.feels != null && (feelsAlways || (!m.illustrated && Math.round(m.feels) !== Math.round(m.temp ?? m.feels)));
    const feels = show ? `<div class="feels">${wxEsc(this._t("feels_like", { v: this._fmtTemp(m, m.feels, 0) }))}</div>` : "";
    const chips = this._heroChips(m);
    return (
      `<div class="hero">${scene ? `<div data-more="${wxEsc(m.ent.weather)}">${wxScene(m.cond, m.night, m.still, m.moon)}</div>` : ""}` +
      `<div class="info">${this._bigTemp(m)}${feels}${chips.length ? `<div class="chips">${chips.join("")}</div>` : ""}</div></div>`
    );
  }

  _bigTemp(m) {
    const hilo =
      m.hi != null
        ? `<span class="hilo">↑<b>${this._fmtTemp(m, m.hi, 0)}</b>${m.lo != null ? ` ↓<b>${this._fmtTemp(m, m.lo, 0)}</b>` : ""}</span>`
        : "";
    return `<div class="big" data-more="${wxEsc(m.ent.weather)}"><span class="val">${wxFmtNum(m.fmt, m.temp, 1)}<small>${wxEsc(m.tempUnit)}</small></span>${hilo}</div>`;
  }

  _heroChips(m) {
    const a = m.a;
    const out = [];
    if (m.humidity != null) out.push(wxChip("mdi:water-percent", `${wxFmtNum(m.fmt, m.humidity, 0)} %`, { title: this._t("humidity"), more: m.humidityEntity }));
    if (m.dewPoint != null) out.push(wxChip("mdi:water-thermometer", this._fmtTemp(m, m.dewPoint, 1), { title: this._t("dew_point") }));
    if (m.currentWind.speed != null) {
      const { b, unit, gust, speed } = m.currentWind;
      const title = `${this._t("wind")}${gust != null ? ` · ${this._t("gusts", { v: `${wxWindSpeed(m.fmt, gust, unit)} ${unit}` })}` : ""}`;
      const arrow = b ? `<span class="arrow" style="transform:rotate(${(b.deg + 180) % 360}deg)"><ha-icon icon="mdi:navigation"></ha-icon></span>` : '<ha-icon icon="mdi:weather-windy"></ha-icon>';
      out.push(
        `<span class="chip" title="${wxEsc(title)}">${arrow}<span class="ct">${wxEsc(`${wxWindSpeed(m.fmt, speed, unit)} ${unit}${b ? ` ${b.label}` : ""}`)}</span></span>`,
      );
    }
    if (a.pressure != null) {
      const unit = a.pressure_unit || "hPa";
      // Rising or falling past 1 hPa in 3 hours, the delta read in the unit of its source (a pressure sensor's unit
      // may not be the weather entity's).
      const d = m.trend?.delta ?? null;
      const hpa = d == null ? null : wxToHpa(d, m.trend.unit);
      const dir = hpa == null ? null : hpa >= 1 ? "up" : hpa <= -1 ? "down" : "steady";
      const digits = /^(inhg|psi)$/i.test(m.trend?.unit || "") ? 2 : 1;
      const delta = d == null ? "" : `${d > 0 ? "+" : d < 0 ? "−" : ""}${wxFmtNum(m.fmt, Math.abs(d), digits)} ${m.trend.unit}`;
      const icon = { up: "mdi:trending-up", down: "mdi:trending-down", steady: "mdi:trending-neutral" }[dir] || "mdi:gauge";
      out.push(
        wxChip(icon, `${wxFmtNum(m.fmt, Number(a.pressure), 0)} ${unit}`, {
          title: `${this._t("pressure")}${dir ? ` · ${this._t(`trend_${dir}`, { v: delta })}` : ""}`,
          cls: dir ? `trend ${dir}` : "",
          more: m.ent.pressure,
        }),
      );
    }
    if (m.clouds != null) out.push(wxChip("mdi:cloud-percent-outline", this._t("clouds_n", { v: wxFmtNum(m.fmt, m.clouds, 0) }), { title: this._t("cloud_cover"), more: m.ent.cloud_cover }));
    if (m.uv) out.push(wxChip("mdi:sun-wireless-outline", this._t("uv_n", { v: wxFmtNum(m.fmt, m.uv.v, 0) }), { color: WX_UV[m.uv.level].color, cls: "tint", more: m.uv.entity, title: this._t(`uv_${m.uv.level}`) }));
    if (m.light) {
      const texts = this._lightTexts(m.light);
      if (m.light.lux) out.push(wxChip("mdi:brightness-5", texts.lux, { cls: "light", title: this._t("illuminance"), more: m.light.lux.entity }));
      if (m.light.irr) out.push(wxChip("mdi:sun-angle-outline", texts.irr, { cls: "light", title: this._t("solar_radiation"), more: m.light.irr.entity }));
    }
    if (m.pollen?.level >= 1) {
      out.push(
        wxChip("mdi:flower-pollen", this._t("pollen_chip", { v: this._t(`pl_${m.pollen.level}`).toLowerCase() }), {
          color: WX_LEVEL_COLORS[m.pollen.level],
          cls: "tint",
          more: m.pollen.entity,
          title: this._t("pollen_risk"),
        }),
      );
    }
    if (m.air) {
      out.push(
        wxChip("mdi:air-filter", this._t("air_chip", { v: this._t(`aq_${m.air.level}`).toLowerCase() }), {
          color: WX_AQ_COLORS[m.air.level],
          cls: "tint",
          more: m.air.entity,
          title: this._t("air_index"),
        }),
      );
    }
    return out;
  }

  _fullBody(m) {
    this._shown ||= new Set();
    // The illustrated header already shows the scene.
    // Without the header, the scene shows in the hero (when the weather now is shown).
    const hero = this._currentShown() ? this._hero(m, { scene: !m.illustrated || !this._headerShown() }) : "";
    return hero + this._sections(m, this._shown);
  }

  // A section's entry animations (bars growing, the curve drawing itself) play when it first shows in `shown`, not
  // on every update: the forecasts, for one, arrive after the first render.
  _sections(m, shown, names = this._config.sections || WX_SECTIONS) {
    return names
      .map((s) => {
        const out = WX_SECTION_RENDER[s]?.(this, m) || "";
        if (!out || shown.has(s)) return out;
        shown.add(s);
        return out.replace('class="section ', 'class="section enter ');
      })
      .join("");
  }

  // ── Full screen detail ──
  // A layer over the whole window, appended to the page's body so that no card container clips it: the card's header,
  // a larger scene, then the sections side by side as the width allows, with 24 hours and 10 days of forecast.
  // It closes with its button, Escape, or the browser's back button on a phone.
  // Shown on every layout, including the compact mini card (beside its detail button), so full screen is one click away.
  // ── Refresh ──
  // Asks every integration behind the card (weather, UV, pollen, air quality, alerts…) for fresh data, one
  // homeassistant.update_entity per entity so that one failing doesn't stop the others. The icon turns until all
  // have answered (at least a moment, so that a fast answer is still seen).
  _refreshButton() {
    if (this._config.refresh === false) return "";
    const label = wxEsc(this._t(this._refreshing ? "refreshing" : "refresh"));
    return `<button class="zoom refresh" data-action="refresh" title="${label}" aria-label="${label}"${this._refreshing ? ' data-busy="1" aria-busy="true"' : ""}><ha-icon icon="mdi:refresh"></ha-icon></button>`;
  }

  async _refresh() {
    if (this._refreshing || !this._hass) return;
    const ids = wxEntIds(this._entities()).filter((id) => id in this._hass.states);
    if (!ids.length) return;
    this._refreshing = true;
    this._patchRefresh();
    const started = Date.now();
    await Promise.allSettled(ids.map((id) => this._hass.callService("homeassistant", "update_entity", { entity_id: id })));
    const left = WX_REFRESH_MIN - (Date.now() - started);
    if (left > 0) await new Promise((resolve) => setTimeout(resolve, left));
    this._refreshing = false;
    this._patchRefresh();
  }

  // The buttons change in place (card and full screen detail): no rebuild, the animations go on.
  _patchRefresh() {
    const label = this._t(this._refreshing ? "refreshing" : "refresh");
    for (const root of [this.shadowRoot, this._popup?.shadowRoot]) {
      for (const b of root?.querySelectorAll?.('[data-action="refresh"]') || []) {
        b.title = label;
        b.setAttribute("aria-label", label);
        if (this._refreshing) {
          b.setAttribute("data-busy", "1");
          b.setAttribute("aria-busy", "true");
        } else {
          b.removeAttribute("data-busy");
          b.removeAttribute("aria-busy");
        }
      }
    }
  }

  _popupButton() {
    if (this._config.popup === false) return "";
    const label = wxEsc(this._t("popup_open"));
    return `<button class="zoom" data-action="popup" title="${label}" aria-label="${label}"><ha-icon icon="mdi:fullscreen"></ha-icon></button>`;
  }

  _openPopup() {
    // A popup left behind (its host already gone from the page) does not block a new one.
    if (this._popup?.isConnected) return;
    if (this._popup) this._closePopup(true);
    const host = document.createElement("div");
    host.className = `weather-plus-popup${this._config.animations === false ? " still" : ""}`;
    const root = host.attachShadow({ mode: "open" });
    this._watchPress(root);
    root.addEventListener("click", (ev) => {
      this._pressing = false;
      const path = ev.composedPath();
      if (path.some((n) => n.dataset?.action === "close") || !path.some((n) => n.classList?.contains?.("sheet"))) {
        this._closePopup();
        return;
      }
      this._onClick(ev);
    });
    this._onPopupKey = (ev) => {
      this._byPointer = false;
      if (ev.key === "Escape") this._closePopup();
      else if (ev.key === "Tab") this._trapFocus(ev);
      else if ((ev.key === "Enter" || ev.key === " ") && ev.composedPath?.()[0]?.dataset?.more) this._onClick(ev);
    };
    // A popstate that lands back on its own entry comes from a dialog opened over it and closed (Home Assistant's
    // dialogs go back on close): the popup stays.
    this._onPopupBack = (ev) => {
      if (!ev?.state?.weatherPlusPopup) this._closePopup(true);
    };
    document.addEventListener("keydown", this._onPopupKey);
    window.addEventListener?.("popstate", this._onPopupBack);
    window.history?.pushState?.({ weatherPlusPopup: true }, "");
    this._bodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.body.appendChild(host);
    this._popup = host;
    // A wind rose shown in the full screen only: its sensors are looked up and its history read now.
    const wind = !wxShowsWind(this._config, false) && wxShowsWind(this._config, true);
    if (wind) this._ent = null;
    this._applyPause();
    this._popupShown = new Set();
    this._popupParts = null;
    this._renderPopup();
    if (wind) this._fetchWind(this._entities());
    root.querySelector?.(".close")?.focus?.({ preventScroll: true });
  }

  // Tab and Shift+Tab go round the full screen detail's controls and never reach the page behind it: past the last
  // one back to the first, before the first one to the last, from outside the detail into it.
  _trapFocus(ev) {
    const root = this._popup?.shadowRoot;
    const items = Array.from(root?.querySelectorAll?.('button:not([disabled]), a[href], [tabindex="0"]') || []).filter((n) => !n.getClientRects || n.getClientRects().length);
    if (!items.length) return;
    const active = root.activeElement;
    let next = null;
    if (!active) next = ev.shiftKey ? items.at(-1) : items[0];
    else if (!ev.shiftKey && active === items.at(-1)) next = items[0];
    else if (ev.shiftKey && active === items[0]) next = items.at(-1);
    if (!next) return;
    ev.preventDefault();
    next.focus({ preventScroll: true });
  }

  // `fromBack`: the back button already left the history entry the popup added.
  _closePopup(fromBack = false) {
    if (!this._popup) return;
    const host = this._popup;
    this._popup = null;
    this._popupParts = null;
    // Its wind rose's history is no longer read.
    if (!wxShowsWind(this._config, false) && wxShowsWind(this._config, true)) this._ent = null;
    host.remove();
    document.removeEventListener("keydown", this._onPopupKey);
    window.removeEventListener?.("popstate", this._onPopupBack);
    document.body.style.overflow = this._bodyOverflow || "";
    if (!fromBack && window.history?.state?.weatherPlusPopup) window.history.back();
    this.shadowRoot?.querySelector?.('[data-action="popup"]')?.focus?.({ preventScroll: true });
  }

  _renderPopup() {
    const st = this._st(this._entities().weather);
    if (!st || wxUnavailable(st)) return;
    const m = this._model(true);
    m.name = this._name(st);
    m.status = this._status(m);
    m.still = this._config.animations === false;
    const close = wxEsc(this._t("popup_close"));
    // Alerts and rain beside the weather now, the hourly forecast across, the other sections in columns; in the
    // order of `sections` (then the editor's for the others, with popup_all_sections).
    const names = wxPopupSections(this._config);
    const side = names.filter((n) => n === "alerts" || n === "rain");
    const across = names.filter((n) => n === "hourly");
    const rest = names.filter((n) => !side.includes(n) && !across.includes(n));
    const color = `:host{--wx-color:${m.color}}`;
    const cls = `popup${m.still ? " still" : ""}`;
    const content =
      this._header(m, { sub: true, buttons: `${this._refreshButton()}<button class="close" data-action="close" title="${close}" aria-label="${close}"><ha-icon icon="mdi:close"></ha-icon></button>` }) +
      this._providerMenu() +
      this._warningBanner(m, 10) +
      `<div class="top">${this._hero(m, { feelsAlways: true })}` +
      `<div class="side">${this._sections(m, this._popupShown, side)}</div></div>` +
      this._sections(m, this._popupShown, across) +
      `<div class="flow">${this._sections(m, this._popupShown, rest)}</div>`;
    const root = this._popup.shadowRoot;
    const p = this._popupParts;
    if (p) {
      // Updates rewrite the card inside the sheet only: the sheet keeps its scroll position and does not replay its
      // entry animation, the hourly strip keeps its scroll, the focused control gets its focus back.
      wxSetText(p.color, color);
      wxSetAttr(p.sheet, "aria-label", m.name);
      if (p.card.className !== cls) p.card.className = cls;
      wxKeepView(
        root,
        p.sheet,
        () => {
          wxMorph(p.card, content);
        },
        !this._byPointer,
      );
      this._fitBackdrop();
      this._fitPill();
      return;
    }
    root.innerHTML =
      `<style>${WX_STYLES}${WX_POPUP_STYLES}</style><style class="wx-color">${color}</style>` +
      `<div class="blur"></div><div class="backdrop"><div class="sheet" role="dialog" aria-modal="true" aria-label="${wxEsc(m.name)}">` +
      `<ha-card class="${cls}">${content}</ha-card></div></div>`;
    const parts = { color: root.querySelector?.("style.wx-color"), sheet: root.querySelector?.(".sheet"), card: root.querySelector?.("ha-card.popup") };
    this._popupParts = parts.color && parts.sheet && parts.card ? parts : null;
    this._fitBackdrop();
    this._fitPill();
    if (parts.card) this._resize?.observe(parts.card);
  }

  // The page behind the detail is only blurred when the theme's background colour lets it show through. A computed
  // colour has an alpha as rgba(…) or after a slash.
  _fitBackdrop() {
    const sheet = this._popupParts?.sheet;
    if (!sheet || typeof getComputedStyle !== "function") return;
    const color = getComputedStyle(sheet).backgroundColor;
    this._popup.classList.toggle("solid", !!color && !/^rgba|\/|transparent/.test(color));
  }

  // A pill on a line of its own leaves it for a moment to be measured: the card keeps the height it had before the
  // drawing meanwhile, or a page scrolled to its end would move up.
  _fitPill() {
    const { style } = this;
    if (style) style.minHeight = `${this._fitHeight || 0}px`;
    this._measurePill();
    if (!style) return;
    style.minHeight = "";
    this._fitHeight = this.offsetHeight;
  }

  // The status pill's place on the card's header and on the detail's (see wxPlacePill).
  _measurePill() {
    if (typeof getComputedStyle !== "function") return;
    for (const root of [this.shadowRoot, this._popup?.shadowRoot]) {
      for (const row of root?.querySelectorAll?.(".trow") || []) {
        const banner = row.closest(".banner");
        wxPlacePill(banner || row.closest(".header"), row, banner?.querySelector(".ground"));
      }
    }
  }

  _miniBody(m) {
    const lines = [];
    if (m.rain && (m.rain.raining || m.rain.next != null)) lines.push(`<div class="line"><ha-icon icon="mdi:weather-rainy"></ha-icon><span class="rain-text">${wxEsc(m.rain.headline)}</span></div>`);
    // The illustrated header already tells the condition (its pill, or its subtitle with a warning) and the feels-like.
    else if (!m.illustrated) {
      const feels = m.feels != null ? ` · ${this._t("feels_like", { v: this._fmtTemp(m, m.feels, 0) })}` : "";
      lines.push(`<div class="line"><ha-icon icon="${wxCondIcon(m.cond, m.night)}"></ha-icon><span>${wxEsc(wxCondLabel(m.lang, m.cond) + feels)}</span></div>`);
    }
    const chips = wxAlertChips(this, m, { onlyActive: true }).slice(0, 2);
    return (
      `<div class="content">${m.illustrated ? "" : `<div data-more="${wxEsc(m.ent.weather)}">${wxScene(m.cond, m.night, m.still, m.moon)}</div>`}` +
      `<div class="info">${this._bigTemp(m)}${lines.join("")}${chips.length ? `<div class="chips">${chips.join("")}</div>` : ""}</div></div>`
    );
  }

  // ── Actions ──
  _onClick(ev) {
    this._pressing = false;
    if (ev.detail === 0) this._byPointer = false;
    const el = ev.composedPath().find((n) => n.dataset && (n.dataset.action || n.dataset.more));
    // A click elsewhere on the card closes the list of providers, and does nothing else
    if (this._provOpen && !["providers", "provider", "compare"].includes(el?.dataset.action)) {
      this._openProviders(false);
      return;
    }
    if (!el) return;
    if (el.dataset.action === "zoom") {
      this._toggleZoom(ev);
      return;
    }
    if (el.dataset.action === "popup") {
      this._openPopup();
      return;
    }
    if (el.dataset.action === "providers") {
      this._openProviders(!this._provOpen);
      return;
    }
    if (el.dataset.action === "provider") {
      this._pickProvider(el.dataset.id);
      if (ev.detail === 0) this._focusProvider();
      return;
    }
    if (el.dataset.action === "compare") {
      this._openProviders(false);
      this._openCompare(true);
      if (ev.detail === 0) (this._popup?.shadowRoot || this.shadowRoot).querySelector?.(".cmp-x")?.focus?.({ preventScroll: true });
      return;
    }
    if (el.dataset.action === "compare-hours") {
      this._cmpHours = Number(el.dataset.hours);
      this._update();
      return;
    }
    if (el.dataset.action === "compare-close") {
      this._openCompare(false);
      if (ev.detail === 0) this._focusProvider();
      return;
    }
    if (el.dataset.action === "refresh") {
      this._refresh();
      return;
    }
    if (el.dataset.more) this._moreInfo(el.dataset.more);
  }

  // From the full screen, the popup closes first: it would cover Home Assistant's more-info on versions where that is
  // not a top-layer dialog, and the more-info's history entry must not sit on top of the popup's. It opens once the
  // back() of the close has left the popup's entry, so that it goes back to the dashboard when closed.
  _moreInfo(entityId) {
    const fire = () => this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true }));
    if (!this._popup) {
      fire();
      return;
    }
    const goesBack = !!window.history?.state?.weatherPlusPopup;
    this._closePopup();
    if (!goesBack) {
      fire();
      return;
    }
    const once = () => {
      window.removeEventListener("popstate", once);
      fire();
    };
    window.addEventListener("popstate", once);
  }
}

export class WeatherPlusMiniCard extends wxMini(WeatherPlusCard) {}

wxRegister("weather-plus-card", WeatherPlusCard, "picker_card");
wxRegister("weather-plus-mini-card", WeatherPlusMiniCard, "picker_mini");
