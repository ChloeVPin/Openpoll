<div align="center">
  <img src="public/logo.svg" alt="Open Poll logo" width="144" />

  <h1>Open Poll</h1>

  <p>Free, open-source polling. No accounts, no ads, no tracking.</p>

  <p>
    <a href="https://openpollapp.vercel.app"> <img src="https://img.shields.io/badge/website-openpollapp.vercel.app-1A83DB" alt="Website" /> </a>
    <a href="https://nextjs.org"> <img src="https://img.shields.io/badge/Next.js-16-09090B" alt="Next.js 16" /> </a>
    <a href="https://supabase.com"> <img src="https://img.shields.io/badge/Supabase-Postgres%20%7C%20Realtime-3FCF8E" alt="Supabase" /> </a>
    <a href="https://tailwindcss.com"> <img src="https://img.shields.io/badge/Tailwind-v4-06B6D4" alt="Tailwind CSS" /> </a>
    <a href="LICENSE"> <img src="https://img.shields.io/badge/license-MIT-1A83DB" alt="License" /> </a>
  </p>
</div>

## Overview

Open Poll is a zero-friction, open-source polling platform built with a minimalist editorial aesthetic. Create a poll, share the link, and view live results instantly with zero sign-up friction.

Every poll is temporary by design. When an expiration threshold (up to 14 days) is reached, the poll and associated vote records are physically purged from the database via scheduled background tasks, leaving no residual tracking data behind.

### Key Features
- **Zero Account Friction**: Instant poll creation and voting without user registration or personal data collection.
- **Admin Management Panel**: Secure one-time admin link and optional password authentication for poll management.
- **Automated Physical Purge**: Scheduled auto-deletion via Postgres `pg_cron` extension upon expiration.
- **Realtime Vote Sync**: Instant live vote updates broadcast across clients using Supabase Realtime.
- **Privacy-Preserving Anti-Fraud**: Device fingerprinting prevents duplicate voting without tracking user identities.
- **Open Source Security**: MIT licensed codebase with strict Row Level Security (RLS) enforcement.

<br />

<p align="center">
  <img src="assets/readme/architecture.svg" width="100%" alt="Open Poll architecture lifecycle flow: Creation to Anonymous Voting to Realtime Sync to Auto Deletion" />
</p>

---

## Technical Stack Architecture

- **Web Framework**: [Next.js 16](https://nextjs.org) (App Router, Server Actions, Turbopack)
- **Database & Realtime**: [Supabase](https://supabase.com) (Postgres, Realtime Pub/Sub, Row Level Security)
- **Styling Infrastructure**: [Tailwind CSS v4](https://tailwindcss.com) and [shadcn/ui](https://ui.shadcn.com)
- **Animation & Visuals**: [Motion](https://motion.dev) and [Recharts](https://recharts.org)
- **Typography**: [Geist](https://vercel.com/font) and [Instrument Serif](https://fonts.google.com/specimen/Instrument+Serif)

---

## Security & Access Control Model

Open Poll implements a dual-client security model enforcing separation of privileges between public browser environments and server execution contexts:

| Access Layer | Credential Scope | Permissions & Execution Model |
|---|---|---|
| **Browser Client** | Publishable Key | Read-only queries against safe, non-sensitive columns. |
| **Server Client** | Secret Key | Full write permissions via Server Actions. |

### Data Protection Policies
- `admin_token` and `admin_password` columns are excluded from public select grants.
- `fingerprint` hash column is restricted to server-side anti-fraud checks.
- Direct `INSERT`, `UPDATE`, and `DELETE` operations are revoked from anonymous database roles.
- Row Level Security (RLS) policies are enforced across all database tables.

---

## Local Setup & Deployment

### 1. Clone & Install Dependencies

```bash
git clone https://github.com/ChloeVPin/openpoll.git
cd openpoll
npm install
```

### 2. Database Schema Initialization

Execute the following SQL in your Supabase SQL Editor:

```sql
-- Create Polls Table
CREATE TABLE public.polls (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  question text NOT NULL CHECK (char_length(question) >= 3 AND char_length(question) <= 255),
  options jsonb NOT NULL,
  is_public boolean NOT NULL DEFAULT true,
  allow_multiple boolean NOT NULL DEFAULT false,
  admin_token text NOT NULL,
  admin_password text,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Create Votes Table
CREATE TABLE public.votes (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  poll_id uuid NOT NULL REFERENCES public.polls(id) ON DELETE CASCADE,
  option_id text NOT NULL,
  fingerprint text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Optimization Indexes
CREATE UNIQUE INDEX votes_poll_fingerprint_idx ON public.votes (poll_id, fingerprint) WHERE TRUE;
CREATE INDEX votes_poll_id_idx ON public.votes (poll_id);
CREATE INDEX polls_expires_at_idx ON public.polls (expires_at);
```

### 3. Row Level Security & Column Grants

```sql
-- Enable RLS
ALTER TABLE public.polls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.votes ENABLE ROW LEVEL SECURITY;

-- Public Read Policies
CREATE POLICY "polls_public_read" ON public.polls FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "votes_public_read" ON public.votes FOR SELECT TO anon, authenticated USING (true);

-- Restrict Sensitive Columns
REVOKE ALL ON public.polls FROM anon, authenticated;
GRANT SELECT (id, slug, question, options, is_public, allow_multiple, expires_at, created_at) ON public.polls TO anon, authenticated;

REVOKE ALL ON public.votes FROM anon, authenticated;
GRANT SELECT (id, poll_id, option_id, created_at) ON public.votes TO anon, authenticated;
```

### 4. Automated Expiration Purge

```sql
-- Enable pg_cron Extension
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
GRANT USAGE ON SCHEMA cron TO postgres;

-- Schedule Daily Purge Task
SELECT cron.schedule(
  'delete-expired-polls',
  '0 0 * * *',
  $$ DELETE FROM public.polls WHERE expires_at < now(); $$
);
```

### 5. Supabase Realtime Publication

```sql
ALTER PUBLICATION supabase_realtime ADD TABLE public.votes;
```

### 6. Environment Configuration

Create `.env.local` in your root project directory:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxxxxxx
SUPABASE_SECRET_KEY=your_secret_key
```

### 7. Run Local Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the application.

---

## Deployment & Hosting

### Vercel Integration

1. Import the repository on [Vercel](https://vercel.com).
2. Configure your Supabase environment variables in the project settings.
3. Deploy to production.

---

## Repository Project Structure

| Directory / File | Description |
|---|---|
| `app/page.tsx` | Landing page and featured polls. |
| `app/create/page.tsx` | 3-step poll creation wizard interface. |
| `app/actions.ts` | Server Actions handling poll creation and administration. |
| `app/api/vote/route.ts` | Voting API endpoint with rate limiting and fingerprint verification. |
| `app/p/[slug]/page.tsx` | Poll voting page view. |
| `app/p/[slug]/results/page.tsx` | Realtime vote results display and Recharts visualization. |
| `app/p/[slug]/admin/` | Admin management panel. |
| `lib/supabase/client.ts` | Browser Supabase client (publishable key). |
| `lib/supabase/server.ts` | Server Supabase client (secret key). |

---

## License & Contributing

- **License**: Released under the [MIT License](LICENSE).
- **Official Deployment**: [openpollapp.vercel.app](https://openpollapp.vercel.app)
