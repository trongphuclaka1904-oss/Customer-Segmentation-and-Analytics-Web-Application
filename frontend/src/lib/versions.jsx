import { createContext, useCallback, useContext, useMemo, useState } from "react";

import { getModelVersions } from "../api/client.js";
import { useApi } from "./useApi.js";

const VersionContext = createContext(null);
const STORAGE_KEY = "model-version";

export function VersionProvider({ children }) {
  const query = useApi(getModelVersions, []);
  const [selected, setSelected] = useState(() => sessionStorage.getItem(STORAGE_KEY));

  const select = useCallback((version) => {
    sessionStorage.setItem(STORAGE_KEY, version);
    setSelected(version);
  }, []);

  const value = useMemo(() => {
    const versions = query.data?.items ?? [];
    const active = versions.find((item) => item.is_active) ?? null;
    const current = versions.find((item) => item.version === selected) ?? active;
    const showAssigned = (version) => {
      select(version);
      if (version !== active?.version) query.reload();
    };
    return { query, versions, active, current, name: current?.version, select, showAssigned };
  }, [query, selected, select]);
  return <VersionContext value={value}>{children}</VersionContext>;
}

export const useVersions = () => useContext(VersionContext);
