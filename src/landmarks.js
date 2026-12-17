let hover = null, pin = null, all = false, marks = [], chosen = null;
const ink = sheet(), tip = $('#tip'), reveal = $('#reveal');
ink.canvas.className = 'near';
ink.canvas.style.zIndex = 5;
function mountMarks() {
    hover = pin = chosen = null;
    tip.hidden = true;
    scene.append(ink.canvas);
    marks = (camera ? [angles[camera].mark] : buildings[active]).map(([name, address, points, approx]) => {
        const path = new Path2D('M' + points + 'Z'), nums = points.split(' ').map(Number), xs = nums.filter((_, i) => !(i % 2)), ys = nums.filter((_, i) => i % 2);
        return { name, address, path, approx, x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
    });
    reveal.title = 'Show mapped landmarks (' + marks.length + ') · L';
    reveal.setAttribute('aria-label', reveal.title);
    paintMarks();
}
function paintMarks() {
    ink.clearRect(0, 0, W, H);
    ink.save();
    ink.scale(W / 400, H / 225);
    ink.lineJoin = 'round';
    for (const mark of marks) {
        const selected = chosen === mark;
        if (!selected && !all)
            continue;
        ink.fillStyle = selected ? 'rgba(255,199,100,.28)' : 'rgba(255,218,158,.13)';
        ink.strokeStyle = selected ? '#ffdf99' : '#fff9e9';
        ink.lineWidth = selected ? .72 : .42;
        ink.shadowBlur = 6;
        ink.shadowColor = '#341800';
        ink.fill(mark.path);
        ink.stroke(mark.path);
    }
    ink.restore();
}
function inspect() {
    if (indexOpen >= 0)
        return;
    if (!marks.length)
        return;
    if (!hover && !pin && !chosen)
        return;
    const r = ink.canvas.getBoundingClientRect();
    if (!r.width)
        return;
    let mark = pin;
    if (!mark && hover && !drag && !menu.open) {
        const x = (hover.x - r.left) * 400 / r.width, y = (hover.y - r.top) * 225 / r.height;
        mark = marks.find(b => ink.isPointInPath(b.path, x, y)) || null;
    }
    if (chosen !== mark) {
        chosen = mark;
        paintMarks();
        view.style.cursor = mark ? 'pointer' : '';
        tip.hidden = !mark;
        if (mark) {
            $('#landmark').textContent = mark.name;
            $('#street').textContent = mark.address;
            $('#estimate').hidden = !mark.approx;
        }
    }
    if (!mark)
        return;
    const x = pin ? r.left + r.width * mark.x / 400 : hover.x, y = pin ? r.top + r.height * mark.y / 225 : hover.y;
    const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.max(10, Math.min(innerWidth - w - 10, x + w + 24 < innerWidth ? x + 18 : x - w - 18)) + 'px';
    tip.style.top = Math.max(10, Math.min(innerHeight - h - 10, y - h - 15 > 10 ? y - h - 15 : y + 18)) + 'px';
}
function clearMark() { pin = hover = null; inspect(); }
reveal.onclick = () => { all = !all; reveal.setAttribute('aria-pressed', String(all)); paintMarks(); };
view.removeAttribute('title');
view.onpointerleave = () => { hover = null; inspect(); };
const panMove = view.onpointermove;
view.onpointermove = e => {
    panMove(e);
    if (drag?.moved) {
        clearMark();
        return;
    }
    if (e.pointerType !== 'touch' && !drag) {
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
    const was = pin;
    drag = pin = null;
    hover = { x: e.clientX, y: e.clientY };
    inspect();
    if (chosen && chosen !== was)
        pin = chosen;
    else if (!was && !chosen)
        $('#hide').click();
    if (e.pointerType === 'touch')
        hover = null;
    inspect();
};
const keysBefore = document.onkeydown;
document.onkeydown = e => {
    if (!menu.open) {
        if (e.key === 'Escape')
            clearMark();
        if (e.key.toLowerCase() === 'l')
            reveal.click();
        if (e.key === '[' || e.key === ']') {
            pin = marks[(marks.indexOf(pin) + (e.key === ']' ? 1 : -1) + marks.length) % marks.length];
            inspect();
        }
    }
    keysBefore(e);
};
// Latitude, longitude and civil time zone of each downtown.
