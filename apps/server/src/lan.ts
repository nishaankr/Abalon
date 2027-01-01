import { networkInterfaces } from 'node:os';
import QRCode from 'qrcode';

function rank(ip: string): number {
  if (ip.startsWith('192.168.')) return 0;
  if (ip.startsWith('10.')) return 1;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(ip)) return 2;
  if (ip.startsWith('169.254.')) return 9; // link-local: last resort
  return 5;
}

/** Non-internal IPv4 addresses, best LAN candidates first. */
export function lanAddresses(): string[] {
  const ips: string[] = [];
  for (const list of Object.values(networkInterfaces())) {
    for (const a of list ?? []) {
      if (a.family === 'IPv4' && !a.internal) ips.push(a.address);
    }
  }
  return [...new Set(ips)].sort((a, b) => rank(a) - rank(b));
}

export function baseUrls(port: number): string[] {
  const urls = lanAddresses().map((ip) => `http://${ip}:${port}`);
  return urls.length > 0 ? urls : [`http://localhost:${port}`];
}

export function qrSvg(text: string): Promise<string> {
  return QRCode.toString(text, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
}

export function qrTerminal(text: string): Promise<string> {
  return QRCode.toString(text, { type: 'terminal', small: true });
}
