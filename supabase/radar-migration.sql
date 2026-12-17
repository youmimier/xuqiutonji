-- ============================================================
-- 需求雷达（Captcha Radar）迁移脚本
-- 在 Supabase SQL Editor 执行一次即可（可重复执行）
-- 作用：给「验证码类型」补上类型数据库字段，给「需求记录」补上提交字段，新增投票表
-- ============================================================

-- 1) 验证类型数据库字段
alter table public.categories add column if not exists category       text not null default '其他';
alter table public.categories add column if not exists support_status text not null default 'unsupported';
alter table public.categories add column if not exists priority       text not null default 'pending';
alter table public.categories add column if not exists tech_status    text not null default 'not_evaluated';
alter table public.categories add column if not exists product_status text not null default 'unplanned';
alter table public.categories add column if not exists description    text not null default '';

-- 2) 需求提交补充字段
alter table public.records add column if not exists website      text not null default '';
alter table public.records add column if not exists scenario     text not null default '';
alter table public.records add column if not exists contact      text not null default '';
alter table public.records add column if not exists submitter_id text not null default '';

-- 3) 投票表（每个浏览器对每个类型只能投一票）
create table if not exists public.type_votes (
  id          uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories (id) on delete cascade,
  voter_id    text not null,
  created_at  timestamptz not null default now(),
  unique (category_id, voter_id)
);

create index if not exists type_votes_category_idx on public.type_votes (category_id);

-- 权限 + 行级安全（与现有开放访问模式一致）
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.type_votes to anon, authenticated;

alter table public.type_votes enable row level security;

drop policy if exists "open access" on public.type_votes;
create policy "open access"
  on public.type_votes for all
  to anon, authenticated
  using (true) with check (true);

-- 实时同步
alter table public.type_votes replica identity full;

do $$
begin
  alter publication supabase_realtime add table public.type_votes;
exception when duplicate_object then null;
end $$;

-- 4) 回填：按现有需求记录的处理结果推断「当前支持状态」
update public.categories c
set support_status = case
  when exists (select 1 from public.records r where r.category_id = c.id and r.result = 'supported') then 'supported'
  when exists (select 1 from public.records r where r.category_id = c.id and r.result = 'pending')   then 'evaluating'
  else 'unsupported'
end
where c.support_status = 'unsupported';

-- 5) 回填：已知验证码类型的分类
update public.categories
set category = '行为验证'
where category = '其他'
  and name in ('谷歌手势验证', '轨迹绘制验证码类型', '长按式人机验证');

update public.categories
set category = '图像验证'
where category = '其他'
  and name in ('文字点选验证', '滑块类图像验证', '拼图类验证', '3D混合图文验证', '拖拽类图文验证', '二维码人机验证', '图标点选式验证');
