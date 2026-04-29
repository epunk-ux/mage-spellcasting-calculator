"use strict";

// ============================================================
//  Mage: The Awakening 2e — Spellcasting Calculator
//  Reads characters from the same localStorage key the
//  mage-character-sheets app writes to. On GitHub Pages both
//  apps share the epunk-ux.github.io origin so this works
//  automatically. For local file:// use, the Import button
//  accepts the JSON exported by the character-sheets app.
// ============================================================

const STORAGE_KEY = "mage-character-sheets-v1";
const THEME_KEY = "mage-theme";

const ARCANA = ["Death", "Fate", "Forces", "Life", "Matter", "Mind", "Prime", "Space", "Spirit", "Time"];

// Path -> Ruling Arcana / Inferior Arcanum
const PATHS = {
  acanthus: { ruling: ["fate", "time"],     inferior: "forces" },
  mastigos: { ruling: ["mind", "space"],    inferior: "matter" },
  moros:    { ruling: ["death", "matter"],  inferior: "spirit" },
  obrimos:  { ruling: ["forces", "prime"],  inferior: "death" },
  thyrsus:  { ruling: ["life", "spirit"],   inferior: "mind" },
};

const PRACTICE_NAMES = {
  1: "Compelling / Knowing / Unveiling",
  2: "Ruling / Shielding / Veiling",
  3: "Fraying / Perfecting / Weaving",
  4: "Patterning / Unraveling",
  5: "Making / Unmaking",
};

// Spell factor charts. Each level maps to {label, mod}.
// "mod" is the dice-pool penalty when that factor is at that level
// for a NON-primary factor. Primary factor offsets the chart so
// that levels up to the caster's highest Arcanum cost 0.
const FACTORS = {
  potency: {
    name: "Potency",
    canPrimary: true,
    modes: {
      standard: [
        { v: 1, label: "Potency 1", mod: 0 },
        { v: 2, label: "Potency 2", mod: -2 },
        { v: 3, label: "Potency 3", mod: -4 },
        { v: 4, label: "Potency 4", mod: -6 },
        { v: 5, label: "Potency 5", mod: -8 },
      ],
      advanced: [
        { v: 1, label: "Potency 1 (Advanced)", mod: 0 },
        { v: 2, label: "Potency 2 (Advanced)", mod: -2 },
        { v: 3, label: "Potency 3 (Advanced)", mod: -4 },
        { v: 4, label: "Potency 4 (Advanced)", mod: -6 },
        { v: 5, label: "Potency 5 (Advanced)", mod: -8 },
      ],
    },
    advancedNote: "+2 to Withstand Dispellation, +1 to Clash of Wills.",
  },
  duration: {
    name: "Duration",
    canPrimary: true,
    modes: {
      standard: [
        { v: 1, label: "1 Turn",   mod: 0 },
        { v: 2, label: "2 Turns",  mod: -2 },
        { v: 3, label: "3 Turns",  mod: -4 },
        { v: 4, label: "5 Turns",  mod: -6 },
        { v: 5, label: "10 Turns", mod: -8 },
      ],
      advanced: [
        { v: 1, label: "1 Scene / Hour", mod: 0 },
        { v: 2, label: "1 Day",          mod: -2 },
        { v: 3, label: "1 Week",         mod: -4 },
        { v: 4, label: "1 Month",        mod: -6 },
        { v: 5, label: "1 Year",         mod: -8 },
        { v: 6, label: "Indefinite (+1 Mana)", mod: -10, mana: 1 },
      ],
    },
  },
  scale: {
    name: "Scale",
    canPrimary: true, // costs +1 Reach to make primary
    primaryReachCost: 1,
    modes: {
      standardSubjects: [
        { v: 1, label: "1 Subject (Size 5)",   mod: 0 },
        { v: 2, label: "2 Subjects (Size 6)",  mod: -2 },
        { v: 3, label: "4 Subjects (Size 7)",  mod: -4 },
        { v: 4, label: "8 Subjects (Size 8)",  mod: -6 },
        { v: 5, label: "16 Subjects (Size 9)", mod: -8 },
      ],
      standardAOE: [
        { v: 1, label: "Arm's Reach", mod: 0 },
        { v: 2, label: "Small Room",  mod: -2 },
        { v: 3, label: "Large Room",  mod: -4 },
        { v: 4, label: "House Floor", mod: -6 },
        { v: 5, label: "Small House", mod: -8 },
      ],
      advancedSubjects: [
        { v: 1, label: "5 Subjects",   mod: 0 },
        { v: 2, label: "10 Subjects",  mod: -2 },
        { v: 3, label: "20 Subjects",  mod: -4 },
        { v: 4, label: "40 Subjects",  mod: -6 },
        { v: 5, label: "80 Subjects",  mod: -8 },
      ],
      advancedAOE: [
        { v: 1, label: "Large House",   mod: 0 },
        { v: 2, label: "Parking Lot",   mod: -2 },
        { v: 3, label: "Supermarket",   mod: -4 },
        { v: 4, label: "Shopping Mall", mod: -6 },
        { v: 5, label: "City Block",    mod: -8 },
      ],
    },
  },
  range: {
    name: "Range",
    canPrimary: false,
    modes: {
      standard: [
        { v: 1, label: "Touch / Self / Aimed", mod: 0 },
      ],
      advanced: [
        { v: 1, label: "Sensory (remote viewed)", mod: 0 },
      ],
    },
    advancedNote: "Subject must already be remote-viewed.",
  },
  castingTime: {
    name: "Casting Time",
    canPrimary: false,
    modes: {
      standard: [
        { v: 1, label: "Ritual (intervals)", mod: 0 },
      ],
      advanced: [
        { v: 1, label: "Instant", mod: 0 },
      ],
    },
    advancedNote: "Yantras may still expand casting time.",
  },
};

