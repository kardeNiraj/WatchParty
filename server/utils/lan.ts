import os from "node:os";
import { Bonjour, type Service } from "bonjour-service";
import config from "../config.ts";

export interface NearbyPeer {
  name: string;
  host: string;
  port: number;
  url: string;
  addresses: string[];
}

export function isOfflineMode(): boolean {
  return config.OFFLINE_MODE === "true" || config.OFFLINE_MODE === "1";
}

function isPrivateIpv4(ip: string): boolean {
  return (
    ip.startsWith("192.168.") ||
    ip.startsWith("10.") ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(ip)
  );
}

export function getLanAddresses(): string[] {
  const interfaces = os.networkInterfaces();
  const ips = new Set<string>();
  for (const entries of Object.values(interfaces)) {
    if (!entries) {
      continue;
    }
    for (const entry of entries) {
      if (
        entry.family === "IPv4" &&
        !entry.internal &&
        !entry.address.startsWith("169.254.")
      ) {
        ips.add(entry.address);
      }
    }
  }
  return Array.from(ips).sort((a, b) => {
    const aPriv = isPrivateIpv4(a) ? 0 : 1;
    const bPriv = isPrivateIpv4(b) ? 0 : 1;
    return aPriv - bPriv || a.localeCompare(b);
  });
}

function formatUrl(protocol: "http" | "https", host: string, port: number): string {
  const isDefaultPort =
    (protocol === "http" && port === 80) ||
    (protocol === "https" && port === 443);
  return `${protocol}://${host}${isDefaultPort ? "" : `:${port}`}`;
}

export function getLanUrls(protocol: "http" | "https", port: number): string[] {
  const ips = getLanAddresses();
  const urls = ips.map((ip) => formatUrl(protocol, ip, port));
  const rawHost = os.hostname().trim();
  if (rawHost) {
    const mdnsHost = rawHost.endsWith(".local") ? rawHost : `${rawHost}.local`;
    urls.push(formatUrl(protocol, mdnsHost, port));
  }
  return Array.from(new Set(urls));
}

const discoveredPeers = new Map<string, NearbyPeer>();
let bonjourInstance: Bonjour | null = null;

function serviceToPeer(service: Service): NearbyPeer | null {
  const addresses = (service.addresses ?? []).filter(
    (addr) => !addr.includes(":") && !addr.startsWith("127."),
  );
  const targetHost = addresses[0] || service.host;
  if (!targetHost || !service.port) {
    return null;
  }
  const tls = service.txt?.tls === "true";
  const protocol: "http" | "https" = tls ? "https" : "http";
  return {
    name: service.name,
    host: service.host,
    port: service.port,
    url: formatUrl(protocol, targetHost, service.port),
    addresses,
  };
}

export function startLanDiscovery(opts: { port: number; tls: boolean }): void {
  const protocol: "http" | "https" = opts.tls ? "https" : "http";
  const lanUrls = getLanUrls(protocol, opts.port);
  console.log("[LAN] Local WatchParty URLs:", lanUrls.join(", ") || "localhost");

  if (!isOfflineMode()) {
    return;
  }

  try {
    bonjourInstance = new Bonjour({}, (err: unknown) => {
      console.warn("[mDNS] Discovery warning:", err);
    });
    const hostLabel = os.hostname() || "watchparty";
    const serviceName = `WatchParty (${hostLabel})`;

    bonjourInstance.publish({
      name: serviceName,
      type: "watchparty",
      port: opts.port,
      txt: {
        path: "/",
        tls: String(opts.tls),
      },
    });
    bonjourInstance.publish({
      name: serviceName,
      type: opts.tls ? "https" : "http",
      port: opts.port,
      txt: {
        app: "watchparty",
      },
    });

    const browser = bonjourInstance.find({ type: "watchparty" });
    browser.on("up", (service: Service) => {
      const peer = serviceToPeer(service);
      if (peer) {
        discoveredPeers.set(service.fqdn || service.name, peer);
      }
    });
    browser.on("down", (service: Service) => {
      discoveredPeers.delete(service.fqdn || service.name);
    });
    console.log("[mDNS] Advertising _watchparty._tcp on port %s", opts.port);
  } catch (e) {
    console.warn("[mDNS] Could not start mDNS advertisement:", e);
  }
}

export function getDiscoveredPeers(): NearbyPeer[] {
  return Array.from(discoveredPeers.values());
}
