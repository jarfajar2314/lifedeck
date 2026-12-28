-- Adds composite indexes to speed up transaction listing and account-scoped queries.
-- Date: 2026-12-28 | Project: lifedeck | Target: Supabase PostgreSQL
-- Source: P2 performance audit of GET /api/transactions

CREATE INDEX IF NOT EXISTS idx_transactions_space_logged_at
  ON public.transactions (space_id, logged_at DESC);

CREATE INDEX IF NOT EXISTS idx_transactions_space_account_logged_at
  ON public.transactions (space_id, account_id, logged_at DESC);