// Yantras (from the spellcasting guide)
const YANTRAS = [
  { group: "Places", id: "demesne",      name: "Demesne",       bonus: 2 },
  { group: "Places", id: "environment",  name: "Environment",   bonus: 1, desc: "Includes Sleepwalker / Proximus assist." },
  { group: "Places", id: "supernal_verge", name: "Supernal Verge", bonus: 2 },

  { group: "Sacrament", id: "sacrament", name: "Sacrament",
    variants: [
      { v: 0, label: "—", bonus: 0 },
      { v: 1, label: "Normal (+1)", bonus: 1 },
      { v: 2, label: "Effort to find (+2)", bonus: 2 },
      { v: 3, label: "Another realm (+3)", bonus: 3 },
    ] },

  { group: "Tools", id: "path_tool",  name: "Path Tool",  bonus: 1 },
  { group: "Tools", id: "order_tool", name: "Order Tool", bonus: 1 },
  { group: "Tools", id: "soul_stone", name: "Soul Stone",
    variants: [
      { v: 0, label: "—", bonus: 0 },
      { v: 2, label: "Own / equal (+2)", bonus: 2 },
      { v: 3, label: "Higher Gnosis (+3)", bonus: 3 },
    ] },
  { group: "Tools", id: "adamant_hand", name: "Adamant Hand", bonus: 1, desc: "Combat action becomes reflexive." },

  { group: "Sympathy", id: "sympathy", name: "Sympathy",
    variants: [
      { v: 0, label: "—", bonus: 0 },
      { v: 1, label: "Symbolic (+0)", bonus: 0 },
      { v: 2, label: "Representational (+1)", bonus: 1 },
      { v: 3, label: "Material (+2)", bonus: 2 },
    ] },
  { group: "Sympathy", id: "legacy",   name: "Legacy",   bonus: 2, desc: "Targeting Legacy member / item." },

  { group: "Actions", id: "concentration", name: "Concentration", bonus: 2, desc: "Spell must last >1 turn; cancels on damage / non-reflexive action." },
  { group: "Actions", id: "high_speech",   name: "High Speech",   bonus: 2, desc: "Not reflexive." },
  { group: "Actions", id: "mudra",         name: "Mudra (+ skill)", number: { min: 0, max: 5, defaultV: 0 }, desc: "Rotes only. +1 die if skill is from caster's Order." },
  { group: "Actions", id: "rune",          name: "Rune",          bonus: 2, desc: "Breaking the rune cancels the spell." },

  { group: "Persona", id: "persona", name: "Persona", number: { min: 0, max: 4, defaultV: 0 }, desc: "Based on Shadow Name + Cabal Theme merits." },

  { group: "Tool", id: "dedicated_tool", name: "Dedicated Tool", bonus: 0, desc: "−2 to Paradox dice pool." },
];

// ----------------- State -----------------
let store = null;
let activeId = null;
let activeChar = null;

// Calculator state
const state = {
  spellName: "",
  practice: 1,
  primaryArcanum: "death",
  castingMethod: "improvised", // improvised | rote | praxis
  activeOver: 0,
  combinedArcana: "",
  casterInured: false,

  factors: {
    potency:     { mode: "standard",        level: 1, primary: false },
    duration:    { mode: "standard",        level: 1, primary: false },
    scale:       { mode: "standardSubjects", level: 1, primary: false },
    range:       { mode: "standard",        level: 1, primary: false },
    castingTime: { mode: "standard",        level: 1, primary: false },
  },

  yantras: {}, // id -> { active, value }

  willpower: false,
  teamwork: 0,
  manaSpent: 0,

  paradoxSleeper: false,
  sleeperCrowd: "none",
  paradoxPrior: 0,
  paradoxTool: false,
  paradoxMana: 0,
  extraReach: 0,
  sympatheticRange: false,
  conditionalDuration: false,
  withstand: 0,
};

// ----------------- DOM helpers -----------------
const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else if (k === "html") node.innerHTML = v;
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== null) node.setAttribute(k, v);
  }
  for (const c of children.flat()) {
    if (c == null) continue;
    node.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
  }
  return node;
}

// ----------------- Storage -----------------
function loadStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (err) {
    console.error("Failed to load store:", err);
    return null;
  }
}

function refreshCharacters() {
  store = loadStore();
  const sel = $("#character-select");
  sel.innerHTML = "";
  if (!store || !store.characters || !Object.keys(store.characters).length) {
    const opt = el("option", { value: "" }, "— no characters found —");
    sel.appendChild(opt);
    activeChar = null;
    activeId = null;
    renderHero();
    compute();
    return;
  }
  for (const [id, c] of Object.entries(store.characters)) {
    sel.appendChild(el("option", { value: id }, c.bio?.name || "(unnamed)"));
  }
  // Prefer last-active character from the sheets app, else first
  if (!activeId || !store.characters[activeId]) {
    activeId = store.activeId && store.characters[store.activeId] ? store.activeId : Object.keys(store.characters)[0];
  }
  sel.value = activeId;
  activeChar = store.characters[activeId];
  renderHero();
  compute();
}

