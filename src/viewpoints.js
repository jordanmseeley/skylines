function effectiveContour() { return camera ? angles[camera].shape : cityContours[active]; }
const viewpoints = (() => {
    const dialog = $('#lenses'), open = $('#lensopen'), shots = $('#shots'), interval = $('#lensinterval'), busy = $('#changing');
    const saved = {}, keys = id => ['', ...Object.keys(angles).filter(k => angles[k].id === id)];
    const name = k => k ? angles[k].name : 'Skyline';
    let timer;
    function schedule() {
        clearTimeout(timer);
        const delay = Number(interval.value);
        if (delay)
            timer = setTimeout(() => {
                if ($('#flight').open || document.hidden || drag || dialog.open || menu.open || machine.open || catalog.open || indexOpen >= 0 || !$('#yearpanel').hidden || !$('#wxpanel').hidden || !busy.hidden)
                    return schedule();
                const a = keys(active);
                selectCity(active, a[(a.indexOf(camera) + 1) % a.length]);
            }, delay * 1000);
    }
    function label() {
        saved[active] = camera;
        const a = keys(active);
        open.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M3 6.5h4L9 4h6l2 2.5h4a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7.5a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="4"/></svg><span>' + name(camera) + '</span><b>' + (a.indexOf(camera) + 1) + ' / ' + a.length + '</b>';
        open.hidden = false;
        open.title = 'Change viewpoint · V';
        open.setAttribute('aria-label', 'Change viewpoint, currently ' + name(camera));
        schedule();
    }
    function show() {
        if (!active || dialog.open)
            return;
        closeProfile();
        studio.show(false);
        clearMark();
        const a = keys(active);
        $('#lenscity').textContent = cities[active].name.toUpperCase() + '   /   ' + a.length + ' VIEWS';
        shots.replaceChildren();
        shots.classList.toggle('many', a.length > 4);
        a.forEach((k, i) => {
            const b = document.createElement('button');
            b.setAttribute('aria-pressed', String(k === camera));
            b.innerHTML = '<img alt="" src="' + (k ? angles[k].thumb : cities[active].thumb) + '"><small>' + (k === camera ? 'CURRENT' : '0' + (i + 1)) + '</small><span>' + name(k) + '</span>';
            b.onclick = () => { dialog.close(); return selectCity(active, k); };
            shots.append(b);
        });
        dialog.showModal();
        shots.scrollTop = 0;
    }
    open.onclick = show;
    $('#lensdone').onclick = $('#lensclose').onclick = () => dialog.close();
    dialog.onclose = schedule;
    interval.onchange = schedule;
    document.addEventListener('keydown', e => { if (!$('#flight').open && e.key?.toLowerCase() === 'v' && !e.metaKey && !e.ctrlKey && !e.altKey && !e.repeat && !menu.open && !machine.open && !catalog.open && !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) {
        e.preventDefault();
        dialog.open ? dialog.close() : show();
    } });
    return { keys, label, saved, busy, schedule };
})();
function cameraProfile(k) {
    const a = angles[k], n = viewpoints.keys(a.id).indexOf(k) + 1;
    return ['Local', n + ' / ' + viewpoints.keys(a.id).length, a.name, 'From ' + a.name, a.story, 'Try the same view at sunset and after dark.', 'https://en.wikipedia.org/wiki/Special:Search?search=' + encodeURIComponent(a.mark[0] + ' ' + cities[a.id].name), 'Scene'];
}
async function cameraFrames(a) {
    const [dark, day] = await Promise.all(a.src.map(async (url) => { let m = new Image(); m.src = url; await m.decode(); return m; }));
    const tmp = sheet(), pixels = m => { tmp.drawImage(m, 0, 0, W, H); return tmp.getImageData(0, 0, W, H).data; };
    const p = pixels(day), q = pixels(dark), mat = climateMask(a.shape), mask = mat.getImageData(0, 0, W, H).data;
    tmp.canvas.width = mat.canvas.width = 0;
    function twilight(am) {
        const c = sheet(), frame = c.createImageData(W, H), out = frame.data;
        for (let y = 0, i = 0; y < H; y++) {
            const h = y / H;
            for (let x = 0; x < W; x++, i += 4) {
                const r = p[i], g = p[i + 1], b = p[i + 2], l = .25 * (r + 2 * g + b);
                const water = mask[i + 1] > 120, sky = water ? 0 : clamp((b - r - 6) / 49) * clamp((b - 142) / 65) * (mask[i + 3] ? clamp((.49 - h) * 4) * .51 : 1);
                const glow = clamp(1 - Math.abs(x / W - (am ? .31 : .72)) * 1.54);
                const t = clamp(.02 + h * 1.55 + .26 * glow * glow), cloud = clamp((r - 120) / 120);
                const lamp = clamp((q[i] - l * .32 - 37) / 100) * (am ? .48 : .85);
                const amber = (water ? .36 : 1) * glow * (am ? .64 : 1);
                const light = (am ? .66 : .44) + .09 * glow, m = 1 - sky;
                out[i] = sky * ((am ? 76 : 50) + 211 * t + cloud * 35) + m * (r * light + l * .23 * amber + q[i] * lamp + 12 + (water ? 35 * glow : 0));
                out[i + 1] = sky * ((am ? 110 : 61) + (am ? 94 : 84) * t + cloud * 32) + m * (g * light + l * .02 * amber + q[i + 1] * lamp + 6);
                out[i + 2] = sky * ((am ? 165 : 121) + 32 * t - 47 * t * t + cloud * 22) + m * (b * light * (1 - .19 * amber) + q[i + 2] * lamp + 17);
                out[i + 3] = 255;
            }
        }
        c.putImageData(frame, 0, 0);
        return c.canvas;
    }
    return [dark, twilight(true), day, twilight(false)];
}
function cameraWeather(day, type) {
    const ctx = sheet(), m = climateMask(effectiveContour()), mask = m.getImageData(0, 0, W, H).data;
    m.canvas.width = 0;
    ctx.drawImage(day, 0, 0, W, H);
    const f = ctx.getImageData(0, 0, W, H), p = f.data, snow = type === 'snow';
    for (let y = 0, k = 0; y < H; y++)
        for (let x = 0; x < W; x++, k += 4) {
            const r = p[k], g = p[k + 1], b = p[k + 2], lum = (r + 2 * g + b) * .25;
            const sky = !mask[k + 3] && b > r && b > 120, water = mask[k + 1] > 120;
            const ridge = clamp((g - (p[k + 4 * W + 1] || g)) / 75), leaf = clamp((g - r + 6) / 26) * clamp((g - b) / 38);
            const frost = snow && !water && !sky ? clamp((.62 * leaf + ridge + .73 * clamp((y / H - .64) * 5)) * clamp((lum - 42) / 81)) : 0;
            const grey = sky ? lum * .6 + (snow ? 71 : 19) : lum * (snow ? .46 : .32);
            const mix = sky ? .06 : snow ? .39 : .36;
            for (let j = 0; j < 3; j++)
                p[k + j] = (1 - frost) * (p[k + j] * mix + grey + j * 6) + frost * (186 + lum * .22 + j * 5);
        }
    ctx.putImageData(f, 0, 0);
    return ctx.canvas;
}
