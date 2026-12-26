
(function (root) {
  'use strict';
  const WHO = ['aggie', 'barnaby', 'cosima', 'dottie', 'gideon', 'mortimer'];
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  // ------------------------------------------------------------------ chance, the same for the same words
  function rng(key) {
    let h = typeof key === 'number' ? key : 2166136261;   // (a number is a seed as it is)
    for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); }
    let a = h >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ------------------------------------------------------------------ reading a bubble
  // Latin (with German's letters) and Cyrillic, so that the game's three languages are read alike.
  const VOW = {
    a: 'a', 'à': 'a', 'á': 'a', 'â': 'a', 'ä': 'e', e: 'e', 'é': 'e', 'è': 'e', 'ê': 'e', 'ë': 'e',
    i: 'i', 'í': 'i', 'î': 'i', 'ï': 'i', y: 'i', 'ü': 'i', o: 'o', 'ó': 'o', 'ô': 'o', 'ö': 'e',
    u: 'u', 'ú': 'u', 'û': 'u', 'ù': 'u',
    'а': 'a', 'я': 'a', 'е': 'e', 'э': 'e', 'ъ': 'e', 'и': 'i', 'ы': 'i', 'о': 'o', 'ё': 'o', 'у': 'u', 'ю': 'u',
  };
  const PAIRS = { ee: 'i', ea: 'i', ie: 'i', oo: 'u', ou: 'u', ew: 'u', ue: 'u', ai: 'e', ay: 'e', ei: 'e', ey: 'e', oa: 'o', ow: 'o', au: 'o', aw: 'o', oi: 'o', oy: 'o' };
  const LAB = 'bpmwfvбпмвф', ALV = 'dtnlszrдтнлсзрцчшжщ', NAS = 'mnмн', SOFT = 'lrwjvzлрвйзж';
  const HUSH = 'ptkcqпткц', HISS = 'sfxhсфхшщч';
  const isVowel = c => Object.prototype.hasOwnProperty.call(VOW, c);
  const KEEP_E = /(?:[^aeiouy]le|[td]ed|(?:s|z|x|ch|sh)es)$/;

  // a word's syllables: each a vowel sound (a e i o u) and how it begins
  function syllablesOf(word, lang) {
    const w = word.toLowerCase(), out = [];
    let i = 0, lead = '';
    while (i < w.length) {
      if (!isVowel(w[i])) { lead += w[i]; i++; continue; }
      let j = i;
      while (j < w.length && isVowel(w[j])) j++;
      const group = w.slice(i, j);
      let c = lead.replace(/[^a-zа-яёßäöü]/g, '');
      c = c.length > 1 && c.endsWith('h') ? c[c.length - 2] : c.slice(-1);   // th, sh, ch, wh: by their first letter
      out.push({
        v: PAIRS[group.slice(0, 2)] || VOW[group[0]],
        on: !c ? 'open' : LAB.includes(c) ? 'lips' : ALV.includes(c) ? 'teeth' : 'back',
        how: !c ? 'open' : NAS.includes(c) ? 'nasal' : SOFT.includes(c) ? 'soft' : HISS.includes(c) ? 'hiss' : HUSH.includes(c) ? 'hush' : 'stop',
        c, at: i,
      });
      lead = ''; i = j;
    }
    // English: a last e is mostly silent (bake, loaves, saved), but not in table, wanted, glasses
    if (lang === 'en' && out.length > 1 && /^[a-z']+$/.test(w)) {
      const last = out[out.length - 1], tail = w.slice(last.at);
      if (/^e(?:s|d)?$/.test(tail.replace(/'/g, '')) && !KEEP_E.test(w)) out.pop();
    }
    if (!out.length) {          // no vowel: a number, or "Mm"
      const digits = (w.match(/\d/g) || []).length;
      for (let k = 0; k < clamp(digits, 1, 3); k++) out.push({ v: digits ? 'o' : 'm', on: digits ? 'teeth' : 'lips', how: digits ? 'stop' : 'nasal', c: '' });
    }
    return out.slice(0, 5);
  }

  // the words of a bubble in order, each with its syllables, what follows it (a comma, or the end of its sentence)
  // and the kind of sentence it stands in (. ? !)
  function read(text, lang = 'en') {
    const words = [];
    for (const raw of String(text).split(/\s+/)) {
      if (!raw) continue;
      const core = raw.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''), tail = raw.slice(raw.lastIndexOf(core) + core.length);
      const mark = /\?/.test(tail) ? '?' : /!/.test(tail) ? '!' : /[.…]/.test(tail) ? '.' : /[,;:—–-]/.test(tail) ? ',' : '';
      if (!core) {              // a dash on its own: a comma after the word before
        if (words.length && !words[words.length - 1].after) words[words.length - 1].after = /[.…?!]/.test(raw) ? '.' : ',';
        continue;
      }
      const syl = syllablesOf(core, lang), letters = core.replace(/[^\p{L}\p{N}]/gu, '').length;
      words.push({ text: core, syl, letters, after: mark, wi: words.length });
    }
    if (words.length && !'.?!'.includes(words[words.length - 1].after || ' ')) words[words.length - 1].after = '.';
    // sentences
    let from = 0;
    words.forEach((w, k) => {
      if (!'.?!'.includes(w.after || ' ')) return;
      for (let q = from; q <= k; q++) { const x = words[q]; x.end = w.after; x.first = q === from; x.last = q === k; x.k = q - from; x.n = k - from + 1; }
      from = k + 1;
    });
    words.forEach((w, k) => { if (w.first) { let sum = 0; for (let q = k; q < k + w.n; q++) sum += words[q].syl.length; for (let q = k; q < k + w.n; q++) words[q].sylN = sum; } });
    // which syllables are leaned on: the first of a longer word, a longer word of one syllable, a sentence's last word
    for (const w of words) w.syl.forEach((s, j) => { s.stress = j === 0 && (w.syl.length > 1 || w.letters >= 4 || w.last); });
    return words;
  }

  // a line's temper, from the circumstance it belongs to (the keys of assets/talk-lines.js): 1 glad, -1 worried, 0 plain
  const GLAD = ['stopped', 'free', 'busier', 'released', 'interestDown', 'spendMore', 'savingWorks', 'debtDown', 'soldOut'];
  const WORRIED = ['over', 'limit', 'gaveUp', 'startedSaving', 'owesAgain', 'stuck', 'nearLimit', 'quieter', 'interestUp', 'spendLess', 'savingStuck', 'debtUp'];
  const moodOf = key => GLAD.includes(key) ? 1 : WORRIED.includes(key) ? -1 : 0;

  // no voice goes on longer than this (s): a long bubble is said a little faster (at most a quarter), and what
  // still does not fit is left unsaid, the voice trailing off
  // no voice goes on longer than this (s)
  const LONGEST = 5.5;

  root.Voices = { WHO, read, moodOf, rng, LONGEST, GLAD, WORRIED,
    // what you say when you call a neighbour over: no words in the game (three dots), so the voice uses these
    ASK: 'And you?' };
})(typeof window !== 'undefined' ? window : globalThis);
