import path from "path"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    proxy: {
      // Route /pollinations-image/* through the dev server so Cloudflare
      // sees a proper browser request with correct headers / cookies.
      "/pollinations-image": {
        target: "https://image.pollinations.ai",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/pollinations-image/, ""),
        secure: true,
        headers: {
          // Present as a regular browser visiting their site
          "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
          "Referer": "https://image.pollinations.ai/",
          "Origin": "https://image.pollinations.ai",
        }
      }
    }
  }
})
