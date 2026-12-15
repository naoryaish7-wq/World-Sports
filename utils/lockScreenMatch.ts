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
export const ANDROID_WIDGET_PREFS_NAME = 'WorldSportsLockWidgetPrefs';
export const ANDROID_WIDGET_RECEIVER_ACTION = 'com.naor823.WorldSports.ACTION_UPDATE_LOCK_WIDGET';

type LockWidgetBridgeNative = {
  setMatchPayload(
    payload: string | null,
    key: string,
    appGroup: string,
    widgetKind: string
  ): Promise<boolean>;
};

type AndroidLockWidgetBridgeNative = {
  setMatchPayload?(
    payload: string | null,
    key: string,
    prefsName: string,
    receiverAction: string
  ): Promise<boolean> | void;
  updateWidget?(payload: string | null): Promise<boolean> | void;
};

const { LockWidgetBridge, AndroidLockWidgetBridge } = NativeModules as {
  LockWidgetBridge?: LockWidgetBridgeNative;
  AndroidLockWidgetBridge?: AndroidLockWidgetBridgeNative;
};

async function syncIosLockWidget(serializedMatch: string | null) {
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

async function syncAndroidLockWidget(serializedMatch: string | null) {
  if (AndroidLockWidgetBridge?.setMatchPayload) {
    await AndroidLockWidgetBridge.setMatchPayload(
      serializedMatch,
      LOCK_SCREEN_MATCH_STORAGE_KEY,
      ANDROID_WIDGET_PREFS_NAME,
      ANDROID_WIDGET_RECEIVER_ACTION
    );
    return;
  }

  if (AndroidLockWidgetBridge?.updateWidget) {
    await AndroidLockWidgetBridge.updateWidget(serializedMatch);
    return;
  }

  console.log('AndroidLockWidgetBridge not yet attached; synced via AsyncStorage & Firestore.');
}

async function syncNativeLockWidget(serializedMatch: string | null) {
  if (Platform.OS === 'ios') {
    await syncIosLockWidget(serializedMatch);
    return;
  }

  if (Platform.OS === 'android') {
    await syncAndroidLockWidget(serializedMatch);
  }
}

export async function syncJoinedMatchToLockWidget(
  userId: string | undefined,
  match: LockScreenMatchPayload | null
) {
  try {
    if (!match) {
      await AsyncStorage.removeItem(LOCK_SCREEN_MATCH_STORAGE_KEY).catch(() => {});
      await syncNativeLockWidget(null);

      if (userId) {
        await deleteDoc(doc(db, 'users', userId, 'activeMatch', 'current')).catch(() => {});
      }
      return;
    }

    const serialized = JSON.stringify(match);
    await AsyncStorage.setItem(LOCK_SCREEN_MATCH_STORAGE_KEY, serialized).catch(() => {});
    await syncNativeLockWidget(serialized);

    if (userId) {
      await setDoc(
        doc(db, 'users', userId, 'activeMatch', 'current'),
        {
          ...match,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      ).catch((err) => {
        console.warn('Firestore activeMatch sync failed (widget already updated locally):', err);
      });
    }
  } catch (err) {
    console.error('Error syncing active match for lock widget:', err);
  }
}