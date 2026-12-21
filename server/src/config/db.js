import { MongoClient } from 'mongodb';

export const STATUSES = ['Saved', 'Applied', 'Assessment', 'Interview', 'Offer', 'Rejected'];
export const CLOSED_STATUSES = ['Offer', 'Rejected'];

let client;
let database;

/** Connects and creates the indexes needed by the API. */
export async function connectDatabase(uri) {
  client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
  await client.connect();
  database = client.db();
  await Promise.all([
    database.collection('users').createIndex({ email: 1 }, { unique: true }),
    database.collection('applications').createIndex({ userId: 1, status: 1 }),
    database.collection('applications').createIndex({ userId: 1, updatedAt: -1 }),
    database.collection('applications').createIndex({ userId: 1, nextDate: 1 }),
  ]);
}

export function getDatabase() {
  if (!database) throw new Error('Database is not connected');
  return database;
}

export async function pingDatabase() {
  await getDatabase().command({ ping: 1 });
}

export async function closeDatabase() {
  if (client) await client.close();
  client = undefined;
  database = undefined;
}
