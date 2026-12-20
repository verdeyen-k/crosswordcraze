// Builds words.js from the ENABLE word list + words5.txt (the power tags).
// Usage: node tools/build-words.js path/to/enable1.txt
const fs = require('fs');
const path = require('path');
const src = process.argv[2];
if (!src) { console.error('usage: node tools/build-words.js enable1.txt'); process.exit(1); }
const root = path.join(__dirname, '..');
const words = fs.readFileSync(src, 'utf8').split(/\r?\n/)
  .filter(w => /^[a-z]{2,5}$/.test(w)).map(w => w.toUpperCase());
const tags = {};
for (const line of fs.readFileSync(path.join(root, 'words5.txt'), 'utf8').split(/\r?\n/)) {
  if (!line || line.startsWith('#')) continue;
  const [w, t] = line.trim().split(/\s+/);
  if (t && t !== '-') tags[w] = t;
}
const set = new Set(words);
for (const w of Object.keys(tags)) if (!set.has(w)) { words.push(w); set.add(w); } // extra words the kid added
const out = '// Made by tools/build-words.js. Edit words5.txt, then run the tool again.\n' +
  'globalThis.CCWords = ' + JSON.stringify({ list: words.join(' '), tags }) + ';\n';
fs.writeFileSync(path.join(root, 'words.js'), out);
console.log(words.length + ' words, ' + Object.keys(tags).length + ' power words');
