/* Level up: the "Level up" button in the header asks first, then opens a window (drag it by its title bar) that walks
   through the new level: which class gets it (multiclassing allowed), Hit Points (fixed value or a roll), the new
   features with the choices they ask for, then new spells. Nothing touches the sheet until Apply on the last page, which
   lists every change with a tick box each; afterwards the window stays open as a note of what changed.
   Writes go through window.sheet (script.js), so the boxes that follow a stat (PB, modifiers, skills, HP from CON ...)
   move by themselves. Rules data: DND.classes / feats / species (the classes.js header explains choice and grants). */
(() => {
'use strict';
const D = window.DND, C = window.character, S = window.sheet, $ = id => document.getElementById(id);
const { fmt, casterOf, classRe } = window.calc;

// h('div', { class: 'x', onclick: fn }, child, 'text', [more]) -> element
const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat(Infinity).filter(k => k != null && k !== false));
  return e;
};
const rnd = d => crypto.getRandomValues(new Uint32Array(1))[0] % d + 1;
const ABS = Object.keys(D.rules.abilities), SKILLS = D.rules.skills;
const numIn = v => { const m = String(v ?? '').match(/([+-]?)\s*(\d+)/); return m ? (m[1] === '-' ? -1 : 1) * +m[2] : null; };
// "+4" by 1 -> "+5", "30 ft" by 10 -> "40 ft"
const shift = (text, d) => String(text).replace(/([+-]?)\s*(\d+)/, (m, sign, n) => {
  const v = (sign === '-' ? -1 : 1) * +n + d;
  return sign || v < 0 ? fmt(v) : String(v);
});
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const modOf = s => Math.floor((s - 10) / 2);
const pbAt = lvl => D.rules.proficiencyBonusByLevel[Math.min(20, Math.max(1, lvl)) - 1];
const sum = a => a.reduce((t, x) => t + x, 0);
const toggle = (arr, x) => { const i = arr.indexOf(x); if (i < 0) arr.push(x); else arr.splice(i, 1); };
const textOf = v => String(v ?? '').trim();
// A spell by name, Basic Rules names (aliases) too; spells.js's name-only list (no rules text) as the fallback
const spellByName = n => n && (D.spells.find(s => s.name === n || s.aliases?.includes(n)) || D.spellListOnly.find(s => s.name === n)) || null;
// A count that grows at some class levels ({ 3: 3, 7: 5 }): the number at this level
const knownAt = (map, lvl) => Object.entries(map || {}).reduce((n, [l, v]) => +l <= lvl ? v : n, 0);

let L = null;   // the level-up in progress, null while the window is closed
let win = null; // the window

// ---- The character before and after -----------------------------------------------------
const cls = () => D.classes[L.key];
// The background: a custom one from the sheet maker (start({ background })), else the one the Background box names
const bgData = () => L?.bg || C.backgroundData;
const total =() => C.classes.reduce((t, c) => t + c.level, 0);
const classLevel = () => L.isNew ? 1 : C.classes.find(c => c.key === L.key).level + 1;
const charLevel = () => total() + 1;
const tableRow = lvl => cls().levels[lvl - 1];
// The classes after the level; the class going up carries the subclass it has (or picks now), for subclass spellcasting
const newClasses = () => {
  const sub = subclass().data || null;
  return L.isNew ? [...C.classes, { key: L.key, name: cls().name, level: 1, sub: null }]
    : C.classes.map(c => c.key === L.key ? { ...c, level: c.level + 1, sub } : c);
};
const score = ab => typeof C[ab.toLowerCase()] === 'number' ? C[ab.toLowerCase()] : null;
const who = () => textOf(C.name) || 'Your character';
const primaryOf = key => ABS.find(ab => D.rules.abilities[ab] === D.classes[key].primaryAbility.split(/ or | and /)[0]) || 'STR';

// Multiclassing needs 13+ in the main ability of the new class and of every class you already have
// (the Blood Hunter: STR or DEX, and INT)
const needText = m => [m.requiresOneOf && `${m.requiresOneOf.join(' or ')} 13`, `${m.requires.join(m.requiresAny ? ' or ' : ' and ')} 13`].filter(Boolean).join(' and ');
function missingFor(key) {
  return [...C.classes.map(c => c.key), key].flatMap(k => {
    const m = D.classes[k].multiclass, ok = a => (score(a) ?? 0) >= 13;
    return (m.requiresAny ? m.requires.some(ok) : m.requires.every(ok)) && (!m.requiresOneOf || m.requiresOneOf.some(ok)) ? []
      : [`${needText(m)} for ${D.classes[k].name}`];
  });
}

// 0 = not proficient, 1 = proficient, 2 = Expertise: from the box's checkbox or the number in it
function profLevel(key, ab) {
  const v = C[key], pb = C.profBonus, box = S.profBox(key), diff = typeof v === 'number' ? v - C.mods[ab] : null;
  if (box) return S.get(box) ? (diff != null && diff >= 2 * pb ? 2 : 1) : 0;
  if (diff != null) return diff >= 2 * pb ? 2 : diff >= pb ? 1 : 0;
  return key.startsWith('skill:') && (bgData()?.proficiencies ?? []).includes('Skill: ' + key.slice(6)) ? 1 : 0;
}
const skillAb = name => SKILLS.find(s => s.name === name).ability;

// ---- Subclass ------------------------------------------------------------------------------
// Every subclass of the class is in the data (the free-rules one first); script.js finds the one the sheet names.
// "Another subclass" (a typed name) is for anything else: its features become notes to add by hand.
const OTHER_SUB = 'Another subclass';
const subsOf = key => D.classes[key].subclasses || [D.classes[key].subclass];
const subNamed = name => subsOf(L.key).find(s => s.name === name) || null;

// -> { none } before the subclass level, else { data (the subclass; null = one outside the data), name, choosing, ask,
// here (a subclass feature at this level) }
function subclass() {
  const c = cls(), lvl = classLevel(), pickF = c.features.find(f => f.choice?.type === 'subclass'), at = pickF?.lvl ?? 3;
  if (lvl < at) return { none: true };
  const here = tableRow(lvl).features.includes(pickF?.name);
  if (lvl === at) {
    const p = L.picks.subclass ||= { name: subsOf(L.key)[0].name, other: '' }, data = subNamed(p.name);
    return { choosing: true, data, name: data ? data.name : textOf(p.other), here };
  }
  const found = C.classes.find(x => x.key === L.key)?.sub;
  if (found) return { data: found, name: found.name, here };
  const data = subNamed(L.picks.subHave ?? subsOf(L.key)[0].name);
  return { data, name: data ? data.name : textOf(L.picks.subWhich?.other) || textOf(C.subclass), here, ask: here };
}
// The subclass's own spellcasting (third casters, the Profane Soul), when it has it
const subCaster = () => subclass().data?.spellcasting || null;

// ---- What the level brings ---------------------------------------------------------------
// Feature cards: class and subclass features at the new class level, table counts that go up without a feature of their
// own (Weapon Mastery, Eldritch Invocations), and species traits at the new character level.
function gains() {
  const c = cls(), lvl = classLevel(), src = `${c.name} ${lvl}`, out = [];
  // a feature, then its further picks (more) as parts: shown in its card, written in its line; a part with `if` only
  // when that option of the feature is picked (Kobold Legacy: Craftiness asks for a skill)
  const push = (f, id, from, kind = 'feature') => {
    out.push({ ...f, id, src: from, kind });
    (f.more || []).forEach((ch, i) => {
      if (!ch.if || L.picks[id] === ch.if) out.push({ id: `${id}#${i + 1}`, name: f.name, src: from, kind, choice: ch, part: id, text: '' });
    });
  };
  for (const f of c.features.filter(f => f.lvl === lvl)) push(f, `c${lvl}:${f.name}`, src);
  const sub = subclass();
  if (sub.data && sub.here) {
    for (const f of sub.data.features.filter(f => f.lvl === lvl)) push(f, `s${lvl}:${f.name}`, sub.data.name);
  } else if (sub.here && !sub.none) {
    out.push({ id: 'subOther', name: `${sub.name || 'Subclass'} feature`, src, kind: 'feature', manual: true,
      text: `Your subclass gives a feature at ${c.name} level ${lvl}. It isn't in the rules data, so add it to the sheet yourself.` });
  }
  // lists that grow at this level without a feature that picks from them (more maneuvers at Fighter 7, a blood curse at 6 ...)
  for (const [id, list] of Object.entries(listsHere())) {
    const n = listMore(list);
    if (n > 0 && !out.some(f => f.choice?.type === 'list' && f.choice.list === id)) {
      out.push({ id: `list:${id}`, name: list.title, src: list.sub ? sub.data.name : src, kind: 'feature', choice: { type: 'list', list: id }, added: true,
        text: `You learn ${n} more (you may also swap one you know).` });
    }
  }
  // a Wizard savant (Evoker, Abjurer ...): one free spellbook spell of the school at each new level of spell slots
  if (sub.data?.savant && !sub.choosing && newSlotLevel()) {
    out.push({ id: 'savant', name: `${sub.data.savant} Savant`, src: sub.data.name, kind: 'feature', choice: { type: 'spellbook', count: 1, school: sub.data.savant },
      text: `A new level of spell slots: add one ${sub.data.savant} Wizard spell to your spellbook for free.` });
  }
  const now = tableRow(lvl), before = L.isNew ? {} : tableRow(lvl - 1), more = k => (now[k] || 0) - (before[k] || 0);
  if (masteryMore() > 0 && !out.some(f => f.choice?.type === 'weaponMastery')) {
    out.push({ id: `wm${lvl}`, name: 'Weapon Mastery', src, kind: 'feature', choice: { type: 'weaponMastery' },
      text: `You can use the mastery property of ${plural(masteryMore(), 'more kind')} of weapon.` });
  }
  if (more('eldritchInvocations') > 0 && !out.some(f => f.choice?.type === 'invocations')) {
    out.push({ id: `ei${lvl}`, name: 'Eldritch Invocations', src, kind: 'feature', choice: { type: 'invocations' },
      text: `You learn ${plural(more('eldritchInvocations'), 'more invocation')}.` });
  }
  // a new character's level 1: the Origin feat of the background (preselected, see start())
  const bg = L.first && bgData();
  if (bg?.feat) out.push({ id: 'origin', name: 'Origin feat', src: `${bg.name} background`, kind: 'feature', choice: { type: 'feat', category: 'origin' },
    text: `Your background gives you an Origin feat: ${bg.feat}.` });
  const sp = C.speciesData, lv = charLevel();
  for (const f of sp?.features || []) if (f.lvl === lv) push(f, `sp:${f.name}`, sp.name, 'species');
  return out;
}
// Weapon kinds to master gained at this level (every class with Weapon Mastery has its count per level)
const masteryMore = () => {
  const by = cls().weaponMastery?.countByLevel, lvl = classLevel();
  return by ? by[lvl - 1] - (L.isNew ? 0 : by[lvl - 2]) : 0;
};
// Lists to pick from (classes.js header: lists): the class's (blood curses, magic item plans) and the subclass's (maneuvers)
const listsHere = () => ({ ...cls().lists, ...Object.fromEntries(Object.entries(subclass().data?.lists || {}).map(([id, l]) => [id, { ...l, sub: true }])) });
const listOf = id => listsHere()[id];
// How many more of a list you know at this level: by a column of the class table or by the list's own counts
const listMore = list => {
  const lvl = classLevel(), at = l => list.column ? cls().levels[l - 1]?.[list.column] || 0 : knownAt(list.known, l);
  return at(lvl) - (L.isNew || lvl < 2 ? 0 : at(lvl - 1));
};
// A higher level of spell slots than the class had a level ago (its own table)
const newSlotLevel = () => {
  const top = lvl => lvl < 1 ? 0 : (cls().levels[lvl - 1].spells?.slots || []).reduce((m, n, i) => n ? i + 1 : m, 0);
  return !L.isNew && top(classLevel()) > top(classLevel() - 1);
};
// How many picks a table-driven choice gets at this level
const countOf = f => {
  if (f.choice.type === 'weaponMastery') return masteryMore();
  if (f.choice.type === 'list') return listMore(listOf(f.choice.list) || {});
  if (f.choice.type !== 'invocations') return f.choice.count || 1;
  const now = tableRow(classLevel()), before = L.isNew ? {} : tableRow(classLevel() - 1);
  return (now.eldritchInvocations || 0) - (before.eldritchInvocations || 0);
};

// The numbers in the class table that change ("Rages 3 -> 4")
const NUMBERS = { attacks: 'Attacks per Attack action', rages: 'Rages', rageDamage: 'Rage Damage', weaponMastery: 'Weapon Mastery kinds',
  bardicInspirationDie: 'Bardic Inspiration die', channelDivinityUses: 'Channel Divinity uses', wildShapeUses: 'Wild Shape uses',
  secondWindUses: 'Second Wind uses', actionSurgeUses: 'Action Surge uses', indomitableUses: 'Indomitable uses',
  martialArtsDie: 'Martial Arts die', focusPoints: 'Focus Points', unarmoredMovement: 'Unarmored Movement', favoredEnemies: 'Favored Enemy uses',
  sneakAttack: 'Sneak Attack', sorceryPoints: 'Sorcery Points', metamagic: 'Metamagic options', eldritchInvocations: 'Eldritch Invocations',
  arcanum: 'Mystic Arcanum', spellbook: 'Spells in your spellbook', plansKnown: 'Magic item plans', magicItems: 'Replicated magic items',
  hemocraftDie: 'Hemocraft Die', bloodCurses: 'Blood curses known', bloodMaledict: 'Blood Maledict uses', crimsonRites: 'Crimson rites known' };
const numText = (k, v) => v == null || v === 0 || (Array.isArray(v) && !v.length) ? '—' : /Die$/.test(k) ? 'd' + v
  : k === 'unarmoredMovement' ? `+${v} ft` : k === 'rageDamage' ? fmt(v) : Array.isArray(v) ? v.map(l => 'level ' + l).join(', ') : String(v);
