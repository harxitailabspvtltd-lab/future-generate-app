import { createSign } from 'node:crypto'
import { supabaseAdmin } from './supabase-admin'

type FcmMessage = {
  token: string
  title: string
  body: string
  url?: string
  notificationId?: string
}

function base64Url(input: string | Buffer) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
}

function getPrivateKey() {
  return process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n')
}

async function getAccessToken() {
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL
  const privateKey = getPrivateKey()

  if (!clientEmail || !privateKey) {
    return null
  }

  const now = Math.floor(Date.now() / 1000)
  const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
  const payload = base64Url(JSON.stringify({
    iss: clientEmail,
    scope: 'https://www.googleapis.com/auth/firebase.messaging',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  }))
  const unsignedJwt = `${header}.${payload}`
  const signature = createSign('RSA-SHA256').update(unsignedJwt).sign(privateKey)
  const jwt = `${unsignedJwt}.${base64Url(signature)}`

  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  })

  if (!response.ok) {
    console.error('FCM OAuth failed:', await response.text())
    return null
  }

  const data = await response.json()
  return data.access_token as string
}

export async function sendFcmToUser(userId: string, title: string, body: string, url?: string, notificationId?: string) {
  const projectId = process.env.FIREBASE_PROJECT_ID
  const accessToken = await getAccessToken()

  if (!projectId || !accessToken) {
    console.log('FCM skipped: FIREBASE_PROJECT_ID/FIREBASE_CLIENT_EMAIL/FIREBASE_PRIVATE_KEY not configured.')
    return { success: false, skipped: true }
  }

  const { data: tokens, error } = await supabaseAdmin
    .from('user_push_tokens')
    .select('device_token')
    .eq('user_id', userId)
    .eq('is_active', true)

  if (error || !tokens?.length) {
    return { success: !error, sent: 0, error }
  }

  const results = await Promise.all(tokens.map(({ device_token }) =>
    sendFcmMessage({ token: device_token, title, body, url, notificationId }, projectId, accessToken)
  ))

  const invalidTokens = results
    .filter((result) => result.invalidToken)
    .map((result) => result.token)

  if (invalidTokens.length) {
    await supabaseAdmin
      .from('user_push_tokens')
      .update({ is_active: false, last_updated: new Date().toISOString() })
      .in('device_token', invalidTokens)
  }

  return {
    success: results.some((result) => result.ok),
    sent: results.filter((result) => result.ok).length,
    failed: results.filter((result) => !result.ok).length,
  }
}

async function sendFcmMessage(message: FcmMessage, projectId: string, accessToken: string) {
  const response = await fetch(`https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      message: {
        token: message.token,
        notification: {
          title: message.title,
          body: message.body,
        },
        data: {
          title: message.title,
          body: message.body,
          url: message.url || `${(process.env.NEXT_PUBLIC_APP_URL || 'https://fgs-erp.online').replace(/\/$/, '')}/notifications`,
          notification_id: message.notificationId || '',
          source: 'F.G.S',
        },
        android: {
          priority: 'HIGH',
          notification: {
            channel_id: 'fgs_notifications',
            sound: 'default',
            default_vibrate_timings: true,
            notification_priority: 'PRIORITY_HIGH',
          },
        },
      },
    }),
  })

  if (response.ok) {
    return { ok: true, token: message.token }
  }

  const text = await response.text()
  const invalidToken = response.status === 400 || response.status === 404
  console.error('FCM send failed:', text)
  return { ok: false, token: message.token, invalidToken }
}