function importJSON(file) {
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const data = JSON.parse(e.target.result);
      if (!data.characters || typeof data.characters !== "object") throw new Error("Invalid file");
      // Merge into the same key the sheets app uses, so both apps stay in sync.
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      refreshCharacters();
    } catch (err) {
      alert("Import failed: " + err.message);
    }
  };
  reader.readAsText(file);
}

// ----------------- Character helpers -----------------
function pathKey() {
  const p = (activeChar?.bio?.path || "").trim().toLowerCase();
  return PATHS[p] ? p : null;
}
function getArcanum(name) {
  return Number(activeChar?.arcana?.[name.toLowerCase()]) || 0;
}
function getGnosis()  { return Math.max(1, Number(activeChar?.resources?.gnosis) || 1); }
function getMana()    { return Number(activeChar?.resources?.mana)    || 0; }
function highestArcanum() {
  if (!activeChar) return 0;
  return ARCANA.reduce((m, a) => Math.max(m, getArcanum(a)), 0);
}
function arcanumStatus(name) {
  const p = pathKey();
  if (!p) return "neutral";
  const k = name.toLowerCase();
  if (PATHS[p].ruling.includes(k)) return "ruling";
  if (PATHS[p].inferior === k) return "inferior";
  return "neutral";
}

// ----------------- Build UI -----------------
function buildPrimaryArcanumSelect() {
  const sel = $("#primary-arcanum");
  sel.innerHTML = "";
  for (const a of ARCANA) {
    sel.appendChild(el("option", { value: a.toLowerCase() }, a));
  }
  sel.value = state.primaryArcanum;
}

function buildFactors() {
  const grid = $("#factors-grid");
  grid.innerHTML = "";
  for (const fid of ["potency", "duration", "scale", "range", "castingTime"]) {
    const def = FACTORS[fid];
    const card = el("div", { class: "factor", "data-factor": fid });

    const header = el("h3", {});
    header.appendChild(el("span", {}, def.name));
    const right = el("span", { class: "row" });
    if (def.canPrimary) {
      const primaryBtn = el("button", {
        type: "button",
        class: "toggle-primary",
        title: fid === "scale" ? "Make Scale the primary factor (+1 Reach)" : "Make this the primary factor",
      }, "Primary");
      primaryBtn.addEventListener("click", () => {
        // exclusive primary
        for (const f of Object.keys(state.factors)) {
          if (FACTORS[f].canPrimary) state.factors[f].primary = false;
        }
        state.factors[fid].primary = true;
        renderFactors();
        compute();
      });
      right.appendChild(primaryBtn);
    }
    header.appendChild(right);
    card.appendChild(header);

    // Mode selector (standard / advanced or scale's four)
    const modeRow = el("div", { class: "row" });
    const modeSel = el("select", { "data-role": "mode" });
    for (const m of Object.keys(def.modes)) {
      modeSel.appendChild(el("option", { value: m }, modeLabel(m)));
    }
    modeSel.value = state.factors[fid].mode;
    modeSel.addEventListener("change", () => {
      state.factors[fid].mode = modeSel.value;
      state.factors[fid].level = def.modes[modeSel.value][0].v;
      renderFactors();
      compute();
    });
    modeRow.appendChild(modeSel);
    card.appendChild(modeRow);

    // Level selector
    const levelSel = el("select", { "data-role": "level" });
    fillLevelOptions(levelSel, def, state.factors[fid].mode);
    levelSel.value = String(state.factors[fid].level);
    levelSel.addEventListener("change", () => {
      state.factors[fid].level = Number(levelSel.value);
      renderFactors();
      compute();
    });
    card.appendChild(levelSel);

    // Mod display
    const mod = el("div", { class: "mod", "data-role": "mod" }, "0");
    card.appendChild(mod);

    // Reach tag (advanced costs +1 reach, scale primary costs +1)
    const tag = el("div", { class: "reach-tag", "data-role": "tag" });
    card.appendChild(tag);

    grid.appendChild(card);
  }
}

function modeLabel(m) {
  switch (m) {
    case "standard":         return "Standard";
    case "advanced":         return "Advanced (+1 Reach)";
    case "standardSubjects": return "Standard – Subjects";
    case "standardAOE":      return "Standard – AOE";
    case "advancedSubjects": return "Advanced – Subjects (+1 Reach)";
    case "advancedAOE":      return "Advanced – AOE (+1 Reach)";
    default:                 return m;
  }
}

function fillLevelOptions(sel, def, mode) {
  sel.innerHTML = "";
  for (const opt of def.modes[mode]) {
    sel.appendChild(el("option", { value: String(opt.v) }, `${opt.label} (${formatMod(opt.mod)})`));
  }
}

function formatMod(n) {
  if (n === 0) return "0";
  return n > 0 ? `+${n}` : `${n}`;
}

