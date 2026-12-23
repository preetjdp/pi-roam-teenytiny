// Runs in the image build. Pi Roam builds its page at each start (about 10 s).
// This makes `pi-roam` use a kept build, then starts it one time to make it.
import { execFileSync, spawn } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const root = execFileSync("npm", ["root", "-g"], { encoding: "utf8" }).trim();
const dist = `${root}/@earendil-works/pi-roam/dist`;

// `memo` and `facetCache` are options of the server. Only its tests set them.
const main = readFileSync(`${dist}/main.js`, "utf8");
const parts = main.split("{installed:!0}:{},bases:");
if (parts.length !== 2) throw new Error("this version of Pi Roam needs a new patch");
writeFileSync(`${dist}/main.js`, parts.join('{installed:!0}:{},...process.env.PI_ROAM_PREBUILT?await import("./prebuilt.mjs"):{},bases:'));
copyFileSync(new URL("prebuilt.mjs", import.meta.url), `${dist}/prebuilt.mjs`);

// The data of this start (its keys, its owner) must not be in the image.
const data = mkdtempSync("/tmp/pi-roam-");
const env = { ...process.env, VM_URL: "https://build.invalid", XDG_DATA_HOME: data, XDG_STATE_HOME: data, XDG_CACHE_HOME: data };
const server = spawn("pi-roam", ["server", "--port", "8080"], { env, stdio: ["ignore", "ignore", "inherit"] });
const ended = new Promise((resolve) => server.once("exit", resolve));
let page;
for (let i = 0; i < 120 && !page?.ok && server.exitCode === null; i++) {
	page = await fetch("http://localhost:8080/").catch(() => undefined);
	if (!page?.ok) await new Promise((resolve) => setTimeout(resolve, 500));
}
server.kill();
await ended;
rmSync(data, { recursive: true, force: true });
if (!page?.ok) throw new Error("Pi Roam did not build its page");
