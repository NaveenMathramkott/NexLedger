import { Feather } from '@expo/vector-icons';
import { createBottomTabNavigator, type BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { DarkTheme, NavigationContainer, type Theme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import React, { useMemo } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { can } from '@nexledger/shared';
import { BrandMark } from './src/components/TopBar';
import { AppProvider, useApp } from './src/context/AppContext';
import { ToastProvider } from './src/context/ToastContext';
import { useRealtimeSync } from './src/lib/realtime';
import type { RootStackParamList, TabParamList } from './src/navigation/types';
import { AccountsScreen } from './src/screens/AccountsScreen';
import { ApprovalsScreen } from './src/screens/ApprovalsScreen';
import { AuditScreen } from './src/screens/AuditScreen';
import { ClaimDetailScreen } from './src/screens/ClaimDetailScreen';
import { ClaimFormScreen } from './src/screens/ClaimFormScreen';
import { ClaimsScreen } from './src/screens/ClaimsScreen';
import { CreateEntityScreen } from './src/screens/CreateEntityScreen';
import { DashboardScreen } from './src/screens/DashboardScreen';
import { LedgerScreen } from './src/screens/LedgerScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { MoreScreen } from './src/screens/MoreScreen';
import { NewAccountScreen } from './src/screens/NewAccountScreen';
import { NewJournalScreen } from './src/screens/NewJournalScreen';
import { NewProjectScreen } from './src/screens/NewProjectScreen';
import { NewShiftScreen } from './src/screens/NewShiftScreen';
import { ProjectsScreen } from './src/screens/ProjectsScreen';
import { ReportsScreen } from './src/screens/ReportsScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { WorkforceScreen } from './src/screens/WorkforceScreen';
import { colors, radius, spacing } from './src/theme';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 20_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<TabParamList>();

const navTheme: Theme = {
  ...DarkTheme,
  dark: false,
  colors: {
    ...DarkTheme.colors,
    primary: colors.primary,
    background: colors.bg,
    card: colors.surface,
    text: colors.ink,
    border: colors.border,
    notification: colors.primary,
  },
};

const TAB_META: Record<keyof TabParamList, { label: string; icon: keyof typeof Feather.glyphMap }> = {
  Home: { label: 'Home', icon: 'home' },
  Claims: { label: 'Claims', icon: 'file-text' },
  Approvals: { label: 'Approvals', icon: 'inbox' },
  Ledger: { label: 'Ledger', icon: 'book-open' },
  Shifts: { label: 'Shifts', icon: 'calendar' },
  More: { label: 'More', icon: 'grid' },
};

function PolishedTabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.tabBar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      {state.routes.map((route, index) => {
        const focused = state.index === index;
        const meta = TAB_META[route.name as keyof TabParamList] ?? { label: route.name, icon: 'circle' as const };
        const onPress = () => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!focused && !event.defaultPrevented) {
            navigation.navigate(route.name, route.params);
          }
        };
        return (
          <Pressable
            key={route.key}
            onPress={onPress}
            accessibilityRole="button"
            accessibilityState={focused ? { selected: true } : {}}
            accessibilityLabel={meta.label}
            style={({ pressed }) => [styles.tabItem, pressed && { opacity: 0.7 }]}
            hitSlop={4}
          >
            <View style={[styles.tabIconWrap, focused && styles.tabIconActive]}>
              <Feather name={meta.icon} size={18} color={focused ? colors.primary : colors.muted} />
            </View>
            <Text style={[styles.tabLabel, focused && { color: colors.primary, fontWeight: '700' }]} numberOfLines={1}>
              {meta.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function MainTabs() {
  const { activeRole } = useApp();
  const showApprovals = can(activeRole, 'review_claims');
  const showLedger = can(activeRole, 'view_ledger');
  return (
    <Tab.Navigator
      tabBar={(props) => <PolishedTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        lazy: true,
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tab.Screen name="Home" component={DashboardScreen} />
      <Tab.Screen name="Claims" component={ClaimsScreen} />
      {showApprovals ? <Tab.Screen name="Approvals" component={ApprovalsScreen} /> : null}
      {showLedger ? <Tab.Screen name="Ledger" component={LedgerScreen} /> : null}
      {!showApprovals && !showLedger ? <Tab.Screen name="Shifts" component={WorkforceScreen} /> : null}
      <Tab.Screen name="More" component={MoreScreen} />
    </Tab.Navigator>
  );
}

function LoadingScreen({ label }: { label: string }) {
  return (
    <View style={styles.loading}>
      <BrandMark size={52} />
      <Text style={{ marginTop: spacing.lg, fontSize: 20, fontWeight: '700', color: colors.ink, letterSpacing: -0.3 }}>
        NexLedger
      </Text>
      <Text style={{ marginTop: 4, fontSize: 11, fontWeight: '700', letterSpacing: 1.2, color: colors.muted }}>
        FINANCE & WORKFORCE
      </Text>
      <ActivityIndicator color={colors.primary} style={{ marginTop: spacing.xl }} />
      <Text style={{ marginTop: 10, fontSize: 12.5, color: colors.muted }}>{label}</Text>
    </View>
  );
}

function RootNavigator() {
  const { loading, auth, memberships } = useApp();
  useRealtimeSync();

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <LoadingScreen label="Restoring your workspace…" />
      </View>
    );
  }

  if (!auth) {
    return (
      <>
        <StatusBar style="dark" />
        <LoginScreen />
      </>
    );
  }

  // Signed in but no entity memberships yet → guided onboarding to create the first entity.
  if (memberships.length === 0) {
    return (
      <Stack.Navigator key="onboarding" screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="CreateEntity" component={CreateEntityScreen} initialParams={{ onboarding: true }} />
      </Stack.Navigator>
    );
  }

  return (
    <>
      <StatusBar style="dark" />
      <Stack.Navigator
        key={`app-${auth.profile.id}`}
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
          animation: Platform.OS === 'android' ? 'fade_from_bottom' : 'default',
        }}
      >
        <Stack.Screen name="Tabs" component={MainTabs} />
        <Stack.Screen name="ClaimDetail" component={ClaimDetailScreen} />
        <Stack.Screen name="ClaimForm" component={ClaimFormScreen} options={{ presentation: 'modal' }} />
        <Stack.Screen name="NewJournal" component={NewJournalScreen} />
        <Stack.Screen name="NewAccount" component={NewAccountScreen} />
        <Stack.Screen name="NewProject" component={NewProjectScreen} />
        <Stack.Screen name="NewShift" component={NewShiftScreen} />
        <Stack.Screen name="CreateEntity" component={CreateEntityScreen} />
        <Stack.Screen name="Accounts" component={AccountsScreen} />
        <Stack.Screen name="Reports" component={ReportsScreen} />
        <Stack.Screen name="Projects" component={ProjectsScreen} />
        <Stack.Screen name="Workforce" component={WorkforceScreen} />
        <Stack.Screen name="Audit" component={AuditScreen} />
        <Stack.Screen name="Settings" component={SettingsScreen} />
      </Stack.Navigator>
    </>
  );
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts(Feather.font);
  const ready = fontsLoaded || Boolean(fontError);

  const container = useMemo(
    () => (
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <AppProvider>
            <ToastProvider>
              <NavigationContainer theme={navTheme}>
                <RootNavigator />
              </NavigationContainer>
            </ToastProvider>
          </AppProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    ),
    [],
  );

  if (!ready) {
    return <LoadingScreen label="Preparing NexLedger…" />;
  }
  return container;
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg,
  },
  tabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 8,
    paddingHorizontal: 8,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 2,
  },
  tabIconWrap: {
    width: 46,
    height: 30,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabIconActive: {
    backgroundColor: colors.primarySoft,
  },
  tabLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    color: colors.muted,
    letterSpacing: 0.1,
  },
});
