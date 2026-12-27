import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
export default defineConfig({
  plugins: [react(), tailwind()],
  server: {
    proxy: { "/api": process.env.BACKEND_URL || "http://localhost:8080" },
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: "charts",
              test: /node_modules[\\/](recharts|d3-|victory|@reduxjs|redux|immer|reselect)/,
            },
          ],
        },
      },
    },
  },
  test: { include: ["src/**/*.test.tsx"], environment: "jsdom" },
});
