/* ═══════════════════════════════════
   dashboard.js — Dashboard & Admin Logic
   ═══════════════════════════════════ */

let requestsChart = null;
let statusChart = null;
let adminRequestsChart = null;
let userGrowthChart = null;

// ─── Main Dashboard ───────────────────────────────────────────

async function loadAnalytics() {
  const days = document.getElementById('chartPeriod')?.value || 7;
  try {
    const data = await apiFetch(`/api/admin/analytics?days=${days}`);
    const analytics = data.data;

    // Update stat cards
    const totals = analytics.totals || {};
    animateCount('statTotal', totals.total || 0);
    animateCount('statSuccess', totals.success || 0);
    animateCount('statFailed', totals.errors || 0);
    animateCount('statCache', totals.cacheHits || 0);

    const successRate = totals.total > 0 ? ((totals.success / totals.total) * 100).toFixed(1) : 0;
    const failRate = totals.total > 0 ? ((totals.errors / totals.total) * 100).toFixed(1) : 0;

    setText('statTrend', `${analytics.totals?.avgResponseTime?.toFixed(0) || 0}ms avg response`);
    setText('statSuccessRate', `${successRate}% success rate`);
    setText('statFailRate', `${failRate}% failure rate`);

    // Requests chart
    const daily = analytics.dailyStats || [];
    const labels = daily.map(d => new Date(d._id).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));
    const successData = daily.map(d => d.success);
    const errorData = daily.map(d => d.errors);

    if (requestsChart) requestsChart.destroy();
    requestsChart = createLineChart('requestsChart', labels, [
      {
        label: 'Successful',
        data: successData,
        borderColor: '#10b981',
        backgroundColor: 'rgba(16,185,129,0.1)',
        tension: 0.4,
        fill: true,
        pointRadius: 3,
      },
      {
        label: 'Failed',
        data: errorData,
        borderColor: '#ef4444',
        backgroundColor: 'rgba(239,68,68,0.08)',
        tension: 0.4,
        fill: true,
        pointRadius: 3,
      },
    ]);

    // Status donut chart
    const breakdown = analytics.statusBreakdown || [];
    const successCount = breakdown.find(b => b._id === 'success')?.count || 0;
    const errorCount = breakdown.find(b => b._id === 'error')?.count || 0;

    if (statusChart) statusChart.destroy();
    statusChart = createDoughnutChart(
      'statusChart',
      ['Success', 'Failed'],
      [successCount || 1, errorCount],
      ['#10b981', '#ef4444']
    );

    // Top endpoints
    renderTopEndpoints(analytics.topEndpoints || []);

  } catch (err) {
    console.error('Analytics error:', err);
  }
}

async function loadWeatherWidget() {
  try {
    const data = await apiFetch('/api/weather/current/London');
    const w = data.data;
    const el = document.getElementById('weatherWidget');
    if (!el) return;

    el.innerHTML = `
      <div class="d-flex align-items-center gap-3 mb-3">
        <span style="font-size:3rem;">${w.icon}</span>
        <div>
          <div style="font-size:2rem;font-weight:800;">${w.temperature}°C</div>
          <div style="color:var(--text-muted);font-size:0.85rem;">${w.city}, ${w.country}</div>
          <div style="font-size:0.8rem;color:var(--text-secondary);">${w.description}</div>
        </div>
      </div>
      <div class="row g-2">
        ${[
          ['💧', w.humidity + '%', 'Humidity'],
          ['💨', w.windSpeed + ' km/h', 'Wind'],
          ['🌡️', w.feelsLike + '°C', 'Feels Like'],
          ['☀️', w.uvIndex || 'N/A', 'UV Index'],
        ].map(([icon, val, label]) => `
          <div class="col-6">
            <div style="background:rgba(255,255,255,0.04);border:1px solid var(--border);
                        border-radius:8px;padding:0.5rem 0.75rem;font-size:0.8rem;">
              <span style="margin-right:5px;">${icon}</span>
              <strong>${val}</strong>
              <div style="color:var(--text-muted);font-size:0.7rem;">${label}</div>
            </div>
          </div>
        `).join('')}
      </div>
      <a href="/weather" class="btn btn-ghost btn-sm w-100 mt-3">View Full Forecast →</a>
    `;
  } catch (err) {
    const el = document.getElementById('weatherWidget');
    if (el) el.innerHTML = `<p style="color:var(--text-muted);text-align:center;padding:1rem;">Weather unavailable</p>`;
  }
}

