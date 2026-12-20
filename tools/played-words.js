// Shows the words people have played, from the shared database.
// Usage: node tools/played-words.js
// The first list is the "gaps": 5-letter words that were played but don't have a power yet.
const fs = require('fs');
const path = require('path');
const URL = 'https://kvgames-default-rtdb.firebaseio.com/crosswordcraze/words.json';
const tags = {};
for (const line of fs.readFileSync(path.join(__dirname, '..', 'words5.txt'), 'utf8').split(/\r?\n/)) {
  if (!line || line.startsWith('#')) continue;
  const [w, t] = line.trim().split(/\s+/); tags[w] = t;
}
fetch(URL).then(r => r.json()).then(data => {
  if (!data || data.error) { console.log(data && data.error ? 'Database said: ' + data.error : 'No words played yet.'); return; }
  const all = Object.entries(data).sort((a, b) => b[1] - a[1]);
  const gaps = all.filter(([w]) => w.length === 5 && (!tags[w] || tags[w] === '-'));
  console.log('5-LETTER WORDS WITH NO POWER YET (' + gaps.length + '):');
  for (const [w, n] of gaps) console.log('  ' + w + '  played ' + n + 'x');
  const byPower = {};
  for (const [w, n] of all) if (w.length === 5 && tags[w] && tags[w] !== '-') byPower[tags[w]] = (byPower[tags[w]] || 0) + n;
  console.log('\nPOWERS PLAYED:');
  for (const [p, n] of Object.entries(byPower).sort((a, b) => b[1] - a[1])) console.log('  ' + p + '  ' + n + 'x');
  const total = all.reduce((t, [, n]) => t + n, 0);
  console.log('\n' + all.length + ' different words, ' + total + ' words played in all.');
  console.log('Most played: ' + all.slice(0, 15).map(([w, n]) => w + ' ' + n).join(', '));
}).catch(e => console.log('Could not reach the database: ' + e.message));
