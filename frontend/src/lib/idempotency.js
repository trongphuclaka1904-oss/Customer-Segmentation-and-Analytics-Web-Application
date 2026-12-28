/**
 * Cấp Idempotency-Key cho thao tác ghi.
 *
 * Gửi lại đúng nội dung vừa thất bại thì dùng lại khóa cũ, vì lần trước có thể đã lưu xong mà
 * phản hồi bị mất. Nội dung khác, hoặc lần trước đã thành công, là thao tác mới nên có khóa mới.
 */
export function createKeyKeeper(newKey = () => crypto.randomUUID()) {
  let pending = null;
  return {
    keyFor(body) {
      const content = JSON.stringify(body);
      if (pending?.content !== content) pending = { content, key: newKey() };
      return pending.key;
    },
    succeeded() {
      pending = null;
    },
  };
}
