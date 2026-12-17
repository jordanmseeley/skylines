import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync as read, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { runInNewContext } from 'node:vm';

const data = name => JSON.parse(read('data/' + name + '.json'));
const cities = data('cities'), angles = data('angles'), places = data('places');
const ids = Object.keys(cities);
const js = read('dist/viewer.js', 'utf8');

test('all city and landmark records resolve', () => {
  const profiles = data('profiles'), buildings = data('buildings');
  const weather = data('cityWeather'), contours = data('cityContours');
  assert.equal(ids.length, 37);
  assert.equal(Object.keys(angles).length, 46);
  for (const id of ids) {
    assert.equal(cities[id].frames.length, 4);
    assert.equal(profiles[id].length, buildings[id].length);
    assert.ok(Object.values(angles).some(a => a.id === id));
    assert.ok(id === 'den' || (weather[id].wet && weather[id].snow && contours[id]));
    new Intl.DateTimeFormat('en', { timeZone: places[id][2] });
  }
  for (const angle of Object.values(angles)) {
    assert.ok(cities[angle.id] && angle.mark[0] && angle.story);
    assert.equal(angle.src.length, 2);
  }
});

test('assets exist, have matching hashes and stay outside the browser bundle', () => {
  assert.ok(!js.includes('data:image/'));
  assert.ok(Buffer.byteLength(js) < 350000);
  const assets = new Set(js.match(/\.\/assets\/[\w./-]+\.(?:jpg|webp)/g));
  assert.equal(assets.size, readdirSync('assets',{recursive:true}).filter(p => /\.(jpg|webp)$/.test(p)).length);
  for (const path of assets) {
    const bytes = read('dist/' + path);
    assert.ok(bytes.length < 1024 * 1024);
    assert.ok(path.includes(createHash('sha256').update(bytes).digest('hex').slice(0,12)));
  }
  for(const city of Object.values(cities)) {
    assert.ok(city.frames.reduce((total,p) => total + statSync(p).size, 0) < 4 * 1024 * 1024);
  }
});

test('great-circle routes terminate at the chosen city', () => {
  const route = runInNewContext(read('src/geometry.js','utf8') + '\nflightPath');
  for (const from of ids) for (const to of ids) {
    const path = route(places, from, to);
    for (const t of [0,.25,.5,.75,1]) assert.ok(Math.abs(Math.hypot(...path.at(t))-1) < 1e-7);
    const [lat,lon] = places[to].map(v => Number(v)*Math.PI/180);
    const [x,y,z] = path.at(1);
    assert.ok(Math.hypot(x-Math.cos(lat)*Math.cos(lon), y-Math.cos(lat)*Math.sin(lon), z-Math.sin(lat)) < 1e-6);
  }
});

test('entry links reject unknown cities and mismatched cameras', () => {
  for (const [search,id,key] of [['','den',''],['?city=tyo&view=tyo1','tyo','tyo1'],['?city=par&view=den4','par',''],['?city=constructor','den','']]) {
    let args;
    const noop = () => {};
    runInNewContext(read('src/start.js','utf8'), { location:{search}, cities, angles, URLSearchParams,
      run:noop, draw:noop, t:0, ambient:noop, requestAnimationFrame:noop, selectCity:(...values)=>args=values });
    assert.deepEqual(args,[id,key]);
  }
});
