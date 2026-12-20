import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Localization from 'expo-localization';
import { doc, setDoc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import {
  DEFAULT_LANGUAGE,
  LanguageCode,
  SUPPORTED_LANGUAGES,
  AppLanguage,
} from '../i18n/languages';
import { TRANSLATIONS } from '../i18n/translations';

const STORAGE_LANG_KEY = '@world_sports_app_language';
const STORAGE_MANUAL_KEY = '@world_sports_lang_manual';
const STORAGE_DEVICE_LANG_KEY = '@world_sports_last_device_lang';

function normalizeLanguageCode(raw?: string | null): LanguageCode | null {
  if (!raw) return null;
  const cleaned = raw.trim();
  const exact = SUPPORTED_LANGUAGES.find(l => l.code === cleaned);
  if (exact) return exact.code;

  const base = cleaned.split('-')[0].toLowerCase();
  const partial = SUPPORTED_LANGUAGES.find(l => l.code.toLowerCase() === base);
  return partial ? partial.code : null;
}

function getDeviceSupportedLanguage(): LanguageCode | null {
  const locales = Localization.getLocales();
  for (const locale of locales) {
    const matched =
      normalizeLanguageCode(locale.languageTag) ||
      normalizeLanguageCode(locale.languageCode);
    if (matched) return matched;
  }
  return null;
}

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
      text = text.replace(
        new RegExp(`\\{\\{\\s*${paramKey}\\s*\\}\\}`, 'g'),
        String(paramValue)
      );
    });
  }
  return text;
}

interface LanguageContextValue {
  language: LanguageCode;
  languageInfo: AppLanguage;
  isRTL: boolean;
  isManualLanguage: boolean;
  setLanguage: (code: LanguageCode) => Promise<void>;
  resetToDeviceLanguage: () => Promise<void>;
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
  isManualLanguage: false,
  setLanguage: async () => {},
  resetToDeviceLanguage: async () => {},
  t: (key: string, params?: Record<string, string | number>) =>
    formatTranslation(DEFAULT_LANGUAGE, key, params),
  tForLanguage: (code, key, params) => formatTranslation(code, key, params),
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<LanguageCode>(DEFAULT_LANGUAGE);
  const [isManualLanguage, setIsManualLanguage] = useState<boolean>(false);
  const [currentUserId, setCurrentUserId] = useState<string>('');
  const lastLocalChangeRef = useRef<number>(0);

