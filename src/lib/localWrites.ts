/**
 * 记录「这条数据是本页面刚提交的」。
 * 因为网页没有登录身份，无法靠用户字段区分，只能靠 id 预先登记：
 * 新增时由前端生成 id 并登记，Realtime 回推同一条数据时即可识别为自己提交的。
 */
const TTL = 60_000;
const mine = new Map<string, number>();

export function markLocalWrite(id: string) {
  mine.set(id, Date.now());
  window.setTimeout(() => mine.delete(id), TTL);
}

export function unmarkLocalWrite(id: string) {
  mine.delete(id);
}

/** 取出并清除标记；返回该 id 是否由本页面发起 */
export function consumeLocalWrite(id: string): boolean {
  if (!mine.has(id)) return false;
  mine.delete(id);
  return true;
}
