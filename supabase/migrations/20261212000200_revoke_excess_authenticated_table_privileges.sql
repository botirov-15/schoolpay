-- Remove table-level privileges that are not needed by the browser application.
-- CRUD permissions remain governed by the existing RLS policies.
REVOKE TRUNCATE, REFERENCES, TRIGGER ON ALL TABLES IN SCHEMA public FROM authenticated;
