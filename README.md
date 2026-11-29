# 客户需求实时统计系统

公司内部使用的客户需求统一管理平台。全部数据存放在 Supabase（PostgreSQL）云端，
多人共用同一个数据库，新增 / 修改 / 删除后其他在线的同事无需刷新即可看到。

- 前端：React 18 + TypeScript + Vite + Tailwind CSS 4
- 图表：ECharts
- 数据库 / 实时同步 / 登录：Supabase（PostgreSQL + Realtime + Auth + Storage）

## 功能

| 模块 | 说明 |
| --- | --- |
| 数据总览 | 需求总数、今日新增、分类总数三张统计卡；类型占比饼图 + 数量排名柱状图；支持今日 / 最近7天 / 最近30天 / 全部时间切换 |
| 需求记录 | 新增、修改、删除、查看；按客户账号 / 日期区间 / 需求类型 / 处理结果筛选；支持上传验证截图 |
| 分类管理 | 新增、重命名、删除分类；删除为软删除，历史记录不丢失，可恢复 |

所有统计数字和图表均由数据库真实数据实时计算，没有任何模拟数据。

## 一、数据库准备（一次性，约 3 分钟）

1. 打开 <https://supabase.com> 注册 / 登录，点 **New project**，区域选 **Singapore**，设置数据库密码。
2. 项目就绪后，左侧 **SQL Editor** → **New query**，把本仓库 `supabase/schema.sql` 全文粘贴进去并 **Run**。
   脚本会创建表、索引、行级安全策略、实时同步发布、截图存储桶，并写入 5 个初始分类。
3. 左侧 **Project Settings → API**，记下：
   - `Project URL` → 填入 `VITE_SUPABASE_URL`
   - `anon public` key → 填入 `VITE_SUPABASE_ANON_KEY`
4. **Authentication → Sign In / Providers**：确认 Email 已开启；建议关闭 **Enable sign ups**
   （只允许管理员开号，外部无法自助注册）。
5. **Authentication → Users → Add user**，为每位同事创建邮箱 + 密码账号。

> anon key 是设计为公开的客户端密钥，数据安全由行级安全策略（RLS）保证：
> 未登录用户连一条记录都读不到。

## 二、本地开发

```bash
cp .env.example .env      # 填入上面两个值
npm install
npm run dev               # http://localhost:5173
```

## 三、部署到 GitHub Pages

```bash
./deploy.sh youmimier/xuqiutonji
```

脚本会以 `/xuqiutonji/` 为 base 构建，并把 `dist/` 推到 `gh-pages` 分支。
首次部署后到仓库 **Settings → Pages**，Source 选择 `gh-pages` 分支 `/ (root)`，稍等 1 分钟即可访问：

```
https://<用户名>.github.io/xuqiutonji/
```

> 免费账号的 Pages 只能从 public 仓库构建，因此仓库需设为 public。
> 源码公开不影响数据安全：数据库访问全部受 Supabase 登录与 RLS 保护。

## 四、日常使用

- **数据总览**：顶部切换时间范围，卡片与图表同步刷新。
- **需求记录**：右上角「新增需求」录入；表格内可编辑 / 删除；筛选栏支持账号模糊搜索与日期区间。
- **分类管理**：直接输入名称新增。新增后所有同事的录入下拉框和统计图表自动出现新分类。
  删除分类只是停用，历史记录保留并可继续查询统计，误删可在「已停用的分类」中恢复。

## 五、数据说明

- `record_date` 为业务日期，可手工修改；`created_at` / `created_by_email` 由数据库自动记录。
- 截图存放在私有存储桶 `screenshots`，前端按需换取 1 小时有效的签名链接。
- 右上角「实时同步」徽标显示最近一次同步时间；WebSocket 断开时自动重连并补拉数据。

## 六、目录结构

```
src/
  lib/          supabase 客户端、全局数据 store（含 Realtime 订阅）、类型定义
  components/   Layout、Modal、EChart、RecordForm、Screenshot
  pages/        Dashboard（数据总览）、Records（需求记录）、Categories（分类管理）
supabase/
  schema.sql    数据库初始化脚本
```
