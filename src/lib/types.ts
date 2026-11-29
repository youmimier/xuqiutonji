export type ResultType = 'supported' | 'unsupported' | 'pending';

export interface Category {
  id: string;
  name: string;
  sort_order: number;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export interface RecordRow {
  id: string;
  record_date: string; // YYYY-MM-DD
  customer_account: string;
  category_id: string;
  description: string;
  screenshot_path: string | null;
  result: ResultType;
  remark: string;
  created_by: string | null;
  created_by_email: string | null;
  created_at: string;
  updated_at: string;
}

export type RecordInput = Omit<
  RecordRow,
  'id' | 'created_by' | 'created_by_email' | 'created_at' | 'updated_at'
>;

export const RESULT_LABEL: Record<ResultType, string> = {
  supported: '支持',
  unsupported: '不支持',
  pending: '待处理',
};

export const RESULT_STYLE: Record<ResultType, string> = {
  supported: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  unsupported: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  pending: 'bg-amber-50 text-amber-700 ring-amber-600/20',
};

export type TimeRange = 'today' | '7d' | '30d' | 'all';

export const RANGE_LABEL: Record<TimeRange, string> = {
  today: '今日',
  '7d': '最近7天',
  '30d': '最近30天',
  all: '全部时间',
};
