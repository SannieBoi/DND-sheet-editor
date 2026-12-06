(() => {
'use strict';
// The worker script is loaded by a <script> tag in index.html, so pdf.js runs fine from file://
pdfjsLib.GlobalWorkerOptions.workerSrc = 'lib/pdf.worker.min.js';
const { PDFDocument, StandardFonts, rgb } = PDFLib;
const $ = id => document.getElementById(id);
const SCALE = 1.5;
let bytes, fileName = 'character-sheet', edits = {}, notes = [], addMode = false;
let zoom = 1; // 1 = 100%

// ---- Character data ---------------------------------------------------------
// Each key lists the PDF field names it can be stored under. Matching ignores case, spaces and punctuation,
// so "HPMax", "HP Max" and "hp_max" all match. If a stat comes out missing for your sheet, add its field name here
// (the console lists every field name in the PDF after you upload).
const FIELD_MAP = {
  name: ['CharacterName', 'Character Name'], classLevel: ['ClassLevel', 'Class & Level', 'Class'],
  race: ['Race', 'Species'], background: ['Background'], alignment: ['Alignment'], xp: ['XP', 'Experience Points'],
  str: ['STR', 'Strength'], dex: ['DEX', 'Dexterity'], con: ['CON', 'Constitution'],
  int: ['INT', 'Intelligence'], wis: ['WIS', 'Wisdom'], cha: ['CHA', 'Charisma'],
  strMod: ['STRmod', 'Strength Mod'], dexMod: ['DEXmod', 'Dexterity Mod'], conMod: ['CONmod', 'Constitution Mod'],
  intMod: ['INTmod', 'Intelligence Mod'], wisMod: ['WISmod', 'Wisdom Mod'], chaMod: ['CHamod', 'Charisma Mod'],
  hp: ['HPCurrent', 'Current HP', 'HP'], hpMax: ['HPMax', 'Max HP'], hpTemp: ['HPTemp', 'Temp HP'],
  ac: ['AC', 'Armor Class'], initiative: ['Initiative'], speed: ['Speed'],
  profBonus: ['ProfBonus', 'Proficiency Bonus'], passivePerception: ['Passive', 'Passive Perception'],
  inspiration: ['Inspiration'], hitDice: ['HD', 'Hit Dice'], hitDiceTotal: ['HDTotal', 'Hit Dice Total', 'Total Hit Dice'],
  hitDiceSpent: ['HDSpent', 'Hit Dice Spent', 'Spent Hit Dice'],
  level: ['Level', 'Character Level'], subclass: ['Subclass'],
  spellAbility: ['SpellcastingAbility', 'SpellcastingAbility 2', 'Spellcasting Ability'],
  spellDC: ['SpellSaveDC', 'SpellSaveDC 2', 'Spell Save DC'], spellAttack: ['SpellAtkBonus', 'SpellAtkBonus 2', 'Spell Attack Bonus'],
  features: ['Features and Traits', 'FeaturesTraits', 'Features'], proficiencies: ['ProficienciesLang', 'Proficiencies'],
  equipment: ['Equipment'], attacksText: ['AttacksSpellcasting', 'Attacks & Spellcasting'],
  cp: ['CP'], sp: ['SP'], ep: ['EP'], gp: ['GP'], pp: ['PP'],
  // details (the classic sheet's page 2 and personality boxes); "Feat+Traits" is its Additional Features & Traits box
  playerName: ['PlayerName', 'Player Name'], name2: ['CharacterName 2'], age: ['Age'], height: ['Height'], weight: ['Weight'],
  eyes: ['Eyes'], skin: ['Skin'], hair: ['Hair'], personality: ['PersonalityTraits', 'Personality Traits'], ideals: ['Ideals'],
  bonds: ['Bonds'], flaws: ['Flaws'], allies: ['Allies'], backstory: ['Backstory'], treasure: ['Treasure'],
  featsText: ['Feat+Traits', 'Additional Features and Traits'], spellClass: ['Spellcasting Class 2', 'SpellcastingClass', 'Spellcasting Class']
};
// Spell slot totals per level: "SlotsTotal 19" is level 1 on the classic fillable sheet. The box printed "Slots Expended"
// next to it is named "SlotsRemaining 19" there; it holds the slots used.
for (let l = 1; l <= 9; l++) {
  FIELD_MAP['slots' + l] = ['SlotsTotal ' + (18 + l), 'Slots ' + l, 'Spell Slots ' + l, `Level ${l} Slots`];
  FIELD_MAP['slotsExpended' + l] = ['SlotsRemaining ' + (18 + l), 'Slots Expended ' + l, 'Spell Slots Expended ' + l, `Level ${l} Expended`, 'Slots Used ' + l];
}
const TEXT_KEYS = new Set(['name', 'classLevel', 'race', 'background', 'alignment', 'hitDice', 'hitDiceTotal', 'spellAbility',
  'features', 'proficiencies', 'equipment', 'attacksText', 'subclass', 'size', 'features2', 'speciesTraits', 'featsText',
  'weaponProficiencies', 'toolProficiencies', 'appearance', 'backstory', 'languages', 'playerName', 'name2', 'age', 'height',
  'weight', 'eyes', 'skin', 'hair', 'personality', 'ideals', 'bonds', 'flaws', 'allies', 'treasure', 'spellClass']);
const norm = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const fields = {};             // every PDF field by name, e.g. fields['HPCurrent'] (also window.fields)
const character = {};          // live stats: character.hp, character.str, ... (also window.character)
let raw = {}, els = {}, fieldOf = {}; // PDF field name -> value / overlay inputs; stat key -> PDF field name
let meta = {};                 // PDF field name -> { page, x, y, w, h, text, multi, check } (position on the rendered page)
let weaponRows = [];           // [{ name, bonus, damage }] PDF field names of each weapon line on the sheet
let writing = false;           // true while code (not the user) is changing a field
let sheetMap = null;           // a known sheet from DND.sheets (sheets.js) whose field names say nothing, e.g. Text1
const currentValue = name => (name in edits ? edits[name].value : raw[name]);

const detectSheet = pages => (window.DND.sheets || []).find(s => s.detect.pages === pages && s.detect.fields.every(f => f in raw)) || null;

function resolveFields() {
  fieldOf = {};
  for (const k in fields) delete fields[k];
  if (sheetMap) { // known sheet: its own map instead of matching names
    const put = (key, f) => { if (f in raw) fieldOf[key] = f; };
    for (const [key, f] of Object.entries(sheetMap.fields)) put(key, f);
    for (const [ab, f] of Object.entries(sheetMap.saves)) put('save:' + ab, f);
    for (const [sk, f] of Object.entries(sheetMap.skills)) put('skill:' + sk, f);
    for (const [l, s] of Object.entries(sheetMap.slots)) put('slots' + l, s.total);
    return;
  }
  const byNorm = {};
  for (const n of Object.keys(raw)) { byNorm[norm(n.split('.').pop())] ??= n; byNorm[norm(n)] = n; }
  for (const [key, aliases] of Object.entries(FIELD_MAP)) {
    const hit = aliases.map(a => byNorm[norm(a)]).find(Boolean);
    if (hit) fieldOf[key] = hit;
  }
}

// Sheets disagree on which box holds the score and which the modifier (some name them the other way round),
// so check the numbers: a score of 14 goes with a modifier of +2.
function sortAbilities() {
  for (const k of ['str', 'dex', 'con', 'int', 'wis', 'cha']) {
    const a = fieldOf[k], b = fieldOf[k + 'Mod'];
    if (a && b && Math.floor((parseFloat(currentValue(b)) - 10) / 2) === parseFloat(currentValue(a))) {
      [fieldOf[k], fieldOf[k + 'Mod']] = [b, a];
    }
  }
}

function refreshCharacter() {
  sortAbilities();
  for (const k in character) delete character[k];
  for (const n in raw) fields[n] = currentValue(n);
  for (const [key, name] of Object.entries(fieldOf)) {
    const v = currentValue(name), n = parseFloat(v);
    character[key] = TEXT_KEYS.has(key) || Number.isNaN(n) ? v : n;
  }
  const stats = Object.keys(character).length;
  readGameData();
  const prev = snap;
  snap = takeSnapshot(prev);
  if (prev && propagate(prev, snap)) return refreshCharacter(); // boxes were updated: read the sheet again
  document.dispatchEvent(new CustomEvent('character-change', { detail: character }));
  return stats;
}

// Change a field from code (a checkbox takes true/false). The field's own listener records the edit (for the download
// and for Undo).
function writeField(name, value) {
  const list = els[name];
  if (!list) return false;
  writing = true;
  for (const el of list) {
    if (el.type === 'checkbox') { el.checked = !!value; el.dispatchEvent(new Event('change', { bubbles: true })); }
    else { el.value = value; el.dispatchEvent(new Event('input', { bubbles: true })); }
  }
  writing = false;
  return true;
}

// Change a stat from code, e.g. setStat('hp', 12). Updates the sheet and the download.
function setStat(key, value) {
  const ok = writeField(fieldOf[key], value);
  if (ok) refreshCharacter();
  return ok;
}

// ---- Game data: match the sheet's text to window.DND (rules data files) ------------
const D = window.DND;
const WEAPONS = [...D.weapons, { name: 'Unarmed Strike', category: 'simple', kind: 'melee', dice: '1',
  dmg: D.rules.unarmedStrike.dmg, props: [], unarmed: true }];
const fmt = n => (n < 0 ? '' : '+') + n;
const words = s => String(s ?? '').toLowerCase().match(/[a-z0-9']+/g) || [];
const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

// Skill and saving throw boxes, e.g. "Acrobatics", "SleightofHand", "ST Wisdom" -> character['skill:Acrobatics'], ['save:WIS']
for (const s of D.rules.skills) FIELD_MAP['skill:' + s.name] = [s.name, s.name.split(' ')[0]];
for (const [ab, full] of Object.entries(D.rules.abilities)) {
  FIELD_MAP['save:' + ab] = ['ST ' + full, full + ' Save', ab + ' Save', 'Save ' + ab, full + ' Saving Throw'];
}

// Spells: a field holding exactly a spell's name counts, and so does the name inside longer text, except for names
// that are also everyday rules words ("Light Armor", "Shield", "Fly Speed", the Slow mastery ...).
const SPELL_BY_NORM = new Map(D.spells.map(s => [norm(s.name), s]));
const AMBIGUOUS = new Set(['Light', 'Shield', 'Fly', 'Slow', 'Haste', 'Command', 'Message', 'Heal', 'Harm', 'Sleep', 'Wish',
  'Resistance', 'Mending', 'Silence', 'Alarm', 'Symbol', 'Teleport', 'Dream', 'Weird', 'Confusion', 'Guidance', 'Darkness',
  'Darkvision', 'Aid', 'Jump', 'Divination', 'Creation', 'Bane', 'Sanctuary']); // the sense, "Land's Aid", "High Jump", the school, "Words of Creation", the god, "Twilight Sanctuary"
const SPELL_RES = D.spells.filter(s => !AMBIGUOUS.has(s.name)).map(s => [s, new RegExp('\\b' + escapeRe(s.name) + '\\b', 'g')]);
const spellNamed = text => SPELL_BY_NORM.get(norm(String(text ?? '').replace(/\(.*?\)/g, ''))) || null;

// "2d6+3" -> { n: 2, d: 6, flat: 3 }; "5" -> { n: 0, d: 0, flat: 5 }
const parseDice = s => {
  const m = String(s).replace(/\s/g, '').match(/^(\d+)d(\d+)([+-]\d+)?$/);
  return m ? { n: +m[1], d: +m[2], flat: +(m[3] || 0) } : { n: 0, d: 0, flat: parseInt(s, 10) || 0 };
};
const diceText = ({ n, d, flat }) => n ? `${n}d${d}${flat ? fmt(flat) : ''}` : String(flat);
const cantripTier = lvl => lvl >= 17 ? 4 : lvl >= 11 ? 3 : lvl >= 5 ? 2 : 1;

// The longest entry whose name words all appear in the text, so "Crossbow, light", "Longsword +1"
// and "2 Daggers" still find Light Crossbow, Longsword and Dagger.
// nameOf may give several names (aliases); the longest name that matches wins ("Lorwyn Changeling" over "Changeling")
function findEntry(text, list, nameOf = e => e.name) {
  const have = words(text), has = w => have.some(h => h === w || h === w + 's' || h === w + 'es');
  let best = null, bestLen = 0;
  for (const e of list) {
    for (const name of [].concat(nameOf(e))) {
      const need = words(name), len = need.join(' ').length;
      if (len > bestLen && need.every(has)) { best = e; bestLen = len; }
    }
  }
  return best;
}
const speciesNames = s => [s.name, ...s.aliases || []];

// Feats named anywhere in the sheet's text -> [{ feat, field, at (just after its first mention, feature boxes first),
// kept (a mention is followed by DM_MARK) }]. Text that holds a feat's name without being that feat is skipped: a longer
// feat name ("Great Weapon Master" is not "Weapon Master") and the feat's own `unless` ("Blessed Healer", "Healer's Kit").
const escRe = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const FEAT_RES = new Map(D.feats.map(f => {
  const skip = [...D.feats.filter(o => o.name !== f.name && o.name.includes(f.name)).map(o => escRe(o.name)), f.unless].filter(Boolean).join('|');
  return [f, { re: new RegExp('\\b' + escRe(f.name) + '\\b', 'g'), skip: skip ? new RegExp(skip, 'g') : null }];
}));
const blank = (text, re) => re ? text.replace(re, m => ' '.repeat(m.length)) : text; // same length, so positions hold
function findFeats(allText) {
  const texts = [...new Set([...FEATURE_BOXES.map(k => fieldOf[k]), ...Object.keys(fields)])].filter(n => n && typeof fields[n] === 'string' && fields[n]);
  return D.feats.flatMap(f => {
    const { re, skip } = FEAT_RES.get(f);
    re.lastIndex = 0;
    const named = re.test(blank(allText, skip));
    re.lastIndex = 0; // matchAll starts where the regex's lastIndex is
    if (!named) return [];
    let first = null, kept = false;
    for (const name of texts) {
      for (const m of blank(fields[name], skip).matchAll(re)) {
        const at = m.index + m[0].length;
        first ??= { field: name, at };
        kept ||= MARK_AFTER.test(fields[name].slice(at));
      }
    }
    return first ? [{ feat: f, ...first, kept }] : [];
  });
}

// ---- Beyond the rules -------------------------------------------------------------------------------------------
// Things on the sheet the character can't have yet: a feat below its level (or a Fighting Style feat without the
// Fighting Style feature), a class feature of a higher class level or of a class the character doesn't have, a line
// written as "(Fighter 9)" on a Fighter 1, a species trait of a later level. They do nothing (feats stay out of
// character.feats) unless "[DM allowed]" follows the name on the sheet: beyond.js asks, and writes it there when the
// player keeps one, so the DM can see it in the app and in the PDF (and the roll log names it when a roll uses it).
// An unknown class or level isn't checked. character.beyond = [{ id, kind: 'feat' | 'feature', name, why, field, at, kept }]
const DM_MARK = '[DM allowed]', MARK_AFTER = /^[^\S\n]*\[DM allowed\]/i;
// Boxes whose lines start with a feature's name ("Indomitable (Fighter 9): ..."); the level-up writes them that way
const FEATURE_BOXES = ['features', 'features2', 'featsText', 'speciesTraits'];
// Class and subclass features by name: { name, by: { classKey: the lowest class level it comes at } }
const CLASS_FEATURES = new Map();
for (const [key, c] of Object.entries(D.classes)) {
  for (const f of [...c.features, ...(c.subclasses || [c.subclass]).flatMap(s => s.features)]) {
    if (/Subclass$|^(Ability Score Improvement|Epic Boon)$/.test(f.name)) continue; // feats are checked as feats
    const e = CLASS_FEATURES.get(norm(f.name)) || { name: f.name, by: {} };
    e.by[key] = Math.min(e.by[key] ?? 20, f.lvl);
    CLASS_FEATURES.set(norm(f.name), e);
  }
}
// Names other things give too (subclasses outside the free rules, feats, invocations, items): only a class level short
// of it counts, not a missing class
const SHARED_FEATURES = new Set(['Spellcasting', 'Extra Attack', 'Expertise', 'Weapon Mastery', 'Fighting Style', 'Evasion',
  'Unarmored Defense', 'Bonus Proficiencies', 'Bonus Proficiency', 'Expanded Spell List', 'Metamagic', 'Eldritch Invocations', 'Pact Magic', 'Channel Divinity', 'Uncanny Dodge']);
const CLASS_TAG = new RegExp(`\\b(${Object.values(D.classes).map(c => c.name).join('|')})\\s+(\\d+)\\b`, 'i');
const FEAT_NAMES = new Set(D.feats.flatMap(f => [f.name, ...f.aliases || []]).map(norm));

// Why a feat is out of reach (null = it isn't)
function featWhy(f) {
  const p = f.prerequisite, c = character;
  if (p?.minimum_level && c.level && c.level < p.minimum_level) return `a feat for level ${p.minimum_level} and up; the sheet says level ${c.level}`;
  if (p?.feature_named === 'Fighting Style' && c.classes.length &&
    !c.classes.some(x => [...D.classes[x.key].features, ...x.sub?.features || []].some(g => g.lvl <= x.level && g.choice?.category === 'fighting-style'))) {
    return 'needs the Fighting Style feature (Fighter 1, Paladin 2, Ranger 2)';
  }
  return null;
}

// Feature lines out of reach, read from the start of each line in the feature boxes
function featureClaims() {
  const c = character, out = new Map(), have = Object.fromEntries(c.classes.map(x => [x.key, x.level]));
  const cname = k => D.classes[k].name, mine = c.classes.map(x => `${x.name} ${x.level}`).join(' / ');
  const sp = c.speciesData, later = new Map((sp?.features || []).filter(f => c.level && f.lvl > c.level).map(f => [norm(f.name), f]));
  const ownTraits = new Set((sp?.features || []).filter(f => !later.has(norm(f.name))).map(f => norm(f.name))); // the Warforged's Tireless isn't the Ranger's
  for (const key of FEATURE_BOXES) {
    const field = fieldOf[key], text = field && currentValue(field);
    if (typeof text !== 'string') continue;
    let start = 0;
    for (const line of text.split('\n')) {
      const lead = line.match(/^[\s•*·-]*/)[0].length, head = line.slice(lead).split(/\s*(?:[:([]|\s[-–]\s)/)[0].trim();
      const rest = line.slice(lead + head.length), at = start + lead + head.length;
      start += line.length + 1;
      if (!head || FEAT_NAMES.has(norm(head)) || ownTraits.has(norm(head))) continue;
      const e = CLASS_FEATURES.get(norm(head)), owners = e ? Object.entries(e.by) : [];
      let why = null;
      if (e && c.classes.length) {
        const near = owners.filter(([k]) => have[k]);
        if (near.some(([k, l]) => have[k] >= l)) continue;
        if (near.length) why = `${near.map(([k, l]) => `${cname(k)} level ${l}`).join(' or ')}; the sheet says ${mine}`;
        else if (!SHARED_FEATURES.has(e.name)) {
          why = `a ${owners.map(([k, l]) => cname(k) + (l > 1 ? ` level ${l}` : '')).join(' or ')} feature; no ${owners.map(([k]) => cname(k)).join(' or ')} levels on the sheet`;
        }
      } else if (!e && later.has(norm(head))) {
        why = `a ${sp.name} trait from level ${later.get(norm(head)).lvl}; the sheet says level ${c.level}`;
      } else if (!e && c.classes.length) {
        const tag = rest.match(/^[^\S\n]*(?:\[[^\]\n]*\][^\S\n]*)?\(([^()\n]*)\)/)?.[1].match(CLASS_TAG);
        const k = tag && Object.keys(D.classes).find(x => cname(x).toLowerCase() === tag[1].toLowerCase());
        if (k && (have[k] || 0) < +tag[2]) why = `written as ${cname(k)} ${tag[2]}; the sheet says ${mine}`;
      }
      if (!why) continue;
      const id = 'feature:' + norm(head), kept = MARK_AFTER.test(rest);
      if (out.has(id)) out.get(id).kept ||= kept;
      else out.set(id, { id, kind: 'feature', name: head, why, field, at, kept });
    }
  }
  return [...out.values()];
}

// A class named in text: its key or its name, "Blood Hunter" also as "Bloodhunter"
const classRe = key => new RegExp(`\\b(${key}|${D.classes[key].name.replace(/ /g, '[\\s-]*')})\\b`, 'i');

// "Fighter 5", "Rogue 3 / Wizard 2", "Level 4 Cleric" -> [{ key, name, level }]
function parseClasses(text, fallbackLevel) {
  const out = [];
  for (const part of String(text ?? '').split(/[/,;&+]|\band\b/i)) {
    const key = Object.keys(D.classes).find(k => classRe(k).test(part));
    const n = part.match(/\d+/);
    if (key) out.push({ key, name: D.classes[key].name, level: n ? Math.min(20, Math.max(1, +n[0])) : null });
  }
  for (const c of out) c.level ??= out.length === 1 && fallbackLevel || 1;
  return out;
}

// Which subclass of a class the sheet names -> its data, or null. Looked for in the class's part of the Class box
// ("Fighter 3 (Battle Master)"), then in the Subclass box, by its name or short name ("Zealot", "Life"; class names are
// taken out first, so the Ranger's Hunter isn't found in "Blood Hunter"); the longest match wins. Failing that, its full
// name on a feature line, as the level-up writes it ("Frenzy (Path of the Berserker): ...").
const SUB_PREFIX = /^(Path|College|Circle|Oath|Warrior|Order|Way) of (the )?|^The | (Domain|Patron|Sorcery|Magic)$/g;
const subWords = s => [s.name, ...(s.short || s.name.replace(SUB_PREFIX, '')).split('|')];
function subclassOf(key, classText = character.classLevel, subText = character.subclass, featureText = `${character.features ?? ''}\n${character.features2 ?? ''}`) {
  const c = D.classes[key], subs = c.subclasses || [c.subclass];
  const strip = t => Object.keys(D.classes).reduce((s, k) => s.replace(new RegExp(classRe(k).source, 'gi'), ' '), String(t ?? ''));
  const longest = text => {
    let best = null, len = 0;
    for (const s of subs) for (const w of subWords(s)) if (w.length > len && new RegExp(`\\b${escRe(w)}\\b`, 'i').test(text)) { best = s; len = w.length; }
    return best;
  };
  const part = String(classText ?? '').split(/[/,;&+]|\band\b/i).find(p => classRe(key).test(p)) || '';
  return longest(strip(part)) || longest(strip(subText)) ||
    subs.find(s => new RegExp(`\\(${escRe(s.name)}[),:]|${s.name.includes(' ') ? `\\b${escRe(s.name)}\\b` : '(?!)'}`, 'i').test(featureText)) || null;
}

const abilityMod = ab => {
  const m = character[ab + 'Mod'], s = character[ab];
  return typeof m === 'number' ? m : typeof s === 'number' ? Math.floor((s - 10) / 2) : 0;
};

function isProficient(w) {
  if (w.unarmed || !character.classes.length) return true; // unknown class: assume the usual case
  return character.classes.some(({ key }) => {
    const p = D.classes[key].weaponProficiency;
    if (w.category === 'simple') return p.simple;
    return p.martial === 'all' || p.martial === 'light' && w.props.includes('light') ||
      p.martial === 'finesse-or-light' && (w.props.includes('light') || w.props.includes('finesse'));
  });
}

// To-hit and damage for a weapon, following DND.rules.weaponAttack. Situational extras (Rage, Sneak Attack,
// Smites) are left out because they don't belong in the sheet's damage box.
// opts: twoHanded (use the Versatile die), casting ({ ability, mod } for True Strike / Shillelagh), die (replaces the damage die)
function weaponAttack(w, magic = 0, { twoHanded = false, casting = null, die = null, type: dmgType = null } = {}) {
  const str = abilityMod('str'), dex = abilityMod('dex');
  const monk = character.classes.find(c => c.key === 'monk');
  const monkWeapon = monk && w.kind === 'melee' && (w.category === 'simple' || w.props.includes('light'));
  const either = w.props.includes('finesse') || monkWeapon;
  const useDex = either ? dex > str : w.kind === 'ranged';
  const mod = casting ? casting.mod : useDex ? dex : str, proficient = isProficient(w);
  const archery = w.kind === 'ranged' && character.feats.includes('Archery') ? 2 : 0;
  let dice = die || (twoHanded && w.versatile) || w.dice, dieFrom = die ? 'given' : twoHanded && w.versatile ? 'versatile' : 'weapon';
  if (monkWeapon && !die) {
    const mDie = D.classes.monk.levels[monk.level - 1].martialArtsDie, cur = dice.match(/^1d(\d+)$/);
    if (dice === '1' || cur && +cur[1] < mDie) { dice = '1d' + mDie; dieFrom = 'martialArts'; }
  }
  const dmgMod = mod + magic, type = dmgType || w.dmg;
  const damage = /^\d+$/.test(dice) ? String(Math.max(0, +dice + dmgMod)) : dice + (dmgMod ? fmt(dmgMod) : '');
  const toHit = mod + (proficient ? character.profBonus : 0) + magic + archery;
  return {
    ability: casting ? casting.ability : useDex ? 'DEX' : 'STR', proficient, toHit, bonusText: fmt(toHit),
    damage, type, text: `${damage} ${type}`, versatile: w.versatile && w.versatile + (dmgMod ? fmt(dmgMod) : ''),
    // what the numbers are made of (the roller's "?"): why = why that ability; dieFrom = where the damage die comes from
    how: { mod, prof: proficient ? character.profBonus : 0, magic, archery, dice, dieFrom,
      why: casting ? 'casting' : either ? (w.props.includes('finesse') ? 'finesse' : 'monk') : w.kind === 'ranged' ? 'ranged' : 'melee' }
  };
}

// Spell attack bonus and save DC. The sheet's own boxes win; otherwise the first spellcasting class decides, and a
// character without one (species spells) uses the best of INT/WIS/CHA, as the species rules allow.
function spellcasting() {
  const c = character, caster = c.classes.find(casterOf);
  const named = Object.entries(D.rules.abilities).find(([ab, full]) => new RegExp(`^(${ab}|${full})$`, 'i').test(String(c.spellAbility ?? '').trim()));
  const ability = named ? named[0] : caster ? casterOf(caster).ability
    : ['INT', 'WIS', 'CHA'].reduce((a, b) => abilityMod(b.toLowerCase()) > abilityMod(a.toLowerCase()) ? b : a);
  const mod = abilityMod(ability.toLowerCase());
  return { class: caster?.name ?? null, ability, mod,
    attack: typeof c.spellAttack === 'number' ? c.spellAttack : mod + c.profBonus,
    dc: typeof c.spellDC === 'number' ? c.spellDC : 8 + mod + c.profBonus };
}

// What a spell rolls when cast with a given slot: cantrips scale with character level, leveled spells with the slot.
// -> { attack, dc, save, half, parts [{ n, d, flat, type }], heal { n, d, flat } | null, count, bonusText, text }
function spellRoll(s, slot = s.level) {
  const sc = character.spellcasting, extra = Math.max(0, slot - s.level), tier = cantripTier(character.level || 1);
  const ups = [].concat(s.up ?? []);
  const parts = (s.dmg || []).map(([dice, type], i) => {
    const p = { ...parseDice(dice), type }, up = ups[i] && parseDice(ups[i]);
    if (s.level === 0 && s.cantrip !== 'beams') p.n *= tier;
    if (up && extra) { p.n += up.n * extra; p.flat += up.flat * extra; }
    if (i === 0 && s.mod) p.flat += sc.mod;
    return p;
  });
  let heal = null;
  if (s.heal) {
    heal = parseDice(s.heal);
    const up = s.up && parseDice(ups[0]);
    if (up && extra) { heal.n += up.n * extra; heal.flat += up.flat * extra; }
    if (s.healMod) heal.flat += sc.mod;
  }
  const count = s.level === 0 && s.cantrip === 'beams' ? tier : (s.count || 1) + (s.upCount || 0) * extra;
  const bonusText = s.atk ? fmt(sc.attack) : s.save ? `DC ${sc.dc}` : '';
  const text = parts.map(p => `${diceText(p)} ${p.type}`).join(' + ') || (heal ? `${diceText(heal)} healing` : '');
  return { attack: s.atk ? sc.attack : null, dc: s.save ? sc.dc : null, save: s.save || null, half: !!s.half,
    parts, heal, count, bonusText, text: (count > 1 ? count + ' × ' : '') + text };
}

// Champion Fighters score a critical hit on 19 (level 3) or 18 (level 15)
function critRange() {
  const f = character.classes.find(x => x.key === 'fighter');
  if (f?.sub?.name !== 'Champion') return 20;
  return f.level >= 15 ? 18 : f.level >= 3 ? 19 : 20;
}

// A class's spellcasting [{ key, level, sub }]: the class's own, or its subclass's (Eldritch Knight, Arcane Trickster and
// Warrior of the Mystic Arts are third casters, the Blood Hunter's Profane Soul casts with Pact Magic)
const casterOf = c => D.classes[c.key].spellcasting || c.sub?.spellcasting || null;

// Spell slots per level (index 0 = level 1) of a set of classes [{ key, level, sub }]: one class uses its own table, two
// or more casters add up their caster levels (half casters round up, third casters round down); Pact Magic slots are
// added on top at their level.
function slotsFor(classes) {
  const casters = classes.filter(c => casterOf(c) && casterOf(c).type !== 'pact');
  let slots = Array(9).fill(0);
  if (casters.length === 1) {
    const c = casters[0], sc = casterOf(c);
    slots = [...(sc.slots ? sc.slots[c.level - 1] : D.classes[c.key].levels[c.level - 1].spells.slots)];
  } else if (casters.length > 1) {
    const cl = casters.reduce((t, c) => {
      const type = casterOf(c).type;
      return t + (type === 'half' ? Math.ceil(c.level / 2) : type === 'third' ? Math.floor(c.level / 3) : c.level);
    }, 0);
    if (cl > 0) slots = [...D.rules.multiclass.slotsByCasterLevel[Math.min(20, cl) - 1]];
  }
  const pact = pactOf(classes);
  if (pact?.slots) slots[pact.slotLevel - 1] += pact.slots;
  return slots;
}
// Pact Magic slots { slots, slotLevel }: the Warlock's, a third of the Profane Soul's Blood Hunter levels added to the
// Warlock level; without Warlock levels the Profane Soul's own table
function pactOf(classes) {
  const w = classes.find(c => c.key === 'warlock'), ps = classes.find(c => c.key !== 'warlock' && casterOf(c)?.type === 'pact');
  if (w) return D.classes.warlock.levels[Math.min(20, w.level + (ps ? Math.floor(ps.level / 3) : 0)) - 1].spells.pact;
  return ps ? casterOf(ps).pact[ps.level - 1] : null;
}

// Rules text names spells that only come at a later level: "Always prepared at Cleric level 3: Aid, Bless; 5: Revivify ..."
// and "From character level 3 you can cast Jump, and from level 5 Misty Step". The rest of a sentence after "level N" (or
// "; N:") is left out until the character, or the class it names, has that level. No class or level read = left as it is.
function reachedText(text) {
  if (!character.classes.length && !character.level) return text;
  const levelOf = who => !who || /^character$/i.test(who) ? character.level || 1
    : character.classes.find(c => classRe(c.key).test(who))?.level || 0;
  return text.split('\n').map(line => {
    let out = '', last = 0, gate = 0, who = null;
    for (const m of line.matchAll(/\b(?:[Aa]t|[Ff]rom) (?:(character|[A-Z][a-z]+(?: [A-Z][a-z]+)?) )?level (\d+)\b|;\s*(\d+):|\.(?=\s|$)/g)) {
      out += (gate > levelOf(who) ? ' | ' : line.slice(last, m.index)) + m[0];
      last = m.index + m[0].length;
      if (m[2]) { gate = +m[2]; who = m[1] || null; } else if (m[3]) gate = +m[3]; else { gate = 0; who = null; }
    }
    return out + (gate > levelOf(who) ? '' : line.slice(last));
  }).join('\n');
}

// Spells named in a text (already cut by reachedText); a name inside a longer one is that one ("Mass Cure Wounds" is not
// Cure Wounds). res: [[spell, regex]], SPELL_RES or the name-only spells' ONLY_RES.
function spellsIn(text, res = SPELL_RES) {
  const hits = res.flatMap(([s, re]) => [...text.matchAll(re)].map(m => [m.index, m.index + m[0].length, s]));
  return hits.filter(([a, b]) => !hits.some(([a2, b2]) => a2 <= a && b2 >= b && b2 - a2 > b - a)).map(x => x[2]);
}

function findSpells(allText) {
  const found = new Map(), add = (spell, from) => { if (spell && !found.has(spell.name)) found.set(spell.name, { spell, from }); };
  for (const v of Object.values(fields)) if (typeof v === 'string' && v.length < 40) add(spellNamed(v), 'sheet');
  for (const s of spellsIn(reachedText(allText))) add(s, 'sheet');
  const lineage = character.lineage, sp = character.speciesData;
  for (const t of lineage?.traits || []) if (t.lvl <= (character.level || 1)) add(spellNamed(t.name), sp.name);
  for (const [lvl, names] of Object.entries(sp?.spells || {})) if (+lvl <= (character.level || 1)) for (const n of names) add(spellNamed(n), sp.name);
  return [...found.values()].sort((a, b) => a.spell.level - b.spell.level || a.spell.name.localeCompare(b.spell.name));
}

// ---- Prepared spells ---------------------------------------------------------------------------------------------
// Which levelled spells on the spell lines are prepared. The mark is always on the sheet, so the PDF says it outside the
// app too: the classic sheet's "Prepared" circle just left of a spell line (a checkbox), the official 2024 sheet's Notes
// box of the row ("Prepared" at its start), else " (prepared)" after the spell's name. No mark on any line that isn't
// always prepared = not tracked: every spell counts as prepared. Once one is marked, the always prepared ones get their
// mark too ("Always prepared"). Always prepared (never counted against the limit): spells the feature boxes name (the
// level up writes domain spells, Magic Initiate, Paladin's Smite ... there; data texts name a spell only when the
// feature gives it), the ones a class, subclass or feat gives by the rules data, and the species' spells.
// character.prepared = { lines: [{ name, level, spell (null for a name-only one), conc, ritual, line, where ('check' |
// 'notes' | 'text'), on (marked), always (why, or null) }], marks (a line that isn't always prepared is marked), count
// (marked, not always), max (null: no class read), by: [{ key, level, name ('Wizard 5'), n, change (PREP_CHANGE) }],
// swaps: [{ key, who ('Paladin 5'), type ('long1' | 'level'), n (spells swapped), allowed (1), since ('opened' | 'Long Rest' |
// 'level up' | 'now' | null: not counted yet), at ('2026-12-07'), earlier (at isn't today) }]: one per swap-one class }
const PREP_RE = /^\s*(?:always\s+)?prep(?:ared|\.)?(?![a-z])[\s,;:.·-]*/i;
const PREP_TAIL = /\s*\((?:always\s+)?prep(?:ared|\.)?\)\s*$/i;
// The official sheet's Notes box of a cantrip's row says "Cantrip" (its Level box says 0)
const CANTRIP_RE = /^\s*cantrip(?![a-z])[\s,;:.·-]*/i;
// How a class changes its prepared spells (2024): any after a Long Rest, one after a Long Rest, one per class level
const PREP_CHANGE = { cleric: 'long', druid: 'long', wizard: 'long', artificer: 'long', paladin: 'long1', ranger: 'long1',
  bard: 'level', sorcerer: 'level', warlock: 'level' };
const SWAP_ONE = new Set(['long1', 'level']);
let ONLY_RES = null, ONLY_BY_NORM = null; // name-only spells (spells.js spellListOnly: Toll the Dead, smites ...)
const onlyRes = () => ONLY_RES ||= (D.spellListOnly || []).filter(s => !AMBIGUOUS.has(s.name)).map(s => [s, new RegExp('\\b' + escapeRe(s.name) + '\\b', 'g')]);
const onlyNamed = text => (ONLY_BY_NORM ||= new Map((D.spellListOnly || []).map(s => [norm(s.name), s]))).get(norm(String(text ?? '').replace(/\(.*?\)/g, ''))) || null;
// Spells named like everyday words (Sleep, Command, Bane: AMBIGUOUS) count when they are an item of a feature's list, as
// the level up writes a feat's spells: "Magic Initiate: Fire Bolt, Light; Sleep (Background): ..."
let AMB_RES = null;
const ambRes = () => AMB_RES ||= D.spells.filter(s => AMBIGUOUS.has(s.name))
  .map(s => [s, new RegExp('[:;,][^\\S\\n]*' + escapeRe(s.name) + '(?=[^\\S\\n]*(?:[,;(]|$))', 'm')]);
const lineSpell = line => { const t = String(currentValue(line.field) ?? '').trim(); return t ? spellNamed(t) || onlyNamed(t) : null; };
// This runs on every refresh, so the spell lines are worked out once per sheet (load() clears them) and the always
// prepared spells only again when what they come from changes
let prepLines = null, alwaysMemo = { key: null, map: null };
const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(v => String(v).padStart(2, '0')).join('-'); };

function prepBoxOf(line) {
  if (line.row) return line.row.notes && els[line.row.notes] ? { notes: line.row.notes } : null;
  const b = meta[line.field] && profBoxOf(line.field); // the checkbox just left of the line, as a skill's proficiency box
  return b ? { check: b } : null;
}
function isMarked(line) {
  const b = prepBoxOf(line);
  if (b?.check) return !!currentValue(b.check);
  return b?.notes ? PREP_RE.test(fieldText(b.notes)) : PREP_TAIL.test(fieldText(line.field));
}
function writeMark(line, on, always) {
  const b = prepBoxOf(line);
  if (b?.check) { if (!!currentValue(b.check) !== !!on) writeField(b.check, !!on); return; }
  const f = b?.notes || line.field, now = fieldText(f), word = always ? 'Always prepared' : 'Prepared';
  let to;
  if (b?.notes) { const rest = now.replace(PREP_RE, ''); to = on ? word + (rest.trim() ? ', ' + rest : '') : rest; }
  else to = now.replace(PREP_TAIL, '') + (on ? ` (${word.toLowerCase()})` : '');
  if (to !== now) writeField(f, to);
}

// "Cantrip" in an official row's Notes box when the row holds a cantrip (taken out again for a levelled spell, and
// when the name is erased and the box says nothing else). s = the row's spell, null = empty name.
function cantripNote(row, s) {
  if (!row?.notes || !els[row.notes]) return;
  const now = fieldText(row.notes), rest = now.replace(CANTRIP_RE, '');
  let to = now;
  if (!s) { if (!rest.trim()) to = ''; }
  else if (s.level === 0) { const own = rest.replace(PREP_RE, ''); to = 'Cantrip' + (own.trim() ? ', ' + own : ''); }
  else to = rest;
  if (to !== now) writeField(row.notes, to);
}
// Every row of the official sheet: a name typed by hand, and a sheet opened in the app (before its first refresh, so it
// is no Undo step and no unsaved change)
function syncCantrips() {
  if (!sheetMap) return;
  for (const line of prepLines ||= spellLines()) {
    const t = String(currentValue(line.field) ?? '').trim(), s = t ? spellNamed(t) || onlyNamed(t) : null;
    if (!t || s) cantripNote(line.row, s); // a name the app doesn't know is left alone
  }
}

// Spells that are always prepared -> Map(name -> why)
function alwaysPrepared() {
  const c = character, out = new Map(), lvl = c.level || 1;
  const add = (name, why) => { const s = name && (spellNamed(name) || onlyNamed(name)); if (s && !out.has(s.name)) out.set(s.name, why); };
  const text = reachedText(FEATURE_BOXES.map(k => fieldOf[k] && fields[fieldOf[k]]).filter(v => typeof v === 'string').join('\n'));
  const key = JSON.stringify([text, c.classes.map(x => [x.key, x.level, x.sub?.name]), c.feats, c.speciesData?.name, c.lineage?.name, lvl]);
  if (alwaysMemo.key === key) return alwaysMemo.map;
  alwaysMemo = { key, map: out };
  for (const s of [...spellsIn(text), ...spellsIn(text, onlyRes())]) add(s.name, 'named in your features');
  for (const [s, re] of ambRes()) if (re.test(text)) add(s.name, 'named in your features');
  for (const x of c.classes) {
    const cd = D.classes[x.key], sub = x.sub;
    for (const f of [...cd.features, ...sub?.features || []]) if (f.lvl <= x.level) for (const n of f.grants?.alwaysPrepared || []) add(n, f.name);
    if (sub?.spells && !sub.spells.arid) for (const [l, names] of Object.entries(sub.spells)) if (+l <= x.level) for (const n of names) add(n, sub.name);
  }
  for (const n of c.feats) for (const s of D.feats.find(f => f.name === n)?.choice?.fixed || []) add(s, n);
  const sp = c.speciesData;
  for (const [l, names] of Object.entries(sp?.spells || {})) if (+l <= lvl) for (const n of names) add(n, sp.name);
  for (const t of c.lineage?.traits || []) if (t.lvl <= lvl) add(t.name, c.lineage.name.split(': ').pop());
  return out;
}

// How many spells a class level prepares: its table's Prepared Spells, or its subclass's (third casters)
function preparedMax(x) {
  const lv = Math.min(20, x.level), cd = D.classes[x.key], own = cd.spellcasting && cd.levels[lv - 1]?.spells;
  return own ? own.prepared || 0 : x.sub?.spellcasting?.prepared?.[lv - 1] || 0;
}

function preparedSpells() {
  const c = character, found = [], seen = new Set();
  for (const line of prepLines ||= spellLines()) {
    const s = lineSpell(line);
    if (s?.level && !seen.has(s.name)) { seen.add(s.name); found.push([line, s]); }
  }
  const always = found.length ? alwaysPrepared() : new Map();
  const lines = found.map(([line, s]) => {
    const box = prepBoxOf(line);
    return { name: s.name, level: s.level, spell: spellNamed(s.name) === s ? s : null, conc: !!s.conc, ritual: !!s.ritual, line,
      where: box?.check ? 'check' : box?.notes ? 'notes' : 'text', on: isMarked(line), always: always.get(s.name) || null };
  });
  const by = c.classes.map(x => ({ key: x.key, level: x.level, name: `${D.classes[x.key].name} ${x.level}`, n: preparedMax(x), change: PREP_CHANGE[x.key] || null }))
    .filter(x => x.n > 0);
  return { lines, marks: lines.some(l => l.on && !l.always), count: lines.filter(l => l.on && !l.always).length,
    max: by.length ? by.reduce((t, x) => t + x.n, 0) : null, by, swaps: prepSwaps(lines, by) };
}

// Classes that may swap only one prepared spell (Paladin, Ranger after a Long Rest; Bard, Sorcerer, Warlock per level of
// that class), each counted from its own baseline (sheetState.prepBase: saved in the PDF). Swaps = the fewer of the spells
// marked since and the ones unmarked (or gone) since. Each such spell is one class's: the class whose list has it (any of
// them when none does: Magical Secrets, an expanded list); a spell several could have swapped goes where it completes a
// swap, to the class with the fewest so far. A spell on the list of a class that may change any (a Paladin / Wizard's
// Shield) is left out.
function prepSwaps(lines, by) {
  const rule = by.filter(x => SWAP_ONE.has(x.change));
  if (!rule.length) return [];
  const bases = sheetState.prepBase || {}, day = today(), any = by.filter(x => x.change === 'long').map(x => D.classes[x.key].name);
  const lists = name => (spellNamed(name) || onlyNamed(name))?.classes || [];
  const cs = rule.map(x => ({ x, base: bases[x.key], names: new Set(bases[x.key]?.names || []), a: 0, g: 0 })), counted = cs.filter(c => c.base);
  const n = c => Math.min(c.a, c.g), load = c => Math.max(c.a, c.g);
  const whose = (name, has) => {
    if (lists(name).some(k => any.includes(k))) return [];
    const w = counted.filter(has), own = w.filter(c => lists(name).includes(D.classes[c.x.key].name));
    return own.length ? own : w;
  };
  const on = lines.filter(l => l.on && !l.always).map(l => l.name), still = new Set(lines.filter(l => l.on || l.always).map(l => l.name));
  const gone = [...new Set(counted.flatMap(c => c.base.names))].filter(nm => !still.has(nm));
  const todo = [...on.map(nm => ['a', whose(nm, c => !c.names.has(nm))]), ...gone.map(nm => ['g', whose(nm, c => c.names.has(nm))])]
    .filter(t => t[1].length).sort((p, q) => (p[1].length > 1) - (q[1].length > 1)); // the ones only one class could have swapped first
  for (const [k, w] of todo) {
    const o = k === 'a' ? 'g' : 'a', pairs = w.filter(c => c[k] < c[o]);
    (pairs.length ? pairs : w).reduce((p, q) => n(q) < n(p) || n(q) === n(p) && load(q) < load(p) ? q : p)[k]++;
  }
  return cs.map(c => ({ key: c.x.key, who: c.x.name, type: c.x.change, n: n(c), allowed: 1, since: c.base?.since || null,
    at: c.base?.at || null, earlier: !!c.base?.at && c.base.at !== day }));
}
// Count a swap-one class's swaps from now. since: 'opened' | 'Long Rest' | 'level up' | 'now' (the section's "Count from
// now"); keys: class keys, a rule ('long1' | 'level'), or none = every such class; keep: only where nothing is counted yet.
// Kept in sheetState.prepBase, so it is saved in the PDF and one Undo step with the rest / level up / click that set it.
// A class gets none while no spell is marked (nothing to swap yet).
function prepBaseline(since, keys, { refresh = true, keep = false } = {}) {
  const P = preparedSpells(), names = P.lines.filter(l => l.on && !l.always).map(l => l.name), base = { ...sheetState.prepBase };
  for (const b of P.by) {
    if (!SWAP_ONE.has(b.change) || keys && (typeof keys === 'string' ? b.change !== keys : !keys.includes(b.key)) || keep && base[b.key]) continue;
    if (names.length) base[b.key] = { names, since, at: today() }; else delete base[b.key];
  }
  if (Object.keys(base).length) sheetState.prepBase = base; else delete sheetState.prepBase;
  if (refresh) refreshCharacter();
  else if (character.prepared) character.prepared.swaps = prepSwaps(P.lines, P.by); // up to date without a refresh
}

// Mark the spell on a line (or the first line holding that spell's name) as prepared or not: one Undo step
function setPrepared(target, on) {
  const line = typeof target === 'string' ? (prepLines ||= spellLines()).find(l => lineSpell(l)?.name === target) : target, s = line && lineSpell(line);
  if (!s) return false;
  transaction('Prepared spells', () => {
    writeMark(line, on, !!on && alwaysPrepared().has(s.name));
    // Once spells are marked, so are the always prepared ones: the sheet says it outside the app too
    const P = preparedSpells();
    if (P.marks) for (const l of P.lines) if (l.always && !l.on && l.line.field !== line.field) writeMark(l.line, true, true);
  });
  refreshCharacter();
  return true;
}

// Adds the parts of the character that need the rules data: classes, level, feats, species, weapons, spellcasting.
function readGameData() {
  const c = character;
  c.classes = parseClasses(c.classLevel, c.level);
  for (const x of c.classes) x.sub = subclassOf(x.key);
  c.level = c.classes.reduce((t, x) => t + x.level, 0) || (typeof c.level === 'number' ? c.level : null);
  if (typeof c.profBonus !== 'number') c.profBonus = D.rules.proficiencyBonusByLevel[Math.min(20, c.level || 1) - 1];
  const allText = Object.values(fields).filter(v => typeof v === 'string').join('\n');
  c.speciesData = findEntry(c.race, D.species, speciesNames);
  c.lineage = c.speciesData && findEntry(c.race, c.speciesData.subspecies, s => s.name.split(': ').pop());
  c.backgroundData = findEntry(c.background, D.backgrounds);
  // feats out of reach count only when kept ([DM allowed] on the sheet), see "Beyond the rules"
  const feats = findFeats(allText).map(x => ({ ...x, why: featWhy(x.feat) }));
  c.feats = feats.filter(x => x.kept || !x.why).map(x => x.feat.name);
  c.beyond = [...feats.filter(x => x.why).map(x => ({ id: 'feat:' + x.feat.name, kind: 'feat', name: x.feat.name, why: x.why, field: x.field, at: x.at, kept: x.kept })),
    ...featureClaims()];
  c.mods = Object.fromEntries(Object.keys(D.rules.abilities).map(ab => [ab, abilityMod(ab.toLowerCase())]));
  c.spellcasting = spellcasting();
  c.critRange = critRange();
  // A weapon line can also hold a spell (e.g. "Fire Bolt  +5  1d10 fire")
  c.weapons = weaponRows.map(r => {
    const name = String(currentValue(r.name) ?? '').trim();
    if (!name) return null;
    const spell = spellNamed(name), weapon = spell ? null : findEntry(name, WEAPONS);
    const magic = +(name.match(/\+\s*([1-3])\b/)?.[1] ?? 0);
    return { name, bonus: currentValue(r.bonus), damage: currentValue(r.damage), weapon, spell, magic,
      calc: weapon ? weaponAttack(weapon, magic) : spell ? spellRoll(spell) : null, fields: r };
  }).filter(Boolean);
  c.spells = findSpells(allText);
  c.prepared = preparedSpells();
  if (c.prepared.marks) { // a spell on a line that isn't marked (and isn't always prepared) can't be cast without asking
    const off = new Set(c.prepared.lines.filter(l => !l.on && !l.always).map(l => l.name));
    for (const x of c.spells) if (off.has(x.spell.name)) x.unprepared = true;
  }
  const bgSkills = c.backgroundData?.proficiencies ?? [];
  c.skills = D.rules.skills.map(s => {
    const v = c['skill:' + s.name], sheet = typeof v === 'number';
    return { name: s.name, ability: s.ability, fromSheet: sheet,
      mod: sheet ? v : c.mods[s.ability] + (bgSkills.includes('Skill: ' + s.name) ? c.profBonus : 0) };
  });
  const saveProfs = c.classes[0] ? D.classes[c.classes[0].key].saves : [];
  c.saves = Object.entries(D.rules.abilities).map(([ab, full]) => {
    const v = c['save:' + ab], sheet = typeof v === 'number';
    return { ability: ab, name: full, fromSheet: sheet, mod: sheet ? v : c.mods[ab] + (saveProfs.includes(ab) ? c.profBonus : 0) };
  });
  const pbInit = c.feats.includes('Alert') || c.speciesData?.features.some(f => f.grants?.initiativeBonus === 'PB'); // Alert, Hare-Trigger
  c.initiativeMod = typeof c.initiative === 'number' ? c.initiative : c.mods.DEX + (pbInit ? c.profBonus : 0);
}

// Weapon lines: a text field whose name mentions a weapon/attack is the weapon's name, and the boxes to its right
// on the same line are its attack bonus and damage (by their names when they say so, otherwise left to right).
const WEAPONISH = /wpn|weapon|attack|atk/;
const roleOf = n => /atk|bonus|hit/.test(n) ? 'bonus' : /dam|dmg/.test(n) ? 'damage'
  : /notes|range|prop|type|weight|ammo|mastery/.test(n) ? null : 'name';
function findWeaponRows() {
  const single = Object.keys(meta).filter(n => meta[n].text && !meta[n].multi);
  const rows = [];
  for (const n of single.filter(n => WEAPONISH.test(norm(n)) && roleOf(norm(n)) === 'name')) {
    const m = meta[n], cy = m.y + m.h / 2;
    const line = single.filter(o => o !== n && meta[o].page === m.page && meta[o].x > m.x &&
      Math.abs(meta[o].y + meta[o].h / 2 - cy) < m.h * .6).sort((a, b) => meta[a].x - meta[b].x);
    const byName = role => line.find(o => WEAPONISH.test(norm(o)) && roleOf(norm(o)) === role);
    const rest = line.filter(o => !WEAPONISH.test(norm(o)));
    const bonus = byName('bonus') ?? rest.shift(), damage = byName('damage') ?? rest.shift();
    rows.push({ name: n, bonus, damage });
  }
  return rows.sort((a, b) => meta[a.name].page - meta[b.name].page || meta[a.name].y - meta[b.name].y);
}

// ---- Stats flow into the boxes that depend on them -----------------------------------------
// Each box worked out from other stats gets a rule: Stealth = DEX modifier + PB (if proficient), AC = armor + DEX, ...
// When a stat changes, the box moves by however much its rule moved, so anything else in it (expertise, a magic item,
// a feat) is kept. An ability score sets its modifier box outright; an empty box is filled in.
const ABILITIES = Object.keys(D.rules.abilities);
const numIn = v => { const m = String(v ?? '').match(/([+-]?)\s*(\d+)/); return m ? (m[1] === '-' ? -1 : 1) * +m[2] : null; };
const withPB = (k, pb) => k === .5 ? Math.floor(pb / 2) : k * pb;
// "+4" by 1 -> "+5", "DC 13" -> "DC 14", "12" by -1 -> "11"
const shiftNumber = (text, delta) => String(text).replace(/([+-]?)\s*(\d+)/, (m, sign, n) => {
  const v = (sign === '-' ? -1 : 1) * +n + delta;
  return sign || v < 0 ? fmt(v) : String(v);
});
// "1d8+3 slashing" by 1 -> "1d8+4 slashing": the number after the first dice (or the first number if there are no dice)
const shiftFlat = (text, delta) => /\d+d\d+/.test(text)
  ? String(text).replace(/(\d+d\d+)(?:\s*([+-])\s*(\d+)(?![\dd]))?/, (m, dice, sign, n) => {
    const v = (sign === '-' ? -1 : 1) * (+n || 0) + delta;
    return dice + (v ? fmt(v) : '');
  })
  : shiftNumber(text, delta);

// The proficiency checkbox printed just left of a skill or save box, on the same line (cached per sheet)
let profBoxes = {};
function profBoxOf(field) {
  if (field in profBoxes) return profBoxes[field];
  const m = meta[field], cy = m && m.y + m.h / 2;
  let best = null, gap = m ? m.h * 3 : 0;
  for (const [n, c] of Object.entries(meta)) {
    if (!c.check || c.page !== m.page || Math.abs(c.y + c.h / 2 - cy) > m.h * .6) continue;
    const g = m.x - (c.x + c.w);
    if (g >= -2 && g < gap) { best = n; gap = g; }
  }
  return profBoxes[field] = best;
}
const PROF_KEYS = [...D.rules.skills.map(s => 'skill:' + s.name), ...ABILITIES.map(ab => 'save:' + ab)];

function currentStats() {
  const c = character, profs = {};
  for (const key of PROF_KEYS) {
    const f = fieldOf[key], box = f && meta[f] && profBoxOf(f);
    if (box) profs[f] = !!currentValue(box);
  }
  return { scores: Object.fromEntries(ABILITIES.map(ab => [ab, c[ab.toLowerCase()]])), mods: { ...c.mods }, pb: c.profBonus,
    level: c.level || 1, levelPB: D.rules.proficiencyBonusByLevel[Math.min(20, c.level || 1) - 1], cast: c.spellcasting.ability, profs };
}

// How DEX (and CON or WIS for Unarmored Defense) count toward AC. Only used when the AC box fits the armor named on the
// sheet (or no armor) plus at most a Shield and Defense, so a wrong guess never touches AC.
function acRule(s) {
  const c = character, ac = numIn(c.ac);
  if (ac == null) return null;
  const text = Object.values(fields).filter(v => typeof v === 'string').join('\n');
  const worn = D.armor.filter(a => new RegExp('\\b' + escapeRe(a.name.replace(/ Armor$/, '')) + '\\b', 'i').test(text))
    .sort((a, b) => b.name.length - a.name.length);
  const barbarian = c.classes.some(x => x.key === 'barbarian'), monk = c.classes.some(x => x.key === 'monk');
  const options = [...worn.map(a => [a.ac, a.dex === 'full' ? t => t.mods.DEX : a.dex === 'max2' ? t => Math.min(t.mods.DEX, 2) : () => 0]),
    [10, t => t.mods.DEX + (barbarian ? t.mods.CON : 0) + (monk ? t.mods.WIS : 0)]];
  const fit = options.find(([base, part]) => ac - base - part(s) >= 0 && ac - base - part(s) <= 3);
  return fit ? fit[1] : null;
}

// The rules for the boxes on this sheet. k (how many times PB counts: 0, ½ for Jack of All Trades, 1, 2 for Expertise)
// comes from the proficiency checkbox when there is one, otherwise from the number already in the box.
function rulesFor(s) {
  const c = character, out = [];
  const bard = c.classes.some(x => x.key === 'bard' && x.level >= 2);
  const add = (key, base, { prof = true, half = false, kDefault = 0, fill = true, signed = true, profField } = {}) => {
    const field = fieldOf[key];
    if (!field || !els[field]) return;
    const pf = profField ?? field, box = pf in s.profs, v = numIn(currentValue(field)), diff = v == null ? null : v - base(s);
    const kFromValue = d => d === s.pb ? 1 : d === 2 * s.pb ? 2 : half && d === Math.floor(s.pb / 2) ? .5 : 0;
    let k = 0;
    if (prof && box) k = diff == null ? +s.profs[pf] : s.profs[pf] ? (diff >= 2 * s.pb ? 2 : 1) : kFromValue(diff) === .5 ? .5 : 0;
    else if (prof) k = diff == null ? kDefault : kFromValue(diff);
    const f = box ? t => base(t) + withPB(t.profs[pf] ? Math.max(k, 1) : k === .5 ? .5 : 0, t.pb) : t => base(t) + withPB(k, t.pb);
    out.push({ field, f, fill, signed });
  };
  const bgSkills = c.backgroundData?.proficiencies ?? [], saveProfs = c.classes[0] ? D.classes[c.classes[0].key].saves : [];
  for (const sk of D.rules.skills) add('skill:' + sk.name, t => t.mods[sk.ability], { half: bard, kDefault: +bgSkills.includes('Skill: ' + sk.name) });
  for (const ab of ABILITIES) add('save:' + ab, t => t.mods[ab], { kDefault: +saveProfs.includes(ab) });
  add('initiative', t => t.mods.DEX, { half: bard, kDefault: +c.feats.includes('Alert') });
  add('passivePerception', t => 10 + t.mods.WIS, { half: bard, signed: false, profField: fieldOf['skill:Perception'],
    kDefault: +bgSkills.includes('Skill: Perception') });
  const caster = c.classes.some(casterOf);
  add('spellAttack', t => t.mods[t.cast], { kDefault: 1, fill: caster });
  add('spellDC', t => 8 + t.mods[t.cast], { kDefault: 1, fill: caster, signed: false });
  if (c.level) add('profBonus', t => t.levelPB, { prof: false });
  const level = s.level;
  add('hpMax', t => t.mods.CON * level, { prof: false, fill: false, signed: false }); // CON counts once per level
  const ac = acRule(s);
  if (ac) add('ac', ac, { prof: false, fill: false, signed: false });
  return out;
}

let snap = null; // stats, rules and weapon lines as of the previous refresh
function takeSnapshot(prev) {
  const stats = currentStats(), changed = !!prev && JSON.stringify(prev.stats) !== JSON.stringify(stats);
  // While stats are changing the rules from before stay (their k must not be re-read from half-updated boxes);
  // once things settle they are read again, which also picks up boxes the user typed into.
  return { stats, changed, rules: changed ? prev.rules : rulesFor(stats),
    weapons: character.weapons.map(w => ({ name: w.name, fields: w.fields, calc: w.calc })) };
}

function propagate(prev, now) {
  let wrote = false;
  const write = (f, v) => { if (v !== currentValue(f)) { writeField(f, v); wrote = true; } };
  for (const ab of ABILITIES) {
    const score = now.stats.scores[ab], f = fieldOf[ab.toLowerCase() + 'Mod'];
    if (f && typeof score === 'number' && score !== prev.stats.scores[ab]) write(f, fmt(Math.floor((score - 10) / 2)));
  }
  if (now.changed) {
    for (const r of prev.rules) {
      const delta = r.f(now.stats) - r.f(prev.stats);
      if (!delta) continue;
      const cur = currentValue(r.field);
      if (numIn(cur) != null) write(r.field, shiftNumber(cur, delta));
      else if (r.fill) write(r.field, r.signed ? fmt(r.f(now.stats)) : String(r.f(now.stats)));
    }
  }
  // Weapon lines: the same weapon (or spell) worked out again
  const hit = x => x.toHit ?? x.attack ?? x.dc, flat = x => x.parts ? x.parts[0]?.flat ?? 0 : parseDice(x.damage).flat;
  for (const w of prev.weapons) {
    const n = now.weapons.find(x => x.fields.name === w.fields.name);
    if (!n || n.name !== w.name || !n.calc || !w.calc) continue;
    const { bonus, damage } = w.fields;
    if (bonus && hit(n.calc) !== hit(w.calc)) {
      const cur = currentValue(bonus);
      write(bonus, numIn(cur) == null ? n.calc.bonusText : shiftNumber(cur, hit(n.calc) - hit(w.calc)));
    }
    if (damage && n.calc.text !== w.calc.text) {
      const cur = String(currentValue(damage) ?? '');
      if (!cur.trim() || cur === w.calc.text) write(damage, n.calc.text);
      else if (flat(n.calc) !== flat(w.calc)) write(damage, shiftFlat(cur, flat(n.calc) - flat(w.calc)));
    }
  }
  return wrote;
}

// After picking a weapon (or an attack spell) for a weapon line, fill its attack bonus and damage boxes
function fillWeapon(row, calc) {
  for (const [f, v] of [[row.bonus, calc.bonusText], [row.damage, calc.text]]) {
    if (f) writeField(f, v);
  }
  refreshCharacter();
}

// Spell list lines: single-line text fields named like "Spells 1014" (not the DC / attack / slot boxes)
const isSpellField = n => meta[n].text && !meta[n].multi && /spell/.test(norm(n)) &&
  !/ability|dc|save|atk|attack|bonus|class|slot|total|remain|expend|level|prep|header|mod/.test(norm(n));

// Every spell line in sheet order with the spell level it is for: { field, level (0 = cantrips, null = any), row }.
// The official 2024 sheet is one table with a level column (row = its other boxes). Named sheets list spells in a block
// per level under that level's slots box, so a line's level is the slots box nearest above it in its column (none = cantrips).
function spellLines() {
  if (sheetMap) return sheetMap.spellRows.filter(r => r.name in raw).map(r => ({ field: r.name, level: null, row: r }));
  const heads = [];
  for (let l = 1; l <= 9; l++) { const f = fieldOf['slots' + l]; if (f && meta[f]) heads.push({ l, m: meta[f] }); }
  return Object.keys(meta).filter(isSpellField).map(n => {
    const m = meta[n], cx = h => h.m.x + h.m.w / 2;
    const above = heads.filter(h => h.m.page === m.page && h.m.y < m.y && cx(h) > m.x - m.w * .3 && cx(h) < m.x + m.w)
      .sort((a, b) => b.m.y - a.m.y)[0];
    return { field: n, level: heads.length ? above?.l ?? 0 : null };
  }).sort((a, b) => meta[a.field].page - meta[b.field].page || meta[a.field].x - meta[b.field].x || meta[a.field].y - meta[b.field].y);
}

// Write a spell on a spell line; on the official sheet also its level, casting time, range and C / R / M boxes
function writeSpellLine(line, s) {
  const r = line.row, tail = !r && s.level && !prepBoxOf(line) && PREP_TAIL.test(fieldText(line.field)); // a swap keeps the mark
  writeField(line.field, s.name + (tail ? ' (prepared)' : ''));
  cantripNote(r, s);
  if (r) { // a name-only spell (spells.js spellListOnly) has no time, range or components: those boxes are left alone
    for (const [f, v] of [[r.level, String(s.level)], [r.time, s.time?.split(/,| or /)[0]], [r.range, s.range?.replace(/ feet\b/, ' ft')],
      [r.conc, !!s.conc], [r.ritual, !!s.ritual || /Ritual/.test(s.time || '')], [r.material, s.components ? /\bM\b/.test(s.components) : !!s.material]]) {
      if (f && v != null) writeField(f, v);
    }
  }
}

const spellHint = s => {
  const r = spellRoll(s);
  return [s.level ? 'Level ' + s.level : 'Cantrip', r.bonusText, r.text].filter(Boolean).join(' · ');
};
// The character's own class spells first
function spellItems(filter = () => true) {
  const mine = new Set(character.classes.map(x => D.classes[x.key].name));
  return D.spells.filter(filter).map(s => ({ label: s.name, data: s, hint: spellHint(s), mine: s.classes.some(c => mine.has(c)) }))
    .sort((a, b) => b.mine - a.mine);
}

// ---- Suggestions while typing --------------------------------------------------
// source: { list() -> [{ label, hint, data }], token (complete only the part after the last "/" or ","), after(item) }
const box = Object.assign(document.createElement('ul'), { id: 'suggest', hidden: true });
document.body.appendChild(box);
let sug = null;

const rank = (label, q) => {
  const l = label.toLowerCase();
  return l.startsWith(q) ? 0 : l.split(/[\s(]+/).some(w => w.startsWith(q)) ? 1 : l.includes(q) ? 2 : -1;
};

function openSuggest(el, source) {
  const cut = source.token ? el.value.search(/[^/,;&+]*$/) : 0, q = el.value.slice(cut).trim().toLowerCase();
  const items = q ? source.list().map(it => ({ it, r: rank(it.label, q) })).filter(x => x.r >= 0)
    .sort((a, b) => a.r - b.r).slice(0, 8).map(x => x.it) : [];
  if (!items.length || items.length === 1 && items[0].label.toLowerCase() === q) return closeSuggest();
  sug = { el, source, items, cut, active: 0 };
  const r = el.getBoundingClientRect();
  Object.assign(box.style, { left: r.left + scrollX + 'px', minWidth: Math.max(r.width, 200) + 'px' });
  renderSuggest();
  box.hidden = false;
  // under the box, or above it when the list would run off the bottom of the window (and there is more room above)
  const tall = box.offsetHeight, below = innerHeight - r.bottom, up = below < tall + 4 && r.top > below;
  box.style.top = (up ? r.top - tall - 2 : r.bottom + 2) + scrollY + 'px';
}

function renderSuggest() {
  box.replaceChildren(...sug.items.map((it, i) => {
    const li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('span');
    b.textContent = it.label; s.textContent = it.hint || '';
    li.append(b, s);
    li.classList.toggle('on', i === sug.active);
    li.addEventListener('mousedown', e => { e.preventDefault(); acceptSuggest(i); });
    li.addEventListener('mousemove', () => { if (sug.active !== i) { sug.active = i; renderSuggest(); } });
    return li;
  }));
}

function acceptSuggest(i) {
  const { el, source, items, cut } = sug, it = items[i];
  const before = el.value.slice(0, cut);
  closeSuggest();
  writeField(el.dataset.field, source.token ? before + (cut ? ' ' : '') + it.label + ' ' : it.label);
  refreshCharacter();
  source.after?.(it);
}

function closeSuggest() { sug = null; box.hidden = true; }

function suggestKey(e) {
  if (!sug || sug.el !== e.target) return;
  const n = sug.items.length;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { sug.active = (sug.active + (e.key === 'ArrowDown' ? 1 : n - 1)) % n; renderSuggest(); }
  else if (e.key === 'Enter' || e.key === 'Tab') acceptSuggest(sug.active);
  else if (e.key === 'Escape') closeSuggest();
  else return;
  e.preventDefault();
}

function attachSuggest(name, source) {
  for (const el of els[name] || []) {
    if (el.tagName !== 'INPUT' || el.type !== 'text') continue;
    el.autocomplete = 'off';
    el.addEventListener('input', () => { if (!writing) openSuggest(el, source); });
    el.addEventListener('keydown', suggestKey);
    el.addEventListener('blur', closeSuggest);
  }
}

function attachSuggesters() {
  // Weapons first, then spells that can go on an attack line (attack or save spells that deal damage)
  const weaponItems = () => [...WEAPONS.map(w => {
    const a = weaponAttack(w);
    return { label: w.name, calc: () => weaponAttack(w), hint: `${fmt(a.toHit)} · ${a.text}${a.proficient ? '' : ' (not proficient)'}` };
  }), ...spellItems(s => s.dmg && (s.atk || s.save) && !s.rider).map(it => ({ ...it, calc: () => spellRoll(it.data) }))];
  for (const row of weaponRows) attachSuggest(row.name, { list: weaponItems, after: it => fillWeapon(row, it.calc()) });
  for (const line of spellLines()) {
    attachSuggest(line.field, { list: () => spellItems(), after: it => { if (line.row) { writeSpellLine(line, it.data); refreshCharacter(); } } });
  }
  attachSuggest(fieldOf.classLevel, { token: true,
    list: () => Object.values(D.classes).map(c => ({ label: c.name, hint: `d${c.hitDie} · ${c.primaryAbility}` })) });
  attachSuggest(fieldOf.race, { list: () => D.species.flatMap(s => [
    { label: s.name, hint: s.brief ? s.source : `${s.size} · ${s.speed} ft${s.source ? ' · ' + s.source : ''}` },
    ...s.subspecies.map(l => ({ label: `${s.name} (${l.name.split(': ').pop()})`, hint: l.name.split(': ')[0] }))]) });
  attachSuggest(fieldOf.background, { list: () => D.backgrounds.map(b => ({ label: b.name, hint: `${b.abilityScores.join('/')} · ${b.feat}` })) });
}
// ---- end character data ----

// Extra things saved inside the PDF's metadata (the sheet mode, Killing Marble scores, your own effects ...).
// Other scripts read and change window.sheetState; 'sheet-loaded' fires once a PDF is open.
const STATE_KEY = 'DndSheetViewerState';
const sheetState = {};
// Scripts that add pages to the download (e.g. the Becoming Marble page): async (doc, PDFLib) => pages added at the end.
// Those pages are skipped when the PDF is opened again and replaced on the next download.
const pdfHooks = [];
let extraPages = 0;

const say = t => { $('status').textContent = t; };
const clean = s => s.replace(/[^\x20-\x7E\xA0-\xFF\n]/g, '?'); // Helvetica can only draw Latin-1

// ---- Undo / redo (Ctrl+Z, Ctrl+Y or Ctrl+Shift+Z) -------------------------------------
// One step = one thing you did: typing in one box (until you leave it) or a click on a checkbox, together with every box
// that followed it; or one action from code (level up, a rest, a spell slot: transaction()). A step holds each field's
// value before and after, and window.sheetState before and after when that changed. Changes to sheetState made outside a
// step (the effects tray, Killing Marble scores, concentration) become steps of their own, so the history stays in order:
// undoing a rest never throws away an effect added after it.
const history = { undo: [], redo: [] };
let step = null, replaying = false, stateMark = '{}'; // sheetState as of the last step
const fieldText = name => { const v = currentValue(name); return Array.isArray(v) ? v.join('\n') : v ?? ''; };
const changedStep = s => s.state || [...s.changes.values()].some(c => c.before !== c.after);
const stateJSON = () => JSON.stringify({ ...sheetState, extraPages: undefined }); // extraPages only matters to the download
const STATE_LABELS = { marble: 'Killing Marble', mode: 'Sheet mode', effects: 'Effects', spellsOn: 'Spells on you', concentration: 'Concentration',
  used: 'Feature uses', slotsUsed: 'Spell slots', hitDiceSpent: 'Hit Point Dice', beyondIgnored: 'Beyond the rules', prepBase: 'Prepared spell swaps' };

function newStep(s) {
  history.undo.push(s);
  if (history.undo.length > 200) history.undo.shift();
  history.redo = [];
  return s;
}

// A change to sheetState since the last step becomes its own step (named after what changed)
function syncState() {
  if (replaying || step?.tx) return;
  const now = stateJSON();
  if (now === stateMark) return;
  const a = JSON.parse(stateMark), b = JSON.parse(now);
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
  closeStep();
  newStep({ label: [...new Set(keys.map(k => STATE_LABELS[k] || k))].join(', '), changes: new Map(), state: { before: stateMark, after: now } });
  stateMark = now;
  undoButtons();
}

function record(name, before, after) {
  if (replaying || before === after) return;
  // your edit in another box starts a new step; boxes that follow it (written by code) join the step that is open
  if (!step || !writing && !step.tx && step.field !== name) {
    syncState();
    closeStep();
    step = newStep({ field: writing ? null : name, changes: new Map() });
    if (writing) { const s = step; queueMicrotask(() => { if (step === s) closeStep(); }); } // a write from code: its own step
  }
  const c = step.changes.get(name);
  if (c) c.after = after; else step.changes.set(name, { before, after });
  undoButtons();
}

function closeStep() {
  if (!step) return;
  if (!changedStep(step) && history.undo.includes(step)) history.undo.splice(history.undo.indexOf(step), 1);
  step = null;
  undoButtons();
}

// Group everything fn writes (to the sheet and to sheetState) into one step called label
function transaction(label, fn) {
  if (step?.tx) return fn(); // already inside one
  syncState();
  closeStep();
  const s = step = newStep({ tx: true, label, changes: new Map() }), before = stateJSON();
  try { return fn(); } finally {
    const after = stateJSON();
    if (after !== before) s.state = { before, after };
    stateMark = after;
    if (step === s) closeStep();
  }
}

// Put a step's values back (which = 'before' to undo, 'after' to redo). The boxes are set as they were, so nothing follows.
function replay(s, which) {
  replaying = true;
  for (const [name, c] of s.changes) writeField(name, c[which]);
  if (s.state) {
    const st = JSON.parse(s.state[which]);
    for (const k in sheetState) if (k !== 'extraPages') delete sheetState[k];
    Object.assign(sheetState, st);
    document.dispatchEvent(new CustomEvent('sheet-state-change'));
    window.effects?.changed();
    stateMark = stateJSON(); // after the redraws, which may fill in defaults
  }
  replaying = false;
  snap = null;
  refreshCharacter();
  undoButtons();
  document.dispatchEvent(new CustomEvent('history-replay')); // Undo / Redo done (beyond.js doesn't ask about what it brought back)
}

// What a step is called: "Level up", "STR", "Stealth" (by its stat key), else the field's own name
const KEY_LABELS = { hp: 'Current HP', hpMax: 'Max HP', hpTemp: 'Temp HP', classLevel: 'Class', ac: 'AC', profBonus: 'Proficiency Bonus',
  passivePerception: 'Passive Perception', hitDice: 'Hit Dice', hitDiceSpent: 'Hit Dice spent', race: 'Species', name: 'Name' };
function stepLabel(s) {
  if (s.label) return s.label;
  if (!s.field) return 'a change';
  const key = Object.keys(fieldOf).find(k => fieldOf[k] === s.field);
  if (!key) return s.field;
  return KEY_LABELS[key] || (/^(str|dex|con|int|wis|cha)$/.test(key) ? key.toUpperCase() : key.replace(/^skill:/, '').replace(/^save:(\w+)/, '$1 save'));
}
const stepText = s => {
  const more = s.changes.size - (s.field ? 1 : 0);
  return stepLabel(s) + (s.field && more > 0 ? ` (and ${more} box${more > 1 ? 'es' : ''} that followed)` : '');
};

function undo() {
  syncState();
  closeStep();
  const s = history.undo.pop();
  if (!s) return say('Nothing to undo.');
  replay(s, 'before');
  history.redo.push(s);
  say('Undone: ' + stepText(s) + '. Ctrl+Y brings it back.');
}
function redo() {
  if (stateJSON() !== stateMark) return syncState(); // something changed since: that is the newest step now, nothing to redo
  closeStep();
  const s = history.redo.pop();
  if (!s) return say('Nothing to redo.');
  replay(s, 'after');
  history.undo.push(s);
  say('Redone: ' + stepText(s) + '.');
}
function undoButtons() {
  const u = history.undo.findLast(changedStep), r = history.redo.at(-1);
  $('undo').disabled = !u; $('redo').disabled = !r;
  $('undo').title = u ? `Undo: ${stepLabel(u)} (Ctrl+Z)` : 'Undo (Ctrl+Z)';
  $('redo').title = r ? `Redo: ${stepLabel(r)} (Ctrl+Y)` : 'Redo (Ctrl+Y)';
  markUnsaved();
}

// ---- Unsaved changes: the Download button shows a dot, and closing the tab asks first -------------------------
let savedStamp = '';
const sameValue = (a, b) => String(Array.isArray(a) ? a.join('\n') : a ?? '') === String(Array.isArray(b) ? b.join('\n') : b ?? '');
const stamp = () => JSON.stringify([Object.entries(edits).filter(([n, e]) => !sameValue(e.value, raw[n])).map(([n, e]) => [n, e.value]),
  notes.filter(n => n.text.trim()).map(n => [n.page, n.x, n.y, n.text]), { ...sheetState, extraPages: 0 }]);
const unsaved = () => !!bytes && stamp() !== savedStamp;
function markUnsaved() {
  const u = unsaved();
  $('download').classList.toggle('unsaved', u);
  $('download').title = u ? 'You have changes that are not in a downloaded PDF yet' : '';
}

async function load(file) {
  if (!file || !/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') return say('Please choose a PDF file.');
  fileName = file.name.replace(/\.pdf$/i, '');
  bytes = new Uint8Array(await file.arrayBuffer());
  edits = {}; notes = []; setAddMode(false);
  $('pages').innerHTML = ''; raw = {}; els = {}; meta = {}; profBoxes = {}; prepLines = null; snap = null; weaponRows = []; closeSuggest();
  history.undo = []; history.redo = []; step = null;
  say('Loading…');
  try {
    const pdf = await pdfjsLib.getDocument({ data: bytes.slice() }).promise;
    const info = await pdf.getMetadata().catch(() => null);
    let saved = {};
    try { saved = JSON.parse(info?.info?.Custom?.[STATE_KEY] || '{}'); } catch { /* not ours */ }
    for (const k in sheetState) delete sheetState[k];
    Object.assign(sheetState, saved);
    extraPages = Math.max(0, Math.min(+saved.extraPages || 0, pdf.numPages - 1));
    let fields = 0;
    for (let n = 1; n <= pdf.numPages - extraPages; n++) fields += await renderPage(await pdf.getPage(n), n - 1);
    sheetMap = detectSheet(pdf.numPages - extraPages);
    resolveFields();
    if (sheetMap) {
      for (const [key, box] of Object.entries(sheetMap.profChecks)) if (fieldOf[key]) profBoxes[fieldOf[key]] = box;
      weaponRows = sheetMap.weapons.filter(r => r[0] in raw).map(([name, bonus, damage]) => ({ name, bonus, damage }));
    } else weaponRows = findWeaponRows();
    attachSuggesters();
    syncCantrips();
    const stats = refreshCharacter();
    prepBaseline('opened', null, { refresh: false, keep: true }); // swap-one classes the PDF has no count for start one
    console.log('PDF field names:', Object.keys(raw));
    console.log('Weapon lines (name / attack bonus / damage fields):', weaponRows);
    console.table(character);
    $('download').disabled = $('addText').disabled = false;
    document.dispatchEvent(new CustomEvent('sheet-loaded'));
    history.undo = []; history.redo = []; step = null; // boxes filled in while opening are not something to undo
    stateMark = stateJSON();
    savedStamp = stamp();
    undoButtons();
    say(fields ? `${sheetMap ? sheetMap.name.replace(/ \(.*/, '') + ': ' : ''}${fields} editable fields found, ${stats} stats and ${weaponRows.length} weapon lines read into "character". Click a field to change it.`
               : 'No form fields in this PDF. Use "+ Add text" to type anywhere on the sheet.');
  } catch (err) { console.error(err); say('Could not open that PDF: ' + err.message); }
}

async function renderPage(page, idx) {
  const vp = page.getViewport({ scale: SCALE }), dpr = Math.min((window.devicePixelRatio || 1) * 2, 3); // extra pixels keep it sharp when zoomed in
  const wrap = document.createElement('div'), canvas = document.createElement('canvas');
  wrap.className = 'page'; wrap.style.width = vp.width + 'px'; wrap.style.height = vp.height + 'px';
  canvas.width = vp.width * dpr; canvas.height = vp.height * dpr;
  canvas.style.width = vp.width + 'px'; canvas.style.height = vp.height + 'px';
  wrap.appendChild(canvas); $('pages').appendChild(wrap);
  await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp,
    transform: [dpr, 0, 0, dpr, 0, 0], annotationMode: pdfjsLib.AnnotationMode.ENABLE_FORMS }).promise;

  let count = 0;
  for (const a of await page.getAnnotations()) {
    if (a.subtype === 'Widget' && a.fieldName) raw[a.fieldName] = a.checkBox ? !!a.fieldValue && a.fieldValue !== 'Off' : a.fieldValue;
    if (a.subtype !== 'Widget' || a.readOnly || a.pushButton || !a.fieldName) continue;
    const el = makeField(a); if (!el) continue;
    const [x1, y1, x2, y2] = vp.convertToViewportRectangle(a.rect), h = Math.abs(y2 - y1);
    const da = a.defaultAppearanceData && a.defaultAppearanceData.fontSize;
    el.className = 'field';
    el.style.cssText = `left:${Math.min(x1, x2)}px;top:${Math.min(y1, y2)}px;width:${Math.abs(x2 - x1)}px;height:${h}px;` +
      `font-size:${a.multiLine ? (da > 0 ? da * SCALE : 13) : Math.max(9, Math.min(da > 0 ? da * SCALE : h * .62, h * .85, 18))}px;` +
      `text-align:${['left', 'center', 'right'][a.textAlignment || 0]}`;
    el.dataset.field = a.fieldName;
    wrap.appendChild(el); count++;
    (els[a.fieldName] ||= []).push(el);
    meta[a.fieldName] ??= { page: idx, x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h,
      text: a.fieldType === 'Tx', multi: !!a.multiLine, check: !!a.checkBox };
  }
  wrap.addEventListener('click', e => {
    if (addMode && !e.target.closest('.field,.note')) addNote(wrap, idx, vp, e);
  });
  return count;
}

function makeField(a) {
  const name = a.fieldName, v = a.fieldValue;
  let el;
  if (a.fieldType === 'Tx') {
    el = document.createElement(a.multiLine ? 'textarea' : 'input');
    el.value = Array.isArray(v) ? v.join('\n') : (v ?? '');
    if (a.maxLen) el.maxLength = a.maxLen;
    el.addEventListener('input', () => { const before = fieldText(name); edits[name] = { type: 'text', value: el.value }; record(name, before, el.value); });
  } else if (a.fieldType === 'Btn' && a.checkBox) {
    el = document.createElement('input'); el.type = 'checkbox';
    el.checked = !!v && v !== 'Off';
    el.addEventListener('change', () => { const before = !!currentValue(name); edits[name] = { type: 'check', value: el.checked }; record(name, before, el.checked); });
  } else if (a.fieldType === 'Btn' && a.radioButton) {
    el = document.createElement('input'); el.type = 'radio'; el.name = name;
    el.checked = v === a.buttonValue;
    el.addEventListener('change', () => { if (el.checked) edits[name] = { type: 'choice', value: a.buttonValue }; });
  } else if (a.fieldType === 'Ch' && !a.multiSelect) {
    el = document.createElement('select');
    for (const o of a.options || []) el.add(new Option(o.displayValue, o.exportValue));
    el.value = Array.isArray(v) ? v[0] : (v ?? '');
    el.addEventListener('change', () => { edits[name] = { type: 'choice', value: el.value }; });
  }
  return el;
}

// Free text for flat PDFs or anything without a field
function addNote(wrap, idx, vp, e) {
  const r = wrap.getBoundingClientRect(), left = (e.clientX - r.left) / zoom, top = (e.clientY - r.top) / zoom - 10;
  const n = { page: idx, text: '', size: 11 };
  [n.x, n.y] = vp.convertToPdfPoint(left + 3, top + 16);
  const el = document.createElement('input');
  el.className = 'note';
  el.style.cssText = `left:${left}px;top:${top}px;font-size:${n.size * SCALE}px`;
  el.addEventListener('input', () => { n.text = el.value; el.style.width = Math.max(60, el.value.length * n.size * SCALE * .6 + 10) + 'px'; });
  el.addEventListener('blur', () => { if (!el.value.trim()) { el.remove(); notes = notes.filter(x => x !== n); } });
  wrap.appendChild(el); notes.push(n); el.focus(); setAddMode(false);
}

// Zoom: pages use the CSS --zoom value; keep the middle of the screen in place while it changes
function setZoom(pct) {
  const root = document.documentElement;
  const fx = (scrollX + innerWidth / 2) / (root.scrollWidth || 1), fy = (scrollY + innerHeight / 2) / (root.scrollHeight || 1);
  zoom = pct / 100;
  closeSuggest();
  root.style.setProperty('--zoom', zoom);
  $('zoom').value = pct;
  $('zoom').style.setProperty('--fill', (pct - 50) / 150);
  $('zoomPct').textContent = pct + '%';
  scrollTo(fx * root.scrollWidth - innerWidth / 2, fy * root.scrollHeight - innerHeight / 2);
}

function setAddMode(on) {
  addMode = on;
  $('addText').classList.toggle('on', on);
  $('pages').classList.toggle('adding', on);
  if (on) say('Click on the sheet where you want to type.');
}

async function download() {
  say('Building your PDF…');
  try {
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true }), form = doc.getForm();
    for (let i = 0; i < extraPages; i++) doc.removePage(doc.getPageCount() - 1); // added last time, rebuilt below
    let skipped = 0;
    for (const [name, ed] of Object.entries(edits)) {
      const apply = val => {
        const f = form.getField(name);
        if (ed.type === 'text') f.setText(val || undefined);
        else if (ed.type === 'check') ed.value ? f.check() : f.uncheck();
        else f.select(val);
      };
      try { apply(ed.value); }
      catch { try { apply(typeof ed.value === 'string' ? clean(ed.value) : ed.value); } catch (err) { skipped++; console.warn('Skipped', name, err); } }
    }
    const font = await doc.embedFont(StandardFonts.Helvetica), pages = doc.getPages();
    for (const n of notes) {
      if (n.text.trim()) pages[n.page].drawText(clean(n.text), { x: n.x, y: n.y, size: n.size, font, color: rgb(0, 0, 0) });
    }
    let added = 0;
    for (const hook of pdfHooks) added += (await hook(doc, PDFLib)) || 0;
    sheetState.extraPages = added;
    doc.getInfoDict().set(PDFLib.PDFName.of(STATE_KEY), PDFLib.PDFHexString.fromText(JSON.stringify(sheetState)));
    const out = await doc.save();
    savedStamp = stamp();
    markUnsaved();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([out], { type: 'application/pdf' }));
    a.download = fileName + '-edited.pdf';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    say(skipped ? `Downloaded, but ${skipped} field(s) couldn't be saved.` : 'Downloaded. Keep editing and download again any time.');
  } catch (err) { console.error(err); say('Could not save: ' + err.message); }
}

$('pages').addEventListener('input', () => { if (!writing) refreshCharacter(); });
$('pages').addEventListener('change', () => { if (!writing) { syncCantrips(); refreshCharacter(); } });
// leaving a box ends its undo step (typing in it again later is a new step)
$('pages').addEventListener('focusout', e => { if (step && !step.tx && step.field === e.target.dataset?.field) closeStep(); });
addEventListener('resize', closeSuggest);
// Ctrl+Z / Ctrl+Y on the sheet. Other text boxes (the roller, level up, the effects tray) keep their own undo.
addEventListener('keydown', e => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey || !bytes) return;
  const k = e.key.toLowerCase(), back = k === 'z' && !e.shiftKey, fwd = k === 'y' || k === 'z' && e.shiftKey;
  if (!back && !fwd) return;
  const t = e.target;
  if (t.matches?.('input, textarea, select, [contenteditable]') && !t.classList.contains('field')) return;
  if (document.querySelector('.ask-back')) return; // a question is open
  e.preventDefault();
  back ? undo() : redo();
});
$('undo').addEventListener('click', undo);
$('redo').addEventListener('click', redo);
for (const ev of ['effects-change', 'resources-change', 'sheet-state-change']) document.addEventListener(ev, () => { syncState(); markUnsaved(); });
addEventListener('beforeunload', e => { if (unsaved()) { e.preventDefault(); e.returnValue = ''; } });
Object.assign(window, { character, fields, setStat, getField: currentValue, sheetState, pdfHooks,
  calc: { weaponAttack, spellRoll, parseDice, diceText, cantripTier, fmt, WEAPONS, slotsFor, pactOf, casterOf, subclassOf, classRe } }); // used by roller.js
