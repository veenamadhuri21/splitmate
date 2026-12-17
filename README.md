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

Expense editing and deletion return HTTP 501 until settlement-history checks
can be implemented safely. Member removal also remains unavailable until both
expense and settlement history can be checked; expense involvement is already
checked. These source changes have not been runtime-tested.

## Expense-only balances and suggestions

Authenticated group members can request `GET /api/groups/:groupId/balances`
or `GET /api/groups/:groupId/suggestions`. Both return
`calculationScope: "expenses_only"`; the suggestions response also includes the balances and
total used to generate its `suggestions` array. The server validates stored
expense allocations and calculates balances without persisting them. Invalid
financial records or totals outside the safe integer range return HTTP 422.

Settlement records are not implemented or queried. Results are therefore
expense-only, not confirmation of current amounts owed or proof that no
settlements exist. The deterministic greedy suggestions match users in ID
order; they are informational and do not guarantee the minimum number of
transfers. When settlements are implemented, their paid and received amounts
must be incorporated before treating these balances as current.