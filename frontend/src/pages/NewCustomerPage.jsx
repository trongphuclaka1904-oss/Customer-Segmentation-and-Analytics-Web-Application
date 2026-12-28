import { ArrowRight, CircleCheck, UserPlus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";

import { createCustomer } from "../api/client.js";
import { PageHeader, SegmentMark, segmentStyle } from "../components/common.jsx";
import { FeatureIcon } from "../components/icons.jsx";
import { ErrorBox, Warning } from "../components/status.jsx";
import { CHANNELS, FEATURES, MAX_SPEND, REGIONS, segmentLabel } from "../lib/domain.js";
import { formatDecimal, formatNumber, parseSpend } from "../lib/format.js";
import { createKeyKeeper } from "../lib/idempotency.js";
import { useVersions } from "../lib/versions.jsx";

const EMPTY = {
  ...Object.fromEntries(FEATURES.map(({ key }) => [key, ""])),
  channel: "",
  region: "",
};
const FIELD_ORDER = Object.keys(EMPTY);

/** Đổi nội dung form thành body gửi API, kèm lỗi theo từng trường. */
function readForm(values) {
  const body = {};
  const errors = {};
  for (const { key } of FEATURES) {
    const amount = parseSpend(values[key]);
    if (values[key].trim() === "") errors[key] = "Hãy nhập số tiền, nhập 0 nếu không mua.";
    else if (amount === null) errors[key] = "Phải là số nguyên từ 0 trở lên, ví dụ 1200.";
    else if (amount > MAX_SPEND) errors[key] = `Không được vượt quá ${formatNumber(MAX_SPEND)}.`;
    else body[key] = amount;
  }
  for (const key of ["channel", "region"]) {
    if (values[key] !== "") body[key] = Number(values[key]);
  }
  return { body, errors };
}

function Field({ name, label, error, children }) {
  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      {children({
        id: name,
        name,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": error ? `${name}-error` : undefined,
      })}
      {error && (
        <p id={`${name}-error`} className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}

function Result({ result, onReset }) {
  const { customer_id: id, assignment } = result;
  const heading = useRef(null);
  useEffect(() => heading.current.focus(), []);
  return (
    <section
      className="segment-card result"
      style={assignment ? segmentStyle(assignment.segment_id) : undefined}
    >
      <p className="fit">
        <CircleCheck size={20} aria-hidden="true" />
        Đã lưu khách {id}
      </p>
      <h2 ref={heading} tabIndex={-1}>
        {assignment ? (
          <>
            <SegmentMark id={assignment.segment_id} />
            {segmentLabel(assignment.segment_id, assignment.segment_name)}
          </>
        ) : (
          "Khách chưa được gán cụm"
        )}
      </h2>
      {assignment ? (
        <p>
          Đây là cụm gần khách này nhất, cách tâm {formatDecimal(assignment.distance_to_center)}, theo
          phiên bản {assignment.model_version}.
        </p>
      ) : (
        <p>Có thể gán sau ở trang chi tiết.</p>
      )}
      {assignment?.is_unusual && (
        <Warning>
          <strong>Khách bất thường.</strong> Khách ở xa tâm cụm hơn ngưỡng của mô hình. Hãy kiểm tra
          lại số liệu vừa nhập, và chỉ dùng tên cụm để tham khảo.
        </Warning>
      )}
      <div className="action">
        <Link className="button primary" to={`/customers/${id}`}>
          Xem chi tiết khách {id}
          <ArrowRight size={18} aria-hidden="true" />
        </Link>
        <button type="button" onClick={onReset}>
          <UserPlus size={18} aria-hidden="true" />
          Thêm khách khác
        </button>
      </div>
    </section>
  );
}

export default function NewCustomerPage() {
  const { showAssigned } = useVersions();
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [requestError, setRequestError] = useState(null);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null);
  const form = useRef(null);
  const keeper = useRef(null);
  keeper.current ??= createKeyKeeper();

  // Chạy sau khi form đã mở khóa lại, nên ô nhập nhận được tiêu điểm.
  useEffect(() => {
    const first = FIELD_ORDER.find((key) => errors[key]);
    if (first) form.current.elements[first].focus();
  }, [errors]);

  const change = (event) =>
    setValues((previous) => ({ ...previous, [event.target.name]: event.target.value }));

  /** Rời ô nhập thì thêm dấu chấm hàng nghìn cho dễ đọc. Giá trị sai được giữ nguyên để sửa. */
  function tidy({ target: { name, value } }) {
    const amount = parseSpend(value);
    if (amount !== null) setValues((previous) => ({ ...previous, [name]: formatNumber(amount) }));
  }

  const total = FEATURES.reduce((sum, { key }) => sum + (parseSpend(values[key]) ?? 0), 0);

  async function submit(event) {
    event.preventDefault();
    const { body, errors: found } = readForm(values);
    body.assign_segment = event.nativeEvent.submitter?.value !== "save";
    setErrors(found);
    setRequestError(null);
    if (Object.keys(found).length > 0) return;

    setSending(true);
    try {
      const created = await createCustomer(body, keeper.current.keyFor(body));
      keeper.current.succeeded();
      if (created.assignment) showAssigned(created.assignment.model_version);
      setResult(created);
    } catch (error) {
      setErrors(error.fields ?? {});
      setRequestError(error);
    } finally {
      setSending(false);
    }
  }

  function reset() {
    setValues(EMPTY);
    setResult(null);
  }

  const select = (name, label, labels) => (
    <Field name={name} label={label} error={errors[name]}>
      {(props) => (
        <select {...props} value={values[name]} onChange={change}>
          <option value="">Không rõ</option>
          {Object.entries(labels).map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
      )}
    </Field>
  );

  return (
    <>
      <PageHeader
        title="Thêm khách hàng"
        question="Nhập chi tiêu để biết khách mới thuộc nhóm nào."
      />
      {result ? (
        <Result result={result} onReset={reset} />
      ) : (
        <form ref={form} className="panel" onSubmit={submit} noValidate>
          {requestError && <ErrorBox error={requestError} showFields={false} />}
          {requestError?.status === 0 && (
            <p>Dữ liệu vẫn còn trong form. Bấm gửi lại sẽ không tạo khách trùng.</p>
          )}
          <fieldset disabled={sending}>
            <legend>Chi tiêu hằng năm</legend>
            <p className="hint">
              Nhập số nguyên theo đơn vị tiền tệ của nguồn. Nhập 0 nếu khách không mua nhóm hàng đó.
            </p>
            <div className="form-grid">
              {FEATURES.map(({ key, label }) => (
                <Field key={key} name={key} label={label} error={errors[key]}>
                  {(props) => (
                    <div className="input-icon">
                      <FeatureIcon name={key} size={20} />
                      <input
                        {...props}
                        inputMode="numeric"
                        autoComplete="off"
                        placeholder="0"
                        required
                        value={values[key]}
                        onChange={change}
                        onBlur={tidy}
                      />
                    </div>
                  )}
                </Field>
              ))}
            </div>
            <p className="total">
              Tổng chi <strong>{formatNumber(total)}</strong>
            </p>
          </fieldset>
          <fieldset disabled={sending}>
            <legend>Thông tin thêm (không bắt buộc)</legend>
            <p className="hint">Chỉ để tra cứu, không ảnh hưởng tới việc chia cụm.</p>
            <div className="form-grid">
              {select("channel", "Kênh", CHANNELS)}
              {select("region", "Vùng", REGIONS)}
            </div>
          </fieldset>
          <div className="action">
            <button type="submit" value="assign" className="primary" disabled={sending}>
              Lưu và gán cụm
            </button>
            <button type="submit" value="save" disabled={sending}>
              Lưu hồ sơ
            </button>
            <span role="status">{sending ? "Đang lưu…" : ""}</span>
          </div>
        </form>
      )}
    </>
  );
}
