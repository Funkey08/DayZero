// Forge Key-Value Store implementation of the minimal store interface used by
// src/services/repo.js.

import { kvs, WhereConditions } from '@forge/kvs';

const PAGE = 100;
const MAX_PAGES = 50; // up to 5,000 keys per prefix

export const kvsStore = {
  async get(key) {
    return kvs.get(key);
  },
  async set(key, value) {
    await kvs.set(key, value);
  },
  async delete(key) {
    await kvs.delete(key);
  },
  async listByPrefix(prefix) {
    const out = [];
    let cursor;
    for (let page = 0; page < MAX_PAGES; page += 1) {
      let query = kvs.query().where('key', WhereConditions.beginsWith(prefix)).limit(PAGE);
      if (cursor) query = query.cursor(cursor);
      const result = await query.getMany();
      out.push(...result.results.map((r) => ({ key: r.key, value: r.value })));
      cursor = result.nextCursor;
      if (!cursor) break;
    }
    return out;
  },
};
