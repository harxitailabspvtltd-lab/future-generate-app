import { supabaseAdmin } from './supabase-admin'
import { sendFcmToUser } from './fcm'

export type NotificationPriority = 'critical' | 'warning' | 'normal' | 'info';

export interface NotificationPayload {
  userId: string;
  role: string;
  title: string;
  message: string;
  type: string;
  priority?: NotificationPriority;
  link?: string;
  schoolId?: string;
  actorId?: string;
  entityType?: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
  dedupeKey?: string;
}

export async function sendNotification(payload: NotificationPayload) {
  const { userId, role, title, message, type, priority = 'normal', link, schoolId, actorId, entityType, entityId, metadata, dedupeKey } = payload;
  console.log('Sending notification to DB:', { userId, title, type });

  try {
    // 1. Save to Database
    const { data, error } = await supabaseAdmin
      .from('notifications')
      .insert([
        {
          user_id: userId,
          role: role,
          title: title,
          message: message,
          type: type,
          priority: priority,
          link: link,
          school_id: schoolId,
          actor_id: actorId,
          entity_type: entityType,
          entity_id: entityId,
          metadata: metadata || {},
          dedupe_key: dedupeKey,
        },
      ])
      .select()
      .single();

    if (error) {
      console.error('Database error in sendNotification:', error);
      throw error;
    }
    
    console.log('Notification saved successfully:', data.id);

    await triggerPushNotification(userId, title, message, data.id, link);
    return { success: true, data };
  } catch (error) {
    console.error('Error sending notification:', error);
    return { success: false, error };
  }
}

async function triggerPushNotification(userId: string, title: string, message: string, notificationId: string, link?: string) {
  try {
    await sendFcmToUser(userId, title, message, link, notificationId);
  } catch (error) {
    console.error('Push notification failed:', error);
  }
}

export async function sendNotifications(payloads: NotificationPayload[]) {
  const unique = Array.from(new Map(payloads.map((payload) => [`${payload.userId}:${payload.dedupeKey || `${payload.type}:${payload.entityId || payload.title}`}`, payload])).values())
  const results = await Promise.allSettled(unique.map(sendNotification))
  return {
    sent: results.filter((result) => result.status === 'fulfilled' && result.value.success).length,
    failed: results.filter((result) => result.status === 'rejected' || !result.value.success).length,
  }
}
