// Interpolate on the unit sphere so a route can cross 180° without wrapping.
function flightPath(places, from, to) {
  function vector(id) {
    const [lat, lon] = places[id];
    const a = lat * Math.PI / 180, b = lon * Math.PI / 180;
    return [Math.cos(a) * Math.cos(b), Math.cos(a) * Math.sin(b), Math.sin(a)];
  }
  const a = vector(from), b = vector(to);
  const dot = a.reduce((sum, v, i) => sum + v * b[i], 0);
  const arc = Math.acos(Math.max(-1, Math.min(1, dot)));
  function at(fraction) {
    if (arc < 1e-7) return a;
    const u = Math.sin(arc * (1 - fraction)) / Math.sin(arc);
    const v = Math.sin(arc * fraction) / Math.sin(arc);
    return a.map((x, i) => x * u + b[i] * v);
  }
  return { from, to, arc, at };
}
