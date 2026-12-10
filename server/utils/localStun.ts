import dgram from "node:dgram";
import config from "../config.ts";
import { getLanAddresses, isOfflineMode } from "./lan.ts";

const STUN_MAGIC_COOKIE = 0x2112a442;
const STUN_BINDING_REQUEST = 0x0001;
const STUN_BINDING_SUCCESS = 0x0101;
const ATTR_XOR_MAPPED_ADDRESS = 0x0020;

let activeStunPort: number | null = null;
let stunSocket: dgram.Socket | null = null;

function buildXorMappedResponse(
  txId: Buffer,
  remoteAddress: string,
  remotePort: number,
): Buffer | null {
  const ipv4 = remoteAddress.startsWith("::ffff:")
    ? remoteAddress.slice("::ffff:".length)
    : remoteAddress;
  const octets = ipv4.split(".").map(Number);
  if (
    octets.length !== 4 ||
    octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)
  ) {
    return null;
  }

  // 20-byte header + 12-byte XOR-MAPPED-ADDRESS (IPv4)
  const resp = Buffer.alloc(32);
  resp.writeUInt16BE(STUN_BINDING_SUCCESS, 0);
  resp.writeUInt16BE(12, 2);
  resp.writeUInt32BE(STUN_MAGIC_COOKIE, 4);
  txId.copy(resp, 8, 0, 12);

  resp.writeUInt16BE(ATTR_XOR_MAPPED_ADDRESS, 20);
  resp.writeUInt16BE(8, 22);
  resp.writeUInt8(0, 24);
  resp.writeUInt8(1, 25); // IPv4 family
  resp.writeUInt16BE(remotePort ^ (STUN_MAGIC_COOKIE >>> 16), 26);

  const cookieBytes = [0x21, 0x12, 0xa4, 0x42];
  for (let i = 0; i < 4; i++) {
    resp.writeUInt8(octets[i] ^ cookieBytes[i], 28 + i);
  }
  return resp;
}

export function startLocalStunServer(): void {
  if (!isOfflineMode() || stunSocket) {
    return;
  }
  const port = Number(config.LOCAL_STUN_PORT) || 3478;
  try {
    const sock = dgram.createSocket("udp4");
    sock.on("error", (err) => {
      console.warn("[STUN] Local STUN server error:", err.message);
      activeStunPort = null;
      try {
        sock.close();
      } catch {
        // ignore
      }
      stunSocket = null;
    });
    sock.on("message", (msg, rinfo) => {
      if (msg.length < 20) {
        return;
      }
      const msgType = msg.readUInt16BE(0);
      const cookie = msg.readUInt32BE(4);
      if (msgType !== STUN_BINDING_REQUEST || cookie !== STUN_MAGIC_COOKIE) {
        return;
      }
      const txId = msg.subarray(8, 20);
      const resp = buildXorMappedResponse(txId, rinfo.address, rinfo.port);
      if (resp) {
        sock.send(resp, rinfo.port, rinfo.address);
      }
    });
    sock.bind(port, "0.0.0.0", () => {
      activeStunPort = port;
      console.log("[STUN] Local offline LAN STUN listening on UDP :%s", port);
    });
    stunSocket = sock;
  } catch (err) {
    console.warn("[STUN] Failed to start local STUN:", err);
  }
}

export function getLocalStunIceServers(): { urls: string }[] {
  if (!activeStunPort) {
    return [];
  }
  const lanIps = getLanAddresses();
  if (lanIps.length === 0) {
    return [];
  }
  return lanIps.map((ip) => ({ urls: `stun:${ip}:${activeStunPort}` }));
}
