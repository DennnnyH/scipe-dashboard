import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { modelConfigPlugin } from "./modelConfigPlugin";

export default defineConfig({
  plugins: [react(), modelConfigPlugin()],
  resolve: {
    alias: {
      "@data": path.resolve(__dirname, "../data"),
    },
  },
  server: {
    port: 5173,
    open: true,
  },
});