function numbers() {
  const now = tableRow(classLevel()), before = L.isNew ? {} : tableRow(classLevel() - 1);
  return Object.keys(NUMBERS).filter(k => k in now && JSON.stringify(now[k]) !== JSON.stringify(before[k]) && !(L.isNew && k === 'attacks' && now[k] === 1))
    .map(k => ({ label: NUMBERS[k], from: numText(k, before[k]), to: numText(k, now[k]) }));
}

// ---- Feats -----------------------------------------------------------------------------------
// The feats a feat choice can take: Ability Score Improvement and General feats also allow Origin feats (no prerequisite)
// (Dragonmark feats count as feats you can take at those levels too.)
const FEAT_CATS = { general: ['general', 'origin', 'dragonmark'], 'epic-boon': ['epic-boon', 'general', 'origin', 'dragonmark'],
  'fighting-style': ['fighting-style'], origin: ['origin'] };
const featOf = f => f.choice?.type === 'feat' && D.feats.find(x => x.name === L.picks[f.id]?.name) || null;
// Armor training: the official sheet's armor boxes, else your classes (the first class's full training, later classes'
// multiclass training), armor feats on the sheet and the Proficiencies text. Without a class it can't tell, so it says yes.
function hasArmor(a) {
  const box = S.map?.checks?.['armor' + a];
  if (box) return !!S.get(box);
  const [first, ...rest] = newClasses(), word = a === 'Shields' ? 'Shield' : a;
  if (!first) return true;
  return (D.classes[first.key].armorTraining || []).some(t => t.startsWith(word)) || rest.some(c => (D.classes[c.key].multiclass.armor || []).includes(a))
    || C.feats.some(n => D.feats.find(x => x.name === n)?.grants?.armor?.includes(a))
    || new RegExp(`\\b${a === 'Shields' ? 'shields?' : a + ' armor'}\\b`, 'i').test(textOf(C.proficiencies));
}
function blocked(f) {
  if (C.feats.includes(f.name) && !f.repeatable) return 'already taken';
  const p = f.prerequisite;
  if (!p) return null;
  if (p.minimum_level > charLevel()) return `level ${p.minimum_level}+`;
  if (p.ability) {
    const abs = Object.keys(p.ability).filter(k => k !== 'any'), ok = a => (score(a) ?? 0) >= p.ability[a];
    if (!(p.ability.any ? abs.some(ok) : abs.every(ok))) return `needs ${abs.map(a => `${a} ${p.ability[a]}`).join(p.ability.any ? ' or ' : ' and ')}`;
  }
  if (p.feature_named === 'Spellcasting' && !newClasses().some(casterOf)) return 'needs Spellcasting';
  if (p.armor && !hasArmor(p.armor)) return `needs ${p.armor === 'Shields' ? 'Shield' : p.armor + ' armor'} training`;
  return null;
}
const featsFor = category => FEAT_CATS[category].flatMap(t => D.feats.filter(f => f.type === t));

// ---- Choices: one picker per choice type ----------------------------------------------------
const pickHead = (title, n, of) => h('div', { class: 'lu-pickhead' }, h('b', {}, title),
  of != null ? h('span', { class: 'lu-count' + (n >= of ? ' full' : '') }, `${n} / ${of}`) : null);

// The ▾ on a card or option (dialog.js aboutCard): it drops down what doesn't fit in one line. redraw: what to draw
// again after a click (a spell list only refills itself, so it keeps its own scroll)
const about = (id, label, info, el, redraw = render) => window.aboutCard(el, { open: L.about.includes(id), label, info,
  toggle: () => { toggle(L.about, id); redraw(); } });
const fact = (label, text) => h('span', { class: 'lu-fact' }, h('em', {}, label), ' ', text);
// A long text on a small button: about one line's worth, the rest under its ▾
const CLIP = 90, clip = t => t && t.length > CLIP ? t.slice(0, CLIP - 2) + '…' : t;

// Several of a list: items [{ name, note, off (why it can't be picked), info (lines for its ▾) }]
function multiPick(id, count, items, title) {
  const chosen = L.picks[id] ||= [];
  return h('div', { class: 'lu-pick' }, pickHead(title, chosen.length, count),
    h('div', { class: 'lu-opts' }, items.map(it => {
      const on = chosen.includes(it.name), info = (it.info || []).filter(Boolean);
      const btn = h('button', { class: 'lu-opt' + (on ? ' on' : ''), disabled: !on && (!!it.off || chosen.length >= count), title: info.length ? null : it.title,
        onclick: () => { toggle(chosen, it.name); render(); } }, h('b', {}, it.name),
      it.off || it.note ? h('small', { class: !it.off && info.length ? 'clip' : null }, it.off || it.note) : null); // .clip: hidden while its ▾ is open
      return info.length ? about(`${id}:${it.name}`, it.name, info, btn) : btn;
    })));
}

// One of a list, as cards with their text: items [{ name, text, off, info }]. after: shown right under the chosen card
// (its own choices); compact: the cards not chosen show one line of their text, all of it with the ▾ open (about: an id
// prefix for those, info: more lines under it); redraw: what a ▾ click draws again.
function onePick(get, set, items, { after = null, compact = false, about: prefix = null, redraw = render } = {}) {
  return h('div', { class: 'lu-cards' + (compact ? ' compact' : '') }, items.map(it => {
    const on = get() === it.name;
    const card = h('button', { class: 'lu-card' + (on ? ' on' : ''), disabled: !!it.off, title: compact && !on && !prefix ? it.text : null,
      onclick: () => { set(it.name); render(); } }, h('b', {}, it.name, it.tag ? h('small', { class: 'lu-src' }, it.tag) : null), h('span', {}, it.off ? `Can't take it: ${it.off}` : it.text));
    return [prefix ? about(`${prefix}:${it.name}`, it.name, it.off ? [it.text, ...it.info || []] : it.info, card, redraw) : card,
      on && after?.length ? h('div', { class: 'lu-after' }, after) : null];
  }));
}

// A few short texts (languages, tools)
function textsPick(id, count, label, placeholder = '') {
  const vals = L.picks[id] ||= [];
  return h('div', { class: 'lu-pick' }, pickHead(`${plural(count, label)}`),
    h('div', { class: 'lu-texts' }, Array.from({ length: count }, (_, i) => h('input', { type: 'text', value: vals[i] || '', placeholder: placeholder || label,
      oninput: e => { vals[i] = e.target.value; } }))));
}

// The picks that hold new skill proficiencies: skills choices, Skilled, the multiclass skill
const skillPickIds = () => [...gains().flatMap(f => f.choice?.type === 'skills' ? [f.id]
  : ['skillsOrTools', 'skillExpert'].includes(featOf(f)?.choice?.type) ? [f.id + ':sk'] : []), ...L.isNew ? ['mc:sk'] : []];

// Skill proficiencies: the ones you have already (or picked elsewhere this level) are greyed out
function skillPick(id, count, from, title = 'Skill proficiencies') {
  const taken = new Set(skillPickIds().filter(k => k !== id).flatMap(k => L.picks[k] || []));
  return multiPick(id, count, from.map(name => ({ name, off: profLevel('skill:' + name, skillAb(name)) ? 'have it' : taken.has(name) ? 'picked elsewhere' : null })), title);
}

// Expertise: skills you are proficient in (or get this level) and don't have Expertise in yet
function expertisePick(f) {
  return [multiPick(f.id, f.choice.count, expertiseItems(f.choice.from), 'Expertise'), f.choice.languages ? textsPick(f.id + ':lang', f.choice.languages, 'language') : null];
}
// Proficiency and Expertise in one pick (Blessings of Knowledge): only skills with Expertise already are out
const expertiseOrProf = (id, from) => from.map(name => ({ name, off: profLevel('skill:' + name, skillAb(name)) >= 2 ? 'has Expertise' : null }));
// allSkills: proficient in everything anyway (Boon of Skill)
function expertiseItems(from = SKILLS.map(s => s.name), allSkills = false) {
  const gained = new Set(skillPickIds().flatMap(id => L.picks[id] || []));
  return from.map(name => {
    const lvl = profLevel('skill:' + name, skillAb(name));
    return { name, off: lvl >= 2 ? 'has Expertise' : lvl < 1 && !gained.has(name) && !allSkills ? 'not proficient' : null };
  }).sort((a, b) => !!a.off - !!b.off);
}

// Ability score buttons: "STR 16 -> 18". sel: the chosen abilities, n: how much each goes up
function abilityGrid(choose, sel, n, max, onPick) {
  return h('div', { class: 'lu-abs' }, ABS.filter(ab => !choose || choose === 'any' || choose.includes(ab)).map(ab => {
    const s = score(ab), on = sel.includes(ab), full = s != null && s >= max;
    return h('button', { class: 'lu-ab' + (on ? ' on' : ''), disabled: full && !on, onclick: () => { onPick(ab); render(); },
      title: full ? `Already ${max}, the most this can raise it to` : null },
    h('small', {}, ab), h('b', {}, s ?? '?'), on && s != null ? h('span', {}, '→ ' + Math.min(max, s + n)) : null);
  }));
}

// Ability Score Improvement: +2 to one score or +1 to two
function asiPick(p, max) {
  const a = p.asi ||= { mode: 2, sel: [primaryOf(L.key)] };
  return h('div', { class: 'lu-pick' },
    h('div', { class: 'chips' }, [[2, '+2 to one score'], [1, '+1 to two scores']].map(([m, t]) =>
      h('button', { class: 'chip' + (a.mode === m ? ' on' : ''), onclick: () => { a.mode = m; a.sel = a.sel.slice(0, m === 2 ? 1 : 2); render(); } }, t))),
    abilityGrid('any', a.sel, a.mode, max, ab => {
      if (a.mode === 2) a.sel = [ab];
      else if (a.sel.includes(ab)) toggle(a.sel, ab);
      else { a.sel.push(ab); if (a.sel.length > 2) a.sel.shift(); }
    }));
}

const FREE = 'Free rules';
const bookOf = x => x.source || FREE;
// What a feat card's ▾ adds to its summary: prerequisite, ability increase, repeatable, book
function featInfo(x) {
  const p = x.prerequisite || {}, ai = x.abilityIncrease, abs = p.ability && Object.keys(p.ability).filter(k => k !== 'any');
  const pre = [p.minimum_level && `level ${p.minimum_level}+`, abs && abs.map(a => `${a} ${p.ability[a]}+`).join(p.ability.any ? ' or ' : ' and '),
    p.feature_named && `the ${p.feature_named} feature`, p.armor && `${p.armor === 'Shields' ? 'Shield' : p.armor + ' armor'} training`, p.text].filter(Boolean).join('; ');
  const inc = ai && (ai.options ? '+2 to one score or +1 to two'
    : `+${ai.amount} to ${Array.isArray(ai.choose) ? ai.choose.join(' or ') : ai.choose === 'noSaveProf' ? 'a score whose save you lack' : 'any score'}${ai.unsure ? " (the list doesn't say which: check the book)" : ''}`);
  return [pre ? fact('Prerequisite:', pre + '.') : null, inc ? fact('Ability score:', `${inc}, up to ${ai.max}.`) : null,
    x.repeatable ? fact('Repeatable:', 'you can take it more than once.') : null, fact('Book:', bookOf(x) + '.')];
}
// A subclass card's ▾: what its first features do, the names of the later ones, the book
const subInfo = (s, at) => [...s.features.filter(f => f.lvl === at).map(f => fact(`${f.name}:`, f.text || '')),
  s.features.some(f => f.lvl > at) ? fact('Later:', s.features.filter(f => f.lvl > at).map(f => `${f.name} (${f.lvl})`).join(', ') + '.') : null,
  fact('Book:', bookOf(s) + '.'),
  s.legacy ? fact('2014 rules:', 'an older book, used with the 2024 rules: what came below level 3 comes at 3.' + (typeof s.legacy === 'string' ? ' ' + s.legacy : '')) : null];
