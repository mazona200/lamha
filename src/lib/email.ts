import "server-only";

// Transactional email through Resend's REST API. Until RESEND_API_KEY and
// EMAIL_FROM (an address on a domain verified in Resend) are set, nothing is
// sent and callers get `{ sent: false }`.
export const emailReady = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

export async function sendEmail(msg: { to: string; subject: string; html: string; text: string }): Promise<{ sent: boolean; error?: string }> {
  if (!emailReady()) return { sent: false, error: "Email sending isn’t set up yet." };
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [msg.to], subject: msg.subject, html: msg.html, text: msg.text }),
  });
  if (!res.ok) return { sent: false, error: `Email provider said ${res.status}.` };
  return { sent: true };
}
