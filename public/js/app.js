/* ═══════════════════════════════════════
   app.js — Global Application Logic
   ═══════════════════════════════════════ */

// ─── Theme Management ─────────────────────────────────────────
const ThemeManager = {
  init() {
    const saved = localStorage.getItem('theme') || 'dark';
    this.apply(saved);
  },

  apply(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
    const icon = document.getElementById('themeIcon');
    if (icon) {
      icon.className = theme === 'dark' ? 'bi bi-sun-fill' : 'bi bi-moon-stars-fill';
    }
  },

  toggle() {
    const current = document.documentElement.getAttribute('data-theme') || 'dark';
    this.apply(current === 'dark' ? 'light' : 'dark');
  },
};

// ─── Toast Notifications ──────────────────────────────────────
function showToast(message, type = 'info', duration = 4000) {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
  const toast = document.createElement('div');
  toast.className = `toast-item ${type}`;
  toast.innerHTML = `
    <span style="font-size:1.1rem;">${icons[type] || icons.info}</span>
    <div style="flex:1;">
      <div style="font-weight:600;font-size:0.875rem;margin-bottom:2px;">${type.charAt(0).toUpperCase() + type.slice(1)}</div>
      <div style="font-size:0.8rem;color:var(--text-secondary);">${message}</div>
    </div>
    <button onclick="this.parentElement.remove()" style="background:none;border:none;color:var(--text-muted);cursor:pointer;padding:0 0 0 0.5rem;font-size:1rem;">×</button>
  `;

  container.appendChild(toast);
  setTimeout(() => {
    toast.style.animation = 'slideIn 0.3s ease reverse';
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

// ─── Format helpers ───────────────────────────────────────────
function formatNumber(num) {
  if (num === undefined || num === null) return '0';
  if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
  if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
  return num.toLocaleString();
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatDateTime(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function timeAgo(dateStr) {
  if (!dateStr) return '—';
  const now = Date.now();
  const date = new Date(dateStr).getTime();
  const diff = now - date;
  if (diff < 60000) return 'just now';
  if (diff < 3600000) return Math.floor(diff / 60000) + 'm ago';
  if (diff < 86400000) return Math.floor(diff / 3600000) + 'h ago';
  return Math.floor(diff / 86400000) + 'd ago';
}

// ─── API fetch helper ─────────────────────────────────────────
async function apiFetch(url, options = {}) {
  const defaults = {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
  };
  const config = { ...defaults, ...options, headers: { ...defaults.headers, ...options.headers } };

  const res = await fetch(url, config);
  const data = await res.json();

  if (!res.ok) {
    if (res.status === 401) {
      window.location.href = '/login';
      throw new Error('Unauthorized');
    }
    throw Object.assign(new Error(data.message || 'Request failed'), { status: res.status });
  }

  return data;
}

// ─── Chart.js defaults (dark theme) ──────────────────────────
function getChartDefaults() {
  const isDark = document.documentElement.getAttribute('data-theme') !== 'light';
  return {
    gridColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)',
    textColor: isDark ? '#94a3b8' : '#64748b',
    bgCard: isDark ? '#16161e' : '#ffffff',
  };
}

function createLineChart(canvasId, labels, datasets, options = {}) {
  const ctx = document.getElementById(canvasId)?.getContext('2d');
  if (!ctx) return null;
  const d = getChartDefaults();

  return new Chart(ctx, {
    type: 'line',
    data: { labels, datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          labels: { color: d.textColor, font: { family: "'Inter', sans-serif", size: 11 } },
        },
        tooltip: {
          backgroundColor: d.bgCard,
          titleColor: '#f1f5f9',
          bodyColor: '#94a3b8',
          borderColor: 'rgba(255,255,255,0.1)',
          borderWidth: 1,
        },
        ...options.plugins,
      },
      scales: {
        x: {
          grid: { color: d.gridColor },
          ticks: { color: d.textColor, font: { size: 10 } },
        },
        y: {
          grid: { color: d.gridColor },
          ticks: { color: d.textColor, font: { size: 10 } },
          beginAtZero: true,
        },
        ...options.scales,
      },
      ...options,
    },
  });
}

function createDoughnutChart(canvasId, labels, data, colors) {
  const ctx = document.getElementById(canvasId)?.getContext('2d');
  if (!ctx) return null;
  const d = getChartDefaults();

  return new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{ data, backgroundColor: colors, borderWidth: 0, hoverOffset: 4 }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '70%',
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: d.bgCard,
          titleColor: '#f1f5f9',
          bodyColor: '#94a3b8',
          borderColor: 'rgba(255,255,255,0.1)',
          borderWidth: 1,
        },
      },
    },
  });
}

