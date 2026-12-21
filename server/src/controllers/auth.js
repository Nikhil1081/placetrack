import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { getDatabase } from '../config/db.js';
import { HttpError } from '../utils/HttpError.js';

// Express 5 forwards rejected promises to the error handler, so no try/catch is needed.
export function createAuthController({ jwtSecret }) {
  const session = (user) => ({
    token: jwt.sign({ sub: user._id }, jwtSecret, { algorithm: 'HS256', expiresIn: '7d' }),
    user: { id: user._id, name: user.name, email: user.email },
  });

  return {
    async register(req, res) {
      const { name, email, password } = req.valid.body;
      const passwordHash = await bcrypt.hash(password, 12);
      const user = { _id: randomUUID(), name, email, passwordHash, createdAt: new Date() };
      await getDatabase().collection('users').insertOne(user);
      res.status(201).json(session(user));
    },

    async login(req, res) {
      const { email, password } = req.valid.body;
      const user = await getDatabase().collection('users').findOne({ email });
      const matches = user && (await bcrypt.compare(password, user.passwordHash));
      // Same message for both cases, so the response does not reveal which emails exist.
      if (!matches) throw new HttpError(401, 'Incorrect email or password');
      res.json(session(user));
    },

    async me(req, res) {
      const user = await getDatabase().collection('users').findOne(
        { _id: req.userId },
        { projection: { name: 1, email: 1 } },
      );
      if (!user) throw new HttpError(401, 'Account no longer exists');
      res.json({ user: { id: user._id, name: user.name, email: user.email } });
    },
  };
}
