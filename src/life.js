// Low-precision lunar orbit with the principal periodic corrections.
function lunar(ms, id) {
    const [lat, lon] = places[id], r = Math.PI / 180, S = x => Math.sin(x * r), C = x => Math.cos(x * r), d = ms / 86400000 - 10956;
    const N = 125.1228 - .0529538083 * d, i = 5.1454, w = 318.0634 + .1643573223 * d, M = 115.3654 + 13.0649929509 * d;
    const m = 356.047 + .9856002585 * d, L = m + 282.9404 + .0000470935 * d, D = N + w + M - L, F = w + M;
    const sun = L + 1.915 * S(m) + .02 * S(2 * m);
    const l = N + F + 6.289 * S(M) + 1.274 * S(2 * D - M) + .658 * S(2 * D) + .214 * S(2 * M) - .186 * S(m) - .114 * S(2 * F) + .059 * S(2 * D - 2 * M) + .057 * S(2 * D - m - M) + .053 * S(2 * D + M) + .046 * S(2 * D - m) + .041 * S(M - m) - .035 * S(D) - .031 * S(m + M);
    const b = 5.128 * S(F) + .28 * S(M + F) + .277 * S(M - F) + .173 * S(2 * D - F) + .055 * S(2 * D + F - M) + .046 * S(2 * D - F - M);
    const e = 23.4393 - .0000003563 * d, x = C(l) * C(b), y = S(l) * C(b) * C(e) - S(b) * S(e), z = S(l) * C(b) * S(e) + S(b) * C(e);
    const ra = Math.atan2(y, x) / r, dec = Math.asin(z) / r, Hr = 280.46061837 + 360.98564736629 * (d - 1.5) + lon - ra;
    const alt = Math.asin(S(lat) * S(dec) + C(lat) * C(dec) * C(Hr)) / r;
    const angle = ((l - sun) % 360 + 360) % 360, lit = (1 - C(angle) * C(b)) / 2;
    const label = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'][Math.round(angle / 45) % 8];
    return { angle, lit, label, alt: alt - .95 * C(alt) };
}
function moonDisk(ctx, x, y, r, a) {
    const k = Math.cos(a * Math.PI / 180), side = a < 180 ? 1 : -1;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(side, 1);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = '#48516a';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2);
    for (let j = 0; j <= 50; j++) {
        let u = Math.PI * j / 50;
        ctx.lineTo(k * r * Math.sin(u), r * Math.cos(u));
    }
    ctx.closePath();
    ctx.fillStyle = '#fff2d6';
    ctx.fill();
    ctx.restore();
}
let moon, moonKey = '', cityTime = 0, renderedAt = -1, life = null, boats = [], flock = [], cars = [], glints = [], dots = [], jet, waterSample = null;
const seaLine = { akl: 113, sin: 146, nyc: 184, chi: 183, sd: 156, jax: 183, aus: 201, col: 204, ind: 207, sf: 184, bna: 199, phl: 194, dal: 192, fw: 207 };
const routes = { sf: [0, 138, 136, 155], dal: [311, 151, 400, 141], fw: [235, 167, 400, 168], jax: [324, 168, 393, 160], aus: [217, 176, 400, 157], col: [107, 171, 375, 171], phl: [29, 176, 258, 180], ind: [0, 167, 92, 168], nyc: [10, 176, 185, 176], chi: [16, 179, 350, 179], sd: [20, 152, 292, 152] };
const lunarX = { nyc: 90, la: 125, chi: 155, hou: 320, phx: 120, phl: 306, sa: 254, sd: 206, dal: 275, fw: 92, jax: 94, aus: 319, sj: 163, clt: 150, col: 78, ind: 121, sf: 237, sea: 248, den: 284, bna: 186, okc: 124 };
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let living = !reduced;
const tau = 2 * Math.PI;
function ephemeris() {
    if (!active)
        return;
    const now = Date.now(), minute = live ? 0 : Math.floor(t), key = active + ':' + (live ? Math.floor(now / 60000) : 'e' + minute);
    if (key === moonKey)
        return;
    moonKey = key;
    const when = live ? now : now + (minute - local(active, new Date(now)).minute) * 60000;
    moon = lunar(when, active);
    const c = $('#disk').getContext('2d');
    c.clearRect(0, 0, 64, 64);
    moonDisk(c, 32, 32, 30, moon.angle);
    $('#lunar').textContent = moon.label + '  ·  ' + Math.round(moon.lit * 100) + '%';
    $('#mooninfo').title = 'Approximate lunar illumination · ' + (moon.alt > 0 ? Math.round(moon.alt) + '° above horizon' : 'Below horizon');
}
function setupLife(photos) {
    life = sheet(scene);
    life.canvas.className = 'near';
    life.canvas.style.zIndex = 4;
    const water = camera ? null : seaLine[active];
    waterSample = null;
    renderedAt = -1;
    moonKey = '';
    cityTime = 0;
    const random = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
    if (water) {
        const sample = document.createElement('canvas');
        sample.width = 400;
        sample.height = 225;
        const ctx = sample.getContext('2d', { willReadFrequently: true });
        waterSample = photos.map(img => { ctx.drawImage(img, 0, 0, 400, 225); return ctx.getImageData(0, 0, 400, 225).data; });
    }
    glints = water ? random(900, () => ({ x: rand() * 400, y: water + rand() * (active === 'dal' ? 12 : 225 - water), f: rand() * tau, w: .5 + rand() * 3, s: .6 + rand() * 1.8 })) : [];
    const ferry = ['nyc', 'sd', 'sf', 'chi', 'jax'].includes(active);
    boats = water && active !== 'dal' && active !== 'fw' ? random(ferry ? 2 : 1, j => ({ start: j ? 315 : 85 + 90 * rand(), dir: j ? -1 : 1, y: water + (j ? .62 : .35) * (225 - water), speed: 1.1 + rand() * 1.35, size: ferry ? (j ? .72 : 1) : .48 })) : [];
    cars = !camera && routes[active] ? random(16, j => ({ p: rand(), dir: j % 2 ? 1 : -1, speed: 4 + rand() * 2.5 })) : [];
    dots = random(115, () => ({ x: rand() * 400, y: rand() * 32, w: .06 + rand() * .14, p: rand() * tau }));
    flock = random(8, j => ({ x: -j * 2.1, y: Math.sin(j * 1.1) * 2.4 + rand() * 2, phase: rand() * tau, size: .48 + rand() * .45 }));
    jet = { dir: rand() > .5 ? 1 : -1, origin: rand() * .72 + .12 };
    ephemeris();
    updateMix();
    drawLife(0);
}
function dot(c, x, y, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    c.fill();
}
function line(c, x, y, u, v, w, color) {
    c.strokeStyle = color;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(u, v);
    c.stroke();
}
function waterMotion(c, s) {
    const j = Math.floor(current) % 4, k = (j + 1) % 4, mix = current % 1;
    const a = waterSample[j], b = waterSample[k];
    for (const g of glints) {
        const a1 = Math.sin(g.f + s * g.s), y = g.y + a1 * .32, x = g.x + Math.cos(g.f + s * .8) * .8;
        const pos = (Math.floor(g.y) * 400 + Math.floor(g.x)) * 4;
        const red = a[pos] * (1 - mix) + b[pos] * mix, green = a[pos + 1] * (1 - mix) + b[pos + 1] * mix;
        c.globalAlpha = (.5 + .5 * a1) ** 3 * (.035 + (.13 + .14 * night) * Math.max(red, green) / 255);
        c.fillStyle = red > green + 8 ? '#ffcb72' : '#d6ebff';
        c.fillRect(x, y, g.w * (1 + .4 * a1), .27);
    }
    for (const f of boats) {
        const x = ((f.start + f.speed * s * f.dir) % 450 + 450) % 450 - 25;
        c.save();
        c.translate(x, f.y + .1 * Math.sin(s * 2));
        c.scale(f.dir * f.size, f.size);
        for (let q = 1; q < 20; q++) {
            c.globalAlpha = (20 - q) * .015;
            line(c, -5 - q, .4 + .12 * q, -5 - q - rand() * .6, .4 + .12 * q, .25, '#e8f2fc');
            line(c, -5 - q, .4 - .06 * q, -6 - q, .4 - .06 * q, .18, '#c9d9de');
        }
        c.globalAlpha = .93;
        c.fillStyle = '#202632';
        c.beginPath();
        c.moveTo(-6, -1);
        c.lineTo(7, -1);
        c.lineTo(5, .15);
        c.lineTo(-5, .15);
        c.closePath();
        c.fill();
        c.fillStyle = night > .6 ? '#464450' : '#dedbd5';
        c.fillRect(-4.8, -2.2, 9, 1.2);
        c.fillRect(1, -3, 2.8, .9);
        c.fillStyle = night > .45 ? '#ffce85' : '#415263';
        for (let j = -4; j < 4; j++)
            c.fillRect(j, -2, .7, .52);
        if (night) {
            c.globalAlpha = night;
            dot(c, 4, -2.1, .28, '#fff1b2');
            for (let j = 1; j < 9; j++) {
                c.globalAlpha = night * .48 * (1 - j / 9);
                c.fillRect(-3 + Math.sin(s + j) * 1.5, j * .52, 5, .19);
            }
        }
        c.restore();
    }
}
function drawLife(s) {
    if (!life || !moon)
        return;
    const c = life;
    c.clearRect(0, 0, W, H);
    c.save();
    c.scale(W / 400, H / 225);
    function skyOnly() {
        if (camera) {
            c.save();
            c.scale(1.25, 1.25);
            c.clip(new Path2D('M0 0H320V180H0Z' + effectiveContour()[0]), 'evenodd');
            c.scale(.8, .8);
        }
    }
    skyOnly();
    const clear = 1 - (wx?.cover || 0) * .94, sky = Math.min(1, night * 1.15) * clear;
    if (sky > .03) {
        for (const d of dots) {
            c.globalAlpha = sky * (.28 + .1 * Math.cos(d.p + s * .8));
            dot(c, d.x, d.y, d.w, '#f5f7ff');
        }
        if (moon.alt > 0 && moon.lit > .008) {
            const x = lunarX[active] ?? 83, y = 34 - Math.min(23, moon.alt * .36);
            c.globalAlpha = sky * clamp(moon.alt / 7) * .88;
            c.shadowColor = '#fff4d88a';
            c.shadowBlur = 18;
            moonDisk(c, x, y, 3.35, moon.angle);
            c.shadowBlur = 0;
        }
    }
    if (camera)
        c.restore();
    if (living) {
        if (waterSample)
            waterMotion(c, s);
        const route = camera ? null : routes[active];
        if (route) {
            const [x, y, u, v] = route;
            for (const a of cars) {
                const p = (a.p + s * a.dir * a.speed / (u - x) + 1e5) % 1, X = x + (u - x) * p, Y = y + (v - y) * p + (a.dir > 0 ? .45 : 0);
                c.globalAlpha = .4 + .6 * night;
                line(c, X, Y, X + 1, Y, .42, a.dir > 0 ? '#485362' : '#b8b3a8');
                if (night > .04 || wx?.rain) {
                    c.globalAlpha = .24 + night * .73;
                    const color = a.dir > 0 ? '#ffe8bb' : '#ff5234';
                    c.shadowColor = color;
                    c.shadowBlur = 4;
                    line(c, X, Y, X + .68, Y, .42, color);
                    c.shadowBlur = 0;
                }
            }
        }
        skyOnly();
        const progress = (s / 108 + jet.origin) % 1, px = (jet.dir > 0 ? progress : 1 - progress) * 490 - 45, py = 16 + progress * 12;
        const clearPath = !(active === 'nyc' && Math.abs(px - 200) < 2 || active === 'chi' && px < 47 && px > 34 || active === 'phl' && Math.abs(px - 148) < 4 || active === 'bna' && Math.abs(px - 250) < 21 || active === 'okc' && Math.abs(px - 190) < 18 || active === 'clt' && Math.abs(px - 219) < 9 || active === 'ind' && Math.abs(px - 203) < 9 || active === 'hou' && px > 180 && px < 231 || active === 'aus' && Math.abs(px - 278) < 13);
        if (clearPath) {
            c.save();
            c.translate(px, py);
            c.scale(jet.dir, 1);
            c.globalAlpha = .64 * clear;
            line(c, -1.6, 0, 1.8, 0, .4, '#212935');
            line(c, -1.5, 0, -1.9, -.68, .33, '#28354a');
            line(c, .3, 0, -.74, .7, .3, '#1f2936');
            c.globalAlpha = (.38 + .62 * night) * clear;
            dot(c, 1.65, 0, .21, '#fffbea');
            dot(c, -1.6, 0, .22, '#ff5841');
            if (s % 1.35 < .095)
                dot(c, 0, 0, .39, 'white');
            c.restore();
        }
        const p = (s + 16) % 78;
        if (p < 44 && night < .63 && !wx?.storm && !wx?.snow) {
            c.globalAlpha = (1 - night) * .7;
            for (const b of flock) {
                const x = p * 10 - 12 + b.x, y = 49 + Math.sin(s * .33) * 3 + b.y - .26 * p, dy = Math.cos(s * 10 + b.phase) * b.size * .53;
                c.beginPath();
                c.moveTo(x - b.size, y + dy);
                c.quadraticCurveTo(x - .4, y + dy - .26, x, y);
                c.quadraticCurveTo(x + .4, y + dy - .26, x + b.size, y + dy);
                c.strokeStyle = '#202836';
                c.lineWidth = .21;
                c.stroke();
            }
        }
        if (camera)
            c.restore();
    }
    c.restore();
}
function breathe(now, dt) {
    if (!life)
        return;
    ephemeris();
    if (living)
        cityTime += dt;
    if (now - renderedAt < (living ? 42 : 500))
        return;
    renderedAt = now;
    drawLife(cityTime);
    updateMix();
}
let audioCtx, volumeNode, voices = [], audible = false, lastMix = -1, soundEvent = 0;
function audioStart() {
    const ac = audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    volumeNode = ac.createGain();
    volumeNode.gain.value = 0;
    volumeNode.connect(ac.destination);
    const sample = ac.createBuffer(2, ac.sampleRate * 7, ac.sampleRate);
    for (let side = 0; side < 2; side++) {
        const a = sample.getChannelData(side);
        for (let i = 0; i < a.length; i++)
            a[i] = rand() * 2 - 1;
    }
    for (const [hz, rate, q] of [[118, .071, .76], [480, .12, .48], [1840, .15, .8], [4800, .68, .6], [270, .037, 2.6]]) {
        const src = ac.createBufferSource(), filter = ac.createBiquadFilter(), v = ac.createGain(), lfo = ac.createOscillator(), depth = ac.createGain();
        src.buffer = sample;
        src.loop = true;
        src.playbackRate.value = .85 + rand() * .25;
        filter.type = 'bandpass';
        filter.frequency.value = hz;
        filter.Q.value = q;
        v.gain.value = 0;
        lfo.frequency.value = rate;
        depth.gain.value = hz * .22;
        lfo.connect(depth).connect(filter.frequency);
        lfo.start();
        src.connect(filter).connect(v).connect(volumeNode);
        src.start(0, rand() * 6);
        voices.push(v);
    }
}
function updateMix() {
    if (!audible)
        return;
    const ac = audioCtx, n = ac.currentTime;
    if (n - lastMix < .6)
        return;
    lastMix = n;
    const coast = camera ? !!effectiveContour()[1] : !!seaLine[active], wet = wx?.rain || wx?.storm, wind = Math.min(1, (wx?.wind || 3) / 23);
    const urban = ['nyc', 'chi', 'la', 'sf', 'phl'].includes(active) ? 1 : .64, traffic = (1 - night * .6) * urban;
    const levels = [.65 * traffic + .24, .09 * traffic + wind * .07, coast ? .057 : .012, wet ? .07 + wx.strength * .13 : .002, .09 + wind * .16];
    voices.forEach((v, i) => v.gain.setTargetAtTime(levels[i], n, .6));
    if (n < soundEvent)
        return;
    soundEvent = n + 7 + rand() * 13;
    const bird = !wet && night < .5 && rand() < .5, boat = coast && rand() < .35;
    const pan = ac.createStereoPanner(), g = ac.createGain(), o = ac.createOscillator(), duration = bird ? .32 : boat ? 2.8 : 5;
    o.type = bird ? 'sine' : 'triangle';
    const hz = bird ? 2050 + rand() * 720 : boat ? 136 : 90 + rand() * 64;
    o.frequency.setValueAtTime(hz, n);
    o.frequency.exponentialRampToValueAtTime(hz * (bird ? 1.45 : boat ? .995 : .76), n + duration * .68);
    o.frequency.exponentialRampToValueAtTime(hz * (bird ? .93 : boat ? .995 : .72), n + duration);
    pan.pan.setValueAtTime(-.8, n);
    pan.pan.linearRampToValueAtTime(.8, n + duration);
    g.gain.setValueAtTime(0, n);
    g.gain.linearRampToValueAtTime(bird ? .012 : boat ? .021 : .036 * traffic, n + duration * .4);
    g.gain.exponentialRampToValueAtTime(.00001, n + duration);
    o.connect(g).connect(pan).connect(volumeNode);
    o.start(n);
    o.stop(n + duration);
}
const sound = $('#sound'), motionLife = $('#activity');
function audioLevel() {
    if (!volumeNode)
        return;
    volumeNode.gain.setTargetAtTime(audible && !machine.open ? Number($('#volume').value) / 100 : 0, audioCtx.currentTime, .08);
}
sound.onclick = async () => {
    try {
        if (!audioCtx)
            audioStart();
        if (!audible)
            await audioCtx.resume();
        audible = !audible;
        audioLevel();
        lastMix = -1;
        soundEvent = audioCtx.currentTime + 4;
        updateMix();
        sound.setAttribute('aria-pressed', String(audible));
        sound.title = audible ? 'Mute city sounds' : 'Play city sounds';
        sound.setAttribute('aria-label', sound.title);
        $('#volume').hidden = !audible;
        $('#slash').style.display = audible ? 'none' : '';
        if (!audible)
            setTimeout(() => { if (!audible)
                audioCtx.suspend(); }, 550);
    }
    catch {
        sound.title = 'Audio unavailable in this browser';
        sound.setAttribute('aria-label', sound.title);
    }
};
$('#volume').oninput = audioLevel;
function motionState() {
    motionLife.setAttribute('aria-pressed', String(living));
    motionLife.title = living ? 'Pause city activity' : 'Start city activity';
    motionLife.setAttribute('aria-label', motionLife.title);
}
motionLife.onclick = () => { living = !living; motionState(); drawLife(cityTime); };
motionState();
