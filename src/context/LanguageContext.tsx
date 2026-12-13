import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { doc, updateDoc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import {
  DEFAULT_LANGUAGE,
  LanguageCode,
  SUPPORTED_LANGUAGES,
  AppLanguage,
} from '../i18n/languages';
import { TRANSLATIONS } from '../i18n/translations';

const STORAGE_LANG_KEY = '@world_sports_app_language';

function formatTranslation(
  langCode: LanguageCode,
  key: string,
  params?: Record<string, string | number>
): string {
  const langDict = TRANSLATIONS[langCode] || {};
  const defaultDict = TRANSLATIONS[DEFAULT_LANGUAGE] || {};
  let text = langDict[key] ?? defaultDict[key] ?? key;

  if (params) {
    Object.entries(params).forEach(([paramKey, paramValue]) => {
      text = text.replace(new RegExp(`\\{\\{\\s*${paramKey}\\s*\\}\\}`, 'g'), String(paramValue));
    });
  }
  return text;
}

interface LanguageContextValue {
  language: LanguageCode;
  languageInfo: AppLanguage;
  isRTL: boolean;
  setLanguage: (code: LanguageCode) => Promise<void>;
  t: (key: string, params?: Record<string, string | number>) => string;
  tForLanguage: (
    code: LanguageCode,
    key: string,
    params?: Record<string, string | number>
  ) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  language: DEFAULT_LANGUAGE,
  languageInfo: SUPPORTED_LANGUAGES[0],
  isRTL: false,
  setLanguage: async () => {},
  t: (key: string, params?: Record<string, string | number>) =>
    formatTranslation(DEFAULT_LANGUAGE, key, params),
  tForLanguage: (code, key, params) => formatTranslation(code, key, params),
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<LanguageCode>(DEFAULT_LANGUAGE);
  const [currentUserId, setCurrentUserId] = useState<string>('');

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [savedLang, savedEmail] = await Promise.all([
          AsyncStorage.getItem(STORAGE_LANG_KEY),
          AsyncStorage.getItem('@saved_user_email'),
        ]);

        if (!mounted) return;

        if (savedLang && SUPPORTED_LANGUAGES.some(l => l.code === savedLang)) {
          setLanguageState(savedLang as LanguageCode);
        } else {
          setLanguageState(DEFAULT_LANGUAGE);
        }

        if (savedEmail) {
          const uid = savedEmail.toLowerCase().replace(/[^a-z0-9]/g, '_');
          setCurrentUserId(uid);
        }
      } catch (e) {
        console.error('Error loading saved language:', e);
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!currentUserId) return;
    const unsub = onSnapshot(doc(db, 'users', currentUserId), snap => {
      if (!snap.exists()) return;
      const data = snap.data() as { language?: string };
      if (data.language && SUPPORTED_LANGUAGES.some(l => l.code === data.language)) {
        const remoteLang = data.language as LanguageCode;
        setLanguageState(prev => (prev !== remoteLang ? remoteLang : prev));
        AsyncStorage.setItem(STORAGE_LANG_KEY, remoteLang).catch(() => {});
      }
    });
    return () => unsub();
  }, [currentUserId]);

  const setLanguage = useCallback(async (code: LanguageCode) => {
    if (!SUPPORTED_LANGUAGES.some(l => l.code === code)) return;

    setLanguageState(code);

    try {
      await AsyncStorage.setItem(STORAGE_LANG_KEY, code);

      const savedEmail = await AsyncStorage.getItem('@saved_user_email');
      if (savedEmail) {
        const uid = savedEmail.toLowerCase().replace(/[^a-z0-9]/g, '_');
        await updateDoc(doc(db, 'users', uid), { language: code }).catch(() => {});
      }
    } catch (e) {
      console.error('Error persisting language:', e);
    }
  }, []);

  const t = useCallback(
    (key: string, params?: Record<string, string | number>): string =>
      formatTranslation(language, key, params),
    [language]
  );

  const tForLanguage = useCallback(
    (code: LanguageCode, key: string, params?: Record<string, string | number>): string =>
      formatTranslation(code, key, params),
    []
  );

  const languageInfo = useMemo(
    () => SUPPORTED_LANGUAGES.find(l => l.code === language) || SUPPORTED_LANGUAGES[0],
    [language]
  );

  const isRTL = languageInfo.isRTL;

  const value = useMemo(
    () => ({
      language,
      languageInfo,
      isRTL,
      setLanguage,
      t,
      tForLanguage,
    }),
    [language, languageInfo, isRTL, setLanguage, t, tForLanguage]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export const useLanguage = () => useContext(LanguageContext);