"use strict";
/* Встроенный каталог. Только произведения в общественном достоянии (классика, народные песни, тексты XVIII–XIX вв.)
 * и собственные учебные пьесы. Табы — во внутреннем формате тактов (см. music.parseBar), песни — ChordPro: [Am] = 1 такт, [Am:2] = 2 такта. */
(function (GT) {
  const rep = (arr, n) => {
    let o = [];
    for (let i = 0; i < n; i++) o = o.concat(arr);
    return o;
  };

  /* ---------- табы ---------- */
  const MK_LOW = [
    "e 6/0 6/2 6/3 5/0 5/2 6/3 q 5/2",
    "e 5/1 6/2 q 5/1 e 5/0 6/1 q 5/0",
    "e 6/0 6/2 6/3 5/0 5/2 6/3 5/2 4/2",
    "e 4/0 5/2 6/3 5/2 h 4/0",
  ];
  const MK_HIGH = [
    "e 4/2 4/4 3/0 3/2 2/0 3/0 q 2/0",
    "e 3/3 4/4 q 3/3 e 3/2 4/3 q 3/2",
    "e 4/2 4/4 3/0 3/2 2/0 3/0 2/0 1/0",
    "e 2/3 2/0 3/0 2/0 h 2/3",
  ];
  const MK_POWER = [
    "e 6/0+5/2 6/2+5/4 6/3+5/5 5/0+4/2 5/2+4/4 6/3+5/5 q 5/2+4/4",
    "e 5/1+4/3 6/2+5/4 q 5/1+4/3 e 5/0+4/2 6/1+5/3 q 5/0+4/2",
    "e 6/0+5/2 6/2+5/4 6/3+5/5 5/0+4/2 5/2+4/4 6/3+5/5 5/2+4/4 4/2+3/4",
    "e 4/0+3/2 5/2+4/4 6/3+5/5 5/2+4/4 h 6/0+5/2+4/2",
  ];

  const KORO = [
    "q 1/0 e 2/0 2/1 q 2/3 e 2/1 2/0",
    "q 3/2 e 3/2 2/1 q 1/0 e 2/3 2/1",
    "q. 2/0 e 2/1 q 2/3 1/0",
    "q 2/1 3/2 h 3/2",
    "e r q 2/3 e 1/1 q 1/5 e 1/3 1/1",
    "q. 1/0 e 2/1 q 1/0 e 2/3 2/1",
    "q 2/0 e 2/0 2/1 q 2/3 1/0",
    "q 2/1 3/2 h 3/2",
  ];
  const KORO_BASS = [
    "q 1/0+6/0 e 2/0 2/1 q 2/3+6/0 e 2/1 2/0",
    "q 3/2+5/0 e 3/2 2/1 q 1/0+5/0 e 2/3 2/1",
    "q. 2/0+6/0 e 2/1 q 2/3+6/0 1/0",
    "q 2/1+5/0 3/2 h 3/2+5/0",
    "e 4/0 q 2/3 e 1/1 q 1/5+4/0 e 1/3 1/1",
    "q. 1/0+5/3 e 2/1 q 1/0+5/3 e 2/3 2/1",
    "q 2/0+6/0 e 2/0 2/1 q 2/3+6/0 1/0",
    "q 2/1+5/0 3/2 h 3/2+5/0",
  ];

  const ODE_A = ["q 1/0 1/0 1/1 1/3", "q 1/3 1/1 1/0 2/3", "q 2/1 2/1 2/3 1/0", "q. 1/0 e 2/3 h 2/3"];
  const ODE_A2 = ["q 1/0 1/0 1/1 1/3", "q 1/3 1/1 1/0 2/3", "q 2/1 2/1 2/3 1/0", "q. 2/3 e 2/1 h 2/1"];
  const ODE_B = ["q 2/3 2/3 1/0 2/1", "q 2/3 e 1/0 1/1 q 1/0 2/1", "q 2/3 e 1/0 1/1 q 1/0 2/3", "q 2/1 2/3 h 3/0"];

  const GS_V = [
    "h 2/1+5/0 q 2/3",
    "q. 1/0+5/3 e 1/1 q 1/0",
    "h 2/3+6/3 q 2/0",
    "q. 3/0+6/0 e 3/2 q 2/0",
    "h 2/1+5/0 q 3/2",
    "q. 3/2+6/0 e 3/1 q 3/2",
    "h 2/0+6/0 q 3/1",
    "h 4/2+5/0 q 3/2",
  ];
  const GS_END = ["q. 2/1+5/0 e 2/0 q 3/2", "q. 3/1+6/0 e 4/4 q 3/1", "h. 3/2+5/0"];
  const GS_C = [
    "h. 1/3+5/3",
    "q. 1/3+6/0 e 1/2 q 1/0",
    "h 2/3+6/3 q 2/0",
    "q. 3/0+6/0 e 3/2 q 2/0",
    "h 2/1+5/0 q 3/2",
    "q. 3/2+6/0 e 3/1 q 3/2",
    "h 2/0+6/0 q 3/1",
    "h. 4/2+5/0",
    "h. 1/3+5/3",
    "q. 1/3+6/0 e 1/2 q 1/0",
    "h 2/3+6/3 q 2/0",
    "q. 3/0+6/0 e 3/2 q 2/0",
  ];

  const HR = {
    Am: "e 5/0 3/2 2/1 1/0 2/1 3/2",
    C: "e 5/3 3/0 2/1 1/0 2/1 3/0",
    D: "e 4/0 3/2 2/3 1/2 2/3 3/2",
    F: "e 4/3 3/2 2/1 1/1 2/1 3/2",
    E: "e 6/0 4/2 3/1 2/0 3/1 4/2",
  };
  const hr = (s) => s.split(" ").map((c) => HR[c]);

  const FE = [
    "s 1/0 2/4 1/0 2/0 2/3 2/1",
    "e 3/2+5/0 s r 5/3 4/2 3/2",
    "e 2/0+6/0 s r 4/2 3/1 2/0",
    "e 2/1+5/0 s r 4/2 1/0 2/4",
    "s 1/0 2/4 1/0 2/0 2/3 2/1",
    "e 3/2+5/0 s r 5/3 4/2 3/2",
    "e 2/0+6/0 s r 4/2 2/1 2/0",
  ];

  const MIN_A = [
    "q 2/3+6/3 e 3/0 3/2 2/0 2/1",
    "q 2/3+5/2 3/0 3/0",
    "q 1/0+5/3 e 2/1 2/3 1/0 1/2",
    "q 1/3+5/2 3/0 3/0",
    "q 2/1+5/0 e 2/3 2/1 2/0 3/2",
    "q 2/0+6/3 e 2/1 2/0 3/2 3/0",
  ];

  const BL = {
    E: "e 6/0+5/2 6/0+5/2 6/0+5/4 6/0+5/4 6/0+5/2 6/0+5/2 6/0+5/4 6/0+5/4",
    A: "e 5/0+4/2 5/0+4/2 5/0+4/4 5/0+4/4 5/0+4/2 5/0+4/2 5/0+4/4 5/0+4/4",
    B: "e 5/2+4/4 5/2+4/4 5/2+4/6 5/2+4/6 5/2+4/4 5/2+4/4 5/2+4/6 5/2+4/6",
    T: "e 5/2+4/4 5/2+4/4 5/2+4/6 5/2+4/6 h 5/2+4/1+3/2+2/0+1/2",
  };
  const bl = (s) => s.split(" ").map((c) => BL[c]);

  const SONGS = [
    {
      id: "mountain-king", type: "tab", title: "In the Hall of the Mountain King", titleRu: "В пещере горного короля", artist: "Edvard Grieg", artistRu: "Эдвард Григ",
      tags: ["rock", "classical"], level: 2, rating: 4.8, votes: 312, plays: 9120, bpm: 116, time: [4, 4], tone: "drive", cover: { hue: 22, motif: "crown" },
      sections: [
        { name: "Theme", bars: MK_LOW },
        { name: "Theme · octave up", bars: MK_HIGH },
        { name: "Power chords", bars: MK_POWER },
      ],
    },
    {
      id: "korobeiniki", type: "tab", title: "Korobeiniki", titleRu: "Коробейники", artist: "Russian folk", artistRu: "Русская народная",
      tags: ["rock", "folk", "beginner"], level: 1, rating: 4.9, votes: 540, plays: 12400, bpm: 144, time: [4, 4], tone: "electric", cover: { hue: 200, motif: "blocks" },
      sections: [
        { name: "Theme", bars: KORO },
        { name: "Theme · with bass", bars: KORO_BASS },
      ],
    },
    {
      id: "rising-sun", type: "tab", title: "House of the Rising Sun", titleRu: "Дом восходящего солнца", artist: "Traditional", artistRu: "Народная (США)",
      tags: ["fingerstyle", "beginner"], level: 1, rating: 4.9, votes: 610, plays: 11800, bpm: 78, time: [6, 8], tone: "steel", cover: { hue: 8, motif: "sun" },
      sections: [
        { name: "Intro", bars: hr("Am C D F Am E Am E") },
        { name: "Verse", bars: hr("Am C D F Am C E E Am C D F Am E Am E") },
        { name: "Outro", bars: hr("Am C D F Am E").concat(["h. 5/0+4/2+3/2+2/1+1/0"]) },
      ],
    },
    {
      id: "greensleeves", type: "tab", title: "Greensleeves", artist: "Traditional (England)", artistRu: "Народная (Англия)",
      tags: ["fingerstyle", "classical"], level: 2, rating: 4.7, votes: 288, plays: 6400, bpm: 104, time: [3, 4], tone: "nylon", cover: { hue: 140, motif: "leaf" },
      sections: [
        { name: "Verse", bars: ["h r q 3/2"].concat(GS_V, GS_V.slice(0, 4), GS_END) },
        { name: "Chorus", bars: GS_C.concat(GS_END) },
      ],
    },
    {
      id: "ode-to-joy", type: "tab", title: "Ode to Joy", titleRu: "Ода к радости", artist: "Ludwig van Beethoven", artistRu: "Людвиг ван Бетховен",
      tags: ["classical", "beginner"], level: 1, rating: 4.6, votes: 402, plays: 8800, bpm: 104, time: [4, 4], tone: "steel", cover: { hue: 48, motif: "notes" },
      sections: [
        { name: "Part A", bars: ODE_A.concat(ODE_A2) },
        { name: "Part B", bars: ODE_B.concat(ODE_A2) },
      ],
    },
    {
      id: "fur-elise", type: "tab", title: "Für Elise", titleRu: "К Элизе", artist: "Ludwig van Beethoven", artistRu: "Людвиг ван Бетховен",
      tags: ["fingerstyle", "classical"], level: 2, rating: 4.8, votes: 350, plays: 7300, bpm: 66, time: [3, 8], tone: "nylon", premium: true, cover: { hue: 330, motif: "flower" },
      sections: [
        { name: "Theme", bars: ["q r s 1/0 2/4"].concat(FE, ["e 3/2+5/0 e r s 1/0 2/4"]) },
        { name: "Theme · repeat", bars: FE.concat(["q 3/2+5/0 e r"]) },
      ],
    },
    {
      id: "minuet-g", type: "tab", title: "Minuet in G", titleRu: "Менуэт соль мажор", artist: "Christian Petzold", artistRu: "Кристиан Петцольд",
      tags: ["fingerstyle", "classical"], level: 2, rating: 4.5, votes: 190, plays: 4100, bpm: 112, time: [3, 4], tone: "nylon", premium: true, cover: { hue: 265, motif: "notes" },
      sections: [
        { name: "Part A", bars: MIN_A.concat(["q 4/4+5/5 e 3/0 3/2 2/0 3/0", "h. 3/2+4/0"]) },
        { name: "Part A'", bars: MIN_A.concat(["q 3/2+4/0 e 2/0 3/2 3/0 4/4", "h. 3/0+6/3"]) },
      ],
    },
    {
      id: "blues-e", type: "tab", title: "12-Bar Shuffle in E", titleRu: "Блюз-шаффл в ми", artist: "Guitar Tabs · etude", artistRu: "Guitar Tabs · этюд",
      tags: ["rock", "beginner"], level: 1, rating: 4.7, votes: 230, plays: 5200, bpm: 100, time: [4, 4], tone: "electric", swing: true, premium: true, cover: { hue: 215, motif: "bolt" },
      sections: [
        { name: "Chorus 1", bars: bl("E E E E A A E E B A E T") },
        { name: "Chorus 2", bars: bl("E A E E A A E E B A E E") },
        { name: "Ending", bars: ["w 6/0+5/2+4/0+3/1+2/0+1/0"] },
      ],
    },
    {
      /* собственный этюд: приём «бас + аккорд + аккорд» в размере 3/4, свои мелодия и гармония */
      id: "waltz-am", type: "tab", title: "Waltz in A Minor", titleRu: "Вальс ля минор", artist: "Guitar Tabs · etude", artistRu: "Guitar Tabs · этюд",
      tags: ["fingerstyle", "beginner"], level: 1, rating: 4.6, votes: 40, plays: 900, bpm: 96, time: [3, 4], tone: "nylon", cover: { hue: 285, motif: "notes" },
      sections: [
        { name: "Intro", bars: ["q 5/0 e 3/2 2/1 1/0 2/1", "q 6/0 e 4/2 3/0 2/0 3/0", "q 4/3 e 3/2 2/1 1/1 2/1", "q 6/3 e 4/0 3/0 2/0 3/0"] },
        {
          name: "Theme",
          bars: ["h 5/0+1/5 q 1/3", "q. 6/0+1/0 e 1/3 q 1/0", "h 4/3+1/1 q 1/0", "h. 6/3+2/3", "q 5/0+1/0 1/1 1/5", "h 6/0+1/7 q 1/5", "q 4/3+1/5 1/3 1/1", "h. 6/0+3/1+2/0+1/0"],
        },
        {
          name: "Bass & chords",
          bars: [
            "q 5/0 4/2+3/2+2/1 4/2+3/2+2/1", "q 4/0 3/2+2/3+1/1 3/2+2/3+1/1", "q 6/0 4/2+3/1+2/0 4/2+3/1+2/0", "q 5/0 4/2+3/2+2/1 3/2+2/1+1/0",
            "q 4/3 3/2+2/1+1/1 3/2+2/1+1/1", "q 6/3 4/0+3/0+2/0 4/0+3/0+2/3", "q 5/3 4/2+3/0+2/1 4/2+3/0+2/1", "q 6/0 4/2+3/1+2/0 4/2+3/1+2/0",
          ],
        },
        { name: "Ending", bars: ["q 5/0 e 3/2 2/1 1/0 2/1", "q 4/0 e 3/2 2/3 1/1 2/3", "q 6/0 e 4/2 3/1 2/0 3/1", "h. 5/0+4/2+3/2+2/1+1/0"] },
      ],
    },
    {
      /* фингерстайл-вальс: бас на 1, аккорд на 2 и 3; переписан с присланной табулатуры (77 тактов) */
      id: "love-song", type: "tab", title: "Indilla Love Story", titleRu: "Indilla Love Story", artist: "Fingerstyle guitar", artistRu: "Фингерстайл",   /* название — по просьбе владельца 04.12 (было Love Song) */
      tags: ["fingerstyle"], level: 2, rating: 4.8, votes: 150, plays: 3100, bpm: 104, time: [3, 4], tone: "nylon", cover: { hue: 345, motif: "heart" },
      sections: [
        {
          name: "Intro",
          bars: [
            "q 5/0 3/2+2/1 3/2+2/1", "q 6/0+4/2 3/0+2/0 3/0+2/0", "q 6/1 3/2+2/1 3/2+2/1", "q 6/3 4/0+3/0+2/0 4/0+3/0+2/0",
            "q 5/0 3/2+2/1+1/0 3/2+2/1+1/0", "q 6/0 3/0+2/0+1/0 3/0+2/0+1/3", "q 6/1 3/2+2/1 3/2+2/1+1/1", "q 6/3 3/0+2/0+1/0 3/0+2/0+1/3",
          ],
        },
        {
          name: "Verse 1",
          bars: [
            "q 1/0+5/0 3/2+2/1 3/2+2/1", "q 2/3+6/0 4/2+3/0 3/0+2/0", "q 3/2+6/1 2/1+1/1 2/1+1/1", "e 3/2+6/3 2/0 q 2/1 2/0",
            "q 3/2+5/0 4/2+3/2+2/1 4/2+3/2+2/1", "q 3/0 e 6/0 4/2 3/0 2/0", "q 6/1 3/2+2/1 3/2+2/1", "q 6/3 4/0+3/0+2/0 4/0+3/0+2/0",
            "q 1/0+5/0 6/0 e 1/1 1/0", "q 2/3+6/1 6/0 e 1/0 2/3", "q 3/2+6/1 3/2+2/1 3/2+2/1", "e 3/2+6/3 2/0 q 2/1 2/0",
            "q 3/2+5/0 4/2+3/2+2/1 4/2+3/2+2/1", "q 6/0 4/2+3/0+2/0 4/2+3/0+2/0", "q 6/1 3/2+2/1+1/1 3/2+2/1+1/1", "q 6/3 2/0+1/0 2/0+1/3",
          ],
        },
        {
          name: "Chorus",
          bars: [
            "e 2/1+5/0 2/0 q 3/2+2/1 3/2+2/1", "q 2/3+6/0 4/2+3/0 3/0+2/0", "e 2/1+6/1 2/0 q 2/1 2/0", "q 3/2+6/3 3/0+2/0 3/0+2/0",
            "q 2/1+5/0 e 2/1 2/1 q 2/1", "q 2/3+6/0 4/2+3/0 3/0+2/0", "q 6/1 e 2/1 2/0 2/1 2/0", "q 3/2 6/3 3/0",
          ],
        },
        {
          name: "Verse 2",
          bars: [
            "q 3/2+5/0 4/2+3/2+2/1 4/2+3/2+2/1", "q 6/0 4/2+3/0+2/0 4/2+3/0+2/0", "q 6/1 3/2+2/1+1/1 3/2+2/1+1/1", "q 6/3 3/0+2/0+1/0 3/0+2/0+1/3",
            "q 1/0+5/0 3/2+2/1 3/2+2/1", "q 2/3+6/0 4/2+3/0 3/0+2/0", "q 3/2+6/1 2/1+1/1 2/1+1/1", "e 3/2+6/3 2/0 q 2/1 2/0",
            "q 3/2+5/0 4/2+3/2+2/1 4/2+3/2+2/1", "q 3/0 e 6/0 4/2 3/0 2/0", "q 6/1 3/2+2/1 3/2+2/1", "q 6/3 3/0+2/0+1/0 3/0+2/0+1/3",
            "q 1/0+5/0 5/0 e 1/1 1/0", "q 2/3+6/0 6/0 e 1/0 2/3", "q 3/2+6/1 3/2+2/1 3/2+2/1", "e 3/2+6/3 2/0 q 2/1 2/0",
          ],
        },
        {
          name: "Chorus 2",
          bars: [
            "q 3/2+5/0 4/2+3/2+2/1 4/2+3/2+2/1", "q 6/0 4/2+3/0+2/0 4/2+3/0+2/0", "q 6/1 3/2+2/1+1/1 3/2+2/1+1/1", "q 6/3 2/0+1/0 2/0+1/3",
            "q 2/1+5/0 3/2+2/1 3/2+2/1", "q 2/3+6/0 4/2+3/0 4/2+3/0", "e 2/1+6/1 2/0 q 2/1 2/0", "q 3/2+6/3 3/0+2/0+1/3 3/0+2/0+1/3",
            "e 2/1+5/0 2/1 q 2/1 2/1", "q 2/3+6/0 4/2+3/0 3/0+2/0", "e 2/1+6/1 2/0 q 2/1 2/0", "q 3/2+6/3 3/0+2/0 3/0+2/0+1/3",
            "e 2/1+5/0 2/1 q 2/1 2/1", "q 2/3+6/0 4/2+3/0 3/0+2/0", "q 6/1 e 2/1 2/0 2/1 2/0", "q 3/2 6/3 3/0",
          ],
        },
        {
          name: "Outro",
          bars: [
            "q 3/2+5/0 4/2+3/2+2/1 4/2+3/2+2/1", "q 6/0 3/0+2/0+1/3 3/0+2/0+1/3", "q 6/1 3/2+2/1+1/1 3/2+2/1+1/3", "q 1/7 6/0 e 1/5 1/3",
            "q 1/0+5/0 4/2+3/2+2/1 4/2+3/2+2/1", "q 6/0 4/2+3/0+2/0 4/2+3/0+2/0", "q 6/1 3/2+2/1+1/1 3/2+2/1+1/3", "q 1/7 6/0 e 1/5 1/3",
            "q 1/5+5/0 3/5+2/5 3/5+2/5", "q 6/0 3/0+2/0+1/0 3/0+2/0+1/0", "q 6/1 3/2+2/1+1/1 3/2+2/1+1/3", "q 1/7+6/0 1/5 1/3",
            "h 6/5+5/7+4/7+3/6+2/5+1/5 q r",
          ],
        },
      ],
    },
    (() => {
      /* переписан по просьбе владельца с присланной табулатуры; строй Drop D, такты 6/8 и 7/8 чередуются */
      const RIFF = "s 5/2 1/2+2/3+3/4 r 4/4 1/2+2/3+3/4 5/2 6/4 2/2+3/2+4/4 r 5/4 2/2+3/2+4/4 6/4";
      const V1 = "s 4/2+5/2+6/2 1/0+2/0+3/0 r 4/2 1/0+2/0+3/0 2/0 e 2/3+3/2+6/0 2/3+3/2+4/4 2/3+3/2+4/0";
      const V2 = "e 4/2+5/2+6/2 s 1/0 6/2 2/0 6/2 e 3/2+6/0 s 6/0 4/4 4/0 6/0";
      const V3 = "s 4/2+5/2+6/2 6/2 4/4 6/2 3/0 6/2 e. 4/4+5/0+6/0 s 3/2 2/3 1/2";
      return {
        id: "golden-brown", type: "tab", title: "Golden Brown", artist: "The Stranglers", artistRu: "The Stranglers",
        tags: ["fingerstyle", "rock"], level: 2, rating: 4.8, votes: 120, plays: 2600, bpm: 80, time: [6, 8], tuning: "dropd", tone: "steel", cover: { hue: 34, motif: "rays" },
        sections: [
          {
            name: "Intro",
            bars: [
              RIFF, "s 6/5 2/3+3/4+4/5 r 5/5 2/3+3/4+4/5 6/5 1/2+2/3+3/2+4/4+6/0 6/0 1/0+4/2 6/0 2/3+4/0 6/0 2/2+5/4 6/0",
              RIFF, "s 6/5 2/3+3/4+4/5 r 5/5 2/3+3/4+4/5 6/5 1/2+2/3+3/2+4/4+6/0 6/0 1/0+4/2 6/0 2/3+4/0 6/0 2/2+5/4 6/0",
              RIFF, "s 5/0 1/5+2/2+3/2 r 4/2 1/5+2/2+3/2 5/0 1/3+3/0 6/5 1/2+4/4 6/5 1/0+4/2 6/5 2/3+4/0 6/0",
            ],
          },
          {
            name: "Verse",
            bars: [
              V1, V1,
              V2, "s 3/0+4/2+5/2+6/2 6/2 3/2 6/2 2/0 6/2 e 3/2+6/0 s 6/0 4/4 4/0 6/0",
              V2, V3,
              V3, "s 4/2+5/2+6/2 6/2 4/0 6/2 5/2 6/2 q. 5/0+6/0",
            ],
          },
        ],
      };
    })(),

    /* ---------- песни с аккордами ---------- */
    {
      id: "amazing-grace", type: "chords", title: "Amazing Grace", artist: "John Newton, 1779", artistRu: "Джон Ньютон, 1779",
      tags: ["fingerstyle"], level: 1, rating: 4.8, votes: 520, plays: 9800, bpm: 84, time: [3, 4], strum: "B-DUDU", tone: "steel", key: "G", cover: { hue: 38, motif: "rays" },
      sheet: `{Verse 1}
[G]Amazing [G7]grace, how [C]sweet the [G]sound
[G:2]That saved a wretch like [D:2]me
[G]I once was [G7]lost, but [C]now am [G]found
[G]Was [Em]blind, but [D]now I [G]see

{Verse 2}
[G]'Twas grace that [G7]taught my [C]heart to [G]fear
[G:2]And grace my fears re[D:2]lieved
[G]How precious [G7]did that [C]grace ap[G]pear
[G]The [Em]hour I [D]first be[G]lieved

{Verse 3}
[G]Through many [G7]dangers, [C]toils and [G]snares
[G:2]I have already [D:2]come
[G]'Tis grace hath [G7]brought me [C]safe thus [G]far
[G]And [Em]grace will [D]lead me [G]home`,
    },
    {
      id: "oh-susanna", type: "chords", title: "Oh! Susanna", artist: "Stephen Foster, 1848", artistRu: "Стивен Фостер, 1848",
      tags: ["beginner"], level: 1, rating: 4.6, votes: 260, plays: 5600, bpm: 112, time: [4, 4], strum: "D-DU-UDU", tone: "steel", key: "C", cover: { hue: 28, motif: "banjo" },
      sheet: `{Verse 1}
[C:3]I come from Alabama with my [G]banjo on my knee
[C:2]I'm going to Louisiana, my [G]true love for to [C]see

{Verse 2}
[C:3]It rained all night the day I left, the [G]weather it was dry
[C:2]The sun so hot I froze to death, Su[G]sanna, don't you [C]cry

{Chorus}
[F:2]Oh, Susanna, [C]oh, don't you [G]cry for me
[C:2]For I come from Alabama with my [G]banjo on my [C]knee`,
    },
    {
      id: "scarborough-fair", type: "chords", title: "Scarborough Fair", artist: "Traditional (England)", artistRu: "Народная (Англия)",
      tags: ["fingerstyle"], level: 2, rating: 4.9, votes: 470, plays: 8900, bpm: 104, time: [3, 4], strum: "123432", tone: "nylon", key: "Am", cover: { hue: 95, motif: "herb" },
      sheet: `{Verse 1}
[Am]Are you [Am]going to [G]Scarborough [Am]Fair?
[C]Parsley, [Am]sage, [D]rosemary and [Am]thyme
[C]Remember me to [G]one who lives [Am:2]there
[Am]She once [G]was a true [Em]love of [Am]mine

{Verse 2}
[Am]Tell her to [Am]make me a [G]cambric [Am]shirt
[C]Parsley, [Am]sage, [D]rosemary and [Am]thyme
[C]Without no seams nor [G]needle[Am:2]work
[Am]Then she'll [G]be a true [Em]love of [Am]mine`,
    },
    {
      id: "red-river-valley", type: "chords", title: "Red River Valley", artist: "Traditional (USA)", artistRu: "Народная (США)",
      tags: ["beginner"], level: 1, rating: 4.5, votes: 180, plays: 3900, bpm: 100, time: [4, 4], strum: "B-DUb-DU", tone: "steel", key: "G", cover: { hue: 355, motif: "river" },
      sheet: `{Verse}
[G:4]From this valley they say you are going
[G:2]We will miss your bright eyes and sweet [D7:2]smile
[G:2]For they say you are taking the [C:2]sunshine
[G]That has brightened our [D7]pathway a [G:2]while

{Chorus}
[G:4]Come and sit by my side if you love me
[G:2]Do not hasten to bid me a[D7:2]dieu
[G:2]But remember the Red River [C:2]Valley
[G]And the one who has [D7]loved you so [G:2]true`,
    },
    {
      id: "auld-lang-syne", type: "chords", title: "Auld Lang Syne", artist: "Robert Burns, 1788", artistRu: "Роберт Бёрнс, 1788",
      tags: [], level: 1, rating: 4.4, votes: 150, plays: 3100, bpm: 92, time: [4, 4], strum: "D-DU-UDU", tone: "steel", key: "G", cover: { hue: 45, motif: "glass" },
      sheet: `{Verse}
[G]Should auld ac[D]quaintance be for[G]got, and never [C]brought to mind?
[G]Should auld ac[D]quaintance be for[Em:.5]got, and [C:.5]auld [D:.5]lang [G:.5]syne?

{Chorus}
[G]For auld lang [D]syne, my dear, for [G]auld lang [C]syne
[G]We'll tak a cup o' [D]kindness yet, for [Em:.5]auld [C:.5]lang [D:.5]syne [G:.5]`,
    },
    {
      id: "silent-night", type: "chords", title: "Silent Night", titleRu: "Тихая ночь", artist: "Franz Gruber, 1818", artistRu: "Франц Грубер, 1818",
      tags: ["fingerstyle"], level: 1, rating: 4.7, votes: 260, plays: 5000, bpm: 96, time: [3, 4], strum: "123432", tone: "nylon", key: "C", premium: true, cover: { hue: 220, motif: "star" },
      sheet: `{Verse}
[C:4]Silent night, holy night
[G:2]All is calm, [C:2]all is bright
[F:2]Round yon Virgin [C:2]Mother and Child
[F:2]Holy Infant so [C:2]tender and mild
[G:2]Sleep in heavenly [C:2]peace
[C:2]Sleep in [G]heavenly [C]peace`,
    },
    {
      id: "danny-boy", type: "chords", title: "Danny Boy", artist: "Frederic Weatherly, 1913", artistRu: "Фредерик Уэзерли, 1913",
      tags: ["fingerstyle"], level: 2, rating: 4.8, votes: 210, plays: 4200, bpm: 72, time: [4, 4], strum: "12343234", tone: "nylon", key: "C", premium: true, cover: { hue: 120, motif: "hills" },
      sheet: `{Verse}
[C]Oh Danny [C7]boy, the [F]pipes, the pipes are [C]calling
[C]From glen to [Am]glen, and [Dm]down the mountain [G]side
[C]The summer's [C7]gone, and [F]all the roses [C]falling
[C]'Tis you, 'tis [G]you must go and [C:2]I must bide

{Chorus}
[G]But come ye [F]back when [C]summer's in the [Am]meadow
[F]Or when the [C]valley's [Dm]hushed and white with [G]snow
[C]'Tis I'll be [C7]here in [F]sunshine or in [Fm]shadow
[C]Oh Danny boy, oh [Am]Danny boy, [Dm:.5]I [G:.5]love you [C]so`,
    },
    {
      id: "drunken-sailor", type: "chords", title: "Drunken Sailor", artist: "Sea shanty", artistRu: "Морская песня",
      tags: ["beginner", "rock"], level: 1, rating: 4.6, votes: 330, plays: 7100, bpm: 116, time: [4, 4], strum: "D-DUD-DU", tone: "steel", key: "Dm", cover: { hue: 190, motif: "ship" },
      sheet: `{Verse 1}
[Dm:2]What shall we do with a drunken sailor
[C:2]What shall we do with a drunken sailor
[Dm:2]What shall we do with a drunken sailor
[C]Early in the [Dm]morning

{Chorus}
[Dm:2]Way hay and up she rises
[C:2]Way hay and up she rises
[Dm:2]Way hay and up she rises
[C]Early in the [Dm]morning

{Verse 2}
[Dm:2]Put him in the long boat till he's sober
[C:2]Put him in the long boat till he's sober
[Dm:2]Put him in the long boat till he's sober
[C]Early in the [Dm]morning`,
    },
    {
      id: "ochi-chornye", type: "chords", title: "Ochi Chornye", titleRu: "Очи чёрные", artist: "Yevhen Hrebinka, 1843", artistRu: "Евгений Гребёнка, 1843",
      tags: ["folk"], level: 2, rating: 4.7, votes: 240, plays: 5400, bpm: 84, time: [4, 4], strum: "B-DUb-DU", tone: "nylon", key: "Dm", lang: "ru", cover: { hue: 0, motif: "eye" },
      sheet: `{Куплет 1}
[Dm:2]Очи чёрные, очи [A7:2]страстные,
[A7:2]Очи жгучие и пре[Dm:2]красные!
[Gm:2]Как люблю я вас, [Dm:2]как боюсь я вас!
[A7:2]Знать, увидел вас я в не[Dm:2]добрый час!

{Куплет 2}
[Dm:2]Ох, недаром вы глу[A7:2]бины темней!
[A7:2]Вижу траур в вас по [Dm:2]душе моей,
[Gm:2]Вижу пламя в вас я [Dm:2]победное:
[A7:2]Сожжено на нём сердце [Dm:2]бедное.`,
    },
    {
      id: "oi-to-ne-vecher", type: "chords", title: "Oi, to ne vecher", titleRu: "Ой, то не вечер", artist: "Russian folk", artistRu: "Русская народная",
      tags: ["folk", "fingerstyle"], level: 1, rating: 4.9, votes: 380, plays: 8300, bpm: 70, time: [4, 4], strum: "12343234", tone: "steel", key: "Am", lang: "ru", cover: { hue: 250, motif: "moon" },
      sheet: `{Куплет 1}
[Am]Ой, то не [Dm]вечер, то не [Am:2]вечер,
[Dm]Мне малым-[Am]мало [E]спало[Am]сь,
[Dm]Мне малым-[Am]мало [E]спало[Am]сь,
[Am]Ох, да во [Dm]сне при[E]виде[Am]лось.

{Куплет 2}
[Am]Мне во сне [Dm]привиде[Am:2]лось,
[Dm]Будто конь [Am]мой воро[E]но[Am]й
[Dm]Разыгрался, [Am]расплясался,
[Am]Ой, да раз[Dm]резвился [E]подо [Am]мной.`,
    },
    {
      id: "chorny-voron", type: "chords", title: "Chorny Voron", titleRu: "Чёрный ворон", artist: "Russian folk", artistRu: "Русская народная",
      tags: ["folk"], level: 1, rating: 4.7, votes: 290, plays: 6100, bpm: 72, time: [4, 4], strum: "B-DUb-DU", tone: "steel", key: "Am", lang: "ru", cover: { hue: 275, motif: "raven" },
      sheet: `{Куплет 1}
[Am:2]Чёрный ворон, [Dm:2]чёрный ворон,
[E:2]Что ты вьёшься [Am:2]надо мной?
[Am:2]Ты добычи [Dm:2]не дождёшься,
[E:2]Чёрный ворон, [Am:2]я не твой!

{Куплет 2}
[Am:2]Что ж ты когти [Dm:2]распускаешь
[E:2]Над моею [Am:2]головой?
[Am:2]Иль добычу [Dm:2]себе чаешь?
[E:2]Чёрный ворон, [Am:2]я не твой!`,
    },
    {
      id: "vecherny-zvon", type: "chords", title: "Vecherny Zvon", titleRu: "Вечерний звон", artist: "Ivan Kozlov, 1828", artistRu: "Иван Козлов, 1828",
      tags: ["folk", "fingerstyle"], level: 1, rating: 4.6, votes: 170, plays: 3600, bpm: 64, time: [4, 4], strum: "12343234", tone: "nylon", key: "Am", lang: "ru", premium: true, cover: { hue: 32, motif: "bell" },
      sheet: `{Куплет 1}
[Am:2]Вечерний звон, [E:2]вечерний звон!
[Am:2]Как много дум [E:2]наводит он
[Am:2]О юных днях [Dm:2]в краю родном,
[Am]Где я лю[E]бил, где [Am:2]отчий дом.

{Куплет 2}
[Am:2]И как я, с ним [E:2]навек простясь,
[Am:2]Там слушал звон [E:2]в последний раз!
[Am:2]Уже не зреть мне [Dm:2]светлых дней
[Am]Весны об[E]манчивой [Am:2]моей!`,
    },
    {
      /* переписано по присланной владельцем табулатуре (04.12): ритма на картинке нет — длительности восстановлены
       * по расстояниям между нотами (шестнадцатая ≈ 0,62 места восьмушки), в каждом такте ровно 4 доли.
       * Инструментальная обработка без текста; сама песня под авторским правом (Pixies, 1988) */
      id: "where-is-my-mind", type: "tab", title: "Where Is My Mind", artist: "Pixies", artistRu: "Pixies",
      tags: ["fingerstyle", "rock"], level: 2, rating: 4.9, votes: 210, plays: 4200, bpm: 80, time: [4, 4], tone: "steel", cover: { hue: 205, motif: "notes" },
      sections: [
          {
            name: "Intro",
            bars: [
              "e 2/1+5/3 1/0 2/1 1/0 2/1+5/0 1/0 2/1 1/0",
              "e 2/0+6/0 1/0 2/0 s 1/0 2/0 e 2/1+4/3 s 2/1 2/0 e 2/1 1/0",
              "e 2/1+5/3 1/0 2/1 1/0 2/1+5/0 1/0 2/1 1/0",
              "e 2/0+6/0 1/0 2/0 s 1/0 2/0 e 2/1+4/3 s 2/1 2/0 q 2/1",
            ],
          },
          {
            name: "Verse 1",
            bars: [
              "h r s 2/1 e 1/0+5/3 s 1/0 e. 2/1 s 2/1",
              "e 2/0+5/0 s 2/0 q. 4/2 e. 6/0 q 2/0+3/1",
              "q 4/3 e 2/1+3/2 s 2/0 2/1 e 1/0+5/3 s 1/0 q 2/1 s 2/1",
              "e 2/0+5/0 s 2/0 q 3/2 e 2/0 e. 6/0 q 2/0+3/1",
              "q 4/3 e. 2/1+3/2 s 2/0 e 2/1+5/3 s 2/1 q 2/0 s 2/0",
              "e 3/2+5/0 s 3/2 q 2/0 s 3/2 e 1/0+6/0 s 2/3 q 2/1 s 3/2",
              "e. 1/0+4/3 s 2/3 h. 2/1",
              "e 5/3 e. 1/0 1/0 q 3/2+5/0 2/1+3/2",
              "e 6/0 e. 1/0 1/0 q 3/2+4/3 1/1",
              "e 5/3 e. 1/0 1/0 q 3/2+5/0 2/1+3/2",
              "q 6/0 3/1+4/2 4/3 2/1+3/2",
              "h r 2/1+3/1",
            ],
          },
          {
            name: "Verse 2",
            bars: [
              "h 1/3+2/0+3/0 s 2/1 e 1/0+5/3 s 1/0 e. 2/1 s 2/1",
              "e 2/0+5/0 s 2/0 q. 4/2 e 6/0 s 4/2 e 2/0 4/2",
              "e 4/3 3/2 2/1 s 2/0 2/1 e 1/0+5/3 s 1/0 q 2/1 s 2/1",
              "e 2/0+5/0 s 2/0 e. 3/2 e 2/0 6/0 4/2 2/0 4/2",
              "e 4/3 3/2 e. 2/1 s 2/0 e 2/1+5/3 s 2/1 q 2/0 s 2/0",
              "e 3/2+5/0 s 3/2 q 2/0 s 3/2 e 1/0+6/0 s 2/3 q 2/1 s 3/2",
              "e 1/0+4/3 2/3 h. 2/1",
              "e 5/3 1/0 s 3/0 e. 1/0 q 3/2+5/0 2/1+3/2",
              "e 6/0 1/0 s 4/2 e. 1/0 q 3/2+4/3 1/1",
              "e 5/3 1/0 s 3/0 e. 1/0 q 3/2+5/0 2/1+3/2",
              "e 6/0 4/2 2/0 4/2 4/3 3/2 2/1 3/2",
              "q 4/3 3/1 h 2/3",
            ],
          },
          {
            name: "Chorus",
            bars: [
              "q 1/3+5/3 e 3/0 s 1/1 1/0 q 1/0+5/0 e. 3/2 s 1/0",
              "q 2/3+6/0 e. 3/0 s 2/3 2/1 2/0 3/2 2/0 2/1 2/3 1/0 1/1",
              "q 1/3+5/3 e 3/0 s 1/1 1/0 q 1/0+5/0 e. 3/2 s 1/0",
              "q 2/3+6/0 e. 3/0 s 3/7 3/5 3/7 2/5 2/6 2/8 1/5 e 1/7",
              "q 6/8 1/8 1/7+5/0 1/0",
              "e 6/0 5/2 3/1 5/2 6/1 5/3 q 3/2",
              "q 6/8 1/8 1/7+5/0 1/0",
              "e 6/0 5/2 3/1 5/2 q 6/1 5/3",
              "w 3/2",
            ],
          },
          {
            name: "Outro",
            bars: [
              "e 2/1+5/3 1/0 2/1 1/0 2/1+5/0 1/0 2/1 1/0",
              "e 2/0+6/0 1/0 2/0 s 1/0 2/0 e 2/1+4/3 s 2/1 2/0 e 2/1 1/0",
              "e 2/1+5/3 1/0 2/1 1/0 2/1+5/0 1/0 2/1 1/0",
              "e 2/0+6/0 1/0 2/0 s 1/0 2/0 e 2/1+4/3 s 2/1 2/0 q 2/1",
              "e 2/1+5/3 1/0 2/1 1/0 2/1+5/0 1/0 2/1 1/0",
              "e 2/0+6/0 1/0 2/0 s 1/0 2/0 e 2/1+4/3 s 2/1 2/0 q 2/1",
              "q r 2/3 h 1/0+5/3",
            ],
          },
      ],
    },
    {
      /* переписано по присланной владельцем табулатуре (04.12, art/spare/ruins_tab.png): цифры и места найдены программно,
       * длительности — по расстояниям между нотами (такты 1–4 — по нотной записи), в каждом такте ровно 3 доли;
       * повтор 65–66 развёрнут. Мелодия под авторским правом (Undertale, Toby Fox) — инструментальная обработка без текста */
      id: "ruins", type: "tab", title: "Ruins", artist: "Undertale", artistRu: "Undertale",
      tags: ["fingerstyle"], level: 3, rating: 4.9, votes: 180, plays: 3900, bpm: 80, time: [3, 4], tone: "nylon", cover: { hue: 280, motif: "notes" },
      sections: [
          {
            name: "Intro",
            bars: [
              "e 6/2 5/4 q 6/5 e 6/4 6/5",
              "q 6/7 r e r 6/0",
              "e 6/2 5/4 q 6/5 e 6/4 6/5",
              "q 6/7 e 2/4 2/5 x 2/4 2/5 2/4 e 2/0+6/7",
            ],
          },
          {
            name: "Theme",
            bars: [
              "e 2/2+6/2 5/4 6/5 s 1/2 e 6/4 e. 1/5+5/0",
              "q 1/2+5/2 e 1/4 1/5 1/7 1/4+6/0",
              "e 1/5+6/2 5/4 5/0 1/4 6/4 s 1/2+5/0 1/0",
              "q 2/4+5/2 e 2/10 2/12 s 1/9 e. 1/11",
              "e 1/5+6/2 5/4 5/0 1/4 6/4 2/2+5/0",
              "q 1/2+5/2 1/0 e 2/4 6/0",
              "e 1/0+6/2 2/4+5/4 2/2+5/0 2/0 6/4 1/2+5/0",
              "q. 2/2+4/1+5/2 s 3/1+5/2 e 3/2+5/4 e. 3/1+4/1",
              "e 2/0+4/2+6/2 s 5/4 q 4/2+5/0 e 4/1+6/4 e. 4/2+5/0",
              "q 4/1+5/2 e 2/4+5/2 1/0+6/2 2/4+5/0 1/0+6/4",
              "e 2/4+4/2+6/2 5/4 4/2+5/0 1/2 s 4/1+6/4 e. 4/2+5/0",
              "q 2/2+4/1+5/2 e 4/1 3/1+5/2 3/2+5/4 3/1+4/1",
              "e 2/0+4/2+6/2 s 5/4 q 4/2+5/0 e 4/1+6/4 e. 4/2+5/0",
              "h 4/1+5/2 s 3/1 3/2 e 3/1",
              "e 2/0+4/2+6/2 s 5/4 q 4/2+5/0 e 4/1+6/4 e. 4/2+5/0",
              "h. 4/1+5/2",
            ],
          },
          {
            name: "Theme II",
            bars: [
              "q 2/2+4/4 e 3/2 s 2/7 e 4/6 e. 1/5+4/7",
              "q 2/7+4/0 e 1/4 1/5+4/4 s 1/7+4/6 e. 1/4+4/2",
              "q 1/5+4/4 e 3/2 1/4 3/4 s 1/2+2/2 1/0",
              "q 2/4+3/4 e 1/5+2/4 1/7+2/0 1/9+5/9 1/11+5/7",
              "q 1/5+4/4 e 3/2 1/4 3/1 2/2+3/2",
              "q 1/2+3/4 e 1/0 4/4 s 2/4+3/1 e. 4/2",
              "e 1/0+4/4 2/4 2/2+3/2 2/0 5/2 1/2+5/4",
              "h 2/2+4/1+5/2 s 3/1+5/2 3/2+5/4 e 3/1+4/1",
              "e 2/0+4/2+6/2 s 5/4 q 4/2+5/0 e 4/1+6/4 e. 4/2+5/0",
              "q 4/1+5/2 e 2/4+5/2 s 1/0+6/2 e 2/4+5/0 e. 1/0+6/4",
              "e 2/4+4/2+6/2 5/4 4/2+5/0 1/2 s 4/1+6/4 e. 4/2+5/0",
              "q 2/2+4/1+5/2 e 4/1 s 3/1+5/2 e 3/2+5/4 e. 3/1+4/1",
              "e 2/0+4/2+6/2 s 5/4 q 4/2+5/0 e 4/1+6/4 e. 4/2+5/0",
              "h 4/1+5/2 s 4/5 4/7 e 4/5",
              "e 2/5+3/4+4/4 3/6 q 2/5+4/7 e 2/4+4/5 2/5+4/7",
              "h. 2/4+3/4",
            ],
          },
          {
            name: "Reprise",
            bars: [
              "e 2/2+6/2 5/4 6/5 s 1/2 e 6/4 e. 1/5+5/0",
              "q 1/2+5/2 e 1/4 s 1/5+5/4 e 1/7+6/4 e. 1/4+6/0",
              "e 1/5+6/2 5/4 5/0 1/4 5/2+6/4 s 2/7+5/4+6/5 1/0",
              "q 3/6+5/6+6/7 e 1/5+2/4 1/7+2/0 1/9+5/9 1/11+5/7",
              "e 2/10+5/9 6/9 5/0 s 1/4 e 6/4 e. 2/2+5/0",
              "q 1/2+5/2 e 1/0 s 6/2 e 2/4+6/4 e. 6/0",
              "e 1/0+6/2 2/4+5/4 2/2+5/0 2/0 6/4 1/2+5/0",
              "h 2/2+4/1+5/2 s 3/1+5/2 3/2+5/4 e 3/1+4/1",
              "e 2/0+4/2+6/2 s 5/4 q 4/2+5/0 e 4/1+6/4 e. 4/2+5/0",
              "q 4/1+5/2 e 2/4+5/2 s 1/0+6/2 e 2/4+5/0 e. 1/0+6/4",
              "e 2/4+4/2+6/2 5/4 4/2+5/0 1/2 s 4/1+6/4 e. 4/2+5/0",
              "h 2/2+4/1+5/2 s 3/1+5/2 3/2+5/4 e 3/1+4/1",
              "e 2/0+4/2+6/2 s 5/4 q 4/2+5/0 e 4/1+6/4 e. 4/2+5/0",
              "h 4/1+5/2 s 1/4 1/5 e 1/4",
            ],
          },
          {
            name: "Bridge",
            bars: [
              "e 1/7+2/7+4/6 s 3/6 e 2/0 2/7 4/6 e. 3/6",
              "e 2/7+4/6 s 3/8 e 2/7+4/6 1/4 1/6+2/4 e. 1/4",
              "s 1/7+2/6+3/0 e 2/6+3/7 2/0 2/6 3/0 e. 4/12",
              "e 1/13+2/12+3/10+4/12+5/10 4/12 3/10 1/12 1/10+3/9 1/13+4/12",
              "e 2/10+3/9+5/9 s 4/11 e 5/12 3/9 5/9 e. 2/10+3/9",
              "e. 2/10+3/9+4/11+5/9 q. 2/9+3/9+4/9 e. 1/5+3/6+5/6",
              "e 1/4+2/4+5/7 4/6 3/8+4/9 s 1/5 1/4 e 2/6+3/6+4/9 2/9",
              "q 1/11+3/6+4/9 4/11 1/7+3/8",
              "e 1/9+2/10+3/11+4/12 4/11 5/12 q 3/11 e 1/5+2/7+3/6",
              "q 1/5+2/7+3/7 1/5+2/7+3/6 s 1/10 1/9 e 1/7",
              "e 1/9+2/9+3/9+4/11 4/9 5/11 3/9 2/9 1/0+2/0",
              "q 1/0+2/0+4/2+5/4 1/2+2/2+5/2 1/4+2/5+4/2",
              "e 1/7+2/8+3/7+4/0 s 2/7 2/8 2/7 e 3/9 3/7 s 4/10 e 4/9",
              "e 4/7 5/10 5/9 5/7 s 1/8+6/8 2/12 e 2/10",
            ],
          },
          {
            name: "Coda",
            bars: [
              "e 1/7+2/9+6/9 5/7 5/11 5/7 5/10 5/6",
              "e 1/6+2/8+6/9 s 5/7 e 4/6 5/7 5/10 e. 5/6",
              "e 1/7+2/9+6/9 5/7 5/11 5/7 5/10 5/6",
              "e 1/6+2/8+6/9 s 5/7 e 4/6 5/7 5/10 e. 5/6",
              "e 3/6+5/4 2/9+4/6 1/7+5/7 2/9 1/6+5/6 2/7+5/7",
              "e 4/11+5/9 2/9 2/12 2/9 2/11 2/7",
              "e 3/6+5/4 2/9+4/6 1/7+5/7 2/9 1/6+5/6 2/7+5/7",
              "e 4/11+5/9 s 2/9 e 2/12 2/9 2/11 e. 3/11",
            ],
          },
      ],
    },
    /* --- 09.12, по просьбе владельца: переписаны с присланных картинок табулатур (инструментальные обработки без текста;
     * мелодии под авторским правом, как Love Story и Where Is My Mind). Где ритма на картинке нет (Me Gustas Tu,
     * Je te laisserai des mots) — длительности по расстояниям между нотами. Лиги (тянуть ноту через такт) — паузой: звук тянется сам */
    {
      id: "nothing-else-matters", type: "tab", title: "Nothing Else Matters", artist: "Metallica", artistRu: "Metallica",
      tags: ["fingerstyle", "rock"], level: 2, rating: 4.9, votes: 240, plays: 5200, bpm: 70, time: [6, 8], tone: "steel", cover: { hue: 220, motif: "moon" },
      sections: [
        {
          name: "Intro",
          bars: [
            "e 6/0 3/0 2/0 1/0 2/0 3/0",
            "e 6/0 3/0 2/0 1/0 2/0 3/0",
            "e 6/0 3/0 2/0 1/0 2/0 3/0",
            "e 6/0 3/0 2/0 1/0 2/0 1/7",
          ],
        },
        {
          name: "Theme",
          bars: [
            "e 1/7+6/0 2/0 3/0 s 1/7+2/0 1/0 e 2/0 3/0",
            "e 2/0+6/0 3/0 1/7+2/0 1/8+2/0 s 1/7 1/8 e 1/5",
            "e 1/7+2/0 x 1/5 1/3 1/2 e 2/5",
            "e 2/5+5/0 3/5 2/5 s 1/2 1/0 e 2/5 3/5",
          ],
        },
        {
          name: "Outro",
          bars: [
            "e 5/0 3/5 2/5 1/0 1/0+2/5+3/5+5/0 1/0+2/5+3/5+5/2",
            "e 1/0+2/5+3/5+5/3 s 5/3 3/5 2/5 3/5 1/3 1/0 2/5 3/5 e 1/0+2/5+3/5+5/3",
            "e 1/0+2/7+3/7+4/0 5/5 x 3/7 2/7 3/7 1/0 1/5 1/0 s 2/7 2/0 2/0 2/5",
            "e 6/0 3/12 2/12 1/12 2/0 3/0",
            "q. 6/0 r",
          ],
        },
      ],
    },
    {
      id: "me-gustas-tu", type: "tab", title: "Me Gustas Tu", artist: "Manu Chao", artistRu: "Manu Chao",
      tags: ["rock"], level: 1, rating: 4.7, votes: 130, plays: 2900, bpm: 96, time: [4, 4], tone: "steel", cover: { hue: 15, motif: "sun" },
      sections: [
        { name: "Riff", bars: ["q 6/7 1/7+2/7+3/7 5/9 1/7+2/7+3/7", "q 6/5 1/5+2/5+3/6 5/7 1/5+2/5+3/6", "q 5/7 1/7+2/8+3/9 4/9 1/7+2/8+3/9", "q 5/7 3/4 3/7 3/6"] },
        { name: "Riff II", bars: ["q 6/7 1/7+2/7+3/7 5/9 1/7+2/7+3/7", "q 6/5 1/5+2/5+3/6 5/7 1/5+2/5+3/6", "q 5/7 1/7+2/8+3/9 4/9 1/7+2/8+3/9", "q 5/7 3/4 3/7 3/6"] },
      ],
    },
    {
      id: "je-te-laisserai", type: "tab", title: "Je te laisserai des mots", artist: "Patrick Watson", artistRu: "Patrick Watson",
      tags: ["fingerstyle"], level: 2, rating: 4.8, votes: 160, plays: 3300, bpm: 96, time: [3, 4], tone: "nylon", cover: { hue: 40, motif: "leaf" },
      sections: [
        {
          name: "Verse",
          bars: [
            "q 2/0+6/5 3/4+4/5 e 3/4+4/5 4/7",
            "q 4/5+5/5 2/0+3/0 e 2/0+3/0 5/7",
            "q 4/0+6/5 2/0+3/0 2/0+3/0",
            "q 2/0+5/5 1/0+3/0 e 3/7+4/5 3/6",
            "q 3/7+6/5 2/0+4/5 2/0+4/5",
            "q 5/5 2/0+3/0 2/0+3/0",
            "q 6/5 2/0+3/0 2/0+3/0",
            "q 2/0+5/5 1/0+3/4+4/5 2/2+3/4+4/5",
          ],
        },
        {
          name: "Chorus",
          bars: [
            "q 2/3+5/2 1/2+3/4 e 1/2+2/2 3/4",
            "q 2/2+5/0 1/0+3/2 e 1/0+3/2 2/0",
            "e 2/2+6/5 2/0 q 3/4+4/5 3/4+4/5",
            "q 2/0+6/5 1/0+2/0+3/0+5/0 2/2+3/0+5/1",
            "q 2/3+5/2 1/2+3/4 e 1/2+2/2 3/4",
            "q 2/2+5/0 1/0+3/2 e 1/0+3/2 2/0",
            "e 2/2+6/5 2/0 q 3/4+4/5 3/4+4/5",
            "q 2/0+6/5 2/3+3/0+4/0 1/0+2/0+3/0+5/1",
          ],
        },
        {
          name: "Bridge",
          bars: [
            "q 1/2+5/2 2/3+3/4 e 1/0+2/3+3/4 2/3",
            "e 1/0+5/0 1/2 q 1/0+2/2+3/2 2/3+3/2",
            "e 1/0+6/5 2/3 q 3/4+4/5 3/4+4/5",
            "q 6/5 2/3+3/4+4/5 1/0+3/4+4/5",
            "q 2/3+6/0 3/2+4/4 3/2+4/4",
            "q 5/0 3/2+4/4 3/2+4/4",
            "q 6/4 3/3+4/4 3/3+4/4",
            "q 6/5 h 2/0+3/0",
          ],
        },
      ],
    },
    {
      id: "coraline", type: "tab", title: "Coraline", artist: "Måneskin", artistRu: "Måneskin",
      tags: ["fingerstyle", "rock"], level: 2, rating: 4.8, votes: 170, plays: 3500, bpm: 76, time: [3, 4], tone: "steel", cover: { hue: 300, motif: "star" },
      sections: [
        {
          name: "Intro",
          bars: [
            "q 5/6 3/8+4/8 3/8+4/8",
            "q 5/6 e. 3/8+4/8 s 5/6 e 3/8+4/8 5/6",
            "q 5/4 3/6+4/6 3/6+4/6",
            "q 5/4 3/6+4/6 3/6+4/6",
          ],
        },
        {
          name: "Verse",
          bars: [
            "e 2/8+5/6 1/6 q 3/8+4/8 3/8+4/8",
            "q 5/6 3/8+4/8 2/8+3/8+4/8",
            "q 2/6+5/4 3/6+4/6 3/6+4/6",
            "e 2/6+5/4 2/8 1/4+3/6+4/6 2/8 q 1/4+3/6+4/6",
            "q 1/6+5/6 3/8+4/8 3/8+4/8",
            "q 5/6 t 1/6 2/9 3/8 2/8 2/6 3/8",
            "q 2/6+5/4 3/6+4/6 3/6+4/6",
            "q 5/4 3/8+4/6 3/6",
          ],
        },
        {
          name: "Bridge",
          bars: [
            "q 3/8+4/8+5/6 4/8 4/6",
            "q 4/5 5/8 5/6",
            "q 5/8 r e 1/11 1/6",
            "e 2/8 q 1/9 e 1/6 q 1/9+2/8",
            "q 1/11+5/6 3/8+4/8 3/8+4/8",
            "q 5/6 3/8+4/8 1/6+3/8+4/8",
          ],
        },
        {
          name: "Outro",
          bars: [
            "q 3/8+6/8 4/10+5/10 4/10+5/10",
            "q 6/8 4/10+5/10 e 2/4 1/6",
            "q 6/4 4/6+5/6 1/4+4/6+5/6",
            "q 2/8+6/4 4/6+5/6 2/6+4/6+5/6",
            "h 3/8+5/6 q 4/8",
            "q 4/6 4/5 4/8",
            "h. 3/8",
          ],
        },
      ],
    },
    {
      id: "paint-it-black", type: "tab", title: "Paint It Black", artist: "The Rolling Stones", artistRu: "The Rolling Stones",
      tags: ["rock"], level: 2, rating: 4.8, votes: 190, plays: 4100, bpm: 132, time: [4, 4], tone: "steel", cover: { hue: 0, motif: "bolt" },
      sections: [
        {
          name: "Intro",
          bars: [
            "q 4/x 4/x 4/x 4/x",
            "q 6/0 e 4/2 6/0 4/4 6/0 4/5 6/0",
            "e 3/2 6/0 4/5 6/0 4/4 6/0 4/2 6/0",
            "e 4/2 5/2 4/1 5/2 4/2 5/2 4/4 5/2",
            "e 4/2 5/2 4/1 5/2 4/1 5/2 4/1 5/2",
          ],
        },
        {
          name: "Riff",
          bars: [
            "q 1/0+2/0+3/0+4/2+5/2+6/0 e 1/0 6/0 1/2 6/0 1/3 6/0",
            "e 1/5 6/0 1/3 6/0 1/2 6/0 1/0 6/0",
            "e 1/0+2/4+3/4+4/4+5/2 5/2 2/4 5/2 1/0 5/2 1/2 5/2",
            "e 1/0+2/4+3/4+4/4+5/2 5/2 2/4 5/2 2/4 5/2 2/4 5/2",
          ],
        },
        {
          name: "Verse",
          bars: [
            "q 6/0 1/0+2/0+3/0+4/2+5/2 3/7+4/7+5/5 e 3/7+4/7+5/5 3/7+4/7+5/5",
            "e 4/5+5/5+6/3 4/5+5/5+6/3 4/5+5/5+6/3 q 3/2+4/0 e 3/2+4/0 3/2+4/0 3/2+4/0",
            "q 2/0+3/0+4/2+5/2+6/0 2/0 e 2/0+3/0+4/2+5/2+6/0 3/2 3/0 2/0",
            "q 6/0 e 4/2 4/0 5/2 5/0 6/3 6/2",
            "q 6/0 1/0+2/0+3/0+4/2+5/2 3/7+4/7+5/5 e 3/7+4/7+5/5 3/7+4/7+5/5",
            "e 4/5+5/5+6/3 4/5+5/5+6/3 4/5+5/5+6/3 q 3/2+4/0 e 3/2+4/0 3/2+4/0 3/2+4/0",
            "q 2/4+3/4+4/4+5/2 2/4+3/4+4/4+5/2 e 2/4+3/4+4/4+5/2 2/4+3/4+4/4+5/2 2/4+3/4+4/4+5/2 2/4+3/4+4/4+5/2",
          ],
        },
      ],
    },
    {
      id: "my-little-pony", type: "tab", title: "My Little Pony", artist: "Friendship Is Magic", artistRu: "Дружба — это чудо",
      tags: ["fingerstyle"], level: 2, rating: 4.7, votes: 110, plays: 2400, bpm: 100, time: [4, 4], tone: "steel", cover: { hue: 320, motif: "flower" },
      sections: [
        {
          name: "Theme",
          bars: [
            "e 2/7+3/7+4/7+5/5 1/5 2/7 q 2/5+3/6+4/7+6/5 q. 1/5",
            "e 2/3+3/4+4/4+5/2 1/0 2/3 q 2/2+3/2+4/2+5/0 q. 3/2",
            "e 2/0+3/0+4/0+6/3 6/3 2/2 6/3 2/3 6/3 1/0 6/3",
            "q 2/3+3/2+4/0 e 2/2 s 2/3 e. 1/0+2/0+3/0+6/0 q. 2/3",
            "e 1/2+2/3+3/4+4/4+5/2 1/2 1/2 2/3 1/0+2/2+3/2+5/0 2/3 1/2 1/0",
            "q 2/3+3/2+4/0 e 2/2 s 2/3 e. 1/0+2/0+3/0+6/0 q 2/3 e 2/3",
          ],
        },
        {
          name: "Theme II",
          bars: [
            "e 1/2+2/3+3/4+4/4+5/2 1/5 1/5 1/2 1/0+2/2+3/2+5/0 2/3 1/2 1/0",
            "s 2/3+3/2+4/0 e 1/0 e. 1/2 e 2/3 s 1/5+2/5+3/6+6/5 e 1/7 e. 1/5 e r",
            "s 1/0+2/0+3/0+6/0 1/0 e 1/0 1/0 1/0 s 1/0+2/2+3/2+5/0 e 1/2 1/0 s r e r",
            "s 2/3+3/2+4/0 e 1/0 e. 1/2 e 2/3 s 1/5+2/5+3/6+6/5 e 1/7 e. 1/5 e r",
            "e 1/0+2/0+3/0+6/0 1/0 1/0 1/0 1/7 1/5 1/5 1/3",
            "w 2/3+3/2+4/0",
          ],
        },
      ],
    },
    (() => {
      /* X — глухой удар по трём верхним струнам; аккорд, залигованный через такт, — паузой в начале следующего */
      const X = "1/x+2/x+3/x";
      const LX = "e " + X + " r " + X + " r " + X + " " + X + " " + X + " " + X;
      const bar1 = (c, last) => "e " + c + " r q " + c + " e " + X + " " + X + " " + X + " " + (last || c);
      const bar2 = (c) => "e r " + X + " " + X + " q " + c + " e " + X + " " + X + " " + X;
      const LV = [
        "e 1/5+2/5+3/6+4/7 r 1/5+2/5+3/6+4/7 r " + X + " " + X + " " + X + " 1/2+2/2+3/2+4/4+5/4+6/2",
        bar2("1/2+2/2+3/2+4/4"),
        bar1("1/4+2/5+3/6+4/6"),
        bar2("1/3+2/4+3/4+4/5"),
        bar1("1/2+2/3+3/4+4/4"),
        bar2("1/2+2/3+3/4+4/4"),
        bar1("1/4+2/5+3/6+4/6", "1/4+2/5+3/7+4/6"),
        bar2("1/4+2/5+3/6+4/6"),
      ];
      return {
      id: "looking-out-for-you", type: "tab", title: "Looking Out for You", artist: "Joy Again", artistRu: "Joy Again",
      tags: ["rock"], level: 1, rating: 4.7, votes: 120, plays: 2700, bpm: 110, time: [4, 4], tone: "steel", cover: { hue: 190, motif: "rays" },
      sections: [
        { name: "Intro", bars: [LX, LX] },
        { name: "Verse", bars: LV },
        { name: "Verse II", bars: LV },
      ],
      };
    })(),
  ];

  SONGS.forEach((s) => (s.builtin = true));
  /* пока в каталоге только эти песни (просьба владельца 04.12, «удали пока все кроме…»). Остальные остаются в файле:
   * чтобы вернуть, убрать фильтр. Ссылки на скрытые (избранное, «Продолжить») просто не находятся и не показываются */
  const SHOWN = ["love-song", "golden-brown", "where-is-my-mind", "ruins", "nothing-else-matters", "me-gustas-tu", "je-te-laisserai", "coraline", "paint-it-black", "my-little-pony", "looking-out-for-you"];
  for (let i = SONGS.length - 1; i >= 0; i--) if (!SHOWN.includes(SONGS[i].id)) SONGS.splice(i, 1);

  const COLLECTIONS = [
    { id: "fingerstyle", ru: "Фингерстайл", en: "Fingerstyle", color: "#f5a524", art: "acoustic", f: (s) => s.tags.includes("fingerstyle") },
    { id: "chords", ru: "Песни с аккордами", en: "Songs with Lyrics & Chords", color: "#7bd88f", art: "paper", f: (s) => s.type === "chords" },
    { id: "popular", ru: "Популярное", en: "Popular", color: "#ff5a5a", art: "crowd", f: () => true, sort: "plays" },
    { id: "folk", ru: "Русские народные", en: "Russian folk", color: "#e98bd2", art: "balalaika", f: (s) => s.tags.includes("folk") },
    { id: "rock", ru: "Рок и блюз", en: "Rock & Blues", color: "#ff8a3d", art: "amp", f: (s) => s.tags.includes("rock") },
    { id: "classical", ru: "Классика", en: "Classical", color: "#8ab4ff", art: "staff", f: (s) => s.tags.includes("classical") },
    { id: "beginner", ru: "Для начинающих", en: "Beginner", color: "#5ee0d0", art: "pick", f: (s) => s.level === 1 },
  ];

  /* учебные прогрессии для «Библиотеки аккордов» (ступени от тоники мажора/минора) */
  const PROGRESSIONS = [
    { id: "pop", ru: "Поп-прогрессия", en: "Pop progression", deg: "I V vi IV" },
    { id: "50s", ru: "Пятидесятые", en: "'50s progression", deg: "I vi IV V" },
    { id: "jazz", ru: "Джазовая II–V–I", en: "Jazz ii–V–I", deg: "ii7 V7 Imaj7 Imaj7" },
    { id: "blues", ru: "Блюз, 12 тактов", en: "12-bar blues", deg: "I7 I7 I7 I7 IV7 IV7 I7 I7 V7 IV7 I7 V7" },
    { id: "sad", ru: "Грустная", en: "Sad progression", deg: "vi IV I V" },
    { id: "andalusian", ru: "Андалузская", en: "Andalusian cadence", deg: "vi V IV III" },
    { id: "canon", ru: "Канон", en: "Canon", deg: "I V vi iii IV I IV V" },
    { id: "rus", ru: "Дворовая (Am Dm E)", en: "Russian minor", deg: "vi ii III vi" },
  ];

  GT.catalog = { SONGS, COLLECTIONS, PROGRESSIONS, rep };
})(window.GT);
