// node town/export.mjs /path/to/Robot-Town.html
// Package the same game for a desktop browser without a server or a build dependency.
import { readFileSync, writeFileSync } from 'node:fs';
import { posix } from 'node:path';

const output = process.argv[2];
if (!output) throw Error('Specify a new HTML file for Robot Town.');
const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const imports = {};
function bundle(file) {
    const name = 'local/' + file;
    if (name in imports) return name;
    imports[name] = '';
    // Data URLs have no relative base. Resolve the project's static module imports
    // once, then use an import map so shared dependencies load only once.
    const source = read(file).replace(
        /(\bfrom\s+)(['"])(\.\.?\/[^'"]+\.js)\2/g,
        (_, from, quote, path) => from + quote + bundle(posix.join(posix.dirname(file), path)) + quote
    );
    imports[name] = 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
    return name;
}
const entry = bundle('town/play.js');
const license = read('vendor/three-0.187.0/LICENSE');
const nav = `document.addEventListener('DOMContentLoaded',()=>{
    for(const link of document.querySelectorAll('.collection-bar a[href="index.html"]')) {
        link.textContent='Robot Town';
        link.href='#town';
        link.onclick=event=>{event.preventDefault();document.getElementById('home').click();};
    }
});`;
const page = read('robot-town.html')
    .replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, path) => '<style>' + read(path) + '</style>')
    .replace('<script src="ui.js"></script>', () => '<script>' + read('ui.js') + '\n' + nav + '</script>')
    .replace(
        '<script type="module" src="town/play.js"></script>',
        () =>
            '<!-- ' +
            license +
            ' -->\n<script type="importmap">' +
            JSON.stringify({ imports }) +
            '</script>\n' +
            '<script type="module">import "' +
            entry +
            '";</script>'
    );
writeFileSync(output, page, { flag: 'wx' });
console.log('Packaged ' + Object.keys(imports).length + ' modules in ' + output);
