import assert from "node:assert/strict";
import test from "node:test";

import { dnaLevel, layoutStars, nearestStar, starRadius } from "./galaxy.js";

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

test("chọn sao gần con trỏ nhất, trong tầm với tính theo màn hình", () => {
  const star = (customer_id, x, y, radius = 4) => ({ customer_id, x, y, radius });
  const stars = [star(1, 100, 100), star(2, 110, 100), star(3, 300, 100, 40)];
  const at = (x, y, k = 1) => nearestStar(stars, x, y, k)?.customer_id;
  assert.equal(at(104, 100), 1);
  assert.equal(at(106, 100), 2);
  assert.equal(at(100, 121), 1);
  assert.equal(at(100, 123), undefined);
  // Phóng to bốn lần thì cùng khoảng cách trong tọa độ gốc đã thành xa gấp bốn trên màn hình.
  assert.equal(at(100, 110, 4), undefined);
  // Sao lớn hơn tầm với thì bấm vào đâu trên sao cũng trúng.
  assert.equal(at(335, 100), 3);
  assert.equal(nearestStar([], 0, 0, 1), undefined);
});

test("mức Spending DNA đối xứng quanh mặt bằng chung và có giới hạn", () => {
  assert.equal(dnaLevel(100, 100), 0);
  assert.equal(dnaLevel(400, 100), 2);
  assert.equal(dnaLevel(25, 100), -2);
  assert.equal(dnaLevel(1e9, 1), 4);
  assert.equal(dnaLevel(0, 100), -4);
  // Trung vị chung có thể bằng 0 khi hơn nửa số khách không mua nhóm hàng đó.
  assert.equal(dnaLevel(0, 0), 0);
  assert.equal(dnaLevel(5, 0), 4);
});