async function loadNewsWidget() {
  try {
    const data = await apiFetch('/api/news?max=4');
    const articles = data.data?.articles || [];
    const el = document.getElementById('newsWidget');
    if (!el) return;

    el.innerHTML = articles.slice(0, 4).map(article => `
      <div style="padding:0.75rem 0;border-bottom:1px solid var(--border);">
        <a href="${article.url || '#'}" target="_blank" rel="noopener" 
           style="text-decoration:none;color:var(--text-primary);">
          <div style="font-size:0.82rem;font-weight:600;line-height:1.4;margin-bottom:0.3rem;">
            ${article.title?.substring(0, 80) || 'No title'}${(article.title?.length || 0) > 80 ? '...' : ''}
          </div>
          <div style="font-size:0.72rem;color:var(--text-muted);">
            📰 ${article.source?.name || 'Unknown'} · ${timeAgo(article.publishedAt)}
          </div>
        </a>
      </div>
    `).join('') || `<p style="color:var(--text-muted);text-align:center;padding:1rem;">No news available</p>`;
  } catch (err) {
    const el = document.getElementById('newsWidget');
    if (el) el.innerHTML = `<p style="color:var(--text-muted);text-align:center;padding:1rem;">News unavailable</p>`;
  }
}

async function loadRatesWidget() {
  try {
    const data = await apiFetch('/api/currency/rates?base=USD');
    const rates = data.data?.rates || {};
    const el = document.getElementById('ratesWidget');
    if (!el) return;

    const topCurrencies = ['EUR', 'GBP', 'JPY', 'INR', 'AUD'];
    el.innerHTML = topCurrencies.filter(c => rates[c]).map(code => {
      const r = rates[code];
      return `
        <div class="rate-row">
          <div class="d-flex align-items-center gap-2">
            <span class="currency-flag">${r.flag}</span>
            <div>
              <div class="currency-name">${code}</div>
              <div class="currency-code">${r.name}</div>
            </div>
          </div>
          <div class="currency-rate">${r.rate.toFixed(4)}</div>
        </div>
      `;
    }).join('');
  } catch (err) {
    const el = document.getElementById('ratesWidget');
    if (el) el.innerHTML = `<p style="color:var(--text-muted);text-align:center;padding:1rem;">Rates unavailable</p>`;
  }
}

function renderTopEndpoints(endpoints) {
  const el = document.getElementById('topEndpoints');
  if (!el) return;
  if (!endpoints.length) {
    el.innerHTML = `<p style="color:var(--text-muted);text-align:center;padding:1rem;font-size:0.85rem;">No data yet</p>`;
    return;
  }
  const max = endpoints[0].count || 1;
  el.innerHTML = endpoints.slice(0, 6).map(ep => `
    <div style="padding:0.6rem 1rem;border-bottom:1px solid var(--border);">
      <div class="d-flex justify-content-between align-items-center mb-1">
        <span class="font-mono" style="font-size:0.75rem;color:var(--text-secondary);
              max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${ep._id}</span>
        <span style="font-size:0.75rem;font-weight:700;">${ep.count}</span>
      </div>
      <div style="height:3px;background:var(--border);border-radius:2px;">
        <div style="height:100%;background:var(--primary);border-radius:2px;width:${(ep.count / max * 100).toFixed(0)}%;"></div>
      </div>
    </div>
  `).join('');
}

