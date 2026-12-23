# FreshSave — Ballygunge, Kolkata Food-Rescue Marketplace

FreshSave connects local bakeries, cafés, and restaurants in **Ballygunge, Kolkata** with customers to sell surplus food before closing at a discount. Currency is **INR (₹)** and FreshSave earns a **15% commission** on completed pickups.

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
- **Backend:** Express, TypeScript, Zod, JWT Auth (`scrypt` password hashing), Multer local uploads, Server-Sent Events (realtime updates)
- **Local Database:** Prisma ORM + SQLite (`prisma/dev.db`)
- **Production Database Blueprint:** Complete PostgreSQL + Supabase Row Level Security (RLS) migrations in `supabase/migrations/`

## Quick Local Setup

```bash
npm install
cp .env.example .env
npx prisma generate
npx prisma db push
npm run db:seed
npm run dev
```

- Web app: `http://localhost:5173`
- API server: `http://localhost:4000`

> On Windows networks with custom TLS certificates, run Prisma commands with `NODE_OPTIONS="--use-system-ca"` (PowerShell: `$env:NODE_OPTIONS="--use-system-ca"; npx prisma generate`).

## Demo Accounts

All demo accounts use password: `FreshSave123!`

| Role | Email | Details |
| :--- | :--- | :--- |
| **Customer** | `customer@freshsave.demo` | Rohan Chatterjee (order history seeded) |
| **Shop** | `shop@freshsave.demo` | Park Bakes Studio (approved bakery) |
| **Admin** | `admin@freshsave.demo` | Ananya Sen (approvals & revenue overview) |

Additional seeded approved shops:
- `roastandcrumb@freshsave.demo` — Roast & Crumb Café
- `ballygungekitchen@freshsave.demo` — Ballygunge Kitchen Co.

## Running Automated Rule Tests

```bash
npm test
```

Tests verify:
- 15% integer paise commission math
- Concurrent reservation atomic locking (stock never goes negative)
- Expired listing rejection
- Unapproved shop reservation blocking
- One-time pickup code verification & cross-shop protection
- Automatic `NO_SHOW` marking after pickup window closes

## Production Build

```bash
npm run build
npm start
```

## Supabase Deployment Notes

1. Create a new Supabase project.
2. Run `supabase/migrations/001_init.sql` in the SQL editor to create tables, enums, indexes, and atomic RPC functions (`reserve_listing`, `verify_pickup_code`, `mark_expired_no_shows`).
3. Run `supabase/migrations/002_rls_policies.sql` to enable strict Row Level Security across all tables.
4. Set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` in your deployment environment.
5. Configure Supabase Storage bucket for food listing photos and enable Realtime on `listings` and `orders`.

## 3-Minute Entrepreneurship Demo Script

1. **0:00 – 0:40 (Problem & Live Feed):** Open `http://localhost:5173`. Show the Ballygunge live feed, countdown timers, Veg/Allergen filters, original vs discounted INR pricing, and community meals-saved banner.
2. **0:40 – 1:15 (Customer Reservation):** Sign in as `customer@freshsave.demo`, click a Surprise Bag, adjust quantity, walk through the clearly labelled **Demo payment** modal, and show the unique 6-character pickup code generated immediately.
3. **1:15 – 1:55 (Shop Listing & Verification):** Open Shop dashboard as `shop@freshsave.demo`. Point out the FSSAI badge, 15% commission vs 85% net payout, then go to **Verify Code**, enter the customer's code, redeem it once, and try redeeming it a second time to prove one-time enforcement.
4. **1:55 – 2:35 (Admin Oversight):** Sign in as `admin@freshsave.demo`. Show updated GMV, FreshSave 15% commission earned, meals saved, and the FSSAI Shop Approval queue (approve/reject).
5. **2:35 – 3:00 (Trust & Engineering Proof):** Mention atomic DB transactions (zero overselling), automatic no-show handling, Supabase RLS migrations, and run `npm test` to show all rule tests passing.