function featPick(f) {
  const ch = f.choice, p = L.picks[f.id] ||= { name: ch.category === 'general' ? 'Ability Score Improvement' : '' };
  const ui = L.ui[f.id] ||= { q: '', book: '' }, all = featsFor(ch.category).filter(x => !ch.only || ch.only.includes(x.name)); // only: the Blood Hunter's four styles
  const items = all.map(x => ({ name: x.name, text: x.summary, off: blocked(x), tag: x.source ? bookOf(x).replace(/ \(2024\)$/, '') : null, book: bookOf(x), info: featInfo(x) }));
  if (ch.or) items.push({ name: ch.or.name, text: `Instead of a feat: learn ${ch.or.cantrips} ${cap(ch.or.list)} cantrips; they count as ${cls().name} spells.` });
  if (!ch.only) items.push({ name: 'Other feat', text: 'A feat from another book: type its name below and add what it does yourself.' });
  const feat = D.feats.find(x => x.name === p.name), ai = feat?.abilityIncrease, fc = feat?.choice, extra = [];
  if (p.name === 'Other feat') extra.push(h('input', { type: 'text', class: 'lu-wide', value: p.other || '', placeholder: 'Feat name', oninput: e => { p.other = e.target.value; } }));
  if (ai?.options) extra.push(asiPick(p, ai.max));
  else if (ai?.amount) {
    p.ab ||= [];
    const choose = ai.choose === 'noSaveProf' ? ABS.filter(ab => !profLevel('save:' + ab, ab) || p.ab.includes(ab)) : ai.choose;
    extra.push(h('div', { class: 'lu-pick' }, pickHead(`+${ai.amount} to one score (max ${ai.max})${ai.unsure ? ": the feat list doesn't say which, check the book" : ai.choose === 'noSaveProf' ? ' whose save you lack' : ''}`),
      abilityGrid(choose, p.ab, ai.amount, ai.max, ab => { p.ab = [ab]; })));
  }
  if (fc?.type === 'tools') extra.push(textsPick(f.id + ':tools', fc.count, fc.kind.replace(/s$/, '')));
  if (fc?.type === 'featSpells') {
    if (fc.fixed.length) extra.push(h('p', { class: 'lu-note' }, `Always prepared: ${fc.fixed.join(', ')}.`));
    const n = featSpellCount(fc);
    if (n) extra.push(spellPick(f.id + ':fs', { count: n, levels: fc.levels, lists: null, schools: fc.schools, ritual: fc.ritual,
      title: `${fc.ritual ? 'Ritual' : (fc.schools || []).join(' or ')} spell${n > 1 ? 's' : ''} (level ${fc.levels.join(', ')})` }));
  }
  if (fc?.type === 'skillOrExpertise') {
    extra.push(multiPick(f.id + ':sx', fc.count, fc.from.map(name => {
      const lvl = profLevel('skill:' + name, skillAb(name));
      return { name, note: lvl === 1 ? 'Expertise' : lvl ? null : 'proficiency', off: lvl >= 2 ? 'has Expertise' : null };
    }), 'Proficiency (Expertise if you have it)'));
  }
  if (fc?.type === 'skillExpert') {
    extra.push(skillPick(f.id + ':sk', 1, SKILLS.map(s => s.name), 'Skill proficiency'), multiPick(f.id + ':ex', 1, expertiseItems(), 'Expertise'));
  }
  if (fc?.type === 'allSkills') extra.push(h('p', { class: 'lu-note' }, 'Proficiency in every skill you lack.'), multiPick(f.id + ':ex', 1, expertiseItems(undefined, true), 'Expertise'));
  if (fc?.type === 'damageType') extra.push(multiPick(f.id + ':dt', fc.count, fc.from.map(name => ({ name })), fc.count > 1 ? 'Damage types' : 'Damage type'));
  if (fc?.type === 'weaponMastery') extra.push(multiPick(f.id + ':wm', fc.count, weaponItems(), 'Weapon kind to master'));
  if (feat?.choice?.type === 'skillsOrTools') {
    extra.push(skillPick(f.id + ':sk', feat.choice.count, SKILLS.map(s => s.name), 'Skills (or tools, below)'),
      textsPick(f.id + ':tools', 1, 'tool', 'Tools instead of skills (optional)'));
  }
  if (feat?.choice?.type === 'magicInitiate') {
    p.list ||= feat.choice.lists.includes(bgData()?.featList) ? bgData().featList : feat.choice.lists[0];
    const list = cap(p.list);
    extra.push(h('div', { class: 'chips' }, feat.choice.lists.map(l => h('button', { class: 'chip' + (p.list === l ? ' on' : ''),
      onclick: () => { p.list = l; L.spells[f.id + ':c'] = []; L.spells[f.id + ':1'] = []; render(); } }, cap(l) + ' list'))),
    spellPick(f.id + ':c', { count: feat.choice.cantrips, levels: [0], lists: [list], title: `${list} cantrips` }),
    spellPick(f.id + ':1', { count: feat.choice.level1, levels: [1], lists: [list], title: `Level 1 ${list} spell` }));
  }
  if (ch.or && p.name === ch.or.name) {
    extra.push(spellPick(f.id + ':or', { count: ch.or.cantrips, levels: [0], lists: [cap(ch.or.list)], title: `${cap(ch.or.list)} cantrips` }));
  }
  // A long list: filter by book and search. The chosen feat always stays in view.
  const books = [...new Set(all.map(bookOf))], box = h('div');
  const fill = () => {
    const q = ui.q.trim().toLowerCase();
    const shown = items.filter(it => it.name === p.name || !it.book || (!ui.book || it.book === ui.book) && (!q || `${it.name} ${it.text}`.toLowerCase().includes(q)));
    box.replaceChildren(onePick(() => p.name, n => { if (n !== p.name) dropSubPicks(f.id); p.name = n; }, shown, { after: extra, compact: true, about: f.id, redraw: fill }));
  };
  fill();
  return [!ch.only && (books.length > 1 || all.length > 12) ? h('div', { class: 'lu-find' },
    h('input', { type: 'search', class: 'lu-search', placeholder: 'Search feats', value: ui.q, oninput: e => { ui.q = e.target.value; fill(); } }),
    books.length > 1 ? h('select', { onchange: e => { ui.book = e.target.value; fill(); } },
      h('option', { value: '' }, 'All books'), books.map(b => h('option', { value: b, selected: ui.book === b }, b))) : null) : null, box];
}
const featSpellCount = fc => fc.count === 'pb' ? pbAt(charLevel()) : fc.count;
// A different feat: forget the spells and skills picked for the old one
function dropSubPicks(id) {
  for (const k of Object.keys(L.spells)) if (k.startsWith(id + ':')) delete L.spells[k];
  for (const k of Object.keys(L.picks)) if (k.startsWith(id + ':')) delete L.picks[k];
}
// The spell picks that belong to a feature as it is chosen now
function spellIdsOf(f) {
  const t = f.choice?.type, p = L.picks[f.id];
  if (['spell', 'spells', 'spellbook'].includes(t)) return [f.id];
  if (t !== 'feat' || !p?.name) return [];
  if (p.name === 'Magic Initiate') return [f.id + ':c', f.id + ':1'];
  if (featOf(f)?.choice?.type === 'featSpells') return [f.id + ':fs'];
  return f.choice.or && p.name === f.choice.or.name ? [f.id + ':or'] : [];
}

// Every subclass of the class as a card (search and a book filter when there are many), plus "Another subclass" (typed).
// get/set: the chosen name; other: the picks object holding the typed name.
function subclassCards(get, set, other, uiId) {
  const c = cls(), ui = L.ui[uiId] ||= { q: '', book: '' }, at = c.features.find(f => f.choice?.type === 'subclass')?.lvl ?? 3;
  const items = subsOf(L.key).map(s => ({ name: s.name, book: bookOf(s), tag: s.source ? bookOf(s).replace(/ \(2024\)$/, '') : null,
    text: (s.summary ? s.summary + ' ' : '') + `(${s.features.filter(f => f.lvl === at).map(f => f.name).join(', ')})`, info: subInfo(s, at) }));
  items.push({ name: OTHER_SUB, text: 'A subclass from another book or your DM: type its name; add its features yourself.' });
  const books = [...new Set(items.filter(it => it.book).map(it => it.book))], box = h('div');
  const after = [h('input', { type: 'text', class: 'lu-wide', value: other.other || '', placeholder: 'Subclass name', oninput: e => { other.other = e.target.value; } })];
  const fill = () => {
    const q = ui.q.trim().toLowerCase();
    const shown = items.filter(it => it.name === get() || !it.book || (!ui.book || it.book === ui.book) && (!q || `${it.name} ${it.text}`.toLowerCase().includes(q)));
    box.replaceChildren(onePick(get, set, shown, { after: get() === OTHER_SUB ? after : [], compact: true, about: uiId, redraw: fill }));
  };
  fill();
  return [items.length > 6 ? h('div', { class: 'lu-find' },
    h('input', { type: 'search', class: 'lu-search', placeholder: 'Search subclasses', value: ui.q, oninput: e => { ui.q = e.target.value; fill(); } }),
    books.length > 1 ? h('select', { onchange: e => { ui.book = e.target.value; fill(); } },
      h('option', { value: '' }, 'All books'), books.map(b => h('option', { value: b, selected: ui.book === b }, b))) : null) : null, box];
}
function subclassPick() {
  const p = L.picks.subclass;
  return subclassCards(() => p.name, n => { p.name = n; }, p, 'subclass');
}

// List picks (maneuvers, blood curses, magic item plans ...): the ones on your sheet already, or of a higher level, are greyed out
function listPick(f) {
  const list = listOf(f.choice.list), known = `${C.features ?? ''}\n${C.features2 ?? ''}`, lvl = classLevel();
  return multiPick(f.id, countOf(f), list.items.map(it => ({ name: it.name, note: clip(it.text), info: it.text?.length > CLIP ? [it.text] : null,
    off: it.lvl > lvl ? `${cls().name} level ${it.lvl}+` : known.includes(it.name) ? 'on your sheet' : null })), list.title);
}

const weaponItems = () => {
  const elig = cls().weaponMastery?.eligible || '', melee = /Melee/.test(elig), mine = /proficient/.test(elig);
  const prof = w => w.category === 'simple' || newClasses().some(({ key }) => {
    const m = D.classes[key].weaponProficiency.martial;
    return m === 'all' || m === 'light' && w.props.includes('light') || m === 'finesse-or-light' && (w.props.includes('light') || w.props.includes('finesse'));
  });
  return D.weapons.filter(w => (!melee || w.kind === 'melee') && (!mine || prof(w))).map(w => ({ name: w.name, note: cap(w.mastery) }));
};

// The picker for a feature's choice
function choiceUI(f) {
  const ch = f.choice, n = countOf(f), spells = (levels, lists, school) => spellPick(f.id, { count: n, levels, lists, school, title: ch.title || `Choose ${plural(n, 'spell')}`,
    extra: lists?.includes(cls().name) ? expandedSpells() : null });
  switch (ch.type) {
    case 'subclass': return subclassPick();
    case 'feat': return featPick(f);
    case 'skills': {
      const from = ch.from === 'class' ? cls().skills.from : Array.isArray(ch.from) ? ch.from : SKILLS.map(s => s.name);
      return ch.expertise ? multiPick(f.id, n, expertiseOrProf(f.id, from), 'Skills (proficiency and Expertise)') : skillPick(f.id, n, from, ch.title);
    }
    case 'expertise': return expertisePick(f);
    case 'languages': return textsPick(f.id, n, 'language');
    case 'tools': return textsPick(f.id, n, ch.kind.replace(/s$/, ''), `${ch.kind}, e.g. ${(D.creation?.toolKinds?.[ch.kind] || ["Smith's Tools"])[0]}`);
    case 'list': return listPick(f);
    case 'weaponMastery': return multiPick(f.id, n, weaponItems(), 'Weapon kinds to master');
    case 'invocations': {
      const known = `${C.features ?? ''}\n${C.features2 ?? ''}`;
      return multiPick(f.id, n, D.classes.warlock.invocations.map(i => ({ name: i.name, note: clip(i.text),
        info: [i.text, i.level > 1 ? fact('Needs:', `Warlock level ${i.level}+${i.requires ? `, ${i.requires}` : ''}.`) : i.requires ? fact('Needs:', i.requires + '.') : null,
          i.repeatable ? fact('Repeatable:', 'you can take it more than once.') : null],
        off: i.level > classLevel() ? `Warlock level ${i.level}+` : !i.repeatable && known.includes(i.name) ? 'on your sheet' : null })), 'Invocations');
    }
    case 'metamagic': return multiPick(f.id, n, D.classes.sorcerer.metamagic.map(m => ({ name: m.name, note: clip(`${plural(m.cost, 'point')} · ${m.text}`),
      info: `${plural(m.cost, 'point')} · ${m.text}`.length > CLIP ? [fact('Cost:', plural(m.cost, 'Sorcery Point') + '.'), m.text] : null,
      off: `${C.features ?? ''}`.includes(m.name) ? 'on your sheet' : null })), 'Metamagic options');
    case 'spell': return spells([ch.level], [cap(ch.list)]);
    case 'spells': return spells(ch.levels || range(0, maxSpellLevel()), ch.lists === 'any' ? null : (ch.lists || [L.key]).map(cap), ch.school || null);
    case 'spellbook': return spells(range(1, ch.maxLevel || maxSpellLevel()), ['Wizard'], ch.school);
    case 'option': return onePick(() => L.picks[f.id], v => { L.picks[f.id] = v; }, ch.options);
    case 'lineage': return lineagePick(f);
    case 'ability': return abilityPick(f);
  }
  return null;
}
// The ability a species trait's spells (or its save DC) use: INT, WIS or CHA, your casting ability by default
const defaultAbility = ch => {
  const sc = C.spellcasting, want = cls().spellcasting?.ability || (sc?.class ? sc.ability : null) || sc?.ability; // the class's, else the best score
  return ch.from.find(ab => ab === want) || ch.from[0];
};
function abilityPick(f) {
  const ch = f.choice;
  L.picks[f.id] ||= defaultAbility(ch);
  return h('div', { class: 'lu-pick' }, pickHead(cap(ch.label || 'spellcasting ability')),
    h('div', { class: 'chips' }, ch.from.map(ab => h('button', { class: 'chip' + (L.picks[f.id] === ab ? ' on' : ''), onclick: () => { L.picks[f.id] = ab; render(); } }, ab))));
}
const range = (a, b) => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);

// A species' lineage (Elven Lineage, Fiendish Legacy ...): the one named in the Species box, else picked here; some ask
// which ability their spells use. pick = { name, ability }
const lineages = () => (C.speciesData?.subspecies || []).map(s => s.name.split(': ').pop());
function lineagePick(f) {
  const ch = f.choice, list = lineages(), p = L.picks[f.id] ||= { name: C.lineage?.name.split(': ').pop() || '', ability: null };
  if (ch.ability && !p.ability) p.ability = defaultAbility({ from: ch.ability });
  return [C.lineage ? h('p', { class: 'lu-note' }, `${p.name}, from the Species box.`)
    : h('div', { class: 'lu-opts' }, list.map(n => h('button', { class: 'lu-opt' + (p.name === n ? ' on' : ''), onclick: () => { p.name = n; render(); } }, h('b', {}, n)))),
  ch.ability ? h('div', { class: 'lu-pick' }, pickHead('Spellcasting ability for these spells'),
    h('div', { class: 'chips' }, ch.ability.map(ab => h('button', { class: 'chip' + (p.ability === ab ? ' on' : ''), onclick: () => { p.ability = ab; render(); } }, ab)))) : null];
}

