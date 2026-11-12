import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { sendTrustedClientMagicLink } from "@/lib/trusted-client-email";

const { sendMail, close, createTransport } = vi.hoisted(() => ({ sendMail: vi.fn(), close: vi.fn(), createTransport: vi.fn() }));
vi.mock("nodemailer", () => ({ default: { createTransport } }));

beforeEach(() => {
  vi.stubEnv("NODE_ENV", "production");
  for (const [key, value] of Object.entries({ SMTP_HOST: "smtp.example.com", SMTP_PORT: "587", SMTP_USER: "smtp-user", SMTP_PASS: "private-password", SMTP_FROM: "sender@example.com", SMTP_SECURE: "false" })) vi.stubEnv(key, value);
  createTransport.mockReturnValue({ sendMail, close });
  sendMail.mockResolvedValue({ accepted: ["client@example.com"] });
});
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });

const args = { email: "client@example.com", magicLink: "https://lumivale.netlify.app/client-access/verify?token=test" };

describe("magic link delivery failures", () => {
  test("identifies missing production settings without exposing configured secrets", async () => {
    vi.stubEnv("SMTP_HOST", "");
    await expect(sendTrustedClientMagicLink(args)).rejects.toThrow("Set SMTP_HOST in the hosting environment and redeploy");
    expect(createTransport).not.toHaveBeenCalled();
  });
  test("keeps preview delivery available in development", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("SMTP_HOST", "");
    await expect(sendTrustedClientMagicLink(args)).resolves.toEqual({ mode: "preview", previewUrl: args.magicLink });
    expect(createTransport).not.toHaveBeenCalled();
  });
  test("rejects invalid SMTP ports before connecting", async () => {
    vi.stubEnv("SMTP_PORT", "invalid");
    await expect(sendTrustedClientMagicLink(args)).rejects.toThrow("SMTP_PORT must be a valid port number");
    expect(createTransport).not.toHaveBeenCalled();
  });
  test.each([
    ["EAUTH", "Check SMTP_USER and SMTP_PASS"],
    ["ETIMEDOUT", "could not connect"],
    ["EENVELOPE", "verified sender"],
  ])("reports %s without revealing the provider response", async (code, message) => {
    sendMail.mockRejectedValueOnce(Object.assign(new Error("sensitive provider response"), { code }));
    try {
      await sendTrustedClientMagicLink(args);
      expect.fail("Expected delivery failure");
    } catch (error) {
      expect((error as Error).message).toContain(message);
      expect((error as Error).message).not.toContain("sensitive provider response");
    }
    expect(close).toHaveBeenCalledOnce();
  });
  test("sends the email with bounded SMTP timeouts and closes the transport", async () => {
    await expect(sendTrustedClientMagicLink(args)).resolves.toEqual({ mode: "email" });
    expect(createTransport).toHaveBeenCalledWith(expect.objectContaining({ connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000 }));
    expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({ to: args.email, text: expect.stringContaining(args.magicLink) }));
    expect(close).toHaveBeenCalledOnce();
  });
});
