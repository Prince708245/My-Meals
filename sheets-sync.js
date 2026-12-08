/* ==========================================================================
   My Meals — Direct Google Sheets Sync (sheets-sync.js)
   Zero Firebase, zero OAuth popups. Connects directly to your Google Sheet
   via a lightweight Google Apps Script Web App hosted inside your sheet.
   ========================================================================== */

(() => {
  'use strict';

  const DEFAULT_SPREADSHEET_ID = '1Ff1dgJ6Tgf3mzW5zNpgqQGA8Mhen2BC7xNuDhLFQ2Uk';
  const DEFAULT_SPREADSHEET_URL = `https://docs.google.com/spreadsheets/d/${DEFAULT_SPREADSHEET_ID}/edit`;

  const APPS_SCRIPT_CODE = `// My Meals -> Google Sheets Macros Tracker Sync
// Paste in: Extensions -> Apps Script -> Deploy -> New deployment -> Web app
// Execute as: Me | Who has access: Anyone

const FALLBACK_SHEET_ID = '${DEFAULT_SPREADSHEET_ID}';
const STANDARD_HEADERS = [
  'Date',
  'Calories (kcal)',
  'Protein (g)',
  'Carbs (g)',
  'Fat (g)',
  'Fiber (g)',
  'Meals'
];

function getSpreadsheet_() {
  return SpreadsheetApp.getActiveSpreadsheet() || SpreadsheetApp.openById(FALLBACK_SHEET_ID);
}

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  try {
    const ss = getSpreadsheet_();
    return jsonOut_({
      ok: true,
      title: ss.getName(),
      sheets: ss.getSheets().map(function(s) { return s.getName(); })
    });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const body = JSON.parse(raw);
    const action = body.action || 'sync';
    const ss = getSpreadsheet_();

    if (action === 'meta') {
      return jsonOut_({
        ok: true,
        title: ss.getName(),
        sheets: ss.getSheets().map(function(s) { return s.getName(); })
      });
    }

    if (action === 'createTab') {
      const name = String(body.tabTitle || 'My Meals History').trim() || 'My Meals History';
      let sheet = ss.getSheetByName(name);
      if (!sheet) {
        sheet = ss.insertSheet(name);
      }
      return jsonOut_({
        ok: true,
        title: sheet.getName(),
        sheets: ss.getSheets().map(function(s) { return s.getName(); })
      });
    }

    const sheetTitle = String(body.sheetTitle || '').trim();
    const sheet = sheetTitle ? ss.getSheetByName(sheetTitle) : ss.getSheets()[0];
    if (!sheet) {
      return jsonOut_({ ok: false, error: 'Sheet tab "' + sheetTitle + '" not found.' });
    }

    const days = Array.isArray(body.days) ? body.days : [];
    const plan = buildPlan_(ss, sheet, days);

    if (action === 'inspect') {
      return jsonOut_({
        ok: true,
        status: plan.status,
        spreadsheetTitle: ss.getName(),
        sheetTitle: sheet.getName(),
        needsHeader: plan.needsHeader,
        detectedLabels: plan.detectedLabels,
        updateCount: plan.updates.length,
        appendCount: plan.appends.length
      });
    }

    if (action === 'sync') {
      if (plan.status !== 'ready') {
        return jsonOut_({
          ok: false,
          code: 'no-matching-headers',
          error: 'No matching Date + macro columns found on "' + sheet.getName() + '".'
        });
      }
      const result = applyPlan_(sheet, plan);
      return jsonOut_({
        ok: true,
        spreadsheetTitle: ss.getName(),
        sheetTitle: sheet.getName(),
        updatedCount: result.updatedCount,
        appendedCount: result.appendedCount
      });
    }

    return jsonOut_({ ok: false, error: 'Unknown action: ' + action });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function classifyHeader_(cellText) {
  const raw = String(cellText || '').trim().toLowerCase();
  if (!raw) return null;
  if (/(target|goal|left|remain|diff|%|pct|percent|avg|average|ratio|per\\s*kg|burn)/i.test(raw)) {
    return null;
  }
  const clean = raw.replace(/[()[\\]_\\-:/]+/g, ' ').replace(/\\s+/g, ' ').trim();
  if (/^(date|day|log date|entry date)$/.test(clean) || /\\bdate\\b/.test(clean)) {
    if (!/updated|created/.test(clean)) return 'date';
  }
  if (/\\b(kcal|calories|calorie|cal|energy)\\b/.test(clean) || /^cals?$/.test(clean)) return 'kcal';
  if (/\\b(protein|proteins|prot)\\b/.test(clean) || /^p(\\s+g)?$/.test(clean)) return 'protein';
  if (/\\b(carbs|carb|carbohydrates|carbohydrate)\\b/.test(clean) || /^c(\\s+g)?$/.test(clean)) return 'carbs';
  if (/\\b(fats|fat|lipids)\\b/.test(clean) || /^f(\\s+g)?$/.test(clean)) {
    if (!/(saturated|trans|mono|poly|body\\s*fat)/.test(clean)) return 'fat';
  }
  if (/\\b(fiber|fibre|fib|dietary fiber|dietary fibre)\\b/.test(clean)) return 'fiber';
  if (/^(meals|meal|foods|items|notes|meal summary|meals logged|log|details)$/.test(clean)) return 'meals';
  return null;
}

function detectHeaderRow_(displayRows) {
  const maxScan = Math.min(12, displayRows.length);
  let best = null;
  for (let r = 0; r < maxScan; r++) {
    const row = displayRows[r] || [];
    const map = {};
    for (let c = 0; c < row.length; c++) {
      const key = classifyHeader_(row[c]);
      if (key && map[key] === undefined) map[key] = c;
    }
    const macroCount = ['kcal', 'protein', 'carbs', 'fat', 'fiber'].filter(function(k) {
      return map[k] !== undefined;
    }).length;
    if (map.date !== undefined && macroCount >= 2) {
      const score = macroCount * 10 + (map.meals !== undefined ? 2 : 0);
      if (!best || score > best.score) {
        best = { headerRowIndex: r + 1, columns: map, score: score };
      }
    }
  }
  return best;
}

function cellToDateKey_(rawVal, displayVal, tz) {
  if (rawVal instanceof Date && !isNaN(rawVal.getTime())) {
    return Utilities.formatDate(rawVal, tz, 'yyyy-MM-dd');
  }
  const s = String(displayVal || rawVal || '').trim();
  if (!s) return null;

  const iso = s.match(/^(\\d{4})[-/](\\d{1,2})[-/](\\d{1,2})/);
  if (iso) {
    return iso[1] + '-' + ('0' + iso[2]).slice(-2) + '-' + ('0' + iso[3]).slice(-2);
  }
  const slash = s.match(/^(\\d{1,2})[-/](\\d{1,2})[-/](\\d{4})$/);
  if (slash) {
    let d = Number(slash[1]);
    let m = Number(slash[2]);
    if (d <= 12 && m > 12) { const tmp = d; d = m; m = tmp; }
    return slash[3] + '-' + ('0' + m).slice(-2) + '-' + ('0' + d).slice(-2);
  }
  const parsed = new Date(s);
  if (!isNaN(parsed.getTime())) {
    return Utilities.formatDate(parsed, tz, 'yyyy-MM-dd');
  }
  return null;
}

function dateKeyToDate_(key) {
  const parts = String(key).split('-').map(Number);
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

function buildPlan_(ss, sheet, dayEntries) {
  const tz = ss.getSpreadsheetTimeZone() || 'Asia/Kolkata';
  const sortedDays = dayEntries.slice().sort(function(a, b) {
    return a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
  });

  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();

  if (lastRow === 0 || lastCol === 0) {
    return {
      status: 'ready',
      needsHeader: true,
      columns: { date: 0, kcal: 1, protein: 2, carbs: 3, fat: 4, fiber: 5, meals: 6 },
      detectedLabels: ['Date', 'Calories', 'Protein', 'Carbs', 'Fat', 'Fiber', 'Meals'],
      updates: [],
      appends: sortedDays.map(function(d) {
        return {
          date: d.date,
          rowValues: [dateKeyToDate_(d.date), d.kcal, d.protein, d.carbs, d.fat, d.fiber, d.mealsSummary || '']
        };
      })
    };
  }

  const range = sheet.getRange(1, 1, lastRow, Math.min(lastCol, 26));
  const rawValues = range.getValues();
  const displayValues = range.getDisplayValues();

  const detected = detectHeaderRow_(displayValues);
  if (!detected) {
    return {
      status: 'no-matching-headers',
      needsHeader: false,
      detectedLabels: [],
      updates: [],
      appends: []
    };
  }

  const cols = detected.columns;
  const dateCol = cols.date;
  const dateToRow = {};
  for (let r = detected.headerRowIndex; r < rawValues.length; r++) {
    const key = cellToDateKey_(rawValues[r][dateCol], displayValues[r][dateCol], tz);
    if (key && !dateToRow[key]) {
      dateToRow[key] = r + 1;
    }
  }

  const fieldDefs = [
    { key: 'kcal', label: 'Calories' },
    { key: 'protein', label: 'Protein' },
    { key: 'carbs', label: 'Carbs' },
    { key: 'fat', label: 'Fat' },
    { key: 'fiber', label: 'Fiber' },
    { key: 'meals', label: 'Meals' }
  ];

  const detectedLabels = ['Date'].concat(
    fieldDefs.filter(function(f) { return cols[f.key] !== undefined; }).map(function(f) { return f.label; })
  );

  const updates = [];
  const appends = [];
  const maxCol = Math.max.apply(null, Object.keys(cols).map(function(k) { return cols[k]; }));

  sortedDays.forEach(function(d) {
    const mapVal = {
      date: dateKeyToDate_(d.date),
      kcal: d.kcal,
      protein: d.protein,
      carbs: d.carbs,
      fat: d.fat,
      fiber: d.fiber,
      meals: d.mealsSummary || ''
    };
    const existingRow = dateToRow[d.date];
    if (existingRow) {
      const cells = [];
      fieldDefs.forEach(function(f) {
        if (cols[f.key] !== undefined) {
          cells.push({ col: cols[f.key] + 1, value: mapVal[f.key] });
        }
      });
      updates.push({ row: existingRow, cells: cells });
    } else {
      const rowValues = new Array(maxCol + 1).fill('');
      Object.keys(cols).forEach(function(k) {
        rowValues[cols[k]] = mapVal[k];
      });
      appends.push({ date: d.date, rowValues: rowValues });
    }
  });

  return {
    status: 'ready',
    needsHeader: false,
    columns: cols,
    detectedLabels: detectedLabels,
    updates: updates,
    appends: appends
  };
}

function applyPlan_(sheet, plan) {
  if (plan.needsHeader) {
    const allRows = [STANDARD_HEADERS].concat(plan.appends.map(function(a) { return a.rowValues; }));
    sheet.getRange(1, 1, allRows.length, STANDARD_HEADERS.length).setValues(allRows);
    sheet.getRange(1, 1, 1, STANDARD_HEADERS.length).setFontWeight('bold');
    if (plan.appends.length > 0) {
      sheet.getRange(2, 1, plan.appends.length, 1).setNumberFormat('yyyy-mm-dd');
    }
    return { updatedCount: 0, appendedCount: plan.appends.length };
  }

  plan.updates.forEach(function(u) {
    u.cells.forEach(function(cell) {
      sheet.getRange(u.row, cell.col).setValue(cell.value);
    });
  });

  if (plan.appends.length > 0) {
    const startRow = sheet.getLastRow() + 1;
    const width = plan.appends[0].rowValues.length;
    const values = plan.appends.map(function(a) { return a.rowValues; });
    sheet.getRange(startRow, 1, values.length, width).setValues(values);
    if (plan.columns && plan.columns.date !== undefined) {
      sheet.getRange(startRow, plan.columns.date + 1, values.length, 1).setNumberFormat('yyyy-mm-dd');
    }
  }

  return { updatedCount: plan.updates.length, appendedCount: plan.appends.length };
}`;

  /* ==================== URL VALIDATION ==================== */
  function validateWebAppUrl(raw) {
    const url = String(raw || '').trim();
    if (!url) {
      return { valid: false, message: 'Paste your Google Apps Script Web App URL.' };
    }
    if (/docs\.google\.com\/spreadsheets/i.test(url)) {
      return {
        valid: false,
        message: 'That is your Google Sheet link. Paste the Apps Script Web App URL (starts with https://script.google.com/macros/s/.../exec).'
      };
    }
    if (!/^https:\/\/script\.google\.com\/macros\/s\/[a-zA-Z0-9_-]+\/exec(\?.*)?$/i.test(url)) {
      if (/\/dev(\?.*)?$/i.test(url)) {
        return {
          valid: false,
          message: 'Use the production Web App URL ending in /exec (not /dev).'
        };
      }
      return {
        valid: false,
        message: 'Enter a valid Google Apps Script Web App URL ending in /exec.'
      };
    }
    return { valid: true, url };
  }

  /* ==================== FETCH HELPERS (CORS SIMPLE REQUESTS) ==================== */
  async function requestAppsScript(webAppUrl, payload) {
    const check = validateWebAppUrl(webAppUrl);
    if (!check.valid) {
      throw new Error(check.message);
    }
    if (!navigator.onLine) {
      throw new Error('You appear to be offline. Connect to the internet to sync with Google Sheets.');
    }

    let res;
    try {
      if (payload === null) {
        res = await fetch(check.url, { method: 'GET', redirect: 'follow' });
      } else {
        // Use text/plain to stay a CORS simple request (no OPTIONS preflight required by Apps Script)
        res = await fetch(check.url, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify(payload),
          redirect: 'follow'
        });
      }
    } catch (_) {
      throw new Error(
        'Could not reach your Google Sheet Web App. Make sure it is deployed with "Who has access: Anyone" and your internet is connected.'
      );
    }

    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch (_) {
      throw new Error(
        'Unexpected response from Apps Script. Make sure you deployed it as a Web App with "Who has access: Anyone" and used the /exec URL.'
      );
    }

    if (!data || data.ok === false) {
      throw new Error((data && data.error) || 'Google Sheet sync failed.');
    }
    return data;
  }

  async function fetchSpreadsheetMeta(webAppUrl) {
    const data = await requestAppsScript(webAppUrl, null);
    const sheets = Array.isArray(data.sheets)
      ? data.sheets.filter((s) => typeof s === 'string' && s.trim()).map((title) => ({ title }))
      : [];
    return {
      title: data.title || 'Google Sheet',
      sheets
    };
  }

  async function createSheetTab(webAppUrl, tabTitle) {
    const cleanTitle = String(tabTitle || '').trim() || 'My Meals History';
    const data = await requestAppsScript(webAppUrl, {
      action: 'createTab',
      tabTitle: cleanTitle
    });
    return {
      title: data.title || cleanTitle,
      sheets: Array.isArray(data.sheets) ? data.sheets.map((title) => ({ title })) : []
    };
  }

  async function inspectSync(webAppUrl, sheetTitle, dayEntries) {
    if (!sheetTitle) throw new Error('Select a sheet tab first.');
    if (!Array.isArray(dayEntries) || dayEntries.length === 0) {
      throw new Error('No logged days found to sync yet.');
    }
    return requestAppsScript(webAppUrl, {
      action: 'inspect',
      sheetTitle,
      days: dayEntries
    });
  }

  async function executeSync(webAppUrl, sheetTitle, dayEntries) {
    if (!sheetTitle) throw new Error('Select a sheet tab first.');
    if (!Array.isArray(dayEntries) || dayEntries.length === 0) {
      throw new Error('No logged days found to sync yet.');
    }
    return requestAppsScript(webAppUrl, {
      action: 'sync',
      sheetTitle,
      days: dayEntries
    });
  }

  window.MY_MEALS_SHEETS = Object.freeze({
    DEFAULT_SPREADSHEET_ID,
    DEFAULT_SPREADSHEET_URL,
    APPS_SCRIPT_CODE,
    validateWebAppUrl,
    fetchSpreadsheetMeta,
    createSheetTab,
    inspectSync,
    executeSync
  });
})();