// What a feature's pick says, for the sheet and the review ("Archery", "STR +2", "Longsword, Greatsword")
function pickText(f) {
  const ch = f.choice, p = L.picks[f.id];
  if (!ch) return '';
  const names = id => [...(Array.isArray(L.picks[id]) ? L.picks[id] : []), ...(L.spells[id] || [])].filter(textOf).join(', ');
  switch (ch.type) {
    case 'subclass': return subclass().name;
    case 'feat': {
      if (!p?.name) return '';
      if (p.name === 'Other feat') return textOf(p.other);
      const fixed = featOf(f)?.choice?.fixed?.join(', ');
      const bits = [featScores(f).map(x => `${x.ab} +${x.n}`).join(', '), ...[':sk', ':sx', ':ex', ':dt', ':wm', ':tools'].map(k => names(f.id + k)), fixed,
        ...spellIdsOf(f).map(names)].filter(Boolean);
      return p.name + (bits.length ? ': ' + bits.join('; ') : '');
    }
    case 'option': return p || '';
    case 'lineage': return p?.name ? p.name + (p.ability ? ` (spellcasting ability: ${p.ability})` : '') : '';
    case 'ability': return `${p || defaultAbility(ch)} (${ch.label || 'spellcasting ability'})`;
    case 'expertise': return [names(f.id), names(f.id + ':lang')].filter(Boolean).join('; ');
    default: return names(f.id);
  }
}
// The line a feature adds to the sheet, e.g. "Extra Attack (Fighter 5): Attack twice ...",
// "Archery (Fighting Style, Fighter 1): +2 bonus to attack rolls ...", "Ability Score Improvement: STR +2 (Fighter 4)"
// A list pick (maneuvers, blood curses ...) writes the feature's text and then each pick with what it does on a line of its own.
// A subclass feature's other picks come with its text too ("Genie's Splendor (...): Persuasion. With no armor, AC = ...").
function featureLine(f) {
  if (!f.choice) return `${f.name} (${f.src}): ${f.text}`;
  const pt = [pickText(f), ...gains().filter(g => g.part === f.id).map(pickText)].filter(Boolean).join('; '), p = L.picks[f.id];
  if (f.choice.type === 'feat') {
    const feat = D.feats.find(x => x.name === p?.name), where = f.name === p?.name || f.name === 'Ability Score Improvement' ? f.src : `${f.name}, ${f.src}`;
    return `${pt} (${where})${feat && !feat.abilityIncrease?.options ? ': ' + feat.summary : ''}`;
  }
  if (f.choice.type === 'list') {
    const items = (p || []).map(n => listOf(f.choice.list).items.find(it => it.name === n)).filter(Boolean);
    const lines = items.some(it => it.text) ? items.map(it => `\n${it.name}: ${it.text}`).join('') : f.added ? ` ${pt}.` : ` Chosen: ${pt}.`;
    return `${f.name} (${f.src}):${f.added ? '' : ' ' + f.text}${lines}`;
  }
  const opt = f.choice.type === 'option' && f.choice.options.find(o => o.name === p);
  // a species trait keeps its text: "Kenku Recall (Kenku): Arcana, History. Proficiency in two skills ...", "Shifting
  // (Shifter): Bonus Action: ... Beasthide: 1d6 more Temporary HP ..." (a lineage writes only its pick, as before)
  if ((f.kind === 'species' || f.keepText) && f.choice.type !== 'lineage') {
    if (!opt) return `${f.name} (${f.src}): ${pt}. ${f.text}`;
    const chosen = [opt.text ? '' : opt.name, ...gains().filter(g => g.part === f.id).map(pickText)].filter(Boolean);
    return `${f.name} (${f.src}): ${f.text}${opt.text ? ` ${opt.name}: ${opt.text}` : ''}${chosen.length ? ` Chosen: ${chosen.join('; ')}.` : ''}`;
  }
  const text = !opt && (/^s\d+:/.test(f.id) || f.more) ? `. ${f.text}` : '';
  return `${f.name} (${f.src}): ${pt}${opt ? ' - ' + opt.text : ''}${text}`;
}
// The ability increases a feat pick gives: [{ ab, n, max }]
function featScores(f) {
  const p = L.picks[f.id], feat = D.feats.find(x => x.name === p?.name), ai = feat?.abilityIncrease;
  if (ai?.options && p.asi) return p.asi.sel.map(ab => ({ ab, n: p.asi.mode, max: ai.max }));
  if (ai?.amount && p.ab?.length) return [{ ab: p.ab[0], n: ai.amount, max: ai.max }];
  return [];
}
// How many picks a feature's choice still needs (0 = done), for the warnings on the Review page
function missing(f) {
  const ch = f.choice, got = id => (L.picks[id] || L.spells[id] || []).filter(textOf).length;
  if (!ch) return 0;
  if (['skills', 'expertise', 'weaponMastery', 'invocations', 'metamagic', 'spell', 'spells', 'spellbook', 'languages', 'tools', 'list'].includes(ch.type)) {
    return Math.max(0, countOf(f) - got(f.id));
  }
  return unpicked(f) ? 1 : 0;
}
// A feature's choice that isn't made at all
function unpicked(f) {
  const ch = f.choice;
  if (!ch || ch.type === 'subclass' && subclass().data) return false;
  if (ch.type === 'feat') return !L.picks[f.id]?.name || L.picks[f.id].name === 'Other feat' && !textOf(L.picks[f.id].other);
  return !pickText(f);
}

// ---- Spells ----------------------------------------------------------------------------------
// The spellcasting a class level has: the class's table, or its subclass's (a third caster, the Profane Soul's Pact Magic).
// -> { cantrips, prepared, max (highest spell level), list (class list name) } or null
const topSlot = slots => slots.reduce((m, n, i) => n ? i + 1 : m, 0);
function castingAt(lvl) {
  if (lvl < 1) return { cantrips: 0, prepared: 0, max: 0 };
  const c = cls(), s = c.spellcasting && c.levels[lvl - 1].spells;
  if (s) return { cantrips: s.cantrips || 0, prepared: s.prepared || 0, max: s.pact ? s.pact.slotLevel : topSlot(s.slots), list: c.name };
  const sc = subCaster();
  return sc && { cantrips: knownAt(sc.cantrips, lvl), prepared: sc.prepared[lvl - 1] || 0, max: sc.pact ? sc.pact[lvl - 1].slotLevel : topSlot(sc.slots[lvl - 1]), list: sc.list };
}
const maxSpellLevel = () => castingAt(classLevel())?.max || 0;
// Spell slots of a set of classes (script.js): multiclass caster levels add up, Pact Magic slots on top
const slotsFor = window.calc.slotsFor;

const known = () => new Set(C.spells.map(x => x.spell.name));
// New cantrips / prepared spells / spellbook spells this level, spells that come prepared, and the slots before and after
function spellPlan() {
  const c = cls(), lvl = classLevel(), now = castingAt(lvl), before = L.isNew ? null : castingAt(lvl - 1);
  const plan = { caster: !!now, cantrips: 0, prepared: 0, book: 0, lists: [now?.list || c.name], always: [] };
  if (now) {
    plan.cantrips = now.cantrips - (before?.cantrips ?? 0);
    plan.prepared = now.prepared - (before?.prepared ?? 0);
    if (L.key === 'bard' && lvl >= 10) { plan.lists.push('Cleric', 'Druid', 'Wizard'); plan.listsWhy = 'Magical Secrets'; }
    const sd = subclass().data, more = sd?.spellLists?.filter(l => !plan.lists.includes(l)) || []; // Divine Soul: Cleric spells
    if (more.length) { plan.lists.push(...more); plan.listsWhy = [plan.listsWhy, sd.name].filter(Boolean).join(', '); }
    if (L.key === 'wizard') plan.book = (tableRow(lvl).spellbook || 0) - (L.isNew ? 0 : tableRow(lvl - 1).spellbook || 0);
  }
  // spells that come prepared go on a spell line unless one holds them already (feature text names spells it doesn't give
  // yet, e.g. "...; 5: Mass Healing Word, Revivify"); a sheet without spell lines can only go by what it names anywhere
  const lines = S.spellLines(), have = lines.length ? new Set(lines.map(l => textOf(S.get(l.field))).filter(Boolean).map(t => S.spellNamed(t)?.name || t)) : known();
  const add = (name, why) => {
    const s = spellByName(name);
    if (s && !have.has(s.name) && !plan.always.some(a => a.spell === s)) plan.always.push({ spell: s, why });
  };
  for (const f of gains()) {
    const o = f.choice?.type === 'option' && f.choice.options.find(o => o.name === L.picks[f.id]);
    if (o?.grants?.cantrips) plan.cantrips += o.grants.cantrips; // Magician, Thaumaturge: one more cantrip
    const known = Array.isArray(f.grants?.cantrips) ? f.grants.cantrips : []; // Light Bearer, Otherworldly Presence
    for (const n of [...f.grants?.alwaysPrepared || [], ...known, ...o?.grants?.alwaysPrepared || []]) add(n, f.name);
  }
  for (const n of C.speciesData?.spells?.[charLevel()] || []) add(n, C.speciesData.name); // Githyanki Psionics ...
  const sub = subclass(), subSpells = sub.data?.spells;
  if (subSpells && !subSpells.arid) for (const n of subSpells[lvl] || []) add(n, sub.data.name);
  for (const n of spellsFromChoice(sub.data)[lvl] || []) add(n, sub.data.name);
  plan.land = subSpells?.arid && subSpells.arid[lvl] ? true : false;
  plan.extra = plan.caster ? expandedSpells() : [];
  for (const t of C.lineage?.traits || []) if (t.lvl === charLevel()) add((spellByName(t.name) || S.spellNamed(t.name))?.name, C.lineage.name.split(': ').pop());
  plan.slots = { before: slotsFor(C.classes), after: slotsFor(newClasses()) };
  plan.slotsChange = plan.slots.before.some((n, i) => n !== plan.slots.after[i]);
  plan.any = plan.caster || plan.cantrips > 0 || plan.always.length > 0 || plan.slotsChange;
  return plan;
}

// The spells a 2014 Warlock patron adds to the class's list (subclasses-2014.js `expanded`, and an option's: the Genie's
// kind, picked now or read from that feature's line on the sheet, "Genie's Vessel (The Genie): ... Dao: ...")
function expandedSpells() {
  const s = subclass().data, out = [...s?.expanded || []];
  const text = `${C.features ?? ''}\n${C.features2 ?? ''}`.split('\n');
  for (const f of s?.features || []) {
    const opts = f.choice?.type === 'option' ? f.choice.options.filter(o => o.grants?.expanded) : [];
    if (!opts.length) continue;
    const g = gains().find(x => x.id === `s${f.lvl}:${f.name}`), line = text.find(l => l.trim().startsWith(f.name)) || '';
    const o = g ? opts.find(o => o.name === L.picks[g.id]) : opts.find(o => line.includes(` ${o.name}:`) || line.includes(`: ${o.name} - `));
    if (o) out.push(...o.grants.expanded);
  }
  return out;
}
// Spells that follow an option of a subclass feature (Vestige Spells: a Cleric domain's spells) -> { classLevel: [names] }.
// The option is picked at this level, or read from that feature's line on the sheet ("Vestige Spells (...): War - ...").
function spellsFromChoice(s) {
  const sf = s?.spellsFrom;
  if (!sf) return {};
  const f = gains().find(g => g.name === sf.feature && g.choice?.type === 'option');
  const line = `${C.features ?? ''}\n${C.features2 ?? ''}`.split('\n').find(l => l.trim().startsWith(sf.feature)) || '';
  const [key, name] = sf.options[f ? L.picks[f.id] : line.match(/:\s*([A-Za-z]+)/)?.[1]] || [];
  return key ? (D.classes[key].subclasses || []).find(x => x.name === name)?.spells || {} : {};
}

// Every spell picked anywhere in the level-up (but one picker), so the same spell can't be picked twice. A Wizard
// prepares spells from the spellbook, so a spell can be both new in the book and newly prepared.
const pickedSpells = except => new Set(Object.entries(L.spells)
  .filter(([k]) => k !== except && !(except === 'prepared' && k === 'book' || except === 'book' && k === 'prepared')).flatMap(([, v]) => v));

