// Chạy bằng: npm test --prefix frontend
import assert from "node:assert/strict";
import test from "node:test";

import { compareSpend, FEATURES } from "./domain.js";
import { formatNumber, parseSpend } from "./format.js";
import { createKeyKeeper } from "./idempotency.js";

test("parseSpend nhận số nguyên và dấu phân cách hàng nghìn", () => {
  assert.equal(parseSpend("0"), 0);
  assert.equal(parseSpend(" 1200 "), 1200);
  assert.equal(parseSpend("1.200"), 1200);
  assert.equal(parseSpend("1,234,567"), 1234567);
  assert.equal(parseSpend("12 000"), 12000);
});

test("parseSpend từ chối giá trị mơ hồ thay vì đoán", () => {
  for (const text of ["", "1.5", "1,50", "-5", "1e3", "abc", "1.2000"]) {
    assert.equal(parseSpend(text), null, text);
  }
});

test("gửi lại sau lỗi dùng khóa cũ, nội dung khác dùng khóa mới", () => {
  let count = 0;
  const keeper = createKeyKeeper(() => `key-${++count}`);
  assert.equal(keeper.keyFor({ milk: 1 }), "key-1");
  assert.equal(keeper.keyFor({ milk: 1 }), "key-1");
  assert.equal(keeper.keyFor({ milk: 2 }), "key-2");
  keeper.succeeded();
  assert.equal(keeper.keyFor({ milk: 2 }), "key-3");
});

test("compareSpend xếp nhóm chênh nhiều nhất lên đầu và bỏ qua mốc bằng 0", () => {
  const baseline = Object.fromEntries(FEATURES.map(({ key }) => [key, 100]));
  const values = { ...baseline, milk: 300, grocery: 200, frozen: 10, fresh: 110 };
  const { higher, lower } = compareSpend(values, { ...baseline, delicassen: 0 });
  assert.deepEqual(higher.map((item) => item.key), ["milk", "grocery"]);
  assert.deepEqual(lower.map((item) => item.key), ["frozen"]);
});

test("giá trị trống hiển thị gạch ngang, số 0 vẫn là 0", () => {
  assert.equal(formatNumber(null), "–");
  assert.equal(formatNumber(0), "0");
});
