# Mage Spellcasting Calculator

A static, single-page helper for calculating spellcasting rolls in **Mage: The Awakening, 2nd Edition**.

Pulls characters straight from the [mage-character-sheets](https://github.com/epunk-ux/mage-character-sheets) app — both apps share the same `localStorage` on GitHub Pages — so Gnosis, Arcana, Path, and Mana are read directly. If you're running locally, hit **Import** and feed it the JSON exported from the character-sheets app.

## What it does

Walk top-to-bottom and the result panel updates live:

1. **Spell** — Practice (1–5), primary Arcanum, casting method (Improvised / Rote / Praxis), Active spells over limit
2. **Spell Factors** — Potency, Duration, Scale, Range, Casting Time. Toggle Primary (default Potency); Scale-as-primary costs +1 Reach. Switch any factor to Advanced for +1 Reach. Primary factor's first level (= caster's highest Arcanum) is free.
3. **Yantras** — Places, Sacrament, Tools, Sympathy, Actions, Persona, Dedicated Tool. Variable values handled (Persona +1 to +4, Soul Stone +2/+3, Mudra = skill). Bonus capped at +5; max yantras = ⌈Gnosis/2⌉+1.
4. **Other Modifiers** — Willpower (+3), Teamwork, Mana spent, Withstand, Sympathetic Range, Conditional Duration.
5. **Paradox** — Inured, Sleeper witness (with crowd quality), prior rolls, Dedicated Tool (-2), Mana vs. Paradox (-1 each). Paradox dice per extra Reach = ⌈Gnosis/2⌉.
6. **Result** — Spellcasting pool, Mana cost, Reach used / free, Paradox dice pool, Casting time, Yantras used / max.
7. **Roll** — built-in dice roller (10-again default; Praxis = exceptional at 3 successes; Rote = re-roll failures once; Sleeper crowd applies 9-again / 8-again / Rote action quality to the Paradox roll).

## Hosting

Plain static site — `index.html`, `styles.css`, `app.js`, `favicon.svg`. Deploy via GitHub Pages from the `main` branch.

## Caveats

- Rules summarized from the spellcasting guide quick reference; consult the core book for edge cases.
- Withstand is *displayed* but not auto-subtracted — apply it yourself when the spell is actually Withstood.
- Combined Spells field is informational; combined-spell pool math (Gnosis + lowest Arcanum, -2 per extra spell) is left to the caster.