// Pick spells: the chosen ones as chips, then a list to search. o: { count, levels, lists (class names), school, title }
function spellPick(id, o) {
  const chosen = L.spells[id] ||= [], ui = L.ui[id] ||= { q: '', lvl: null };
  const have = known(), other = pickedSpells(id);
  const pool = D.spells.filter(s => o.levels.includes(s.level) && (!o.lists || s.classes.some(c => o.lists.includes(c))) && (!o.school || s.school === o.school)
    && (!o.schools || o.schools.includes(s.school)) && (!o.ritual || s.ritual));
  for (const s of (o.extra || []).map(spellByName)) if (s && o.levels.includes(s.level) && !pool.includes(s)) pool.push(s); // a patron's expanded spells
  const levels = [...new Set(pool.map(s => s.level))].sort((a, b) => a - b);
  const listEl = h('ul', { class: 'lu-spells' });
  const fill = () => {
    const q = ui.q.trim().toLowerCase();
    const items = pool.filter(s => (ui.lvl == null || s.level === ui.lvl) && (!q || s.name.toLowerCase().includes(q)))
      .sort((a, b) => chosen.includes(b.name) - chosen.includes(a.name) || a.level - b.level || a.name.localeCompare(b.name));
    listEl.replaceChildren(...items.map(s => {
      const on = chosen.includes(s.name), why = have.has(s.name) ? 'on your sheet' : other.has(s.name) ? 'picked elsewhere' : null;
      return h('li', {}, about(`${id}:${s.name}`, s.name, spellInfo(s), h('button', { class: 'lu-spell' + (on ? ' on' : ''), disabled: !on && (!!why || chosen.length >= o.count),
        onclick: () => { toggle(chosen, s.name); render(); } },
      h('b', {}, s.name), h('span', {}, spellHint(s) + (why ? ' · ' + why : ''))), refill));
    }));
    if (!items.length) listEl.append(h('li', { class: 'lu-none' }, 'No spells match.'));
  };
  const refill = () => { const top = listEl.scrollTop; fill(); listEl.scrollTop = top; }; // a ▾ keeps the list where it was
  fill();
  return h('div', { class: 'lu-pick', 'data-pick': id }, pickHead(o.title, chosen.length, o.count),
    chosen.length ? h('div', { class: 'chips' }, chosen.map(n => h('button', { class: 'chip on', title: 'Remove',
      onclick: () => { toggle(chosen, n); render(); } }, n, ' ✕'))) : null,
    h('div', { class: 'lu-find' },
      h('input', { type: 'search', class: 'lu-search', placeholder: 'Search', value: ui.q, oninput: e => { ui.q = e.target.value; fill(); } }),
      levels.length > 1 ? h('select', { onchange: e => { ui.lvl = e.target.value === '' ? null : +e.target.value; fill(); } },
        h('option', { value: '' }, 'All levels'), levels.map(l => h('option', { value: l, selected: ui.lvl === l }, l ? 'Level ' + l : 'Cantrips'))) : null),
    listEl);
}
// A spell's ▾: casting time, range, components, duration, then its text
const spellInfo = s => s.text ? [fact('Casting:', [s.time, s.range, s.components, s.duration].filter(Boolean).join(' · ')),
  ...s.text.replace(/\*+_?|_?\*+/g, '').split(/\n+/).map(t => t.trim()).filter(Boolean)]
  : [`${s.level ? 'Level ' + s.level : 'Cantrip'}, ${s.school}${s.conc ? ', Concentration' : ''}${s.ritual ? ', Ritual' : ''}. The free rules don't describe it: see the book.`];
const spellHint = s => {
  const r = (s.dmg || s.heal) && window.calc.spellRoll(s);
  return [s.level ? 'Level ' + s.level : 'Cantrip', s.school, s.atk ? 'attack' : s.save ? s.save + ' save' : '', r ? r.text : '', s.conc ? 'Conc.' : '']
    .filter(Boolean).join(' · ');
};

// ---- Everything the level changes, collected from the picks ------------------------------------
function collect() {
  const out = { scores: [], skills: [], expertise: [], saves: [], languages: [], tools: [], weapons: [], armor: [], speed: 0, jack: false, spells: [] };
  const grants = (g, f) => {
    if (g.speed) out.speed += g.speed;
    if (g.saves) out.saves.push(...g.saves);
    if (g.abilityScores) for (const [ab, n] of Object.entries(g.abilityScores)) out.scores.push({ ab, n, max: g.max || 20 });
    if (g.weapons) out.weapons.push(...g.weapons);
    if (g.armor) out.armor.push(...g.armor);
    if (g.languages) out.languages.push(...g.languages);
    if (g.tools) out.tools.push(...g.tools);
    if (g.skills) out.skills.push(...g.skills.filter(n => !profLevel('skill:' + n, skillAb(n))));
    if (g.expertise) out.expertise.push(...g.expertise);
    if (g.jackOfAllTrades) out.jack = f;
  };
  for (const f of gains()) {
    if (f.grants) grants(f.grants, f);
    const ch = f.choice, p = L.picks[f.id];
    if (!ch) continue;
    if (ch.type === 'skills') { out.skills.push(...p || []); if (ch.expertise) out.expertise.push(...p || []); }
    if (ch.type === 'tools') out.tools.push(...(p || []).filter(textOf));
    if (ch.type === 'expertise') { out.expertise.push(...p || []); out.languages.push(...(L.picks[f.id + ':lang'] || []).filter(textOf)); }
    if (ch.type === 'languages') out.languages.push(...(p || []).filter(textOf));
    if (ch.type === 'option') { const o = ch.options.find(o => o.name === p); if (o?.grants) grants(o.grants, f); }
    if (ch.type === 'feat') {
      const feat = featOf(f);
      out.scores.push(...featScores(f));
      out.skills.push(...L.picks[f.id + ':sk'] || []);
      out.tools.push(...(L.picks[f.id + ':tools'] || []).filter(textOf));
      if (feat?.grants) grants(feat.grants, f);
      if (feat?.grants?.saveForIncrease) out.saves.push(...featScores(f).map(x => x.ab));
      for (const n of L.picks[f.id + ':sx'] || []) (profLevel('skill:' + n, skillAb(n)) ? out.expertise : out.skills).push(n);
      out.expertise.push(...L.picks[f.id + ':ex'] || []);
      if (feat?.choice?.type === 'allSkills') out.skills.push(...SKILLS.filter(x => !profLevel('skill:' + x.name, x.ability)).map(x => x.name));
    }
  }
  if (L.first) { // a new character's first class: all of its proficiencies
    const c = cls(), wp = c.weaponProficiency;
    out.saves.push(...c.saves);
    out.armor.push(...(c.armorTraining || []).map(a => a.replace(/ Armor$/, '')));
    out.weapons.push(...[wp.simple && 'Simple weapons', wp.martial === 'all' && 'Martial weapons',
      wp.martial === 'light' && 'Martial weapons with the Light property', wp.martial === 'finesse-or-light' && 'Martial weapons with the Finesse or Light property'].filter(Boolean));
    out.skills.push(...L.picks['mc:sk'] || []);
    out.tools.push(...c.tools || [], ...(L.picks['mc:tools'] || []).filter(textOf));
  } else if (L.isNew) {
    const m = cls().multiclass;
    out.weapons.push(...m.weapons || []);
    out.armor.push(...m.armor || []);
    out.skills.push(...L.picks['mc:sk'] || []);
    out.tools.push(...Array.isArray(m.tools) ? m.tools : (L.picks['mc:tools'] || []).filter(textOf));
  }
  const um = tableRow(classLevel()).unarmoredMovement, um0 = L.isNew ? 0 : tableRow(classLevel() - 1).unarmoredMovement;
  if (um != null && um !== (um0 || 0)) out.speed += um - (um0 || 0); // Monk
  return out;
}

// Ability scores after the level (each increase stops at its own maximum)
function finalScores(out) {
  const res = Object.fromEntries(ABS.map(ab => [ab, score(ab)]));
  for (const s of out.scores) if (res[s.ab] != null) res[s.ab] = Math.max(res[s.ab], Math.min(s.max, res[s.ab] + s.n));
  return res;
}

// Hit Points: the fixed value (or the roll) + CON modifier, at least 1, plus Dwarven Toughness / Draconic Resilience.
// A new character's level 1: the highest number on the Hit Die + CON modifier.
function hpGain() {
  const die = cls().hitDie, con = C.mods.CON ?? 0, rolled = !L.first && L.hp.mode === 'roll' && L.hp.roll != null;
  const base = L.first ? die : rolled ? L.hp.roll : D.rules.hitPoints.fixedByDie[die], extras = [];
  for (const f of C.speciesData?.features || []) if (f.grants?.hpPerLevel) extras.push([f.name, f.grants.hpPerLevel]);
  for (const n of C.feats) { const g = D.feats.find(x => x.name === n)?.grants; if (g?.hpPerLevel) extras.push([n, g.hpPerLevel]); }
  for (const f of gains()) { // a feat taken now: Tough counts every level so far, Boon of Fortitude adds 40
    const g = featOf(f)?.grants;
    if (g?.hpPerLevel && !C.feats.includes(L.picks[f.id].name)) extras.push([L.picks[f.id].name, g.hpPerLevel * charLevel()]);
    if (g?.hpMax) extras.push([L.picks[f.id].name, g.hpMax]);
  }
  const lvl = classLevel(), sub = subclass();
  if (sub.data) {
    for (const f of sub.data.features) {
      const n = f.grants?.hpPerClassLevel;
      if (n && f.lvl <= lvl) extras.push([f.name, f.lvl === lvl ? lvl * n : n]);
    }
  }
  const main = Math.max(D.rules.hitPoints.minimumGain, base + con);
  return { die, base, con, rolled, extras, main, total: main + sum(extras.map(x => x[1])) };
}

// Hit Dice text: "4d10" -> "5d10", "3d10 + 2d6" with a d6 -> "3d10 + 3d6", a plain count -> +1
function bumpDice(text, die) {
  const t = textOf(text), re = new RegExp(`(\\d+)\\s*d\\s*${die}\\b`, 'i');
  if (re.test(t)) return t.replace(re, (m, n) => `${+n + 1}d${die}`);
  if (/\d+\s*d\s*\d+/i.test(t)) return `${t} + 1d${die}`;
  if (/^\d+$/.test(t)) return String(+t + 1);
  return null;
}
const diceOf = classes => {
  const by = {};
  for (const c of classes) by[D.classes[c.key].hitDie] = (by[D.classes[c.key].hitDie] || 0) + c.level;
  return Object.entries(by).sort((a, b) => b[0] - a[0]).map(([d, n]) => `${n}d${d}`).join(' + ');
};

// The Class box after the level: "Fighter 4" -> "Fighter 5", or "Fighter 4 / Wizard 1"; "(Champion)" goes after the
// class when a subclass is picked and the sheet has no Subclass box. A class without a number (the level is in its own box) stays.
function classTextAfter(subName) {
  const text = textOf(C.classLevel), parts = text.split(/([/,;&+]|\band\b)/i), c = cls();
  const partOf = key => parts.findIndex((p, i) => i % 2 === 0 && classRe(key).test(p));
  const tag = subName && !S.field('subclass') ? ` (${subName})` : '';
  if (L.first) return S.field('level') ? c.name : `${c.name} 1`; // a level box of its own holds the level
  if (L.isNew) {
    const numbered = C.classes.every(x => partOf(x.key) >= 0 && /\d/.test(parts[partOf(x.key)]));
    return `${numbered ? text : C.classes.map(x => `${x.name} ${x.level}`).join(' / ')} / ${c.name} 1${tag}`;
  }
  const at = partOf(L.key);
  if (at < 0) return text;
  let p = parts[at];
  if (/\d+/.test(p)) p = p.replace(/\d+/, n => +n + 1);
  else if (!(S.field('level') && C.classes.length === 1)) p = p.replace(classRe(L.key), m => `${m} ${classLevel()}`);
  parts[at] = tag ? p.replace(/\s*$/, s => tag + s) : p;
  return parts.join('');
}

// Where a line of text goes: the official sheet has its own boxes for feats, species traits and proficiencies
const TEXT_TARGET = { feature: ['features', 'features2'], feat: ['featsText', 'features'], species: ['speciesTraits', 'features'],
  weapons: ['weaponProficiencies', 'proficiencies'], tools: ['toolProficiencies', 'proficiencies'], languages: ['languages', 'proficiencies'],
  armor: ['proficiencies'] };
const targetOf = kind => TEXT_TARGET[kind].map(S.field).find(Boolean) || null;
const boxName = key => ({ features: 'Features', features2: 'Features', featsText: 'Feats', speciesTraits: 'Species Traits', proficiencies: 'Proficiencies',
  weaponProficiencies: 'Weapons', toolProficiencies: 'Tools', languages: 'Languages' })[key];
const targetName = kind => boxName(TEXT_TARGET[kind].find(S.field)) || '';
// gap: an empty line before the new line (features, feats, traits: a box of long lines is easier to read with space
// between them; a PDF text box can't hold bold text). Text already in the box is left as it is.
function appendText(field, line, gap = false) {
  const cur = String(S.get(field) ?? '').replace(/\s+$/, '');
  S.set(field, cur ? cur + (S.multiline(field) ? gap ? '\n\n' : '\n' : '; ') + line : line);
}

// Proficiency (want 1) or Expertise (want 2) in a skill or save: tick its box (its rule adds PB) and/or raise the number
function addProf(key, want, ab) {
  const f = S.field(key), box = S.profBox(key), have = profLevel(key, ab);
  if (!f || have >= want) return;
  let more = want - have;
  if (box && !S.get(box)) { S.set(box, true); more--; }
  if (more > 0) {
    const v = S.get(f);
    S.set(f, numIn(v) != null ? shift(v, more * C.profBonus) : fmt(C.mods[ab] + want * C.profBonus));
  }
}

