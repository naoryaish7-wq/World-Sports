import React, { useEffect, useState } from 'react';
import { Platform, I18nManager, View } from 'react-native';
import { Slot } from 'expo-router';
import { AuthProvider } from '../context/AuthContext';
import { LanguageProvider } from '../context/LanguageContext';
import Purchases from 'react-native-purchases';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { WorldSportsSplash } from '../components/WorldSportsSplash';

I18nManager.allowRTL(false);
I18nManager.forceRTL(false);

export default function RootLayout() {
  const [splashVisible, setSplashVisible] = useState(true);

  useEffect(() => {
    const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

    if (Platform.OS === 'web' || isExpoGo) {
      console.log('RevenueCat SDK is disabled in Expo Go / Web mode for local development.');
      return;
    }

    Purchases.setDebugLogsEnabled(true);

    if (Platform.OS === 'ios') {
      Purchases.configure({ apiKey: 'appl_bFyjVtWGzsscPHWvvvujcGOoCBA' });
    } else if (Platform.OS === 'android') {
      Purchases.configure({ apiKey: 'goog_LWkMmHnhQfLUngiNzbBXkbjooDJ' });
    }
  }, []);

  return (
    <AuthProvider>
      <LanguageProvider>
        <View style={{ flex: 1 }}>
          <Slot />
          <WorldSportsSplash
  visible={splashVisible}
  durationMs={5000}
  onFinish={() => setSplashVisible(false)}
/>
        </View>
      </LanguageProvider>
    </AuthProvider>
  );
}