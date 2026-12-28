import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  // Dùng chung .env ở thư mục gốc. Vite chỉ đưa biến có tiền tố VITE_ vào trình duyệt.
  envDir: "..",
  // Cổng cố định vì backend chỉ cho phép các địa chỉ trong CORS_ORIGINS.
  server: { host: "127.0.0.1", port: 5173, strictPort: true },
});
