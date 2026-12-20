import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  Alert,
  Linking,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { signOut } from 'firebase/auth';
import { auth } from '../../firebase'; // התאם לנתיב קובץ ה-Firebase שלך אם שונה
import { useLanguage } from '../../context/LanguageContext';
import { SUPPORTED_LANGUAGES, LanguageCode } from '../../i18n/languages';

export default function SettingsScreen({
  navigation,
  onLogout,
}: {
  navigation?: any;
  onLogout?: () => void;
}) {
  const {
    t,
    tForLanguage,
    language,
    languageInfo,
    isRTL,
    isManualLanguage,
    setLanguage,
    resetToDeviceLanguage,
  } = useLanguage();
  const [languagesModalOpen, setLanguagesModalOpen] = useState(false);
  const [isUpdatingLang, setIsUpdatingLang] = useState(false);

  const applyLanguageAndSync = async (code: LanguageCode) => {
    if (isUpdatingLang) return;
    setIsUpdatingLang(true);

    try {
      const selectedLang = SUPPORTED_LANGUAGES.find(item => item.code === code);
      setLanguagesModalOpen(false);
      await setLanguage(code);

      const label = selectedLang
        ? `${selectedLang.flag} ${selectedLang.nativeName} (${selectedLang.name})`
        : code.toUpperCase();

      Alert.alert(
        tForLanguage(code, 'languageUpdatedTitle'),
        tForLanguage(code, 'languageUpdatedMsg', { lang: label })
      );
    } finally {
      setIsUpdatingLang(false);
    }
  };

  const handleResetToDevice = async () => {
    if (isUpdatingLang) return;
    setIsUpdatingLang(true);

    try {
      setLanguagesModalOpen(false);
      await resetToDeviceLanguage();
      Alert.alert(
        t('languageUpdatedTitle'),
        t('deviceLanguageSyncedMsg') === 'deviceLanguageSyncedMsg'
          ? 'Language synced with your device settings.'
          : t('deviceLanguageSyncedMsg')
      );
    } finally {
      setIsUpdatingLang(false);
    }
  };

  const handleLogout = async () => {
    Alert.alert(t('logout'), t('logoutConfirmMsg'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('logout'),
        style: 'destructive',
        onPress: async () => {
          try {
            await signOut(auth);
          } catch {
            // ממשיך לניקוי מקומי גם אם אין סשן פעיל
          }
          await AsyncStorage.removeItem('@saved_user_email');
          if (onLogout) onLogout();
        },
      },
    ]);
  };

  const renderSectionHeader = (title: string) => (
    <Text
      style={[
        styles.sectionHeader,
        {
          textAlign: isRTL ? 'right' : 'left',
          writingDirection: isRTL ? 'rtl' : 'ltr',
        },
      ]}
    >
      {title}
    </Text>
  );

  const renderSettingItem = (
    icon: keyof typeof Ionicons.glyphMap,
    title: string,
    value?: string,
    onPress?: () => void,
    isDestructive: boolean = false
  ) => (
    <TouchableOpacity
      style={[styles.settingItem, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View
        style={[
          styles.settingLeft,
          {
            flexDirection: isRTL ? 'row-reverse' : 'row',
            marginRight: isRTL ? 0 : 10,
            marginLeft: isRTL ? 10 : 0,
          },
        ]}
      >
        <Ionicons
          name={icon}
          size={20}
          color={isDestructive ? '#EF4444' : '#FAFAFA'}
          style={[
            styles.settingIcon,
            { marginRight: isRTL ? 0 : 14, marginLeft: isRTL ? 14 : 0 },
          ]}
        />
        <Text
          style={[
            styles.settingText,
            {
              textAlign: isRTL ? 'right' : 'left',
              writingDirection: isRTL ? 'rtl' : 'ltr',
            },
            isDestructive && { color: '#EF4444' },
          ]}
        >
          {title}
        </Text>
      </View>

      <View style={[styles.settingRight, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        {value ? <Text style={styles.settingValue}>{value}</Text> : null}
        <Ionicons
          name={isRTL ? 'chevron-back' : 'chevron-forward'}
          size={16}
          color="#71717A"
        />
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <View style={[styles.headerRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <TouchableOpacity
          onPress={() => (navigation?.goBack ? navigation.goBack() : null)}
          style={styles.backButton}
        >
          <Ionicons
            name={isRTL ? 'chevron-forward' : 'chevron-back'}
            size={24}
            color="#FAFAFA"
          />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('settingsAndActivity')}</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <TouchableOpacity
          style={[styles.searchBar, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
          activeOpacity={0.8}
        >
          <Ionicons
            name="search"
            size={18}
            color="#71717A"
            style={{ marginRight: isRTL ? 0 : 8, marginLeft: isRTL ? 8 : 0 }}
          />
          <Text
            style={[
              styles.searchText,
              {
                textAlign: isRTL ? 'right' : 'left',
                writingDirection: isRTL ? 'rtl' : 'ltr',
              },
            ]}
          >
            {t('search')}
          </Text>
        </TouchableOpacity>

        {renderSectionHeader(t('yourAccount'))}
        {renderSettingItem('person-outline', t('metaAccount'), t('accountDetailsSub'), () => {
          Alert.alert(t('metaAccount'), t('accountDetailsDesc'));
        })}

        {renderSectionHeader(t('howYouUseApp', { app: t('appName') }))}
        {renderSettingItem('bookmark-outline', t('saved'), '', () =>
          Alert.alert(t('saved'), t('savedDesc'))
        )}
        {renderSettingItem('time-outline', t('yourActivity'), '', () =>
          Alert.alert(t('yourActivity'), t('yourActivityDesc'))
        )}
        {renderSettingItem('notifications-outline', t('notifications'), t('onStatus'), () =>
          Alert.alert(t('notifications'), t('notificationsDesc'))
        )}
        {renderSettingItem('moon-outline', t('timeManagement'), '', () =>
          Alert.alert(t('timeManagement'), t('timeManagementDesc'))
        )}

        {renderSectionHeader(t('whoCanSeeContent'))}
        {renderSettingItem('lock-closed-outline', t('accountPrivacy'), t('publicStatus'), () =>
          Alert.alert(t('privacy'), t('privacyDesc'))
        )}
        {renderSettingItem('people-outline', t('closeFriends'), '0', () =>
          Alert.alert(t('closeFriends'), t('closeFriendsDesc'))
        )}
        {renderSettingItem('eye-off-outline', t('hideStoryAndLive'), '', () =>
          Alert.alert(t('hide'), t('hideDesc'))
        )}

        {renderSectionHeader(t('howOthersInteract'))}
        {renderSettingItem('chatbubble-outline', t('messagesAndReplies'), '', () =>
          Alert.alert(t('tabMessages'), t('messagesPrivacyDesc'))
        )}
        {renderSettingItem('at-outline', t('tagsAndMentions'), '', () =>
          Alert.alert(t('tags'), t('tagsDesc'))
        )}
        {renderSettingItem('chatbubbles-outline', t('commentsTitle'), '', () =>
          Alert.alert(t('commentsTitle'), t('commentsFilterDesc'))
        )}

        {renderSectionHeader(t('yourAppAndMedia'))}
        {renderSettingItem('phone-portrait-outline', t('devicePermissions'), '', () =>
          Alert.alert(t('permissions'), t('permissionsDesc'))
        )}
        {renderSettingItem(
          'language-outline',
          t('languagesButton'),
          `${languageInfo.flag} ${languageInfo.nativeName}`,
          () => setLanguagesModalOpen(true)
        )}
        {renderSettingItem('cellular-outline', t('mediaQuality'), '', () =>
          Alert.alert(t('mediaQuality'), t('mediaQualityDesc'))
        )}

        {renderSectionHeader(t('moreInfoAndSupport'))}
        {renderSettingItem('help-circle-outline', t('help'), '', () =>
          Linking.openURL('https://support.google.com')
        )}
        {renderSettingItem('shield-checkmark-outline', t('privacyCenter'), '', () =>
          Linking.openURL('https://privacy.google.com')
        )}
        {renderSettingItem('information-circle-outline', t('about'), '', () =>
          Alert.alert(t('aboutApp', { app: t('appName') }), t('aboutDesc'))
        )}

        {renderSectionHeader(t('loginSection'))}
        {renderSettingItem('log-out-outline', t('logout'), '', handleLogout, true)}
      </ScrollView>

      <Modal
        visible={languagesModalOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setLanguagesModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={[styles.modalHeader, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <Text style={styles.modalTitle}>
                {t('selectLanguage')} ({SUPPORTED_LANGUAGES.length})
              </Text>
              <TouchableOpacity onPress={() => setLanguagesModalOpen(false)} style={styles.closeBtn}>
                <Ionicons name="close" size={22} color="#FAFAFA" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.langList}>
              <TouchableOpacity
                style={[
                  styles.langRow,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                  !isManualLanguage && styles.langRowActive,
                ]}
                onPress={handleResetToDevice}
                activeOpacity={0.75}
                disabled={isUpdatingLang}
              >
                <View
                  style={[
                    styles.langLeft,
                    { flexDirection: isRTL ? 'row-reverse' : 'row' },
                  ]}
                >
                  <Ionicons name="phone-portrait-outline" size={22} color="#FACC15" />
                  <View>
                    <Text
                      style={[
                        styles.langNative,
                        { textAlign: isRTL ? 'right' : 'left' },
                      ]}
                    >
                      {t('deviceLanguage') === 'deviceLanguage'
                        ? 'Device Language (Auto)'
                        : t('deviceLanguage')}
                    </Text>
                    <Text
                      style={[
                        styles.langEnglish,
                        { textAlign: isRTL ? 'right' : 'left' },
                      ]}
                    >
                      {languageInfo.flag} {languageInfo.nativeName}
                    </Text>
                  </View>
                </View>

                {!isManualLanguage ? (
                  <Ionicons name="checkmark-circle" size={22} color="#22C55E" />
                ) : (
                  <Ionicons
                    name={isRTL ? 'chevron-back' : 'chevron-forward'}
                    size={18}
                    color="#71717A"
                  />
                )}
              </TouchableOpacity>

              {SUPPORTED_LANGUAGES.map(langItem => {
                const active = isManualLanguage && langItem.code === language;
                return (
                  <TouchableOpacity
                    key={langItem.code}
                    style={[
                      styles.langRow,
                      { flexDirection: isRTL ? 'row-reverse' : 'row' },
                      active && styles.langRowActive,
                    ]}
                    onPress={() => applyLanguageAndSync(langItem.code)}
                    activeOpacity={0.75}
                    disabled={isUpdatingLang}
                  >
                    <View
                      style={[
                        styles.langLeft,
                        { flexDirection: isRTL ? 'row-reverse' : 'row' },
                      ]}
                    >
                      <Text style={styles.langFlag}>{langItem.flag}</Text>
                      <View>
                        <Text
                          style={[
                            styles.langNative,
                            { textAlign: isRTL ? 'right' : 'left' },
                          ]}
                        >
                          {langItem.nativeName}
                        </Text>
                        <Text
                          style={[
                            styles.langEnglish,
                            { textAlign: isRTL ? 'right' : 'left' },
                          ]}
                        >
                          {langItem.name}
                          {langItem.code === 'en' ? ` • ${t('defaultBadge')}` : ''}
                        </Text>
                      </View>
                    </View>

                    {active ? (
                      <Ionicons name="checkmark-circle" size={22} color="#22C55E" />
                    ) : (
                      <Ionicons
                        name={isRTL ? 'chevron-back' : 'chevron-forward'}
                        size={18}
                        color="#71717A"
                      />
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#09090B' },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 50,
    paddingBottom: 12,
    backgroundColor: '#121215',
    borderBottomWidth: 1,
    borderBottomColor: '#27272A',
  },
  backButton: { padding: 4 },
  headerTitle: { color: '#FAFAFA', fontSize: 16, fontWeight: 'bold' },
  scrollContent: { paddingHorizontal: 16, paddingBottom: 40 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#18181B',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 40,
    marginVertical: 14,
    borderWidth: 1,
    borderColor: '#27272A',
  },
  searchText: { color: '#71717A', fontSize: 14 },
  sectionHeader: {
    color: '#71717A',
    fontSize: 13,
    fontWeight: '700',
    marginTop: 20,
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  settingItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: '#18181B',
  },
  settingLeft: { flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 10 },
  settingIcon: { marginRight: 14, width: 22 },
  settingText: { color: '#FAFAFA', fontSize: 14, fontWeight: '500' },
  settingRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  settingValue: { color: '#71717A', fontSize: 12 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#121215',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '85%',
    paddingBottom: 28,
    borderTopWidth: 1,
    borderColor: '#27272A',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#27272A',
  },
  modalTitle: { color: '#FAFAFA', fontSize: 16, fontWeight: '700' },
  closeBtn: { padding: 4 },
  langList: { paddingHorizontal: 14, paddingTop: 10 },
  langRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 6,
    backgroundColor: '#18181B',
  },
  langRowActive: {
    borderWidth: 1,
    borderColor: '#22C55E',
    backgroundColor: 'rgba(34, 197, 94, 0.1)',
  },
  langLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  langFlag: { fontSize: 22 },
  langNative: { color: '#FAFAFA', fontSize: 15, fontWeight: '600' },
  langEnglish: { color: '#A1A1AA', fontSize: 12, marginTop: 1 },
});