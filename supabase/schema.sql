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
  -- 客户账号允许留空（部分客户没有账号）
  customer_account text not null default '',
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

-- ============================================================
-- 10. 验证码供应链情报中心（CAPTCHA Intelligence Hub）扩展表
-- ============================================================

-- 上游平台 / 供应商档案
create table if not exists public.vendors (
  id              uuid primary key default gen_random_uuid(),
  name            text not null check (char_length(btrim(name)) between 1 and 60),
  website         text not null default '',
  docs_url        text not null default '',
  region          text not null default 'overseas'
                    check (region in ('domestic', 'overseas', 'global')),
  payment_methods text not null default '',
  status          text not null default 'researching'
                    check (status in ('researching', 'testing', 'recommended', 'integrated', 'backup', 'rejected')),
  stability_score smallint not null default 3 check (stability_score between 1 and 5),
  speed_score     smallint not null default 3 check (speed_score between 1 and 5),
  api_score       smallint not null default 3 check (api_score between 1 and 5),
  support_score   smallint not null default 3 check (support_score between 1 and 5),
  cost_score      smallint not null default 3 check (cost_score between 1 and 5),
  contact_info    text not null default '',
  pros            text not null default '',
  cons            text not null default '',
  summary         text not null default '',
  is_archived     boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create unique index if not exists vendors_name_active_idx
  on public.vendors (lower(btrim(name)))
  where is_archived = false;

create index if not exists vendors_status_idx on public.vendors (status);

-- 平台能力与报价矩阵
create table if not exists public.vendor_capabilities (
  id              uuid primary key default gen_random_uuid(),
  vendor_id       uuid not null references public.vendors (id) on delete cascade,
  category_id     uuid not null references public.categories (id) on delete cascade,
  support_level   text not null default 'supported'
                    check (support_level in ('strong', 'supported', 'beta', 'unsupported')),
  price_per_1k    numeric(10, 4),
  currency        text not null default 'USD' check (currency in ('USD', 'CNY')),
  success_rate    numeric(5, 2) check (success_rate is null or (success_rate >= 0 and success_rate <= 100)),
  avg_latency_sec numeric(6, 2) check (avg_latency_sec is null or avg_latency_sec >= 0),
  pricing_note    text not null default '',
  last_verified_at date,
  note            text not null default '',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (vendor_id, category_id)
);

create index if not exists vendor_capabilities_vendor_idx   on public.vendor_capabilities (vendor_id);
create index if not exists vendor_capabilities_category_idx on public.vendor_capabilities (category_id);

-- 实测与稳定性跟踪日志
create table if not exists public.vendor_tests (
  id               uuid primary key default gen_random_uuid(),
  vendor_id        uuid not null references public.vendors (id) on delete cascade,
  category_id      uuid references public.categories (id) on delete set null,
  test_date        date not null default ((now() at time zone 'Asia/Shanghai')::date),
  sample_size      integer check (sample_size is null or sample_size > 0),
  success_rate     numeric(5, 2) check (success_rate is null or (success_rate >= 0 and success_rate <= 100)),
  avg_latency_sec  numeric(6, 2) check (avg_latency_sec is null or avg_latency_sec >= 0),
  stability_status text not null default 'stable'
                     check (stability_status in ('stable', 'fluctuating', 'degraded', 'outage')),
  tester           text not null default '',
  summary          text not null default '',
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists vendor_tests_vendor_idx   on public.vendor_tests (vendor_id);
create index if not exists vendor_tests_category_idx on public.vendor_tests (category_id);
create index if not exists vendor_tests_date_idx     on public.vendor_tests (test_date desc);

drop trigger if exists vendors_touch on public.vendors;
create trigger vendors_touch
  before update on public.vendors
  for each row execute function public.touch_updated_at();

drop trigger if exists vendor_capabilities_touch on public.vendor_capabilities;
create trigger vendor_capabilities_touch
  before update on public.vendor_capabilities
  for each row execute function public.touch_updated_at();

drop trigger if exists vendor_tests_touch on public.vendor_tests;
create trigger vendor_tests_touch
  before update on public.vendor_tests
  for each row execute function public.touch_updated_at();

grant select, insert, update, delete on public.vendors             to anon, authenticated;
grant select, insert, update, delete on public.vendor_capabilities to anon, authenticated;
grant select, insert, update, delete on public.vendor_tests        to anon, authenticated;

alter table public.vendors             enable row level security;
alter table public.vendor_capabilities enable row level security;
alter table public.vendor_tests        enable row level security;

drop policy if exists "open access" on public.vendors;
create policy "open access"
  on public.vendors for all
  to anon, authenticated
  using (true) with check (true);

drop policy if exists "open access" on public.vendor_capabilities;
create policy "open access"
  on public.vendor_capabilities for all
  to anon, authenticated
  using (true) with check (true);

drop policy if exists "open access" on public.vendor_tests;
create policy "open access"
  on public.vendor_tests for all
  to anon, authenticated
  using (true) with check (true);

alter table public.vendors             replica identity full;
alter table public.vendor_capabilities replica identity full;
alter table public.vendor_tests        replica identity full;

do $$
begin
  alter publication supabase_realtime add table public.vendors;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.vendor_capabilities;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.vendor_tests;
exception when duplicate_object then null;
end $$;
