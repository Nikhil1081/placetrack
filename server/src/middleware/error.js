import { HttpError } from '../utils/HttpError.js';

export function notFound(req, res, next) {
  next(new HttpError(404, 'Route not found'));
}

/** Single place that turns any thrown error into a JSON response. */
export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  if (error instanceof HttpError) {
    return res.status(error.status).json({ message: error.message, details: error.details });
  }
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Request body is not valid JSON' });
  }
  if (error.type === 'entity.too.large') {
    return res.status(413).json({ message: 'Request body is too large' });
  }
  // 23505 is PostgreSQL's unique-violation code (duplicate email).
  if (error.code === '23505') {
    return res.status(409).json({ message: 'An account with this email already exists' });
  }

  console.error(error);
  return res.status(500).json({ message: 'Something went wrong' });
}
