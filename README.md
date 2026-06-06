# 📡 External API Integration Dashboard

A production-ready, full-stack web application integrating multiple external APIs with secure authentication, real-time data, and comprehensive analytics.

![Node.js](https://img.shields.io/badge/Node.js-18+-green) ![Express](https://img.shields.io/badge/Express-4.x-blue) ![MongoDB](https://img.shields.io/badge/MongoDB-8.x-green) ![Bootstrap](https://img.shields.io/badge/Bootstrap-5.3-purple)

---

## ✨ Features

| Feature | Details |
|---|---|
| **Authentication** | JWT + OAuth 2.0 (Google & GitHub) |
| **Weather API** | Open-Meteo (free, no key) — current + 7-day forecast |
| **News API** | GNews — headlines, categories, search |
| **Currency API** | Frankfurter (free, no key) — live rates + converter |
| **Caching** | Redis (optional) / In-memory fallback |
| **Rate Limiting** | express-rate-limit (100/15min global, 10/15min auth) |
| **Request Logging** | MongoDB with full analytics aggregation |
| **Real-time** | Socket.io notifications |
| **Admin Panel** | User management, logs, Chart.js analytics |
| **Security** | Helmet, CORS, bcrypt, secure cookies |
| **Dark Mode** | Glassmorphism design with theme toggle |
| **PWA** | Progressive Web App manifest |

---

## 🚀 Quick Start

### Prerequisites

- **Node.js** 16+ ([download](https://nodejs.org))
- **MongoDB** ([local](https://www.mongodb.com/try/download/community) or [Atlas cloud](https://www.mongodb.com/cloud/atlas))
- **Git**

### 1. Installation

```bash
# Clone or navigate to project directory
cd "External API Integration"

# Install dependencies
npm install
```

### 2. Environment Configuration

```bash
# Copy the example environment file
copy .env.example .env
```

Edit `.env` — the minimum required settings:

```env
# Required
MONGODB_URI=mongodb://localhost:27017/api_dashboard
JWT_SECRET=your-super-secret-key-minimum-32-characters

# Optional (APIs work without these)
GNEWS_API_KEY=your_gnews_api_key
```

### 3. Start the Application

```bash
# Development (with auto-reload)
npm run dev

# Production
npm start
```

The app will be available at **http://localhost:3000**

### 4. Admin Login

Default admin credentials (created on first run):
- **Email:** `admin@dashboard.com`
- **Password:** `Admin@123456`

---

## 🔑 API Keys Setup

### Open-Meteo (Weather) — **FREE, No Key Required**
No setup needed! Open-Meteo is completely free and doesn't require registration.

### Frankfurter (Currency) — **FREE, No Key Required**  
No setup needed! Frankfurter is a free, open-source API.

### GNews (News) — Optional
1. Register at [https://gnews.io](https://gnews.io)
2. Get your free API key (100 requests/day free)
3. Add to `.env`: `GNEWS_API_KEY=your_key_here`

> **Without a GNews key:** The app shows sample news articles so you can test all other features.

### Google OAuth (Optional)
1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create a project → Enable "Google+ API"
3. Create OAuth 2.0 credentials
4. Set Authorized redirect URI: `http://localhost:3000/api/auth/google/callback`
5. Add to `.env`:
   ```
   GOOGLE_CLIENT_ID=your_client_id
   GOOGLE_CLIENT_SECRET=your_client_secret
   ```

### GitHub OAuth (Optional)
1. Go to [GitHub Developer Settings](https://github.com/settings/developers)
2. New OAuth App
3. Authorization callback URL: `http://localhost:3000/api/auth/github/callback`
4. Add to `.env`:
   ```
   GITHUB_CLIENT_ID=your_client_id
   GITHUB_CLIENT_SECRET=your_client_secret
   ```

---

## 📁 Project Structure

```
External API Integration/
├── server.js                 # Main entry point
├── package.json
├── .env                      # Environment variables
├── .env.example              # Template
│
├── config/
│   ├── database.js           # MongoDB connection
│   ├── passport.js           # OAuth & JWT strategies
│   └── redis.js              # Cache configuration
│
├── models/
│   ├── User.js               # User schema
│   └── ApiLog.js             # Request log schema
│
├── controllers/
│   ├── authController.js     # Auth handlers
│   ├── weatherController.js  # Weather endpoints
│   ├── newsController.js     # News endpoints
│   ├── currencyController.js # Currency endpoints
│   └── adminController.js    # Admin endpoints
│
├── middleware/
│   ├── auth.js               # JWT verification
│   ├── rateLimiter.js        # Rate limiting
│   ├── logger.js             # Request logging
│   └── errorHandler.js       # Centralized errors
│
├── services/
│   ├── weatherService.js     # Open-Meteo integration
│   ├── newsService.js        # GNews integration
│   ├── currencyService.js    # Frankfurter integration
│   └── cacheService.js       # Cache interface
│
├── routes/
│   ├── authRoutes.js
│   ├── weatherRoutes.js
│   ├── newsRoutes.js
│   ├── currencyRoutes.js
│   ├── adminRoutes.js
│   └── viewRoutes.js         # Page rendering
│
├── views/                    # EJS templates
│   ├── partials/
│   │   ├── head.ejs
│   │   ├── navbar.ejs
│   │   └── footer.ejs
│   ├── auth/
│   │   ├── login.ejs
│   │   └── register.ejs
│   ├── index.ejs
│   ├── dashboard.ejs
│   ├── weather.ejs
│   ├── news.ejs
│   ├── currency.ejs
│   ├── admin.ejs
│   ├── profile.ejs
│   └── error.ejs
│
├── public/
│   ├── css/style.css         # Premium dark theme
│   ├── js/
│   │   ├── app.js            # Global utilities
│   │   ├── dashboard.js      # Dashboard + Admin
│   │   ├── weather.js        # Weather page
│   │   ├── news.js           # News page
│   │   ├── currency.js       # Currency page
│   │   └── socket.js         # Socket.io client
│   └── manifest.json         # PWA manifest
│
└── utils/
    └── apiHelpers.js         # Retry, timeout, errors
```

---

## 🌐 REST API Reference

### Authentication

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/register` | None | Create account |
| POST | `/api/auth/login` | None | Login with JWT |
| POST | `/api/auth/logout` | None | Clear session |
| GET | `/api/auth/profile` | JWT | Get user profile |
| PUT | `/api/auth/profile` | JWT | Update preferences |
| GET | `/api/auth/google` | None | Google OAuth |
| GET | `/api/auth/github` | None | GitHub OAuth |

### Weather

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/weather/current/:city` | JWT | Current weather |
| GET | `/api/weather/forecast/:city` | JWT | 7-day forecast |

### News

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/news` | JWT | Headlines (`?category=&country=`) |
| GET | `/api/news/search` | JWT | Search (`?q=`) |

### Currency

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/currency/rates` | JWT | Live rates (`?base=USD`) |
| POST | `/api/currency/convert` | JWT | Convert currency |
| GET | `/api/currency/historical` | JWT | Historical data |
| GET | `/api/currency/list` | JWT | All currencies |

### Admin (Admin role required)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/admin/users` | Admin | List all users |
| PATCH | `/api/admin/users/:id` | Admin | Update user role/status |
| GET | `/api/admin/logs` | Admin | API request logs |
| DELETE | `/api/admin/logs/clear` | Admin | Clear logs |
| GET | `/api/admin/analytics` | Admin | Analytics summary |

---

## 🔧 Configuration Reference

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3000` | Server port |
| `MONGODB_URI` | `mongodb://localhost:27017/api_dashboard` | MongoDB connection |
| `JWT_SECRET` | — | **Required.** Min 32 chars |
| `JWT_EXPIRES_IN` | `7d` | Token expiry |
| `SESSION_SECRET` | — | Session encryption key |
| `GNEWS_API_KEY` | — | Optional. GNews key |
| `REDIS_URL` | — | Optional. Redis URL |
| `RATE_LIMIT_MAX` | `100` | Requests per 15 min |
| `ADMIN_EMAIL` | `admin@dashboard.com` | Auto-created admin |
| `ADMIN_PASSWORD` | `Admin@123456` | Initial admin password |
| `NODE_ENV` | `development` | Environment |

---

## 🐳 Docker Deployment

```bash
# Build image
docker build -t api-dashboard .

# Run with MongoDB
docker run -p 3000:3000 \
  -e MONGODB_URI=mongodb://host.docker.internal:27017/api_dashboard \
  -e JWT_SECRET=your_secret_here \
  api-dashboard
```

---

## 📊 Technology Stack

| Layer | Technology |
|-------|-----------|
| Runtime | Node.js 18+ |
| Framework | Express.js 4 |
| Database | MongoDB + Mongoose |
| Auth | JWT + Passport.js |
| OAuth | Google + GitHub |
| Cache | Redis / node-cache |
| Views | EJS + Bootstrap 5 |
| Charts | Chart.js 4 |
| Real-time | Socket.io |
| Security | Helmet, CORS, bcrypt |
| Rate Limit | express-rate-limit |

---

## 📄 License

MIT License — free to use, modify, and distribute.
