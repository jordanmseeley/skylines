let active, camera = '';
const $ = s => document.querySelector(s), slider = $('.rail input'), play = $('#play'), svg = d => '<svg viewBox="0 0 24 24"><path d="' + d + '"/></svg>';
const sun = 'M2 18H22M5 21H19M7 15a5 5 0 0 1 10 0M2 15H4M20 15H22M5 8l2 2M19 8l-2 2';
const presets = [[390, 'Sunrise', sun + 'M12 7V1M9 4l3-3 3 3'], [720, 'Noon', 'M7 12a5 5 0 1 0 10 0a5 5 0 1 0-10 0M12 1V4M12 20V23M1 12H4M20 12H23M4 4l2 2M18 18l2 2M4 20l2-2M18 6l2-2'], [1050, 'Golden hour', sun + 'M12 5V2'], [1110, 'Sunset', sun + 'M12 1V7M9 4l3 3 3-3'], [1320, 'Night', 'M21 15A10 10 0 0 1 9 3a10 10 0 1 0 12 12Z']];
let current = 3, t = 1110, playing = false, last = 0;
for (let [minute, name, path] of presets) {
    let b = document.createElement('button');
    b.innerHTML = svg(path) + name;
    b.onclick = () => { run(false); draw(seasons.preset(minute)); };
    $('nav').append(b);
}
const keys = [[0, 0, .85], [265, 0, .94], [315, .12, .94], [360, .55, .83], [390, 1, 1], [460, 1.42, 1], [600, 1.9, 1], [720, 2, 1.06], [930, 2, .99], [1050, 2.4, 1], [1110, 3, 1], [1145, 3.52, .9], [1200, 4, 1], [1440, 4, .85]];
function draw(m, clock = m) {
    if (!live && active)
        m = seasons.map(m);
    t = clock;
    let i = keys.findIndex(k => k[0] > m), [a, x, l] = keys[i - 1], [b, y, h] = keys[i], p = (m - a) / (b - a), v = x + (y - x) * p;
    current = v;
    if (groups.length)
        blend(v);
    seasons.light();
    $('main').style.filter = 'brightness(' + (l + (h - l) * p) + ')';
    const sceneMinute = m;
    m = clock;
    let hr = Math.floor(m / 60), str = (hr % 12 || 12) + ':' + String(Math.floor(m % 60)).padStart(2, '0'), amp = hr < 12 ? 'AM' : 'PM';
    $('time').innerHTML = str + ' <span>' + amp + '</span>';
    slider.value = Math.floor(m);
    slider.setAttribute('aria-valuetext', str + ' ' + amp);
    m = sceneMinute;
    let label = [[300, 'Night'], [375, 'Dawn'], [411, 'Sunrise'], [690, 'Morning'], [751, 'Noon'], [1020, 'Afternoon'], [1095, 'Golden hour'], [1126, 'Sunset'], [1185, 'Blue hour'], [1440, 'Night']].find(k => m < k[0])[1];
    $('#phase').textContent = label;
    document.querySelectorAll('nav button').forEach(b => b.classList.toggle('active', b.textContent === label));
}
function tick(now) { if (!playing)
    return; draw((t + Math.min(100, now - last) * .03) % 1440); last = now; frame = requestAnimationFrame(tick); }
