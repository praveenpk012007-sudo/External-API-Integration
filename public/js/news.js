/* ═══════════════════
   news.js
   ═══════════════════ */

let currentCategory = 'general';
let currentCountry = 'us';

function loadCategory(category, btn) {
  currentCategory = category;
  document.querySelectorAll('.category-pill[id^="cat-"]').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  loadNews();
}

function loadCountry(country, btn) {
  currentCountry = country;
  const allCountryBtns = document.querySelectorAll('.category-pill:not([id^="cat-"])');
  allCountryBtns.forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  loadNews();
}

async function searchArticles() {
  const query = document.getElementById('newsSearch')?.value?.trim();
  if (!query) { loadNews(); return; }

  renderNewsLoading();
  try {
    const data = await apiFetch(`/api/news/search?q=${encodeURIComponent(query)}&max=12`);
    renderNews(data.data?.articles || [], data.data?.usingSampleData);
  } catch (err) {
    renderNewsError(err.message);
  }
}

async function loadNews() {
  renderNewsLoading();
  try {
    const data = await apiFetch(`/api/news?category=${currentCategory}&country=${currentCountry}&max=12`);
    const statusEl = document.getElementById('newsApiStatus');
    if (statusEl && data.data?.usingSampleData) {
      statusEl.className = 'api-status warning';
      statusEl.innerHTML = '<i class="bi bi-exclamation-triangle-fill" style="font-size:0.5rem;"></i>Sample Data (Add GNews API key)';
    }
    renderNews(data.data?.articles || [], data.data?.usingSampleData);
  } catch (err) {
    renderNewsError(err.message);
  }
}

function renderNewsLoading() {
  const grid = document.getElementById('newsGrid');
  if (!grid) return;
  grid.innerHTML = Array(6).fill('').map(() => `
    <div class="col-md-6 col-lg-4">
      <div class="news-card">
        <div class="skeleton" style="height:180px;"></div>
        <div class="news-card-body">
          <div class="skeleton" style="height:1rem;margin-bottom:0.5rem;border-radius:4px;"></div>
          <div class="skeleton" style="height:1rem;width:70%;margin-bottom:1rem;border-radius:4px;"></div>
          <div class="skeleton" style="height:3rem;border-radius:4px;"></div>
        </div>
      </div>
    </div>
  `).join('');
}

function renderNewsError(message) {
  const grid = document.getElementById('newsGrid');
  if (!grid) return;
  grid.innerHTML = `
    <div class="col-12">
      <div class="card">
        <div class="card-body text-center py-5">
          <div style="font-size:3rem;margin-bottom:1rem;">📰</div>
          <h5 style="font-weight:700;">Unable to Load News</h5>
          <p style="color:var(--text-muted);">${message}</p>
          <button class="btn btn-primary mt-2" onclick="loadNews()">Try Again</button>
        </div>
      </div>
    </div>`;
}

function renderNews(articles, isSample = false) {
  const grid = document.getElementById('newsGrid');
  if (!grid) return;

  if (!articles.length) {
    grid.innerHTML = `
      <div class="col-12 text-center py-5">
        <div style="font-size:3rem;">🔍</div>
        <h5 style="margin-top:1rem;font-weight:700;">No Articles Found</h5>
        <p style="color:var(--text-muted);">Try a different search term or category</p>
      </div>`;
    return;
  }

  const categoryEmoji = { general: '🌍', technology: '💻', business: '💼', sports: '⚽', entertainment: '🎬', science: '🔬', health: '🏥' };

  grid.innerHTML = articles.map((article, i) => {
    const hasImage = article.image && !article.image.includes('placeholder');
    const timeStr = article.publishedAt ? timeAgo(article.publishedAt) : 'Recently';

    return `
      <div class="col-md-6 col-lg-4 animate-fade-up" style="animation-delay:${i * 0.05}s;">
        <div class="news-card">
          ${hasImage
            ? `<img src="${article.image}" alt="${article.title}" class="news-card-img" 
                   onerror="this.style.display='none';this.nextElementSibling.style.display='flex';" />
               <div class="news-card-img-placeholder" style="display:none;">${categoryEmoji[currentCategory] || '📰'}</div>`
            : `<div class="news-card-img-placeholder">${categoryEmoji[currentCategory] || '📰'}</div>`
          }
          <div class="news-card-body">
            <div class="news-card-title">
              <a href="${article.url || '#'}" target="_blank" rel="noopener" 
                 style="text-decoration:none;color:var(--text-primary);">
                ${article.title || 'Untitled Article'}
              </a>
            </div>
            <div class="news-card-desc">${article.description || 'No description available.'}</div>
            <div class="news-card-meta d-flex justify-content-between align-items-center">
              <div style="font-size:0.75rem;color:var(--text-muted);">
                📰 ${article.source?.name || 'Unknown Source'}
              </div>
              <div style="font-size:0.72rem;color:var(--text-muted);">${timeStr}</div>
            </div>
          </div>
        </div>
      </div>
    `;
  }).join('');

  if (isSample) {
    grid.innerHTML += `
      <div class="col-12">
        <div style="text-align:center;padding:1rem;background:rgba(245,158,11,0.08);
                    border:1px solid rgba(245,158,11,0.2);border-radius:12px;font-size:0.85rem;color:#fbbf24;">
          ⚠️ Showing sample data. Add your <strong>GNEWS_API_KEY</strong> to .env for real news articles.
          <a href="https://gnews.io" target="_blank" style="color:#fbbf24;text-decoration:underline;margin-left:5px;">Get free key →</a>
        </div>
      </div>`;
  }
}

// Search on Enter key
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('newsSearch')?.addEventListener('keydown', function(e) {
    if (e.key === 'Enter') searchArticles();
  });
});
