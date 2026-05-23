# AeroQuest Flight Management Web App (PWA)

A responsive, production-grade flight booking and management PWA built using **Next.js 14 (App Router)**, **Supabase**, **Zustand**, and **Tailwind CSS**.

![AeroQuest Logo](public/icon-192.png)

---

## 🚀 Key Features

1. **Flight Search & Booking Flow (Task 01)**
   - Search by origin, destination, date, and passenger count.
   - Filter and display matching schedules with prices, duration, and aircraft types.
   - Collect passenger name, nationality, date of birth, and passport number.
   - Boarding-pass styled confirmation page showing the PNR code, flight details, and seat assignment.
   - Secure server-side data fetches in Server Components, keeping API keys protected.

2. **Interactive Cabin Seat Map (Task 02)**
   - Responsive, touch-friendly 7-column layout (First, Business, Economy zones with aisle separation).
   - Real-time seat updates synced via **Supabase Realtime** subscriptions.
   - Interactive mouse hover tooltips for extra seat class fees and status indicators.
   - Optimistic state updates: Marks seats selected instantly before DB writes.

3. **Flight Rescheduling & Cancellations (Task 03)**
   - Interactive user bookings dashboard showing PNR codes and status badges.
   - **Atomic Reschedule Flow**: Search alternative schedules on the same route, choose a new seat, calculate fare differences, and execute atomic swaps.
   - **Atomic Cancellation**: Instantly frees seats and updates booking status.
   - **T-2 Hours Departure Constraint**: Database-level triggers block cancellations attempted within 2 hours of departure.
   - Double-verification confirmation modals before initiating any destructive actions.

4. **Zustand Store with Persistence (Task 04)**
   - `useFlightStore`: Tracks active search query, selected flight, seat, booking step, and passenger form data. Persists in `localStorage` for session recovery.
   - **Sensitive Data Security**: Custom `partialize` configuration strips passport numbers before storing state to `localStorage` to avoid storing plain-text PII.
   - `useUserStore`: Tracks user auth sessions and cache-syncs bookings. Persists *only* the session token.
   - Unified `resetStore` actions triggered on booking cancellation, success, or sign-out.

5. **Progressive Web App Integration (Task 05 - Bonus)**
   - Configured service worker via `@ducanh2912/next-pwa` for asset caching.
   - **Caching Strategy**: *StaleWhileRevalidate* for flight search queries; *CacheFirst* for static styles, logos, and fonts.
   - Custom **Offline Fallback Page** shown when connectivity is lost.
   - **Offline Bookings**: Bookings are readable offline using locally-cached session data.
   - **Install Banner**: Mobile prompt offering direct PWA installations or Safari instructions for iOS users.

---

## 🛠️ Tech Stack

- **Framework**: Next.js 14+ (App Router, Tailwind CSS, TypeScript)
- **Database**: Supabase (PostgreSQL + RLS + Realtime + RPCs)
- **State Management**: Zustand (+ persist & partialize)
- **PWA Tooling**: `@ducanh2912/next-pwa`
- **Iconography**: Lucide React

---

## 📂 Database Schema (Supabase)

All migration scripts are located in `/supabase/migrations`.

### Tables
- `flights` — `id` (UUID), `flight_no` (TEXT), `origin` (TEXT), `destination` (TEXT), `departs_at` (TIMESTAMPTZ), `arrives_at` (TIMESTAMPTZ), `aircraft_type` (TEXT), `status` (TEXT), `base_price` (NUMERIC).
- `seats` — `id` (UUID), `flight_id` (UUID), `seat_number` (TEXT), `class` (TEXT), `is_available` (BOOLEAN), `extra_fee` (NUMERIC).
- `bookings` — `id` (UUID), `user_id` (UUID), `flight_id` (UUID), `seat_id` (UUID), `status` (TEXT), `booked_at` (TIMESTAMPTZ), `total_price` (NUMERIC), `pnr_code` (TEXT).
- `passengers` — `id` (UUID), `booking_id` (UUID), `full_name` (TEXT), `passport_no` (TEXT), `nationality` (TEXT), `dob` (DATE).
- `reschedules` — `id` (UUID), `booking_id` (UUID), `old_flight_id` (UUID), `new_flight_id` (UUID), `requested_at` (TIMESTAMPTZ), `fee_charged` (NUMERIC).

### Concurrency & Business Rules (RPC / Triggers)
- **Seat Booking Race Conditions (`reserve_seat` RPC)**: Acquires a row lock (`FOR UPDATE`) on the targeted seat, validates availability, flips availability to false, inserts bookings, and adds passenger details inside a single database transaction.
- **T-2 Hours Rule (`enforce_cancellation_time` Trigger)**: Triggers BEFORE UPDATE on the `bookings` table. If the status flips to `cancelled` and `departs_at - now() < INTERVAL '2 hours'`, the database aborts the transaction with an exception.
- **Rescheduling (`reschedule_booking` RPC)**: Atomically frees the old seat, locks the new seat, logs the change, and charges a fare delta if the new flight is more expensive.
- **RLS Policies**: Standard Row Level Security is enabled on all tables, ensuring users can only read/manage bookings and passenger records belonging to their authenticated UID.

---

## 🏁 Local Installation & Setup

### Prerequisites
- Node.js (v18+)
- npm (or yarn / pnpm)

### Step 1: Clone and Install Dependencies
```bash
# Clone the repository
git clone <repository_link>
cd "Source Asia"

# Install packages
npm install
```

### Step 2: Environment Variables
Copy `.env.example` to `.env.local` and paste your Supabase keys:
```bash
cp .env.example .env.local
```
Inside `.env.local`:
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
```
> **Note**: AeroQuest has a built-in **Auto-Fallback Mock Client**. If these variables are missing or set to `dummy`, the app will automatically run on a mock Supabase engine storing data in `localStorage` and simulating realtime bookings. This allows full testing out-of-the-box!

### Step 3: Run Database Migrations (Supabase)
In your Supabase project dashboard:
1. Navigate to the **SQL Editor**.
2. Run the SQL files in order from the `/supabase/migrations` folder:
   - `01_schema.sql` (Creates tables)
   - `02_rpc_and_triggers.sql` (Creates triggers and RPC transactions)
   - `03_rls.sql` (Enables Row Level Security)
   - `seed.sql` (Seeds flights, seats, and aircraft configurations)

### Step 4: Run the Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) to view the portal.

---

## 👤 Test User Credentials

If you are using a live Supabase project:
- Register a new account directly from the **Sign In** modal on the top-right header.
- Or seed a test user in your Supabase Auth dashboard:
  - **Email**: `test@aeroquest.com`
  - **Password**: `password123`

If running in **Mock Client Mode** (no environment keys set):
- Entering any email/password in the modal will immediately sign you in as a simulated user!

---

## 🛠️ Verification & Test Scenarios

1. **Verify Double-Booking Prevention**: Attempt to open two browser windows, log in, and book the same seat on Flight `AA100` at the same time. The database row-locks will reject the slower request with an "already occupied" message.
2. **Verify Cancellation T-2h Rules**: Try to cancel a booking for a flight departing tomorrow (succeeds) and then try to cancel a flight departing in 30 minutes (fails with an error alert showing database trigger rejection).
3. **Verify Offline PWA Capabilities**:
   - Install the app via the installation banner.
   - Open Developer Tools -> Application -> Service Workers -> Tick **Offline**.
   - Navigate to `/bookings` (loads cached booking list).
   - Go back to search flights (shows custom "Connection Lost" offline page).
