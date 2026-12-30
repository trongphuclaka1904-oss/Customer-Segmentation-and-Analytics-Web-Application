import { ArrowLeft, History, Orbit, RotateCcw, UserPlus } from "lucide-react";
import { useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";

import { createCustomer, getCustomer, previewCluster } from "../api/client.js";
import {
  PageHeader, SegmentTag, SuccessMessage, VersionSelect,
} from "../components/common.jsx";
import { CustomerLookup, Fit } from "../components/customer.jsx";
import { GalaxyMap } from "../components/GalaxyMap.jsx";
import { FeatureIcon } from "../components/icons.jsx";
import { DnaChart } from "../components/SpendingDna.jsx";
import { AsyncView, Empty, ErrorBox } from "../components/status.jsx";
import { FEATURES, segmentColor, segmentLabel } from "../lib/domain.js";
import { formatNumber, formatRatio, parseCustomerId, readSpend } from "../lib/format.js";
import { DNA_LIMIT, dnaLevel, spendAt } from "../lib/galaxy.js";
import { createKeyKeeper } from "../lib/idempotency.js";
import { useApi } from "../lib/useApi.js";
import { useSegmentMap } from "../lib/useSegmentMap.js";
import { useThrottled } from "../lib/useThrottled.js";
import { useVersions } from "../lib/versions.jsx";

const bySpend = (valueOf) => Object.fromEntries(FEATURES.map(({ key }) => [key, valueOf(key)]));

/** Một khoản chi: kéo thanh trượt để thử nhanh, hoặc gõ thẳng con số. */
function SpendControl({ feature: { key, label }, text, amount, baseline, error, onChange }) {
  const ratio = baseline > 0 ? formatRatio(amount / baseline) : null;
  // Khi mặt bằng chung bằng 0, thanh trượt không có mốc để nhân nên tạm lấy mốc 1.
  const scale = baseline || 1;
  return (
    <div className="spend-control">
      <div>
        <label htmlFor={key}>
          <FeatureIcon name={key} />
          {label}
        </label>
        <input
          id={key}
          inputMode="numeric"
          autoComplete="off"
          value={text}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${key}-error` : undefined}
          onChange={(event) => onChange(key, event.target.value)}
          onBlur={() => !error && onChange(key, formatNumber(amount))}
        />
      </div>
      <div>
        <input
          type="range"
          min={-DNA_LIMIT}
          max={DNA_LIMIT}
          step="0.05"
          aria-label={`Thanh trượt ${label}`}
          aria-valuetext={`${formatNumber(amount)}${ratio ? `, ${ratio} mặt bằng chung` : ""}`}
          value={dnaLevel(amount, scale)}
          onChange={(event) => onChange(key, formatNumber(spendAt(event.target.valueAsNumber, scale)))}
        />
        {ratio && (
          <span className="hint" aria-hidden="true">
            {ratio}
          </span>
        )}
      </div>
      {error && (
        <p id={`${key}-error`} className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}

/** Lưu bộ số đang thử thành khách thật. Máy chủ tự gán lại, không dùng kết quả thử. */
function SaveBox({ spend, valid, version }) {
  const { active, showAssigned } = useVersions();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(null);
  const box = useRef(null);
  const [keeper] = useState(createKeyKeeper);

  async function save() {
    const body = { ...spend, assign_segment: true };
    setSending(true);
    setError(null);
    try {
      const { customer_id: id, assignment } = await createCustomer(body, keeper.keyFor(body));
      keeper.succeeded();
      setSaved({ id, spend, assignment });
      showAssigned(assignment.model_version);
      // Nút vừa bấm sắp biến mất, nên đưa tiêu điểm tới thông báo.
      box.current.focus();
    } catch (failure) {
      setError(failure);
    } finally {
      setSending(false);
    }
  }

  // Đổi số khác thì đó là một khách khác, nên thông báo cũ không còn đúng nữa.
  const done = saved?.spend === spend ? saved : null;
  const canSave = active?.version === version;
  return (
    <div className="save-box" ref={box} tabIndex={-1}>
      <SuccessMessage>
        {done &&
          `Đã lưu thành khách ${done.id}, thuộc ${segmentLabel(done.assignment.segment_id, done.assignment.segment_name)}.`}
      </SuccessMessage>
      {error && <ErrorBox error={error} />}
      {error?.status === 0 && <p>Bấm lưu lại sẽ không tạo khách trùng.</p>}
      {done ? (
        <>
          <Link className="button" to={`/galaxy?customer=${done.id}`}>
            <Orbit size={18} aria-hidden="true" />
            Xem trên Galaxy
          </Link>
          <Link className="button" to="/history">
            <History size={18} aria-hidden="true" />
            Xem lịch sử
          </Link>
        </>
      ) : canSave ? (
        <>
          <button type="button" className="primary" disabled={!valid || sending} onClick={save}>
            <UserPlus size={18} aria-hidden="true" />
            {sending ? "Đang lưu…" : "Lưu thành khách thật"}
          </button>
          <p className="hint">Khách đã lưu được tính vào mọi thống kê.</p>
        </>
      ) : (
        <p className="hint">
          Khách mới luôn được gán bằng phiên bản đang dùng. Muốn lưu thì chuyển về phiên bản đó.
        </p>
      )}
    </div>
  );
}

/** Khách có sẵn đổi mức chi thì có chuyển cụm không. */
function Move({ customer, prediction }) {
  if (!customer?.assignment) return null;
  const { segment_id: id, segment_name: name } = customer.assignment;
  if (id === prediction.segment_id) return <p>Vẫn cùng cụm với khách {customer.id} hiện nay.</p>;
  return (
    <p>
      Khách {customer.id} hiện thuộc <strong>{segmentLabel(id, name)}</strong>, chi như thế này sẽ
      sang cụm khác.
    </p>
  );
}

function Lab({ customer, summary, visualization }) {
  const { model_version: version, overall_median: baseline, segments } = summary;
  const [initial] = useState(() =>
    bySpend((key) => (customer ? customer[key] : Math.round(baseline[key]))),
  );
  // `texts` là chữ trong ô nhập, `spend` là bộ số hợp lệ gần nhất.
  const [texts, setTexts] = useState(() => bySpend((key) => formatNumber(initial[key])));
  const [spend, setSpend] = useState(initial);
  const errors = bySpend((key) => readSpend(texts[key]).error);

  const sent = useThrottled(spend, 100);
  const query = useApi((signal) => previewCluster(sent, version, signal), [sent, version]);
  const prediction = query.data;
  const segment = segments.find((item) => item.segment_id === prediction?.segment_id);
  const total = FEATURES.reduce((sum, { key }) => sum + spend[key], 0);

  function change(key, text) {
    setTexts((previous) => ({ ...previous, [key]: text }));
    const { amount } = readSpend(text);
    if (amount === null) return;
    // Giữ nguyên bộ số cũ khi giá trị không đổi, để không gọi API thừa.
    setSpend((previous) => (previous[key] === amount ? previous : { ...previous, [key]: amount }));
  }

  function reset() {
    setTexts(bySpend((key) => formatNumber(initial[key])));
    setSpend(initial);
  }

  return (
    <div className="what-if">
      <figure className="galaxy-figure">
        <GalaxyMap
          segments={segments}
          points={visualization.points}
          label={`Bản đồ ${formatNumber(visualization.points.length)} khách hàng và một khách giả định`}
          selectedId={customer?.id}
          ghost={prediction && { ...prediction, total_spend: total }}
        />
        <figcaption className="hint">
          Ngôi sao viền đứt là khách giả định.
          {customer?.assignment && ` Vòng liền nét là khách ${customer.id} hiện nay.`}
        </figcaption>
      </figure>

      <section className="panel spend-panel">
        <div className="section-title">
          <h2>Tổng chi {formatNumber(total)}</h2>
          <button type="button" className="quiet" disabled={spend === initial} onClick={reset}>
            <RotateCcw size={18} aria-hidden="true" />
            Đặt lại
          </button>
          <p>Giữa thanh trượt là mặt bằng chung, hai đầu là 0 và ×16.</p>
        </div>
        <div className="spend-grid">
          {FEATURES.map((feature) => (
            <SpendControl
              key={feature.key}
              feature={feature}
              text={texts[feature.key]}
              amount={spend[feature.key]}
              baseline={baseline[feature.key]}
              error={errors[feature.key]}
              onChange={change}
            />
          ))}
        </div>
      </section>

      <section className="panel galaxy-panel" aria-busy={query.loading || sent !== spend}>
        <h2>Kết quả dự đoán</h2>
        {query.error && <ErrorBox error={query.error} onRetry={query.reload} />}
        {/* Chỉ mờ đi khi máy chủ trả lời chậm, để kéo bình thường không bị nhấp nháy. */}
        <div className={query.loading ? "late" : undefined}>
          <p role="status">
            {prediction && (
              <SegmentTag id={prediction.segment_id} name={prediction.segment_name} />
            )}
          </p>
          {prediction && (
            <>
              <Fit customer={prediction} />
              <Move customer={customer} prediction={prediction} />
              <DnaChart
                label="Khách giả định"
                description="Số liệu nằm ở các ô nhập khoản chi."
                values={spend}
                reference={segment?.median_spend}
                baseline={baseline}
                color={segmentColor(prediction.segment_id)}
              />
            </>
          )}
        </div>
        <SaveBox
          spend={spend}
          valid={Object.values(errors).every((error) => error === null)}
          version={version}
        />
      </section>
    </div>
  );
}

function WhatIf({ customerId, summary, visualization }) {
  const start = useApi(
    async (signal) => ({
      customer:
        customerId === null ? null : await getCustomer(customerId, summary.model_version, signal),
    }),
    [customerId, summary.model_version],
  );
  if (summary.assigned_customer_count === 0) {
    return (
      <Empty>
        <p>Phiên bản này chưa có khách nào được gán cụm, nên chưa có mặt bằng chung để so sánh.</p>
        <Link className="button" to="/customers">
          Mở danh sách khách hàng
        </Link>
      </Empty>
    );
  }
  return (
    <AsyncView query={start}>
      {({ customer }) => (
        <Lab
          key={customer?.id ?? "median"}
          customer={customer}
          summary={summary}
          visualization={visualization}
        />
      )}
    </AsyncView>
  );
}

export default function WhatIfPage() {
  const { name } = useVersions();
  const [search, setSearch] = useSearchParams();
  const customerId = parseCustomerId(search.get("customer"));
  const query = useSegmentMap(name);
  return (
    <div className="night night-page">
      <Link className="back" to={customerId === null ? "/galaxy" : `/galaxy?customer=${customerId}`}>
        <ArrowLeft size={18} aria-hidden="true" />
        Galaxy
      </Link>
      <PageHeader
        title="What-If"
        question={
          customerId === null
            ? "Khách chi như thế này sẽ thuộc cụm nào?"
            : `Nếu khách ${customerId} chi khác đi thì sao?`
        }
      >
        <div className="header-tools">
          <CustomerLookup
            label="Bắt đầu từ mã khách"
            onFind={(id) => setSearch({ customer: id })}
          />
          <VersionSelect />
        </div>
      </PageHeader>
      <AsyncView query={query}>
        {(data) => <WhatIf customerId={customerId} {...data} />}
      </AsyncView>
    </div>
  );
}