function buildYantras() {
  const grid = $("#yantra-grid");
  grid.innerHTML = "";

  // Group yantras by category
  const groups = {};
  for (const y of YANTRAS) {
    (groups[y.group] = groups[y.group] || []).push(y);
  }

  for (const [groupName, list] of Object.entries(groups)) {
    const wrap = el("div", { class: "yantra-group" });
    wrap.appendChild(el("h4", {}, groupName));
    for (const y of list) {
      state.yantras[y.id] = state.yantras[y.id] || { active: false, value: 0 };
      const row = el("div", { class: "yantra-row", "data-yid": y.id });

      const cb = el("input", { type: "checkbox" });
      cb.addEventListener("change", () => {
        state.yantras[y.id].active = cb.checked;
        compute();
      });
      row.appendChild(cb);

      row.appendChild(el("span", { class: "name" }, y.name));

      if (y.variants) {
        const sel = el("select");
        for (const v of y.variants) {
          sel.appendChild(el("option", { value: String(v.v) }, v.label));
        }
        sel.value = String(state.yantras[y.id].value || 0);
        sel.addEventListener("change", () => {
          state.yantras[y.id].value = Number(sel.value);
          compute();
        });
        row.appendChild(sel);
      } else if (y.number) {
        const num = el("input", { type: "number", min: String(y.number.min), max: String(y.number.max), value: String(state.yantras[y.id].value || y.number.defaultV) });
        num.addEventListener("input", () => {
          state.yantras[y.id].value = Number(num.value) || 0;
          compute();
        });
        row.appendChild(num);
      } else {
        row.appendChild(el("span", { class: "bonus" }, formatMod(y.bonus)));
      }

      if (y.desc) {
        const d = el("div", { class: "desc" }, y.desc);
        // put description on its own line below the row for readability
        wrap.appendChild(row);
        wrap.appendChild(d);
        continue;
      }
      wrap.appendChild(row);
    }
    grid.appendChild(wrap);
  }
}

// ----------------- Render -----------------
function renderFactors() {
  for (const [fid, fstate] of Object.entries(state.factors)) {
    const def = FACTORS[fid];
    const card = $(`.factor[data-factor="${fid}"]`);
    if (!card) continue;
    card.classList.toggle("primary", !!fstate.primary);

    const modeSel = $('select[data-role="mode"]', card);
    if (modeSel.value !== fstate.mode) modeSel.value = fstate.mode;

    const levelSel = $('select[data-role="level"]', card);
    fillLevelOptions(levelSel, def, fstate.mode);
    levelSel.value = String(fstate.level);

    const opt = def.modes[fstate.mode].find(o => o.v === fstate.level) || def.modes[fstate.mode][0];

    // Compute effective mod using primary-factor offset.
    let effective = opt.mod;
    if (fstate.primary) {
      const startLevel = Math.min(highestArcanum(), def.modes[fstate.mode].length);
      const startMod = def.modes[fstate.mode][Math.max(0, startLevel - 1)]?.mod || 0;
      // Levels at or below the starting level cost 0; above it the
      // standard penalty schedule applies (chosen mod minus starting mod, capped at 0).
      effective = Math.min(0, opt.mod - startMod);
    }
    const modEl = $('[data-role="mod"]', card);
    modEl.textContent = formatMod(effective);
    modEl.classList.toggle("zero", effective === 0);
    modEl.classList.toggle("neg", effective < 0);

    // Reach tag
    const tag = $('[data-role="tag"]', card);
    const bits = [];
    if (fstate.mode.startsWith("advanced")) bits.push("+1 Reach (Advanced)");
    if (fid === "scale" && fstate.primary) bits.push("+1 Reach (Scale primary)");
    tag.textContent = bits.join(" · ");

    // Stash effective mod for compute()
    fstate._effectiveMod = effective;
    fstate._option = opt;
  }
}

function renderHero() {
  const path = $("#hero-path");
  const name = $("#hero-name");
  const stats = $("#hero-stats");
  if (!activeChar) {
    path.textContent = "No character";
    name.textContent = "";
    stats.innerHTML = "";
    return;
  }
  const p = (activeChar.bio?.path || "").trim();
  path.textContent = p || "Path —";
  name.textContent = (activeChar.bio?.name || "").trim() || "Unnamed";

  const g = getGnosis();
  const m = getMana();
  const ha = highestArcanum();

  stats.innerHTML = "";
  for (const [label, value] of [["Gnosis", g], ["Mana", m], ["Highest Arc.", ha]]) {
    const s = el("div", { class: "hero-stat" });
    s.appendChild(el("div", { class: "label" }, label));
    s.appendChild(el("div", { class: "value" }, String(value)));
    stats.appendChild(s);
  }

  const arcWrap = el("div", { class: "hero-arcana" });
  for (const a of ARCANA) {
    const dots = getArcanum(a);
    const status = arcanumStatus(a);
    const cls = "hero-arc " + (dots > 0 ? "has " : "") + status;
    const dotsStr = dots > 0 ? "•".repeat(dots) : "";
    arcWrap.appendChild(el("span", { class: cls.trim() }, `${a} `, el("span", { class: "dots-mini" }, dotsStr || "—")));
  }
  // append after stats on its own line
  stats.appendChild(arcWrap);
}

