# ha-weather-card

<!-- ha-marketplace:exclude-start -->
[![Marketplace](https://img.shields.io/badge/Marketplace-Custom-41BDF5.svg)](https://www.home-assistant.io/integrations/marketplace/)
[![HACS Validation](https://github.com/juju35/ha-weather-card/actions/workflows/hacs.yml/badge.svg)](https://github.com/juju35/ha-weather-card/actions/workflows/hacs.yml)
[![Validate](https://github.com/juju35/ha-weather-card/actions/workflows/validate.yml/badge.svg)](https://github.com/juju35/ha-weather-card/actions/workflows/validate.yml)
[![Lint](https://github.com/juju35/ha-weather-card/actions/workflows/lint.yml/badge.svg)](https://github.com/juju35/ha-weather-card/actions/workflows/lint.yml)
[![Release](https://img.shields.io/github/v/release/juju35/ha-weather-card)](https://github.com/juju35/ha-weather-card/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://github.com/juju35/ha-weather-card/blob/main/LICENSE)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-FFDD00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/julienstep9)
<!-- ha-marketplace:exclude-end -->

<p align="center"><img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/icon.svg" alt="Weather Plus Card" width="120"></p>

<p align="center">💛 <b>Free and open source.</b> Support my work with a coffee or a <a href="https://github.com/juju35/ha-weather-card">star on GitHub ⭐</a><br>
<a href="https://buymeacoffee.com/julienstep9"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="36"></a></p>

<p align="center">
  <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/meteo_france.png" alt="Météo-France" width="64">&nbsp;&nbsp;
  <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/blitzortung.png" alt="Blitzortung" width="64">&nbsp;&nbsp;
  <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/vigieau.png" alt="VigiEau" width="64">&nbsp;&nbsp;
  <a href="https://github.com/vico34/pyroveille"><img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/pyroveille.png" alt="PyroVeille" width="64"></a>&nbsp;&nbsp;
  <a href="https://github.com/vico34/crueveille"><img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/crueveille.png" alt="CrueVeille" width="64"></a>&nbsp;&nbsp;
  <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/openuv.png" alt="OpenUV" width="64">&nbsp;&nbsp;
  <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/atmofrance.png" alt="Atmo France" width="64">&nbsp;&nbsp;
  <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/waqi.png" alt="WAQI" width="64">&nbsp;&nbsp;
  <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/google_air_quality.png" alt="Google Air Quality" width="64">&nbsp;&nbsp;
  <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/meteoalarm.png" alt="Meteoalarm" width="64">&nbsp;&nbsp;
  <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/dwd_weather_warnings.png" alt="DWD Weather Warnings" width="64">&nbsp;&nbsp;
  <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/nws_alerts.png" alt="NWS Alerts" width="64">&nbsp;&nbsp;
  <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/lunar_phase.png" alt="Lunar Phase" width="64">&nbsp;&nbsp;
  <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/netatmo.png" alt="Netatmo" width="64">&nbsp;&nbsp;
  <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/ecowitt.png" alt="Ecowitt" width="64">&nbsp;&nbsp;
  <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/weatherflow.png" alt="WeatherFlow" width="64">&nbsp;&nbsp;
  <a href="https://github.com/glockpete/ha-jma"><img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/jma.png" alt="JMA Weather" width="64"></a>
</p>

An animated weather card for Home Assistant that brings together everything the weather integrations of your instance know: the weather now and its forecasts, **rain in the next hour**, **weather warnings**, **thunderstorms and lightning nearby**, **air quality and pollutants**, **UV index**, **pollen**, **VigiEau drought restrictions**, **wildfires and flood risk nearby** and a **wind rose** from your weather station, with a mini card. Add it, it finds the weather entity and the sensors around it by itself. The sky comes alive: the sun turns, clouds drift, rain and snow fall, lightning flashes.

[![Open your Home Assistant instance and open a repository inside the Marketplace.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-weather-card&category=plugin)

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/scenes.gif" alt="Animated scenes" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/scenes-dark.gif" alt="Animated scenes, dark theme" width="400"> |

| Card | Type | What it shows |
|---|---|---|
| [Weather](#weather-card) | `custom:weather-plus-card` | The weather now in an animated scene, then alerts, rain in the next hour, hourly and daily forecasts, air quality, UV, pollen and sun. |
| [Weather mini](#mini-card) | `custom:weather-plus-mini-card` | The same weather on two lines, with a zoom to the full card. |

| Weather | Storm | Mini |
|---|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/card.png" alt="Weather" width="169"> | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/storm.png" alt="Storm" width="374"> | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/mini.png" alt="Mini" width="400"> |

Like the other `ha-*` cards: header with a status pill, illustration next to the state, mini card with a detail button, a visual editor in the dashboard UI covering every option (the entity overrides in its folded **Advanced** section, as YAML), English, French, German, Spanish, Serbian (Cyrillic and Latin), Italian, Dutch, European Portuguese, Polish, Romanian, Danish, Swedish, Bulgarian, Russian, Ukrainian, Hungarian, Slovak, Czech, Slovenian, Latvian, Greek and Japanese labels following the Home Assistant language, light and dark themes, a single Marketplace install with no dependency.

## Features

### Weather card

`custom:weather-plus-card` — A `weather` entity and the sensors of the weather integrations around it.

- **Animated scene** for each condition, by day and by night (from `sun.sun`): the sun's rays turn and its glow breathes, at night the moon, in its real phase, shines among twinkling stars or peeks above the rain and storm clouds, tinted for the night, clouds drift, rain falls (harder when it pours), snow flutters down, hail bounces, lightning flashes over the cloud, fog rolls and the wind blows in gusts; a warning sign for exceptional weather. `animations: false` or the system's *reduce motion* setting keeps it still. The animations pause while the card is off-screen or the browser tab is hidden, and go on when it shows again
- **Warning banner** (`warning_entities`): the warnings of Meteoalarm, DWD (Deutscher Wetterdienst), GeoSphere Austria, NWS alerts, Météo-France or JMA Weather (Japan) sensors under the header, one row per warning with its title, in its level's colour (yellow, orange, red), the highest first; a click opens its entity. The same warning from two services (Meteoalarm and the national one) shows once, and the alerts section no longer says there is no warning while the banner shows one. It hides itself when there is no warning
- **Warnings unavailable**: when a source of `warning_entities` (or `entities.alert`) does not answer, a discreet line reads *Warnings temporarily unavailable*, or *Warnings only partly available* while the others still answer. The last warning known is not kept, and the alerts section no longer says there is no warning
- The temperature in large (the weather entity's, or a local outdoor thermometer's: `entities.temperature`) with today's high and low, the feels-like temperature, and chips for humidity, wind (an arrow turned to its direction, gusts on hover), pressure (with its 3-hour trend from the history: rising, falling or steady), cloud cover, UV index, a weather station's outdoor illuminance (lux, in klx past 1 000) and solar radiation (W/m²), pollen and air quality (*Pollen: low*, *Air: fair*, in the colour of their level); a chip shows only when its data is there
- The **status pill** shows the highest weather warning (*Orange warning*, the banner's included), else lightning nearby (*Lightning 6 km away*), else the condition
- Every chip, row and reading opens the more-info dialog of its entity
- **Full screen** button (top right, `popup: false` removes it): the detail over the whole screen and its width, sections side by side as the width allows, with 24 hours and 10 days of forecast; the keyboard focus stays inside it (Tab goes round its controls); it closes with its button, Escape, a click outside or the back button on a phone, and gives the focus back to its button
- **Illustrated header**: a 90px banner on the full and the mini card, the title and the temperature on a day or night sky, the animated scene at the right above a lawn strip, the icon tinted by the status (a warning or nearby lightning, else the condition); `illustration_theme: day | night` forces the sky, `illustration: false` keeps the classic header
- **Refresh** button (top right, `refresh: false` removes it): asks the integrations behind the card — weather, rain, alerts, sensors — for fresh data right away; the icon turns while they answer, even with `animations: false` (not with the system's *reduce motion* setting)
- **A section on its own**: `show_header: false` removes the header and its buttons, `show_current: false` the weather now (scene, temperature and chips); with both, the card is just its `sections` — the sun's course, the forecast or the wind rose as a card of its own, which goes down to 6 columns in a Sections view
- In a Sections view the card takes the full width (12 columns) and goes down to 9; on a narrow card the scene gets smaller, the status pill shortens its text only when the title is down to a few letters (and on the narrowest cards shows its coloured dot only, its text in the tooltip) and the daily rows leave out their range bar

Sections, in the order of `sections` (a section with no data hides itself):

| Section | What it shows | From |
|---|---|---|
| `alerts` | Weather warnings by phenomenon in plain words with their colour (*High waves · yellow*, *Heavy rain · orange*; the official name in the tooltip), pulsing from orange; the wildfires nearby and the distance of the nearest one; the flood risk of the local river; drought restrictions with their level and the restricted uses; lightning strikes and their distance; a poor air quality; thunderstorms in the hourly forecast | Météo-France *weather alert*, JMA Weather, PyroVeille, CrueVeille, VigiEau, Blitzortung, the forecast |
| `rain` | Rain in the next hour as a 5-minute timeline coloured by intensity, with *Heavy rain in 15 min* / *Light rain now, stopping in 10 min*; rain, snow and frost chances; today's rainfall and the forecast totals for the next 6 and 24 hours | Météo-France *next rain*, JMA Weather, *rain / snow / freeze chance*, *daily precipitation*, the hourly forecast |
| `hourly` | Icons by day or night, a temperature curve that draws itself, precipitation probability (or amount) bars, the wind of each hour (an arrow, its speed, the gusts on hover, strong gusts highlighted); scrolls sideways | `weather.get_forecasts` (hourly) |
| `daily` | One row a day: icon, precipitation probability, low and high on a range bar coloured by temperature against the whole week, the current temperature on today's | `weather.get_forecasts` (daily, or twice daily folded into days) |
| `wind` | *Off by default.* A wind rose of the last 24 hours (`wind_hours`): where the wind came from, by sector (16 points), each petal stacked by speed class on the Beaufort steps (< 6, 6–20, 20–29, 29–39, 39–50, 50+ km/h, shown in the station's unit) with its legend; the current wind and gusts beside it, a marker on the rim where it blows from, the dominant direction and the share of calm. The petals open on display; the station's new readings move the marker and the text in place | A weather station's wind direction and speed sensors (Netatmo, Ecowitt, WeatherFlow, Davis…) from the recorder's history; else the weather entity's wind |
| `air` | The air quality index (1 good … 6 extremely poor) with its advice and zone, and tomorrow's next to the title, then each pollutant — PM2.5, PM10, ozone, NO₂, SO₂ — on the six levels, the most degraded first; a poor air (level 4 and up) also shows in the alerts | Atmo France (index and pollutants), or the concentrations of WAQI, AirVisual, Google Air Quality, Airly, sensor.community… placed on the European EAQI thresholds |
| `uv` | The UV index on its scale, its level and the advice that goes with it, today's peak | A UV sensor (Météo-France, OpenUV…), else the weather entity's `uv_index` |
| `pollen` | The overall pollen risk (1 very low … 6 extremely high) with its advice and main species, and tomorrow's next to the title, then one row per species on six levels, the most present first; a high risk (4 and up) also shows in the alerts | Pollens (RNSA), Atmo France, Google Pollen, or any pollen sensor |
| `sun` | The sun's course over the day, sunrise, sunset and the daylight length; dawn, golden hour and dusk | `sun.sun`, and Home Assistant's location |
| `moon` | Today's moon drawn as it looks (mirrored south of the equator), its phase, how much of it is lit and its day in the cycle, moonrise and moonset, the next full and new moons | Computed from the date; the phase name from the [Moon](https://www.home-assistant.io/integrations/moon/) integration when it is set up; with [Lunar Phase](https://github.com/ngocjohn/lunar-phase), its phase, light, age, moonrise, moonset and next full and new moons |

### Mini card

`custom:weather-plus-mini-card` — The weather on two lines, for a compact dashboard.

- The animated scene, the temperature with today's high and low, the rain to come in the hour (the condition and feels-like temperature in the subtitle; without the illustration, in the body), and the active warnings; the highest warning of the banner under the header
- In a Sections view its height follows its content (`rows: auto`)
- The **detail** button (top right) unfolds the full card, and back, as does a click anywhere else (`zoom: false` removes it); the unfolded card has the **Refresh** and **Full screen** buttons. When the weather is unavailable, the folded card shows the **Refresh** button too, to retry
- In a Sections view it takes 6 columns (half a section); on the narrowest sections its status pill shows its dot only, then the badge and the scene step aside for the title and the temperature

| Conditions | Night |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/conditions.png" alt="Conditions" width="329"> | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/night.png" alt="Night" width="315"> |

## Supported integrations

The card works with **any weather integration** (Météo-France, Met.no, Open-Meteo, OpenWeatherMap, Pirate Weather, AccuWeather, Met Office, Environment Canada…): the current conditions come from the `weather` entity, the forecasts from its forecast subscription (`weather.get_forecasts`), with the old `forecast` attribute as a fallback.

The other sections read the sensors of these integrations, found by their translation key, their entity id (English and French) or their attributes; the ones on the weather entity's device come first:

| Data | Integrations | Role in `entities` |
|---|---|---|
| Rain in the next hour | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/meteo_france.png" alt="" width="16"> [Météo-France](https://www.home-assistant.io/integrations/meteo_france/) (`sensor.*_next_rain`), <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/jma.png" alt="" width="16"> [JMA Weather](https://github.com/glockpete/ha-jma) (Japan, `sensor.*_rain_next_hour`; its hourly `rain_outlook` is not it) | `next_rain` |
| Rain, snow, frost chances | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/meteo_france.png" alt="" width="16"> Météo-France | `rain_chance`, `snow_chance`, `freeze_chance` |
| Weather warnings | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/meteo_france.png" alt="" width="16"> Météo-France (`sensor.*_weather_alert`), Niak Weather (*Vigilance officielle*), or any sensor with a green / yellow / orange / red level per phenomenon; <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/jma.png" alt="" width="16"> [JMA Weather](https://github.com/glockpete/ha-jma) (Japan, `sensor.*_warning_level`: advisories and warnings by phenomenon, red from the danger level) | `alert` |
| Thunderstorms | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/blitzortung.png" alt="" width="16"> [Blitzortung](https://github.com/mrk-its/homeassistant-blitzortung) (`lightning_counter`, `lightning_distance`), Niak Weather (*Orage proche*), and the forecast | `lightning_counter`, `lightning_distance` |
| Drought restrictions | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/vigieau.png" alt="" width="16"> VigiEau, Niak Weather (*Restrictions d'eau*, with the restricted uses), or any sensor with a *vigilance / alerte / alerte renforcée / crise* level | `vigieau` |
| Wildfires nearby | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/pyroveille.png" alt="" width="16"> [PyroVeille](https://github.com/vico34/pyroveille) (*Alerte incendie proche*: its fires, their status and their distance) | `fire` |
| Flood risk | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/crueveille.png" alt="" width="16"> [CrueVeille](https://github.com/vico34/crueveille) (*Alerte inondation*, while it is on: *watch* in yellow, *warning* in orange, *critical* in red; the level that turns it on is set in CrueVeille's options, and a station without a recent water level shows nothing) | `flood` |
| UV index | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/meteo_france.png" alt="" width="16"> Météo-France, <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/openuv.png" alt="" width="16"> [OpenUV](https://www.home-assistant.io/integrations/openuv/), <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/openweathermap.png" alt="" width="16"> OpenWeatherMap, <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/pirateweather.png" alt="" width="16"> Pirate Weather…, else the weather entity | `uv`, `uv_max` |
| Pollen | Pollens (RNSA), <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/atmofrance.png" alt="" width="16"> Atmo France, <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/google_pollen.png" alt="" width="16"> Google Pollen, any sensor named after a pollen species (levels 0–5 or 0–6, or words in French or English) | `pollen` (a list), `pollen_risk` |
| Air quality index | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/atmofrance.png" alt="" width="16"> Atmo France *qualité globale*, or any outdoor `aqi` sensor (<img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/waqi.png" alt="" width="16"> WAQI, AirVisual…); else the worst pollutant | `aqi` |
| Pollutants | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/atmofrance.png" alt="" width="16"> Atmo France, <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/waqi.png" alt="" width="16"> WAQI, AirVisual, <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/google_air_quality.png" alt="" width="16"> Google Air Quality, <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/airly.png" alt="" width="16"> Airly, <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/luftdaten.png" alt="" width="16"> sensor.community… (an indoor purifier's PM2.5 is left out; Atmo's day-ahead *-J+1* copies too) | `air` (a map: `pm25`, `pm10`, `o3`, `no2`, `so2`) |
| Wind rose | A local weather station: <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/netatmo.png" alt="" width="16"> [Netatmo](https://www.home-assistant.io/integrations/netatmo/), <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/ecowitt.png" alt="" width="16"> [Ecowitt](https://www.home-assistant.io/integrations/ecowitt/), <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/weatherflow.png" alt="" width="16"> [WeatherFlow](https://www.home-assistant.io/integrations/weatherflow/)… or any sensor with the *wind direction* (degrees or a cardinal point) and *wind speed* device classes, read from the recorder's history; else the weather entity's `wind_bearing` and `wind_speed` | `wind_direction`, `wind_speed`, `wind_gust` |
| Illuminance and solar radiation | A local weather station: <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/ecowitt.png" alt="" width="16"> [Ecowitt](https://www.home-assistant.io/integrations/ecowitt/) (also through [Zigbee2MQTT](https://www.zigbee2mqtt.io/), e.g. the WS90), <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/weatherflow.png" alt="" width="16"> [WeatherFlow](https://www.home-assistant.io/integrations/weatherflow/) (Tempest), Davis (solar radiation)… or any sensor with the *illuminance* or *irradiance* device class; an illuminance sensor is taken only when it is on the weather entity's device or named as outdoor or a station (*outdoor*, *garden*, *weather*, *ws90*…), so an indoor motion sensor's lux is left out — set it in `entities` or in the editor's *Weather station* group otherwise, or `false` to hide its chip | `illuminance`, `irradiance` |
| Current observations | Local sensors in the editor’s *Weather station* group or YAML. The weather entity still supplies the condition, forecasts and any missing or invalid readings. | `temperature`, `apparent_temperature`, `humidity`, `dew_point`, `wind_speed`, `wind_gust_speed`, `wind_bearing` |
| Sun | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/home_assistant.png" alt="" width="16"> `sun.sun` | `sun` |
| Cloud cover | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/meteo_france.png" alt="" width="16"> Météo-France *cloud cover*, else the weather entity's `cloud_coverage` | `cloud_cover` |
| Pressure trend | The weather entity's pressure sensor (else the entity itself), read from the recorder's history | `pressure` |
| Today's rainfall | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/meteo_france.png" alt="" width="16"> Météo-France *daily precipitation* | `daily_precipitation` |
| Tomorrow's air and pollen | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/atmofrance.png" alt="" width="16"> Atmo France's *-J+1* sensors next to the ones in use | — |
| Warning banner | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/meteoalarm.png" alt="" width="16"> [Meteoalarm](https://www.home-assistant.io/integrations/meteoalarm/) (`binary_sensor`, *awareness level* and *headline*), <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/dwd_weather_warnings.png" alt="" width="16"> [DWD Weather Warnings](https://www.home-assistant.io/integrations/dwd_weather_warnings/) (current and advance warning level sensors), [GeoSphere Austria Warnings](https://www.home-assistant.io/integrations/geosphere_austria_warnings/) (active and advance warning level sensors; the warning count sensors are ignored), <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/nws_alerts.png" alt="" width="16"> [NWS Alerts](https://github.com/finity69x2/nws_alerts) (`Alerts` list, by severity), <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/meteo_france.png" alt="" width="16"> Météo-France *weather alert*, <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/jma.png" alt="" width="16"> [JMA Weather](https://github.com/glockpete/ha-jma) (Japan, `sensor.*_warning_level`, each warning with its official name in Japanese) | `warning_entities` option |
| Moon phase | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/home_assistant.png" alt="" width="16"> [Moon](https://www.home-assistant.io/integrations/moon/) (`sensor.moon_phase`), optional | `moon` |
| Moon phase, light, age, moonrise / moonset, next full and new moons | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/images/lunar_phase.png" alt="" width="16"> [Lunar Phase](https://github.com/ngocjohn/lunar-phase) (its *Moon phase* sensor and its attributes), optional; it comes before Moon and the computed values, which fill in what it lacks | `lunar_phase` |

## Prerequisites

- Home Assistant 2024.8 or later with a `weather` entity

<!-- ha-marketplace:exclude-start -->
## Installation

### Via the Marketplace (recommended)

Click the button below to add the repository directly:

[![Add to the Marketplace](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-weather-card&category=plugin)

Then click **Install**, and reload your browser when the Marketplace asks you to. The resource is `/local/community/ha-weather-card/ha-weather-card.js`.

Or manually:

1. Open **Settings → Marketplace → Add from link** (top right; this needs a GitHub account connected)
2. Add `https://github.com/juju35/ha-weather-card` — Type: **Dashboard**
3. Open **Weather Plus Card** and click **Install**
4. Clear your browser cache and refresh

### Manual

1. Download `ha-weather-card.js` and the `ha-weather-card.i18n.*.js` translation files from the [latest release](https://github.com/juju35/ha-weather-card/releases/latest)
2. Copy them all to `config/www/` (without the translation files, the cards show in English)
3. Add the resource in **Settings → Dashboards → Resources**: URL `/local/ha-weather-card.js`, type **JavaScript module**
<!-- ha-marketplace:exclude-end -->

## Configuration

Everything is optional: with no option at all, the card takes the first weather entity and every sensor it recognizes.

```yaml
type: custom:weather-plus-card
```

```yaml
type: custom:weather-plus-card
entity: weather.paris
name: Home
sections: [alerts, rain, hourly, daily, wind, air, pollen]
hours: 18
days: 7
warning_entities:
  - binary_sensor.meteoalarm
  - sensor.berlin_current_warning_level
entities:
  temperature: sensor.garden_temperature
  apparent_temperature: sensor.garden_feels_like
  humidity: sensor.garden_humidity
  dew_point: sensor.garden_dew_point
  uv: sensor.openuv_current_uv_index
  vigieau: sensor.alert_level_in_paris
  wind_bearing: sensor.garden_wind_direction
  wind_gust_speed: sensor.garden_wind_gust
  wind_speed: sensor.garden_wind_speed
  pollen:
    - sensor.pollens_75_graminees
    - sensor.pollens_75_bouleau
```

**Using a local station with a separate forecast provider** — Set one sensor such as `entities.temperature` to select its Home Assistant device. The card looks for the other observations on that device. Without a selection it checks the weather device first, then a single device with both wind speed and temperature. For multiple stations or sensors split across devices, set the roles explicitly. Set a role to `false` to use the provider for that reading. The older `wind_direction` and `wind_gust` names still work. Temperature readings are converted to the provider’s unit and gusts to the displayed wind speed unit.

```yaml
type: custom:weather-plus-mini-card
entity: weather.paris
```

A section on its own, without the header and the weather now:

```yaml
type: custom:weather-plus-card
sections: [sun]
show_header: false
show_current: false
```

| Option | Type | Default | Description |
|---|---|---|---|
| `entity` | string | first `weather.*` | The weather entity |
| `providers` | list | — | Other weather entities for the same place: their provider's name shows in the header, a tap switches (see [Several forecast providers](#several-forecast-providers)) |
| `name` | string | its name | Card title |
| `show_header` | boolean | `true` | Show the header (title, status pill, refresh and full screen buttons); `false` with `show_current: false` leaves the sections on their own. Full card only |
| `show_current` | boolean | `true` | Show the weather now under the header (scene, temperature, chips). Full card only |
| `show_title` | boolean | `true` | Show the title in the header (e.g. `false` under a section heading of your own) |
| `show_subtitle` | boolean | `true` | Show the subtitle under the title |
| `sections` | list | `[alerts, rain, hourly, daily, air, uv, pollen, sun, moon]` | Sections shown, in this order |
| `hours` | number | `12` | Hours of the hourly forecast |
| `days` | number | `5` | Days of the daily forecast |
| `wind_hours` | number | `24` | Hours of history in the wind rose (1 to 168), with the `wind` section (or `popup_all_sections`) |
| `animations` | boolean | `true` | Animate the scene and the sections. `false` stops everything that moves in this card, its transitions too |
| `illustration` | boolean | `true` | Illustrated 90px header (full and mini card): the title on a day or night sky, the animated weather scene at the right, a lawn strip along the bottom, the icon in the status colour (warning, lightning, else the condition). `false` keeps the classic header with the scene in the body |
| `illustration_theme` | string | `auto` | Illustrated header: `auto` (night colours when Home Assistant's theme is dark; the scene and the icon follow the real day or night by `sun.sun`, so a sunny day keeps its sun on a dark theme), `day` or `night` (forces both) |
| `popup` | boolean | `true` | Full screen button that opens the detail over the whole screen |
| `popup_all_sections` | boolean | `false` | The full screen also shows every section left out of `sections` (after them, in the editor's order), wherever something feeds it — a section with no data stays hidden; the wind rose reads the station's history while the full screen is open |
| `refresh` | boolean | `true` | Refresh button that asks the integrations for fresh data (hidden on the folded mini card, unless the weather is unavailable) |
| `zoom` | boolean | `true` | Mini card: detail button to unfold the full card |
| `warning_entities` | list | — | Warning entities shown as a banner under the header (Meteoalarm, DWD, GeoSphere Austria, NWS alerts, Météo-France, JMA Weather); hidden when none has a warning (yellow and up). While one does not answer (unavailable, unknown or missing), a line says so |
| `entities` | map | detected | Overrides of the detected entities, by role (see [Supported integrations](#supported-integrations)); a role set to `false` is turned off (its detected sensor is not used, e.g. `illuminance: false` hides that chip); the editor picks `temperature`, `humidity`, `illuminance` and `irradiance` in its *Weather station* group, the other roles are YAML only. `temperature` and `humidity`: a local outdoor sensor shown in place of the weather entity's reading (both cards), never detected |
| `language` | string | HA language | `en`, `fr`, `de`, `es`, `sr`, `sr-Latn`, `it`, `nl`, `pt`, `pl`, `ro`, `da`, `sv`, `bg`, `ru`, `uk`, `hu`, `sk`, `cs`, `sl`, `lv`, `el` or `ja` |

### Several forecast providers

```yaml
type: custom:weather-plus-card
entity: weather.home            # the one shown by default
providers:
  - weather.home_open_meteo
  - entity: weather.home_met    # with a name of your own
    name: Met.no
```

The provider's name shows under the title; a tap opens the list. The weather now and the hourly and daily forecasts then come from the entity chosen. Your local station, the warnings, the rain in the next hour, the air, the pollen and the other sensors found around `entity` stay. The choice is kept in this browser only: `entity`, the other devices and your automations are left as they are. Without a name, it is the integration's, or the entity's when two come from the same integration. Without `entity`, the first one of the list is the default. Not shown with `show_header: false`.

**Compare**, at the end of the list, lays the providers side by side over the next 24 or 48 hours: a column for each hour, a row for each provider, with its temperature and its precipitation.

- The forecasts are laid on the real hours: an hour a provider says nothing about stays empty. One that only speaks every 3 hours has *3 h* under its name, and its amount is then that of the 3 hours.
- The amount shows in mm (or inches, in the unit of the provider chosen). A provider that only gives a chance of precipitation keeps its percentage, in a dashed frame: it is never turned into an amount.
- A provider without an hourly forecast, or unavailable, says so.
- The forecasts are followed only while the comparison is open. Close it (the cross or Escape) and the card is as you left it, with the same provider.

## Screenshots

| | Light | Dark |
|---|---|---|
| Weather card | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/card.png" alt="" width="169"> | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/card-dark.png" alt="" width="169"> |
| Storm, orange warning | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/storm.png" alt="" width="374"> | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/storm-dark.png" alt="" width="374"> |
| Night | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/night.png" alt="" width="315"> | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/night-dark.png" alt="" width="315"> |
| Wind rose from a weather station | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/wind.png" alt="" width="315"> | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/wind-dark.png" alt="" width="315"> |
| Sections on their own | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/standalone.png" alt="" width="600"> | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/standalone-dark.png" alt="" width="600"> |
| Forecast providers, the list open | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/providers.png" alt="" width="374"> | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/providers-dark.png" alt="" width="374"> |
| Forecast providers compared hour by hour | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/compare.png" alt="" width="374"> | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/compare-dark.png" alt="" width="374"> |
| Moon from Lunar Phase | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/lunar-phase.png" alt="" width="315"> | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/lunar-phase-dark.png" alt="" width="315"> |
| Full screen | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/popup.png" alt="" width="700"> | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/popup-dark.png" alt="" width="700"> |
| Full screen, phone | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/popup-phone.png" alt="" width="241"> | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/popup-phone-dark.png" alt="" width="241"> |
| Mini card | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/mini.png" alt="" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/mini-dark.png" alt="" width="400"> |
| Mini card, expanded | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/mini-zoom.png" alt="Mini card expanded to the full card" width="169"> | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/mini-zoom-dark.png" alt="Mini card expanded to the full card, dark theme" width="169"> |
| Conditions | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/conditions.png" alt="" width="329"> | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/conditions-dark.png" alt="" width="329"> |

### Animated scenes

Each animation has its own GIF, recorded from the mini card:

| Scene | Light | Dark |
|---|---|---|
| Sunny: the sun turns and its rays pulse. | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/scene-sunny.gif" alt="scene sunny" width="292"> | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/scene-sunny-dark.gif" alt="scene sunny dark" width="292"> |
| Windy: clouds hurry across the sky. | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/scene-windy.gif" alt="scene windy" width="292"> | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/scene-windy-dark.gif" alt="scene windy dark" width="292"> |
| Pouring: heavy rain streams under the cloud. | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/scene-pouring.gif" alt="scene pouring" width="292"> | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/scene-pouring-dark.gif" alt="scene pouring dark" width="292"> |
| Snowy: snowflakes drift down and sway. | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/scene-snowy.gif" alt="scene snowy" width="292"> | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/scene-snowy-dark.gif" alt="scene snowy dark" width="292"> |
| Stormy rain: lightning flashes through the rain. | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/scene-lightning-rainy.gif" alt="scene lightning rainy" width="292"> | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/scene-lightning-rainy-dark.gif" alt="scene lightning rainy dark" width="292"> |
| Stormy rain at night: the same storm under the stars. | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/scene-lightning-rainy-night.gif" alt="scene lightning rainy night" width="292"> | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/scene-lightning-rainy-night-dark.gif" alt="scene lightning rainy night dark" width="292"> |
| Clear night: the moon shines and the stars twinkle. | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/scene-clear-night.gif" alt="scene clear night" width="292"> | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/scene-clear-night-dark.gif" alt="scene clear night dark" width="292"> |
| Partly cloudy night: clouds drift past the moon. | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/scene-partlycloudy-night.gif" alt="scene partlycloudy night" width="292"> | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/scene-partlycloudy-night-dark.gif" alt="scene partlycloudy night dark" width="292"> |
| Rainy night: rain falls through the moonlight. | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/scene-rainy-night.gif" alt="scene rainy night" width="292"> | <img src="https://raw.githubusercontent.com/juju35/ha-weather-card/main/screenshots/scene-rainy-night-dark.gif" alt="scene rainy night dark" width="292"> |

## Development

```bash
npm install
npm run build        # bundles src/*.js into dist/ha-weather-card.js and stamps the version of package.json
npm run check        # builds and checks the bundle (run in CI)
npm test             # unit tests, no browser
npm run screenshots  # renders the cards with mock data into screenshots/, and the animated GIFs (needs ffmpeg)
```

`src/shared.js` holds the i18n, the entity discovery, the mini card and the editor, `src/scene.js` the animated scenes, `src/sections.js` the sections and the styles, and `src/weather-plus-card.js` the cards; the build concatenates them into the single file the Marketplace installs. `dist/` is not committed: `npm run build` creates it locally, CI builds it on every push, and the release workflow attaches the built file to the release, which is where the Marketplace installs it from.

### Releasing

1. Bump `version` in `package.json`
2. Add a `## <version>` section at the top of [CHANGELOG.md](https://github.com/juju35/ha-weather-card/blob/main/CHANGELOG.md)
3. Merge to `main`, then run the **Release** workflow by hand (`gh workflow run release.yml`): it builds the bundle, creates the tag and the GitHub release with the changelog section as notes, and attaches `ha-weather-card.js`

## Translations

The cards auto-detect the language from your Home Assistant settings. Currently supported:

| Language | Code |
|---|---|
| English | `en` |
| Français | `fr` |
| Deutsch | `de` |
| Español | `es` |
| Српски | `sr` |
| Srpski (latinica) | `sr-Latn` |
| Italiano | `it` |
| Nederlands | `nl` |
| Português (Portugal) | `pt` |
| Polski | `pl` |
| Română | `ro` |
| Dansk | `da` |
| Svenska | `sv` |
| Български | `bg` |
| Русский | `ru` |
| Українська | `uk` |
| Magyar | `hu` |
| Slovenčina | `sk` |
| Čeština | `cs` |
| Slovenščina | `sl` |
| Latviešu | `lv` |
| Ελληνικά | `el` |
| 日本語 | `ja` |

A language with a region uses its base language (`it-IT` gives Italian); Brazilian Portuguese (`pt-BR`) falls back on European Portuguese.

Contributions for additional languages are welcome!

## License

[MIT](https://github.com/juju35/ha-weather-card/blob/main/LICENSE)

## Support

If you find this project useful, you can support its development:

<a href="https://buymeacoffee.com/julienstep9"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="50"></a>
