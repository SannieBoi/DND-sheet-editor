# D&D Character Sheet Editor

## Short tutorial information

To begin, just run the `index.html` file.

Load a character sheet (.pdf) to view it and make changes. Note that you will need to save your changes using the **"Download with changes"** button at the top

If the tool cannot read your stats, try spelling it differently.

Attack rolls, spells, checks, saves, initiative, and dice rolls can be used from the **Roll** tab on the right.

Effects and concentrations can be added from the **effects** tab at the bottom left.

## Short Killing Marble information

The Killing Marble tab is a mechanic for my own campaign, so not much detail will be given on how to use it.

---

# Full guide

**Contents:**
1. [Getting started](#1-getting-started)
2. [Editing the sheet](#2-editing-the-sheet)
3. [Creating a new sheet](#3-creating-a-new-sheet)
4. [Level up](#4-level-up)
5. [Rolling](#5-rolling)
6. [Rests, spell slots and class features](#6-rests-spell-slots-and-class-features)
7. [Effects, spells on you and your turn](#7-effects-spells-on-you-and-your-turn)
8. [Killing Marble](#8-killing-marble)
9. [Tips](#9-tips)
10. [Not included yet](#10-not-included-yet)
11. [Credits and licences](#credits-and-licences)

## 1. Getting started

- Open `index.html` in your browser (double-click it). No install and no internet needed; everything runs on your computer.
- Click **Upload PDF** or drop a PDF onto the page.
- The sheet must be a fillable PDF (one with boxes you can type in). Two kinds work:
  - The official D&D 2024 character sheet from Wizards of the Coast. The tool recognises it and the status line at the top says so.
  - Other fillable sheets whose boxes have sensible names (e.g. "STR", "ClassLevel", "Wpn Name").
- No sheet yet? Press **…or create a new sheet** under the drop area (see [Creating a new sheet](#3-creating-a-new-sheet)).
- Nothing is saved until you press **Download with changes**. That gives you a new copy of the PDF with your edits. Open that copy next time to carry on where you left off.
- While you have changes that aren't in a downloaded PDF yet, the Download button shows a gold dot, and closing the tab asks first.

## 2. Editing the sheet

- Click any box on the sheet and type.
- **Suggestions:** typing in a weapon, spell, class, species or background box shows a list. Picking a weapon fills in its attack bonus and damage. On the official sheet, picking a spell also fills in its level, casting time, range and the Concentration / Ritual / Material boxes. Near the bottom of the window the list opens above the box.
- **Boxes follow each other.** Change a score and its modifier, skills, saves, initiative, passive Perception, spell attack and save DC, AC, max HP and attack lines move with it. Change your level and the proficiency bonus (and everything you're proficient in) follows. Boxes move by the change, so expertise, magic items and other extras you added are kept.
- **Proficiency:** tick the box in front of a skill or save and it gains your proficiency bonus.
- **Numbers on the sheet win.** If a box already holds a number (for example a +1 weapon), the roller uses it.
- **+ Add text**, then click anywhere on the sheet to write a note there.
- **Undo / Redo:** <kbd>Ctrl</kbd>+<kbd>Z</kbd> and <kbd>Ctrl</kbd>+<kbd>Y</kbd> (or <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Z</kbd>), or the two arrow buttons in the header. One undo takes back one thing you did, together with every box that followed it: change STR and its modifier, skills and attack lines all go back with it. A level up, a rest, a spell slot, an effect you added or a marble score count as one step each.
- **Zoom** with the slider on the right, or <kbd>Ctrl</kbd> + mouse wheel. Click the % button to go back to 100%.
- **Classes:** the 12 from the 2024 rules, the Artificer (Forge of the Artificer) and the Blood Hunter (Critical Role, by Matthew Mercer). Your subclass goes after the class, "Fighter 3 (Battle Master)", or in a Subclass box; a short name is enough ("Zealot", "Life", "Gloom Stalker"). Level up writes it there for you.
- **Things your character can't have yet:** a feat above your level (e.g. Great Weapon Master, a level 4 feat, on a level 1 sheet), a Fighting Style feat without the Fighting Style feature, a class feature from a higher level or from a class you don't have (Indomitable on a Fighter 1, Sneak Attack on a Wizard), a line written as "(Fighter 9)" on a Fighter 1, or a species trait from a later level. These do nothing until you say otherwise. When one shows up (when you open the sheet, or when you leave the box you typed it in), a question asks whether your DM allowed it:
  - **Keep it:** "[DM allowed]" is written right after its name on the sheet, so your DM can see it (in the downloaded PDF too). It then works as normal, and every roll that uses it says so in the log.
  - **Ignore it:** it stays on the sheet as you wrote it but does nothing, and you aren't asked about it again.

  Reach the level and it counts by itself. Undo takes your answer back.

## 3. Creating a new sheet

Press **…or create a new sheet** under the drop area. A window you can drag walks you through a new character, step by step. Go back to any step with the tabs at the top; nothing is made until you press **Create sheet** at the end. The round **▾** button on the right of a class, background or species card drops down what it is about (and its level 1 features, its feat or its traits) without choosing it. The same ▾ is on everything else whose text doesn't fit on one line, here and in Level up: equipment packages (what is in the packs), feats, subclasses, invocations, maneuvers and other options, spells (casting time, range, components, duration and what they do) and the class cards.

1. **Sheet:** the classic sheet (2014, the 3-page one) or the official 2024 sheet. Both are the free fillable sheets from Wizards of the Coast.
2. **Class**, and the level to start at.
3. **Background:** all 16 from the 2024 rules (the four from the free rules and the twelve from the Player's Handbook). Pick the tool when it lets you choose one (Artisan's Tools, Gaming Set, Musical Instrument). For any other background (another book's, or one your DM made) pick **Custom background** and set it up by the 2024 Dungeon Master's Guide's rules: its name, three ability scores it raises, one Origin feat (from the list, or type one), two skills, one tool, and equipment worth 50 GP (the gold left over counts; Martial weapons and armor get a warning, as they come from your class). Option B is 50 GP in gold. Level 1 then picks that Origin feat for you. (D&D Beyond's own builder still makes custom backgrounds the 2014 way, without ability scores or a feat.)
4. **Species:** the free-rules ones and the Aasimar come first; the search above them finds all 172 by name or book (72 come with their rules, e.g. Tabaxi, Tortle, Changeling, the Genasi; third-party ones are names only). Pick a lineage (Elf, Tiefling, Dragonborn, Gnome, Goliath ...), the ability its spells use, and your size where you may choose. Natural armor counts in the Armor Class (a Tortle's shell, a Lizardfolk's scales, the Warforged's +1).
5. **Ability scores:** Standard array, Point buy (27 points), Roll 4d6 (drop the lowest; roll again as often as you like) or type them. The numbers start where your class wants them; pick another value and the two swap. Then your background's increase: +2 and +1, or +1 to all three.
6. **Equipment:** your class's and your background's packages (A, B ...) or their gold. It shows your Armor Class, gold and which weapons get attack lines. Starting above level 1 you can add the extra money from the rules (your DM's call).
7. **Details:** name, alignment, XP, two languages besides Common, appearance and personality (all optional). The Height box shows your species' usual height for its size, the Age box its lifespan. Below them: weight buttons (lighter, average, heavier) worked out for the height you type (feet and inches or cm), and the lifespan.
8. **Review**, then **Create sheet:** the blank sheet opens, filled in (scores, modifiers, saves, skills, AC, speed, equipment, gold, attack lines, languages ...). Then the Level 1 window opens for your class's skills, its level 1 features, your Origin feat's choices, species traits, spells and Hit Points. Apply it, and if you start higher, a **Level 2 of 5 →** button takes you to the next Level up, until your starting level.

Download the PDF afterwards to keep it. Press <kbd>F5</kbd> to start over with an empty page.

## 4. Level up

The gold **Level up** button in the header asks if you're sure, then opens a window you can drag around by its title bar, so you can still see the sheet. Like the other windows it opens at the top of the screen, so its buttons are always in view.

> A sheet without a class yet: it offers to start a level 1 character instead, with all of the class's proficiencies.

1. **Class:** level up a class you have, or pick a new one (multiclassing; it says what the class is about). If you don't meet the 13+ requirement it warns you but still lets you (your DM may allow it).
2. **Hit Points:** the fixed value for your Hit Die is picked; press Roll to roll instead (as often as you like). Your Constitution modifier is added, and Dwarven Toughness / Draconic Resilience too. You also gain a Hit Die.
3. **Features:** every new feature with a short description, and any choices it needs: subclass, Ability Score Improvement or a feat, Fighting Style, skills, Expertise, Weapon Mastery, Eldritch Invocations, Metamagic, and so on.
   - **Subclasses:** every one from the Player's Handbook (2024), Heroes of Faerûn, Ravenloft: The Horrors Within, Arcana Unleashed and D&D Beyond Drops, plus the Artificer's and the Blood Hunter's orders, and the subclasses of the older (2014) books that the 2024 books haven't replaced (Xanathar's, Tasha's, the Sword Coast Adventurer's Guide, Wildemount, Fizban's, Dragonlance, Bigby's, the 2014 Player's Handbook and Dungeon Master's Guide: Hexblade, Echo Knight, Twilight Domain and many more), as cards to search or filter by book. The older ones follow the 2024 rules for them: features they gave below level 3 come at level 3, and a Cleric domain's level 8 Divine Strike or Potent Spellcasting is the class's Blessed Strikes instead (the ▾ on the card says so). Pick one and its features, choices (Battle Master maneuvers, Arcane Shots, blood curses, mutagens, magic item plans ...), always-prepared spells and limited uses are filled in for you, now and at later levels. Picks you already have on the sheet are greyed out. "Another subclass" is for anything else: type its name and add its features yourself.
   - **Feats** come from the free rules, the Player's Handbook (2024), Forge of the Artificer (Dragonmarks), Heroes of Faerûn and Lorwyn. Search them or filter by book. Feats you can't take yet are greyed out with the reason (level, ability score, armor training, Spellcasting). A feat's own choices appear under it: ability score, tools, spells (Fey Touched, Shadow Touched, Ritual Caster), skills or Expertise, damage type, weapon mastery. Tough and Boon of Fortitude raise your Max HP, Speedy your Speed, Resilient adds the saving throw, armor feats tick your armor training.
4. **Spells** (spellcasters only): new cantrips and prepared spells (Wizards: spellbook spells too), an optional swap of one cantrip and one spell, always-prepared spells, and the new spell slots. Subclasses that cast work the same: Eldritch Knight and Arcane Trickster (Wizard spells), Warrior of the Mystic Arts (Sorcerer spells) and the Blood Hunter's Order of the Profane Soul (Warlock spells, Pact Magic slots).
5. **Review:** every change with a tick box. Untick anything you don't want. Nothing touches the sheet until you press **Apply to sheet**; Cancel throws it all away. After applying, the window stays open as a list of what changed until you close it. Choices you skipped are listed under "Still to choose".

New features, feats and species traits go into their boxes with an empty line between them, so each one is easy to find. Search boxes (feats, subclasses, spells) low in the window move up as you start typing, so what they find shows right under them.

## 5. Rolling

Click **Roll** on the right edge to open or close the panel. Pick a tab, pick what to roll, then Roll, Advantage or Disadvantage. There's no limit: roll as often as you like.

| Tab | What it rolls |
|---|---|
| **Attack** | Your weapon lines and attack spells. Rolls the attack, then damage (crits double the dice). Includes things like Rage, Sneak Attack, Great Weapon Fighting, smites and Hunter's Mark. |
| **Spell** | Your spells as cards with their text, and your spell slots as a row of dots above the list. Cast at any slot level (upcasting adds dice); healing spells add your bonuses (e.g. Life Domain's Disciple of Life). |
| **Check** | Any ability or skill check. |
| **Save** | Any saving throw. |
| **Initiative** | Initiative. |
| **Dice** | Any dice you like, e.g. `2d6+3` or `4d6kh3` (roll 4d6, keep the highest 3). |
| **Rest** | See [Rests, spell slots and class features](#6-rests-spell-slots-and-class-features). |

**Weapon Mastery** (classes that have it, or the Weapon Master feat): a "Mastery" switch on the attack card. If your sheet lists your mastered weapons on a line with "Mastery" in it (level up writes one), weapons not on that list start switched off. The log then says what the mastery does: Graze (the damage on a miss), Topple (the save DC), Sap, Slow, Push, Nick. Vex has an "It hit" button: your next attack roll gets Advantage. Cleave has a button that rolls the attack against a second creature (its damage leaves out your ability modifier).

**Spell slots:** casting doesn't use a slot by itself: the log line has a "Use a level 3 slot" button (and an Undo). If you have no slot of that level left, it asks first: Cancel or "Cast anyway" (for a Ritual, or a free cast from a feat or species). Smites use a slot each time you roll their extra damage; Hex, Hunter's Mark and Divine Favor when you press Cast.

**Prepared spells** (handy for a Wizard's spellbook, or a Cleric listing more spells than they prepare): the **Prepared** bar above your spell list opens a list of the spells on your sheet's spell lines. Click the ones you have prepared; it counts them against your class's number ("6 of 7"; more is a warning, not a block). The marks go on the sheet, so the PDF shows them outside the app too: the classic sheet's Prepared circles, "Prepared" in the Notes box of a row on the official 2024 sheet, or "(prepared)" after the spell's name on a sheet with no place for it. Spells you always have prepared (domain spells, Magic Initiate, Paladin's Smite ...) are shown but not counted; once you mark a spell, they get their mark too ("Always prepared"). While anything is marked, the others move into a "Not prepared" fold, and casting one asks first: Cancel, "Prepare it, then cast" or "Cast anyway". Nothing marked means every spell counts as prepared. Level up marks new prepared spells for you (not ones that only go into a Wizard's spellbook). After a Long Rest, classes that change prepared spells then are asked whether to do it now. A Paladin or Ranger may swap one after a Long Rest, a Bard, Sorcerer or Warlock one per level: swap more and the section says so in red (it doesn't stop you). Each class counts its own, and the count is saved in the PDF; if you rested or levelled up outside the app (or your DM allows more), "Count from now" in the note starts it again. On the official 2024 sheet, a cantrip's row says "Cantrip" in its Notes box.

**Feats** on your sheet join in by themselves: Great Weapon Master (+Proficiency Bonus with Heavy weapons), Dueling (+2), Thrown Weapon Fighting, Charger (+1d8 when you charge), Unarmed Fighting and Tavern Brawler (bigger Unarmed Strike die), Piercer (one more die on a crit), Elemental Adept (1s count as 2 for your type), War Caster (Advantage on concentration saves). Each shows as a switch on the attack card, so you can turn it off. Sharpshooter, Crossbow Expert, Slasher, Crusher, Polearm Master and Shield Master show a short reminder on the card. A feat your character can't have yet only joins in once you keep it as "[DM allowed]" (see [Editing the sheet](#2-editing-the-sheet)), and the log then marks every roll that uses it.

**Species extras** too: natural weapons make your Unarmed Strike bigger (a Tabaxi's claws, a Minotaur's horns: 1d6 of their damage type), and switches for the Bugbear's Surprise Attack, the Giff's Astral Spark, Fury of the Small, a Goliath's Fire's Burn or Frost's Chill and the Aasimar's Celestial Revelation; Savage Attacks adds a die to melee crits, and a Harengon adds its Proficiency Bonus to Initiative.

**Subclass and class extras** are switches on the attack card too: the Blood Hunter's Crimson Rites (the rites named on your sheet, each adding a hemocraft die of its damage type; Blood Curse of the Marked adds one more), Divine Fury, Psionic Strike, Dreadful Strike(s), Polar Strikes, Pull of Death, Arcane Jolt, the Battle Master's Superiority Die, the Lycan's hybrid form and more.

**The log:** every roll goes into the log below with Again / Advantage / Disadvantage buttons. "Clear" empties the log. Times in the log are in 24-hour format. "Again" is a reroll: it never uses another spell slot.

**Making room for the log:** drag the line between the roll buttons and "Rolls" up or down (double-click it to go back to the normal size). The small button next to "Clear" puts the rolls in their own column to the left of the buttons; the panel gets wider and the sheet moves over. There, drag the panel's left edge to make the column wider or narrower. Press the button again to put the rolls back underneath. Both are remembered in your browser (on a narrow screen the rolls always stay underneath).

**Where do the numbers come from?** Press the round **?** at the top right of a roll in the log (also on "What do I need to roll?" entries). The entry opens up and lists every part of the roll: the d20 (and who gave the Advantage or Disadvantage), your ability modifier and its score, the Proficiency Bonus, a +1 weapon, Rage Damage, Sneak Attack, Bless, the effects in the tray, a spell's dice and how a higher slot or your level adds to them, a save DC (8 + modifier + Proficiency Bonus). When the number comes from your sheet, it says whether it matches the rules; if it doesn't, it says what the rules would give. Press **?** again to close it.

**What do I need to roll?** (the switch at the top of the panel, for your own dice): the buttons stay the same but roll nothing. The log shows which dice to roll and what to add instead: "d20 + 7", "2× d20, keep the higher", the damage on a hit and on a Critical Hit, a spell's save DC, Great Weapon Fighting and the like. Everything else still happens (the attack counts on the turn bar, the "Use a level 3 slot" button, concentration). A concentration save, or a CON save in Killing Marble, has a box for your total so the DC can still be checked. Healing from the Rest tab's buttons (Second Wind ...) asks what you rolled before "Heal yourself". The switch is remembered in your browser.

## 6. Rests, spell slots and class features

The **Rest** tab in the roller shows, as dots: your spell slots, class features with limited uses (Rage, Second Wind, Action Surge, Channel Divinity, Wild Shape, Bardic Inspiration, Focus Points, Sorcery Points, Lay On Hands, Luck Points from the Lucky feat ...), subclass uses (Superiority Dice, Psionic Energy Dice, Bladesong, Warding Flare, Healing Light, Blood Maledict, Hybrid Transformation ...), species traits with limited uses (Breath Weapon, Adrenaline Rush, Fey Step, Fury of the Small, Shifting ...) and your Hit Point Dice. Click a full dot to use one, an empty dot to get it back. Big pools (Lay On Hands) have a number box with − and +.

- **Using a feature:** under a feature, buttons spend its uses on what it does, with the cost in a small badge. Monk: Flurry of Blows, Patient Defense, Step of the Wind, Stunning Strike, Deflect Attacks, Redirect. Fighter: Second Wind, Tactical Mind, Action Surge, Indomitable. Barbarian: Rage. Paladin: Lay On Hands, Divine Sense. Cleric: Divine Spark, Turn Undead. Sorcerer: Metamagic, Font of Magic (slots to points and back), Innate Sorcery. Also Wild Shape, Bardic Inspiration, Hunter's Mark (Favored Enemy), Magical Cunning, Battle Master maneuvers and many subclass options. A click:
  - asks what it needs first (Divine Spark: heal or harm; Action Surge: which action; how many Lay On Hands points; which slot),
  - spends the uses,
  - writes it in the roll log with its dice, save DC and an **Undo**.
  - It also does what the feature does:
    - Flurry of Blows, Action Surge and the War Priest attack add attacks to the **turn bar**; Step of the Wind and Adrenaline Rush add a Dash; Rabbit Hop, and Rage (Instinctive Pounce, Barbarian 7) or Second Wind (Tactical Shift, Fighter 5), add movement.
    - Rage, Patient Defense (Dodging), Innate Sorcery, Sacred Weapon, Bladesong and others show in the Effects tray while they last. While Raging, the attack cards switch Rage on.
    - Hunter's Mark and Shadow Arts' Darkness start concentration (asking first if you already concentrate on something).
  - Healing and Temporary HP get a button in the log ("Heal yourself: HP 50 → 64"), so your HP only change if you click it.
  - Not enough uses left? It asks, and "Use anyway" leaves the count as it is.
  - After an attack, the log offers to spend what the attack used: a Monk's **Stunning Strike** (with its DC), or a switched-on Superiority Die, Psionic Strike or Dreadful Strike.
- **Slots:** the total for each level is the number in your sheet's slots box (else your class table). Used slots go where your sheet keeps them: the "Slots Expended" box (the classic sheet; type in it and the tool follows), the "expended" checkboxes on the official 2024 sheet, or, on a sheet with neither, inside the PDF.
- **Feature uses on the sheet:** what is left of each feature is written as a line, for example "Focus Points: 3 of 5 left (Short Rest)" or "Rage: 2 of 3 left (1 back per Short Rest)". On the official 2024 sheet the lines go in the **second Class Features column**; on the classic sheet, in the **Attacks & Spellcasting** box under the attack lines. They start at the top of the box, and anything else you wrote there stays below them. Spending, rests and level ups keep the lines up to date. If you type another number ("Focus Points: 2"), the tool follows when you leave the box. Uses you have already spent stay spent when the maximum grows. A sheet with neither box keeps the uses inside the PDF.
- **Hit Point Dice:** the same idea. On the classic sheet the big Hit Dice box (under "Total") holds the dice you have left, e.g. "3d8"; on the official 2024 sheet the "spent" box holds how many you spent. Type in them and the tool follows; a rest writes them for you.
- **Short Rest (1 hour) or Long Rest (8 hours):** from the Rest tab or the **Rest** button in the header. A window you can drag opens; nothing changes until you press Apply.
  - **Short Rest:** roll Hit Point Dice to heal (each heals the die + your CON modifier, at least 1; roll as many as you want, × takes a roll back). Features that come back on a Short Rest return (Action Surge, Focus Points, one Rage, one Channel Divinity ...), Pact Magic slots too (Warlock, Profane Soul). Arcane Recovery and Sorcerous Restoration are offered unticked: tick them to use them.
  - **Long Rest:** full HP, Temporary HP gone, all Hit Point Dice and spell slots back, every feature back, Exhaustion goes down by 1, Death Saving Throws are cleared, and it offers to end concentration (ticked if the spell would have run out during 8 hours).
  - Every change is listed with a tick box: untick what you don't want. After Apply the window stays open as a list of what changed until you close it. One Undo (<kbd>Ctrl</kbd>+<kbd>Z</kbd>) takes the whole rest back.

## 7. Your turn, effects and spells on you

The **turn bar** (docked at the bottom of the sheet) shows what is left of your turn:

- **Move:** the feet you have left of your Speed (with every effect applied: Haste doubles it, Grappled makes it 0 ...); the box fills with gold as a gauge. **−5** / **+5**, or type the number. **+** adds a Dash (your Speed once more) and **−** takes one back (greyed out with no Dash to take back); between them, **Dash ×0, ×1 …** counts this turn's Dashes, including a feature's (Cunning Action, Step of the Wind ...), which its own button takes back.
- **Attacks:** one gold diamond per attack you can make with the Attack action (Extra Attack, a Fighter's Two Extra Attacks, Thirsting Blade on the sheet, +1 for Haste, only 1 while Slowed). Each weapon attack you roll in the roller uses one ("Again" and "Damage only" don't). Click a diamond to use it or give it back; **+1** adds an attack, **−1** takes it back. Nothing stops you rolling past 0.
- **Feature buttons** (gold pills, only the ones your character has; click again to take it back):
  - Movement: **Feline Agility** (Tabaxi: your Speed doubled this turn; dimmed until a turn in which you don't move), **Cunning Action** (Rogue: a Bonus Action Dash), **Steady Aim** (Rogue: Speed 0, Advantage on your next attack roll), **Ambusher's Leap** (Gloom Stalker: +10 ft), **Step of the Wind**, **Adrenaline Rush** (Orc), **Rabbit Hop** (Harengon), **Large Form** (Goliath), Expeditious Retreat while you have it, and **Difficult terrain** (each 5 ft costs 10). While you are Prone, moving costs double (crawling) and **Stand up** spends half your Speed. Charger adds 10 ft to each Dash; with Speedy, Difficult Terrain costs nothing extra after a Dash.
  - Attacks: **Action Surge**, **Flurry of Blows**, **Martial Arts** (Monk's Bonus Action strike), **Light weapon** (two Light weapons on the sheet: the extra attack), **War Priest**, **Pole Strike**, **Hew**, **Horde Breaker**, a Soulknife's second blade, a Minotaur's Goring Rush, a Centaur's Charge.
  - Buttons with a number spend uses like the Rest tab's buttons (the number is how many you have left); pressed again they are taken back with the roll log's Undo.
- **New turn** fills everything up again, and ends what lasts only until your next turn (Dodging, Fighting Spirit, Steady Aim). ▾ next to "Turn" hides the feature buttons. These counters aren't saved in the PDF.

The **Effects** tray (bottom left, above the turn bar) lists everything that changes your rolls, Speed or AC. The roller applies them for you.

- **+ Add**, tab **Effect or condition:** a condition (Poisoned, Prone, Exhaustion 2 ...), a class feature that lasts (Raging, Dodging, Bladesong ...: the Rest tab's buttons add these for you), your own buff or debuff (advantage, disadvantage, a bonus, a penalty, a speed change, or just a reminder), or a spell you're concentrating on. × removes an effect.
- **+ Add**, tab **Spell on you:** a spell someone cast on you (Haste from the cleric, Longstrider, Bless, Bane, Slow, Hold Person ...), with who cast it and what they chose (Guidance's skill, Hex's ability, Enlarge or Reduce). About fifty spells work automatically: Speed, AC, attacks per turn, Advantage, Disadvantage, dice added to or taken off your rolls (Bless +1d4, Bane −1d4, Enlarge +1d4 weapon damage). Any other spell, or a name that isn't in the rules, is listed as a reminder. The same spell twice doesn't add up: the new one replaces the old one. Click a spell to read all of its text.
  - Cast it on yourself? Tick "I cast it on myself and concentrate on it", or press **It's on me too** in the roll log after casting it. It goes away when your concentration on it ends.
  - While Bless or Guidance is on you, the roller's own Bless / Guidance switches are hidden (the die is already added).
- **Concentration** shows first, with a gold ring. Casting a concentration spell from a spell card starts it (the log line has an Undo).
- The tool never blocks you and never ends concentration on its own; it asks first. You're asked when you:
  - cast another concentration spell (switch, or keep the old one),
  - add Incapacitated, Paralyzed, Petrified, Stunned or Unconscious,
  - turn Rage on,
  - lower your Current or Temp HP on the sheet: it offers the Constitution save (DC 10 or half the damage). You can correct the damage first. If the save fails, it asks whether to end concentration.
  - drop to 0 HP,
  - add a spell on you that makes you Incapacitated (Hold Person, Sleep, Hideous Laughter ...).
- Effects, spells on you and concentration are saved inside the downloaded PDF.

## 8. Killing Marble

Switch the header from **Default** to **Killing Marble** to add the Becoming Marble page after the sheet. Set each body part's marble score there; its penalties show in the Effects tray and the roller applies them. After a CON save, parts that are spreading show whether they resisted, and a failed one offers "Apply?". "Clear all marble" (click twice) resets the scores. The page is part of every download while the switch is on.

**An hour passes:** every part that has marble gains 1 (parts at 0, full or lost stay). It shows the changes first, with what each part reaches, then Apply, or "Apply and roll CON save" when a part spreads into a part without marble. A rest doesn't change the marble: use "An hour passes" for each hour.

## 9. Tips

- If a stat isn't picked up, check the box's spelling (e.g. "Longsword +1" works, "L.sword" doesn't).
- If something looks old after an update, reload the page (<kbd>F5</kbd>).
- The Google font loads from the internet when you're online; offline the page uses a fallback font and works the same.

## 10. Not included yet

- **Species:** all 172 on D&D Beyond (one per name) are recognised and suggested. 72 come with their rules (the free rules, the Aasimar, and 62 official ones looked up on wikidot). The 100 others are from third-party books (and Lorwyn's Kithkin), which wikidot doesn't have: they have their book and trait names only; add what they do yourself. Older species follow the 2024 rules: no ability score increases or languages of their own (your background and the language rules cover those).
- **Feats** from Forge of the Artificer, Heroes of Faerûn and Lorwyn come with their names, ability increases and the names of their parts only. Their summaries say "see the book".
- **Spells** that are only in the Player's Handbook or later books (e.g. Toll the Dead): no rules text or rolls. Level up still writes their names when a subclass gives them.
- **Companions** (Beast Master, Steel Defender, Eldritch Cannon ...) have their stats in the feature text, not their own rolls.
- Monsters, equipment other than weapons and armor, Warlock invocation effects in the roller (except Agonizing Blast), Bard instrument choices.

---

# Credits and licences

D&D Character Sheet Editor, including Killing Marble and its "Becoming Marble" rules, is by SannieBoi, MIT License (see [LICENSE](LICENSE)): use it, change it, share it, but keep the copyright notice and licence text in every copy.

This work includes material from the System Reference Document 5.2.1 ("SRD 5.2.1") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.

This work includes material from the System Reference Document 5.2 ("SRD 5.2") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.

[CREDITS.md](CREDITS.md) lists what was changed, the official character sheet in `tests/` (Fan Content Policy notice), the Killing Marble material, the Blood Hunter (by Matthew Mercer, Critical Role) and the libraries (PDF.js, pdf-lib); their licence texts are in [licenses/](licenses/).
