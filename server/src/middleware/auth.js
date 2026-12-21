import jwt from 'jsonwebtoken';
import { HttpError } from '../utils/HttpError.js';

export const requireAuth = (jwtSecret) => (req, res, next) => {
  const [scheme, token] = (req.headers.authorization ?? '').split(' ');
  if (scheme !== 'Bearer' || !token) return next(new HttpError(401, 'Please sign in'));

  try {
    req.userId = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] }).sub;
    return next();
  } catch {
    return next(new HttpError(401, 'Your session has expired. Please sign in again'));
  }
};
