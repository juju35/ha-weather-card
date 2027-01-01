// ── Comparing the forecast providers hour by hour (#123) ─────────────────────
// A column for each hour, a row for each provider. Nothing is guessed: an hour a provider says nothing about stays
// empty, and a chance of rain is never read as an amount.
import { wxFmtNum, wxNumber, wxTempIn, wxTime, wxToMm } from "./shadow-dom-patching.js";

export const WX_COMPARE_HOURS = [24, 48];
const WX_HOUR = 3600000;

// The hours from the one under way, on the clock shown (a time zone at half past the hour included).
export function wxCompareHours(now, count, tz) {
  const start = now - (Number(wxDayParts(new Date(now), tz).minute) * 60000 + (now % 60000));
  return Array.from({ length: count }, (_, i) => start + i * WX_HOUR);
}

// A provider's forecast laid on those hours: { cells, step }. `step` is the number of hours between two of its entries.
export function wxCompareCells(forecast, hours, from = {}, to = {}) {
  const cells = hours.map(() => null);
  const times = [];
  for (const x of forecast || []) {
    const t = new Date(x.datetime).getTime();
    if (!Number.isFinite(t)) continue;
    times.push(t);
    const i = Math.floor((t - hours[0]) / WX_HOUR);
    if (i < 0 || i >= hours.length || cells[i]) continue;
    const temp = wxNumber(x.temperature);
    const rain = wxNumber(x.precipitation);
    const chance = wxNumber(x.precipitation_probability);
    cells[i] = {
      temp: temp == null ? null : wxTempIn(temp, from.temp, to.temp),
      rain: rain == null ? null : from.rain === to.rain ? rain : wxToMm(rain, from.rain) / wxToMm(1, to.rain),
      chance,
    };
  }
  times.sort((a, b) => a - b);
  const gaps = times.slice(1).map((t, i) => t - times[i]).filter((g) => g > 0);
  return { cells, step: gaps.length ? Math.max(1, Math.round(Math.min(...gaps) / WX_HOUR)) : 1 };
}

// rows: [{ name, state, cells, step }]; `state` is "ok", "wait", "none" (no hourly forecast) or "off" (unavailable).
export function wxCompareHtml(card, { rows, hours, count, units, fmt, lang, tf }) {
  const t = (k) => wxEsc(card._t(k));
  const buttons = WX_COMPARE_HOURS.map((n) => `<button class="cmp-h" data-action="compare-hours" data-hours="${n}" aria-pressed="${n === count}">${n} h</button>`).join("");
  const days = [];
  for (const at of hours) {
    const key = wxDayKey(at, tf.timeZone);
    if (days.at(-1)?.key === key) days.at(-1).span++;
    else days.push({ key, at, span: 1 });
  }
  const first = (i) => (i && wxDayKey(hours[i], tf.timeZone) !== wxDayKey(hours[i - 1], tf.timeZone) ? " day" : "");
  const head =
    `<tr><td class="cmp-n"></td>${days.map((d, i) => `<th colspan="${d.span}" scope="colgroup" class="cmp-d${i ? " day" : ""}"><span>${wxEsc(wxDay(lang, d.at, tf))}</span></th>`).join("")}</tr>` +
    `<tr><td class="cmp-n"></td>${hours.map((h, i) => `<th scope="col" class="cmp-t${first(i)}">${i ? wxEsc(wxTime(fmt, h, true, tf)) : t("now")}</th>`).join("")}</tr>`;
  const cell = (c, i) => {
    if (!c || (c.temp == null && c.rain == null && c.chance == null)) return `<td class="cmp-c${first(i)}"></td>`;
    const temp = c.temp == null ? "" : `<b>${wxFmtNum(fmt, c.temp, 0)}°</b>`;
    const rain =
      c.rain != null
        ? `<span class="cmp-mm${c.rain > 0 ? "" : " dry"}">${wxFmtNum(fmt, c.rain, units.rain === "in" ? 2 : 1)}</span>`
        : c.chance != null
          ? `<span class="cmp-pc" title="${t("cmp_chance")}">${wxFmtNum(fmt, c.chance, 0)} %</span>`
          : "";
    return `<td class="cmp-c${first(i)}">${temp}${rain}</td>`;
  };
  const body = rows
    .map((r) => {
      const note = r.state === "ok" && r.step > 1 ? `<small>${r.step} h</small>` : "";
      const name = `<th scope="row" class="cmp-n"><span>${wxEsc(r.name)}</span>${note}</th>`;
      if (r.state !== "ok") return `<tr>${name}<td class="cmp-no" colspan="${hours.length}"><span>${r.state === "wait" ? "…" : t(r.state === "off" ? "unavailable" : "cmp_none")}</span></td></tr>`;
      return `<tr>${name}${r.cells.map(cell).join("")}</tr>`;
    })
    .join("");
  const cells = rows.flatMap((r) => (r.state === "ok" ? r.cells : [])).filter(Boolean);
  const key = [
    cells.some((c) => c.temp != null) ? `<span><b>12°</b>${t("cmp_temp")}</span>` : "",
    cells.some((c) => c.rain != null) ? `<span><span class="cmp-mm">1</span>${wxEsc(`${card._t("cmp_rain")} (${units.rain})`)}</span>` : "",
    cells.some((c) => c.rain == null && c.chance != null) ? `<span><span class="cmp-pc">40 %</span>${t("cmp_chance")}</span>` : "",
  ].join("");
  return (
    `<div class="compare" role="group" aria-label="${t("compare")}"><div class="cmp-head"><span class="cmp-title">${t("compare")}</span>${buttons}` +
    `<button class="cmp-x" data-action="compare-close" title="${t("popup_close")}" aria-label="${t("popup_close")}"><ha-icon icon="mdi:close"></ha-icon></button></div>` +
    `<div class="cmp-scroll" tabindex="0"><table><thead>${head}</thead><tbody>${body}</tbody></table></div>${key ? `<div class="cmp-key">${key}</div>` : ""}</div>`
  );
}
