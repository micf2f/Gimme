import nodemailer from 'nodemailer'
import { env, isProd } from '../config/env.js'

export type MailMessage = {
  to: string
  subject: string
  text: string
  html?: string
}

type Mailer = { send: (message: MailMessage) => Promise<void> }

/** Dev fallback: prints the email so you can copy links from the server log. */
const consoleMailer: Mailer = {
  send: async ({ to, subject, text }) => {
    console.log(`\n--- email to ${to} ---\nSubject: ${subject}\n\n${text}\n--- end email ---\n`)
  },
}

const createSmtpMailer = (host: string): Mailer => {
  const transport = nodemailer.createTransport({
    host,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
  })

  // Check the SMTP settings at startup, so a wrong host/password shows up right away (never blocks startup)
  transport.verify()
    .then(() => console.log(`Mail: SMTP ready (${host}:${env.SMTP_PORT}), emails are sent for real`))
    .catch((error: Error) => console.error(`Mail: SMTP connection failed (${host}:${env.SMTP_PORT}): ${error.message}`))

  return {
    send: async (message) => {
      await transport.sendMail({ from: env.MAIL_FROM, ...message })
    },
  }
}

if (!env.SMTP_HOST) {
  const log = isProd ? console.warn : console.log
  log('Mail: SMTP_HOST is not set, emails are printed to this console instead of being sent')
}

export const mailer: Mailer = env.SMTP_HOST ? createSmtpMailer(env.SMTP_HOST) : consoleMailer
