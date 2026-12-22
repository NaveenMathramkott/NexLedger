import type { BadgeProps } from './badge';
import { Badge } from './badge';
import type { ClaimStatus, EntityRole, JournalStatus, ShiftStatus } from '@nexledger/shared';
import { ROLE_LABELS } from '@nexledger/shared';

type Variant = NonNullable<BadgeProps['variant']>;

const CLAIM_MAP: Record<ClaimStatus, { label: string; variant: Variant }> = {
  draft: { label: 'Draft', variant: 'secondary' },
  submitted: { label: 'Pending approval', variant: 'warning' },
  approved: { label: 'Approved', variant: 'success' },
  rejected: { label: 'Rejected', variant: 'destructive' },
  paid: { label: 'Paid', variant: 'info' },
};

const SHIFT_MAP: Record<ShiftStatus, { label: string; variant: Variant }> = {
  scheduled: { label: 'Scheduled', variant: 'secondary' },
  checked_in: { label: 'Checked in', variant: 'warning' },
  completed: { label: 'Completed', variant: 'success' },
  cancelled: { label: 'Cancelled', variant: 'destructive' },
};

const JOURNAL_MAP: Record<JournalStatus, { label: string; variant: Variant }> = {
  draft: { label: 'Draft', variant: 'secondary' },
  posted: { label: 'Posted', variant: 'success' },
  void: { label: 'Void', variant: 'destructive' },
};

const ROLE_VARIANT: Record<EntityRole, Variant> = {
  owner: 'purple',
  finance_admin: 'default',
  project_manager: 'info',
  field_staff: 'secondary',
};

export function ClaimStatusBadge({ status }: { status: ClaimStatus }) {
  const cfg = CLAIM_MAP[status] ?? { label: status, variant: 'secondary' as Variant };
  return (
    <Badge variant={cfg.variant}>
      <span className="size-1.5 rounded-full bg-current opacity-70" />
      {cfg.label}
    </Badge>
  );
}

export function ShiftStatusBadge({ status }: { status: ShiftStatus }) {
  const cfg = SHIFT_MAP[status] ?? { label: status, variant: 'secondary' as Variant };
  return (
    <Badge variant={cfg.variant}>
      <span className="size-1.5 rounded-full bg-current opacity-70" />
      {cfg.label}
    </Badge>
  );
}

export function JournalStatusBadge({ status }: { status: JournalStatus }) {
  const cfg = JOURNAL_MAP[status] ?? { label: status, variant: 'secondary' as Variant };
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

export function RoleBadge({ role }: { role: EntityRole }) {
  return <Badge variant={ROLE_VARIANT[role]}>{ROLE_LABELS[role]}</Badge>;
}
