# SplitMate - Smart Expense Sharing Application

## 📌 Project Overview

SplitMate is a full-stack expense-sharing web application built using the MERN stack (MongoDB, Express.js, React.js, and Node.js).

The application aims to simplify shared expense management among friends, roommates, classmates, and travel groups.

Users can create groups, record shared expenses, split costs using different methods, track individual balances, and manage settlements.

## 🎯 Problem Statement

Managing shared expenses among multiple people can become complicated when different individuals pay for different expenses.

Manually calculating contributions, tracking outstanding balances, and determining who owes whom can lead to confusion, calculation errors, and forgotten payments.

SplitMate addresses these challenges by providing a centralized platform for recording expenses, automatically calculating balances, and suggesting simplified settlements.

## ✨ Planned Features

### 1. User Authentication
- User registration and login
- Secure password hashing
- JWT-based authentication
- Protected application routes

### 2. Group Management
- Create expense-sharing groups
- Add registered users to groups
- Manage group members
- View group information

### 3. Expense Management
- Add, view, edit, and delete shared expenses
- Record who paid for an expense
- Select participating group members
- Maintain expense history

### 4. Expense Splitting
- Equal splitting
- Exact amount splitting
- Percentage-based splitting
- Accurate financial calculations using integer paise

### 5. Balance Calculation
- Automatically calculate individual balances
- Track amounts owed and receivable
- Update balances after expenses and settlements

## Expense API and current limitations

Group members can list and create expenses at `/api/groups/:groupId/expenses`,
preview allocations at `POST /api/groups/:groupId/expenses/preview`, and view
an expense at `/api/expenses/:expenseId`. Creation and preview accept `title`,
`description`, `amountPaise`, `paidBy`, `expenseDate` (`YYYY-MM-DD`),
`splitType` (`equal`, `exact`, or `percentage`), and a `participants` array.
Each participant supplies `userId`; exact splits also require integer
`amountPaise`, and percentage splits require integer `percentageBasisPoints`
(100 basis points = 1%, 10,000 = 100%). The server computes allocations:
equal-split remainders go in participant order; percentage remainders go to
the largest fractional shares, with participant order breaking ties.

Expenses can be edited or deleted only before the group's first settlement.
Members with expense or settlement involvement cannot be removed.

### Editing and deleting expenses

`PATCH /api/expenses/:expenseId` and `DELETE /api/expenses/:expenseId` require
authentication, current group membership, and ownership through `createdBy`.
The creator is recorded from the authenticated user during creation, independently
of `paidBy`; a client-supplied creator is never used. Group owners and payers do
not have permission to change another member's expense. Missing expenses return
404 and non-creators receive 403.

PATCH accepts the existing editable fields: `title`, `description`, `amountPaise`,
`paidBy`, `participants`, `splitType`, and `expenseDate`. Expense ID, creator, and
group cannot be changed through this endpoint. Participant updates replace all
allocations using the existing equal, exact, or percentage split calculation.
Financial validation and the settlement check run within the shared group
transaction. Any group settlement blocks edits/deletes with 409; no settlements
are rewritten or deleted. Balances and suggestions are calculated from current
records, not cached authoritative totals.

Creators can open an expense from its history, edit its prefilled form, or
confirm deletion in a modal. Successful edits/deletes return to the group using
client-side navigation, reloading expense history, balances, and suggestions.

The schema already requires `createdBy`, so no schema migration is introduced.
If older/imported records lack it, they remain viewable but cannot be edited or
deleted. Back up those records and establish the original creator from trustworthy
audit/import evidence before any explicitly reviewed backfill. Do not infer the
creator from the payer or assign ownership automatically.

## Balances and settlements

Authenticated group members can request `GET /api/groups/:groupId/balances`
or `GET /api/groups/:groupId/suggestions`. Both return
`calculationScope: "expenses_and_settlements"`; the suggestions response also includes the balances and
total used to generate its `suggestions` array. The server validates stored
expense allocations and calculates balances without persisting them. Invalid
financial records or totals outside the safe integer range return HTTP 422.

`GET` and `POST /api/groups/:groupId/settlements` list and record external
payments; SplitMate does not process payments. A POST requires `fromUser`,
`toUser`, integer `amountPaise`, `settlementDate` (`YYYY-MM-DD`), optional
`note`, and a unique `idempotencyKey` of 16-128 letters, digits, hyphens or
underscores. Reusing the key with identical data returns the existing record;
different data returns HTTP 409. The browser keeps an unsuccessful submission
and its key in session storage for retry, including across reloads in the same
tab. Before discarding an uncertain attempt, check settlement history.

Financial writes use a shared per-group transaction guard. MongoDB must support
transactions (Atlas, a replica set, or a sharded cluster); standalone MongoDB
is not supported. The server creates the settlement idempotency index at
startup. The deterministic greedy suggestions do not guarantee the minimum
number of transfers. Runtime and concurrent behavior require verification.

The authenticated `GET /api/dashboard/summary` endpoint reads joined groups,
their expenses, and settlements from a single snapshot. Amounts owed and
receivable are summed separately across groups rather than netted together.
Recent expenses and settlements are limited to five each.

Frontend application errors appear in dismissible modal dialogs rather than
top-of-page banners. Dismiss with the Dismiss button or Escape; the native
dialog keeps keyboard focus inside while open and restores focus on dismissal.
Browser-required-field validation retains the browser's built-in prompts.
No additional notification dependency is required.

For integration tests, provide `MONGO_TEST_URI` pointing to a dedicated test
replica set, then run `npm test` in `backend`. The integration tests create
and remove their own specifically identified test records.