async function refreshDashboard() {
  showToast('Refreshing dashboard data...', 'info', 2000);
  await Promise.all([loadAnalytics(), loadWeatherWidget(), loadNewsWidget(), loadRatesWidget()]);
  showToast('Dashboard updated!', 'success', 2000);
}

// ─── Counter animation ────────────────────────────────────────
function animateCount(id, target) {
  const el = document.getElementById(id);
  if (!el) return;
  const start = 0;
  const duration = 800;
  const startTime = Date.now();

  const update = () => {
    const elapsed = Date.now() - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const current = Math.floor(start + (target - start) * easeOut(progress));
    el.textContent = formatNumber(current);
    if (progress < 1) requestAnimationFrame(update);
  };
  requestAnimationFrame(update);
}

function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
function setText(id, text) { const el = document.getElementById(id); if (el) el.textContent = text; }

// ─── Admin Panel ──────────────────────────────────────────────
function showTab(tab, btn) {
  document.querySelectorAll('.tab-pane').forEach(p => p.classList.add('d-none'));
  document.querySelectorAll('.category-pill').forEach(b => b.classList.remove('active'));

  const pane = document.getElementById(`pane-${tab}`);
  if (pane) pane.classList.remove('d-none');
  if (btn) btn.classList.add('active');

  if (tab === 'users') loadUsers();
  else if (tab === 'logs') loadLogs();
  else if (tab === 'analytics') loadAdminData();
}

async function loadAdminData() {
  const days = document.getElementById('adminPeriod')?.value || 7;
  try {
    const data = await apiFetch(`/api/admin/analytics?days=${days}`);
    const analytics = data.data;

    // Update admin stat cards
    const statsEl = document.getElementById('adminStats');
    if (statsEl) {
      const totals = analytics.totals || {};
      const userStats = analytics.userStats || {};
      const cards = [
        { val: userStats.total || 0, label: 'Total Users', icon: '👥', color: 'icon-primary' },
        { val: userStats.active || 0, label: 'Active Users', icon: '✅', color: 'icon-success' },
        { val: totals.total || 0, label: `Requests (${days}d)`, icon: '📊', color: 'icon-accent' },
        { val: `${(totals.avgResponseTime || 0).toFixed(0)}ms`, label: 'Avg Response', icon: '⚡', color: 'icon-warning' },
      ];
      statsEl.innerHTML = cards.map(c => `
        <div class="col-6 col-lg-3">
          <div class="stat-card">
            <div class="stat-icon ${c.color}">${c.icon}</div>
            <div class="stat-value">${typeof c.val === 'number' ? formatNumber(c.val) : c.val}</div>
            <div class="stat-label">${c.label}</div>
          </div>
        </div>
      `).join('');
    }

    // Admin requests chart
    const daily = analytics.dailyStats || [];
    const labels = daily.map(d => new Date(d._id).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));

    if (adminRequestsChart) adminRequestsChart.destroy();
    adminRequestsChart = createLineChart('adminRequestsChart', labels, [
      {
        label: 'Requests',
        data: daily.map(d => d.count),
        borderColor: '#6366f1',
        backgroundColor: 'rgba(99,102,241,0.1)',
        tension: 0.4,
        fill: true,
        pointRadius: 3,
      },
    ]);

    // Top endpoints
    const epEl = document.getElementById('adminTopEndpoints');
    if (epEl) renderTopEndpoints(analytics.topEndpoints || []);

    // User growth chart
    const growth = analytics.userStats?.growth || [];
    if (userGrowthChart) userGrowthChart.destroy();
    userGrowthChart = createLineChart('userGrowthChart',
      growth.map(d => new Date(d._id).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })),
      [{
        label: 'New Users',
        data: growth.map(d => d.count),
        borderColor: '#8b5cf6',
        backgroundColor: 'rgba(139,92,246,0.1)',
        tension: 0.4,
        fill: true,
        pointRadius: 3,
      }]
    );

    // System status
    const sysEl = document.getElementById('systemStatus');
    if (sysEl) {
      const cache = analytics.cache || {};
      sysEl.innerHTML = `
        <div class="row g-3">
          ${[
            ['Cache Type', cache.type === 'redis' ? '🔴 Redis' : '⚡ Memory', 'cache.type'],
            ['Cache Hits', (cache.stats?.hits || 0), ''],
            ['Cache Keys', (cache.stats?.keys || 0), ''],
            ['Cache Misses', (cache.stats?.misses || 0), ''],
          ].map(([label, val]) => `
            <div class="col-6">
              <div style="background:rgba(255,255,255,0.04);border:1px solid var(--border);
                          border-radius:8px;padding:0.75rem;text-align:center;">
                <div style="font-weight:700;font-size:1.1rem;">${val}</div>
                <div style="color:var(--text-muted);font-size:0.75rem;">${label}</div>
              </div>
            </div>
          `).join('')}
        </div>
      `;
    }

  } catch (err) {
    console.error('Admin analytics error:', err);
    showToast('Failed to load analytics: ' + err.message, 'error');
  }
}

