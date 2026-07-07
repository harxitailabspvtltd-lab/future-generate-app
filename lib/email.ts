import nodemailer from 'nodemailer'

const DEFAULT_SMTP_HOST = 'smtp.gmail.com'
const DEFAULT_SMTP_PORT = 587
const DEFAULT_SMTP_USER = 'fgstajapur@gmail.com'

export function getAppUrl() {
  return (process.env.NEXT_PUBLIC_APP_URL || 'https://fgs-erp.online').replace(/\/$/, '')
}

export function getMailFrom() {
  const user = process.env.SMTP_USER || DEFAULT_SMTP_USER
  return `"F.G.S" <${user}>`
}

export function createMailTransporter() {
  const port = Number.parseInt(process.env.SMTP_PORT || String(DEFAULT_SMTP_PORT), 10)
  const secure = port === 465

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || DEFAULT_SMTP_HOST,
    port,
    secure,
    auth: {
      user: process.env.SMTP_USER || DEFAULT_SMTP_USER,
      pass: process.env.SMTP_PASS
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
    tls: secure ? undefined : {
      rejectUnauthorized: false
    }
  })
}
