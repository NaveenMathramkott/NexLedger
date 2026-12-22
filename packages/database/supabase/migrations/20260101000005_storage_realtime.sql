-- ============================================================================
-- NexLedger — 0005: Supabase Storage Bucket, Receipt Security & Realtime
-- ============================================================================

-- Create Private Bucket for Receipts & Field Documents
INSERT INTO storage.buckets (id, name, public)
VALUES ('receipts', 'receipts', FALSE)
ON CONFLICT (id) DO NOTHING;

-- Allow Entity Members to upload receipts into their entity folder
-- Path convention: {entity_id}/{user_id}/{filename}
DROP POLICY IF EXISTS "Members can upload receipts to their entity folder" ON storage.objects;
CREATE POLICY "Members can upload receipts to their entity folder"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
    bucket_id = 'receipts' AND
    (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$' AND
    public.is_entity_member((storage.foldername(name))[1]::UUID) AND
    (storage.foldername(name))[2] = auth.uid()::TEXT
);

-- Allow uploader OR Managers/Finance Admins to view/generate signed URLs for receipts
DROP POLICY IF EXISTS "Staff view own receipts; Managers/Admins view entity receipts" ON storage.objects;
CREATE POLICY "Staff view own receipts; Managers/Admins view entity receipts"
ON storage.objects FOR SELECT
TO authenticated
USING (
    bucket_id = 'receipts' AND
    (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$' AND (
        (storage.foldername(name))[2] = auth.uid()::TEXT OR
        public.has_entity_role(
            (storage.foldername(name))[1]::UUID,
            ARRAY['owner', 'finance_admin', 'project_manager']::public.entity_role[]
        )
    )
);

-- Enable Realtime on operational tables (idempotent)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'expense_claims'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.expense_claims;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'workforce_shifts'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.workforce_shifts;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'journal_entries'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.journal_entries;
    END IF;
END $$;

-- ---------------------------------------------------------------------------
-- Explicit API grants (Supabase normally does this for you via default
-- privileges; stating it here makes the security model obvious).
--   * anon gets NOTHING on our tables — every request must be signed in.
--   * authenticated can use the tables, but every row is still filtered by RLS.
--   * RPC functions only ever run as the caller (SECURITY DEFINER functions do
--     their own role checks inside).
-- ---------------------------------------------------------------------------
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        EXECUTE 'GRANT USAGE ON SCHEMA public TO authenticated';
        EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated';
        EXECUTE 'GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated';
    END IF;
END $$;
