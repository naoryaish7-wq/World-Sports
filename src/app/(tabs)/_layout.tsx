import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Tabs, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { View, ActivityIndicator, StyleSheet, I18nManager } from 'react-native';
import { useLanguage } from '../../context/LanguageContext';

export default function TabLayout() {
  const [isChecking, setIsChecking] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const router = useRouter();
  const { language, isRTL: contextIsRTL, t } = useLanguage();
  const isRTL = Boolean(contextIsRTL || language === 'he' || language === 'ar' || I18nManager.isRTL);

  const tr = useCallback(
    (key: string, fallback: string, params?: Record<string, string | number>): string => {
      const translated = t(key, params);
      let result = translated && translated !== key ? translated : fallback;
      if (params) {
        Object.entries(params).forEach(([paramKey, paramValue]) => {
          result = result.replace(
            new RegExp(`\\{\\{\\s*${paramKey}\\s*\\}\\}`, 'g'),
            String(paramValue)
          );
        });
      }
      return result;
    },
    [t]
  );

  const tabBarStyle = useMemo(
    () => ({
      backgroundColor: '#0d110f',
      borderTopColor: '#1f2e24',
      height: 60,
      paddingBottom: 8,
      flexDirection: (isRTL ? 'row-reverse' : 'row') as 'row' | 'row-reverse',
    }),
    [isRTL]
  );

  useEffect(() => {
    const verifyUser = async () => {
      try {
        const savedEmail = await AsyncStorage.getItem('@saved_user_email');
        if (savedEmail) {
          setIsAuthenticated(true);
        } else {
          setIsAuthenticated(false);
          router.replace('/'); 
        }
      } catch (e) {
        setIsAuthenticated(false);
        router.replace('/');
      } finally {
        setIsChecking(false);
      }
    };

    verifyUser();
  }, []);

  if (isChecking) {
    return (
      <View style={styles.loaderContainer}>
        <ActivityIndicator size="large" color="#eab308" />
      </View>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  return (
    <Tabs
      key={`tabs-${language}-${isRTL ? 'rtl' : 'ltr'}`}
      screenOptions={{
        headerShown: false,
        tabBarStyle,
        tabBarActiveTintColor: '#eab308',
        tabBarInactiveTintColor: '#888',
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: tr('tab_home', 'Home'),
          tabBarIcon: (props: any) => (
            <Ionicons name="home" size={props.size} color={props.color} />
          ),
        }}
      />
      <Tabs.Screen
        name="radar"
        options={{
          title: tr('tab_find', 'Find'),
          tabBarIcon: (props: any) => (
            <Ionicons name="football" size={props.size} color={props.color} />
          ),
        }}
      />
      <Tabs.Screen
        name="MessagesScreen"
        options={{
          title: tr('tab_messages', 'Messages'),
          tabBarIcon: (props: any) => (
            <Ionicons name="chatbubble" size={props.size} color={props.color} />
          ),
        }}
      />
      <Tabs.Screen
        name="discover"
        options={{
          title: tr('tab_discover', 'Discover'),
          tabBarIcon: (props: any) => (
            <Ionicons name="search" size={props.size} color={props.color} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: tr('tab_profile', 'Profile'),
          tabBarIcon: (props: any) => (
            <Ionicons name="person" size={props.size} color={props.color} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  loaderContainer: {
    flex: 1,
    backgroundColor: '#030703',
    justifyContent: 'center',
    alignItems: 'center',
  },
});