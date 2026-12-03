import { defineConfig } from "vite";
import basicSsl from "@vitejs/plugin-basic-ssl";

// HTTPS is on because the camera will not open over plain HTTP on a phone.
// The certificate is self-signed, so the phone shows a warning the first time.
// Accept it and the camera works. If your phone refuses to accept it, use a
// tunnel instead; the README has that command.
export default defineConfig({
  plugins: [basicSsl()],
  server: {
    host: true, // listen on the LAN so a phone can reach it
    port: 5173
  }
});
