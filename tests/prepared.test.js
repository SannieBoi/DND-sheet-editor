// Prepared spells: the Spell tab's "Prepared" bar and section, the marks on the real classic sheet (its Prepared circles)
// and the real official 2024 sheet (the Notes box of a row), always prepared spells marked too, the "Not prepared" fold,
// casting an unprepared spell, the limit, Undo / Redo, the download, the question after a Long Rest, the level up marking
// new spells, "Cantrip" in the official sheet's Notes boxes, the swap-one rule's red note (Paladin, Sorcerer), and
// " (prepared)" after the name on a sheet with no box for it.
// budget: 150000
const out = [], pre = document.createElement('pre'); pre.id = 'out';
const log = (...a) => { out.push(a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' ')); pre.textContent = out.join('\n'); };
const ok = (cond, msg) => log((cond ? 'PASS ' : 'FAIL ') + msg);
const wait = ms => new Promise(r => setTimeout(r, ms));
const inp = n => document.querySelector('[data-field="' + n + '"]');
const val = n => inp(n).type === 'checkbox' ? inp(n).checked : inp(n).value;
const yieldTask = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
let lastBlob = null;
const realURL = URL.createObjectURL;
URL.createObjectURL = b => { lastBlob = b; return realURL(b); };
HTMLAnchorElement.prototype.click = function () {};
const btnIn = (root, text) => root && [...root.querySelectorAll('button')].find(b => b.textContent.trim().startsWith(text));
const pick = () => document.getElementById('rollPick');
const tab = t => document.querySelector(`#rollActions [data-tab="${t}"]`).click();
const dialog = () => document.querySelector('.ask');
const entries = () => [...document.querySelectorAll('#rollLog .roll')];
const P = () => character.prepared;
const line = name => P().lines.find(l => l.name === name);
const prepRow = name => [...pick().querySelectorAll('.prep')].find(r => r.querySelector('.iname').firstChild.textContent === name);
const spellItem = name => [...pick().querySelectorAll('.item')].find(b => b.querySelector('.iname').firstChild.textContent === name);
async function open(bytes, name) {
  const dt = new DataTransfer(); dt.items.add(new File([bytes], name, { type: 'application/pdf' }));
  let loaded = false;
  document.addEventListener('sheet-loaded', () => { loaded = true; }, { once: true });
  dispatchEvent(new DragEvent('drop', { dataTransfer: dt, cancelable: true }));
  for (let i = 0; i < 2e7 && !loaded; i++) await yieldTask();
  await wait(20);
  return loaded;
}
// the level-up window
const W = () => document.getElementById('lvlup');
const body = () => W().querySelector('.lu-body');
const step = name => [...W().querySelectorAll('.lu-steps button')].find(b => b.textContent.endsWith(name)).click();
const pickSpell = (pickId, name) => {
  const root = W().querySelector(`[data-pick="${pickId}"]`);
  const b = root && [...root.querySelectorAll('.lu-spell')].find(x => x.querySelector('b').textContent === name);
  if (!b) return log(`FAIL no spell button ${name} in ${pickId}`);
  b.click();
};

