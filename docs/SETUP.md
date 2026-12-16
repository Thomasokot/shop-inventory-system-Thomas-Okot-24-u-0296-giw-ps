# Setup and operations

## Requirements

- Node.js and npm supported by the installed Expo SDK.
- PHP 8.4 with `pdo_mysql`, `openssl`, `mbstring`, and JSON enabled.
- MySQL 8 or a compatible MariaDB release. InnoDB and `utf8mb4` are required.
- A database named `hospital_shop` (or the configured `DB_DATABASE`).

XAMPP's bundled PHP version varies. Check `php -v` and `php -m`; the development machine used for this implementation had PHP 8.2.12, below the project target.

## Configure the database and API

1. Start MySQL and create the database:

   ```sql
   CREATE DATABASE hospital_shop CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

   Alternatively, import the sanitized demo snapshot in `backend/demo-database.sql` into an empty `hospital_shop` database instead of applying migrations. Its demo administrator is disabled and authentication/reset records are omitted; skip `migrate.php` but run `create-admin.php` below to create a fresh administrator. Do not import the snapshot and run migrations against the same database.

2. Copy `backend/.env.example` to `backend/.env`. Configure `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, and `DB_PASSWORD`. Replace `APP_KEY` with a unique random value. For the standalone React web app, set `APP_ALLOWED_ORIGIN=http://localhost:8082`.
3. Configure `APP_WEB_URL` to the web app's base URL that recipients can open. `localhost` only works on the computer running the app; phone users need a reachable LAN URL during development or the deployed HTTPS URL. To enable self-service password recovery, configure `MAIL_HOST`, `MAIL_PORT`, `MAIL_ENCRYPTION`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM_ADDRESS`, and `MAIL_FROM_NAME` for an SMTP account allowed to send mail. Use TLS or SSL with your provider, keep credentials in the ignored `backend/.env`, and never commit them. Recovery links expire after 30 minutes. Admin-assisted password reset remains available if mail delivery is not configured.
4. Apply migrations in order and create the initial administrator:

   ```powershell
   C:\xampp\php\php.exe backend\bin\migrate.php
   C:\xampp\php\php.exe backend\bin\create-admin.php
   ```

   `create-admin.php` is a CLI-only bootstrap. It refuses to create another active administrator. It generates a temporary password and prints it once; deliver it privately and change it after the first login.
5. Start the development API in one PowerShell terminal from the project root:

   ```powershell
   npm.cmd run api:dev
   ```

6. Check API readiness at `http://localhost:8000/api/v1/health`.

The API reads `backend/.env` by default; `APP_ENV_FILE` can point to another environment file. The startup command detects PHP on `PATH` or falls back to `C:\xampp\php\php.exe`, and binds port `8000` for local browser and phone access. The PHP development server is not hardened for production: only run it on a trusted private network, and do not expose it to the public internet. Start the API only once; if port `8000` is occupied, check whether the API is already running before stopping any process.

## Configure and run the app

Copy the root `.env.example` to `.env`. Leave `EXPO_PUBLIC_API_URL` empty for normal development; Expo on a physical device derives the API host from the Expo LAN connection. Set the value only when you need to override automatic discovery:

- Android emulator: `http://10.0.2.2:8000`
- Physical device/custom backend: use a backend address reachable from the phone; for a local backend, find the computer's current Wi-Fi IPv4 address (it may change)

After changing `.env`, restart Expo. Install dependencies, then start the standalone React web app in its own PowerShell terminal:

```powershell
npm.cmd install
npm.cmd run web:dev
```

Open `http://localhost:8082`. The Vite configuration uses this fixed port and will report an error rather than switch ports. If it is occupied, use the existing server or identify and stop the process you started; don't start duplicate servers. The web app uses PHP session cookies and CSRF protection.

Use Expo for the native mobile app in a separate PowerShell terminal:

```powershell
npm.cmd run mobile:dev
```

