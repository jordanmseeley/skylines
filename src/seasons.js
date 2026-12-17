const calendars = {
    alpine: 'den gva', temperate: 'ber bjs bna chi clt col edi ind lon nyc okc par phl prg tyo',
    marine: 'sea van', southern: 'akl syd', mediterranean: 'ath la lis rom sd sf sj', gulf: 'aus dal fw hou jax sa', desert: 'dxb phx', equator: 'sin'
};
function yearModel(id, month, preview) {
    const climate = Object.keys(calendars).find(k => calendars[k].split(' ').includes(id));
    const south = climate === 'southern', m = (month - 1 + (south ? 6 : 0)) % 12 + 1;
    const quarter = Math.floor(m % 12 / 3), cold = ['alpine', 'temperate', 'marine'].includes(climate);
    let labels = ['Winter', 'Spring', 'Summer', 'Autumn'], peaks = south ? [7, 10, 1, 4] : [1, 4, 7, 10];
    const wet = climate === 'equator', arid = climate === 'desert', coast = climate === 'mediterranean', gulf = climate === 'gulf';
    if (wet)
        labels = ['Northeast', 'Showers', 'Southwest', 'Showers'];
    if (arid)
        labels = ['Cool', 'Bloom', 'Heat', 'Mild'];
    const autumn = [0, 0, 0, 0, 0, 0, 0, .04, .38, 1, .77, .09][m - 1] * (wet || arid ? 0 : coast ? .24 : gulf ? .55 : south ? .36 : climate === 'marine' ? .75 : 1);
    const dormant = [1, .86, .35, 0, 0, 0, 0, 0, 0, 0, .36, .94][m - 1] * (cold ? 1 : gulf ? .46 : south ? .16 : 0);
    const flower = [0, .07, .64, 1, .53, .07, 0, 0, 0, 0, 0, 0][m - 1] * (wet ? .1 : 1);
    const dry = coast || arid ? [0, 0, 0, .05, .25, .56, .92, 1, .68, .24, .04, 0][m - 1] : gulf ? .32 * +(quarter === 2) : 0;
    const snow = preview && cold ? dormant * (climate === 'alpine' ? .87 : climate === 'marine' ? .23 : ['lon', 'par', 'bna', 'clt', 'tyo'].includes(id) ? .28 : .66) : 0;
    const weight = [1, 1, .62, 1, .84, .84, 1, .85, .56, 1, .72, .82][m - 1];
    const asset = id + quarter;
    return { id, month, m, climate, south, quarter, labels, peaks, wet, arid, coast, gulf, autumn, dormant, flower, dry, snow, weight, asset };
}
// A transparent daylight material over the normal skyline. Preserve the original
// architecture, highlights and water outside vegetation and the special views.
function paintSeason(source, extra, mask, profile, output) {
    const { id, quarter: q, autumn, dormant, flower, dry, snow, weight, wet, arid, m } = profile;
    const a = source, b = extra, o = output;
    const colors = wet ? [[128, 171, 195], [245, 201, 147], [255, 231, 162], [150, 187, 199]] :
        arid ? [[139, 187, 219], [254, 218, 155], [247, 172, 99], [246, 201, 143]] :
            [[135, 177, 224], [255, 222, 204], [255, 219, 132], [255, 164, 76]];
    const color = colors[q], tint = (wet || arid ? .14 : q === 2 ? .088 : q === 1 ? .062 : .124);
    const mountain = ['den', 'la', 'van'].includes(id);
    const early = id === 'tyo' || id === 'par' || id === 'syd' || id === 'la';
    for (let y = 0, k = 0; y < H; y++)
        for (let x = 0; x < W; x++, k += 4) {
            const r = a[k], g = a[k + 1], bl = a[k + 2], l = (r + 2 * g + bl) * .25, h = y / H;
            const water = mask[k + 1] > 128 && mask[k + 3] > 0 && bl >= g - 15;
            const sky = mask[k + 3] < 85;
            let mix = tint * (sky ? 1.34 : water ? .9 : .63);
            let red = color[0], green = color[1], blue = color[2];
            const veg = (!sky && !water && h > .21) ? clamp((g - bl - 6) / 23) * clamp((g - r + 15) / 24) * clamp((232 - l) / 45) : 0;
            if (veg > .01) {
                const patch = .5 + .22 * Math.sin(x * .039 + y * .01) + .16 * Math.cos(x * .016 - y * .058) + .13 * Math.sin(x * .137 + y * .127);
                const leaf = autumn * (.63 + patch * .59), bloom = flower * clamp((patch - .57) * 4.6);
                const summer = wet ? .85 : q === 2 ? 1 : .42;
                const cr = r + (l * 1.67 + 34 - r) * leaf + (l * 1.06 + 7 - r) * dormant + bloom * 120 + dry * l * .59 + flower * 11;
                const cg = g + summer * 12 + flower * 17 - (g - l * (.52 + .52 * patch)) * leaf + (l * .95 - g) * dormant + bloom * 25 - dry * l * .11;
                const cb = bl + (l * .28 - bl) * leaf + (l * .87 + 5 - bl) * dormant + bloom * 84 + dry * 7;
                red = red * mix + cr * (1 - mix);
                green = green * mix + cg * (1 - mix);
                blue = blue * mix + cb * (1 - mix);
                mix = Math.max(mix, veg * .94);
            }
            if (b && (!water || snow > .05)) {
                let v = 0;
                if (snow > .05) {
                    const lum = (b[k] + 2 * b[k + 1] + b[k + 2]) * .25;
                    v = sky ? 0 : snow * clamp((lum - l - 6) / 48) * clamp((lum - 105) / 55) * (water && bl > r + 24 ? .12 : 1);
                }
                else {
                    const region = mountain ? clamp((h - .24) * 14) : id === 'syd' ? 1 : clamp((h - .37) * 7);
                    v = weight * region * (sky && !mountain && id !== 'syd' ? .15 : 1);
                    if (id === 'den' && q === 1)
                        v *= clamp((h - .65) * 10);
                    if (early && q === 1 && h > .74)
                        v = weight;
                }
                if (v > 0) {
                    const m = mix * (1 - v) + v;
                    red = (red * mix * (1 - v) + b[k] * v) / m;
                    green = (green * mix * (1 - v) + b[k + 1] * v) / m;
                    blue = (blue * mix * (1 - v) + b[k + 2] * v) / m;
                    mix = m;
                }
            }
            o[k] = red;
            o[k + 1] = green;
            o[k + 2] = blue;
            o[k + 3] = 255 * clamp(mix);
        }
}
const seasons = (() => {
    const panel = $('#yearpanel'), open = $('#yearopen'), today = $('#yeartoday'), lock = $('#yearlock'), playYear = $('#yearplay');
    const months = 'January February March April May June July August September October November December'.split(' ');
    const monthButtons = [], quarterButtons = [];
    const paths = ['M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3m-6 16 3-3 3 3M4 11l4-1-1-4m10 12-1-4 4-1M4 13l4 1-1 4m10-12-1 4 4 1', 'M12 22V11m0 4C3 15 3 11 2 7c6 0 10 3 10 8Zm0-4c0-6 4-8 10-9-1 6-4 9-10 9Z', presets[1][2], 'M3 21 16 8M6 18C-1 4 14 6 21 2c0 12-3 21-15 16Z'];
    let month = 0, held = true, profile, source, matte, layer, token = 0, dates, stampKey = '', timer = 0, city, lastLight = '', localDay;
    function show(on) { panel.hidden = !on; open.setAttribute('aria-expanded', String(on)); if (on)
        studio.show(false); }
    function stop() { clearInterval(timer); timer = 0; playYear.textContent = 'Play year'; playYear.setAttribute('aria-pressed', 'false'); }
    function localDate() { return local(active, new Date()).date; }
    function hint(p) {
        const { wet, arid, coast, south, quarter: q, id } = p;
        if (wet)
            return ['Northeast monsoon · Deep greens and cooler light', 'Inter-monsoon · Bright, humid afternoons', 'Southwest monsoon · Warm equatorial light', 'Inter-monsoon · Softer light and lush foliage'][q];
        if (camera && !arid)
            return [coast ? "Cool coastal light" : "Soft winter light", "Spring foliage", "High summer light", "Autumn colors"][q];
        if (arid)
            return ['Cool, clear desert light', 'Spring warmth and desert greenery', 'Heat haze and sun-bleached terrain', 'Milder light and golden tones'][q];
        if (!camera && p.asset === 'tyo1')
            return 'Cherry blossoms frame Tokyo Tower';
        if (!camera && p.asset === 'syd1')
            return 'Jacarandas in bloom around the harbour';
        if (p.asset === 'la1')
            return 'Jacarandas and snow on the distant peaks';
        if (p.asset === 'par1')
            return 'Flowering branches above the Paris rooftops';
        if (p.asset === 'den3')
            return 'Golden leaves against the Front Range';
        if (p.asset === 'den2' || p.asset === 'van2' || p.asset === 'la2')
            return 'Green canopies and retreating mountain snow';
        if (p.asset === 'prg3')
            return 'Autumn foliage along the Vltava';
        return [coast ? 'Cool light and greener hills' : p.snow > .4 ? 'Pale light and a dusting of snow' : 'Cool light and muted foliage', 'Fresh greenery and spring blossoms', coast ? 'Sunlit rooftops and dry hillsides' : 'Longer days and lush greenery', south || coast ? 'Warm light and subtle shifts in foliage' : 'Copper and amber foliage'][q];
    }
    function updateUI() {
        const p = profile, m = p.month, q = p.quarter;
        open.hidden = false;
        open.classList.toggle('manualmonth', !!month);
        open.innerHTML = svg(paths[3]) + (month ? months[m - 1].slice(0, 3) : 'Seasons');
        open.title = 'Seasons · ' + months[m - 1];
        open.setAttribute('aria-label', open.title);
        $('#yearplace').textContent = cities[active].name + ' · Seasons';
        $('#yearmonth').textContent = months[m - 1];
        today.setAttribute('aria-pressed', String(!month));
        lock.setAttribute('aria-pressed', String(held));
        lock.title = 'Keep the calendar month when changing cities';
        for (let i = 0; i < 4; i++) {
            const b = quarterButtons[i];
            b.innerHTML = svg((p.arid || p.wet) && !i ? paths[2] : paths[i]) + p.labels[i];
            b.setAttribute('aria-pressed', String(q === i));
            b.title = months[p.peaks[i] - 1];
        }
        monthButtons.forEach((b, j) => b.setAttribute('aria-pressed', String(j + 1 === m)));
        const [a, b] = dates, d = b - a;
        $('#yearrise').textContent = '↑ ' + stamp(a);
        $('#yearset').textContent = '↓ ' + stamp(b);
        $('#yearduration').textContent = Math.floor(d / 60) + 'h ' + d % 60 + 'm daylight';
        $('#daylength').style.left = a / 14.4 + '%';
        $('#daylength').style.width = d / 14.4 + '%';
        $('#yeardetail').textContent = hint(p) + '. ' + (month ? 'Preview for the 15th. Today returns to Live.' : 'Following the local calendar.');
    }
    async function paint(id, p, version) {
        const src = camera ? null : p.snow > .05 ? (id === 'den' ? weatherImages.snow[2] : cityWeather[id].snow) : seasonImages[p.asset];
        let img;
        if (src) {
            img = new Image();
            img.src = src;
            try {
                await img.decode();
            }
            catch {
                img = null;
            }
        }
        if (version !== token)
            return;
        const buffer = sheet(), extract = image => { buffer.drawImage(image, 0, 0, W, H); return buffer.getImageData(0, 0, W, H).data; };
        const a = extract(source), b = img ? extract(img) : camera && p.snow > .05 ? extract(cameraWeather(source, 'snow')) : null, out = buffer.createImageData(W, H);
        paintSeason(a, b, matte, p, out.data);
        if (version !== token)
            return;
        if (!reduced && layer.canvas.animate && layer.canvas.dataset?.painted) {
            const old = sheet();
            old.drawImage(layer.canvas, 0, 0);
            old.canvas.className = 'near';
            old.canvas.style.zIndex = 3;
            old.canvas.style.filter = layer.canvas.style.filter;
            if (scene.insertBefore) {
                scene.insertBefore(old.canvas, layer.canvas.nextSibling);
                const fade = old.canvas.animate([{ opacity: +layer.canvas.style.opacity || 0 }, { opacity: 0 }], { duration: 450, easing: 'ease-out' });
                fade.onfinish = () => { old.canvas.remove(); old.canvas.width = 0; };
            }
        }
        layer.putImageData(out, 0, 0);
        if (layer.canvas.dataset)
            layer.canvas.dataset.painted = '1';
        buffer.canvas.width = 0;
        lastLight = '';
        light();
    }
    function update(date, force = false) {
        if (!active || !layer || city !== active)
            return;
        localDay = date;
        let calendar = month ? date.slice(0, 4) + '-' + String(month).padStart(2, '0') + '-15' : date;
        const key = active + calendar + !!month;
        if (!force && key === stampKey)
            return;
        stampKey = key;
        dates = solar(active, calendar);
        profile = yearModel(active, +calendar.slice(5, 7), !!month);
        updateUI();
        const v = ++token;
        paint(active, profile, v).catch(e => console.warn('Season layer unavailable', e));
    }
    function reset(photos) {
        if (!held && city !== active) {
            month = 0;
            stop();
        }
        city = active;
        source = photos[2];
        show(false);
        const mask = active === 'den' && !camera ? null : climateMask(effectiveContour());
        if (mask) {
            matte = mask.getImageData(0, 0, W, H).data;
            mask.canvas.width = 0;
        }
        else
            matte = alpha;
        layer = sheet(scene);
        layer.canvas.className = 'near';
        layer.canvas.style.zIndex = 3;
        layer.canvas.style.opacity = 0;
        layer.canvas.style.transition = reduced ? 'none' : 'opacity .28s linear';
        scene.insertBefore?.(layer.canvas, lights.canvas);
        update(localDate(), true);
    }
    function light() {
        if (!layer || !profile)
            return;
        $('#daypin').style.left = t / 14.4 + '%';
        const darkness = Math.max(0, Math.min(1, night)), dusk = clamp(current - 2), dawn = clamp(2 - current);
        const opacity = clamp(1 - darkness * .97) * (1 - dusk * .49 - dawn * .30);
        const key = Math.round(current * 80);
        if (lastLight === key)
            return;
        lastLight = key;
        layer.canvas.style.opacity = opacity;
        layer.canvas.style.filter = 'brightness(' + (1 - darkness * .48 - dusk * .31 - dawn * .10) + ') sepia(' + (dusk * .23 + dawn * .07) + ')';
    }
    function select(m, auto = false) {
        if (!active)
            return;
        if (!auto)
            stop();
        if (!m) {
            month = 0;
            studio.pick('auto');
            update(localDate());
            return;
        }
        const wasLive = live;
        month = m;
        worldAtlas.stopTour();
        if (wasLive)
            mode(false);
        update(localDate());
        run(false);
        draw(wasLive ? 720 : t);
    }
    function resume() { month = 0; stop(); if (active)
        update(localDate()); }
    function map(m) { return month && dates && !live ? lightTime(m, ...dates) : m; }
    function preset(m) {
        if (!month || !dates || live)
            return m;
        const [rise, set] = dates;
        return m === 390 ? rise : m === 1110 ? set : m === 1050 ? set - 60 : m === 720 ? Math.round((rise + set) / 2) : m === 1320 ? Math.min(1439, set + 110) : m;
    }
    for (let i = 0; i < 4; i++) {
        const b = document.createElement('button');
        b.style.setProperty('--tone', ['#bde5fa', '#bfe7bd', '#ffdb88', '#edab7c'][i]);
        b.onclick = () => select(profile.peaks[i]);
        quarterButtons.push(b);
        $('#yearpicks').append(b);
    }
    months.forEach((m, i) => { const b = document.createElement('button'); b.textContent = m.slice(0, 3); b.title = m; b.setAttribute('aria-label', m); b.onclick = () => select(i + 1); monthButtons.push(b); $('#yearmonths').append(b); });
    open.onclick = () => show(!!panel.hidden);
    $('#yearclose').onclick = () => show(false);
    today.onclick = () => select(0);
    lock.onclick = () => { held = !held; lock.setAttribute('aria-pressed', String(held)); };
    playYear.onclick = () => {
        if (timer) {
            stop();
            return;
        }
        select(profile.month, true);
        timer = setInterval(() => { if (!document.hidden && !$('#flight').open && !menu.open && !catalog.open && !machine.open && indexOpen < 0)
            select(profile.month % 12 + 1, true); }, 4200);
        playYear.textContent = 'Pause year';
        playYear.setAttribute('aria-pressed', 'true');
    };
    document.addEventListener('pointerdown', e => { if (!panel.hidden && !panel.contains(e.target) && !open.contains(e.target))
        show(false); });
    document.addEventListener('keydown', e => { if (!panel.hidden && e.key === 'Escape') {
        show(false);
        open.focus();
    } });
    return { update, reset, light, map, preset, select, resume, stop, get month() { return month; }, get profile() { return profile; }, get dates() { return dates; } };
})();
