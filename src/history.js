const eras = [
    [1850, 'Before Denver', 'Arapaho and Cheyenne people used the South Platte and Cherry Creek confluence as a seasonal gathering place. Cottonwoods trace the water across the plains.', 'https://visitdenver.com/about-denver/diverse-denver/native-american-experiences/'],
    [1860, 'Two towns become one', 'The gold rush brought settlers to both banks of Cherry Creek. In April 1860, Auraria and Denver City merged. A celebration on the new Larimer Street bridge marked the occasion.', 'https://history.denverlibrary.org/sites/history/files/Colorado%20Chronology%202020_1.pdf#page=187'],
    [1900, 'The railroad city', 'Two railroads reached Denver in 1870. By the turn of the century, warehouses, commercial blocks and factory chimneys filled the valley where the early settlements had stood.', 'https://history.denverlibrary.org/sites/history/files/Colorado%20Chronology%202019%202.pdf#page=365'],
    [1930, 'Time above the rooftops', 'The Daniels & Fisher department store opened its clock tower in 1911. Its design borrowed from the campanile in Venice. Look for the pointed green roof above the brick blocks.', 'https://history.denverlibrary.org/building/daniels-and-fishers-clock-tower'],
    [1975, 'Downtown makes room', 'The Skyline urban renewal project cleared older downtown blocks for redevelopment. Compare the gaps between the new office towers with the closely packed streets of 1930.', 'https://digital.denverlibrary.org/nodes/view/1331666'],
    [1985, 'The boom goes vertical', 'Three towers over 650 feet appeared between 1982 and 1984. Look for the curved Cash Register Building on the left. The tallest, Republic Plaza, is emphasized here and omitted in the original modern illustration.', 'https://en.wikipedia.org/wiki/List_of_tallest_buildings_in_Denver'],
    [2026, 'A denser downtown', 'The original Skylines illustration shows residential blocks filling the foreground. Compare the layers of glass and brick with the open lots of 1985. Individual towers and their locations are approximate.', 'https://www.skyscrapercenter.com/building/1144-fifteenth/16984'],
    [2050, 'What if Denver grew upward?', 'Imagine a denser core with slender towers, roof gardens and solar panels. These buildings are fictional. The scene explores one possible skyline and does not depict approved projects.', null]
];
const machine = $('#machine'), launch = $('#timeLaunch'), hour = $('#hour'), dates = $('#dates'), split = $('#split'), compare = $('#compare'), journey = $('#journey'), past = $('#past'), present = $('#present');
let era = 0, eraRequest = 0, compareRequest = 0, eraFrames = null, todayFrames = null, tourTimer = 0, autoTour = false, previousPlaying = false;
const dateButtons = eras.map(([year], i) => {
    const b = document.createElement('button');
    b.textContent = year;
    b.onclick = () => { stopTour(); gotoYear(i); };
    dates.append(b);
    return b;
});
async function readEra(i) {
    const frames = i === 6 ? cities.den.frames : historyViews[eras[i][0]];
    return Promise.all(frames.map(async (src) => { const img = new Image(); img.src = src; await img.decode(); return img; }));
}
function paintEra(canvas, frames, min) {
    if (!frames)
        return;
    const ctx = canvas.getContext('2d'), j = keys.findIndex(k => k[0] > min), [a, x, l] = keys[j - 1], [b, y, h] = keys[j], p = (min - a) / (b - a), v = x + (y - x) * p;
    const first = Math.floor(v) % 4;
    ctx.globalAlpha = 1;
    ctx.drawImage(frames[first], 0, 0, W, H);
    if (v % 1) {
        ctx.globalAlpha = v % 1;
        ctx.drawImage(frames[(first + 1) % 4], 0, 0, W, H);
        ctx.globalAlpha = 1;
    }
    canvas.style.filter = 'brightness(' + (l + (h - l) * p) + ')';
}
function adjustLight() {
    const minute = +hour.value;
    $('#hourtext').textContent = stamp(minute);
    hour.setAttribute('aria-valuetext', stamp(minute));
    paintEra(past, eraFrames, minute);
    if (!present.hidden)
        paintEra(present, todayFrames, minute);
}
function wipePosition() {
    const pct = split.value + '%';
    present.style.clipPath = 'inset(0 0 0 ' + pct + ')';
    $('#wipe').style.setProperty('--edge', pct);
}
function stopTour() {
    clearTimeout(tourTimer);
    autoTour = false;
    journey.textContent = '▶';
    journey.setAttribute('aria-label', 'Play history');
}
function hideWipe() {
    ++compareRequest;
    present.hidden = true;
    $('#wipe').hidden = true;
    compare.setAttribute('aria-pressed', 'false');
}
async function compareNow() {
    stopTour();
    if (!present.hidden) {
        hideWipe();
        return;
    }
    if (era === 6)
        return;
    const n = ++compareRequest;
    try {
        const frames = todayFrames || await readEra(6);
        if (n !== compareRequest || !machine.open)
            return;
        todayFrames = frames;
        present.hidden = false;
        $('#wipe').hidden = false;
        compare.setAttribute('aria-pressed', 'true');
        wipePosition();
        adjustLight();
    }
    catch {
        hideWipe();
        $('#loading').textContent = 'Comparison unavailable';
        $('#loading').hidden = false;
    }
}
async function gotoYear(i) {
    clearTimeout(tourTimer);
    const n = ++eraRequest;
    $('#loading').textContent = 'Loading ' + eras[i][0] + '…';
    $('#loading').hidden = false;
    try {
        const frames = i === 6 && todayFrames ? todayFrames : await readEra(i);
        if (n !== eraRequest || !machine.open)
            return;
        era = i;
        eraFrames = frames;
        if (i === 6) {
            todayFrames = frames;
            hideWipe();
        }
        compare.disabled = i === 6;
        const [year, name, body, url] = eras[i];
        $('#thenlabel').textContent = year;
        $('#eraKind').textContent = year + '  ·  ' + (i === 7 ? 'Imagined future' : i === 6 ? 'Present illustration' : 'AI reconstruction');
        $('#eraName').textContent = name;
        $('#eraStory').textContent = body;
        $('#eraSource').hidden = !url;
        if (url)
            $('#eraSource').href = url;
        dateButtons.forEach((b, j) => b.setAttribute('aria-pressed', String(j === i)));
        adjustLight();
        $('#loading').hidden = true;
        if (!reduced && past.animate)
            past.animate([{ opacity: .5 }, { opacity: 1 }], { duration: 390 });
        if (autoTour) {
            if (era === 7)
                stopTour();
            else
                tourTimer = setTimeout(() => gotoYear(i + 1), 8200);
        }
    }
    catch (e) {
        if (n === eraRequest) {
            stopTour();
            $('#loading').textContent = 'Could not load this year. Select another.';
        }
    }
}
journey.onclick = () => {
    if (autoTour) {
        stopTour();
        return;
    }
    hideWipe();
    autoTour = true;
    journey.textContent = 'Ⅱ';
    journey.setAttribute('aria-label', 'Pause history');
    if (era === 7)
        gotoYear(0);
    else
        tourTimer = setTimeout(() => gotoYear(era + 1), 2800);
};
launch.onclick = () => {
    if (active !== 'den' || camera || machine.open)
        return;
    closeProfile();
    previousPlaying = playing;
    run(false);
    machine.showModal();
    audioLevel();
    gotoYear(0);
};
machine.onclose = () => {
    ++eraRequest;
    stopTour();
    hideWipe();
    eraFrames = todayFrames = null;
    audioLevel();
    syncNow(true);
    if (previousPlaying && !live)
        run(true);
};
$('#exitmachine').onclick = () => machine.close();
compare.onclick = compareNow;
split.oninput = wipePosition;
hour.oninput = adjustLight;
for (const b of document.querySelectorAll('#hourbuttons button'))
    b.onclick = () => { hour.value = b.dataset.minute; adjustLight(); };
machine.onkeydown = e => {
    if (e.target === hour || e.target === split)
        return;
    if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        stopTour();
        gotoYear(Math.min(7, Math.max(0, era + (e.key === 'ArrowLeft' ? -1 : 1))));
    }
};
