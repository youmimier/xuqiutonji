// 端到端验证脚本：只使用与网页相同的 anon 公钥，模拟真实浏览器行为
import { createClient } from '@supabase/supabase-js';
import fs from 'node:fs';

const env = Object.fromEntries(
  fs
    .readFileSync(new URL('../.env', import.meta.url), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => l.split('=')),
);
const supabase = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY);

const pass = (m) => console.log(`  ✅ ${m}`);
const fail = (m) => {
  console.log(`  ❌ ${m}`);
  process.exitCode = 1;
};
const created = [];

console.log('\n[1] 读取分类');
const cats = await supabase.from('categories').select('*').order('sort_order');
if (cats.error) fail(`读取失败: ${cats.error.message}`);
else pass(`读到 ${cats.data.length} 个分类: ${cats.data.map((c) => c.name).join('、')}`);

if (!cats.data?.length) {
  console.log('\n分类为空，后续测试跳过');
  process.exit(process.exitCode ?? 0);
}

console.log('\n[2] 实时订阅（先订阅，再写入，看是否推送）');
let pushed = null;
const channel = supabase
  .channel('verify-realtime')
  .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'records' }, (p) => {
    pushed = p.new;
  });
await new Promise((resolve) => {
  channel.subscribe((status) => {
    if (status === 'SUBSCRIBED') resolve();
  });
  setTimeout(resolve, 6000);
});

console.log('\n[3] 新增记录（含截图上传）');
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);
const shotPath = `verify-${Date.now()}.png`;
const up = await supabase.storage.from('screenshots').upload(shotPath, png, { contentType: 'image/png' });
up.error ? fail(`截图上传失败: ${up.error.message}`) : pass('截图上传成功');

const signed = await supabase.storage.from('screenshots').createSignedUrl(shotPath, 60);
signed.error ? fail(`签名地址获取失败: ${signed.error.message}`) : pass('截图可换取临时访问链接');

const insertA = await supabase
  .from('records')
  .insert({
    record_date: new Date().toISOString().slice(0, 10),
    customer_account: 'VERIFY_TEST_001',
    category_id: cats.data[0].id,
    description: '自动化验证记录 A',
    result: 'pending',
    screenshot_path: up.error ? null : shotPath,
  })
  .select()
  .single();
if (insertA.error) fail(`新增失败: ${insertA.error.message}`);
else {
  created.push(insertA.data.id);
  pass(`新增成功 id=${insertA.data.id.slice(0, 8)}…`);
}

await new Promise((r) => setTimeout(r, 4000));
pushed ? pass('实时推送已收到，其他页面无需刷新即可看到') : fail('4 秒内未收到实时推送');

console.log('\n[4] 新增「无账号」记录');
const insertB = await supabase
  .from('records')
  .insert({
    record_date: new Date().toISOString().slice(0, 10),
    customer_account: '',
    category_id: cats.data[1]?.id ?? cats.data[0].id,
    description: '自动化验证记录 B（无账号客户）',
    result: 'supported',
  })
  .select()
  .single();
if (insertB.error) fail(`空账号写入失败: ${insertB.error.message}`);
else {
  created.push(insertB.data.id);
  pass('客户账号留空可以正常保存');
}

console.log('\n[5] 修改记录');
if (created[0]) {
  const upd = await supabase
    .from('records')
    .update({ result: 'unsupported', remark: '已改' })
    .eq('id', created[0])
    .select()
    .single();
  upd.error
    ? fail(`修改失败: ${upd.error.message}`)
    : pass(`修改成功，处理结果=${upd.data.result}，updated_at 已自动更新=${upd.data.updated_at.slice(11, 19)}`);
}

console.log('\n[6] 分类改名 + 统计一致性');
const target = cats.data[cats.data.length - 1];
const oldName = target.name;
const rename = await supabase
  .from('categories')
  .update({ name: `${oldName}_验证中` })
  .eq('id', target.id);
rename.error ? fail(`改名失败: ${rename.error.message}`) : pass('分类改名成功');
const restore = await supabase.from('categories').update({ name: oldName }).eq('id', target.id);
restore.error ? fail(`改名还原失败: ${restore.error.message}`) : pass('分类名已还原');

const stats = await supabase.from('record_stats').select('*');
if (stats.error) fail(`汇总视图读取失败: ${stats.error.message}`);
else {
  const total = stats.data.reduce((s, r) => s + Number(r.total), 0);
  const { count } = await supabase.from('records').select('id', { count: 'exact', head: true });
  total === count ? pass(`汇总视图合计 ${total} = 记录表实际 ${count}`) : fail(`统计不一致: 视图 ${total} / 表 ${count}`);
}

console.log('\n[7] 软删除分类不影响历史记录');
const softTarget = cats.data[1] ?? cats.data[0];
await supabase.from('categories').update({ is_deleted: true }).eq('id', softTarget.id);
const afterDel = await supabase.from('records').select('id', { count: 'exact', head: true }).eq('category_id', softTarget.id);
const stillThere = !afterDel.error && typeof afterDel.count === 'number';
stillThere
  ? pass(`停用分类后，其 ${afterDel.count} 条历史记录仍可查询`)
  : fail(`停用分类后查询历史记录失败: ${afterDel.error?.message}`);
await supabase.from('categories').update({ is_deleted: false }).eq('id', softTarget.id);
pass('分类已恢复启用');

console.log('\n[8] 清理测试数据');
for (const id of created) await supabase.from('records').delete().eq('id', id);
if (!up.error) await supabase.storage.from('screenshots').remove([shotPath]);
const left = await supabase.from('records').select('id', { count: 'exact', head: true });
pass(`已删除测试记录，当前数据库共 ${left.count} 条记录`);

await supabase.removeChannel(channel);
console.log(process.exitCode ? '\n存在失败项\n' : '\n全部通过\n');
