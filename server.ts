// Runs Pi Roam at the address of the VM, and signs in the person who opens it.
import { execFile } from "node:child_process";
import http from "node:http";
import { totalmem } from "node:os";
import { promisify } from "node:util";

const { VM_URL } = process.env;
const host = new URL(VM_URL!).host;
const roam = { host: "127.0.0.1", port: 8799 };

// `pi-roam` starts the server if it does not run, and prints a one-time
// owner link: a path with the token in the fragment.
// Pi Roam builds its page with esbuild (Go). With 1 GB, that build needs a
// memory limit, or the kernel stops it.
const env = totalmem() < 2 ** 31 ? { GOGC: "50", GOMEMLIMIT: "200MiB", ...process.env } : process.env;
async function ownerLink(): Promise<string> {
  const { stdout } = await promisify(execFile)("pi-roam", { env });
  return stdout.match(/\/_pi-roam\/sign-in\/owner\/#\S+/)![0];
}

// An owner has a root shell. teenytiny sets this header only on a private port,
// after its sign-in, and removes a copy that a visitor sends.
const isOwner = (req: http.IncomingMessage) => Boolean(req.headers["x-teenytiny-user"]);

const forward = (req: http.IncomingMessage) => http.request({ ...roam, method: req.method, path: req.url, headers: req.headers });

const front = http.createServer(async (req, res) => {
  const go = (location: string) => res.writeHead(302, { location, "cache-control": "no-store" }).end();
  if (req.method === "GET" && req.url === "/" && req.headers.accept?.includes("text/html")) {
    if (req.headers.host !== host) return go(VM_URL!);
    const signedIn = /(^|; )roam=1/.test(req.headers.cookie ?? "");
    if (!signedIn && isOwner(req)) {
      const link = await ownerLink().catch(console.error);
      if (link) return go(link);
    }
  }
  const up = forward(req);
  up.on("response", (r) => {
    // The browser used its link: do not make a new one at each visit.
    if (req.method === "POST" && req.url!.startsWith("/_pi-roam/sign-in/owner") && r.statusCode === 200)
      r.rawHeaders.push("Set-Cookie", "roam=1; Path=/; Max-Age=2592000; Secure; HttpOnly; SameSite=Lax");
    // After a sign-out, the next visit makes a new link.
    if (req.method === "POST" && req.url === "/_pi-roam/sign-out")
      r.rawHeaders.push("Set-Cookie", "roam=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax");
    res.writeHead(r.statusCode!, r.rawHeaders);
    r.pipe(res);
  });
  up.on("error", () => res.headersSent ? res.destroy() : res.writeHead(502).end());
  res.on("close", () => up.destroy());
  req.pipe(up);
});

front.on("upgrade", (req, socket, head) => {
  const up = forward(req);
  up.on("upgrade", (r, upstream, rest) => {
    const lines = [`HTTP/1.1 101 Switching Protocols`];
    for (let i = 0; i < r.rawHeaders.length; i += 2) lines.push(`${r.rawHeaders[i]}: ${r.rawHeaders[i + 1]}`);
    socket.write(lines.join("\r\n") + "\r\n\r\n");
    socket.write(rest);
    upstream.write(head);
    upstream.pipe(socket).pipe(upstream);
    upstream.on("error", () => socket.destroy());
    socket.on("error", () => upstream.destroy());
  });
  up.on("response", () => socket.destroy());
  up.on("error", () => socket.destroy());
  socket.on("error", () => up.destroy());
  up.end();
});

// Listen when the page of Pi Roam is ready: the port is the ready check.
// The startup page of teenytiny shows these lines.
console.log("Starting Pi Roam...");
await ownerLink();
console.log("Building the page of Pi Roam (about 10 seconds)...");
while (!(await fetch(`http://localhost:${roam.port}/`).catch(() => null))?.ok) await new Promise((r) => setTimeout(r, 300));
front.listen(8080, "127.0.0.1", () => console.log("Pi Roam is ready."));
