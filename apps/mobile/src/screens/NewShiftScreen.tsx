import { Feather } from '@expo/vector-icons';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { can, ROLE_LABELS, shiftSchema } from '@nexledger/shared';
import { DateField, PickerField } from '../components/fields';
import { AppBar, Button, Card, Field, Input, NoAccess, Screen, SectionTitle, text } from '../components/ui';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { combineDateTime, formatTime, todayInput } from '../lib/format';
import { useInvalidateAll, useMembers, useProjects } from '../lib/queries';
import { colors, radius, spacing } from '../theme';

type Errors = Partial<Record<'project_id' | 'staff_id' | 'shift_date' | 'start_time' | 'end_time', string>>;

/** 30-minute interval options across the day. */
const TIME_OPTIONS = Array.from({ length: 48 }, (_, i) => {
  const hh = String(Math.floor(i / 2)).padStart(2, '0');
  const mm = i % 2 === 0 ? '00' : '30';
  const value = `${hh}:${mm}`;
  const h = Number(hh);
  const suffix = h < 12 ? 'AM' : 'PM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return { label: `${h12}:${mm} ${suffix}`, value };
});

export function NewShiftScreen() {
  const navigation = useNavigation<NavigationProp<any>>();
  const { activeRole, activeEntityId, activeEntity } = useApp();
  const toast = useToast();
  const invalidate = useInvalidateAll();
  const projectsQuery = useProjects(can(activeRole, 'manage_shifts'));
  const membersQuery = useMembers(can(activeRole, 'manage_shifts'));

  const today = todayInput();
  const [projectId, setProjectId] = useState('');
  const [staffId, setStaffId] = useState('');
  const [shiftDate, setShiftDate] = useState(today);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('18:00');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);

  const activeProjects = useMemo(
    () => (projectsQuery.data ?? []).filter((p) => p.is_active),
    [projectsQuery.data],
  );
  const staffMembers = useMemo(
    () => (membersQuery.data ?? []).filter((m) => m.is_active),
    [membersQuery.data],
  );

  if (!can(activeRole, 'manage_shifts')) {
    return (
      <Screen>
        <AppBar title="Schedule shift" onBack={() => navigation.goBack()} />
        <NoAccess role={activeRole} resource="workforce scheduling" />
      </Screen>
    );
  }

  const projectOptions = activeProjects.map((p) => ({
    label: p.name,
    value: p.id,
    hint: p.client_name,
  }));
  const staffOptions = staffMembers.map((m) => ({
    label: `${m.profile?.full_name ?? 'Member'} · ${ROLE_LABELS[m.role]}`,
    value: m.user_id,
    hint: m.profile?.email,
  }));

  const startDate = shiftDate && startTime ? combineDateTime(shiftDate, startTime) : null;
  const endDate = shiftDate && endTime ? combineDateTime(shiftDate, endTime) : null;
  const durationHours =
    startDate && endDate && endDate.getTime() > startDate.getTime()
      ? (endDate.getTime() - startDate.getTime()) / 3_600_000
      : 0;

  const submit = async () => {
    setErrors({});
    if (!startDate || !endDate) {
      setErrors({ start_time: 'Pick a start and end time' });
      return;
    }
    const parsed = shiftSchema.safeParse({
      project_id: projectId,
      staff_id: staffId,
      shift_date: shiftDate,
      start_time: startDate.toISOString(),
      end_time: endDate.toISOString(),
      field_notes: notes,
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
      await api.createShift(activeEntityId, {
        project_id: parsed.data.project_id,
        staff_id: parsed.data.staff_id,
        shift_date: parsed.data.shift_date,
        start_time: startDate.toISOString(),
        end_time: endDate.toISOString(),
        status: 'scheduled',
        field_notes: parsed.data.field_notes,
      });
      toast.success('Shift scheduled', 'The team member will see it on their workspace.');
      invalidate();
      navigation.goBack();
    } catch (err) {
      toast.error('Unable to schedule shift', err instanceof Error ? err.message : undefined);
    } finally {
      setSubmitting(false);
    }
  };

  const noProjects = !projectsQuery.isLoading && activeProjects.length === 0;

  return (
    <Screen>
      <AppBar
        title="Schedule shift"
        subtitle={`${activeEntity?.name ?? 'Entity'} · field workforce`}
        onBack={() => navigation.goBack()}
      />

      <View style={styles.tip}>
        <Feather name="calendar" size={14} color={colors.primary} />
        <Text style={{ flex: 1, fontSize: 12, lineHeight: 18, color: colors.primaryDark }}>
          Assign a team member to a project. They can clock in from the field with GPS attendance and report sales when
          they complete the shift.
        </Text>
      </View>

      <Card style={{ gap: spacing.md, marginBottom: spacing.md }}>
        <SectionTitle title="Assignment" icon="users" />
        {noProjects ? (
          <View style={styles.warn}>
            <Feather name="alert-circle" size={14} color={colors.warningText} />
            <Text style={{ flex: 1, fontSize: 12, lineHeight: 18, color: colors.warningText }}>
              No active projects yet. Create a project first, then schedule shifts against it.
            </Text>
          </View>
        ) : null}
        <PickerField
          label="Project"
          required
          value={projectId}
          onChange={(v) => {
            setProjectId(v);
            if (errors.project_id) setErrors((e) => ({ ...e, project_id: undefined }));
          }}
          options={projectOptions}
          placeholder={projectsQuery.isLoading ? 'Loading projects…' : 'Select a project'}
          error={errors.project_id}
          sheetTitle="Select project"
        />
        <PickerField
          label="Staff member"
          required
          value={staffId}
          onChange={(v) => {
            setStaffId(v);
            if (errors.staff_id) setErrors((e) => ({ ...e, staff_id: undefined }));
          }}
          options={staffOptions}
          placeholder={membersQuery.isLoading ? 'Loading team…' : 'Select a team member'}
          error={errors.staff_id}
          sheetTitle="Select staff member"
        />
      </Card>

      <Card style={{ gap: spacing.md, marginBottom: spacing.md }}>
        <SectionTitle title="Date & time" icon="clock" />
        <DateField
          label="Shift date"
          required
          value={shiftDate}
          onChange={(v) => {
            setShiftDate(v);
            if (errors.shift_date) setErrors((e) => ({ ...e, shift_date: undefined }));
          }}
          error={errors.shift_date}
        />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <PickerField
              label="Starts"
              required
              value={startTime}
              onChange={(v) => {
                setStartTime(v);
                if (errors.end_time) setErrors((e) => ({ ...e, end_time: undefined }));
              }}
              options={TIME_OPTIONS}
              error={errors.start_time}
              sheetTitle="Shift start time"
            />
          </View>
          <View style={{ flex: 1 }}>
            <PickerField
              label="Ends"
              required
              value={endTime}
              onChange={(v) => {
                setEndTime(v);
                if (errors.end_time) setErrors((e) => ({ ...e, end_time: undefined }));
              }}
              options={TIME_OPTIONS}
              error={errors.end_time}
              sheetTitle="Shift end time"
            />
          </View>
        </View>
        {durationHours > 0 ? (
          <View style={styles.duration}>
            <Feather name="clock" size={13} color={colors.primary} />
            <Text style={{ fontSize: 12, fontWeight: '600', color: colors.primaryDark }}>
              {formatTime(startDate?.toISOString())}–{formatTime(endDate?.toISOString())} · {durationHours.toFixed(1)} scheduled hours
            </Text>
          </View>
        ) : endTime && startTime && endDate && startDate && endDate.getTime() <= startDate.getTime() ? (
          <Text style={{ fontSize: 11.5, color: colors.dangerText, fontWeight: '500' }}>
            End time must be after the start time.
          </Text>
        ) : null}
      </Card>

      <Card style={{ gap: spacing.md }}>
        <SectionTitle title="Briefing" icon="edit-3" />
        <Field label="Field notes for the team" hint="Optional — what to bring, site contact or timings">
          <Input
            placeholder="e.g. Bring activation kit, check in with mall ops at 08:45."
            value={notes}
            onChangeText={setNotes}
            multiline
          />
        </Field>
      </Card>

      <View style={{ gap: 10, marginTop: spacing.lg }}>
        <Button
          title="Schedule shift"
          icon="calendar"
          size="lg"
          fullWidth
          loading={submitting}
          disabled={noProjects}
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
  warn: {
    flexDirection: 'row',
    gap: 8,
    padding: 11,
    borderRadius: radius.md,
    backgroundColor: colors.warningSoft,
    borderWidth: 1,
    borderColor: colors.warningBorder,
  },
  duration: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    padding: 10,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
  },
});
