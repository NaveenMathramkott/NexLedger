'use client';

import { useApp } from '@/lib/app-context';
import { ManagerDashboard } from '@/components/dashboard/manager-dashboard';
import { StaffDashboard } from '@/components/dashboard/staff-dashboard';
import { PageSkeleton } from '@/components/ui/skeleton';

export default function DashboardPage() {
  const { activeRole } = useApp();

  if (!activeRole) return <PageSkeleton />;
  if (activeRole === 'field_staff') return <StaffDashboard />;
  return <ManagerDashboard />;
}
