-- ============================================================
-- Captcha Intelligence 3.0 · 渐进式数据库升级脚本
-- 原则：完全保留原有 v2.4 表与历史数据，仅增量创建 3.0 新表与索引
-- 用法：Supabase 控制台 → SQL Editor → New query → 粘贴执行（幂等可重跑）
-- ============================================================

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------- 1. 风控厂商字典 (risk_providers) ----------
create table if not exists public.risk_providers (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  en_name     text not null default '',
  website     text not null default '',
  description text not null default '',
  is_deleted  boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------- 2. 标准验证交互类型 (challenge_types) ----------
create table if not exists public.challenge_types (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  en_name     text not null default '',
  description text not null default '',
  is_deleted  boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------- 3. 验证产品与技术体系 (verification_products) ----------
create table if not exists public.verification_products (
  id                uuid primary key default gen_random_uuid(),
  category_id       uuid references public.categories (id) on delete set null,
  risk_provider_id  uuid references public.risk_providers (id) on delete set null,
  challenge_type_id uuid references public.challenge_types (id) on delete set null,
  name              text not null,
  en_name           text not null default '',
  version_tag       text not null default '',
  capability_req    text not null default '',
  description       text not null default '',
  is_deleted        boolean not null default false,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- ---------- 4. 类型别名与同义名称 (category_aliases) ----------
create table if not exists public.category_aliases (
  id               uuid primary key default gen_random_uuid(),
  category_id      uuid not null references public.categories (id) on delete cascade,
  alias            text not null check (char_length(btrim(alias)) between 1 and 80),
  risk_provider    text not null default '',
  interaction_form text not null default '',
  en_name          text not null default '',
  is_deleted       boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create unique index if not exists category_aliases_unique_idx
  on public.category_aliases (category_id, lower(btrim(alias)))
  where is_deleted = false;

-- ---------- 5. 新验证类型发现队列 (discovery_submissions) ----------
create table if not exists public.discovery_submissions (
  id                  uuid primary key default gen_random_uuid(),
  proposed_name       text not null check (char_length(btrim(proposed_name)) between 1 and 80),
  source              text not null default 'support_feedback'
                        check (source in (
                          'support_feedback', 'sales_feedback', 'tech_discovery',
                          'site_test', 'vendor_docs', 'public_intel', 'internal_research'
                        )),
  target_website      text not null default '',
  risk_provider       text not null default '',
  interaction_form    text not null default '',
  description         text not null default '',
  screenshot_path     text,
  submitter           text not null default '',
  customer_account    text not null default '',
  reference_url       text not null default '',
  status              text not null default 'pending'
                        check (status in (
                          'pending', 'confirmed', 'classified', 'cataloged',
                          'duplicate', 'unidentified', 'unconfirmed', 'not_captcha', 'archived'
                        )),
  linked_category_id  uuid references public.categories (id) on delete set null,
  reviewer            text not null default '',
  review_note         text not null default '',
  is_deleted          boolean not null default false,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index if not exists discovery_submissions_status_idx on public.discovery_submissions (status);
create index if not exists discovery_submissions_created_idx on public.discovery_submissions (created_at desc);

-- ---------- 6. 供应商与验证能力证据档案 (evidence_records) ----------
create table if not exists public.evidence_records (
  id               uuid primary key default gen_random_uuid(),
  vendor_id        uuid references public.vendors (id) on delete cascade,
  category_id      uuid references public.categories (id) on delete set null,
  source_type      text not null default 'official_docs'
                     check (source_type in ('official_docs', 'official_support', 'internal_test', 'third_party')),
  source_url       text not null default '',
  verified_at      date not null default ((now() at time zone 'Asia/Shanghai')::date),
  verifier         text not null default '',
  product_version  text not null default '',
  verdict          text not null default 'unverified'
                     check (verdict in (
                       'official_supported', 'official_partial', 'internal_passed',
                       'internal_failed', 'unverified', 'undisclosed'
                     )),
  next_review_date date,
  summary          text not null default '',
  is_deleted       boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists evidence_records_vendor_idx on public.evidence_records (vendor_id);
create index if not exists evidence_records_cat_idx    on public.evidence_records (category_id);

-- ---------- 7. 客户档案 (customer_profiles) ----------
create table if not exists public.customer_profiles (
  id               uuid primary key default gen_random_uuid(),
  customer_account text not null unique,
  display_name     text not null default '',
  tier             text not null default 'standard' check (tier in ('vip', 'key', 'standard', 'trial')),
  monthly_volume   text not null default '',
  owner            text not null default '',
  remark           text not null default '',
  is_deleted       boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- ---------- 8. 产品决策与路线图 (roadmap_items) ----------
create table if not exists public.roadmap_items (
  id                  uuid primary key default gen_random_uuid(),
  category_id         uuid not null references public.categories (id) on delete cascade,
  status              text not null default 'evaluating'
                        check (status in (
                          'evaluating', 'tech_verify', 'decided', 'scheduled',
                          'in_progress', 'launched', 'deferred', 'wont_do', 'cancelled'
                        )),
  priority            text not null default 'pending' check (priority in ('p0', 'p1', 'p2', 'pending')),
  commercial_score    smallint check (commercial_score is null or (commercial_score between 0 and 100)),
  feasibility_score   smallint check (feasibility_score is null or (feasibility_score between 0 and 100)),
  tech_assessment     text not null default '',
  solution_approach   text not null default '',
  owner               text not null default '',
  target_version      text not null default '',
  eta_date            date,
  launched_version    text not null default '',
  launched_at         date,
  decision_maker      text not null default '',
  decision_reason     text not null default '',
  is_deleted          boolean not null default false,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create unique index if not exists roadmap_items_cat_active_idx
  on public.roadmap_items (category_id)
  where is_deleted = false;

-- ---------- 9. 决策历史记录 (decision_logs) ----------
create table if not exists public.decision_logs (
  id             uuid primary key default gen_random_uuid(),
  roadmap_id     uuid references public.roadmap_items (id) on delete cascade,
  category_id    uuid references public.categories (id) on delete set null,
  from_status    text not null default '',
  to_status      text not null default '',
  decision_maker text not null default '',
  reason         text not null default '',
  created_at     timestamptz not null default now()
);

-- ---------- 10. 关键数据审计日志 (audit_logs) ----------
create table if not exists public.audit_logs (
  id          uuid primary key default gen_random_uuid(),
  entity_type text not null,
  entity_id   text not null default '',
  entity_name text not null default '',
  action      text not null,
  actor       text not null default '',
  detail      text not null default '',
  created_at  timestamptz not null default now()
);

create index if not exists audit_logs_created_idx on public.audit_logs (created_at desc);

-- ---------- 11. 触发器、RLS 与实时同步 ----------
do $$
declare
  t text;
begin
  foreach t in array array[
    'risk_providers', 'challenge_types', 'verification_products',
    'category_aliases', 'discovery_submissions', 'evidence_records',
    'customer_profiles', 'roadmap_items'
  ] loop
    execute format('drop trigger if exists %I_touch on public.%I', t, t);
    execute format('create trigger %I_touch before update on public.%I for each row execute function public.touch_updated_at()', t, t);
  end loop;

  foreach t in array array[
    'risk_providers', 'challenge_types', 'verification_products',
    'category_aliases', 'discovery_submissions', 'evidence_records',
    'customer_profiles', 'roadmap_items', 'decision_logs', 'audit_logs'
  ] loop
    execute format('grant select, insert, update, delete on public.%I to anon, authenticated', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "open access" on public.%I', t);
    execute format('create policy "open access" on public.%I for all to anon, authenticated using (true) with check (true)', t);
    execute format('alter table public.%I replica identity full', t);
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;
