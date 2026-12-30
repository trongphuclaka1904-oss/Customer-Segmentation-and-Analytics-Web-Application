import { getSummary, getVisualization } from "../api/client.js";
import { useApi } from "./useApi.js";

export function useSegmentMap(version) {
  return useApi(
    async (signal) => {
      const summary = await getSummary(version, signal);
      const visualization = await getVisualization(summary.model_version, signal);
      return { summary, visualization };
    },
    [version],
  );
}
