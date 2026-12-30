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
