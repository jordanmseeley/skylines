let dayPhoto;
const guide = $('#guide'), catalog = $('#catalog'), lookup = $('#findbuilding'), entries = $('#entries');
let indexOpen = -1, guideTicket = 0;
function closeProfile() {
    guideTicket++;
    indexOpen = -1;
    guide.hidden = true;
    $('footer').inert = false;
    document.body.classList.toggle('reading', false);
    clearMark();
    tip.hidden = true;
    view.style.cursor = '';
}
function readProfile(i) {
    if (!marks[i])
        return;
    const [year, size, architect, title, story, hint, url, when] = camera ? cameraProfile(camera) : profiles[active][i], m = marks[i];
    const textAt = (id, value) => document.getElementById(id).textContent = value;
    indexOpen = i;
    hover = null;
    pin = m;
    chosen = m;
    paintMarks();
    tip.hidden = true;
    document.body.classList.remove('clean');
    document.body.classList.toggle('reading', true);
    const r = ink.canvas.getBoundingClientRect();
    guide.classList.toggle('left', r.left + m.x / 400 * r.width > innerWidth / 2);
    textAt('locationname', cities[active].name + '  ·  ' + cities[active].abbr);
    textAt('buildingname', m.name);
    textAt('addr', m.address);
    $('#uncertain').hidden = !m.approx;
    const locator = $('#locator').getContext('2d');
    locator.drawImage(dayPhoto, 0, 0, 800, 450);
    locator.save();
    locator.scale(2, 2);
    locator.strokeStyle = '#ffcd68';
    locator.lineWidth = 1.6;
    locator.shadowColor = '#102033';
    locator.shadowBlur = 5;
    locator.fillStyle = 'rgba(255,184,69,.35)';
    locator.fill(m.path);
    locator.stroke(m.path);
    locator.restore();
    textAt('year', year);
    textAt('yearlabel', when);
    if (camera) {
        textAt('measure', size);
        textAt('metric', 'Viewpoint');
    }
    else if (profiles[active][i][8]) {
        textAt('measure', size);
        textAt('metric', profiles[active][i][8]);
    }
    else {
        const kind = size.slice(-1), num = parseInt(size);
        textAt('measure', kind === 'i' ? '36 in' : kind === 'y' ? 'Fourth' : num.toLocaleString('en-US') + ' ft');
        textAt('metric', ({ r: 'Roof height', t: 'Tip height', i: 'Lens diameter', y: 'Statehouse' })[kind] || 'Height');
    }
    textAt('designer', camera ? 'From ' + angles[camera].name : (architect === 'City Center complex' ? 'Part of the ' : 'Design by ') + architect);
    textAt('storytitle', title);
    textAt('story', story);
    textAt('hint', hint);
    $('#article').href = url;
    $('#article').textContent = camera ? 'Search Wikipedia ↗' : 'Read on Wikipedia ↗';
    $('#maplink').href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(m.address + ', ' + (active === 'sj' ? 'California' : cities[active].name + ', ' + cities[active].abbr));
    $('#tour').hidden = marks.length < 2;
    textAt('counter', (i + 1) + ' of ' + marks.length);
    guide.hidden = false;
    $('footer').inert = true;
    guide.scrollTop = 0;
}
function browse(delta) { readProfile((indexOpen + delta + marks.length) % marks.length); }
function directory() {
    const q = lookup.value.toLowerCase().trim();
    entries.replaceChildren();
    for (const id of [active, ...sorted.filter(k => k !== active)]) {
        let count = 0;
        if (!id)
            continue;
        buildings[id].concat(viewpoints.keys(id).slice(1).map(k => angles[k].mark)).forEach(([name, address], i) => {
            const k = i < buildings[id].length ? '' : viewpoints.keys(id)[i - buildings[id].length + 1];
            const info = k ? cameraProfile(k) : profiles[id][i];
            const hay = [name, address, cities[id].name, cities[id].state, info[2], info[0], info[3], info[4]].join(' ').toLowerCase();
            if (!hay.includes(q))
                return;
            if (count++ === 0) {
                const h = document.createElement('h3');
                h.textContent = cities[id].name + (id === active ? ' · Current city' : '');
                entries.append(h);
            }
            const b = document.createElement('button'), span = document.createElement('span'), a = document.createElement('small'), yr = document.createElement('b');
            span.textContent = name;
            a.textContent = address;
            span.append(a);
            yr.textContent = info[0];
            b.append(span);
            b.append(yr);
            b.onclick = async () => { worldAtlas.stopTour(); catalog.close(); closeProfile(); const ticket = guideTicket; if (id !== active || k !== camera)
                await selectCity(id, k); if (ticket === guideTicket && active === id && camera === k)
                readProfile(k ? 0 : i); };
            entries.append(b);
        });
    }
    if (!entries.children.length) {
        let p = document.createElement('p');
        p.textContent = 'No matching landmarks. Try a city name.';
        entries.append(p);
    }
    entries.scrollTop = 0;
}
function openCatalog() { lookup.value = ''; directory(); catalog.showModal(); lookup.focus(); }
$('#directory').onclick = $('#allbuild').onclick = openCatalog;
$('#exitlist').onclick = () => catalog.close();
lookup.oninput = directory;
lookup.onkeydown = e => { if (e.key === 'Enter')
    entries.querySelector('button')?.click(); };
$('#prevbuilding').onclick = () => browse(-1);
$('#nextbuilding').onclick = () => browse(1);
$('#exitguide').onclick = closeProfile;
const oldChoose = choose.onclick;
choose.onclick = () => { closeProfile(); oldChoose(); };
const oldHide = $('#hide').onclick;
$('#hide').onclick = () => { closeProfile(); oldHide(); };
view.onpointermove = e => {
    panMove(e);
    if (drag?.moved) {
        if (indexOpen >= 0)
            closeProfile();
        else
            clearMark();
        return;
    }
    if (indexOpen < 0 && e.pointerType !== 'touch' && !drag) {
        hover = { x: e.clientX, y: e.clientY };
        inspect();
    }
};
view.onpointerup = e => {
    if (drag?.moved) {
        next();
        drag = null;
        return;
    }
    const was = indexOpen;
    indexOpen = -1;
    drag = pin = null;
    hover = { x: e.clientX, y: e.clientY };
    inspect();
    if (chosen)
        readProfile(marks.indexOf(chosen));
    else if (was >= 0)
        closeProfile();
    else
        $('#hide').click();
};
document.onkeydown = e => {
    if ($('#flight').open || menu.open || catalog.open || machine.open || $('#lenses').open || !$('#yearpanel').hidden || e.target === $('#wxamount') || e.target === $('#wxspeed') || e.target === $('#wxbearing'))
        return;
    if (e.key === 'Escape' && indexOpen >= 0) {
        closeProfile();
        return;
    }
    if (e.key === '[' || e.key === ']' || (indexOpen >= 0 && ['ArrowLeft', 'ArrowRight'].includes(e.key))) {
        e.preventDefault();
        const dir = e.key === '[' || e.key === 'ArrowLeft' ? -1 : 1;
        if (indexOpen < 0)
            readProfile(dir === 1 ? 0 : marks.length - 1);
        else
            browse(dir);
        return;
    }
    if (e.key.toLowerCase() === 'l')
        reveal.click();
    if (indexOpen < 0)
        keysBefore(e);
};
