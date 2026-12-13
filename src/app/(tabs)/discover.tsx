import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  ScrollView,
  Image,
  TouchableOpacity,
  Modal,
  Dimensions,
  Alert,
  KeyboardAvoidingView,
  Platform,
  TouchableWithoutFeedback,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useVideoPlayer, VideoView } from 'expo-video';
import { setAudioModeAsync } from 'expo-audio';
import {
  collection,
  onSnapshot,
  doc,
  addDoc,
  updateDoc,
  arrayUnion,
  arrayRemove,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../../firebase';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { registerForPushNotificationsAsync } from '../../services/notificationService';
import { useLanguage } from '../../context/LanguageContext';

const { width } = Dimensions.get('window');

type ThemeMode = 'dark' | 'light';

type ThemePalette = {
  bgPrimary: string;
  bgSurface: string;
  bgElevated: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textSubtle: string;
  accent: string;
  accentTextOnButton: string;
  danger: string;
  modalOverlay: string;
};

const DARK_THEME: ThemePalette = {
  bgPrimary: '#09090B',
  bgSurface: '#121215',
  bgElevated: '#18181B',
  border: '#27272A',
  textPrimary: '#FAFAFA',
  textSecondary: '#E4E4E7',
  textMuted: '#A1A1AA',
  textSubtle: '#71717A',
  accent: '#EAB308',
  accentTextOnButton: '#09090B',
  danger: '#EF4444',
  modalOverlay: 'rgba(9,9,11,0.85)',
};

const LIGHT_THEME: ThemePalette = {
  bgPrimary: '#F8FAFC',
  bgSurface: '#FFFFFF',
  bgElevated: '#F1F5F9',
  border: '#E2E8F0',
  textPrimary: '#0F172A',
  textSecondary: '#334155',
  textMuted: '#64748B',
  textSubtle: '#64748B',
  accent: '#EAB308',
  accentTextOnButton: '#09090B',
  danger: '#DC2626',
  modalOverlay: 'rgba(15,23,42,0.55)',
};

type UserProfile = {
  uid: string;
  name: string;
  city: string;
  country?: string;
  age?: number;
  birthDate?: string;
  email: string;
  avatar?: string;
  sports?: string[];
  sport?: string;
  followers?: string[];
  following?: string[];
  pendingRequests?: string[];
  blockedUsers?: string[];
  expoPushToken?: string;
  pushToken?: string;
  isVip?: boolean;
  isPrivate?: boolean;
  themeMode?: ThemeMode;
};

type Comment = {
  id: string;
  userId?: string;
  user: string;
  avatarUrl: string;
  text: string;
  createdAt?: any;
};

type PostItem = {
  id: string;
  userId?: string;
  userEmail?: string;
  userName?: string;
  authorName?: string;
  imageUrl?: string;
  mediaType?: 'image' | 'video';
  caption?: string;
  text?: string;
  sport?: string;
  avatarUrl?: string;
  authorMeta?: string;
  likesList?: string[];
  comments?: Comment[];
  createdAt?: any;
};

const normalizeCountry = (rawCountry?: string): string => {
  const value = (rawCountry || '').trim();
  if (!value) return 'Israel';
  const lower = value.toLowerCase();
  if (lower === 'israel' || value === 'ישראל') return 'Israel';
  if (
    lower === 'usa' ||
    lower === 'united states' ||
    lower === 'us' ||
    value === 'ארצות הברית' ||
    value === 'ארה"ב'
  ) {
    return 'United States';
  }
  if (
    lower === 'uk' ||
    lower === 'united kingdom' ||
    lower === 'england' ||
    value === 'בריטניה' ||
    value === 'אנגליה'
  ) {
    return 'United Kingdom';
  }
  if (lower === 'spain' || value === 'ספרד') return 'Spain';
  if (lower === 'france' || value === 'צרפת') return 'France';
  if (lower === 'germany' || value === 'גרמניה') return 'Germany';
  if (lower === 'italy' || value === 'איטליה') return 'Italy';
  if (lower === 'brazil' || value === 'ברזיל') return 'Brazil';
  if (lower === 'argentina' || value === 'ארגנטינה') return 'Argentina';
  if (lower === 'portugal' || value === 'פורטוגל') return 'Portugal';
  if (lower === 'netherlands' || lower === 'holland' || value === 'הולנד') return 'Netherlands';
  if (lower === 'canada' || value === 'קנדה') return 'Canada';
  return value.charAt(0).toUpperCase() + value.slice(1);
};

const normalizeCity = (rawCity?: string): string => {
  const value = (rawCity || '').trim();
  if (!value) return 'Netanya';
  const lower = value.toLowerCase();
  if (value.includes('נתניה') || lower.includes('netanya')) return 'Netanya';
  if (value.includes('תל אביב') || lower.includes('tel aviv') || lower.includes('tel-aviv')) {
    return 'Tel Aviv';
  }
  if (value.includes('חיפה') || lower.includes('haifa')) return 'Haifa';
  if (
    value.includes('ראשון לציון') ||
    lower.includes('rishon lezion') ||
    lower.includes('rishon')
  ) {
    return 'Rishon LeZion';
  }
  if (value.includes('ירושלים') || lower.includes('jerusalem')) return 'Jerusalem';
  if (
    value.includes('באר שבע') ||
    lower.includes('beer sheva') ||
    lower.includes('beersheva')
  ) {
    return 'Beer Sheva';
  }
  return value.charAt(0).toUpperCase() + value.slice(1);
};

const isValidMediaUri = (uri?: string | null): uri is string => {
  if (!uri || typeof uri !== 'string') return false;
  const trimmed = uri.trim();
  if (!trimmed) return false;
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('file://') ||
    trimmed.startsWith('content://') ||
    trimmed.startsWith('ph://')
  );
};

const getSportIconName = (sport?: string): any => {
  const clean = (sport || '').toLowerCase();
  if (clean.includes('basket')) return 'basketball-outline';
  if (clean.includes('tennis')) return 'tennisball-outline';
  return 'football-outline';
};

function BidiText({
  text,
  style,
  isRTL,
  numberOfLines,
}: {
  text: string;
  style?: any;
  isRTL: boolean;
  numberOfLines?: number;
}) {
  const isPureLatinOrNum = /^[A-Za-z0-9\s.,!?:;/\-+@#$%^&*()_="'~|<>]+$/.test((text || '').trim());
  return (
    <Text
      numberOfLines={numberOfLines}
      style={[
        style,
        {
          writingDirection: isPureLatinOrNum ? 'ltr' : isRTL ? 'rtl' : 'ltr',
          textAlign: isRTL ? 'right' : 'left',
        },
      ]}
    >
      {text}
    </Text>
  );
}

function SafeImage({
  uri,
  style,
  placeholderText = 'P',
  placeholderStyle,
  textStyle,
  resizeMode = 'cover',
}: {
  uri?: string | null;
  style: any;
  placeholderText?: string;
  placeholderStyle?: any;
  textStyle?: any;
  resizeMode?: 'cover' | 'contain' | 'stretch' | 'repeat' | 'center';
}) {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [uri]);

  if (!isValidMediaUri(uri) || hasError) {
    return (
      <View style={[style, styles.avatarPlaceholder, placeholderStyle]}>
        <Text style={[styles.avatarLetter, textStyle]}>
          {placeholderText ? placeholderText[0].toUpperCase() : 'P'}
        </Text>
      </View>
    );
  }

  return (
    <Image
      source={{ uri }}
      style={style}
      resizeMode={resizeMode}
      onError={() => setHasError(true)}
    />
  );
}

function PostVideoPlayer({
  uri,
  isPaused,
  unavailableLabel = 'Video unavailable',
}: {
  uri: string;
  isPaused: boolean;
  unavailableLabel?: string;
}) {
  const player = useVideoPlayer(isValidMediaUri(uri) ? uri : null, p => {
    p.loop = true;
    p.staysActiveInBackground = false;
    p.muted = false;
    if (!isPaused) {
      try {
        p.play();
      } catch (e) {}
    }
  });

  useEffect(() => {
    try {
      if (isPaused) {
        player.pause();
      } else {
        player.play();
      }
    } catch (e) {}
  }, [isPaused, player]);

  useEffect(() => {
    return () => {
      try {
        player.pause();
      } catch (e) {}
    };
  }, [player]);

  if (!isValidMediaUri(uri)) {
    return (
      <View
        style={[
          styles.postImageContent,
          { justifyContent: 'center', alignItems: 'center', backgroundColor: '#121215' },
        ]}
      >
        <Ionicons name="videocam-off-outline" size={28} color="#A1A1AA" />
        <Text style={{ color: '#A1A1AA', fontSize: 12, marginTop: 6 }}>{unavailableLabel}</Text>
      </View>
    );
  }

  return (
    <VideoView
      style={styles.postImageContent}
      player={player}
      nativeControls={true}
      contentFit="cover"
    />
  );
}

function ProfileVideoThumbnail({ uri }: { uri: string }) {
  const player = useVideoPlayer(isValidMediaUri(uri) ? uri : null, p => {
    p.loop = false;
    p.staysActiveInBackground = false;
    p.muted = true;
  });

  useEffect(() => {
    try {
      player.pause();
      player.muted = true;
      player.currentTime = 0;
    } catch (e) {}

    return () => {
      try {
        player.pause();
        player.muted = true;
      } catch (e) {}
    };
  }, [player]);

  if (!isValidMediaUri(uri)) {
    return <View style={[styles.postThumbnailImage, { backgroundColor: '#18181B' }]} />;
  }

  return (
    <VideoView
      style={styles.postThumbnailImage}
      player={player}
      nativeControls={false}
      contentFit="cover"
    />
  );
}

