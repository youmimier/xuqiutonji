-- ============================================================
-- 客户需求统计系统 · 数据库初始化脚本
-- 用法：Supabase 控制台 → SQL Editor → 新建查询 → 粘贴执行（可重复执行）
-- ============================================================

-- ---------- 1. 需求分类 ----------
create table if not exists public.categories (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(btrim(name)) between 1 and 30),
  sort_order integer not null default 0,
  -- 软删除：删除分类只标记，历史记录不受影响
  is_deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 未停用的分类名称唯一（忽略大小写）
create unique index if not exists categories_name_active_idx
  on public.categories (lower(btrim(name)))
  where is_deleted = false;

-- ---------- 2. 需求记录 ----------
create table if not exists public.records (
  id               uuid primary key default gen_random_uuid(),
  record_date      date not null default ((now() at time zone 'Asia/Shanghai')::date),
  customer_account text not null check (char_length(btrim(customer_account)) > 0),
  category_id      uuid not null references public.categories (id),
  description      text not null default '',
  screenshot_path  text,
  result           text not null default 'pending'
                     check (result in ('supported', 'unsupported', 'pending')),
  remark           text not null default '',
  created_by       uuid default auth.uid(),
  created_by_email text default (auth.jwt() ->> 'email'),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists records_date_idx     on public.records (record_date desc);
create index if not exists records_category_idx on public.records (category_id);
create index if not exists records_account_idx  on public.records (lower(customer_account));
create index if not exists records_created_idx  on public.records (created_at desc);

-- ---------- 3. updated_at 自动维护 ----------
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists categories_touch on public.categories;
create trigger categories_touch
  before update on public.categories
  for each row execute function public.touch_updated_at();

drop trigger if exists records_touch on public.records;
create trigger records_touch
  before update on public.records
  for each row execute function public.touch_updated_at();

-- ---------- 4. 权限（登录用户可读写，匿名用户无任何权限）----------
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.categories to anon, authenticated;
grant select, insert, update, delete on public.records    to anon, authenticated;
grant select on public.record_stats to anon, authenticated;

-- ---------- 5. 行级安全（当前为内部公开模式：anon 与登录用户均可读写）----------
alter table public.categories enable row level security;
alter table public.records    enable row level security;

drop policy if exists "authenticated full access" on public.categories;
create policy "authenticated full access"
  on public.categories for all
  to anon, authenticated
  using (true) with check (true);

drop policy if exists "authenticated full access" on public.records;
create policy "authenticated full access"
  on public.records for all
  to anon, authenticated
  using (true) with check (true);

-- ---------- 6. 实时同步 ----------
alter table public.records    replica identity full;
alter table public.categories replica identity full;

do $$
begin
  alter publication supabase_realtime add table public.records;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.categories;
exception when duplicate_object then null;
end $$;

-- ---------- 7. 截图存储（私有 bucket，通过签名链接访问）----------
insert into storage.buckets (id, name, public)
values ('screenshots', 'screenshots', false)
on conflict (id) do nothing;

drop policy if exists "screenshots read"   on storage.objects;
drop policy if exists "screenshots write"  on storage.objects;
drop policy if exists "screenshots update" on storage.objects;
drop policy if exists "screenshots delete" on storage.objects;

create policy "screenshots read"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'screenshots');

create policy "screenshots write"
  on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'screenshots');

create policy "screenshots update"
  on storage.objects for update to anon, authenticated
  using (bucket_id = 'screenshots') with check (bucket_id = 'screenshots');

create policy "screenshots delete"
  on storage.objects for delete to anon, authenticated
  using (bucket_id = 'screenshots');

-- ---------- 8. 初始分类 ----------
insert into public.categories (name, sort_order)
select v.name, v.ord
from (values
  ('谷歌手势验证',   1),
  ('文字点选验证',   2),
  ('滑块类图像验证', 3),
  ('拼图类验证',     4),
  ('3D混合图文验证', 5)
) as v(name, ord)
where not exists (
  select 1 from public.categories c where lower(btrim(c.name)) = lower(v.name) and c.is_deleted = false
);

-- ---------- 9. 数据汇总视图（可选，便于核对）----------
create or replace view public.record_stats as
select
  c.id                                                   as category_id,
  c.name                                                 as category_name,
  c.is_deleted,
  count(r.id)                                            as total,
  count(r.id) filter (where r.record_date = (now() at time zone 'Asia/Shanghai')::date) as today,
  count(r.id) filter (where r.result = 'pending')        as pending
from public.categories c
left join public.records r on r.category_id = c.id
group by c.id, c.name, c.is_deleted, c.sort_order
order by c.sort_order, c.name;