(async () => { try {
  document.body.prepend(pre);
  await new Promise((r, j) => { const s = document.createElement('script'); s.src = '../../data/sheet-2014.js'; s.onload = r; s.onerror = j; document.head.append(s); });
  const classicBytes = () => Uint8Array.from(atob(window.BLANK_SHEETS.classic.replace(/\s/g, '')), c => c.charCodeAt(0));

  // ---- the classic 2014 sheet: a Wizard 3 with a spellbook on the spell lines
  ok(await open(classicBytes(), 'classic.pdf'), 'the classic sheet loads');
  sheet.setMany([['ClassLevel', 'Wizard 3'], ['Spells 1014', 'Fire Bolt'], ['Spells 1015', 'Magic Missile'], ['Spells 1023', 'Shield'],
    ['Spells 1024', 'Detect Magic'], ['Spells 1025', 'Bless'], ['Spells 1026', 'Sleep'], ['Spells 1046', 'Misty Step'], ['Spells 1034', 'Hold Person'],
    ['Features and Traits', 'Magic Initiate (Cleric): Guidance, Spare the Dying; Bless']]);
  ok(P().lines.map(l => l.name).join() === 'Magic Missile,Shield,Detect Magic,Bless,Sleep,Misty Step,Hold Person', 'the levelled spells on the lines: ' + P().lines.map(l => l.name).join());
  ok(P().max === 6 && P().by[0].name === 'Wizard 3' && !P().marks && P().lines.every(l => l.where === 'check'), 'Wizard 3 prepares 6; nothing marked; every line has a Prepared circle');
  ok(line('Bless').always === 'named in your features' && !line('Shield').always, 'Bless (Magic Initiate in the features) is always prepared');
  ok(!character.spells.some(x => x.unprepared), 'no marks: nothing counts as unprepared');
  tab('spell');
  const bar = pick().querySelector('.prepbar');
  ok(bar && /none marked/.test(bar.textContent) && btnIn(bar, 'Choose'), 'the Spell tab: a Prepared bar, "none marked", Choose: ' + bar?.textContent);
  ok(!pick().querySelector('.unprepfold'), 'no "Not prepared" fold yet');

  btnIn(bar, 'Choose').click();
  ok(pick().querySelector('.prepcard h3')?.textContent.startsWith('Prepared spells'), 'Choose opens the Prepared spells section');
  ok(pick().querySelectorAll('button.prep').length === 6 && pick().querySelectorAll('.prep.always').length === 1, 'six to tick, Bless shown as always prepared');
  ok(/Wizard 3: 6 prepared spells/.test(pick().textContent) && /from your spellbook/.test(pick().textContent), 'says how many and how a Wizard changes them');
  ok(/Prepared circles next to your spell lines/.test(pick().textContent), 'says where the marks go');
  ok(val('Check Box 3011') === false, 'Bless\'s circle (Check Box 3011) is empty before anything is marked');
  prepRow('Magic Missile').click();
  ok(val('Check Box 251') === true && P().marks && P().count === 1, 'Magic Missile ticked: its circle on the sheet (Check Box 251)');
  ok(val('Check Box 3011') === true && line('Bless').on && line('Bless').always, 'Bless (always prepared) gets its circle with the first mark, so the sheet shows it');
  ok(pick().querySelector('.pc-n')?.textContent === '1 of 6', 'the section counts 1 of 6 (Bless not counted)');
  sheet.undo();
  ok(val('Check Box 251') === false && val('Check Box 3011') === false && !P().marks, 'one Undo takes both circles back');
  sheet.redo();
  ok(val('Check Box 251') === true && val('Check Box 3011') === true, 'Redo ticks both again');
  prepRow('Shield').click();
  ok(val('Check Box 309') === true && P().count === 2, 'Shield ticked (Check Box 309): 2 of 6');
  ok(character.spells.filter(x => x.unprepared).map(x => x.spell.name).sort().join() === 'Detect Magic,Hold Person,Misty Step,Sleep', 'the unticked ones are now unprepared (Bless never)');
  sheet.undo();
  ok(val('Check Box 309') === false && P().count === 1, 'Undo takes Shield back');
  sheet.redo();
  ok(val('Check Box 309') === true && P().count === 2, 'Redo ticks it again');

  btnIn(pick(), 'Done').click();
  const fold = pick().querySelector('.unprepfold');
  ok(fold && fold.querySelector('summary').textContent === 'Not prepared (4)', 'the list: a "Not prepared (4)" fold');
  ok(spellItem('Magic Missile') && !spellItem('Magic Missile').closest('.unprepfold') && spellItem('Sleep').closest('.unprepfold') && spellItem('Sleep').classList.contains('unprep'),
    'prepared spells in the list, Sleep in the fold (dimmed)');
  ok(/2 of 6/.test(pick().querySelector('.prepbar').textContent) && btnIn(pick().querySelector('.prepbar'), 'Change'), 'the bar: 2 of 6, Change');

  // casting a spell that isn't prepared asks first
  spellItem('Sleep').click();
  ok(/Not prepared/.test(pick().querySelector('.card').textContent), 'the Sleep card says it isn\'t prepared');
  const n0 = entries().length;
  btnIn(pick(), 'Cast').click(); await wait(20);
  ok(/Sleep isn't prepared/.test(dialog()?.textContent || '') && ['Cancel', 'Prepare it, then cast', 'Cast anyway'].every(t => btnIn(dialog(), t)), 'casting it asks: Cancel / Prepare it, then cast / Cast anyway');
  btnIn(dialog(), 'Cancel').click(); await wait(20);
  ok(entries().length === n0 && val('Check Box 3012') === false, 'Cancel: nothing cast, nothing marked');
  btnIn(pick(), 'Cast').click(); await wait(20);
  btnIn(dialog(), 'Prepare it, then cast').click(); await wait(20);
  ok(val('Check Box 3012') === true && entries().length === n0 + 1 && !line('Sleep').always && line('Sleep').on, '"Prepare it, then cast": Sleep\'s circle ticked and the spell cast');
  ok(!/Not prepared/.test(pick().querySelector('.card').textContent), 'the card no longer says it');
  window.effects.concentrate(null);
  // Detect Magic is a Ritual: a Wizard is told about casting it from the spellbook
  pick().querySelector('.back').click();
  pick().querySelector('.unprepfold summary').click();
  spellItem('Detect Magic').click();
  btnIn(pick(), 'Cast').click(); await wait(20);
  ok(/as a Ritual straight from your spellbook/.test(dialog()?.textContent || ''), 'a Wizard\'s unprepared Ritual: the question mentions the spellbook');
  btnIn(dialog(), 'Cast anyway').click(); await wait(20);
  ok(entries().length === n0 + 2 && val('Check Box 3010') === false, '"Cast anyway": cast, still not prepared');
  window.effects.concentrate(null);
  pick().querySelector('.back').click();

  // over the limit: a warning, nothing blocked
  sheet.set('Spells 1027', 'Burning Hands');
  ok(line('Burning Hands') && !line('Burning Hands').on && character.spells.find(x => x.spell.name === 'Burning Hands').unprepared, 'a new spell on a line starts unprepared');
  btnIn(pick().querySelector('.prepbar'), 'Change').click();
  for (const n of ['Detect Magic', 'Misty Step', 'Hold Person', 'Burning Hands']) prepRow(n).click();
  ok(P().count === 7 && pick().querySelector('.pc-n.over')?.textContent === '7 of 6' && /1 more than you can prepare/.test(pick().textContent), '7 of 6: counted in red with a warning, nothing blocked');
  ok(val('Check Box 3013') === true, 'Burning Hands\' circle (Check Box 3013) ticked');
  prepRow('Burning Hands').click();
  ok(P().count === 6 && !pick().querySelector('.pc-n.over'), 'unticked again: 6 of 6');
  btnIn(pick(), 'Done').click();

  // after a Long Rest: asked whether to change them; yes opens the section
  window.resources.openRest('long'); await wait(20);
  const rw = document.getElementById('restwin');
  ok(!/Prepared spells/.test(rw.textContent), 'the Long Rest window itself has no note about it');
  rw.querySelector('.rest-apply').click(); await wait(20);
  ok(/Change your prepared spells\?/.test(dialog()?.textContent || '') && /Wizard 3: you may change any of them, from your spellbook\./.test(dialog().textContent),
    'after the Long Rest is applied: asked about prepared spells: ' + dialog()?.textContent);
  tab('attack');
  btnIn(dialog(), 'Choose prepared spells').click(); await wait(20);
  ok(document.querySelector('#rollActions [data-tab="spell"]').classList.contains('on') && pick().querySelector('.prepcard'), '"Choose prepared spells" opens the Spell tab\'s section');
  btnIn(pick(), 'Done').click();
  btnIn(rw.querySelector('.lu-foot'), 'Close').click(); await wait(20);
  window.resources.openRest('long'); await wait(20);
  document.querySelector('#restwin .rest-apply').click(); await wait(20);
  btnIn(dialog(), 'Not now').click(); await wait(20);
  ok(!dialog() && !pick().querySelector('.prepcard'), '"Not now": nothing opens');
  btnIn(document.querySelector('#restwin .lu-foot'), 'Close').click(); await wait(20);
  window.resources.openRest('short'); await wait(20);
  document.querySelector('#restwin .rest-apply').click(); await wait(20);
  ok(!dialog(), 'a Short Rest doesn\'t ask');
  btnIn(document.querySelector('#restwin .lu-foot'), 'Close').click(); await wait(20);

  // the download keeps the circles
  document.getElementById('download').click();
  for (let i = 0; i < 400 && !lastBlob; i++) await wait(50);
  const saved = await PDFLib.PDFDocument.load(await lastBlob.arrayBuffer()), form = saved.getForm();
  ok(form.getCheckBox('Check Box 251').isChecked() && form.getCheckBox('Check Box 3012').isChecked() && form.getCheckBox('Check Box 3011').isChecked() && !form.getCheckBox('Check Box 3013').isChecked(),
    'the downloaded PDF has the Prepared circles ticked, Bless\'s too (and Burning Hands not)');

  // ---- level up: a Wizard 3 that marks prepared spells -> 4: the new prepared spell is marked, spellbook ones aren't
  sheet.set('Check Box 3015', true); // a mark left on an empty line (Spells 1029)
  document.getElementById('levelUp').click(); await wait(20);
  btnIn(dialog(), 'Level up').click(); await wait(20);
  step('Spells');
  pickSpell('prepared', 'Feather Fall');
  pickSpell('book', 'Longstrider'); pickSpell('book', 'Comprehend Languages');
  step('Review');
  W().querySelector('.lu-apply').click(); await wait(20);
  ok(line('Feather Fall')?.on && line('Longstrider') && !line('Longstrider').on && line('Comprehend Languages') && !line('Comprehend Languages').on,
    'Wizard 4: Feather Fall (prepared) marked, Longstrider and Comprehend Languages (spellbook) not: ' + P().lines.filter(l => l.on).map(l => l.name).join());
  ok(P().max === 7 && P().count === 7, 'Wizard 4 prepares 7: 7 of 7');
  ok(val('Spells 1029') && val('Spells 1029') !== 'Feather Fall' && val('Check Box 3015') === false,
    `the old mark on the empty line is cleared under the spellbook spell written there (${val('Spells 1028')} / ${val('Spells 1029')} / ${val('Spells 1030')})`);
  sheet.undo();
  ok(!line('Feather Fall') && val('Check Box 3015') === true, 'Undo takes the whole level up back (the old mark on the empty line too)');
  btnIn(W().querySelector('.lu-foot'), 'Close')?.click();

  // ---- a new Wizard (level 1 on a blank sheet): the prepared ones are marked from the start
  ok(await open(classicBytes(), 'new.pdf'), 'a blank classic sheet');
  window.levelUp.start({ key: 'wizard' }); await wait(20);
  step('Spells');
  for (const s of ['Fire Bolt', 'Light', 'Mage Hand']) pickSpell('cantrips', s);
  for (const s of ['Magic Missile', 'Shield', 'Detect Magic', 'Sleep', 'Burning Hands', 'Find Familiar']) pickSpell('book', s);
  for (const s of ['Magic Missile', 'Shield', 'Sleep', 'Detect Magic']) pickSpell('prepared', s);
  step('Review');
  W().querySelector('.lu-apply').click(); await wait(20);
  ok(P().marks && P().lines.filter(l => l.on).map(l => l.name).sort().join() === 'Detect Magic,Magic Missile,Shield,Sleep' && P().count === 4 && P().max === 4,
    'Wizard 1: the 4 prepared spells marked, the 2 others only in the spellbook: ' + P().lines.map(l => l.name + (l.on ? '*' : '')).join());
  btnIn(W().querySelector('.lu-foot'), 'Close')?.click();

  // ---- a Cleric on the official 2024 sheet: "Prepared" in the Notes box of the row
  const official = await new Promise((res, rej) => {
    const x = new XMLHttpRequest(); x.open('GET', '../official-2024-sheet.pdf'); x.responseType = 'arraybuffer';
    x.onload = () => res(x.response); x.onerror = () => rej(new Error('could not read the PDF')); x.send();
  });
  ok(await open(official, 'official.pdf'), 'the official sheet loads');
  sheet.setMany([['Text7', 'Cleric'], ['Text11', '1'], ['Text106.0', 'Bless'], ['Text106.1', 'Cure Wounds'], ['Text208', '1d8 + WIS'],
    ['Text106.2', 'Guiding Bolt'], ['Text106.3', 'Healing Word'], ['Text106.4', 'Shield of Faith'], ['Text106.6', 'Sleep'],
    [sheet.field('featsText'), 'Magic Initiate (Wizard): Fire Bolt, Prestidigitation; Sleep']]);
  ok(P().max === 4 && P().lines.length === 6 && P().lines.every(l => l.where === 'notes') && !P().marks && line('Sleep').always,
    'Cleric 1 prepares 4; 6 spells; marks go in the Notes boxes; Sleep (Magic Initiate\'s "; Sleep", a word the app reads as a spell only in such a list) always prepared');
  tab('spell');
  btnIn(pick().querySelector('.prepbar'), 'Choose').click();
  ok(/"Prepared" in the Notes box/.test(pick().textContent) && /Cleric 1: 4 prepared spells · change any of them after a Long Rest/.test(pick().textContent), 'the section: where, how many, when');
  prepRow('Bless').click();
  ok(val('Text108') === 'Prepared' && line('Bless').on, 'Bless: "Prepared" in its Notes box');
  ok(val('Text213') === 'Always prepared' && line('Sleep').on && P().count === 1, 'Sleep: "Always prepared" in its Notes box, not counted');
  prepRow('Cure Wounds').click();
  ok(val('Text208') === 'Prepared, 1d8 + WIS' && line('Cure Wounds').on, 'Cure Wounds: "Prepared, " before the note already there');
  prepRow('Cure Wounds').click();
  ok(val('Text208') === '1d8 + WIS' && !line('Cure Wounds').on, 'unticked: the note is as it was');
  sheet.set('Text209', 'prepared'); // typed on the sheet
  ok(line('Guiding Bolt').on && P().count === 2, '"prepared" typed in Guiding Bolt\'s Notes box counts');
  sheet.set('Text209', 'Preparation needs a diamond');
  ok(!line('Guiding Bolt').on, '"Preparation ..." is not a mark');
  btnIn(pick(), 'Done').click();

  // cantrips: "Cantrip" in the row's Notes box (its Level box says 0)
  // typed in a box and left (a real browser sends 'change' before 'focusout')
  const typeIn = (n, v) => { for (const ev of ['input', 'change']) { if (ev === 'input') inp(n).value = v; inp(n).dispatchEvent(new Event(ev, { bubbles: true })); }
    inp(n).dispatchEvent(new FocusEvent('focusout', { bubbles: true })); };
  sheet.writeSpell(sheet.spellLines().find(l => l.field === 'Text106.5'), sheet.spellNamed('Sacred Flame'));
  ok(val('Text105.5') === '0' && val('Text212') === 'Cantrip', 'Sacred Flame written by the app: Level 0, "Cantrip" in Notes');
  ok(character.spells.find(x => x.spell.name === 'Sacred Flame') && !character.spells.find(x => x.spell.name === 'Sacred Flame').unprepared, 'a cantrip is never unprepared');
  typeIn('Text214', 'touch'); typeIn('Text106.7', 'Light');
  ok(val('Text214') === 'Cantrip, touch', 'Light typed on the sheet: "Cantrip, " before the note already there');
  typeIn('Text106.7', 'Bane');
  ok(val('Text214') === 'touch', 'a levelled spell typed over it: the word goes, the note stays');
  typeIn('Text106.8', 'Mage Hand'); typeIn('Text106.8', '');
  ok(val('Text215') === '', 'a cantrip erased: its "Cantrip" goes too');
  typeIn('Text106.8', 'Fire Bolt');
  ok(val('Text215') === 'Cantrip', 'Fire Bolt typed: "Cantrip"');
  sheet.undo();
  ok(val('Text106.8') === '' && val('Text215') === '', 'Undo takes the name and the word back together');
  sheet.redo();
  ok(val('Text106.8') === 'Fire Bolt' && val('Text215') === 'Cantrip', 'Redo: both again');
  typeIn('Text106.8', 'Not a spell I know');
  ok(val('Text215') === 'Cantrip', 'a name the app doesn\'t know: the box is left alone');
  ok(!document.querySelector('.ask'), 'nothing was asked');

  // a sheet opened with cantrips on it: filled in while opening (no Undo step, no unsaved dot)
  const filled = await PDFLib.PDFDocument.load(official), ff = filled.getForm();
  ff.getTextField('Text106.0').setText('Mage Hand'); ff.getTextField('Text106.1').setText('Light'); ff.getTextField('Text208').setText('on my shield');
  ff.getTextField('Text106.2').setText('Bless');
  ok(await open(await filled.save(), 'cantrips.pdf'), 'a sheet with two cantrips opens');
  ok(val('Text108') === 'Cantrip' && val('Text208') === 'Cantrip, on my shield' && val('Text209') === '', 'their Notes boxes say "Cantrip" (Bless\'s says nothing)');
  ok(!document.getElementById('download').classList.contains('unsaved'), 'no unsaved dot');
  sheet.undo();
  ok(val('Text108') === 'Cantrip', 'and nothing to undo');

  // ---- swap one: a Paladin after a Long Rest, a Sorcerer per level (more = a red note, nothing blocked)
  ok(await open(classicBytes(), 'paladin.pdf'), 'a blank classic sheet');
  sheet.setMany([['ClassLevel', 'Paladin 5'], ['Spells 1015', 'Bless'], ['Spells 1016', 'Command'], ['Spells 1017', 'Cure Wounds'], ['Spells 1018', 'Heroism'],
    ['Spells 1019', 'Shield of Faith'], ['Spells 1034', 'Aid'], ['Spells 1035', 'Zone of Truth']]);
  for (const n of ['Bless', 'Command', 'Cure Wounds', 'Heroism']) sheet.setPrepared(n, true);
  ok(P().max === 6 && P().count === 4 && P().swaps.length === 1 && P().swaps[0].n === 0 && P().swaps[0].since === null && !sheetState.prepBase,
    'Paladin 5: 4 of 6 marked, nothing counted yet (nothing was marked when the sheet opened)');
  window.resources.openRest('long'); await wait(20);
  document.querySelector('#restwin .rest-apply').click(); await wait(20);
  ok(/Paladin 5: you may swap one prepared spell for another\./.test(dialog()?.textContent || ''), 'the Long Rest asks: ' + dialog()?.textContent);
  btnIn(dialog(), 'Not now').click(); await wait(20);
  btnIn(document.querySelector('#restwin .lu-foot'), 'Close').click(); await wait(20);
  ok(P().swaps[0].since === 'Long Rest' && P().swaps[0].n === 0 && sheetState.prepBase?.paladin?.names.length === 4 && !P().swaps[0].earlier,
    'counting from the Long Rest (kept in sheetState.prepBase, so the PDF keeps it)');
  sheet.setPrepared('Heroism', false); sheet.setPrepared('Shield of Faith', true);
  window.roller.openPrepared();
  ok(P().swaps[0].n === 1 && !pick().querySelector('.fxnote.red'), 'one swap (Heroism for Shield of Faith): fine');
  sheet.setPrepared('Command', false);
  ok(P().swaps[0].n === 1 && !pick().querySelector('.fxnote.red'), 'Command unmarked: still one swap');
  sheet.setPrepared('Aid', true);
  const red = pick().querySelector('.fxnote.red');
  ok(P().swaps[0].n === 2 && red && /2 spells swapped since your last Long Rest\./.test(red.textContent) && /Paladin 5 may swap only one after a Long Rest/.test(red.textContent),
    'a second swap: a red note in the section: ' + red?.textContent);
  ok(btnIn(red, 'Count from now'), 'the note has "Count from now"');
  ok(line('Aid').on && P().count === 4, 'nothing blocked: Aid is marked');
  btnIn(pick(), 'Done').click();
  ok(pick().querySelector('.prepbar .pb-warn')?.textContent === '2 swaps, 1 allowed', 'the bar says it in red too');
  sheet.undo();
  ok(P().swaps[0].n === 1 && !pick().querySelector('.prepbar .pb-warn'), 'Undo: one swap again, no note');

  lastBlob = null;
  document.getElementById('download').click();
  for (let i = 0; i < 400 && !lastBlob; i++) await wait(50);
  ok(await open(new Uint8Array(await lastBlob.arrayBuffer()), 'paladin2.pdf'), 'downloaded and opened again');
  ok(P().lines.filter(l => l.on).map(l => l.name).sort().join() === 'Bless,Cure Wounds,Shield of Faith', 'the marks came back from the sheet: ' + P().lines.filter(l => l.on).map(l => l.name).join());
  ok(P().swaps[0].since === 'Long Rest' && P().swaps[0].n === 1, 'the count came back with the PDF: one swap since the Long Rest');
  sheet.setPrepared('Bless', false); sheet.setPrepared('Zone of Truth', true);
  window.roller.openPrepared();
  const red2 = pick().querySelector('.fxnote.red');
  ok(P().swaps[0].n === 2 && /2 spells swapped since your last Long Rest\./.test(red2?.textContent || ''), 'another swap: 2 again, red: ' + red2?.textContent);
  btnIn(red2, 'Count from now').click();
  ok(P().swaps[0].since === 'now' && P().swaps[0].n === 0 && !pick().querySelector('.fxnote.red') && pick().querySelector('.prepcard'),
    '"Count from now" (rested outside the app, or the DM allows it): counted from here, the note goes, the section stays open');
  sheet.undo();
  ok(P().swaps[0].since === 'Long Rest' && P().swaps[0].n === 2 && pick().querySelector('.fxnote.red'), 'Undo: counted from the Long Rest again, red');
  sheet.redo();
  ok(P().swaps[0].since === 'now' && P().swaps[0].n === 0, 'Redo: from now');
  btnIn(pick(), 'Done').click();

  // a Sorcerer: one swap per level, counted from opening the sheet (and that count is saved too)
  sheet.set('ClassLevel', 'Sorcerer 5');
  ok(P().swaps.length === 1 && P().swaps[0].type === 'level' && P().swaps[0].since === null, 'the class typed as Sorcerer 5: not counted until the sheet is opened again');
  lastBlob = null;
  document.getElementById('download').click();
  for (let i = 0; i < 400 && !lastBlob; i++) await wait(50);
  ok(await open(new Uint8Array(await lastBlob.arrayBuffer()), 'sorcerer.pdf'), 'downloaded and opened again');
  ok(P().swaps[0].since === 'opened' && P().swaps[0].n === 0 && !P().swaps[0].earlier && sheetState.prepBase?.sorcerer, 'a Sorcerer 5 counts from opening the sheet: ' + JSON.stringify([P().swaps, sheetState.prepBase]));
  ok(!document.getElementById('download').classList.contains('unsaved'), 'starting the count is no unsaved change');
  sheet.setPrepared('Cure Wounds', false); sheet.setPrepared('Command', true); sheet.setPrepared('Shield of Faith', false); sheet.setPrepared('Heroism', true);
  window.roller.openPrepared();
  ok(/2 spells swapped since you opened the sheet\. Sorcerer 5 may swap only one each time it gains a level/.test(pick().querySelector('.fxnote.red')?.textContent || ''),
    'two swaps: ' + pick().querySelector('.fxnote.red')?.textContent);
  btnIn(pick(), 'Done').click();
  sheetState.prepBase.sorcerer.at = '2026-01-02'; // as if opened on another day
  lastBlob = null;
  document.getElementById('download').click();
  for (let i = 0; i < 400 && !lastBlob; i++) await wait(50);
  ok(await open(new Uint8Array(await lastBlob.arrayBuffer()), 'sorcerer2.pdf'), 'saved and opened again');
  window.roller.openPrepared();
  ok(P().swaps[0].since === 'opened' && P().swaps[0].n === 2 && P().swaps[0].earlier && /since you opened the sheet \([^)]*2[^)]*\)\./.test(pick().querySelector('.fxnote.red')?.textContent || ''),
    'the count from that day is kept, with its date: ' + pick().querySelector('.fxnote.red')?.textContent);
  btnIn(pick(), 'Done').click();

  // ---- a Sorcerer 5 / Bard 1: each class counts its own (a level up of one doesn't restart the other's)
  ok(await open(classicBytes(), 'multi.pdf'), 'a blank classic sheet');
  sheet.setMany([['ClassLevel', 'Sorcerer 5 / Bard 1'], ['Spells 1015', 'Magic Missile'], ['Spells 1023', 'Burning Hands'], ['Spells 1024', 'Chromatic Orb'],
    ['Spells 1025', 'Thunderwave'], ['Spells 1026', 'Healing Word'], ['Spells 1027', 'Dissonant Whispers'], ['Spells 1028', 'Faerie Fire']]);
  for (const n of ['Magic Missile', 'Burning Hands', 'Healing Word', 'Dissonant Whispers']) sheet.setPrepared(n, true);
  sheet.transaction('test', () => sheet.prepBaseline('now'));
  ok(P().swaps.map(w => w.key + ':' + w.since).join() === 'sorcerer:now,bard:now', 'both count: ' + JSON.stringify(P().swaps));
  sheet.setPrepared('Magic Missile', false); sheet.setPrepared('Chromatic Orb', true);
  ok(P().swaps.map(w => w.n).join() === '1,0', 'a Sorcerer spell swapped: the Sorcerer\'s one');
  window.levelUp.start({ key: 'bard' }); await wait(20);
  step('Review');
  W().querySelector('.lu-apply').click(); await wait(20);
  btnIn(W().querySelector('.lu-foot'), 'Close')?.click();
  ok(/Bard 2/.test(val('ClassLevel')) && P().swaps[0].n === 1 && P().swaps[0].since === 'now' && P().swaps[1].since === 'level up' && P().swaps[1].n === 0,
    'Bard 2: the Bard counts from its level up, the Sorcerer keeps its swap: ' + JSON.stringify(P().swaps));
  sheet.setPrepared('Healing Word', false); sheet.setPrepared('Faerie Fire', true);
  ok(P().swaps.map(w => w.n).join() === '1,1', 'a Bard spell swapped: the Bard\'s one, no note');
  sheet.setPrepared('Burning Hands', false); sheet.setPrepared('Thunderwave', true);
  window.roller.openPrepared();
  const reds = [...pick().querySelectorAll('.fxnote.red')].map(p => p.textContent);
  ok(P().swaps.map(w => w.n).join() === '2,1' && reds.length === 1 && /^2 Sorcerer spells swapped since you started counting again\. Sorcerer 5 may swap only one each time it gains a level/.test(reds[0]),
    'Thunderwave (Bard and Sorcerer list) goes where it makes a swap: the Sorcerer\'s second, red: ' + reds.join(' | '));
  sheet.undo(); sheet.undo(); sheet.undo(); sheet.undo();
  ok(P().swaps.map(w => w.n).join() === '1,0' && P().swaps[1].since === 'level up', 'four Undos: back to the level up');
  sheet.undo();
  ok(/Bard 1/.test(val('ClassLevel')) && P().swaps[1].since === 'now', 'Undo the level up: the Bard\'s count is back too');
  btnIn(pick(), 'Done').click();

  // ---- a sheet with no box for the mark: " (prepared)" after the spell's name
  const doc = await PDFLib.PDFDocument.create(), page = doc.addPage([612, 792]), form3 = doc.getForm();
  const add = (name, x, y, w, v = '') => { const f = form3.createTextField(name); if (v) f.setText(v); f.addToPage(page, { x, y, width: w, height: 16 }); };
  add('ClassLevel', 20, 750, 140, 'Cleric 3');
  add('Spells A', 20, 600, 160, 'Bless'); add('Spells B', 20, 580, 160, 'Cure Wounds'); add('Spells C', 20, 560, 160, 'Sacred Flame');
  ok(await open(await doc.save(), 'plain.pdf'), 'a sheet without Prepared boxes');
  ok(P().lines.length === 2 && P().lines.every(l => l.where === 'text'), 'its marks go in the line itself');
  sheet.setPrepared('Bless', true);
  ok(val('Spells A') === 'Bless (prepared)' && line('Bless').on && character.spells.find(x => x.spell.name === 'Cure Wounds').unprepared, 'Bless: "Bless (prepared)", Cure Wounds not prepared');
  window.roller.openPrepared();
  ok(/as "\(prepared\)" after the spell's name/.test(pick().textContent), 'the section says so');
  btnIn(pick(), 'Done').click();
  sheet.writeSpell(line('Bless').line, sheet.spellNamed('Bane'));
  ok(val('Spells A') === 'Bane (prepared)' && line('Bane').on, 'a spell written over it (a swap) keeps the mark: ' + val('Spells A'));
  sheet.setPrepared('Bane', false);
  ok(val('Spells A') === 'Bane' && !P().marks, 'unmarked: the name alone');
  ok(!document.querySelector('.ask'), 'nothing left open');
} catch (err) { log('ERROR', err.stack); }
document.title = 'DONE';
})();
