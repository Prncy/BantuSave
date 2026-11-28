# BantuSave

> **Community savings. Digital finance. Built for Zambia.**

BantuSave is a fintech platform designed to digitize traditional community savings groups (*village banking*, *chilimba*, and ROSCAs) across Zambia. It provides group governance, recurring contribution tracking, group-backed microloans, an auditable financial ledger, and future blockchain-anchored transaction settlement.

---

## Target Architecture

```
                       BANTUSAVE
                           │
             ┌─────────────┴─────────────┐
             │                           │
      Next.js Frontend           Laravel API Backend
     (React 19 / TS / TW)        (PHP 8.2+ / Sanctum)
             │                           │
             │                     Eloquent ORM
             │                           │
             └─────────── API ───────────┘
                           │
                         MySQL
                      (Database)

                         Later:
                      Laravel API
                           ↓
                      Stellar SDK
                           ↓
                    Stellar Network
                           ↓
                Soroban Smart Contracts
```

- **Frontend**: Next.js 16 (React 19, TypeScript, Tailwind CSS, Lucide icons, Radix-style UI components).
- **Backend API**: Laravel 12.x (PHP 8.2+, Sanctum token authentication, Form Requests, Resources, Services, Policies).
- **Database**: MySQL with UUID primary keys and `Decimal(15, 2)` monetary precision.
- **ORM**: Laravel Eloquent ORM (Authoritative database layer).
- **Blockchain (Stellar Testnet Phase)**: Stellar Testnet integration with Freighter wallet signing, Horizon account balance lookup, and developer infrastructure transaction testing.
  > **Note on Stellar & Soroban**: This phase implements a **developer-only Stellar Testnet transaction flow** to verify wallet connection, transaction signing, and on-chain verification. Production settlements, USDC, custom tokens, and Soroban smart contracts are intentionally NOT implemented at this stage. This developer tool operates exclusively on Stellar Testnet and has zero impact on BantuSave financial ledgers or balances.

---

## Directory Structure

```
BantuSave/
├── backend/                       # Laravel REST API
│   ├── app/
│   │   ├── Enums/                 # Domain Enums (UserRole, GroupStatus, LoanStatus, etc.)
│   │   ├── Http/
│   │   │   ├── Controllers/Api/   # API Controllers (V1)
│   │   │   ├── Requests/          # Form Request validators
│   │   │   └── Resources/         # API Resource transformers
│   │   ├── Models/                # Eloquent Models with UUIDs & relationships
│   │   ├── Policies/              # Authorization policies (GroupPolicy, LoanPolicy)
│   │   └── Services/              # AuditService, TransactionService
│   ├── config/                    # App, DB, Sanctum, Services configuration
│   ├── database/
│   │   ├── factories/             # Model factories (UserFactory)
│   │   ├── migrations/            # 12 Migration files for MySQL
│   │   └── seeders/               # DatabaseSeeder with realistic Zambian data
│   ├── routes/
│   │   └── api.php                # /api/v1/ routes (Health, Auth, Groups, Loans, etc.)
│   └── tests/
│       └── Feature/               # HealthCheckTest, AuthEndpointsTest
├── src/                           # Next.js Frontend Application
│   ├── app/                       # App Router (Dashboard, Groups, Savings, Auth)
│   ├── components/                # Layout (DashboardShell) & UI primitives
│   ├── config/                    # App configuration (ZMW, K, en-ZM)
│   ├── lib/
│   │   ├── api/                   # Reusable API client (client.ts) & Services (services.ts)
│   │   ├── format.ts              # Zambian Kwacha & date formatters
│   │   ├── mock-data.ts           # Development mock data for prototype UI
│   │   └── utils.ts               # Class merging utilities
│   └── types/                     # TypeScript definitions matching DB schema
└── package.json                   # Frontend scripts & dependencies
```

---

## Getting Started

### Prerequisites

- **PHP**: 8.2+ (PHP 8.3+ recommended)
- **Composer**: 2.x
- **Node.js**: 18+ (Node 20+ recommended)
- **MySQL**: 8.0+ (or MariaDB 10.6+)

---

### 1. Database Setup (MySQL)

Create a local MySQL database:

```sql
CREATE DATABASE bantusave CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

---

### 2. Backend Setup (Laravel API)

1. Open a terminal and navigate to `backend/`:
   ```bash
   cd backend
   ```

2. Copy the environment configuration:
   ```bash
   copy .env.example .env
   ```

3. Update `.env` with your MySQL credentials:
   ```ini
   DB_CONNECTION=mysql
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_DATABASE=bantusave
   DB_USERNAME=root
   DB_PASSWORD=your_mysql_password
   ```

4. Install PHP dependencies:
   ```bash
   composer install
   ```

5. Generate application key:
   ```bash
   php artisan key:generate
   ```

6. Run database migrations and seed realistic Zambian sample data:
   ```bash
   php artisan migrate
   php artisan db:seed
   ```

7. Start the backend API server:
   ```bash
   php artisan serve
   ```
   The API will be available at `http://localhost:8000`.

---

### 3. Frontend Setup (Next.js)

1. Open a terminal in the root project directory:
   ```bash
   npm install
   ```

