import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// https://vite.dev/config/
export default defineConfig({
  devtools: false,
  plugins: [react()],
  server: {
    // Calls to /api go to the Express server, so there are no CORS issues
    proxy: { "/api": "http://localhost:5000" },
  },
});