// ---- The list of changes (Review page) --------------------------------------------------------
// Rows: { group, id, label, from, to, note, apply(ctx) (none = a note only), order (apply order) }
const GROUPS = ['Level', 'Hit Points', 'Ability Scores', 'Proficiencies', 'Spells', 'Features', 'Class numbers', 'Still to choose'];
function changes() {
  const rows = [], add = (group, order, r) => rows.push({ group, order, ...r });
  const F = S.field, c = cls(), lvl = classLevel(), lv = charLevel(), out = collect(), sub = subclass();
  const subName = sub.choosing ? sub.name : '';

  // Level, class, subclass
  const ct = classTextAfter(subName);
  if (F('classLevel') && ct !== textOf(C.classLevel)) add('Level', 10, { id: 'class', label: 'Class', from: textOf(C.classLevel) || '—', to: ct, apply: () => S.set(F('classLevel'), ct) });
  if (F('level')) add('Level', 11, { id: 'level', label: 'Level', from: total(), to: lv, apply: () => S.set(F('level'), String(lv)) });
  if (!F('classLevel') && !F('level')) add('Level', 10, { label: `${c.name} ${lvl}, level ${lv}`, note: 'No class or level box found on this sheet: write it in yourself.' });
  if (subName && F('subclass')) {
    const cur = textOf(C.subclass), to = cur && !cur.toLowerCase().includes(subName.toLowerCase()) ? `${cur} / ${subName}` : subName;
    add('Level', 12, { id: 'subclass', label: 'Subclass', from: cur || '—', to, apply: () => S.set(F('subclass'), to) });
  }
  if (pbAt(lv) !== pbAt(lv - 1)) add('Level', 13, { label: 'Proficiency Bonus', from: fmt(pbAt(lv - 1)), to: fmt(pbAt(lv)),
    note: 'Comes with the new level: proficient skills, saves, attacks and spell DC on the sheet move with it.' });
  if (L.first && F('profBonus') && numIn(S.get(F('profBonus'))) == null) add('Level', 13, { id: 'pb', label: 'Proficiency Bonus', from: '—', to: fmt(pbAt(1)),
    apply: () => S.set(F('profBonus'), fmt(pbAt(1))) });
  const xp = numIn(C.xp), need = D.rules.xpByLevel[lv - 1];
  if (xp != null && xp < need) add('Level', 14, { label: 'Experience', note: `${xp.toLocaleString()} XP; level ${lv} normally needs ${need.toLocaleString()} (fine if your DM uses milestones).` });

  // Hit Points
  const hp = hpGain(), scores = finalScores(out), con0 = score('CON'), conUp = con0 != null ? (modOf(scores.CON) - modOf(con0)) * lv : 0;
  const max0 = numIn(C.hpMax), hpNote = [`${hp.rolled ? 'rolled' : 'fixed'} ${hp.base} on the d${hp.die}`, `CON ${fmt(hp.con)}`,
    ...hp.extras.map(([n, v]) => `${n} +${v}`)].join(', ') + (conUp ? `; CON modifier ${fmt(conUp / lv)} adds ${conUp} more (1 per level)` : '');
  if (L.first && F('hpMax') && max0 == null) { // a new character: Max HP and Current HP start here
    add('Hit Points', 20, { id: 'hpMax', label: 'Max HP', from: '—', to: hp.total, note: hpNote.replace(/^fixed (\d+)/, 'the highest roll, $1,'),
      apply: () => S.set(F('hpMax'), String(hp.total)) });
    if (F('hp')) add('Hit Points', 60, { id: 'hp', label: 'Current HP', from: textOf(C.hp) || '—', to: hp.total, apply: () => S.set(F('hp'), String(hp.total)) });
  } else if (F('hpMax') && max0 != null) {
    add('Hit Points', 20, { id: 'hpMax', label: 'Max HP', from: max0, to: max0 + hp.total + conUp, note: `+${hp.total}: ${hpNote}`,
      apply: () => S.set(F('hpMax'), String(numIn(S.get(F('hpMax'))) + hp.total)) });
  } else add('Hit Points', 20, { label: `Max HP +${hp.total + conUp}`, note: `${hpNote}. ${F('hpMax') ? 'The Max HP box is empty' : 'No Max HP box found'}: add it yourself.` });
  const hp0 = numIn(C.hp);
  if (F('hp') && hp0 != null && max0 != null) {
    add('Hit Points', 60, { id: 'hp', label: 'Current HP', from: hp0, to: hp0 + hp.total + conUp, note: 'Goes up as much as your Max HP.',
      apply: ctx => S.set(F('hp'), String(numIn(S.get(F('hp'))) + numIn(S.get(F('hpMax'))) - ctx.max0)) });
  }
  const diceKeys = ['hitDiceTotal', 'hitDice'].filter(F);
  diceKeys.forEach((key, i) => {
    const cur = textOf(C[key]), to = cur ? bumpDice(cur, hp.die) : i === 0 || L.first ? diceOf(newClasses()) : null;
    const label = diceKeys.length > 1 ? (key === 'hitDice' ? 'Hit Dice (current)' : 'Hit Dice (total)') : 'Hit Dice';
    if (to) add('Hit Points', 25, { id: key, label, from: cur || '—', to, apply: () => S.set(F(key), to) });
    else if (cur) add('Hit Points', 25, { label, note: `Add one d${hp.die} to "${cur}" yourself.` });
  });
  if (!diceKeys.length) add('Hit Points', 25, { label: 'Hit Dice', note: `You gain one d${hp.die} Hit Die (now ${diceOf(newClasses())}).` });

  // Ability scores
  for (const ab of ABS) {
    const from = score(ab), to = scores[ab];
    if (from == null || to === from) continue;
    const md = modOf(to) !== modOf(from) ? `modifier ${fmt(modOf(from))} → ${fmt(modOf(to))}; the boxes that use it follow` : 'modifier stays the same';
    add('Ability Scores', 30, { id: 'ab:' + ab, label: D.rules.abilities[ab], from, to, note: md, apply: () => S.set(F(ab.toLowerCase()), String(to)) });
  }
  for (const s of out.scores) if (score(s.ab) == null) add('Ability Scores', 30, { label: `${D.rules.abilities[s.ab]} +${s.n}`, note: 'The score box is empty: add it yourself.' });

  // Skills, saves, speed, other proficiencies
  const profRow = (key, label, want, ab) => {
    const f = F(key), box = S.profBox(key);
    if (!f && !box) return add('Proficiencies', 40, { label, note: 'No box for it on this sheet: note it yourself.' });
    add('Proficiencies', want === 2 ? 41 : 40, { id: 'p:' + key + want, label, note: box ? (want === 2 ? `ticks its box and adds your Proficiency Bonus once more` : 'ticks its box; the bonus follows')
      : `adds your Proficiency Bonus to the number`, apply: () => addProf(key, want, ab) });
  };
  for (const n of new Set(out.skills)) profRow('skill:' + n, `${n} proficiency`, 1, skillAb(n));
  for (const n of new Set(out.expertise)) profRow('skill:' + n, `${n} Expertise`, 2, skillAb(n));
  for (const ab of new Set(out.saves)) if (!profLevel('save:' + ab, ab)) profRow('save:' + ab, `${D.rules.abilities[ab]} saving throws`, 1, ab);
  if (out.jack) {
    const half = Math.floor(pbAt(lv) / 2), list = SKILLS.filter(s => F('skill:' + s.name) && !profLevel('skill:' + s.name, s.ability) && !out.skills.includes(s.name));
    add('Proficiencies', 42, { id: 'jack', label: 'Jack of All Trades', note: `+${half} on the ${plural(list.length, 'skill')} you aren't proficient in`,
      apply: () => { for (const s of list) { const f = F('skill:' + s.name), v = S.get(f); S.set(f, numIn(v) != null ? shift(v, half) : fmt(C.mods[s.ability] + half)); } } });
  }
  if (out.speed) {
    const sp = textOf(C.speed);
    if (F('speed') && numIn(sp) != null) add('Proficiencies', 45, { id: 'speed', label: 'Speed', from: sp, to: shift(sp, out.speed),
      note: 'without heavy armor (or any armor for a Monk)', apply: () => S.set(F('speed'), shift(S.get(F('speed')), out.speed)) });
    else add('Proficiencies', 45, { label: `Speed +${out.speed} ft`, note: 'Add it to your Speed yourself.' });
  }
  const textRow = (kind, label, items, fmtItem = x => x) => {
    if (!items.length) return;
    const line = `${label}: ${[...new Set(items)].map(fmtItem).join(', ')}`, f = targetOf(kind);
    add('Proficiencies', 70, f ? { id: 't:' + kind, label, to: [...new Set(items)].map(fmtItem).join(', '), note: `added to ${targetName(kind)}`, apply: () => appendText(f, line) }
      : { label, to: [...new Set(items)].map(fmtItem).join(', '), note: 'No box for it found: note it yourself.' });
  };
  textRow('weapons', 'Weapons', out.weapons, w => w === 'Martial' ? 'Martial weapons' : w);
  const armorChecks = S.map?.checks;
  if (armorChecks && out.armor.length) {
    for (const a of new Set(out.armor)) {
      const box = armorChecks['armor' + a];
      add('Proficiencies', 70, { id: 'armor:' + a, label: 'Armor training', to: a, note: 'ticks its box', apply: () => S.set(box, true) });
    }
  } else textRow('armor', 'Armor training', out.armor);
  textRow('tools', 'Tools', out.tools);
  textRow('languages', 'Languages', out.languages);

  // Spells
  const plan = spellPlan(), picked = [];
  const pushSpells = (id, why, max = Infinity) => { for (const n of (L.spells[id] || []).slice(0, max)) picked.push({ spell: spellByName(n), why }); };
  pushSpells('cantrips', 'new cantrip', plan.cantrips);
  pushSpells('prepared', 'new prepared spell', plan.prepared);
  pushSpells('book', 'added to your spellbook', plan.book);
  for (const f of gains()) for (const id of spellIdsOf(f)) pushSpells(id, f.choice.type === 'feat' ? L.picks[f.id].name : f.name);
  for (const f of gains()) for (const n of featOf(f)?.choice?.fixed || []) picked.push({ spell: D.spells.find(s => s.name === n), why: L.picks[f.id].name });
  for (const a of plan.always) picked.push({ spell: a.spell, why: `always prepared (${a.why})` });
  const seen = new Set(), lines = placeSpells(picked.filter(p => p.spell && !seen.has(p.spell.name) && seen.add(p.spell.name)));
  // Prepared marks (script.js character.prepared): when the sheet marks prepared spells, or for a new Wizard (spellbook
  // and prepared spells differ), a new spell is marked prepared unless it only goes into the spellbook. Otherwise the
  // line's mark is cleared, so a mark left on an empty line doesn't start marking.
  const track = !!C.prepared?.marks || L.first && L.key === 'wizard';
  for (const { spell: s, why, line } of lines) {
    const label = s.name, note = `${s.level ? 'Level ' + s.level : 'Cantrip'} · ${why}`;
    const write = () => { S.writeSpell(line, s); if (s.level) S.setPrepared(line, track && why !== 'added to your spellbook'); };
    add('Spells', 80, line ? { id: 'sp:' + s.name, label, note, apply: write }
      : { label, note: `${note}. No free spell line${S.spellLines().length ? ` for ${s.level ? 'level ' + s.level : 'cantrips'}` : ''} on the sheet: write it in yourself.` });
  }
  for (const k of ['swap0', 'swap1']) {
    const sw = L.swap[k], to = (L.spells[k] || [])[0];
    if (!sw.from || !to) continue;
    const line = S.spellLines().find(l => S.spellNamed(S.get(l.field))?.name === sw.from), s = spellByName(to);
    add('Spells', 81, line ? { id: 'swap:' + k, label: `${sw.from} → ${to}`, note: 'replaces it on its line', apply: () => S.writeSpell(line, s) }
      : { label: `${sw.from} → ${to}`, note: `${sw.from} isn't on a spell line: swap it yourself.` });
  }
  if (plan.land) add('Spells', 82, { label: 'Circle of the Land spells', note: 'More land spells: they follow the land you pick after each Long Rest, so they are not written in.' });
  plan.slots.after.forEach((to, i) => {
    const from = plan.slots.before[i];
    if (to === from) return;
    const f = F('slots' + (i + 1)), cur = f ? textOf(S.get(f)) : '';
    const write = numIn(cur) != null ? String(numIn(cur) + to - from) : to ? String(to) : '';
    add('Spells', 85, f ? { id: 'slot' + i, label: `Level ${i + 1} slots`, from: cur || '—', to: write || '—', apply: () => S.set(f, write) }
      : { label: `Level ${i + 1} slots`, from, to, note: 'No slots box for this level found: write it in yourself.' });
  });
  const caster = c.spellcasting || subCaster();
  if (caster && !C.classes.some(casterOf)) { // first spellcasting class (or subclass): fill the empty spellcasting boxes
    const ab = caster.ability, pb = pbAt(lv), m = modOf(scores[ab] ?? 10);
    for (const [key, v] of [['spellClass', c.name], ['spellAbility', D.rules.abilities[ab]], ['spellMod', fmt(m)], ['spellDC', String(8 + m + pb)], ['spellAttack', fmt(m + pb)]]) {
      if (F(key) && !textOf(C[key])) add('Spells', 86, { id: key, label: { spellClass: 'Spellcasting class', spellAbility: 'Spellcasting ability', spellMod: 'Spellcasting modifier', spellDC: 'Spell save DC', spellAttack: 'Spell attack bonus' }[key],
        to: v, apply: () => S.set(F(key), v) });
    }
  }

  // Features, feats and species traits as lines of text
  for (const f of gains()) {
    if (f.part) continue; // written in its feature's line
    if (f.choice?.type === 'subclass' || f.manual) { if (f.manual) add('Features', 90, { label: f.name, note: f.text }); continue; }
    const kind = f.choice?.type === 'feat' && L.picks[f.id]?.name ? 'feat' : f.kind, t = targetOf(kind), line = featureLine(f);
    // under a picked feat its summary (none for Ability Score Improvement, the pick says it all), under other choices the feature's text
    const feat = kind === 'feat' && D.feats.find(x => x.name === L.picks[f.id].name);
    const note = f.choice ? pickText(f) || 'not chosen yet' : f.text, more = !f.choice ? null : kind === 'feat' ? (feat && !feat.abilityIncrease?.options ? feat.summary : null) : f.text;
    if (f.choice && unpicked(f)) add('Features', 90, { label: f.name, src: f.src, note: 'Not chosen yet, so nothing is written: add it to the sheet once you decide.', more });
    else add('Features', 90, t ? { id: 'f:' + f.id, label: f.name, src: f.src, note, more, apply: () => appendText(t, line, true), where: targetName(kind) }
      : { label: f.name, src: f.src, note: note + '. No Features box found: note it yourself.', more });
  }
  if (L.isNew && !L.first) add('Features', 89, { label: `${c.name} multiclass`, note: c.multiclass.text });
  for (const n of numbers()) add('Class numbers', 99, n);
  if ([5, 11, 17].includes(lv) && C.spells.some(x => x.spell.level === 0 && x.spell.dmg)) {
    add('Class numbers', 99, { label: 'Damage cantrips', from: `${[1, 5, 11, 17].indexOf(lv)} dice`, to: `${[1, 5, 11, 17].indexOf(lv) + 1} dice`,
      note: 'Character level ' + lv + ': attack lines with cantrips update by themselves.' });
  }
  const todo = (label, n, got, page) => add('Still to choose', 100, { label,
    note: `${got ? `${got} of ${n} picked` : 'Nothing picked yet'}: go back to ${page}, or choose later.` });
  for (const f of gains()) {
    const m = missing(f), n = f.choice && ['feat', 'option', 'subclass'].includes(f.choice.type) ? 1 : f.choice ? countOf(f) : 0;
    if (m) todo(f.part && f.choice.title ? `${f.name}: ${f.choice.title}` : f.name, n, n - m, 'Features');
  }
  if (L.first) {
    const sk = (L.picks['mc:sk'] || []).length, tl = (L.picks['mc:tools'] || []).filter(textOf).length, tc = c.toolChoice;
    if (sk < c.skills.choose) todo(`${c.name} skills`, c.skills.choose, sk, 'Features');
    if (tc && tl < tc.count) todo(`${c.name} ${tc.from.join(' or ')}`, tc.count, tl, 'Features');
  } else if (L.isNew) {
    const m = c.multiclass, sk = (L.picks['mc:sk'] || []).length, tl = (L.picks['mc:tools'] || []).filter(textOf).length;
    if (m.skills && sk < m.skills.count) todo('Multiclass skill', m.skills.count, sk, 'Features');
    if (m.tools?.count && tl < m.tools.count) todo(`Multiclass ${m.tools.from}`, m.tools.count, tl, 'Features');
  }
  for (const [id, n, label] of [['cantrips', plan.cantrips, 'New cantrips'], ['prepared', plan.prepared, 'New prepared spells'], ['book', plan.book, 'Spellbook spells']]) {
    const got = Math.min(n, (L.spells[id] || []).length);
    if (n > 0 && got < n) todo(label, n, got, 'Spells');
  }
  return rows;
}

