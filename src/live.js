const formatters = {}, weatherCache = {}, retryAt = {}, inFlight = new Set(), fx = $('#weather'), brush = fx.getContext('2d'), clouds = $('#clouds'), haze = $('#haze');
let live = true, wx = null, clockKey = '', lastPaint = 0, particles = [], cloudKey = '', solarKey = '', solarTimes;
function local(id, now) {
    const fmt = formatters[id] ??= new Intl.DateTimeFormat('en-US', { timeZone: places[id][2], hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZoneName: 'short' });
    const p = Object.fromEntries(fmt.formatToParts(now).map(v => [v.type, v.value]));
    return { date: p.year + '-' + p.month + '-' + p.day, minute: +p.hour * 60 + (+p.minute) + p.second / 60, abbr: p.timeZoneName };
}
function solar(id, date) {
    const [lat, lon] = places[id], d = Date.parse(date + 'T12:00Z'), n = (d - Date.UTC(+date.slice(0, 4), 0, 1)) / 86400000 - .5;
    const g = 2 * Math.PI * n / 365, r = Math.PI / 180;
    const eq = 229.18 * (.000075 + .001868 * Math.cos(g) - .032077 * Math.sin(g) - .014615 * Math.cos(2 * g) - .040849 * Math.sin(2 * g));
    const decl = .006918 - .399912 * Math.cos(g) + .070257 * Math.sin(g) - .006758 * Math.cos(2 * g) + .000907 * Math.sin(2 * g) - .002697 * Math.cos(3 * g) + .00148 * Math.sin(3 * g);
    const half = 4 * Math.acos(Math.cos(90.833 * r) / (Math.cos(lat * r) * Math.cos(decl)) - Math.tan(lat * r) * Math.tan(decl)) / r;
    return [-half, half].map(x => Math.round(local(id, new Date(d + 60000 * (x - 4 * lon - eq))).minute));
}
function lightTime(min, rise, set) {
    const knots = [[0, 0], [rise - 90, 265], [rise - 30, 360], [rise, 390], [rise + 80, 460], [(rise + set) / 2, 720], [set - 160, 930], [set - 60, 1050], [set, 1110], [set + 35, 1145], [set + 90, 1200], [1440, 1440]];
    const i = knots.findIndex(k => k[0] > min), [a, b] = knots[i - 1], [c, d] = knots[i];
    return b + (min - a) * (d - b) / (c - a);
}
function stamp(t) { let h = Math.floor(t / 60); return (h % 12 || 12) + ':' + String(Math.floor(t % 60)).padStart(2, '0') + (h < 12 ? ' AM' : ' PM'); }
function condition(c) {
    const code = c.weather_code, storm = code >= 95, snow = (code >= 71 && code <= 77) || code === 85 || code === 86 || c.snowfall > 0;
    const rain = !snow && (storm || (code >= 50 && code < 70) || (code >= 80 && code <= 82) || c.precipitation > 0);
    const fog = code === 45 || code === 48, cover = clamp((c.cloud_cover ?? [0, 25, 60, 100][code] ?? 90) / 100);
    const description = storm ? 'Thunderstorms' : snow ? 'Snow' : rain ? (code < 60 && code >= 51 ? 'Drizzle' : 'Rain') : fog ? 'Fog' : code === 0 ? 'Clear' : code === 1 ? 'Mostly clear' : code === 2 ? 'Partly cloudy' : 'Overcast';
    return { description, cover, snow, rain, storm, fog, wind: c.wind_speed_10m || 0, dir: c.wind_direction_10m || 0, mist: Math.max(fog ? .68 : 0, clamp(1 - (c.visibility ?? 18000) / 14000) * .74), strength: clamp((c.precipitation || 0) / 2) };
}
async function refreshWeather(id) {
    if (inFlight.has(id))
        return;
    inFlight.add(id);
    const ctrl = new AbortController(), timeout = setTimeout(() => ctrl.abort(), 10000);
    try {
        const [lat, lon, zone] = places[id];
        const params = new URLSearchParams({ latitude: lat, longitude: lon, timezone: zone, temperature_unit: 'fahrenheit', wind_speed_unit: 'mph', forecast_days: 2, daily: 'sunrise,sunset', current: 'temperature_2m,weather_code,cloud_cover,precipitation,snowfall,visibility,wind_speed_10m,wind_direction_10m' });
        const response = await fetch('https://api.open-meteo.com/v1/forecast?' + params, { signal: ctrl.signal, cache: 'no-store', referrerPolicy: 'no-referrer' });
        if (!response.ok)
            throw Error('weather unavailable');
        const { current: c, daily } = await response.json();
        if (!Number.isFinite(c?.temperature_2m) || !Number.isFinite(c.weather_code))
            throw Error('missing observations');
        weatherCache[id] = { time: Date.now(), current: c, daily, weather: condition(c) };
        retryAt[id] = 0;
    }
    catch {
        retryAt[id] = Date.now() + 180000;
    }
    finally {
        clearTimeout(timeout);
        inFlight.delete(id);
        if (live && active === id)
            syncNow(true);
    }
}
function syncNow(force = false) {
    if (!live || !active)
        return;
    const id = active, now = Date.now(), p = local(id, new Date(now)), entry = weatherCache[id], age = now - (entry?.time || 0), failed = retryAt[id] > now;
    if (age >= 900000 && !failed && !inFlight.has(id))
        refreshWeather(id);
    const key = id + p.date + Math.floor(p.minute) + ':' + (entry?.time || 0) + failed + inFlight.has(id) + (age >= 2700000);
    if (!force && clockKey === key)
        return;
    clockKey = key;
    seasons.update(p.date);
    const valid = entry && age < 2700000;
    if (solarKey !== id + p.date) {
        solarTimes = solar(id, p.date);
        solarKey = id + p.date;
    }
    let [rise, set] = solarTimes;
    const day = entry?.daily?.time?.indexOf(p.date) ?? -1;
    const minutes = s => Number(s?.slice(11, 13)) * 60 + Number(s?.slice(14, 16));
    if (day >= 0) {
        let a = minutes(entry.daily.sunrise?.[day]), b = minutes(entry.daily.sunset?.[day]);
        if (a > 120 && b > a + 360 && b < 1350)
            [rise, set] = [a, b];
    }
    wx = studio.preview || (valid ? entry.weather : null);
    draw(lightTime(p.minute, rise, set), p.minute);
    $('#zone').textContent = p.abbr + '  ·  ' + new Date(p.date + 'T12:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
    $('#times').textContent = 'Sunrise ' + stamp(rise) + '   ·   Sunset ' + stamp(set);
    $('#summary').textContent = valid ? Math.round(entry.current.temperature_2m) + '°F   ' + wx.description : failed ? 'Weather unavailable' : 'Checking weather…';
    $('#detail').textContent = valid ? 'Wind ' + Math.round(wx.wind) + ' mph  ·  ' + (failed ? 'Cached' : 'Updated') + ' ' + stamp(local(id, new Date(entry.time)).minute) : failed ? 'Local time only  ·  Retrying automatically' : 'Local time and daylight';
    $('#retry').hidden = !failed;
    $('#source').hidden = !valid;
    if (studio.preview) {
        $('#summary').textContent = wx.description + ' · Preview';
        $('#detail').textContent = 'Simulated weather  ·  Wind ' + wx.wind + ' mph';
        $('#retry').hidden = $('#source').hidden = true;
    }
    atmosphere();
}
function mode(on) {
    if (on)
        seasons.resume();
    if (!on)
        worldAtlas.stopTour();
    live = on;
    run(false);
    document.body.classList.toggle('live', live);
    $('#live').setAttribute('aria-pressed', String(live));
    $('#manual').setAttribute('aria-pressed', String(!live));
    if (live)
        syncNow(true);
    else {
        wx = studio.preview;
        atmosphere();
        draw(t);
    }
    studio.controls();
}
$('#live').onclick = () => studio.preview ? studio.pick('auto') : mode(true);
$('#manual').onclick = () => mode(false);
$('#retry').onclick = () => { retryAt[active] = 0; syncNow(true); };
setInterval(() => { if (!document.hidden)
    syncNow(); }, 10000);
addEventListener('online', () => { retryAt[active] = 0; syncNow(true); });
document.addEventListener('visibilitychange', () => { if (!document.hidden)
    syncNow(true); });
let particleWeather;
function atmosphere() {
    const w = wx, reset = particleWeather !== w;
    particleWeather = w;
    if (reset) {
        particles = [];
        lastPaint = 0;
        brush.clearRect(0, 0, fx.width, fx.height);
    }
    studio.configure();
    if (!w) {
        clouds.style.opacity = haze.style.opacity = '0';
        scene.style.filter = '';
        return;
    }
    const dark = night, cover = Math.max(w.cover, w.snow || w.rain ? .76 : 0);
    scene.style.filter = 'saturate(' + (1 - cover * .18 - w.mist * .22) + ') brightness(' + (1 - cover * .07 - (w.storm ? .14 : 0)) + ')';
    if (reset && (w.rain || w.snow)) {
        const n = Math.round(Math.min(1.6, innerWidth * innerHeight / 1150000) * (w.snow ? 340 : 480) * (1 + w.strength * 2)) + 80;
        particles = Array.from({ length: n }, () => ({ x: rand(), y: rand(), d: .22 + .78 * rand() ** 2, phase: rand() * 6.28 }));
    }
}
function precip(now) {
    if (!wx)
        return;
    if (!particles.length) {
        studio.tick(now);
        return;
    }
    if (now - lastPaint < 42)
        return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced && lastPaint && fx.width === innerWidth && fx.height === innerHeight) {
        studio.tick(now);
        return;
    }
    const dt = Math.min(.055, (now - lastPaint) / 1000);
    lastPaint = now;
    const W = innerWidth, H = innerHeight;
    if (fx.width !== W || fx.height !== H) {
        fx.width = W;
        fx.height = H;
    }
    brush.clearRect(0, 0, W, H);
    const wind = -Math.sin((wx.dir - (effectiveContour()?.[2] ?? 270)) * Math.PI / 180) * Math.min(42, wx.wind) * 5;
    brush.fillStyle = '#f4f9ff';
    brush.strokeStyle = '#e2efff';
    brush.lineCap = 'round';
    for (const p of particles) {
        const d = p.d, vx = (wind + (wx.snow ? Math.sin(now * .0015 + p.phase) * 26 : 0)) * d, vy = (wx.snow ? 105 : 950) * d;
        p.x = (1 + p.x + dt * vx / W) % 1;
        p.y = (p.y + dt * vy / H) % 1;
        brush.beginPath();
        if (wx.snow) {
            brush.globalAlpha = .24 + d * .55;
            brush.arc(p.x * W, p.y * H, .45 + 1.95 * d, 0, 6.284);
            brush.fill();
        }
        else {
            brush.globalAlpha = .06 + .26 * d;
            brush.lineWidth = .45 + .65 * d;
            brush.moveTo(p.x * W, p.y * H);
            brush.lineTo(p.x * W + vx * .021, p.y * H + vy * .021);
            brush.stroke();
        }
    }
    studio.tick(now);
}