Scan the QR code in the terminal with Expo Go. Expo normally uses port `8081` and may select another free port if it is already occupied; use the current terminal's QR code. Keep the phone and PC on the same trusted Wi-Fi. The API URL is derived from Expo's LAN address when available. For a standard Android emulator, set `EXPO_PUBLIC_API_URL=http://10.0.2.2:8000`. Allow the PHP server through Windows Firewall only for private networks. Do not use `npm run web` or Expo's web preview for the standalone React web client. Native camera scanning requires camera permission; web users can search by barcode text.

The PHP API allows one exact browser origin at a time through `APP_ALLOWED_ORIGIN`. Native app requests do not rely on browser CORS. If the Vite origin changes, update the configured origin before restarting PHP.

## Production checklist

- Deploy PHP 8.4 behind HTTPS; point the web server document root at `backend/public`.
- Use a dedicated database account with only the permissions the app needs. Do not use the development XAMPP root account.
- Set a unique secret `APP_KEY`, strong database credentials, the actual allowed browser origin, and the correct `APP_TIMEZONE`.
- Keep environment files, database backups, and logs outside the public document root. Configure retention and access controls.
- Schedule encrypted database backups with a documented retention period. Monitor API, database, disk, and mail-delivery health, and define who responds to alerts.
- Restrict the initial bootstrap command to a trusted administrator and remove temporary credentials after onboarding.
- Back up the database before applying migrations. Never edit an already-applied migration; add a new numbered migration.
- Review role permissions and the tax rate before use. Tax is server-calculated and defaults to zero.
- Test a full restore in a separate environment, verify that audit data is included, and run representative cashier, supervisor, and administrator workflows before go-live.

## Data and policy notes

- Currency is UGX. Amounts are stored to two decimal places; quantities support three decimal places.
- A sale requires an open cash session, and stock cannot go negative.
- A cashier can close a cash session only when the physical cash count exactly matches the system's expected cash. Mismatches stay open and are audited; supervisor variance overrides are disabled.
- In-app reminders appear after the configured cash-session shift length (default 8 hours, adjustable from 1 to 24). They do not automatically close sessions.
- Receipt reversals are rejected if the received quantity is no longer available.
- A stock count cannot be approved if the product balance changed since the count was recorded.
- Approved expenses are posted into the approver's currently open cash session.
- Credit payments are allocated oldest-first across outstanding sales.
- Transaction entry requires an active server connection. Offline writes and later synchronization are not supported.

## Troubleshooting

- **API cannot connect to MySQL:** verify MySQL is running, the database exists, credentials match `backend/.env`, and PHP lists `pdo_mysql`.
- **API port `8000` is already in use:** check whether the API is already running; use it instead of launching a duplicate. If it is not the API, identify the process before stopping it.
- **Web port `8082` is already in use:** open `http://localhost:8082` to check for an existing web server. The Vite server intentionally does not switch ports.
- **Phone cannot reach the API:** start Expo with `npm.cmd run mobile:dev`, keep the phone and PC on the same Wi-Fi, ensure the API is running, and allow the PHP development server through Windows Firewall on a private network. Expo uses Metro on port `8081` (or its displayed fallback); API requests use port `8000`.
- **Android emulator cannot reach the API:** set `EXPO_PUBLIC_API_URL=http://10.0.2.2:8000` and restart Expo.
- **App says API URL is not configured:** start Expo with `--lan`; if automatic host discovery is unavailable, set a device-reachable `EXPO_PUBLIC_API_URL` in the root `.env` and restart Expo.
- **Web API returns origin not allowed:** make `APP_ALLOWED_ORIGIN` exactly match the browser's scheme, host, and port, then restart PHP.
- **Forgot-password form says a link will be sent but no email arrives:** verify the SMTP host, port, TLS mode, username/password, sender address, and `APP_WEB_URL` in `backend/.env`; check the PHP server log for the request reference and delivery error. Confirm the sender is authorized by the mail provider.
- **API responds with a request reference:** give the reference ID to the administrator and inspect server logs. API error responses avoid returning internal exception details.
- **A migration checksum fails:** do not edit the applied migration or delete migration records. Restore the original migration and add a new migration for the change.
