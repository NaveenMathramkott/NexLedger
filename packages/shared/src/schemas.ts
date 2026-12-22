import { z } from 'zod';
import { CURRENCIES } from './currency';
import type { AccountType } from './types';

/** Zod schemas shared by web + mobile forms and edge validation. */

const currencyCodes = CURRENCIES.map((c) => c.code) as [string, ...string[]];
const accountTypes = ['asset', 'liability', 'equity', 'revenue', 'expense'] as [
  AccountType,
  ...AccountType[],
];

const optionalText = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : undefined));

const moneyField = z.number({ error: 'Enter a valid amount' });

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const signUpSchema = z.object({
  full_name: z.string().trim().min(2, 'Enter your full name'),
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});
export type SignUpInput = z.infer<typeof signUpSchema>;

export const entitySchema = z.object({
  name: z.string().trim().min(2, 'Entity name is required'),
  legal_name: optionalText,
  base_currency: z.enum(currencyCodes),
  trn_number: z
    .string()
    .trim()
    .refine((v) => v === '' || /^\d{15}$/.test(v), 'UAE TRN must be exactly 15 digits')
    .optional(),
  country_code: z.string().trim().length(2).optional(),
});
export type EntityFormInput = z.infer<typeof entitySchema>;

export const accountSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^[0-9A-Za-z-]{2,20}$/, 'Use 2–20 letters/digits, e.g. 5040'),
  name: z.string().trim().min(2, 'Account name is required'),
  type: z.enum(accountTypes),
});
export type AccountFormInput = z.infer<typeof accountSchema>;

export const claimSchema = z
  .object({
    title: z.string().trim().min(3, 'Describe the expense (min 3 chars)'),
    merchant_name: optionalText,
    project_id: optionalText,
    expense_account_id: z.string().min(1, 'Select an expense account'),
    expense_date: z.string().min(1, 'Expense date is required'),
    currency: z.enum(currencyCodes),
    exchange_rate: z.number({ error: 'Enter a valid rate' }).positive('Exchange rate must be positive'),
    gross_amount: moneyField.positive('Amount must be greater than zero'),
    vat_amount: z.number({ error: 'Enter a valid VAT amount' }).min(0, 'VAT cannot be negative'),
  })
  .refine((v) => v.vat_amount <= v.gross_amount, {
    message: 'VAT cannot exceed the gross amount',
    path: ['vat_amount'],
  });
export type ClaimFormInput = z.infer<typeof claimSchema>;

export const journalLineSchema = z.object({
  account_id: z.string().min(1, 'Account is required'),
  description: z.string().trim().optional(),
  debit_amount: z.number({ error: '0' }).min(0),
  credit_amount: z.number({ error: '0' }).min(0),
  vat_amount: z.number({ error: '0' }).min(0).optional(),
});

export const journalSchema = z.object({
  entry_date: z.string().min(1, 'Entry date is required'),
  description: z.string().trim().min(3, 'Description is required'),
  currency: z.enum(currencyCodes),
  exchange_rate: z.number({ error: 'Enter a valid rate' }).positive('Rate must be positive'),
  lines: z.array(journalLineSchema).min(2, 'At least two lines are required'),
});
export type JournalFormInput = z.infer<typeof journalSchema>;

export const projectSchema = z.object({
  name: z.string().trim().min(2, 'Project name is required'),
  client_name: z.string().trim().min(2, 'Client name is required'),
  location_name: optionalText,
  latitude: z.number({ error: 'Enter a valid latitude' }).min(-90).max(90).optional(),
  longitude: z.number({ error: 'Enter a valid longitude' }).min(-180).max(180).optional(),
  budget_amount: z.number({ error: 'Enter a valid budget' }).min(0, 'Budget cannot be negative'),
});
export type ProjectFormInput = z.infer<typeof projectSchema>;

export const shiftSchema = z
  .object({
    project_id: z.string().min(1, 'Select a project'),
    staff_id: z.string().min(1, 'Select a staff member'),
    shift_date: z.string().min(1, 'Shift date is required'),
    start_time: z.string().min(1, 'Start time is required'),
    end_time: z.string().min(1, 'End time is required'),
    field_notes: optionalText,
  })
  .refine((v) => new Date(v.end_time).getTime() > new Date(v.start_time).getTime(), {
    message: 'End time must be after start time',
    path: ['end_time'],
  });
export type ShiftFormInput = z.infer<typeof shiftSchema>;
