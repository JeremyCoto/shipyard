/** @type {import("lint-staged").Configuration} */
const config = {
  "*.{ts,tsx,js,mjs,cjs,json,md,css,yml,yaml}": "prettier --write",
}

export default config