// ----------------- Compute -----------------
function compute() {
  renderFactors();

  const warnings = [];
  const info = [];

  const gnosis = getGnosis();
  const arcDots = getArcanum(state.primaryArcanum);
  const ha = highestArcanum();

  // ------- Casting method effects on free Reach
  let freeReachBase;
  if (state.castingMethod === "rote") {
    freeReachBase = Math.max(0, 5 - state.practice);
  } else {
    freeReachBase = Math.max(0, ha - state.practice);
  }

  // Active spells over limit add Reach cost
  const activeOverReach = Math.max(0, state.activeOver | 0);

  // ------- Sum factor mods (only the "effective" mod, after primary offset)
  let factorMod = 0;
  let reachFromAdvanced = 0;
  let reachFromScalePrimary = 0;
  let manaFromFactors = 0;

  for (const [fid, fs] of Object.entries(state.factors)) {
    factorMod += fs._effectiveMod || 0;
    if (fs.mode.startsWith("advanced")) reachFromAdvanced += 1;
    if (fid === "scale" && fs.primary) reachFromScalePrimary += 1;
    if (fs._option?.mana) manaFromFactors += fs._option.mana;
  }

  // ------- Yantras
  let yantraBonus = 0;
  let yantrasUsed = 0;
  let mudraOrderBonus = 0; // small extra for Mudra-from-Order rotes — exposed via desc, manual

  for (const y of YANTRAS) {
    const ys = state.yantras[y.id];
    if (!ys || !ys.active) continue;
    yantrasUsed += 1;
    let bonus;
    if (y.variants) {
      const v = y.variants.find(v => v.v === ys.value);
      bonus = v ? v.bonus : 0;
    } else if (y.number) {
      bonus = Number(ys.value) || 0;
    } else {
      bonus = y.bonus;
    }
    if (y.id === "mudra" && state.castingMethod !== "rote") {
      // Mudra is "Only usable with Rotes". Warn but still count if user insists.
      warnings.push({ cls: "warning", text: "Mudra Yantra is selected but the spell is not a Rote." });
    }
    yantraBonus += bonus;
  }
  const cappedYantraBonus = Math.min(5, yantraBonus);
  const maxYantras = Math.ceil(gnosis / 2) + 1;
  if (yantrasUsed > maxYantras) {
    warnings.push({ cls: "warning", text: `Using ${yantrasUsed} Yantras but max is ${maxYantras} (⌈Gnosis/2⌉+1).` });
  }
  if (yantraBonus > 5) {
    info.push({ cls: "info", text: `Yantra bonus capped at +5 (raw +${yantraBonus}).` });
  }

  // Each Yantra past the first adds 1 turn to casting time (per the guide)
  const extraYantraTurns = Math.max(0, yantrasUsed - 1);

  // ------- Reach used vs free
  const sympatheticReach = state.sympatheticRange ? 1 : 0;
  const totalReachUsed =
    reachFromAdvanced +
    reachFromScalePrimary +
    activeOverReach +
    sympatheticReach +
    Math.max(0, state.extraReach | 0);

  const reachOverFree = Math.max(0, totalReachUsed - freeReachBase);

  // ------- Mana cost
  let mana = 0;
  // Improvised + non-Ruling: +1 Mana
  if (state.castingMethod === "improvised") {
    const ruling = pathKey() ? PATHS[pathKey()].ruling.includes(state.primaryArcanum) : false;
    if (!ruling) mana += 1;
  }
  mana += manaFromFactors; // e.g. Indefinite Duration
  if (state.sympatheticRange) mana += 1;
  if (state.conditionalDuration) mana += 1;
  // Mana from user-specified spend (this is the total they actually intend to spend)
  const userMana = Math.max(0, state.manaSpent | 0);
  // We display the "required" mana plus a note if user is spending more.
  const manaTotal = Math.max(mana, userMana);

  if (mana > getMana()) {
    warnings.push({ cls: "danger", text: `Spell requires ${mana} Mana but character only has ${getMana()}.` });
  }
  if (userMana > getMana()) {
    warnings.push({ cls: "danger", text: `User-set Mana spend (${userMana}) exceeds character's Mana (${getMana()}).` });
  }

  // Mana spent above what character can spend per turn extends casting time.
  // Per-turn limit by Gnosis (Mage 2e core, p. 78): 1 (Gnosis 1-2) up to 15 (Gnosis 10).
  const manaPerTurn = manaPerTurnFor(gnosis);
  const manaTurns = Math.max(0, Math.ceil(manaTotal / manaPerTurn) - 1);

  // ------- Paradox
  // Paradox dice gained per extra Reach over free = ⌈Gnosis/2⌉
  const paradoxPerReach = Math.ceil(gnosis / 2);
  let paradoxDice = 0;
  let paradoxTriggered = false;

  if (reachOverFree > 0) {
    paradoxDice += reachOverFree * paradoxPerReach;
    paradoxTriggered = true;
  }
  if (state.casterInured) {
    paradoxDice += 2;
    paradoxTriggered = true;
  }
  if (state.paradoxSleeper) {
    paradoxDice += 1;
    paradoxTriggered = true;
  }
  paradoxDice += Math.max(0, state.paradoxPrior | 0);
  if (state.paradoxTool) paradoxDice -= 2;
  paradoxDice -= Math.max(0, state.paradoxMana | 0);
  // Always at least chance die when triggered
  if (paradoxTriggered) paradoxDice = Math.max(1, paradoxDice);
  else paradoxDice = 0;

  // ------- Spellcasting pool
  let pool = gnosis + arcDots + factorMod + cappedYantraBonus;
  if (state.willpower) pool += 3;
  pool += Math.max(0, state.teamwork | 0);
  // Withstand only modifies a roll if the spell is Withstood; we display it as a hint
  // and DO NOT auto-subtract — the user can decide.

  // ------- Validations
  if (state.practice > arcDots) {
    warnings.push({ cls: "danger", text: `Practice ${state.practice} requires ${state.practice} dots in ${cap(state.primaryArcanum)} (you have ${arcDots}).` });
  }
  if (pool < 0 && (factorMod <= -10)) {
    warnings.push({ cls: "danger", text: "Final modifier ≤ −10 with pool below 0 → spell is impossible (RAW)." });
  }
  if (pool < 1) {
    info.push({ cls: "info", text: `Pool ${pool} → roll a single chance die (1 = dramatic failure).` });
  }
  if (pathKey() === null && activeChar) {
    info.push({ cls: "info", text: `Path "${activeChar.bio?.path || ""}" not recognized. Set Path to Acanthus / Mastigos / Moros / Obrimos / Thyrsus for Ruling/Inferior detection.` });
  }
  if (arcanumStatus(state.primaryArcanum) === "inferior") {
    info.push({ cls: "info", text: `${cap(state.primaryArcanum)} is your Path's Inferior Arcanum — Paradox effects are typically harsher.` });
  }
  if (state.castingMethod === "improvised" && !PATHS[pathKey()]?.ruling.includes(state.primaryArcanum) && pathKey()) {
    info.push({ cls: "info", text: "Improvised spells outside your Ruling Arcana cost +1 Mana." });
  }

  // ------- Render result panel
  $("#r-pool").textContent = String(pool);
  $("#r-pool-detail").textContent =
    `Gnosis ${gnosis} + ${cap(state.primaryArcanum)} ${arcDots}` +
    ` + factors ${formatMod(factorMod)}` +
    ` + yantras +${cappedYantraBonus}` +
    (state.willpower ? " + WP +3" : "") +
    (state.teamwork > 0 ? ` + teamwork +${state.teamwork}` : "");

  $("#r-mana").textContent = String(manaTotal);
  $("#r-mana-detail").textContent =
    `Required ${mana}` +
    (manaTotal > mana ? ` · spending ${manaTotal}` : "") +
    ` · per-turn cap ${manaPerTurn}`;

  $("#r-reach").textContent = `${totalReachUsed} / ${freeReachBase}`;
  const reachBits = [];
  if (reachFromAdvanced) reachBits.push(`Advanced ${reachFromAdvanced}`);
  if (reachFromScalePrimary) reachBits.push("Scale-primary 1");
  if (sympatheticReach) reachBits.push("Sympathetic 1");
  if (activeOverReach) reachBits.push(`Active ${activeOverReach}`);
  if (state.extraReach > 0) reachBits.push(`Extra ${state.extraReach}`);
  $("#r-reach-detail").textContent =
    `Used ${totalReachUsed} (${reachBits.join(", ") || "free"}), free ${freeReachBase}, over free ${reachOverFree}`;

  const rPara = $("#r-paradox");
  rPara.textContent = String(paradoxDice);
  rPara.classList.remove("warn", "danger");
  if (paradoxDice >= 1) rPara.classList.add("warn");
  if (paradoxDice >= 5) rPara.classList.add("danger");
  $("#r-paradox-detail").textContent = paradoxTriggered
    ? `Triggers: ${[
        reachOverFree > 0 ? `${reachOverFree} over-Reach × ${paradoxPerReach}` : null,
        state.casterInured ? "+2 inured" : null,
        state.paradoxSleeper ? "+1 sleeper" : null,
        state.paradoxPrior ? `+${state.paradoxPrior} prior` : null,
        state.paradoxTool ? "−2 tool" : null,
        state.paradoxMana ? `−${state.paradoxMana} Mana` : null,
      ].filter(Boolean).join(", ") || "(triggered)"}`
    : "No Paradox triggers — no roll.";

  // Casting time: 1 turn (Instant) OR ritual intervals; +1 turn per extra yantra; +manaTurns
  const castingTime = computeCastingTime(extraYantraTurns + manaTurns);
  $("#r-time").textContent = castingTime.label;
  $("#r-time-detail").textContent = castingTime.detail;

  $("#r-yantras").textContent = `${yantrasUsed} / ${maxYantras}`;
  $("#r-yantras-detail").textContent = `Bonus +${cappedYantraBonus}${yantraBonus > 5 ? ` (raw +${yantraBonus}, capped)` : ""}`;

  // Hint under spell setup
  const hintParts = [];
  hintParts.push(`Highest Arcanum: ${ha}`);
  if (pathKey()) {
    const ruling = PATHS[pathKey()].ruling.map(cap).join(" / ");
    const inf = cap(PATHS[pathKey()].inferior);
    hintParts.push(`Ruling: ${ruling} · Inferior: ${inf}`);
  }
  hintParts.push(`Active spell limit: Gnosis ${gnosis}`);
  $("#arcanum-hint").textContent = hintParts.join(" · ");
  $("#yantra-hint").textContent =
    `Max Yantras = ⌈Gnosis/2⌉+1 = ${maxYantras}. Combined bonus capped at +5. First Yantra is reflexive; each additional adds 1 turn.`;

  // Render warnings/info
  const warnEl = $("#warnings");
  warnEl.innerHTML = "";
  for (const w of warnings) warnEl.appendChild(el("div", { class: "warning" + (w.cls === "danger" ? " danger" : "") }, w.text));
  for (const i of info) warnEl.appendChild(el("div", { class: "warning info" }, i.text));

  // stash for roller
  state._compute = { pool, paradoxDice, sleeperCrowd: state.sleeperCrowd, castingMethod: state.castingMethod };
}

