import { HttpError } from '../utils/HttpError.js';

/** Validates req[part] with a zod schema and stores the cleaned value on req.valid. */
export const validate = (schema, part = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[part] ?? {});
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    return next(new HttpError(400, 'Validation failed', details));
  }
  req.valid = { ...req.valid, [part]: result.data };
  return next();
};
