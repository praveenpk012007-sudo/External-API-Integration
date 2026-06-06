/* ═══════════════════
   weather.js
   ═══════════════════ */

const WIND_DIRS = ['N','NE','E','SE','S','SW','W','NW'];

function getWindDir(degrees) {
  return WIND_DIRS[Math.round(degrees / 45) % 8];
}

function searchCity() {
  const city = document.getElementById('citySearch')?.value?.trim();
  if (city && city.length >= 2) searchWeather(city);
}

function quickSearch(city) {
  const input = document.getElementById('citySearch');
  if (input) input.value = city;
  searchWeather(city);
}

async function searchWeather(city) {
  const content = document.getElementById('weatherContent');
  if (!content) return;

  content.innerHTML = `
    <div class="card" style="min-height:200px;">
      <div class="card-body d-flex align-items-center justify-content-center">
        <div class="text-center">
          <div class="spinner-glow mx-auto mb-3"></div>
          <p style="color:var(--text-muted);">Fetching weather for ${city}...</p>
        </div>
      </div>
    </div>`;

  try {
    const [currentRes, forecastRes] = await Promise.all([
      apiFetch(`/api/weather/current/${encodeURIComponent(city)}`),
      apiFetch(`/api/weather/forecast/${encodeURIComponent(city)}`),
    ]);

    const w = currentRes.data;
    const f = forecastRes.data;

    content.innerHTML = `
      <!-- Current Weather Hero -->
      <div class="weather-hero-card mb-4 animate-fade-up">
        <div class="row align-items-center g-4">
          <div class="col-md-5">
            <div class="d-flex align-items-center gap-4">
              <div>
                <span class="weather-icon-large">${w.icon}</span>
              </div>
              <div>
                <div class="weather-temp">${w.temperature}°</div>
                <div style="font-size:1.1rem;font-weight:600;color:var(--text-secondary);">${w.description}</div>
                <div style="font-size:1rem;margin-top:0.25rem;">
                  📍 ${w.city}${w.region ? ', ' + w.region : ''}, ${w.country}
                </div>
                <div style="font-size:0.8rem;color:var(--text-muted);margin-top:0.25rem;">
                  Feels like ${w.feelsLike}°C · ${w.timezone}
                </div>
                ${w.cacheHit ? '<span class="api-status cache mt-2" style="font-size:0.7rem;display:inline-flex;">⚡ Cached</span>' : ''}
              </div>
            </div>
          </div>
          <div class="col-md-7">
            <div class="d-flex flex-wrap gap-2">
              ${[
                ['💧', 'Humidity', w.humidity + '%'],
                ['💨', 'Wind', `${w.windSpeed} km/h ${getWindDir(w.windDirection)}`],
                ['🌡️', 'Pressure', w.pressure + ' hPa'],
                ['👁️', 'Visibility', w.visibility + ' km'],
                ['☀️', 'UV Index', w.uvIndex !== undefined ? w.uvIndex : 'N/A'],
                ['🌧️', 'Precipitation', (w.precipitation || 0) + ' mm'],
              ].map(([icon, label, val]) => `
                <div class="weather-detail-item">
                  <span style="font-size:1.4rem;">${icon}</span>
                  <span style="font-size:0.75rem;color:var(--text-muted);">${label}</span>
                  <span style="font-weight:700;font-size:0.9rem;">${val}</span>
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      </div>

      <!-- 7-Day Forecast -->
      <div class="card animate-fade-up stagger-1">
        <div class="card-header">
          <h6 class="mb-0 fw-bold">📅 7-Day Forecast</h6>
        </div>
        <div class="card-body">
          <div class="d-flex gap-2 overflow-auto pb-2">
            ${(f.forecast || []).map((day, i) => `
              <div class="forecast-card" style="min-width:100px;">
                <div style="font-size:0.75rem;color:var(--text-muted);margin-bottom:0.5rem;">
                  ${i === 0 ? 'Today' : day.dayName}
                </div>
                <div style="font-size:1.75rem;margin:0.3rem 0;">${day.icon}</div>
                <div style="font-weight:700;font-size:0.9rem;">${day.tempMax}°</div>
                <div style="color:var(--text-muted);font-size:0.8rem;">${day.tempMin}°</div>
                <div style="font-size:0.7rem;color:var(--info);margin-top:0.35rem;">
                  💧${day.precipProbability || 0}%
                </div>
                <div style="font-size:0.7rem;color:var(--text-muted);">${day.description.split(' ')[0]}</div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>

      <!-- Sunrise/Sunset -->
      ${f.forecast?.[0] ? `
      <div class="row g-3 mt-0 animate-fade-up stagger-2">
        <div class="col-6">
          <div class="card text-center">
            <div class="card-body py-3">
              <div style="font-size:2rem;">🌅</div>
              <div style="font-weight:700;">Sunrise</div>
              <div style="color:var(--text-muted);font-size:0.875rem;">
                ${new Date(f.forecast[0].sunrise).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
              </div>
            </div>
          </div>
        </div>
        <div class="col-6">
          <div class="card text-center">
            <div class="card-body py-3">
              <div style="font-size:2rem;">🌇</div>
              <div style="font-weight:700;">Sunset</div>
              <div style="color:var(--text-muted);font-size:0.875rem;">
                ${new Date(f.forecast[0].sunset).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
              </div>
            </div>
          </div>
        </div>
      </div>
      ` : ''}
    `;

  } catch (err) {
    content.innerHTML = `
      <div class="card">
        <div class="card-body text-center py-5">
          <div style="font-size:3rem;margin-bottom:1rem;">🌧️</div>
          <h5 style="font-weight:700;margin-bottom:0.5rem;">City Not Found</h5>
          <p style="color:var(--text-muted);">${err.message || 'Unable to fetch weather data. Please check the city name.'}</p>
          <button class="btn btn-primary mt-2" onclick="searchWeather('London')">Try London</button>
        </div>
      </div>`;
  }
}
