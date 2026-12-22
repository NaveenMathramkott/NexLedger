-- ============================================================================
-- NexLedger — 0002: Multi-Tenant Row-Level Security (RLS) Policies
-- ============================================================================

-- Helper Function 1: Check if current user belongs to entity
CREATE OR REPLACE FUNCTION public.is_entity_member(p_entity_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE SECURITY DEFINER SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.entity_members
        WHERE entity_id = p_entity_id
          AND user_id = auth.uid()
          AND is_active = TRUE
    );
$$;

-- Helper Function 2: Check if current user has specific roles in entity
CREATE OR REPLACE FUNCTION public.has_entity_role(p_entity_id UUID, p_roles public.entity_role[])
RETURNS BOOLEAN
LANGUAGE sql
STABLE SECURITY DEFINER SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.entity_members
        WHERE entity_id = p_entity_id
          AND user_id = auth.uid()
          AND is_active = TRUE
          AND role = ANY(p_roles)
    );
$$;

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.entities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.entity_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chart_of_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.journal_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.journal_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workforce_shifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- Profiles Policies
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Users can view all profiles in shared entities or own profile" ON public.profiles;
CREATE POLICY "Users can view all profiles in shared entities or own profile"
    ON public.profiles FOR SELECT
    USING (auth.uid() = id OR EXISTS (
        SELECT 1 FROM public.entity_members em1
        JOIN public.entity_members em2 ON em1.entity_id = em2.entity_id
        WHERE em1.user_id = auth.uid() AND em2.user_id = profiles.id
    ));

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
    ON public.profiles FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- ---------------------------------------------------------------------------
-- Entities Policies
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Members can view their entities" ON public.entities;
CREATE POLICY "Members can view their entities"
    ON public.entities FOR SELECT
    USING (public.is_entity_member(id) OR created_by = auth.uid());

DROP POLICY IF EXISTS "Authenticated users can create entities" ON public.entities;
CREATE POLICY "Authenticated users can create entities"
    ON public.entities FOR INSERT
    WITH CHECK (auth.uid() = created_by);

-- ---------------------------------------------------------------------------
-- Entity Members Policies
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Members can view team members" ON public.entity_members;
CREATE POLICY "Members can view team members"
    ON public.entity_members FOR SELECT
    USING (public.is_entity_member(entity_id));

DROP POLICY IF EXISTS "Owners and Finance Admins can manage members" ON public.entity_members;
CREATE POLICY "Owners and Finance Admins can manage members"
    ON public.entity_members FOR ALL
    USING (public.has_entity_role(entity_id, ARRAY['owner', 'finance_admin']::public.entity_role[]))
    WITH CHECK (public.has_entity_role(entity_id, ARRAY['owner', 'finance_admin']::public.entity_role[]));

-- ---------------------------------------------------------------------------
-- Chart of Accounts Policies
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Entity members can view COA" ON public.chart_of_accounts;
CREATE POLICY "Entity members can view COA"
    ON public.chart_of_accounts FOR SELECT
    USING (public.is_entity_member(entity_id));

DROP POLICY IF EXISTS "Finance Admins can manage COA" ON public.chart_of_accounts;
CREATE POLICY "Finance Admins can manage COA"
    ON public.chart_of_accounts FOR ALL
    USING (public.has_entity_role(entity_id, ARRAY['owner', 'finance_admin']::public.entity_role[]))
    WITH CHECK (public.has_entity_role(entity_id, ARRAY['owner', 'finance_admin']::public.entity_role[]));

-- ---------------------------------------------------------------------------
-- Journal Entries & Lines Policies
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Management and Finance can view journal entries" ON public.journal_entries;
CREATE POLICY "Management and Finance can view journal entries"
    ON public.journal_entries FOR SELECT
    USING (public.has_entity_role(entity_id, ARRAY['owner', 'finance_admin', 'project_manager']::public.entity_role[]));

