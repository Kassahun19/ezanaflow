import { describe, expect, it } from "vitest";

import {
  DEFAULT_AGENT_MODEL,
  formatQualifiedModelId,
  inferProviderFromModelId,
  isConnectedModel,
  stripProviderPrefix,
} from "@/lib/agent-models";
import {
  AI_PROVIDER_DEFINITIONS,
  INTEGRATION_PROVIDER_DEFINITIONS,
  getProviderDefinition,
} from "@/lib/credentials-registry";
import {
  decryptSecrets,
  encryptSecrets,
  maskSecretValue,
  scrubSecretsFromText,
  signOAuthState,
  verifyOAuthState,
} from "@/lib/vault/crypto.server";

describe("Credential Vault Crypto & Registry", () => {
  it("encrypts and decrypts secrets using AES-256-GCM", () => {
    const payload = {
      apiKey: "AIzaSyD-test-example-key-123456",
      extra: "value",
    };
    const encrypted = encryptSecrets(payload);
    expect(encrypted.startsWith("v1:")).toBe(true);
    expect(encrypted).not.toContain("AIzaSy");

    const decrypted = decryptSecrets(encrypted);
    expect(decrypted).toEqual(payload);
  });

  it("rejects tampered AES-256-GCM ciphertext", () => {
    const encrypted = encryptSecrets({ apiKey: "sk-proj-secret-987654321" });
    const parts = encrypted.split(":");
    const corrupted = `${parts[0]}:${parts[1]}:${parts[2]}:AAAA${parts[3]?.slice(4)}`;
    expect(() => decryptSecrets(corrupted)).toThrow();
  });

  it("masks secrets cleanly without exposing full credentials", () => {
    expect(maskSecretValue("AIzaSyABCDEF12345678901234")).toBe("AIzaSy••••••••••••1234");
    expect(maskSecretValue("short1")).toBe("••••••••");
    expect(maskSecretValue("")).toBe("");
  });

  it("scrubs provider secrets from error logs", () => {
    const msg =
      "Failed calling endpoint with AIzaSyAbCdEfGhIjKlMnOpQrStUvWxYz1234 and sk-proj-abc123456789012345 and 123456789:AAHsecretBotTokenValue12345";
    const scrubbed = scrubSecretsFromText(msg);
    expect(scrubbed).not.toContain("AIzaSyAbCdEfGhIjKlMnOpQrStUvWxYz1234");
    expect(scrubbed).not.toContain("sk-proj-abc123456789012345");
    expect(scrubbed).not.toContain("AAHsecretBotTokenValue12345");
  });

  it("signs and verifies HMAC OAuth state tokens and rejects tampering", () => {
    const state = signOAuthState({ nonce: "abc123", organizationId: "org-1" });
    expect(verifyOAuthState<{ nonce: string }>(state)?.nonce).toBe("abc123");
    expect(verifyOAuthState(`${state}tamper`)).toBeNull();
  });

  it("covers all required AI providers and integrations in the registry", () => {
    for (const slug of ["gemini", "openai", "anthropic", "groq", "openrouter"]) {
      expect(AI_PROVIDER_DEFINITIONS.some((d) => d.slug === slug)).toBe(true);
    }
    for (const slug of ["telegram", "google_sheets", "google_services", "smtp", "webhooks"]) {
      expect(INTEGRATION_PROVIDER_DEFINITIONS.some((d) => d.slug === slug)).toBe(true);
    }
    expect(getProviderDefinition("gemini")?.defaultModel).toBe("gemini-4-hydrogen");
  });

  it("resolves static and dynamic provider model identifiers", () => {
    expect(DEFAULT_AGENT_MODEL).toBe("google/gemini-4-hydrogen");
    expect(isConnectedModel("google/gemini-2.5-flash")).toBe(true);
    expect(isConnectedModel("anthropic/claude-sonnet-4-20250514")).toBe(true);
    expect(inferProviderFromModelId("groq/llama-3.3-70b-versatile")).toBe("groq");
    expect(formatQualifiedModelId("openrouter", "deepseek/deepseek-chat")).toBe(
      "openrouter/deepseek/deepseek-chat",
    );
    expect(stripProviderPrefix("gemini", "google/gemini-3.1-flash-lite")).toBe(
      "gemini-3.1-flash-lite",
    );
  });
});
