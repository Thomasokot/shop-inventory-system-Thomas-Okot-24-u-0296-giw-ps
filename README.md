# Hospital Shop Inventory System

**Coursework submission**

- **Student:** Thomas Okot
- **Registration number:** 24/U/0296/GIW/PS
- **Project:** Hospital Shop Inventory and Point-of-Sale System

## Project overview

A cross-platform administration and point-of-sale system for managing a hospital shop. It brings inventory, sales, cash sessions, customer credit, expenses, stock counts, reporting, audit history, and role-based permissions into one application. It is for shop operations only; it does not manage patients or provide clinical care.

## Main functions

- Manage products, categories, suppliers, stock receipts, stock counts, and inventory movements.
- Process sales and quotations, record payments, manage cash sessions, customer credit, and expenses.
- Control access by user roles and review reports, audit history, and transaction traces.
- Use the system from a browser or Android/iOS mobile app.

## Repository guide

- `app/` — Expo Router mobile application.
- `web/` — standalone browser application.
- `backend/` — PHP REST API, database migrations, and sanitized demo database snapshot.
- `docs/` — setup instructions, user guide, and API reference.

The database uses MySQL or compatible MariaDB. Use the migrations for a fresh database, or import [`backend/demo-database.sql`](backend/demo-database.sql) into an empty database to explore the included sample records. The demo administrator is disabled; follow the setup guide to create a fresh administrator. Do not use the demo snapshot as a production database.

## Stack

- Expo Router, React Native, and TypeScript for Android and iOS.
- Vite, React, TypeScript, and React Router for the standalone browser app.
- PHP 8.4 with PDO for the versioned REST API.
- MySQL/MariaDB with InnoDB for persistent data.
- UGX as the configured operating currency; tax defaults to 0% until configured.

## Local setup

1. Install Node.js and PHP 8.4. With XAMPP, enable the PHP MySQL PDO driver and start MySQL.
2. Create a UTF-8 database:

   ```sql
   CREATE DATABASE hospital_shop CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

3. Copy `backend/.env.example` to `backend/.env`. Set the database credentials and replace `APP_KEY` with a long random secret. For the documented local web setup, set `APP_ALLOWED_ORIGIN=http://localhost:8082`.
4. Run the initial schema and create the first administrator:

   ```powershell
   C:\xampp\php\php.exe backend\bin\migrate.php
   C:\xampp\php\php.exe backend\bin\create-admin.php
   ```

   The bootstrap command prints a temporary password once. Sign in and change it immediately. Never commit `backend/.env`.
5. Copy the root `.env.example` to `.env`. Leave `EXPO_PUBLIC_API_URL` empty for automatic Expo LAN address detection on a physical device. Set it to `http://10.0.2.2:8000` when using the standard Android emulator, or to a backend address reachable by your device for a custom setup.
6. In separate terminals, start MySQL, the API, and the client. Run only one instance of each service:

   Start MySQL in the XAMPP Control Panel. Then use **three PowerShell terminals** from the project folder:

   API terminal:

   ```powershell
   npm.cmd run api:dev
   ```

   Standalone browser app terminal:

   ```powershell
   npm.cmd run web:dev
   ```

   Open `http://localhost:8082`. Vite requires port `8082`; if it is occupied, use the existing server or identify and stop the process you started. Keep `APP_ALLOWED_ORIGIN=http://localhost:8082` in `backend/.env`.

   Expo mobile terminal (scan its QR code with Expo Go; do not use Expo's web preview for the standalone browser app):

   ```powershell
   npm.cmd run mobile:dev
   ```

   Expo usually uses port `8081` and can select another port if it is occupied; follow the current terminal's QR code. On physical devices, Expo derives the API host from its LAN connection. Keep the phone and PC on the same trusted Wi-Fi. Allow the PHP development server through Windows Firewall only on private networks. The API listens on port `8000`; do not expose the PHP development server to the public internet. `APP_ALLOWED_ORIGIN` applies to the browser app, not native mobile requests. Production deployments must use HTTPS and a web server configured to route API requests to `backend/public/index.php`.

## Validation

```powershell
npm run typecheck
npm run web:build
npx expo export --platform android
```

PHP lint can be run on all backend files:

```powershell
Get-ChildItem backend -Recurse -Filter *.php | ForEach-Object { C:\xampp\php\php.exe -l $_.FullName }
```

See [the setup and operations guide](docs/SETUP.md), [the user guide](docs/USER_GUIDE.md), and [the API reference](docs/API.md).

## Operational notes

- API authorization is enforced server-side; hiding a UI control does not grant or revoke access.
- Sales block insufficient stock and calculate prices, discounts, and configured tax on the server. A sale requires an open cashier cash session.
- Stock cost uses moving weighted average. Product edits cannot change average cost; posted goods receipts determine it.
- Negative stock is blocked. Stock counts require review and reject stale counts if stock changed after counting.
- Cash sessions close only when the physical count exactly matches expected cash; mismatches stay open and are audited. Cashier reminders appear in-app after the configured shift length, and sessions are never auto-closed.
- Approved cash expenses are recorded into the approver's currently open cash session.
- Credit payments are applied oldest-first to open credit sales and are revalidated by the API.
- Business operations require connectivity; offline transaction entry/synchronization is not implemented.
- Trace results expose known relationships and audit events, but do not claim complete relationship coverage for every business event.

## Compatibility

This project targets PHP 8.4. The available local XAMPP runtime used during development is PHP 8.2, so migration execution and PHP 8.4 runtime behavior still need verification on a PHP 8.4/MySQL or MariaDB installation.