function manaPerTurnFor(gnosis) {
  // Mage 2e: Mana per turn by Gnosis: 1 (1-2), 2 (3-4), 3 (5-6), 4 (7-8), 5 (9), 10 (10... actually let's keep it simple)
  if (gnosis <= 2) return 1;
  if (gnosis <= 4) return 2;
  if (gnosis <= 6) return 3;
  if (gnosis <= 8) return 4;
  if (gnosis === 9) return 5;
  return 10;
}

function computeCastingTime(extraTurns) {
  const isInstant = state.factors.castingTime.mode === "advanced";
  if (isInstant) {
    if (extraTurns === 0) return { label: "Instant", detail: "Advanced casting time." };
    return { label: `${1 + extraTurns} turns`, detail: `Instant +${extraTurns} turn(s) from extra Yantras / Mana spends.` };
  }
  // Ritual: intervals depend on Gnosis (per Mage 2e: 1-2 = 1 hour, 3-4 = 30 min, 5-6 = 10 min, 7-8 = 5 min, 9-10 = 1 min)
  const g = getGnosis();
  let interval;
  if (g <= 2) interval = "1 hour";
  else if (g <= 4) interval = "30 min";
  else if (g <= 6) interval = "10 min";
  else if (g <= 8) interval = "5 min";
  else interval = "1 minute";
  return {
    label: `Ritual (${interval}/interval)`,
    detail: `Up to +5 dice from intervals${extraTurns ? ` · +${extraTurns} turn(s) from extras` : ""}.`,
  };
}

