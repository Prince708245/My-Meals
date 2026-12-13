/* ==========================================================================
   My Meals — Application Logic (app.js)
   Pure vanilla JS, offline-first, local-date safe, snapshot-safe history.
   ========================================================================== */

(() => {
  'use strict';

  const STORAGE_KEY = 'my_meals_state_v1';
  const PAST_STORAGE_KEY = 'my_meals_past_v1';
  const SYNC_STORAGE_KEY = 'my_meals_sync_v1';
  const SCHEMA_VERSION = 2;
  const MAX_QUANTITY = 10000;
  const MAX_GRAMS = 25000;

  // Read-only past Excel records seed (cleared — synced to Google Sheet)
  const PAST_EXCEL_SEED = Object.freeze([]);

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
  let pastRecords = [];
  let pastByDate = {};
  let syncConfig = createDefaultSyncConfig();
  let isSyncing = false;
  let syncDebounceTimer = null;
  let storageAvailable = true;
  let currentTodayKey = getLocalDateKey();
  let activeTab = 'today';
  let selectedCategory = 'All';
  let selectedSort = 'default';
  let searchQuery = '';
  let targetMealId = null; // When user taps "+ Add food" from a specific meal
  let overviewMode = 'weekly'; // 'weekly' | 'monthly' | 'all'
  let overviewExpanded = false;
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
      priceOverrides: {},
      weightLog: [],
      settings: {
        targetsEnabled: false,
        targets: {
          kcal: 2000,
          protein: 120,
          carbs: 220,
          fat: 65,
          fiber: 30
        },
        lastExportAt: null
      }
    };
  }

  function createDefaultSyncConfig() {
    return {
      enabled: false,
      url: '',
      key: '',
      device: '',
      seededHistory: false,
      lastSyncedAt: null,
      lastError: null,
      pending: false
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

  /* ==================== PRICE & COST MATH (INR) ==================== */
  function fmtRupees(n) {
    const num = safeNum(n);
    if (num < 0.05) return '';
    if (num < 10) {
      const r = Math.round(num * 10) / 10;
      return `₹${Number.isInteger(r) ? r : r.toFixed(1)}`;
    }
    return `₹${Math.round(num).toLocaleString('en-IN')}`;
  }

  function fmtPriceRate(price) {
    if (!price || typeof price !== 'object') return '';
    const amount = safeNum(price.amount);
    const grams = safeNum(price.grams);
    const unitLabel = typeof price.unitLabel === 'string' ? price.unitLabel.trim() : '';
    if (amount <= 0 || grams <= 0 || !unitLabel) return '';
    const rounded = Math.round(amount * 10) / 10;
    const amtStr = Number.isInteger(rounded)
      ? rounded.toLocaleString('en-IN')
      : rounded.toFixed(1);
    return `₹${amtStr}/${unitLabel}`;
  }

  function getPricePer100g(price) {
    if (!price || typeof price !== 'object') return 0;
    const amount = safeNum(price.amount);
    const grams = safeNum(price.grams);
    if (amount <= 0 || grams <= 0) return 0;
    return (amount / grams) * 100;
  }

  function getItemPricePer100g(item) {
    if (!item) return 0;
    if (
      typeof item.pricePer100g === 'number' &&
      Number.isFinite(item.pricePer100g) &&
      item.pricePer100g >= 0
    ) {
      return item.pricePer100g;
    }
    if (item.foodId) {
      const linked = getFoodById(item.foodId);
      if (linked && linked.price) return getPricePer100g(linked.price);
    }
    return 0;
  }

  function calcGramsCost(pricePer100g, grams) {
    const rate = safeNum(pricePer100g);
    const g = safeNum(grams);
    if (rate <= 0 || g <= 0) return 0;
    return (rate * g) / 100;
  }

  function calcItemCost(item) {
    if (!item) return 0;
    return calcGramsCost(getItemPricePer100g(item), item.grams);
  }

  function sumItemListCost(items) {
    let total = 0;
    if (!Array.isArray(items)) return 0;
    for (let i = 0; i < items.length; i++) {
      total += calcItemCost(items[i]);
    }
    return total;
  }

  function sumMealsCost(meals) {
    let total = 0;
    if (!Array.isArray(meals)) return 0;
    for (let i = 0; i < meals.length; i++) {
      total += sumItemListCost(meals[i].items);
    }
    return total;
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

  function saveState(opts = {}) {
    if (!storageAvailable) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      storageAvailable = false;
      showStorageWarning();
    }
    if (!opts.skipSync && isSyncConfigured()) {
      markSyncPending();
    }
  }

  /* ==================== PAST EXCEL DATA (READ-ONLY) ==================== */
  function sanitizePastRecord(r) {
    if (!r || typeof r !== 'object') return null;
    if (typeof r.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.date)) return null;
    const weight = safeNum(r.weight);
    const kcal = safeNum(r.kcal);
    const protein = safeNum(r.protein);
    const carbs = safeNum(r.carbs);
    const fat = safeNum(r.fat);
    const fiber = safeNum(r.fiber);
    if (kcal < 0 || protein < 0 || carbs < 0 || fat < 0 || fiber < 0) return null;
    return {
      date: r.date,
      weight: weight > 0 ? round1(weight) : null,
      kcal,
      protein,
      carbs,
      fat,
      fiber
    };
  }

  function normalizePastRows(rawRows) {
    if (!Array.isArray(rawRows)) return [];
    const out = [];
    for (let i = 0; i < rawRows.length; i++) {
      const item = rawRows[i];
      let rec = null;
      if (Array.isArray(item) && item.length >= 7) {
        rec = sanitizePastRecord({
          date: item[0],
          weight: item[1],
          kcal: item[2],
          protein: item[3],
          carbs: item[4],
          fat: item[5],
          fiber: item[6]
        });
      } else {
        rec = sanitizePastRecord(item);
      }
      if (rec) out.push(rec);
    }
    out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    return out;
  }

  function applyPastRecords(rows, { persist = false } = {}) {
    const clean = normalizePastRows(rows);
    pastRecords = clean;
    pastByDate = {};
    for (let i = 0; i < pastRecords.length; i++) {
      pastByDate[pastRecords[i].date] = pastRecords[i];
    }
    if (persist && storageAvailable) {
      try {
        if (clean.length > 0) {
          window.localStorage.setItem(PAST_STORAGE_KEY, JSON.stringify(clean));
        } else {
          window.localStorage.removeItem(PAST_STORAGE_KEY);
        }
      } catch (_) {
        // Ignore storage write failure
      }
    }
  }

  function initPastData() {
    let rows = [];
    if (storageAvailable) {
      try {
        const raw = window.localStorage.getItem(PAST_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          rows = normalizePastRows(parsed);
        } else if (PAST_EXCEL_SEED.length > 0) {
          rows = PAST_EXCEL_SEED.map((r) => ({ ...r }));
          window.localStorage.setItem(PAST_STORAGE_KEY, JSON.stringify(rows));
        }
      } catch (_) {
        rows = PAST_EXCEL_SEED.map((r) => ({ ...r }));
      }
    } else if (PAST_EXCEL_SEED.length > 0) {
      rows = PAST_EXCEL_SEED.map((r) => ({ ...r }));
    }

    applyPastRecords(rows, { persist: false });
  }

  /* ==================== WEIGHT LOG HELPERS ==================== */
  function sanitizeWeightLog(rawLog) {
    if (!Array.isArray(rawLog)) return [];
    const byDate = {};
    const dateRe = /^\d{4}-\d{2}-\d{2}$/;
    for (let i = 0; i < rawLog.length; i++) {
      const entry = rawLog[i];
      if (!entry || typeof entry !== 'object') continue;
      if (typeof entry.date !== 'string' || !dateRe.test(entry.date)) continue;
      const kg = safeNum(entry.kg);
      if (!Number.isFinite(kg) || kg <= 0 || kg > 500) continue;
      byDate[entry.date] = round1(kg);
    }
    return Object.keys(byDate)
      .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
      .map((date) => ({ date, kg: byDate[date] }));
  }

  function seedPastWeightsIntoState() {
    if (!Array.isArray(state.weightLog)) state.weightLog = [];
    const existingDates = new Set(state.weightLog.map((e) => e.date));
    let changed = false;
    for (let i = 0; i < pastRecords.length; i++) {
      const r = pastRecords[i];
      if (r.weight && r.weight > 0 && !existingDates.has(r.date)) {
        state.weightLog.push({ date: r.date, kg: round1(r.weight) });
        existingDates.add(r.date);
        changed = true;
      }
    }
    if (changed) {
      state.weightLog.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
      saveState({ skipSync: true });
    }
  }

  function getWeightForDate(dateKey) {
    if (!dateKey || !Array.isArray(state.weightLog) || state.weightLog.length === 0) {
      const past = pastByDate[dateKey];
      return past && past.weight ? past.weight : null;
    }
    let found = null;
    for (let i = 0; i < state.weightLog.length; i++) {
      const entry = state.weightLog[i];
      if (entry.date <= dateKey) {
        found = entry.kg;
      } else {
        break;
      }
    }
    if (found !== null) return found;
    const past = pastByDate[dateKey];
    return past && past.weight ? past.weight : null;
  }

  function getLatestWeightEntry() {
    if (!Array.isArray(state.weightLog) || state.weightLog.length === 0) return null;
    return state.weightLog[state.weightLog.length - 1];
  }

  function saveWeightEntry(dateKey, kg) {
    const cleanKg = round1(kg);
    if (!Number.isFinite(cleanKg) || cleanKg <= 0 || cleanKg > 500) return false;
    if (!Array.isArray(state.weightLog)) state.weightLog = [];
    const idx = state.weightLog.findIndex((e) => e.date === dateKey);
    if (idx >= 0) {
      state.weightLog[idx] = { date: dateKey, kg: cleanKg };
    } else {
      state.weightLog.push({ date: dateKey, kg: cleanKg });
      state.weightLog.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    }
    saveState();
    return true;
  }

  function fmtWeight(kg) {
    if (kg === null || kg === undefined || !Number.isFinite(Number(kg)) || Number(kg) <= 0) return '';
    return `${round1(kg).toFixed(1)} kg`;
  }

  /* ==================== MANUAL ENTRY & MERGED DAY MATH ==================== */
  function sanitizeManualEntry(obj) {
    if (!obj || typeof obj !== 'object') return null;
    const kcal = safeNum(obj.kcal);
    const protein = safeNum(obj.protein);
    const carbs = safeNum(obj.carbs);
    const fat = safeNum(obj.fat);
    const fiber = safeNum(obj.fiber);
    if (
      [kcal, protein, carbs, fat, fiber].some((v) => !Number.isFinite(v) || v < 0) ||
      kcal > 25000 ||
      protein > 5000 ||
      carbs > 5000 ||
      fat > 5000 ||
      fiber > 5000
    ) {
      return null;
    }
    const mode = obj.mode === 'replace' ? 'replace' : 'add';
    const note = typeof obj.note === 'string' ? obj.note.trim().slice(0, 200) : '';
    return {
      kcal,
      protein,
      carbs,
      fat,
      fiber,
      note,
      mode,
      updatedAt: Number.isFinite(Number(obj.updatedAt)) ? Number(obj.updatedAt) : Date.now()
    };
  }

  function hasAppDayData(day) {
    if (!day || typeof day !== 'object') return false;
    const hasMeals = Array.isArray(day.meals) && day.meals.length > 0;
    const hasManual = Boolean(day.manual);
    return hasMeals || hasManual;
  }

  function getAppDayType(day) {
    if (!day) return 'Meals';
    const hasMeals = Array.isArray(day.meals) && day.meals.length > 0;
    const hasManual = Boolean(day.manual);
    if (hasManual && day.manual.mode === 'replace') return 'Manual';
    if (hasManual && hasMeals) return 'Mixed';
    if (hasManual) return 'Manual';
    return 'Meals';
  }

  function calcAppDayTotals(day) {
    const empty = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
    if (!day) return empty;
    const manual = day.manual || null;
    if (manual && manual.mode === 'replace') {
      return {
        kcal: safeNum(manual.kcal),
        protein: safeNum(manual.protein),
        carbs: safeNum(manual.carbs),
        fat: safeNum(manual.fat),
        fiber: safeNum(manual.fiber)
      };
    }
    const mealsTotals = sumMealsMacros(day.meals);
    if (!manual) return mealsTotals;
    return {
      kcal: mealsTotals.kcal + safeNum(manual.kcal),
      protein: mealsTotals.protein + safeNum(manual.protein),
      carbs: mealsTotals.carbs + safeNum(manual.carbs),
      fat: mealsTotals.fat + safeNum(manual.fat),
      fiber: mealsTotals.fiber + safeNum(manual.fiber)
    };
  }

  function calcAppDayCost(day) {
    if (!day) return 0;
    if (day.manual && day.manual.mode === 'replace') return 0;
    return sumMealsCost(day.meals);
  }

  function getMergedDayRecord(dateKey) {
    const appDay = state.days[dateKey];
    if (hasAppDayData(appDay)) {
      return {
        date: dateKey,
        source: 'app',
        day: appDay,
        totals: calcAppDayTotals(appDay),
        cost: calcAppDayCost(appDay),
        weight: getWeightForDate(dateKey),
        type: getAppDayType(appDay),
        hasManual: Boolean(appDay.manual),
        mealCount: Array.isArray(appDay.meals) ? appDay.meals.length : 0
      };
    }
    const past = pastByDate[dateKey];
    if (past) {
      return {
        date: dateKey,
        source: 'excel',
        day: null,
        totals: {
          kcal: past.kcal,
          protein: past.protein,
          carbs: past.carbs,
          fat: past.fat,
          fiber: past.fiber
        },
        cost: 0,
        weight: getWeightForDate(dateKey) ?? past.weight,
        type: 'Excel',
        hasManual: false,
        mealCount: 0
      };
    }
    return null;
  }

  function getAllMergedLoggedDays(includeToday) {
    const keySet = new Set();
    Object.keys(state.days).forEach((k) => {
      if (!includeToday && k >= currentTodayKey) return;
      if (hasAppDayData(state.days[k])) keySet.add(k);
    });
    Object.keys(pastByDate).forEach((k) => {
      if (!includeToday && k >= currentTodayKey) return;
      keySet.add(k);
    });
    return Array.from(keySet)
      .sort((a, b) => (a < b ? 1 : a > b ? -1 : 0))
      .map((k) => getMergedDayRecord(k))
      .filter(Boolean);
  }

  /* ==================== GOOGLE SHEET CLOUD SYNC (OPT-IN, DEFAULT OFF) ==================== */
  function isValidSyncUrl(rawUrl) {
    const trimmed = String(rawUrl || '').trim();
    if (!trimmed) return false;
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === 'https:';
    } catch (_) {
      return false;
    }
  }

  function loadSyncConfig() {
    const def = createDefaultSyncConfig();
    if (!storageAvailable) return def;
    try {
      const raw = window.localStorage.getItem(SYNC_STORAGE_KEY);
      if (!raw) return def;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return def;
      const url = typeof parsed.url === 'string' ? parsed.url.trim() : '';
      const key = typeof parsed.key === 'string' ? parsed.key.trim() : '';
      const device = typeof parsed.device === 'string' ? parsed.device.trim() : '';
      return {
        url,
        key,
        device,
        seededHistory: Boolean(parsed.seededHistory),
        lastSyncedAt: typeof parsed.lastSyncedAt === 'string' ? parsed.lastSyncedAt : null,
        lastError: typeof parsed.lastError === 'string' ? parsed.lastError : null,
        pending: Boolean(parsed.pending)
      };
    } catch (_) {
      return def;
    }
  }

  function saveSyncConfig() {
    if (!storageAvailable) return;
    try {
      window.localStorage.setItem(SYNC_STORAGE_KEY, JSON.stringify(syncConfig));
    } catch (_) {
      // Ignore storage failures
    }
  }

  function hasSyncUrlAndKey() {
    return Boolean(syncConfig.url) && Boolean(syncConfig.key);
  }

  function isSyncConfigured() {
    return (
      isValidSyncUrl(syncConfig.url) &&
      Boolean(syncConfig.key) &&
      Boolean(syncConfig.device)
    );
  }

  function formatSyncTimestamp(dateObj) {
    const d = dateObj instanceof Date ? dateObj : new Date();
    try {
      return new Intl.DateTimeFormat('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit'
      }).format(d);
    } catch (_) {
      return d.toLocaleTimeString();
    }
  }

  function updateSyncChip() {
    const chip = document.getElementById('syncStatusChip');
    if (chip) {
      chip.className = 'sync-status-chip';
      if (!isSyncConfigured()) {
        chip.textContent = 'Sync off';
        chip.classList.add('is-off');
      } else if (isSyncing) {
        chip.textContent = 'Syncing…';
        chip.classList.add('is-syncing');
      } else if (navigator.onLine === false) {
        chip.textContent = 'Offline';
        chip.classList.add('is-offline');
      } else if (syncConfig.lastError) {
        chip.textContent = 'Offline';
        chip.classList.add('is-error');
      } else if (syncConfig.lastSyncedAt && !syncConfig.pending) {
        chip.textContent = 'Synced ✓';
        chip.classList.add('is-synced');
      } else {
        chip.textContent = 'Sync ready';
        chip.classList.add('is-off');
      }
    }

    // Live-update Settings sheet sync status lines if currently open
    const statusLine = document.getElementById('syncLastSyncedText');
    if (statusLine) {
      statusLine.textContent = syncConfig.lastSyncedAt
        ? `Last synced: ${syncConfig.lastSyncedAt}`
        : 'Not synced yet';
    }
    const errLine = document.getElementById('syncErrorLine');
    if (errLine) {
      if (syncConfig.lastError) {
        errLine.textContent = `Sync error: ${syncConfig.lastError}`;
        errLine.hidden = false;
      } else {
        errLine.textContent = '';
        errLine.hidden = true;
      }
    }
  }

  function buildCleanStateSnapshot() {
    return {
      schemaVersion: SCHEMA_VERSION,
      days: state.days,
      favorites: state.favorites,
      customFoods: state.customFoods,
      labelOverrides: state.labelOverrides,
      priceOverrides: state.priceOverrides,
      weightLog: Array.isArray(state.weightLog) ? state.weightLog : [],
      pastRecords: Array.isArray(pastRecords) ? pastRecords : [],
      settings: state.settings
    };
  }

  function buildSyncSaveRows() {
    return Object.keys(state.days)
      .filter((k) => hasAppDayData(state.days[k]))
      .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
      .map((dateKey) => {
        const day = state.days[dateKey];
        const totals = calcAppDayTotals(day);
        const w = getWeightForDate(dateKey);
        return {
          date: dateKey,
          weight: w !== null ? round1(w) : '',
          kcal: Math.round(safeNum(totals.kcal)),
          protein: round1(totals.protein),
          carbs: round1(totals.carbs),
          fat: round1(totals.fat),
          fiber: round1(totals.fiber),
          type: getAppDayType(day)
        };
      });
  }

  async function postToSheet(payload, { keepalive = false } = {}) {
    const url = syncConfig.url.trim();
    if (!isValidSyncUrl(url)) {
      throw new Error('Invalid Web App URL (must start with https://)');
    }
    const bodyStr = JSON.stringify(payload);
    const fetchOpts = {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: bodyStr
    };
    if (keepalive && bodyStr.length < 60000) {
      fetchOpts.keepalive = true;
    }
    const res = await fetch(url, fetchOpts);
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : {};
    } catch (_) {
      throw new Error('Invalid response from Google Sheet script');
    }
    if (!res.ok) {
      throw new Error((json && json.error) || `HTTP ${res.status}`);
    }
    if (json && json.error) {
      throw new Error(String(json.error));
    }
    return json || {};
  }

  function hasAnyLocalUserData() {
    const daysObj = state && state.days ? state.days : {};
    const dayKeys = Object.keys(daysObj);
    for (let i = 0; i < dayKeys.length; i++) {
      if (hasAppDayData(daysObj[dayKeys[i]])) return true;
    }
    if (Array.isArray(state.favorites) && state.favorites.length > 0) return true;
    if (Array.isArray(state.customFoods) && state.customFoods.length > 0) return true;
    if (state.labelOverrides && Object.keys(state.labelOverrides).length > 0) return true;
    if (state.priceOverrides && Object.keys(state.priceOverrides).length > 0) return true;
    if (Array.isArray(state.weightLog) && state.weightLog.length > 0) return true;
    if (Array.isArray(pastRecords) && pastRecords.length > 0) return true;
    return false;
  }

  function markSyncPending() {
    if (!isSyncConfigured()) return;
    syncConfig.pending = true;
    saveSyncConfig();
    updateSyncChip();
  }

  async function triggerCloudSync() {
    if (!syncConfig.url || !syncConfig.key) {
      showToast('Enter Web App URL and Secret Key first');
      return false;
    }
    if (!isValidSyncUrl(syncConfig.url)) {
      showToast('Web App URL must be a valid https:// URL');
      return false;
    }
    if (!syncConfig.device) {
      showToast('Enter a Device Name first');
      return false;
    }
    if (!hasAnyLocalUserData()) {
      showToast('No local data yet — tap "Restore from cloud" to load your backup');
      return false;
    }
    if (navigator.onLine === false) {
      showToast('You are offline');
      updateSyncChip();
      return false;
    }
    if (isSyncing) return false;

    const ok = await openConfirmDialog({
      title: 'Sync to Google Sheet?',
      message: `Upload this device's current data to your Google Sheet under "${syncConfig.device}"? This will replace the saved cloud backup for this device.`,
      confirmLabel: 'Sync now'
    });
    if (!ok) return false;

    isSyncing = true;
    updateSyncChip();

    try {
      const savePayload = {
        key: syncConfig.key,
        action: 'save',
        device: syncConfig.device,
        rows: buildSyncSaveRows(),
        state: buildCleanStateSnapshot()
      };
      await postToSheet(savePayload);

      // Seed past Excel history once on first successful sync if present locally
      if (!syncConfig.seededHistory && pastRecords.length > 0) {
        const seedRows = pastRecords.map((r) => [
          r.date,
          r.weight !== null ? r.weight : '',
          Math.round(safeNum(r.kcal)),
          round1(r.protein),
          round1(r.carbs),
          round1(r.fat),
          round1(r.fiber)
        ]);
        await postToSheet({
          key: syncConfig.key,
          action: 'seedHistory',
          rows: seedRows
        });
        syncConfig.seededHistory = true;
      }

      syncConfig.lastSyncedAt = formatSyncTimestamp(new Date());
      syncConfig.lastError = null;
      syncConfig.pending = false;
      saveSyncConfig();
      showToast('Synced to Google Sheet');
      return true;
    } catch (err) {
      syncConfig.lastError = (err && err.message) ? String(err.message) : 'Sync failed';
      syncConfig.pending = true;
      saveSyncConfig();
      showToast(`Sync failed: ${syncConfig.lastError}`);
      return false;
    } finally {
      isSyncing = false;
      updateSyncChip();
    }
  }

  async function restoreFromCloud() {
    if (!isValidSyncUrl(syncConfig.url) || !syncConfig.key || !syncConfig.device) {
      showToast('Enter Web App URL, Secret Key, and Device Name first');
      return;
    }
    if (navigator.onLine === false) {
      showToast('You are offline');
      return;
    }

    const ok = await openConfirmDialog({
      title: 'Restore from cloud?',
      message: `Load saved data for "${syncConfig.device}" from your Google Sheet and replace this device's current data?`,
      confirmLabel: 'Restore',
      destructive: true
    });
    if (!ok) return;

    isSyncing = true;
    updateSyncChip();
    try {
      const res = await postToSheet({
        key: syncConfig.key,
        action: 'load',
        device: syncConfig.device
      });
      if (!res || !res.state) {
        throw new Error(`No cloud backup found for "${syncConfig.device}"`);
      }
      let rawCloudState = res.state;
      if (typeof rawCloudState === 'string') {
        try {
          rawCloudState = JSON.parse(rawCloudState);
        } catch (_) {
          rawCloudState = null;
        }
      }
      const validated = sanitizeImportedState(rawCloudState);
      if (!validated) {
        throw new Error('Cloud data format is invalid');
      }
      state = validated;
      const cloudPast = Array.isArray(res.history) && res.history.length > 0
        ? res.history
        : Array.isArray(res.past) && res.past.length > 0
          ? res.past
          : Array.isArray(res.historyRows) && res.historyRows.length > 0
            ? res.historyRows
            : rawCloudState && Array.isArray(rawCloudState.pastRecords) && rawCloudState.pastRecords.length > 0
              ? rawCloudState.pastRecords
              : null;
      if (cloudPast) {
        applyPastRecords(cloudPast, { persist: true });
      }
      seedPastWeightsIntoState();
      saveState({ skipSync: true });
      syncConfig.lastSyncedAt = formatSyncTimestamp(new Date());
      syncConfig.lastError = null;
      syncConfig.pending = false;
      saveSyncConfig();
      closeSheet();
      renderAll();
      showToast(`Restored "${syncConfig.device}" from cloud`);
    } catch (err) {
      syncConfig.lastError = (err && err.message) ? String(err.message) : 'Restore failed';
      saveSyncConfig();
      showToast(`Restore failed: ${syncConfig.lastError}`);
    } finally {
      isSyncing = false;
      updateSyncChip();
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

  function sanitizePriceObj(obj) {
    if (!obj || typeof obj !== 'object') return null;
    const amount = safeNum(obj.amount);
    const grams = safeNum(obj.grams);
    const unitLabel = typeof obj.unitLabel === 'string' ? obj.unitLabel.trim() : '';
    if (!Number.isFinite(amount) || amount < 0 || !Number.isFinite(grams) || grams <= 0 || !unitLabel) {
      return null;
    }
    return { amount, unitLabel, grams };
  }

  function sanitizeMealItem(item) {
    if (!item || typeof item !== 'object') return null;
    const per100g = sanitizePer100g(item.per100g);
    const grams = safeNum(item.grams);
    const quantity = safeNum(item.quantity);
    const unitGrams = safeNum(item.unitGrams);
    if (!per100g || grams <= 0 || quantity <= 0 || unitGrams <= 0) return null;
    const cleanItem = {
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
    if (typeof item.pricePer100g === 'number' && Number.isFinite(item.pricePer100g) && item.pricePer100g >= 0) {
      cleanItem.pricePer100g = item.pricePer100g;
    }
    return cleanItem;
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
    const cleanCustom = {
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
    const cleanPrice = sanitizePriceObj(f.price);
    if (cleanPrice) {
      cleanCustom.price = cleanPrice;
    }
    return cleanCustom;
  }

  function sanitizeImportedState(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    if (typeof raw.days !== 'object' || raw.days === null || Array.isArray(raw.days)) return null;

    const clean = createDefaultState();

    // Days (meals and/or manual entry)
    const dateKeyRe = /^\d{4}-\d{2}-\d{2}$/;
    Object.keys(raw.days).forEach((dateKey) => {
      if (!dateKeyRe.test(dateKey)) return;
      const dayObj = raw.days[dateKey];
      if (!dayObj || typeof dayObj !== 'object') return;
      const meals = Array.isArray(dayObj.meals)
        ? dayObj.meals.map((m, idx) => sanitizeMeal(m, idx)).filter(Boolean)
        : [];
      const manual = sanitizeManualEntry(dayObj.manual);
      if (meals.length > 0 || manual) {
        const cleanDay = { date: dateKey, meals };
        if (manual) cleanDay.manual = manual;
        clean.days[dateKey] = cleanDay;
      }
    });

    // Weight log (optional in older v1 backups)
    if (Array.isArray(raw.weightLog)) {
      clean.weightLog = sanitizeWeightLog(raw.weightLog);
    }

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

    // Price overrides
    if (raw.priceOverrides && typeof raw.priceOverrides === 'object' && !Array.isArray(raw.priceOverrides)) {
      Object.keys(raw.priceOverrides).forEach((foodId) => {
        const cleanPrice = sanitizePriceObj(raw.priceOverrides[foodId]);
        if (cleanPrice) {
          clean.priceOverrides[foodId] = cleanPrice;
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
    const priceOverride = state.priceOverrides && state.priceOverrides[baseFood.id];
    const per100g = override ? { ...override.per100g } : { ...baseFood.per100g };
    const price = priceOverride
      ? { ...priceOverride }
      : baseFood.price
      ? { ...baseFood.price }
      : null;
    return {
      ...baseFood,
      per100g,
      price,
      isOverridden: Boolean(override),
      isPriceOverridden: Boolean(priceOverride),
      isCustom: false
    };
  }

  function getAllFoods() {
    const mergedBase = BASE_FOODS.map(mergeBaseFood);
    const custom = state.customFoods.map((cf) => ({
      ...cf,
      per100g: { ...cf.per100g },
      price: cf.price ? { ...cf.price } : null,
      isCustom: true,
      isOverridden: false,
      isPriceOverridden: false
    }));
    return mergedBase.concat(custom);
  }

  function getFoodById(foodId) {
    const base = BASE_FOODS.find((f) => f.id === foodId);
    if (base) return mergeBaseFood(base);
    const custom = state.customFoods.find((f) => f.id === foodId);
    if (custom) {
      return {
        ...custom,
        per100g: { ...custom.per100g },
        price: custom.price ? { ...custom.price } : null,
        isCustom: true,
        isOverridden: false,
        isPriceOverridden: false
      };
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
    if (day && (!day.meals || day.meals.length === 0) && !day.manual) {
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
      pricePer100g: getPricePer100g(food.price),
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

  function syncFoodPriceToAllDays(foodId) {
    if (!foodId) return 0;
    const latestFood = getFoodById(foodId);
    const latestPricePer100g = latestFood ? getPricePer100g(latestFood.price) : 0;
    let updatedCount = 0;

    const dayKeys = Object.keys(state.days);
    for (let d = 0; d < dayKeys.length; d++) {
      const day = state.days[dayKeys[d]];
      if (!day || !Array.isArray(day.meals)) continue;
      for (let m = 0; m < day.meals.length; m++) {
        const items = day.meals[m].items;
        if (!Array.isArray(items)) continue;
        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          if (item.foodId !== foodId) continue;
          item.pricePer100g = latestPricePer100g;
          updatedCount++;
        }
      }
    }

    if (Array.isArray(state.favorites)) {
      for (let f = 0; f < state.favorites.length; f++) {
        const items = state.favorites[f].items;
        if (!Array.isArray(items)) continue;
        for (let i = 0; i < items.length; i++) {
          if (items[i].foodId === foodId) {
            items[i].pricePer100g = latestPricePer100g;
          }
        }
      }
    }

    return updatedCount;
  }

  function syncFoodChangesToToday(foodId, { macros = false, meta = false } = {}) {
    if (!foodId) return 0;
    const today = getDayRecord(currentTodayKey, false);
    if (!today || !Array.isArray(today.meals) || today.meals.length === 0) return 0;

    const latestFood = getFoodById(foodId);
    if (!latestFood) return 0;

    let updatedCount = 0;

    for (let m = 0; m < today.meals.length; m++) {
      const items = today.meals[m].items;
      if (!Array.isArray(items)) continue;
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.foodId !== foodId) continue;
        if (macros) {
          item.per100g = {
            kcal: safeNum(latestFood.per100g.kcal),
            protein: safeNum(latestFood.per100g.protein),
            carbs: safeNum(latestFood.per100g.carbs),
            fat: safeNum(latestFood.per100g.fat),
            fiber: safeNum(latestFood.per100g.fiber)
          };
        }
        if (meta) {
          item.name = latestFood.name;
          item.stateLabel = getFoodStateLabel(latestFood);
        }
        updatedCount++;
      }
    }

    return updatedCount;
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
  function renderSummaryCardHtml(totals, showTargets, totalCost = 0, weightKg = null) {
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

    const weightText = fmtWeight(weightKg);
    const weightNoteHtml = weightText ? `<div class="summary-weight-note tabular">${esc(weightText)}</div>` : '';
    const costText = fmtRupees(totalCost);
    const costNoteHtml = costText ? `<div class="summary-cost-note tabular">${esc(costText)}</div>` : '';
    const topRightHtml =
      kcalNoteHtml || weightNoteHtml || costNoteHtml
        ? `<div class="summary-top-right">${kcalNoteHtml}${weightNoteHtml}${costNoteHtml}</div>`
        : '';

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
          ${topRightHtml}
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

    const todayDay = getDayRecord(currentTodayKey, false);
    const meals = todayDay && Array.isArray(todayDay.meals) ? todayDay.meals : [];
    const todayManual = todayDay && todayDay.manual ? todayDay.manual : null;
    const totals = calcAppDayTotals(todayDay);
    const totalCost = calcAppDayCost(todayDay);
    summaryMount.innerHTML = renderSummaryCardHtml(totals, state.settings.targetsEnabled, totalCost);

    if (meals.length === 0 && !todayManual) {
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

    const manualCardHtml = todayManual
      ? `
        <article class="card manual-day-card">
          <div class="manual-day-top">
            <div style="min-width:0;flex:1;">
              <div class="manual-day-title">
                <span>Manual entry</span>
                <span class="label-tag tag-manual">${todayManual.mode === 'replace' ? 'Replace day' : 'Added to day'}</span>
              </div>
              <div class="meal-macro-line tabular">
                <span class="color-protein">P ${esc(fmtMacro(todayManual.protein))}g</span>
                <span class="color-carbs">C ${esc(fmtMacro(todayManual.carbs))}g</span>
                <span class="color-fat">F ${esc(fmtMacro(todayManual.fat))}g</span>
                <span class="color-fiber">Fib ${esc(fmtMacro(todayManual.fiber))}g</span>
              </div>
              ${todayManual.note ? `<p class="manual-day-note">${esc(todayManual.note)}</p>` : ''}
              ${
                todayManual.mode === 'replace' && meals.length > 0
                  ? '<p class="manual-day-note">Today\'s meals below are ignored while Replace day is active.</p>'
                  : ''
              }
            </div>
            <span class="meal-kcal tabular">${esc(fmtKcal(todayManual.kcal))}<small>kcal</small></span>
          </div>
          <div class="manual-day-actions">
            <button type="button" class="meal-action-link" data-edit-manual-date="${esc(currentTodayKey)}">Edit manual</button>
            <button type="button" class="meal-action-link danger" data-delete-manual-date="${esc(currentTodayKey)}">Delete</button>
          </div>
        </article>
      `
      : '';

    mealsMount.innerHTML =
      manualCardHtml +
      meals
      .map((meal) => {
        const mt = sumItemListMacros(meal.items);
        const mealCostText = fmtRupees(sumItemListCost(meal.items));
        const itemCount = meal.items.length;
        const countLabel = itemCount === 1 ? '1 item' : `${itemCount} items`;

        const itemsHtml =
          itemCount === 0
            ? `<div class="meal-empty-note">No ingredients yet. Tap "+ Add food" below.</div>`
            : `<ul class="meal-items-list">${meal.items
                .map((item) => {
                  const im = calcItemMacros(item.per100g, item.grams);
                  const itemCostText = fmtRupees(calcItemCost(item));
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
                          <div class="meal-item-qty tabular">${esc(qtyDisplay)}${itemCostText ? ` · ${esc(itemCostText)}` : ''}</div>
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
                <div class="meal-kcal-stack tabular">
                  <span class="meal-kcal">${esc(fmtKcal(mt.kcal))}<small>kcal</small></span>
                  ${mealCostText ? `<span class="meal-cost-sub">${esc(mealCostText)}</span>` : ''}
                </div>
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
    'protein-per-rupee': 'Most protein per ₹',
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

  function getProteinPer10Rupees(food) {
    const p100 = getPricePer100g(food.price);
    const protein = safeNum(food.per100g.protein);
    if (p100 <= 0 || protein <= 0) return -1;
    return (protein / p100) * 10;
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
      } else if (sortKey === 'protein-per-rupee') {
        diff = getProteinPer10Rupees(b) - getProteinPer10Rupees(a);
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
    const priceRateText = fmtPriceRate(food.price);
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
    } else if (sortKey === 'protein-per-rupee') {
      const pPer10Rs = getProteinPer10Rupees(food);
      const valText = pPer10Rs > 0 ? `${fmtMacro(pPer10Rs)}g` : '—';
      rightValHtml = `<div class="food-row-kcal color-protein">${esc(valText)}</div><div class="food-row-per">P / ₹10</div>`;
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
              <span>${esc(priceRateText || food.source)}</span>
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

  /* ==================== OVERVIEW (WEEKLY / MONTHLY AVERAGES) ==================== */
  function getMondayKey(dateKey) {
    const d = parseLocalDateKey(dateKey);
    const dow = d.getDay(); // 0=Sun, 1=Mon, ...
    const diff = dow === 0 ? -6 : 1 - dow;
    d.setDate(d.getDate() + diff);
    return getLocalDateKey(d);
  }

  function formatWeekRangeLabel(mondayKey) {
    const start = parseLocalDateKey(mondayKey);
    const end = parseLocalDateKey(mondayKey);
    end.setDate(end.getDate() + 6);
    try {
      const sFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' }).format(start);
      const eFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' }).format(end);
      return `${sFmt} – ${eFmt}`;
    } catch (_) {
      return `${mondayKey}`;
    }
  }

  function formatMonthLabel(monthKey) {
    const [y, m] = monthKey.split('-').map(Number);
    const d = new Date(y, (m || 1) - 1, 1);
    try {
      return new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' }).format(d);
    } catch (_) {
      return monthKey;
    }
  }

  function formatCompactDateLabel(dateKey) {
    const d = parseLocalDateKey(dateKey);
    try {
      return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' }).format(d);
    } catch (_) {
      return dateKey;
    }
  }

  function summarizeOverviewGroup(periodKey, label, rawList) {
    const list = rawList.slice().sort((a, b) => (a.date < b.date ? -1 : 1));
    const n = list.length;
    let kcalSum = 0;
    let pSum = 0;
    let cSum = 0;
    let fSum = 0;
    let fibSum = 0;
    const weights = [];

    for (let i = 0; i < n; i++) {
      const t = list[i].totals;
      kcalSum += safeNum(t.kcal);
      pSum += safeNum(t.protein);
      cSum += safeNum(t.carbs);
      fSum += safeNum(t.fat);
      fibSum += safeNum(t.fiber);
      if (list[i].weight !== null && Number.isFinite(list[i].weight)) {
        weights.push(list[i].weight);
      }
    }

    const avgWeight = weights.length > 0
      ? round1(weights.reduce((acc, w) => acc + w, 0) / weights.length)
      : null;
    const weightChange = weights.length >= 2
      ? round1(weights[weights.length - 1] - weights[0])
      : null;

    return {
      key: periodKey,
      label,
      daysLogged: n,
      avgWeight,
      weightChange,
      avgKcal: kcalSum / n,
      avgProtein: pSum / n,
      avgCarbs: cSum / n,
      avgFat: fSum / n,
      avgFiber: fibSum / n
    };
  }

  function computeOverviewPeriods(mode) {
    const allDays = getAllMergedLoggedDays(true); // include today if logged
    if (allDays.length === 0) return [];

    if (mode === 'all') {
      const sorted = allDays.slice().sort((a, b) => (a.date < b.date ? -1 : 1));
      const first = sorted[0].date;
      const last = sorted[sorted.length - 1].date;
      const rangeLabel = first === last
        ? `All time · ${formatCompactDateLabel(first)}`
        : `All time · ${formatCompactDateLabel(first)} – ${formatCompactDateLabel(last)}`;
      return [summarizeOverviewGroup('all', rangeLabel, sorted)];
    }

    const groups = {};
    for (let i = 0; i < allDays.length; i++) {
      const rec = allDays[i];
      const periodKey = mode === 'monthly' ? rec.date.slice(0, 7) : getMondayKey(rec.date);
      if (!groups[periodKey]) groups[periodKey] = [];
      groups[periodKey].push(rec);
    }

    return Object.keys(groups)
      .sort((a, b) => (a < b ? 1 : a > b ? -1 : 0)) // newest first
      .map((periodKey) =>
        summarizeOverviewGroup(
          periodKey,
          mode === 'monthly' ? formatMonthLabel(periodKey) : formatWeekRangeLabel(periodKey),
          groups[periodKey]
        )
      );
  }

  function renderOverviewHtml() {
    const periods = computeOverviewPeriods(overviewMode);
    if (periods.length === 0) return '';

    const showTargets = Boolean(state.settings.targetsEnabled);
    const targets = state.settings.targets || {};
    const defaultLimit = 1;
    const visible = overviewExpanded ? periods : periods.slice(0, defaultLimit);

    const fmtDiff = (avg, target, unit) => {
      if (!showTargets || !(safeNum(target) > 0)) return '';
      const d = avg - safeNum(target);
      const rounded = unit === 'kcal' ? Math.round(d) : round1(d);
      const sign = rounded > 0 ? '+' : '';
      const cls = rounded > 0 ? 'overview-target-diff over' : 'overview-target-diff';
      const valStr = unit === 'kcal' ? `${sign}${rounded}` : `${sign}${fmtMacro(rounded)}${unit}`;
      return `<span class="${cls} tabular">${esc(valStr)} vs tgt</span>`;
    };

    const periodsHtml = visible
      .map((p) => {
        const dayStr = p.daysLogged === 1 ? '1 day logged' : `${p.daysLogged} days logged`;
        let weightHtml = '';
        if (p.avgWeight !== null) {
          let deltaHtml = '';
          if (p.weightChange !== null) {
            const sign = p.weightChange > 0 ? '+' : '';
            const cls = p.weightChange < 0 ? 'down' : p.weightChange > 0 ? 'up' : '';
            deltaHtml = `<span class="overview-delta ${cls}">(${sign}${p.weightChange.toFixed(1)} kg)</span>`;
          }
          weightHtml = `<span class="overview-weight tabular">${esc(p.avgWeight.toFixed(1))} kg${deltaHtml}</span>`;
        }

        return `
          <div class="overview-period">
            <div class="overview-period-head">
              <span class="overview-period-label">${esc(p.label)}</span>
              <span class="overview-period-days tabular">${esc(dayStr)}</span>
            </div>
            <div class="overview-period-stats">
              <div>
                <span class="overview-kcal tabular">${esc(fmtKcal(p.avgKcal))}<small>kcal/day</small></span>
                ${fmtDiff(p.avgKcal, targets.kcal, 'kcal')}
              </div>
              ${weightHtml}
            </div>
            <div class="overview-macros tabular">
              <div class="overview-macro-cell">
                <span class="color-protein">Protein</span>
                <strong>${esc(fmtMacro(p.avgProtein))}g</strong>
                ${fmtDiff(p.avgProtein, targets.protein, 'g')}
              </div>
              <div class="overview-macro-cell">
                <span class="color-carbs">Carbs</span>
                <strong>${esc(fmtMacro(p.avgCarbs))}g</strong>
                ${fmtDiff(p.avgCarbs, targets.carbs, 'g')}
              </div>
              <div class="overview-macro-cell">
                <span class="color-fat">Fat</span>
                <strong>${esc(fmtMacro(p.avgFat))}g</strong>
                ${fmtDiff(p.avgFat, targets.fat, 'g')}
              </div>
              <div class="overview-macro-cell">
                <span class="color-fiber">Fiber</span>
                <strong>${esc(fmtMacro(p.avgFiber))}g</strong>
                ${fmtDiff(p.avgFiber, targets.fiber, 'g')}
              </div>
            </div>
          </div>
        `;
      })
      .join('');

    let moreBtnHtml = '';
    if (periods.length > defaultLimit) {
      const remaining = periods.length - defaultLimit;
      const unitWord = overviewMode === 'monthly' ? 'months' : 'weeks';
      const btnLabel = overviewExpanded
        ? 'Show less'
        : `Show more ${unitWord} (${remaining} more)`;
      moreBtnHtml = `<button type="button" class="overview-more-btn" data-overview-more="1">${esc(btnLabel)}</button>`;
    }

    return `
      <div class="card overview-card">
        <div class="overview-header">
          <h2 class="overview-title">Averages</h2>
          <div class="overview-toggle" role="tablist" aria-label="Overview period">
            <button type="button" class="overview-toggle-btn ${overviewMode === 'weekly' ? 'active' : ''}" data-overview-mode="weekly" role="tab" aria-selected="${overviewMode === 'weekly' ? 'true' : 'false'}">Weekly</button>
            <button type="button" class="overview-toggle-btn ${overviewMode === 'monthly' ? 'active' : ''}" data-overview-mode="monthly" role="tab" aria-selected="${overviewMode === 'monthly' ? 'true' : 'false'}">Monthly</button>
            <button type="button" class="overview-toggle-btn ${overviewMode === 'all' ? 'active' : ''}" data-overview-mode="all" role="tab" aria-selected="${overviewMode === 'all' ? 'true' : 'false'}">All time</button>
          </div>
        </div>
        <div class="overview-list">${periodsHtml}</div>
        ${moreBtnHtml}
      </div>
    `;
  }

  /* ==================== RENDER HISTORY TAB ==================== */
  function renderHistory() {
    const mount = document.getElementById('historyListMount');
    if (!mount) return;

    const overviewHtml = renderOverviewHtml();
    const historyDays = getAllMergedLoggedDays(false);

    if (historyDays.length === 0) {
      mount.innerHTML = `
        ${overviewHtml}
        <div class="card empty-card">
          <h2 class="empty-title">No past days yet</h2>
          <p class="empty-desc">Your logged days appear here automatically after midnight as saved snapshots.</p>
        </div>
      `;
      return;
    }

    const prevScrollTop = mount.scrollTop;

    mount.innerHTML = `
      ${overviewHtml}
      <div class="history-section-label">Daily history</div>
      <div class="card history-daily-card">
        <ul class="food-list">
          ${historyDays
            .map((rec) => {
              const totals = rec.totals;
              const dayCostText = fmtRupees(rec.cost);
              const weightText = fmtWeight(rec.weight);
              const metaParts = [];
              if (weightText) {
                metaParts.push(`<span class="history-weight-text">${esc(weightText)}</span>`);
              }
              if (rec.source === 'app' && rec.mealCount > 0) {
                const mealText = rec.mealCount === 1 ? '1 meal' : `${rec.mealCount} meals`;
                metaParts.push(`<span>${esc(mealText)}</span>`);
              }

              const tagsHtml = [];
              if (rec.source === 'excel') {
                tagsHtml.push('<span class="label-tag tag-excel">Excel</span>');
              }
              if (rec.hasManual) {
                tagsHtml.push('<span class="label-tag tag-manual">Manual</span>');
              }

              return `
                <li class="history-row">
                  <button type="button" class="history-row-btn" data-open-history-day="${esc(rec.date)}">
                    <div>
                      <div class="history-date-row">
                        <span class="history-date">${esc(formatShortDate(rec.date))}</span>
                        ${tagsHtml.join('')}
                      </div>
                      <div class="history-macros tabular">
                        ${metaParts.join('')}
                        <span class="color-protein">P ${esc(fmtMacro(totals.protein))}g</span>
                        <span class="color-carbs">C ${esc(fmtMacro(totals.carbs))}g</span>
                        <span class="color-fat">F ${esc(fmtMacro(totals.fat))}g</span>
                        <span class="color-fiber">Fib ${esc(fmtMacro(totals.fiber))}g</span>
                      </div>
                    </div>
                    <div class="history-right">
                      <div class="meal-kcal-stack tabular">
                        <span class="meal-kcal">${esc(fmtKcal(totals.kcal))}<small>kcal</small></span>
                        ${dayCostText ? `<span class="history-cost-sub">${esc(dayCostText)}</span>` : ''}
                      </div>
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

    mount.scrollTop = prevScrollTop;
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
            Custom food saved on this device. Editing updates Today's meals — past days in History stay unchanged.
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

      const priceRateText = fmtPriceRate(food.price);
      const pricePer100g = getPricePer100g(food.price);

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
          <div class="food-price-bar">
            <div class="food-price-info tabular">
              ${
                priceRateText
                  ? `Grocery rate <strong>${esc(priceRateText)}</strong>${food.isPriceOverridden ? ' <span class="label-tag">edited</span>' : ''}`
                  : 'No grocery price set'
              }
            </div>
            <button type="button" class="food-price-edit-btn" id="editPriceBtn">${priceRateText ? 'Edit price' : 'Add price'}</button>
          </div>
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
        const servingCostText = fmtRupees(calcGramsCost(pricePer100g, check.grams));
        previewEl.innerHTML = `
          <div class="live-preview-top">
            <span class="sheet-kicker" style="margin:0;">For this serving</span>
            <div class="live-preview-right tabular">
              <span class="live-preview-kcal">${esc(fmtKcal(m.kcal))} kcal</span>
              ${servingCostText ? `<span class="live-preview-cost">${esc(servingCostText)}</span>` : ''}
            </div>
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

      // Grocery price editing
      const editPriceBtn = body.querySelector('#editPriceBtn');
      if (editPriceBtn) {
        editPriceBtn.addEventListener('click', () => openEditPriceSheet(food.id));
      }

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
            message: `Restore standard per-100 g values for ${food.name}? Today's meals will update; past days in History will not change.`,
            confirmLabel: 'Reset',
            destructive: true
          });
          if (!ok) return;
          delete state.labelOverrides[food.id];
          const updated = syncFoodChangesToToday(food.id, { macros: true });
          saveState();
          renderFoods();
          renderToday();
          showToast(updated > 0 ? "Reset — updated Today's meals" : 'Reset to default values');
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
            Enter the per-100 g values from your pack label. Updates Today's meals and future entries — past days in History stay unchanged.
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
        const updated = syncFoodChangesToToday(food.id, { macros: true });
        saveState();
        renderFoods();
        renderToday();
        showToast(updated > 0 ? "Saved — updated Today's meals" : 'Saved pack label values');
        openFoodDetailSheet(food.id);
      });

      const resetBtn = body.querySelector('#resetOvBtn');
      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          delete state.labelOverrides[food.id];
          const updated = syncFoodChangesToToday(food.id, { macros: true });
          saveState();
          renderFoods();
          renderToday();
          showToast(updated > 0 ? "Reset — updated Today's meals" : 'Reset to default values');
          openFoodDetailSheet(food.id);
        });
      }
    });
  }

  /* ==================== EDIT GROCERY PRICE SHEET ==================== */
  function buildPriceMeasurePresets(food) {
    const presets = [];
    const addPreset = (unitLabel, grams) => {
      const cleanLabel = String(unitLabel || '').trim();
      const g = safeNum(grams);
      if (!cleanLabel || g <= 0) return;
      const exists = presets.some(
        (p) => p.unitLabel.toLowerCase() === cleanLabel.toLowerCase() && Math.abs(p.grams - g) < 0.01
      );
      if (!exists) presets.push({ unitLabel: cleanLabel, grams: g });
    };

    if (food.price) {
      addPreset(food.price.unitLabel, food.price.grams);
    }
    const baseFood = !food.isCustom ? BASE_FOODS.find((f) => f.id === food.id) : null;
    if (baseFood && baseFood.price) {
      addPreset(baseFood.price.unitLabel, baseFood.price.grams);
    }

    const isOil = food.category === 'Oils & Fats';
    addPreset('kg', 1000);
    addPreset('500 g', 500);
    addPreset('250 g', 250);
    addPreset('200 g', 200);
    addPreset('100 g', 100);
    addPreset(isOil ? 'litre' : 'litre', isOil ? 910 : 1000);

    // If food has a natural single piece unit (e.g. egg, banana, roti), allow per piece or per dozen
    if (Array.isArray(food.units)) {
      const pieceUnit = food.units.find(
        (u) => u && u.grams > 1 && u.grams <= 250 && !/katori|cup|bowl|glass|tbsp|tsp/i.test(u.label)
      );
      if (pieceUnit) {
        addPreset(pieceUnit.label, pieceUnit.grams);
        addPreset('dozen', pieceUnit.grams * 12);
      }
    }

    return presets;
  }

  function openEditPriceSheet(foodId) {
    const food = getFoodById(foodId);
    if (!food) return;

    const presets = buildPriceMeasurePresets(food);
    const currentAmount = food.price && food.price.amount > 0 ? String(food.price.amount) : '';
    const defaultIdx = food.price
      ? Math.max(
          0,
          presets.findIndex(
            (p) =>
              p.unitLabel.toLowerCase() === food.price.unitLabel.toLowerCase() &&
              Math.abs(p.grams - food.price.grams) < 0.01
          )
        )
      : 0;

    openSheet(`Edit price · ${food.name}`, (body) => {
      body.innerHTML = `
        <div class="sheet-group">
          <p class="settings-note" style="margin-bottom:12px;">
            Enter your local or online grocery price in ₹. Updates Today and History meals.
          </p>
          <div class="qty-grid">
            <div class="field-row">
              <label class="field-label" for="epAmount">Price (₹)</label>
              <input type="text" inputmode="decimal" id="epAmount" class="field-input tabular" value="${esc(currentAmount)}" placeholder="e.g. 72" autocomplete="off" />
            </div>
            <div class="field-row">
              <label class="field-label" for="epMeasure">Per measure</label>
              <select id="epMeasure" class="field-select">
                ${presets
                  .map(
                    (p, idx) =>
                      `<option value="${idx}" ${idx === defaultIdx ? 'selected' : ''}>${esc(p.unitLabel)}${
                        p.grams !== 1000 || p.unitLabel !== 'kg' ? ` (${fmtMacro(p.grams)} g)` : ''
                      }</option>`
                  )
                  .join('')}
              </select>
            </div>
          </div>
          <p class="gram-hint tabular" id="epPreview"></p>
          <p class="field-error" id="epError" hidden></p>
        </div>

        <div class="sheet-btn-stack">
          <button type="button" class="btn btn-primary btn-full" id="saveEpBtn">Save price</button>
          ${
            !food.isCustom && food.isPriceOverridden
              ? '<button type="button" class="btn btn-danger btn-full" id="resetEpBtn">Reset to default</button>'
              : ''
          }
          ${
            food.isCustom && food.price
              ? '<button type="button" class="btn btn-danger btn-full" id="clearEpBtn">Remove price</button>'
              : ''
          }
        </div>
      `;

      const amountInput = body.querySelector('#epAmount');
      const measureSelect = body.querySelector('#epMeasure');
      const previewEl = body.querySelector('#epPreview');
      const errEl = body.querySelector('#epError');

      const updatePreview = () => {
        const amt = parseDecimalInput(amountInput.value);
        const preset = presets[Number(measureSelect.value)] || presets[0];
        if (!Number.isFinite(amt) || amt <= 0 || !preset) {
          previewEl.textContent = '';
          return;
        }
        const per100 = (amt / preset.grams) * 100;
        const primaryUnit = Array.isArray(food.units) && food.units[0] && food.units[0].grams !== 1
          ? food.units[0]
          : null;
        const parts = [];
        if (primaryUnit) {
          const unitCost = fmtRupees((per100 * primaryUnit.grams) / 100);
          if (unitCost) parts.push(`≈ ${unitCost} per ${primaryUnit.label}`);
        }
        const per100Text = fmtRupees(per100);
        if (per100Text) parts.push(`${per100Text} / 100 g`);
        previewEl.textContent = parts.join(' · ');
      };

      amountInput.addEventListener('input', updatePreview);
      measureSelect.addEventListener('change', updatePreview);
      updatePreview();

      body.querySelector('#saveEpBtn').addEventListener('click', () => {
        const amt = parseDecimalInput(amountInput.value);
        const preset = presets[Number(measureSelect.value)] || presets[0];
        if (!Number.isFinite(amt) || amt <= 0 || amt > 100000) {
          errEl.textContent = 'Enter a valid price greater than 0.';
          errEl.hidden = false;
          amountInput.focus();
          return;
        }
        errEl.hidden = true;
        const newPrice = {
          amount: Math.round(amt * 100) / 100,
          unitLabel: preset.unitLabel,
          grams: preset.grams
        };

        if (food.isCustom) {
          const idx = state.customFoods.findIndex((f) => f.id === food.id);
          if (idx >= 0) {
            state.customFoods[idx] = { ...state.customFoods[idx], price: newPrice };
          }
        } else {
          state.priceOverrides[food.id] = newPrice;
        }
        const updated = syncFoodPriceToAllDays(food.id);
        saveState();
        renderFoods();
        renderToday();
        renderHistory();
        showToast(updated > 0 ? 'Price saved & updated across meals' : 'Grocery price saved');
        openFoodDetailSheet(food.id);
      });

      const resetBtn = body.querySelector('#resetEpBtn');
      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          delete state.priceOverrides[food.id];
          const updated = syncFoodPriceToAllDays(food.id);
          saveState();
          renderFoods();
          renderToday();
          renderHistory();
          showToast(updated > 0 ? 'Price reset across meals' : 'Reset to default price');
          openFoodDetailSheet(food.id);
        });
      }

      const clearBtn = body.querySelector('#clearEpBtn');
      if (clearBtn) {
        clearBtn.addEventListener('click', () => {
          const idx = state.customFoods.findIndex((f) => f.id === food.id);
          if (idx >= 0) {
            const copy = { ...state.customFoods[idx] };
            delete copy.price;
            state.customFoods[idx] = copy;
            const updated = syncFoodPriceToAllDays(food.id);
            saveState();
            renderFoods();
            renderToday();
            renderHistory();
            showToast(updated > 0 ? 'Price removed across meals' : 'Price removed');
            openFoodDetailSheet(food.id);
          }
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
        </div>

        <div class="sheet-group">
          <p class="sheet-kicker">Grocery price (optional)</p>
          <div class="qty-grid">
            <div class="field-row">
              <label class="field-label" for="cfPriceAmount">Price (₹)</label>
              <input type="text" inputmode="decimal" id="cfPriceAmount" class="field-input tabular" placeholder="e.g. 120" value="${esc(isEdit && existingFood.price ? String(existingFood.price.amount) : '')}" />
            </div>
            <div class="field-row">
              <label class="field-label" for="cfPriceMeasure">Per measure</label>
              <select id="cfPriceMeasure" class="field-select">
                <option value="kg|1000" ${!isEdit || !existingFood.price || existingFood.price.unitLabel === 'kg' ? 'selected' : ''}>kg (1000 g)</option>
                <option value="500 g|500" ${isEdit && existingFood.price && existingFood.price.grams === 500 ? 'selected' : ''}>500 g</option>
                <option value="250 g|250" ${isEdit && existingFood.price && existingFood.price.grams === 250 ? 'selected' : ''}>250 g</option>
                <option value="200 g|200" ${isEdit && existingFood.price && existingFood.price.grams === 200 ? 'selected' : ''}>200 g</option>
                <option value="100 g|100" ${isEdit && existingFood.price && existingFood.price.grams === 100 ? 'selected' : ''}>100 g</option>
                <option value="litre|1000" ${isEdit && existingFood.price && existingFood.price.unitLabel === 'litre' ? 'selected' : ''}>litre (1000 ml)</option>
                <option value="unit|0" ${isEdit && existingFood.price && extraUnit && Math.abs(existingFood.price.grams - extraUnit.grams) < 0.01 && existingFood.price.unitLabel === extraUnit.label ? 'selected' : ''}>per serving unit</option>
              </select>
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
        const priceAmountRaw = body.querySelector('#cfPriceAmount').value.trim();
        const priceMeasureVal = body.querySelector('#cfPriceMeasure').value;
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
        let customExtraUnit = null;
        if (unitLabel || unitGramsRaw) {
          const ug = parseDecimalInput(unitGramsRaw);
          if (!unitLabel || !Number.isFinite(ug) || ug <= 0 || ug > 5000) {
            err.textContent = 'For the optional serving unit, enter both a unit name and weight in grams (greater than 0).';
            err.hidden = false;
            return;
          }
          customExtraUnit = { label: unitLabel, grams: ug };
          units.push(customExtraUnit);
        }
        units.push({ label: 'g', grams: 1 });

        let priceObj = null;
        if (priceAmountRaw !== '') {
          const pAmt = parseDecimalInput(priceAmountRaw);
          if (!Number.isFinite(pAmt) || pAmt <= 0 || pAmt > 100000) {
            err.textContent = 'Enter a valid grocery price greater than 0 (or leave blank).';
            err.hidden = false;
            return;
          }
          const [mLabel, mGramsStr] = priceMeasureVal.split('|');
          if (mLabel === 'unit') {
            if (!customExtraUnit) {
              err.textContent = 'Add a serving unit above to price per serving unit, or choose kg / grams.';
              err.hidden = false;
              return;
            }
            priceObj = {
              amount: Math.round(pAmt * 100) / 100,
              unitLabel: customExtraUnit.label,
              grams: customExtraUnit.grams
            };
          } else {
            priceObj = {
              amount: Math.round(pAmt * 100) / 100,
              unitLabel: mLabel,
              grams: Number(mGramsStr)
            };
          }
        }

        const aliases = aliasesRaw
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

        if (isEdit) {
          const idx = state.customFoods.findIndex((f) => f.id === existingFood.id);
          if (idx >= 0) {
            const updated = {
              ...state.customFoods[idx],
              name,
              category,
              state: stateVal,
              stateLabel: stateVal,
              aliases,
              per100g: { kcal, protein, carbs, fat, fiber },
              units
            };
            if (priceObj) {
              updated.price = priceObj;
            } else {
              delete updated.price;
            }
            state.customFoods[idx] = updated;
          }
          const updatedToday = syncFoodChangesToToday(existingFood.id, {
            macros: true,
            meta: true
          });
          const updatedPriceDays = syncFoodPriceToAllDays(existingFood.id);
          saveState();
          renderFoods();
          renderToday();
          renderHistory();
          showToast(
            updatedToday > 0 || updatedPriceDays > 0
              ? 'Updated food & logged meals'
              : 'Custom food updated'
          );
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
          if (priceObj) newFood.price = priceObj;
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
        const costText = fmtRupees(calcGramsCost(getItemPricePer100g(item), check.grams));
        previewEl.innerHTML = `
          <div class="live-preview-top">
            <span class="sheet-kicker" style="margin:0;">Updated macros</span>
            <div class="live-preview-right tabular">
              <span class="live-preview-kcal">${esc(fmtKcal(m.kcal))} kcal</span>
              ${costText ? `<span class="live-preview-cost">${esc(costText)}</span>` : ''}
            </div>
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
              const favCostText = fmtRupees(sumItemListCost(fav.items));
              const names = fav.items.map((i) => i.name).join(', ');
              return `
                <div class="sheet-group">
                  <div class="meal-title-row" style="justify-content:space-between;align-items:flex-start;">
                    <strong style="font-size:16px;">${esc(fav.name)}</strong>
                    <div class="meal-kcal-stack tabular">
                      <span style="font-weight:700;">${esc(fmtKcal(totals.kcal))} kcal</span>
                      ${favCostText ? `<span class="meal-cost-sub">${esc(favCostText)}</span>` : ''}
                    </div>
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

  /* ==================== MANUAL KCAL/MACROS ENTRY SHEET ==================== */
  function openManualEntrySheet(defaultDateKey, { returnToDayDetail = false } = {}) {
    const initialDate =
      typeof defaultDateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(defaultDateKey)
        ? defaultDateKey
        : currentTodayKey;

    openSheet('Manual macros', (body) => {
      const getExisting = (dateKey) => {
        const d = state.days[dateKey];
        return d && d.manual ? d.manual : null;
      };

      const initManual = getExisting(initialDate);
      let selectedMode = initManual ? initManual.mode : 'add';

      body.innerHTML = `
        <div class="sheet-group">
          <div class="field-row">
            <label class="field-label" for="meDate">Date</label>
            <input type="date" id="meDate" class="field-input tabular" value="${esc(initialDate)}" />
          </div>
          <div class="field-row">
            <span class="field-label">Mode</span>
            <div class="segmented" role="tablist" aria-label="Manual entry mode">
              <button type="button" class="segmented-btn ${selectedMode === 'add' ? 'active' : ''}" data-me-mode="add" role="tab" aria-selected="${selectedMode === 'add' ? 'true' : 'false'}">Add to day</button>
              <button type="button" class="segmented-btn ${selectedMode === 'replace' ? 'active' : ''}" data-me-mode="replace" role="tab" aria-selected="${selectedMode === 'replace' ? 'true' : 'false'}">Replace day</button>
            </div>
            <p class="settings-note" id="meModeHint"></p>
          </div>
        </div>

        <div class="sheet-group">
          <p class="sheet-kicker">Manual calories &amp; macros</p>
          <div class="macro-inputs-grid">
            <div class="field-row">
              <label class="field-label" for="meKcal">Calories (kcal)</label>
              <input type="text" inputmode="decimal" id="meKcal" class="field-input tabular" placeholder="0" value="${esc(initManual ? fmtKcal(initManual.kcal) : '')}" />
            </div>
            <div class="field-row">
              <label class="field-label" for="meProtein">Protein (g)</label>
              <input type="text" inputmode="decimal" id="meProtein" class="field-input tabular" placeholder="0" value="${esc(initManual ? fmtMacro(initManual.protein) : '')}" />
            </div>
            <div class="field-row">
              <label class="field-label" for="meCarbs">Carbs (g)</label>
              <input type="text" inputmode="decimal" id="meCarbs" class="field-input tabular" placeholder="0" value="${esc(initManual ? fmtMacro(initManual.carbs) : '')}" />
            </div>
            <div class="field-row">
              <label class="field-label" for="meFat">Fat (g)</label>
              <input type="text" inputmode="decimal" id="meFat" class="field-input tabular" placeholder="0" value="${esc(initManual ? fmtMacro(initManual.fat) : '')}" />
            </div>
            <div class="field-row">
              <label class="field-label" for="meFiber">Fiber (g)</label>
              <input type="text" inputmode="decimal" id="meFiber" class="field-input tabular" placeholder="0" value="${esc(initManual ? fmtMacro(initManual.fiber) : '0')}" />
            </div>
          </div>
          <div class="field-row" style="margin-top:12px;">
            <label class="field-label" for="meNote">Note (optional)</label>
            <input type="text" id="meNote" class="field-input" maxlength="200" placeholder="e.g. Cheat day, dinner outside" value="${esc(initManual ? initManual.note : '')}" />
          </div>
          <p class="field-error" id="meError" hidden></p>
        </div>

        <div class="sheet-btn-stack">
          <button type="button" class="btn btn-primary btn-full" id="saveManualBtn">Save manual entry</button>
          <button type="button" class="btn btn-danger btn-full" id="deleteManualBtn" ${initManual ? '' : 'hidden'}>Delete manual entry</button>
        </div>
      `;

      const dateInput = body.querySelector('#meDate');
      const modeHint = body.querySelector('#meModeHint');
      const kcalInput = body.querySelector('#meKcal');
      const proteinInput = body.querySelector('#meProtein');
      const carbsInput = body.querySelector('#meCarbs');
      const fatInput = body.querySelector('#meFat');
      const fiberInput = body.querySelector('#meFiber');
      const noteInput = body.querySelector('#meNote');
      const errEl = body.querySelector('#meError');
      const deleteBtn = body.querySelector('#deleteManualBtn');

      const updateModeUI = () => {
        body.querySelectorAll('[data-me-mode]').forEach((btn) => {
          const isAct = btn.dataset.meMode === selectedMode;
          btn.classList.toggle('active', isAct);
          btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
        });
        modeHint.textContent =
          selectedMode === 'replace'
            ? "Replaces that day's totals — any logged meals for that date are ignored."
            : "Adds these macros on top of that day's logged meals.";
      };

      updateModeUI();

      body.querySelectorAll('[data-me-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedMode = btn.dataset.meMode === 'replace' ? 'replace' : 'add';
          updateModeUI();
        });
      });

      dateInput.addEventListener('change', () => {
        const dKey = dateInput.value;
        const existing = getExisting(dKey);
        if (existing) {
          selectedMode = existing.mode;
          kcalInput.value = fmtKcal(existing.kcal);
          proteinInput.value = fmtMacro(existing.protein);
          carbsInput.value = fmtMacro(existing.carbs);
          fatInput.value = fmtMacro(existing.fat);
          fiberInput.value = fmtMacro(existing.fiber);
          noteInput.value = existing.note || '';
          deleteBtn.hidden = false;
        } else {
          selectedMode = 'add';
          kcalInput.value = '';
          proteinInput.value = '';
          carbsInput.value = '';
          fatInput.value = '';
          fiberInput.value = '0';
          noteInput.value = '';
          deleteBtn.hidden = true;
        }
        errEl.hidden = true;
        updateModeUI();
      });

      body.querySelector('#saveManualBtn').addEventListener('click', () => {
        const dateKey = String(dateInput.value || '').trim();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
          errEl.textContent = 'Select a valid date.';
          errEl.hidden = false;
          return;
        }
        const kcal = parseDecimalInput(kcalInput.value);
        const protein = proteinInput.value.trim() === '' ? 0 : parseDecimalInput(proteinInput.value);
        const carbs = carbsInput.value.trim() === '' ? 0 : parseDecimalInput(carbsInput.value);
        const fat = fatInput.value.trim() === '' ? 0 : parseDecimalInput(fatInput.value);
        const fiber = fiberInput.value.trim() === '' ? 0 : parseDecimalInput(fiberInput.value);

        if ([kcal, protein, carbs, fat, fiber].some((n) => !Number.isFinite(n) || n < 0)) {
          errEl.textContent = 'Enter 0 or a positive number for calories and macros.';
          errEl.hidden = false;
          return;
        }
        if (kcal > 25000 || protein > 5000 || carbs > 5000 || fat > 5000 || fiber > 5000) {
          errEl.textContent = 'Values are too large — double-check your entry.';
          errEl.hidden = false;
          return;
        }
        errEl.hidden = true;

        const day = getDayRecord(dateKey, true);
        day.manual = {
          kcal: round1(kcal),
          protein: round1(protein),
          carbs: round1(carbs),
          fat: round1(fat),
          fiber: round1(fiber),
          note: noteInput.value.trim().slice(0, 200),
          mode: selectedMode,
          updatedAt: Date.now()
        };
        saveState();
        renderToday();
        renderHistory();
        showToast('Manual entry saved');

        if (returnToDayDetail && dateKey < currentTodayKey) {
          openHistoryDaySheet(dateKey);
        } else {
          closeSheet();
        }
      });

      deleteBtn.addEventListener('click', async () => {
        const dateKey = String(dateInput.value || '').trim();
        const day = state.days[dateKey];
        if (!day || !day.manual) return;
        const ok = await openConfirmDialog({
          title: 'Delete manual entry?',
          message: `Remove the manual macro entry for ${formatShortDate(dateKey)}?`,
          confirmLabel: 'Delete',
          destructive: true
        });
        if (!ok) return;
        delete day.manual;
        pruneEmptyDay(dateKey);
        saveState();
        renderToday();
        renderHistory();
        showToast('Manual entry deleted');

        if (returnToDayDetail && getMergedDayRecord(dateKey) && dateKey < currentTodayKey) {
          openHistoryDaySheet(dateKey);
        } else {
          closeSheet();
        }
      });
    });
  }

  /* ==================== HISTORY DAY DETAIL SHEET ==================== */
  function openHistoryDaySheet(dateKey) {
    const rec = getMergedDayRecord(dateKey);
    if (!rec) return;

    openSheet(formatShortDate(dateKey), (body) => {
      if (rec.source === 'excel') {
        body.innerHTML = `
          ${renderSummaryCardHtml(rec.totals, false, 0, rec.weight)}
          <div class="notice-box">
            <strong>Past Excel log (read-only)</strong> — Imported from your previous spreadsheet. This record cannot be edited or deleted.
          </div>
          <div class="sheet-btn-stack" style="margin-top:16px;">
            <button type="button" class="btn btn-tinted btn-full" id="histAddManualBtn">Add manual macros</button>
          </div>
        `;
        body.querySelector('#histAddManualBtn').addEventListener('click', () => {
          openManualEntrySheet(dateKey, { returnToDayDetail: true });
        });
        return;
      }

      const day = rec.day;
      const manual = day.manual || null;
      const meals = Array.isArray(day.meals) ? day.meals : [];

      const manualBlockHtml = manual
        ? `
          <div class="sheet-group">
            <div class="manual-day-top">
              <div style="min-width:0;flex:1;">
                <div class="manual-day-title">
                  <span>Manual entry</span>
                  <span class="label-tag tag-manual">${manual.mode === 'replace' ? 'Replace day' : 'Added to day'}</span>
                </div>
                <div class="meal-macro-line tabular">
                  <span class="color-protein">P ${esc(fmtMacro(manual.protein))}g</span>
                  <span class="color-carbs">C ${esc(fmtMacro(manual.carbs))}g</span>
                  <span class="color-fat">F ${esc(fmtMacro(manual.fat))}g</span>
                  <span class="color-fiber">Fib ${esc(fmtMacro(manual.fiber))}g</span>
                </div>
                ${manual.note ? `<p class="manual-day-note">${esc(manual.note)}</p>` : ''}
                ${
                  manual.mode === 'replace' && meals.length > 0
                    ? '<p class="manual-day-note">Logged meals below are ignored while Replace day is active.</p>'
                    : ''
                }
              </div>
              <span class="meal-kcal tabular">${esc(fmtKcal(manual.kcal))}<small>kcal</small></span>
            </div>
            <div class="manual-day-actions">
              <button type="button" class="meal-action-link" id="histEditManualBtn">Edit manual</button>
              <button type="button" class="meal-action-link danger" id="histDeleteManualBtn">Delete</button>
            </div>
          </div>
        `
        : '';

      const mealsHtml = meals
        .map((meal) => {
          const mt = sumItemListMacros(meal.items);
          const mealCostText = fmtRupees(sumItemListCost(meal.items));
          const rows = meal.items
            .map((item) => {
              const im = calcItemMacros(item.per100g, item.grams);
              const itemCostText = fmtRupees(calcItemCost(item));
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
                      <div class="meal-item-qty tabular">${esc(qtyDisplay)}${itemCostText ? ` · ${esc(itemCostText)}` : ''}</div>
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
                <div class="meal-kcal-stack tabular">
                  <span class="meal-kcal">${esc(fmtKcal(mt.kcal))}<small>kcal</small></span>
                  ${mealCostText ? `<span class="meal-cost-sub">${esc(mealCostText)}</span>` : ''}
                </div>
              </div>
              <div class="meal-body">
                ${rows ? `<ul class="meal-items-list">${rows}</ul>` : '<div class="meal-empty-note">No items</div>'}
              </div>
            </div>
          `;
        })
        .join('');

      body.innerHTML = `
        ${renderSummaryCardHtml(rec.totals, false, rec.cost, rec.weight)}
        ${manualBlockHtml}
        ${mealsHtml}
        <div class="sheet-btn-stack" style="margin-top:16px;">
          <button type="button" class="btn btn-tinted btn-full" id="histAddManualBtn">${manual ? 'Edit manual macros' : 'Add manual macros'}</button>
          ${meals.length > 0 ? '<button type="button" class="btn btn-tinted btn-full" id="histCopyTodayBtn">Copy meals to Today</button>' : ''}
          <button type="button" class="btn btn-danger btn-full" id="histDeleteDayBtn">Delete this day</button>
        </div>
      `;

      body.querySelector('#histAddManualBtn').addEventListener('click', () => {
        openManualEntrySheet(dateKey, { returnToDayDetail: true });
      });

      const editManualBtn = body.querySelector('#histEditManualBtn');
      if (editManualBtn) {
        editManualBtn.addEventListener('click', () => {
          openManualEntrySheet(dateKey, { returnToDayDetail: true });
        });
      }

      const deleteManualBtn = body.querySelector('#histDeleteManualBtn');
      if (deleteManualBtn) {
        deleteManualBtn.addEventListener('click', async () => {
          const ok = await openConfirmDialog({
            title: 'Delete manual entry?',
            message: `Remove the manual macro entry for ${formatShortDate(dateKey)}?`,
            confirmLabel: 'Delete',
            destructive: true
          });
          if (!ok) return;
          delete day.manual;
          pruneEmptyDay(dateKey);
          saveState();
          renderHistory();
          showToast('Manual entry deleted');
          if (getMergedDayRecord(dateKey)) {
            openHistoryDaySheet(dateKey);
          } else {
            closeSheet();
          }
        });
      }

      const copyBtn = body.querySelector('#histCopyTodayBtn');
      if (copyBtn) {
        copyBtn.addEventListener('click', async () => {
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
          meals.forEach((m) => {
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
      }

      body.querySelector('#histDeleteDayBtn').addEventListener('click', async () => {
        const ok = await openConfirmDialog({
          title: 'Delete day?',
          message: `Permanently delete ${formatShortDate(dateKey)} and all of its logged data?`,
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

  function openSettingsSheet(opts = {}) {
    const focusSync = Boolean(opts && opts.focusSync);
    openSheet('Settings', (body) => {
      const s = state.settings;
      const t = s.targets;
      const standalone = isStandaloneMode();
      const lastExportText = s.lastExportAt
        ? `Last exported: ${s.lastExportAt}`
        : 'Not exported yet';
      const todayWeight = getWeightForDate(currentTodayKey);
      const latestWeight = getLatestWeightEntry();
      const latestWeightNote = latestWeight
        ? `Latest: ${latestWeight.kg.toFixed(1)} kg · ${formatShortDate(latestWeight.date)}`
        : 'No weight logged yet';
      const lastSyncedText = syncConfig.lastSyncedAt
        ? `Last synced: ${syncConfig.lastSyncedAt}`
        : 'Not synced yet';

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
        <p class="section-heading" style="margin-top:0;">Body weight</p>
        <div class="sheet-group">
          <div class="field-row">
            <label class="field-label" for="weightInput">Current weight (kg)</label>
            <div class="inline-input-row">
              <input type="text" inputmode="decimal" id="weightInput" class="field-input tabular" placeholder="e.g. 65.5" value="${esc(todayWeight !== null ? todayWeight.toFixed(1) : '')}" autocomplete="off" />
              <button type="button" class="btn btn-primary" id="saveWeightBtn">Save</button>
            </div>
          </div>
          <p class="settings-note tabular" id="weightLatestNote">${esc(latestWeightNote)}</p>
          <p class="field-error" id="weightError" hidden></p>
        </div>

        <p class="section-heading">Daily targets (optional)</p>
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

        <p class="section-heading" id="cloudSyncSection">Cloud Sync (Google Sheet)</p>
        <div class="sheet-group">
          <div class="field-row">
            <label class="field-label" for="syncUrlInput">Web App URL</label>
            <input type="url" id="syncUrlInput" class="field-input" placeholder="https://script.google.com/macros/s/.../exec" value="${esc(syncConfig.url)}" autocomplete="off" autocapitalize="none" spellcheck="false" />
          </div>
          <div class="field-row">
            <label class="field-label" for="syncKeyInput">Secret Key</label>
            <div class="inline-input-row">
              <input type="password" id="syncKeyInput" class="field-input" placeholder="Enter your script secret key" value="${esc(syncConfig.key)}" autocomplete="off" autocapitalize="none" spellcheck="false" />
              <button type="button" class="btn btn-secondary" id="toggleSyncKeyVisBtn" style="border:1px solid var(--separator);">Show</button>
            </div>
          </div>
          <div class="field-row">
            <label class="field-label" for="syncDeviceInput">Device Name</label>
            <input type="text" id="syncDeviceInput" class="field-input" placeholder="e.g. Main iPhone" value="${esc(syncConfig.device)}" autocomplete="off" />
          </div>
          <p class="sync-status-line" id="syncLastSyncedText">${esc(lastSyncedText)}</p>
          <p class="sync-error-line" id="syncErrorLine" ${syncConfig.lastError ? '' : 'hidden'}>${syncConfig.lastError ? esc(`Sync error: ${syncConfig.lastError}`) : ''}</p>
          <div id="syncActionsWrap" class="sheet-btn-stack" style="margin-top:10px;" ${hasSyncUrlAndKey() ? '' : 'hidden'}>
            <button type="button" class="btn btn-primary btn-full" id="syncNowBtn">Sync now</button>
            <button type="button" class="btn btn-secondary btn-full" id="restoreCloudBtn" style="border:1px solid var(--separator);">Restore from cloud</button>
          </div>
          <p class="settings-note" style="margin-top:10px;">
            Enter Web App URL and Secret Key to show Sync now and Restore options. Both ask for confirmation first — nothing is uploaded or restored automatically.
          </p>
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
            <button type="button" class="btn btn-primary btn-full" id="exportCsvFromSettingsBtn">Export for Google Sheets (CSV)</button>
            <button type="button" class="btn btn-tinted btn-full" id="exportDataBtn">Export backup (JSON)</button>
            <button type="button" class="btn btn-secondary btn-full" id="importDataBtn" style="border:1px solid var(--separator);">Import backup (JSON)</button>
            <button type="button" class="btn btn-danger btn-full" id="clearHistoryBtn">Clear history</button>
          </div>
        </div>

        ${installSectionHtml}

        <p class="section-heading">About</p>
        <div class="sheet-group">
          <p class="settings-note">
            My Meals stores everything on this device${isSyncConfigured() ? ' (manual Google Sheet sync configured)' : ''}. Database includes ${BASE_FOODS.length} built-in foods (${state.customFoods.length} custom).
          </p>
        </div>
      `;

      // Body weight save
      const weightInput = body.querySelector('#weightInput');
      const weightErr = body.querySelector('#weightError');
      const weightNote = body.querySelector('#weightLatestNote');
      body.querySelector('#saveWeightBtn').addEventListener('click', () => {
        const kg = parseDecimalInput(weightInput.value);
        if (!Number.isFinite(kg) || kg <= 0 || kg > 500) {
          weightErr.textContent = 'Enter a valid weight in kg (e.g. 65.5).';
          weightErr.hidden = false;
          weightInput.focus();
          return;
        }
        weightErr.hidden = true;
        saveWeightEntry(currentTodayKey, kg);
        const latest = getLatestWeightEntry();
        if (latest && weightNote) {
          weightNote.textContent = `Latest: ${latest.kg.toFixed(1)} kg · ${formatShortDate(latest.date)}`;
        }
        weightInput.value = round1(kg).toFixed(1);
        renderToday();
        renderHistory();
        showToast(`Saved ${round1(kg).toFixed(1)} kg for today`);
      });

      // Daily targets
      const toggle = body.querySelector('#toggleTargets');
      const wrap = body.querySelector('#targetsFieldsWrap');
      toggle.addEventListener('change', () => {
        state.settings.targetsEnabled = toggle.checked;
        wrap.hidden = !toggle.checked;
        saveState();
        renderToday();
        renderHistory();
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
        renderHistory();
        showToast('Daily targets saved');
      });

      // Cloud Sync controls (manual, confirmation-gated)
      const syncUrlInput = body.querySelector('#syncUrlInput');
      const syncKeyInput = body.querySelector('#syncKeyInput');
      const syncDeviceInput = body.querySelector('#syncDeviceInput');
      const toggleKeyVisBtn = body.querySelector('#toggleSyncKeyVisBtn');
      const syncActionsWrap = body.querySelector('#syncActionsWrap');

      const readSyncInputs = () => {
        syncConfig.url = syncUrlInput.value.trim();
        syncConfig.key = syncKeyInput.value.trim();
        syncConfig.device = syncDeviceInput.value.trim();
      };

      const onSyncFieldChange = () => {
        readSyncInputs();
        if (syncActionsWrap) {
          syncActionsWrap.hidden = !hasSyncUrlAndKey();
        }
        saveSyncConfig();
        updateSyncChip();
      };

      syncUrlInput.addEventListener('input', onSyncFieldChange);
      syncKeyInput.addEventListener('input', onSyncFieldChange);
      syncDeviceInput.addEventListener('input', onSyncFieldChange);

      toggleKeyVisBtn.addEventListener('click', () => {
        const isPwd = syncKeyInput.type === 'password';
        syncKeyInput.type = isPwd ? 'text' : 'password';
        toggleKeyVisBtn.textContent = isPwd ? 'Hide' : 'Show';
      });

      body.querySelector('#syncNowBtn').addEventListener('click', () => {
        readSyncInputs();
        saveSyncConfig();
        triggerCloudSync();
      });

      body.querySelector('#restoreCloudBtn').addEventListener('click', () => {
        readSyncInputs();
        saveSyncConfig();
        restoreFromCloud();
      });

      if (focusSync) {
        requestAnimationFrame(() => {
          const sec = body.querySelector('#cloudSyncSection');
          if (sec && typeof sec.scrollIntoView === 'function') {
            sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
          if (!isValidSyncUrl(syncConfig.url)) {
            syncUrlInput.focus();
          } else if (!syncConfig.key) {
            syncKeyInput.focus();
          } else if (!syncConfig.device) {
            syncDeviceInput.focus();
          }
        });
      }

      const exportCsvSettingsBtn = body.querySelector('#exportCsvFromSettingsBtn');
      if (exportCsvSettingsBtn) {
        exportCsvSettingsBtn.addEventListener('click', exportHistoryCsv);
      }

      body.querySelector('#exportDataBtn').addEventListener('click', exportBackupJson);
      body.querySelector('#importDataBtn').addEventListener('click', () => {
        const input = document.getElementById('importFileInput');
        if (input) {
          input.value = '';
          input.click();
        }
      });

      const clearHistoryBtn = body.querySelector('#clearHistoryBtn');
      if (clearHistoryBtn) {
        clearHistoryBtn.addEventListener('click', async () => {
          const pastDayKeys = Object.keys(state.days).filter((k) => k !== currentTodayKey);
          if (pastRecords.length === 0 && pastDayKeys.length === 0) {
            showToast('History is already empty');
            return;
          }

          const firstOk = await openConfirmDialog({
            title: 'Clear saved history?',
            message:
              'This removes all saved past days and Excel history from local storage on this device. Today\'s meals, favourites, custom foods, and cloud sync settings will not be deleted.',
            confirmLabel: 'Continue',
            destructive: true
          });
          if (!firstOk) return;

          const secondOk = await openConfirmDialog({
            title: 'Confirm clear history',
            message:
              'Are you sure? This permanently clears local history on this phone (your Google Sheet backup will not be touched).',
            confirmLabel: 'Yes, clear history',
            destructive: true
          });
          if (!secondOk) return;

          applyPastRecords([], { persist: true });
          for (let i = 0; i < pastDayKeys.length; i++) {
            delete state.days[pastDayKeys[i]];
          }
          // Skip cloud sync so clearing local history never overwrites your Google Sheet backup
          saveState({ skipSync: true });
          overviewExpanded = false;
          closeSheet();
          renderToday();
          renderHistory();
          showToast('Local history cleared');
        });
      }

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

  /* ==================== ONE-TAP CSV EXPORT FOR GOOGLE SHEETS ==================== */
  function buildDayCsvEntries() {
    const keys = Object.keys(state.days)
      .filter((k) => hasAppDayData(state.days[k]))
      .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

    return keys.map((dateKey) => {
      const day = state.days[dateKey];
      const totals = calcAppDayTotals(day);
      const costInr = Math.round(calcAppDayCost(day));
      const weightVal = getWeightForDate(dateKey);
      const type = getAppDayType(day);
      const parts = [];
      if (Array.isArray(day.meals) && day.meals.length > 0 && !(day.manual && day.manual.mode === 'replace')) {
        const mealNames = day.meals
          .map((m) => String(m.name || '').trim())
          .filter(Boolean)
          .join(', ');
        if (mealNames) parts.push(mealNames);
      }
      if (day.manual) {
        parts.push(day.manual.note ? `Manual: ${day.manual.note}` : 'Manual entry');
      }
      return {
        date: dateKey,
        weight: weightVal !== null ? round1(weightVal) : '',
        type,
        kcal: Math.round(safeNum(totals.kcal)),
        protein: round1(totals.protein),
        carbs: round1(totals.carbs),
        fat: round1(totals.fat),
        fiber: round1(totals.fiber),
        costInr,
        mealsSummary: parts.join(' · ')
      };
    });
  }

  function csvEscape(val) {
    const s = String(val ?? '');
    if (/[",\n\r]/.test(s)) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  }

  function exportHistoryCsv() {
    const entries = buildDayCsvEntries();
    if (entries.length === 0) {
      showToast('No logged days to export yet');
      return;
    }
    const header = ['Date', 'Weight (kg)', 'Type', 'Calories (kcal)', 'Protein (g)', 'Carbs (g)', 'Fat (g)', 'Fiber (g)', 'Cost (INR)', 'Meals'];
    const rows = [header].concat(
      entries.map((d) => [d.date, d.weight, d.type, d.kcal, d.protein, d.carbs, d.fat, d.fiber, d.costInr, d.mealsSummary])
    );
    const csv = rows.map((r) => r.map(csvEscape).join(',')).join('\r\n');
    try {
      const exportDate = getLocalDateKey();
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `my-meals-sheets-${exportDate}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(`Exported ${entries.length} ${entries.length === 1 ? 'day' : 'days'} as CSV`);
    } catch (_) {
      showToast('Could not export CSV');
    }
  }

  /* ==================== EXPORT & IMPORT JSON ==================== */
  function exportBackupJson() {
    try {
      const exportDate = getLocalDateKey();
      state.settings.lastExportAt = formatShortDate(exportDate);
      saveState({ skipSync: true });

      const payload = JSON.stringify(buildCleanStateSnapshot(), null, 2);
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
      if (parsed && Array.isArray(parsed.pastRecords) && parsed.pastRecords.length > 0) {
        applyPastRecords(parsed.pastRecords, { persist: true });
      }
      seedPastWeightsIntoState();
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

    // Settings & sync status chip
    document.getElementById('openSettingsBtn').addEventListener('click', () => openSettingsSheet());
    const syncChip = document.getElementById('syncStatusChip');
    if (syncChip) {
      syncChip.addEventListener('click', () => {
        if (!isSyncConfigured()) {
          openSettingsSheet({ focusSync: true });
          showToast(
            !hasSyncUrlAndKey()
              ? 'Enter Web App URL and Secret Key to sync'
              : !isValidSyncUrl(syncConfig.url)
                ? 'Enter a valid https:// Web App URL'
                : 'Enter a Device Name to sync'
          );
          return;
        }
        triggerCloudSync();
      });
    }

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
      const editManualBtn = e.target.closest('[data-edit-manual-date]');
      if (editManualBtn) {
        openManualEntrySheet(editManualBtn.dataset.editManualDate);
        return;
      }

      const deleteManualBtn = e.target.closest('[data-delete-manual-date]');
      if (deleteManualBtn) {
        const dKey = deleteManualBtn.dataset.deleteManualDate;
        const day = state.days[dKey];
        if (!day || !day.manual) return;
        const ok = await openConfirmDialog({
          title: 'Delete manual entry?',
          message: "Remove today's manual macro entry?",
          confirmLabel: 'Delete',
          destructive: true
        });
        if (!ok) return;
        delete day.manual;
        pruneEmptyDay(dKey);
        saveState();
        renderToday();
        renderHistory();
        showToast('Manual entry deleted');
        return;
      }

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
        saveState({ skipSync: true });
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
    const openManualEntryBtn = document.getElementById('openManualEntryBtn');
    if (openManualEntryBtn) {
      openManualEntryBtn.addEventListener('click', () => openManualEntrySheet(currentTodayKey));
    }

    const exportHistoryCsvBtn = document.getElementById('exportHistoryCsvBtn');
    if (exportHistoryCsvBtn) {
      exportHistoryCsvBtn.addEventListener('click', exportHistoryCsv);
    }

    document.getElementById('historyListMount').addEventListener('click', (e) => {
      const modeBtn = e.target.closest('[data-overview-mode]');
      if (modeBtn) {
        const nextMode = modeBtn.dataset.overviewMode;
        overviewMode = nextMode === 'monthly' || nextMode === 'all' ? nextMode : 'weekly';
        overviewExpanded = false;
        renderHistory();
        return;
      }
      const moreBtn = e.target.closest('[data-overview-more]');
      if (moreBtn) {
        overviewExpanded = !overviewExpanded;
        renderHistory();
        return;
      }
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

    // Midnight rollover & network status listeners
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        checkMidnightRollover();
      }
    });
    window.addEventListener('focus', checkMidnightRollover);
    window.addEventListener('online', updateSyncChip);
    window.addEventListener('offline', updateSyncChip);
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
    const hadController = Boolean(navigator.serviceWorker.controller);
    let reloadedForSw = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController && !reloadedForSw) {
        reloadedForSw = true;
        window.location.reload();
      }
    });
    window.addEventListener('load', () => {
      try {
        navigator.serviceWorker
          .register('./sw.js', { updateViaCache: 'none' })
          .then((reg) => {
            reg.update().catch(() => {});
            document.addEventListener('visibilitychange', () => {
              if (document.visibilityState === 'visible') {
                reg.update().catch(() => {});
              }
            });
          })
          .catch(() => {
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
    initPastData();
    seedPastWeightsIntoState();
    syncConfig = loadSyncConfig();
    currentTodayKey = getLocalDateKey();
    preventAppZoom();
    bindEvents();
    updateSyncChip();
    renderAll();
    registerServiceWorker();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
