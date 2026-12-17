import type { RecordRow, TypeVote } from './types';

export interface TypeStats {
  mentions: number;
  customers: number;
  votes: number;
  lastAt: string | null;
}

/** 独立客户标识：优先客户账号，其次提交者浏览器标识，最后退回记录自身 */
export function customerKey(r: RecordRow): string {
  return (r.customer_account || '').trim() || r.submitter_id || r.id;
}

export function buildTypeStats(records: RecordRow[], votes: TypeVote[]): Map<string, TypeStats> {
  const map = new Map<string, { mentions: number; customers: Set<string>; lastAt: string | null }>();

  for (const r of records) {
    let entry = map.get(r.category_id);
    if (!entry) {
      entry = { mentions: 0, customers: new Set(), lastAt: null };
      map.set(r.category_id, entry);
    }
    entry.mentions += 1;
    entry.customers.add(customerKey(r));
    if (!entry.lastAt || r.created_at > entry.lastAt) entry.lastAt = r.created_at;
  }

  const voteCount = new Map<string, number>();
  for (const v of votes) voteCount.set(v.category_id, (voteCount.get(v.category_id) ?? 0) + 1);

  const out = new Map<string, TypeStats>();
  for (const [id, entry] of map) {
    out.set(id, {
      mentions: entry.mentions,
      customers: entry.customers.size,
      votes: voteCount.get(id) ?? 0,
      lastAt: entry.lastAt,
    });
  }
  for (const [id, count] of voteCount) {
    if (!out.has(id)) out.set(id, { mentions: 0, customers: 0, votes: count, lastAt: null });
  }
  return out;
}

export function emptyStats(): TypeStats {
  return { mentions: 0, customers: 0, votes: 0, lastAt: null };
}

export function fmtDateTime(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(
    d.getMinutes(),
  ).padStart(2, '0')}`;
}
