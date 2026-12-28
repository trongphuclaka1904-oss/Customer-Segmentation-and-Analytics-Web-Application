import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";

import { createCustomer } from "../api/client.js";
import { PageHeader, SegmentTag } from "../components/common.jsx";
import { ErrorBox } from "../components/status.jsx";
import { CHANNELS, FEATURES, MAX_SPEND, REGIONS } from "../lib/domain.js";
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
    <section className="panel">
      <h2 ref={heading} tabIndex={-1}>
        Đã lưu khách {id}
      </h2>
      {assignment ? (
        <>
          <p>
            Thuộc cụm <SegmentTag id={assignment.segment_id} name={assignment.segment_name} />, cách
            tâm cụm {formatDecimal(assignment.distance_to_center)}, theo phiên bản{" "}
            {assignment.model_version}.
          </p>
          {assignment.is_unusual && (
            <p className="notice notice-warning">
              <strong>⚠ Khách bất thường.</strong> Khách ở xa tâm cụm hơn ngưỡng của mô hình. Hãy
              kiểm tra lại số liệu vừa nhập, và chỉ dùng tên cụm để tham khảo.
            </p>
          )}
        </>
      ) : (
        <p>Khách chưa được gán cụm. Có thể gán sau ở trang chi tiết.</p>
      )}
      <p className="action">
        <Link to={`/customers/${id}`}>Xem chi tiết khách {id}</Link>
        <button type="button" onClick={onReset}>
          Thêm khách khác
        </button>
      </p>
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
    <Field name={name} label={`${label} (không bắt buộc)`} error={errors[name]}>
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
      <PageHeader title="Thêm khách hàng" />
      {result ? (
        <Result result={result} onReset={reset} />
      ) : (
        <form ref={form} className="panel" onSubmit={submit} noValidate>
          <p className="hint">
            Nhập chi tiêu hằng năm theo đơn vị tiền tệ của nguồn, là số nguyên. Kênh và vùng chỉ để
            tra cứu, không ảnh hưởng tới việc chia cụm.
          </p>
          {requestError && <ErrorBox error={requestError} showFields={false} />}
          {requestError?.status === 0 && (
            <p>Dữ liệu vẫn còn trong form. Bấm gửi lại sẽ không tạo khách trùng.</p>
          )}
          <fieldset disabled={sending}>
            <legend className="visually-hidden">Thông tin khách hàng</legend>
            <div className="form-grid">
              {FEATURES.map(({ key, label }) => (
                <Field key={key} name={key} label={label} error={errors[key]}>
                  {(props) => (
                    <input
                      {...props}
                      inputMode="numeric"
                      autoComplete="off"
                      required
                      value={values[key]}
                      onChange={change}
                    />
                  )}
                </Field>
              ))}
              {select("channel", "Kênh", CHANNELS)}
              {select("region", "Vùng", REGIONS)}
            </div>
            <p className="action">
              <button type="submit" value="assign" className="primary">
                Lưu và gán cụm
              </button>
              <button type="submit" value="save">
                Lưu hồ sơ
              </button>
              <span role="status">{sending ? "Đang lưu…" : ""}</span>
            </p>
          </fieldset>
        </form>
      )}
    </>
  );
}
