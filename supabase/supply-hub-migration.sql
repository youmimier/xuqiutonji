-- ============================================================
-- 验证码供应链情报中心（CAPTCHA Intelligence Hub）· 数据库升级脚本
-- 用法：Supabase 控制台 → SQL Editor → 新建查询 → 粘贴执行（可重复执行，不影响原有需求数据）
-- ============================================================

-- ---------- 1. 上游平台 / 供应商档案 ----------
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

-- ---------- 2. 平台能力与报价矩阵（关联 categories 与 vendors）----------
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

-- ---------- 3. 实测与稳定性跟踪日志 ----------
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

-- ---------- 4. updated_at 自动维护 ----------
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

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

-- ---------- 5. 权限与行级安全（与现有内部公开模式保持一致）----------
grant usage on schema public to anon, authenticated;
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

-- ---------- 6. 实时同步 ----------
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
