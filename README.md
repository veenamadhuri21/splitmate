# SplitMate - Group Expense Sharing

SplitMate is a MERN-stack application that helps groups track shared expenses
and understand who owes whom. Users can record expenses, calculate balances,
view suggested transfers, and record settlements made outside the application.
SplitMate does **not** process payments or transfer money.

**Repository:** https://github.com/veenamadhuri21/splitmate

## Problem statement

Sharing costs for a trip, household, or group event is rarely as simple as
dividing one bill equally. Different people may pay at different times, not
everyone participates in every expense, and some costs need unequal shares.
Tracking these details in messages or spreadsheets makes it easy to lose
receipts, miscalculate rounding, forget a repayment, or disagree about the
current balance.

SplitMate brings those records into one group view. It records who paid and
who participated, calculates shares and balances on the backend, suggests
transfers, and keeps a history of recorded settlements. The goal is to make
shared expenses easier to review and settle, while leaving the actual
payment to the people involved.

## Features

- Register and log in using JWT authentication and HTTP-only cookies.
- Create groups, add registered users by email, and manage members.
- Record expenses with equal, exact-amount, or percentage splits.
- View expense history, balances, suggested transfers, and settlement history.
- Record full or partial settlements made outside SplitMate.
- View a dashboard with joined groups, amounts owed and receivable, and
  recent expenses and settlements.
- View the current user's profile.

## Example

Three friends share a dinner costing INR 1,200. Veena pays the full amount
and all three split it equally, so each share is INR 400. Veena's net
balance is +INR 800; the other two each have a balance of -INR 400.
SplitMate can suggest that each friend pay Veena INR 400. Once a payment
is made outside the app and recorded as a settlement, the corresponding
balances and suggestions are recalculated.

## Screenshots

Email addresses in the member screenshots have been obscured for privacy.

### Welcome and login

![SplitMate welcome page](docs/screenshots/landing.jpeg)

![SplitMate login page](docs/screenshots/login.jpeg)

### Dashboard and groups

![Dashboard with group balances and recent activity](docs/screenshots/dashboard.jpeg)

![Group creation and group list](docs/screenshots/groups.jpeg)

![Group members and add member form](docs/screenshots/members.png)

### Balances and settlements

![Group balances and suggested transfers](docs/screenshots/balances.jpeg)

![Form for recording an external settlement](docs/screenshots/settlement.jpeg)

### Error notification

![Notification when a member with financial history cannot be removed](docs/screenshots/error-dialog.png)

## Technology

- **Frontend:** React, Vite, React Router, Axios, and Tailwind CSS.
- **Backend:** Node.js, Express, Mongoose, JWT, and bcryptjs.
- **Database:** MongoDB.
- **Tests:** Vitest, React Testing Library, jsdom, and Supertest.


## Application architecture

```text
React pages and components
  -> Axios API services (credentialed HTTP requests)
  -> Express routes and authentication/authorization middleware
  -> Controllers and backend services
  -> Mongoose models -> MongoDB
```

The React frontend handles navigation, forms, and presentation. Express exposes
the API, authenticates users, and checks group membership. Backend services
validate expense allocations, calculate balances and suggested transfers, and
record settlements. Mongoose stores users, groups, expenses, and settlements in
MongoDB; balances are calculated from financial records rather than stored as
authoritative totals.

