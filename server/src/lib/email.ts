import { BrevoClient } from "@getbrevo/brevo"
import { env } from "../env.js"

let brevoClient: BrevoClient | undefined

const getBrevoClient = (): BrevoClient => {
  brevoClient ??= new BrevoClient({ apiKey: env.BREVO_API_KEY })
  return brevoClient
}

// EMAIL_FROM is either a bare address ("pets@busydays.fi") or the RFC 5322
// "Name <address>" form; Brevo's sender field wants them split apart.
const parseSender = (value: string): { name?: string; email: string } => {
  const match = value.match(/^(.*)<(.+)>$/)
  if (!match) return { email: value.trim() }

  const name = match[1].trim().replace(/^"|"$/g, "")
  return { name: name || undefined, email: match[2].trim() }
}

export const SUPPORT_EMAIL = "pets@busydays.fi"

const WELCOME_EMAIL = {
  fi: {
    subject: "Tervetuloa Pet Ponderingsiin!",
    html: `
      <p>Tervetuloa Pet Ponderingsiin! Mukava, että liityit mukaan.</p>
      <p>Tilisi on nyt luotu tälle sähköpostiosoitteelle, ja voit alkaa lisätä lemmikkejäsi ja merkintöjä.</p>
      <p>Jos kohtaat ongelmia, voit ottaa yhteyttä osoitteeseen <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a>.</p>
    `,
  },
  en: {
    subject: "Welcome to Pet Ponderings!",
    html: `
      <p>Welcome to Pet Ponderings! We're happy to have you on board.</p>
      <p>Your account has been created for this email address, and you can start adding your pets and entries.</p>
      <p>If you run into any problems, you can contact us at <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a>.</p>
    `,
  },
} as const

export const sendWelcomeEmail = async (to: string, language: "fi" | "en" = "fi"): Promise<void> => {
  const content = WELCOME_EMAIL[language]
  await getBrevoClient().transactionalEmails.sendTransacEmail({
    sender: parseSender(env.EMAIL_FROM),
    to: [{ email: to }],
    subject: content.subject,
    htmlContent: content.html,
  })
}

export const sendPasswordResetEmail = async (to: string, resetUrl: string): Promise<void> => {
  await getBrevoClient().transactionalEmails.sendTransacEmail({
    sender: parseSender(env.EMAIL_FROM),
    to: [{ email: to }],
    subject: "Reset your Pet Ponderings password",
    htmlContent: `
      <p>Someone requested a password reset for this email address.</p>
      <p><a href="${resetUrl}">Click here to choose a new password</a>. This link expires in 1 hour.</p>
      <p>If you didn't request this, you can safely ignore this email.</p>
    `,
  })
}