DROP POLICY IF EXISTS "Finance Admins can manage journal entries" ON public.journal_entries;
CREATE POLICY "Finance Admins can manage journal entries"
    ON public.journal_entries FOR ALL
    USING (public.has_entity_role(entity_id, ARRAY['owner', 'finance_admin']::public.entity_role[]));

DROP POLICY IF EXISTS "Management and Finance can view journal lines" ON public.journal_lines;
CREATE POLICY "Management and Finance can view journal lines"
    ON public.journal_lines FOR SELECT
    USING (public.has_entity_role(entity_id, ARRAY['owner', 'finance_admin', 'project_manager']::public.entity_role[]));

-- ---------------------------------------------------------------------------
-- Projects Policies
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Entity members can view projects" ON public.projects;
CREATE POLICY "Entity members can view projects"
    ON public.projects FOR SELECT
    USING (public.is_entity_member(entity_id));

DROP POLICY IF EXISTS "Managers and Admins can manage projects" ON public.projects;
CREATE POLICY "Managers and Admins can manage projects"
    ON public.projects FOR ALL
    USING (public.has_entity_role(entity_id, ARRAY['owner', 'finance_admin', 'project_manager']::public.entity_role[]));

-- ---------------------------------------------------------------------------
-- Workforce Shifts Policies
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Staff view own shifts; Managers/Admins view all" ON public.workforce_shifts;
CREATE POLICY "Staff view own shifts; Managers/Admins view all"
    ON public.workforce_shifts FOR SELECT
    USING (
        staff_id = auth.uid() OR
        public.has_entity_role(entity_id, ARRAY['owner', 'finance_admin', 'project_manager']::public.entity_role[])
    );

DROP POLICY IF EXISTS "Staff can update own shift clock-in/out" ON public.workforce_shifts;
CREATE POLICY "Staff can update own shift clock-in/out"
    ON public.workforce_shifts FOR UPDATE
    USING (staff_id = auth.uid())
    WITH CHECK (staff_id = auth.uid());

DROP POLICY IF EXISTS "Managers and Admins can manage all shifts" ON public.workforce_shifts;
CREATE POLICY "Managers and Admins can manage all shifts"
    ON public.workforce_shifts FOR ALL
    USING (public.has_entity_role(entity_id, ARRAY['owner', 'finance_admin', 'project_manager']::public.entity_role[]));

-- ---------------------------------------------------------------------------
-- Expense Claims Policies
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Staff view own claims; Managers/Admins view all" ON public.expense_claims;
CREATE POLICY "Staff view own claims; Managers/Admins view all"
    ON public.expense_claims FOR SELECT
    USING (
        submitted_by = auth.uid() OR
        public.has_entity_role(entity_id, ARRAY['owner', 'finance_admin', 'project_manager']::public.entity_role[])
    );

DROP POLICY IF EXISTS "Members can submit expense claims" ON public.expense_claims;
CREATE POLICY "Members can submit expense claims"
    ON public.expense_claims FOR INSERT
    WITH CHECK (
        public.is_entity_member(entity_id)
        AND submitted_by = auth.uid()
        AND status IN ('draft', 'submitted')  -- nobody can self-approve by inserting status = 'approved'
    );

DROP POLICY IF EXISTS "Managers and Finance Admins can review/approve claims" ON public.expense_claims;
CREATE POLICY "Managers and Finance Admins can review/approve claims"
    ON public.expense_claims FOR UPDATE
    USING (public.has_entity_role(entity_id, ARRAY['owner', 'finance_admin', 'project_manager']::public.entity_role[]));

-- ---------------------------------------------------------------------------
-- Audit Logs Policies (Read-only for Owners & Finance Admins)
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Owners and Finance Admins can view audit logs" ON public.audit_logs;
CREATE POLICY "Owners and Finance Admins can view audit logs"
    ON public.audit_logs FOR SELECT
    USING (public.has_entity_role(entity_id, ARRAY['owner', 'finance_admin']::public.entity_role[]));
