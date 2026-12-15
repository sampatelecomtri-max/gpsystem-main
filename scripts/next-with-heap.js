const { spawnSync } = require("child_process");

const args = process.argv.slice(2);
const existingNodeOptions = process.env.NODE_OPTIONS || "";
const heapFlag = "--max-old-space-size=4096";

const env = {
  ...process.env,
  NODE_OPTIONS: existingNodeOptions.includes("--max-old-space-size")
    ? existingNodeOptions
    : [existingNodeOptions, heapFlag].filter(Boolean).join(" "),
};

const nextBin = require.resolve("next/dist/bin/next");
const result = spawnSync(process.execPath, [nextBin, ...args], {
  stdio: "inherit",
  env,
});

if (result.error) {
  console.error(result.error);
  process.exit(1);
}

process.exit(result.status ?? 1);
