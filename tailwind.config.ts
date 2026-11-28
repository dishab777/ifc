import type { Config } from "tailwindcss";
export default { content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"], theme: { extend: { colors: { ink: "#0B1F3A", gold: "#B68A35", pearl: "#F8F7F4" } } }, plugins: [] } satisfies Config;
