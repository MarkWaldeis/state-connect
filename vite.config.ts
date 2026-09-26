import { defineConfig } from "vite";

const pagesBase = "/state-connect/";

export default defineConfig(({ command }) => ({
  base: command === "serve" ? "/" : pagesBase,
  server: { port: 5173, strictPort: false },
}));