  const resolveLanguage = useCallback(async () => {
    try {
      const [savedLang, manualFlag, lastDeviceLang, savedEmail] = await Promise.all([
        AsyncStorage.getItem(STORAGE_LANG_KEY),
        AsyncStorage.getItem(STORAGE_MANUAL_KEY),
        AsyncStorage.getItem(STORAGE_DEVICE_LANG_KEY),
        AsyncStorage.getItem('@saved_user_email'),
      ]);

      const normalizedSaved = normalizeLanguageCode(savedLang);
      const manual = manualFlag === 'true' || Boolean(normalizedSaved);
      setIsManualLanguage(manual);

      const currentDeviceLang = getDeviceSupportedLanguage();
      if (currentDeviceLang && currentDeviceLang !== lastDeviceLang) {
        await AsyncStorage.setItem(STORAGE_DEVICE_LANG_KEY, currentDeviceLang).catch(() => {});
      }

      // עדיפות מלאה לשפה שנשמרה מקומית; אם אין בכלל — ברירת המחדל (אנגלית)
      const nextLang: LanguageCode = normalizedSaved || DEFAULT_LANGUAGE;

      if (!normalizedSaved) {
        await AsyncStorage.setItem(STORAGE_LANG_KEY, nextLang).catch(() => {});
      }

      setLanguageState(prev => (prev !== nextLang ? nextLang : prev));

      const uid = savedEmail
        ? savedEmail.toLowerCase().replace(/[^a-z0-9]/g, '_')
        : '';
      setCurrentUserId(prev => (prev !== uid ? uid : prev));
    } catch (e) {
      console.error('Error resolving language:', e);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    resolveLanguage().catch(() => {});

    const subscription = AppState.addEventListener('change', nextAppState => {
      if (!mounted) return;
      if (nextAppState === 'active') {
        resolveLanguage().catch(() => {});
      }
    });

    return () => {
      mounted = false;
      subscription.remove();
    };
  }, [resolveLanguage]);

  useEffect(() => {
    if (!currentUserId) return;
    const unsub = onSnapshot(doc(db, 'users', currentUserId), async snap => {
      if (!snap.exists()) return;
      if (Date.now() - lastLocalChangeRef.current < 4000) return;

      const [manualFlag, savedLang] = await Promise.all([
        AsyncStorage.getItem(STORAGE_MANUAL_KEY).catch(() => null),
        AsyncStorage.getItem(STORAGE_LANG_KEY).catch(() => null),
      ]);

      // אם כבר קיימת שפה שמורה מקומית או בחירה ידנית — אל תדרוס אותה מ-Firestore
      if (manualFlag === 'true' || normalizeLanguageCode(savedLang)) return;

      const data = snap.data() as { language?: string };
      const remoteLang = normalizeLanguageCode(data.language);
      if (remoteLang) {
        setLanguageState(prev => (prev !== remoteLang ? remoteLang : prev));
        AsyncStorage.setItem(STORAGE_LANG_KEY, remoteLang).catch(() => {});
      }
    });
    return () => unsub();
  }, [currentUserId]);

  const setLanguage = useCallback(async (code: LanguageCode) => {
    const normalized = normalizeLanguageCode(code);
    if (!normalized) return;

    lastLocalChangeRef.current = Date.now();
    setLanguageState(normalized);
    setIsManualLanguage(true);

    try {
      await Promise.all([
        AsyncStorage.setItem(STORAGE_LANG_KEY, normalized),
        AsyncStorage.setItem(STORAGE_MANUAL_KEY, 'true'),
      ]);

      const savedEmail = await AsyncStorage.getItem('@saved_user_email');
      if (savedEmail) {
        const uid = savedEmail.toLowerCase().replace(/[^a-z0-9]/g, '_');
        setCurrentUserId(prev => (prev !== uid ? uid : prev));
        await setDoc(doc(db, 'users', uid), { language: normalized }, { merge: true }).catch(
          () => {}
        );
      }
    } catch (e) {
      console.error('Error persisting language:', e);
    }
  }, []);

  const resetToDeviceLanguage = useCallback(async () => {
    lastLocalChangeRef.current = Date.now();
    setIsManualLanguage(false);

    const deviceLang = getDeviceSupportedLanguage() || DEFAULT_LANGUAGE;
    setLanguageState(deviceLang);

    try {
      await Promise.all([
        AsyncStorage.removeItem(STORAGE_MANUAL_KEY),
        AsyncStorage.setItem(STORAGE_LANG_KEY, deviceLang),
      ]);

      const savedEmail = await AsyncStorage.getItem('@saved_user_email');
      if (savedEmail) {
        const uid = savedEmail.toLowerCase().replace(/[^a-z0-9]/g, '_');
        setCurrentUserId(prev => (prev !== uid ? uid : prev));
        await setDoc(doc(db, 'users', uid), { language: deviceLang }, { merge: true }).catch(
          () => {}
        );
      }
    } catch (e) {
      console.error('Error resetting language to device:', e);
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
      isManualLanguage,
      setLanguage,
      resetToDeviceLanguage,
      t,
      tForLanguage,
    }),
    [
      language,
      languageInfo,
      isRTL,
      isManualLanguage,
      setLanguage,
      resetToDeviceLanguage,
      t,
      tForLanguage,
    ]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export const useLanguage = () => useContext(LanguageContext);