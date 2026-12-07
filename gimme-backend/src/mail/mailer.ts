import nodemailer from 'nodemailer'
import { env, isProd } from '../config/env.js'

export type MailMessage = {
  to: string
  subject: string
  text: string
  html?: string
  /** Files shown inside the HTML via `cid:` (e.g. the wish photo), not as downloads */
  inlineImages?: { cid: string, filename: string, contentType: string, content: Buffer }[]
}

type Mailer = { send: (message: MailMessage) => Promise<void> }

/** Dev fallback: prints the email so you can copy links from the server log. */
const consoleMailer: Mailer = {
  send: async ({ to, subject, text }) => {
    console.log(`\n--- email to ${to} ---\nSubject: ${subject}\n\n${text}\n--- end email ---\n`)
  },
}

const PLACEHOLDER_FROM = 'no-reply@gimme.local'

/**
 * Sender: always the app's name (MAIL_FROM_NAME, "Gimme"), never the mailbox owner's own name.
 * Address: the one in MAIL_FROM ("Name <a@b>" or just "a@b"); while MAIL_FROM is still the placeholder, the
 * SMTP login (Gmail only sends from the account's own address or its verified aliases).
 */
const senderAddress = () => {
  const address = (/<([^>]+)>/.exec(env.MAIL_FROM)?.[1] ?? env.MAIL_FROM).trim()
  if (address === PLACEHOLDER_FROM && env.SMTP_USER?.includes('@')) return env.SMTP_USER
  return address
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
    send: async ({ inlineImages, ...message }) => {
      await transport.sendMail({
        from: { name: env.MAIL_FROM_NAME, address: senderAddress() },
        ...message,
        attachments: inlineImages?.map(image => ({ ...image, contentDisposition: 'inline' as const })),
      })
    },
  }
}

if (!env.SMTP_HOST) {
  const log = isProd ? console.warn : console.log
  log('Mail: SMTP_HOST is not set, emails are printed to this console instead of being sent')
}

export const mailer: Mailer = env.SMTP_HOST ? createSmtpMailer(env.SMTP_HOST) : consoleMailer