Key design decisions include using integer paise for currency, validating
shares and group membership on the server, and calculating current balances
from expenses and settlements; see
[Expense and settlement safeguards](#expense-and-settlement-safeguards).

## Project structure

```text
splitmate/
  backend/
    src/
      config/       MongoDB connection
      controllers/  HTTP handlers
      middleware/   Authentication, authorization, and error handling
      models/       Mongoose schemas
      routes/       Express routes
      services/     Expense, balance, settlement, and dashboard logic
      utils/        Request validators
      app.js        Express app configuration
      server.js     Server startup
    tests/          Backend unit, API, and MongoDB integration tests
    .env.example
    package.json
    package-lock.json
  frontend/
    src/
      components/   Reusable UI, including expenses and settlements
      context/      Authentication state
      pages/        Application pages
      services/     Centralized Axios instance and API clients
      test/         Frontend tests
      utils/        Amount formatting and conversion
    .env.example
    package.json
    package-lock.json
  .gitignore
  README.md
```

## Prerequisites

- Git.
- Node.js 18 or newer and npm.
- A MongoDB deployment that supports transactions, such as an Atlas cluster,
  replica set, or sharded cluster. A standalone MongoDB server is not supported
  for transaction-based financial operations and dashboard reads.
- For Atlas, a database user and network access configured for your machine.

Each developer may use their own database and secrets. Application data and
credentials are not included when cloning this repository.

## Installation and local development

The following commands use Windows PowerShell. Use two terminals and start
commands from the cloned repository. Do not copy example environment files over
an existing `.env` that you want to keep.

1. Clone the repository:

   ```powershell
   git clone https://github.com/veenamadhuri21/splitmate.git
   cd splitmate
   ```

2. Set up and start the backend:

   ```powershell
   cd backend
   Copy-Item .env.example .env
   ```

   Open `backend/.env` and set your own `MONGO_URI` and a long, random
   `JWT_SECRET`. Do not share or commit either value. The other example values
   are suitable for the default local ports.

   ```powershell
   npm ci
   npm run dev
   ```

   The backend connects to MongoDB and creates the settlement idempotency
   index before listening. Successful startup logs `MongoDB connected` and
   `SplitMate API listening on port 5000`. Keep the terminal open. Check
   `http://localhost:5000/api/health` in a browser; it returns a success JSON
   message when the server is available.

3. In a second terminal, set up and start the frontend:

   ```powershell
   cd <path-to-cloned-repository>\frontend
   npm ci
   npm run dev
   ```

   Open the URL printed by Vite, normally `http://localhost:5173`. Vite may
   choose a different port if 5173 is occupied; update the backend
   `CLIENT_URL` to match the actual frontend origin and restart the backend.

   `frontend/.env` is optional for the defaults. If needed, copy
   `frontend/.env.example` to `frontend/.env` and set `VITE_API_URL` to the
   backend API base URL, including `/api`. Restart Vite after changing it.

To run the backend without nodemon, use `npm start` in `backend`. To produce
a frontend build, run `npm run build` in `frontend`. `npm run preview` serves
an existing frontend build locally.

## Configuration

| Variable | Location | Purpose |
| --- | --- | --- |
| `MONGO_URI` | `backend/.env` | Connection string for your transaction-capable MongoDB deployment. Required. |
| `JWT_SECRET` | `backend/.env` | Secret used to sign JWTs. Required for authentication; set it before registering users. |
| `PORT` | `backend/.env` | Backend port; defaults to `5000`. |
| `CLIENT_URL` | `backend/.env` | Allowed frontend CORS origin; defaults to `http://localhost:5173`. Include the actual port. |
| `NODE_ENV` | `backend/.env` | Controls production cookie attributes and error detail. Use `development` locally. |
| `VITE_API_URL` | `frontend/.env` | Backend API base URL; defaults to `http://localhost:5000/api`. |
| `MONGO_TEST_URI` | Backend test process | Optional connection string for a **dedicated test** transaction-capable MongoDB deployment. Integration tests are skipped if unset. |

`.env` files, installed `node_modules`, build output, coverage, and logs are
ignored by Git. Never commit real connection strings, passwords, or JWT
secrets. The frontend environment file is bundled into client-side code; do
not put secrets in `VITE_*` variables.

The frontend sends credentialed requests. In development, the JWT cookie is
HTTP-only with `SameSite=Lax`; in production it is `Secure` and
`SameSite=None`, so HTTPS and a browser configuration that permits the cookie
are required. Configure `CLIENT_URL` and `VITE_API_URL` for the deployment.
The API also applies request rate limits.

## Using the application

1. Register an account and log in.
2. Create a group. The creator is its owner. Other users must register before
   the owner can add them by email.
3. Open the group and add an expense. Enter the payer, amount, date,
   participants, and split method. Use **Preview split** to ask the backend
   to calculate the shares before saving.
4. Open an expense in the history to view its details.
5. View group balances and suggested transfers. Suggestions are recommendations,
   not recorded payments.
6. After an external payment, use **Settle up** to record it. Partial
   settlements are supported. Balances, suggestions, and settlement history
   are refreshed after recording.

The group owner can update group information or add/remove members. The owner
cannot remove themselves, and members referenced by expense or settlement
history cannot be removed. Application errors are shown in dismissible modal
dialogs; browser-required-field prompts use the browser's built-in UI.

## AI development experience - Code0

Code0 was used as an AI-assisted development tool for code analysis,
debugging, functionality improvements, and test review. Suggestions were
reviewed for their impact on the existing application before integration;
AI assistance was combined with independent understanding and functional
testing.

Specific tasks included:

1. **Backend and MongoDB debugging:** analyzing API and MongoDB Atlas
   connection errors and reviewing database configuration and error handling.
2. **Financial logic review:** examining equal, exact, and percentage splits,
   allocation validation, rounding, and balance calculations.
3. **Expense management:** reviewing expense creation, participant selection,
   authorization, and their impact on balances and suggestions.
4. **Frontend/backend integration:** examining React-to-Express API requests,
   responses, validation, synchronization, and error handling.
5. **Test and code refinement:** identifying edge cases and reviewing test
   coverage for authentication, groups, expenses, balances, and settlements.

The workflow involved identifying a problem, inspecting code and errors, using
Code0 to explore options, reviewing proposed changes, and validating relevant
behavior. It reinforced the importance of clear requirements, understanding
generated code, and checking for regressions.

### Example: Debugging and problem solving

During backend integration, I encountered difficulties connecting the
application to MongoDB Atlas. I used Code0 to help review the backend
configuration, understand connection errors, and identify possible causes.

The debugging process involved checking environment variables, database
credentials, network access, and backend connection handling. After
reviewing the suggested approaches, I verified the database connection by
running the backend and testing user registration.

This experience demonstrated the importance of combining AI-assisted
debugging with manual verification and practical testing.

## Money, splits, and balances

All monetary values are stored and calculated as integer **paise**
(`100 paise = INR 1`). Amounts and shares must be safe integers.
The server validates the payer and participants against group membership and
calculates the allocations:

- **Equal:** divides the total among selected participants; remainder paise
  go to participants in their submitted order.
- **Exact:** non-negative individual shares must sum to the expense total.
- **Percentage:** integer basis points must total 10,000 (100%). Remainder
  paise go to the largest fractional shares, with submitted order breaking ties.

For each group member:

```text
net balance = expense payments - allocated expense shares
              + settlements paid - settlements received
```

A positive balance means the member should receive money; a negative balance
means they owe money; zero means settled. The backend recalculates from stored
expenses and settlements rather than storing authoritative balances. It checks
financial records and requires the group's balances to sum to zero.

Suggested transfers use a deterministic greedy algorithm. They do not modify
records and are not guaranteed to be the mathematically minimum number of
transfers. Dashboard owed and receivable totals are summed separately across
groups, rather than netted together. Each recent-activity list contains at most
five records.

## Expense and settlement safeguards

- Group membership is required to view a group's financial records. The
  authenticated user is recorded as an expense's `createdBy`; a client-supplied
  creator is not trusted.
- Settlements are immutable. The payer must have a debt, the receiver a credit,
  and the amount cannot exceed the smaller outstanding position.
- Settlement requests require a group-scoped idempotency key. Retrying the
  same key with the same data returns the existing record; changing the data
  returns HTTP 409. The browser retains an uncertain attempt and its key in
  session storage for retry in the same tab, including across reloads. Before
  discarding it or starting a different attempt, check settlement history.

Financial writes use a shared per-group transaction guard. Integration and
concurrent behavior should be verified against a dedicated MongoDB test
deployment for your environment.

## API reference

The default base URL is `http://localhost:5000/api`. Except for health,
registration, login, and logout, routes require authentication. Group routes
also require membership; owner-only operations are identified below. Browser
clients use the HTTP-only session cookie and credentialed requests.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Server health response. |
| POST | `/auth/register` | Register with `name`, `email`, and `password`; sets the cookie. |
| POST | `/auth/login` | Log in with `email` and `password`; sets the cookie. |
| POST | `/auth/logout` | Clear the cookie. |
| GET | `/auth/me` | Get the authenticated user. |
| GET | `/users/search?email=...` | Search for a registered user by exact email. |
| GET | `/dashboard/summary` | Get joined groups, current totals, and recent activity. |
| GET, POST | `/groups` | List joined groups or create a group (`name`, optional `description`). |
| GET, PATCH | `/groups/:groupId` | View a group or update `name`/`description` (owner only). |
| POST | `/groups/:groupId/members` | Add a registered user by `email` (owner only). |
| DELETE | `/groups/:groupId/members/:userId` | Remove an eligible member (owner only). |
| GET, POST | `/groups/:groupId/expenses` | List or create expenses. |
| POST | `/groups/:groupId/expenses/preview` | Calculate allocations without saving. |
| GET | `/expenses/:expenseId` | View an expense. |
| GET | `/groups/:groupId/balances` | Get current group balances and total expenses. |
| GET | `/groups/:groupId/suggestions` | Get current balances and suggested transfers. |
| GET, POST | `/groups/:groupId/settlements` | List or record external payments. |

Most successful responses use `{ "success": true, "data": ... }`; some
operations return a `message` instead. Errors use `success: false` and a
message. Common statuses include 400 for invalid input, 401 for missing or
invalid authentication, 403 for denied access, 404 for missing resources,
409 for conflicts, 422 for inconsistent financial data, and 429 for rate
limits.

### Expense request

Create and preview accept `title`, optional `description`, `amountPaise`,
`paidBy`, `expenseDate` (`YYYY-MM-DD`), `splitType`, and `participants`.
For example, replace the example IDs with actual group member IDs:

```json
{
  "title": "Dinner",
  "description": "Shared meal",
  "amountPaise": 120000,
  "paidBy": "507f1f77bcf86cd799439011",
  "expenseDate": "2026-12-17",
  "splitType": "equal",
  "participants": [
    { "userId": "507f1f77bcf86cd799439011" },
    { "userId": "507f1f77bcf86cd799439012" }
  ]
}
```

For `exact`, each participant also supplies `amountPaise`; for `percentage`,
each supplies `percentageBasisPoints`.

### Settlement request

`POST /groups/:groupId/settlements` accepts `fromUser`, `toUser`,
`amountPaise`, `settlementDate` (`YYYY-MM-DD`), optional `note`, and
`idempotencyKey`. The key must contain 16-128 letters, digits, hyphens, or
underscores. Use a new client-generated key for each distinct attempt and
reuse it only when retrying the same request.

## Tests

After installing dependencies, run the backend and frontend suites in their
respective directories:

```powershell
cd <path-to-cloned-repository>\backend
npm test
```

```powershell
cd <path-to-cloned-repository>\frontend
npm test
```

Backend MongoDB integration tests are skipped unless `MONGO_TEST_URI` is set
in the test process. Use a **dedicated test database**, never production: the
tests create and delete their own records. For example, in the backend
PowerShell session, set `$env:MONGO_TEST_URI` to your test connection string
and then run `npm test`. Do not paste credentials into shared logs or commit
them. The test deployment must support transactions.

The repository includes tests for authentication, groups, splitting, balances,
expense APIs, dashboard data, settlement behavior, and frontend components.
Some frontend tests use mocked API responses; they do not replace testing
against a running backend and MongoDB. Run the suites in your own environment
to obtain current results.

For a manual end-to-end check, register two users, create a group, add the
second user, and record an expense shared by both users. Check the split,
balances, and suggestions. Record an external payment against the balance
and check the updated balances and settlement history.

## Known limitations

- Settlements are immutable in the app.
- Suggested transfers use a greedy algorithm and may not be the minimum
  possible number of transfers. Payments happen outside SplitMate.
- Financial transactions require a MongoDB deployment that supports
  transactions; a standalone server is insufficient.

## Troubleshooting

- **Cannot connect to the API / `ERR_CONNECTION_REFUSED`:** start the backend
  and confirm its terminal says it is listening. Check the frontend
  `VITE_API_URL` and the backend port.
- **MongoDB connection or `querySrv ETIMEOUT`:** confirm the Atlas URI, DNS and
  internet connectivity, Atlas network access, and database user. The backend
  cannot listen until MongoDB connects. Do not share the URI when requesting
  help.
- **Login or cookies fail:** check `JWT_SECRET`, `CLIENT_URL`, the browser
  origin, and cookie settings. Do not share passwords or cookies.
- **Transactions unsupported:** use Atlas, a replica set, or a sharded
  cluster; a standalone MongoDB deployment cannot run the transaction-based
  workflows.
- **Expense save returned an error:** check expense history before retrying;
  an expense may have been saved even if the response failed afterward.
- **Integration tests skipped:** provide a dedicated `MONGO_TEST_URI` in the
  backend test process.
