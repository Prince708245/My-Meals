/* ==========================================================================
   My Meals — Application Logic (app.js)
   Pure vanilla JS, offline-first, local-date safe, snapshot-safe history.
   ========================================================================== */

(() => {
  'use strict';

  const STORAGE_KEY = 'my_meals_state_v1';
  const SCHEMA_VERSION = 1;
  const MAX_QUANTITY = 10000;
  const MAX_GRAMS = 25000;

  const BASE_CATEGORIES = Array.isArray(window.MY_MEALS_CATEGORIES)
    ? window.MY_MEALS_CATEGORIES.slice()
    : [
        'Eggs and dairy',
        'Grains and roti',
        'Dal and legumes',
        'Soya',
        'Vegetables',
        'Fruits',
        'Nuts',
        'Oils and fats',
        'Protein and supplements',
        'Meat and fish',
        'Others'
      ];

  const BASE_FOODS = Array.isArray(window.MY_MEALS_FOODS)
    ? window.MY_MEALS_FOODS.map((f) => Object.freeze(f))
    : [];

  /* ==================== APP RUNTIME STATE ==================== */
  let state = createDefaultState();
  let storageAvailable = true;
  let currentTodayKey = getLocalDateKey();
  let activeTab = 'today';
  let selectedCategory = 'All';
  let selectedSort = 'default';
  let searchQuery = '';
  let targetMealId = null; // When user taps "+ Add food" from a specific meal
  let deferredInstallPrompt = null;
  let activeSheetCleanup = null;
  let dialogResolve = null;
  let toastTimer = null;

  /* ==================== DEFAULT STATE ==================== */
  function createDefaultState() {
    return {
      schemaVersion: SCHEMA_VERSION,
      days: {},
      favorites: [],
      customFoods: [],
      labelOverrides: {},
      settings: {
        targetsEnabled: false,
        targets: {
          kcal: 2000,
          protein: 120,
          carbs: 220,
          fat: 65,
          fiber: 30
        },
        lastExportAt: null,
        sheets: {
          spreadsheetId: '',
          sheetTitle: '',
          includeToday: false,
          lastSyncedAt: null
        }
      }
    };
  }

  /* ==================== LOCAL DATE HELPERS (IST-SAFE) ==================== */
  function getLocalDateKey(dateObj) {
    const d = dateObj instanceof Date ? dateObj : new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function parseLocalDateKey(key) {
    const parts = String(key || '').split('-').map(Number);
    if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
      return new Date();
    }
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function getYesterdayDateKey(todayKey) {
    const d = parseLocalDateKey(todayKey);
    d.setDate(d.getDate() - 1);
    return getLocalDateKey(d);
  }

  function formatDisplayDate(dateKey) {
    const d = parseLocalDateKey(dateKey);
    try {
      return new Intl.DateTimeFormat('en-IN', {
        weekday: 'long',
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      }).format(d);
    } catch (_) {
      return dateKey;
    }
  }

  function formatShortDate(dateKey) {
    const d = parseLocalDateKey(dateKey);
    try {
      return new Intl.DateTimeFormat('en-IN', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      }).format(d);
    } catch (_) {
      return dateKey;
    }
  }

  /* ==================== NUMBER, PARSING & MACRO MATH ==================== */
  function safeNum(val) {
    const n = Number(val);
    return Number.isFinite(n) ? n : 0;
  }

  function parseDecimalInput(raw) {
    if (raw === null || raw === undefined) return NaN;
    const cleaned = String(raw).trim().replace(/,/g, '.');
    if (!cleaned || !/^-?\d*(\.\d*)?$/.test(cleaned) || cleaned === '.' || cleaned === '-' || cleaned === '-.') {
      return NaN;
    }
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : NaN;
  }

  function round1(val) {
    const n = safeNum(val);
    const r = Math.round((n + Number.EPSILON) * 10) / 10;
    return Object.is(r, -0) ? 0 : r;
  }

  function fmtKcal(val) {
    const r = Math.round(safeNum(val));
    return String(Object.is(r, -0) ? 0 : r);
  }

  function fmtMacro(val) {
    const r = round1(val);
    return Number(r.toFixed(1)).toString();
  }

  function fmtQuantity(val) {
    const n = safeNum(val);
    const r = Math.round((n + Number.EPSILON) * 100) / 100;
    return Number(r.toFixed(2)).toString();
  }

  function calcItemMacros(per100g, grams) {
    const g = safeNum(grams);
    const p = per100g || {};
    return {
      kcal: (safeNum(p.kcal) * g) / 100,
      protein: (safeNum(p.protein) * g) / 100,
      carbs: (safeNum(p.carbs) * g) / 100,
      fat: (safeNum(p.fat) * g) / 100,
      fiber: (safeNum(p.fiber) * g) / 100
    };
  }

  function sumItemListMacros(items) {
    const totals = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
    if (!Array.isArray(items)) return totals;
    for (let i = 0; i < items.length; i++) {
      const m = calcItemMacros(items[i].per100g, items[i].grams);
      totals.kcal += m.kcal;
      totals.protein += m.protein;
      totals.carbs += m.carbs;
      totals.fat += m.fat;
      totals.fiber += m.fiber;
    }
    return totals;
  }

  function sumMealsMacros(meals) {
    const totals = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
    if (!Array.isArray(meals)) return totals;
    for (let i = 0; i < meals.length; i++) {
      const m = sumItemListMacros(meals[i].items);
      totals.kcal += m.kcal;
      totals.protein += m.protein;
      totals.carbs += m.carbs;
      totals.fat += m.fat;
      totals.fiber += m.fiber;
    }
    return totals;
  }

  function calcMacroShare(totals) {
    const pCal = Math.max(0, safeNum(totals.protein)) * 4;
    const cCal = Math.max(0, safeNum(totals.carbs)) * 4;
    const fCal = Math.max(0, safeNum(totals.fat)) * 9;
    const sum = pCal + cCal + fCal;
    if (sum <= 0) {
      return { protein: 0, carbs: 0, fat: 0, hasData: false };
    }
    const pPct = (pCal / sum) * 100;
    const cPct = (cCal / sum) * 100;
    const fPct = 100 - pPct - cPct;
    return {
      protein: pPct,
      carbs: cPct,
      fat: Math.max(0, fPct),
      hasData: true
    };
  }

  function formatGramEquivalent(quantity, unitLabel, unitGrams, gramNote) {
    const qStr = fmtQuantity(quantity);
    const totalGrams = safeNum(quantity) * safeNum(unitGrams);
    const gStr = fmtMacro(totalGrams);
    const noteSuffix = gramNote ? ` ${gramNote}` : '';
    const lowerUnit = String(unitLabel || 'g').toLowerCase();

    if (safeNum(unitGrams) === 1 && (lowerUnit === 'g' || lowerUnit === 'ml')) {
      return `${gStr} ${unitLabel}${noteSuffix}`;
    }
    if (safeNum(unitGrams) === 1 && gramNote) {
      return `${gStr} g ${gramNote}`;
    }
    return `${qStr} ${unitLabel} = ${gStr} g${noteSuffix}`;
  }

  function validateQuantityValue(rawValue, unitGrams) {
    const qty = parseDecimalInput(rawValue);
    if (!Number.isFinite(qty)) {
      return { valid: false, message: 'Enter a valid number (e.g. 1, 2.5, or 100).' };
    }
    if (qty <= 0) {
      return { valid: false, message: 'Quantity must be greater than 0.' };
    }
    if (qty > MAX_QUANTITY) {
      return { valid: false, message: `Quantity must be ${MAX_QUANTITY} or less.` };
    }
    const grams = qty * safeNum(unitGrams);
    if (!Number.isFinite(grams) || grams <= 0 || grams > MAX_GRAMS) {
      return { valid: false, message: `Total weight must be ${MAX_GRAMS} g or less.` };
    }
    return { valid: true, qty, grams };
  }

  function uid(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* ==================== SAFE STORAGE LAYER ==================== */
  function testStorage() {
    try {
      const k = '__my_meals_probe__';
      window.localStorage.setItem(k, '1');
      window.localStorage.removeItem(k);
      return true;
    } catch (_) {
      return false;
    }
  }

  function showStorageWarning() {
    const banner = document.getElementById('storageBanner');
    if (banner) banner.hidden = false;
  }

  function loadState() {
    storageAvailable = testStorage();
    if (!storageAvailable) {
      showStorageWarning();
      return createDefaultState();
    }
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      const parsed = JSON.parse(raw);
      return sanitizeImportedState(parsed) || createDefaultState();
    } catch (_) {
      storageAvailable = false;
      showStorageWarning();
      return createDefaultState();
    }
  }

  function saveState() {
    if (!storageAvailable) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      storageAvailable = false;
      showStorageWarning();
    }
  }

  function sanitizePer100g(obj) {
    if (!obj || typeof obj !== 'object') return null;
    const kcal = safeNum(obj.kcal);
    const protein = safeNum(obj.protein);
    const carbs = safeNum(obj.carbs);
    const fat = safeNum(obj.fat);
    const fiber = safeNum(obj.fiber);
    if ([kcal, protein, carbs, fat, fiber].some((v) => v < 0 || !Number.isFinite(v))) {
      return null;
    }
    return { kcal, protein, carbs, fat, fiber };
  }

  function sanitizeMealItem(item) {
    if (!item || typeof item !== 'object') return null;
    const per100g = sanitizePer100g(item.per100g);
    const grams = safeNum(item.grams);
    const quantity = safeNum(item.quantity);
    const unitGrams = safeNum(item.unitGrams);
    if (!per100g || grams <= 0 || quantity <= 0 || unitGrams <= 0) return null;
    return {
      id: typeof item.id === 'string' && item.id ? item.id : uid('i'),
      foodId: typeof item.foodId === 'string' ? item.foodId : '',
      name: typeof item.name === 'string' && item.name.trim() ? item.name.trim() : 'Food item',
      stateLabel: typeof item.stateLabel === 'string' ? item.stateLabel : '',
      source: typeof item.source === 'string' ? item.source : '',
      quantity,
      unitLabel: typeof item.unitLabel === 'string' && item.unitLabel ? item.unitLabel : 'g',
      unitGrams,
      gramNote: typeof item.gramNote === 'string' ? item.gramNote : '',
      grams,
      per100g,
      addedAt: Number.isFinite(Number(item.addedAt)) ? Number(item.addedAt) : Date.now()
    };
  }

  function sanitizeMeal(meal, idx) {
    if (!meal || typeof meal !== 'object') return null;
    const items = Array.isArray(meal.items)
      ? meal.items.map(sanitizeMealItem).filter(Boolean)
      : [];
    return {
      id: typeof meal.id === 'string' && meal.id ? meal.id : uid('m'),
      name: typeof meal.name === 'string' && meal.name.trim() ? meal.name.trim() : `Meal ${idx + 1}`,
      expanded: meal.expanded !== false,
      items
    };
  }

  function sanitizeCustomFood(f) {
    if (!f || typeof f !== 'object') return null;
    const per100g = sanitizePer100g(f.per100g);
    if (!per100g || typeof f.name !== 'string' || !f.name.trim()) return null;
    const units = Array.isArray(f.units)
      ? f.units
          .filter((u) => u && typeof u.label === 'string' && u.label.trim() && safeNum(u.grams) > 0)
          .map((u) => ({
            label: u.label.trim(),
            grams: safeNum(u.grams),
            gramNote: typeof u.gramNote === 'string' ? u.gramNote : ''
          }))
      : [];
    if (!units.some((u) => u.grams === 1 && u.label.toLowerCase() === 'g')) {
      units.push({ label: 'g', grams: 1 });
    }
    const category = BASE_CATEGORIES.includes(f.category) ? f.category : 'Others';
    const validStates = ['raw', 'dry', 'cooked', 'ready-to-eat'];
    const stateVal = validStates.includes(f.state) ? f.state : 'ready-to-eat';
    return {
      id: typeof f.id === 'string' && f.id ? f.id : uid('custom'),
      name: f.name.trim(),
      aliases: Array.isArray(f.aliases) ? f.aliases.map((a) => String(a).trim()).filter(Boolean) : [],
      category,
      state: stateVal,
      stateLabel: typeof f.stateLabel === 'string' && f.stateLabel ? f.stateLabel : stateVal,
      per100g,
      source: 'Custom food',
      checkLabel: false,
      isCustom: true,
      units
    };
  }

  function sanitizeImportedState(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    if (typeof raw.days !== 'object' || raw.days === null || Array.isArray(raw.days)) return null;

    const clean = createDefaultState();

    // Days
    const dateKeyRe = /^\d{4}-\d{2}-\d{2}$/;
    Object.keys(raw.days).forEach((dateKey) => {
      if (!dateKeyRe.test(dateKey)) return;
      const dayObj = raw.days[dateKey];
      if (!dayObj || typeof dayObj !== 'object') return;
      const meals = Array.isArray(dayObj.meals)
        ? dayObj.meals.map((m, idx) => sanitizeMeal(m, idx)).filter(Boolean)
        : [];
      if (meals.length > 0) {
        clean.days[dateKey] = { date: dateKey, meals };
      }
    });

    // Favourites
    if (Array.isArray(raw.favorites)) {
      clean.favorites = raw.favorites
        .map((fav) => {
          if (!fav || typeof fav !== 'object' || typeof fav.name !== 'string' || !fav.name.trim()) {
            return null;
          }
          const items = Array.isArray(fav.items)
            ? fav.items.map(sanitizeMealItem).filter(Boolean)
            : [];
          if (!items.length) return null;
          return {
            id: typeof fav.id === 'string' && fav.id ? fav.id : uid('fav'),
            name: fav.name.trim(),
            items
          };
        })
        .filter(Boolean);
    }

    // Custom foods
    if (Array.isArray(raw.customFoods)) {
      clean.customFoods = raw.customFoods.map(sanitizeCustomFood).filter(Boolean);
    }

    // Label overrides
    if (raw.labelOverrides && typeof raw.labelOverrides === 'object' && !Array.isArray(raw.labelOverrides)) {
      Object.keys(raw.labelOverrides).forEach((foodId) => {
        const ov = raw.labelOverrides[foodId];
        const per100g = ov && sanitizePer100g(ov.per100g);
        if (per100g) {
          clean.labelOverrides[foodId] = { per100g };
        }
      });
    }

    // Settings
    if (raw.settings && typeof raw.settings === 'object') {
      clean.settings.targetsEnabled = Boolean(raw.settings.targetsEnabled);
      if (raw.settings.targets && typeof raw.settings.targets === 'object') {
        const t = raw.settings.targets;
        clean.settings.targets = {
          kcal: Math.max(0, safeNum(t.kcal ?? 2000)),
          protein: Math.max(0, safeNum(t.protein ?? 120)),
          carbs: Math.max(0, safeNum(t.carbs ?? 220)),
          fat: Math.max(0, safeNum(t.fat ?? 65)),
          fiber: Math.max(0, safeNum(t.fiber ?? 30))
        };
      }
      if (typeof raw.settings.lastExportAt === 'string') {
        clean.settings.lastExportAt = raw.settings.lastExportAt;
      }
      if (raw.settings.sheets && typeof raw.settings.sheets === 'object') {
        const sh = raw.settings.sheets;
        if (typeof sh.spreadsheetId === 'string' && sh.spreadsheetId.trim()) {
          clean.settings.sheets.spreadsheetId = sh.spreadsheetId.trim();
        }
        if (typeof sh.sheetTitle === 'string') {
          clean.settings.sheets.sheetTitle = sh.sheetTitle.trim();
        }
        if (typeof sh.includeToday === 'boolean') {
          clean.settings.sheets.includeToday = sh.includeToday;
        }
        if (typeof sh.lastSyncedAt === 'string') {
          clean.settings.sheets.lastSyncedAt = sh.lastSyncedAt;
        }
      }
    }

    return clean;
  }

  /* ==================== FOOD DATABASE MERGE (READ-ONLY BASE) ==================== */
  function getFoodStateLabel(food) {
    return food.stateLabel || food.state || 'ready-to-eat';
  }

  function getFoodDisplayName(food) {
    const st = getFoodStateLabel(food);
    return `${food.name} (${st})`;
  }

  function mergeBaseFood(baseFood) {
    const override = state.labelOverrides[baseFood.id];
    const per100g = override ? { ...override.per100g } : { ...baseFood.per100g };
    return {
      ...baseFood,
      per100g,
      isOverridden: Boolean(override),
      isCustom: false
    };
  }

  function getAllFoods() {
    const mergedBase = BASE_FOODS.map(mergeBaseFood);
    const custom = state.customFoods.map((cf) => ({
      ...cf,
      per100g: { ...cf.per100g },
      isCustom: true,
      isOverridden: false
    }));
    return mergedBase.concat(custom);
  }

  function getFoodById(foodId) {
    const base = BASE_FOODS.find((f) => f.id === foodId);
    if (base) return mergeBaseFood(base);
    const custom = state.customFoods.find((f) => f.id === foodId);
    if (custom) {
      return { ...custom, per100g: { ...custom.per100g }, isCustom: true, isOverridden: false };
    }
    return null;
  }

  /* ==================== FUZZY & HINGLISH SEARCH ENGINE ==================== */
  function normalizeText(str) {
    return String(str || '')
      .toLowerCase()
      .replace(/[()\/,\-_.'"]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function dedupChars(str) {
    return str.replace(/(.)\1+/g, '$1');
  }

  function levenshtein(a, b, maxDist) {
    if (a === b) return 0;
    const al = a.length;
    const bl = b.length;
    if (Math.abs(al - bl) > maxDist) return maxDist + 1;
    let prev = new Array(bl + 1);
    let curr = new Array(bl + 1);
    for (let j = 0; j <= bl; j++) prev[j] = j;

    for (let i = 1; i <= al; i++) {
      curr[0] = i;
      let rowMin = curr[0];
      const ca = a.charCodeAt(i - 1);
      for (let j = 1; j <= bl; j++) {
        const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
        const val = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
        curr[j] = val;
        if (val < rowMin) rowMin = val;
      }
      if (rowMin > maxDist) return maxDist + 1;
      const tmp = prev;
      prev = curr;
      curr = tmp;
    }
    return prev[bl];
  }

  function scoreFoodMatch(food, queryNorm, queryTokens, queryDedup) {
    const nameNorm = normalizeText(food.name);
    const fullNorm = normalizeText(getFoodDisplayName(food));
    const aliasNorms = (food.aliases || []).map(normalizeText);
    const nameTokens = fullNorm.split(' ').filter(Boolean);
    const aliasTokens = aliasNorms.flatMap((a) => a.split(' ').filter(Boolean));
    const allTokens = nameTokens.concat(aliasTokens);

    let score = 0;

    // 1. Direct exact or prefix matches on name & aliases
    if (nameNorm === queryNorm || fullNorm === queryNorm) {
      score = Math.max(score, 1000);
    } else if (aliasNorms.includes(queryNorm)) {
      score = Math.max(score, 950);
    }

    if (nameNorm.startsWith(queryNorm)) {
      score = Math.max(score, 820);
    }
    if (nameTokens.includes(queryNorm)) {
      score = Math.max(score, 900);
    }
    if (aliasTokens.includes(queryNorm)) {
      score = Math.max(score, 860);
    }

    // Word starts with query (e.g. "paneer" in "Low fat paneer", "egg" in "Egg, whole")
    for (let i = 0; i < nameTokens.length; i++) {
      if (nameTokens[i].startsWith(queryNorm)) {
        score = Math.max(score, i === 0 ? 810 : 730);
      }
    }
    for (let i = 0; i < aliasNorms.length; i++) {
      if (aliasNorms[i].startsWith(queryNorm)) {
        score = Math.max(score, 690);
      }
    }
    for (let i = 0; i < aliasTokens.length; i++) {
      if (aliasTokens[i].startsWith(queryNorm)) {
        score = Math.max(score, 660);
      }
    }

    // Substring match
    if (fullNorm.includes(queryNorm)) {
      score = Math.max(score, 540);
    }
    if (aliasNorms.some((a) => a.includes(queryNorm))) {
      score = Math.max(score, 480);
    }

    // Multi-word query: every token matches some token or substring
    if (queryTokens.length > 1) {
      let matchedAll = true;
      let tokenSum = 0;
      for (let i = 0; i < queryTokens.length; i++) {
        const qt = queryTokens[i];
        const qtDedup = dedupChars(qt);
        let bestTok = 0;
        for (let j = 0; j < allTokens.length; j++) {
          const t = allTokens[j];
          if (t === qt) bestTok = Math.max(bestTok, 120);
          else if (t.startsWith(qt)) bestTok = Math.max(bestTok, 100);
          else if (t.includes(qt)) bestTok = Math.max(bestTok, 75);
          else if (qt.length >= 3 && dedupChars(t) === qtDedup) bestTok = Math.max(bestTok, 85);
          else if (qt.length >= 3) {
            const maxD = qt.length >= 7 ? 2 : 1;
            const d = levenshtein(qt, t, maxD);
            if (d <= maxD) bestTok = Math.max(bestTok, 70 - d * 20);
          }
        }
        if (bestTok === 0) {
          matchedAll = false;
          break;
        }
        tokenSum += bestTok;
      }
      if (matchedAll) {
        score = Math.max(score, 420 + Math.min(350, tokenSum));
      }
    }

    // Misspelling / double-letter tolerance (single-word or full query >= 3 chars)
    if (score === 0 && queryNorm.length >= 3) {
      const maxDist = queryNorm.length >= 7 ? 2 : 1;
      for (let i = 0; i < allTokens.length; i++) {
        const tok = allTokens[i];
        if (tok.length < 2) continue;
        const tokDedup = dedupChars(tok);
        if (tokDedup === queryDedup) {
          score = Math.max(score, i < nameTokens.length ? 430 : 390);
          continue;
        }
        if (tokDedup.startsWith(queryDedup) && queryDedup.length >= 3) {
          score = Math.max(score, i < nameTokens.length ? 360 : 320);
          continue;
        }
        const d = levenshtein(queryNorm, tok, maxDist);
        if (d <= maxDist) {
          const base = i < nameTokens.length ? 310 : 270;
          score = Math.max(score, base - d * 60);
        } else if (queryDedup.length >= 3) {
          const dd = levenshtein(queryDedup, tokDedup, 1);
          if (dd <= 1) {
            score = Math.max(score, i < nameTokens.length ? 260 : 220);
          }
        }
      }
    }

    // Slight tiebreaker preferring shorter/core names when scores match
    if (score > 0) {
      score += Math.max(0, 30 - food.name.length) * 0.2;
    }

    return score;
  }

  function searchFoods(query) {
    const qNorm = normalizeText(query);
    if (!qNorm) return [];
    const qTokens = qNorm.split(' ').filter(Boolean);
    const qDedup = dedupChars(qNorm);
    const foods = getAllFoods();

    const scored = [];
    for (let i = 0; i < foods.length; i++) {
      const s = scoreFoodMatch(foods[i], qNorm, qTokens, qDedup);
      if (s > 0) scored.push({ food: foods[i], score: s });
    }

    scored.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.food.name.localeCompare(b.food.name);
    });

    return scored.map((x) => x.food);
  }

  /* ==================== DAY & MEAL MUTATIONS ==================== */
  function getDayRecord(dateKey, createIfMissing) {
    if (!state.days[dateKey] && createIfMissing) {
      state.days[dateKey] = { date: dateKey, meals: [] };
    }
    return state.days[dateKey] || null;
  }

  function getTodayMeals() {
    const day = getDayRecord(currentTodayKey, false);
    return day ? day.meals : [];
  }

  function pruneEmptyDay(dateKey) {
    const day = state.days[dateKey];
    if (day && (!day.meals || day.meals.length === 0)) {
      delete state.days[dateKey];
    }
  }

  function createMealInToday(name) {
    const day = getDayRecord(currentTodayKey, true);
    const cleanName = String(name || '').trim() || `Meal ${day.meals.length + 1}`;
    const meal = {
      id: uid('m'),
      name: cleanName,
      expanded: true,
      items: []
    };
    day.meals.push(meal);
    saveState();
    return meal;
  }

  function addSnapshotItemToMeal(mealId, food, qty, unit) {
    const day = getDayRecord(currentTodayKey, true);
    const meal = day.meals.find((m) => m.id === mealId);
    if (!meal) return null;

    const unitGrams = safeNum(unit.grams);
    const grams = safeNum(qty) * unitGrams;
    const snapshot = {
      id: uid('i'),
      foodId: food.id,
      name: food.name,
      stateLabel: getFoodStateLabel(food),
      source: food.source,
      quantity: safeNum(qty),
      unitLabel: unit.label,
      unitGrams,
      gramNote: unit.gramNote || '',
      grams,
      per100g: {
        kcal: safeNum(food.per100g.kcal),
        protein: safeNum(food.per100g.protein),
        carbs: safeNum(food.per100g.carbs),
        fat: safeNum(food.per100g.fat),
        fiber: safeNum(food.per100g.fiber)
      },
      addedAt: Date.now()
    };

    meal.items.push(snapshot);
    meal.expanded = true;
    saveState();
    return snapshot;
  }

  function cloneSnapshotItems(items) {
    return (items || []).map((item) => ({
      ...item,
      id: uid('i'),
      per100g: { ...item.per100g },
      addedAt: Date.now()
    }));
  }

  /* ==================== UI FEEDBACK (TOAST, DIALOG, SHEET) ==================== */
  function showToast(message) {
    const region = document.getElementById('toastRegion');
    if (!region) return;
    region.innerHTML = `<div class="toast">${esc(message)}</div>`;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      region.innerHTML = '';
    }, 2600);
  }

  function openSheet(title, renderFn, onCleanup) {
    const overlay = document.getElementById('sheetOverlay');
    const titleEl = document.getElementById('sheetTitle');
    const bodyEl = document.getElementById('sheetBody');
    if (!overlay || !titleEl || !bodyEl) return;

    if (typeof activeSheetCleanup === 'function') {
      activeSheetCleanup();
      activeSheetCleanup = null;
    }

    titleEl.textContent = title;
    bodyEl.innerHTML = '';
    renderFn(bodyEl);
    activeSheetCleanup = onCleanup || null;

    overlay.hidden = false;
    document.body.classList.add('modal-open');
    bodyEl.scrollTop = 0;
  }

  function closeSheet() {
    const overlay = document.getElementById('sheetOverlay');
    const bodyEl = document.getElementById('sheetBody');
    if (!overlay || overlay.hidden) return;

    if (typeof activeSheetCleanup === 'function') {
      activeSheetCleanup();
      activeSheetCleanup = null;
    }
    overlay.hidden = true;
    if (bodyEl) bodyEl.innerHTML = '';
    const dialogOverlay = document.getElementById('dialogOverlay');
    if (!dialogOverlay || dialogOverlay.hidden) {
      document.body.classList.remove('modal-open');
    }
  }

  function openConfirmDialog({ title, message, confirmLabel = 'Confirm', cancelLabel = 'Cancel', destructive = false }) {
    return new Promise((resolve) => {
      const overlay = document.getElementById('dialogOverlay');
      const titleEl = document.getElementById('dialogTitle');
      const msgEl = document.getElementById('dialogMessage');
      const inputWrap = document.getElementById('dialogInputWrap');
      const actionsEl = document.getElementById('dialogActions');

      titleEl.textContent = title;
      msgEl.textContent = message;
      inputWrap.hidden = true;

      actionsEl.innerHTML = `
        <button type="button" class="dialog-btn" data-dialog-action="cancel">${esc(cancelLabel)}</button>
        <button type="button" class="dialog-btn ${destructive ? 'danger' : 'primary'}" data-dialog-action="confirm">${esc(confirmLabel)}</button>
      `;

      const finish = (val) => {
        overlay.hidden = true;
        actionsEl.innerHTML = '';
        dialogResolve = null;
        const sheetOverlay = document.getElementById('sheetOverlay');
        if (!sheetOverlay || sheetOverlay.hidden) {
          document.body.classList.remove('modal-open');
        }
        resolve(val);
      };

      dialogResolve = finish;
      actionsEl.querySelector('[data-dialog-action="cancel"]').addEventListener('click', () => finish(false));
      actionsEl.querySelector('[data-dialog-action="confirm"]').addEventListener('click', () => finish(true));

      overlay.hidden = false;
      document.body.classList.add('modal-open');
    });
  }

  function openInputDialog({ title, message, defaultValue = '', placeholder = '', confirmLabel = 'Save' }) {
    return new Promise((resolve) => {
      const overlay = document.getElementById('dialogOverlay');
      const titleEl = document.getElementById('dialogTitle');
      const msgEl = document.getElementById('dialogMessage');
      const inputWrap = document.getElementById('dialogInputWrap');
      const inputEl = document.getElementById('dialogInput');
      const errorEl = document.getElementById('dialogInputError');
      const actionsEl = document.getElementById('dialogActions');

      titleEl.textContent = title;
      msgEl.textContent = message || '';
      inputWrap.hidden = false;
      inputEl.value = defaultValue;
      inputEl.placeholder = placeholder;
      errorEl.hidden = true;
      errorEl.textContent = '';

      actionsEl.innerHTML = `
        <button type="button" class="dialog-btn" data-dialog-action="cancel">Cancel</button>
        <button type="button" class="dialog-btn primary" data-dialog-action="confirm">${esc(confirmLabel)}</button>
      `;

      const finish = (val) => {
        overlay.hidden = true;
        inputWrap.hidden = true;
        actionsEl.innerHTML = '';
        inputEl.onkeydown = null;
        dialogResolve = null;
        const sheetOverlay = document.getElementById('sheetOverlay');
        if (!sheetOverlay || sheetOverlay.hidden) {
          document.body.classList.remove('modal-open');
        }
        resolve(val);
      };

      const trySubmit = () => {
        const val = inputEl.value.trim();
        if (!val) {
          errorEl.textContent = 'Please enter a name.';
          errorEl.hidden = false;
          inputEl.focus();
          return;
        }
        finish(val);
      };

      dialogResolve = () => finish(null);
      actionsEl.querySelector('[data-dialog-action="cancel"]').addEventListener('click', () => finish(null));
      actionsEl.querySelector('[data-dialog-action="confirm"]').addEventListener('click', trySubmit);
      inputEl.onkeydown = (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          trySubmit();
        }
      };

      overlay.hidden = false;
      document.body.classList.add('modal-open');
      setTimeout(() => {
        inputEl.focus();
        inputEl.select();
      }, 40);
    });
  }

  /* ==================== SUMMARY CARD TEMPLATE ==================== */
  function renderSummaryCardHtml(totals, showTargets) {
    const share = calcMacroShare(totals);
    const targets = state.settings.targets;

    let kcalNoteHtml = '';
    if (showTargets && targets.kcal > 0) {
      const diff = targets.kcal - totals.kcal;
      if (diff >= 0) {
        kcalNoteHtml = `<div class="kcal-target-note tabular">${esc(fmtKcal(diff))} left of ${esc(fmtKcal(targets.kcal))}</div>`;
      } else {
        kcalNoteHtml = `<div class="kcal-target-note over tabular">Over by ${esc(fmtKcal(Math.abs(diff)))}</div>`;
      }
    }

    const macroRow = (key, label, colorClass) => {
      const val = totals[key];
      let remHtml = '';
      if (showTargets && targets[key] > 0) {
        const diff = targets[key] - val;
        if (diff >= 0) {
          remHtml = `<span class="macro-rem tabular">${esc(fmtMacro(diff))}g left</span>`;
        } else {
          remHtml = `<span class="macro-rem over tabular">+${esc(fmtMacro(Math.abs(diff)))}g</span>`;
        }
      }
      return `
        <div class="macro-stat">
          <span class="macro-label ${colorClass}">${label}</span>
          <span class="macro-val tabular">${esc(fmtMacro(val))}g</span>
          ${remHtml}
        </div>
      `;
    };

    const pW = share.hasData ? share.protein.toFixed(1) : '0';
    const cW = share.hasData ? share.carbs.toFixed(1) : '0';
    const fW = share.hasData ? share.fat.toFixed(1) : '0';

    const legendText = share.hasData
      ? `<span class="color-protein">Protein ${Math.round(share.protein)}%</span>
         <span class="color-carbs">Carbs ${Math.round(share.carbs)}%</span>
         <span class="color-fat">Fat ${Math.round(share.fat)}%</span>`
      : `<span>Add foods to see macro calorie split</span>`;

    return `
      <div class="card summary-card">
        <div class="summary-top">
          <div class="kcal-block">
            <span class="kcal-value tabular">${esc(fmtKcal(totals.kcal))}</span>
            <span class="kcal-unit">kcal</span>
          </div>
          ${kcalNoteHtml}
        </div>
        <div class="macro-grid">
          ${macroRow('protein', 'Protein', 'color-protein')}
          ${macroRow('carbs', 'Carbs', 'color-carbs')}
          ${macroRow('fat', 'Fat', 'color-fat')}
          ${macroRow('fiber', 'Fiber', 'color-fiber')}
        </div>
        <div class="macro-bar-wrap">
          <div class="macro-bar" role="img" aria-label="Calorie share from protein, carbs, and fat">
            <div class="macro-bar-seg seg-protein" style="width:${pW}%"></div>
            <div class="macro-bar-seg seg-carbs" style="width:${cW}%"></div>
            <div class="macro-bar-seg seg-fat" style="width:${fW}%"></div>
          </div>
          <div class="macro-bar-legend tabular">${legendText}</div>
        </div>
      </div>
    `;
  }

  /* ==================== RENDER TODAY TAB ==================== */
  function renderToday() {
    const dateLabel = document.getElementById('todayDateLabel');
    const summaryMount = document.getElementById('todaySummaryMount');
    const mealsMount = document.getElementById('todayMealsMount');
    if (!dateLabel || !summaryMount || !mealsMount) return;

    dateLabel.textContent = formatDisplayDate(currentTodayKey);

    const meals = getTodayMeals();
    const totals = sumMealsMacros(meals);
    summaryMount.innerHTML = renderSummaryCardHtml(totals, state.settings.targetsEnabled);

    if (meals.length === 0) {
      mealsMount.innerHTML = `
        <div class="card empty-card">
          <h2 class="empty-title">No meals logged yet</h2>
          <p class="empty-desc">Create a meal or search the Foods tab to start tracking today's macros.</p>
          <div class="empty-actions">
            <button type="button" class="btn btn-primary" data-today-empty="add-meal">Add meal</button>
            <button type="button" class="btn btn-tinted" data-today-empty="browse-foods">Browse foods</button>
          </div>
        </div>
      `;
      return;
    }

    const prevScrollTop = mealsMount.scrollTop;

    mealsMount.innerHTML = meals
      .map((meal) => {
        const mt = sumItemListMacros(meal.items);
        const itemCount = meal.items.length;
        const countLabel = itemCount === 1 ? '1 item' : `${itemCount} items`;

        const itemsHtml =
          itemCount === 0
            ? `<div class="meal-empty-note">No ingredients yet. Tap "+ Add food" below.</div>`
            : `<ul class="meal-items-list">${meal.items
                .map((item) => {
                  const im = calcItemMacros(item.per100g, item.grams);
                  const qtyDisplay = formatGramEquivalent(
                    item.quantity,
                    item.unitLabel,
                    item.unitGrams,
                    item.gramNote
                  );
                  const itemDisplayName = item.stateLabel
                    ? `${item.name} (${item.stateLabel})`
                    : item.name;
                  return `
                    <li class="meal-item-row">
                      <button type="button" class="meal-item-btn" data-edit-item="${esc(item.id)}" data-meal-id="${esc(meal.id)}">
                        <div class="meal-item-info">
                          <div class="meal-item-name">${esc(itemDisplayName)}</div>
                          <div class="meal-item-qty tabular">${esc(qtyDisplay)}</div>
                        </div>
                        <div class="meal-item-macros tabular">
                          <div class="meal-item-kcal">${esc(fmtKcal(im.kcal))} kcal</div>
                          <div class="meal-item-sub">
                            <span class="color-protein">P ${esc(fmtMacro(im.protein))}</span>
                            <span class="color-carbs">C ${esc(fmtMacro(im.carbs))}</span>
                            <span class="color-fat">F ${esc(fmtMacro(im.fat))}</span>
                            <span class="color-fiber">Fib ${esc(fmtMacro(im.fiber))}</span>
                          </div>
                        </div>
                      </button>
                    </li>
                  `;
                })
                .join('')}</ul>`;

        return `
          <article class="card meal-card ${meal.expanded ? 'expanded' : ''}" data-meal-card="${esc(meal.id)}">
            <button type="button" class="meal-header" data-toggle-meal="${esc(meal.id)}" aria-expanded="${meal.expanded ? 'true' : 'false'}">
              <div class="meal-header-left">
                <div class="meal-title-row">
                  <h2 class="meal-name">${esc(meal.name)}</h2>
                  <span class="meal-item-count">${esc(countLabel)}</span>
                </div>
                <div class="meal-macro-line tabular">
                  <span class="color-protein">P ${esc(fmtMacro(mt.protein))}g</span>
                  <span class="color-carbs">C ${esc(fmtMacro(mt.carbs))}g</span>
                  <span class="color-fat">F ${esc(fmtMacro(mt.fat))}g</span>
                  <span class="color-fiber">Fib ${esc(fmtMacro(mt.fiber))}g</span>
                </div>
              </div>
              <div class="meal-header-right">
                <span class="meal-kcal tabular">${esc(fmtKcal(mt.kcal))}<small>kcal</small></span>
                <svg class="chevron" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <polyline points="9 18 15 12 9 6"></polyline>
                </svg>
              </div>
            </button>

            <div class="meal-body" ${meal.expanded ? '' : 'hidden'}>
              ${itemsHtml}
              <div class="meal-footer">
                <button type="button" class="meal-action-link" data-meal-action="add-food" data-meal-id="${esc(meal.id)}">+ Add food</button>
                <button type="button" class="meal-action-link subtle" data-meal-action="rename" data-meal-id="${esc(meal.id)}">Rename</button>
                <button type="button" class="meal-action-link subtle" data-meal-action="favourite" data-meal-id="${esc(meal.id)}">Save favourite</button>
                <button type="button" class="meal-action-link danger" data-meal-action="delete" data-meal-id="${esc(meal.id)}">Delete</button>
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    mealsMount.scrollTop = prevScrollTop;
  }

  /* ==================== RENDER FOODS TAB ==================== */
  const SORT_LABELS = {
    default: 'Default',
    'protein-dense': 'Most protein per kcal',
    'protein-high': 'Highest protein',
    'fiber-high': 'Highest fiber',
    'carbs-low': 'Lowest carbs',
    'carbs-high': 'Highest carbs',
    'fat-low': 'Lowest fat',
    'fat-high': 'Highest fat',
    'kcal-low': 'Lowest calories',
    'kcal-high': 'Highest calories'
  };

  function getProteinPer100Kcal(food) {
    const kcal = safeNum(food.per100g.kcal);
    const protein = safeNum(food.per100g.protein);
    if (kcal <= 0 || protein <= 0) return -1;
    return (protein / kcal) * 100;
  }

  function sortFoodsList(list, sortKey) {
    if (!sortKey || sortKey === 'default') return list;
    const copy = list.slice();
    copy.sort((a, b) => {
      const pa = a.per100g;
      const pb = b.per100g;
      let diff = 0;
      if (sortKey === 'protein-dense') {
        diff = getProteinPer100Kcal(b) - getProteinPer100Kcal(a);
        if (diff === 0) diff = safeNum(pb.protein) - safeNum(pa.protein);
      } else if (sortKey === 'protein-high') {
        diff = safeNum(pb.protein) - safeNum(pa.protein);
      } else if (sortKey === 'fiber-high') {
        diff = safeNum(pb.fiber) - safeNum(pa.fiber);
      } else if (sortKey === 'carbs-low') {
        diff = safeNum(pa.carbs) - safeNum(pb.carbs);
      } else if (sortKey === 'carbs-high') {
        diff = safeNum(pb.carbs) - safeNum(pa.carbs);
      } else if (sortKey === 'fat-low') {
        diff = safeNum(pa.fat) - safeNum(pb.fat);
      } else if (sortKey === 'fat-high') {
        diff = safeNum(pb.fat) - safeNum(pa.fat);
      } else if (sortKey === 'kcal-low') {
        diff = safeNum(pa.kcal) - safeNum(pb.kcal);
      } else if (sortKey === 'kcal-high') {
        diff = safeNum(pb.kcal) - safeNum(pa.kcal);
      }
      if (diff !== 0) return diff;
      return a.name.localeCompare(b.name);
    });
    return copy;
  }

  function renderFoodRowHtml(food, sortKey) {
    const stateLabel = getFoodStateLabel(food);
    const p = food.per100g;
    const tagParts = [];
    if (food.isCustom) {
      tagParts.push('<span class="label-tag">custom</span>');
    } else if (food.isOverridden) {
      tagParts.push('<span class="label-tag">edited label</span>');
    } else if (food.checkLabel) {
      tagParts.push('<span class="label-tag">label</span>');
    }

    let rightValHtml = `<div class="food-row-kcal">${esc(fmtKcal(p.kcal))}</div><div class="food-row-per">kcal / 100g</div>`;
    let showKcalInMeta = false;

    if (sortKey === 'protein-dense') {
      const pPer100Kcal = getProteinPer100Kcal(food);
      const valText = pPer100Kcal > 0 ? `${fmtMacro(pPer100Kcal)}g` : '0g';
      rightValHtml = `<div class="food-row-kcal color-protein">${esc(valText)}</div><div class="food-row-per">P / 100 kcal</div>`;
      showKcalInMeta = true;
    } else if (sortKey === 'protein-high') {
      rightValHtml = `<div class="food-row-kcal color-protein">${esc(fmtMacro(p.protein))}g</div><div class="food-row-per">protein / 100g</div>`;
      showKcalInMeta = true;
    } else if (sortKey === 'fiber-high') {
      rightValHtml = `<div class="food-row-kcal color-fiber">${esc(fmtMacro(p.fiber))}g</div><div class="food-row-per">fiber / 100g</div>`;
      showKcalInMeta = true;
    } else if (sortKey === 'carbs-high' || sortKey === 'carbs-low') {
      rightValHtml = `<div class="food-row-kcal color-carbs">${esc(fmtMacro(p.carbs))}g</div><div class="food-row-per">carbs / 100g</div>`;
      showKcalInMeta = true;
    } else if (sortKey === 'fat-high' || sortKey === 'fat-low') {
      rightValHtml = `<div class="food-row-kcal color-fat">${esc(fmtMacro(p.fat))}g</div><div class="food-row-per">fat / 100g</div>`;
      showKcalInMeta = true;
    }

    return `
      <li class="food-row">
        <button type="button" class="food-row-btn" data-open-food="${esc(food.id)}">
          <div class="food-row-main">
            <div class="food-row-title">
              ${esc(food.name)} <span class="food-state-text">(${esc(stateLabel)})</span>
            </div>
            <div class="food-row-meta tabular">
              ${showKcalInMeta ? `<span>${esc(fmtKcal(p.kcal))} kcal</span><span class="meta-sep">·</span>` : ''}
              <span class="color-protein">P ${esc(fmtMacro(p.protein))}</span>
              <span class="color-carbs">C ${esc(fmtMacro(p.carbs))}</span>
              <span class="color-fat">F ${esc(fmtMacro(p.fat))}</span>
              <span class="color-fiber">Fib ${esc(fmtMacro(p.fiber))}</span>
              <span class="meta-sep">·</span>
              <span>${esc(food.source)}</span>
              ${tagParts.length ? `<span class="meta-sep">·</span>${tagParts.join('')}` : ''}
            </div>
          </div>
          <div class="food-row-right tabular">
            ${rightValHtml}
          </div>
        </button>
      </li>
    `;
  }

  function renderFoods() {
    const countLabel = document.getElementById('foodsCountLabel');
    const stripEl = document.getElementById('categoryStrip');
    const mountEl = document.getElementById('foodsListMount');
    const clearBtn = document.getElementById('clearSearchBtn');
    const sortSelect = document.getElementById('foodSortSelect');
    const sortBtnWrap = document.getElementById('sortBtnWrap');
    const banner = document.getElementById('targetMealBanner');
    const bannerText = document.getElementById('targetMealBannerText');
    if (!mountEl || !stripEl) return;

    if (sortSelect && sortSelect.value !== selectedSort) {
      sortSelect.value = selectedSort;
    }
    if (sortBtnWrap) {
      sortBtnWrap.classList.toggle('active', selectedSort !== 'default');
    }

    const allFoods = getAllFoods();
    if (countLabel) {
      countLabel.textContent = `${allFoods.length} foods · offline database`;
    }

    // Target meal banner
    const targetMeal = targetMealId ? getTodayMeals().find((m) => m.id === targetMealId) : null;
    if (targetMeal && banner && bannerText) {
      banner.hidden = false;
      bannerText.textContent = `Adding foods to "${targetMeal.name}"`;
    } else if (banner) {
      targetMealId = null;
      banner.hidden = true;
    }

    const q = searchQuery.trim();
    if (clearBtn) clearBtn.hidden = !q;

    if (q) {
      stripEl.hidden = true;
      const rawMatches = searchFoods(q);
      if (rawMatches.length === 0) {
        mountEl.innerHTML = `
          <div class="card empty-card">
            <h2 class="empty-title">No food found</h2>
            <p class="empty-desc">No match for "${esc(q)}". Try another spelling or add it as a custom food.</p>
            <div class="empty-actions">
              <button type="button" class="btn btn-primary" data-add-custom-prefill="${esc(q)}">Add custom food</button>
            </div>
          </div>
        `;
        return;
      }

      const matches = sortFoodsList(rawMatches, selectedSort);
      const countText = matches.length === 1 ? '1 result' : `${matches.length} results`;
      const sortSuffix =
        selectedSort !== 'default' ? ` · ${SORT_LABELS[selectedSort] || ''}` : '';
      const headingHtml =
        selectedSort !== 'default'
          ? `<div class="section-heading-row"><h2 class="section-heading">${esc(countText + sortSuffix)}</h2><button type="button" class="sort-reset-btn" data-reset-sort="1">Reset</button></div>`
          : `<h2 class="section-heading">${esc(countText)}</h2>`;
      mountEl.innerHTML = `
        ${headingHtml}
        <div class="card">
          <ul class="food-list">${matches.map((f) => renderFoodRowHtml(f, selectedSort)).join('')}</ul>
        </div>
      `;
      return;
    }

    // Browse mode
    stripEl.hidden = false;
    const catNames = ['All'].concat(BASE_CATEGORIES);
    stripEl.innerHTML = catNames
      .map(
        (cat) => `
        <button type="button" class="cat-tab ${selectedCategory === cat ? 'active' : ''}" role="tab" aria-selected="${selectedCategory === cat ? 'true' : 'false'}" data-select-cat="${esc(cat)}">
          ${esc(cat)}
        </button>
      `
      )
      .join('');

    if (selectedSort !== 'default') {
      const filtered =
        selectedCategory === 'All'
          ? allFoods
          : allFoods.filter((f) => f.category === selectedCategory);
      const sorted = sortFoodsList(filtered, selectedSort);
      const scopeLabel = selectedCategory === 'All' ? 'All foods' : selectedCategory;
      const sortLabel = SORT_LABELS[selectedSort] || selectedSort;
      mountEl.innerHTML = `
        <div class="section-heading-row">
          <h2 class="section-heading">${esc(scopeLabel)} · ${esc(sortLabel)} (${sorted.length})</h2>
          <button type="button" class="sort-reset-btn" data-reset-sort="1">Reset</button>
        </div>
        <div class="card">
          <ul class="food-list">${sorted.map((f) => renderFoodRowHtml(f, selectedSort)).join('')}</ul>
        </div>
      `;
      return;
    }

    const groupsToShow = selectedCategory === 'All' ? BASE_CATEGORIES : [selectedCategory];
    const sections = [];

    for (let i = 0; i < groupsToShow.length; i++) {
      const cat = groupsToShow[i];
      const items = allFoods.filter((f) => f.category === cat);
      if (items.length === 0) continue;
      sections.push(`
        <h2 class="section-heading">${esc(cat)} (${items.length})</h2>
        <div class="card">
          <ul class="food-list">${items.map((f) => renderFoodRowHtml(f, 'default')).join('')}</ul>
        </div>
      `);
    }

    mountEl.innerHTML = sections.join('');
  }

  /* ==================== RENDER HISTORY TAB ==================== */
  function renderHistory() {
    const mount = document.getElementById('historyListMount');
    if (!mount) return;

    const pastKeys = Object.keys(state.days)
      .filter((k) => k < currentTodayKey && state.days[k] && Array.isArray(state.days[k].meals) && state.days[k].meals.length > 0)
      .sort((a, b) => (a < b ? 1 : -1));

    if (pastKeys.length === 0) {
      mount.innerHTML = `
        <div class="card empty-card">
          <h2 class="empty-title">No past days yet</h2>
          <p class="empty-desc">Your logged days appear here automatically after midnight as saved snapshots.</p>
        </div>
      `;
      return;
    }

    mount.innerHTML = `
      <div class="card">
        <ul class="food-list">
          ${pastKeys
            .map((dateKey) => {
              const day = state.days[dateKey];
              const totals = sumMealsMacros(day.meals);
              const mealCount = day.meals.length;
              const mealText = mealCount === 1 ? '1 meal' : `${mealCount} meals`;
              return `
                <li class="history-row">
                  <button type="button" class="history-row-btn" data-open-history-day="${esc(dateKey)}">
                    <div>
                      <div class="history-date">${esc(formatShortDate(dateKey))}</div>
                      <div class="history-macros tabular">
                        <span>${esc(mealText)}</span>
                        <span class="color-protein">P ${esc(fmtMacro(totals.protein))}g</span>
                        <span class="color-carbs">C ${esc(fmtMacro(totals.carbs))}g</span>
                        <span class="color-fat">F ${esc(fmtMacro(totals.fat))}g</span>
                        <span class="color-fiber">Fib ${esc(fmtMacro(totals.fiber))}g</span>
                      </div>
                    </div>
                    <div class="history-right">
                      <span class="meal-kcal tabular">${esc(fmtKcal(totals.kcal))}<small>kcal</small></span>
                      <svg class="chevron" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <polyline points="9 18 15 12 9 6"></polyline>
                      </svg>
                    </div>
                  </button>
                </li>
              `;
            })
            .join('')}
        </ul>
      </div>
    `;
  }

  /* ==================== FOOD DETAIL & ADD-TO-MEAL SHEET ==================== */
  function openFoodDetailSheet(foodId) {
    const food = getFoodById(foodId);
    if (!food) return;

    const units = Array.isArray(food.units) && food.units.length > 0
      ? food.units
      : [{ label: 'g', grams: 1 }];

    // Pick a helpful default quantity (100 if unit is g/ml, else 1)
    const defaultUnitIdx = 0;
    const defaultQty = units[defaultUnitIdx].grams === 1 ? '100' : '1';

    openSheet(getFoodDisplayName(food), (body) => {
      const meals = getTodayMeals();
      const defaultMealSelection =
        targetMealId && meals.some((m) => m.id === targetMealId)
          ? targetMealId
          : meals.length > 0
          ? meals[meals.length - 1].id
          : '__new__';

      const p = food.per100g;

      let labelNoticeHtml = '';
      if (food.checkLabel) {
        labelNoticeHtml = `
          <div class="notice-box">
            <strong>Check pack label</strong> — nutrition varies by brand.${food.isOverridden ? ' Currently using your saved label values.' : ''}
            <div class="notice-actions">
              <button type="button" class="inline-btn" id="editLabelBtn">Edit label values</button>
              ${food.isOverridden ? '<button type="button" class="inline-btn danger" id="resetLabelBtn">Reset to default</button>' : ''}
            </div>
          </div>
        `;
      } else if (food.isCustom) {
        labelNoticeHtml = `
          <div class="notice-box">
            Custom food saved on this device. Editing or deleting it never changes past days.
            <div class="notice-actions">
              <button type="button" class="inline-btn" id="editCustomBtn">Edit food</button>
              <button type="button" class="inline-btn danger" id="deleteCustomBtn">Delete food</button>
            </div>
          </div>
        `;
      }

      const mealOptionsHtml = meals
        .map(
          (m) =>
            `<option value="${esc(m.id)}" ${m.id === defaultMealSelection ? 'selected' : ''}>${esc(m.name)}</option>`
        )
        .join('');

      body.innerHTML = `
        <div class="sheet-group">
          <p class="sheet-kicker">${esc(food.category)} · ${esc(food.source)}</p>
          <div class="per100-strip tabular" aria-label="Macros per 100 grams">
            <div class="per100-cell"><strong>${esc(fmtKcal(p.kcal))}</strong><span>kcal</span></div>
            <div class="per100-cell"><strong class="color-protein">${esc(fmtMacro(p.protein))}g</strong><span>Protein</span></div>
            <div class="per100-cell"><strong class="color-carbs">${esc(fmtMacro(p.carbs))}g</strong><span>Carbs</span></div>
            <div class="per100-cell"><strong class="color-fat">${esc(fmtMacro(p.fat))}g</strong><span>Fat</span></div>
            <div class="per100-cell"><strong class="color-fiber">${esc(fmtMacro(p.fiber))}g</strong><span>Fiber</span></div>
          </div>
          <p class="gram-hint" style="text-align:center;margin-top:8px;">Values per 100 g</p>
        </div>

        ${labelNoticeHtml}

        <div class="sheet-group">
          <div class="qty-grid">
            <div class="field-row">
              <label class="field-label" for="fdQty">Quantity</label>
              <input type="text" inputmode="decimal" id="fdQty" class="field-input tabular" value="${esc(defaultQty)}" autocomplete="off" />
            </div>
            <div class="field-row">
              <label class="field-label" for="fdUnit">Unit</label>
              <select id="fdUnit" class="field-select">
                ${units
                  .map(
                    (u, idx) =>
                      `<option value="${idx}">${esc(u.label)}${u.grams !== 1 ? ` (${fmtMacro(u.grams)} g${u.gramNote ? ' ' + u.gramNote : ''})` : ''}</option>`
                  )
                  .join('')}
              </select>
            </div>
          </div>
          <p class="gram-hint tabular" id="fdGramHint"></p>
          <p class="field-error" id="fdError" hidden></p>
        </div>

        <div class="live-preview-card" id="fdLivePreview"></div>

        <div class="sheet-group">
          <div class="field-row">
            <label class="field-label" for="fdMealSelect">Add to meal</label>
            <select id="fdMealSelect" class="field-select">
              ${mealOptionsHtml}
              <option value="__new__" ${defaultMealSelection === '__new__' ? 'selected' : ''}>+ Create new meal</option>
            </select>
          </div>
          <div class="field-row" id="fdNewMealWrap" ${defaultMealSelection === '__new__' ? '' : 'hidden'}>
            <label class="field-label" for="fdNewMealName">New meal name</label>
            <input type="text" id="fdNewMealName" class="field-input" placeholder="e.g. Breakfast, Lunch, Shake" value="${esc(`Meal ${meals.length + 1}`)}" />
          </div>
        </div>

        <button type="button" class="btn btn-primary btn-full" id="fdAddBtn">Add to meal</button>
      `;

      const qtyInput = body.querySelector('#fdQty');
      const unitSelect = body.querySelector('#fdUnit');
      const gramHint = body.querySelector('#fdGramHint');
      const errorEl = body.querySelector('#fdError');
      const previewEl = body.querySelector('#fdLivePreview');
      const mealSelect = body.querySelector('#fdMealSelect');
      const newMealWrap = body.querySelector('#fdNewMealWrap');
      const newMealName = body.querySelector('#fdNewMealName');
      const addBtn = body.querySelector('#fdAddBtn');

      const updateLive = () => {
        const unit = units[Number(unitSelect.value)] || units[0];
        const check = validateQuantityValue(qtyInput.value, unit.grams);
        if (!check.valid) {
          gramHint.textContent = '';
          errorEl.textContent = check.message;
          errorEl.hidden = false;
          previewEl.innerHTML = `
            <div class="live-preview-top">
              <span class="sheet-kicker" style="margin:0;">For this serving</span>
              <span class="live-preview-kcal tabular">— kcal</span>
            </div>
          `;
          return null;
        }

        errorEl.hidden = true;
        gramHint.textContent = formatGramEquivalent(check.qty, unit.label, unit.grams, unit.gramNote);
        const m = calcItemMacros(food.per100g, check.grams);
        previewEl.innerHTML = `
          <div class="live-preview-top">
            <span class="sheet-kicker" style="margin:0;">For this serving</span>
            <span class="live-preview-kcal tabular">${esc(fmtKcal(m.kcal))} kcal</span>
          </div>
          <div class="macro-grid" style="margin-top:8px;padding-top:10px;">
            <div class="macro-stat"><span class="macro-label color-protein">Protein</span><span class="macro-val tabular">${esc(fmtMacro(m.protein))}g</span></div>
            <div class="macro-stat"><span class="macro-label color-carbs">Carbs</span><span class="macro-val tabular">${esc(fmtMacro(m.carbs))}g</span></div>
            <div class="macro-stat"><span class="macro-label color-fat">Fat</span><span class="macro-val tabular">${esc(fmtMacro(m.fat))}g</span></div>
            <div class="macro-stat"><span class="macro-label color-fiber">Fiber</span><span class="macro-val tabular">${esc(fmtMacro(m.fiber))}g</span></div>
          </div>
        `;
        return { qty: check.qty, unit };
      };

      qtyInput.addEventListener('input', updateLive);
      unitSelect.addEventListener('change', () => {
        const unit = units[Number(unitSelect.value)] || units[0];
        // Helpful ergonomics: switch 100 -> 1 or 1 -> 100 only if unchanged default
        if (unit.grams === 1 && qtyInput.value.trim() === '1') {
          qtyInput.value = '100';
        } else if (unit.grams !== 1 && qtyInput.value.trim() === '100') {
          qtyInput.value = '1';
        }
        updateLive();
      });

      mealSelect.addEventListener('change', () => {
        newMealWrap.hidden = mealSelect.value !== '__new__';
      });

      addBtn.addEventListener('click', () => {
        const res = updateLive();
        if (!res) {
          qtyInput.focus();
          return;
        }
        let mealId = mealSelect.value;
        let mealName = '';
        if (mealId === '__new__') {
          const created = createMealInToday(newMealName.value);
          mealId = created.id;
          mealName = created.name;
        } else {
          const found = getTodayMeals().find((m) => m.id === mealId);
          mealName = found ? found.name : 'Meal';
        }

        addSnapshotItemToMeal(mealId, food, res.qty, res.unit);
        renderToday();
        closeSheet();
        showToast(`Added ${food.name} to ${mealName}`);
      });

      // Label editing & reset
      const editLabelBtn = body.querySelector('#editLabelBtn');
      if (editLabelBtn) {
        editLabelBtn.addEventListener('click', () => openEditLabelSheet(food.id));
      }
      const resetLabelBtn = body.querySelector('#resetLabelBtn');
      if (resetLabelBtn) {
        resetLabelBtn.addEventListener('click', async () => {
          const ok = await openConfirmDialog({
            title: 'Reset to default?',
            message: `Restore standard per-100 g values for ${food.name}? Past days will not change.`,
            confirmLabel: 'Reset',
            destructive: true
          });
          if (!ok) return;
          delete state.labelOverrides[food.id];
          saveState();
          renderFoods();
          showToast('Reset to default values');
          openFoodDetailSheet(food.id);
        });
      }

      // Custom food edit & delete
      const editCustomBtn = body.querySelector('#editCustomBtn');
      if (editCustomBtn) {
        editCustomBtn.addEventListener('click', () => openCustomFoodSheet({ existingFood: food }));
      }
      const deleteCustomBtn = body.querySelector('#deleteCustomBtn');
      if (deleteCustomBtn) {
        deleteCustomBtn.addEventListener('click', async () => {
          const ok = await openConfirmDialog({
            title: 'Delete custom food?',
            message: `Delete "${food.name}" from your food list? Meals already logged will keep their saved macros.`,
            confirmLabel: 'Delete',
            destructive: true
          });
          if (!ok) return;
          state.customFoods = state.customFoods.filter((cf) => cf.id !== food.id);
          saveState();
          renderFoods();
          closeSheet();
          showToast('Custom food deleted');
        });
      }

      updateLive();
    });
  }

  /* ==================== EDIT LABEL OVERRIDE SHEET ==================== */
  function openEditLabelSheet(foodId) {
    const food = getFoodById(foodId);
    if (!food) return;

    openSheet(`Edit label · ${food.name}`, (body) => {
      const p = food.per100g;
      body.innerHTML = `
        <div class="sheet-group">
          <p class="settings-note" style="margin-bottom:12px;">
            Enter the per-100 g values from your pack label. This only updates future entries — past days stay unchanged.
          </p>
          <div class="macro-inputs-grid">
            <div class="field-row">
              <label class="field-label" for="ovKcal">Calories (kcal)</label>
              <input type="text" inputmode="decimal" id="ovKcal" class="field-input tabular" value="${esc(fmtMacro(p.kcal))}" />
            </div>
            <div class="field-row">
              <label class="field-label" for="ovProtein">Protein (g)</label>
              <input type="text" inputmode="decimal" id="ovProtein" class="field-input tabular" value="${esc(fmtMacro(p.protein))}" />
            </div>
            <div class="field-row">
              <label class="field-label" for="ovCarbs">Carbs (g)</label>
              <input type="text" inputmode="decimal" id="ovCarbs" class="field-input tabular" value="${esc(fmtMacro(p.carbs))}" />
            </div>
            <div class="field-row">
              <label class="field-label" for="ovFat">Fat (g)</label>
              <input type="text" inputmode="decimal" id="ovFat" class="field-input tabular" value="${esc(fmtMacro(p.fat))}" />
            </div>
            <div class="field-row">
              <label class="field-label" for="ovFiber">Fiber (g)</label>
              <input type="text" inputmode="decimal" id="ovFiber" class="field-input tabular" value="${esc(fmtMacro(p.fiber))}" />
            </div>
          </div>
          <p class="field-error" id="ovError" hidden></p>
        </div>

        <div class="sheet-btn-stack">
          <button type="button" class="btn btn-primary btn-full" id="saveOvBtn">Save label values</button>
          ${food.isOverridden ? '<button type="button" class="btn btn-danger btn-full" id="resetOvBtn">Reset to default</button>' : ''}
        </div>
      `;

      body.querySelector('#saveOvBtn').addEventListener('click', () => {
        const kcal = parseDecimalInput(body.querySelector('#ovKcal').value);
        const protein = parseDecimalInput(body.querySelector('#ovProtein').value);
        const carbs = parseDecimalInput(body.querySelector('#ovCarbs').value);
        const fat = parseDecimalInput(body.querySelector('#ovFat').value);
        const fiber = parseDecimalInput(body.querySelector('#ovFiber').value);
        const err = body.querySelector('#ovError');

        if ([kcal, protein, carbs, fat, fiber].some((n) => !Number.isFinite(n) || n < 0)) {
          err.textContent = 'Enter 0 or a positive number for all five macros.';
          err.hidden = false;
          return;
        }
        if (kcal > 1000 || protein > 100 || carbs > 100 || fat > 100 || fiber > 100) {
          err.textContent = 'Per-100 g macros cannot exceed 100 g (or 1000 kcal).';
          err.hidden = false;
          return;
        }

        state.labelOverrides[food.id] = {
          per100g: { kcal, protein, carbs, fat, fiber }
        };
        saveState();
        renderFoods();
        showToast('Saved pack label values');
        openFoodDetailSheet(food.id);
      });

      const resetBtn = body.querySelector('#resetOvBtn');
      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          delete state.labelOverrides[food.id];
          saveState();
          renderFoods();
          showToast('Reset to default values');
          openFoodDetailSheet(food.id);
        });
      }
    });
  }

  /* ==================== ADD / EDIT CUSTOM FOOD SHEET ==================== */
  function openCustomFoodSheet({ prefillName = '', existingFood = null } = {}) {
    const isEdit = Boolean(existingFood);
    const extraUnit =
      existingFood && Array.isArray(existingFood.units)
        ? existingFood.units.find((u) => u.grams !== 1)
        : null;

    openSheet(isEdit ? 'Edit custom food' : 'Add custom food', (body) => {
      body.innerHTML = `
        <div class="sheet-group">
          <div class="field-row">
            <label class="field-label" for="cfName">Food name</label>
            <input type="text" id="cfName" class="field-input" placeholder="e.g. Homemade protein laddoo" value="${esc(isEdit ? existingFood.name : prefillName)}" />
          </div>
          <div class="qty-grid">
            <div class="field-row">
              <label class="field-label" for="cfCategory">Category</label>
              <select id="cfCategory" class="field-select">
                ${BASE_CATEGORIES.map(
                  (c) => `<option value="${esc(c)}" ${(isEdit ? existingFood.category : 'Others') === c ? 'selected' : ''}>${esc(c)}</option>`
                ).join('')}
              </select>
            </div>
            <div class="field-row">
              <label class="field-label" for="cfState">State</label>
              <select id="cfState" class="field-select">
                ${['ready-to-eat', 'cooked', 'raw', 'dry']
                  .map(
                    (s) => `<option value="${esc(s)}" ${(isEdit ? existingFood.state : 'ready-to-eat') === s ? 'selected' : ''}>${esc(s)}</option>`
                  )
                  .join('')}
              </select>
            </div>
          </div>
          <div class="field-row">
            <label class="field-label" for="cfAliases">Other names / aliases (optional, comma-separated)</label>
            <input type="text" id="cfAliases" class="field-input" placeholder="e.g. laddu, energy ball" value="${esc(isEdit ? (existingFood.aliases || []).join(', ') : '')}" />
          </div>
        </div>

        <div class="sheet-group">
          <p class="sheet-kicker">Nutrition per 100 g</p>
          <div class="macro-inputs-grid">
            <div class="field-row">
              <label class="field-label" for="cfKcal">Calories (kcal)</label>
              <input type="text" inputmode="decimal" id="cfKcal" class="field-input tabular" value="${esc(isEdit ? fmtMacro(existingFood.per100g.kcal) : '')}" placeholder="0" />
            </div>
            <div class="field-row">
              <label class="field-label" for="cfProtein">Protein (g)</label>
              <input type="text" inputmode="decimal" id="cfProtein" class="field-input tabular" value="${esc(isEdit ? fmtMacro(existingFood.per100g.protein) : '')}" placeholder="0" />
            </div>
            <div class="field-row">
              <label class="field-label" for="cfCarbs">Carbs (g)</label>
              <input type="text" inputmode="decimal" id="cfCarbs" class="field-input tabular" value="${esc(isEdit ? fmtMacro(existingFood.per100g.carbs) : '')}" placeholder="0" />
            </div>
            <div class="field-row">
              <label class="field-label" for="cfFat">Fat (g)</label>
              <input type="text" inputmode="decimal" id="cfFat" class="field-input tabular" value="${esc(isEdit ? fmtMacro(existingFood.per100g.fat) : '')}" placeholder="0" />
            </div>
            <div class="field-row">
              <label class="field-label" for="cfFiber">Fiber (g)</label>
              <input type="text" inputmode="decimal" id="cfFiber" class="field-input tabular" value="${esc(isEdit ? fmtMacro(existingFood.per100g.fiber) : '0')}" placeholder="0" />
            </div>
          </div>
        </div>

        <div class="sheet-group">
          <p class="sheet-kicker">Optional serving unit (in addition to grams)</p>
          <div class="qty-grid">
            <div class="field-row">
              <label class="field-label" for="cfUnitLabel">Unit name</label>
              <input type="text" id="cfUnitLabel" class="field-input" placeholder="e.g. piece, scoop" value="${esc(extraUnit ? extraUnit.label : '')}" />
            </div>
            <div class="field-row">
              <label class="field-label" for="cfUnitGrams">Weight (g)</label>
              <input type="text" inputmode="decimal" id="cfUnitGrams" class="field-input tabular" placeholder="e.g. 30" value="${esc(extraUnit ? fmtMacro(extraUnit.grams) : '')}" />
            </div>
          </div>
          <p class="field-error" id="cfError" hidden></p>
        </div>

        <button type="button" class="btn btn-primary btn-full" id="saveCustomFoodBtn">${isEdit ? 'Save changes' : 'Save custom food'}</button>
      `;

      body.querySelector('#saveCustomFoodBtn').addEventListener('click', () => {
        const name = body.querySelector('#cfName').value.trim();
        const category = body.querySelector('#cfCategory').value;
        const stateVal = body.querySelector('#cfState').value;
        const aliasesRaw = body.querySelector('#cfAliases').value;
        const kcal = parseDecimalInput(body.querySelector('#cfKcal').value);
        const protein = parseDecimalInput(body.querySelector('#cfProtein').value);
        const carbs = parseDecimalInput(body.querySelector('#cfCarbs').value);
        const fat = parseDecimalInput(body.querySelector('#cfFat').value);
        const fiberRaw = body.querySelector('#cfFiber').value.trim();
        const fiber = fiberRaw === '' ? 0 : parseDecimalInput(fiberRaw);
        const unitLabel = body.querySelector('#cfUnitLabel').value.trim();
        const unitGramsRaw = body.querySelector('#cfUnitGrams').value.trim();
        const err = body.querySelector('#cfError');

        if (!name) {
          err.textContent = 'Enter a name for the food.';
          err.hidden = false;
          return;
        }
        if ([kcal, protein, carbs, fat, fiber].some((n) => !Number.isFinite(n) || n < 0)) {
          err.textContent = 'Enter 0 or a positive number for calories, protein, carbs, fat, and fiber.';
          err.hidden = false;
          return;
        }
        if (kcal > 1000 || protein > 100 || carbs > 100 || fat > 100 || fiber > 100) {
          err.textContent = 'Per-100 g values cannot exceed 100 g (or 1000 kcal).';
          err.hidden = false;
          return;
        }

        const units = [];
        if (unitLabel || unitGramsRaw) {
          const ug = parseDecimalInput(unitGramsRaw);
          if (!unitLabel || !Number.isFinite(ug) || ug <= 0 || ug > 5000) {
            err.textContent = 'For the optional serving unit, enter both a unit name and weight in grams (greater than 0).';
            err.hidden = false;
            return;
          }
          units.push({ label: unitLabel, grams: ug });
        }
        units.push({ label: 'g', grams: 1 });

        const aliases = aliasesRaw
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

        if (isEdit) {
          const idx = state.customFoods.findIndex((f) => f.id === existingFood.id);
          if (idx >= 0) {
            state.customFoods[idx] = {
              ...state.customFoods[idx],
              name,
              category,
              state: stateVal,
              stateLabel: stateVal,
              aliases,
              per100g: { kcal, protein, carbs, fat, fiber },
              units
            };
          }
          saveState();
          renderFoods();
          showToast('Custom food updated');
          openFoodDetailSheet(existingFood.id);
        } else {
          const newFood = {
            id: uid('custom'),
            name,
            aliases,
            category,
            state: stateVal,
            stateLabel: stateVal,
            per100g: { kcal, protein, carbs, fat, fiber },
            source: 'Custom food',
            checkLabel: false,
            isCustom: true,
            units
          };
          state.customFoods.push(newFood);
          saveState();
          renderFoods();
          showToast('Custom food saved');
          openFoodDetailSheet(newFood.id);
        }
      });
    });
  }

  /* ==================== EDIT INGREDIENT IN MEAL SHEET ==================== */
  function openEditIngredientSheet(mealId, itemId) {
    const meal = getTodayMeals().find((m) => m.id === mealId);
    if (!meal) return;
    const item = meal.items.find((i) => i.id === itemId);
    if (!item) return;

    // Build available unit list: include item's saved unit + current food's units + grams
    const units = [{ label: item.unitLabel, grams: item.unitGrams, gramNote: item.gramNote || '' }];
    const linkedFood = item.foodId ? getFoodById(item.foodId) : null;
    if (linkedFood && Array.isArray(linkedFood.units)) {
      linkedFood.units.forEach((u) => {
        const exists = units.some(
          (x) => x.label.toLowerCase() === u.label.toLowerCase() && x.grams === u.grams
        );
        if (!exists) units.push({ label: u.label, grams: u.grams, gramNote: u.gramNote || '' });
      });
    }
    if (!units.some((u) => u.grams === 1 && u.label.toLowerCase() === 'g')) {
      units.push({ label: 'g', grams: 1, gramNote: '' });
    }

    const displayName = item.stateLabel ? `${item.name} (${item.stateLabel})` : item.name;

    openSheet('Edit ingredient', (body) => {
      body.innerHTML = `
        <div class="sheet-group">
          <p class="sheet-kicker" style="color:var(--text-primary);font-size:16px;margin-bottom:4px;">${esc(displayName)}</p>
          <p class="settings-note">Saved snapshot macros per 100 g: ${esc(fmtKcal(item.per100g.kcal))} kcal · P ${esc(fmtMacro(item.per100g.protein))}g · C ${esc(fmtMacro(item.per100g.carbs))}g · F ${esc(fmtMacro(item.per100g.fat))}g · Fib ${esc(fmtMacro(item.per100g.fiber))}g</p>
        </div>

        <div class="sheet-group">
          <div class="qty-grid">
            <div class="field-row">
              <label class="field-label" for="eiQty">Quantity</label>
              <input type="text" inputmode="decimal" id="eiQty" class="field-input tabular" value="${esc(fmtQuantity(item.quantity))}" autocomplete="off" />
            </div>
            <div class="field-row">
              <label class="field-label" for="eiUnit">Unit</label>
              <select id="eiUnit" class="field-select">
                ${units
                  .map(
                    (u, idx) =>
                      `<option value="${idx}" ${idx === 0 ? 'selected' : ''}>${esc(u.label)}${u.grams !== 1 ? ` (${fmtMacro(u.grams)} g${u.gramNote ? ' ' + u.gramNote : ''})` : ''}</option>`
                  )
                  .join('')}
              </select>
            </div>
          </div>
          <p class="gram-hint tabular" id="eiGramHint"></p>
          <p class="field-error" id="eiError" hidden></p>
        </div>

        <div class="live-preview-card" id="eiLivePreview"></div>

        <div class="sheet-btn-stack">
          <button type="button" class="btn btn-primary btn-full" id="eiSaveBtn">Save changes</button>
          <button type="button" class="btn btn-danger btn-full" id="eiDeleteBtn">Remove ingredient</button>
        </div>
      `;

      const qtyInput = body.querySelector('#eiQty');
      const unitSelect = body.querySelector('#eiUnit');
      const gramHint = body.querySelector('#eiGramHint');
      const errorEl = body.querySelector('#eiError');
      const previewEl = body.querySelector('#eiLivePreview');

      const updateLive = () => {
        const unit = units[Number(unitSelect.value)] || units[0];
        const check = validateQuantityValue(qtyInput.value, unit.grams);
        if (!check.valid) {
          gramHint.textContent = '';
          errorEl.textContent = check.message;
          errorEl.hidden = false;
          previewEl.innerHTML = `<div class="live-preview-top"><span class="sheet-kicker" style="margin:0;">Updated macros</span><span class="live-preview-kcal tabular">— kcal</span></div>`;
          return null;
        }
        errorEl.hidden = true;
        gramHint.textContent = formatGramEquivalent(check.qty, unit.label, unit.grams, unit.gramNote);
        const m = calcItemMacros(item.per100g, check.grams);
        previewEl.innerHTML = `
          <div class="live-preview-top">
            <span class="sheet-kicker" style="margin:0;">Updated macros</span>
            <span class="live-preview-kcal tabular">${esc(fmtKcal(m.kcal))} kcal</span>
          </div>
          <div class="macro-grid" style="margin-top:8px;padding-top:10px;">
            <div class="macro-stat"><span class="macro-label color-protein">Protein</span><span class="macro-val tabular">${esc(fmtMacro(m.protein))}g</span></div>
            <div class="macro-stat"><span class="macro-label color-carbs">Carbs</span><span class="macro-val tabular">${esc(fmtMacro(m.carbs))}g</span></div>
            <div class="macro-stat"><span class="macro-label color-fat">Fat</span><span class="macro-val tabular">${esc(fmtMacro(m.fat))}g</span></div>
            <div class="macro-stat"><span class="macro-label color-fiber">Fiber</span><span class="macro-val tabular">${esc(fmtMacro(m.fiber))}g</span></div>
          </div>
        `;
        return { qty: check.qty, grams: check.grams, unit };
      };

      qtyInput.addEventListener('input', updateLive);
      unitSelect.addEventListener('change', updateLive);

      body.querySelector('#eiSaveBtn').addEventListener('click', () => {
        const res = updateLive();
        if (!res) {
          qtyInput.focus();
          return;
        }
        item.quantity = res.qty;
        item.unitLabel = res.unit.label;
        item.unitGrams = res.unit.grams;
        item.gramNote = res.unit.gramNote || '';
        item.grams = res.grams;
        saveState();
        renderToday();
        closeSheet();
        showToast('Ingredient updated');
      });

      body.querySelector('#eiDeleteBtn').addEventListener('click', () => {
        meal.items = meal.items.filter((i) => i.id !== item.id);
        saveState();
        renderToday();
        closeSheet();
        showToast(`Removed ${item.name}`);
      });

      updateLive();
    });
  }

  /* ==================== FAVOURITE MEALS SHEET ==================== */
  function openFavouritesSheet() {
    let cleanupListener = null;
    openSheet(
      'Favourite meals',
      (body) => {
        let adding = false;

        const renderContent = () => {
          if (state.favorites.length === 0) {
            body.innerHTML = `
              <div class="sheet-group empty-card">
                <h3 class="empty-title">No favourite meals yet</h3>
                <p class="empty-desc" style="margin-bottom:0;">
                  Expand any meal on Today and tap "Save favourite" so you can add it again in one tap.
                </p>
              </div>
            `;
            return;
          }

          body.innerHTML = state.favorites
            .map((fav) => {
              const totals = sumItemListMacros(fav.items);
              const names = fav.items.map((i) => i.name).join(', ');
              return `
                <div class="sheet-group">
                  <div class="meal-title-row" style="justify-content:space-between;">
                    <strong style="font-size:16px;">${esc(fav.name)}</strong>
                    <span class="tabular" style="font-weight:700;">${esc(fmtKcal(totals.kcal))} kcal</span>
                  </div>
                  <div class="meal-macro-line tabular" style="margin-top:4px;">
                    <span class="color-protein">P ${esc(fmtMacro(totals.protein))}g</span>
                    <span class="color-carbs">C ${esc(fmtMacro(totals.carbs))}g</span>
                    <span class="color-fat">F ${esc(fmtMacro(totals.fat))}g</span>
                    <span class="color-fiber">Fib ${esc(fmtMacro(totals.fiber))}g</span>
                  </div>
                  <p class="settings-note" style="margin-top:6px;">${esc(names)}</p>
                  <div class="notice-actions" style="margin-top:12px;">
                    <button type="button" class="btn btn-primary" data-add-fav="${esc(fav.id)}">Add to Today</button>
                    <button type="button" class="btn btn-danger" data-del-fav="${esc(fav.id)}">Delete</button>
                  </div>
                </div>
              `;
            })
            .join('');
        };

        const onBodyClick = async (e) => {
          const addBtn = e.target.closest('[data-add-fav]');
          if (addBtn) {
            if (adding) return;
            const fav = state.favorites.find((f) => f.id === addBtn.dataset.addFav);
            if (!fav) return;
            adding = true;
            const day = getDayRecord(currentTodayKey, true);
            day.meals.push({
              id: uid('m'),
              name: fav.name,
              expanded: true,
              items: cloneSnapshotItems(fav.items)
            });
            saveState();
            renderToday();
            closeSheet();
            showToast(`Added "${fav.name}" to Today`);
            return;
          }

          const delBtn = e.target.closest('[data-del-fav]');
          if (delBtn) {
            const fav = state.favorites.find((f) => f.id === delBtn.dataset.delFav);
            if (!fav) return;
            const ok = await openConfirmDialog({
              title: 'Delete favourite?',
              message: `Remove "${fav.name}" from favourite meals?`,
              confirmLabel: 'Delete',
              destructive: true
            });
            if (!ok) return;
            state.favorites = state.favorites.filter((f) => f.id !== fav.id);
            saveState();
            renderContent();
            showToast('Favourite deleted');
          }
        };

        body.addEventListener('click', onBodyClick);
        cleanupListener = () => body.removeEventListener('click', onBodyClick);
        renderContent();
      },
      () => {
        if (cleanupListener) {
          cleanupListener();
          cleanupListener = null;
        }
      }
    );
  }

  /* ==================== HISTORY DAY DETAIL SHEET ==================== */
  function openHistoryDaySheet(dateKey) {
    const day = state.days[dateKey];
    if (!day) return;

    const totals = sumMealsMacros(day.meals);

    openSheet(formatShortDate(dateKey), (body) => {
      const mealsHtml = day.meals
        .map((meal) => {
          const mt = sumItemListMacros(meal.items);
          const rows = meal.items
            .map((item) => {
              const im = calcItemMacros(item.per100g, item.grams);
              const qtyDisplay = formatGramEquivalent(
                item.quantity,
                item.unitLabel,
                item.unitGrams,
                item.gramNote
              );
              const label = item.stateLabel ? `${item.name} (${item.stateLabel})` : item.name;
              return `
                <li class="meal-item-row">
                  <div class="meal-item-btn" style="cursor:default;">
                    <div class="meal-item-info">
                      <div class="meal-item-name">${esc(label)}</div>
                      <div class="meal-item-qty tabular">${esc(qtyDisplay)}</div>
                    </div>
                    <div class="meal-item-macros tabular">
                      <div class="meal-item-kcal">${esc(fmtKcal(im.kcal))} kcal</div>
                      <div class="meal-item-sub">
                        <span class="color-protein">P ${esc(fmtMacro(im.protein))}</span>
                        <span class="color-carbs">C ${esc(fmtMacro(im.carbs))}</span>
                        <span class="color-fat">F ${esc(fmtMacro(im.fat))}</span>
                        <span class="color-fiber">Fib ${esc(fmtMacro(im.fiber))}</span>
                      </div>
                    </div>
                  </div>
                </li>
              `;
            })
            .join('');

          return `
            <div class="sheet-group-flush">
              <div class="meal-header" style="cursor:default;">
                <div class="meal-header-left">
                  <h3 class="meal-name">${esc(meal.name)}</h3>
                  <div class="meal-macro-line tabular">
                    <span class="color-protein">P ${esc(fmtMacro(mt.protein))}g</span>
                    <span class="color-carbs">C ${esc(fmtMacro(mt.carbs))}g</span>
                    <span class="color-fat">F ${esc(fmtMacro(mt.fat))}g</span>
                    <span class="color-fiber">Fib ${esc(fmtMacro(mt.fiber))}g</span>
                  </div>
                </div>
                <span class="meal-kcal tabular">${esc(fmtKcal(mt.kcal))}<small>kcal</small></span>
              </div>
              <div class="meal-body">
                ${rows ? `<ul class="meal-items-list">${rows}</ul>` : '<div class="meal-empty-note">No items</div>'}
              </div>
            </div>
          `;
        })
        .join('');

      body.innerHTML = `
        ${renderSummaryCardHtml(totals, false)}
        ${mealsHtml}
        <div class="sheet-btn-stack" style="margin-top:16px;">
          <button type="button" class="btn btn-tinted btn-full" id="histCopyTodayBtn">Copy meals to Today</button>
          <button type="button" class="btn btn-danger btn-full" id="histDeleteDayBtn">Delete this day</button>
        </div>
      `;

      body.querySelector('#histCopyTodayBtn').addEventListener('click', async () => {
        const existing = getTodayMeals();
        if (existing.length > 0) {
          const ok = await openConfirmDialog({
            title: 'Copy meals to Today?',
            message: 'This will add these meals to Today alongside your current meals.',
            confirmLabel: 'Copy meals'
          });
          if (!ok) return;
        }
        const today = getDayRecord(currentTodayKey, true);
        day.meals.forEach((m) => {
          today.meals.push({
            id: uid('m'),
            name: m.name,
            expanded: true,
            items: cloneSnapshotItems(m.items)
          });
        });
        saveState();
        renderToday();
        closeSheet();
        switchTab('today');
        showToast('Copied meals to Today');
      });

      body.querySelector('#histDeleteDayBtn').addEventListener('click', async () => {
        const ok = await openConfirmDialog({
          title: 'Delete day?',
          message: `Permanently delete ${formatShortDate(dateKey)} and all of its meals?`,
          confirmLabel: 'Delete day',
          destructive: true
        });
        if (!ok) return;
        delete state.days[dateKey];
        saveState();
        renderHistory();
        closeSheet();
        showToast('Day deleted');
      });
    });
  }

  /* ==================== SETTINGS SHEET ==================== */
  function isStandaloneMode() {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true
    );
  }

  function openSettingsSheet() {
    openSheet('Settings', (body) => {
      const s = state.settings;
      const t = s.targets;
      const standalone = isStandaloneMode();
      const lastExportText = s.lastExportAt
        ? `Last exported: ${s.lastExportAt}`
        : 'Not exported yet';

      let installSectionHtml = '';
      if (!standalone) {
        if (deferredInstallPrompt) {
          installSectionHtml = `
            <p class="section-heading">Install app</p>
            <div class="sheet-group">
              <p class="settings-note" style="margin-bottom:10px;">Install My Meals on your home screen for quick offline access.</p>
              <button type="button" class="btn btn-primary btn-full" id="pwaInstallBtn">Install My Meals</button>
            </div>
          `;
        } else {
          installSectionHtml = `
            <p class="section-heading">Add to Home Screen (iPhone)</p>
            <div class="sheet-group">
              <p class="settings-note">
                1. Tap the <strong>Share</strong> button in Safari.<br />
                2. Scroll down and tap <strong>Add to Home Screen</strong>.<br />
                3. Open My Meals from your home screen icon.
              </p>
            </div>
          `;
        }
      }

      body.innerHTML = `
        <p class="section-heading" style="margin-top:0;">Daily targets (optional)</p>
        <div class="sheet-group-flush">
          <div class="settings-row">
            <label class="settings-row-label" for="toggleTargets">Show daily targets</label>
            <label class="ios-switch">
              <input type="checkbox" id="toggleTargets" ${s.targetsEnabled ? 'checked' : ''} />
              <span class="ios-switch-track"></span>
            </label>
          </div>
          <div id="targetsFieldsWrap" style="padding:14px 16px;border-top:1px solid var(--separator);" ${s.targetsEnabled ? '' : 'hidden'}>
            <div class="macro-inputs-grid">
              <div class="field-row">
                <label class="field-label" for="tKcal">Calories (kcal)</label>
                <input type="text" inputmode="decimal" id="tKcal" class="field-input tabular" value="${esc(fmtKcal(t.kcal))}" />
              </div>
              <div class="field-row">
                <label class="field-label" for="tProtein">Protein (g)</label>
                <input type="text" inputmode="decimal" id="tProtein" class="field-input tabular" value="${esc(fmtMacro(t.protein))}" />
              </div>
              <div class="field-row">
                <label class="field-label" for="tCarbs">Carbs (g)</label>
                <input type="text" inputmode="decimal" id="tCarbs" class="field-input tabular" value="${esc(fmtMacro(t.carbs))}" />
              </div>
              <div class="field-row">
                <label class="field-label" for="tFat">Fat (g)</label>
                <input type="text" inputmode="decimal" id="tFat" class="field-input tabular" value="${esc(fmtMacro(t.fat))}" />
              </div>
              <div class="field-row">
                <label class="field-label" for="tFiber">Fiber (g)</label>
                <input type="text" inputmode="decimal" id="tFiber" class="field-input tabular" value="${esc(fmtMacro(t.fiber))}" />
              </div>
            </div>
            <p class="field-error" id="targetsError" hidden></p>
            <button type="button" class="btn btn-primary btn-full" id="saveTargetsBtn" style="margin-top:12px;">Save targets</button>
          </div>
        </div>

        <p class="section-heading">Google Sheets sync</p>
        <div class="sheet-group">
          <p class="settings-note" style="margin-bottom:8px;">
            Sync your daily calorie and macro history to your Google Sheet macros tracker.
          </p>
          <p class="settings-note" style="margin-bottom:12px;">
            ${esc(s.sheets && s.sheets.lastSyncedAt ? `Last synced: ${s.sheets.lastSyncedAt}` : 'Not synced yet')}
          </p>
          <button type="button" class="btn btn-tinted btn-full" id="openSheetsFromSettingsBtn">Open Google Sheets sync</button>
        </div>

        <p class="section-heading">Backup & data</p>
        <div class="sheet-group">
          <p class="settings-note" style="margin-bottom:8px;">
            Safari can clear website data if you don't open an app for a while. Export a backup occasionally to keep your meal history safe.
          </p>
          <p class="settings-note" style="margin-bottom:10px;color:var(--text-primary);font-weight:500;">
            Use the home-screen app only; Safari and the installed app keep separate data.
          </p>
          <p class="settings-note" style="margin-bottom:12px;">${esc(lastExportText)}</p>
          <div class="sheet-btn-stack">
            <button type="button" class="btn btn-tinted btn-full" id="exportDataBtn">Export data (JSON)</button>
            <button type="button" class="btn btn-secondary btn-full" id="importDataBtn" style="border:1px solid var(--separator);">Import data (JSON)</button>
          </div>
        </div>

        ${installSectionHtml}

        <p class="section-heading">About</p>
        <div class="sheet-group">
          <p class="settings-note">
            My Meals stores everything only on this device. Database includes ${BASE_FOODS.length} built-in foods (${state.customFoods.length} custom).
          </p>
        </div>
      `;

      const toggle = body.querySelector('#toggleTargets');
      const wrap = body.querySelector('#targetsFieldsWrap');
      toggle.addEventListener('change', () => {
        state.settings.targetsEnabled = toggle.checked;
        wrap.hidden = !toggle.checked;
        saveState();
        renderToday();
      });

      body.querySelector('#saveTargetsBtn').addEventListener('click', () => {
        const kcal = parseDecimalInput(body.querySelector('#tKcal').value);
        const protein = parseDecimalInput(body.querySelector('#tProtein').value);
        const carbs = parseDecimalInput(body.querySelector('#tCarbs').value);
        const fat = parseDecimalInput(body.querySelector('#tFat').value);
        const fiber = parseDecimalInput(body.querySelector('#tFiber').value);
        const err = body.querySelector('#targetsError');

        if ([kcal, protein, carbs, fat, fiber].some((n) => !Number.isFinite(n) || n < 0)) {
          err.textContent = 'Enter 0 or a positive number for each target.';
          err.hidden = false;
          return;
        }
        err.hidden = true;
        state.settings.targets = { kcal, protein, carbs, fat, fiber };
        saveState();
        renderToday();
        showToast('Daily targets saved');
      });

      const openSheetsBtn = body.querySelector('#openSheetsFromSettingsBtn');
      if (openSheetsBtn) {
        openSheetsBtn.addEventListener('click', () => openSheetsSyncSheet());
      }

      body.querySelector('#exportDataBtn').addEventListener('click', exportBackupJson);
      body.querySelector('#importDataBtn').addEventListener('click', () => {
        const input = document.getElementById('importFileInput');
        if (input) {
          input.value = '';
          input.click();
        }
      });

      const installBtn = body.querySelector('#pwaInstallBtn');
      if (installBtn && deferredInstallPrompt) {
        installBtn.addEventListener('click', async () => {
          try {
            await deferredInstallPrompt.prompt();
            await deferredInstallPrompt.userChoice;
          } catch (_) {
            // Ignore prompt dismissal errors
          }
          deferredInstallPrompt = null;
          closeSheet();
        });
      }
    });
  }

  /* ==================== GOOGLE SHEETS ONE-TAP SYNC SHEET ==================== */
  function getSheetsSettings() {
    if (!state.settings.sheets || typeof state.settings.sheets !== 'object') {
      state.settings.sheets = {
        spreadsheetId: '',
        sheetTitle: '',
        includeToday: false,
        lastSyncedAt: null
      };
    }
    if (typeof state.settings.sheets.spreadsheetId !== 'string') {
      state.settings.sheets.spreadsheetId = '';
    }
    if (typeof state.settings.sheets.sheetTitle !== 'string') {
      state.settings.sheets.sheetTitle = '';
    }
    if (typeof state.settings.sheets.includeToday !== 'boolean') {
      state.settings.sheets.includeToday = false;
    }
    return state.settings.sheets;
  }

  function buildDaySyncEntries(includeToday) {
    const keys = Object.keys(state.days)
      .filter((k) => {
        if (!includeToday && k >= currentTodayKey) return false;
        const d = state.days[k];
        return d && Array.isArray(d.meals) && d.meals.length > 0;
      })
      .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

    return keys.map((dateKey) => {
      const day = state.days[dateKey];
      const totals = sumMealsMacros(day.meals);
      const mealNames = day.meals
        .map((m) => String(m.name || '').trim())
        .filter(Boolean)
        .join(', ');
      return {
        date: dateKey,
        kcal: Math.round(safeNum(totals.kcal)),
        protein: round1(totals.protein),
        carbs: round1(totals.carbs),
        fat: round1(totals.fat),
        fiber: round1(totals.fiber),
        mealsSummary: mealNames
      };
    });
  }

  function formatSyncTimestamp() {
    try {
      return new Intl.DateTimeFormat('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit'
      }).format(new Date());
    } catch (_) {
      return getLocalDateKey();
    }
  }

  function csvEscape(val) {
    const s = String(val ?? '');
    if (/[",\n\r]/.test(s)) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  }

  function exportHistoryCsv(includeToday) {
    const entries = buildDaySyncEntries(includeToday);
    if (entries.length === 0) {
      showToast('No logged days to export');
      return;
    }
    const header = ['Date', 'Calories (kcal)', 'Protein (g)', 'Carbs (g)', 'Fat (g)', 'Fiber (g)', 'Meals'];
    const rows = [header].concat(
      entries.map((d) => [d.date, d.kcal, d.protein, d.carbs, d.fat, d.fiber, d.mealsSummary])
    );
    const csv = rows.map((r) => r.map(csvEscape).join(',')).join('\r\n');
    try {
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `my-meals-history-${getLocalDateKey()}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(`Exported ${entries.length} day(s) as CSV`);
    } catch (_) {
      showToast('Could not export CSV');
    }
  }

  function renderGoogleSignInButtonHtml(disabled, labelText) {
    return `
      <button type="button" class="gsi-material-button" id="gsiSignInBtn" ${disabled ? 'disabled' : ''}>
        <div class="gsi-material-button-state"></div>
        <div class="gsi-material-button-content-wrapper">
          <div class="gsi-material-button-icon">
            <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" xmlns:xlink="http://www.w3.org/1999/xlink" style="display: block;">
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
              <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
              <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
              <path fill="none" d="M0 0h48v48H0z"></path>
            </svg>
          </div>
          <span class="gsi-material-button-contents">${esc(labelText || 'Sign in with Google')}</span>
          <span style="display: none;">Sign in with Google</span>
        </div>
      </button>
    `;
  }

  function openSheetsSyncSheet() {
    const api = window.MY_MEALS_SHEETS;
    if (!api) {
      showToast('Google Sheets sync is unavailable right now');
      return;
    }

    const sheetsCfg = getSheetsSettings();
    let isClosed = false;
    let isSigningIn = false;
    let isLoadingMeta = false;
    let isSyncing = false;
    let showChangeSheet = false;
    let sheetMeta = null;
    let statusMsg = '';
    let statusIsError = false;
    let statusIsSuccess = false;
    let unsubAuth = null;

    openSheet(
      'Sync to Google Sheet',
      (body) => {
        const loadMeta = async (rawInput) => {
          const id = api.parseSpreadsheetId(rawInput !== undefined ? rawInput : sheetsCfg.spreadsheetId);
          if (!id) {
            statusMsg = 'Paste a valid Google Sheet link or Spreadsheet ID.';
            statusIsError = true;
            statusIsSuccess = false;
            sheetMeta = null;
            renderContent();
            return;
          }

          const changedSheet = id !== sheetsCfg.spreadsheetId;
          sheetsCfg.spreadsheetId = id;
          if (changedSheet) sheetsCfg.sheetTitle = '';
          saveState();

          isLoadingMeta = true;
          statusMsg = '';
          statusIsError = false;
          statusIsSuccess = false;
          renderContent();

          try {
            const meta = await api.fetchSpreadsheetMeta(id);
            if (isClosed) return;
            sheetMeta = meta;
            showChangeSheet = false;
            if (meta.sheets.length > 0) {
              const hasSaved = meta.sheets.some((s) => s.title === sheetsCfg.sheetTitle);
              if (!hasSaved) {
                sheetsCfg.sheetTitle = meta.recommendedTab || meta.sheets[0].title;
                saveState();
              }
            }
            statusMsg = '';
          } catch (err) {
            if (isClosed) return;
            sheetMeta = null;
            statusMsg = err && err.message ? err.message : 'Could not load your Google Sheet.';
            statusIsError = true;
            statusIsSuccess = false;
          } finally {
            isLoadingMeta = false;
            if (!isClosed) renderContent();
          }
        };

        const renderContent = () => {
          if (isClosed) return;
          const authState = api.getAuthState();
          const entries = buildDaySyncEntries(sheetsCfg.includeToday);
          const pastCount = entries.filter((e) => e.date < currentTodayKey).length;
          const hasTodayEntry = entries.some((e) => e.date === currentTodayKey);
          const todayHasMeals = getTodayMeals().length > 0;

          let readySummary = 'No history days logged yet.';
          if (entries.length > 0) {
            if (pastCount > 0 && hasTodayEntry) {
              readySummary = `${entries.length} days ready (${pastCount} history + Today)`;
            } else if (hasTodayEntry) {
              readySummary = "Today's meals ready to sync (1 day)";
            } else {
              readySummary = pastCount === 1 ? '1 history day ready to sync' : `${pastCount} history days ready to sync`;
            }
          } else if (todayHasMeals && !sheetsCfg.includeToday) {
            readySummary = 'No past history days yet — turn on "Also include Today" to sync today now.';
          }

          const statusHtml = statusMsg
            ? `<p class="${statusIsError ? 'field-error' : statusIsSuccess ? 'sheets-status-note success' : 'sheets-status-note'}">${esc(statusMsg)}</p>`
            : '';

          // Step 1: Not signed in yet — clean minimal one-tap sign-in view
          if (!authState.signedIn) {
            body.innerHTML = `
              <div class="sheet-group">
                <p class="settings-note" style="margin-bottom:14px;">
                  Sign in with Google to sync your meal history directly to your Google Sheet. Your sheet link stays saved only on this device, and your sheet's existing script and formulas stay untouched.
                </p>
                ${renderGoogleSignInButtonHtml(isSigningIn, isSigningIn ? 'Connecting...' : 'Sign in with Google')}
                ${statusHtml}
              </div>

              <div class="sheet-group">
                <p class="settings-note" style="margin-bottom:10px;">${esc(readySummary)}</p>
                <button type="button" class="btn btn-secondary btn-full" id="sheetsExportCsvBtn" style="border:1px solid var(--separator);" ${entries.length > 0 ? '' : 'disabled'}>
                  Export History (CSV)
                </button>
              </div>
            `;

            const signInBtn = body.querySelector('#gsiSignInBtn');
            if (signInBtn) {
              signInBtn.addEventListener('click', async () => {
                if (isSigningIn) return;
                isSigningIn = true;
                statusMsg = '';
                statusIsError = false;
                statusIsSuccess = false;
                renderContent();
                try {
                  await api.googleSignIn();
                  if (isClosed) return;
                  isSigningIn = false;
                  renderContent();
                  if (sheetsCfg.spreadsheetId) {
                    await loadMeta(sheetsCfg.spreadsheetId);
                  }
                } catch (err) {
                  isSigningIn = false;
                  if (isClosed) return;
                  statusMsg = err && err.message ? err.message : 'Google Sign-In failed.';
                  statusIsError = true;
                  statusIsSuccess = false;
                  renderContent();
                }
              });
            }

            const exportCsvBtn = body.querySelector('#sheetsExportCsvBtn');
            if (exportCsvBtn) {
              exportCsvBtn.addEventListener('click', () => exportHistoryCsv(sheetsCfg.includeToday));
            }
            return;
          }

          // Step 2: Signed in — clean one-tap sync view
          let sheetCardContent = '';
          if (isLoadingMeta) {
            sheetCardContent = `<p class="sheets-status-note" style="margin-top:0;">Loading your Google Sheet tabs...</p>`;
          } else if (sheetMeta && sheetMeta.sheets.length > 0) {
            sheetCardContent = `
              <div class="sheets-connected-bar">
                <span class="sheets-connected-title">${esc(sheetMeta.title)}</span>
                <button type="button" class="sheets-link-btn" id="sheetsToggleChangeBtn" ${isSyncing ? 'disabled' : ''}>${showChangeSheet ? 'Hide' : 'Change sheet'}</button>
              </div>
              <div class="field-row">
                <label class="field-label" for="sheetsTabSelect">Sheet tab</label>
                <select id="sheetsTabSelect" class="field-select" ${isSyncing ? 'disabled' : ''}>
                  ${sheetMeta.sheets
                    .map(
                      (s) =>
                        `<option value="${esc(s.title)}" ${s.title === sheetsCfg.sheetTitle ? 'selected' : ''}>${esc(s.title)}</option>`
                    )
                    .join('')}
                </select>
              </div>
              <div class="sheets-tab-actions">
                <button type="button" class="sheets-link-btn" id="sheetsRefreshTabsBtn" ${isSyncing ? 'disabled' : ''}>Refresh</button>
                <button type="button" class="sheets-link-btn" id="sheetsCreateTabBtn" ${isSyncing ? 'disabled' : ''}>+ New "My Meals History" tab</button>
              </div>
            `;
          } else if (sheetsCfg.spreadsheetId) {
            sheetCardContent = `
              <div class="sheets-connected-bar">
                <span class="sheets-connected-title">Google Sheet</span>
                <button type="button" class="sheets-link-btn" id="sheetsRetryLoadBtn">Retry</button>
              </div>
            `;
          } else {
            sheetCardContent = `
              <p class="settings-note" style="margin-bottom:8px;">
                Paste your Google Sheet link once below (saved only on this device, never in GitHub).
              </p>
            `;
          }

          const changeSheetHtml =
            showChangeSheet || (!isLoadingMeta && !sheetMeta)
              ? `
                <div class="field-row" ${sheetMeta || sheetsCfg.spreadsheetId ? 'style="margin-top:10px;padding-top:10px;border-top:1px solid var(--separator);"' : ''}>
                  <label class="field-label" for="sheetsIdInput">Google Sheet URL or ID</label>
                  <div class="sheets-url-row">
                    <input
                      type="text"
                      id="sheetsIdInput"
                      class="field-input"
                      value="${esc(sheetsCfg.spreadsheetId)}"
                      placeholder="https://docs.google.com/spreadsheets/d/..."
                      autocomplete="off"
                      spellcheck="false"
                    />
                    <button type="button" class="btn btn-tinted" id="sheetsLoadBtn" ${isLoadingMeta || isSyncing ? 'disabled' : ''}>Load</button>
                  </div>
                </div>
              `
              : '';

          const canSync =
            !isLoadingMeta &&
            !isSyncing &&
            Boolean(sheetMeta) &&
            Boolean(sheetsCfg.sheetTitle) &&
            entries.length > 0;

          body.innerHTML = `
            <div class="sheet-group">
              ${sheetCardContent}
              ${changeSheetHtml}
              ${statusHtml}
            </div>

            <div class="sheet-group-flush">
              <div class="settings-row">
                <label class="settings-row-label" for="sheetsIncludeToday">Also include Today</label>
                <label class="ios-switch">
                  <input type="checkbox" id="sheetsIncludeToday" ${sheetsCfg.includeToday ? 'checked' : ''} ${isSyncing ? 'disabled' : ''} />
                  <span class="ios-switch-track"></span>
                </label>
              </div>
              <div style="padding:10px 16px 12px;border-top:1px solid var(--separator);">
                <p class="settings-note">${esc(readySummary)}</p>
                <p class="settings-note" style="margin-top:3px;">
                  ${esc(sheetsCfg.lastSyncedAt ? `Last synced: ${sheetsCfg.lastSyncedAt}` : 'Matches existing dates automatically; leaves formulas & scripts untouched.')}
                </p>
              </div>
            </div>

            <button type="button" class="btn btn-primary btn-full" id="sheetsSyncNowBtn" ${canSync ? '' : 'disabled'}>
              ${isSyncing ? 'Syncing...' : sheetsCfg.includeToday ? 'Sync History & Today' : 'Sync History Now'}
            </button>

            <div class="sheets-footer-meta">
              <span class="sheets-account-email">${esc(authState.user.email || authState.user.displayName || 'Connected')}</span>
              <div style="display:flex;gap:10px;flex-shrink:0;">
                <button type="button" class="sheets-link-btn" id="sheetsExportCsvBtn" ${entries.length > 0 ? '' : 'disabled'}>CSV</button>
                <button type="button" class="sheets-link-btn danger" id="sheetsSignOutBtn" ${isSyncing ? 'disabled' : ''}>Sign out</button>
              </div>
            </div>
          `;

          const toggleChangeBtn = body.querySelector('#sheetsToggleChangeBtn');
          if (toggleChangeBtn) {
            toggleChangeBtn.addEventListener('click', () => {
              showChangeSheet = !showChangeSheet;
              renderContent();
            });
          }

          const retryLoadBtn = body.querySelector('#sheetsRetryLoadBtn');
          if (retryLoadBtn) {
            retryLoadBtn.addEventListener('click', () => loadMeta(sheetsCfg.spreadsheetId));
          }

          const idInput = body.querySelector('#sheetsIdInput');
          const loadBtn = body.querySelector('#sheetsLoadBtn');
          if (loadBtn) {
            loadBtn.addEventListener('click', () => loadMeta(idInput ? idInput.value : sheetsCfg.spreadsheetId));
          }

          const tabSelect = body.querySelector('#sheetsTabSelect');
          if (tabSelect) {
            tabSelect.addEventListener('change', () => {
              sheetsCfg.sheetTitle = tabSelect.value;
              saveState();
              statusMsg = '';
              statusIsError = false;
              statusIsSuccess = false;
            });
          }

          const refreshBtn = body.querySelector('#sheetsRefreshTabsBtn');
          if (refreshBtn) {
            refreshBtn.addEventListener('click', () => loadMeta(sheetsCfg.spreadsheetId));
          }

          const createTabBtn = body.querySelector('#sheetsCreateTabBtn');
          if (createTabBtn) {
            createTabBtn.addEventListener('click', async () => {
              if (!sheetMeta || isSyncing) return;
              const newTabName = await openInputDialog({
                title: 'New sheet tab',
                message: `Create a new tab inside "${sheetMeta.title}" for your My Meals history?`,
                defaultValue: 'My Meals History',
                placeholder: 'Tab name',
                confirmLabel: 'Create tab'
              });
              if (!newTabName) return;

              const confirmed = await openConfirmDialog({
                title: 'Create new tab?',
                message: `Add a new tab named "${newTabName}" to "${sheetMeta.title}" in Google Sheets?`,
                confirmLabel: 'Create tab'
              });
              if (!confirmed) return;

              isLoadingMeta = true;
              statusMsg = '';
              statusIsError = false;
              statusIsSuccess = false;
              renderContent();
              try {
                const created = await api.createSheetTab(sheetMeta.spreadsheetId, newTabName);
                sheetsCfg.sheetTitle = created.title;
                saveState();
                await loadMeta(sheetMeta.spreadsheetId);
                showToast(`Created tab "${created.title}"`);
              } catch (err) {
                isLoadingMeta = false;
                statusMsg = err && err.message ? err.message : 'Could not create tab.';
                statusIsError = true;
                renderContent();
              }
            });
          }

          const includeTodayToggle = body.querySelector('#sheetsIncludeToday');
          if (includeTodayToggle) {
            includeTodayToggle.addEventListener('change', () => {
              sheetsCfg.includeToday = includeTodayToggle.checked;
              saveState();
              renderContent();
            });
          }

          const syncNowBtn = body.querySelector('#sheetsSyncNowBtn');
          if (syncNowBtn) {
            syncNowBtn.addEventListener('click', async () => {
              if (isSyncing || !sheetMeta || !sheetsCfg.sheetTitle) return;
              const daysToSync = buildDaySyncEntries(sheetsCfg.includeToday);
              if (daysToSync.length === 0) {
                showToast('No logged days to sync yet');
                return;
              }

              isSyncing = true;
              statusMsg = 'Checking sheet layout...';
              statusIsError = false;
              statusIsSuccess = false;
              renderContent();

              try {
                const plan = await api.inspectSheetAndPlanSync(
                  sheetMeta.spreadsheetId,
                  sheetsCfg.sheetTitle,
                  daysToSync
                );
                if (isClosed) return;

                if (plan.status === 'no-matching-headers') {
                  isSyncing = false;
                  statusMsg = `Couldn't find Date + macro columns on "${sheetsCfg.sheetTitle}". Pick your macros log tab above, or tap "+ New My Meals History tab" to sync cleanly without touching other tabs.`;
                  statusIsError = true;
                  statusIsSuccess = false;
                  renderContent();
                  return;
                }

                // Mandatory explicit user confirmation before mutating Google Sheets data
                const actionParts = [];
                if (plan.needsHeader) {
                  actionParts.push('write a header row');
                }
                if (plan.updates.length > 0) {
                  actionParts.push(
                    `update ${plan.updates.length} existing date ${plan.updates.length === 1 ? 'row' : 'rows'}`
                  );
                }
                if (plan.appends.length > 0) {
                  actionParts.push(
                    `add ${plan.appends.length} new ${plan.appends.length === 1 ? 'day' : 'days'}`
                  );
                }

                const summarySentence = actionParts.join(' and ');
                const colsNote =
                  plan.detectedLabels && plan.detectedLabels.length
                    ? ` Columns: ${plan.detectedLabels.join(', ')}.`
                    : '';

                const confirmed = await openConfirmDialog({
                  title: 'Update Google Sheet?',
                  message: `This will ${summarySentence} in "${sheetMeta.title}" → "${sheetsCfg.sheetTitle}".${colsNote} Other columns, formulas, and scripts stay untouched.`,
                  confirmLabel: 'Sync now'
                });

                if (!confirmed) {
                  isSyncing = false;
                  statusMsg = '';
                  renderContent();
                  return;
                }

                statusMsg = 'Updating Google Sheet...';
                renderContent();

                const result = await api.executeSyncPlan(plan);
                if (isClosed) return;

                sheetsCfg.lastSyncedAt = formatSyncTimestamp();
                saveState();

                isSyncing = false;
                const doneParts = [];
                if (result.updatedCount > 0) doneParts.push(`${result.updatedCount} updated`);
                if (result.appendedCount > 0) doneParts.push(`${result.appendedCount} added`);
                statusMsg = `Synced to "${sheetsCfg.sheetTitle}" (${doneParts.join(', ') || 'up to date'}).`;
                statusIsError = false;
                statusIsSuccess = true;
                renderContent();
                showToast('Synced to Google Sheet');
              } catch (err) {
                isSyncing = false;
                if (isClosed) return;
                statusMsg = err && err.message ? err.message : 'Sync failed. Please try again.';
                statusIsError = true;
                statusIsSuccess = false;
                renderContent();
              }
            });
          }

          const exportCsvBtn = body.querySelector('#sheetsExportCsvBtn');
          if (exportCsvBtn) {
            exportCsvBtn.addEventListener('click', () => exportHistoryCsv(sheetsCfg.includeToday));
          }

          const signOutBtn = body.querySelector('#sheetsSignOutBtn');
          if (signOutBtn) {
            signOutBtn.addEventListener('click', async () => {
              await api.logout();
              sheetMeta = null;
              statusMsg = '';
              statusIsError = false;
              statusIsSuccess = false;
              renderContent();
              showToast('Signed out of Google');
            });
          }
        };

        unsubAuth = api.initAuth(() => {
          if (!isClosed) renderContent();
        });

        renderContent();

        if (api.getAuthState().signedIn && sheetsCfg.spreadsheetId) {
          loadMeta(sheetsCfg.spreadsheetId);
        }
      },
      () => {
        isClosed = true;
        if (typeof unsubAuth === 'function') {
          unsubAuth();
          unsubAuth = null;
        }
      }
    );
  }

  /* ==================== EXPORT & IMPORT JSON ==================== */
  function exportBackupJson() {
    try {
      const exportDate = getLocalDateKey();
      state.settings.lastExportAt = formatShortDate(exportDate);
      saveState();

      const payload = JSON.stringify(state, null, 2);
      const blob = new Blob([payload], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `my-meals-backup-${exportDate}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast('Backup exported');
    } catch (_) {
      showToast('Could not export backup');
    }
  }

  async function handleImportFile(file) {
    if (!file) return;
    try {
      const text = await file.text();
      let parsed;
      try {
        parsed = JSON.parse(text);
      } catch (_) {
        await openConfirmDialog({
          title: 'Invalid backup file',
          message: 'This file is not valid JSON. Please pick a My Meals backup file.',
          confirmLabel: 'OK',
          cancelLabel: 'Close'
        });
        return;
      }

      const validated = sanitizeImportedState(parsed);
      if (!validated) {
        await openConfirmDialog({
          title: 'Unsupported file format',
          message: 'This JSON file does not match the My Meals backup format.',
          confirmLabel: 'OK',
          cancelLabel: 'Close'
        });
        return;
      }

      const dayCount = Object.keys(validated.days).length;
      const favCount = validated.favorites.length;
      const customCount = validated.customFoods.length;

      const ok = await openConfirmDialog({
        title: 'Replace current data?',
        message: `Import ${dayCount} day(s), ${favCount} favourite meal(s), and ${customCount} custom food(s)? This replaces your current saved data.`,
        confirmLabel: 'Import & replace',
        destructive: true
      });
      if (!ok) return;

      state = validated;
      saveState();
      closeSheet();
      renderAll();
      showToast('Backup imported');
    } catch (_) {
      showToast('Could not read backup file');
    }
  }

  /* ==================== COPY YESTERDAY ==================== */
  async function copyYesterdayMeals() {
    const yKey = getYesterdayDateKey(currentTodayKey);
    const yDay = state.days[yKey];
    if (!yDay || !Array.isArray(yDay.meals) || yDay.meals.length === 0) {
      showToast('No meals found for yesterday');
      return;
    }

    const todayMeals = getTodayMeals();
    if (todayMeals.length > 0) {
      const ok = await openConfirmDialog({
        title: "Copy yesterday's meals?",
        message: `Add ${yDay.meals.length} meal(s) from yesterday to Today? Your current meals will stay.`,
        confirmLabel: 'Copy meals'
      });
      if (!ok) return;
    }

    const today = getDayRecord(currentTodayKey, true);
    yDay.meals.forEach((meal) => {
      today.meals.push({
        id: uid('m'),
        name: meal.name,
        expanded: true,
        items: cloneSnapshotItems(meal.items)
      });
    });

    saveState();
    renderToday();
    showToast("Copied yesterday's meals");
  }

  /* ==================== TAB NAVIGATION ==================== */
  function switchTab(tabName) {
    activeTab = tabName;
    ['today', 'foods', 'history'].forEach((t) => {
      const panel = document.getElementById(`tab-${t}`);
      const btn = document.getElementById(`nav-${t}`);
      const isActive = t === tabName;
      if (panel) {
        panel.hidden = !isActive;
        panel.classList.toggle('active', isActive);
      }
      if (btn) {
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
      }
    });

    if (tabName === 'today') {
      renderToday();
      const mealsEl = document.getElementById('todayMealsMount');
      if (mealsEl) mealsEl.scrollTop = 0;
    } else if (tabName === 'foods') {
      renderFoods();
      const foodsEl = document.getElementById('foodsListMount');
      if (foodsEl) foodsEl.scrollTop = 0;
    } else if (tabName === 'history') {
      renderHistory();
      const historyEl = document.getElementById('historyListMount');
      if (historyEl) historyEl.scrollTop = 0;
    }

    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  /* ==================== MIDNIGHT ROLLOVER ==================== */
  function checkMidnightRollover() {
    const nowKey = getLocalDateKey();
    if (nowKey !== currentTodayKey) {
      currentTodayKey = nowKey;
      targetMealId = null;
      renderAll();
      showToast('Switched to new day');
    }
  }

  function renderAll() {
    renderToday();
    renderFoods();
    renderHistory();
  }

  /* ==================== EVENT WIRING ==================== */
  function bindEvents() {
    // Dismiss storage warning
    const dismissBanner = document.getElementById('dismissStorageBanner');
    if (dismissBanner) {
      dismissBanner.addEventListener('click', () => {
        document.getElementById('storageBanner').hidden = true;
      });
    }

    // Bottom tab bar
    document.querySelectorAll('.tab-btn[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Settings
    document.getElementById('openSettingsBtn').addEventListener('click', openSettingsSheet);

    // Quick actions on Today
    document.getElementById('addMealBtn').addEventListener('click', async () => {
      const nextNum = getTodayMeals().length + 1;
      const name = await openInputDialog({
        title: 'New meal',
        message: 'Name this meal (e.g. Breakfast, Lunch, Shake).',
        defaultValue: `Meal ${nextNum}`,
        placeholder: 'Meal name',
        confirmLabel: 'Add meal'
      });
      if (!name) return;
      createMealInToday(name);
      renderToday();
      showToast(`Added "${name}"`);
    });

    document.getElementById('openFavouritesBtn').addEventListener('click', openFavouritesSheet);
    document.getElementById('copyYesterdayBtn').addEventListener('click', copyYesterdayMeals);

    // Today meals delegation
    document.getElementById('todayMealsMount').addEventListener('click', async (e) => {
      const emptyAction = e.target.closest('[data-today-empty]');
      if (emptyAction) {
        if (emptyAction.dataset.todayEmpty === 'add-meal') {
          document.getElementById('addMealBtn').click();
        } else {
          switchTab('foods');
        }
        return;
      }

      const editItemBtn = e.target.closest('[data-edit-item]');
      if (editItemBtn) {
        openEditIngredientSheet(editItemBtn.dataset.mealId, editItemBtn.dataset.editItem);
        return;
      }

      const toggleBtn = e.target.closest('[data-toggle-meal]');
      if (toggleBtn) {
        const meal = getTodayMeals().find((m) => m.id === toggleBtn.dataset.toggleMeal);
        if (!meal) return;
        meal.expanded = !meal.expanded;
        saveState();
        renderToday();
        return;
      }

      const actionBtn = e.target.closest('[data-meal-action]');
      if (!actionBtn) return;
      const mealId = actionBtn.dataset.mealId;
      const action = actionBtn.dataset.mealAction;
      const day = getDayRecord(currentTodayKey, false);
      const meal = day && day.meals.find((m) => m.id === mealId);
      if (!meal) return;

      if (action === 'add-food') {
        targetMealId = meal.id;
        switchTab('foods');
        setTimeout(() => {
          const input = document.getElementById('foodSearchInput');
          if (input) input.focus();
        }, 60);
      } else if (action === 'rename') {
        const newName = await openInputDialog({
          title: 'Rename meal',
          defaultValue: meal.name,
          placeholder: 'Meal name',
          confirmLabel: 'Save'
        });
        if (!newName) return;
        meal.name = newName;
        saveState();
        renderToday();
        showToast('Meal renamed');
      } else if (action === 'favourite') {
        if (meal.items.length === 0) {
          showToast('Add at least one food before saving as favourite');
          return;
        }
        const favName = await openInputDialog({
          title: 'Save favourite meal',
          message: 'Save these ingredients so you can reuse them any day.',
          defaultValue: meal.name,
          placeholder: 'Favourite name',
          confirmLabel: 'Save'
        });
        if (!favName) return;
        state.favorites.push({
          id: uid('fav'),
          name: favName,
          items: cloneSnapshotItems(meal.items)
        });
        saveState();
        showToast(`Saved "${favName}" to favourites`);
      } else if (action === 'delete') {
        const ok = await openConfirmDialog({
          title: 'Delete meal?',
          message: `Delete "${meal.name}" and its ${meal.items.length} ingredient(s)?`,
          confirmLabel: 'Delete meal',
          destructive: true
        });
        if (!ok) return;
        day.meals = day.meals.filter((m) => m.id !== meal.id);
        if (targetMealId === meal.id) targetMealId = null;
        pruneEmptyDay(currentTodayKey);
        saveState();
        renderToday();
        showToast('Meal deleted');
      }
    });

    // Foods tab events
    const searchInput = document.getElementById('foodSearchInput');
    const clearSearchBtn = document.getElementById('clearSearchBtn');
    const resetFoodsScroll = () => {
      const foodsEl = document.getElementById('foodsListMount');
      if (foodsEl) foodsEl.scrollTop = 0;
    };
    searchInput.addEventListener('input', () => {
      searchQuery = searchInput.value;
      renderFoods();
      resetFoodsScroll();
    });
    clearSearchBtn.addEventListener('click', () => {
      searchQuery = '';
      searchInput.value = '';
      renderFoods();
      resetFoodsScroll();
      searchInput.focus();
    });

    document.getElementById('openCustomFoodBtn').addEventListener('click', () => {
      openCustomFoodSheet({ prefillName: searchQuery.trim() });
    });

    document.getElementById('clearTargetMealBtn').addEventListener('click', () => {
      targetMealId = null;
      renderFoods();
      switchTab('today');
    });

    document.getElementById('categoryStrip').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-select-cat]');
      if (!btn) return;
      selectedCategory = btn.dataset.selectCat;
      renderFoods();
      resetFoodsScroll();
    });

    const sortSelect = document.getElementById('foodSortSelect');
    if (sortSelect) {
      sortSelect.addEventListener('change', () => {
        selectedSort = sortSelect.value || 'default';
        renderFoods();
        resetFoodsScroll();
      });
    }

    document.getElementById('foodsListMount').addEventListener('click', (e) => {
      const resetSortBtn = e.target.closest('[data-reset-sort]');
      if (resetSortBtn) {
        selectedSort = 'default';
        renderFoods();
        resetFoodsScroll();
        return;
      }
      const foodBtn = e.target.closest('[data-open-food]');
      if (foodBtn) {
        openFoodDetailSheet(foodBtn.dataset.openFood);
        return;
      }
      const customBtn = e.target.closest('[data-add-custom-prefill]');
      if (customBtn) {
        openCustomFoodSheet({ prefillName: customBtn.dataset.addCustomPrefill });
      }
    });

    // History tab events
    const openSheetsSyncBtn = document.getElementById('openSheetsSyncBtn');
    if (openSheetsSyncBtn) {
      openSheetsSyncBtn.addEventListener('click', openSheetsSyncSheet);
    }

    document.getElementById('historyListMount').addEventListener('click', (e) => {
      const dayBtn = e.target.closest('[data-open-history-day]');
      if (!dayBtn) return;
      openHistoryDaySheet(dayBtn.dataset.openHistoryDay);
    });

    // Sheet close handlers
    document.getElementById('sheetCloseBtn').addEventListener('click', closeSheet);
    document.getElementById('sheetOverlay').addEventListener('click', (e) => {
      if (e.target.id === 'sheetOverlay') closeSheet();
    });

    // Dialog backdrop cancel & Escape key
    document.getElementById('dialogOverlay').addEventListener('click', (e) => {
      if (e.target.id === 'dialogOverlay' && dialogResolve) {
        dialogResolve(false);
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (dialogResolve) {
          dialogResolve(false);
        } else {
          closeSheet();
        }
      }
    });

    // Import file picker
    document.getElementById('importFileInput').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) handleImportFile(file);
    });

    // Midnight rollover listeners
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') checkMidnightRollover();
    });
    window.addEventListener('focus', checkMidnightRollover);
    setInterval(checkMidnightRollover, 30000);

    // PWA install prompt (Chromium / Android / Desktop)
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
    });
    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
    });
  }

  /* ==================== SERVICE WORKER ==================== */
  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    window.addEventListener('load', () => {
      try {
        navigator.serviceWorker.register('./sw.js').catch(() => {
          // Safe fallback when previewed in restricted sandbox or file://
        });
      } catch (_) {
        // Ignore
      }
    });
  }

  /* ==================== PREVENT PINCH & DOUBLE-TAP ZOOM ==================== */
  function preventAppZoom() {
    // iOS Safari gesture events (pinch-to-zoom)
    ['gesturestart', 'gesturechange', 'gestureend'].forEach((evt) => {
      document.addEventListener(
        evt,
        (e) => {
          e.preventDefault();
        },
        { passive: false }
      );
    });

    // Multi-touch pinch zoom
    document.addEventListener(
      'touchmove',
      (e) => {
        if (e.touches && e.touches.length > 1) {
          e.preventDefault();
        }
      },
      { passive: false }
    );

    // Block double-tap zoom on non-interactive surfaces (buttons use CSS touch-action: manipulation)
    let lastTouchEnd = 0;
    document.addEventListener(
      'touchend',
      (e) => {
        const now = Date.now();
        const isInteractive =
          e.target && e.target.closest && e.target.closest('button, a, input, select, textarea, label');
        if (!isInteractive && now - lastTouchEnd <= 300) {
          e.preventDefault();
        }
        lastTouchEnd = now;
      },
      { passive: false }
    );

    // Block trackpad pinch / Ctrl+wheel zoom
    document.addEventListener(
      'wheel',
      (e) => {
        if (e.ctrlKey) {
          e.preventDefault();
        }
      },
      { passive: false }
    );
  }

  /* ==================== INIT ==================== */
  function init() {
    state = loadState();
    currentTodayKey = getLocalDateKey();
    preventAppZoom();
    bindEvents();
    renderAll();
    if (window.MY_MEALS_SHEETS && typeof window.MY_MEALS_SHEETS.initAuth === 'function') {
      window.MY_MEALS_SHEETS.initAuth(() => {});
    }
    registerServiceWorker();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
