import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { api, errorMessage } from './api';

/**
 * Push notifications (Expo Push Service).
 *
 * Remote push requires a development build with an EAS project ID and
 * credentials configured; in Expo Go / preview builds we fail soft and explain
 * why in the UI. Token registration is persisted server-side against the user
 * (see POST /api/notifications/push-token).
 */

let handlerConfigured = false;

export function configureNotifications(): void {
  if (handlerConfigured || Platform.OS === 'web') return;
  handlerConfigured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

export interface PushRegistrationResult {
  token: string | null;
  reason?: string;
}

function expoProjectId(): string | undefined {
  const extra = (Constants.expoConfig?.extra ?? {}) as { eas?: { projectId?: string } };
  return extra.eas?.projectId ?? Constants.easConfig?.projectId ?? undefined;
}

export async function enablePushNotifications(): Promise<PushRegistrationResult> {
  if (Platform.OS === 'web') {
    return { token: null, reason: 'Push notifications are available in the iOS and Android apps.' };
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Order updates',
      description: 'Payment confirmations, dispatch notices and delivery updates.',
      importance: Notifications.AndroidImportance.DEFAULT,
      lightColor: '#5737E8',
    });
  }

  try {
    const existing = await Notifications.getPermissionsAsync();
    let status = existing.status;
    if (status !== 'granted') {
      const requested = await Notifications.requestPermissionsAsync();
      status = requested.status;
    }
    if (status !== 'granted') {
      return {
        token: null,
        reason: 'Notifications are turned off for VibeStore. You can enable them in your device settings.',
      };
    }

    const projectId = expoProjectId();
    if (!projectId) {
      return {
        token: null,
        reason: 'Push needs an EAS project ID. Add one with `eas init` in apps/mobile, then rebuild the app.',
      };
    }

    const result = await Notifications.getExpoPushTokenAsync({ projectId });
    await api.http.request('/notifications/push-token', {
      method: 'POST',
      body: { token: result.data, platform: Platform.OS === 'ios' ? 'ios' : 'android' },
    });
    return { token: result.data };
  } catch (error) {
    return { token: null, reason: errorMessage(error, 'Could not enable push notifications right now.') };
  }
}

export async function disablePushNotifications(token: string): Promise<void> {
  await api.http.request('/notifications/push-token', { method: 'DELETE', body: { token } });
}
