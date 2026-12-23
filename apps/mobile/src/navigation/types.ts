import type { NavigatorScreenParams } from '@react-navigation/native';

export type TabParamList = {
  Home: undefined;
  Claims: undefined;
  Approvals: undefined;
  Ledger: undefined;
  Shifts: undefined;
  More: undefined;
};

export type RootStackParamList = {
  Tabs: NavigatorScreenParams<TabParamList> | undefined;
  ClaimDetail: { claimId: string };
  ClaimForm: { projectId?: string } | undefined;
  NewJournal: undefined;
  NewAccount: undefined;
  NewProject: undefined;
  NewShift: undefined;
  CreateEntity: { onboarding?: boolean } | undefined;
  Accounts: undefined;
  Reports: undefined;
  Projects: undefined;
  Workforce: undefined;
  Audit: undefined;
  Settings: undefined;
};
