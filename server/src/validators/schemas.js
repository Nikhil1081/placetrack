import { z } from 'zod';
import { STATUSES } from '../config/db.js';

const text = (label, max) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} must be at most ${max} characters`);

const isRealDate = (value) => {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
};

const calendarDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the format YYYY-MM-DD')
  .refine(isRealDate, 'That date does not exist');

const webLink = z
  .url({ protocol: /^https?$/, error: 'Link must start with http:// or https://' })
  .max(500);

const email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address'));

export const registerSchema = z.object({
  name: text('Name', 60),
  email,
  // bcrypt only reads the first 72 bytes, so longer passwords are refused.
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .refine((value) => Buffer.byteLength(value) <= 72, 'Password is too long'),
});

export const loginSchema = z.object({ email, password: z.string().min(1, 'Password is required') });

const fields = {
  company: text('Company', 100),
  role: text('Role', 100),
  status: z.enum(STATUSES),
  nextDate: z.union([z.literal(''), calendarDate]),
  link: z.union([z.literal(''), webLink]),
  notes: z.string().trim().max(2000, 'Notes must be at most 2000 characters'),
};

export const createApplicationSchema = z.object({
  ...fields,
  status: fields.status.default('Saved'),
  nextDate: fields.nextDate.default(''),
  link: fields.link.default(''),
  notes: fields.notes.default(''),
});

// No defaults here: a partial update must not wipe fields the client left out.
export const updateApplicationSchema = z
  .object(fields)
  .partial()
  .strict()
  .refine((body) => Object.keys(body).length > 0, 'Nothing to update');

export const listQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(STATUSES).optional(),
  sort: z.enum(['recent', 'date', 'company']).default('recent'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export const statsQuerySchema = z.object({ today: calendarDate });
