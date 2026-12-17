import { readFileSync as read, writeFileSync as write, mkdirSync, cpSync, rmSync } from 'node:fs';
import { Script } from 'node:vm';
import { createHash } from 'node:crypto';

const standalone = process.argv.includes('--standalone');
const folder = standalone ? 'release' : 'dist';
const source = path => read(path, 'utf8');
const modules = ['geometry', 'scene', 'landmarks', 'live', 'life', 'explorer', 'history', 'atlas', 'weather', 'seasons', 'viewpoints', 'start'];
const tables = ['places', 'cities', 'angles', 'buildings', 'profiles', 'cityContours', 'cityWeather', 'historyViews', 'seasonImages', 'weatherImages', 'earthURL'];

// Both targets use the same scene data. Only the offline build embeds pixels.
function asset(key, value) {
  if (!standalone || typeof value !== 'string' || !value.startsWith('./assets/')) return value;
  const type = value.endsWith('.jpg') ? 'jpeg' : 'webp';
  return 'data:image/' + type + ';base64,' + read(value).toString('base64');
}

const data = tables.map(name => {
  const content = JSON.parse(source('data/' + name + '.json'), asset);
  return 'const ' + name + '=' + JSON.stringify(content).replaceAll('<', '\\u003c') + ';';
});
const code = modules.map(name => '// src/' + name + '.js\n' + source('src/' + name + '.js'));
const js = ['(() => {', ...data, ...code, '})();'].join('\n');
new Script(js);
const css = source('src/viewer.css');
let html = source('src/index.html');
mkdirSync(folder, { recursive: true });
if (standalone) {
  html = html.replace('<link rel="stylesheet" href="./viewer.css">', () => '<style>' + css + '</style>')
    .replace('<script defer src="./viewer.js"></script>', '')
    .replace('</html>', () => '<script>' + js + '</script></html>');
  write('release/Skylines.html', html);
} else {
  for (const [ext, body] of [['js', js], ['css', css]]) {
    const hash = createHash('sha256').update(body).digest('hex').slice(0, 12);
    html = html.replace('viewer.' + ext, 'viewer.' + ext + '?v=' + hash);
    write('dist/viewer.' + ext, body);
  }
  write('dist/index.html', html);
  write('dist/_headers', '/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n');
  rmSync('dist/assets', { force: true, recursive: true });
  cpSync('assets', 'dist/assets', { recursive: true });
}
console.log('Built ' + folder);
