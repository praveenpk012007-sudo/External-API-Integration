/* ═══════════════════
   currency.js
   ═══════════════════ */

let historicalChart = null;
let allRates = {};
let allCurrencies = {};

async function initCurrency(defaultBase = 'USD') {
  await Promise.all([loadRates(defaultBase), loadCurrencyList()]);
  loadHistorical(defaultBase);

  // Convert on amount change
  document.getElementById('convertAmount')?.addEventListener('input', () => {
    clearTimeout(window._convertTimer);
    window._convertTimer = setTimeout(convert, 400);
  });
}

async function loadCurrencyList() {
  try {
    const data = await apiFetch('/api/currency/list');
    allCurrencies = data.data?.currencies || {};
    populateCurrencySelects();
    renderPopularPairs();
  } catch (err) {
    console.error('Currency list error:', err);
  }
}

function populateCurrencySelects() {
  const fromSel = document.getElementById('fromCurrency');
  const toSel = document.getElementById('toCurrency');
  if (!fromSel || !toSel) return;

  const options = Object.entries(allCurrencies).map(([code, info]) =>
    `<option value="${code}">${info.flag} ${code} — ${info.name}</option>`
  ).join('');

  fromSel.innerHTML = options;
  toSel.innerHTML = options;
  fromSel.value = 'USD';
  toSel.value = 'EUR';
}

async function loadRates(base) {
  const baseSelect = document.getElementById('baseSelect');
  const safeBase = base || baseSelect?.value || 'USD';
  if (baseSelect) baseSelect.value = safeBase;

  const el = document.getElementById('ratesTable');
  if (el) el.innerHTML = '<div class="text-center py-5"><div class="spinner-glow mx-auto"></div></div>';

  try {
    const data = await apiFetch(`/api/currency/rates?base=${safeBase}`);
    allRates = data.data?.rates || {};

    const updatedEl = document.getElementById('ratesUpdated');
    if (updatedEl) updatedEl.textContent = `Updated: ${new Date(data.data?.date).toLocaleDateString()}`;

    renderRatesTable(allRates, safeBase);
  } catch (err) {
    if (el) el.innerHTML = `<p style="color:var(--text-muted);text-align:center;padding:2rem;">Failed to load rates: ${err.message}</p>`;
  }
}

function renderRatesTable(rates, base) {
  const el = document.getElementById('ratesTable');
  if (!el) return;

  const sorted = Object.entries(rates).sort(([a], [b]) => a.localeCompare(b));

  el.innerHTML = sorted.map(([code, info]) => `
    <div class="rate-row">
      <div class="d-flex align-items-center">
        <span class="currency-flag">${info.flag || '🏳️'}</span>
        <div>
          <div class="currency-name">${code}</div>
          <div class="currency-code">${info.name || code}</div>
        </div>
      </div>
      <div class="d-flex align-items-center gap-3">
        <div class="currency-rate">${info.rate.toFixed(4)}</div>
        <button class="btn btn-ghost btn-sm" onclick="quickConvert('${base}', '${code}')"
                style="padding:0.25rem 0.5rem;font-size:0.75rem;">
          <i class="bi bi-arrow-left-right"></i>
        </button>
      </div>
    </div>
  `).join('');
}

async function convert() {
  const amount = parseFloat(document.getElementById('convertAmount')?.value) || 0;
  const from = document.getElementById('fromCurrency')?.value;
  const to = document.getElementById('toCurrency')?.value;

  if (!from || !to || amount <= 0) return;

  const resultEl = document.getElementById('resultDisplay');
  const rateEl = document.getElementById('rateInfo');

  if (resultEl) resultEl.innerHTML = '<div class="spinner-glow mx-auto"></div>';

  try {
    const data = await apiFetch('/api/currency/convert', {
      method: 'POST',
      body: JSON.stringify({ amount, from, to }),
    });
    const r = data.data;

    const fromInfo = allCurrencies[from] || { symbol: from, flag: '🏳️' };
    const toInfo = allCurrencies[to] || { symbol: to, flag: '🏳️' };

    if (resultEl) {
      resultEl.innerHTML = `
        <div style="font-size:1.1rem;color:var(--text-muted);margin-bottom:0.35rem;">
          ${fromInfo.flag} ${amount.toLocaleString()} ${from}
        </div>
        <div style="font-size:2.5rem;font-weight:900;letter-spacing:-1px;color:var(--text-primary);">
          ${toInfo.flag} ${toInfo.symbol || ''}${r.result.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}
        </div>
        <div style="font-size:0.8rem;color:var(--text-muted);margin-top:0.25rem;">${to}</div>
      `;
    }

    if (rateEl) {
      rateEl.innerHTML = `
        <span>1 ${from} = ${r.rate.toFixed(6)} ${to}</span>
        <span style="margin-left:0.75rem;color:var(--text-muted);">As of ${r.date}</span>
      `;
    }
  } catch (err) {
    if (resultEl) resultEl.textContent = 'Conversion failed';
    showToast(err.message, 'error');
  }
}

function swapCurrencies() {
  const fromSel = document.getElementById('fromCurrency');
  const toSel = document.getElementById('toCurrency');
  if (!fromSel || !toSel) return;
  const tmp = fromSel.value;
  fromSel.value = toSel.value;
  toSel.value = tmp;
  convert();
}

function quickConvert(from, to) {
  const fromSel = document.getElementById('fromCurrency');
  const toSel = document.getElementById('toCurrency');
  if (fromSel) fromSel.value = from;
  if (toSel) toSel.value = to;
  convert();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function renderPopularPairs() {
  const el = document.getElementById('popularPairs');
  if (!el) return;

  const pairs = [['USD','EUR'],['USD','GBP'],['EUR','JPY'],['GBP','USD'],['USD','INR']];

  el.innerHTML = pairs.map(([from, to]) => {
    const fromInfo = allCurrencies[from] || { flag: '🏳️' };
    const toInfo = allCurrencies[to] || { flag: '🏳️' };
    return `
      <div class="rate-row" onclick="quickConvert('${from}', '${to}')" style="cursor:pointer;">
        <div style="font-size:0.875rem;font-weight:600;">
          ${fromInfo.flag} ${from} → ${toInfo.flag} ${to}
        </div>
        <i class="bi bi-arrow-right" style="color:var(--primary-light);"></i>
      </div>
    `;
  }).join('');
}

async function loadHistorical(base) {
  const safeBase = base || document.getElementById('historicalBase')?.value || 'USD';
  const histBaseEl = document.getElementById('historicalBase');
  if (histBaseEl) histBaseEl.value = safeBase;

  try {
    const data = await apiFetch(`/api/currency/historical?base=${safeBase}&days=30`);
    const hist = data.data;
    const rateKeys = hist.currencies || [];

    const dates = Object.keys(hist.rates || {}).sort();
    const datasets = rateKeys.slice(0, 4).map((code, i) => {
      const colors = ['#6366f1', '#10b981', '#f59e0b', '#ef4444'];
      return {
        label: code,
        data: dates.map(d => hist.rates[d]?.[code] || null),
        borderColor: colors[i],
        backgroundColor: colors[i] + '15',
        tension: 0.4,
        fill: false,
        pointRadius: 0,
        borderWidth: 2,
      };
    });

    const labels = dates.map(d => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));

    if (historicalChart) historicalChart.destroy();
    historicalChart = createLineChart('historicalChart', labels, datasets);
  } catch (err) {
    console.error('Historical chart error:', err);
  }
}
