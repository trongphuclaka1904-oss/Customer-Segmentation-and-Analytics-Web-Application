import assert from "node:assert/strict";
import test from "node:test";

import { layoutStars, starRadius } from "./galaxy.js";

const point = (pc1, pc2, total_spend = 100) => ({ pc1, pc2, total_spend });
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

test("bố cục giữ đúng tỷ lệ khoảng cách và nằm trong khung", () => {
  const stars = layoutStars([point(0, 0), point(4, 0), point(0, 3), point(-6, 1)], 1000, 400);
  // Khoảng cách gốc là 4, 3 và 5.
  const unit = distance(stars[0], stars[1]) / 4;
  assert.ok(Math.abs(distance(stars[0], stars[2]) / 3 - unit) < 1e-9);
  assert.ok(Math.abs(distance(stars[1], stars[2]) / 5 - unit) < 1e-9);
  for (const { x, y } of stars) {
    assert.ok(x >= 32 && x <= 968 && y >= 32 && y <= 368);
  }
});

test("PC1 tăng sang phải, PC2 tăng lên trên", () => {
  const [origin, right, up] = layoutStars([point(0, 0), point(1, 0), point(0, 1)], 500, 500);
  assert.ok(right.x > origin.x && right.y === origin.y);
  assert.ok(up.y < origin.y && up.x === origin.x);
});

test("không có khách, một khách và các khách trùng vị trí đều vẽ được", () => {
  assert.deepEqual(layoutStars([], 300, 300), []);
  const [only] = layoutStars([point(7, -2)], 300, 200);
  assert.deepEqual([only.x, only.y], [150, 100]);
  const same = layoutStars([point(1, 1), point(1, 1)], 300, 200);
  assert.ok(same.every(({ x, y }) => Number.isFinite(x) && Number.isFinite(y)));
});

test("diện tích sao tỷ lệ với tổng chi, có giới hạn hai đầu", () => {
  const ratio = starRadius(200, 100) / starRadius(100, 100);
  assert.ok(Math.abs(ratio ** 2 - 2) < 1e-9);
  assert.ok(starRadius(0, 100) > 0);
  assert.equal(starRadius(1e10, 100), starRadius(1e9, 100));
  assert.ok(Number.isFinite(starRadius(0, 0)));
});