const getTimeAgo = (timestamp: any, justNowLabel = 'Just now') => {
  if (!timestamp) return justNowLabel;
  try {
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    if (isNaN(date.getTime())) return justNowLabel;
    const seconds = Math.floor((new Date().getTime() - date.getTime()) / 1000);

    let interval = seconds / 31536000;
    if (interval > 1) return `${Math.floor(interval)}y`;
    interval = seconds / 2592000;
    if (interval > 1) return `${Math.floor(interval)}mo`;
    interval = seconds / 86400;
    if (interval > 1) return `${Math.floor(interval)}d`;
    interval = seconds / 3600;
    if (interval > 1) return `${Math.floor(interval)}h`;
    interval = seconds / 60;
    if (interval > 1) return `${Math.floor(interval)}m`;
    return justNowLabel;
  } catch (e) {
    return justNowLabel;
  }
};

export default function DiscoverScreen() {
  const { t, isRTL } = useLanguage();

  const tr = useCallback(
    (key: string, fallback: string, params?: Record<string, string | number>) => {
      const val = t(key, params);
      return !val || val === key ? fallback : val;
    },
    [t]
  );

  const alignStyle = useMemo(
    () => ({
      textAlign: (isRTL ? 'right' : 'left') as 'right' | 'left',
      writingDirection: (isRTL ? 'rtl' : 'ltr') as 'rtl' | 'ltr',
    }),
    [isRTL]
  );

  const rowDir = useMemo(
    () => ({
      flexDirection: (isRTL ? 'row-reverse' : 'row') as 'row-reverse' | 'row',
    }),
    [isRTL]
  );

  const formatCountryCityAge = useCallback(
    (person?: any): string => {
      const country = normalizeCountry(person?.country);
      const city = normalizeCity(person?.city);
      const age = person?.age || 20;
      return `📍 ${country}, ${city} | ${tr('ageLabel', 'Age')}: ${age}`;
    },
    [tr]
  );

  const [currentUserId, setCurrentUserId] = useState<string>('');
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [allPosts, setAllPosts] = useState<PostItem[]>([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [themeMode, setThemeMode] = useState<ThemeMode>('dark');

  const [selectedUserModalId, setSelectedUserModalId] = useState<string | null>(null);
  const [targetProfileUser, setTargetProfileUser] = useState<UserProfile | null>(null);
  const [targetActiveModalList, setTargetActiveModalList] = useState<'followers' | 'following' | null>(null);

  const [selectedPostModal, setSelectedPostModal] = useState<PostItem | null>(null);
  const [commentsModalPost, setCommentsModalPost] = useState<PostItem | null>(null);
  const [modalCommentInput, setModalCommentInput] = useState('');
  const [zoomedAvatarUri, setZoomedAvatarUri] = useState<string | null>(null);

  const lastTapRef = React.useRef<{ [postId: string]: number }>({});

  const palette = themeMode === 'light' ? LIGHT_THEME : DARK_THEME;
  const themedStyles = useMemo(() => createThemedStyles(palette), [palette]);

  const blockedUsersList = useMemo(
    () => (Array.isArray(currentUser?.blockedUsers) ? currentUser.blockedUsers : []),
    [currentUser?.blockedUsers]
  );

  useEffect(() => {
    setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: false,
      interruptionMode: 'mixWithOthers',
    }).catch(() => {});
  }, []);

  useEffect(() => {
    let isMounted = true;
    const syncSavedThemeAndUser = async () => {
      try {
        const [savedEmail, savedTheme] = await Promise.all([
          AsyncStorage.getItem('@saved_user_email'),
          AsyncStorage.getItem('@world_sports_theme_mode'),
        ]);
        if (!isMounted) return;
        if (savedTheme === 'light' || savedTheme === 'dark') {
          setThemeMode(savedTheme);
        }
        if (savedEmail) {
          const computedId = savedEmail.toLowerCase().replace(/[^a-z0-9]/g, '_');
          setCurrentUserId(prev => {
            if (prev !== computedId) {
              registerForPushNotificationsAsync(computedId);
              return computedId;
            }
            return prev;
          });
        }
      } catch (e) {
        console.error('Error reading saved user email or theme in Discover:', e);
      }
    };

    syncSavedThemeAndUser();
    const pollInterval = setInterval(syncSavedThemeAndUser, 1000);

    return () => {
      isMounted = false;
      clearInterval(pollInterval);
    };
  }, []);

  useEffect(() => {
    if (!currentUserId) return;

    const userRef = doc(db, 'users', currentUserId);
    const unsubscribe = onSnapshot(userRef, docSnap => {
      if (docSnap.exists()) {
        const nextUser: UserProfile = {
          uid: docSnap.id,
          ...(docSnap.data() as Omit<UserProfile, 'uid'>),
        };
        setCurrentUser(nextUser);
        if (nextUser.themeMode === 'light' || nextUser.themeMode === 'dark') {
          setThemeMode(nextUser.themeMode);
          AsyncStorage.setItem('@world_sports_theme_mode', nextUser.themeMode).catch(() => {});
        }
      } else {
        setCurrentUser(prev => {
          if (prev && prev.uid === currentUserId) return prev;
          return {
            uid: currentUserId,
            name: currentUserId,
            email: '',
            city: 'Netanya',
            country: 'Israel',
            blockedUsers: [],
          };
        });
      }
    });

    return () => unsubscribe();
  }, [currentUserId]);

  const isBlockedBidirectional = useCallback(
    (otherUserId?: string, otherUserName?: string): boolean => {
      const cleanName = (otherUserName || '').trim().toLowerCase();
      const resolvedOther = allUsers.find(
        u =>
          (otherUserId && u.uid === otherUserId) ||
          (cleanName && (u.name || '').trim().toLowerCase() === cleanName)
      );
      const resolvedUid = resolvedOther?.uid || otherUserId;
      if (!resolvedUid || resolvedUid === currentUserId) return false;

      const iBlockedThem = blockedUsersList.includes(resolvedUid);
      const theyBlockedMe =
        Array.isArray(resolvedOther?.blockedUsers) && currentUserId
          ? resolvedOther.blockedUsers.includes(currentUserId)
          : false;

      return iBlockedThem || theyBlockedMe;
    },
    [allUsers, blockedUsersList, currentUserId]
  );

  const sendPushNotificationToUser = useCallback(
    async (
      targetUid: string,
      subTitle: string,
      body: string,
      extraData: Record<string, any> = {}
    ) => {
      if (!targetUid || targetUid === currentUserId) return;

      try {
        const targetUser = allUsers.find(u => u.uid === targetUid);
        const pushToken = targetUser?.expoPushToken || targetUser?.pushToken;

        if (!pushToken || typeof pushToken !== 'string' || !pushToken.startsWith('ExponentPushToken')) {
          return;
        }

        const fullTitle = subTitle
          ? `World Sports • ${subTitle.replace(/^World Sports\s*[•\-–:]?\s*/i, '').trim()}`
          : 'World Sports';

        await fetch('https://exp.host/--/api/v2/push/send', {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Accept-encoding': 'gzip, deflate',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            to: pushToken,
            sound: 'default',
            title: fullTitle,
            body,
            data: extraData,
            channelId: 'default',
          }),
        });
      } catch (error) {
        console.error('Error sending push notification:', error);
      }
    },
    [allUsers, currentUserId]
  );

  const createInAppNotification = useCallback(
    async (
      targetUid: string,
      type: 'new_follower' | 'follow_request' | 'post_like' | 'post_comment',
      message: string,
      subTitle: string,
      extraData: Record<string, any> = {}
    ) => {
      if (!targetUid || targetUid === currentUserId) return;

      await addDoc(collection(db, 'users', targetUid, 'notifications'), {
        senderUid: currentUserId,
        type,
        message,
        ...extraData,
        createdAt: serverTimestamp(),
        isRead: false,
        status: 'unread',
      });

      await sendPushNotificationToUser(targetUid, subTitle, message, {
        type,
        senderUid: currentUserId,
        ...extraData,
      });
    },
    [currentUserId, sendPushNotificationToUser]
  );

  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, 'users'), snapshot => {
      const usersList: UserProfile[] = snapshot.docs.map(docSnap => ({
        uid: docSnap.id,
        ...(docSnap.data() as Omit<UserProfile, 'uid'>),
      }));
      setAllUsers(usersList);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, 'posts'), snapshot => {
      const postsList: PostItem[] = snapshot.docs.map(docSnap => ({
        id: docSnap.id,
        ...(docSnap.data() as Omit<PostItem, 'id'>),
      }));
      setAllPosts(postsList);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!selectedUserModalId) {
      setTargetProfileUser(null);
      setTargetActiveModalList(null);
      return;
    }

    const unsubscribe = onSnapshot(
      doc(db, 'users', selectedUserModalId),
      userSnap => {
        if (userSnap.exists()) {
          setTargetProfileUser({
            uid: userSnap.id,
            ...(userSnap.data() as Omit<UserProfile, 'uid'>),
          });
        }
      },
      e => {
        console.error('Error fetching target user in Discover:', e);
      }
    );

    return () => unsubscribe();
  }, [selectedUserModalId]);

  const targetUserPosts = useMemo(() => {
    if (!targetProfileUser) return [];
    if (isBlockedBidirectional(targetProfileUser.uid, targetProfileUser.name)) {
      return [];
    }
    const normalize = (value?: string) => (value || '').trim().toLowerCase();
    const targetUid = normalize(targetProfileUser.uid);
    const targetName = normalize(targetProfileUser.name);
    const targetEmail = normalize(targetProfileUser.email);
    const targetEmailId = targetEmail ? targetEmail.replace(/[^a-z0-9]/g, '_') : '';

    const list = allPosts.filter(p => {
      const postUserId = normalize(p.userId);
      const postEmail = normalize(p.userEmail);
      const postName = normalize(p.authorName || p.userName);
      const postEmailId = postEmail ? postEmail.replace(/[^a-z0-9]/g, '_') : '';

      return (
        (!!targetUid && postUserId === targetUid) ||
        (!!targetEmail && postEmail === targetEmail) ||
        (!!targetEmailId && (postUserId === targetEmailId || postEmailId === targetEmailId)) ||
        (!!targetName && postName === targetName)
      );
    });

    const getPostTime = (value: any) => {
      if (!value) return 0;
      if (typeof value.toMillis === 'function') return value.toMillis();
      if (typeof value.toDate === 'function') return value.toDate().getTime();
      const time = new Date(value).getTime();
      return Number.isNaN(time) ? 0 : time;
    };

    return [...list].sort((a, b) => getPostTime(b.createdAt) - getPostTime(a.createdAt));
  }, [targetProfileUser, allPosts, isBlockedBidirectional]);

  const targetFollowersList = useMemo(() => {
    if (!targetProfileUser?.followers?.length) return [];
    const uniqueIds = Array.from(new Set(targetProfileUser.followers));
    return allUsers.filter(
      u => uniqueIds.includes(u.uid) && !isBlockedBidirectional(u.uid, u.name)
    );
  }, [targetProfileUser?.followers, allUsers, isBlockedBidirectional]);

  const targetFollowingList = useMemo(() => {
    if (!targetProfileUser?.following?.length) return [];
    const uniqueIds = Array.from(new Set(targetProfileUser.following));
    return allUsers.filter(
      u => uniqueIds.includes(u.uid) && !isBlockedBidirectional(u.uid, u.name)
    );
  }, [targetProfileUser?.following, allUsers, isBlockedBidirectional]);

  const openUserProfileById = (userId?: string, playerName?: string) => {
    const cleanPlayerName = (playerName || '').trim().toLowerCase();
    const myCurrentName = (currentUser?.name || '').trim().toLowerCase();

    if (
      (userId && currentUserId && userId === currentUserId) ||
      (cleanPlayerName && myCurrentName && cleanPlayerName === myCurrentName)
    ) {
      return;
    }

    setSelectedPostModal(null);
    setCommentsModalPost(null);
    setTargetActiveModalList(null);
    setSelectedUserModalId(null);

    setTimeout(() => {
      let found: UserProfile | undefined = undefined;
      if (userId) {
        found = allUsers.find(u => u.uid === userId);
      }
      if (!found && playerName) {
        found = allUsers.find(u => u.name?.toLowerCase() === cleanPlayerName);
      }

      if (found) {
        setSelectedUserModalId(found.uid);
      } else if (userId) {
        setSelectedUserModalId(userId);
      }
    }, 60);
  };

  const handleToggleFollowTarget = async () => {
    if (!targetProfileUser || !currentUserId) return;
    if (isBlockedBidirectional(targetProfileUser.uid, targetProfileUser.name)) {
      Alert.alert(
        tr('unavailableTitle', 'Unavailable'),
        tr('cannotFollowBlocked', 'You cannot follow this user because a block is active.')
      );
      return;
    }

    const isApproved =
      !!targetProfileUser.followers?.includes(currentUserId) ||
      !!currentUser?.following?.includes(targetProfileUser.uid);
    const hasRequested = !!targetProfileUser.pendingRequests?.includes(currentUserId);
    const isPrivateAccount = targetProfileUser.isPrivate === true;
    const activeFollowerName = currentUser?.name || 'Player';

    try {
      const myRef = doc(db, 'users', currentUserId);
      const targetRef = doc(db, 'users', targetProfileUser.uid);

      if (isApproved) {
        await updateDoc(targetRef, { followers: arrayRemove(currentUserId) });
        await updateDoc(myRef, { following: arrayRemove(targetProfileUser.uid) });
      } else if (hasRequested) {
        await updateDoc(targetRef, { pendingRequests: arrayRemove(currentUserId) });
      } else if (isPrivateAccount) {
        await updateDoc(targetRef, { pendingRequests: arrayUnion(currentUserId) });
        const reqMsg = `${activeFollowerName} requested to follow you.`;
        await createInAppNotification(
          targetProfileUser.uid,
          'follow_request',
          reqMsg,
          'Follow Request'
        );
      } else {
        await updateDoc(targetRef, { followers: arrayUnion(currentUserId) });
        await updateDoc(myRef, { following: arrayUnion(targetProfileUser.uid) });
        const followMsg = `${activeFollowerName} started following you.`;
        await createInAppNotification(
          targetProfileUser.uid,
          'new_follower',
          followMsg,
          'New Follower'
        );
      }
    } catch (error) {
      console.error('Error updating follow status:', error);
    }
  };

  const handleToggleBlockTargetUser = async () => {
    if (
      !targetProfileUser ||
      !currentUserId ||
      !targetProfileUser.uid ||
      targetProfileUser.uid === currentUserId
    ) {
      return;
    }

    const targetUid = targetProfileUser.uid;
    const targetDisplayName = targetProfileUser.name || 'this user';
    const alreadyBlocked = blockedUsersList.includes(targetUid);

    if (alreadyBlocked) {
      Alert.alert(
        tr('unblockUserTitle', 'Unblock User'),
        tr('unblockUserConfirm', 'Are you sure you want to unblock {{name}}?', {
          name: targetDisplayName,
        }),
        [
          { text: tr('cancel', 'Cancel'), style: 'cancel' },
          {
            text: tr('unblock', 'Unblock'),
            onPress: async () => {
              try {
                await updateDoc(doc(db, 'users', currentUserId), {
                  blockedUsers: arrayRemove(targetUid),
                });
                Alert.alert(
                  tr('userUnblockedTitle', 'User Unblocked'),
                  tr('userUnblockedMsg', 'You can now see and interact with this user again.')
                );
              } catch (e) {
                console.error('Error unblocking user:', e);
                Alert.alert(tr('error', 'Error'), tr('couldNotUnblock', 'Could not unblock user.'));
              }
            },
          },
        ]
      );
      return;
    }

    Alert.alert(
      tr('blockUserTitle', 'Block User'),
      tr(
        'blockUserConfirm',
        "Block {{name}}? You won't see each other's content or interact with each other.",
        { name: targetDisplayName }
      ),
      [
        { text: tr('cancel', 'Cancel'), style: 'cancel' },
        {
          text: tr('block', 'Block'),
          style: 'destructive',
          onPress: async () => {
            try {
              await updateDoc(doc(db, 'users', currentUserId), {
                blockedUsers: arrayUnion(targetUid),
                following: arrayRemove(targetUid),
                followers: arrayRemove(targetUid),
                pendingRequests: arrayRemove(targetUid),
              });

              await updateDoc(doc(db, 'users', targetUid), {
                following: arrayRemove(currentUserId),
                followers: arrayRemove(currentUserId),
                pendingRequests: arrayRemove(currentUserId),
              });

              Alert.alert(
                tr('userBlockedTitle', 'User Blocked'),
                tr('userBlockedMsg', 'This user has been blocked and hidden.')
              );
            } catch (e) {
              console.error('Error blocking user:', e);
              Alert.alert(tr('error', 'Error'), tr('couldNotBlock', 'Could not block user.'));
            }
          },
        },
      ]
    );
  };

  const handleReportPostFromDiscover = async (postItem: PostItem) => {
    if (!currentUserId || !postItem?.id) return;
    if (postItem.userId && postItem.userId === currentUserId) return;

    const ownerName = postItem.authorName || postItem.userName || 'Player';
    Alert.alert(
      tr('reportPostTitle', 'Report Post'),
      tr('reportPostConfirm', 'Are you sure you want to report this post for inappropriate content?'),
      [
        { text: tr('cancel', 'Cancel'), style: 'cancel' },
        {
          text: tr('reportAction', 'Report'),
          style: 'destructive',
          onPress: async () => {
            try {
              await addDoc(collection(db, 'reports'), {
                postId: postItem.id,
                postUserId: postItem.userId || '',
                postUserName: ownerName,
                reporterId: currentUserId,
                reporterName: currentUser?.name || 'Player',
                reason: 'Inappropriate content',
                source: 'discover_profile_post',
                status: 'pending',
                createdAt: serverTimestamp(),
              });
              Alert.alert(
                tr('thankYouTitle', 'Thank You'),
                tr(
                  'reportSubmittedMsg',
                  'The report has been submitted to administration. We will review it shortly.'
                )
              );
            } catch (e: any) {
              console.error('Error reporting post in Discover:', e);
              Alert.alert(
                tr('error', 'Error'),
                e?.message || tr('couldNotReport', 'Could not submit report.')
              );
            }
          },
        },
      ]
    );
  };

  const toggleLike = async (postId: string) => {
    if (!currentUserId) return;
    const post = allPosts.find(p => p.id === postId) || selectedPostModal;
    if (!post) return;
    if (isBlockedBidirectional(post.userId, post.userName || post.authorName)) return;

    try {
      const postRef = doc(db, 'posts', postId);
      const likesList = post.likesList || [];
      const hasLiked = likesList.includes(currentUserId);

      const updatedLikes = hasLiked
        ? likesList.filter(id => id !== currentUserId)
        : [...likesList, currentUserId];

      await updateDoc(postRef, { likesList: updatedLikes });

      if (selectedPostModal && selectedPostModal.id === postId) {
        setSelectedPostModal({ ...selectedPostModal, likesList: updatedLikes });
      }
      if (commentsModalPost && commentsModalPost.id === postId) {
        setCommentsModalPost({ ...commentsModalPost, likesList: updatedLikes });
      }

      if (!hasLiked && post.userId && post.userId !== currentUserId) {
        const likerName = currentUser?.name || 'Player';
        const likeMsg = `${likerName} liked your post.`;
        await createInAppNotification(post.userId, 'post_like', likeMsg, 'New Like', {
          postId,
        });
      }
    } catch (e) {
      console.error('Error toggling like:', e);
    }
  };

  const handleDoubleTap = (postId: string) => {
    const now = Date.now();
    const DOUBLE_TAP_DELAY = 300;
    const lastTap = lastTapRef.current[postId] || 0;

    if (now - lastTap < DOUBLE_TAP_DELAY) {
      toggleLike(postId);
    }
    lastTapRef.current[postId] = now;
  };

  const handleAddCommentToPost = async (postId: string, isModal: boolean = false) => {
    const text = isModal ? modalCommentInput : '';
    if (!text.trim() || !currentUserId) return;

    const post = allPosts.find(p => p.id === postId) || commentsModalPost || selectedPostModal;
    if (!post) return;
    if (isBlockedBidirectional(post.userId, post.userName || post.authorName)) {
      Alert.alert(
        tr('blockedTitle', 'Blocked'),
        tr(
          'cannotCommentBlocked',
          'You cannot comment on posts from this user because a block is active.'
        )
      );
      return;
    }

    const trimmedComment = text.trim();
    const commenterName = currentUser?.name || 'Player';

    const newComment: Comment = {
      id: Date.now().toString(),
      userId: currentUserId,
      user: commenterName,
      avatarUrl: currentUser?.avatar || '',
      text: trimmedComment,
      createdAt: new Date(),
    };

    try {
      const postRef = doc(db, 'posts', postId);
      const updatedComments = [...(post.comments || []), newComment];
      await updateDoc(postRef, { comments: updatedComments });

      if (isModal) {
        setModalCommentInput('');
        setCommentsModalPost(prev => (prev ? { ...prev, comments: updatedComments } : null));
      }
      if (selectedPostModal && selectedPostModal.id === postId) {
        setSelectedPostModal(prev => (prev ? { ...prev, comments: updatedComments } : null));
      }

      if (post.userId && post.userId !== currentUserId) {
        const commentMsg = `${commenterName} commented on your post: "${trimmedComment}"`;
        await createInAppNotification(post.userId, 'post_comment', commentMsg, 'New Comment', {
          postId,
        });
      }
    } catch (e) {
      console.error('Error adding comment:', e);
    }
  };

  const filteredUsers = allUsers.filter(
    u =>
      u.uid !== currentUserId &&
      !isBlockedBidirectional(u.uid, u.name) &&
      (u.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        u.city?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        u.country?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (u.sports && u.sports.some(s => s.toLowerCase().includes(searchQuery.toLowerCase()))))
  );

  const vipAthletes = allUsers.filter(
    u => u.isVip && u.uid !== currentUserId && !isBlockedBidirectional(u.uid, u.name)
  );
  const targetSportsList =
    targetProfileUser?.sports || (targetProfileUser?.sport ? [targetProfileUser.sport] : ['Football']);

  const isViewingMyOwnProfile = !!currentUserId && targetProfileUser?.uid === currentUserId;
  const isTargetBlockedByMe = targetProfileUser?.uid
    ? blockedUsersList.includes(targetProfileUser.uid)
    : false;
  const isTargetBlockingMe =
    Array.isArray(targetProfileUser?.blockedUsers) && currentUserId
      ? targetProfileUser.blockedUsers.includes(currentUserId)
      : false;
  const isAnyBlockBetweenUs = !isViewingMyOwnProfile && (isTargetBlockedByMe || isTargetBlockingMe);

  const isApprovedFollower =
    !!targetProfileUser?.followers?.includes(currentUserId || '') ||
    (!!targetProfileUser?.uid && !!currentUser?.following?.includes(targetProfileUser.uid));
  const hasRequestedFollow = !!targetProfileUser?.pendingRequests?.includes(currentUserId || '');
  const isPrivateAccount = targetProfileUser?.isPrivate === true;

  const canViewPostsContent =
    !isAnyBlockBetweenUs && (isViewingMyOwnProfile || !isPrivateAccount || isApprovedFollower);

  return (
    <View style={[styles.container, themedStyles.container]}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={[styles.headerRow, rowDir]}>
          <View>
            <BidiText
              text={tr('discoverTitle', 'Discover').toUpperCase()}
              style={styles.discoverCategory}
              isRTL={isRTL}
            />
            <Text style={[styles.appTitle, themedStyles.appTitle, alignStyle]}>
              World <Text style={{ color: palette.accent }}>Sports</Text>
            </Text>
          </View>
        </View>

        <View style={[styles.searchBox, themedStyles.searchBox, rowDir]}>
          <Ionicons
            name="search"
            size={18}
            color={palette.textMuted}
            style={{ marginRight: isRTL ? 0 : 8, marginLeft: isRTL ? 8 : 0 }}
          />
          <TextInput
            style={[styles.searchInput, themedStyles.searchInput, alignStyle]}
            placeholder={tr('searchPlayersPlaceholder', 'Search players by name...')}
            placeholderTextColor={palette.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} style={{ padding: 4 }}>
              <Ionicons name="close-circle" size={18} color={palette.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        {vipAthletes.length > 0 && searchQuery === '' && (
          <View style={[styles.vipFeaturedContainer, themedStyles.vipFeaturedContainer]}>
            <View style={[styles.vipFeaturedHeader, rowDir]}>
              <Ionicons name="star" size={16} color={palette.accent} />
              <BidiText
                text={tr('featuredGoldVip', 'Featured Gold VIP Athletes')}
                style={styles.vipFeaturedTitle}
                isRTL={isRTL}
              />
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 12 }}
            >
              {vipAthletes.map(vipUser => (
                <TouchableOpacity
                  key={vipUser.uid}
                  style={[styles.vipFeatureCard, themedStyles.vipFeatureCard]}
                  onPress={() => openUserProfileById(vipUser.uid, vipUser.name)}
                  activeOpacity={0.85}
                >
                  <View style={[styles.vipFeatureAvatarBox, themedStyles.vipFeatureAvatarBox]}>
                    <SafeImage
                      uri={vipUser.avatar}
                      style={styles.avatarImg}
                      placeholderText={vipUser.name || 'P'}
                      placeholderStyle={themedStyles.avatarPlaceholder}
                      textStyle={styles.avatarLetter}
                    />
                  </View>
                  <View style={[rowDir, { alignItems: 'center', gap: 4, marginTop: 6 }]}>
                    <BidiText
                      text={vipUser.name}
                      style={[styles.vipFeatureName, themedStyles.vipFeatureName]}
                      isRTL={isRTL}
                      numberOfLines={1}
                    />
                    <Ionicons name="checkmark-circle" size={13} color={palette.accent} />
                  </View>
                  <Text
                    style={[
                      styles.vipFeatureCity,
                      themedStyles.vipFeatureCity,
                      { writingDirection: 'ltr', textAlign: 'center' },
                    ]}
                    numberOfLines={1}
                  >
                    📍 {normalizeCountry(vipUser.country)}, {normalizeCity(vipUser.city)}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        <BidiText
          text={tr('communityPlayers', 'Community Players')}
          style={[styles.sectionHeading, themedStyles.sectionHeading]}
          isRTL={isRTL}
        />

        {filteredUsers.length === 0 ? (
          <View style={[styles.emptyBox, themedStyles.emptyBox]}>
            <Ionicons name="people-outline" size={40} color={palette.textMuted} />
            <BidiText
              text={tr('noPlayersFound', 'No players found matching your search.')}
              style={[styles.emptyText, themedStyles.emptyText]}
              isRTL={isRTL}
            />
          </View>
        ) : (
          filteredUsers.map(user => (
            <TouchableOpacity
              key={user.uid}
              style={[styles.userCard, themedStyles.userCard, rowDir]}
              onPress={() => openUserProfileById(user.uid, user.name)}
              activeOpacity={0.85}
            >
              <View style={[styles.userAvatarBox, themedStyles.userAvatarBox]}>
                <SafeImage
                  uri={user.avatar}
                  style={styles.avatarImg}
                  placeholderText={user.name || 'P'}
                  placeholderStyle={themedStyles.avatarPlaceholder}
                  textStyle={styles.avatarLetter}
                />
              </View>
              <View
                style={{
                  flex: 1,
                  marginLeft: isRTL ? 0 : 12,
                  marginRight: isRTL ? 12 : 0,
                }}
              >
                <View style={[rowDir, { alignItems: 'center', gap: 4 }]}>
                  <BidiText
                    text={user.name}
                    style={[styles.userName, themedStyles.userName]}
                    isRTL={isRTL}
                  />
                  {user.isVip && (
                    <Ionicons name="checkmark-circle" size={14} color={palette.accent} />
                  )}
                  {user.isPrivate && (
                    <Ionicons name="lock-closed" size={12} color={palette.danger} />
                  )}
                </View>
                <View
                  style={{
                    direction: 'ltr',
                    flexDirection: 'row',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    justifyContent: isRTL ? 'flex-end' : 'flex-start',
                    marginTop: 2,
                  }}
                >
                  <Text
                    style={[
                      styles.userMeta,
                      themedStyles.userMeta,
                      { writingDirection: 'ltr', textAlign: isRTL ? 'right' : 'left' },
                    ]}
                  >
                    {formatCountryCityAge(user)}
                  </Text>
                </View>
              </View>
              <Ionicons
                name={isRTL ? 'chevron-back' : 'chevron-forward'}
                size={18}
                color={palette.textMuted}
              />
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      {/* Player Profile Modal (1:1 HomeScreen Style) */}
      <Modal
        visible={
          !!selectedUserModalId &&
          !targetActiveModalList &&
          !selectedPostModal &&
          !commentsModalPost
        }
        animationType="slide"
        transparent={true}
        onRequestClose={() => setSelectedUserModalId(null)}
      >
        <View style={[styles.modalOverlayCenter, themedStyles.modalOverlayCenter]}>
          <View style={[styles.modalContentHomeStyle, themedStyles.modalContentHomeStyle]}>
            <View style={[styles.modalHeader, rowDir]}>
              <View>
                <BidiText
                  text={tr('playerProfile', 'Player Profile')}
                  style={styles.discoverCategory}
                  isRTL={isRTL}
                />
                <Text style={[styles.appTitle, themedStyles.appTitle, alignStyle]}>
                  World <Text style={{ color: palette.accent }}>Sports</Text>
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  setTargetActiveModalList(null);
                  setSelectedUserModalId(null);
                }}
                activeOpacity={0.8}
                style={[styles.closeHomeModalBtn, themedStyles.closeHomeModalBtn]}
              >
                <Ionicons name="close" size={22} color={palette.textPrimary} />
              </TouchableOpacity>
            </View>

            {targetProfileUser && (
              <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={{ paddingBottom: 40 }}
                showsVerticalScrollIndicator={false}
                nestedScrollEnabled={true}
              >
                <View style={styles.headerProfile}>
                  <TouchableOpacity
                    style={[styles.avatarLarge, themedStyles.avatarPlaceholder]}
                    onPress={() => {
                      if (
                        targetProfileUser.avatar &&
                        !isAnyBlockBetweenUs &&
                        isValidMediaUri(targetProfileUser.avatar)
                      ) {
                        setZoomedAvatarUri(targetProfileUser.avatar);
                      }
                    }}
                    activeOpacity={0.7}
                  >
                    <SafeImage
                      uri={!isAnyBlockBetweenUs ? targetProfileUser.avatar : undefined}
                      style={styles.avatarImage}
                      placeholderText={targetProfileUser.name || 'P'}
                      placeholderStyle={themedStyles.avatarPlaceholder}
                      textStyle={styles.avatarLargeText}
                    />
                  </TouchableOpacity>

                  <View style={[rowDir, { alignItems: 'center', gap: 6, marginTop: 4 }]}>
                    <BidiText
                      text={targetProfileUser.name}
                      style={[styles.profileName, themedStyles.postUserName]}
                      isRTL={isRTL}
                    />
                    {targetProfileUser.isVip && (
                      <Ionicons name="checkmark-circle" size={18} color={palette.accent} />
                    )}
                    {targetProfileUser.isPrivate && (
                      <Ionicons name="lock-closed" size={14} color={palette.danger} />
                    )}
                  </View>

                  {!isAnyBlockBetweenUs && (
                    <View style={[styles.sportsTagsRow, rowDir]}>
                      {targetSportsList.map((sport: string, index: number) => (
                        <View
                          key={index}
                          style={[styles.sportTagBadge, themedStyles.sportTagBadge, rowDir]}
                        >
                          <Ionicons
                            name={getSportIconName(sport)}
                            size={12}
                            color={palette.accent}
                          />
                          <Text style={[styles.sportTagText, { writingDirection: 'ltr' }]}>
                            {sport}
                          </Text>
                        </View>
                      ))}
                    </View>
                  )}

                  {!isAnyBlockBetweenUs && (
                    <View
                      style={{
                        direction: 'ltr',
                        flexDirection: 'row',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        justifyContent: 'center',
                        marginTop: 4,
                      }}
                    >
                      <Text
                        style={[
                          styles.postUserMeta,
                          themedStyles.postUserMeta,
                          { textAlign: 'center', writingDirection: 'ltr' },
                        ]}
                      >
                        {formatCountryCityAge(targetProfileUser)}
                      </Text>
                    </View>
                  )}
                </View>

                {!isAnyBlockBetweenUs && (
                  <View style={[styles.statsRow, themedStyles.statsRow, rowDir]}>
                    <TouchableOpacity
                      style={styles.statBox}
                      onPress={() => setTargetActiveModalList('followers')}
                      activeOpacity={0.8}
                    >
                      <Text
                        style={[styles.statNumber, { color: palette.accent, writingDirection: 'ltr' }]}
                      >
                        {targetProfileUser.followers?.length || 0}
                      </Text>
                      <BidiText
                        text={tr('followers', 'Followers')}
                        style={[styles.statLabel, themedStyles.postUserMeta]}
                        isRTL={isRTL}
                      />
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.statBox}
                      onPress={() => setTargetActiveModalList('following')}
                      activeOpacity={0.8}
                    >
                      <Text
                        style={[styles.statNumber, { color: palette.accent, writingDirection: 'ltr' }]}
                      >
                        {targetProfileUser.following?.length || 0}
                      </Text>
                      <BidiText
                        text={tr('following', 'Following')}
                        style={[styles.statLabel, themedStyles.postUserMeta]}
                        isRTL={isRTL}
                      />
                    </TouchableOpacity>

                    <View style={styles.statBox}>
                      <Text
                        style={[styles.statNumber, { color: palette.accent, writingDirection: 'ltr' }]}
                      >
                        {targetUserPosts.length}
                      </Text>
                      <BidiText
                        text={tr('posts', 'Posts')}
                        style={[styles.statLabel, themedStyles.postUserMeta]}
                        isRTL={isRTL}
                      />
                    </View>
                  </View>
                )}

                {!isViewingMyOwnProfile && (
                  <View style={{ marginBottom: 16, gap: 10 }}>
                    {!isAnyBlockBetweenUs && currentUserId && (
                      <TouchableOpacity
                        style={[
                          styles.profileFollowBtn,
                          isApprovedFollower && [
                            styles.profileFollowingBtn,
                            themedStyles.profileFollowingBtn,
                          ],
                          hasRequestedFollow && [
                            styles.secondaryActionChip,
                            themedStyles.secondaryActionChip,
                          ],
                        ]}
                        onPress={handleToggleFollowTarget}
                        activeOpacity={0.85}
                      >
                        <Text
                          style={[
                            styles.profileFollowBtnText,
                            { color: palette.accentTextOnButton },
                            isApprovedFollower && styles.profileFollowingBtnText,
                            hasRequestedFollow && { color: palette.textPrimary },
                          ]}
                        >
                          {isApprovedFollower
                            ? tr('following', 'Following')
                            : hasRequestedFollow
                            ? tr('requestedStatus', 'Requested')
                            : tr('followPlayer', 'Follow Player')}
                        </Text>
                      </TouchableOpacity>
                    )}

                    {!isTargetBlockingMe && currentUserId && (
                      <TouchableOpacity
                        style={[
                          styles.blockProfileBtn,
                          themedStyles.blockProfileBtn,
                          rowDir,
                          isTargetBlockedByMe && [
                            styles.secondaryActionChip,
                            themedStyles.secondaryActionChip,
                          ],
                        ]}
                        onPress={handleToggleBlockTargetUser}
                        activeOpacity={0.85}
                      >
                        <Ionicons
                          name={isTargetBlockedByMe ? 'person-add-outline' : 'ban-outline'}
                          size={12}
                          color={isTargetBlockedByMe ? palette.textPrimary : palette.danger}
                        />
                        <Text
                          style={[
                            styles.blockProfileBtnText,
                            { color: palette.danger },
                            isTargetBlockedByMe && { color: palette.textPrimary },
                          ]}
                        >
                          {isTargetBlockedByMe ? tr('unblock', 'Unblock') : tr('block', 'Block')}
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                )}

                {isAnyBlockBetweenUs ? (
                  <View style={[styles.privateAccountBox, themedStyles.privateAccountBox]}>
                    <Ionicons
                      name="ban"
                      size={40}
                      color={palette.danger}
                      style={{ marginBottom: 8 }}
                    />
                    <BidiText
                      text={
                        isTargetBlockedByMe
                          ? tr('youBlockedUserTitle', 'You Blocked This User')
                          : tr('contentUnavailableTitle', 'Content Unavailable')
                      }
                      style={[styles.privateAccountTitle, themedStyles.postUserName]}
                      isRTL={isRTL}
                    />
                    <BidiText
                      text={
                        isTargetBlockedByMe
                          ? tr('youBlockedUserDesc', 'Unblock this user to view their profile or posts.')
                          : tr('cannotViewProfileDesc', 'You cannot view this profile.')
                      }
                      style={[styles.privateAccountText, themedStyles.postUserMeta]}
                      isRTL={isRTL}
                    />
                  </View>
                ) : canViewPostsContent ? (
                  <>
                    <View style={[styles.postsSectionHeader, themedStyles.postsSectionHeader, rowDir]}>
                      <Ionicons name="grid-outline" size={18} color={palette.accent} />
                      <BidiText
                        text={tr('playerPostsTitle', 'Player Posts')}
                        style={[styles.sectionTitle, themedStyles.postUserName]}
                        isRTL={isRTL}
                      />
                    </View>

                    {targetUserPosts.length === 0 ? (
                      <View style={[styles.emptyPostsBox, themedStyles.emptyPostsBox]}>
                        <Ionicons name="images-outline" size={32} color={palette.textMuted} />
                        <BidiText
                          text={tr('noPostsYet', 'No posts shared yet.')}
                          style={[styles.emptyPostsText, themedStyles.postTime]}
                          isRTL={isRTL}
                        />
                      </View>
                    ) : (
                      <View style={[styles.postsGrid, rowDir]}>
                        {targetUserPosts.map(post => {
                          const isVid = post.mediaType === 'video';
                          return (
                            <TouchableOpacity
                              key={post.id}
                              style={[styles.postThumbnailBox, themedStyles.postThumbnailBox]}
                              onPress={() => setSelectedPostModal(post)}
                              activeOpacity={0.7}
                            >
                              {post.imageUrl && !isVid ? (
                                <SafeImage
                                  uri={post.imageUrl}
                                  style={styles.postThumbnailImage}
                                  placeholderText="IMG"
                                  placeholderStyle={themedStyles.postThumbnailBox}
                                  textStyle={{ fontSize: 11, color: palette.textMuted }}
                                />
                              ) : isVid ? (
                                <View
                                  style={[
                                    styles.postThumbnailImage,
                                    themedStyles.avatarPlaceholder,
                                    { position: 'relative' },
                                  ]}
                                >
                                  {!!post.imageUrl && (
                                    <ProfileVideoThumbnail uri={post.imageUrl} />
                                  )}
                                  <View style={styles.videoBadgeOverlay}>
                                    <Ionicons name="play" size={14} color="#FAFAFA" />
                                  </View>
                                </View>
                              ) : (
                                <View
                                  style={[
                                    styles.postThumbnailImage,
                                    styles.textPostThumbnail,
                                    themedStyles.avatarPlaceholder,
                                  ]}
                                >
                                  <Ionicons
                                    name="document-text-outline"
                                    size={22}
                                    color={palette.accent}
                                  />
                                  <BidiText
                                    text={post.text || post.caption || tr('textPostLabel', 'Text post')}
                                    style={[styles.postThumbnailText, themedStyles.postText]}
                                    isRTL={isRTL}
                                    numberOfLines={5}
                                  />
                                </View>
                              )}
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    )}
                  </>
                ) : (
                  <View style={[styles.privateAccountBox, themedStyles.privateAccountBox]}>
                    <Ionicons
                      name="lock-closed"
                      size={40}
                      color={palette.accent}
                      style={{ marginBottom: 8 }}
                    />
                    <BidiText
                      text={tr('privateAccountTitle', 'This Account is Private')}
                      style={[styles.privateAccountTitle, themedStyles.postUserName]}
                      isRTL={isRTL}
                    />
                    <BidiText
                      text={tr(
                        'privateAccountSub',
                        'Follow this account to see their photos and videos.'
                      )}
                      style={[styles.privateAccountText, themedStyles.postUserMeta]}
                      isRTL={isRTL}
                    />
                  </View>
                )}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* Post Details Modal (1:1 HomeScreen Style) */}
      <Modal
        visible={!!selectedPostModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setSelectedPostModal(null)}
      >
        <View style={[styles.modalOverlayCenter, themedStyles.modalOverlayCenter]}>
          <View style={[styles.modalContentHomeStyle, themedStyles.modalContentHomeStyle]}>
            <View style={[styles.modalHeader, rowDir]}>
              <BidiText
                text={tr('postDetails', 'Post Details')}
                style={[styles.modalTitle, themedStyles.modalTitle, { flex: 1 }]}
                isRTL={isRTL}
              />
              <TouchableOpacity
                onPress={() => setSelectedPostModal(null)}
                activeOpacity={0.8}
                style={[styles.closeHomeModalBtn, themedStyles.closeHomeModalBtn]}
              >
                <Ionicons name="close" size={22} color={palette.textPrimary} />
              </TouchableOpacity>
            </View>

            {selectedPostModal &&
              (() => {
                const authorDisplayName =
                  selectedPostModal.authorName || selectedPostModal.userName || 'Player';
                const modalAuthorObj = allUsers.find(
                  u => u.uid === selectedPostModal.userId || u.name === authorDisplayName
                );
                const isLiked =
                  !!currentUserId && !!selectedPostModal.likesList?.includes(currentUserId);

                return (
                  <ScrollView
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={{ paddingBottom: 30 }}
                    nestedScrollEnabled={true}
                  >
                    <View style={[styles.postCard, themedStyles.postCard]}>
                      <View style={[styles.postHeader, rowDir]}>
                        <TouchableOpacity
                          style={[
                            styles.postAvatarBox,
                            themedStyles.avatarPlaceholder,
                            { borderColor: palette.accent },
                          ]}
                          onPress={() =>
                            openUserProfileById(selectedPostModal.userId, authorDisplayName)
                          }
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          activeOpacity={0.75}
                        >
                          <SafeImage
                            uri={modalAuthorObj?.avatar || selectedPostModal.avatarUrl}
                            style={styles.avatarImg}
                            placeholderText={authorDisplayName}
                            placeholderStyle={themedStyles.avatarPlaceholder}
                          />
                        </TouchableOpacity>

                        <View style={styles.postUserInfo}>
                          <TouchableOpacity
                            onPress={() =>
                              openUserProfileById(selectedPostModal.userId, authorDisplayName)
                            }
                            hitSlop={{ top: 8, bottom: 8, left: 4, right: 8 }}
                            activeOpacity={0.75}
                          >
                            <View style={[styles.authorNameRow, rowDir]}>
                              <BidiText
                                text={authorDisplayName}
                                style={[styles.postUserName, themedStyles.postUserName]}
                                isRTL={isRTL}
                                numberOfLines={1}
                              />
                              {modalAuthorObj?.isVip && (
                                <Ionicons
                                  name="checkmark-circle"
                                  size={14}
                                  color={palette.accent}
                                />
                              )}
                            </View>
                          </TouchableOpacity>
                          <View style={[styles.postMetaSubRow, rowDir]}>
                            <Text
                              style={[
                                styles.postTime,
                                themedStyles.postTime,
                                { writingDirection: 'ltr' },
                              ]}
                              numberOfLines={1}
                            >
                              {getTimeAgo(
                                selectedPostModal.createdAt,
                                tr('justNow', 'Just now')
                              )}
                            </Text>
                          </View>
                        </View>

                        <View style={[styles.postHeaderRight, rowDir]}>
                          {selectedPostModal.sport && (
                            <View style={[styles.sportBadge, themedStyles.sportBadge, rowDir]}>
                              <Ionicons
                                name={getSportIconName(selectedPostModal.sport)}
                                size={12}
                                color={palette.accent}
                              />
                              <Text
                                style={[styles.sportBadgeText, { writingDirection: 'ltr' }]}
                                numberOfLines={1}
                              >
                                {selectedPostModal.sport}
                              </Text>
                            </View>
                          )}

                          {!!currentUserId && selectedPostModal.userId !== currentUserId && (
                            <View style={[styles.postIconActions, rowDir]}>
                              <TouchableOpacity
                                onPress={() => handleReportPostFromDiscover(selectedPostModal)}
                                style={[styles.postIconBtn, themedStyles.postIconBtn]}
                                activeOpacity={0.7}
                              >
                                <Ionicons
                                  name="flag-outline"
                                  size={14}
                                  color={palette.textMuted}
                                />
                              </TouchableOpacity>
                            </View>
                          )}
                        </View>
                      </View>

                      <BidiText
                        text={selectedPostModal.text || selectedPostModal.caption || ''}
                        style={[styles.postText, themedStyles.postText]}
                        isRTL={isRTL}
                      />

                      {selectedPostModal.imageUrl ? (
                        <TouchableWithoutFeedback
                          onPress={() => handleDoubleTap(selectedPostModal.id)}
                        >
                          <View style={[styles.postImageBox, themedStyles.postImageBox]}>
                            {selectedPostModal.mediaType === 'video' ? (
                              <PostVideoPlayer
                                key={`modal_${selectedPostModal.id}`}
                                uri={selectedPostModal.imageUrl}
                                isPaused={false}
                                unavailableLabel={tr('videoUnavailable', 'Video unavailable')}
                              />
                            ) : (
                              <SafeImage
                                uri={selectedPostModal.imageUrl}
                                style={styles.postImageContent}
                                placeholderText="IMG"
                                placeholderStyle={themedStyles.postImageBox}
                                textStyle={{ fontSize: 14, color: palette.textMuted }}
                                resizeMode="cover"
                              />
                            )}
                          </View>
                        </TouchableWithoutFeedback>
                      ) : null}

                      <View style={[styles.postActionsRow, themedStyles.postActionsRow, rowDir]}>
                        <TouchableOpacity
                          style={[styles.actionBtn, rowDir]}
                          onPress={() => toggleLike(selectedPostModal.id)}
                          activeOpacity={0.7}
                        >
                          <Ionicons
                            name={isLiked ? 'heart' : 'heart-outline'}
                            size={20}
                            color={isLiked ? palette.danger : palette.textMuted}
                          />
                          <BidiText
                            text={tr('likesCount', '{{count}} Likes', {
                              count: selectedPostModal.likesList?.length || 0,
                            })}
                            style={[
                              styles.actionText,
                              themedStyles.actionText,
                              isLiked && { color: palette.danger, fontWeight: 'bold' },
                            ]}
                            isRTL={isRTL}
                          />
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[styles.actionBtn, rowDir]}
                          onPress={() => {
                            const p = selectedPostModal;
                            setSelectedPostModal(null);
                            setCommentsModalPost(p);
                          }}
                          activeOpacity={0.7}
                        >
                          <Ionicons
                            name="chatbubble-outline"
                            size={18}
                            color={palette.textMuted}
                          />
                          <BidiText
                            text={tr('commentsCount', '{{count}} Comments', {
                              count: selectedPostModal.comments?.length || 0,
                            })}
                            style={[styles.actionText, themedStyles.actionText]}
                            isRTL={isRTL}
                          />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </ScrollView>
                );
              })()}
          </View>
        </View>
      </Modal>

      {/* Comments Modal (1:1 HomeScreen Style) */}
      <Modal
        visible={!!commentsModalPost}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setCommentsModalPost(null)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={[styles.modalOverlayCenter, themedStyles.modalOverlayCenter]}
        >
          <View style={[styles.commentsModalContent, themedStyles.modalContentCenter]}>
            <View style={[styles.modalHeader, rowDir]}>
              <BidiText
                text={tr('commentsTitle', 'Comments')}
                style={[styles.modalTitle, themedStyles.modalTitle, { flex: 1 }]}
                isRTL={isRTL}
              />
              <TouchableOpacity
                onPress={() => setCommentsModalPost(null)}
                activeOpacity={0.8}
                style={[styles.closeHomeModalBtn, themedStyles.closeHomeModalBtn]}
              >
                <Ionicons name="close" size={22} color={palette.textPrimary} />
              </TouchableOpacity>
            </View>

            {commentsModalPost && (
              <View style={{ flex: 1, width: '100%' }}>
                <ScrollView
                  style={{ flex: 1 }}
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={{ paddingBottom: 15 }}
                  keyboardShouldPersistTaps="handled"
                >
                  {(commentsModalPost.comments || []).length === 0 ? (
                    <BidiText
                      text={tr('noCommentsYet', 'No comments yet. Be the first to comment!')}
                      style={{
                        color: palette.textMuted,
                        textAlign: 'center',
                        marginVertical: 30,
                        fontSize: 13,
                      }}
                      isRTL={isRTL}
                    />
                  ) : (
                    (commentsModalPost.comments || [])
                      .filter(c => !isBlockedBidirectional(c.userId, c.user))
                      .map(c => {
                        const commentUserObj = allUsers.find(
                          u => u.uid === c.userId || u.name === c.user
                        );
                        return (
                          <View key={c.id} style={[styles.commentRow, rowDir]}>
                            <TouchableOpacity
                              onPress={() => openUserProfileById(c.userId, c.user)}
                              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                              activeOpacity={0.75}
                            >
                              <SafeImage
                                uri={commentUserObj?.avatar || c.avatarUrl}
                                style={styles.commentAvatar}
                                placeholderText={c.user || 'U'}
                                placeholderStyle={[
                                  styles.commentAvatarPlaceholder,
                                  themedStyles.avatarPlaceholder,
                                ]}
                                textStyle={{ fontSize: 10 }}
                              />
                            </TouchableOpacity>
                            <View
                              style={[
                                styles.commentBubble,
                                themedStyles.commentBubble,
                                {
                                  marginLeft: isRTL ? 0 : 10,
                                  marginRight: isRTL ? 10 : 0,
                                },
                              ]}
                            >
                              <View
                                style={[
                                  rowDir,
                                  {
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    marginBottom: 2,
                                  },
                                ]}
                              >
                                <TouchableOpacity
                                  onPress={() => openUserProfileById(c.userId, c.user)}
                                  hitSlop={{ top: 8, bottom: 8, left: 4, right: 8 }}
                                  activeOpacity={0.75}
                                >
                                  <View style={[rowDir, { alignItems: 'center', gap: 4 }]}>
                                    <BidiText
                                      text={c.user}
                                      style={styles.commentUser}
                                      isRTL={isRTL}
                                    />
                                    {commentUserObj?.isVip && (
                                      <Ionicons
                                        name="checkmark-circle"
                                        size={12}
                                        color={palette.accent}
                                      />
                                    )}
                                  </View>
                                </TouchableOpacity>
                                <Text
                                  style={[
                                    styles.commentTimeText,
                                    themedStyles.postTime,
                                    { writingDirection: 'ltr' },
                                  ]}
                                >
                                  {getTimeAgo(c.createdAt, tr('justNow', 'Just now'))}
                                </Text>
                              </View>
                              <BidiText
                                text={c.text}
                                style={[styles.commentText, themedStyles.commentText]}
                                isRTL={isRTL}
                              />
                            </View>
                          </View>
                        );
                      })
                  )}
                </ScrollView>

                <View style={[styles.commentInputRow, themedStyles.commentInputRow, rowDir]}>
                  <TextInput
                    style={[styles.commentInput, themedStyles.commentInput, alignStyle]}
                    placeholder={tr('writeComment', 'Write a comment...')}
                    placeholderTextColor={palette.textMuted}
                    value={modalCommentInput}
                    onChangeText={setModalCommentInput}
                  />
                  <TouchableOpacity
                    style={styles.commentSendBtn}
                    onPress={() => handleAddCommentToPost(commentsModalPost.id, true)}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="send" size={14} color={palette.accentTextOnButton} />
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Followers / Following Modal (1:1 HomeScreen Style) */}
      <Modal
        visible={!!targetActiveModalList}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setTargetActiveModalList(null)}
      >
        <View style={[styles.modalOverlayCenter, themedStyles.modalOverlayCenter]}>
          <View style={[styles.modalContentCenter, themedStyles.modalContentCenter]}>
            <View style={[styles.modalHeader, rowDir]}>
              <BidiText
                text={
                  targetActiveModalList === 'followers'
                    ? tr('followers', 'Followers')
                    : tr('following', 'Following')
                }
                style={[styles.modalTitle, themedStyles.modalTitle, { flex: 1 }]}
                isRTL={isRTL}
              />
              <TouchableOpacity
                onPress={() => setTargetActiveModalList(null)}
                activeOpacity={0.8}
                style={[styles.closeHomeModalBtn, themedStyles.closeHomeModalBtn]}
              >
                <Ionicons name="close" size={22} color={palette.textPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 350 }} showsVerticalScrollIndicator={false}>
              {(targetActiveModalList === 'followers'
                ? targetFollowersList
                : targetFollowingList
              ).map(item => (
                <TouchableOpacity
                  key={item.uid}
                  style={[styles.listItem, themedStyles.listItem, rowDir]}
                  onPress={() => openUserProfileById(item.uid, item.name)}
                  activeOpacity={0.85}
                >
                  <View
                    style={[
                      styles.listAvatar,
                      themedStyles.avatarPlaceholder,
                      { marginRight: isRTL ? 0 : 12, marginLeft: isRTL ? 12 : 0 },
                    ]}
                  >
                    <SafeImage
                      uri={item.avatar}
                      style={{ width: 36, height: 36, borderRadius: 18 }}
                      placeholderText={item.name || 'P'}
                      placeholderStyle={themedStyles.avatarPlaceholder}
                      textStyle={{ fontSize: 13 }}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={[rowDir, { alignItems: 'center', gap: 4 }]}>
                      <BidiText
                        text={item.name}
                        style={[styles.listName, themedStyles.listName]}
                        isRTL={isRTL}
                      />
                      {item.isVip && (
                        <Ionicons name="checkmark-circle" size={14} color={palette.accent} />
                      )}
                    </View>
                    <View
                      style={{
                        direction: 'ltr',
                        flexDirection: 'row',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        justifyContent: isRTL ? 'flex-end' : 'flex-start',
                        marginTop: 2,
                      }}
                    >
                      <Text
                        style={[
                          styles.listCity,
                          themedStyles.listCity,
                          { writingDirection: 'ltr', textAlign: isRTL ? 'right' : 'left' },
                        ]}
                      >
                        {formatCountryCityAge(item)}
                      </Text>
                    </View>
                  </View>
                  <Ionicons
                    name={isRTL ? 'chevron-back' : 'chevron-forward'}
                    size={18}
                    color={palette.textMuted}
                  />
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Zoomed Avatar Modal (1:1 HomeScreen Style) */}
      <Modal
        visible={!!zoomedAvatarUri}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setZoomedAvatarUri(null)}
      >
        <View style={styles.zoomedAvatarOverlay}>
          <TouchableOpacity
            style={[styles.closeZoomedBtn, themedStyles.storyFloatingBtn]}
            onPress={() => setZoomedAvatarUri(null)}
            activeOpacity={0.8}
          >
            <Ionicons name="close" size={24} color={palette.textPrimary} />
          </TouchableOpacity>
          {zoomedAvatarUri && isValidMediaUri(zoomedAvatarUri) && (
            <Image
              source={{ uri: zoomedAvatarUri }}
              style={styles.zoomedAvatarImage}
              resizeMode="contain"
            />
          )}
        </View>
      </Modal>
    </View>
  );
}

const createThemedStyles = (palette: ThemePalette) =>
  StyleSheet.create({
    container: { backgroundColor: palette.bgPrimary },
    appTitle: { color: palette.textPrimary },
    searchBox: { backgroundColor: palette.bgSurface, borderColor: palette.border },
    searchInput: { color: palette.textPrimary },
    vipFeaturedContainer: { backgroundColor: palette.bgSurface, borderColor: palette.accent },
    vipFeatureCard: { backgroundColor: palette.bgElevated, borderColor: palette.border },
    vipFeatureAvatarBox: { backgroundColor: palette.bgPrimary, borderColor: palette.accent },
    vipFeatureName: { color: palette.textPrimary },
    vipFeatureCity: { color: palette.textMuted },
    sectionHeading: { color: palette.textPrimary },
    emptyBox: { backgroundColor: palette.bgSurface, borderColor: palette.border },
    emptyText: { color: palette.textMuted },
    userCard: { backgroundColor: palette.bgSurface, borderColor: palette.border },
    userAvatarBox: { backgroundColor: palette.bgElevated, borderColor: palette.accent },
    userName: { color: palette.textPrimary },
    userMeta: { color: palette.textMuted },
    avatarPlaceholder: { backgroundColor: palette.bgElevated },
    modalOverlayCenter: { backgroundColor: palette.modalOverlay },
    modalContentCenter: { backgroundColor: palette.bgSurface, borderColor: palette.border },
    modalContentHomeStyle: { backgroundColor: palette.bgPrimary, borderColor: palette.border },
    modalTitle: { color: palette.textPrimary },
    closeHomeModalBtn: { backgroundColor: palette.bgSurface, borderColor: palette.border },
    listItem: { backgroundColor: palette.bgPrimary, borderColor: palette.border },
    listName: { color: palette.textPrimary },
    listCity: { color: palette.textMuted },
    sportTagBadge: { backgroundColor: palette.bgElevated },
    statsRow: { backgroundColor: palette.bgElevated, borderColor: palette.border },
    profileFollowingBtn: { backgroundColor: palette.bgElevated },
    secondaryActionChip: {
      backgroundColor: palette.bgElevated,
      borderWidth: 1,
      borderColor: palette.border,
    },
    blockProfileBtn: { backgroundColor: palette.bgElevated, borderColor: palette.danger },
    postsSectionHeader: { borderTopColor: palette.border },
    emptyPostsBox: { backgroundColor: palette.bgElevated, borderColor: palette.border },
    postThumbnailBox: { backgroundColor: palette.bgSurface },
    privateAccountBox: { backgroundColor: palette.bgElevated, borderColor: palette.border },
    postCard: { backgroundColor: palette.bgSurface, borderColor: palette.border },
    postUserName: { color: palette.textPrimary },
    postUserMeta: { color: palette.textMuted },
    sportBadge: { backgroundColor: palette.bgElevated, borderColor: palette.border },
    postIconBtn: { backgroundColor: palette.bgElevated, borderColor: palette.border },
    postTime: { color: palette.textMuted },
    postText: { color: palette.textSecondary },
    postImageBox: { backgroundColor: palette.bgPrimary, borderColor: palette.border },
    postActionsRow: { borderTopColor: palette.border },
    actionText: { color: palette.textMuted },
    commentBubble: { backgroundColor: palette.bgElevated },
    commentText: { color: palette.textSecondary },
    commentInputRow: { borderTopColor: palette.border },
    commentInput: {
      backgroundColor: palette.bgPrimary,
      borderColor: palette.border,
      color: palette.textPrimary,
    },
    storyFloatingBtn: { backgroundColor: palette.bgElevated, borderColor: palette.border },
  });

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#09090B' },
  scrollContent: { paddingHorizontal: 18, paddingTop: 50, paddingBottom: 40 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  discoverCategory: {
    color: '#EAB308',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  appTitle: {
    color: '#FAFAFA',
    fontSize: 24,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 1,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#121215',
    borderWidth: 1,
    borderColor: '#27272A',
    borderRadius: 14,
    paddingHorizontal: 14,
    marginBottom: 18,
    height: 46,
  },
  searchInput: { flex: 1, color: '#FAFAFA', fontSize: 14 },
  vipFeaturedContainer: {
    backgroundColor: '#121215',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#EAB308',
    padding: 14,
    marginBottom: 20,
  },
  vipFeaturedHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 },
  vipFeaturedTitle: { color: '#EAB308', fontSize: 14, fontWeight: '800' },
  vipFeatureCard: {
    width: 120,
    backgroundColor: '#18181B',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#27272A',
    padding: 10,
    alignItems: 'center',
  },
  vipFeatureAvatarBox: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    borderColor: '#EAB308',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  vipFeatureName: { color: '#FAFAFA', fontSize: 12, fontWeight: '700', maxWidth: 82 },
  vipFeatureCity: { color: '#A1A1AA', fontSize: 10, marginTop: 2 },
  sectionHeading: { color: '#FAFAFA', fontSize: 16, fontWeight: '800', marginBottom: 12 },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    backgroundColor: '#121215',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#27272A',
  },
  emptyText: { color: '#A1A1AA', fontSize: 13, marginTop: 10 },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#121215',
    borderWidth: 1,
    borderColor: '#27272A',
    borderRadius: 16,
    padding: 12,
    marginBottom: 10,
    gap: 10,
  },
  userAvatarBox: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: '#EAB308',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  avatarImg: { width: '100%', height: '100%' },
  avatarLetter: { color: '#EAB308', fontSize: 18, fontWeight: 'bold' },
  avatarPlaceholder: { justifyContent: 'center', alignItems: 'center', backgroundColor: '#18181B' },
  userName: { color: '#FAFAFA', fontSize: 15, fontWeight: '700' },
  userMeta: { color: '#A1A1AA', fontSize: 12, marginTop: 2 },

  modalOverlayCenter: {
    flex: 1,
    backgroundColor: 'rgba(9,9,11,0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  modalContentHomeStyle: {
    backgroundColor: '#09090B',
    borderRadius: 28,
    padding: 20,
    borderWidth: 1,
    borderColor: '#27272A',
    width: '100%',
    maxWidth: 420,
    height: '88%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 12,
  },
  closeHomeModalBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#121215',
    borderWidth: 1,
    borderColor: '#27272A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContentCenter: {
    backgroundColor: '#121215',
    borderRadius: 28,
    padding: 20,
    borderWidth: 1,
    borderColor: '#27272A',
    width: '100%',
    maxWidth: 400,
    maxHeight: '85%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    gap: 10,
  },
  modalTitle: { color: '#FAFAFA', fontSize: 18, fontWeight: '800' },

  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#09090B',
    padding: 12,
    borderRadius: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#27272A',
    gap: 10,
  },
  listAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#18181B',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    borderWidth: 1,
    borderColor: '#EAB308',
    overflow: 'hidden',
  },
  listName: { color: '#FAFAFA', fontSize: 14, fontWeight: '700' },
  listCity: { color: '#A1A1AA', fontSize: 11, marginTop: 2 },

  headerProfile: { alignItems: 'center', marginBottom: 16, paddingHorizontal: 20 },
  avatarLarge: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: '#18181B',
    borderWidth: 2,
    borderColor: '#EAB308',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
    overflow: 'hidden',
  },
  avatarImage: { width: '100%', height: '100%' },
  avatarLargeText: { color: '#EAB308', fontSize: 32, fontWeight: 'bold' },
  profileName: { color: '#FAFAFA', fontSize: 20, fontWeight: '900' },
  sportsTagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
    marginVertical: 8,
  },
  sportTagBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#18181B',
    borderWidth: 1,
    borderColor: '#EAB308',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  sportTagText: { color: '#EAB308', fontSize: 11, fontWeight: '700' },

  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: '#18181B',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#27272A',
    padding: 14,
    marginBottom: 16,
  },
  statBox: { alignItems: 'center', flex: 1 },
  statNumber: { color: '#EAB308', fontSize: 18, fontWeight: '900' },
  statLabel: { color: '#A1A1AA', fontSize: 12, marginTop: 2, fontWeight: '600' },

  profileFollowBtn: {
    backgroundColor: '#EAB308',
    borderRadius: 12,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileFollowBtnText: { color: '#09090B', fontWeight: '900', fontSize: 13 },
  profileFollowingBtn: { backgroundColor: '#18181B', borderWidth: 1, borderColor: '#EAB308' },
  profileFollowingBtnText: { color: '#EAB308' },
  secondaryActionChip: {
    backgroundColor: '#27272A',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#52525B',
  },

  blockProfileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    gap: 4,
    backgroundColor: '#18181B',
    borderWidth: 1,
    borderColor: '#EF4444',
    borderRadius: 8,
    height: 26,
    paddingHorizontal: 10,
  },
  blockProfileBtnText: { color: '#EF4444', fontWeight: '700', fontSize: 10 },

  postsSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 6,
    borderTopWidth: 1,
    borderTopColor: '#27272A',
    paddingTop: 14,
  },
  sectionTitle: { color: '#FAFAFA', fontSize: 15, fontWeight: '700' },
  postsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 2 },
  postThumbnailBox: {
    width: (width * 0.85) / 3 - 4,
    height: (width * 0.85) / 3 - 4,
    backgroundColor: '#121215',
    borderRadius: 8,
    overflow: 'hidden',
  },
  postThumbnailImage: { width: '100%', height: '100%' },
  textPostThumbnail: {
    backgroundColor: '#18181B',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 8,
  },
  postThumbnailText: {
    color: '#E4E4E7',
    fontSize: 10,
    lineHeight: 14,
    textAlign: 'center',
    marginTop: 5,
  },
  videoBadgeOverlay: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 10,
    width: 22,
    height: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyPostsBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 30,
    backgroundColor: '#18181B',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#27272A',
  },
  emptyPostsText: { color: '#71717A', fontSize: 12, marginTop: 6 },

  privateAccountBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
    backgroundColor: '#18181B',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#27272A',
    marginTop: 10,
  },
  privateAccountTitle: { color: '#FAFAFA', fontSize: 16, fontWeight: 'bold', marginBottom: 6 },
  privateAccountText: { color: '#A1A1AA', fontSize: 12, textAlign: 'center', lineHeight: 18 },

  postCard: {
    backgroundColor: '#121215',
    borderWidth: 1,
    borderColor: '#27272A',
    borderRadius: 20,
    padding: 15,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  postHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 10,
  },
  postAvatarBox: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#18181B',
    borderWidth: 1.5,
    borderColor: '#EAB308',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  postUserInfo: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  authorNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  postUserName: {
    color: '#FAFAFA',
    fontSize: 14.5,
    fontWeight: '800',
    flexShrink: 1,
  },
  postMetaSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  postUserMeta: {
    color: '#A1A1AA',
    fontSize: 11.5,
    fontWeight: '500',
  },
  postTime: {
    color: '#71717A',
    fontSize: 11.5,
    fontWeight: '500',
  },
  postHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sportBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#18181B',
    borderWidth: 1,
    borderColor: '#27272A',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 10,
  },
  sportBadgeText: {
    color: '#EAB308',
    fontSize: 11,
    fontWeight: '700',
  },
  postIconActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  postIconBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  postText: { color: '#E4E4E7', fontSize: 14, marginBottom: 12, lineHeight: 20 },
  postImageBox: {
    height: 320,
    backgroundColor: '#09090B',
    borderRadius: 14,
    overflow: 'hidden',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#27272A',
    position: 'relative',
  },
  postImageContent: { width: '100%', height: '100%' },
  postActionsRow: {
    flexDirection: 'row',
    gap: 20,
    borderTopWidth: 1,
    borderTopColor: '#27272A',
    paddingTop: 12,
  },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  actionText: { color: '#A1A1AA', fontSize: 13, fontWeight: '600' },

  commentRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10 },
  commentAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#EAB308',
    overflow: 'hidden',
  },
  commentAvatarPlaceholder: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#EAB308',
    backgroundColor: '#18181B',
    justifyContent: 'center',
    alignItems: 'center',
  },
  commentUser: { color: '#EAB308', fontSize: 12, fontWeight: '700' },
  commentText: { color: '#D4D4D8', fontSize: 13 },
  commentTimeText: { color: '#71717A', fontSize: 10 },
  commentBubble: {
    flex: 1,
    marginLeft: 10,
    backgroundColor: '#18181B',
    padding: 10,
    borderRadius: 12,
  },
  commentsModalContent: {
    backgroundColor: '#121215',
    borderRadius: 28,
    padding: 20,
    borderWidth: 1,
    borderColor: '#27272A',
    width: '100%',
    maxWidth: 400,
    height: '75%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 10,
  },
  commentInputRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#27272A',
    paddingTop: 12,
    marginTop: 4,
  },
  commentInput: {
    flex: 1,
    backgroundColor: '#09090B',
    borderWidth: 1,
    borderColor: '#27272A',
    borderRadius: 12,
    height: 42,
    color: '#FAFAFA',
    paddingHorizontal: 12,
    fontSize: 13,
  },
  commentSendBtn: {
    backgroundColor: '#EAB308',
    width: 38,
    height: 42,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },

  zoomedAvatarOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.95)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeZoomedBtn: {
    position: 'absolute',
    top: 50,
    right: 20,
    zIndex: 30,
    backgroundColor: '#121215',
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#27272A',
  },
  storyFloatingBtn: { backgroundColor: '#18181B', borderColor: '#27272A' },
  zoomedAvatarImage: {
    width: width * 0.9,
    height: width * 0.9,
    resizeMode: 'contain',
    borderRadius: 20,
  },
});