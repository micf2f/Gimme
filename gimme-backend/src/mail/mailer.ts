import nodemailer from 'nodemailer'
import { env, isProd } from '../config/env.js'

type MailMessage = {
  to: string
  subject: string
  text: string
  html?: string
  /** Files shown inside the HTML via `cid:` (e.g. the wish photo), not as downloads */
  inlineImages?: { cid: string, filename: string, contentType: string, content: Buffer }[]
}

type Mailer = {
  send: (message: MailMessage) => Promise<void>
  /** false = `inlineImages` can't be sent: emails must link to the photo instead (see `emailPhotoUrl`) */
  inlineImages: boolean
}

/** Development: prints the email, so links can be copied from the server log */
const consoleMailer: Mailer = {
  inlineImages: true,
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

  // A wrong host or password shows up in the log at startup
  transport.verify()
    .then(() => console.log(`Mail: SMTP ready (${host}:${env.SMTP_PORT}), emails are sent for real`))
    .catch((error: Error) => console.error(`Mail: SMTP connection failed (${host}:${env.SMTP_PORT}): ${error.message}`))

  return {
    inlineImages: true,
    send: async ({ inlineImages, ...message }) => {
      await transport.sendMail({
        from: { name: env.MAIL_FROM_NAME, address: senderAddress() },
        ...message,
        attachments: inlineImages?.map(image => ({ ...image, contentDisposition: 'inline' as const })),
      })
    },
  }
}

const BREVO_SEND_URL = 'https://api.brevo.com/v3/smtp/email'

/**
 * Brevo's HTTPS API: works where SMTP ports are blocked (Render's free plan). The sender address must be
 * verified in Brevo. Its API can't send `cid:` images, so wish emails link to the photo (`emailPhotoUrl`).
 */
const createBrevoMailer = (apiKey: string): Mailer => {
  if (senderAddress() === PLACEHOLDER_FROM) {
    console.error('Mail: set MAIL_FROM to the sender address verified in Brevo, emails will be refused')
  }
  if (!env.PUBLIC_URL) {
    console.warn('Mail: PUBLIC_URL is not set, wish emails show the theme symbol instead of the photo')
  }
  console.log('Mail: sending through the Brevo API, emails are sent for real')

  return {
    inlineImages: false,
    send: async ({ to, subject, text, html }) => {
      const response = await fetch(BREVO_SEND_URL, {
        method: 'POST',
        headers: { 'api-key': apiKey, 'content-type': 'application/json', 'accept': 'application/json' },
        body: JSON.stringify({
          sender: { name: env.MAIL_FROM_NAME, email: senderAddress() },
          to: [{ email: to }],
          subject,
          textContent: text,
          htmlContent: html,
        }),
        signal: AbortSignal.timeout(15_000),
      })
      if (!response.ok) {
        throw new Error(`Brevo refused the email (${response.status}): ${await response.text()}`)
      }
    },
  }
}

const createMailer = (): Mailer => {
  if (env.BREVO_API_KEY) return createBrevoMailer(env.BREVO_API_KEY)
  if (env.SMTP_HOST) return createSmtpMailer(env.SMTP_HOST)
  const log = isProd ? console.warn : console.log
  log('Mail: neither BREVO_API_KEY nor SMTP_HOST is set, emails are printed to this console instead of being sent')
  return consoleMailer
}

export const mailer: Mailer = createMailer()

/**
 * Not awaited: the answer stays the same whatever happens (no email probing), failures only go to the log.
 * Takes a builder, so slow parts (reading the photo) happen after the response too. null = nothing to send.
 */
export const sendInBackground = (build: () => Promise<MailMessage | null> | MailMessage | null, what: string) => {
  Promise.resolve()
    .then(build)
    .then(message => message && mailer.send(message))
    .catch(error => console.error(`Failed to send ${what} email:`, error))
}

/** Where mail apps download a wish photo (JPEG); null when this server has no public address */
export const emailPhotoUrl = (imageId: string) =>
  env.PUBLIC_URL ? `${env.PUBLIC_URL}/api/images/${encodeURIComponent(imageId)}/email.jpg` : null
