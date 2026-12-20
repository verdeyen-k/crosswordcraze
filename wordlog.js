// Remembers which words get played, so we can look later for 5-letter words that need a power.
// Saves a count per word in the shared kvgames database at crosswordcraze/words/<WORD>.
// Only the word and its count are saved: no names, nothing typed.
// If saving fails (offline, or the database rule isn't switched on yet), the words wait in this
// browser and get sent next time.
(function () {
  const KEY = 'crosswordcraze-unsent-words';
  const db = window.firebase ? (() => {
    try {
      const app = firebase.apps.length ? firebase.app() : firebase.initializeApp({
        apiKey: 'AIzaSyAsJboNGVuESMhkivllUD0o8MUB5LUCMRQ',
        authDomain: 'kvgames.firebaseapp.com',
        databaseURL: 'https://kvgames-default-rtdb.firebaseio.com',
        projectId: 'kvgames',
        storageBucket: 'kvgames.firebasestorage.app',
        messagingSenderId: '463308384695',
        appId: '1:463308384695:web:5d57623ebd52101ad26032',
      });
      return app.database();
    } catch (e) { return null; }
  })() : null;

  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const keep = waiting => { try { localStorage.setItem(KEY, JSON.stringify(waiting)); } catch (e) { /* no storage: skip */ } };

  function later(word, n) { const w = load(); w[word] = (w[word] || 0) + n; keep(w); }

  // one +1 at a time, because the database rule only allows adding 1
  function send(word, n) {
    if (!db) return later(word, n);
    let p = Promise.resolve();
    for (let i = 0; i < n; i++) {
      p = p.then(() => db.ref('crosswordcraze/words/' + word).set(firebase.database.ServerValue.increment(1)))
        .then(() => { n--; });
    }
    p.catch(() => later(word, n));
  }

  function logWord(word) {
    if (!/^[A-Z]{2,5}$/.test(word)) return;
    send(word, 1);
  }

  // try the words that are still waiting from last time
  const waiting = load();
  if (db && Object.keys(waiting).length) { keep({}); for (const w of Object.keys(waiting)) send(w, waiting[w]); }

  globalThis.CCLog = { logWord };
})();
