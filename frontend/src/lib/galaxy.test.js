import assert from "node:assert/strict";
import test from "node:test";

import {
  dnaLevel, keepInside, layoutStars, nearestStar, parseTrialK, spendAt, starPlacer, starRadius,
  withTrial,
} from "./galaxy.js";

const point = (pc1, pc2, total_spend = 100) => ({ pc1, pc2, total_spend });
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

test("bố cục giữ đúng tỷ lệ khoảng cách, nằm trong khung và chừa chỗ cho nút phóng to", () => {
  const stars = layoutStars([point(0, 0), point(4, 0), point(0, 3), point(-6, 1)], 1000, 400);
  // Khoảng cách gốc là 4, 3 và 5.
  const unit = distance(stars[0], stars[1]) / 4;
  assert.ok(Math.abs(distance(stars[0], stars[2]) / 3 - unit) < 1e-9);
  assert.ok(Math.abs(distance(stars[1], stars[2]) / 5 - unit) < 1e-9);
  for (const { x, y } of stars) {
    assert.ok(x >= 32 && x <= 912 && y >= 32 && y <= 368);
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
  assert.deepEqual([only.x, only.y], [122, 100]);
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

test("khách giả định dùng đúng tỷ lệ của bản đồ và không làm sao khác dời chỗ", () => {
  const points = [point(0, 0), point(4, 0), point(0, 3)];
  const place = starPlacer(points, 1000, 400);
  const before = layoutStars(points, 1000, 400);
  assert.deepEqual(place(points[1]), before[1]);
  const far = place(point(40, 1));
  const inside = keepInside(far, 1000, 400);
  assert.ok(far.x > 1000 && inside.x === 920 && inside.y === far.y && inside.outside);
  assert.equal(keepInside(before[0], 1000, 400).outside, false);
  assert.deepEqual(points.map(place), before);
});

test("thanh trượt đổi qua lại đúng với mức Spending DNA", () => {
  assert.equal(spendAt(0, 8000), 8000);
  assert.equal(spendAt(2, 8000), 32000);
  assert.equal(spendAt(-1, 8000), 4000);
  assert.equal(spendAt(-4, 8000), 0);
  assert.equal(spendAt(4, 2e9), 2_147_483_647);
  for (const level of [-3.95, -1.2, 0.35, 3.9]) {
    assert.ok(Math.abs(dnaLevel(spendAt(level, 8000), 8000) - level) < 0.01);
  }
});

test("thử đổi K chỉ đổi nhóm, không đổi vị trí và cỡ sao", () => {
  const points = [
    { customer_id: 7, segment_id: 0, pc1: 0, pc2: 0, total_spend: 10 },
    { customer_id: 9, segment_id: 2, pc1: 4, pc2: 1, total_spend: 90 },
  ];
  const trial = {
    segments: [{ segment_id: 0, name: null, count: 1 }, { segment_id: 1, name: null, count: 1 }],
    points: [{ customer_id: 9, segment_id: 0 }, { customer_id: 7, segment_id: 1 }],
  };
  const shown = withTrial(points, trial);
  assert.deepEqual(shown.segments.map((item) => item.name), ["Nhóm thử A", "Nhóm thử B"]);
  assert.deepEqual(shown.points.map((point) => point.segment_id), [1, 0]);
  const place = (list) => layoutStars(list, 900, 500).map(({ x, y, radius }) => [x, y, radius]);
  assert.deepEqual(place(shown.points), place(points));
  assert.equal(points[0].segment_id, 0);
});

test("K trên địa chỉ trang chỉ nhận từ 2 đến 5", () => {
  assert.deepEqual(["2", "5"].map(parseTrialK), [2, 5]);
  for (const text of [null, "", "1", "6", "3.0", "03", "abc"]) assert.equal(parseTrialK(text), null);
});
