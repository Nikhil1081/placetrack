import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from '../config/db.js';
import { HttpError } from '../utils/HttpError.js';

// Express 5 forwards rejected promises to the error handler, so no try/catch is needed.
export function createAuthController({ jwtSecret }) {
  const session = (user) => ({
    token: jwt.sign({ sub: user.id }, jwtSecret, { algorithm: 'HS256', expiresIn: '7d' }),
    user: { id: user.id, name: user.name, email: user.email },
  });

  return {
    async register(req, res) {
      const { name, email, password } = req.valid.body;
      const passwordHash = await bcrypt.hash(password, 12);
      // The UNIQUE constraint on email rejects duplicates, even for simultaneous requests.
      const { rows } = await pool.query(
        'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, name, email',
        [name, email, passwordHash],
      );
      res.status(201).json(session(rows[0]));
    },

    async login(req, res) {
      const { email, password } = req.valid.body;
      const { rows } = await pool.query(
        'SELECT id, name, email, password_hash FROM users WHERE email = $1',
        [email],
      );
      const user = rows[0];
      const matches = user && (await bcrypt.compare(password, user.password_hash));
      // Same message for both cases, so the response does not reveal which emails exist.
      if (!matches) throw new HttpError(401, 'Incorrect email or password');
      res.json(session(user));
    },

    async me(req, res) {
      const { rows } = await pool.query('SELECT id, name, email FROM users WHERE id = $1', [req.userId]);
      if (!rows[0]) throw new HttpError(401, 'Account no longer exists');
      res.json({ user: rows[0] });
    },
  };
}
