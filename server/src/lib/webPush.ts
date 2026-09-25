import webPush from "web-push"
import { env } from "../env.js"

export const isPushConfigured = Boolean(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY)

if (isPushConfigured) {
  webPush.setVapidDetails(env.VAPID_SUBJECT, env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY)
}

export type PushSubscriptionKeys = { endpoint: string; keys: { p256dh: string; auth: string } }

export type PushPayload = { title: string; body: string; tag: string }

/**
 * A push subscription becomes permanently invalid (uninstalled app, revoked
 * permission, expired endpoint) with a 404/410 from the push service - the
 * caller is expected to delete the subscription row when this is thrown.
 */
export class PushSubscriptionGoneError extends Error {}

export const sendPushNotification = async (
  subscription: PushSubscriptionKeys,
  payload: PushPayload
): Promise<void> => {
  if (!isPushConfigured) return

  try {
    await webPush.sendNotification(subscription, JSON.stringify(payload))
  } catch (error) {
    const statusCode = (error as { statusCode?: number }).statusCode
    if (statusCode === 404 || statusCode === 410) {
      throw new PushSubscriptionGoneError(subscription.endpoint)
    }
    throw error
  }
}
