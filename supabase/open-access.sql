-- ============================================================
-- 开放访问模式：无需登录，任何打开网页的人都可以查看和录入
-- 适用于项目初始建表时使用了登录限制策略的情况。
-- 在 Supabase SQL Editor 中执行一次即可（可重复执行）。
-- ============================================================

-- 1) 授权 anon 角色
grant usage on schema public to anon;
grant select, insert, update, delete on public.categories to anon;
grant select, insert, update, delete on public.records    to anon;
grant select on public.record_stats to anon;

-- 2) 允许匿名读写数据表
drop policy if exists "open access" on public.categories;
create policy "open access"
  on public.categories for all
  to anon, authenticated
  using (true) with check (true);

drop policy if exists "open access" on public.records;
create policy "open access"
  on public.records for all
  to anon, authenticated
  using (true) with check (true);

-- 3) 允许匿名读写截图
drop policy if exists "screenshots anon read"   on storage.objects;
drop policy if exists "screenshots anon write"  on storage.objects;
drop policy if exists "screenshots anon update" on storage.objects;
drop policy if exists "screenshots anon delete" on storage.objects;

create policy "screenshots anon read"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'screenshots');

create policy "screenshots anon write"
  on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'screenshots');

create policy "screenshots anon update"
  on storage.objects for update to anon, authenticated
  using (bucket_id = 'screenshots') with check (bucket_id = 'screenshots');

create policy "screenshots anon delete"
  on storage.objects for delete to anon, authenticated
  using (bucket_id = 'screenshots');

-- 4) 客户账号允许留空（部分客户没有账号）
alter table public.records alter column customer_account drop not null;
alter table public.records alter column customer_account set default '';
alter table public.records drop constraint if exists records_customer_account_check;

-- 5) 实时同步对匿名连接同样生效（表已在 supabase_realtime 发布中）
alter table public.records    replica identity full;
alter table public.categories replica identity full;
