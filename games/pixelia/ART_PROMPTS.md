# Пикселия · «Убежище»: графика для ChatGPT

Сейчас почти всё в режиме «Убежище» нарисовано кодом прямоугольниками: комнаты, самолёты, бомбы, зенитка, мутанты, вышка, аномалии, значки кистей. Картинки поднимут вид сильнее всего. Ниже — что нужно, в каком порядке и готовые промпты.

## Как отправлять

1. Новый чат в ChatGPT. **Первым сообщением** — «Стиль» (ниже) и две картинки-образца из игры:
   - `games/pixelia/art/wasteland.webp` — пустошь, по ней сверять цвета и размер пикселя;
   - `games/pixelia/art/houses_modern.webp` — как раскладывать предметы по листу.
2. Дальше по одному листу на сообщение, в порядке списка. Если лист вышел плохо — «Redo sheet N, same rules, fix: …».
3. Скачанные листы просто оставь в «Загрузках» и напиши мне номера листов — дальше я сам: режу, сжимаю до пиксельной сетки, встраиваю.

Если прозрачный фон не получается — пусть будет ровный чисто-чёрный (#000000), это тоже вырежу.

## Порядок (что даст больше всего)

| № | Лист | Зачем |
|---|---|---|
| 1 | Комнаты, часть 1 | главное, на что смотришь всю игру |
| 2 | Комнаты, часть 2 + шахта и люк | склад, пустая выработка, колодец |
| 3 | Налёт: самолёты, ракета, бомбы | сейчас серые прямоугольники |
| 4 | Взрывы и дым | анимация из 6 кадров |
| 5 | Зенитка и оборона | основание и ствол отдельно (ствол поворачивается) |
| 6 | Значки панели и материалов | кисти, ресурсы, материалы, комнаты |
| 7 | Враги и гости | мутанты, дикие роботы, торговец |
| 8 | Аномалии и находки | Воронка, Пекло, Разряд + 4 находки |
| 9 | Пустошь наверху | вышка, руины, хлам, тайник |
| 10 | «Как играть» картинками | вместо абзацев в окне |
| 11 | Заставки | вход в режим, победа, гибель убежища |
| 12 | Комнаты 3-го уровня | улучшенные версии листа 1 |

---

## Сообщение 1 — «Стиль»

```
You are making game art for a 2D side-view pixel-art sandbox game. Mode: "Shelter" — survivors live in an underground bunker under a post-war wasteland for 700 years; old bombers raid it, mutants roam at night, strange anomalies appear on the surface.

Style rules for EVERY sheet I ask for:
- Detailed cozy pixel art with chunky visible pixels (one art pixel = 4×4 image pixels), crisp edges, no blur, no anti-aliasing, no gradients smoother than pixel dithering.
- Match the attached reference images exactly: same pixel size, same shading, same muted dusty palette (lavender-grey rock, rust brown, olive green, bone white, dark plum outlines). Interiors are lit by warm yellow lamps; the surface is cold and hazy.
- Strict orthographic side view, like a 2D platformer camera. Light from the top-left.
- Image 1536×1024, landscape. TRANSPARENT background (if impossible, flat pure black #000000).
- Objects laid out in an even grid with wide empty gaps; nothing touches the cell borders or another object.
- No text, letters, numbers, logos, signatures, UI frames, borders, or ground shadows.
- Original designs only, no existing game franchise look.

Reply "ready" and wait for my sheet requests.
```

---

## Лист 1 — комнаты, часть 1

Комната в игре — прямоугольник 2:1 (28×14 клеток), вид в разрезе, люди ходят по полу перед ней. Поэтому пол ровный внизу, мебель низкая у стен и не загораживает середину.

```
Sheet 1. Grid 3 columns × 2 rows. Each cell: one underground bunker room shown as a cutaway, exactly 2:1 rectangle (wide), filling about 90% of the cell width. Concrete back wall with panel seams, flat floor line at the very bottom, low ceiling with 3 small warm lamps. Keep the middle of the floor empty (characters walk there); furniture stands against the back wall. Rooms:
1) Dormitory: four simple metal bunk beds with grey blankets, small lockers, a faded rug.
2) Generator room: a chunky diesel generator with glowing yellow window, fuel barrels, thick cables along the wall.
3) Water purifier: blue tanks with glass gauges, pipes with valves, a dripping filter.
4) Greenhouse: wooden planters with green sprouts under purple-white grow lamps, a watering can.
5) Workshop: workbench with vice and tools on a pegboard, scrap metal pile, small anvil, sparks-free.
6) Infirmary: one clean bed, white cabinet with a red cross shape (no text), IV stand, curtain.
```

## Лист 2 — комнаты, часть 2, колодец и люк

```
Sheet 2. Grid 3 columns × 2 rows, same room rules as sheet 1 (2:1 cutaway, floor at bottom, middle of floor empty).
1) Storage room: shelves with crates, canned food, water jugs, spare parts boxes.
2) Freshly dug empty room: raw rock walls with pickaxe marks, wooden support beams, one hanging bulb.
3) Ruined room after a bomb hit: cracked wall, fallen ceiling chunks, broken lamp, dust.
4) Vertical well shaft segment: narrow dark shaft with a metal ladder, seamless top-to-bottom so it can be tiled vertically (tall thin object, centered).
5) Bunker entrance hatch on the surface: heavy round steel hatch in a concrete collar, slightly rusty, side view, half sunk in the ground.
6) Seamless dark underground rock wall texture, square, tileable on all four sides, deep lavender-grey with faint strata and cracks, low contrast (it is a background).
```

## Лист 3 — налёт

```
Sheet 3. Grid 3 columns × 2 rows, side view, all aircraft facing RIGHT.
1) Old heavy propeller bomber, twin engines, patched olive-grey fuselage, rust stains, open bomb bay.
2) Small light spotter plane with long wings and a glass nose, grey-blue.
3) Cruise rocket in flight, grey body with a small fire plume at the tail.
4) Three aerial bombs in a row: plain high-explosive (dark grey, fins), incendiary (rusty red with yellow band), armor-piercing (long thin steel, pointed nose).
5) Artillery shell (single, horizontal, brass and steel) plus a small glowing tracer streak.
6) Damaged bomber falling: same bomber as #1 tilted nose-down, one engine on fire, black smoke trail.
```

## Лист 4 — взрывы и дым

```
Sheet 4. Grid 3 columns × 2 rows: one explosion animation in 6 frames, left to right, top to bottom. Frame 1 small bright white-yellow flash; frame 2 orange fireball; frame 3 biggest fireball with debris chunks; frame 4 fire turning into dark smoke; frame 5 grey smoke cloud; frame 6 thin fading smoke wisps. Same center point and same scale in every cell, round overall silhouette, chunky pixel art, no ground.
```

## Лист 5 — зенитка и оборона

```
Sheet 5. Grid 3 columns × 2 rows, side view.
1) Anti-aircraft gun BASE only: low steel mount with sandbags around it, no barrel.
2) Anti-aircraft gun BARREL only: twin barrels on a pivot, drawn horizontal pointing RIGHT, pivot point clearly at the left end.
3) Same gun assembled, barrels raised 45 degrees, small muzzle flash.
4) Destroyed gun: twisted base, broken barrels, smoking.
5) Armored concrete slab segment with rebar, a seamless horizontal strip (bunker roof armor).
6) Riveted steel plate segment, a seamless horizontal strip, slightly scratched.
```

## Лист 6 — значки (панель, ресурсы, материалы, комнаты)

Значки 4×3 на листе — их много и они мелкие.

```
Sheet 6. Grid 4 columns × 3 rows of UI icons. Each icon is a single bold object, centered, readable at 32×32 pixels, thick dark-plum outline, slight warm highlight, no background plate, no text.
Row 1 (tools): open hand; shovel digging into dirt; brick trowel with a brick; small anti-aircraft gun.
Row 2 (resources): lightning bolt in a battery; water drop with a filter ring; green sprout with a tomato; brass gear with a bolt.
Row 3 (materials): clod of earth; wooden plank; grey stone block; riveted steel plate.
```

```
Sheet 6b. Grid 4 columns × 3 rows of UI icons, same icon rules.
Row 1 (rooms): bunk bed; generator; water tank with tap; plant pot under a lamp.
Row 2 (rooms and misc): workbench with hammer; first-aid case with a red cross shape; stacked crates; heavy armor block with rivets.
Row 3 (events): bomber silhouette with a red warning circle; radiation trefoil on a yellow plate; skull with crossed bones (mutant threat); radio tower with signal arcs.
```

## Лист 7 — враги и гости

Человечки в игре маленькие (~12 клеток ростом), спрайты пойдут в карточки, на портреты и как основа для фигурок.

```
Sheet 7. Grid 3 columns × 2 rows, full-body characters, side view facing RIGHT, standing pose, simple readable silhouettes, about 1:3 head-to-body (small chibi-ish but not cute-cartoon).
1) Mutant, variant A: hunched, grey-green skin, torn rags, long arms.
2) Mutant, variant B: bulky, glowing green sores, bone spikes on the back.
3) Mutant, variant C: thin night stalker, glowing eyes, very long fingers.
4) Wild robot: rusty boxy old worker robot with one red eye, scrap armor plates.
5) Friendly bunker robot helper: rounded, blue-grey, small antenna, yellow eye lights.
6) Wasteland trader with a two-wheeled cart full of bags, hood and goggles, walking stick.
```

## Лист 8 — аномалии и находки

```
Sheet 8. Grid 3 columns × 2 rows.
1) "Vortex" anomaly: a floating whirlpool of distorted air and dust above the ground, pale blue, gravity-bending debris circling it.
2) "Heat" anomaly: a shimmering column of heat haze with glowing orange cracks in the ground under it.
3) "Spark" anomaly: a crackling ball of violet electric arcs hovering low, small sparks around.
4) Four small artifacts in a row: warm glowing orange stone ("ember"); cold blue liquid drop frozen in the air ("dew"); heavy violet metal sphere with faint rings ("core"); amber resin lump with a green glow ("sap").
5) Hidden cache on the surface: half-buried rusty metal box with a cloth over it.
6) Thrown bolt with a cloth ribbon (used to test anomalies), shown 3 times at different spins.
```

## Лист 9 — пустошь наверху

```
Sheet 9. Grid 3 columns × 2 rows, side view, all standing on an invisible flat ground line at the bottom of each object.
1) Broken radio tower: tall lattice steel mast, bent top, snapped cables.
2) Repaired radio tower: same mast straight, new antenna dish, a small blinking red light.
3) Ruined two-storey concrete building, no roof, empty windows, rebar sticking out.
4) Three scrap piles of different sizes: rusty sheets, pipes, a wheel, a car door.
5) Burned-out wrecked car on its side, rust and ash.
6) Dead tree and a tilted radiation warning sign (trefoil symbol only, no text).
```

## Лист 10 — «Как играть» картинками

Вместо длинного текста в окне — 6 маленьких картинок-шагов, под каждой я сам подпишу одну короткую строку.

```
Sheet 10. Grid 3 columns × 2 rows of small explanatory game scenes (like tutorial cards), cutaway view of a pixel bunker, each scene simple and readable, no text.
1) A glowing dashed empty room slot with a big plus sign, a hand cursor tapping it.
2) A hand cursor tapping a small survivor; an arrow-keys pad appears below the survivor.
3) A shovel cursor digging a tunnel through earth, dirt particles flying.
4) A trowel cursor placing steel plates over a bunker ceiling.
5) An anti-aircraft gun on the surface shooting down a bomber.
6) A bomb falling on a bunker roof; the armored roof holds, the room below is safe.
```

## Лист 11 — заставки

```
Sheet 11. Three wide illustrations, stacked vertically, each 3:1 panoramic, cozy detailed pixel art, no text.
1) Title card: cross-section of the wasteland — hazy ruins and mountains on top, under the ground a small warm-lit bunker with three floors of rooms and tiny people.
2) Victory: the sky is finally clear blue, people climb out of the open hatch into sunlight, first green grass around the hatch.
3) Defeat: the bunker is dark and silent, collapsed rooms, a single flickering lamp, snow of ash falling on the surface.
```

## Лист 12 — комнаты 3-го уровня

```
Sheet 12. Same six rooms as sheet 1, same layout and order, but fully upgraded: cleaner walls with tiled panels, more and better equipment, brighter lamps, small decorations (posters with abstract pictures only, potted plants, a clock without numbers). Keep the floor line, size and 2:1 frame identical to sheet 1 so they can replace each other.
```

---

## Ещё пригодилось бы (по желанию)

- **Пустошь ночью и в выброс** — тот же вид, что `wasteland.webp`, но ночью (луна, холодный синий) и в зелёной радиационной буре. Промпт: «Same scene as the attached wasteland image, same framing and horizon, but at night with moonlight» / «…during a toxic green radiation storm».
- **Снаряжение жителей** — значки 4×2: кулаки, труба, самострел, винтовка; тряпьё, кожанка, бронежилет, защитный костюм. Пойдут в окно жителя вместо текстовых кнопок.
- **Пузыри над жителями** для убежища: голод, жажда, страх, ранен, спит, работает — 3×2, как уже есть `art/bubbles.png`.