// Give each new spell a free line on the sheet: one in its level's block, else any free line
function placeSpells(list) {
  const free = S.spellLines().filter(l => !textOf(S.get(l.field)));
  return list.map(p => {
    let i = free.findIndex(l => l.level === p.spell.level);
    if (i < 0) i = free.findIndex(l => l.level == null);
    return { ...p, line: i < 0 ? null : free.splice(i, 1)[0] };
  });
}

// Apply the ticked changes in a safe order: the level first (PB follows), then HP, scores (HP from CON follows), skills ...
function apply() {
  const rows = changes(), todo = rows.filter(r => r.apply && !L.off.has(r.id)).sort((a, b) => a.order - b.order);
  // what the note shows afterwards is fixed now: the character is a level higher once the writes are done
  const ctx = { max0: numIn(S.get(S.field('hpMax'))) }, done = { rows, level: charLevel(), title: `${cls().name} ${classLevel()}`, steps: steps() };
  L.applying = true;
  const key = L.key, isNew = L.isNew, rule = C.prepared?.by.find(b => b.key === key)?.change;
  S.transaction(`Level up (${done.title})`, () => { // one step for Undo
    // Bards, Sorcerers and Warlocks may swap one prepared spell per level of that class: its count starts here (this level
    // up's swap is the one); the other classes keep theirs
    if (rule === 'level') S.prepBaseline('level up', [key], { refresh: false });
    for (const r of todo) {
      try { r.apply(ctx); r.done = true; } catch (err) { console.error('Level up: could not apply', r.label, err); r.failed = true; }
    }
    if (isNew) S.prepBaseline('level up', [key], { keep: true }); // a class new to the sheet starts counting after its spells
  });
  L.applying = false;
  L.applied = done;
  L.stepId = 'review';
  render();
}

// ---- Steps ------------------------------------------------------------------------------------
const STEPS = [
  { id: 'class', name: 'Class', show: () => !L.fixedClass, view: classStep },
  { id: 'hp', name: 'Hit Points', show: () => true, view: hpStep },
  { id: 'features', name: 'Features', show: () => true, view: featuresStep },
  { id: 'spells', name: 'Spells', show: () => spellPlan().any, view: spellsStep },
  { id: 'review', name: 'Review', show: () => true, view: reviewStep }
];
const steps = () => STEPS.filter(s => s.show());

function classStep() {
  const choose = (key, isNew) => { if (L.key !== key || L.isNew !== isNew) { Object.assign(L, { key, isNew, picks: {}, spells: {}, ui: {}, hp: { mode: 'fixed', roll: null } }); resetSwap(); } render(); };
  const preview = (key, lvl) => {
    const c = D.classes[key], names = c.levels[lvl - 1].features;
    return `d${c.hitDie} Hit Die · ${names.length ? names.join(', ') : 'no new features'}`;
  };
  // a class card's ▾: what each feature of that level (the subclass's too) does
  const featuresAt = (c, lvl) => [...D.classes[c.key].features, ...c.sub?.features || []].filter(f => f.lvl === lvl && f.text)
    .map(f => fact(`${f.name}:`, f.text));
  const others = Object.keys(D.classes).filter(k => !C.classes.some(c => c.key === k));
  if (L.first) { // a new character: any class, level 1 (the ▾ on a card says what the class is about, dialog.js)
    return [h('p', { class: 'lu-lead' }, `Which class does ${who()} start with?`),
      h('div', { class: 'lu-cards compact' }, others.map(k => window.aboutCard(h('button', { class: 'lu-card' + (L.key === k ? ' on' : ''),
        onclick: () => { if (L.key !== k) { Object.assign(L, { key: k, picks: {}, spells: {}, ui: {} }); presetFirst(); } render(); } },
      h('b', {}, D.classes[k].name), h('span', {}, `${D.classes[k].primaryAbility} · ${preview(k, 1)}`)),
      { open: L.about.includes(k), label: D.classes[k].name, info: [D.classes[k].summary], toggle: () => { toggle(L.about, k); render(); } })))];
  }
  const mc = L.isNew ? missingFor(L.key) : [];
  return [
    h('p', { class: 'lu-lead' }, `${who()} is level ${total()} (${C.classes.map(c => `${c.name} ${c.level}`).join(' / ')}). Which class gets level ${charLevel()}?`),
    h('div', { class: 'lu-cards' }, C.classes.map(c => about('next:' + c.key, `${c.name} ${c.level + 1}`, featuresAt(c, c.level + 1),
      h('button', { class: 'lu-card' + (!L.isNew && L.key === c.key ? ' on' : ''), disabled: c.level >= 20,
        onclick: () => choose(c.key, false) }, h('b', {}, `${c.name} ${c.level} → ${c.level + 1}`), h('span', {}, preview(c.key, c.level + 1))))),
    h('button', { class: 'lu-card' + (L.isNew ? ' on' : ''), onclick: () => choose(L.isNew ? L.key : others.find(k => !missingFor(k).length) || others[0], true) },
      h('b', {}, 'A new class (multiclass)'), h('span', {}, 'Level 1 in another class: its Hit Die, some of its proficiencies and its level 1 features.'))),
    L.isNew ? h('div', { class: 'lu-pick' }, pickHead('New class'),
      h('div', { class: 'lu-opts' }, others.map(k => {
        const miss = missingFor(k), c = D.classes[k];
        return about('mc:' + k, c.name, [c.summary, fact('Multiclassing:', c.multiclass.text), miss.length ? fact('You need:', miss.join('; ') + '.') : null],
          h('button', { class: 'lu-opt' + (L.key === k ? ' on' : ''), onclick: () => choose(k, true) },
            h('b', {}, c.name), h('small', {}, miss.length ? 'needs ' + needText(c.multiclass) : `d${c.hitDie}`)));
      })),
      cls().summary ? h('p', { class: 'lu-note lu-blurb' }, cls().summary) : null,
      h('p', { class: 'lu-note' }, cls().multiclass.text),
      mc.length ? h('p', { class: 'lu-warn' }, `Multiclassing rules: you need ${mc.join(', ')}. You can still go ahead if your DM allows it.`) : null) : null
  ];
}

function hpStep() {
  const g = hpGain(), fixed = D.rules.hitPoints.fixedByDie[g.die];
  const pickRoll = () => {
    L.hp.roll = rnd(g.die); L.hp.mode = 'roll'; L.hp.anim = true;
    render();
  };
  const max0 = numIn(C.hpMax), hp0 = numIn(C.hp), cur = textOf(C.hitDiceTotal) || textOf(C.hitDice);
  if (L.first) { // level 1: no roll, the Hit Die's highest number
    return [h('p', { class: 'lu-lead' }, `${cls().name} Hit Die: d${g.die}. At level 1 you get its highest number, ${g.die}, plus your Constitution modifier.`),
      h('div', { class: 'lu-sum' }, h('span', {}, `d${g.die}: ${g.die}`), h('span', {}, `CON ${fmt(g.con)}`), g.base + g.con < 1 ? h('span', {}, 'at least 1') : null,
        g.extras.map(([n, v]) => h('span', {}, `${n} +${v}`)), h('b', {}, `= ${g.total} HP`)),
      h('div', { class: 'nums' }, h('div', { class: 'num' }, h('small', {}, 'Max HP'), h('b', {}, g.total)),
        h('div', { class: 'num' }, h('small', {}, 'Hit Dice'), h('b', {}, diceOf(newClasses())))),
      L.target > 1 ? h('p', { class: 'lu-note' }, `Levels 2 to ${L.target} come next, one Level up at a time; there you can roll for HP.`) : null];
  }
  return [
    h('p', { class: 'lu-lead' }, `${cls().name} Hit Die: d${g.die}. Take the fixed value or roll for it.`),
    h('div', { class: 'lu-hp' },
      h('button', { class: 'lu-hpopt' + (L.hp.mode === 'fixed' ? ' on' : ''), onclick: () => { L.hp.mode = 'fixed'; render(); } },
        h('small', {}, 'Fixed'), h('b', { class: 'lu-big' }, fixed), h('span', {}, `the usual value for a d${g.die}`)),
      h('button', { class: 'lu-hpopt' + (L.hp.mode === 'roll' ? ' on' : ''), onclick: () => L.hp.roll == null ? pickRoll() : (L.hp.mode = 'roll', render()) },
        h('small', {}, 'Roll'), h('b', { class: 'lu-die', 'data-d': g.die, 'data-final': L.hp.roll ?? '' }, L.hp.roll ?? `d${g.die}`),
        h('span', {}, L.hp.roll == null ? `click to roll 1d${g.die}` : `rolled ${L.hp.roll}`))),
    L.hp.roll != null ? h('button', { class: 'lu-link', onclick: pickRoll }, '↻ Roll again') : null,
    h('div', { class: 'lu-sum' },
      h('span', {}, `${g.rolled ? 'Roll' : 'Fixed'} ${g.base}`), h('span', {}, `CON ${fmt(g.con)}`),
      g.base + g.con < 1 ? h('span', {}, 'at least 1') : null,
      g.extras.map(([n, v]) => h('span', {}, `${n} +${v}`)),
      h('b', {}, `= +${g.total} HP`)),
    h('div', { class: 'nums' },
      h('div', { class: 'num' }, h('small', {}, 'Max HP'), h('b', {}, max0 != null ? `${max0} → ${max0 + g.total}` : `+${g.total}`)),
      h('div', { class: 'num' }, h('small', {}, 'Current HP'), h('b', {}, hp0 != null && max0 != null ? `${hp0} → ${hp0 + g.total}` : `+${g.total}`)),
      h('div', { class: 'num' }, h('small', {}, 'Hit Dice'), h('b', {}, cur ? bumpDice(cur, g.die) || `+1d${g.die}` : diceOf(newClasses())))),
    h('p', { class: 'lu-note' }, 'A higher CON modifier from this level\'s choices adds 1 HP per level on top (shown on the Review page).')
  ];
}

function featuresStep() {
  const list = gains(), nums = numbers(), sub = subclass();
  const cards = [];
  if (L.first) { // a new character: the class's proficiencies, with its skill (and tool) choices
    const c = cls(), wp = c.weaponProficiency, tc = c.toolChoice;
    const weapons = ['Simple', wp.martial === 'all' ? 'Martial' : wp.martial === 'light' ? 'Martial (Light)' : wp.martial === 'finesse-or-light' ? 'Martial (Finesse or Light)' : null].filter(Boolean);
    cards.push(h('section', { class: 'lu-feat choice' + (missingFirst() ? ' todo' : '') }, h('div', { class: 'lu-fh' }, h('b', {}, `${c.name} proficiencies`), h('small', {}, c.name + ' 1')),
      h('p', {}, `Saving throws: ${c.saves.map(ab => D.rules.abilities[ab]).join(' and ')}. Armor: ${(c.armorTraining || []).join(', ') || 'none'}. ` +
        `Weapons: ${weapons.join(', ')}.${(c.tools || []).length ? ` Tools: ${c.tools.join(', ')}.` : ''}`),
      skillPick('mc:sk', c.skills.choose, c.skills.from, `${c.name} skills`),
      tc ? textsPick('mc:tools', tc.count, tc.from.join(' or '), `${tc.from.join(' or ')}, e.g. ${(D.creation?.toolKinds?.[tc.from[0]] || ['Lute'])[0]}`) : null));
  } else if (L.isNew) {
    const m = cls().multiclass;
    cards.push(h('section', { class: 'lu-feat' }, h('div', { class: 'lu-fh' }, h('b', {}, 'Multiclass proficiencies'), h('small', {}, cls().name + ' 1')),
      h('p', {}, m.text),
      m.skills ? skillPick('mc:sk', m.skills.count, m.skills.from === 'class' ? cls().skills.from : SKILLS.map(s => s.name)) : null,
      m.tools && !Array.isArray(m.tools) ? textsPick('mc:tools', m.tools.count, 'tool', m.tools.from) : null));
  }
  if (sub.ask) {
    const p = L.picks.subWhich ||= {};
    cards.push(h('section', { class: 'lu-feat' }, h('div', { class: 'lu-fh' }, h('b', {}, 'Your subclass'), h('small', {}, cls().name)),
      h('p', {}, `Your ${cls().name} subclass gets a feature at this level, but the sheet doesn't say which subclass you have. Which is it?`),
      subclassCards(() => L.picks.subHave ?? subsOf(L.key)[0].name, n => { L.picks.subHave = n; }, p, 'subHave')));
  }
  for (const f of list.filter(g => !g.part)) {
    const parts = list.filter(g => g.part === f.id);
    const ui = [f.choice ? choiceUI(f) : null, ...parts.map(g => [g.choice.title ? h('p', { class: 'lu-note' }, g.choice.title) : null, choiceUI(g)])]; // sets the default picks, so before missing()
    cards.push(h('section', { class: 'lu-feat' + (f.choice ? ' choice' : '') + ([f, ...parts].some(missing) ? ' todo' : '') },
      h('div', { class: 'lu-fh' }, h('b', {}, f.name), h('small', {}, f.src)), h('p', {}, f.text), ui));
  }
  if (!cards.length) cards.push(h('p', { class: 'lu-lead' }, `No new features at ${cls().name} level ${classLevel()}.`));
  return [
    ...cards,
    nums.length ? h('section', { class: 'lu-feat' }, h('div', { class: 'lu-fh' }, h('b', {}, 'Numbers that go up'), h('small', {}, cls().name + ' table')),
      h('div', { class: 'nums' }, nums.map(n => h('div', { class: 'num' }, h('small', {}, n.label), h('b', {}, `${n.from} → ${n.to}`))))) : null
  ];
}

