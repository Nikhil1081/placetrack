import { randomUUID } from 'node:crypto';
import { CLOSED_STATUSES, STATUSES, getDatabase } from '../config/db.js';
import { HttpError } from '../utils/HttpError.js';
import { addDays } from '../utils/dates.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ORDER = {
  recent: { updatedAt: -1, _id: -1 },
};

const publicApplication = ({ _id, userId, nextDate, ...application }) => ({
  ...application,
  id: _id,
  nextDate: nextDate || '',
  history: application.history ?? [],
});

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const notFound = () => new HttpError(404, 'Application not found');

export async function list(req, res) {
  const { search, status, sort, page, limit } = req.valid.query;
  const filters = [{ userId: req.userId }];
  if (status) filters.push({ status });
  if (search) {
    const pattern = escapeRegex(search);
    filters.push({ $or: [{ company: { $regex: pattern, $options: 'i' } }, { role: { $regex: pattern, $options: 'i' } }] });
  }
  const filter = filters.length === 1 ? filters[0] : { $and: filters };
  const collection = getDatabase().collection('applications');
  const pipeline = [{ $match: filter }];

  if (sort === 'date') {
    pipeline.push(
      { $addFields: { _dateMissing: { $cond: [{ $eq: [{ $ifNull: ['$nextDate', ''] }, ''] }, 1, 0] } } },
      { $sort: { _dateMissing: 1, nextDate: 1, _id: 1 } },
      { $project: { _dateMissing: 0 } },
    );
  } else if (sort === 'company') {
    pipeline.push(
      { $addFields: { _companySort: { $toLower: '$company' } } },
      { $sort: { _companySort: 1, _id: 1 } },
      { $project: { _companySort: 0 } },
    );
  } else {
    pipeline.push({ $sort: ORDER[sort] });
  }

  const [items, total] = await Promise.all([
    collection.aggregate([...pipeline, { $skip: (page - 1) * limit }, { $limit: limit }]).toArray(),
    collection.countDocuments(filter),
  ]);
  res.json({
    items: items.map(publicApplication),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / limit)),
  });
}

export async function stats(req, res) {
  const { today } = req.valid.query;
  const collection = getDatabase().collection('applications');
  const [grouped, upcoming, overdue] = await Promise.all([
    collection.aggregate([
      { $match: { userId: req.userId } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]).toArray(),
    collection.find({
      userId: req.userId,
      status: { $nin: CLOSED_STATUSES },
      nextDate: { $gte: today, $lte: addDays(today, 7) },
    }, { projection: { company: 1, role: 1, status: 1, nextDate: 1 } }).sort({ nextDate: 1, _id: 1 }).toArray(),
    collection.countDocuments({
      userId: req.userId,
      status: { $nin: CLOSED_STATUSES },
      nextDate: { $lt: today },
    }),
  ]);

  const byStatus = Object.fromEntries(STATUSES.map((status) => [status, 0]));
  for (const row of grouped) byStatus[row._id] = row.count;
  const total = Object.values(byStatus).reduce((sum, count) => sum + count, 0);

  res.json({
    total,
    byStatus,
    upcoming: upcoming.map(({ _id, nextDate, ...application }) => ({ ...application, id: _id, nextDate })),
    overdue,
  });
}

export async function create(req, res) {
  const { company, role, status, nextDate, link, notes } = req.valid.body;
  const now = new Date();
  const application = {
    _id: randomUUID(),
    userId: req.userId,
    company,
    role,
    status,
    nextDate: nextDate || null,
    link,
    notes,
    createdAt: now,
    updatedAt: now,
    history: [{ status, at: now }],
  };
  await getDatabase().collection('applications').insertOne(application);
  res.status(201).json(publicApplication(application));
}

export async function update(req, res) {
  const { id } = req.params;
  const changes = req.valid.body;
  if (!UUID.test(id)) throw notFound();

  const collection = getDatabase().collection('applications');
  let application;
  while (true) {
    const current = await collection.findOne({ _id: id, userId: req.userId });
    if (!current) throw notFound();

    const set = Object.fromEntries(
      Object.entries(changes).map(([key, value]) => [key, key === 'nextDate' ? value || null : value]),
    );
    const update = { $set: { ...set, updatedAt: new Date() } };
    if (changes.status && changes.status !== current.status) {
      update.$push = { history: { status: changes.status, at: new Date() } };
    }

    const result = await collection.updateOne(
      { _id: id, userId: req.userId, status: current.status },
      update,
    );
    if (result.matchedCount) {
      application = await collection.findOne({ _id: id, userId: req.userId });
      break;
    }
  }

  res.json(publicApplication(application));
}

export async function remove(req, res) {
  const { id } = req.params;
  const result = UUID.test(id)
    ? await getDatabase().collection('applications').deleteOne({ _id: id, userId: req.userId })
    : { deletedCount: 0 };
  if (!result.deletedCount) throw notFound();
  res.status(204).end();
}
