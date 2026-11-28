"use strict";
/* Теория: ноты, строи, разбор и транспонирование аккордов */
(function (GT) {
  const SHARP = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const FLAT = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
  const NICE = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
  const LET = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11, H: 11 };

  function notePc(n) {
    const m = /^([A-Ha-h])([#b♯♭]*)$/.exec(n);
    if (!m) return null;
    let p = LET[m[1].toUpperCase()];
    for (const c of m[2]) p += c === "#" || c === "♯" ? 1 : -1;
    return ((p % 12) + 12) % 12;
  }

  /* интервалы от тоники (14 = нона, 17 = ундецима, 21 = терцдецима) */
  const QUAL = {
    "": [0, 4, 7], m: [0, 3, 7], 5: [0, 7],
    7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], mmaj7: [0, 3, 7, 11],
    6: [0, 4, 7, 9], m6: [0, 3, 7, 9], 69: [0, 4, 7, 9, 14],
    sus2: [0, 2, 7], sus4: [0, 5, 7], "7sus4": [0, 5, 7, 10], "7sus2": [0, 2, 7, 10],
    add9: [0, 4, 7, 14], madd9: [0, 3, 7, 14], add11: [0, 4, 7, 17],
    9: [0, 4, 7, 10, 14], m9: [0, 3, 7, 10, 14], maj9: [0, 4, 7, 11, 14],
    11: [0, 7, 10, 14, 17], m11: [0, 3, 7, 10, 17], 13: [0, 4, 10, 21],
    dim: [0, 3, 6], dim7: [0, 3, 6, 9], m7b5: [0, 3, 6, 10], aug: [0, 4, 8],
    "7b9": [0, 4, 7, 10, 13], "7#9": [0, 4, 7, 10, 15], "7b5": [0, 4, 6, 10], "7#5": [0, 4, 8, 10],
  };
  const ALIAS = {
    min: "m", mi: "m", "-": "m", M: "", maj: "", Maj: "",
    M7: "maj7", Maj7: "maj7", ma7: "maj7", "Δ": "maj7", "Δ7": "maj7", j7: "maj7",
    "+": "aug", "+5": "aug", "#5": "aug", o: "dim", "°": "dim", o7: "dim7", "°7": "dim7",
    "ø": "m7b5", "ø7": "m7b5", "m7-5": "m7b5", "m7(b5)": "m7b5",
    sus: "sus4", 2: "sus2", 4: "sus4", add2: "add9", madd2: "madd9", "7sus": "7sus4",
    min7: "m7", "-7": "m7", "m(maj7)": "mmaj7", mM7: "mmaj7", "6/9": "69", "6add9": "69",
    M9: "maj9", maj: "", "(add9)": "add9", dom7: "7",
  };

  function normQual(q) {
    if (q in QUAL) return q;
    if (q in ALIAS) return ALIAS[q];
    const l = q.replace(/\s+/g, "");
    if (l in QUAL) return l;
    if (l in ALIAS) return ALIAS[l];
    return null;
  }

  const CH_RE = /^([A-H])([#b♯♭]?)([^/\s]*)(?:\/([A-H][#b♯♭]?))?$/;
  const parseCache = new Map();
  function parseChord(s) {
    s = String(s || "").trim();
    if (parseCache.has(s)) return parseCache.get(s);
    let out = null;
    const m = CH_RE.exec(s);
    if (m) {
      const q = normQual(m[3]);
      const root = notePc(m[1] + m[2]);
      const bass = m[4] ? notePc(m[4]) : null;
      if (q != null && root != null) out = { root, q, bass, acc: m[2] === "b" || m[2] === "♭" ? "b" : m[2] ? "#" : "" };
    }
    parseCache.set(s, out);
    return out;
  }

  function pcName(pc, acc) {
    pc = ((pc % 12) + 12) % 12;
    return (acc === "b" ? FLAT : acc === "#" ? SHARP : NICE)[pc];
  }
  function chordName(c, shift) {
    shift = shift || 0;
    /* при сдвиге берём «удобные» названия (Bb, Eb, F#, C#), без сдвига — как написал автор */
    const acc = shift ? "" : c.acc;
    let s = pcName(c.root + shift, acc) + c.q;
    if (c.bass != null) s += "/" + pcName(c.bass + shift, acc);
    return s;
  }
  function transposeChord(name, n) {
    if (!n) return name;
    const c = parseChord(name);
    return c ? chordName(c, n) : name;
  }

  const SPECIAL = /^(\||\|\||:\|\||\|:|\/|-|%|N\.?C\.?|x\d+|\(x?\d+\)|\(|\)|\*|\.{2,})$/i;
  function isChordToken(t) {
    return !!parseChord(t) || SPECIAL.test(t);
  }
  /* строка состоит только из аккордов (формат «аккорды над текстом») */
  function isChordLine(line) {
    const toks = line.trim().split(/\s+/).filter(Boolean);
    if (!toks.length) return false;
    let chords = 0;
    for (const t of toks) {
      const tt = t.replace(/^\(|\)$/g, "");
      if (parseChord(t) || parseChord(tt)) chords++;
      else if (!SPECIAL.test(t)) return false;
    }
    return chords > 0;
  }

  function midiName(m) {
    return NICE[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
  }
  const freq = (m) => 440 * Math.pow(2, (m - 69) / 12);

  /* строи: номера MIDI от 6-й (низкой) струны к 1-й */
  const TUNINGS = {
    standard: { ru: "Стандарт", en: "Standard", n: [40, 45, 50, 55, 59, 64] },
    halfdown: { ru: "На полтона ниже", en: "Half step down", n: [39, 44, 49, 54, 58, 63] },
    dropd: { ru: "Drop D", en: "Drop D", n: [38, 45, 50, 55, 59, 64] },
    fulldown: { ru: "На тон ниже", en: "Whole step down", n: [38, 43, 48, 53, 57, 62] },
    dropc: { ru: "Drop C", en: "Drop C", n: [36, 43, 48, 53, 57, 62] },
    openg: { ru: "Open G", en: "Open G", n: [38, 43, 50, 55, 59, 62] },
    opend: { ru: "Open D", en: "Open D", n: [38, 45, 50, 54, 57, 62] },
    dadgad: { ru: "DADGAD", en: "DADGAD", n: [38, 45, 50, 55, 57, 62] },
  };
  const tuningLabel = (key) => {
    const t = TUNINGS[key] || TUNINGS.standard;
    return t.n.map((m, i) => (i === 5 ? NICE[m % 12].toLowerCase() : NICE[m % 12])).join(" ");
  };

  GT.th = { SHARP, FLAT, NICE, QUAL, notePc, parseChord, chordName, transposeChord, isChordToken, isChordLine, midiName, freq, TUNINGS, tuningLabel, pcName };
})(window.GT);
