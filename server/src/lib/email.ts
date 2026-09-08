import { Resend } from "resend"
import { env } from "../env.js"

let resendClient: Resend | undefined

const getResendClient = (): Resend => {
  resendClient ??= new Resend(env.RESEND_API_KEY)
  return resendClient
}

export const sendPasswordResetEmail = async (to: string, resetUrl: string): Promise<void> => {
  const { error } = await getResendClient().emails.send({
    from: env.EMAIL_FROM,
    to,
    subject: "Reset your Pet Ponderings password",
    html: `
      <p>Someone requested a password reset for this email address.</p>
      <p><a href="${resetUrl}">Click here to choose a new password</a>. This link expires in 1 hour.</p>
      <p>If you didn't request this, you can safely ignore this email.</p>
    `,
  })

  if (error) {
    throw new Error(`Failed to send password reset email: ${error.message}`)
  }
}
