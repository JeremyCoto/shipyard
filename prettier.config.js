import base from "@shipyard/config/prettier"

/** @type {import("prettier").Config} */
const config = {
  ...base,
  plugins: ["prettier-plugin-tailwindcss"],
  tailwindStylesheet: "./apps/web/src/app/globals.css",
}

export default config