2. Verify or create `.env`:
   ```ini
   NEXT_PUBLIC_APP_NAME="BantuSave"
   NEXT_PUBLIC_APP_URL="http://localhost:3000"
   NEXT_PUBLIC_API_URL="http://localhost:8000/api/v1"
   ```

3. Start the Next.js development server:
   ```bash
   npm run dev
   ```
   The application will be accessible at `http://localhost:3000`.

---

## API Endpoints (Version 1)

Base URL: `http://localhost:8000/api/v1`

### Public Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Health check & service metadata |
| `POST` | `/auth/register` | Register new user account & issue token |
| `POST` | `/auth/login` | Login with email & password, issue token |

### Protected Endpoints (`Authorization: Bearer <token>`)

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/auth/me` | Authenticated user profile |
| `POST` | `/auth/logout` | Revoke active access token |
| `GET` | `/profile` | Get user profile |
| `PUT` | `/profile` | Update profile information |
| `GET` | `/groups` | List user's groups (or all for platform admin) |
| `POST` | `/groups` | Create a new savings group |
| `GET` | `/groups/{group}` | Group details with members, cycles, & rules |
| `PUT` | `/groups/{group}` | Update group settings (admin only) |
| `POST` | `/groups/{group}/members` | Add member to group |
| `GET` | `/savings` | Aggregated savings overview & active cycles |
| `GET` | `/contributions` | List contributions |
| `POST` | `/contributions` | Record contribution with ledger entry |
| `GET` | `/loans` | List loans |
| `POST` | `/loans` | Apply for loan |
| `GET` | `/loans/{loan}` | Loan details & repayment history |
| `POST` | `/loans/{loan}/approve` | Approve loan (group admin only) |
| `POST` | `/loans/{loan}/reject` | Reject loan (group admin only) |
| `POST` | `/loans/{loan}/repay` | Record loan repayment with ledger entry |

---

---

## Developer Stellar Testnet Transaction Flow

A developer-only tool is provided to prove that BantuSave can execute and verify real Stellar Testnet transactions through the Freighter browser wallet.

> [!WARNING]
> **Testnet-Only Safety Enforcement**:
> - The transaction flow is strictly hardcoded and restricted to **Stellar Testnet**.
> - Mainnet is blocked at the environment, wallet, and SDK validation layers.
> - **Zero Financial Ledger Impact**: This developer transaction does **NOT** represent BantuSave savings, loans, repayments, or real-money transfers. It does not create entries in the BantuSave financial ledger, nor does it affect member savings or group treasury balances.

### Prerequisites

1. **Freighter Wallet Extension**: Install from [freighter.app](https://www.freighter.app/).
2. **Configure Freighter for Testnet**: In Freighter extension settings, ensure the network is set to **Testnet**.
3. **Funded Testnet Account**: Fund your Freighter public key using the official [Stellar Laboratory Friendbot](https://laboratory.stellar.org/#account-creator?network=test).

### Destination Configuration

The developer destination account is configured via `.env`:

```ini
# Developer Testnet Destination Account (Public Key only - Never secret key)
NEXT_PUBLIC_STELLAR_TEST_DESTINATION="GBLVYDBNYV5VLQEJOECMQ3AIZCFIG2G6EY757APD3SPBNOKT6NL2FTNN"
```

- Must be a valid Stellar Ed25519 public key (`G...`).
- Never provide or store a secret key (`S...`) in frontend or environment variables.
- The destination account must exist on Testnet (fund via Friendbot if creating a new test key).

### Step-by-Step Procedure

1. Sign in to BantuSave as a **Platform Admin** (e.g. `admin@bantusave.zm` / `Password123!`).
2. Navigate to the **Platform Admin Dashboard** (`/admin`).
3. Scroll down to the **Developer Tools: Stellar Testnet** card.
4. Click **Connect Freighter** and approve the connection in your browser extension.
5. Verify that your Testnet XLM balance is displayed and the destination address shows as configured.
6. Click **Send Testnet XLM** (sends 0.1 XLM).
7. Review and approve the transaction in the Freighter popup window.
8. The tool will progress through `preparing` → `awaiting_signature` → `submitting` → `verifying`.
9. Upon confirmation, a green receipt will display:
   - **Status**: Confirmed
   - **Network**: Stellar Testnet
   - **Amount**: 0.1000000 XLM
   - **Source & Destination** public addresses
   - **Transaction Hash**
   - **Ledger Number & Timestamp**
   - Direct link: **View on Stellar.Expert**

---

## Testing

### Stellar Testnet Integration Unit & Safety Tests
```bash
npm run test:stellar
```
Verifies:
- Official SDF Testnet configuration and explorer URL generators.
- Mainnet misconfiguration fail-safe.
- Ed25519 public key validation and secret-key rejection.
- Address truncation formatting.
- Transaction amount validation (positive, max 5.0 XLM cap, 7 decimal places).
- Missing, malformed, and secret-key destination rejection.
- Disconnected wallet handling and user-facing error messages.
- Same-account transfer collision rejection.
- SSR / non-browser signing guards.
- Malformed transaction submission error handling.

### Backend Tests (PHPUnit / Pest)
```bash
cd backend
php artisan test
```

### Frontend Type-Checking, Linting & Build
```bash
npm run typecheck
npm run lint
npm run build
```
