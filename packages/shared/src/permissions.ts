import type { EntityRole } from './types';

export type Permission =
  | 'view_ledger'
  | 'manage_ledger'
  | 'view_reports'
  | 'review_claims'
  | 'submit_claims'
  | 'mark_claims_paid'
  | 'manage_projects'
  | 'manage_shifts'
  | 'manage_accounts'
  | 'manage_members'
  | 'view_audit'
  | 'manage_entity';

const MATRIX: Record<Permission, EntityRole[]> = {
  view_ledger: ['owner', 'finance_admin', 'project_manager'],
  manage_ledger: ['owner', 'finance_admin'],
  view_reports: ['owner', 'finance_admin', 'project_manager'],
  review_claims: ['owner', 'finance_admin', 'project_manager'],
  submit_claims: ['owner', 'finance_admin', 'project_manager', 'field_staff'],
  mark_claims_paid: ['owner', 'finance_admin'],
  manage_projects: ['owner', 'finance_admin', 'project_manager'],
  manage_shifts: ['owner', 'finance_admin', 'project_manager'],
  manage_accounts: ['owner', 'finance_admin'],
  manage_members: ['owner', 'finance_admin'],
  view_audit: ['owner', 'finance_admin'],
  manage_entity: ['owner', 'finance_admin'],
};

export function can(role: EntityRole | null | undefined, permission: Permission): boolean {
  if (!role) return false;
  return MATRIX[permission].includes(role);
}

export const ROLE_LABELS: Record<EntityRole, string> = {
  owner: 'Owner',
  finance_admin: 'Finance Admin',
  project_manager: 'Project Manager',
  field_staff: 'Field Staff',
};

export const ROLE_DESCRIPTIONS: Record<EntityRole, string> = {
  owner: 'Full access including entity settings, members and audit trail.',
  finance_admin: 'Posts journals, manages accounts, approves & pays claims, files VAT.',
  project_manager: 'Approves team claims, manages projects & shifts, views reports.',
  field_staff: 'Submits expense claims and views personal shifts & claim status.',
};
