import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  build: { assetsInlineLimit: 0 }, // the security headers don't allow files hidden inside the CSS
  server: { proxy: { "/api": process.env.API_URL || "http://localhost:8010" } },
});
