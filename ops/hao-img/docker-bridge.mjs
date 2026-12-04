// Docker Desktop cannot forward macOS stream-local sockets via bind mounts.
import fs from "node:fs";
import net from "node:net";
import tls from "node:tls";
import path from "node:path";

const [role, credentials, socketPath] = process.argv.slice(2);
const port = 3412;
const file = name => fs.readFileSync(path.join(credentials, name));
const tlsOptions = {
  minVersion: "TLSv1.3",
  ca: file("ca.crt"), cert: file(`${role}.crt`), key: file(`${role}.key`),
  rejectUnauthorized: true
};

function pair(incoming, outgoing) {
  const close = () => { incoming.destroy(); outgoing.destroy(); };
  for (const socket of [incoming, outgoing]) {
    socket.on("error", close);
    socket.on("close", close);
  }
  incoming.pipe(outgoing).pipe(incoming);
}

if (role === "server") {
  tls.createServer({ ...tlsOptions, requestCert: true }, client => {
    pair(client, net.connect(socketPath));
  }).listen(port, "127.0.0.1");
} else if (role === "client") {
  // The named volume starts root-owned. Only the application UID can use its socket.
  const dir = path.dirname(socketPath);
  fs.chownSync(dir, 1001, 1001);
  fs.chmodSync(dir, 0o700);
  process.setgroups([]);
  process.setgid(1001);
  process.setuid(1001);
  process.umask(0o077);
  fs.rmSync(socketPath, { force: true });
  net.createServer(local => {
    pair(local, tls.connect({ ...tlsOptions, host: "host.docker.internal", port,
      servername: "focal-relay.local" }));
  }).listen(socketPath);
} else {
  throw new Error("Expected server or client role");
}
