const worldAtlas = (() => {
    const orb = $('#orb'), ctx = orb.getContext('2d'), route = $('#route'), pace = $('#pace'), stop = $('#tourstop'), info = $('#pininfo'), spin = $('#spin'), R = Math.PI / 180;
    const earth = new Image(), buf = document.createElement('canvas'), paper = buf.getContext('2d'), res = 1536, half = res / 2;
    let data, grid = false, angle = 0, tilt = 0, zoom = 1, turn = !reduced, last = 0, pins = [], hand = null, focus = null, timer, anim, frame, refresh = 0, weatherTimer, paused = 0, radius = 200;
    const stars = Array.from({ length: 330 }, () => [Math.random(), Math.random(), Math.random()]);
    const city = Object.fromEntries(sorted.map(id => { let [a, b] = places[id]; return [id, [Math.sin(a * R), Math.cos(a * R), b * R]]; }));
    function sun(now) {
        const d = now / 86400000 - 10957.5, g = (357.529 + .98560028 * d) * R, l = (280.459 + .98564736 * d + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * R, e = (23.439 - .00000036 * d) * R;
        const decl = Math.asin(Math.sin(e) * Math.sin(l)), lon = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)) - (280.46061837 + 360.98564736629 * d) * R;
        return [Math.sin(decl), Math.cos(decl), lon];
    }
    function altitude(id, s) { const [a, b, l] = city[id]; return Math.asin(a * s[0] + b * s[1] * Math.cos(l - s[2])) / R; }
    function phase(id, s) { let h = altitude(id, s); return h > 0 ? '☀' : h > -6 ? '◐' : '☾'; }
    const lights = document.createElement('canvas');
    lights.width = res;
    lights.height = half;
    // Register the illustrative terrain to the graticule using coastal control points.
    // Each entry is [latitude, longitude, u, v] in the 1440 by 720 source projection.
    function registerMap(src) {
        const controls = [
            [71, -156, 93, 55], [65, -168, 45, 80], [61, -150, 96, 106], [55, -133, 168, 143], [49.28, -123.12, 201, 171], [47.61, -122.33, 206, 178], [42, -124, 194, 197], [37.8, -122.4, 201, 209], [34, -118.25, 212, 229], [32.72, -117.16, 216, 234], [23, -110, 252, 285], [31, -111, 245, 240], [40, -105, 263, 205], [50, -100, 280, 163], [44, -87, 354, 182], [41.88, -87.63, 352, 198], [42.4, -83, 369, 192], [43.65, -79.38, 385, 190], [45, -66, 442, 172], [47, -53, 491, 174], [44, -63, 454, 187], [42.4, -71.1, 419, 201], [40.71, -74, 403, 209], [39.95, -75.17, 399, 214], [35, -75, 396, 227], [30.3, -81.65, 369, 245], [25.77, -80.2, 373, 269], [29.95, -90, 330, 254], [29.76, -95.37, 311, 253], [26, -97, 304, 272], [19, -96, 312, 305], [21, -87, 344, 288], [8, -79, 381, 347], [22, -82, 356, 280], [18, -66, 415, 301], [10, -71, 406, 334], [-5, -81, 366, 410], [-34, -71, 399, 520], [-55, -67, 419, 620], [-35, -58, 459, 536], [-23, -43, 512, 481], [-6, -35, 554, 414], [0, -50, 493, 380], [64, -22, 615, 95], [60, -44, 523, 116], [70, -52, 490, 70],
            [51.51, -.13, 677, 157], [55.95, -3.19, 668, 137], [50, -5, 660, 164], [53, -10, 641, 151], [48.86, 2.35, 687, 173], [48, -5, 659, 170], [43, -2, 676, 196], [38.72, -9.14, 638, 216], [36, -5.5, 650, 228], [41, 2, 686, 207], [46.2, 6.14, 701, 184], [41.9, 12.49, 732, 206], [45.4, 12.3, 727, 189], [38, 15, 744, 221], [52.52, 13.4, 733, 154], [50.08, 14.43, 736, 165], [52, 4, 696, 156], [57, 10, 722, 131], [60, 5, 703, 117], [70, 25, 790, 59], [60, 30, 789, 114], [41, 29, 792, 210], [37.98, 23.73, 772, 226], [31, 32, 817, 245], [30, 48, 871, 256], [25.2, 55.27, 900, 284], [23.6, 58.4, 914, 295], [13, 43, 855, 333], [0, 42, 827, 380], [-34, 18, 745, 537], [14, -17, 598, 292], [5, 0, 661, 364], [31, -10, 636, 249],
            [25, 67, 951, 281], [8, 77, 992, 347], [22, 88, 1046, 295], [1.29, 103.85, 1099, 384], [-6, 106, 1107, 415], [10, 107, 1102, 349], [14, 121, 1177, 319], [23, 120, 1175, 289], [22, 114, 1154, 290], [31, 121, 1181, 258], [39.91, 116.4, 1156, 215], [37.5, 127, 1199, 230], [35.68, 139.69, 1253, 234], [34.7, 135.5, 1237, 238], [43, 141, 1261, 198], [53, 158, 1342, 142], [64, 179, 1435, 84], [-11, 142, 1267, 432], [-27, 153, 1312, 496], [-33.86, 151.21, 1301, 531], [-38, 145, 1271, 553], [-32, 116, 1136, 527], [-20, 119, 1153, 472], [-43, 147, 1278, 580], [-36.85, 174.76, 1398, 550], [-41, 175, 1400, 566], [-46, 167, 1365, 593]
        ];
        const out = new Uint8ClampedArray(src.length);
        for (let lat = -90; lat <= 90; lat += 15)
            for (let lon of [-180, 180])
                controls.push([lat, lon, 720 + lon * 4, 360 - lat * 4]);
        for (let lon = -180; lon <= 180; lon += 20)
            for (let lat of [-90, 90])
                controls.push([lat, lon, 720 + lon * 4, 360 - lat * 4]);
        const n = 192, m = 96, grid = [];
        for (let y = 0; y <= m; y++)
            for (let x = 0; x <= n; x++) {
                let a = 90 - 180 * y / m, b = 360 * x / n - 180, du = 0, dv = 0, sum = 0;
                for (let [lat, lon, u, v] of controls) {
                    const ds = (a - lat) ** 2 + ((lon - b) * .8) ** 2, w = 1 / (.1 + ds) ** 1.45;
                    du += w * (u - 720 - lon * 4);
                    dv += w * (v - 360 + lat * 4);
                    sum += w;
                }
                grid.push([du / sum * res / 1440, dv / sum * res / 1440]);
            }
        for (let y = 0; y < half; y++)
            for (let x = 0; x < res; x++) {
                let i = (y >> 3) * (n + 1) + (x >> 3), p = (x % 8) / 8, q = (y % 8) / 8;
                const offset = j => (grid[i][j] * (1 - p) + grid[i + 1][j] * p) * (1 - q) + (grid[i + n + 1][j] * (1 - p) + grid[i + n + 2][j] * p) * q;
                let u = Math.max(0, Math.min(res - 1, Math.round(x + offset(0)))), v = Math.max(0, Math.min(half - 1, Math.round(y + offset(1))));
                const k = (y * res + x) * 4, t = (v * res + u) * 4;
                out[k] = src[t];
                out[k + 1] = src[t + 1];
                out[k + 2] = src[t + 2];
            }
        return out;
    }
    function texture() {
        let c = lights.getContext('2d');
        c.drawImage(earth, 0, 0, res, half);
        data = registerMap(c.getImageData(0, 0, res, half).data);
        c.clearRect(0, 0, res, half);
        for (const [a, b] of [...Object.values(places), [19, -99], [-23, -46], [-34, -58], [30, 31], [28, 77], [19, 73], [31, 121], [22, 114], [37, 127], [-6, 107], [-34, 18], [6, 3], [41, 29], [55, 37], [45, 9], [40, -4], [13, 100], [25, 121], [14, 121], [43, -79], [35, 51]]) {
            for (let i = 0; i < 240; i++) {
                let t = Math.random() * 6.28, r = Math.random() ** 2 * 13;
                c.fillStyle = 'rgba(255,255,255,' + Math.random() + ')';
                c.fillRect((b + 180) * res / 360 + r * Math.cos(t), (90 - a) * res / 360 + r * .65 * Math.sin(t), .95, .95);
            }
        }
        let dots = c.getImageData(0, 0, res, half).data;
        for (let j = 3; j < data.length; j += 4)
            data[j] = dots[j];
    }
    function draw(now) { paintEarth(now, orb, ctx, angle, tilt, zoom); }
    function paintEarth(now, orb, ctx, angle, tilt, zoom, path) {
        let w = orb.clientWidth, h = orb.clientHeight;
        if (!w || !h)
            return;
        const ratio = Math.min(2, devicePixelRatio || 1), W = Math.round(w * ratio), H = Math.round(h * ratio);
        if (orb.width !== W || orb.height !== H) {
            orb.width = W;
            orb.height = H;
        }
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        ctx.clearRect(0, 0, w, h);
        for (let [x, y, a] of stars) {
            ctx.fillStyle = 'rgba(195,218,255,' + a * .75 + ')';
            ctx.fillRect(x * w, y * h, 1, 1);
        }
        let r = .436 * Math.min(w, h) * zoom, cx = w / 2, cy = h / 2, A = Math.sin(tilt), B = Math.cos(tilt), s = sun(now);
        if (!path)
            radius = r;
        let glow = ctx.createRadialGradient(cx, cy, .96 * r, cx, cy, 1.16 * r);
        glow.addColorStop(0, '#65c7ffba');
        glow.addColorStop(.25, '#428def47');
        glow.addColorStop(1, '#154bc300');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, w, h);
        let scale = Math.min(1.6, 740 / Math.min(w, h), (path ? 820 : 950) / Math.max(w, h)), bw = Math.round(Math.min(w, 2 * r) * scale), bh = Math.round(Math.min(h, 2 * r) * scale);
        if (!frame || buf.width !== bw || buf.height !== bh) {
            buf.width = bw;
            buf.height = bh;
            frame = paper.createImageData(bw, bh);
        }
        const pixels = frame.data, sl = Math.sin(s[2] - angle) * s[1], cl = Math.cos(s[2] - angle) * s[1], k = 1 / (r * scale);
        for (let j = 0, n = 0; j < bh; j++) {
            let y = (bh / 2 - j - .5) * k;
            for (let i = 0; i < bw; i++, n += 4) {
                let x = (i + .5 - bw / 2) * k, z = 1 - x * x - y * y;
                if (z <= 0) {
                    pixels[n + 3] = 0;
                    continue;
                }
                z = Math.sqrt(z);
                let a = y * B + z * A, b = z * B - y * A, d = a * s[0] + x * sl + b * cl;
                let u = ((Math.atan2(x, b) + angle) / (2 * Math.PI) + .5) % 1;
                if (u < 0)
                    u++;
                let v = .5 - Math.asin(Math.min(1, Math.max(-1, a))) / Math.PI;
                const p = 4 * (Math.min(half - 1, Math.floor(v * half)) * res + Math.floor(u * res)), day = clamp((d + .145) * 5), fade = day * (.58 + .41 * Math.sqrt(Math.max(0, d))), rim = (1 - z) ** 3, amber = Math.max(0, 1 - Math.abs(d + .055) * 9), night = 1 - day;
                let spark = data ? data[p + 3] * night : 0;
                pixels[n] = 4 + (data ? data[p] : 27) * (.10 + fade) + spark + 30 * rim + amber * 62;
                pixels[n + 1] = 12 + (data ? data[p + 1] : 60) * (.14 + fade) + spark * .73 + 102 * rim + amber * 23;
                pixels[n + 2] = 26 + (data ? data[p + 2] : 105) * (.22 + fade) + spark * .37 + 157 * rim + amber * 16;
                pixels[n + 3] = 255;
            }
        }
        paper.putImageData(frame, 0, 0);
        if (path && zoom > 1.9)
            ctx.filter = 'blur(' + Math.min(5, (zoom - 1.9) * .85 * ratio) + 'px)';
        ctx.drawImage(buf, cx - bw / scale / 2, cy - bh / scale / 2, bw / scale, bh / scale);
        if (path)
            ctx.filter = 'none';
        if (path) {
            track(ctx, path, cx, cy, r, angle, A, B);
            return;
        }
        pins = [];
        let selected = focus || active;
        for (let id of sorted) {
            const [a, b, l] = city[id], q = b * Math.cos(l - angle);
            if (a * A + q * B < .035)
                continue;
            let x = cx + r * b * Math.sin(l - angle), y = cy - r * (a * B - q * A);
            pins.push({ id, x, y });
        }
        pins.sort((a, b) => Number(a.id === selected) - Number(b.id === selected));
        for (const { id, x, y } of pins) {
            let on = id === selected, tone = altitude(id, s);
            ctx.beginPath();
            ctx.arc(x, y, on ? 6 : 3.8, 0, Math.PI * 2);
            ctx.strokeStyle = '#061328';
            ctx.lineWidth = 2.4;
            ctx.stroke();
            ctx.fillStyle = tone > 0 ? '#ffe19a' : tone > -6 ? '#ff9083' : '#d3eeff';
            ctx.fill();
            if (on) {
                ctx.beginPath();
                ctx.arc(x, y, 10, 0, Math.PI * 2);
                ctx.strokeStyle = 'white';
                ctx.lineWidth = 1.3;
                ctx.stroke();
                ctx.font = '600 13px system-ui';
                let name = cities[id].name;
                let width = ctx.measureText(name).width + 20, px = Math.max(2, Math.min(w - width - 2, x - width / 2)), py = y > 56 ? y - 43 : y + 15;
                ctx.fillStyle = '#071423ef';
                ctx.beginPath();
                ctx.roundRect(px, py, width, 26, 9);
                ctx.fill();
                ctx.fillStyle = '#fff';
                ctx.fillText(name, px + 10, py + 18);
            }
        }
    }
    function preview(id) {
        if (focus === id)
            return;
        focus = id;
        clearTimeout(weatherTimer);
        if (id) {
            paused = performance.now() + 1600;
            weatherTimer = setTimeout(() => { if (menu.open && focus === id && Date.now() - (weatherCache[id]?.time || 0) > 900000 && !(retryAt[id] > Date.now()))
                refreshWeather(id); }, 380);
        }
        refresh = 0;
    }
    function update(now) {
        const date = new Date(now), s = sun(now), id = focus || active, entry = weatherCache[id];
        $('#utc').textContent = date.toISOString().slice(11, 16) + ' UTC  ·  LIVE';
        info.innerHTML = cities[id].name + '　' + phase(id, s) + ' ' + stamp(local(id, date).minute) + '<small>' + cities[id].state + (entry && now - entry.time < 2700000 ? ' · ' + Math.round(entry.current.temperature_2m) + '°F ' + entry.weather.description : retryAt[id] > now ? ' · Weather unavailable' : '') + '</small>';
        for (let b of results.children) {
            if (!b.cityId)
                continue;
            let c = b.cityId;
            b.querySelector('.clock').textContent = phase(c, s) + '  ' + stamp(local(c, date).minute);
        }
    }
    function loop(t) {
        if (!menu.open)
            return;
        anim = requestAnimationFrame(loop);
        if (t - last < 40)
            return;
        let dt = Math.min(65, t - last);
        last = t;
        if (t > refresh) {
            update(Date.now());
            refresh = t + 1000;
        }
        if (grid)
            return;
        if (turn && !hand && !focus && t > paused)
            angle += dt * .000062;
        draw(Date.now());
    }
    function layout(isGrid) {
        grid = isGrid;
        menu.classList.toggle('grid', grid);
        $('#tiles').setAttribute('aria-pressed', String(grid));
        $('#sphere').setAttribute('aria-pressed', String(!grid));
        refresh = 0;
    }
    function rotation(on) { turn = on; spin.textContent = on ? 'Ⅱ' : '▶'; spin.setAttribute('aria-label', on ? 'Pause rotation' : 'Resume rotation'); }
    function zoomBy(f) { zoom = Math.max(.86, Math.min(9, zoom * f)); paused = performance.now() + 3500; }
    function hit(e) { let b = orb.getBoundingClientRect(), best = 15, id = null; for (let p of pins) {
        let d = Math.hypot(e.clientX - b.left - p.x, e.clientY - b.top - p.y);
        if (d < best) {
            best = d;
            id = p.id;
        }
    } return id; }
    orb.onpointerdown = e => { orb.setPointerCapture(e.pointerId); hand = { x: e.clientX, y: e.clientY, a: angle, b: tilt }; paused = performance.now() + 4000; };
    orb.onpointermove = e => {
        if (hand) {
            let dx = e.clientX - hand.x, dy = e.clientY - hand.y;
            if (Math.hypot(dx, dy) > 4)
                hand.moved = true;
            if (hand.moved) {
                preview(null);
                angle = hand.a - dx / radius;
                tilt = Math.min(1.53, Math.max(-1.53, hand.b + dy / radius));
            }
            return;
        }
        preview(hit(e));
        orb.style.cursor = focus ? 'pointer' : 'grab';
    };
    orb.onpointerup = e => { let id = hit(e); if (hand && !hand.moved && id)
        visit(id); hand = null; };
    orb.onpointercancel = () => hand = null;
    orb.onpointerleave = () => preview(null);
    orb.onwheel = e => { e.preventDefault(); zoomBy(Math.exp(-.0017 * e.deltaY)); };
    $('#plus').onclick = () => zoomBy(1.6);
    $('#minus').onclick = () => zoomBy(1 / 1.6);
    spin.onclick = () => rotation(!turn);
    $('#sphere').onclick = () => layout(false);
    $('#tiles').onclick = () => layout(true);
    let recent = [], tour = 'off', delay = 120;
    let tourToken = 0;
    function stopTour() { tourToken++; tour = 'off'; clearTimeout(timer); stop.hidden = true; }
    function next(kind, now) {
        const s = sun(now), height = id => altitude(id, s);
        let pool = sorted.filter(id => id !== active);
        if (kind === 'gold') {
            let dist = id => Math.abs(height(id) - 1);
            let min = Math.min(...pool.map(dist));
            pool = pool.filter(id => dist(id) <= Math.max(min + .1, 6));
        }
        if (kind === 'sun')
            pool = pool.filter(id => height(id) > 0);
        if (kind === 'night')
            pool = pool.filter(id => height(id) < -6);
        if (kind === 'opp')
            pool = pool.filter(id => (height(id) > 0) !== (height('den') > 0));
        let fresh = pool.filter(id => !recent.includes(id));
        if (fresh.length)
            pool = fresh;
        return pool[Math.floor(Math.random() * pool.length)];
    }
    async function chase(ticket) {
        const valid = () => ticket === tourToken && live && tour === 'weather';
        const fresh = id => Date.now() - (weatherCache[id]?.time || 0) < 900000;
        const score = id => { let w = weatherCache[id]?.weather; return fresh(id) && w ? (w.storm ? 5 : w.snow ? 3 : w.rain ? 2 : w.fog ? 1 : 0) : 0; };
        let ids = sorted.filter(id => id !== active).map(id => [id, Math.random()]).sort((a, b) => a[1] - b[1]).map(a => a[0]);
        let candidates = () => ids.filter(score).sort((a, b) => (score(b) - Number(recent.includes(b)) * 6) - (score(a) - Number(recent.includes(a)) * 6));
        let stale = ids.filter(id => !fresh(id) && !(retryAt[id] > Date.now()));
        stop.textContent = 'Checking weather…  ×';
        for (let j = 0; j < Math.min(stale.length, 12) && !candidates().some(id => !recent.includes(id) && score(id) >= 2); j += 3) {
            await Promise.all(stale.slice(j, j + 3).map(id => refreshWeather(id)));
            if (!valid())
                return;
            if (stale.slice(j, j + 3).every(id => !fresh(id)))
                break;
        }
        if (!valid())
            return;
        let id = candidates()[0];
        if (!menu.open && !$('#lenses').open && !machine.open && !catalog.open && indexOpen < 0 && !document.hidden && !drag && id) {
            recent = [active, ...recent].slice(0, 5);
            fly(id);
        }
        stop.textContent = id ? 'Storm Chaser  ×' : ids.some(fresh) ? 'No storms found · Retrying  ×' : 'Weather offline · Retrying  ×';
        timer = setTimeout(advance, delay * 1000);
    }
    const cinema = $('#flight'), screen = $('#passage'), toggleFlight = $('#flymode');
    let flying = false, enabled = !reduced;
    try {
        enabled = !reduced && localStorage.getItem('skylines.flights') !== 'off';
    }
    catch { }
    function setMode() {
        toggleFlight.textContent = enabled ? '✧ Cinematic' : 'Instant';
        toggleFlight.setAttribute('aria-pressed', String(enabled));
        toggleFlight.title = enabled ? 'Use instant city changes' : 'Use cinematic city changes';
    }
    toggleFlight.onclick = () => { enabled = !enabled; setMode(); try {
        localStorage.setItem('skylines.flights', enabled ? 'on' : 'off');
    }
    catch { } };
    setMode();
    function flightFrame(path, p) {
        const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
        const f = ease((p - .08) / .84), [x, y, z] = path.at(f), tilt = Math.asin(Math.min(1, Math.max(-1, z))), angle = Math.atan2(y, x);
        const wide = Math.min(4.4, .93 / Math.max(.01, Math.sin(.5 * path.arc)));
        const zoom = wide + (Math.max(5.7, wide * 1.6) - wide) * (1 - ease(p / .32) + ease((p - .68) / .32));
        paintEarth(Date.now(), screen, screen.getContext('2d'), angle, tilt, zoom, { ...path, f });
    }
    function track(ctx, path, cx, cy, r, angle, A, B) {
        const { at, f, from, to } = path, C = Math.cos(angle), S = Math.sin(angle);
        const project = t => {
            const [x, y, z] = at(t), q = x * C + y * S;
            return [cx + r * (y * C - x * S), cy - r * (z * B - q * A), q * B + z * A];
        };
        function line(a, b, color, width) {
            ctx.beginPath();
            let pen = false;
            for (let i = 0; i <= 100; i++) {
                let [x, y, v] = project(a + (b - a) * i / 100);
                if (v < .012) {
                    pen = false;
                    continue;
                }
                if (pen)
                    ctx.lineTo(x, y);
                else
                    ctx.moveTo(x, y);
                pen = true;
            }
            ctx.lineWidth = width;
            ctx.strokeStyle = color;
            ctx.stroke();
        }
        ctx.save();
        ctx.lineCap = 'round';
        ctx.shadowColor = '#000b';
        ctx.shadowBlur = 5;
        ctx.setLineDash([3, 6]);
        line(f, 1, '#ffffffba', 1.6);
        ctx.setLineDash([]);
        ctx.shadowColor = '#ffa84a';
        ctx.shadowBlur = 10;
        line(0, f, '#ffda94', 2.4);
        for (let [id, t] of [[from, 0], [to, 1]]) {
            const [x, y, v] = project(t);
            if (v < 0 || x < 0 || x > cx * 2 || y < 0 || y > cy * 2)
                continue;
            ctx.fillStyle = t ? '#fff' : '#ffcf88';
            ctx.beginPath();
            ctx.arc(x, y, 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.lineWidth = 1;
            ctx.strokeStyle = '#fff9';
            ctx.beginPath();
            ctx.arc(x, y, 8, 0, Math.PI * 2);
            ctx.stroke();
            ctx.font = 'bold 13px Arial, sans-serif';
            ctx.textAlign = 'center';
            const label = cities[id].name, w = ctx.measureText(label).width + 24, X = Math.max(w / 2 + 5, Math.min(cx * 2 - w / 2 - 5, x)), Y = y + (y < cy ? -34 : 34);
            ctx.fillStyle = '#030c1ada';
            ctx.beginPath();
            ctx.roundRect(X - w / 2, Y - 14, w, 28, 14);
            ctx.fill();
            ctx.fillStyle = '#fff';
            ctx.fillText(label, X, Y + 5);
        }
        const [x, y] = project(f), [u, v] = project(f + .001);
        ctx.translate(x, y);
        ctx.rotate(Math.atan2(v - y, u - x));
        ctx.shadowBlur = 9;
        ctx.shadowColor = '#0a101f';
        ctx.fillStyle = '#fff4d9';
        ctx.fill(new Path2D('M12 0L-8 -6L-5 0L-8 6Z'));
        ctx.restore();
    }
    async function fly(id) {
        if (flying)
            return;
        if (!enabled || !active || active === id || !cinema.showModal || document.hidden)
            return selectCity(id);
        flying = true;
        const path = flightPath(places, active, id), distance = Math.round(path.arc * 3958.8), duration = 3200 + path.arc * 700;
        const heading = $('#legname'), arrival = $('#arrival'), meta = $('#legmeta'), bar = $('#legline div'), bottom = $('#legbottom');
        heading.textContent = cities[active].name + '  →  ' + cities[id].name;
        arrival.textContent = cities[id].name;
        const date = new Date(), h = altitude(id, sun(+date));
        meta.textContent = distance.toLocaleString('en-US') + ' mi   ·   ' + stamp(local(id, date).minute) + ' local   ·   ' + (h > 0 ? 'Daylight' : h > -6 ? 'Twilight' : 'Night');
        let done = false, raf, started, prev = -100, loaded;
        // Start the destination transfer before the globe masks the departing scene.
        const shot = viewpoints.saved[id];
        const warm = (shot ? angles[shot].src : cities[id].frames).map(url => { const img = new Image(); img.src = url; return img; });
        const commit = () => loaded || (loaded = Promise.resolve(selectCity(id)).finally(() => warm.length = 0));
        function finish() {
            if (done)
                return;
            done = true;
            cancelAnimationFrame(raf);
            if (cinema.open)
                cinema.close();
            flying = false;
            commit();
        }
        $('#land').onclick = finish;
        cinema.oncancel = e => { e.preventDefault(); finish(); };
        cinema.onkeydown = e => { if ([' ', 'Enter'].includes(e.key)) {
            e.preventDefault();
            e.stopPropagation();
            finish();
        } };
        screen.style.opacity = 0;
        bottom.style.opacity = 0;
        bar.style.transform = 'scaleX(0)';
        const paint = t => {
            if (done)
                return;
            try {
                started ??= t;
                const p = clamp((t - started) / duration);
                if (t - prev < 30 && p < 1) {
                    raf = requestAnimationFrame(paint);
                    return;
                }
                prev = t;
                if (p >= .17)
                    commit();
                if (p >= .81 && active !== id) {
                    if (t - started > duration + 6000) {
                        finish();
                        return;
                    }
                    raf = requestAnimationFrame(paint);
                    return;
                }
                const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
                screen.style.opacity = smooth(p / .15) * (1 - smooth((p - .79) / .21));
                bottom.style.opacity = smooth((p - .06) / .13) * (1 - smooth((p - .86) / .14));
                bottom.style.transform = 'translateY(' + (16 * (1 - smooth((p - .06) / .17))) + 'px)';
                bar.style.transform = 'scaleX(' + clamp(p / .92) + ')';
                if (p < 1) {
                    flightFrame(path, p);
                    raf = requestAnimationFrame(paint);
                }
                else
                    finish();
            }
            catch (e) {
                console.warn('Instant arrival', e);
                finish();
            }
        };
        try {
            cinema.showModal();
            raf = requestAnimationFrame(paint);
        }
        catch {
            finish();
        }
    }
    function advance() {
        if (!live || tour === 'off') {
            stopTour();
            return;
        }
        if (flying || menu.open || catalog.open || machine.open || $('#lenses').open || indexOpen >= 0 || document.hidden || drag) {
            timer = setTimeout(advance, 4000);
            return;
        }
        if (tour === 'weather') {
            chase(++tourToken);
            return;
        }
        let id = next(tour, Date.now());
        if (id) {
            recent = [active, ...recent].slice(0, 7);
            fly(id);
        }
        timer = setTimeout(advance, delay * 1000);
    }
    function visit(id) {
        stopTour();
        menu.close();
        fly(id);
    }
    stop.onclick = stopTour;
    $('#go').onclick = () => { menu.close(); stopTour(); tour = route.value; delay = +pace.value; if (tour !== 'off') {
        if (studio.preview)
            studio.pick('auto');
        mode(true);
        stop.hidden = false;
        stop.textContent = route.selectedOptions[0].textContent + '　×';
        advance();
    } };
    route.onchange = () => { $('#go').textContent = route.value === 'off' ? 'Done' : 'Start tour'; };
    const open = choose.onclick;
    choose.onclick = () => {
        if (!active)
            return;
        focus = hand = null;
        zoom = 1;
        tilt = places[active][0] * R;
        angle = places[active][1] * R;
        route.value = tour;
        pace.value = String(delay);
        route.onchange();
        layout(false);
        rotation(!reduced);
        open();
        if (!earth.src) {
            earth.onload = texture;
            earth.src = earthURL;
        }
        paused = performance.now() + 950;
        cancelAnimationFrame(anim);
        anim = requestAnimationFrame(loop);
    };
    menu.onclose = () => { cancelAnimationFrame(anim); clearTimeout(weatherTimer); trip = null; };
    return { visit, preview, next, sun, altitude, stopTour, draw, texture, earth };
})();
