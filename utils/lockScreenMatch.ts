import { NativeModules, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { doc, setDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../src/firebase';

export type LockScreenMatchPayload = {
  matchId: string;
  title: string;
  sport: string;
  city: string;
  timeLabel: string;
  playersCount: number;
  maxPlayers?: number;
  joinedCode?: string;
};

export const LOCK_SCREEN_MATCH_STORAGE_KEY = 'world_sports_active_lock_match';
export const APP_GROUP_IDENTIFIER = 'group.com.naor823.WorldSports';
export const LOCK_WIDGET_KIND = 'WorldSportsLockWidget';

type LockWidgetBridgeNative = {
  setMatchPayload(
    payload: string | null,
    key: string,
    appGroup: string,
    widgetKind: string
  ): Promise<boolean>;
};

const { LockWidgetBridge } = NativeModules as { LockWidgetBridge?: LockWidgetBridgeNative };

async function syncNativeLockWidget(serializedMatch: string | null) {
  if (Platform.OS !== 'ios') {
    return;
  }

  if (!LockWidgetBridge?.setMatchPayload) {
    console.warn(
      'LockWidgetBridge is not available in this build. Rebuild with EAS / native iOS target.'
    );
    return;
  }

  await LockWidgetBridge.setMatchPayload(
    serializedMatch,
    LOCK_SCREEN_MATCH_STORAGE_KEY,
    APP_GROUP_IDENTIFIER,
    LOCK_WIDGET_KIND
  );
}

export async function syncJoinedMatchToLockWidget(
  userId: string | undefined,
  match: LockScreenMatchPayload | null
) {
  try {
    if (!match) {
      await AsyncStorage.removeItem(LOCK_SCREEN_MATCH_STORAGE_KEY);
      await syncNativeLockWidget(null);

      if (userId) {
        await deleteDoc(doc(db, 'users', userId, 'activeMatch', 'current')).catch(() => {});
      }
      return;
    }

    const serialized = JSON.stringify(match);
    await AsyncStorage.setItem(LOCK_SCREEN_MATCH_STORAGE_KEY, serialized);
    await syncNativeLockWidget(serialized);

    if (userId) {
      await setDoc(
        doc(db, 'users', userId, 'activeMatch', 'current'),
        {
          ...match,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
  } catch (err) {
    console.error('Error syncing active match for lock widget:', err);
  }
}