function resetSwap() { L.swap = { swap0: { from: '' }, swap1: { from: '' } }; delete L.spells.swap0; delete L.spells.swap1; }
function spellsStep() {
  const plan = spellPlan(), c = cls(), max = maxSpellLevel(), out = [];
  const lists = plan.lists, tbl = castingAt(classLevel());
  if (plan.caster) {
    const whose = tbl.list === c.name ? c.name : `${tbl.list} (${subclass().name})`;
    out.push(h('p', { class: 'lu-lead' }, `${whose} spells at ${c.name} level ${classLevel()}: ${tbl.cantrips} cantrips, ${tbl.prepared} prepared spells, up to level ${max}` +
      (lists.length > 1 ? ` (${plan.listsWhy}: also ${lists.slice(1).join(', ')} spells).` : '.') +
      (plan.extra.length ? ` Your patron adds ${plan.extra.length} spells to your list.` : '')));
  }
  const extra = plan.extra;
  if (plan.cantrips > 0) out.push(spellPick('cantrips', { count: plan.cantrips, levels: [0], lists, extra, title: `New ${plural(plan.cantrips, 'cantrip')}` }));
  if (plan.book > 0) out.push(spellPick('book', { count: plan.book, levels: range(1, max), lists: ['Wizard'], title: `Add ${plural(plan.book, 'spell')} to your spellbook` }));
  if (plan.prepared > 0) out.push(spellPick('prepared', { count: plan.prepared, levels: range(1, max), lists, extra, title: `${plural(plan.prepared, 'more prepared spell')}` }));
  if (plan.always.length) {
    out.push(h('div', { class: 'lu-pick' }, pickHead('Always prepared (added for you)'),
      h('ul', { class: 'lu-list' }, plan.always.map(a => h('li', {}, h('b', {}, a.spell.name), ` · ${spellHint(a.spell)} · ${a.why}`)))));
  }
  if (plan.caster && !L.isNew) { // each level you may swap one cantrip and one spell
    const mine = lvl0 => C.spells.filter(x => x.from === 'sheet' && (x.spell.level === 0) === lvl0 && (x.spell.classes.some(n => lists.includes(n)) || extra.includes(x.spell.name))).map(x => x.spell.name);
    for (const [k, lvl0, what] of [['swap0', true, 'cantrip'], ['swap1', false, 'spell']]) {
      const have = mine(lvl0), sw = L.swap[k];
      if (!have.length) continue;
      out.push(h('div', { class: 'lu-pick' }, pickHead(`Replace a ${what} (optional)`),
        h('select', { class: 'lu-wide', onchange: e => { sw.from = e.target.value; L.spells[k] = []; render(); } },
          h('option', { value: '' }, `Keep all my ${what}s`), have.map(n => h('option', { value: n, selected: sw.from === n }, n))),
        sw.from ? spellPick(k, { count: 1, levels: lvl0 ? [0] : range(1, max), lists, extra, title: `Instead of ${sw.from}` }) : null));
    }
  }
  if (plan.slotsChange) {
    out.push(h('div', { class: 'lu-pick' }, pickHead('Spell slots'), h('div', { class: 'nums' }, plan.slots.after.map((n, i) => n === plan.slots.before[i] ? null
      : h('div', { class: 'num' }, h('small', {}, `Level ${i + 1}`), h('b', {}, `${plan.slots.before[i]} → ${n}`))))));
  }
  return out;
}

function reviewStep() {
  const done = L.applied, rows = done ? done.rows : changes();
  const head = done
    ? h('p', { class: 'lu-lead' }, `Level ${done.level} applied (${done.title}). Ticked changes are on the sheet now; download the PDF to keep them. This note stays open until you close it.`)
    : h('p', { class: 'lu-lead' }, 'Everything this level changes. Untick anything you don\'t want, then Apply. Nothing has been written yet.');
  return [head, GROUPS.map(g => {
    const list = rows.filter(r => r.group === g);
    if (!list.length) return null;
    return h('section', { class: 'lu-group' + (g === 'Still to choose' ? ' warn' : '') }, h('h4', {}, g), h('ul', {}, list.map(r => {
      const tick = r.apply ? done ? h('span', { class: 'lu-state ' + (r.done ? 'ok' : r.failed ? 'bad' : 'skip') }, r.done ? '✓' : r.failed ? '!' : '–')
        : h('input', { type: 'checkbox', checked: !L.off.has(r.id), 'aria-label': r.label, onchange: e => { e.target.checked ? L.off.delete(r.id) : L.off.add(r.id); } })
        : h('span', { class: 'lu-state info' }, '•');
      return h('li', { class: r.apply ? '' : 'info' }, h('label', {}, tick,
        h('span', { class: 'lu-row' }, h('span', {}, h('b', {}, r.label), r.src ? h('small', { class: 'lu-src' }, ` · ${r.src}`) : null),
          r.from != null || r.to != null ? h('span', { class: 'lu-ft' }, r.from != null ? h('s', {}, String(r.from)) : null, r.from != null ? ' → ' : '', h('em', {}, String(r.to ?? ''))) : null,
          r.note ? h('small', { class: 'lu-n' }, r.note) : null,
          r.more ? h('small', { class: 'lu-n dim' }, r.more) : null,
          r.where && !done ? h('small', { class: 'lu-n dim' }, `→ ${r.where} box`) : null)));
    })));
  })];
}

// ---- The window ---------------------------------------------------------------------------------
function render() {
  if (!L || !win) return;
  const list = L.applied ? L.applied.steps : steps();
  let i = list.findIndex(s => s.id === L.stepId);
  if (i < 0) { i = Math.min(L.stepIndex ?? 0, list.length - 1); L.stepId = list[i].id; }
  L.stepIndex = i;
  const body = win.querySelector('.lu-body'), keep = L.shown === L.stepId ? body.scrollTop : 0;
  win.querySelector('.lu-sub').textContent = L.applied ? `${who()} · level ${L.applied.level}` : `${who()} · ${cls().name} ${classLevel()} · level ${charLevel()}`;
  win.querySelector('.lu-steps').replaceChildren(...list.map((s, n) => h('button', { class: (n === i ? 'on' : n < i ? 'done' : ''), disabled: !!L.applied,
    onclick: () => { L.stepId = s.id; render(); } }, h('i', {}, n + 1), s.name)));
  const room = L.shown === L.stepId && body.querySelector(':scope > .lu-room'); // dialog.js: room left under a search box's results
  body.replaceChildren(...[list[i].view()].flat(Infinity).filter(Boolean), ...room ? [room] : []);
  body.scrollTop = keep;
  L.shown = L.stepId;
  const last = i === list.length - 1, go = d => { L.stepId = list[i + d].id; render(); };
  win.querySelector('.lu-title b').textContent = L.first ? 'Level 1' : 'Level up';
  // a new character on its way to its starting level: the next Level up follows from here
  const next = L.applied && L.target > L.applied.level ? L.applied.level + 1 : null;
  win.querySelector('.lu-foot').replaceChildren(...(L.applied
    ? [next ? h('button', { class: 'btn', onclick: close }, 'Stop here') : null, h('span', { class: 'grow' }),
      next ? h('button', { class: 'btn primary lu-chain', onclick: () => { const target = L.target; close(); start({ target }); } }, `Level ${next} of ${L.target} →`)
        : h('button', { class: 'btn primary', onclick: close }, 'Close')]
    : [h('button', { class: 'btn', onclick: () => cancel() }, 'Cancel'), h('span', { class: 'grow' }),
      i > 0 ? h('button', { class: 'btn', onclick: () => go(-1) }, '← Back') : null,
      last ? h('button', { class: 'btn primary lu-apply', onclick: apply }, 'Apply to sheet') : h('button', { class: 'btn primary lu-next', onclick: () => go(1) }, 'Next →')]
  ).filter(Boolean));
  if (L.hp.anim) { L.hp.anim = false; tumble(win.querySelector('.lu-die')); }
}

// The Hit Die tumbles through random faces before it lands
function tumble(el) {
  if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let t = 0;
  el.classList.add('rolling');
  const timer = setInterval(() => {
    const done = ++t >= 9;
    el.textContent = done ? el.dataset.final : rnd(+el.dataset.d);
    if (done) { clearInterval(timer); el.classList.remove('rolling'); el.classList.add('landed'); }
  }, 45);
}

function openWindow() {
  win = h('section', { id: 'lvlup', class: 'lu', role: 'dialog', 'aria-label': 'Level up' },
    h('div', { class: 'lu-bar', title: 'Drag to move' },
      h('span', { class: 'lu-icon', 'aria-hidden': 'true' }, '⬆'), h('div', { class: 'lu-title' }, h('b', {}, 'Level up'), h('span', { class: 'lu-sub' })),
      h('button', { class: 'lu-x', title: 'Close', 'aria-label': 'Close', onclick: () => L.applied ? close() : cancel() }, '✕')),
    h('nav', { class: 'lu-steps' }), h('div', { class: 'lu-body' }), h('div', { class: 'lu-foot' }));
  document.body.append(win);
  window.draggable(win, win.querySelector('.lu-bar'))(); // dialog.js: centred, at the top
  render();
}

function close() { win?.remove(); win = null; L = null; }
function cancel() {
  if (!L.dirty()) return close();
  confirmBox('Cancel the level up?', 'Your choices are thrown away and the sheet stays as it is.', 'Throw away', close, 'Keep going');
}

// A question (dialog.js). Without onOk it is just a message.
function confirmBox(title, text, okLabel, onOk, noLabel = 'Not now') {
  const ok = { label: okLabel, value: true, primary: true };
  window.ask({ title, text, buttons: onOk ? [{ label: noLabel, value: false }, ok] : [ok] }).then(yes => { if (yes) onOk?.(); });
}

// opts: { key (a new character's class, chosen in the sheet maker: no Class step), target (the level to reach: a button to
// the next Level up after Apply), picks (choices already made, e.g. the Monk's tool or an Elf's lineage ability),
// background (a custom background from the maker, shaped like DND.backgrounds: its Origin feat for level 1) }.
// With no class on the sheet it is a new character's level 1 (L.first): all of the class's proficiencies, the Hit Die's
// highest number for HP, and the background's Origin feat.
function start(opts = {}) {
  const first = !C.classes.length, key = opts.key || (first ? 'fighter' : C.classes[0].key);
  L = { key, isNew: first, first, fixedClass: !!opts.key, target: opts.target || null, picks: { ...opts.picks }, spells: {}, ui: {}, about: [], bg: opts.background || null,
    hp: { mode: 'fixed', roll: null }, off: new Set(), stepId: null,
    dirty() { return this.stepIndex > 0 || Object.keys(this.picks).length > 0 || this.isNew || this.hp.roll != null; } };
  if (first) presetFirst();
  resetSwap();
  openWindow();
}
// The Origin feat comes preselected from the background (it can still be changed)
function presetFirst() {
  const bg = bgData();
  if (bg?.feat && !L.picks.origin) L.picks.origin = D.feats.some(f => f.name === bg.feat) ? { name: bg.feat } : { name: 'Other feat', other: bg.feat };
}
// Class skills (and tools) a new character still has to pick
const missingFirst = () => L.first && ((L.picks['mc:sk'] || []).length < cls().skills.choose ||
  (cls().toolChoice && (L.picks['mc:tools'] || []).filter(textOf).length < cls().toolChoice.count));

$('levelUp').addEventListener('click', () => {
  if (win) { win.classList.remove('flash'); void win.offsetWidth; win.classList.add('flash'); return; }
  if (!C.classes?.length) return confirmBox('No class on the sheet', 'Start a new character at level 1? You pick a class, its skills and features, ' +
    'spells and Hit Points. (If the character has a class already, write it in the Class box first, for example "Fighter 3".)', 'Start at level 1', () => start());
  if (total() >= 20) return confirmBox('Level 20', `${who()} is level 20 already, the highest level there is.`, 'OK');
  confirmBox('Level up?', `Take ${who()} from level ${total()} to level ${total() + 1}? A window walks you through it, and nothing on the sheet changes until you apply it at the end.`,
    'Level up', start);
});
document.addEventListener('sheet-loaded', () => { close(); $('levelUp').disabled = false; });
window.levelUp = { start }; // the sheet maker opens level 1 with start({ key, target, picks })
// Keep the window up to date when the sheet is edited by hand (but not while typing in it, or while applying)
document.addEventListener('character-change', () => {
  const typing = win?.contains(document.activeElement) && document.activeElement.matches('input, select');
  if (L && !L.applying && !L.applied && !typing) render();
});
})();
