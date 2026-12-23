# ioBroker.vis-2-widgets-zuhause

VIS-2 widget set for a wall tablet in a dark design: tiles with five behaviours, PIN dialog,
weather, value card, school substitution plan and card backgrounds.

Install from GitHub (no npm release): `iob url https://github.com/Sven-83/ioBroker.vis-2-widgets-zuhause`,
then `iob add vis-2-widgets-zuhause` (VIS-2 only loads widget sets that have an instance) and restart `vis-2`.

German documentation: [docs/de/README.md](docs/de/README.md).

## Widgets

| Widget | Purpose |
|---|---|
| Kachel | 88 × 88 tile: `schalter`, `schalter-pin`, `status-aus`, `status`, `status-warnung`; badges (lock, CO2, light), diagnosis (no reception, low battery, stale value), ack feedback, long press popup, animations |
| PIN-Dialog | number pad for `schalter-pin` tiles; the PIN is checked by a script, never in the browser |
| Wetter | up to 7 days, temperature + WMO weather code (e.g. open-meteo-weather) |
| Werte-Karte | list of values (temperatures, energy), optional footer and tap target view, placeholder variant |
| Schul-Liste | substitution plan of selected classes (JSON data points written by a script) |
| Karte | card background with group titles and divider lines |
| Grundriss | floor plan SVG with device pins (JSON list), light glow per zone, blind daylight, red tint of open windows; brightness and height popups |
| Etagen-Panel | side panel of a floor plan: light, sockets, blinds, security |
| Klima | floor heating tile with setpoint popup |
| Kopfzeile | page head: small line, title, view tabs, date and clock |
| Legende | one line legend of the tile signs |
| Seiten-Wechsel | shows a view and switches it when a tab of the head line is tapped, so pages stay inside a frame (Jäger menu) |
| Saugroboter | page for a Dreame robot (adapter dreamehome): rooms on the floor plan in order, mode, suction, max suction, water 1–32, mop wash area, route, repeats; start/pause/stop with progress |
| Energie | BK215 balcony storage (adapter bk215, Sunlit cloud): page with live flow solar → battery → inverter → home ↔ grid, battery modules and level curve with full/empty estimate, solar inputs and forecast (open-meteo, calibrated with the own yield), chart today / week / month / year / all time with self-sufficiency and savings; or a start page card that warns when the battery is empty or the cloud is gone |
| Heizung | floor heating page with JUNG HOME thermostats (adapter junghome-bt-mesh): rooms of the floor plan glow in the colour of their temperature, round symbol per room, setpoint wheel with boost, vacation setback with return date and pre-heating, key figures; rooms without a JUNG HOME thermostat show their sensor |
| Netzwerk | UniFi network (adapter unifi-map): start page tile (sketched console, ring and corner show slow links, failure, update available or running, grey without data) and a page with the map from the console downwards (cable, mesh, section without UniFi, port and speed, failed devices and those behind them); tap a device for details. Reads only |
| Rücksprung | invisible: after the idle time (default 120 s, 0 = off) closes open popups and details, goes back to the start tab and the start entry of the Jäger menu and dims a Fully Kiosk tablet (JavaScript interface); the first touch on the dark screen only wakes it, motion wakes it too. While dimmed the endless animations rest to save battery. Touches in frames of the same origin count, a playing video or live image holds the return back |
| Tablets | battery of up to three wall tablets on switched charging plugs: one ring each, green = on battery, gold with a light running round = charging, red = problem (plug without reception, not charging); the popup shows power, signal strength and temperature. Read only |
| Gartenlicht | garden lamps in one tile: the picture shows exactly the lamps that are on, a tap switches all of them, a long press opens the popup with every lamp, groups (fixed ones and up to three own) and one list of run times (time or sunset, several days, any lamps). An ioBroker script does the timing and confirms the run times |
| Befeuchter | humidifier behind a smart plug: the tile shows the humidity (and the remaining run time or "Auto"), air strokes drift up while it runs; a tap starts the last setting or switches off, a long press opens Aus / An / Auto with run time (15 min – 8 h or without end) or target humidity, night rest and window pause. An ioBroker script switches and confirms |
| Urlaub | vacation mode as a snow globe (house and snow in winter, palm and sand in summer): grey = off or planned, yellow = running, with the date of the return; heat waves while the heating warms up again, a question mark when the return is overdue. A tap opens the popup with calendar, start and return; ending needs the PIN. An ioBroker script switches and confirms |

The colours come from CSS variables (`--card`, `--sw-on`, …) with dark defaults, so a project CSS can
theme all widgets at once.

## Development

```
npm run npm      # install root + src-widgets
npm test         # unit tests of the logic (node:test)
npm run lint
npm run build    # vite build -> widgets/vis-2-widgets-zuhause (committed)
```

## License

MIT, see [LICENSE](LICENSE). Fonts: Barlow (SIL Open Font License, src-widgets/src/fonts/OFL.txt).
