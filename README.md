# Zyledger

Zyledger is a responsive bookkeeping dashboard for small businesses. It uses Supabase Auth and business-scoped Supabase transactions, while retaining the existing React dashboard, reports, and account/contact workflows.

**Repository description:** A browser-based bookkeeping dashboard for small businesses to track transactions, accounts, and financial reports.

## Features

- **Dashboard:** View total balance, income, expenses, and a six-month income-versus-expenses chart.
- **Dashboard insights:** Compare paid income, expenses, and profit against the previous month; see outstanding balances and account alerts.
- **Transactions:** Add, edit, delete, search, filter, sort, paginate, and export transaction records as CSV. Record payment status, method, reference, and an optional contact.
- **Accounts:** Track multiple accounts, opening balances, inflows, and outflows; record transfers between accounts.
- **Contacts:** Manage customers and suppliers and see unpaid balances linked to each contact.
- **Reports:** Review profit and loss over preset or custom date ranges, inspect category breakdowns, export CSV, and print reports.
- **Settings and data management:** Set business details, display currency, and custom income and expense categories; manage low-balance alerts; export or restore a JSON backup; and clear local transactions.
- **Zaybot AI assistant:** Ask questions about your cash balances, profit, unpaid invoices, or describe transactions in plain English to open a pre-filled form draft.
- **Responsive interface:** Navigate the dashboard on desktop or mobile.

## Technology

- React 19
- Vite 8
- Lucide React icons
- Supabase JavaScript client for authentication and transaction persistence
- Browser `localStorage` for business-scoped accounts, contacts, display preferences, and migration source records
- Node.js built-in test runner for unit tests

## Getting started

Use a current Node.js LTS release, then install dependencies and start the development server:

```sh
npm install
npm run dev
```

Vite prints a local URL in the terminal. Open it in a browser to use the app.

## Available scripts

```sh
npm run dev      # Start the development server
npm run build    # Build the production app in dist/
npm run preview  # Preview the production build
npm run lint     # Run ESLint
npm test         # Run unit tests
```

## Supabase setup

The app uses Supabase Auth for sign-up, login, logout, session persistence, and password recovery. The existing `handle_new_user` trigger creates the profile from Auth metadata. Transactions are selected and written with the active `business_id`; existing transaction RLS policies enforce membership access.

1. Copy `.env.example` to `.env.local`.
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` using the project URL and **anon/publishable key** from Supabase Project Settings → API. Never use a service-role key in a `VITE_` variable.
3. Review `supabase/migrations/20261205200000_zyledger_business_ledger.sql` against the live schema before running it once in the Supabase SQL Editor. It adds transaction `metadata` for existing ledger details, replaces the named transaction-type constraint to allow transfers, and creates a fixed-role business creation RPC. It does not create tables or triggers or change existing RLS policies. The migration is not run automatically by the app. It is not safe to rerun blindly: its added constraints and RPC are not guarded against duplicates, and it expects `transactions_transaction_type_check` to exist.
4. Also review and run `supabase/migrations/20261221120000_zyledger_accounts_contacts_settings.sql` in the Supabase SQL Editor to sync business accounts, contacts, and shared preferences across devices (if omitted, the app falls back to browser storage for accounts and contacts).
5. Ensure the Supabase Auth redirect allowlist includes the local app URL (`http://localhost:5173`) for password recovery.
6. Restart Vite after setting environment variables: `npm run dev`.

### Zaybot Edge Function setup

Zaybot runs through the `supabase/functions/zaybot-chat` Edge Function so your AI provider key stays on the server and every request is authenticated against `business_members`:

```sh
supabase secrets set GEMINI_API_KEY=your-gemini-api-key
supabase functions deploy zaybot-chat
```

Optionally set `GEMINI_MODEL` (defaults to `gemini-2.5-flash`).

The database inventory and existing policies were reviewed for this integration. The current RLS policies scope transaction CRUD to business members; inserts also require `created_by = auth.uid()`. Business creation uses the migration RPC, which validates the authenticated caller and hard-codes the `owner` role. It does not let the browser supply a role. Do not add broad insert policies for `businesses` or `business_members`. If the app reports that the RPC is missing after the migration has already succeeded, verify the project URL and refresh the PostgREST schema cache rather than rerunning the migration.

## Data and migration notes

Transactions are stored in Supabase, including their legacy account/contact/status details in the new JSONB `metadata` field. Existing dashboard calculations, reports, transaction filtering, and CSV export continue to work on those rows.

Accounts, contacts, and personal display preferences remain in business-scoped browser storage; they are not shared with other members or synchronized to another device. Use the Settings JSON backup to preserve them. Register an account through Supabase Auth; old browser-only credentials are not migrated. Using the same email lets Zyledger locate the matching old local ledger for the explicit copy workflow.

To copy old browser transactions, sign in, select the intended business, open Settings → Data & Backup, and use **Review local migration**. The operation copies records only, tags their source IDs to avoid duplicates on retry, and never deletes or rewrites LocalStorage records. Export a full JSON backup first and verify the resulting transactions and totals before clearing anything manually.

Founder/platform administration is not implemented: no founder role or admin privilege has been created. Account/contact syncing, invitations, and live database verification remain follow-up work; no Supabase credentials were available in this workspace.

## Deployment

Run `npm run build` and deploy the generated `dist/` directory to a static web host. Configure the host to serve `index.html` for the application route.