async function loadUsers() {
  const search = document.getElementById('userSearch')?.value || '';
  const role = document.getElementById('roleFilter')?.value || '';
  try {
    const data = await apiFetch(`/api/admin/users?search=${encodeURIComponent(search)}&role=${role}&limit=20`);
    const users = data.data?.users || [];
    const tbody = document.getElementById('usersTable');
    if (!tbody) return;

    if (!users.length) {
      tbody.innerHTML = `<tr><td colspan="6" class="text-center py-4" style="color:var(--text-muted);">No users found</td></tr>`;
      return;
    }

    tbody.innerHTML = users.map(u => `
      <tr>
        <td>
          <div class="d-flex align-items-center gap-2">
            <img src="${u.avatarUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(u.name)}&background=6366f1&color=fff&size=32`}" 
                 alt="${u.name}" style="width:32px;height:32px;border-radius:50%;object-fit:cover;" />
            <div>
              <div style="font-weight:600;font-size:0.875rem;">${u.name}</div>
              <div style="font-size:0.75rem;color:var(--text-muted);">${u.email}</div>
            </div>
          </div>
        </td>
        <td>
          <span class="badge ${u.role === 'admin' ? 'badge-primary' : 'badge-info'}">${u.role}</span>
        </td>
        <td style="font-size:0.8rem;color:var(--text-secondary);">
          ${u.oauthProvider === 'local' ? '🔑 Email' : u.oauthProvider === 'google' ? '🔍 Google' : '🐱 GitHub'}
        </td>
        <td style="font-size:0.8rem;color:var(--text-muted);">${timeAgo(u.lastLogin)}</td>
        <td>
          <span class="badge ${u.isActive ? 'badge-success' : 'badge-danger'}">
            ${u.isActive ? 'Active' : 'Inactive'}
          </span>
        </td>
        <td>
          <div class="d-flex gap-1">
            <button class="btn btn-ghost btn-sm" onclick="toggleUserRole('${u._id}', '${u.role}')" title="Toggle role">
              <i class="bi bi-person-gear"></i>
            </button>
            <button class="btn btn-ghost btn-sm" onclick="toggleUserStatus('${u._id}', ${u.isActive})" title="Toggle status">
              <i class="bi bi-${u.isActive ? 'person-dash' : 'person-check'}"></i>
            </button>
          </div>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    console.error('Load users error:', err);
    showToast('Failed to load users', 'error');
  }
}

