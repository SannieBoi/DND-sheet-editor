# D&D Sheet Viewer — project notes for Claude

Keep this file current: update it at the end of any change that adds files, globals, events, rules decisions or open items.
`README.md` is the user's guide (its top "Short tutorial" and "Short Killing Marble" parts were written by the user: keep
them as they are; the user wants Killing Marble kept brief there). This file is for working on the code.

Git: github.com/SannieBoi/DND-sheet-editor, branch `main`. `.gitignore` leaves out tests/_out and __pycache__.

## What it is
An offline character-sheet tool: open `index.html` straight from disk (file://, no server, no build, no npm). Load a
fillable D&D 2024 character sheet PDF, edit its fields, roll dice from it, download the edited PDF.
Plain `<script>` tags only (no modules/fetch: file:// blocks them). Every script is an IIFE; cross-file contact is via
`window.*` globals and DOM events.

## Files (load order in index.html)
Folders (user's wish): `lib/` libraries, `data/` rules data + sheet maps, `app/` the tool's own scripts, `marble/` Killing
Marble. index.html, styles.css, README.md, CREDITS.md, LICENSE stay in the root. Paths below are inside those folders.
`app/script.js` sets pdf.js `workerSrc = 'lib/pdf.worker.min.js'` (the worker also loads as a script tag, so pdf.js uses a fake worker).
| File | Role |
|---|---|
| lib/pdf.min.js, lib/pdf.worker.min.js (pdf.js 3.11.174), lib/pdf-lib.min.js | render PDF / write PDF. Never edit. |
| data/ rules, weapons, armor, classes, feats, species, backgrounds, spells .js | rules data -> `window.DND` (see "Rules data" below). spells.js = 339 SRD 5.2 spells, roll data hand-checked for 102 (built by a parser from github.com/springbov/dndsrd5.2_markdown). |
| data/subclasses.js | loads right after classes.js: sets `DND.classes.<key>.subclasses = [free-rules subclass, ...]` for the 12 classes: the other 36 PHB subclasses + Heroes of Faerûn (8), Ravenloft: The Horrors Within (6), Arcana Unleashed (8), D&D Beyond Drops Oct 2026 (Sorrow Knight) = 59 more, 71 in all. Facts from dnd2024.wikidot.com (2026-10-28), summaries in our own words. Schema extras in its header (summary, short, spells, spellsFrom, savant, spellcasting 'third', lists, riders, `more` choices). Also gives the free-rules subclasses a `summary`. |
| data/subclasses-2014.js | loads after blood-hunter.js (needs spells.js: pushes a Branding Smite name-only stub): pushes onto `DND.classes.<key>.subclasses` the 55 subclasses of the older (2014-rules) books that the 2024 books haven't replaced (PHB 2014, DMG 2014, SCAG, Xanathar's, Tasha's, Wildemount, Fizban's, Dragonlance, Bigby's; Divine Soul moved here), 126 for the 12 classes. Which: the tables of contents of D&D Beyond's source pages (2026-10-31); facts from dnd5e.wikidot.com, summaries in our own words. Each gets `legacy` (true or a note for the ▾). Header documents the extras: `expanded` (2014 Warlock Expanded Spell List, an option's `grants.expanded`), `spellLists`, a feature's `keepText`, choice 'spells' with `lists: 'any'` + `school`, `grants.expertise`, rider `pb`. |
| data/artificer.js, data/blood-hunter.js | load after spells.js. `DND.classes.artificer` (Forge of the Artificer: levels with plansKnown/magicItems, lists.plans, 5 FotA subclasses + Reanimator; tags 'Artificer' onto the SRD spells of its list; pushes a Summon Construct name-only stub into spellListOnly). `DND.classes.bloodhunter` (Matthew Mercer's 2020 class from D&D Beyond, written for 2014 rules: hemocraftDie/bloodCurses/bloodMaledict/crimsonRites columns, lists.bloodCurses/.rites, multiclass.requiresOneOf, 4 orders; Profane Soul = `spellcasting.type 'pact'`). Both set `subclass` = their first subclass too. |
| data/feats-more.js | pushes onto `DND.feats` (loads right after feats.js): the rest of the 2024 PHB (58 feats) in full, and `brief` entries (names, category, ability increase, part names from D&D Beyond's public list; "see the book") for the feats of Forge of the Artificer, Heroes of Faerûn, Lorwyn: First Light. 140 feats. Fields in its header (`source`, `brief`, `unless`, `aliases`, prerequisite `armor`/`text`, choice types). |
| data/species-more.js | pushes onto `DND.species` (loads right after species.js) EVERY species on D&D Beyond's species list (user asked for all, no duplicates): 172 in all. With their rules (summaries in our own words): the PHB Aasimar and 62 official species from wikidot (2026-10-28: dnd2024.wikidot.com for Forge of the Artificer, Lorwyn, Ravenloft: The Horrors Within, Drops; dnd5e.wikidot.com for MotM, Spelljammer, Ravnica, Theros, Strixhaven, Dragonlance, AI, SCAG, Locathah, Grung, Basic Rules 2014). `brief` (trait names only): Kithkin (no wikidot page) and the 99 third-party species. Dedupe rule in the comment above `listed`. Its header documents the extra fields (`spells`, `uses`, choice type `ability`, parts `if`, `ac`, `acBonus`, `unarmed`, `riders`, `critExtraMelee`). |
| data/backgrounds-more.js | pushes the other 12 PHB (2024) backgrounds onto `DND.backgrounds` (load right after backgrounds.js), sorted by name; `source`. Feats/skills checked against D&D Beyond's public list; ability scores, tools, equipment from the PHB (paywalled). |
| data/creation.js | `DND.creation`: standard array (+ by class), point buy, languages (standard/rare), alignments, equipment packs' contents, tool kinds (Artisan's Tools, Musical Instrument, Gaming Set), `otherTools` (Disguise Kit ... Thieves' Tools: a custom background's tool), starting at higher levels. Checked against the Basic Rules 2026-10-04. Classes have `startingEquipment`, backgrounds `equipment` (options A/B(/C): `{ items, gp }`; item = text, `{ choose: [kinds], proficiency }` or `{ same: true }` = the background's tool). |
| data/summaries.js | loads after blood-hunter.js: sets `summary` (a few lines in our own words: what it is, how it plays) on the 14 classes, the 16 backgrounds and the 72 species with rules (none for `brief` ones). Shown by the maker's ▾ card buttons, Level 1's class cards and the multiclass pick. |
| data/bodies.js | loads after summaries.js: `DND.bodies` = size heights (Tiny..Large, ft), per species `heights` (2024 "about X-Y ft", free rules + Aasimar), `table` (2014-era random height/weight row: base in, dice, base lb, multiplier), `age` ([adult, lives to] or a sentence), `like`. Used by maker.js Details (see Sheet maker). |
| data/sheet-2014.js, data/sheet-2024.js | the blank classic (2014, 3 pages) and official 2024 sheets as base64 (`window.BLANK_SHEETS.classic / .official2024`), loaded by maker.js with a script tag only when needed (file:// can't fetch). |
| data/sheets.js | `DND.sheets`: field maps of PDFs with meaningless field names. Holds the official WotC 2024 sheet (Text1, Check Box3...). script.js detects it (`detect`: page count + field names) and uses the map instead of `FIELD_MAP`. Its Feats box key is `featsText` (not `feats`: that name is taken by `character.feats`). |
| app/script.js | core: PDF load/render/overlay fields, field matching (`FIELD_MAP`, or the `sheetMap` from sheets.js), `character`, autocomplete, stat propagation, weapon/spell math, spell lines, zoom, download. |
| app/dialog.js | `window.ask({ title, text, body, buttons:[{label,value,primary}] })` -> Promise of the clicked value (null on Escape / click outside). The one question box for every script (`.ask` styles). Also `window.draggable(win, handle)` -> place(x, y): the non-modal windows you drag by the title bar (level up, rests, maker; `.lu` styles). `place()` with no numbers = where they open: centred, top 12px (user: Apply buttons must never start off screen; `.lu` max-height is 100vh - 24px). `window.aboutCard(card, { open, label, info, toggle })`: wraps a `.lu-card` button with a round ▾ button (`.lu-more`, absolute, top right; a button can't hold a button) that drops down `info` lines (`.lu-about`, at the end of the card); the caller keeps which are open (`M.about`, `L.about`) and redraws in toggle. Works on `.lu-opt` and `.lu-spell` buttons too (smaller ▾; an open option spans its grid row). Search boxes in `.lu-body` (any `input[type=search]`): on input, one below 40% of the visible body moves up near the top (its `.lu-pick`/`.lu-feat` heading too when within min(140px, 1/4 of the body)), smooth; a `.lu-room` spacer at the end of the body makes that reachable and keeps the place when results shrink (render() in levelup.js / maker.js keeps the spacer on a same-step redraw). |
| app/effects.js | effects tray (bottom left, above the turn bar): concentration, spells on you (`SPELLS_ON` table), conditions, class feature states (`STATES`: Raging, Dodging, Steady Aim, Large Form ...), user debuffs, providers; `effects.forRoll()` used by every roll; `speed()` / `attacks()` for the turn bar. See "Turn bar and spells on you". |
| marble/marble-body.js | body outline JPEG as a data URI (`window.MARBLE_BODY`), needed for the PDF and file://. |
| marble/marble.js | "Killing Marble" mode: header switch, Becoming Marble page, marble debuffs (effects provider), PDF page hook. |
| app/rest.js | `window.resources`: spell slots (used/left), class features with limited uses (`RESOURCES` table; uses left written on the sheet, `TRACK_BOXES`) and what they can be spent on (`ACTIONS`: buttons under each feature), Hit Point Dice; draws the roller's Rest tab (`view()`) and the Spell tab's slot strip; the Short / Long Rest window (header "Rest" button or the tab). See "Rests and resources" below. |
| app/turn.js | the turn bar (`#turnbar`, docked at the bottom of the sheet area, loads after rest.js): movement / attacks left, New turn, feature buttons (`FEATURES`). Sets `--turnbar` (its height: main's padding and the tray sit above it). See "Turn bar and spells on you". |
| app/roller.js | dice roller panel (right): attack/spell/check/save/initiative/dice/rest tabs, log, animations, the "What do I need to roll?" switch (see "Roller: What to roll"), the log's "?" (see "Roller: where the numbers come from"), the resizable / side-column log (see "Roller panel layout"). |
| app/levelup.js | "Level up" header button: confirm box, then a draggable window (Class / Hit Points / Features / Spells / Review). Writes only on Apply, through `window.sheet`. Also a new character's level 1 (`L.first`). See "Level up" below. |
| app/maker.js | the sheet maker: "…or create a new sheet" (#newSheet, under the drop area) -> New character window (Sheet / Class / Background / Species / Abilities / Equipment / Details / Review) -> opens a blank sheet, writes it, then `levelUp.start({ key, target, picks })`. See "Sheet maker" below. |
| app/beyond.js | "Beyond the rules": asks about `character.beyond` items (keep = writes `[DM allowed]` after the name; ignore = `sheetState.beyondIgnored`). Loads last. See "Beyond the rules" below. |
| styles.css | all styles; dark theme tokens `--bg --bar --ink --accent --gold --panel --card --line --muted --bone --marble`; native CSS nesting. Global element/class rules leak: `header` is styled globally (use divs inside panels), and the sheet's "+ Add text" notes are `.page .note` (the roller uses `.note` too). Our own scrollbars (user, 2026-10-29: the default looked out of place): global `::-webkit-scrollbar` rules (dark red thumb, gold edge, wider on hover, gold while dragged; a brown one inside `.page`), Firefox gets `scrollbar-color` via `@supports not selector(::-webkit-scrollbar)`. Never set `scrollbar-width`/`scrollbar-color` elsewhere (only `none`): in Chromium 121+ either one switches the custom ones off for that box. Pseudo-element rules can't be nested (`&` can't stand for one). Search boxes' × is restyled too. |
| LICENSE | MIT, "Copyright (c) 2026 SannieBoi" (the user). Covers the project's own code and the Becoming Marble rules (the user's own creation); third-party parts keep their licences (CREDITS.md). |
| CREDITS.md, licenses/ | attributions (SRD 5.2 / 5.2.1 statements, Fan Content Policy notice for the official sheet, Killing Marble doc, libraries) and the library licence texts. |
| tests/ | `python tests/run.py [name]` — headless Edge tests (1005 checks). See Testing. |

## Globals and events
- `window.character` — live stats, rebuilt by `refreshCharacter()` on every edit: sheet fields by `FIELD_MAP` key, plus
  `classes [{key, name, level, sub (the subclass data the sheet names, or null)}], level, profBonus, mods{STR..}, feats, speciesData, lineage, backgroundData, spellcasting{ability,mod,attack,dc},
  critRange, weapons[{name,bonus,damage,weapon,spell,magic,calc,fields}], spells[{spell,from,unprepared}], prepared (see
  "Prepared spells"), skills, saves, initiativeMod,
  beyond[{id ('feat:Name' | 'feature:<norm name>'), kind, name, why, field, at (index after the name), kept}]`. `feats` leaves out
  out-of-reach feats unless kept.
- `window.calc` = `{ weaponAttack (also returns `how`: what its numbers are made of), spellRoll, parseDice, diceText, cantripTier, fmt, WEAPONS, slotsFor(classes), pactOf(classes),
  casterOf(classEntry), subclassOf(key, classText?, subText?, featureText?), classRe(key) }` (script.js;
  slotsFor = slots per level of [{key, level, sub}]: one caster = its own table (a third caster's subclass table), several =
  caster levels (half round up, third round down), Pact slots added at their level; pactOf = Warlock slots with a third of
  the Profane Soul's levels added, else the Profane Soul's own; casterOf = the class's spellcasting or its subclass's;
  classRe matches a class by key or name ("Blood Hunter", "Bloodhunter")).
- `window.sheet` (script.js, for levelup.js / rest.js / marble.js) = `{ map (the sheets.js entry or null), loaded, field(key) -> PDF field name, get(name),
  set(name, value) (writes + refreshCharacter; checkboxes take true/false), profBox(key) ('skill:X'/'save:AB' checkbox),
  multiline(name), spellLines() -> [{field, level (0 = cantrips, null = any), row (official sheet: level/time/range/notes/conc/ritual/material)}],
  writeSpell(line, spell), setPrepared(line | spell name, on), prepBaseline(since, keys, { refresh, keep }) (swaps counted from now),
  spellNamed(text), transaction(label, fn) (one Undo step for every write + sheetState change in fn), undo(), redo(),
  setMany([[field, value]...]) (writes all, then one refresh), weaponRows(), dmMark ('[DM allowed]') }`. `window.openPdf(file)` opens a PDF (resolves when loaded).
- `window.levelUp.start({ key, target, picks, background })` (levelup.js; background = the maker's custom one, read via `bgData()`), `window.maker = { open, state }` (maker.js), `window.aboutCard` (dialog.js, see Files).
- `window.sheetState` — saved INSIDE the PDF (Info dict key `DndSheetViewerState`, read via pdf.js `getMetadata().info.Custom`):
  `{ mode: 'default'|'marble', marble: {head,torso,rightArm,leftArm,rightLeg,leftLeg,tail, lost:{}}, effects: [user effects],
  spellsOn: [{ name, by, pick, mine }] (spells on you; key deleted when empty), extraPages,
  concentration, slotsUsed: {level: n} (all slot use, or the overflow past the official sheet's boxes), used: {resourceId: uses spent}
  (only on sheets without a uses box, or a feature that has no line there: see "Rests and resources"),
  hitDiceSpent: {die: n}, beyondIgnored: [beyond ids answered "Ignore"] }`. Empty maps are deleted, not left as {}.
  prepBase: { classKey: { names, since, at } } (where each swap-one class counts its prepared spell swaps from).
  (Prepared spells themselves are never kept here: their marks are on the sheet. See "Prepared spells".)
- `window.resources` (rest.js) = `{ slots() -> [{level,total,used,left}], slotsLeft(l), slotTotal(l), useSlot(l), restoreSlot(l) (false when
  nothing to do), list() -> class features [{id,name,max,used,left,back,note}], setUsed(id, n), hitDice() -> {dice:[{die,total,spent,left}], spent, box},
  view(), slotStrip(), openRest('short'|'long'), actions(id) -> [button names], action(id, name) -> {name, time, text, cost, resource,
  left, max}, use(id, name) (as a click on that button) }`.
  Every change goes through sheet.transaction, then fires `resources-change`. list() rows also carry `lvl` and `row` (class table).
- `window.pdfHooks` — `async (doc, PDFLib) => pagesAdded`; appended pages are hidden on reopen (`extraPages`) and rebuilt on download.
- `window.effects` = `{ forRoll({kind,ability,skill,arms,weapon}) -> {mod, parts, dice [{name,n,d,sign,type}], adv, dis, autoFail, notes},
  speed(base), ac(base), attacks() -> {base, value, by}, active(), register(provider), changed(), conditions, spells (SPELLS_ON),
  concentration() -> {name, slot, duration} | null, concentrate(name|null, slot), interrupt(doing, why, endLabel) -> 'end'|'keep'|null|'none',
  askEnd(title, why), spellOn(name), putOn(name, {by, pick, mine}), castOnSelf(name) (roller's "It's on me too"),
  states (STATES), hasState(name), setState(name, on) (also conditions by name: Prone), startTurn() (ends the `turn` states),
  rolled('attack') (ends the `once: 'attack'` states: Steady Aim) }`.
- `window.turn` (turn.js) = `{ now() -> {speed (this turn's), base (after effects), speedBy, moveTotal, moveLeft, moved, dashes (all),
  charger, step (what 5 ft costs), perAction, by, adds {name: attacks}, dashFrom {name: dashes}, feet {name: ft}, on [switches],
  attacks, attacksLeft}, newTurn(), attacked(n = 1), add({name, attacks, dashes, feet ('half' = half the Speed), undo, id}) -> {feet, id}
  (negative = take back; `id` = the turn it was added in, an older one is ignored), features (FEATURES) }`.
  `sheetState.concentration` is saved in the PDF. Effect rules can target a `skill` (e.g. Stealth); the roller passes
  `skill` for skill checks, `weapon: true` for weapon / Unarmed Strike attack and damage rolls, `spell: true` for spell
  attack rolls (rule keys `weapon` / `spell` limit a rule to those).
- `window.roller = { save(ability, title, purpose, bonus, bonusWhy) -> log entry, log(entry) -> element (entry.explain, parts' `why`: see "Roller: where the numbers come from"), rollDamage(parts) (total null
  while What to roll is on), totalBox(label, done(n) -> text | element | null), guide (getter), setGuide(on) }`,
  `window.marble = { parts, setScore, setMode, applySpread, clearAll }`,
  `window.setStat(key, v)`, `window.getField(name)`.
- `window.marble.hourPasses()` (the page's "An hour passes" button).
- Events on `document`: `character-change`, `sheet-loaded`, `effects-change`, `resources-change` (rest.js), `sheet-state-change`
  (Undo/Redo replaced sheetState: effects, marble, rest and roller redraw),
  `history-replay` (script.js, after an Undo/Redo; beyond.js doesn't re-ask about what it brought back),
  `test-rolled` (roller.js, every check/save/initiative incl. "Again": detail `{kind:'Check'|'Save'|'Initiative', ability, skill, title, total, autoFail, purpose}`;
  purpose 'concentration' = a concentration save, which Killing Marble ignores). `roller.save(ability, title, purpose)`.
  roller.js `log()` returns the entry's element; `castSpell()` returns it too (cast() adds the concentration line).

## Species (species-more.js) — decisions
- User (2026-10-28): the species outside the free rules that showed "write what they do yourself" are to be filled in
  from wikidot. Done for every official species wikidot has (62); Kithkin (Lorwyn) has no wikidot page and third-party
  books aren't on wikidot: those stay `brief` (the maker's warning now says the book isn't on wikidot).
- 2014-era species follow the 2024 rules (as the older names already did): Ability Score Increase, Age, Alignment and
  Languages are left out. A non-Humanoid creature type, or "also counts as a goblinoid/elf/gnome/dwarf", is its own trait
  (as on D&D Beyond's list). Other speeds (swim, climb) are traits ("Swim Speed"); the Speed box keeps the walking speed.
  Lorwyn-Shadowmoor Elf = the Elf's traits with the Lorwyn Elf and Shadowmoor Elf lineages (wikidot's Elf page). The
  Feral Tiefling keeps Infernal Legacy (its SCAG variants are named in the text: write them yourself).
- Spells: `spells` by character level (always prepared; level up adds them at that level, script.js counts them as
  known); lineage spells as before (subspecies traits; spellPlan now also finds name-only spells such as Thorn Whip);
  option grants (`alwaysPrepared`: the Astral Elf's cantrip) and `grants.cantrips` arrays (the Aasimar's Light, the
  Tiefling's Thaumaturgy: they weren't written before). "INT, WIS or CHA for these spells" = choice type `ability`
  (chips; default the class's casting ability, else the best of the three; the lineage picker uses the same default).
- A species trait's line keeps its text after the pick ("Kenku Recall (Kenku): Arcana, History. Proficiency in two
  skills ..."; options: text, then "Beasthide: ...", then "Chosen: ..." for the parts); a lineage still writes only its
  pick. Parts (`more`) work for species too; a part with `if` shows only when that option is picked (Kobold Legacy).
- Natural armor in the maker's AC (best of armor / 10 + DEX / Unarmored Defense / natural; `withArmor` beats weaker armor,
  `noArmor` = Tortle; Warforged `acBonus`). Roller: `unarmed` die joins the Unarmed Strike's biggest die and sets its
  damage type (weaponAttack takes `type`); species `riders` are switches like subclass riders (pb, weapon, lineage,
  from); `critExtraMelee` = Half-Orc Savage Attacks; Hare-Trigger (`grants.initiativeBonus: 'PB'`) adds PB to Initiative.
- Rest tab: features with `uses` (PB or a number; back long/short) from their character level, the free-rules species too
  (Breath Weapon, Stonecunning, Adrenaline Rush, Relentless Endurance, Giant Ancestry, Large Form, Draconic Flight, Healing
  Hands, Celestial Revelation). The tab's heading is "Features" now.
- Beyond the rules: a line starting with one of the character's own species traits is never a class feature claim (the
  Warforged's Tireless, the Changeling's Shape-Shifter share class/subclass feature names). Feat look-alikes added:
  Lucky Footwork, Shell Defense, Integrated Protection, Observant and/& Athletic, Telepathic Insight (a scratchpad scan
  of all species texts found these; keep new texts free of bare feat names).

## Subclasses (script.js subclassOf, levelup.js) — decisions
- User (2026-10-28): every class's subclasses beyond the free rules, facts from wikidot ("sufficient"); the Artificer;
  and the Blood Hunter from the D&D Beyond link (friends asked). Official books only (PHB, HoF, Ravenloft, Arcana
  Unleashed, Drops); no UA. Then (user, 2026-10-30/31): the Divine Soul, then "more subclasses, you can find them on dnd
  beyond, details from any trusted source": every subclass in the contents of D&D Beyond's official source pages without
  a 2024 version (subclasses-2014.js). Left out: what a 2024 book reprinted or updated (Totem Warrior = Wild Heart,
  Shadow Magic, Bladesinging, Purple Dragon Knight = Banneret, Arcana Domain, College of Spirits, The Undead, Way of
  Mercy ...: the 2024 PHB says the newer one replaces it), Plane Shift domains (not on D&D Beyond), UA, and the
  third-party books D&D Beyond sells (Exploring Eberron 2024, Grim Hollow, Tal'Dorei Reborn, Griffon's Saddlebag ...: no
  free trusted source; ask the user before adding them as names only). 2014 rules as the 2024 PHB allows: features below
  level 3 come at 3 (domain spells of Cleric 1 + 3 all at 3); a Cleric domain's level 8 Divine Strike / Potent
  Spellcasting is left out (the 2024 Blessed Strikes replaces it; its `legacy` note names the old damage type); "spells
  known that don't count" = always prepared; ki = Focus Points, ki save DC = 8 + WIS + PB; Warlock "Expanded Spell List"
  = `expanded` (offered by the spell picks, cantrips/prepared/swaps/Mystic Arcanum, incl. name-only ones; not prepared);
  "Bonus Proficiency" and "Expanded Spell List" are SHARED_FEATURES. Divine Magic = `spellLists: ['Cleric']`. Feature
  texts keep spell names out unless the feature grants or casts the spell (findSpells would count them: e.g. Genie
  kinds say "five fire spells"), and feat names out (look-alikes added to `unless`: Durable Magic, Aura of the
  Sentinel, Ferocious Charger, Resilient Sphere (the spell!), Spectral/Supernatural Defense); 'Sanctuary' is now
  AMBIGUOUS (Twilight Sanctuary, Sanctuary Vessel). Scans for both were run (scratchpad). Blood Hunter = Mercer's 2020 version as on that page (2014 rules) kept as written: its four
  Fighting Styles map to the 2024 feats of those names (`choice.only`), ASI at 19 is a general feat pick, no Weapon
  Mastery, Hemocraft modifier taken as INT (WIS only with the DM's OK, not modelled), its 2014 equipment as two packages
  with no gold (maker shows no "0 GP").
- Detection: the class's part of the Class box, then the Subclass box, by name or short name (class names stripped first
  so "Hunter" isn't found in "Blood Hunter"; longest match wins), else the full name in parentheses on a feature line.
  Level up writes "Fighter 3 (Battle Master)" when there is no Subclass box. `character.classes[].sub`.
- Level up: subclass cards (summary + level-3 feature names, search + book filter, "Another subclass" typed = notes
  only); at later levels without a detected subclass it asks which (same cards). Lists (maneuvers, arcane shots, blood
  curses, rites, mutagens, plans): count = class table `column` or the list's `known` by level; when the count grows at
  a level without a feature that picks from it, a synthetic pick card is added (`added`). Items with `lvl` are greyed out
  below it; names already in the feature boxes are greyed out ("on your sheet"). A list pick writes the feature text and
  then one line per item ("Trip Attack: ..."); synthetic ones only the items. Subclass features with a non-feat,
  non-option choice also write their text after the pick. `more: [choices]` = extra picks on one feature (parts, shown in
  its card, written into its line). Wizard `savant`: one free spellbook spell of the school at each new slot level (not at
  the subclass level itself). `spellsFrom` (Vestige Spells): spells by the option picked now, or read from that feature's
  line on the sheet ("Vestige Spells (...): War - ...").
- Always-prepared spells (subclass `spells`, option grants) are skipped only if a SPELL LINE already holds them (feature
  text names later spells, which made C.spells "know" them; this also fixed the free-rules domains' level 5+ spells).
  Name-only spells (spellListOnly) are written as names (writeSpellLine leaves time/range boxes alone).
- Third casters (EK, AT, Mystic Arts) and the Profane Soul: `castingAt(lvl)` in levelup.js reads the class table or the
  subclass's spellcasting (cantrips by level, prepared[20], slots[20] or pact[20]); spells step, slots, swaps and the
  first-caster spellcasting boxes all go through it. Arcane Trickster: Mage Hand comes via `spells`, so 2 cantrips to pick.
- Roller riders (`riders` on a subclass): toggles on the attack card adding a damage part (dice by level or 'martialArts',
  + ability mod, + part of the class level, + flat by level, + PB with `pb`; `on` = on by default; melee/unarmed only). Blood Hunter rites
  are read from the sheet text ("Rite of the Flame" ...; Rite of the Dawn comes with the Ghostslayer): one toggle each,
  hemocraft die of the type, Brand of Sundering +1 die (Ghostslayer 11), "Against Undead" with Dawn, Marked +1 die when the
  sheet names Blood Curse of the Marked. Lycan hybrid form: rider +1/2/3 melee damage, unarmed die d6/d8, +1/2/3 to hit (7+).
  The rite's HP cost and curse amplification damage are not rolled.
- Feat look-alikes added for subclass texts (Glorious/Song of Defense, Peerless Athlete, Durable Summons, Sentinel at
  Death's Door/Undying Sentinel/Sentinel Shield, Telekinetic X, Telepathic Bond/Speech, Ring of Protection, "2 Sharpshooter").
  A scan for feat names in all subclass/class/list texts was run (scratchpad); keep new texts free of bare feat names.

## How the core works (script.js)
- Fields: `FIELD_MAP` aliases matched by `norm()` (lowercase alnum). Classic-sheet extras: playerName, name2 (page 2), age/height/weight/eyes/skin/hair,
  personality/ideals/bonds/flaws, allies, backstory, treasure, spellClass ("Spellcasting Class 2"), slotsExpended1-9
  ("SlotsRemaining 19-27"), and featsText = "Feat+Traits" (Additional Features & Traits, page 2: level up writes feats there). Skills `skill:<Name>`, saves `save:<AB>` added from data,
  slot totals `slots1..9` ("SlotsTotal 19" = level 1 on the classic sheet), plus `hitDiceTotal` (HDTotal) and `subclass`.
  A PDF matching a `DND.sheets[].detect` uses that map instead (`sheetMap`): fields, saves, skills, slots, profChecks
  (pre-filled into `profBoxes`), weapons (rows), spellRows. Keys holding text that may start with a digit go in `TEXT_KEYS`.
- Weapon lines: a field named wpn/weapon/attack = name; boxes to its right on the same row = bonus/damage (by name or position).
  Spell list fields: single-line fields with "spell" in the name; `spellLines()` gives each its level = the slots box nearest
  above it in its column (none = cantrips; no slot boxes on the sheet = null). Official sheet: one table, `writeSpellLine`
  also fills level / time / range / C-R-M boxes (also when a spell is picked from the autocomplete).
  Proficiency checkboxes: nearest checkbox left of a skill/save box.
- Stat propagation (`rulesFor/takeSnapshot/propagate`): each derived box has a rule; on a stat change the box shifts by the
  rule's delta (keeps expertise/items). k (PB multiplier) comes from the checkbox or the box value; rules are frozen while
  stats change and re-read once settled. Score -> mod is set outright; empty boxes get filled; AC only if it fits armor on sheet.
- Writes from code go through `writeField()` (sets `writing` so listeners don't loop, records `edits` for download;
  checkboxes take true/false and fire 'change').
- Sheet numbers win over computed ones in the roller (magic items etc.); computed values used when boxes are empty/toggles change.
- Undo/redo (`history`, `record`, `transaction`, `replay`): the field listeners record every change (before/after). A step =
  one box you typed in until it loses focus (`focusout` closes it) or a checkbox click, plus everything code wrote while it
  was open (propagation); a code write outside a step is its own step (closed in a microtask); `transaction()` groups code
  actions and also stores sheetState JSON before/after. sheetState changes made outside a step (tray, marble, concentration)
  become their own steps via `syncState()` on `effects-change`/`resources-change` (so undoing a rest never drops a later
  effect). Replay writes the stored values with `replaying` set, then `snap = null` before refreshing, so no propagation
  runs (the stored boxes are already right). Ctrl+Z/Y only when focus is on a sheet field or nothing typed (other inputs
  keep native undo). History is cleared after a load (auto-filled boxes aren't undoable). 200 steps max.
- Spells on the sheet (`findSpells`): a box holding just a spell's name, species/lineage spells by character level, and
  spell names anywhere in the text (`SPELL_RES`), except: `AMBIGUOUS` names (everyday rules words: Light, Shield ...,
  Darkvision the sense, Aid in "Land's Aid", Jump, Divination the school, Creation, Bane, Sanctuary), a name inside a longer spell
  name (Mass Cure Wounds is not Cure Wounds), and text not reached yet (`reachedText`: the rest of a sentence after
  "at/from (character|<Class>) level N" or "; N:" counts once that level is reached; user found a Tabaxi 1 could cast
  Darkvision, and a Life Cleric 3's feature line made its level 5-9 domain spells castable).
- Suggestions (`openSuggest`): the list opens under the box, or above it when it would run off the bottom of the window
  and there is more room above.
- Unsaved changes: `stamp()` = edits that differ from the PDF + notes + sheetState; compared with the stamp at load / last
  download -> `.unsaved` dot on Download and `beforeunload` asks. (Loading another PDF does not ask; not requested.)

## Rules data (source of truth: D&D Beyond Basic Rules 2024, www.dndbeyond.com/sources/dnd/br-2024)
- Checked against the source on 2026-10-03 (scripts in the session scratchpad parsed the pages with curl + html.parser).
  All class table numbers match. Feature text is our own condensed summary (project convention), never book text.
- classes.js: `levels[]` (numbers per level, incl. actionSurgeUses, indomitableUses, metamagic, arcanum, spellbook), `features[]`
  (every feature at every level it is gained, incl. repeated ASIs, with `choice` = what the player picks and `grants` = what
  changes on the sheet), `multiclass` (requires 13+, gained proficiencies), `subclass.features` with text, `subclass.spells`
  (always prepared by class level; Druid by land type), `toolChoice`, warlock.invocations (28), sorcerer.metamagic (10),
  sorcerer.fontOfMagic, druid.wildShapeForms, wizard.spellbook. Schema documented in the file header.
- rules.js: xpByLevel, hitPoints (fixed per-level values by die), levelUpSteps, multiclass (caster level rules +
  slotsByCasterLevel), backgroundAbilityIncrease. feats.js: repeatable, abilityIncrease, prerequisite.ability, choice, aliases.
- species.js: `features[]` per species (lvl, text, choice, grants; Dwarf grants.hpPerLevel), traitLevels (Draconic Flight,
  Large Form at 5). backgrounds.js: featList (Magic Initiate list), toolChoice.
- spells.js: 17 spells have `aliases` = Basic Rules names (Tasha's Hideous Laughter...). `DND.spellListOnly` = 49 spells on the
  Basic Rules class lists but not described there (Toll the Dead, smites...): name/level/school/classes/conc/ritual/material only.
  Kept out of DND.spells on purpose (no text; "Friends" etc. would false-match sheet text).
- Source contradictions (decided): the D&D Beyond spell headers wrongly add classes to 9 spells (e.g. Tiny Hut "Cleric",
  Mind Spike "Evocation cantrip"); the class tables back our tags, so spells.js classes stay. The Wizard class table omits
  spells whose own description says Wizard (Chromatic Orb...); we keep Wizard on them.
- Attribution: Wizards asks for the exact SRD statement and no other credit to them; keep it in CREDITS.md / README.md
  only (file headers say "see CREDITS.md"). New third-party files or data go into CREDITS.md.
- What each data file holds: weapons.js DND.weapons (38), weaponProperties, masteryProperties, ammunition, attackItems, coins;
  armor.js DND.armor (12), shield, armorRules; classes.js DND.classes.{barbarian..wizard} (hit die, saves, proficiencies,
  weaponMastery, levels[0..19], attackFeatures, subclass); feats.js DND.feats (17); species.js DND.species (9, lineages,
  attackNotes); backgrounds.js DND.backgrounds (4 SRD + 12 PHB from backgrounds-more.js); rules.js abilities, skills, PB by level, damage types, attack/damage
  formulas, unarmed strike, cantrip scaling; spells.js DND.spells (roll data keys documented in its header comment).
  Example: `DND.classes.fighter.levels[4]` = level 5 (`attacks === 2`, `weaponMastery === 4`).
- Weapons/armor were transcribed from the D&D Beyond Basic Rules Equipment chapter. The SRD JSON data we compared it with
  disagreed on 11 values (Trident damage, Mace/Pike weight, Longbow and Hand Crossbow cost ...); D&D Beyond won every time.
  That SRD data also listed Longswords for Rogues (not 2024) - fixed.
- Spell roll data fixes vs the source: Conjure Animals is a DEX save, Weird has no half damage, "Thunderwavea" typo.
  Parser slips fixed 2026-10-31: Knock, Moonbeam, Fly and Greater Invisibility had their first paragraph inside
  `duration` (moved into `text`), Freedom of Movement's text began with "kj**Duration:** 1 hour".
  Spells without damage/healing only carry their attack type / save. A few feature summaries (Hamstring Blow -15 ft, Horde
  Breaker, Divine Smite upcasting, Obscure cost, Trip/Withdraw) come from knowledge of the 2024 rules (source text cut off).
- More feats/species (user's choice, 2026-10-03: PHB + the four 2024 books, full automation, public on GitHub). The PHB
  part is from Claude's knowledge of the 2024 PHB (D&D Beyond pages are paywalled), summaries in our own words. The other
  books' entries are `brief`: never invent their rules; only what the public list shows. Guessed prerequisites (Greater
  Mark needs its Mark) are `prerequisite.text` (shown, not checked). `unsure` ability increases let any score be picked.
- Feats on the sheet: `findFeats` (script.js) skips text that holds a feat's name without being it: longer feat names
  ("Great Weapon Master" is not "Weapon Master", "Greater Mark of X" not "Mark of X") and the feat's `unless` regex
  ("Blessed Healer", "Healer's Kit", "Protection from", "Aura/Smite of Protection", "Poisoner's Kit", "Speedy Recovery",
  "Unarmored/Patient/Superior Defense", "Hunter's Defense", "Remarkable Athlete": all found in feature text the level-up
  writes; sweep.test checks none of it is flagged). Species match by name or `aliases`; the longest match wins.
- Basic Rules scope: 1 subclass per class, 4 backgrounds, 9 species, 17 feats. The PHB adds feats, the Aasimar and 12 backgrounds.
  species-more.js adds 62 official species with their rules (wikidot) and 100 names-only ones.
  subclasses.js adds every other official 2024 subclass (71 for the 12 classes), subclasses-2014.js the 55 of the older books (126; 136 with the Artificer's 6 and the Blood Hunter's 4).

## Rules decisions (keep consistent)
- 2024 rules. Adv + Dis cancel. Crits double dice only. Nat 1 attack = miss, no damage. Checks/saves never crit.
- Concentration (user's rule: never block, never change it without asking; they may only be trying things out):
  one spell at a time, first in the Effects tray (gold ring; × ends it). Started by casting a concentration spell from a
  spell card (the log line has Undo; "Again" in the log never touches concentration), by typing a concentration spell in
  "+ Add", or the "A spell I concentrate on" box for other names. Before something that ends it, a question with Cancel /
  "..., keep X" / "..., end X": casting another concentration spell ("Cast, switch to Y"), adding Incapacitated /
  Paralyzed / Petrified / Stunned / Unconscious, turning Rage on. After the fact (asks End / Keep): Current or Temp HP
  lowered on the sheet (compared with the value at focus, on 'change') -> damage box (editable) + DC max(10, half), max 30
  -> "Roll CON save" (purpose 'concentration'); failure asks; the tray shows the last save. 0 HP and marble head 10
  (Unconscious) ask too.
- Feats in the roller (roller.js attackSetup): switches on the attack card, on by default where they nearly always apply:
  Great Weapon Master (+PB, Heavy weapons), Dueling (+2, one-handed melee), Thrown Weapon Fighting (+2; on for ranged-kind
  thrown weapons), Charger (+1d8, off). Unarmed die = biggest of Unarmed Fighting d6/d8 ("No weapon or Shield" switch),
  Tavern Brawler d4 (reroll 1s), Martial Arts. Piercer: crit adds one die (`critExtra`). Elemental Adept: spell damage
  of the type(s) read from the sheet text after "Elemental Adept" (up to "(" or a line end) counts 1s as 2 (`min2`).
  War Caster: concentration saves (purpose 'concentration') get Advantage via withEffects' `more`. Reminder notes
  (`s.notes`) for Sharpshooter, Crossbow Expert, GWM's Hew, Piercer, Slasher, Crusher, Polearm Master, Tavern Brawler,
  Shield Master (with its DC).
- Life Domain healing (roller.js `lifeCleric/lifeHealing`): Cleric 3+ whose sheet names "Life Domain" / "Disciple of Life"
  (or "Life" in the Class/Subclass box). Healing spells cast with a slot (not cantrips, not temp HP): Disciple of Life
  +2 + slot level as its own part (chip, on by default); Cleric 6 Blessed Healer = note (you regain 2 + slot level);
  Cleric 17 Supreme Healing = healing dice at maximum (`max` flag on a rollDamage part).
- Killing Marble (user's homebrew "Becoming marble" doc): arms 2/5/7/10 -> -1/-2/-3(+ -1 DEX)/unusable, applied to weapon
  attack+damage for the arm(s) used (two-handed = both, penalties add). Legs = combined total /20. Legs 20: speed 0, numeric
  DEX penalties dropped, DEX rolls get Disadvantage. "DEX rolls" = DEX checks (incl. initiative) + DEX saves, not attacks.
  Head 5+: Disadvantage on all d20 rolls. Torso 8/16 -> -1/-2 DEX; 20 = story finished.
  Tail (house rules, suggested by Claude, user may tweak): 3+ -1 Acrobatics, 6+ Dis on Stealth, 10 speed -5 ft; cumulative.
  Spreading at 6+ (lost parts don't spread), CON save DC = 6 + that part's score (user's rule). Any CON save in marble mode
  (page button, Save tab, log "Again") is compared with every spreading part's DC -> per-card verdict (`verdicts`, not
  saved); failed -> "Apply?" adds 1 to each adjacent part that is not lost and has no marble yet (user's rule, 2026-10-03:
  marble spreads only into unmarbled parts), once. No such neighbour -> no Apply, "nowhere unmarbled to spread to".
  Total == DC = resisted.
  Torso adjacent to everything; others adjacent to torso only. "Clear all marble" (2 clicks) zeroes scores, keeps `lost`.
- Sides are named as the viewer sees them (user asked): Left arm card/point on the viewer's left. Part ids unchanged.
- Marble page is in every download while mode is 'marble' (no edits needed); Default mode leaves it out.
- "An hour passes" (user asked, from their "Becoming marble 2" doc: "a score is given once every hour, and if spreading, a
  con save is made"): every part with marble that isn't lost or full gains 1 (read as: each infected part, not one point in
  total). The question lists each change and the rules it reaches; "Apply" or "Apply and roll CON save" (only when a part
  spreads into an unmarbled neighbour after the hour; the normal verdict / "Apply?" flow follows). One transaction (Undo).
  One hour per click; rests don't move the marble (their window says so).

## Prepared spells (script.js preparedSpells, roller.js prepBar/prepView) — decisions
- User (2026-12-06): "in the spells tab ... a section to choose which spells are prepared (ex. for wizards or whoever uses
  this feature)". Built as a "Prepared N of M" bar under the slot strip (`.prepbar`, Choose / Change) that opens a section
  (`state.prep`, `.prepcard`): the levelled spells on the spell lines (first line per spell; name-only spells too) by
  level, a click toggles one (one Undo step each), always-prepared ones as dashed rows ("always · why", not counted),
  "Wizard 5: 9 prepared spells · change ..." per class (`PREP_CHANGE`: any / one after a Long Rest, one per level), over
  the limit = a red count + warning, never a block. Cantrips aren't in it.
- Where the mark goes (user, 2026-12-06: "dont hide things, all should be on the sheet so the user can use it outside
  the app as well"): the classic sheet's PREPARED circle left of each spell line (one checkbox per levelled line, 92 on
  page 3, 2.4 pt left; found like a skill's proficiency box, `profBoxOf`), the official 2024 sheet's Notes box of the row
  (`row.notes`: "Prepared" at its start, "Prepared, <your note>"; read with `PREP_RE`, so "prepared" / "Prep." /
  "Always prepared" typed counts, "Preparation" doesn't), else " (prepared)" after the spell's name (`PREP_TAIL`;
  spellNamed ignores brackets; writeSpellLine keeps it on a swap). Never sheetState. The official sheet has no prepared
  column (its table is "Cantrips & Prepared Spells").
- Always prepared spells get their mark too (same request): setPrepared, after its own write, marks every unmarked
  always line while tracking is on ("Always prepared" in a Notes box, "(always prepared)" after a name), in the same
  Undo step. `marks` only counts lines that aren't always prepared, so those marks alone don't start tracking.
- Cantrips on the official sheet (user, same day: "note which spells are cantrips on the right on the 2024 sheet
  despite having level 0. would be nice to fill out the space"): "Cantrip" at the start of the row's Notes box
  (`CANTRIP_RE`, "Cantrip, <your note>"), the Level box keeps 0. `cantripNote(row, spell)` from writeSpellLine (level up,
  autocomplete), and `syncCantrips()` on a typed name (the pages' 'change' listener: joins that box's Undo step) and
  while opening a sheet (before the first refresh: no Undo step, no unsaved dot; the download then has it). A levelled
  spell takes the word out, an erased name too when the box says nothing else; a name the app doesn't know is left alone.
- Tracking is on only while some line is marked (`prepared.marks`): with no marks every spell counts as prepared (old
  sheets don't change). While on, unmarked non-always line spells get `unprepared`: the Spell list moves them into a
  "Not prepared (N)" fold (`.unprepfold`, dimmed rows), their card says so with "Prepare it", attack cards don't offer
  them as riders (smites), and casting one asks Cancel / "Prepare it, then cast" / "Cast anyway" (a Wizard's Ritual:
  the question mentions casting it from the spellbook).
- Always prepared (`alwaysPrepared`): spells the feature boxes name (reachedText; data texts name a spell only when the
  feature gives it; AMBIGUOUS names such as Sleep / Command / Bane only as an item of a list, `ambRes`: after `:` `;` `,`
  and before `,` `;` `(` or the line end, as the level up writes "Magic Initiate: Fire Bolt, Light; Sleep (Background)"),
  class / subclass features' `grants.alwaysPrepared`, subclass `spells` by class level (not Land), feats' `choice.fixed`,
  species spells and lineage traits by character level.
- Swap one (user, same day: "for the 'swap only one' rule, note it if the user tries to swap more in red"): `prepSwaps`
  counts, per class with a swap-one rule (`SWAP_ONE`: `long1` Paladin / Ranger, `level` Bard / Sorcerer / Warlock),
  swaps since that class's baseline = the fewer of the spells marked since and the ones unmarked or gone since (marking
  more up to the limit isn't a swap); spells on the list of a class that may change any (`long`) are left out. Each
  marked / unmarked spell belongs to one class: the one whose list has it (any of them when none does: Magical Secrets,
  an expanded list); a spell on several lists goes where it completes a swap, else to the class with the fewest (spells
  only one class could have swapped are placed first). Baselines (user, same day: "do those two": save the count, and a
  level up of one class must not restart another's) = `sheetState.prepBase` = { classKey: { names (marked, not always),
  since, at ('YYYY-MM-DD') } }, saved in the PDF; a class gets none while nothing is marked. Set by `prepBaseline(since,
  keys, { refresh, keep })`: opening the sheet ('opened', `keep`: only classes the PDF has none for; before the saved
  stamp: no unsaved dot), a Long Rest's Apply (inside its transaction, `long1` classes), a level up's Apply (inside its
  transaction: the levelled class if `level`, before its writes, so its own swap is the one; a class new to the sheet
  after them), and the note's "Count from now" ('now', its own Undo step: rested / levelled outside the app, or the DM
  allows it). So Undo takes a count back with the rest / level up. More than one = `.fxnote.red.swapnote` in the
  section ("2 spells swapped since your last Long Rest. Paladin 5 may swap only one after a Long Rest ..."; with two
  such classes "2 Sorcerer spells swapped since your last Sorcerer level up"; a count from another day adds its date)
  and "2 swaps, 1 allowed" in red on the bar; never a block.
- Max = the class tables' Prepared Spells summed over classes (third casters: the subclass's `prepared`).
- It runs on every refresh: the spell lines are worked out once per sheet (`prepLines`, cleared in load()), the
  always-prepared scan only when its inputs change (`alwaysMemo`), and nothing when no levelled spell is on a line. Without
  that a refresh took ~0.7 ms longer (measured: 1500 refreshes in headless Edge, wall clock), and feats / marble tests
  failed now and then in full runs.
- Level up: new levelled spells are marked prepared when the sheet already marks (or a new Wizard's level 1), except
  spells that only go into a Wizard's spellbook; otherwise the line's mark is cleared (a stale circle on an empty line
  must not start tracking). Swaps keep the line's mark.
- After a Long Rest is applied (user, same day: "prompt the user to change prepared spells when making a long rest from
  the long rest tab"): classes with a `long` / `long1` rule and levelled spells on the lines get a window.ask "Change
  your prepared spells?" (per class: change any / from your spellbook / swap one), "Not now" or "Choose prepared spells"
  -> `roller.openPrepared()` (opens the panel, Spell tab, the section). The Short Rest window keeps a Memorize Spell
  note (Wizard 5+).
- spells.js: the SRD marks Rituals only in `time` ("Action or Ritual"); a loop now sets `ritual: true` from it (the R
  badges never showed, and Ritual Caster's ritual-only pick list was empty).

## Roller: What to roll (roller.js) — decisions
- User (2026-11-11): a "What do I need to roll?" toggle at the top of the right menu; the roll buttons then show only what
  to roll in their output instead of rolling; "keep the names just change what the output window will show". Built as
  `#rollGuide` (a label with a hidden checkbox `#rollGuideBox` and a `.sw` switch) above `#rollActions`; `state.guide`,
  localStorage 'roll-guide', `#roller.guide`.
- Nothing is rolled while it's on: `d20Test` returns `need: true, total: null, crit/fumble false` (and `critOn`, also on
  real tests), `rollDamage` parts with `dice: []`, `total: null`; rollExpr the same (parts keep `keep`). So no code can
  act on a hidden roll: damage is always shown (as "on a hit"), Stunning Strike / Vex buttons are offered as after a hit.
- `log()` sets `e.guide` when the switch is on and a line has a test or damage; entryView then draws `testNeed` (the red
  d20 face reading "d20", "2×", keep the higher/lower, bonus, extra dice, effect parts, auto-fail flag, crit range for
  attacks) and `damageNeed` (per part: label, n× die shape, flat, type, hints from gwf/min2/reroll1/savage/explode/max/keep;
  `formula()` sums the same dice: "1d8 + 3d6 + 4"; attack lines add "Critical Hit: 2d8 + 6d6 + 4"; a save spell
  "half on a successful save"). No "↻ Again" on these (it would say the same); the Normal/Advantage/Disadvantage buttons
  stay. No animation. Several beams/darts = ONE line "Each of the 5 darts".
- Side effects stay as with a real roll (user: keep the names, only the output changes): the turn bar's attack count,
  Steady Aim / Vex used up, slot lines, concentration, rider use lines.
- Totals the app needs: `test-rolled` is NOT sent at roll time; a concentration save or a CON save in marble mode gets
  `totalBox('Your total')` and sends the event with the typed number ("Change" brings the box back, sends again). The
  Rest tab's feature entries (rest.js `rolledHp`): a rolled heal with total null gets `totalBox('Healing you rolled')`
  -> hpLine. Not changed (outside the panel's log): the Short Rest window's Hit Point Dice, level up's HP Roll, the
  maker's 4d6 (it has "Type them").

## Roller: where the numbers come from (roller.js "?") — decisions
- User (2026-11-12): a small "?" circle on every completed roll (and What to roll entries) that expands the log entry
  itself, explaining where each number comes from (+STR modifier, Rage ...). Built as `.whybtn` at the end of `.rhead`
  (after the time; gold ring, filled while open, aria-expanded) and a `.whybox` (hidden) right after the entry's lines /
  "Total", before its notes; drawn the first time it opens. Only entries with something to explain get one (Rage from the
  Rest tab: none).
- Data: `log()` sets `e.why = explain(e)` when the entry is logged (the character as it was at that roll; in a try/catch so
  the "?" never stops a roll from showing). Sections `{ head, sum, rows: [{ v, n, text, sub, ty }], notes }`:
  the D20 Test (one for all lines: beams share it, "(each beam)"), the save DC (`e.dc.from` 'spell' | 'focus'), damage /
  healing (lines with the same parts share one), then entry-wide notes. Roll functions pass `e.explain = { test: { head,
  rows (they add up to the test's bonus), notes, fx (withEffects: its `advBy` / `disBy` say who gave Advantage /
  Disadvantage) }, damage: { notes }, notes }`. Damage parts carry `why = { dice: what the dice are, sub, flat: [[value,
  what, sub]] }` (no why: the part's label); `critWhy` names Piercer / Savage Attacks. Anything that doesn't add up gets a
  "something else" row (the app could not trace it) instead of a wrong sum. Real rolls add "rolled 15" subs (one line only).
- Sheet numbers: `sheetOr()` compares a number on the sheet with the rules (weaponAttack's new `how`: mod, prof, magic,
  archery, dice, dieFrom 'weapon'|'versatile'|'martialArts'|'given', why 'finesse'|'monk'|'ranged'|'melee'|'casting').
  Same: the rules' rows + "This matches ... on your sheet". Different: the sheet's number + "By the rules it would be
  +7 (...). Your sheet's is 2 higher: a magic item, a feat or feature, or a mistake?". Skills / saves / Initiative typed
  on the sheet are taken apart (`inferred`): ability modifier, then PB if it fits exactly (proficient), 2 × PB
  (Expertise), half (Jack of All Trades, Bard 2+, checks only); else PB when the rest is bigger, plus "something else".
  Worked-out ones say so (background skill, the first class's save proficiencies, Alert / Hare-Trigger).
- Explained: weapon attacks (ability and why, PB, +N weapon from its name, Archery, Lycan hybrid, Extra to hit; damage
  die and where it comes from: weapon, Versatile, Martial Arts, Unarmed Fighting / Tavern Brawler / natural weapons via
  `unarmedDie()` -> { die, why }, Shillelagh; GWM, Dueling, Thrown, Charger, Rage, Sneak Attack, rites, subclass /
  species riders (their dice, modifier, part of a class level, PB), smites and spell riders, True Strike, Extra damage,
  effects), spells (spell attack / DC from castingRows, the spell's dice, cantrip growth, higher slot, + modifier,
  Agonizing Blast, Disciple of Life, beam / dart counts), checks / saves / Initiative, the Dice tab, the Rest tab's rolls
  (rest.js ACTIONS `roll` dice take `why`; Indomitable passes `roller.save(..., bonus, bonusWhy)`), effects in the tray.

- "?" look (user, 2026-11-12: "center the ?"): `#roller .roll .rhead .whybtn`, a grid with Arial (the serif "?" sat low
  and right). The id in the selector is needed: `#roller button { font: inherit; color: inherit }` outranks classes.

## Roller panel layout (roller.js, styles.css) — decisions
- User (2026-11-12): resize the rolls by dragging the border up/down, and a button to put the rolls left of the
  buttons, vertical. `#logGrip` (role separator, between #rollPick and #logHead; it draws the line #rollPick's border
  used to): drag up = taller (`#roller.log-sized`, `--log-h` on #roller: the buttons flex into the rest, min 60 px;
  the rolls 80 px up to what leaves the buttons 60 px), Arrow Up / Down 20 px (Shift 60), Home or double-click = the
  default (auto). `#logSide` (in #logHead, before Clear; icon shows the other layout) toggles `body.roll-side`: a grid,
  the rolls a column on the left (head beside the switch, the log beside the tabs and buttons), the buttons keep
  --roller-w. The grip is then the panel's left edge (col-resize; left/right drags and Arrow Left / Right set
  `--log-w` on <html>, 240 px up to what leaves the sheet 280 px; CSS `--log-col` clamps it again on window resize).
  `--roller-full` (the panel's width) replaces --roller-w for main's padding, #roller's width and the turn bar's right.
  Only at 761 px or wider (narrow screens: stacked, button hidden). localStorage 'roll-side', 'roll-log-h', 'roll-log-w'.

## Turn bar and spells on you (turn.js, effects.js) — decisions
- User (2026-10-31): "a live speed counter and attacks left per turn with a reset button for all", and in the effects a
  list of the spells on you (Haste or Longstrider from someone else). Then (same day): "more compatible with things like
  feline agility", move "this turn" somewhere else "so it looks much better and cleaner", and buttons for such features
  "wherever applicable". The tracker left the Effects tray for a bar docked at the bottom of the sheet area (full width up
  to the roller; header-like, red top border), with two cards (Move, Attacks) that stack when there isn't room; ▾ (next
  to "Turn") folds it to the counters + Dash (localStorage 'turnbar-folded'). Only with a sheet open. Dash group (user,
  2026-11-01): − | Dash ×N | +, the − always there and greyed out with no plain Dash to take back, the + always lit and
  the only way to add one; the middle is a counter (a span, not a button) of ALL Dashes this turn (features' too: their
  own buttons take those back), min-width + tabular numbers so ×0 ... ×99 keep the width (user disliked the width change).
  The bar's spacing was tightened so a Fighter 5 (Dash group, Difficult terrain | Action Surge) fits one row at 1300 px
  with the roller open.
- Move (not saved, reset on load): this turn's Speed = `effects.speed(sheet Speed + Ambusher's Leap 10)` (so Haste etc.
  apply), × 2 with Feline Agility (its own doubling on top of Haste's), 0 with Steady Aim (not with "Roving Aim" on the
  sheet). Total = Speed + Dashes × (Speed + 10 with Charger, 0 if Speed is 0) + feet from features. −/+ step = what 5 ft
  costs: +5 in Difficult terrain (the switch; none after a Dash with Speedy or with Freedom of Movement on you), +5 while
  Prone (crawling; 2024: 2 extra in Difficult Terrain); the button reads "−10". "Stand up −N" while Prone (own condition):
  half the Speed, then removes Prone (asks when there isn't enough left). Feline Agility: dimmed once used; "New turn"
  after a turn with 0 ft moved (and it not used) brings it back; pressing it while used asks "Use anyway"; not saved.
- Feature buttons (`FEATURES`, gold pills, shown only when you have the feature; pressed again = taken back): `dash`
  (Cunning Action 2+, Expeditious Retreat while on you / concentrating, Battlerager Charge 10+ while Raging), `attack` +1
  (Martial Arts, Light weapon = 2 Light weapon rows or 1 + Dual Wielder, Pole Strike, Hew, Horde Breaker (sheet text),
  Soulknife second blade, Goring Rush, Charge), `on` switches (Feline Agility, Ambusher's Leap, Steady Aim (also sets the
  'Steady Aim' state: Advantage, used up by the next weapon or spell attack roll via `effects.rolled`; asks if you moved),
  Difficult terrain), `use` = a Rest tab button (`resources.use`): Step of the Wind, Adrenaline Rush, Rabbit Hop, Large
  Form (`state`: pressed again ends it, no refund), Action Surge, Flurry of Blows, War Priest; badge = uses left, title =
  the action's text (`resources.action`). Pressed again, a used one runs rest.js's own Undo (passed in `turn.add`'s
  `undo`): uses, state and turn all back, the log line says "(undone)". rest.js ACTIONS add `feet`: Rage at Barbarian 7
  (Instinctive Pounce, half Speed), Second Wind at Fighter 5 (Tactical Shift), Rabbit Hop (5 × PB); species rows
  ('sp:Adrenaline Rush' Dash + Temp HP = PB, 'sp:Rabbit Hop', 'sp:Large Form' state) now have buttons.
- Typed movement: the number box sets feet moved = total − typed. Attacks = per Attack action
  (`attacks()`: max over classes of the table's `attacks` / an "Extra Attack" class or subclass feature at its level, a
  Warlock 5+ with "Thirsting Blade" on the sheet (12+ "Devouring Blade" = 3); not stacking) + effect `attacks.add`
  (Haste +1), capped by `attacks.max` (Slow 1), + the "+1" button ("−1" next to it while any are added). Pips: gold diamonds = left; click to use / give back.
  roller.js rollAttack counts each NEW weapon attack (not "Again", "Damage only", Cleave's extra attack, spell attacks);
  it never blocks a roll past 0. "New turn" resets moved, Dashes, used and added attacks, the switches and what features
  added, and calls `effects.startTurn()`.
- Spells on you: `SPELLS_ON` (~55 spells; summaries in our own words from the SRD 5.2 texts in spells.js, Crusader's
  Mantle / Compelled Duel from the 2024 PHB) with rules for speed (double / half / add / Freedom of Movement `free`: spell
  reductions dropped), AC (`add`, Mage Armor `base` 13 + DEX if higher, Barkskin `min`), attacks, d20 dice (Bless / Bane /
  Guidance, `sign`), weapon damage dice (Enlarge/Reduce, Crusader's Mantle), conditions (Hold Person = Paralyzed's rules
  + `incap`: asks about concentration like the conditions). `pick` = the caster's choice (ability / skill / list). Any
  other spell or typed name = a reminder (violet star, "No automatic effect"). The same spell again replaces the old one
  (2024: the same spell's effects don't combine). `mine` = you cast it: a concentration spell then lasts only while you
  concentrate on it (`concentrate()` prunes it; the tray's tick box or the roller's "It's on me too" after casting a buff
  sets it; a spell with a pick opens the form filled in). Bless / Guidance on you hide the roller's own Bless / Guidance
  chips (no double die). Spell entries' text is clamped to 2 lines; a click unfolds it.
- Speed order (changed for Haste): plain additions first, then halved / doubled (once each), then the additions that sit
  in a halving rule (Killing Marble legs "halved and −10 ft" keep their old numbers), 0 wins. Haste + Longstrider = 80.
- The tray's footer shows "AC x → y (names)" only when the AC actually changes. Damage parts with `sign: -1` subtract
  (rollDamage, partsText "− 1d4", damageView).

## Beyond the rules (script.js featureClaims/featWhy, beyond.js) — decisions
- User (2026-10-07): don't let a sheet claim what the character can't possibly have (any class, not only Fighter); the
  DM may have given it, so ask; if kept, it must be visible so the DM can spot cheating.
- Out of reach: feats below `minimum_level` (General 4, Epic Boons 19); Fighting Style feats when no class level gives the
  Fighting Style feature (data: a class feature whose choice category is 'fighting-style'); a class/subclass feature named at
  the start of a line in the feature boxes (features, features2, featsText, speciesTraits) when the character has that class
  below its level, or doesn't have any class that gets it (not for SHARED_FEATURES: Extra Attack, Expertise, Spellcasting ...
  that subclasses outside the data, feats or items also give); an unknown name tagged "(Fighter 9)" above the sheet's
  Fighter level; the character's own species traits of a later level. Unknown class/level = not checked. Spells are not
  checked (scrolls, items); casting them without a slot already asks "Cast anyway" and the log says so.
- Default: does nothing (feats left out of `character.feats`), no warning on the sheet. The question (window.ask) comes
  250 ms after a change, never while a sheet box has focus (focusout re-checks), one question for all new items (tick
  boxes when several). Primary button = Ignore. Keep -> " [DM allowed]" right after the name (visible in the PDF; the app
  reads the mark as the decision, so deleting it un-keeps). Ignore -> `sheetState.beyondIgnored`. Escape -> not asked again
  until a PDF is opened. Answers are one Undo step; after Undo/Redo nothing is re-asked.
- Kept feats used by a roll add a `.note.beyond` line to the log entry (roller.js `beyondLine`; attackSetup collects
  `used`: featBonus, Charger, Unarmed Fighting, GWF, notes, Weapon Master mastery, Archery; Elemental Adept on spells; War
  Caster on concentration saves). Kept class features have no automation, only the mark.

## Rests and resources (rest.js) — decisions
- Spell slots (user's spec): casting never uses a slot by itself; the log entry gets "Use a level N slot (x left)" (then
  "Used ... · Undo"). No slot left at that level (or none at all, e.g. a Fighter) -> ask first: Cancel / "Cast anyway"; the
  entry then says "No level N slot left: cast anyway." Only with a sheet loaded. "Again" never offers a slot. Smites
  (`time` says "immediately after hitting") use a slot per extra-damage roll (also when toggled on an attack card); Hex,
  Hunter's Mark, Divine Favor get a Cast button that uses the slot, their damage rolls don't. Every levelled spell card shows
  slot buttons up to 9 (empty levels crossed out) and "Level N slots: x of y left".
- Totals: the sheet's slots box, else `calc.slotsFor` from the classes. Used: the `slotsExpended1..9` box when the sheet has
  one (classic WotC sheet: "SlotsRemaining 19-27" is the box PRINTED "Slots Expended", checked against the real PDF;
  read and written as a number, empty = 0, sheetState ignored for that level), else the official sheet's expended
  checkboxes (ticked in order) + `sheetState.slotsUsed` overflow, else sheetState only. The user asked for this
  (2026-10-04: typing expended slots on the sheet must be read and written).
- Class features: `RESOURCES` in rest.js (id, class, from level, max from the class table row, back: short / short1 (one
  back on a Short Rest) / long). Includes Lucky's Luck Points (PB), Tireless (Ranger 10), Wholeness of Body (Open Hand 6).
  Nothing is spent automatically (the Rage chip, a rider toggle etc. don't touch the counters: user rule, never change
  state on their behalf); spending is always a click of the user's (pips, the buttons below, the log's "use" lines).
  Subclass uses have `sub: 'Battle Master'` (shown only when the sheet names that subclass, from the subclass level):
  Superiority Dice, Psionic Energy Dice (Psi Warrior, Soulknife), Arcane Shot, Despairing Strike Dice, Warding Flare,
  Healing Light, Bladesong, Portent rolls ... Artificer (Tinker's Magic, Flash of Genius) and Blood Hunter (Blood
  Maledict incl. the Ghostslayer's +1, Brand of Castigation) are class rows. Species traits with `uses` follow them
  (id 'sp:<trait>', from the trait's character level). Pact slots on a Short Rest use `calc.pactOf`
  (Warlock and/or Profane Soul).
- Uses written on the sheet (user, 2026-11-02: "use the second window of the class features to track that", then "find a
  suitable place on the 2014 sheet too"): `TRACK_BOXES` = features2 (official: Text55, the second Class Features column;
  level up only writes the first) or attacksText (classic: "AttacksSpellcasting", page 1 under the attack rows; nothing
  else writes there), multiline only. One line per resources() row, "Focus Points: 3 of 5 left (Short Rest)" (`trackLine`:
  die notes like d8 kept, back = Short Rest / 1 back per Short Rest / Long Rest, pools "HP left"). The LINE is the truth:
  resources() reads it (`trackRe`: "Name: N" at a line start, `\b` so "Second Wind: 1d10 ..." isn't a count; "of M" =
  the max it was written with, so spent uses stay spent when the max grows), writeUsed() rewrites it (and drops
  sheetState.used[id]); sheetState.used is only the fallback. `trackText` removes the rows' lines and puts them back
  together where the first one was (first time: at the top, an empty line, then the box's other text); lines of features
  not in the list (class box mid-typing) are left alone. `syncTrack` on character-change (not while a sheet text box has
  focus) and on a sheet box's 'change' (fires before focusout, so the rewrite joins that box's Undo step): every write
  joins the step that caused it, so Undo/Redo states are already in sync and replay never writes. On sheet-loaded
  (`moveUsed`), a PDF saved with sheetState.used gets its lines (written by the load's first refresh, before the history
  reset and the saved stamp: no Undo step, no unsaved dot) and those ids leave sheetState.used. Same-name rows get the
  class (or species) in brackets ("Channel Divinity (Cleric)", also two Psionic Energy Dice). ACTIONS read the spent
  count through resources(), never sheetState directly. The scan of all resource names for feat/spell names found only
  known look-alikes (Sentinel at Death's Door, Glorious Defense) and AMBIGUOUS spell words; Guiding Bolt (Star Map),
  Misty Step, Faerie Fire, Evard's Black Tentacles lines name spells the feature does cast.
- Spending uses (user, 2026-10-31: "allow the monk to use his points to do shi and also track attacks in the attack
  counter, do this for all classes applicable"; "maybe rest or spells" -> the Rest tab): `ACTIONS[resource id]` in rest.js
  (schema in its comment) = small gold buttons under each feature row (cost badge; dimmed when short). A click: asks what
  it needs (options via window.ask buttons; Lay On Hands = a number box, default the HP you're missing; slots for Font of
  Inspiration / Font of Magic; Indomitable = the ability) -> not enough uses = ask, "Use anyway" keeps the count -> asks
  about concentration (Rage `ends`, `cast` Hunter's Mark / Darkness) -> ONE transaction (uses, `refill`, slots, `state`,
  concentration) -> `turn.add` (attacks: Flurry 2/3, Action Surge = per Attack action, War Priest 1; dashes:
  Step of the Wind, Action Surge "Dash", Adrenaline Rush; feet, see "Turn bar") -> a log entry (title + pick, tag "Focus Points −1 · Bonus Action", rolls, save
  DC, text, a line "…: 1 used, 9 of 10 left. +3 attacks this turn." with Undo = everything back incl. the turn).
  Healing / Temp HP never written by themselves: `hpLine` buttons "Heal yourself: HP 50 → 64" (capped at max) / "Set your
  Temp HP to N" (not when you have as many), each with Undo. "Again" rerolls the dice without spending (no Again without
  dice). Indomitable rolls `roller.save(..., bonus = Fighter level)` and puts the line on that entry. Covered: Rage,
  Persistent Rage, Bardic Inspiration (+Lore's Cutting Words / Peerless Skill, Font of Inspiration's slot), Channel
  Divinity (Divine Spark, Turn Undead + Sear Undead, Life / Light / Trickery / War options; Paladin: Divine Sense,
  Devotion / Glory / Ancients / Vengeance), Wild Shape (Temp HP = level, Moon x3), Wild Companion, Land's Aid, Starry
  Form, Wrath of the Sea, Second Wind (+ Tactical Shift note), Tactical Mind, Action Surge, Indomitable, the Monk's Focus
  options (incl. Deflect Attacks free, Redirect, Superior Defense, Mercy / Shadow / Elements / Open Hand), Uncanny
  Metabolism, Wholeness of Body, Lay On Hands (+ Cure Poisoned 5), Favored Enemy, Tireless, Innate Sorcery (+ Sorcery
  Incarnate 2 SP), Metamagic (the options the sheet names, else all), Font of Magic both ways (a created slot only
  restores a spent one; above the maximum it asks and spends the points only), Magical Cunning (half the Pact slots,
  round up), War Priest, Battle Master maneuvers (the sheet's, DC 8 + STR/DEX + PB when the text says save), Psi Warrior /
  Soulknife die uses, Samurai Fighting Spirit, Bladesong, Healing Light / Warrior of the Gods / Balm (how many dice).
  After an attack (roller.js): a toggled rider that spends a feature (`RIDER_USES`: Superiority Die, Psionic Strike,
  Despairing Strike, Hand of Harm, Deft Strike, Dreadful Strike, Psychic Blades, Touch of Death, Arcane Jolt) gets a
  `useLine` button; a Monk 5+ hit with an Unarmed Strike or Monk weapon (Simple melee, Martial melee Light) gets
  "Stunning Strike (1 of N Focus Points)" -> DC 8 + WIS + PB text. Not on "Again", not on a nat 1.
  States (effects.js `STATES`, own effects by name, `source: 'feature'`, a diamond dot): Raging (Adv STR checks/saves; the
  attack cards' Rage chip defaults on while it's there), Dodging and Fighting Spirit (`turn: true`: "New turn" removes
  them), Innate Sorcery (rule `spell: true` Adv), Sacred Weapon (+CHA weapon attacks), Peerless Athlete, Bladesong (AC
  +INT, +10 ft, Acrobatics Adv), Steady Aim (`turn`, `once: 'attack'`), Large Form (Adv STR checks, +10 ft), and reminders
  (Wild Shape, Starry Form, Superior Defense, Vow of Enmity, Elemental Attunement). They can be typed in the tray's "+ Add"
  too (datalist "Class feature").
- Hit Point Dice: total from class levels (else the Hit Dice text); spent in the official sheet's box (Text18) + per-die map
  in sheetState. Classic sheet (hitDiceTotal "HDTotal" AND hitDice "HD", no spent box): HD = the dice LEFT ("3d8",
  "3d8 + 2d6" or a plain count, written back in the same style; all spent = "0d8"), as levelup.js already treats it;
  text it can't read ("d8", dice the classes don't have) falls back to sheetState. Other sheets: sheetState only.
- Sheet damage text "1d6/8 -1" or "1d6/1d8" (versatile written on one line): roller.js parseDamageText keeps the first die
  (the user's sheet had it; "/8" used to count as +8).
- Rest window = level-up window styles, draggable, tick-box review, Apply = one transaction, then a note until Close.
  Short: roll Hit Point Dice (die + CON, min 1, × to take back), short/short1 features, Pact slots; Arcane Recovery
  (biggest spent slots first, budget ceil(Wizard level / 2), none 6+) and Sorcerous Restoration are offered UNTICKED
  (optional uses: `off` rows start unticked, `R.seen`). Long (2024 rules, checked on D&D Beyond): HP to max, Temp HP cleared,
  all Hit Point Dice back, all slots, all features, Exhaustion -1, official death-save boxes cleared, "End concentration on X"
  ticked when its duration <= 8 hours; a note at 0 HP (needs 1 HP to start).
- Weapon Mastery (roller.js): switch "Mastery: X" on the attack card when a class has weaponMastery or the Weapon Master
  feat. On by default unless the sheet has a line mentioning "master" that names weapons and this one isn't among them.
  Log line per mastery: Graze (ability mod damage on a miss; "missed" on a nat 1), Topple (DC 8 + mod + PB), Sap / Slow /
  Push / Nick reminders; Vex: "It hit: Advantage next" sets `state.vex` -> the next weapon or spell attack roll gets
  Advantage (withEffects `more`), shown on cards with "Drop it"; Cleave: button rolls a second attack ("X (Cleave)") whose
  first damage part loses a positive ability modifier.

## Sheet maker (maker.js) — decisions
- User's choices (2026-10-04): offer the classic 2014 sheet (like their Arxen sheet) and the official 2024 sheet (our own
  design later, not a priority); build level 1, then Level up per level up to the starting level; 2024 starting
  equipment packages in the data; all 16 PHB backgrounds.
- The maker only does what needs no feat/feature pickers; everything with pickers is Level up's first-level mode, so both
  share one engine. Maker steps write (one `sheet.transaction('New character')`): identity, scores (classic: the MODIFIER
  goes in the big box named "STR" and the score in the oval "STRmod", as on the user's sheet; sortAbilities then swaps
  fieldOf), background name + its skill ticks, species "Elf (High Elf)", size, speed (+5 Wood Elf), AC (armor + DEX cap,
  Shield, Barbarian/Monk Unarmored Defense), equipment (packs expanded), gold, languages (+ background tool: official
  boxes, else classic Proficiencies box), details (classic boxes; official Appearance / Backstory & Personality boxes),
  attack lines (weapons found in the items, as many as the sheet's rows), and fills every save/skill/Initiative/Passive box
  still empty (a +0 doesn't propagate on a blank sheet). XP = the minimum for the starting level unless typed.
- Hands over `picks`: `'sp:<lineage feature>'` = { name, ability } (default ability = the class's casting ability),
  `'mc:tools'` = the Monk's tool chosen in the equipment step.
- Standard array starts as "Standard Array by Class"; picking a value swaps it with the ability that had it; rolls are
  placed by the class's priority; point buy starts from the class array (exactly 27). Background bonus defaults: +2/+1 to
  the class's top-priority abilities among the background's three.
- Species step: the search sits at the TOP (user, 2026-10-29: results appeared below a search at the bottom, out of view):
  empty = the free rules' species and the Aasimar as cards; typed = every species matching by name, alias or book, ranked
  (name starts with it, a word does, a name holds it, the book does; free rules first), 30 shown + "N more match"; the
  chosen one stays as a card below (`.mk-chosen`). Full ones with size/Speed, brief ones "Names only". Brief species:
  allowed, with a warning (no size/speed/traits rules).
- Info (user, 2026-10-29: "a small information window about each thing", below the title or a drop button on its right;
  the drop button was chosen: no hover flicker, works on touch): class, background and species cards have a ▾
  (dialog.js aboutCard) dropping down data/summaries.js's `summary` + class: level 1 features and subclass level;
  background: its feat and the feat's summary; species: every trait with its text (brief: only the book's name). Opening
  it doesn't choose the card. Level up shows the same on Level 1's class cards and the summary under the multiclass picks.
- Height / weight / lifespan (user, 2026-10-29; Lifestyle was looked at and dropped): Details' Height placeholder = the
  chosen size's range (species `heights`, else its `table` for its own size, else the plain size range), Age placeholder =
  the lifespan, a `.mk-body` block under the boxes: height line, weight chips Lighter/Average/Heavier for the typed height
  (`inchesOf`: ft/in, cm, m; none typed = the middle of the range) = the table's min/avg/max multiplier scaled by height
  squared (constant multiplier: x0.85 / x1.15; no table = a human build, said so), and the lifespan line. Typing a height
  redraws only `.mk-body`. Tables and ages are from Claude's knowledge of the 2014-era books; the table rows were checked
  against a public list of D&D Beyond's height/weight rows (2026-10-29); the ages weren't checked (species without a
  confident age have none: "ask your DM").
- Custom background (user, 2026-10-30: "set the main three stats yourself, starting equip, origin feat", and "look it up on
  D&D Beyond" meant: research how it works there, no button). Rules = 2024 DMG p. 55 "Creating a Background" (read on
  Roll20's free compendium page): three abilities (+2/+1 or +1 x3 as any background), one Origin feat, two skills (needn't
  match), one tool, equipment worth 50 GP incl. unspent gold, no Martial weapons or armor. D&D Beyond's builder: its Custom
  Background is the 2014 kind (no ASI/feat; forum thread 210323, no staff fix). A "Custom background" card after the 16
  (M.bg = CUSTOM; its ▾ lists those rules), its form below (`customForm`): name, three ability chips (a 4th click drops the
  oldest), Origin feat select (type 'origin' by book, or "Another feat" typed; Magic Initiate list chips), two skills, a tool
  (tool kinds + `otherTools` or typed), option A items (lines or commas outside brackets) + gold left over; option B = 50
  GP. `notForBackground`: Martial weapons / armor / Shield in the items -> a warning (form + Review), not a block. `bg()` returns `customBg()` shaped like DND.backgrounds (`custom: true`), so every step and write() work as
  before. Blocking problem: not exactly three abilities; warnings: no name/feat/tool, < 2 skills. create() passes
  `background` to Level up, whose `bgData()` (L.bg, else C.backgroundData) gives the Origin feat (a feat outside the data
  = "Other feat" with its name), Magic Initiate's list and the skills fallback.
- The button lives in #pages, so it disappears once a sheet is open (F5 to make another).

## Level up (levelup.js) — decisions
- ▾ info (user, 2026-10-30: "the dropdown info on pretty much anything that cannot fit its description in one line"):
  `about(id, label, info, el, redraw)` -> dialog.js aboutCard, open ids in `L.about`. Compact cards (feats, subclasses:
  `onePick({ about: prefix, redraw })`; opening also un-clips the text) add featInfo (prerequisite, ability increase,
  repeatable, book) / subInfo (first features' text, later names, book). `multiPick` items take `info`: list items,
  invocations (+ Needs, Repeatable), metamagic are clipped at `CLIP` = 90 chars (`small.clip`, hidden while open). Spells:
  casting line + text; the list only refills (keeps its own scroll). Class cards: next level's features with text;
  multiclass options: summary + multiclassing rules. Maker: equipment options with packs list their contents.
- New character's level 1 (`L.first`: no class on the sheet; `start(opts)` from the maker, or the header button on a
  classless sheet): full class proficiencies (saves, armor, weapons, tools + `toolChoice` via 'mc:tools', skills via
  'mc:sk' with the class's count), HP = Hit Die max + CON (no roll), Max/Current HP and both Hit Dice boxes written, PB box
  filled, Class box "Cleric 1" (official: "Cleric" + Level box), spellcasting class box, the background's Origin feat as
  a feature ('origin', preselected), species level-1 traits incl. 'lineage' choices (lineagePick). `fixedClass` hides the
  Class step. `target`: after Apply a "Level N of T →" button starts the next Level up directly (and "Stop here").
- Button asks first (confirm box), then the window. It is not modal and can be dragged by its title bar (`window.draggable`
  in dialog.js keeps the bar on screen; uses offsetLeft/Top, not the bounding box, which moves during the pop-in animation).
  Apply runs inside `sheet.transaction`, so one Ctrl+Z takes the whole level up back.
- Nothing is written until "Apply to sheet" on Review (user's wish). Review lists every change as a tick-box row grouped
  Level / Hit Points / Ability Scores / Proficiencies / Spells / Features / Class numbers (info) / Still to choose (warnings).
  After Apply the window stays open as a note (✓ applied, – skipped) until Close; rows and steps are frozen at apply time.
- `changes()` rows: `{group, id, label, from, to, note, apply(ctx), order}`; Apply runs ticked rows by `order`: class/level (10,
  PB and everything proficient follows by propagation) -> Max HP (20) -> Hit Dice (25) -> scores (30; CON adds 1 HP/level via
  the hpMax rule) -> skills/saves (40, Expertise 41, Jack of All Trades 42) -> speed (45) -> current HP (60: +the Max HP rise)
  -> proficiency text (70) -> spells (80, swaps 81) -> slots (85) -> spellcasting boxes for a first caster class (86) -> feature lines (90).
- HP: fixed value pre-selected, Roll button (re-rollable, user prefers no limits), min 1, + Dwarven Toughness, + Draconic
  Resilience (+class level when gained, +1 later). Current HP rises with Max HP (own tick box).
- Multiclass: any class can be picked; unmet 13+ requirements show a warning but don't block (DM may allow). New class gets
  multiclass proficiencies (skills/tools pickers), its level 1 features, its Hit Die, and per-level HP (not max).
- Feat choices list General + Origin feats (2024: "any feat you qualify for"), Epic Boons at 19, "Other feat" (typed name)
  for non-SRD feats. Prerequisites grey a feat out. ASI default = +2 to the class's main ability.
- Subclass: any subclass in the data, or "Another subclass" (typed name; its features become a "add it yourself" note).
  Found on the sheet by script.js subclassOf (see "Subclasses" above); if not found at a subclass level, asked.
  Without a Subclass box the name goes into the Class box: "Fighter 3 (Champion)".
- Spells: new cantrips/prepared = class table difference; max level = highest slot of that class's own table (pact level for
  Warlock); Bard 10+ also Cleric/Druid/Wizard lists; Wizard adds spellbook spells (a spell may be both in the book and newly
  prepared); one optional cantrip swap and one spell swap per level; always-prepared spells (subclass, Paladin's Smite...,
  species lineage spells) are added; Circle of the Land spells are not written (they change each Long Rest). New spells go in
  a free line of their level's block, else any free line. Slot boxes shift by the table difference (multiclass caster levels
  added, half casters round up; Pact slots added to their level's box).
- Text lines: features -> Features box ("Name (Fighter 5): text"); feats -> Feats box on the official sheet; species traits ->
  Species Traits box (these three with an empty line between entries: user found the box hard to read, and PDF text
  fields can't be bold; text already there is left alone); weapons/tools/languages -> their official boxes, else Proficiencies; armor -> official armor checkboxes.
  A choice not made writes nothing (listed under "Still to choose"). Sheet text uses no → / ✓ (WinAnsi).
- Weapon Mastery counts come from `weaponMastery.countByLevel` (Rogue/Paladin/Ranger have no table column for it).
- Feats: FEAT_CATS lets general/epic slots take origin and dragonmark feats too. Origin slots don't take Dragonmark feats (a D&D Beyond moderator: they aren't Origin feats; they come with the dragonmarked house backgrounds). The picker has search + a book filter
  (`L.ui[f.id]`; the list refills without a full render so the search box keeps focus). Prerequisites checked: level,
  ability (`any` = one of), Spellcasting, armor training (`hasArmor`: official armor boxes, else classes' `armorTraining` /
  multiclass armor, armor feats on the sheet, Proficiencies text; no class = yes). Feat sub-picks use ids `f.id + ':sk'
  (skills) ':sx' (skill or Expertise) ':ex' (Expertise) ':dt' (damage type) ':wm' (mastery) ':tools' ':fs' (feat spells)`.
  Tough: +2 per level on the sheet, +2 x level when taken; Boon of Fortitude +40; feat `grants` go through collect().

## Testing
- The Bash tool's sandbox stops headless Edge (empty output): run the tests from the PowerShell tool.
- `python tests/run.py` (or `run.py marble|roller|derived|levelup|official|sweep|subsweep|subclasses|species|speciessweep|heal|feats|concentration|rest|maker|beyond|ui|turn|actions|uses|guide|why|panel|prepared`).
  prepared.test.js: a Wizard 3 on the real classic sheet (the bar, the section, ticks in the Prepared circles, Bless always
  prepared from Magic Initiate's line, Undo / Redo, the "Not prepared" fold, casting an unprepared spell: Cancel /
  "Prepare it, then cast" / a Ritual's "Cast anyway", 7 of 6, Bless's circle ticked with the first mark (one Undo), the
  question after a Long Rest (Choose opens the section, Not now, none after a Short Rest), the download), its level up
  to 4 (new prepared spell marked, spellbook ones not, a stale circle cleared; Undo), a new Wizard 1 (the 4 prepared
  marked), a Cleric 1 on the real official sheet ("Prepared" / "Always prepared" (Magic Initiate's "; Sleep") in the
  Notes boxes, a note kept, typed "prepared", "Preparation"; "Cantrip" written, typed, taken out, erased, an unknown
  name, Undo / Redo, a sheet opened with cantrips), a Paladin 5 (swaps after a Long Rest, the red note and bar, Undo;
  the count back from the downloaded PDF, "Count from now" + Undo / Redo), a Sorcerer 5 ("since you opened the sheet",
  no unsaved dot; a count from another day kept with its date), a Sorcerer 5 / Bard 1 (each class its own count, Bard 2
  by level up keeps the Sorcerer's, Thunderwave on both lists, Undo of the level up), and a pdf-lib sheet without boxes
  ("Bless (prepared)", kept on a swap). Its `typeIn()` sends input, change and focusout (one Undo step per box, as a
  real browser). It needs `// budget: 150000` (run.py: more virtual time than the default 60 s; four downloads).
  why.test.js: the log's "?": a Barbarian 5 (no "?" on Rage, Greataxe numbers matching the sheet + Rage Damage, open /
  close, Advantage from the log, a Handaxe +9 vs the rules' +7, a Longsword +1 worked out, Raging + Poisoned cancelling,
  Athletics / Stealth Expertise / Perception "something else", a worked-out STR save, What to roll, Fireball's DC and a
  level 5 slot, Fire Bolt at level 5, the Dice tab), then a Fighter 5's Second Wind and Indomitable's bonus.
  panel.test.js: the "?" style, the grip (drag with PointerEvents, limits, Arrow Up, double-click), the column view
  (layout, the sheet's padding, the left-edge grip, its width limit) and back. It asks for a 1400 x 700 window: run.py
  reads a line `// window: W,H` in a test file (the default headless window is 756 x 488, narrow: no column view).
  Measure the panel with its slide-in transition off (it is still moving right after the page loads).
  guide.test.js: "What do I need to roll?": the switch, a Fighter 5's attack (nothing rolled, d20 + 7, 1d8 + 4 and the
  crit line, still counts on the turn bar, Advantage / Disadvantage from the log, Damage only, Critical damage, Great
  Weapon Fighting's hint), Fireball (DC, half), Magic Missile's one line, a check, a save, a concentration save's total
  box (reports what you type), the Dice tab (kh3), Second Wind's heal box -> Heal yourself, and off again (rolls). Tests build their own PDF with pdf-lib, drop it in, force dice via a
  patched `crypto.getRandomValues` (`forced = [values]`), capture downloads by patching `URL.createObjectURL`.
- `tests/official-2024-sheet.pdf` = the blank official sheet (from the Basic Rules index page); official.test.js reads it with
  XHR (works with --allow-file-access-from-files), fills a Wizard 4 and levels it.
- concentration.test.js: casting/switching/Undo, conditions, tray form, damage saves (incl. Again), 0 HP, Rage, marble head 10.
  turn.test.js: the bar (not in the tray, --turnbar), movement (−5/+5, typed, Dash and taking it back, floor 0), attacks (Fighter 5, roller counts, Again / Damage only don't,
  pips, +1 / −1, New turn, Thirsting Blade, Valor Bard, no Speed box), feature buttons (Action Surge from the bar and taken
  back, a Tabaxi Rogue's Feline Agility / Cunning Action / its recharge and question, Steady Aim's Speed 0 + Advantage used
  up + question, Difficult terrain, crawling, Stand up, Charger + Speedy, two Light weapons, Ambusher's Leap, Martial Arts,
  Flurry / Step of the Wind from the bar, Instinctive Pounce, Adrenaline Rush, Large Form, Expeditious Retreat, folding),
  spells on you (Haste / Longstrider / Slow / Freedom of
  Movement numbers, AC line, DEX save Advantage, replace + Undo/Redo, Bless / Bane dice and hidden chips, Guidance's skill,
  Reduce damage, Hold Person asking about concentration, reminders, the Effect tab's link, "I cast it on myself",
  "It's on me too" incl. a spell with a pick). Log lines from "It's on me too" are `.self-line` (tests find `.conc-line`).
  actions.test.js: the Rest tab's feature buttons: a Monk 10 (button list and badges, Flurry +3 attacks and its Undo, Step
  of the Wind's Dash, Patient Defense's Dodging + Temp HP button, Advantage on DEX saves, New turn ending Dodging,
  Stunning Strike from the attack log, "Use anyway", Uncanny Metabolism + Heal yourself, sheet Undo/Redo), Fighter 9
  (Second Wind, Action Surge's pick, Indomitable's save +9, Battle Master maneuver from the sheet, Superiority Die rider
  line), Barbarian Rage (concentration question, Raging, the Rage chip on, STR Advantage, Undo), Lay On Hands (amount),
  Sorcerer (Metamagic, both Font of Magic ways, a slot above the maximum, Innate Sorcery on spell attacks only), Cleric
  (Divine Spark, Turn Undead + Sear Undead, Again without spending), Ranger (Hunter's Mark concentration + Undo). In a full
  run species.test.js once stopped at 36 of 42, and subclasses.test.js once at 25 of 75 (headless time budget under load;
  alone they pass, and the next full run did too): run it again alone.
  uses.test.js: feature uses on the sheet: a Monk on the real official sheet (lines above your own text in Text55, spent
  from a pip / Flurry of Blows, "Focus Points: 2" typed, Undo/Redo, Monk 6 keeps 3 spent, Short Rest, the download, an
  older PDF's sheetState.used moved to the sheet without an unsaved dot) and a Fighter on the real classic sheet
  (BLANK_SHEETS.classic via a script tag; Attacks & Spellcasting, a "1d10" line of your own left alone). Its `type()`
  also fires 'change' (a real browser does when you leave a changed box; the lines sync on it). The big official PDF's
  download is waited for with wait(50), not yieldTask (that ran out the headless budget).
  rest.test.js: slot use from the log / pips / "Cast anyway", Rest tab, Short Rest (Hit Point Dice, Arcane Recovery), Long
  Rest (slots, Exhaustion, concentration), Undo/Redo of rests and of a stat change (Ctrl+Z/Y), a later tray change as its
  own step, Fighter features, unsaved dot, classic "Slots Expended" and Hit Dice boxes read/written, "1d6/8 -1" damage. roller.test.js also covers Weapon Mastery (Graze, Vex, Cleave, mastered list);
  marble.test.js "An hour passes"; official.test.js slot boxes, Hit Dice spent box, undoing rests and the level up.
- A Fighter casting from the Spell tab now gets the "no slots, cast anyway?" question: tests answer it (`castAnyway`).
  heal.test.js: Life Domain healing. feats.test.js: feat/species data counts, reading feats/species off a sheet (incl.
  look-alike text), roller feats (GWM, Dueling, Piercer crit, Tavern Brawler, Elemental Adept, War Caster), level-up feats
  (prerequisites, search, Tough HP, Resilient, Speedy, Fey Touched spells, an `unsure` feat).
- maker.test.js: the button, both sheets with pictures, an Elf Cleric on the classic sheet (array swap, equipment/AC,
  details, every box written, Level 1 with skills, Divine Order, Magic Initiate (Wizard), lineage ability, spells) and a
  Human Monk 3 on the official sheet (PHB background + tool, size, point buy, 4d6 rolls, Monk tool -> 'mc:tools',
  Versatile feat, the Level 2 / Level 3 chain) and a Dwarf Fighter with a custom background (no link out, three abilities, no Dragonmarks among Origin feats, the Martial weapon / armor warning, a typed Origin feat reaching Level 1 as \ The Elf's Details: height/age/weight placeholders, weight chips by typed height.
- beyond.test.js: out-of-reach feats/features/tags/species traits, the question (tick boxes, Keep, Ignore, Escape), the
  marks, the roll-log line, Undo/Redo, asking only after you leave the box, the PDF, Fighting Style (Paladin 1 vs 2), no
  class = no check, windows opening at the top. A test that loads a sheet with out-of-reach things must answer the question
  (it also matches `.ask`). sweep.test.js also checks a level up never writes anything out of reach.
- levelup.test.js: named sheets (ASI, Dwarf HP, mastery, rolled HP, Wizard spells/slots/swap, multiclass Wizard and Rogue,
  cancel) + a synthetic official sheet. sweep.test.js: every class 1 -> 20 and multiclassing into every class, apply, no errors.
- subclasses.test.js: subclass cards + book filter, Battle Master maneuvers (lines, synthetic pick at 7, greyed known ones,
  resource), Champion crit from the Class box, Eldritch Knight spells/slots, multiclass third-caster and Profane Soul pact
  math, "Blood Hunter 3 (Ghostslayer)" next to a Hunter Ranger, Blood Hunter 2 (four styles, rites greyed below 14, the
  rite in the roller, Blood Maledict resource), Profane Soul spells and pact slot, Vestige Spells picked and read back,
  Artificer level 1 and plans, Knowledge Domain Expertise, a Wizard savant pick, Psi Warrior rider and dice, a Blood
  Hunter level 1. Divine Soul (Cleric list, Law -> Bless, Favored by the Gods); 2014 subclasses: short names (Kensei, Hexblade,
  Chronurgy, Wild Magic ...), the ▾ note, a Swords Bard's Dueling within the rules, Hexblade expanded spells (name-only
  Branding Smite written) and curse rider, Genie kind spells picked and read back, Rune Knight runes, Reaper, Scout
  Expertise, Storm Aura's keepText line. subsweep.test.js: every non-free subclass (122) picked at its level, then levelled through every level
  where it gains something (all levels for casters/savants), every pick filled; no errors, reads back, nothing beyond
  the rules (~70 s).
- species.test.js: species data counts, spell names in trait/feature text (Darkvision, later levels, longer names), the maker's species step (cards, search by name/book, names-only warning, Tortle /
  Warforged AC), a Githyanki Fighter's first level (ability chips, trait lines, Mage Hand, Jump at 3), Kobold Legacy's
  `if` parts, Hare-Trigger initiative, Tabaxi claws, Bugbear/Giff/Goliath switches, Half-Orc crit, Rest tab species uses,
  "Elf (Shadowmoor Elf)", Tireless not out of reach. speciessweep.test.js: every species with rules as a new Fighter,
  levels 1, 3, 5, every pick filled: no errors, traits written, spells on lines, nothing beyond the rules (~10 s).
  A test's own top-level `function levelUp` would replace window.levelUp: don't name helpers after app globals.
- ui.test.js: ▾ on the custom background card, equipment packs, a feat (Tough, not chosen), a spell (list keeps its scroll), a multiclass option (spans the row), the next class level, a clipped invocation; summaries for every class/background/species with rules, nothing switching the custom scrollbars off, the
  maker's ▾ cards (class, background, species incl. names-only), the species search at the top (ranking, 30 + note, the
  chosen card), Level 1's class ▾, the multiclass summary, a feat search moving up (and staying put on fewer results, no
  jump on a pick), a Wizard's last spell search with no results (room added, gone on another step), sheet suggestions
  opening above a box near the bottom.
- Debug helpers kept in the session scratchpad only: tools/probe.py (a test page with an error hook before the first
  script; prints page errors) and tools/shot.py (screenshot after a JS snippet). Don't edit index.html to probe.
- Headless virtual time races ahead while the browser waits for real work (reading a dropped file, pdf.js): waiting with
  timers runs out, so wait for a PDF load by yielding with MessageChannel messages (see `loadSheet` in levelup.test.js).
  run.py retries once when the browser hands back an empty page.
- Headless gotchas: screenshots after scrolling come out blank/offset (use a tall window + `scrollTo(0,0)` or zoom out);
  focus is lost on screenshot, which closes the autocomplete list. tools/shot.py passes --hide-scrollbars (shotbars.py
  doesn't). The test window is only 488 px tall (a sheet's top boxes can sit below it). A smooth scroll starts but never
  finishes: ui.test.js patches `Element.prototype.scrollTo` to scroll at once.

## Environment gotchas (Windows)
- Bash tool: heredocs containing apostrophes sometimes fail ("unexpected EOF"), and backslashes in them can be lost
  (`\\` -> `\`, `\s` -> `s`) -> write a .py/.js/.html file with the Write tool, then run it. `python` may hit the Windows
  Store stub (exit code 49), in Bash and (since 2026-11-02) in PowerShell too: use `/c/Users/krist/AppData/Local/Python/bin/python`
  (PowerShell: `& "C:\Users\krist\AppData\Local\Python\bin\python.exe" tests/run.py`).
- Don't `git checkout` a file to undo a probe edit: it also drops your own uncommitted changes to it.
- No node/deno; Python has no PIL. Edge: `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`.
- pdf-lib text must be WinAnsi: replace − → ✓ etc. before `drawText` (see `pdfText`/`clean`).

## User preferences
- No limit on rolling; every roll repeatable with Advantage/Disadvantage. Wants it to look "cool" (keep dark red/gold style).
- Suggest simpler alternatives when a spec is complicated, but build it if it's workable.
- Never block the user or change state on their behalf: warn and ask (with a "do it anyway / keep" choice). They may
  just be trying things out while waiting for their turn.
- Times in 24-hour format (roll log uses `hourCycle: 'h23'`).
- Browser-default widgets that look out of place on the dark theme bother them (scrollbars): style them to match.
- Wants to see changes before they hit the sheet: a draggable note window listing them, with Apply / Cancel (level up).

## Open items
- Level up, not done yet: Magic Initiate's spellcasting ability isn't asked; swapping an invocation / Magic Initiate spell
  on level-up isn't offered.
- Prepared spells, not done: preparing a spell that isn't on the sheet (a Cleric's whole list) means writing it on a line
  first; the limit is one sum for all classes (not per class's own list); a class typed into the Class box isn't
  counted until the sheet is opened again (or a rest / level up in the app); a Cleric's / Druid's / Wizard's "change
  any" happens at any time without a note (only after a Long Rest by the rules).
- PHB-only spells (Toll the Dead text/rolls) are still outside the data (subclasses write their names only).
- Subclasses, not done: companions (Beast Master, Steel Defender, Eldritch Cannon, Vestige, Reanimated Companion) are
  text only (no attack cards); Circle of the Moon's CR limit/AC/Temp HP aren't applied to Wild Shape; mutagens and
  Lycan hybrid AC/resistances aren't effects; the Crimson Rite's HP cost isn't rolled; Arcane Shot / maneuver effects
  are text; the Profane Soul's "spells known" are counted as prepared; Mystic Focus / Arcane Recovery-like slot
  trades aren't offered on rests; Hemocraft = INT (WIS variant not modelled); Replicate Magic Item's items aren't tracked.
  2014 subclasses: companions/summons (Drake, Wildfire Spirit, Dancing Item, Echo, Specter, Tentacle) and natural
  weapons (Path of the Beast, Radiant Sun Bolt, Battlerager spikes) have no attack cards; CHA weapon attacks (Hex
  Warrior), INT/CHA/PB to Initiative (Tactical Wit, Temporal Awareness, Rakish Audacity, Aura of the Sentinel), the
  Hexblade's 19-20 crit and Elegant Courtier's choice by existing save aren't applied; War Magic's Power Surges aren't a
  Rest tab row (they reset to 1, not to the maximum); EGW's dunamancy spells aren't in the data.
- The four other 2024 books' feats/species are names only (`brief`). If the user pastes a feat's text, fill in its
  summary/choices/automation and drop `brief`.
- Feat automation not done: Lucky,
  Mage Slayer, Sentinel, Heavy Armor Master, Poisoner, Spell Sniper range, Medium Armor Master AC.
- Marble: tail debuffs are Claude's suggestion, awaiting user feedback. Whether "An hour passes" should also run during
  rests (1 / 8 hours) is the user's call; for now rests leave the marble alone.
- Species, not done: the 100 names-only species (third-party books aren't on wikidot; Kithkin has no page) - if the user
  pastes a species' text, fill it in and drop `brief`. Temporary proficiencies after a rest (Astral Knowledge, elf trances,
  Severed from Dreams) aren't tracked; once-per-Long-Rest free casts of species spells aren't counted; option effects
  that need a state (Shifter's shift, Duskling's Inner Magic, Simic Hybrid's Carapace AC, Shell Defense) aren't effects;
  the Dhampir's bite (CON) and Longtooth aren't attack cards; the Verdan's size box isn't changed at level 5; Feral
  Tiefling variants aren't options.
- Rests/resources not done: Natural Recovery (Land), Relentless Rage DC. Feature buttons, not done: Innate Sorcery's +1
  spell save DC isn't shown on spell cards; Lunar Boons' cheaper Metamagic; a created slot above the maximum isn't tracked;
  Rage / Dodging durations aren't timed (× in the tray ends them; New turn ends only the `turn` ones); the Wild Shape
  form's own stats; options of other subclass resources (Arcane Shot kinds, Hexblade's Curse, Blood Hunter curses and
  amplifying, Rune Knight runes, Echo Knight ...) are pips only; species uses other than Adrenaline Rush, Rabbit Hop and
  Large Form have no buttons (Breath Weapon, Healing Hands, Celestial Revelation ...).
- Sheet maker, not done: our own sheet design (user: later); brief species' size/speed; Bard's three
  instruments aren't tied to the equipment instrument; starting magic items for higher levels are a note only.
- Turn bar / spells on you, not done: Action / Bonus Action / Reaction pips (two Bonus Action buttons can both be on);
  teleports (Misty Step, Fey Step, Shadow Step) and Withdraw (Cunning Strike) don't touch Move; Wild Shape's Speed isn't
  used (type it); the Shifter's Swiftstride, Fly / climb / swim speeds; "New turn" doesn't end Shield or
  Ray of Frost (they say "until the start of your next turn") or give Heroism's Temp HP; Fly / Spider Climb / Freedom of
  Movement's other speeds are text only (Move counts the walking Speed); Aid / Heroes' Feast HP aren't written; Mage
  Armor ignores a Shield already in the sheet's AC; Resistance / Protection from Energy / Stoneskin aren't applied to
  damage taken; Haste's lethargy when it ends isn't added.
- What to roll, not done (offered to the user): the Short Rest window's Hit Point Dice and level up's HP Roll still roll
  for you while the switch is on (they could take a typed number instead).
- Ideas suggested to the user and not built yet: Damage/Heal/Temp HP buttons, death saves roller, Heroic Inspiration and
  Lucky rerolls in the log, copy a roll as text, roller keyboard shortcuts, asking before loading another PDF over unsaved changes.