let frame;
function run(on) { cancelAnimationFrame(frame); playing = on; play.innerHTML = svg(on ? 'M5 4H10V20H5ZM14 4H19V20H14Z' : 'M6 3L21 12L6 21Z'); play.title = on ? 'Pause' : 'Play time-lapse'; play.setAttribute('aria-label', play.title); if (on) {
    last = performance.now();
    frame = requestAnimationFrame(tick);
} }
play.onclick = () => run(!playing);
slider.oninput = () => { run(false); draw(+slider.value); };
$('#hide').onclick = () => document.body.classList.toggle('clean');
$('#full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
if (!document.fullscreenEnabled)
    $('#full').style.display = 'none';
document.onkeydown = e => { if (menu.open || $('#lenses').open)
    return; if (e.key === 'Escape')
    document.body.classList.remove('clean'); if (!live && e.target !== $('#volume') && e.code === 'Space' && e.target.tagName !== 'BUTTON') {
    e.preventDefault();
    run(!playing);
} };
const W = 1672, H = 941, scene = $('#scene'), motion = $('#motion'), rand = Math.random, clamp = x => Math.max(0, Math.min(1, x));
const outline = new Path2D('M0 587H30V526L89 523V509H171V474H175V464H246V473H272V602H287V586H299V576H315V350Q318 313 348 307L398 296H411V329Q448 331 452 365V480H525V526H547V502H661V574H681V541H736V536H752V541H766V486H785V481H807V472H810V481H834V485H856V502H867V507H899V563H933V474H939V376H943V357L990 354L1035 357V376H1041V536H1066V573H1096V551H1115V460H1120L1126 445L1154 443L1216 453V458H1246V536H1273V575H1314V561H1343V549H1391V559H1416V628H1479V682H1490V562H1503V543H1532V535H1601V558H1619V689H1656V717H1672V941H0Z');
function sheet(parent) { const c = document.createElement('canvas'); c.width = W; c.height = H; if (parent)
    parent.append(c); return c.getContext('2d', { willReadFrequently: !parent }); }
const mask = sheet();
mask.fill(outline);
const alpha = mask.getImageData(0, 0, W, H).data;
// Extend the distant landscape a few pixels beneath each roof and wall.
const seams = [];
for (let y = 295; y < 721; y++)
    for (let x = 0; x < W; x++) {
        const n = y * W + x;
        if (!alpha[n * 4 + 3])
            continue;
        for (let d = 1; d <= 12; d++) {
            let q = [-d, d, -W * d].find(s => x + s % W >= 0 && x + s % W < W && !alpha[(n + s) * 4 + 3]);
            if (q) {
                seams.push([4 * n, 4 * (n + q)]);
                break;
            }
        }
    }
const groups = [], lights = sheet(), windows = [];
function build(img, j) {
    const g = document.createElement('div');
    scene.append(g);
    groups.push(g);
    const back = sheet(g), front = sheet(g);
    front.canvas.className = 'near';
    front.clip(outline);
    front.drawImage(img, 0, 0);
    back.drawImage(img, 0, 0);
    let pixels = back.getImageData(0, 0, W, H), a = pixels.data;
    if (!j)
        detect(a);
    for (const [p, q] of seams) {
        a[p] = a[q];
        a[p + 1] = a[q + 1];
        a[p + 2] = a[q + 2];
    }
    back.putImageData(pixels, 0, 0);
}
function detect(a) {
    const hot = new Uint8Array(W * H);
    for (let n = 140 * W; n < 784 * W; n++) {
        const p = n * 4;
        hot[n] = (camera || active !== 'den' || alpha[p + 3]) && a[p] > 158 && a[p + 1] > 103 && a[p + 2] > 36 ? 1 : 0;
    }
    for (let n = 140 * W; n < 784 * W; n++) {
        if (!hot[n])
            continue;
        let todo = [n], left = W, right = 0, top = H, bottom = 0;
        hot[n] = 0;
        for (const k of todo) {
            let x = k % W, y = Math.floor(k / W);
            left = Math.min(left, x);
            right = Math.max(right, x);
            top = Math.min(top, y);
            bottom = Math.max(bottom, y);
            for (const u of [k - 1, k + 1, k - W, k + W])
                if (hot[u]) {
                    hot[u] = 0;
                    todo.push(u);
                }
        }
        if (todo.length < 5 || right - left > 24 || bottom - top > 8 || bottom === top || right === left || rand() > (active === 'den' && !camera ? .62 : .85))
            continue;
        const off = rand() < .33;
        windows.push({ x: left - 1, y: top - 1, w: right - left + 3, h: bottom - top + 3, off, fade: +off, next: rand() * 45 });
    }
}
let night = 0;
function blend(v) {
    let low = Math.floor(v) % 4, high = (low + 1) % 4;
    night = clamp(Math.max(1 - v, v - 3));
    groups.forEach((el, j) => { el.style.opacity = j === low ? 1 : j === high ? v % 1 : 0; el.style.zIndex = j === high ? 2 : j === low ? 1 : 0; });
    lights.canvas.style.opacity = night;
}
let elapsed = 0, prev = 0, painted = -1;
function illuminate(dt) {
    if (!night)
        return;
    elapsed += dt;
    if (elapsed - painted < .05)
        return;
    const step = elapsed - painted;
    painted = elapsed;
    lights.clearRect(0, 0, W, H);
    lights.fillStyle = '#0b1220';
    for (let w of windows) {
        if (elapsed > w.next) {
            w.off = !w.off;
            w.next = elapsed + (w.off ? 6 : 14) + rand() * (w.off ? 26 : 54);
        }
        w.fade += Math.sign(+w.off - w.fade) * Math.min(step * 3, Math.abs(+w.off - w.fade));
        if (w.fade) {
            lights.globalAlpha = .95 * w.fade;
            lights.fillRect(w.x, w.y, w.w, w.h);
        }
    }
}
let drift = !matchMedia('(prefers-reduced-motion: reduce)').matches, from = [0, 0, 0], to = [-.76, .5, .6], position = [0, 0, 0], progress = 0, duration = 12, drag = null;
function next() {
    from = position.slice();
    progress = 0;
    duration = 11 + rand() * 10;
    do {
        to = [rand() * 2 - 1, rand() * 2 - 1, rand()];
    } while (Math.hypot(to[0] - from[0], to[1] - from[1]) < .72);
}
function move() {
    const [x, y, z] = position;
    const dy = active === 'den' && !camera ? y * 2.55 : y * .42;
    scene.style.setProperty('--pan', 'translate3d(' + x * .54 + '%,' + y * .1 + '%,0)');
    scene.style.transform = 'translate3d(' + x * 2.8 + '%,' + dy + '%,0) scale(' + (1.072 + z * .018) + ')';
    scene.style.setProperty('--depth', 'translate3d(' + x * .54 + '%,' + y * .5 + '%,0)');
}
function fit() {
    const scale = Math.max(innerWidth / W, innerHeight / H);
    scene.style.width = W * scale + 'px';
    scene.style.height = H * scale + 'px';
    let left = (innerWidth - W * scale) * (innerWidth < innerHeight ? .45 : .5);
    if (camera && W * scale > innerWidth) {
        const xs = angles[camera].mark[2].split(' ').map(Number).filter((_, i) => i % 2 === 0);
        const focus = (Math.min(...xs) + Math.max(...xs)) / 800;
        left = Math.min(0, Math.max(innerWidth - W * scale, innerWidth / 2 - W * scale * focus));
    }
    scene.style.left = left + 'px';
    scene.style.top = (innerHeight - H * scale) * (active === 'den' && !camera ? .5 : .025) + 'px';
}
function ambient(now) {
    if (machine.open || $('#flight').open || menu.open || $('#lenses').open) {
        prev = now;
        requestAnimationFrame(ambient);
        return;
    }
    let dt = Math.min(.1, (now - prev) / 1000);
    prev = now;
    if (drift && !drag) {
        progress = Math.min(1, progress + dt / duration);
        let f = (1 - Math.cos(Math.PI * progress)) / 2;
        position = from.map((v, i) => v + (to[i] - v) * f);
        move();
        if (progress === 1)
            next();
    }
    illuminate(dt);
    breathe(now, dt);
    precip(now);
    inspect();
    requestAnimationFrame(ambient);
}
function toggle(on) {
    drift = on;
    motion.setAttribute('aria-pressed', on);
    motion.title = on ? 'Pause camera drift' : 'Start camera drift';
    motion.setAttribute('aria-label', motion.title);
}
motion.onclick = () => toggle(!drift);
const view = $('main');
view.onpointerdown = e => { if (e.button !== 0)
    return; view.setPointerCapture(e.pointerId); drag = [e.clientX, e.clientY, ...position]; };
view.onpointermove = e => {
    if (!drag)
        return;
    const dx = e.clientX - drag[0], dy = e.clientY - drag[1];
    if (!drag.moved && Math.hypot(dx, dy) < 4)
        return;
    drag.moved = true;
    toggle(false);
    const limit = v => Math.max(-1, Math.min(1, v));
    position = [limit(drag[2] + dx / (scene.offsetWidth * .028)), limit(drag[3] + dy / (scene.offsetHeight * .0255)), drag[4]];
    move();
};
view.onpointerup = () => { if (drag?.moved)
    next();
else
    $('#hide').click(); drag = null; };
view.onpointercancel = () => { drag = null; next(); };
fit();
addEventListener('resize', fit);
toggle(drift);
move();
const menu = $('#picker'), query = $('#query'), results = $('#results'), choose = $('#choose');
let serial = 0;
const sorted = Object.keys(cities).sort((a, b) => cities[a].name.localeCompare(cities[b].name));
function list() {
    results.replaceChildren();
    const term = query.value.trim().toLowerCase();
    for (const id of sorted) {
        const c = cities[id];
        if (![c.name, c.state, c.abbr, id, id === 'lis' ? 'Lisbon' : id === 'prg' ? 'Czech Republic' : id === 'edi' ? 'Scotland' : id === 'lon' ? 'England' : id === 'dxb' ? 'UAE' : places[id][2].startsWith('America/') && id !== 'van' ? 'United States USA' : ''].some(s => s.toLowerCase().includes(term)))
            continue;
        const b = document.createElement('button');
        b.setAttribute('aria-current', String(id === active));
        b.innerHTML = '<img loading="lazy" alt="" src="' + c.thumb + '"><span>' + c.name + '<small>' + c.state + '</small></span>';
        b.cityId = id;
        b.innerHTML += '<span class=clock></span>';
        b.onmouseenter = b.onfocus = () => worldAtlas.preview(id);
        b.onmouseleave = b.onblur = () => worldAtlas.preview(null);
        b.onclick = () => worldAtlas.visit(id);
        results.append(b);
    }
    if (!results.children.length)
        results.innerHTML = '<p>No matching cities. Try a city or country.</p>';
    results.scrollTop = 0;
}
choose.onclick = () => { clearMark(); query.value = ''; list(); menu.showModal(); query.focus(); };
$('#close').onclick = () => menu.close();
query.oninput = list;
query.onkeydown = e => { if (e.key === 'Enter')
    results.querySelector('button')?.click(); if (e.key === 'ArrowDown') {
    e.preventDefault();
    results.querySelector('button')?.focus();
} };
menu.onclick = e => { if (e.target === menu) {
    const b = menu.getBoundingClientRect();
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
        menu.close();
} };
function makeView(img, j) {
    const g = document.createElement('div');
    scene.append(g);
    groups.push(g);
    const ctx = sheet(g);
    ctx.canvas.className = 'near';
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, W, H);
    if (!j)
        detect(ctx.getImageData(0, 0, W, H).data);
    const sky = sheet(g);
    sky.canvas.height = Math.ceil(H * .11);
    sky.canvas.style.height = (sky.canvas.height / H * 100) + '%';
    sky.drawImage(ctx.canvas, 0, 0);
    const gradient = sky.createLinearGradient(0, 0, 0, H * .11);
    gradient.addColorStop(0, 'black');
    gradient.addColorStop(1, 'transparent');
    sky.globalCompositeOperation = 'destination-in';
    sky.fillStyle = gradient;
    sky.fillRect(0, 0, W, H);
}
async function selectCity(id, key = viewpoints.saved[id] || '') {
    const request = ++serial, c = cities[id];
    const same = active === id, busy = viewpoints.busy;
    if (same && key === camera) {
        busy.hidden = true;
        return;
    }
    busy.textContent = 'Loading ' + (key ? angles[key].name : c.name) + '…';
    busy.hidden = false;
    $('#recover').hidden = true;
    try {
        const photos = key ? await cameraFrames(angles[key]) : await Promise.all(c.frames.map(async (src) => { const img = new Image(); img.src = src; await img.decode(); return img; }));
        if (request !== serial)
            return;
        if (indexOpen >= 0)
            closeProfile();
        active = id;
        camera = key;
        viewpoints.label();
        launch.hidden = id !== "den" || !!key;
        scene.classList.toggle("high", launch.hidden);
        fit();
        move();
        groups.length = 0;
        windows.length = 0;
        scene.querySelectorAll("canvas").forEach(el => { if (el !== lights.canvas && el !== ink.canvas)
            el.width = 0; });
        scene.replaceChildren();
        elapsed = 0;
        painted = -1;
        lights.clearRect(0, 0, W, H);
        photos.forEach(id === 'den' && !key ? build : makeView);
        if ((id !== 'den' || key) && windows.length > 1400) {
            for (let i = 0; i < 1400; i++) {
                const j = i + Math.floor(rand() * (windows.length - i));
                [windows[i], windows[j]] = [windows[j], windows[i]];
            }
            windows.length = 1400;
        }
        scene.append(lights.canvas);
        lights.canvas.className = 'near';
        lights.canvas.style.zIndex = 3;
        blend(current);
        illuminate(0);
        scene.hidden = false;
        mountMarks();
        seasons.reset(photos);
        studio.reset(photos, same);
        if (live)
            syncNow(true);
        else {
            wx = studio.preview;
            atmosphere();
            draw(t);
        }
        dayPhoto = photos[2];
        setupLife(photos);
        $('strong').textContent = c.name;
        $('#state').textContent = c.state;
        view.setAttribute('aria-label', c.name + ' ' + (key ? angles[key].name : 'skyline'));
        document.title = c.name + ' • Skylines';
        choose.setAttribute('aria-label', c.name + ', ' + c.state + '. Change city');
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
            scene.animate([{ opacity: .5 }, { opacity: 1 }], { duration: 330 });
    }
    catch (e) {
        if (request === serial) {
            console.error(e);
            const retry = $('#recover');
            retry.hidden = false;
            retry.textContent = 'Retry ' + (key ? angles[key].name : c.name);
            retry.onclick = () => selectCity(id, key);
        }
    }
    finally {
        if (request === serial) {
            busy.hidden = true;
            viewpoints.schedule();
        }
    }
}