function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }

// ----------------- Dice roller -----------------
function rollD10() { return 1 + Math.floor(Math.random() * 10); }

// Roll a pool with chance/exceptional/rote rules.
function rollPool(pool, opts = {}) {
  const {
    again = 10,            // 10-again default; 9 / 8 also possible
    rote = false,          // re-roll failed dice once
    exceptionalAt = 5,     // praxis = 3
    chance = false,        // pool ≤ 0 → single chance die (1 = dramatic fail)
  } = opts;

  const dice = [];
  let successes = 0;

  if (chance || pool <= 0) {
    const v = rollD10();
    let cls = "fail";
    if (v === 10) { successes = 1; cls = "success"; }
    else if (v === 1) cls = "chance-fail";
    dice.push({ value: v, cls });
    return {
      dice,
      successes,
      result: successes > 0 ? "Single success on chance die"
              : (v === 1 ? "Dramatic failure!" : "Failure"),
      tier: successes > 0 ? "success" : (v === 1 ? "fail" : "fail"),
    };
  }

  const stack = [];
  for (let i = 0; i < pool; i++) stack.push({ initial: true });

  // 1st pass
  while (stack.length) {
    const next = stack.shift();
    const v = rollD10();
    let cls = "fail";
    if (v >= 8) { successes += 1; cls = "success"; }
    if (v === 10) cls = "crit";
    dice.push({ value: v, cls });
    if (v >= again) {
      // explode: add another die to the queue
      stack.push({ initial: false });
    } else if (rote && v < 8 && next.initial) {
      // rote re-roll: this failed initial die gets one more shot
      const v2 = rollD10();
      let cls2 = "fail";
      if (v2 >= 8) { successes += 1; cls2 = "success"; }
      if (v2 === 10) cls2 = "crit";
      // mark the original die as a reroll-fail
      dice[dice.length - 1].cls = "reroll";
      dice.push({ value: v2, cls: cls2 });
      if (v2 >= again) stack.push({ initial: false });
    }
  }

  const tier = successes >= exceptionalAt ? "exceptional"
              : successes > 0 ? "success" : "fail";
  const result =
    successes >= exceptionalAt ? `Exceptional success! (${successes})` :
    successes > 0 ? `${successes} success${successes === 1 ? "" : "es"}` :
    "Failure";

  return { dice, successes, result, tier };
}

function renderRoll(label, roll) {
  const out = $("#roll-output");
  const entry = el("div", { class: "roll-entry" });
  entry.appendChild(el("div", { class: "label" }, label));
  const diceWrap = el("div", { class: "dice" });
  for (const d of roll.dice) {
    diceWrap.appendChild(el("span", { class: `die ${d.cls}` }, String(d.value)));
  }
  entry.appendChild(diceWrap);
  entry.appendChild(el("div", { class: `total ${roll.tier}` }, roll.result));
  out.appendChild(entry);
}

function rollSpellcasting() {
  const c = state._compute;
  if (!c) return;
  const exceptionalAt = state.castingMethod === "praxis" ? 3 : 5;
  const rote = state.castingMethod === "rote";
  const roll = rollPool(c.pool, { again: 10, rote, exceptionalAt, chance: c.pool < 1 });
  const label = `Spell · pool ${c.pool}` +
    (rote ? " · rote" : "") +
    (state.castingMethod === "praxis" ? " · praxis" : "");
  renderRoll(label, roll);
}

