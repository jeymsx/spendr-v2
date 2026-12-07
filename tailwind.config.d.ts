// The config's type, for the TypeScript that imports it (the design-system
// test): src has no JavaScript, so tsc does not read the .js file itself.
import type { Config } from 'tailwindcss'

declare const config: Config
export default config