// Reading and writing the sheet by stat key, for levelup.js. set() refreshes "character" (and the boxes that follow).
window.sheet = {
  get map() { return sheetMap; },
  get loaded() { return !!bytes; },
  transaction, undo, redo,
  field: key => fieldOf[key] ?? null,
  get: currentValue,
  set(name, value) { const ok = writeField(name, value); if (ok) refreshCharacter(); return ok; },
  // several fields at once, then one refresh: [[field name, value], ...] (the sheet maker writes scores and modifiers together)
  setMany(pairs) { let n = 0; for (const [name, value] of pairs) if (name && writeField(name, value)) n++; refreshCharacter(); return n; },
  weaponRows: () => weaponRows.map(r => ({ ...r })),
  profBox: key => fieldOf[key] && meta[fieldOf[key]] ? profBoxOf(fieldOf[key]) : null,
  multiline: name => !!meta[name]?.multi,
  spellLines,
  writeSpell(line, s) { writeSpellLine(line, s); refreshCharacter(); },
  setPrepared, // (line or spell name, true / false): marks it prepared on the sheet (character.prepared reads it back)
  prepBaseline, // (since, keys, { refresh, keep }): count prepared spell swaps from now (sheetState.prepBase, character.prepared.swaps)
  spellNamed,
  dmMark: DM_MARK // follows a thing kept beyond the rules (beyond.js)
};
window.openPdf = load; // open a PDF File (the sheet maker's blank sheet); resolves once it is loaded
$('file').addEventListener('change', e => { load(e.target.files[0]); e.target.value = ''; });
$('addText').addEventListener('click', () => setAddMode(!addMode));
$('zoom').addEventListener('input', e => setZoom(+e.target.value));
$('zoomPct').addEventListener('click', () => setZoom(100));
const zoomBy = step => setZoom(Math.max(50, Math.min(200, Math.round(zoom * 20 + step) * 5)));
$('zoomIn').addEventListener('click', () => zoomBy(2));
$('zoomOut').addEventListener('click', () => zoomBy(-2));
// Ctrl + mouse wheel zooms the sheet instead of the whole page
addEventListener('wheel', e => {
  if (!e.ctrlKey || !document.querySelector('.page')) return;
  e.preventDefault();
  zoomBy(e.deltaY < 0 ? 1 : -1);
}, { passive: false });
$('download').addEventListener('click', download);
addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('drag'); });
addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('drag'); });
addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('drag'); load(e.dataTransfer.files[0]); });
refreshCharacter(); // an empty character, so the roller works before a sheet is loaded
})();