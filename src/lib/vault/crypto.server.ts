import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const VAULT_DIR = path.resolve(process.cwd(), ".data");
const VAULT_KEY_FILE = path.join(VAULT_DIR, ".vault-key");

let cachedMasterKey: Buffer | undefined;

function parseKeyMaterial(raw: string): Buffer {
  const trimmed = raw.trim();
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    return Buffer.from(trimmed, "hex");
  }
  try {
    const asB64 = Buffer.from(trimmed, "base64");
    if (asB64.length === 32) return asB64;
  } catch {
    // Fall through to SHA-256 derivation
  }
  return crypto.createHash("sha256").update(trimmed, "utf8").digest();
}

export function getVaultMasterKey(): Buffer {
  if (cachedMasterKey) return cachedMasterKey;

  const fromEnv = process.env["CREDENTIALS_ENCRYPTION_KEY"]?.trim();
  if (fromEnv) {
    cachedMasterKey = parseKeyMaterial(fromEnv);
    return cachedMasterKey;
  }

  try {
    if (fs.existsSync(VAULT_KEY_FILE)) {
      const existing = fs.readFileSync(VAULT_KEY_FILE, "utf8").trim();
      if (existing) {
        cachedMasterKey = parseKeyMaterial(existing);
        return cachedMasterKey;
      }
    }
    fs.mkdirSync(VAULT_DIR, { recursive: true, mode: 0o700 });
    const generated = crypto.randomBytes(32).toString("hex");
    fs.writeFileSync(VAULT_KEY_FILE, generated, { mode: 0o600 });
    cachedMasterKey = Buffer.from(generated, "hex");
    return cachedMasterKey;
  } catch {
    // Ephemeral fallback if filesystem is read-only
    cachedMasterKey = crypto.randomBytes(32);
    return cachedMasterKey;
  }
}

export function encryptSecrets(payload: Record<string, string>): string {
  const key = getVaultMasterKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), "utf8");
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString("base64url")}:${tag.toString("base64url")}:${encrypted.toString("base64url")}`;
}

export function decryptSecrets(envelope: string): Record<string, string> {
  const parts = envelope.split(":");
  if (parts.length !== 4 || parts[0] !== "v1") {
    throw new Error("Unsupported encrypted credential format.");
  }
  const key = getVaultMasterKey();
  const iv = Buffer.from(parts[1]!, "base64url");
  const tag = Buffer.from(parts[2]!, "base64url");
  const ciphertext = Buffer.from(parts[3]!, "base64url");

  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
  const parsed = JSON.parse(decrypted) as unknown;
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error("Invalid decrypted credential payload.");
  }
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(parsed)) {
    if (typeof v === "string") out[k] = v;
  }
  return out;
}

export function maskSecretValue(value: string | undefined | null): string {
  if (!value) return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (trimmed.length < 8) return "••••••••";
  if (trimmed.length < 14) {
    return `${trimmed.slice(0, 3)}••••••••${trimmed.slice(-2)}`;
  }
  return `${trimmed.slice(0, 6)}••••••••••••${trimmed.slice(-4)}`;
}

export function scrubSecretsFromText(text: string, extraSecrets: string[] = []): string {
  let clean = text;
  for (const s of extraSecrets) {
    if (s && s.length >= 6) {
      clean = clean.split(s).join("[REDACTED]");
    }
  }
  clean = clean
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, "AIza[REDACTED]")
    .replace(/sk-(?:proj-|ant-|or-v1-|live-|test-)?[0-9A-Za-z_-]{16,}/g, "sk-[REDACTED]")
    .replace(/gsk_[0-9A-Za-z_-]{16,}/g, "gsk_[REDACTED]")
    .replace(/xox[baprs]-[0-9A-Za-z-]{12,}/g, "xox-[REDACTED]")
    .replace(/\b\d{7,12}:[A-Za-z0-9_-]{24,}\b/g, "[TELEGRAM_BOT_TOKEN_REDACTED]")
    .replace(/GOCSPX-[0-9A-Za-z_-]{12,}/g, "GOCSPX-[REDACTED]");
  return clean;
}

export function signOAuthState(payload: Record<string, unknown>): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", getVaultMasterKey()).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyOAuthState<T = Record<string, unknown>>(state: string): T | null {
  const parts = state.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expected = crypto
    .createHmac("sha256", getVaultMasterKey())
    .update(encoded)
    .digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    return JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as T;
  } catch {
    return null;
  }
}
