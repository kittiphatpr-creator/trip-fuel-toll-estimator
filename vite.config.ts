import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // ใช้ path แบบ relative เพื่อให้ deploy ได้ทั้ง Netlify, Vercel และ GitHub Pages (ที่อยู่ใน sub-path)
  base: "./",
  test: {
    environment: "node",
  },
} as any);
