import { getSummary, getVisualization } from "../api/client.js";
import { useApi } from "./useApi.js";

/** Thống kê cụm và tọa độ từng khách, luôn thuộc cùng một phiên bản. */
export function useSegmentMap(version) {
  return useApi(
    async (signal) => {
      const summary = await getSummary(version, signal);
      // Dùng đúng phiên bản vừa nhận, phòng khi bản hoạt động đổi giữa hai lần gọi.
      const visualization = await getVisualization(summary.model_version, signal);
      return { summary, visualization };
    },
    [version],
  );
}
