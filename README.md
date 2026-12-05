# Zyledger

Zyledger is a responsive, browser-based bookkeeping dashboard for small businesses. Track paid and unpaid income and expenses, account balances, transfers, and customer or supplier balances; review financial reports; and export or back up your records. It is built with React and Vite and stores its data locally in the browser.

**Repository description:** A browser-based bookkeeping dashboard for small businesses to track transactions, accounts, and financial reports.

## Features

- **Dashboard:** View total balance, income, expenses, and a six-month income-versus-expenses chart.
- **Dashboard insights:** Compare paid income, expenses, and profit against the previous month; see outstanding balances and account alerts.
- **Transactions:** Add, edit, delete, search, filter, sort, paginate, and export transaction records as CSV. Record payment status, method, reference, and an optional contact.
- **Accounts:** Track multiple accounts, opening balances, inflows, and outflows; record transfers between accounts.
- **Contacts:** Manage customers and suppliers and see unpaid balances linked to each contact.
- **Reports:** Review profit and loss over preset or custom date ranges, inspect category breakdowns, export CSV, and print reports.
- **Settings and data management:** Set business details, display currency, and custom income and expense categories; manage low-balance alerts; export or restore a JSON backup; and clear local transactions.
- **Responsive interface:** Navigate the dashboard on desktop or mobile.

## Technology

- React 19
- Vite 8
- Lucide React icons
- Browser `localStorage` for data persistence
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

## Data and authentication notes

Zyledger is currently a client-side app, not a hosted accounting service. Accounts, sessions, and financial records are stored in the browser's `localStorage`; they are not synchronized between browsers or devices. Clearing browser data can remove records, so use the backup export regularly.

The sign-up and login flow is a local app feature, not production-grade server authentication. Do not use it to protect sensitive or regulated financial data.

## Deployment

Run `npm run build` and deploy the generated `dist/` directory to a static web host. Configure the host to serve `index.html` for the application route.
