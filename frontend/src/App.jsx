import { BrowserRouter, Link, NavLink, Route, Routes } from "react-router";

import { PageHeader } from "./components/common.jsx";
import { AsyncView } from "./components/status.jsx";
import { useVersions, VersionProvider } from "./lib/versions.jsx";
import CustomerDetailPage from "./pages/CustomerDetailPage.jsx";
import CustomersPage from "./pages/CustomersPage.jsx";
import HistoryPage from "./pages/HistoryPage.jsx";
import ModelsPage from "./pages/ModelsPage.jsx";
import NewCustomerPage from "./pages/NewCustomerPage.jsx";
import OverviewPage from "./pages/OverviewPage.jsx";
import SegmentsPage from "./pages/SegmentsPage.jsx";

const LINKS = [
  ["/", "Tổng quan"],
  ["/segments", "Phân tích cụm"],
  ["/customers", "Khách hàng"],
  ["/customers/new", "Thêm khách hàng"],
  ["/history", "Lịch sử"],
  ["/models", "Mô hình"],
];

function NotFoundPage() {
  return (
    <>
      <PageHeader title="Không tìm thấy trang" />
      <Link to="/">Về Tổng quan</Link>
    </>
  );
}

/** Đợi danh sách phiên bản trước, để mọi màn hình bên trong gọi API với cùng một phiên bản. */
function Pages() {
  const { query } = useVersions();
  return (
    <AsyncView query={query}>
      {() => (
        <Routes>
          <Route path="/" element={<OverviewPage />} />
          <Route path="/segments" element={<SegmentsPage />} />
          <Route path="/customers" element={<CustomersPage />} />
          <Route path="/customers/new" element={<NewCustomerPage />} />
          <Route path="/customers/:id" element={<CustomerDetailPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/models" element={<ModelsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      )}
    </AsyncView>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <a className="skip-link" href="#main">
        Bỏ qua điều hướng
      </a>
      <header className="site-header">
        <span className="brand">Phân nhóm khách hàng bán sỉ</span>
        <nav aria-label="Màn hình">
          {LINKS.map(([to, label]) => (
            <NavLink key={to} to={to} end>
              {label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main id="main">
        <VersionProvider>
          <Pages />
        </VersionProvider>
      </main>
    </BrowserRouter>
  );
}
