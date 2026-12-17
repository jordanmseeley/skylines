// Build two masks in scene coordinates. Red = skyline, green = water.
function climateMask(profile) {
    const c = sheet();
    c.save();
    c.scale(W / 320, H / 180);
    c.fillStyle = '#ff0000';
    c.fill(new Path2D(profile[0]), 'evenodd');
    if (profile[1]) {
        c.fillStyle = '#00ff00';
        c.fill(new Path2D(profile[1]));
    }
    c.restore();
    return c;
}
// Relight the changed surfaces with the city's own windows, streetlights and sky.
function relightWeather(surface, day, phase, matte, index, snow) {
    const target = sheet(), out = target.createImageData(W, H), pixels = out.data;
    const nightView = index === 0, dawn = index === 1;
    for (let y = 0, k = 0; y < H; y++) {
        const vertical = y / H;
        for (let x = 0; x < W; x++, k += 4) {
            const sky = matte[k + 3] === 0, water = matte[k + 1] > 128;
            const a = phase[k], b = phase[k + 1], c = phase[k + 2], l = (a + 2 * b + c) * .25;
            const u = surface[k], v = surface[k + 1], w = surface[k + 2], t = (u + 2 * v + w) * .25;
            const d = (day[k] + 2 * day[k + 1] + day[k + 2]) * .25;
            if (sky) {
                const q = nightView ? .075 : dawn ? .68 : .39;
                const mix = nightView ? .21 : snow ? .4 : .34;
                const warm = nightView ? 0 : Math.max(0, a - c) * .25;
                pixels[k] = a * mix + u * q + warm + (nightView ? 5 : 0);
                pixels[k + 1] = b * mix + v * q + (nightView ? 9 : 0);
                pixels[k + 2] = c * mix + w * q + (nightView ? 17 : 3);
            }
            else if (nightView) {
                const emission = clamp((l - 39) / 96);
                const frost = snow ? clamp((t - d - 10) / 105) * clamp((t - 103) / 90) : 0;
                const base = water ? .94 : .82;
                const light = base + (1 - base) * emission;
                const extra = (1 - emission) * (frost * (38 + Math.min(l, 60) * .33) + t * (snow ? .047 : .036));
                pixels[k] = a * light + extra * .91;
                pixels[k + 1] = b * light + extra;
                pixels[k + 2] = c * light + extra * 1.21;
            }
            else {
                const amount = water ? .27 : snow ? .83 : .66;
                const ratio = Math.min(1.18, Math.max(.28, (l + 30) / (d + 30)));
                const light = dawn ? .48 + .5 * ratio : .25 + .57 * ratio;
                const shade = amount * light;
                const tint = amount * (dawn ? .65 : .78);
                pixels[k] = a * (1 - amount) + u * shade + (a - l) * tint + amount * (dawn ? 10 : 15);
                pixels[k + 1] = b * (1 - amount) + v * shade + (b - l) * tint + amount * 4;
                pixels[k + 2] = c * (1 - amount) + w * shade + (c - l) * tint + amount * (dawn ? 4 : 9);
            }
            pixels[k + 3] = 255;
        }
    }
    target.putImageData(out, 0, 0);
    return target.canvas;
}
async function cityMaterials(id, type, photos, isCurrent) {
    const den = id === 'den';
    const imageOf = async (url) => { let img = new Image(); img.src = url; await img.decode(); return img; };
    if (den && !camera)
        return Promise.all(weatherImages[type].map(imageOf));
    const source = camera ? cameraWeather(photos[2], type) : await imageOf(cityWeather[id][type]);
    if (!isCurrent())
        return;
    const temp = sheet(), extract = img => { temp.drawImage(img, 0, 0, W, H); return temp.getImageData(0, 0, W, H).data; };
    const mask = climateMask(effectiveContour()).getImageData(0, 0, W, H).data;
    const surfaces = extract(source), daylight = extract(photos[2]), frames = [null, null, source, null];
    for (const i of [0, 1, 3]) {
        await new Promise(resolve => setTimeout(resolve, 0));
        if (!isCurrent())
            return;
        frames[i] = relightWeather(surfaces, daylight, extract(photos[i]), mask, i, type === 'snow');
    }
    temp.canvas.width = 0;
    return frames;
}
const studio = (() => {
    const panel = $('#wxpanel'), open = $('#wxopen'), amount = $('#wxamount'), speed = $('#wxspeed'), bearing = $('#wxbearing'), glass = $('#wxglass'), flash = $('#wxflash');
    const kinds = {
        auto: ['Local', 'M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M12 1v5m0 12v5M1 12h5m12 0h5'],
        clear: ['Clear', presets[1][2]],
        cloud: ['Clouds', 'M6 18a4 4 0 1 1 0-8 6 6 0 0 1 12 0 4 4 0 1 1 0 8Z'],
        fog: ['Fog', 'M3 6h14M7 10h14M3 14h16M6 18h14'],
        rain: ['Rain', 'M6 14a4 4 0 0 1 0-8 6 6 0 0 1 11 1 4 4 0 0 1 1 7M9 13l-2 5m6-3-2 6m6-5-2 4'],
        storm: ['Storm', 'M13 2 4 14h7l-1 8 10-13h-8Z'],
        snow: ['Snow', 'M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3m-6 16 3-3 3 3M4 11l4-1-1-4m10 12-1-4 4-1M4 13l4 1-1 4m10-12-1 4 4 1'],
        shower: ['Sunshower', 'M2 17a10 10 0 0 1 20 0M5 17a7 7 0 0 1 14 0M8 17a4 4 0 0 1 8 0']
    };
    const buttons = {}, presetsWX = { clear: [1, 4, 6], cloud: [66, 16, 5], rain: [64, 14, 6], storm: [92, 32, 7], snow: [82, 9, 0], fog: [84, 4, 2], shower: [48, 8, 6] };
    let kind = 'auto', preview = null, windowDrops = true, flashes = false, plate, air, assets = null, loading = '', key = '', lastFrame = -1, windX = 0, windY = 0, drips = [], strike = 0, bolt = null, nextBolt = 0, token = 0, snowDepth = 0, bankLight = -1;
    let sources, cutout, waterPath, locked = false;
    const hold = $('#wxhold');
    hold.onclick = () => { locked = !locked; hold.setAttribute('aria-pressed', String(locked)); };
    function show(on) { panel.hidden = !on; open.setAttribute('aria-expanded', String(on)); }
    function controls() {
        const sim = kind !== 'auto';
        open.hidden = false;
        hold.hidden = !sim;
        $('#wxtown').textContent = cities[active].name + ' · Weather';
        open.title = cities[active].name + ' weather';
        open.classList.toggle('preview', sim);
        open.innerHTML = svg(kinds[sim ? kind : 'cloud'][1]) + (sim ? kinds[kind][0] : 'Weather');
        $('#wxsliders').hidden = !sim || kind === 'clear';
        $('#wxheading').textContent = sim ? 'Preview · ' + kinds[kind][0] : live ? 'Live conditions' : 'Weather preview';
        for (const k in buttons)
            buttons[k].setAttribute('aria-pressed', String(kind === k));
        $('#wxlevel').textContent = amount.value + '%';
        $('#wxmph').textContent = speed.value + ' mph';
        $('#wxnote').textContent = sim ? (kind === 'shower' ? 'A rainbow appears in daylight. ' : '') + 'Choose Explore to change the time. Choose Local to restore live weather.' : live ? (wx ? wx.description + ' · Wind ' + Math.round(wx.wind) + ' mph. ' : 'Waiting for local conditions. ') + 'Choose a scene to preview it.' : 'Pick a scene or choose Local to resume live conditions.';
        if (flashes)
            $('#wxnote').textContent += ' Storms can flash.';
    }
    function apply() {
        const v = +amount.value / 100, cloud = kind === 'cloud', fog = kind === 'fog', shower = kind === 'shower', storm = kind === 'storm', snow = kind === 'snow', rain = kind === 'rain' || storm || shower;
        preview = kind === 'auto' ? null : { description: kinds[kind][0], wind: +speed.value, dir: bearing.selectedIndex * 45, cover: cloud ? v : shower ? .26 : fog ? .65 : rain || snow ? .55 + v * .45 : 0, mist: fog ? v * .96 : snow ? v * .35 : rain && !shower ? v * .18 : 0, snow, rain, storm, fog, shower, strength: v };
        if (live)
            syncNow(true);
        else {
            wx = preview;
            atmosphere();
        }
        controls();
    }
    function pick(k) {
        if (k !== 'auto')
            worldAtlas.stopTour();
        kind = k;
        key = '';
        snowDepth = 0;
        nextBolt = 0;
        if (k === 'auto') {
            locked = false;
            hold.setAttribute('aria-pressed', 'false');
            preview = null;
            mode(true);
            controls();
            return;
        }
        let [a, b, c] = presetsWX[k];
        amount.value = a;
        speed.value = b;
        bearing.selectedIndex = c;
        apply();
    }
    for (const [k, [label, path]] of Object.entries(kinds)) {
        let b = buttons[k] = document.createElement('button');
        b.innerHTML = svg(path) + label;
        b.onclick = () => pick(k);
        $('#wxchoices').append(b);
    }
    open.onclick = () => { controls(); show(!!panel.hidden); };
    $('#wxclose').onclick = () => show(false);
    amount.oninput = speed.oninput = bearing.onchange = apply;
    glass.onclick = () => { windowDrops = !windowDrops; glass.setAttribute('aria-pressed', String(windowDrops)); lastFrame = -1; };
    if (reduced) {
        flash.disabled = true;
        flash.title = 'Disabled for reduced motion';
        flash.style.opacity = '.5';
    }
    flash.onclick = () => { flashes = !flashes; flash.setAttribute('aria-pressed', String(flashes)); nextBolt = 0; bolt = null; controls(); };
    document.addEventListener('keydown', e => { if (!panel.hidden && e.key === 'Escape') {
        show(false);
        open.focus();
    } });
    document.addEventListener('pointerdown', e => { if (!panel.hidden && !panel.contains(e.target) && !open.contains(e.target))
        show(false); });
    function reset(photos, same) {
        sources = photos;
        const shape = effectiveContour();
        cutout = shape ? new Path2D(shape[0]) : null;
        waterPath = shape?.[1] ? new Path2D(shape[1]) : null;
        windX = windY = snowDepth = nextBolt = 0;
        show(false);
        if (!locked && !same) {
            kind = 'auto';
            preview = null;
        }
        wx = null;
        particleWeather = null;
        key = loading = '';
        assets = null;
        air = plate = null;
        token++;
        drips = [];
        bolt = null;
        lastFrame = -1;
        open.hidden = false;
        fx.width = innerWidth;
        fx.height = innerHeight;
        clouds.style.opacity = haze.style.opacity = 0;
        scene.style.filter = '';
        {
            plate = sheet(scene);
            air = sheet(scene);
            scene.insertBefore?.(plate.canvas, lights.canvas);
            for (let c of [plate, air]) {
                c.canvas.className = 'near';
                c.canvas.style.zIndex = 3;
                c.canvas.style.transition = 'opacity 1s';
                c.canvas.style.opacity = 0;
            }
            controls();
        }
    }
    async function load(type) {
        if (loading === type)
            return;
        loading = type;
        const id = ++token;
        if (assets?.type === type || !type)
            return;
        try {
            let frames = await cityMaterials(active, type, sources, () => id === token);
            if (id === token) {
                assets = { type, frames };
                key = '';
                lastFrame = -1;
            }
        }
        catch {
            if (id === token) {
                loading = '';
                $('#wxnote').textContent = 'Could not load surface details. Atmospheric effects remain available.';
            }
        }
    }
    function configure() {
        const w = wx;
        key = '';
        lastFrame = -1;
        clouds.style.opacity = haze.style.opacity = 0;
        scene.style.filter = '';
        if (!w) {
            drips = [];
            bolt = null;
            nextBolt = 0;
            plate.canvas.style.opacity = air.canvas.style.opacity = 0;
            load('');
            return;
        }
        const type = w.snow ? 'snow' : w.rain && !w.shower ? 'wet' : '';
        load(type);
        air.canvas.style.opacity = 1;
        if (!type || assets?.type !== type)
            plate.canvas.style.opacity = 0;
        if (!w.snow)
            snowDepth = 0;
        if (!w.rain)
            drips = [];
        if (!w.storm) {
            bolt = null;
            nextBolt = 0;
        }
        if (!panel.hidden)
            controls();
    }
    let bank = null;
    function makeBank(light) {
        const tw = 768, th = 224, c = document.createElement('canvas');
        c.width = tw;
        c.height = th;
        const g = c.getContext('2d'), img = g.createImageData(tw, th), map = new Float32Array(tw * th);
        let seed = 149;
        const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
        for (let octave = 0; octave < 7; octave++) {
            let nx = 5 << octave, ny = 3 << octave, h = Float32Array.from({ length: nx * (ny + 1) }, () => random() - .5);
            for (let y = 0, n = 0; y < th; y++) {
                let v = y * ny / th, j = Math.floor(v) * nx;
                v %= 1;
                v *= v * (3 - 2 * v);
                for (let x = 0; x < tw; x++, n++) {
                    let u = x * nx / tw, a = Math.floor(u), b = (a + 1) % nx;
                    u %= 1;
                    u *= u * (3 - 2 * u);
                    map[n] += ((h[j + a] * (1 - u) + h[j + b] * u) * (1 - v) + (h[j + nx + a] * (1 - u) + h[j + nx + b] * u) * v) * .55 ** octave;
                }
            }
        }
        for (let i = 0; i < map.length; i++) {
            let value = map[i], x = i % tw, y = Math.floor(i / tw), p = i * 4;
            let rim = map[Math.max(0, y - 6) * tw + (x + tw - 7) % tw] - value;
            const shade = 202 - 68 * value - 185 * rim;
            img.data[p] = (shade - 6) * light;
            img.data[p + 1] = shade * light;
            img.data[p + 2] = (shade + 10) * light;
            img.data[p + 3] = 255 * clamp((value + .17) * 2.2) * clamp((th - y) / 63);
        }
        g.putImageData(img, 0, 0);
        return c;
    }
    function layer(c, x, y, w, h, opacity) {
        x = ((x % w) + w) % w;
        c.globalAlpha = clamp(opacity);
        c.drawImage(bank, x - w, y, w, h);
        c.drawImage(bank, x, y, w, h);
    }
    function rainbow(c) {
        const g = c.createRadialGradient(850, 825, 600, 850, 825, 667);
        ['#8663ff00', '#8964ff88', '#558efaaa', '#49d59999', '#fff18999', '#ffab6599', '#ff677799', '#fa595900'].forEach((v, i) => g.addColorStop(i / 7, v));
        c.fillStyle = g;
        c.fillRect(0, 0, W, H);
    }
    function lightning() {
        const paths = [];
        function fork(x, y, length, dir, size) {
            let a = [x, y], end = y + length;
            while (y < end) {
                x += dir + rand() * 23 - 11.5;
                y += 4 + rand() * 11;
                a.push(x, y);
                if (size > 1 && rand() < .09)
                    fork(x, y, (end - y) * .67, rand() * 16 - 8, .72);
            }
            paths.push([size, a]);
        }
        let x = 240 + rand() * 1180;
        fork(x, 5, 405, rand() * 6 - 3, 2.4);
        return { x, paths };
    }
    function thunder() {
        if (typeof audible === 'undefined' || !audible || !audioCtx || !volumeNode)
            return;
        const event = token;
        setTimeout(() => {
            if (!audible || !wx?.storm || event !== token || !flashes || machine.open || menu.open)
                return;
            const ac = audioCtx, src = ac.createBufferSource(), filter = ac.createBiquadFilter(), gain = ac.createGain(), t = ac.currentTime;
            const b = ac.createBuffer(1, Math.floor(ac.sampleRate * 4.5), ac.sampleRate), a = b.getChannelData(0);
            for (let i = 0; i < a.length; i++)
                a[i] = (rand() * 2 - 1) * (.7 + .18 * Math.sin(i * 16 / ac.sampleRate) + .12 * Math.sin(i * 9 / ac.sampleRate));
            src.buffer = b;
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(245, t);
            filter.frequency.exponentialRampToValueAtTime(64, t + 3.6);
            filter.Q.value = 1.2;
            gain.gain.setValueAtTime(0, t);
            gain.gain.linearRampToValueAtTime(.64, t + .12);
            gain.gain.exponentialRampToValueAtTime(.0001, t + 4.35);
            src.connect(filter).connect(gain).connect(volumeNode);
            src.start();
        }, 1200 + rand() * 2000);
    }
    function drawBolt(c, now) {
        if (!flashes || reduced || !wx.storm)
            return;
        if (!nextBolt)
            nextBolt = now + 900;
        if (now >= nextBolt) {
            bolt = lightning();
            thunder();
            strike = now;
            nextBolt = now + 8500 + rand() * 11500;
        }
        let ms = now - strike;
        if (!bolt || ms > 800)
            return;
        const light = Math.exp(-ms / 200);
        c.save();
        c.globalAlpha = light;
        let g = c.createRadialGradient(bolt.x, 190, 0, bolt.x, 190, 840);
        g.addColorStop(0, '#e1e6ffdd');
        g.addColorStop(1, '#8ca4ff00');
        c.fillStyle = g;
        c.fillRect(0, 0, W, H);
        c.shadowColor = '#bcd3ff';
        c.shadowBlur = 14;
        c.strokeStyle = '#fbfaff';
        for (const [size, a] of bolt.paths) {
            c.beginPath();
            c.moveTo(a[0], a[1]);
            for (let j = 2; j < a.length; j += 2)
                c.lineTo(a[j], a[j + 1]);
            c.lineWidth = size;
            c.stroke();
        }
        c.restore();
    }
    function render(now, dt) {
        const w = wx;
        if (!w || !plate)
            return;
        const type = w.snow ? 'snow' : w.rain && !w.shower ? 'wet' : '', strength = w.strength;
        if (w.snow)
            snowDepth = reduced ? 1 : Math.min(1, snowDepth + dt / 32);
        if (type && assets?.type === type) {
            let k = type + Math.round(current * 100);
            if (key !== k) {
                key = k;
                let j = Math.floor(current) % 4;
                plate.globalAlpha = 1;
                plate.drawImage(assets.frames[j], 0, 0, W, H);
                plate.globalAlpha = current % 1;
                plate.drawImage(assets.frames[(j + 1) % 4], 0, 0, W, H);
                plate.globalAlpha = 1;
            }
            plate.canvas.style.opacity = w.snow ? clamp((.45 + .55 * snowDepth) * (.58 + strength * .6)) : clamp(.66 + .55 * strength) * (seasons.month ? .82 : 1);
        }
        else
            plate.canvas.style.opacity = 0;
        const c = air;
        c.clearRect(0, 0, W, H);
        if (!w.cover && !w.mist)
            return;
        let light = Math.round((w.storm ? .48 : .95) * (1 - night * .82) * 10) / 10;
        if (!bank || light !== bankLight) {
            bankLight = light;
            bank = makeBank(light);
        }
        const rad = (w.dir - (effectiveContour()?.[2] ?? 270)) * Math.PI / 180;
        windX -= Math.sin(rad) * w.wind * dt * 1.36;
        windY += Math.cos(rad) * w.wind * dt * .035;
        c.save();
        c.globalAlpha = 1;
        const tint = night > .65 ? '#2b3851' : w.storm ? '#44546e' : '#b9cbdb';
        const g = c.createLinearGradient(0, 0, 0, 710);
        g.addColorStop(0, tint + '33');
        g.addColorStop(.61, tint + 'ff');
        g.addColorStop(1, tint + '22');
        c.fillStyle = g;
        c.globalAlpha = clamp(w.mist * 1.5 + w.cover ** 3 * .22);
        c.fillRect(0, 0, W, H);
        const lift = Math.sin(windY * .18) * 22;
        layer(c, windX * .58, -78 + lift, W * 1.6, 484, w.cover * .64);
        layer(c, windX + 584, -131 + lift * 1.7, W * 1.2, 449, w.cover * (w.storm ? .83 : .65));
        if (w.mist > .15)
            layer(c, windX * .27 + 100, 202, W * 1.3, 428, w.mist * .64);
        if (w.shower || (w.rain && !w.storm && w.cover < .62 && current > .8 && current < 1.5)) {
            c.globalAlpha = clamp(1 - night * 1.6) * (.25 + strength * .53);
            rainbow(c);
        }
        drawBolt(c, now);
        c.globalCompositeOperation = 'destination-out';
        c.globalAlpha = 1;
        if (cutout) {
            c.scale(W / 320, H / 180);
            c.fill(cutout, 'evenodd');
        }
        else
            c.fill(outline);
        c.restore();
        if (waterPath && w.rain) {
            c.save();
            c.scale(W / 320, H / 180);
            c.clip(waterPath);
            c.strokeStyle = night > .48 ? '#ffdead' : '#cfe5fc';
            c.lineWidth = .22;
            for (let n = 0; n < 240; n++) {
                const x = (n * 185.73) % 320, y = 80 + (n * 57.39) % 100, z = Math.sin(n * 47.38 + (reduced ? 0 : now * .004));
                c.globalAlpha = (.05 + .17 * w.strength) * (1 + z) * .5;
                c.beginPath();
                c.moveTo(x, y);
                c.lineTo(x + 1.5 + z, y);
                c.stroke();
            }
            c.restore();
        }
        if (w.mist || w.storm) {
            c.save();
            const g = c.createLinearGradient(0, 260, 0, H);
            g.addColorStop(0, tint + '70');
            g.addColorStop(.44, tint + 'd9');
            g.addColorStop(1, tint + '00');
            c.fillStyle = g;
            c.globalAlpha = w.mist * .74;
            c.fillRect(0, 0, W, H);
            c.restore();
        }
        if (flashes && w.storm && bolt && now - strike < 800) {
            c.save();
            c.globalAlpha = .22 * Math.exp(-(now - strike) / 220);
            c.fillStyle = '#dceaff';
            c.fillRect(0, 0, W, H);
            c.restore();
        }
    }
    let bead;
    function dropImage() {
        const c = document.createElement('canvas');
        c.width = 48;
        c.height = 64;
        const g = c.getContext('2d');
        g.beginPath();
        g.moveTo(23, 4);
        g.bezierCurveTo(5, 7, -6, 57, 22, 58);
        g.bezierCurveTo(54, 59, 41, 3, 23, 4);
        let a = g.createLinearGradient(17, 5, 25, 59);
        ['#ffffffc2', '#1420327a', '#101c2f25', '#d6ecff3a', '#f8ffffde', '#08172599'].forEach((s, i) => a.addColorStop(i / 5, s));
        g.fillStyle = a;
        g.fill();
        g.lineWidth = 1;
        g.strokeStyle = '#12213566';
        g.stroke();
        g.beginPath();
        g.arc(17, 14, 3, 0, 7);
        g.fillStyle = '#ffffffec';
        g.fill();
        return c;
    }
    function drops(dt) {
        if (!windowDrops || !wx.rain)
            return;
        if (!bead)
            bead = dropImage();
        const n = Math.min(440, Math.round((fx.width * fx.height / 4200 + 32) * (.32 + wx.strength * .7)));
        while (drips.length < n)
            drips.push({ x: rand() * fx.width, y: rand() * fx.height, r: 1 + rand() ** 3 * 6, v: 0, phase: rand() * 20 });
        drips.length = n;
        brush.save();
        brush.lineCap = 'round';
        for (const d of drips) {
            d.r += dt * (.055 + wx.strength * .23);
            if (d.r > 5.5 && rand() < dt * .6)
                d.v = 30 + rand() * 100;
            if (d.v > 0) {
                d.phase += dt * 5;
                d.x += Math.sin(d.phase) * dt * 7;
                d.y += dt * d.v;
                d.v = Math.max(0, d.v - 25 * dt);
                d.r = Math.max(2, d.r - dt * .8);
                brush.globalAlpha = .085;
                brush.lineWidth = d.r * .91;
                brush.beginPath();
                brush.moveTo(d.x, d.y);
                brush.lineTo(d.x - Math.sin(d.phase), d.y - d.v * .52);
                brush.strokeStyle = '#d9ecfb';
                brush.stroke();
            }
            if (d.y > fx.height + 10 || d.r > 10) {
                d.x = rand() * fx.width;
                d.y = rand() * fx.height * .28;
                d.r = rand() + 1;
                d.v = 0;
            }
            brush.globalAlpha = .52 + Math.min(.31, d.r * .05);
            brush.drawImage(bead, d.x - d.r, d.y - d.r * 1.4, d.r * 2, d.r * (2.7 + d.v / 140));
        }
        brush.restore();
    }
    function tick(now) {
        if (!wx || !plate)
            return;
        if (now - lastFrame < 40 && lastFrame >= 0)
            return;
        const dt = reduced ? 0 : Math.max(0, Math.min(.09, (now - lastFrame) / 1000));
        if (lastFrame >= 0 && reduced && Math.abs(+plate.canvas.dataset?.time - current) < .012)
            return;
        lastFrame = now;
        render(now, dt);
        if (plate.canvas.dataset)
            plate.canvas.dataset.time = current;
        drops(dt);
    }
    return { pick, apply, reset, configure, controls, tick, show, get preview() { return preview; }, get selected() { return kind; } };
})();
