Fintech backend built with Node.js, Express, PostgreSQL, Prisma, and NIBSS by Phoenix.

---

## Table of Contents

1. [Tech Stack](#tech-stack)
2. [Project Structure](#project-structure)
3. [Setup Guide](#setup-guide)
4. [API Reference](#api-reference)
5. [Architecture Overview](#architecture-overview)
6. [NIBSS Integration](#nibss-integration)
7. [Transfer Lifecycle](#transfer-lifecycle)
8. [Token Management](#token-management)
9. [Security](#security)
10. [Testing](#testing)

---

## Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js 20 |
| Framework | Express.js |
| Database | PostgreSQL 16 |
| ORM | Prisma |
| Auth | JWT (access + refresh) |
| Validation | Zod |
| Logging | Pino |
| HTTP Client | Axios |
| Docs | Swagger / OpenAPI 3.0 |
| Tests | Jest + Supertest |
| Containers | Docker + Docker Compose |

---

## Project Structure

```
Banking_API/
├── prisma/
│   ├── schema.prisma         # Database models
│   └── seed.js               # Seed script
├── src/
│   ├── modules/
│   │   ├── auth/             # Register, login, refresh, logout, profile
│   │   ├── fintech/          # NIBSS bootstrapping + system status
│   │   ├── customers/        # KYC (BVN/NIN) + account creation
│   │   ├── accounts/         # Balance, name enquiry, transaction history
│   │   ├── transfers/        # Transfer + TSQ
│   │   └── nibss/            # NIBSS API client (singleton)
│   ├── config/
│   │   ├── env.js            # All env vars, typed
│   │   └── logger.js         # Pino logger
│   ├── database/
│   │   └── prisma.js         # Prisma client singleton
│   ├── middleware/
│   │   ├── auth.js           # JWT verify, requireVerified, requireOnboarded
│   │   ├── validate.js       # Zod schema validation middleware
│   │   ├── requestLogger.js  # HTTP + DB request logging
│   │   └── errorHandler.js   # Centralized error handler
│   ├── utils/
│   │   ├── errors.js         # Custom error classes
│   │   ├── response.js       # Standardized response helpers
│   │   ├── jwt.js            # Token generation + verification
│   │   └── helpers.js        # Pagination, ref generation, sanitizers
│   ├── docs/
│   │   └── swagger.js        # OpenAPI spec setup
│   ├── app.js                # Express app (no listen)
│   └── server.js             # Entry point (DB connect, graceful shutdown)
├── GapuyaMonie.postman_collection.json
├── docker-compose.yml
├── Dockerfile
├── .env.example
└── README.md
```

---

## Setup Guide

### Option A — Local Development (Recommended for Testing)

#### Prerequisites
- Node.js >= 20
- PostgreSQL 16 running locally (or via Docker)
- npm

#### Step 1 — Clone and install

```bash
git clone <repo>
cd gapuya-monie
npm install
```

#### Step 2 — Configure environment

```bash
cp .env.example .env
```

Edit `.env`:

```env
NODE_ENV=development
PORT=3000
DATABASE_URL=postgresql://postgres:password@localhost:5432/gapuyamonie
JWT_ACCESS_SECRET=your_access_secret_min_32_chars_here
JWT_REFRESH_SECRET=your_refresh_secret_min_32_chars_here
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
NIBSS_BASE_URL=https://nibssbyphoenix.onrender.com
NIBSS_FINTECH_NAME=Gapuya Monie
NIBSS_FINTECH_EMAIL=admin@gapuyamonie.com
```

> **Important**: Use a real email address for `NIBSS_FINTECH_EMAIL`.

#### Step 3 — Create the database

```bash
createdb gapuyamonie
# or connect to psql and run: CREATE DATABASE gapuyamonie;
```

#### Step 4 — Run migrations and generate Prisma client

```bash
npm run db:generate
npm run db:migrate
```

#### Step 5 — Seed

```bash
npm run db:seed
```

This creates a test customer: `testuser@gapuyamonie.com` / `TestPass1`

#### Step 6 — Start the server

```bash
npm run dev
```

Server starts at: `http://localhost:3000`
Swagger docs: `http://localhost:3000/api/docs`
Health: `http://localhost:3000/health`

---

### Option B — Docker

```bash
cp .env.example .env
# Fill in JWT secrets in .env

docker-compose up --build
```

The API will start at `http://localhost:3000` after Postgres is healthy.

Run migrations and seed inside the container:

```bash
docker exec gapuya_api npx prisma migrate deploy
docker exec gapuya_api node prisma/seed.js
```

---

## API Reference

### Full Flow (Follow This Order)

#### 1. Bootstrap NIBSS (run ONCE on first setup)

```http
POST /api/system/bootstrap
```

This registers Gapuya Monie with NIBSS, stores `apiKey`, `apiSecret`, `bankCode`, and gets the first JWT. Idempotent — safe to call multiple times.

**Response:**
```json
{
  "success": true,
  "message": "Gapuya Monie onboarded with NIBSS successfully",
  "data": {
    "id": "...",
    "name": "Gapuya Monie",
    "bankCode": "108",
    "bankName": "KAC Bank ..."
  }
}
```

---

#### 2. Register Customer

```http
POST /api/auth/register
Content-Type: application/json

{
  "firstName": "Amaka",
  "lastName": "Okafor",
  "email": "amaka@example.com",
  "phone": "08033344455",
  "dob": "1992-07-20",
  "password": "SecurePass1"
}
```

**Response:** Returns `accessToken` + `refreshToken`.

---

#### 3. Login

```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "amaka@example.com",
  "password": "SecurePass1"
}
```

Save `accessToken` for subsequent requests.

---

#### 4. Submit KYC (BVN or NIN)

```http
POST /api/customers/kyc
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "kycType": "BVN",
  "kycId": "10840712847"
}
```

> **Note**: For sandbox testing, use BVN values from the NIBSS sandbox documentation. The flow: creates BVN on NIBSS → validates → marks customer VERIFIED.

---

#### 5. Create Bank Account

```http
POST /api/customers/account
Authorization: Bearer <accessToken>
```

No body required. Calls NIBSS `POST /api/account/create` with your verified BVN/NIN and DOB.

**Response:**
```json
{
  "success": true,
  "data": {
    "accountNumber": "1084071287",
    "balance": 15000,
    "bankCode": "108",
    "bankName": "KAC Bank ..."
  }
}
```

---

#### 6. Check Balance

```http
GET /api/accounts/balance
Authorization: Bearer <accessToken>
```

---

#### 7. Name Enquiry

```http
GET /api/accounts/name-enquiry/1087207670
Authorization: Bearer <accessToken>
```

---

#### 8. Transfer

```http
POST /api/transfers
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "to": "1087207670",
  "amount": 1000,
  "narration": "Test payment"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "transactionReference": "GMN-1712345678901-ABCD1234",
    "nibssTransactionId": "...",
    "from": "1084071287",
    "to": "1087207670",
    "receiverName": "John Doe",
    "amount": 1000,
    "status": "SUCCESS"
  }
}
```

---

#### 9. Transaction Status Query (TSQ)

```http
GET /api/transfers/GMN-1712345678901-ABCD1234/status
Authorization: Bearer <accessToken>
```

---

#### 10. Transaction History

```http
GET /api/accounts/transactions?page=1&limit=20&status=SUCCESS
Authorization: Bearer <accessToken>
```

---

### Refresh Token

```http
POST /api/auth/refresh
Content-Type: application/json

{
  "refreshToken": "<refresh_token>"
}
```

---

## Architecture Overview

```
Request
  │
  ▼
Express Middleware Stack
  │  helmet (security headers)
  │  cors
  │  rate limiter
  │  body parser
  │  request logger
  │
  ▼
Route (e.g. POST /api/transfers)
  │
  ▼
Auth Middleware (JWT verify → req.customer)
  │
  ▼
Validation Middleware (Zod schema)
  │
  ▼
Controller (thin — calls service, formats response)
  │
  ▼
Service (business logic, orchestrates DB + NIBSS)
  │         │
  ▼         ▼
Prisma    NIBSS Client
(local DB)  (axios + interceptors)
  │
  ▼
Centralized Error Handler
```

### Key Design Decisions

**One Account Per Customer**: Enforced at both DB level (unique constraint on `customerId`) and service level.

**Strict Data Isolation**: Transaction history queries always filter by `senderAccountNumber OR receiverAccountNumber` belonging to the authenticated customer. No cross-customer data leakage is possible.

**Thin Controllers**: Controllers only call a service method and format the response. Zero business logic.

**Idempotent Bootstrap**: The NIBSS bootstrap call is safe to run multiple times — it uses `upsert` and checks for existing credentials.

---

## NIBSS Integration

The NIBSS client (`src/modules/nibss/nibssClient.js`) is a singleton that wraps all NIBSS API calls.

### How it works

1. **Single instance**: All modules import the same client instance.
2. **Token injection**: Every authenticated call goes through `request()` which automatically fetches a valid token and injects it as `Authorization: Bearer`.
3. **Auto-refresh**: If the stored token is expired (checked against `tokenExpiresAt`), the client calls `/api/auth/token` to refresh before retrying.
4. **Retry on 401**: If NIBSS returns 401 during a call, the client refreshes once and retries.
5. **Error normalization**: All NIBSS errors are caught and converted to `NibssError` instances with clean messages.
6. **Timeout handling**: 30-second timeout with a clear `TIMEOUT` error code.

### Flow

```
nibssClient.transfer(fintechId, payload)
  │
  ├─ getValidToken(fintechId)
  │    ├─ DB: load fintech token + expiry
  │    ├─ if expired → refreshToken() → POST /api/auth/token
  │    └─ return valid token
  │
  ├─ axios.post('/api/transfer', payload, { Authorization: Bearer token })
  │
  └─ on 401 → refreshToken() → retry once
```

---

## Transfer Lifecycle

```
POST /api/transfers
  │
  ├─ 1. Load sender account (must be ACTIVE)
  ├─ 2. Self-transfer check
  ├─ 3. Amount validation (min ₦1, max ₦5,000,000)
  ├─ 4. Name enquiry on receiver → confirms account exists
  ├─ 5. Verify receiver account in local DB (intra-bank check)
  ├─ 6. Live balance check from NIBSS
  ├─ 7. InsufficientFunds check
  ├─ 8. CREATE Transaction (status=PENDING) ← idempotency anchor
  │
  ├─ 9. Call NIBSS POST /api/transfer
  │    ├─ SUCCESS → update to SUCCESS, store nibssTransactionId
  │    └─ FAILURE → update to FAILED, throw error
  │
  └─ 10. Prisma.$transaction:
         ├─ decrement sender balance
         └─ increment receiver balance
```

Transaction record is created **before** calling NIBSS. This means:
- If NIBSS succeeds but our DB update fails → transaction stays FAILED (conservative)
- If NIBSS fails → transaction marked FAILED immediately
- No money movement without a persisted record

---

## Token Management

### Customer Tokens (your app)

| Token | Expiry | Storage |
|---|---|---|
| Access Token | 15 minutes | Client memory |
| Refresh Token | 7 days | Hashed in DB |

Refresh tokens are **hashed with bcrypt** before storage. On refresh, the raw token is compared against the hash. Logout invalidates the refresh token by setting it to `null`.

### NIBSS Token

| Item | Detail |
|---|---|
| Storage | `fintechs.nibssToken` (plaintext — it's a credential, not a user secret) |
| Expiry tracking | `fintechs.tokenExpiresAt` |
| Refresh trigger | Expired OR missing |
| Refresh mechanism | `POST /api/auth/token` with stored apiKey + apiSecret |

---

## Security

- **Helmet**: Sets 12+ secure HTTP headers
- **CORS**: Locked to allowed origins in production
- **Rate Limiting**: 100 req/15min globally, 20 req/15min on auth routes
- **Input Validation**: All inputs validated with Zod before reaching business logic
- **JWT Verification**: Every protected route runs the `authenticate` middleware
- **Password Hashing**: bcrypt with 12 salt rounds
- **No Secret Leakage**: `password`, `refreshToken`, `apiSecret` are never returned in API responses
- **Audit Logging**: Every significant action is logged to `audit_logs` with customer ID and IP
- **Body Size Limit**: 10kb max to prevent payload attacks

---

## Testing

### Run all tests

```bash
npm test
```

### Run with coverage

```bash
npm run test:coverage
```

### Test structure

```
src/modules/auth/__tests__/auth.test.js        # Integration: register, login, profile
src/modules/transfers/__tests__/transfers.test.js  # Unit: transfer business rules
src/__mocks__/prisma.js                         # Prisma mock for unit tests
```

### Integration test setup

Integration tests use supertest against the real Express app. They require a live PostgreSQL database. Set `DATABASE_URL` in your `.env` before running.

Tests clean up after themselves using `afterAll` hooks.

---

## Environment Variables Reference

| Variable | Required | Description |
|---|---|---|
| `NODE_ENV` | No | `development` / `production` |
| `PORT` | No | Default: 3000 |
| `DATABASE_URL` | **Yes** | PostgreSQL connection string |
| `JWT_ACCESS_SECRET` | **Yes** | Min 32 chars |
| `JWT_REFRESH_SECRET` | **Yes** | Min 32 chars, different from access |
| `JWT_ACCESS_EXPIRES_IN` | No | Default: `15m` |
| `JWT_REFRESH_EXPIRES_IN` | No | Default: `7d` |
| `NIBSS_BASE_URL` | No | Default: NIBSS sandbox URL |
| `NIBSS_FINTECH_NAME` | No | Your fintech name |
| `NIBSS_FINTECH_EMAIL` | **Yes** | Used for NIBSS onboarding |
| `RATE_LIMIT_MAX` | No | Default: 100 |
| `LOG_LEVEL` | No | Default: `info` |