// ─── Notifications ────────────────────────────────────────────
const NotifManager = {
  items: [],

  add(message, type = 'info') {
    const item = { message, type, time: new Date(), id: Date.now() };
    this.items.unshift(item);
    this.render();
    this.updateBadge();
  },

  render() {
    const list = document.getElementById('notifList');
    if (!list) return;
    if (this.items.length === 0) {
      list.innerHTML = `<div class="text-center py-4" style="color:var(--text-muted);font-size:0.85rem;">
        <i class="bi bi-bell-slash fs-3 d-block mb-2"></i>No notifications yet</div>`;
      return;
    }
    list.innerHTML = this.items.slice(0, 10).map(item => `
      <div class="d-flex gap-3 p-3 border-bottom" style="border-color:var(--border)!important;">
        <span style="font-size:1.1rem;">${{ success: '✅', error: '❌', info: 'ℹ️', warning: '⚠️' }[item.type] || 'ℹ️'}</span>
        <div style="flex:1;">
          <div style="font-size:0.8rem;">${item.message}</div>
          <div style="font-size:0.72rem;color:var(--text-muted);margin-top:2px;">${timeAgo(item.time)}</div>
        </div>
      </div>
    `).join('');
  },

  updateBadge() {
    const badge = document.getElementById('notifBadge');
    if (badge) badge.textContent = Math.min(this.items.length, 9);
  },

  clear() {
    this.items = [];
    this.render();
    this.updateBadge();
  },
};

// ─── Socket.io Connection ─────────────────────────────────────
function initSocket() {
  try {
    const socket = io({ reconnectionDelay: 1000, reconnectionAttempts: 5 });

    socket.on('connect', () => {
      console.log('🔌 Connected to server');
      if (typeof userId !== 'undefined') {
        socket.emit('join-dashboard', userId);
      }
    });

    socket.on('notification', (data) => {
      NotifManager.add(data.message, data.type);
      showToast(data.message, data.type);
    });

    socket.on('api-update', (data) => {
      console.log('📊 Real-time API update:', data);
    });

    return socket;
  } catch (e) {
    console.warn('Socket.io unavailable:', e.message);
    return null;
  }
}

// ─── Notification button ──────────────────────────────────────
function initNotifications() {
  const btn = document.getElementById('notifBtn');
  const panel = document.getElementById('notifPanel');
  if (!btn || !panel) return;

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    panel.classList.toggle('d-none');
  });

  document.addEventListener('click', (e) => {
    if (!panel.contains(e.target) && e.target !== btn) {
      panel.classList.add('d-none');
    }
  });

  const clearBtn = document.getElementById('clearNotifs');
  if (clearBtn) clearBtn.addEventListener('click', () => NotifManager.clear());
}

// ─── Init ────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  ThemeManager.init();
  initNotifications();
  initSocket();

  // Theme toggle button
  document.getElementById('themeToggle')?.addEventListener('click', () => ThemeManager.toggle());

  // Animate elements on intersection
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.style.opacity = '1';
        e.target.style.transform = 'translateY(0)';
      }
    });
  }, { threshold: 0.1 });

  document.querySelectorAll('.animate-fade-up').forEach(el => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(20px)';
    el.style.transition = 'opacity 0.5s ease, transform 0.5s ease';
    observer.observe(el);
  });
});
