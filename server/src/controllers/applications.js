import { CLOSED_STATUSES, STATUSES, pool } from '../config/db.js';
import { HttpError } from '../utils/HttpError.js';
import { addDays } from '../utils/dates.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Column names are mapped to the camelCase fields the client uses.
const COLUMNS = `
  a.id, a.company, a.role, a.status, a.link, a.notes,
  COALESCE(to_char(a.next_date, 'YYYY-MM-DD'), '') AS "nextDate",
  a.created_at AS "createdAt", a.updated_at AS "updatedAt",
  (SELECT COALESCE(json_agg(json_build_object('status', h.status, 'at', h.at) ORDER BY h.id), '[]')
     FROM application_history h WHERE h.application_id = a.id) AS history`;

// Only these keys can ever reach the SQL text; values always go through $n parameters.
const UPDATABLE = { company: 'company', role: 'role', status: 'status', nextDate: 'next_date', link: 'link', notes: 'notes' };

const escapeLike = (value) => value.replace(/[\\%_]/g, '\\$&');
const ORDER = {
  recent: 'a.updated_at DESC, a.id DESC',
  company: 'lower(a.company), a.id',
  date: 'a.next_date ASC NULLS LAST, a.id', // records without a date go last
};

/** Every query is filtered by user_id, so one user can never reach another user's record. */
const notFound = () => new HttpError(404, 'Application not found');

export async function list(req, res) {
  const { search, status, sort, page, limit } = req.valid.query;

  const params = [req.userId];
  let where = 'a.user_id = $1';
  if (status) where += ` AND a.status = $${params.push(status)}`;
  if (search) {
    const placeholder = `$${params.push(`%${escapeLike(search)}%`)}`;
    where += ` AND (a.company ILIKE ${placeholder} OR a.role ILIKE ${placeholder})`;
  }

  const [items, count] = await Promise.all([
    pool.query(
      `SELECT ${COLUMNS} FROM applications a WHERE ${where} ORDER BY ${ORDER[sort]}
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, (page - 1) * limit],
    ),
    pool.query(`SELECT count(*)::int AS total FROM applications a WHERE ${where}`, params),
  ]);

  const { total } = count.rows[0];
  res.json({ items: items.rows, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
}

export async function stats(req, res) {
  const { today } = req.valid.query;
  const open = 'user_id = $1 AND status <> ALL($2)';

  const [grouped, upcoming, overdue] = await Promise.all([
    pool.query('SELECT status, count(*)::int AS count FROM applications WHERE user_id = $1 GROUP BY status', [req.userId]),
    pool.query(
      `SELECT id, company, role, status, to_char(next_date, 'YYYY-MM-DD') AS "nextDate"
         FROM applications WHERE ${open} AND next_date BETWEEN $3 AND $4 ORDER BY next_date, id`,
      [req.userId, CLOSED_STATUSES, today, addDays(today, 7)],
    ),
    pool.query(`SELECT count(*)::int AS count FROM applications WHERE ${open} AND next_date < $3`, [
      req.userId, CLOSED_STATUSES, today,
    ]),
  ]);

  const byStatus = Object.fromEntries(STATUSES.map((status) => [status, 0]));
  for (const row of grouped.rows) byStatus[row.status] = row.count;
  const total = Object.values(byStatus).reduce((sum, count) => sum + count, 0);

  res.json({ total, byStatus, upcoming: upcoming.rows, overdue: overdue.rows[0].count });
}

/** Runs fn inside a transaction, so the record and its history change together or not at all. */
async function inTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

const fetchOne = async (db, id) =>
  (await db.query(`SELECT ${COLUMNS} FROM applications a WHERE a.id = $1`, [id])).rows[0];

export async function create(req, res) {
  const { company, role, status, nextDate, link, notes } = req.valid.body;
  const application = await inTransaction(async (db) => {
    const { rows } = await db.query(
      `INSERT INTO applications (user_id, company, role, status, next_date, link, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [req.userId, company, role, status, nextDate || null, link, notes],
    );
    await db.query('INSERT INTO application_history (application_id, status) VALUES ($1, $2)', [rows[0].id, status]);
    return fetchOne(db, rows[0].id);
  });
  res.status(201).json(application);
}

export async function update(req, res) {
  const { id } = req.params;
  const changes = req.valid.body;
  if (!UUID.test(id)) throw notFound();

  const application = await inTransaction(async (db) => {
    // FOR UPDATE locks the row, so two simultaneous changes cannot corrupt the history.
    const current = await db.query('SELECT status FROM applications WHERE id = $1 AND user_id = $2 FOR UPDATE', [id, req.userId]);
    if (!current.rows[0]) throw notFound();

    const params = [];
    const sets = Object.entries(changes).map(([key, value]) => {
      return `${UPDATABLE[key]} = $${params.push(key === 'nextDate' ? value || null : value)}`;
    });
    await db.query(`UPDATE applications SET ${sets.join(', ')}, updated_at = now() WHERE id = $${params.length + 1}`, [...params, id]);

    if (changes.status && changes.status !== current.rows[0].status) {
      await db.query('INSERT INTO application_history (application_id, status) VALUES ($1, $2)', [id, changes.status]);
    }
    return fetchOne(db, id);
  });
  res.json(application);
}

export async function remove(req, res) {
  const { id } = req.params;
  const { rowCount } = UUID.test(id)
    ? await pool.query('DELETE FROM applications WHERE id = $1 AND user_id = $2', [id, req.userId])
    : { rowCount: 0 };
  if (!rowCount) throw notFound();
  res.status(204).end();
}