function rollParadox() {
  const c = state._compute;
  if (!c || c.paradoxDice <= 0) {
    renderRoll("Paradox", { dice: [], successes: 0, result: "No Paradox roll", tier: "fail" });
    return;
  }
  let again = 10;
  let rote = false;
  if (c.sleeperCrowd === "few") again = 9;
  else if (c.sleeperCrowd === "group") again = 8;
  else if (c.sleeperCrowd === "crowd") rote = true;

  const roll = rollPool(c.paradoxDice, { again, rote, exceptionalAt: 5, chance: c.paradoxDice < 1 });
  const tags = [];
  if (again !== 10) tags.push(`${again}-again`);
  if (rote) tags.push("rote");
  renderRoll(`Paradox · ${c.paradoxDice} dice${tags.length ? " · " + tags.join(", ") : ""}`, roll);
}

// ----------------- Wire inputs -----------------
function wireInputs() {
  const bind = (id, key, type = "value") => {
    const node = $("#" + id);
    if (!node) return;
    const ev = node.type === "checkbox" ? "change" : "input";
    node.addEventListener(ev, () => {
      const v = type === "checkbox" ? node.checked
              : type === "number"   ? (Number(node.value) || 0)
              : node.value;
      state[key] = v;
      compute();
    });
  };

  bind("spell-name", "spellName", "text");
  $("#practice").addEventListener("change", e => { state.practice = Number(e.target.value); compute(); });
  $("#primary-arcanum").addEventListener("change", e => { state.primaryArcanum = e.target.value; compute(); });
  $("#casting-method").addEventListener("change", e => { state.castingMethod = e.target.value; compute(); });

  bind("active-over", "activeOver", "number");
  bind("combined-arcana", "combinedArcana", "text");
  bind("caster-inured", "casterInured", "checkbox");

  bind("willpower", "willpower", "checkbox");
  bind("teamwork", "teamwork", "number");
  bind("mana-spent", "manaSpent", "number");

  bind("paradox-sleeper", "paradoxSleeper", "checkbox");
  $("#sleeper-crowd").addEventListener("change", e => { state.sleeperCrowd = e.target.value; compute(); });
  bind("paradox-prior", "paradoxPrior", "number");
  bind("paradox-tool", "paradoxTool", "checkbox");
  bind("paradox-mana", "paradoxMana", "number");
  bind("extra-reach", "extraReach", "number");
  bind("sympathetic-range", "sympatheticRange", "checkbox");
  bind("conditional-duration", "conditionalDuration", "checkbox");
  bind("withstand", "withstand", "number");

  $("#character-select").addEventListener("change", e => {
    activeId = e.target.value;
    activeChar = store?.characters?.[activeId] || null;
    // Default primary arcanum to character's highest, ties broken by Ruling first
    if (activeChar) {
      state.primaryArcanum = pickDefaultArcanum();
      $("#primary-arcanum").value = state.primaryArcanum;
    }
    renderHero();
    compute();
  });

  $("#refresh-chars").addEventListener("click", refreshCharacters);

  $("#import-json").addEventListener("click", () => $("#import-file").click());
  $("#import-file").addEventListener("change", e => {
    const file = e.target.files[0];
    if (file) importJSON(file);
    e.target.value = "";
  });

  $("#roll-spell").addEventListener("click", rollSpellcasting);
  $("#roll-paradox").addEventListener("click", rollParadox);
  $("#clear-rolls").addEventListener("click", () => { $("#roll-output").innerHTML = ""; });

  $("#theme-toggle").addEventListener("click", toggleTheme);
}

function pickDefaultArcanum() {
  const p = pathKey();
  if (p) {
    // pick the highest-rated Ruling arcanum, fall back to highest overall, fall back to Death
    let best = null;
    let bestVal = -1;
    for (const r of PATHS[p].ruling) {
      const v = getArcanum(r);
      if (v > bestVal) { best = r; bestVal = v; }
    }
    if (best && bestVal > 0) return best;
  }
  let best = "death";
  let bestVal = -1;
  for (const a of ARCANA) {
    const v = getArcanum(a);
    if (v > bestVal) { best = a.toLowerCase(); bestVal = v; }
  }
  return best;
}

// ----------------- Theme -----------------
function applyTheme(t) {
  document.documentElement.setAttribute("data-theme", t);
  try { localStorage.setItem(THEME_KEY, t); } catch (_) {}
}
function toggleTheme() {
  const cur = document.documentElement.getAttribute("data-theme") || "light";
  applyTheme(cur === "light" ? "dark" : "light");
}
function initTheme() {
  let saved = "light";
  try { saved = localStorage.getItem(THEME_KEY) || "light"; } catch (_) {}
  applyTheme(saved);
}

// ----------------- Init -----------------
function init() {
  initTheme();
  buildPrimaryArcanumSelect();
  buildFactors();
  buildYantras();
  // Default Potency primary
  state.factors.potency.primary = true;
  wireInputs();
  refreshCharacters();
  // If a character was loaded, default primary arcanum
  if (activeChar) {
    state.primaryArcanum = pickDefaultArcanum();
    $("#primary-arcanum").value = state.primaryArcanum;
  }
  compute();
}

document.addEventListener("DOMContentLoaded", init);
