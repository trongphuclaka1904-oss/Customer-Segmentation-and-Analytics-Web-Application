import {
  BrainCircuit, ChartScatter, History, LayoutDashboard, Orbit, UserPlus, Users,
} from "lucide-react";
import { BrowserRouter, Link, NavLink, Route, Routes } from "react-router";

import { PageHeader } from "./components/common.jsx";
import { AsyncView } from "./components/status.jsx";
import { useVersions, VersionProvider } from "./lib/versions.jsx";
import CustomerDetailPage from "./pages/CustomerDetailPage.jsx";
import CustomersPage from "./pages/CustomersPage.jsx";
import GalaxyPage from "./pages/GalaxyPage.jsx";
import HistoryPage from "./pages/HistoryPage.jsx";
import ModelsPage from "./pages/ModelsPage.jsx";
import NewCustomerPage from "./pages/NewCustomerPage.jsx";
import OverviewPage from "./pages/OverviewPage.jsx";
import SegmentsPage from "./pages/SegmentsPage.jsx";
import WhatIfPage from "./pages/WhatIfPage.jsx";

const LINKS = [
  { to: "/", label: "Tổng quan", Icon: LayoutDashboard },
  { to: "/galaxy", label: "Galaxy", Icon: Orbit },
  { to: "/segments", label: "Phân tích", Icon: ChartScatter },
  { to: "/customers", label: "Khách hàng", Icon: Users },
  { to: "/history", label: "Lịch sử", Icon: History },
  { to: "/models", label: "Mô hình", Icon: BrainCircuit },
];

function NotFoundPage() {
  return (
    <>
      <PageHeader title="Không tìm thấy trang" question="Đường dẫn này không có trong ứng dụng." />
      <Link className="button" to="/">
        Về Tổng quan
      </Link>
    </>
  );
}

function Pages() {
  const { query, active } = useVersions();
  return (
    <AsyncView query={query}>
      {() => (
        <>
          {active?.version.startsWith("demo-") && (
            <div className="demo-note">Chế độ demo · Dữ liệu và mô hình giả lập</div>
          )}
          <Routes>
            <Route path="/" element={<OverviewPage />} />
            <Route path="/galaxy" element={<GalaxyPage />} />
            <Route path="/galaxy/what-if" element={<WhatIfPage />} />
            <Route path="/segments" element={<SegmentsPage />} />
            <Route path="/customers" element={<CustomersPage />} />
            <Route path="/customers/new" element={<NewCustomerPage />} />
            <Route path="/customers/:id" element={<CustomerDetailPage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/models" element={<ModelsPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </>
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
      <div className="layout">
        <header className="site-header">
          <span className="brand">
            <Orbit size={26} aria-hidden="true" />
            Customer Galaxy
          </span>
          <NavLink className="add-customer" to="/customers/new">
            <UserPlus size={20} aria-hidden="true" />
            Thêm khách hàng
          </NavLink>
          <nav aria-label="Màn hình">
            {LINKS.map(({ to, label, Icon }) => (
              <NavLink key={to} to={to} end={to === "/"}>
                <Icon size={22} aria-hidden="true" />
                {label}
              </NavLink>
            ))}
          </nav>
        </header>
        <main id="main" tabIndex={-1}>
          <VersionProvider>
            <Pages />
          </VersionProvider>
        </main>
      </div>
    </BrowserRouter>
  );
}
