/* ==========================================================================
   My Meals — Direct One-Tap Google Sheets Sync (sheets-sync.js)
   Client-side Google Sign-In (Firebase Auth) + Google Sheets API v4.
   In-memory access token only (never persisted to storage).
   No Firebase database used — all app data stays local and syncs straight to
   the user's Google Sheet without touching any existing sheet scripts.
   ========================================================================== */

(() => {
  'use strict';

  const DEFAULT_SPREADSHEET_ID = '1Ff1dgJ6Tgf3mzW5zNpgqQGA8Mhen2BC7xNuDhLFQ2Uk';

  const SCOPES = [
    'https://www.googleapis.com/auth/spreadsheets'
  ];

  const FIREBASE_VERSION = '11.6.0';
  const FIREBASE_APP_CDN = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-app.js`;
  const FIREBASE_AUTH_CDN = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-auth.js`;
  const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

  const STANDARD_HEADERS = [
    'Date',
    'Calories (kcal)',
    'Protein (g)',
    'Carbs (g)',
    'Fat (g)',
    'Fiber (g)',
    'Meals'
  ];

  // Strictly in-memory auth & OAuth access token cache (NEVER written to localStorage/sessionStorage)
  let firebaseInitPromise = null;
  let firebaseAuth = null;
  let firebaseAuthMod = null;
  let googleProvider = null;
  let isSigningIn = false;
  let cachedAccessToken = null;
  let currentUser = null;
  let authListeners = [];

  /* ==================== AUTH STATE & LISTENERS ==================== */
  function getAuthState() {
    return {
      signedIn: Boolean(currentUser && cachedAccessToken),
      needsAuth: !cachedAccessToken,
      user: currentUser
        ? {
            displayName: currentUser.displayName || '',
            email: currentUser.email || ''
          }
        : null
    };
  }

  function notifyAuthListeners() {
    const snap = getAuthState();
    authListeners.forEach((fn) => {
      try {
        fn(snap);
      } catch (_) {
        // Ignore listener errors
      }
    });
  }

  function subscribeAuth(listener) {
    if (typeof listener !== 'function') return () => {};
    authListeners.push(listener);
    return () => {
      authListeners = authListeners.filter((fn) => fn !== listener);
    };
  }

  /* ==================== LAZY AUTH SDK INIT ==================== */
  async function ensureAuthReady() {
    if (firebaseAuth && firebaseAuthMod && googleProvider) {
      return { auth: firebaseAuth, authMod: firebaseAuthMod, provider: googleProvider };
    }
    if (firebaseInitPromise) {
      return firebaseInitPromise;
    }

    firebaseInitPromise = (async () => {
      let config;
      try {
        const res = await fetch('./firebase-applet-config.json', { cache: 'no-cache' });
        if (!res.ok) throw new Error('Config load failed');
        config = await res.json();
      } catch (_) {
        firebaseInitPromise = null;
        throw new Error('Could not load sign-in configuration. Reload the app while online.');
      }

      if (!navigator.onLine) {
        firebaseInitPromise = null;
        throw new Error('You are offline. Connect to the internet to sync with Google Sheets.');
      }

      let appMod;
      let authMod;
      try {
        [appMod, authMod] = await Promise.all([
          import(FIREBASE_APP_CDN),
          import(FIREBASE_AUTH_CDN)
        ]);
      } catch (_) {
        firebaseInitPromise = null;
        throw new Error('Could not load Google Sign-In. Check your internet connection.');
      }

      const existingApps = typeof appMod.getApps === 'function' ? appMod.getApps() : [];
      const app = existingApps.length > 0 ? existingApps[0] : appMod.initializeApp(config);
      const auth = authMod.getAuth(app);

      const provider = new authMod.GoogleAuthProvider();
      SCOPES.forEach((scope) => provider.addScope(scope));
      provider.setCustomParameters({ prompt: 'select_account' });

      authMod.onAuthStateChanged(auth, (user) => {
        if (user) {
          currentUser = user;
          if (!cachedAccessToken && !isSigningIn) {
            cachedAccessToken = null;
          }
        } else {
          currentUser = null;
          cachedAccessToken = null;
        }
        notifyAuthListeners();
      });

      firebaseAuth = auth;
      firebaseAuthMod = authMod;
      googleProvider = provider;

      return { auth, authMod, provider };
    })();

    return firebaseInitPromise;
  }

  function initAuth(onChange) {
    const unsub = subscribeAuth(onChange);
    if (navigator.onLine) {
      ensureAuthReady().catch(() => {});
    }
    return unsub;
  }

  function mapAuthError(err) {
    const code = err && err.code ? String(err.code) : '';
    if (code === 'auth/popup-blocked') {
      return new Error('Sign-in popup was blocked. Please allow popups for this site and try again.');
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return new Error('Sign-in was cancelled.');
    }
    if (code === 'auth/unauthorized-domain') {
      return new Error(
        `Google Sign-In is not enabled on ${window.location.hostname} yet. Open the app from your preview link or allow this domain in Google/Firebase Authentication settings.`
      );
    }
    if (code === 'auth/network-request-failed') {
      return new Error('Network error during sign-in. Check your connection and try again.');
    }
    return err instanceof Error ? err : new Error('Google Sign-In failed. Please try again.');
  }

  async function googleSignIn() {
    const { auth, authMod, provider } = await ensureAuthReady();
    try {
      isSigningIn = true;
      const result = await authMod.signInWithPopup(auth, provider);
      const credential = authMod.GoogleAuthProvider.credentialFromResult(result);
      if (!credential || !credential.accessToken) {
        throw new Error('Could not obtain Google Sheets permission. Please sign in again.');
      }
      cachedAccessToken = credential.accessToken;
      currentUser = result.user;
      notifyAuthListeners();
      return { user: result.user, accessToken: cachedAccessToken };
    } catch (err) {
      throw mapAuthError(err);
    } finally {
      isSigningIn = false;
    }
  }

  async function getAccessToken() {
    return cachedAccessToken;
  }

  async function logout() {
    cachedAccessToken = null;
    currentUser = null;
    if (firebaseAuth) {
      try {
        await firebaseAuth.signOut();
      } catch (_) {
        // Ignore sign-out network errors
      }
    }
    notifyAuthListeners();
  }

  /* ==================== SPREADSHEET ID & A1 HELPERS ==================== */
  function parseSpreadsheetId(input) {
    const raw = String(input || '').trim();
    if (!raw) return '';
    const urlMatch = raw.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    if (urlMatch && urlMatch[1]) return urlMatch[1];
    const idMatch = raw.match(/^[a-zA-Z0-9-_]{20,}$/);
    return idMatch ? raw : '';
  }

  function quoteSheetName(sheetTitle) {
    const escaped = String(sheetTitle || '').replace(/'/g, "''");
    return `'${escaped}'`;
  }

  function colIndexToLetter(idx) {
    let n = idx + 1;
    let out = '';
    while (n > 0) {
      const rem = (n - 1) % 26;
      out = String.fromCharCode(65 + rem) + out;
      n = Math.floor((n - 1) / 26);
    }
    return out;
  }

  /* ==================== SHEETS API FETCH WRAPPER ==================== */
  async function sheetsFetch(url, options = {}) {
    if (!navigator.onLine) {
      throw new Error('You are offline. Connect to the internet to sync with Google Sheets.');
    }
    const token = await getAccessToken();
    if (!token) {
      const err = new Error('Please sign in with Google first.');
      err.needsAuth = true;
      throw err;
    }

    const res = await fetch(url, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers || {})
      }
    });

    if (res.status === 401) {
      cachedAccessToken = null;
      notifyAuthListeners();
      const err = new Error('Your Google session expired. Please sign in with Google again.');
      err.needsAuth = true;
      throw err;
    }

    let data = null;
    try {
      data = await res.json();
    } catch (_) {
      data = null;
    }

    if (!res.ok) {
      const apiMsg = data && data.error && data.error.message ? data.error.message : '';
      if (res.status === 403) {
        throw new Error(
          'No edit access to this spreadsheet. Make sure you signed in with the Google account that owns or can edit this sheet.'
        );
      }
      if (res.status === 404) {
        throw new Error('Spreadsheet not found. Check the Google Sheet link or ID.');
      }
      throw new Error(apiMsg || `Google Sheets request failed (${res.status}).`);
    }

    return data;
  }

  /* ==================== SMART DATE & COLUMN DETECTION ==================== */
  function serialNumberToDateKey(serial) {
    if (typeof serial !== 'number' || !Number.isFinite(serial)) return null;
    if (serial < 36526 || serial > 73051) return null;
    const baseMs = Date.UTC(1899, 11, 30);
    const dt = new Date(baseMs + Math.floor(serial) * 86400000);
    const y = dt.getUTCFullYear();
    const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const d = String(dt.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  const MONTH_MAP = {
    jan: 1, january: 1,
    feb: 2, february: 2,
    mar: 3, march: 3,
    apr: 4, april: 4,
    may: 5,
    jun: 6, june: 6,
    jul: 7, july: 7,
    aug: 8, august: 8,
    sep: 9, sept: 9, september: 9,
    oct: 10, october: 10,
    nov: 11, november: 11,
    dec: 12, december: 12
  };

  function parseCellDateKey(rawVal, formattedVal) {
    if (typeof rawVal === 'number') {
      const fromSerial = serialNumberToDateKey(rawVal);
      if (fromSerial) return fromSerial;
    }

    const candidates = [rawVal, formattedVal]
      .filter((v) => typeof v === 'string' && v.trim())
      .map((v) => v.trim());

    for (let i = 0; i < candidates.length; i++) {
      const s = candidates[i];

      const iso = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
      if (iso) {
        const y = Number(iso[1]);
        const m = Number(iso[2]);
        const d = Number(iso[3]);
        if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
          return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        }
      }

      const dmyText = s.match(/(?:^|\s)(\d{1,2})[\s-]+([a-zA-Z]{3,9})[\s,/-]+(\d{4})$/);
      if (dmyText) {
        const d = Number(dmyText[1]);
        const m = MONTH_MAP[dmyText[2].toLowerCase()];
        const y = Number(dmyText[3]);
        if (m && d >= 1 && d <= 31) {
          return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        }
      }

      const mdyText = s.match(/(?:^|\s)([a-zA-Z]{3,9})[\s-]+(\d{1,2})[\s,]+(\d{4})$/);
      if (mdyText) {
        const m = MONTH_MAP[mdyText[1].toLowerCase()];
        const d = Number(mdyText[2]);
        const y = Number(mdyText[3]);
        if (m && d >= 1 && d <= 31) {
          return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        }
      }

      const slash = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
      if (slash) {
        const a = Number(slash[1]);
        const b = Number(slash[2]);
        const y = Number(slash[3]);
        let d = a;
        let m = b;
        if (a <= 12 && b > 12) {
          m = a;
          d = b;
        }
        if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
          return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        }
      }
    }

    return null;
  }

  function classifyHeaderCell(cellText) {
    const raw = String(cellText || '').trim().toLowerCase();
    if (!raw) return null;
    if (/(target|goal|left|remain|diff|%|pct|percent|avg|average|ratio|per\s*kg|burn)/i.test(raw)) {
      return null;
    }

    const clean = raw.replace(/[()[\]_\-:/]+/g, ' ').replace(/\s+/g, ' ').trim();

    if (/^(date|day|log date|entry date)$/.test(clean) || /\bdate\b/.test(clean)) {
      if (!/updated|created/.test(clean)) return 'date';
    }
    if (/\b(kcal|calories|calorie|cal|energy)\b/.test(clean) || /^cals?$/.test(clean)) {
      return 'kcal';
    }
    if (/\b(protein|proteins|prot)\b/.test(clean) || /^p(\s+g)?$/.test(clean)) {
      return 'protein';
    }
    if (/\b(carbs|carb|carbohydrates|carbohydrate)\b/.test(clean) || /^c(\s+g)?$/.test(clean)) {
      return 'carbs';
    }
    if (/\b(fats|fat|lipids)\b/.test(clean) || /^f(\s+g)?$/.test(clean)) {
      if (!/(saturated|trans|mono|poly|body\s*fat)/.test(clean)) return 'fat';
    }
    if (/\b(fiber|fibre|fib|dietary fiber|dietary fibre)\b/.test(clean)) {
      return 'fiber';
    }
    if (/^(meals|meal|foods|items|notes|meal summary|meals logged|log|details)$/.test(clean)) {
      return 'meals';
    }
    return null;
  }

  function detectHeaderRow(formattedRows) {
    const maxScan = Math.min(12, formattedRows.length);
    let best = null;

    for (let r = 0; r < maxScan; r++) {
      const row = formattedRows[r] || [];
      const map = {};
      for (let c = 0; c < row.length; c++) {
        const key = classifyHeaderCell(row[c]);
        if (key && map[key] === undefined) {
          map[key] = c;
        }
      }
      const macroKeys = ['kcal', 'protein', 'carbs', 'fat', 'fiber'].filter((k) => map[k] !== undefined);
      if (map.date !== undefined && macroKeys.length >= 2) {
        const score = macroKeys.length * 10 + (map.meals !== undefined ? 2 : 0);
        if (!best || score > best.score) {
          best = {
            headerRowIndex: r + 1,
            columns: map,
            macroCount: macroKeys.length,
            score
          };
        }
      }
    }

    return best;
  }

  /* ==================== METADATA & AUTO-DETECT BEST TAB ==================== */
  async function fetchSpreadsheetMeta(spreadsheetId) {
    const id = parseSpreadsheetId(spreadsheetId);
    if (!id) throw new Error('Enter a valid Google Sheet link or Spreadsheet ID.');

    const url = `${SHEETS_API_BASE}/${encodeURIComponent(id)}?fields=spreadsheetId,properties.title,sheets.properties(sheetId,title,index)`;
    const data = await sheetsFetch(url);
    const title = (data && data.properties && data.properties.title) || 'Google Sheet';
    const sheets = Array.isArray(data && data.sheets)
      ? data.sheets
          .map((s) => s && s.properties)
          .filter((p) => p && typeof p.title === 'string')
          .sort((a, b) => (a.index || 0) - (b.index || 0))
          .map((p) => ({ sheetId: p.sheetId, title: p.title }))
      : [];

    // Smartly inspect the top rows of up to 10 tabs in one batchGet to pick the macros log tab automatically
    let recommendedTab = sheets.length > 0 ? sheets[0].title : '';
    if (sheets.length > 1) {
      try {
        const tabsToScan = sheets.slice(0, 10);
        const rangesParam = tabsToScan
          .map((s) => `ranges=${encodeURIComponent(`${quoteSheetName(s.title)}!A1:Z12`)}`)
          .join('&');
        const batch = await sheetsFetch(
          `${SHEETS_API_BASE}/${encodeURIComponent(id)}/values:batchGet?${rangesParam}&valueRenderOption=FORMATTED_VALUE`
        );
        const valueRanges = Array.isArray(batch && batch.valueRanges) ? batch.valueRanges : [];
        let bestScore = -1;
        valueRanges.forEach((vr, idx) => {
          const rows = Array.isArray(vr && vr.values) ? vr.values : [];
          const detected = detectHeaderRow(rows);
          if (detected && detected.score > bestScore) {
            bestScore = detected.score;
            recommendedTab = tabsToScan[idx].title;
          }
        });
      } catch (_) {
        // Fallback cleanly to first tab if batchGet fails
      }
    }

    return { spreadsheetId: id, title, sheets, recommendedTab };
  }

  async function createSheetTab(spreadsheetId, tabTitle) {
    const id = parseSpreadsheetId(spreadsheetId);
    if (!id) throw new Error('Invalid Spreadsheet ID.');
    const cleanTitle = String(tabTitle || '').trim() || 'My Meals History';

    const url = `${SHEETS_API_BASE}/${encodeURIComponent(id)}:batchUpdate`;
    const data = await sheetsFetch(url, {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            addSheet: {
              properties: { title: cleanTitle }
            }
          }
        ]
      })
    });

    const added =
      data &&
      Array.isArray(data.replies) &&
      data.replies[0] &&
      data.replies[0].addSheet &&
      data.replies[0].addSheet.properties;

    return {
      sheetId: added ? added.sheetId : null,
      title: added && added.title ? added.title : cleanTitle
    };
  }

  /* ==================== INSPECT & BUILD SYNC PLAN ==================== */
  async function inspectSheetAndPlanSync(spreadsheetId, sheetTitle, dayEntries) {
    const id = parseSpreadsheetId(spreadsheetId);
    if (!id) throw new Error('Invalid Spreadsheet ID.');
    if (!sheetTitle) throw new Error('Select a sheet tab first.');
    if (!Array.isArray(dayEntries) || dayEntries.length === 0) {
      throw new Error('No logged days found to sync yet.');
    }

    const range = `${quoteSheetName(sheetTitle)}!A1:Z1000`;
    const baseUrl = `${SHEETS_API_BASE}/${encodeURIComponent(id)}/values/${encodeURIComponent(range)}`;

    const [unformattedData, formattedData] = await Promise.all([
      sheetsFetch(`${baseUrl}?valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=SERIAL_NUMBER`),
      sheetsFetch(`${baseUrl}?valueRenderOption=FORMATTED_VALUE`)
    ]);

    const rawRows = Array.isArray(unformattedData && unformattedData.values) ? unformattedData.values : [];
    const formattedRows = Array.isArray(formattedData && formattedData.values) ? formattedData.values : [];

    const hasAnyContent = formattedRows.some((row) =>
      Array.isArray(row) && row.some((cell) => String(cell ?? '').trim() !== '')
    );

    const sortedDays = dayEntries.slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

    if (!hasAnyContent) {
      const appends = sortedDays.map((d) => ({
        date: d.date,
        rowValues: [d.date, d.kcal, d.protein, d.carbs, d.fat, d.fiber, d.mealsSummary]
      }));

      return {
        spreadsheetId: id,
        sheetTitle,
        status: 'ready',
        needsHeader: true,
        headerRowIndex: 1,
        columns: { date: 0, kcal: 1, protein: 2, carbs: 3, fat: 4, fiber: 5, meals: 6 },
        detectedLabels: ['Date', 'Calories', 'Protein', 'Carbs', 'Fat', 'Fiber', 'Meals'],
        updates: [],
        appends,
        totalDays: sortedDays.length
      };
    }

    const detected = detectHeaderRow(formattedRows);
    if (!detected) {
      return {
        spreadsheetId: id,
        sheetTitle,
        status: 'no-matching-headers',
        needsHeader: false,
        updates: [],
        appends: [],
        totalDays: sortedDays.length
      };
    }

    const cols = detected.columns;
    const dateColIdx = cols.date;

    const dateToRowNumber = {};
    const maxRows = Math.max(rawRows.length, formattedRows.length);
    for (let r = detected.headerRowIndex; r < maxRows; r++) {
      const rawCell = rawRows[r] ? rawRows[r][dateColIdx] : undefined;
      const fmtCell = formattedRows[r] ? formattedRows[r][dateColIdx] : undefined;
      const key = parseCellDateKey(rawCell, fmtCell);
      if (key && dateToRowNumber[key] === undefined) {
        dateToRowNumber[key] = r + 1;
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
      fieldDefs.filter((f) => cols[f.key] !== undefined).map((f) => f.label)
    );

    const updates = [];
    const appends = [];
    const maxMappedCol = Math.max(...Object.values(cols));

    sortedDays.forEach((d) => {
      const valByKey = {
        date: d.date,
        kcal: d.kcal,
        protein: d.protein,
        carbs: d.carbs,
        fat: d.fat,
        fiber: d.fiber,
        meals: d.mealsSummary
      };

      const existingRowNum = dateToRowNumber[d.date];
      if (existingRowNum) {
        const cellUpdates = [];
        fieldDefs.forEach((f) => {
          if (cols[f.key] !== undefined) {
            const colLetter = colIndexToLetter(cols[f.key]);
            cellUpdates.push({
              range: `${quoteSheetName(sheetTitle)}!${colLetter}${existingRowNum}`,
              values: [[valByKey[f.key]]]
            });
          }
        });
        updates.push({
          date: d.date,
          rowNumber: existingRowNum,
          cellUpdates
        });
      } else {
        const rowValues = new Array(maxMappedCol + 1).fill('');
        Object.keys(cols).forEach((k) => {
          rowValues[cols[k]] = valByKey[k];
        });
        appends.push({
          date: d.date,
          rowValues
        });
      }
    });

    return {
      spreadsheetId: id,
      sheetTitle,
      status: 'ready',
      needsHeader: false,
      headerRowIndex: detected.headerRowIndex,
      columns: cols,
      detectedLabels,
      updates,
      appends,
      totalDays: sortedDays.length
    };
  }

  /* ==================== EXECUTE SYNC PLAN (ONLY AFTER USER CONFIRM) ==================== */
  async function executeSyncPlan(plan) {
    if (!plan || plan.status !== 'ready') {
      throw new Error('Sync plan is not ready.');
    }

    const id = encodeURIComponent(plan.spreadsheetId);
    const quotedSheet = quoteSheetName(plan.sheetTitle);

    if (plan.needsHeader) {
      const allRows = [STANDARD_HEADERS].concat(plan.appends.map((a) => a.rowValues));
      const range = encodeURIComponent(`${quotedSheet}!A1`);
      await sheetsFetch(`${SHEETS_API_BASE}/${id}/values/${range}?valueInputOption=USER_ENTERED`, {
        method: 'PUT',
        body: JSON.stringify({
          majorDimension: 'ROWS',
          values: allRows
        })
      });
      return {
        updatedCount: 0,
        appendedCount: plan.appends.length
      };
    }

    if (plan.updates.length > 0) {
      const dataRanges = [];
      plan.updates.forEach((u) => {
        u.cellUpdates.forEach((cu) => dataRanges.push(cu));
      });

      if (dataRanges.length > 0) {
        await sheetsFetch(`${SHEETS_API_BASE}/${id}/values:batchUpdate`, {
          method: 'POST',
          body: JSON.stringify({
            valueInputOption: 'USER_ENTERED',
            data: dataRanges
          })
        });
      }
    }

    if (plan.appends.length > 0) {
      const appendRange = encodeURIComponent(`${quotedSheet}!A${plan.headerRowIndex}:Z`);
      await sheetsFetch(
        `${SHEETS_API_BASE}/${id}/values/${appendRange}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
        {
          method: 'POST',
          body: JSON.stringify({
            majorDimension: 'ROWS',
            values: plan.appends.map((a) => a.rowValues)
          })
        }
      );
    }

    return {
      updatedCount: plan.updates.length,
      appendedCount: plan.appends.length
    };
  }

  window.MY_MEALS_SHEETS = Object.freeze({
    DEFAULT_SPREADSHEET_ID,
    SCOPES,
    initAuth,
    getAuthState,
    googleSignIn,
    getAccessToken,
    logout,
    parseSpreadsheetId,
    fetchSpreadsheetMeta,
    createSheetTab,
    inspectSheetAndPlanSync,
    executeSyncPlan
  });
})();
