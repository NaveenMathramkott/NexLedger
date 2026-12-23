import { Feather } from '@expo/vector-icons';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { can, projectSchema } from '@nexledger/shared';
import { AppBar, Button, Card, Field, Input, NoAccess, Screen, SectionTitle, text } from '../components/ui';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { captureLocation } from '../lib/location';
import { useInvalidateAll } from '../lib/queries';
import { colors, radius, spacing } from '../theme';

type Errors = Partial<Record<'name' | 'client_name' | 'location_name' | 'latitude' | 'longitude' | 'budget_amount', string>>;

export function NewProjectScreen() {
  const navigation = useNavigation<NavigationProp<any>>();
  const { activeRole, activeEntityId, activeEntity } = useApp();
  const toast = useToast();
  const invalidate = useInvalidateAll();

  const [name, setName] = useState('');
  const [clientName, setClientName] = useState('');
  const [locationName, setLocationName] = useState('');
  const [budget, setBudget] = useState('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [locating, setLocating] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);

  if (!can(activeRole, 'manage_projects')) {
    return (
      <Screen>
        <AppBar title="New project" onBack={() => navigation.goBack()} />
        <NoAccess role={activeRole} resource="project creation" />
      </Screen>
    );
  }

  const useMyLocation = async () => {
    if (locating) return;
    setLocating(true);
    try {
      const point = await captureLocation();
      if (point) {
        setLatitude(point.latitude);
        setLongitude(point.longitude);
        setErrors((e) => ({ ...e, latitude: undefined, longitude: undefined }));
        toast.success('Location captured', `${point.latitude.toFixed(5)}, ${point.longitude.toFixed(5)}`);
      } else {
        toast.info('Location unavailable', 'Enable location permission to pin the activation site.');
      }
    } finally {
      setLocating(false);
    }
  };

  const submit = async () => {
    setErrors({});
    const budgetNum = Number(budget);
    const parsed = projectSchema.safeParse({
      name,
      client_name: clientName,
      location_name: locationName,
      budget_amount: budget.trim() === '' ? 0 : Number.isFinite(budgetNum) ? budgetNum : NaN,
      latitude: latitude ?? undefined,
      longitude: longitude ?? undefined,
    });
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? '') as keyof Errors;
        if (key && !next[key]) next[key] = issue.message;
      }
      setErrors(next);
      return;
    }
    if (!activeEntityId) return;
    setSubmitting(true);
    try {
      await api.createProject(activeEntityId, {
        name: parsed.data.name,
        client_name: parsed.data.client_name,
        location_name: parsed.data.location_name,
        latitude: parsed.data.latitude ?? null,
        longitude: parsed.data.longitude ?? null,
        budget_amount: parsed.data.budget_amount,
        is_active: true,
      });
      toast.success('Project created', `${parsed.data.name} is ready for shifts and claims.`);
      invalidate();
      navigation.goBack();
    } catch (err) {
      toast.error('Unable to create project', err instanceof Error ? err.message : undefined);
    } finally {
      setSubmitting(false);
    }
  };

  const currency = activeEntity?.base_currency ?? 'AED';

  return (
    <Screen>
      <AppBar title="New project" subtitle="Projects & campaigns" onBack={() => navigation.goBack()} />

      <View style={styles.tip}>
        <Feather name="briefcase" size={14} color={colors.primary} />
        <Text style={{ flex: 1, fontSize: 12, lineHeight: 18, color: colors.primaryDark }}>
          Projects group field shifts and expense claims. Budget spend rolls up automatically from approved and paid
          claims.
        </Text>
      </View>

      <Card style={{ gap: spacing.md, marginBottom: spacing.md }}>
        <SectionTitle title="Campaign details" icon="briefcase" />
        <Field label="Project name" required error={errors.name}>
          <Input
            placeholder="e.g. Emaar Activation — Q1"
            value={name}
            onChangeText={(v) => {
              setName(v);
              if (errors.name) setErrors((e) => ({ ...e, name: undefined }));
            }}
            invalid={Boolean(errors.name)}
          />
        </Field>
        <Field label="Client name" required error={errors.client_name}>
          <Input
            placeholder="e.g. Emaar Properties"
            value={clientName}
            onChangeText={(v) => {
              setClientName(v);
              if (errors.client_name) setErrors((e) => ({ ...e, client_name: undefined }));
            }}
            invalid={Boolean(errors.client_name)}
          />
        </Field>
        <Field label="Location / venue" error={errors.location_name} hint="Mall, store or activation site">
          <Input
            placeholder="e.g. Dubai Mall — Main Atrium"
            value={locationName}
            onChangeText={setLocationName}
            invalid={Boolean(errors.location_name)}
          />
        </Field>
      </Card>

      <Card style={{ gap: spacing.md, marginBottom: spacing.md }}>
        <SectionTitle title="Budget" icon="target" />
        <Field
          label={`Budget (${currency})`}
          required
          error={errors.budget_amount}
          hint="Total approved spend threshold for this project"
        >
          <Input
            placeholder="0.00"
            value={budget}
            onChangeText={(v) => {
              setBudget(v);
              if (errors.budget_amount) setErrors((e) => ({ ...e, budget_amount: undefined }));
            }}
            keyboardType="decimal-pad"
            invalid={Boolean(errors.budget_amount)}
          />
        </Field>
      </Card>

      <Card style={{ gap: spacing.md }}>
        <SectionTitle title="Site geofence" subtitle="Optional GPS pin for the activation location" icon="map-pin" />
        <View style={styles.gpsBox}>
          <Feather name="map-pin" size={17} color={latitude != null ? colors.primary : colors.muted} />
          {latitude != null && longitude != null ? (
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: colors.ink }}>Location pinned</Text>
              <Text style={[text.mono, { fontSize: 10.5, marginTop: 2 }]}>
                {latitude.toFixed(5)}, {longitude.toFixed(5)}
              </Text>
            </View>
          ) : (
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, fontWeight: '600', color: colors.inkSoft }}>No site location set</Text>
              <Text style={[text.small, { fontSize: 11 }]}>Capture your current position while on site.</Text>
            </View>
          )}
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button
            title={latitude != null ? 'Recapture location' : 'Use my location'}
            icon="crosshair"
            variant="outline"
            loading={locating}
            onPress={() => void useMyLocation()}
            style={{ flex: 1 }}
          />
          {latitude != null ? (
            <Pressable
              onPress={() => {
                setLatitude(null);
                setLongitude(null);
              }}
              style={styles.clearBtn}
            >
              <Feather name="x" size={16} color={colors.danger} />
            </Pressable>
          ) : null}
        </View>
        <Text style={[text.small, { fontSize: 11 }]}>
          Location is best-effort. You can save the project without it and add site details later.
        </Text>
      </Card>

      <View style={{ gap: 10, marginTop: spacing.lg }}>
        <Button
          title="Create project"
          icon="check"
          size="lg"
          fullWidth
          loading={submitting}
          onPress={() => void submit()}
        />
        <Button title="Cancel" variant="outline" fullWidth disabled={submitting} onPress={() => navigation.goBack()} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  tip: {
    flexDirection: 'row',
    gap: 9,
    padding: 12,
    borderRadius: radius.lg,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
    marginBottom: spacing.md,
  },
  gpsBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  clearBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    backgroundColor: colors.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