async function toggleUserRole(userId, currentRole) {
  const newRole = currentRole === 'admin' ? 'user' : 'admin';
  try {
    await apiFetch(`/api/admin/users/${userId}`, { method: 'PATCH', body: JSON.stringify({ role: newRole }) });
    showToast(`User role changed to ${newRole}`, 'success');
    loadUsers();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function toggleUserStatus(userId, isActive) {
  try {
    await apiFetch(`/api/admin/users/${userId}`, { method: 'PATCH', body: JSON.stringify({ isActive: !isActive }) });
    showToast(`User ${isActive ? 'deactivated' : 'activated'}`, 'success');
    loadUsers();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

let logsPage = 1;
async function loadLogs() {
  const endpoint = document.getElementById('logEndpoint')?.value || '';
  const statusCode = document.getElementById('statusFilter')?.value || '';
  try {
    const data = await apiFetch(`/api/admin/logs?page=${logsPage}&endpoint=${encodeURIComponent(endpoint)}&statusCode=${statusCode}`);
    const logs = data.data?.logs || [];
    const tbody = document.getElementById('logsTable');
    if (!tbody) return;

    if (!logs.length) {
      tbody.innerHTML = `<tr><td colspan="7" class="text-center py-4" style="color:var(--text-muted);">No logs found</td></tr>`;
      return;
    }

    tbody.innerHTML = logs.map(log => {
      const statusColor = log.statusCode < 300 ? 'badge-success' : log.statusCode < 500 ? 'badge-warning' : 'badge-danger';
      const methodColor = { GET: 'badge-success', POST: 'badge-primary', DELETE: 'badge-danger', PUT: 'badge-warning', PATCH: 'badge-info' }[log.method] || 'badge-info';
      return `
        <tr>
          <td style="font-size:0.75rem;color:var(--text-muted);white-space:nowrap;">${formatDateTime(log.createdAt)}</td>
          <td style="font-size:0.78rem;">${log.userId ? (log.userId.name || '—') : '<span style="color:var(--text-muted);">Anonymous</span>'}</td>
          <td><span class="badge ${methodColor}">${log.method}</span></td>
          <td class="font-mono" style="font-size:0.75rem;max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${log.endpoint}</td>
          <td><span class="badge ${statusColor}">${log.statusCode}</span></td>
          <td style="font-size:0.8rem;color:${log.responseTime > 1000 ? 'var(--danger)' : log.responseTime > 500 ? 'var(--warning)' : 'var(--success)'};">
            ${log.responseTime}ms
          </td>
          <td>
            ${log.cacheHit ? '<span class="api-status cache" style="font-size:0.7rem;">⚡ HIT</span>' : '<span style="color:var(--text-muted);font-size:0.75rem;">MISS</span>'}
          </td>
        </tr>
      `;
    }).join('');

    // Pagination
    const pagination = data.data?.pagination;
    const paginationEl = document.getElementById('logsPagination');
    if (paginationEl && pagination) {
      paginationEl.innerHTML = `
        <div class="d-flex align-items-center gap-2" style="font-size:0.8rem;color:var(--text-muted);">
          <span>${pagination.total.toLocaleString()} total logs</span>
          <div class="ms-auto d-flex gap-1">
            <button class="btn btn-ghost btn-sm" ${pagination.page <= 1 ? 'disabled' : ''} onclick="logsPage--;loadLogs()">←</button>
            <span class="px-2" style="color:var(--text-primary);">Page ${pagination.page} of ${pagination.pages}</span>
            <button class="btn btn-ghost btn-sm" ${pagination.page >= pagination.pages ? 'disabled' : ''} onclick="logsPage++;loadLogs()">→</button>
          </div>
        </div>
      `;
    }
  } catch (err) {
    console.error('Load logs error:', err);
    showToast('Failed to load logs', 'error');
  }
}

async function clearLogs() {
  if (!confirm('Are you sure you want to clear all logs? This cannot be undone.')) return;
  try {
    await apiFetch('/api/admin/logs/clear', { method: 'DELETE' });
    showToast('Logs cleared successfully', 'success');
    loadLogs();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function initAdmin() {
  loadAdminData();
}

// ─── Auto-initialize ──────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  // Dashboard page
  if (document.getElementById('requestsChart')) {
    loadAnalytics();
    loadWeatherWidget();
    loadNewsWidget();
    loadRatesWidget();
  }
});
