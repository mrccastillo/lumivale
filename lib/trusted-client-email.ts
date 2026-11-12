import nodemailer from "nodemailer";

type SendTrustedClientMagicLinkArgs = {
  email: string;
  magicLink: string;
};

type SendTrustedClientMagicLinkResult =
  | { mode: "email" }
  | { mode: "preview"; previewUrl: string };

export class MagicLinkEmailError extends Error {}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildTrustedClientMagicLinkEmail({
  magicLink,
}: {
  magicLink: string;
}) {
  const safeMagicLink = escapeHtml(magicLink);

  return {
    html: `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Your Lumivale pricing access link</title>
  </head>
  <body style="margin:0;padding:0;background:#ffffff;color:#142e25;font-family:Arial,Helvetica,sans-serif;-webkit-text-size-adjust:100%;">
    <div style="display:none;font-size:1px;line-height:1px;color:#ffffff;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">Your private pricing access is ready. This link expires in 15 minutes.</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#ffffff;">
      <tr>
        <td align="center" style="padding:48px 24px;">
          <table role="presentation" width="480" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:480px;">
            <tr>
              <td style="padding:0 0 40px;font-size:24px;line-height:30px;font-weight:700;letter-spacing:-0.8px;color:#142e25;">
                Lumivale<span style="color:#83ad93;">.</span>
              </td>
            </tr>
            <tr>
              <td style="padding:0 0 14px;">
                <h1 style="margin:0;color:#142e25;font-size:22px;line-height:30px;font-weight:600;letter-spacing:-0.4px;">Your private pricing is ready.</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:0 0 28px;">
                <p style="margin:0;color:#63716a;font-size:15px;line-height:25px;">View your services and pricing with the link below.<br />For your security, it expires in 15 minutes.</p>
              </td>
            </tr>
            <tr>
              <td style="padding:0 0 20px;">
                <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td bgcolor="#142e25" style="border-radius:5px;text-align:center;mso-padding-alt:15px 24px;">
                      <a href="${safeMagicLink}" style="display:inline-block;border:1px solid #142e25;border-radius:5px;background:#142e25;color:#ffffff;font-size:14px;line-height:20px;font-weight:600;text-align:center;text-decoration:none;padding:14px 23px;mso-padding-alt:0;">Open private pricing</a>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:0 0 40px;">
                <p style="margin:0;color:#63716a;font-size:12px;line-height:20px;">Button not working? <a href="${safeMagicLink}" style="color:#142e25;text-decoration:underline;">Open the link directly</a>.</p>
              </td>
            </tr>
            <tr>
              <td style="border-top:1px solid #e6ebe7;padding:20px 0 0;">
                <p style="margin:0;color:#748078;font-size:12px;line-height:20px;">Sent to an approved Lumivale client.<br />If you weren&rsquo;t expecting this email, you can ignore it.</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`,
    text: [
      "Your Lumivale private pricing link is ready.",
      "",
      `Open private pricing: ${magicLink}`,
      "",
      "This link expires in 15 minutes.",
      "",
      "Sent to an approved Lumivale client.",
      "If you weren't expecting this email, you can ignore it.",
    ].join("\n"),
  };
}

function getMailConfig() {
  const host = process.env.SMTP_HOST;
  const port = process.env.SMTP_PORT;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.SMTP_FROM;

  if (!host || !port || !user || !pass || !from) {
    if (process.env.NODE_ENV === "production") {
      const missing = Object.entries({ SMTP_HOST: host, SMTP_PORT: port, SMTP_USER: user, SMTP_PASS: pass, SMTP_FROM: from })
        .filter(([, value]) => !value)
        .map(([name]) => name);
      throw new MagicLinkEmailError(`Email is not configured on this server. Set ${missing.join(", ")} in the hosting environment and redeploy.`);
    }
    return null;
  }

  if (!Number.isInteger(Number(port)) || Number(port) < 1 || Number(port) > 65535) {
    throw new MagicLinkEmailError("SMTP_PORT must be a valid port number. Update the hosting environment and redeploy.");
  }

  return {
    auth: { user, pass },
    from,
    host,
    port: Number(port),
    secure: process.env.SMTP_SECURE === "true",
  };
}

export async function sendTrustedClientMagicLink({
  email,
  magicLink,
}: SendTrustedClientMagicLinkArgs): Promise<SendTrustedClientMagicLinkResult> {
  const config = getMailConfig();

  if (!config) {
    return {
      mode: "preview",
      previewUrl: magicLink,
    };
  }

  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: config.auth,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
  const template = buildTrustedClientMagicLinkEmail({ magicLink });

  try {
    await transporter.sendMail({
      from: config.from,
      replyTo: "admin@lumivale.net",
      to: email,
      subject: "Your Lumivale pricing access link",
      html: template.html,
      text: template.text,
    });
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? error.code : undefined;
    if (code === "EAUTH") {
      throw new MagicLinkEmailError("The email provider rejected the SMTP login. Check SMTP_USER and SMTP_PASS in the hosting environment and redeploy.", { cause: error });
    }
    if (["ETIMEDOUT", "ECONNECTION", "ESOCKET", "EDNS"].includes(String(code))) {
      throw new MagicLinkEmailError("The server could not connect to the email provider. Check SMTP_HOST, SMTP_PORT, and SMTP_SECURE, then retry.", { cause: error });
    }
    if (code === "EENVELOPE") {
      throw new MagicLinkEmailError("The email provider rejected the sender or recipient. Check that SMTP_FROM is a verified sender and the client email is valid.", { cause: error });
    }
    throw error;
  } finally {
    transporter.close();
  }

  return { mode: "email" };
}

export { buildTrustedClientMagicLinkEmail };
