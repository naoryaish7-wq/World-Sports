import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { useFocusEffect } from 'expo-router';
import { StyleSheet, Text, View, ScrollView, FlatList, Image, TouchableOpacity, TextInput, Modal, Alert, Dimensions, TouchableWithoutFeedback, PanResponder, Animated, ActivityIndicator, I18nManager } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import * as ImagePicker from 'expo-image-picker';
import { doc, onSnapshot, collection, addDoc, updateDoc, deleteDoc, serverTimestamp, query, orderBy, limit, getDoc, arrayUnion, arrayRemove } from 'firebase/firestore';
import { db } from '../../firebase';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useVideoPlayer, VideoView } from 'expo-video';

const { width, height } = Dimensions.get('window');

const activeVideoPlayers = new Set<any>();

type ThemeMode = 'dark' | 'light';

type ThemePalette = {
  bgPrimary: string;
  bgSurface: string;
  bgElevated: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentTextOnButton: string;
  danger: string;
  modalOverlay: string;
  storyOverlay: string;
};

const DARK_THEME: ThemePalette = {
  bgPrimary: '#09090B',
  bgSurface: '#121215',
  bgElevated: '#18181B',
  border: '#27272A',
  textPrimary: '#FAFAFA',
  textSecondary: '#E4E4E7',
  textMuted: '#A1A1AA',
  accent: '#EAB308',
  accentTextOnButton: '#09090B',
  danger: '#EF4444',
  modalOverlay: 'rgba(9,9,11,0.85)',
  storyOverlay: 'rgba(9,9,11,0.95)',
};

const LIGHT_THEME: ThemePalette = {
  bgPrimary: '#F8FAFC',
  bgSurface: '#FFFFFF',
  bgElevated: '#F1F5F9',
  border: '#E2E8F0',
  textPrimary: '#0F172A',
  textSecondary: '#334155',
  textMuted: '#64748B',
  accent: '#EAB308',
  accentTextOnButton: '#09090B',
  danger: '#DC2626',
  modalOverlay: 'rgba(15,23,42,0.55)',
  storyOverlay: 'rgba(15,23,42,0.92)',
};

type Comment = {
  id: string;
  userId?: string;
  user: string;
  avatarUrl: string;
  text: string;
  createdAt?: any;
};

type StoryComment = {
  id: string;
  user: string;
  avatarUrl: string;
  text: string;
  createdAt?: any;
};

type Post = {
  id: string;
  userId?: string;
  userEmail?: string;
  authorName: string;
  avatarUrl: string;
  text: string;
  imageUrl?: string;
  mediaType?: 'image' | 'video';
  sport?: string;
  likes: number;
  likesList?: string[];
  isLiked?: boolean;
  comments: Comment[];
  createdAt?: any;
};

type Story = {
  id: string;
  userUid?: string;
  name: string;
  imageUrl: string;
  mediaType?: 'image' | 'video';
  avatarUrl: string;
  caption?: string;
  captionStyle?: {
    fontSize: number;
    color: string;
    backgroundColor: string;
    fontWeight: 'normal' | 'bold';
    fontStyle: 'normal' | 'italic';
    textAlign?: 'left' | 'center' | 'right';
    frameMode?: 'full' | 'rounded' | 'framed';
    offsetX?: number;
    offsetY?: number;
  };
  createdAt?: any;
  isMine?: boolean;
  likesList?: string[];
  viewersList?: string[];
  storyComments?: StoryComment[];
};

type GroupedStory = {
  userUid: string;
  name: string;
  avatarUrl: string;
  stories: Story[];
  isMine?: boolean;
  hasUnwatched?: boolean;
};

type AppNotification = {
  id: string;
  senderUid: string;
  type: 'follow_request' | 'like' | 'comment' | 'game_join' | 'game_leave' | 'game_deleted' | 'game_update' | 'game_chat' | 'game_created' | 'new_post_story' | 'message';
  message: string;
  isRead?: boolean;
  status?: 'pending' | 'accepted' | 'rejected';
  gameId?: string;
  postId?: string;
  storyId?: string;
  createdAt?: any;
};

const normalizeCountry = (rawCountry?: string): string => {
  const value = (rawCountry || '').trim();
  if (!value) return 'Israel';
  const lower = value.toLowerCase();
  if (lower === 'israel' || value === 'ישראל') return 'Israel';
  if (lower === 'usa' || lower === 'united states' || lower === 'us' || value === 'ארצות הברית' || value === 'ארה"ב') return 'United States';
  if (lower === 'uk' || lower === 'united kingdom' || lower === 'england' || value === 'בריטניה' || value === 'אנגליה') return 'United Kingdom';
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
  if (lower.includes('netanya')) return 'Netanya';
  if (lower.includes('tel aviv') || lower.includes('tel-aviv')) return 'Tel Aviv';
  if (lower.includes('haifa')) return 'Haifa';
  if (lower.includes('rishon lezion') || lower.includes('rishon')) return 'Rishon LeZion';
  if (lower.includes('jerusalem')) return 'Jerusalem';
  if (lower.includes('beer sheva') || lower.includes('beersheva')) return 'Beer Sheva';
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

const sendExpoPushNotification = async (targetUserId: string, title: string, body: string, data?: any) => {
  try {
    const userDocRef = doc(db, 'users', targetUserId);
    const userSnap = await getDoc(userDocRef);
    if (!userSnap.exists()) return;

    const userData = userSnap.data();
    const pushToken = userData.pushToken;

    if (!pushToken || typeof pushToken !== 'string' || !pushToken.startsWith('ExponentPushToken[')) {
      return;
    }

    const message = {
      to: pushToken,
      sound: 'default',
      title: title,
      body: body,
      data: data || {},
    };

    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Accept-encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(message),
    });
  } catch (error) {
    console.error('Error sending Expo push notification:', error);
  }
};

const getSportIconName = (sport?: string): any => {
  const clean = (sport || '').toLowerCase();
  if (clean.includes('basket')) return 'basketball-outline';
  if (clean.includes('tennis')) return 'tennisball-outline';
  return 'football-outline';
};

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
        <Text style={[styles.avatarPlaceholderText, textStyle]}>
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

function PostVideoPlayer({ uri, isActive, unavailableLabel }: { uri: string; isActive: boolean; unavailableLabel: string }) {
  const player = useVideoPlayer(isValidMediaUri(uri) ? uri : null, player => {
    player.loop = true;
    player.staysActiveInBackground = false;
    player.muted = true;
  });

  useEffect(() => {
    activeVideoPlayers.add(player);
    return () => {
      activeVideoPlayers.delete(player);
      try {
        player.pause();
        player.muted = true;
      } catch (e) {}
    };
  }, [player]);

  useEffect(() => {
    try {
      if (isActive) {
        activeVideoPlayers.forEach(p => {
          if (p !== player) {
            try {
              p.pause();
              p.muted = true;
            } catch (e) {}
          }
        });
        player.muted = false;
        player.play();
      } else {
        player.pause();
        player.muted = true;
      }
    } catch (e) {}
  }, [isActive, player]);

  if (!isValidMediaUri(uri)) {
    return (
      <View style={[styles.postImageContent, { justifyContent: 'center', alignItems: 'center', backgroundColor: '#121215' }]}>
        <Ionicons name="videocam-off-outline" size={28} color="#A1A1AA" />
        <Text style={{ color: '#A1A1AA', fontSize: 12, marginTop: 6 }}>{unavailableLabel}</Text>
      </View>
    );
  }

  return (
    <View style={styles.postImageContent}>
      <VideoView
        style={styles.postImageContent}
        player={player}
        nativeControls={true}
        contentFit="cover"
      />
      {!isActive && (
        <View style={styles.videoInactiveBadge} pointerEvents="none">
          <Ionicons name="play" size={16} color="#FAFAFA" />
        </View>
      )}
    </View>
  );
}

function ProfileVideoThumbnail({ uri }: { uri: string }) {
  const player = useVideoPlayer(isValidMediaUri(uri) ? uri : null, player => {
    player.loop = false;
    player.staysActiveInBackground = false;
    player.muted = true;
  });

  useEffect(() => {
    try {
      player.muted = true;
      player.pause();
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

function StoryVideoPlayer({ uri, isActive, unavailableLabel }: { uri: string; isActive: boolean; unavailableLabel: string }) {
  const player = useVideoPlayer(isValidMediaUri(uri) ? uri : null, player => {
    player.loop = true;
    player.staysActiveInBackground = false;
    player.muted = true;
  });

  useEffect(() => {
    activeVideoPlayers.add(player);
    return () => {
      activeVideoPlayers.delete(player);
      try {
        player.pause();
        player.muted = true;
      } catch (e) {}
    };
  }, [player]);

  useEffect(() => {
    try {
      if (isActive) {
        activeVideoPlayers.forEach(otherPlayer => {
          if (otherPlayer !== player) {
            try { otherPlayer.pause(); otherPlayer.muted = true; } catch (e) {}
          }
        });
        player.muted = false;
        player.play();
      } else {
        player.pause();
        player.muted = true;
        player.currentTime = 0;
      }
    } catch (e) {}
  }, [isActive, player]);

  if (!isValidMediaUri(uri)) {
    return (
      <View style={[styles.fullStoryVideo, { justifyContent: 'center', alignItems: 'center' }]}>
        <Ionicons name="videocam-off-outline" size={32} color="#A1A1AA" />
        <Text style={{ color: '#A1A1AA', fontSize: 12, marginTop: 8 }}>{unavailableLabel}</Text>
      </View>
    );
  }

  return (
    <VideoView
      style={styles.fullStoryVideo}
      player={player}
      nativeControls={false}
      contentFit="contain"
    />
  );
}

export default function HomeScreen() {
  const { user } = useAuth();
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

  const [isScreenFocused, setIsScreenFocused] = useState(true);
  const [themeMode, setThemeMode] = useState<ThemeMode>('dark');
  const [isUploadingMedia, setIsUploadingMedia] = useState(false);

  const palette = themeMode === 'light' ? LIGHT_THEME : DARK_THEME;
  const themedStyles = useMemo(() => createThemedStyles(palette), [palette]);

  const rtlRow = useMemo(
    () => ({ flexDirection: (isRTL ? 'row-reverse' : 'row') as 'row' | 'row-reverse' }),
    [isRTL]
  );
  const rtlTextAlign = useMemo(
    () => ({
      textAlign: (isRTL ? 'right' : 'left') as 'right' | 'left',
      writingDirection: (isRTL ? 'rtl' : 'ltr') as 'rtl' | 'ltr',
    }),
    [isRTL]
  );

  const translateSportName = useCallback((sport?: string) => {
    const clean = (sport || '').trim().toLowerCase();
    if (clean === 'football' || clean === 'soccer') return tr('sport_football', 'Football');
    if (clean === 'basketball') return tr('sport_basketball', 'Basketball');
    if (clean === 'tennis') return tr('sport_tennis', 'Tennis');
    return sport || '';
  }, [tr]);

  const formatCountryCityAge = useCallback((person?: any): string => {
    const country = normalizeCountry(person?.country);
    const city = normalizeCity(person?.city);
    const age = person?.age || 20;
    const ageLabel = tr('home_ageLabel', 'Age');
    return `📍 ${country}, ${city} | ${ageLabel}: ${age}`;
  }, [tr]);

  const getTimeAgo = useCallback((timestamp: any) => {
    if (!timestamp) return tr('home_justNow', 'Just now');
    try {
      const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
      const seconds = Math.floor((new Date().getTime() - date.getTime()) / 1000);

      let interval = seconds / 31536000;
      if (interval > 1) return tr('home_yearsAgo', '{{count}}y ago', { count: Math.floor(interval) });
      interval = seconds / 2592000;
      if (interval > 1) return tr('home_monthsAgo', '{{count}}mo ago', { count: Math.floor(interval) });
      interval = seconds / 86400;
      if (interval > 1) return tr('home_daysAgo', '{{count}}d ago', { count: Math.floor(interval) });
      interval = seconds / 3600;
      if (interval > 1) return tr('home_hoursAgo', '{{count}}h ago', { count: Math.floor(interval) });
      interval = seconds / 60;
      if (interval > 1) return tr('home_minutesAgo', '{{count}}m ago', { count: Math.floor(interval) });
      return tr('home_justNow', 'Just now');
    } catch (e) {
      return tr('home_recently', 'Recently');
    }
  }, [tr]);

  useFocusEffect(
    useCallback(() => {
      setIsScreenFocused(true);
      AsyncStorage.getItem('@world_sports_theme_mode')
        .then(savedTheme => {
          if (savedTheme === 'light' || savedTheme === 'dark') {
            setThemeMode(savedTheme);
          }
        })
        .catch(() => {});

      return () => {
        setIsScreenFocused(false);
        stopAllVideos();
        setActiveGroupIndex(null);
        setStoryInsightsModal(null);
        setInsightsStoryRef(null);
      };
    }, [])
  );

  const [liveAvatar, setLiveAvatar] = useState(user?.avatarUrl || '');
  const [liveName, setLiveName] = useState(user?.name || 'Player');
  const [userSports, setUserSports] = useState<string[]>([]);
  const [followingList, setFollowingList] = useState<string[]>([]);
  const [pendingRequestsList, setPendingRequestsList] = useState<string[]>([]);
  const [blockedUsersList, setBlockedUsersList] = useState<string[]>([]);
  const [currentUserId, setCurrentUserId] = useState('');
  const [allUsersList, setAllUsersList] = useState<any[]>([]);
  const [liveUserData, setLiveUserData] = useState<any>(null);

  const followingRef = useRef<string[]>([]);
  const blockedUsersRef = useRef<string[]>([]);
  const allUsersRef = useRef<any[]>([]);
  const currentUserIdRef = useRef<string>('');
  const notifiedPostIdsRef = useRef<Set<string>>(new Set());
  const notifiedStoryIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => { followingRef.current = followingList; }, [followingList]);
  useEffect(() => { blockedUsersRef.current = blockedUsersList; }, [blockedUsersList]);
  useEffect(() => { allUsersRef.current = allUsersList; }, [allUsersList]);
  useEffect(() => { currentUserIdRef.current = currentUserId; }, [currentUserId]);

  const [notificationsModalVisible, setNotificationsModalVisible] = useState(false);
  const [notificationsList, setNotificationsList] = useState<AppNotification[]>([]);

  const unreadNotificationsCount = useMemo(
    () => notificationsList.filter(n => n.isRead !== true).length,
    [notificationsList]
  );

  const markNotificationsAsRead = useCallback(async (items: AppNotification[]) => {
    if (!currentUserId || items.length === 0) return;
    const unreadItems = items.filter(n => n.isRead !== true);
    if (unreadItems.length === 0) return;

    const unreadIds = new Set(unreadItems.map(n => n.id));
    setNotificationsList(prev =>
      prev.map(n => (unreadIds.has(n.id) ? { ...n, isRead: true } : n))
    );

    await Promise.all(
      unreadItems.map(n =>
        updateDoc(doc(db, 'users', currentUserId, 'notifications', n.id), {
          isRead: true,
        }).catch(err => console.error('Error marking notification as read:', err))
      )
    );
  }, [currentUserId]);

  const markSingleNotificationAsRead = useCallback(async (notifId: string) => {
    if (!currentUserId || !notifId) return;
    const target = notificationsList.find(n => n.id === notifId);
    if (!target || target.isRead === true) return;

    setNotificationsList(prev =>
      prev.map(n => (n.id === notifId ? { ...n, isRead: true } : n))
    );

    try {
      await updateDoc(doc(db, 'users', currentUserId, 'notifications', notifId), {
        isRead: true,
      });
    } catch (err) {
      console.error('Error marking single notification as read:', err);
    }
  }, [currentUserId, notificationsList]);

  const [zoomedAvatarUri, setZoomedAvatarUri] = useState<string | null>(null);
  const [activeVideoId, setActiveVideoId] = useState<string | null>(null);

  const [storyInsightsModal, setStoryInsightsModal] = useState<'views' | 'engagement' | null>(null);
  const [insightsStoryRef, setInsightsStoryRef] = useState<{
    storyId: string;
    groupIndex: number;
    storyIndex: number;
  } | null>(null);

  const appLoadTimeRef = useRef<number>(Date.now());

  const uploadMediaToStorage = useCallback(
    async (
      localUri: string,
      folder: 'posts' | 'stories',
      mediaType: 'image' | 'video'
    ): Promise<string> => {
      if (!localUri) return '';
      if (localUri.startsWith('https://')) {
        return localUri;
      }

      const CLOUD_NAME = 'jusifi9d';
      const UPLOAD_PRESET = 'world_sports_unsigned';
      const resourceType = mediaType === 'video' ? 'video' : 'image';
      const uploadUrl = `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/${resourceType}/upload`;

      const fileResponse = await fetch(localUri);
      const fileBlob = await fileResponse.blob();

      const formData = new FormData();
      formData.append(
        'file',
        fileBlob,
        mediaType === 'video' ? `upload_${Date.now()}.mp4` : `upload_${Date.now()}.jpg`
      );
      formData.append('upload_preset', UPLOAD_PRESET);
      formData.append('folder', `world_sports/${folder}`);

      const res = await fetch(uploadUrl, {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok || !data.secure_url) {
        throw new Error(data?.error?.message || `Cloudinary upload failed (${res.status})`);
      }

      return data.secure_url;
    },
    []
  );

  const isBlockedBidirectional = useCallback((otherUserId?: string, otherUserName?: string): boolean => {
    const cleanName = (otherUserName || '').trim().toLowerCase();
    const users = allUsersRef.current;
    const myId = currentUserIdRef.current;
    const blocked = blockedUsersRef.current;

    const resolvedOther = users.find(
      u => (otherUserId && u.uid === otherUserId) || (cleanName && u.name?.trim().toLowerCase() === cleanName)
    );
    const resolvedUid = resolvedOther?.uid || otherUserId;
    if (!resolvedUid || resolvedUid === myId) return false;

    const iBlockedThem = blocked.includes(resolvedUid);
    const theyBlockedMe = Array.isArray(resolvedOther?.blockedUsers) && myId
      ? resolvedOther.blockedUsers.includes(myId)
      : false;

    return iBlockedThem || theyBlockedMe;
  }, []);

  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => {
      setTick(t => t + 1);
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const unsubUsers = onSnapshot(collection(db, 'users'), (snapshot: any) => {
      const users = snapshot.docs.map((docSnap: any) => ({
        uid: docSnap.id,
        ...(docSnap.data() as any)
      }));
      setAllUsersList(users);
    });
    return () => unsubUsers();
  }, []);

  useEffect(() => {
    let isMounted = true;
    const syncThemeFromStorage = async () => {
      try {
        const savedTheme = await AsyncStorage.getItem('@world_sports_theme_mode');
        if (isMounted && (savedTheme === 'light' || savedTheme === 'dark')) {
          setThemeMode(savedTheme);
        }
      } catch {}
    };

    syncThemeFromStorage();
    const themePoll = setInterval(syncThemeFromStorage, 1000);

    return () => {
      isMounted = false;
      clearInterval(themePoll);
    };
  }, []);

  useEffect(() => {
    let unsubscribeDoc: (() => void) | undefined;

    const fetchLiveUserData = async () => {
      try {
        const savedEmail = await AsyncStorage.getItem('@saved_user_email');
        const resolvedId = savedEmail
          ? savedEmail.toLowerCase().replace(/[^a-z0-9]/g, '_')
          : (user?.id || '');

        if (resolvedId) {
          setCurrentUserId(resolvedId);
          unsubscribeDoc = onSnapshot(doc(db, 'users', resolvedId), (docSnap: any) => {
            if (docSnap.exists()) {
              const data = docSnap.data();
              setLiveUserData({ uid: docSnap.id, ...data });
              if (data.themeMode === 'light' || data.themeMode === 'dark') {
                setThemeMode(data.themeMode);
                AsyncStorage.setItem('@world_sports_theme_mode', data.themeMode).catch(() => {});
              }
              if (data.avatar !== undefined) setLiveAvatar(data.avatar);
              if (data.name) setLiveName(data.name);
              if (data.sports) {
                setUserSports(data.sports);
              } else if (data.sport) {
                setUserSports([data.sport]);
              }
              if (data.following) {
                setFollowingList(data.following);
              }
              if (data.pendingRequests) {
                setPendingRequestsList(data.pendingRequests);
              }
              setBlockedUsersList(Array.isArray(data.blockedUsers) ? data.blockedUsers : []);
            }
          });
        }
      } catch (e) {
        console.error('Error fetching live user data in Home', e);
      }
    };

    fetchLiveUserData();
    return () => {
      if (unsubscribeDoc) unsubscribeDoc();
    };
  }, [user?.id]);

  useEffect(() => {
    if (!currentUserId) return;
    const notifRef = collection(db, 'users', currentUserId, 'notifications');
    const q = query(notifRef, orderBy('createdAt', 'desc'));

    const unsubscribeNotifs = onSnapshot(q, (snapshot) => {
      const loadedNotifs: AppNotification[] = snapshot.docs.map(docSnap => ({
        id: docSnap.id,
        ...(docSnap.data() as any)
      }));
      setNotificationsList(loadedNotifs);
    }, (error) => {
      console.error('Error listening to notifications:', error);
    });

    return () => unsubscribeNotifs();
  }, [currentUserId]);

  const [stories, setStories] = useState<Story[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [storyCommentInput, setStoryCommentInput] = useState('');

  useEffect(() => {
    const q = query(collection(db, 'stories'), orderBy('createdAt', 'desc'));
    let isInitialSnapshot = true;

    const unsubscribe = onSnapshot(q, (snapshot: any) => {
      const now = new Date().getTime();
      const storiesList: Story[] = [];
      const myUid = currentUserIdRef.current;
      const followedUids = followingRef.current;
      const users = allUsersRef.current;

      if (!isInitialSnapshot && myUid) {
        snapshot.docChanges().forEach(async (change: any) => {
          if (change.type === 'added') {
            const storyDocId = change.doc.id;
            if (notifiedStoryIdsRef.current.has(storyDocId)) return;

            const sData = change.doc.data();
            const sAuthorUid = sData.userUid;
            const sCreatedAt = sData.createdAt?.toMillis
              ? sData.createdAt.toMillis()
              : (sData.createdAt?.seconds ? sData.createdAt.seconds * 1000 : Date.now());

            if (
              sAuthorUid &&
              sAuthorUid !== myUid &&
              followedUids.includes(sAuthorUid) &&
              !isBlockedBidirectional(sAuthorUid, sData.name) &&
              sCreatedAt >= appLoadTimeRef.current - 5000
            ) {
              notifiedStoryIdsRef.current.add(storyDocId);
              try {
                const msg = `${sData.name || 'Someone'} uploaded a new story!`;
                await addDoc(collection(db, 'users', myUid, 'notifications'), {
                  senderUid: sAuthorUid,
                  storyId: storyDocId,
                  type: 'new_post_story',
                  message: msg,
                  isRead: false,
                  createdAt: serverTimestamp()
                });
                await sendExpoPushNotification(myUid, 'World Sports', msg);
              } catch (e) {
                console.error('Error adding story notification:', e);
              }
            }
          }
        });
      }

      isInitialSnapshot = false;

      snapshot.docs.forEach((docSnap: any) => {
        const data = docSnap.data();
        const createdAtDate = data.createdAt?.toDate ? data.createdAt.toDate() : new Date(data.createdAt || now);
        const diffHours = (now - createdAtDate.getTime()) / (1000 * 60 * 60);

        if (diffHours <= 24) {
          const authorDoc = users.find(u => u.uid === data.userUid || u.name === data.name);
          const resolvedAvatar = authorDoc?.avatar || data.avatarUrl || '';
          const isMineStory = (!!myUid && data.userUid === myUid) || (!!liveName && data.name === liveName);

          if (!isMineStory && isBlockedBidirectional(data.userUid, data.name)) {
            return;
          }

          storiesList.push({
            id: docSnap.id,
            userUid: data.userUid || authorDoc?.uid,
            name: data.name,
            imageUrl: data.imageUrl,
            mediaType: data.mediaType || 'image',
            avatarUrl: resolvedAvatar,
            caption: data.caption,
            captionStyle: data.captionStyle,
            createdAt: data.createdAt,
            isMine: isMineStory,
            likesList: data.likesList || [],
            viewersList: data.viewersList || [],
            storyComments: data.storyComments || []
          });
        }
      });
      setStories(storiesList);
    });
    return () => unsubscribe();
  }, [liveName, isBlockedBidirectional]);

  useEffect(() => {
    const q = query(
      collection(db, 'posts'),
      orderBy('createdAt', 'desc'),
      limit(15)
    );
    let isInitialSnapshot = true;

    const unsubscribe = onSnapshot(q, (snapshot: any) => {
      const myUid = currentUserIdRef.current;
      const followedUids = followingRef.current;
      const users = allUsersRef.current;

      if (!isInitialSnapshot && myUid) {
        snapshot.docChanges().forEach(async (change: any) => {
          if (change.type === 'added') {
            const postDocId = change.doc.id;
            if (notifiedPostIdsRef.current.has(postDocId)) return;

            const pData = change.doc.data();
            const pAuthorUid = pData.userId;
            const pAuthorName = pData.authorName || pData.userName;
            const pCreatedAt = pData.createdAt?.toMillis
              ? pData.createdAt.toMillis()
              : (pData.createdAt?.seconds ? pData.createdAt.seconds * 1000 : Date.now());

            if (
              pAuthorUid &&
              pAuthorUid !== myUid &&
              followedUids.includes(pAuthorUid) &&
              !isBlockedBidirectional(pAuthorUid, pAuthorName) &&
              pCreatedAt >= appLoadTimeRef.current - 5000
            ) {
              notifiedPostIdsRef.current.add(postDocId);
              try {
                const msg = `${pAuthorName || 'Someone'} published a new post!`;
                await addDoc(collection(db, 'users', myUid, 'notifications'), {
                  senderUid: pAuthorUid,
                  postId: postDocId,
                  type: 'new_post_story',
                  message: msg,
                  isRead: false,
                  createdAt: serverTimestamp()
                });
                await sendExpoPushNotification(myUid, 'World Sports', msg);
              } catch (e) {
                console.error('Error adding post notification:', e);
              }
            }
          }
        });
      }

      isInitialSnapshot = false;

      const postsList: Post[] = snapshot.docs.map((docSnap: any) => {
        const data = docSnap.data();
        const likesList = data.likesList || [];

        const authorDoc = users.find(u => u.uid === data.userId || u.name === (data.userName || data.authorName));
        const resolvedAvatar = authorDoc?.avatar || data.avatarUrl || '';

        return {
          id: docSnap.id,
          userId: data.userId || authorDoc?.uid,
          userEmail: data.userEmail,
          authorName: data.userName || data.authorName || 'Player',
          avatarUrl: resolvedAvatar,
          text: data.caption || data.text || '',
          imageUrl: data.imageUrl || undefined,
          mediaType: data.mediaType || 'image',
          sport: data.sport || 'Football',
          likes: likesList.length,
          likesList: likesList,
          isLiked: myUid ? likesList.includes(myUid) : false,
          comments: data.comments || [],
          createdAt: data.createdAt,
        };
      });
      setPosts(postsList);
    }, (error) => {
      console.error('Error listening to posts:', error);
    });
    return () => unsubscribe();
  }, [isBlockedBidirectional]);

  const [activeGroupIndex, setActiveGroupIndex] = useState<number | null>(null);
  const [activeStoryInGroupIndex, setActiveStoryInGroupIndex] = useState<number>(0);

  const progressAnim = useRef(new Animated.Value(0)).current;
  const timerRef = useRef<Animated.CompositeAnimation | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const progressValueRef = useRef(0);

  const rawGroupedStories: GroupedStory[] = [];
  const myStories = stories.filter(s => s.isMine || (!!currentUserId && s.userUid === currentUserId) || (!!liveName && s.name === liveName));

  const otherStories = stories.filter(s => {
    if (s.isMine || (!!currentUserId && s.userUid === currentUserId) || (!!liveName && s.name === liveName)) return false;
    if (isBlockedBidirectional(s.userUid, s.name)) return false;
    return true;
  });

  if (myStories.length > 0) {
    const hasUnwatchedMine = myStories.some(st => {
      const viewers = st.viewersList || [];
      return !viewers.includes(currentUserId);
    });
    rawGroupedStories.push({
      userUid: currentUserId || 'mine',
      name: liveName,
      avatarUrl: liveAvatar,
      stories: myStories,
      isMine: true,
      hasUnwatched: hasUnwatchedMine
    });
  }

  const otherUsersMap = new Map<string, Story[]>();
  otherStories.forEach(st => {
    const key = st.userUid || st.name;
    if (!otherUsersMap.has(key)) {
      otherUsersMap.set(key, []);
    }
    otherUsersMap.get(key)?.push(st);
  });

  otherUsersMap.forEach((userStoriesList, key) => {
    const hasUnwatched = userStoriesList.some(st => {
      const viewers = st.viewersList || [];
      const isOwner = st.isMine || st.userUid === currentUserId;
      return !isOwner && !viewers.includes(currentUserId);
    });

    rawGroupedStories.push({
      userUid: key,
      name: userStoriesList[0].name,
      avatarUrl: userStoriesList[0].avatarUrl,
      stories: userStoriesList,
      isMine: false,
      hasUnwatched
    });
  });

  const groupedStories = [...rawGroupedStories].sort((a, b) => {
    if (a.isMine && !b.isMine) return -1;
    if (!a.isMine && b.isMine) return 1;
    if (a.hasUnwatched && !b.hasUnwatched) return -1;
    if (!a.hasUnwatched && b.hasUnwatched) return 1;
    return 0;
  });

  useEffect(() => {
    const id = progressAnim.addListener(({ value }) => {
      progressValueRef.current = value;
    });
    return () => {
      progressAnim.removeListener(id);
    };
  }, []);

  const recordStoryView = async (story: Story) => {
    if (!currentUserId || story.isMine || story.userUid === currentUserId) return;
    const viewers = story.viewersList || [];
    if (!viewers.includes(currentUserId)) {
      try {
        const storyRef = doc(db, 'stories', story.id);
        await updateDoc(storyRef, {
          viewersList: arrayUnion(currentUserId)
        });
      } catch (e) {
        console.error('Error recording story view:', e);
      }
    }
  };

  const startStoryTimer = (startValue: number = 0) => {
    if (timerRef.current) timerRef.current.stop();

    const remainingDuration = (1 - startValue) * 5000;
    if (remainingDuration <= 0) {
      handleNextStoryInGroup();
      return;
    }

    timerRef.current = Animated.timing(progressAnim, {
      toValue: 1,
      duration: remainingDuration,
      useNativeDriver: false,
    });

    timerRef.current.start(({ finished }) => {
      if (finished) {
        progressValueRef.current = 0;
        progressAnim.setValue(0);
        handleNextStoryInGroup();
      }
    });
  };

  useEffect(() => {
    if (activeGroupIndex === null || storyInsightsModal !== null) {
      if (timerRef.current) timerRef.current.stop();
      setIsPaused(false);
      if (activeGroupIndex === null && storyInsightsModal === null) {
        progressAnim.setValue(0);
        progressValueRef.current = 0;
      }
      return;
    }

    const currentGroup = groupedStories[activeGroupIndex];
    if (currentGroup && currentGroup.stories[activeStoryInGroupIndex]) {
      recordStoryView(currentGroup.stories[activeStoryInGroupIndex]);
    }

    startStoryTimer(progressValueRef.current);

    return () => {
      if (timerRef.current) timerRef.current.stop();
    };
  }, [activeGroupIndex, activeStoryInGroupIndex, storyInsightsModal]);

  const handlePressInStory = () => {
    setIsPaused(true);
    if (timerRef.current) timerRef.current.stop();
    progressAnim.stopAnimation((value) => {
      progressValueRef.current = value;
    });
  };

  const handlePressOutStory = () => {
    if (storyInsightsModal !== null) return;
    setIsPaused(false);
    startStoryTimer(progressValueRef.current);
  };

  const openMyStoryInsights = (mode: 'views' | 'engagement', storyId: string) => {
    if (timerRef.current) timerRef.current.stop();
    progressAnim.stopAnimation((value) => {
      progressValueRef.current = value;
    });
    setInsightsStoryRef({
      storyId,
      groupIndex: activeGroupIndex ?? 0,
      storyIndex: activeStoryInGroupIndex,
    });
    setActiveGroupIndex(null);
    setStoryInsightsModal(mode);
  };

  const closeMyStoryInsights = () => {
    const savedRef = insightsStoryRef;
    setStoryInsightsModal(null);
    setInsightsStoryRef(null);
    if (savedRef) {
      setActiveGroupIndex(savedRef.groupIndex);
      setActiveStoryInGroupIndex(savedRef.storyIndex);
    }
  };

  const [selectedUserModalId, setSelectedUserModalId] = useState<string | null>(null);
  const [targetProfileUser, setTargetProfileUser] = useState<any | null>(null);
  const [targetUserPosts, setTargetUserPosts] = useState<Post[]>([]);
  const [targetActiveModalList, setTargetActiveModalList] = useState<'followers' | 'following' | null>(null);

  const [selectedPostModal, setSelectedPostModal] = useState<Post | null>(null);
  const [commentsModalPost, setCommentsModalPost] = useState<Post | null>(null);
  const [modalCommentInput, setModalCommentInput] = useState('');

  const stopAllVideos = () => {
    activeVideoPlayers.forEach(p => {
      try {
        p.pause();
        p.muted = true;
        p.currentTime = 0;
      } catch (e) {}
    });
    setActiveVideoId(null);
  };

  useEffect(() => {
    if (!isScreenFocused) {
      stopAllVideos();
      setActiveGroupIndex(null);
      setStoryInsightsModal(null);
      setInsightsStoryRef(null);
    }
  }, [isScreenFocused]);

  const openUserProfileById = useCallback((userId?: string, playerName?: string) => {
    const cleanUserId = (userId || '').trim();
    const cleanPlayerName = (playerName || '').trim().toLowerCase();
    const myCurrentName = (liveName || '').trim().toLowerCase();

    if (cleanUserId && currentUserId && cleanUserId === currentUserId) {
      return;
    }

    let foundUser = cleanUserId
      ? allUsersList.find(u => u.uid === cleanUserId)
      : undefined;

    if (!foundUser && cleanPlayerName) {
      foundUser = allUsersList.find(u => (u.name || '').trim().toLowerCase() === cleanPlayerName);
    }

    const resolvedTargetId = foundUser?.uid || cleanUserId;
    if (!resolvedTargetId) {
      return;
    }

    if (currentUserId && resolvedTargetId === currentUserId) {
      return;
    }

    if (!cleanUserId && cleanPlayerName && myCurrentName && cleanPlayerName === myCurrentName) {
      return;
    }

    stopAllVideos();
    setStoryInsightsModal(null);
    setInsightsStoryRef(null);
    setActiveGroupIndex(null);
    setTargetActiveModalList(null);
    setSelectedPostModal(null);
    setCommentsModalPost(null);
    setNotificationsModalVisible(false);

    if (foundUser) {
      setTargetProfileUser(foundUser);
    }
    setSelectedUserModalId(resolvedTargetId);
  }, [allUsersList, currentUserId, liveName]);

  useEffect(() => {
    if (!selectedUserModalId) {
      setTargetProfileUser(null);
      setTargetUserPosts([]);
      return;
    }

    const unsubscribe = onSnapshot(doc(db, 'users', selectedUserModalId), (userSnap: any) => {
      if (userSnap.exists()) {
        setTargetProfileUser({ uid: userSnap.id, ...(userSnap.data() as any) });
      } else {
        const cached = allUsersList.find(u => u.uid === selectedUserModalId);
        if (cached) {
          setTargetProfileUser(cached);
        }
      }
    }, (e) => {
      console.error('Error fetching target user:', e);
    });

    return () => unsubscribe();
  }, [selectedUserModalId, allUsersList]);

  const handleToggleBlockTargetUser = async () => {
    if (!targetProfileUser || !currentUserId || !targetProfileUser.uid || targetProfileUser.uid === currentUserId) {
      return;
    }

    const targetUid = targetProfileUser.uid;
    const alreadyBlocked = blockedUsersList.includes(targetUid);

    if (alreadyBlocked) {
      Alert.alert(
        tr('home_unblockTitle', 'Unblock User'),
        tr('home_unblockConfirm', 'Are you sure you want to unblock {{name}}?', { name: targetProfileUser.name || 'this user' }),
        [
          { text: tr('cancel', 'Cancel'), style: 'cancel' },
          {
            text: tr('home_unblockAction', 'Unblock'),
            onPress: async () => {
              try {
                await updateDoc(doc(db, 'users', currentUserId), {
                  blockedUsers: arrayRemove(targetUid),
                });
                setBlockedUsersList(prev => prev.filter(id => id !== targetUid));
                Alert.alert(tr('home_userUnblockedTitle', 'User Unblocked'), tr('home_userUnblockedBody', 'You can now see and interact with this user again.'));
              } catch (e) {
                console.error('Error unblocking user:', e);
                Alert.alert(tr('error', 'Error'), tr('home_unblockError', 'Could not unblock user.'));
              }
            },
          },
        ]
      );
      return;
    }

    Alert.alert(
      tr('home_blockTitle', 'Block User'),
      tr('home_blockConfirm', "Block {{name}}? You won't see each other's content or communicate with each other.", { name: targetProfileUser.name || 'this user' }),
      [
        { text: tr('cancel', 'Cancel'), style: 'cancel' },
        {
          text: tr('home_blockAction', 'Block'),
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

              setBlockedUsersList(prev => (prev.includes(targetUid) ? prev : [...prev, targetUid]));
              setFollowingList(prev => prev.filter(id => id !== targetUid));
              Alert.alert(tr('home_userBlockedTitle', 'User Blocked'), tr('home_userBlockedBody', 'This user has been blocked and hidden.'));
            } catch (e) {
              console.error('Error blocking user:', e);
              Alert.alert(tr('error', 'Error'), tr('home_blockError', 'Could not block user.'));
            }
          },
        },
      ]
    );
  };

  useEffect(() => {
    if (!targetProfileUser) {
      setTargetUserPosts([]);
      return;
    }

    if (isBlockedBidirectional(targetProfileUser.uid, targetProfileUser.name)) {
      setTargetUserPosts([]);
      return;
    }

    const normalize = (value?: string) => (value || '').trim().toLowerCase();
    const targetUid = normalize(targetProfileUser.uid);
    const targetName = normalize(targetProfileUser.name);
    const targetEmail = normalize(targetProfileUser.email || targetProfileUser.userEmail);
    const targetEmailId = targetEmail ? targetEmail.replace(/[^a-z0-9]/g, '_') : '';

    const unsubscribe = onSnapshot(collection(db, 'posts'), (snapshot: any) => {
      const profilePosts: Post[] = snapshot.docs.map((docSnap: any) => {
        const data = docSnap.data();
        const likesList = data.likesList || [];
        return {
          id: docSnap.id,
          userId: data.userId,
          userEmail: data.userEmail,
          authorName: data.userName || data.authorName || 'Player',
          avatarUrl: data.avatarUrl || targetProfileUser.avatar || '',
          text: data.caption || data.text || '',
          imageUrl: data.imageUrl || undefined,
          mediaType: data.mediaType || 'image',
          sport: data.sport || 'Football',
          likes: likesList.length,
          likesList,
          isLiked: currentUserId ? likesList.includes(currentUserId) : false,
          comments: data.comments || [],
          createdAt: data.createdAt,
        };
      }).filter((post: any) => {
        const postUserId = normalize(post.userId);
        const postEmail = normalize(post.userEmail);
        const postName = normalize(post.authorName);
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

      profilePosts.sort((a, b) => getPostTime(b.createdAt) - getPostTime(a.createdAt));
      setTargetUserPosts(profilePosts);
    }, (error: any) => {
      console.error('Error loading profile posts:', error);
      setTargetUserPosts([]);
    });

    return () => unsubscribe();
  }, [targetProfileUser, currentUserId, isBlockedBidirectional]);

  const handleAcceptRequest = async (notifId: string, requesterUid: string) => {
    if (!currentUserId) return;
    if (isBlockedBidirectional(requesterUid)) {
      Alert.alert(tr('home_blockedTitle', 'Blocked'), tr('home_cannotAcceptBlocked', 'You cannot accept requests from a blocked user.'));
      return;
    }
    try {
      const myRef = doc(db, 'users', currentUserId);
      const requesterRef = doc(db, 'users', requesterUid);
      const notifRef = doc(db, 'users', currentUserId, 'notifications', notifId);

      await updateDoc(myRef, {
        followers: arrayUnion(requesterUid),
        pendingRequests: arrayRemove(requesterUid)
      });

      await updateDoc(requesterRef, {
        following: arrayUnion(currentUserId)
      });

      await updateDoc(notifRef, {
        status: 'accepted',
        isRead: true,
        message: 'You accepted this follow request.'
      });

      setPendingRequestsList(prev => prev.filter(id => id !== requesterUid));
      if (targetProfileUser && targetProfileUser.uid === requesterUid) {
        setTargetProfileUser({
          ...targetProfileUser,
          followers: [...(targetProfileUser.followers || []), currentUserId],
          pendingRequests: targetProfileUser.pendingRequests?.filter((id: string) => id !== currentUserId)
        });
      }

      const acceptMsg = `${liveName} accepted your follow request.`;
      await addDoc(collection(db, 'users', requesterUid, 'notifications'), {
        senderUid: currentUserId,
        type: 'follow_request',
        message: acceptMsg,
        isRead: false,
        status: 'accepted',
        createdAt: serverTimestamp()
      });
      await sendExpoPushNotification(requesterUid, 'World Sports', acceptMsg);

      Alert.alert(tr('success', 'Success'), tr('home_followApprovedBody', 'Follow request approved!'));
    } catch (error) {
      console.error('Error accepting request:', error);
      Alert.alert(tr('error', 'Error'), tr('home_acceptRequestError', 'Could not accept the request.'));
    }
  };

  const handleRejectRequest = async (notifId: string, requesterUid: string) => {
    if (!currentUserId) return;
    try {
      const myRef = doc(db, 'users', currentUserId);
      const notifRef = doc(db, 'users', currentUserId, 'notifications', notifId);

      await updateDoc(myRef, {
        pendingRequests: arrayRemove(requesterUid)
      });

      await updateDoc(notifRef, {
        status: 'rejected',
        isRead: true,
        message: 'You declined this follow request.'
      });

      setPendingRequestsList(prev => prev.filter(id => id !== requesterUid));
      if (targetProfileUser && targetProfileUser.uid === requesterUid) {
        setTargetProfileUser({
          ...targetProfileUser,
          pendingRequests: targetProfileUser.pendingRequests?.filter((id: string) => id !== currentUserId)
        });
      }

      Alert.alert(tr('home_requestDeclinedTitle', 'Request Declined'), tr('home_requestDeclinedBody', 'The follow request was updated.'));
    } catch (error) {
      console.error('Error rejecting request:', error);
      Alert.alert(tr('error', 'Error'), tr('home_declineRequestError', 'Could not decline the request.'));
    }
  };

  const handleToggleFollowTarget = async () => {
    if (!targetProfileUser || !currentUserId || !targetProfileUser.uid) return;

    if (isBlockedBidirectional(targetProfileUser.uid, targetProfileUser.name)) {
      Alert.alert(tr('home_unavailableTitle', 'Unavailable'), tr('home_cannotFollowBlocked', 'You cannot follow this user because a block is active.'));
      return;
    }

    try {
      const myRef = doc(db, 'users', currentUserId);
      const targetRef = doc(db, 'users', targetProfileUser.uid);

      const [mySnap, targetSnap] = await Promise.all([getDoc(myRef), getDoc(targetRef)]);
      if (!targetSnap.exists()) {
        Alert.alert(tr('error', 'Error'), tr('home_accountNotFound', 'This account could not be found.'));
        return;
      }

      const myData = mySnap.exists() ? mySnap.data() : {};
      const targetData = targetSnap.data();
      const targetFollowers: string[] = targetData.followers || [];
      const myFollowing: string[] = myData.following || [];
      const targetPending: string[] = targetData.pendingRequests || [];
      const isApproved = targetFollowers.includes(currentUserId) || myFollowing.includes(targetProfileUser.uid);
      const hasRequested = targetPending.includes(currentUserId);
      const isPrivateAccount = targetData.isPrivate === true;

      if (isApproved) {
        await updateDoc(targetRef, { followers: arrayRemove(currentUserId) });
        await updateDoc(myRef, { following: arrayRemove(targetProfileUser.uid) });
        setFollowingList(prev => prev.filter(id => id !== targetProfileUser.uid));
        setTargetProfileUser({
          ...targetProfileUser,
          followers: targetFollowers.filter(id => id !== currentUserId),
          pendingRequests: targetPending
        });
      } else if (hasRequested) {
        await updateDoc(targetRef, { pendingRequests: arrayRemove(currentUserId) });
        setTargetProfileUser({
          ...targetProfileUser,
          pendingRequests: targetPending.filter(id => id !== currentUserId)
        });
      } else if (isPrivateAccount) {
        await updateDoc(targetRef, { pendingRequests: arrayUnion(currentUserId) });

        const reqMsg = `${liveName} requested to follow you.`;
        await addDoc(collection(db, 'users', targetProfileUser.uid, 'notifications'), {
          senderUid: currentUserId,
          type: 'follow_request',
          message: reqMsg,
          isRead: false,
          status: 'pending',
          createdAt: serverTimestamp()
        });
        await sendExpoPushNotification(targetProfileUser.uid, 'World Sports', reqMsg);

        setTargetProfileUser({
          ...targetProfileUser,
          pendingRequests: [...targetPending, currentUserId]
        });
        Alert.alert(tr('home_requestSentTitle', 'Request sent'), tr('home_requestSentBody', 'Your follow request was sent.'));
      } else {
        await updateDoc(targetRef, { followers: arrayUnion(currentUserId) });
        await updateDoc(myRef, { following: arrayUnion(targetProfileUser.uid) });
        setFollowingList(prev => prev.includes(targetProfileUser.uid) ? prev : [...prev, targetProfileUser.uid]);
        setTargetProfileUser({
          ...targetProfileUser,
          followers: [...targetFollowers, currentUserId]
        });

        const followMsg = `${liveName} started following you.`;
        await addDoc(collection(db, 'users', targetProfileUser.uid, 'notifications'), {
          senderUid: currentUserId,
          type: 'follow_request',
          message: followMsg,
          isRead: false,
          status: 'accepted',
          createdAt: serverTimestamp()
        });
        await sendExpoPushNotification(targetProfileUser.uid, 'World Sports', followMsg);
      }
    } catch (error) {
      console.error('Error updating follow status / sending follow request notification:', error);
      Alert.alert(tr('error', 'Error'), tr('home_updateFollowError', 'Could not update follow status. Please try again.'));
    }
  };

  const handleReportPost = async (postId: string) => {
    const targetPost =
      posts.find(p => p.id === postId) ||
      (selectedPostModal?.id === postId ? selectedPostModal : null);

    const isOwnPost = Boolean(
      targetPost &&
        ((currentUserId && targetPost.userId === currentUserId) ||
          (liveName && targetPost.authorName === liveName))
    );

    if (isOwnPost) {
      return;
    }

    Alert.alert(
      tr('home_reportPostTitle', 'Report Post'),
      tr('home_reportPostConfirmBody', 'Are you sure you want to report this post for inappropriate content?'),
      [
        { text: tr('cancel', 'Cancel'), style: 'cancel' },
        {
          text: tr('home_reportBtn', 'Report'),
          style: 'destructive',
          onPress: async () => {
            try {
              if (currentUserId) {
                await addDoc(collection(db, 'reports'), {
                  postId: postId,
                  reporterId: currentUserId,
                  createdAt: serverTimestamp(),
                  status: 'pending'
                });
              }
              Alert.alert(tr('home_thankYouTitle', 'Thank You'), tr('home_reportSubmittedBody', 'The report has been submitted to administration. We will review it shortly.'));
            } catch (e) {
              console.error('Error reporting post:', e);
              Alert.alert(tr('error', 'Error'), tr('home_reportError', 'Could not submit report.'));
            }
          }
        }
      ]
    );
  };

  const handleReportStory = async (storyId: string) => {
    Alert.alert(
      tr('home_reportStoryTitle', 'Report Story'),
      tr('home_reportStoryConfirmBody', 'Are you sure you want to report this story for inappropriate content?'),
      [
        { text: tr('cancel', 'Cancel'), style: 'cancel' },
        {
          text: tr('home_reportBtn', 'Report'),
          style: 'destructive',
          onPress: async () => {
            try {
              if (currentUserId) {
                await addDoc(collection(db, 'reports'), {
                  storyId: storyId,
                  reporterId: currentUserId,
                  createdAt: serverTimestamp(),
                  status: 'pending'
                });
              }
              Alert.alert(tr('home_thankYouTitle', 'Thank You'), tr('home_reportSubmittedBody', 'The report has been submitted to administration. We will review it shortly.'));
            } catch (e) {
              console.error('Error reporting story:', e);
              Alert.alert(tr('error', 'Error'), tr('home_reportError', 'Could not submit report.'));
            }
          }
        }
      ]
    );
  };

  /* Instagram-grade Story Editor State */
  const [storyModalVisible, setStoryModalVisible] = useState(false);
  const [selectedStoryUri, setSelectedStoryUri] = useState<string | null>(null);
  const [storyMediaType, setStoryMediaType] = useState<'image' | 'video'>('image');
  const [storyCaption, setStoryCaption] = useState('');
  const [storyEditorTab, setStoryEditorTab] = useState<'text' | 'style' | 'frame'>('text');

  const [storyFontSize, setStoryFontSize] = useState<number>(20);
  const [storyTextColor, setStoryTextColor] = useState<string>('#ffffff');
  const [storyBgColor, setStoryBgColor] = useState<string>('rgba(9,9,11,0.72)');
  const [storyFontWeight, setStoryFontWeight] = useState<'normal' | 'bold'>('bold');
  const [storyFontStyle, setStoryFontStyle] = useState<'normal' | 'italic'>('normal');
  const [storyTextAlign, setStoryTextAlign] = useState<'left' | 'center' | 'right'>('center');
  const [storyFrameMode, setStoryFrameMode] = useState<'full' | 'rounded' | 'framed'>('rounded');

  const pan = useRef(new Animated.ValueXY()).current;
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderMove: Animated.event(
        [null, { dx: pan.x, dy: pan.y }],
        { useNativeDriver: false }
      ),
      onPanResponderRelease: () => {
        pan.flattenOffset();
      },
      onPanResponderGrant: () => {
        pan.setOffset({
          x: (pan.x as any)._value,
          y: (pan.y as any)._value,
        });
        pan.setValue({ x: 0, y: 0 });
      },
    })
  ).current;

  const [createPostVisible, setCreatePostVisible] = useState(false);
  const [newPostText, setNewPostText] = useState('');
  const [newPostImage, setNewPostImage] = useState<string | null>(null);
  const [newPostMediaType, setNewPostMediaType] = useState<'image' | 'video'>('image');
  const [selectedPostSport, setSelectedPostSport] = useState<string>('');

  const lastTapRef = useRef<{ [postId: string]: number }>({});

  const handleDoubleTap = (postId: string) => {
    const now = Date.now();
    const DOUBLE_TAP_DELAY = 300;
    const lastTap = lastTapRef.current[postId] || 0;

    if (now - lastTap < DOUBLE_TAP_DELAY) {
      toggleLike(postId);
    }
    lastTapRef.current[postId] = now;
  };

  const toggleLike = async (postId: string) => {
    if (!currentUserId) return;
    const post = posts.find(p => p.id === postId);
    if (!post) return;
    if (isBlockedBidirectional(post.userId, post.authorName)) return;

    try {
      const postRef = doc(db, 'posts', postId);
      const currentLikesList = post.likesList || [];
      const hasLiked = currentLikesList.includes(currentUserId);

      let updatedLikesList = hasLiked
        ? currentLikesList.filter(id => id !== currentUserId)
        : [...currentLikesList, currentUserId];

      await updateDoc(postRef, {
        likesList: updatedLikesList
      });

      if (!hasLiked && post.userId && post.userId !== currentUserId) {
        const likeMsg = `${liveName} liked your post.`;
        await addDoc(collection(db, 'users', post.userId, 'notifications'), {
          senderUid: currentUserId,
          type: 'like',
          message: likeMsg,
          isRead: false,
          createdAt: serverTimestamp(),
          status: 'unread'
        });
        await sendExpoPushNotification(post.userId, 'World Sports', likeMsg);
      }

      if (selectedPostModal && selectedPostModal.id === postId) {
        setSelectedPostModal({
          ...selectedPostModal,
          likesList: updatedLikesList,
          likes: updatedLikesList.length,
          isLiked: currentUserId ? updatedLikesList.includes(currentUserId) : false
        });
      }
      if (commentsModalPost && commentsModalPost.id === postId) {
        setCommentsModalPost({
          ...commentsModalPost,
          likesList: updatedLikesList,
          likes: updatedLikesList.length,
          isLiked: currentUserId ? updatedLikesList.includes(currentUserId) : false
        });
      }
    } catch (e) {
      console.error('Error toggling like:', e);
    }
  };

  const toggleStoryLike = async (storyId: string) => {
    if (!currentUserId) return;
    const story = stories.find(s => s.id === storyId);
    if (!story) return;
    if (isBlockedBidirectional(story.userUid, story.name)) return;

    try {
      const storyRef = doc(db, 'stories', storyId);
      const likesList = story.likesList || [];
      const hasLiked = likesList.includes(currentUserId);
      const updatedLikes = hasLiked
        ? likesList.filter(id => id !== currentUserId)
        : [...likesList, currentUserId];

      await updateDoc(storyRef, { likesList: updatedLikes });

      if (!hasLiked && story.userUid && story.userUid !== currentUserId) {
        const storyLikeMsg = `${liveName} liked your story.`;
        await addDoc(collection(db, 'users', story.userUid, 'notifications'), {
          senderUid: currentUserId,
          type: 'like',
          message: storyLikeMsg,
          isRead: false,
          createdAt: serverTimestamp(),
          status: 'unread'
        });
        await sendExpoPushNotification(story.userUid, 'World Sports', storyLikeMsg);
      }
    } catch (e) {
      console.error('Error toggling story like:', e);
    }
  };

  const handleAddStoryComment = async (storyId: string) => {
    if (!storyCommentInput || !storyCommentInput.trim()) return;
    const newComment: StoryComment = {
      id: Date.now().toString(),
      user: liveName,
      avatarUrl: liveAvatar || '',
      text: storyCommentInput.trim(),
      createdAt: new Date()
    };

    try {
      const storyRef = doc(db, 'stories', storyId);
      const story = stories.find(s => s.id === storyId);
      if (story) {
        if (isBlockedBidirectional(story.userUid, story.name)) {
          Alert.alert(tr('home_blockedTitle', 'Blocked'), tr('home_cannotReplyStoryBlocked', 'You cannot reply to this story because a block is active.'));
          return;
        }
        const currentComments = story.storyComments || [];
        const updatedStoryComments = [...currentComments, newComment];
        await updateDoc(storyRef, { storyComments: updatedStoryComments });

        if (story.userUid && story.userUid !== currentUserId) {
          const replyMsg = `${liveName} replied to your story: "${storyCommentInput.trim()}"`;
          await addDoc(collection(db, 'users', story.userUid, 'notifications'), {
            senderUid: currentUserId,
            type: 'comment',
            message: replyMsg,
            isRead: false,
            createdAt: serverTimestamp(),
            status: 'unread'
          });
          await sendExpoPushNotification(story.userUid, 'World Sports', replyMsg);
        }

        setStories(prevStories => prevStories.map(st => st.id === storyId ? { ...st, storyComments: updatedStoryComments } : st));
      }
      setStoryCommentInput('');
    } catch (e) {
      console.error('Error adding story comment:', e);
    }
  };

  const handleDeletePost = async (postId: string) => {
    Alert.alert(
      tr('home_deletePostTitle', 'Delete Post'),
      tr('home_deletePostConfirm', 'Are you sure you want to delete this post?'),
      [
        { text: tr('cancel', 'Cancel'), style: 'cancel' },
        {
          text: tr('delete', 'Delete'),
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteDoc(doc(db, 'posts', postId));
              if (selectedPostModal?.id === postId) {
                setSelectedPostModal(null);
              }
              if (commentsModalPost?.id === postId) {
                setCommentsModalPost(null);
              }
            } catch (e) {
              console.error('Error deleting post:', e);
            }
          }
        }
      ]
    );
  };

  const handleDeleteStory = (storyId: string) => {
    Alert.alert(
      tr('home_deleteStoryTitle', 'Delete Story'),
      tr('home_deleteStoryConfirm', 'Are you sure you want to delete your story?'),
      [
        { text: tr('cancel', 'Cancel'), style: 'cancel' },
        {
          text: tr('delete', 'Delete'),
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteDoc(doc(db, 'stories', storyId));
              setStoryInsightsModal(null);
              setInsightsStoryRef(null);
              setActiveGroupIndex(null);
            } catch (e) {
              console.error('Error deleting story from Firestore:', e);
            }
          }
        }
      ]
    );
  };

  const handlePickStoryMedia = async () => {
    stopAllVideos();

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      allowsEditing: true,
      aspect: [9, 16],
      quality: 0.7,
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      const asset = result.assets[0];
      setSelectedStoryUri(asset.uri);
      setStoryMediaType(asset.type === 'video' ? 'video' : 'image');
      setStoryCaption('');
      setStoryEditorTab('text');
      setStoryFontSize(22);
      setStoryTextColor('#ffffff');
      setStoryBgColor('rgba(9,9,11,0.72)');
      setStoryFontWeight('bold');
      setStoryFontStyle('normal');
      setStoryTextAlign('center');
      setStoryFrameMode('rounded');
      pan.setValue({ x: 0, y: 0 });
      setStoryModalVisible(true);
    }
  };

  const handlePublishStory = async () => {
    if (!selectedStoryUri || isUploadingMedia) return;

    try {
      setIsUploadingMedia(true);
      const uploadedStoryUrl = await uploadMediaToStorage(
        selectedStoryUri,
        'stories',
        storyMediaType
      );

      const docRef = await addDoc(collection(db, 'stories'), {
        userUid: currentUserId,
        name: liveName,
        imageUrl: uploadedStoryUrl,
        mediaType: storyMediaType,
        avatarUrl: liveAvatar || '',
        caption: storyCaption.trim() ? storyCaption : '',
        captionStyle: {
          fontSize: storyFontSize,
          color: storyTextColor,
          backgroundColor: storyBgColor,
          fontWeight: storyFontWeight,
          fontStyle: storyFontStyle,
          textAlign: storyTextAlign,
          frameMode: storyFrameMode,
          offsetX: (pan.x as any)._value || 0,
          offsetY: (pan.y as any)._value || 0,
        },
        createdAt: serverTimestamp(),
        likesList: [],
        viewersList: [],
        storyComments: [],
      });

      notifiedStoryIdsRef.current.add(docRef.id);

      setStoryModalVisible(false);
      setSelectedStoryUri(null);
      setStoryCaption('');

      setTimeout(() => {
        Alert.alert(tr('success', 'Success'), tr('home_storyPublishedBody', 'Story published and saved for 24 hours.'));
      }, 400);
    } catch (e: any) {
      console.error('Error publishing story:', e);
      Alert.alert(tr('home_uploadErrorTitle', 'Upload Error'), e?.message || tr('home_storyUploadErrorBody', 'Could not upload or publish story.'));
    } finally {
      setIsUploadingMedia(false);
    }
  };

  const handleNextStoryInGroup = () => {
    setStoryCommentInput('');
    setStoryInsightsModal(null);
    setInsightsStoryRef(null);
    progressValueRef.current = 0;
    progressAnim.setValue(0);
    if (activeGroupIndex !== null) {
      const currentGroup = groupedStories[activeGroupIndex];
      if (activeStoryInGroupIndex < currentGroup.stories.length - 1) {
        setActiveStoryInGroupIndex(activeStoryInGroupIndex + 1);
      } else if (activeGroupIndex < groupedStories.length - 1) {
        setActiveGroupIndex(activeGroupIndex + 1);
        setActiveStoryInGroupIndex(0);
      } else {
        setActiveGroupIndex(null);
        setActiveStoryInGroupIndex(0);
      }
    }
  };

  const handlePrevStoryInGroup = () => {
    setStoryCommentInput('');
    setStoryInsightsModal(null);
    setInsightsStoryRef(null);
    progressValueRef.current = 0;
    progressAnim.setValue(0);
    if (activeGroupIndex !== null) {
      if (activeStoryInGroupIndex > 0) {
        setActiveStoryInGroupIndex(activeStoryInGroupIndex - 1);
      } else if (activeGroupIndex > 0) {
        const prevGroupIdx = activeGroupIndex - 1;
        setActiveGroupIndex(prevGroupIdx);
        setActiveStoryInGroupIndex(groupedStories[prevGroupIdx].stories.length - 1);
      } else {
        setActiveStoryInGroupIndex(0);
      }
    }
  };

  const handleCreatePost = async () => {
    if ((!newPostText.trim() && !newPostImage) || isUploadingMedia) return;

    const availableSportsList = userSports.length > 0 ? userSports : ['Football'];
    const assignedSport = selectedPostSport || availableSportsList[0];

    if (!selectedPostSport && availableSportsList.length > 0) {
      setSelectedPostSport(availableSportsList[0]);
    }

    try {
      setIsUploadingMedia(true);
      const savedEmail = (await AsyncStorage.getItem('@saved_user_email')) || '';
      const uploadedImageUrl = newPostImage
        ? await uploadMediaToStorage(newPostImage, 'posts', newPostMediaType)
        : '';

      const docRef = await addDoc(collection(db, 'posts'), {
        userId: currentUserId,
        userEmail: savedEmail,
        userName: liveName,
        authorName: liveName,
        avatarUrl: liveAvatar || '',
        caption: newPostText,
        imageUrl: uploadedImageUrl,
        mediaType: newPostMediaType,
        sport: assignedSport,
        likesList: [],
        comments: [],
        createdAt: serverTimestamp()
      });

      notifiedPostIdsRef.current.add(docRef.id);

      setNewPostText('');
      setNewPostImage(null);
      setNewPostMediaType('image');
      setSelectedPostSport('');
      setCreatePostVisible(false);

      setTimeout(() => {
        Alert.alert(tr('success', 'Success'), tr('home_postPublishedBody', 'Post published successfully!'));
      }, 400);
    } catch (e: any) {
      console.error('Error creating post:', e);
      Alert.alert(tr('home_uploadErrorTitle', 'Upload Error'), e?.message || tr('home_postUploadErrorBody', 'Could not upload media or publish post.'));
    } finally {
      setIsUploadingMedia(false);
    }
  };

  const pickPostMedia = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      allowsEditing: true,
      quality: 0.7,
    });
    if (!result.canceled && result.assets && result.assets.length > 0) {
      const asset = result.assets[0];
      setNewPostImage(asset.uri);
      setNewPostMediaType(asset.type === 'video' ? 'video' : 'image');
    }
  };

  const handleRemovePostMedia = () => {
    setNewPostImage(null);
    setNewPostMediaType('image');
  };

  const handleAddComment = async (postId: string, isModal: boolean = false) => {
    const text = isModal ? modalCommentInput : commentInputs[postId];
    if (!text || !text.trim()) return;

    const post = posts.find(p => p.id === postId) || (commentsModalPost?.id === postId ? commentsModalPost : null);
    if (!post) return;

    if (isBlockedBidirectional(post.userId, post.authorName)) {
      Alert.alert(tr('home_blockedTitle', 'Blocked'), tr('home_cannotCommentBlocked', 'You cannot comment on posts from this user because a block is active.'));
      return;
    }

    const newComment: Comment = {
      id: Date.now().toString(),
      userId: currentUserId,
      user: liveName,
      avatarUrl: liveAvatar || '',
      text: text.trim(),
      createdAt: new Date()
    };

    try {
      const postRef = doc(db, 'posts', postId);
      const updatedComments = [...post.comments, newComment];
      await updateDoc(postRef, { comments: updatedComments });

      if (post.userId && post.userId !== currentUserId) {
        const commentMsg = `${liveName} commented on your post: "${text.trim()}"`;
        await addDoc(collection(db, 'users', post.userId, 'notifications'), {
          senderUid: currentUserId,
          type: 'comment',
          message: commentMsg,
          isRead: false,
          createdAt: serverTimestamp(),
          status: 'unread'
        });
        await sendExpoPushNotification(post.userId, 'World Sports', commentMsg);
      }

      if (isModal) {
        setModalCommentInput('');
        setCommentsModalPost(prev => prev ? { ...prev, comments: updatedComments } : null);
      } else {
        setCommentInputs({ ...commentInputs, [postId]: '' });
      }

      setPosts(prevPosts => prevPosts.map(p => p.id === postId ? { ...p, comments: updatedComments } : p));
    } catch (e) {
      console.error('Error adding comment:', e);
    }
  };

  const [commentInputs, setCommentInputs] = useState<{ [postId: string]: string }>({});

  const filteredPosts = posts.filter(post => {
    const matchesSport = userSports.length === 0 || (post.sport && userSports.includes(post.sport)) || !post.sport;
    if (!matchesSport) return false;

    const isMine = (!!currentUserId && post.userId === currentUserId) || (!!liveName && post.authorName === liveName);
    if (isMine) return true;

    if (isBlockedBidirectional(post.userId, post.authorName)) return false;

    const postAuthor = allUsersList.find(u => u.uid === post.userId || u.name === post.authorName);
    if (!postAuthor || !postAuthor.isPrivate) return true;

    const isFollowingAuthor = postAuthor.followers?.includes(currentUserId);
    return isFollowingAuthor;
  }).sort((a, b) => {
    const authorA = allUsersList.find(u => u.uid === a.userId || u.name === a.authorName);
    const authorB = allUsersList.find(u => u.uid === b.userId || u.name === b.authorName);

    const isVipA = authorA?.isVip ? 1 : 0;
    const isVipB = authorB?.isVip ? 1 : 0;
    if (isVipA !== isVipB) {
      return isVipB - isVipA;
    }

    const now = Date.now();
    const promotedUntilA = authorA?.promotedUntil?.toMillis ? authorA.promotedUntil.toMillis() : (authorA?.promotedUntil?.seconds ? authorA.promotedUntil.seconds * 1000 : 0);
    const promotedUntilB = authorB?.promotedUntil?.toMillis ? authorB.promotedUntil.toMillis() : (authorB?.promotedUntil?.seconds ? authorB.promotedUntil.seconds * 1000 : 0);

    const isPromotedA = (authorA?.isPromoted && promotedUntilA > now) ? 1 : 0;
    const isPromotedB = (authorB?.isPromoted && promotedUntilB > now) ? 1 : 0;
    if (isPromotedA !== isPromotedB) {
      return isPromotedB - isPromotedA;
    }

    const timeA = a.createdAt?.toDate ? a.createdAt.toDate().getTime() : 0;
    const timeB = b.createdAt?.toDate ? b.createdAt.toDate().getTime() : 0;
    return timeB - timeA;
  });

  const targetFollowersList = allUsersList.filter(u => targetProfileUser?.followers?.includes(u.uid));
  const targetFollowingList = allUsersList.filter(u => targetProfileUser?.following?.includes(u.uid));
  const targetSportsList = targetProfileUser?.sports || (targetProfileUser?.sport ? [targetProfileUser.sport] : ['Football']);

  const isViewingMyOwnProfile = !!currentUserId && targetProfileUser?.uid === currentUserId;
  const isTargetBlockedByMe = targetProfileUser?.uid ? blockedUsersList.includes(targetProfileUser.uid) : false;
  const isTargetBlockingMe = Array.isArray(targetProfileUser?.blockedUsers) && currentUserId
    ? targetProfileUser.blockedUsers.includes(currentUserId)
    : false;
  const isAnyBlockBetweenUs = !isViewingMyOwnProfile && (isTargetBlockedByMe || isTargetBlockingMe);

  const isApprovedFollower = targetProfileUser?.followers?.includes(currentUserId || '');
  const hasRequestedFollow = targetProfileUser?.pendingRequests?.includes(currentUserId || '');
  const isPrivateAccount = targetProfileUser?.isPrivate === true;

  const canViewFullProfile = !isAnyBlockBetweenUs && (isViewingMyOwnProfile || !isPrivateAccount || isApprovedFollower);

  const isAnyModalOpen = activeGroupIndex !== null || storyInsightsModal !== null || !!selectedUserModalId || !!selectedPostModal || !!commentsModalPost || notificationsModalVisible || createPostVisible;

  const screenFocusedRef = useRef(isScreenFocused);
  const modalOpenRef = useRef(isAnyModalOpen);
  useEffect(() => { screenFocusedRef.current = isScreenFocused; }, [isScreenFocused]);
  useEffect(() => { modalOpenRef.current = isAnyModalOpen; }, [isAnyModalOpen]);

  const viewabilityConfig = { itemVisiblePercentThreshold: 60 };
  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: Array<any> }) => {
    if (!screenFocusedRef.current || modalOpenRef.current) {
      setActiveVideoId(null);
      activeVideoPlayers.forEach(p => {
        try { p.pause(); p.muted = true; } catch (e) {}
      });
      return;
    }

    const visibleVideo = viewableItems.find(
      item => item.item.mediaType === 'video' && item.isViewable
    );
    setActiveVideoId(visibleVideo ? visibleVideo.item.id : null);
  }).current;

  const currentUserIsVip = !!allUsersList.find(u => u.uid === currentUserId)?.isVip;
  const postSportOptions = userSports.length > 0 ? userSports : ['Football', 'Basketball', 'Tennis'];
  const activePostSport = selectedPostSport || postSportOptions[0];

  const activeInsightsStory = useMemo(() => {
    if (!insightsStoryRef) return null;
    return stories.find(st => st.id === insightsStoryRef.storyId) || null;
  }, [insightsStoryRef, stories]);

  return (
    <View style={[styles.container, themedStyles.container]}>
      <FlatList
        data={filteredPosts}
        extraData={`${language}_${isRTL}`}
        keyExtractor={(item) => item.id}
        style={[styles.container, themedStyles.container]}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        viewabilityConfig={viewabilityConfig}
        onViewableItemsChanged={onViewableItemsChanged}
        ListHeaderComponent={
          <>
            <View style={[styles.headerRow, rtlRow]}>
              <View style={{ alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
                <Text style={[styles.homeCategory, rtlTextAlign, { textTransform: 'uppercase' }]}>
                  {tr('home_categoryLabel', 'HOME').toUpperCase()}
                </Text>
                <Text style={[styles.appTitle, themedStyles.appTitle, rtlTextAlign]}>World <Text style={{ color: palette.accent }}>Sports</Text></Text>
              </View>

              <View style={[styles.headerActionsRow, rtlRow]}>
                <TouchableOpacity
                  style={[styles.notificationBellBtn, themedStyles.notificationBellBtn]}
                  onPress={() => {
                    stopAllVideos();
                    setNotificationsModalVisible(true);
                    markNotificationsAsRead(notificationsList);
                  }}
                  activeOpacity={0.8}
                >
                  <Ionicons name="notifications-outline" size={20} color={palette.accent} />
                  {unreadNotificationsCount > 0 && (
                    <View
                      style={[
                        styles.notificationBadge,
                        { backgroundColor: palette.danger, borderColor: palette.bgPrimary }
                      ]}
                    >
                      <Text style={styles.notificationBadgeText}>
                        {unreadNotificationsCount > 99 ? '99+' : String(unreadNotificationsCount)}
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>

                <TouchableOpacity style={[styles.createBtn, rtlRow]} onPress={() => { stopAllVideos(); setCreatePostVisible(true); }} activeOpacity={0.85}>
                  <Ionicons name="add" size={16} color={palette.accentTextOnButton} style={isRTL ? { marginLeft: 4 } : { marginRight: 4 }} />
                  <Text style={[styles.createBtnText, { color: palette.accentTextOnButton }]}>{tr('home_postBtn', 'Post')}</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Instagram-grade Stories Row */}
            <View style={[styles.storiesSectionWrapper, themedStyles.storiesSectionWrapper]}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={[styles.storiesScrollContent, rtlRow]}
              >
                <TouchableOpacity style={styles.storyItem} onPress={handlePickStoryMedia} activeOpacity={0.85}>
                  <View style={[styles.storyOuterRing, styles.addStoryOuterRing, { borderColor: palette.accent }]}>
                    <View style={[styles.storyInnerCircle, themedStyles.avatarPlaceholder]}>
                      <SafeImage
                        uri={liveAvatar}
                        style={styles.storyImg}
                        placeholderText={liveName || 'P'}
                        placeholderStyle={themedStyles.avatarPlaceholder}
                      />
                    </View>
                    <View style={[styles.plusBadge, { borderColor: palette.bgPrimary, backgroundColor: palette.accent }]}>
                      <Ionicons name="add" size={13} color={palette.accentTextOnButton} />
                    </View>
                  </View>

                  <View style={[styles.storyLabelRow, rtlRow]}>
                    <Text style={[styles.storyName, themedStyles.storyName]} numberOfLines={1}>{tr('home_addStory', 'Add Story')}</Text>
                    {currentUserIsVip && (
                      <Ionicons name="checkmark-circle" size={12} color={palette.accent} />
                    )}
                  </View>
                </TouchableOpacity>

                {groupedStories.map((group, groupIndex) => {
                  const groupUserObj = allUsersList.find(u => u.uid === group.userUid || u.name === group.name);
                  const hasUnwatchedStories = group.hasUnwatched;
                  const ringColor = group.isMine
                    ? palette.accent
                    : hasUnwatchedStories
                      ? palette.accent
                      : palette.textMuted;

                  return (
                    <View key={group.userUid} style={styles.storyItem}>
                      <TouchableOpacity
                        style={[
                          styles.storyOuterRing,
                          { borderColor: ringColor },
                          group.isMine && styles.myStoryOuterRing,
                          !hasUnwatchedStories && !group.isMine && { borderWidth: 2, opacity: 0.85 }
                        ]}
                        onPress={() => {
                          stopAllVideos();
                          setStoryInsightsModal(null);
                          setInsightsStoryRef(null);
                          setActiveGroupIndex(groupIndex);
                          setActiveStoryInGroupIndex(0);
                        }}
                        activeOpacity={0.85}
                      >
                        <View style={[styles.storyInnerCircle, themedStyles.avatarPlaceholder]}>
                          <SafeImage
                            uri={group.avatarUrl}
                            style={styles.storyImg}
                            placeholderText={group.name || 'S'}
                            placeholderStyle={themedStyles.avatarPlaceholder}
                          />
                        </View>
                        {group.stories.length > 1 && (
                          <View style={[styles.storyCountPill, { backgroundColor: palette.bgSurface, borderColor: palette.border }]}>
                            <Text style={[styles.storyCountPillText, { color: palette.textPrimary }]}>{group.stories.length}</Text>
                          </View>
                        )}
                      </TouchableOpacity>

                      <TouchableOpacity
                        onPress={() => {
                          if (!group.isMine) {
                            openUserProfileById(group.userUid, group.name);
                          }
                        }}
                        hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                        activeOpacity={group.isMine ? 1 : 0.7}
                        style={[styles.storyLabelRow, rtlRow]}
                      >
                        <Text
                          style={[
                            styles.storyName,
                            themedStyles.storyName,
                            hasUnwatchedStories && { color: palette.textPrimary, fontWeight: '700' }
                          ]}
                          numberOfLines={1}
                        >
                          {group.isMine ? tr('home_yourStory', 'Your Story') : group.name}
                        </Text>
                        {groupUserObj?.isVip && (
                          <Ionicons name="checkmark-circle" size={12} color={palette.accent} />
                        )}
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </ScrollView>
            </View>
          </>
        }
        ListEmptyComponent={
          <View style={[styles.emptyFeedBox, themedStyles.emptyFeedBox]}>
            <Ionicons name="football-outline" size={48} color={palette.textMuted} />
            <Text style={[styles.emptyFeedText, themedStyles.emptyFeedText, rtlTextAlign]}>
              {tr('home_emptyFeedText', 'No posts found for your selected sports. Be the first to share!')}
            </Text>
          </View>
        }
        renderItem={({ item: post }) => {
          const postTimeAgo = getTimeAgo(post.createdAt);
          const authorUserObj = allUsersList.find(u => u.uid === post.userId || u.name === post.authorName);
          const isVideo = post.mediaType === 'video';
          const isOwnPost = Boolean(
            (currentUserId && post.userId === currentUserId) ||
              (liveName && post.authorName === liveName)
          );

          const promotedUntilTime = authorUserObj?.promotedUntil?.toMillis ? authorUserObj.promotedUntil.toMillis() : (authorUserObj?.promotedUntil?.seconds ? authorUserObj.promotedUntil.seconds * 1000 : 0);
          const isPostPromoted = authorUserObj?.isPromoted && promotedUntilTime > Date.now();

          const isVideoActive = isScreenFocused && !isAnyModalOpen && activeVideoId === post.id;

          return (
            <View key={post.id} style={[styles.postCard, themedStyles.postCard, isPostPromoted && { borderColor: '#3B82F6', borderWidth: 1.5 }]}>

              {/* Post Header (No country/city/age in posts) */}
              <View style={[styles.postHeader, rtlRow]}>
                <TouchableOpacity
                  style={[styles.postAvatarBox, themedStyles.avatarPlaceholder, { borderColor: palette.accent }]}
                  onPress={() => openUserProfileById(post.userId, post.authorName)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  activeOpacity={0.75}
                >
                  <SafeImage
                    uri={post.avatarUrl}
                    style={styles.avatarImg}
                    placeholderText={post.authorName || 'P'}
                    placeholderStyle={themedStyles.avatarPlaceholder}
                  />
                </TouchableOpacity>

                <View style={[styles.postUserInfo, { alignItems: isRTL ? 'flex-end' : 'flex-start' }]}>
                  <TouchableOpacity
                    onPress={() => openUserProfileById(post.userId, post.authorName)}
                    hitSlop={{ top: 6, bottom: 4, left: 4, right: 8 }}
                    activeOpacity={0.75}
                  >
                    <View style={[styles.authorNameRow, rtlRow]}>
                      <Text style={[styles.postUserName, themedStyles.postUserName, rtlTextAlign]} numberOfLines={1}>
                        {post.authorName}
                      </Text>
                      {authorUserObj?.isVip && (
                        <Ionicons name="checkmark-circle" size={14} color={palette.accent} />
                      )}
                      {isPostPromoted && (
                        <View style={[styles.promotedTag, rtlRow]}>
                          <Ionicons name="rocket" size={10} color="#93C5FD" />
                          <Text style={styles.promotedTagText}>{tr('home_boostTag', 'BOOST')}</Text>
                        </View>
                      )}
                    </View>
                  </TouchableOpacity>

                  <View style={[styles.postMetaSubRow, rtlRow]}>
                    <Text style={[styles.postTime, themedStyles.postTime, rtlTextAlign]} numberOfLines={1}>
                      {postTimeAgo}
                    </Text>
                  </View>
                </View>

                <View style={[styles.postHeaderRight, rtlRow]}>
                  {post.sport && (
                    <View style={[styles.sportBadge, themedStyles.sportBadge, rtlRow]}>
                      <Ionicons name={getSportIconName(post.sport)} size={12} color={palette.accent} />
                      <Text style={styles.sportBadgeText} numberOfLines={1}>{translateSportName(post.sport)}</Text>
                    </View>
                  )}

                  <View style={[styles.postIconActions, rtlRow]}>
                    {!isOwnPost && (
                      <TouchableOpacity
                        onPress={() => handleReportPost(post.id)}
                        style={[styles.postIconBtn, themedStyles.postIconBtn]}
                        activeOpacity={0.7}
                      >
                        <Ionicons name="flag-outline" size={14} color={palette.textMuted} />
                      </TouchableOpacity>
                    )}

                    {isOwnPost && (
                      <TouchableOpacity
                        onPress={() => handleDeletePost(post.id)}
                        style={[styles.postIconBtn, themedStyles.postIconBtn]}
                        activeOpacity={0.7}
                      >
                        <Ionicons name="trash-outline" size={14} color={palette.danger} />
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              </View>

              <Text style={[styles.postText, themedStyles.postText, rtlTextAlign]}>{post.text}</Text>

              {post.imageUrl ? (
                <TouchableWithoutFeedback onPress={() => {
                  if (isVideo) setActiveVideoId(post.id);
                  handleDoubleTap(post.id);
                }}>
                  <View style={[styles.postImageBox, themedStyles.postImageBox]}>
                    {isVideo ? (
                      <PostVideoPlayer
                        key={post.id}
                        uri={post.imageUrl}
                        isActive={isVideoActive}
                        unavailableLabel={tr('home_videoUnavailable', 'Video unavailable')}
                      />
                    ) : (
                      <SafeImage
                        uri={post.imageUrl}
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

              <View style={[styles.postActionsRow, themedStyles.postActionsRow, rtlRow]}>
                <TouchableOpacity style={[styles.actionBtn, rtlRow]} onPress={() => toggleLike(post.id)} activeOpacity={0.7}>
                  <Ionicons
                    name={post.isLiked ? "heart" : "heart-outline"}
                    size={20}
                    color={post.isLiked ? palette.danger : palette.textMuted}
                  />
                  <Text style={[styles.actionText, themedStyles.actionText, post.isLiked && { color: palette.danger, fontWeight: 'bold' }]}>
                    {post.likes} {tr('home_likesLabel', 'Likes')}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity style={[styles.actionBtn, rtlRow]} onPress={() => {
                  stopAllVideos();
                  setCommentsModalPost(post);
                }} activeOpacity={0.7}>
                  <Ionicons name="chatbubble-outline" size={18} color={palette.textMuted} />
                  <Text style={[styles.actionText, themedStyles.actionText]}>{post.comments.length} {tr('home_commentsLabel', 'Comments')}</Text>
                </TouchableOpacity>
              </View>

            </View>
          );
        }}
      />

      {/* Notifications Modal */}
      <Modal visible={notificationsModalVisible} animationType="slide" transparent={true} onRequestClose={() => setNotificationsModalVisible(false)}>
        <View style={[styles.modalOverlayCenter, themedStyles.modalOverlayCenter]}>
          <View style={[styles.modalContentCenter, themedStyles.modalContentCenter]}>
            <View style={[styles.modalHeader, rtlRow]}>
              <Text style={[styles.modalTitle, themedStyles.modalTitle, rtlTextAlign]}>{tr('home_notificationsTitle', 'Notifications')}</Text>
              <TouchableOpacity onPress={() => setNotificationsModalVisible(false)} activeOpacity={0.8}>
                <Ionicons name="close" size={24} color={palette.textPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
              {notificationsList.length === 0 ? (
                <View style={{ alignItems: 'center', paddingVertical: 40 }}>
                  <Ionicons name="notifications-off-outline" size={36} color={palette.textMuted} />
                  <Text style={{ color: palette.textMuted, fontSize: 13, marginTop: 10 }}>
                    {tr('home_noNotificationsYet', 'No notifications yet.')}
                  </Text>
                </View>
              ) : (
                notificationsList.map((notif) => {
                  const senderUser = allUsersList.find(u => u.uid === notif.senderUid);
                  const isPending = notif.type === 'follow_request' && notif.status === 'pending';

                  return (
                    <TouchableOpacity
                      key={notif.id}
                      style={[styles.listItem, themedStyles.listItem, rtlRow]}
                      onPress={() => {
                        markSingleNotificationAsRead(notif.id);
                        openUserProfileById(notif.senderUid, senderUser?.name);
                      }}
                      activeOpacity={0.85}
                    >
                      <View style={[styles.listAvatar, themedStyles.avatarPlaceholder, isRTL ? { marginRight: 0, marginLeft: 12 } : null]}>
                        <SafeImage
                          uri={senderUser?.avatar}
                          style={{ width: 36, height: 36, borderRadius: 18 }}
                          placeholderText={senderUser?.name || 'U'}
                          placeholderStyle={themedStyles.avatarPlaceholder}
                          textStyle={{ fontSize: 13 }}
                        />
                      </View>

                      <View style={{ flex: 1, marginRight: isRTL ? 0 : 8, marginLeft: isRTL ? 8 : 0 }}>
                        <Text style={[styles.listName, themedStyles.listName, rtlTextAlign]}>{notif.message}</Text>
                        <Text style={[styles.listCity, themedStyles.listCity, rtlTextAlign]}>{getTimeAgo(notif.createdAt)}</Text>
                      </View>

                      {isPending ? (
                        <View style={[{ flexDirection: 'row', gap: 6 }, rtlRow]}>
                          <TouchableOpacity
                            style={{ backgroundColor: palette.accent, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 }}
                            onPress={() => handleAcceptRequest(notif.id, notif.senderUid)}
                            activeOpacity={0.8}
                          >
                            <Text style={{ color: palette.accentTextOnButton, fontWeight: 'bold', fontSize: 11 }}>{tr('home_acceptBtn', 'Accept')}</Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            style={[styles.secondaryActionChip, themedStyles.secondaryActionChip]}
                            onPress={() => handleRejectRequest(notif.id, notif.senderUid)}
                            activeOpacity={0.8}
                          >
                            <Text style={{ color: palette.danger, fontWeight: 'bold', fontSize: 11 }}>{tr('home_rejectBtn', 'Reject')}</Text>
                          </TouchableOpacity>
                        </View>
                      ) : notif.status === 'accepted' || notif.status === 'rejected' ? (
                        <View style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: notif.status === 'accepted' ? '#064E3B' : palette.bgElevated }}>
                          <Text style={{ color: notif.status === 'accepted' ? '#34D399' : palette.textMuted, fontSize: 10, fontWeight: 'bold' }}>
                            {notif.status === 'accepted' ? tr('home_acceptedBadge', 'Accepted') : tr('home_declinedBadge', 'Declined')}
                          </Text>
                        </View>
                      ) : null}
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Comments Modal */}
      <Modal visible={!!commentsModalPost} animationType="slide" transparent={true} onRequestClose={() => setCommentsModalPost(null)}>
        <View style={[styles.modalOverlayCenter, themedStyles.modalOverlayCenter]}>
          <View style={[styles.commentsModalContent, themedStyles.modalContentCenter]}>
            <View style={[styles.modalHeader, rtlRow]}>
              <Text style={[styles.modalTitle, themedStyles.modalTitle, rtlTextAlign]}>{tr('home_commentsTitle', 'Comments')}</Text>
              <TouchableOpacity onPress={() => setCommentsModalPost(null)} activeOpacity={0.8} style={[styles.closeHomeModalBtn, themedStyles.closeHomeModalBtn]}>
                <Ionicons name="close" size={22} color={palette.textPrimary} />
              </TouchableOpacity>
            </View>

            {commentsModalPost && (
              <View style={{ flex: 1, width: '100%' }}>
                <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 15 }}>
                  {commentsModalPost.comments.length === 0 ? (
                    <Text style={{ color: palette.textMuted, textAlign: 'center', marginVertical: 30, fontSize: 13 }}>
                      {tr('home_noCommentsYet', 'No comments yet. Be the first to comment!')}
                    </Text>
                  ) : (
                    commentsModalPost.comments
                      .filter(c => !isBlockedBidirectional(c.userId, c.user))
                      .map(c => {
                        const commentTimeAgo = getTimeAgo(c.createdAt);
                        const commentUserObj = allUsersList.find(u => u.uid === c.userId || u.name === c.user);
                        return (
                          <View key={c.id} style={[styles.commentRow, rtlRow]}>
                            <TouchableOpacity
                              onPress={() => openUserProfileById(c.userId, c.user)}
                              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                              activeOpacity={0.75}
                            >
                              <SafeImage
                                uri={c.avatarUrl}
                                style={styles.commentAvatar}
                                placeholderText={c.user || 'U'}
                                placeholderStyle={[styles.commentAvatarPlaceholder, themedStyles.avatarPlaceholder]}
                                textStyle={{ fontSize: 10 }}
                              />
                            </TouchableOpacity>
                            <View style={[styles.commentBubble, themedStyles.commentBubble, isRTL ? { marginLeft: 0, marginRight: 10 } : null]}>
                              <View style={[{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 }, rtlRow]}>
                                <TouchableOpacity
                                  onPress={() => openUserProfileById(c.userId, c.user)}
                                  hitSlop={{ top: 8, bottom: 8, left: 4, right: 8 }}
                                  activeOpacity={0.75}
                                >
                                  <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 4 }, rtlRow]}>
                                    <Text style={styles.commentUser}>{c.user}</Text>
                                    {commentUserObj?.isVip && <Ionicons name="checkmark-circle" size={12} color={palette.accent} />}
                                  </View>
                                </TouchableOpacity>
                                <Text style={[styles.commentTimeText, themedStyles.postTime]}>{commentTimeAgo}</Text>
                              </View>
                              <Text style={[styles.commentText, themedStyles.commentText, rtlTextAlign]}>{c.text}</Text>
                            </View>
                          </View>
                        );
                      })
                  )}
                </ScrollView>

                <View style={[styles.commentInputRow, themedStyles.commentInputRow, rtlRow]}>
                  <TextInput
                    style={[styles.commentInput, themedStyles.commentInput, rtlTextAlign]}
                    placeholder={tr('home_writeCommentPlaceholder', 'Write a comment...')}
                    placeholderTextColor={palette.textMuted}
                    value={modalCommentInput}
                    onChangeText={setModalCommentInput}
                  />
                  <TouchableOpacity style={styles.commentSendBtn} onPress={() => handleAddComment(commentsModalPost.id, true)} activeOpacity={0.85}>
                    <Ionicons name="send" size={14} color={palette.accentTextOnButton} />
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* Instagram-Grade Story Editor Modal */}
      <Modal
        visible={storyModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => {
          if (!isUploadingMedia) {
            setStoryModalVisible(false);
          }
        }}
      >
        <View style={[styles.storyEditorOverlay, { backgroundColor: palette.storyOverlay }]}>
          <View style={[styles.storyEditorTopBar, rtlRow]}>
            <TouchableOpacity
              style={[styles.storyEditorCircleBtn, themedStyles.storyFloatingBtn]}
              onPress={() => {
                if (!isUploadingMedia) {
                  setStoryModalVisible(false);
                }
              }}
              disabled={isUploadingMedia}
              activeOpacity={0.8}
            >
              <Ionicons name="close" size={22} color={palette.textPrimary} />
            </TouchableOpacity>

            <Text style={[styles.storyEditorTitle, { color: palette.textPrimary }]}>{tr('home_storyStudioTitle', 'Story Studio')}</Text>

            <TouchableOpacity
              style={[styles.storyEditorSharePill, { backgroundColor: palette.accent }, rtlRow, isUploadingMedia && { opacity: 0.7 }]}
              onPress={handlePublishStory}
              disabled={isUploadingMedia}
              activeOpacity={0.85}
            >
              {isUploadingMedia ? (
                <ActivityIndicator size="small" color={palette.accentTextOnButton} />
              ) : (
                <>
                  <Text style={[styles.storyEditorShareText, { color: palette.accentTextOnButton }]}>{tr('home_shareToStoryBtn', 'Share to Story')}</Text>
                  <Ionicons name={isRTL ? 'arrow-back' : 'arrow-forward'} size={15} color={palette.accentTextOnButton} />
                </>
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.storyEditorPreviewContainer}>
            {selectedStoryUri && (
              <View
                style={[
                  styles.storyCanvasBox,
                  themedStyles.storyCanvasBox,
                  storyFrameMode === 'rounded' && styles.storyCanvasRounded,
                  storyFrameMode === 'framed' && [styles.storyCanvasFramed, { borderColor: palette.accent }],
                ]}
              >
                {storyMediaType === 'video' ? (
                  <StoryVideoPlayer
                    key="editor_video"
                    uri={selectedStoryUri}
                    isActive={false}
                    unavailableLabel={tr('home_storyVideoUnavailable', 'Story video unavailable')}
                  />
                ) : (
                  <SafeImage
                    uri={selectedStoryUri}
                    style={[
                      styles.storyCanvasImage,
                      storyFrameMode === 'framed' && { borderRadius: 14 },
                    ]}
                    placeholderText="IMG"
                    placeholderStyle={themedStyles.storyCanvasBox}
                    resizeMode={storyFrameMode === 'framed' ? 'contain' : 'cover'}
                  />
                )}

                {storyCaption ? (
                  <Animated.View
                    style={[
                      styles.captionOverlayBox,
                      {
                        backgroundColor: storyBgColor,
                        borderColor: storyBgColor === 'transparent' ? 'transparent' : 'rgba(255,255,255,0.14)',
                        borderWidth: storyBgColor === 'transparent' ? 0 : 1,
                        transform: [{ translateX: pan.x }, { translateY: pan.y }],
                      },
                    ]}
                    {...panResponder.panHandlers}
                  >
                    <Text
                      style={[
                        styles.captionOverlayText,
                        {
                          fontSize: storyFontSize,
                          color: storyTextColor,
                          fontWeight: storyFontWeight,
                          fontStyle: storyFontStyle,
                          textAlign: storyTextAlign,
                        },
                      ]}
                    >
                      {storyCaption}
                    </Text>
                  </Animated.View>
                ) : null}
              </View>
            )}
          </View>

          <View style={[styles.storyEditorBottomDock, themedStyles.modalContentCenter]}>
            <TextInput
              style={[styles.storyTextInput, themedStyles.commentInput, rtlTextAlign]}
              placeholder={tr('home_storyCaptionPlaceholder', 'Add caption or tag the moment...')}
              placeholderTextColor={palette.textMuted}
              value={storyCaption}
              onChangeText={setStoryCaption}
            />

            <View style={[styles.storyEditorTabsRow, rtlRow]}>
              <TouchableOpacity
                style={[styles.storyEditorTabBtn, themedStyles.miniBtn, rtlRow, storyEditorTab === 'text' && styles.activeMiniBtn]}
                onPress={() => setStoryEditorTab('text')}
                activeOpacity={0.8}
              >
                <Ionicons name="text" size={14} color={storyEditorTab === 'text' ? palette.accentTextOnButton : palette.textPrimary} />
                <Text style={[styles.storyEditorTabLabel, { color: storyEditorTab === 'text' ? palette.accentTextOnButton : palette.textPrimary }]}>{tr('home_storyTabText', 'Text')}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.storyEditorTabBtn, themedStyles.miniBtn, rtlRow, storyEditorTab === 'style' && styles.activeMiniBtn]}
                onPress={() => setStoryEditorTab('style')}
                activeOpacity={0.8}
              >
                <Ionicons name="color-palette-outline" size={14} color={storyEditorTab === 'style' ? palette.accentTextOnButton : palette.textPrimary} />
                <Text style={[styles.storyEditorTabLabel, { color: storyEditorTab === 'style' ? palette.accentTextOnButton : palette.textPrimary }]}>{tr('home_storyTabStyle', 'Style')}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.storyEditorTabBtn, themedStyles.miniBtn, rtlRow, storyEditorTab === 'frame' && styles.activeMiniBtn]}
                onPress={() => setStoryEditorTab('frame')}
                activeOpacity={0.8}
              >
                <Ionicons name="crop-outline" size={14} color={storyEditorTab === 'frame' ? palette.accentTextOnButton : palette.textPrimary} />
                <Text style={[styles.storyEditorTabLabel, { color: storyEditorTab === 'frame' ? palette.accentTextOnButton : palette.textPrimary }]}>{tr('home_storyTabFrame', 'Frame')}</Text>
              </TouchableOpacity>
            </View>

            {storyEditorTab === 'text' && (
              <View style={[styles.storyControlsRow, rtlRow]}>
                <View style={[styles.controlGroup, themedStyles.controlGroup, rtlRow]}>
                  <TouchableOpacity style={[styles.miniBtn, themedStyles.miniBtn]} onPress={() => setStoryFontSize(prev => Math.max(14, prev - 2))} activeOpacity={0.7}>
                    <Text style={[styles.miniBtnText, themedStyles.miniBtnText]}>A-</Text>
                  </TouchableOpacity>
                  <Text style={{ color: palette.textPrimary, fontSize: 12, marginHorizontal: 6, fontWeight: '700' }}>{storyFontSize}</Text>
                  <TouchableOpacity style={[styles.miniBtn, themedStyles.miniBtn]} onPress={() => setStoryFontSize(prev => Math.min(38, prev + 2))} activeOpacity={0.7}>
                    <Text style={[styles.miniBtnText, themedStyles.miniBtnText]}>A+</Text>
                  </TouchableOpacity>
                </View>

                <View style={[styles.controlGroup, themedStyles.controlGroup, rtlRow]}>
                  <TouchableOpacity
                    style={[styles.miniBtn, themedStyles.miniBtn, storyFontWeight === 'bold' && styles.activeMiniBtn]}
                    onPress={() => setStoryFontWeight(prev => prev === 'bold' ? 'normal' : 'bold')}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.miniBtnText, themedStyles.miniBtnText, storyFontWeight === 'bold' && { color: palette.accentTextOnButton }, { fontWeight: 'bold' }]}>B</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.miniBtn, themedStyles.miniBtn, storyFontStyle === 'italic' && styles.activeMiniBtn]}
                    onPress={() => setStoryFontStyle(prev => prev === 'italic' ? 'normal' : 'italic')}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.miniBtnText, themedStyles.miniBtnText, storyFontStyle === 'italic' && { color: palette.accentTextOnButton }, { fontStyle: 'italic' }]}>I</Text>
                  </TouchableOpacity>
                </View>

                <View style={[styles.controlGroup, themedStyles.controlGroup, rtlRow]}>
                  {(['left', 'center', 'right'] as const).map(align => (
                    <TouchableOpacity
                      key={align}
                      style={[styles.miniBtn, themedStyles.miniBtn, storyTextAlign === align && styles.activeMiniBtn]}
                      onPress={() => setStoryTextAlign(align)}
                      activeOpacity={0.7}
                    >
                      <Ionicons
                        name={align === 'left' ? 'reorder-three-outline' : align === 'right' ? 'reorder-three-outline' : 'menu-outline'}
                        size={14}
                        color={storyTextAlign === align ? palette.accentTextOnButton : palette.textPrimary}
                      />
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

            {storyEditorTab === 'style' && (
              <>
                <View style={[styles.colorPaletteRow, rtlRow]}>
                  {['#ffffff', '#09090B', '#EAB308', '#EF4444', '#22C55E', '#3B82F6', '#EC4899'].map(color => (
                    <TouchableOpacity
                      key={color}
                      style={[styles.colorCircle, { backgroundColor: color, borderColor: palette.border }, storyTextColor === color && { borderWidth: 3, borderColor: palette.accent }]}
                      onPress={() => setStoryTextColor(color)}
                      activeOpacity={0.8}
                    />
                  ))}
                </View>

                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bgOptionsRow} contentContainerStyle={rtlRow}>
                  <TouchableOpacity
                    style={[styles.bgOptionChip, themedStyles.bgOptionChip, storyBgColor === 'rgba(9,9,11,0.72)' && themedStyles.activeBgChip]}
                    onPress={() => setStoryBgColor('rgba(9,9,11,0.72)')}
                  >
                    <Text style={[styles.bgOptionText, themedStyles.bgOptionText]}>{tr('home_darkPill', 'Dark Pill')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.bgOptionChip, themedStyles.bgOptionChip, storyBgColor === 'rgba(255,255,255,0.88)' && themedStyles.activeBgChip]}
                    onPress={() => setStoryBgColor('rgba(255,255,255,0.88)')}
                  >
                    <Text style={[styles.bgOptionText, { color: '#09090B' }]}>{tr('home_lightPill', 'Light Pill')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.bgOptionChip, themedStyles.bgOptionChip, storyBgColor === 'rgba(234,179,8,0.9)' && themedStyles.activeBgChip]}
                    onPress={() => setStoryBgColor('rgba(234,179,8,0.9)')}
                  >
                    <Text style={[styles.bgOptionText, { color: '#09090B' }]}>{tr('home_goldPill', 'Gold Pill')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.bgOptionChip, themedStyles.bgOptionChip, storyBgColor === 'transparent' && themedStyles.activeBgChip]}
                    onPress={() => setStoryBgColor('transparent')}
                  >
                    <Text style={[styles.bgOptionText, themedStyles.bgOptionText]}>{tr('home_transparentPill', 'Transparent')}</Text>
                  </TouchableOpacity>
                </ScrollView>
              </>
            )}

            {storyEditorTab === 'frame' && (
              <View style={[styles.storyControlsRow, rtlRow]}>
                {([
                  { id: 'full', label: tr('home_frameEdgeToEdge', 'Edge-to-Edge') },
                  { id: 'rounded', label: tr('home_frameRounded', 'Rounded') },
                  { id: 'framed', label: tr('home_frameShowcase', 'Showcase') },
                ] as const).map(frame => (
                  <TouchableOpacity
                    key={frame.id}
                    style={[styles.bgOptionChip, themedStyles.bgOptionChip, storyFrameMode === frame.id && styles.activeBgChip]}
                    onPress={() => setStoryFrameMode(frame.id)}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.bgOptionText, themedStyles.bgOptionText]}>{frame.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* Story Viewer Modal */}
      <Modal
        visible={activeGroupIndex !== null && storyInsightsModal === null}
        transparent={true}
        animationType="fade"
        onRequestClose={() => {
          setStoryInsightsModal(null);
          setInsightsStoryRef(null);
          setActiveGroupIndex(null);
        }}
      >
        <View style={[styles.storyModalOverlay, { backgroundColor: palette.storyOverlay }]}>
          <TouchableOpacity
            style={[styles.closeStoryBtn, themedStyles.storyFloatingBtn]}
            onPress={() => {
              setStoryInsightsModal(null);
              setInsightsStoryRef(null);
              setActiveGroupIndex(null);
              setStoryCommentInput('');
            }}
            activeOpacity={0.8}
          >
            <Ionicons name="close" size={24} color={palette.textPrimary} />
          </TouchableOpacity>

          {activeGroupIndex !== null && groupedStories[activeGroupIndex] && (() => {
            const currentGroup = groupedStories[activeGroupIndex];
            const currentStory = currentGroup.stories[activeStoryInGroupIndex] || currentGroup.stories[0];
            const storyTimeAgo = getTimeAgo(currentStory.createdAt);
            const storyLikesList = currentStory.likesList || [];
            const storyViewersList = currentStory.viewersList || [];
            const isStoryLiked = currentUserId ? storyLikesList.includes(currentUserId) : false;
            const storyCommentsList = currentStory.storyComments || [];
            const isStoryMine = currentGroup.isMine;
            const headerUserObj = allUsersList.find(u => u.uid === currentGroup.userUid || u.name === currentGroup.name);
            const isStoryVideo = currentStory.mediaType === 'video';
            const totalEngagementCount = storyLikesList.length + storyCommentsList.length;

            return (
              <TouchableWithoutFeedback
                onPressIn={handlePressInStory}
                onPressOut={handlePressOutStory}
              >
                <View style={styles.storyViewerScrollContentContainer}>
                  <View style={[styles.storyViewerCard, themedStyles.modalContentCenter]}>

                    <View style={[styles.storyProgressBarsRow, { backgroundColor: palette.border }, rtlRow]}>
                      {currentGroup.stories.map((st, idx) => {
                        let widthInterpolate: any = 0;
                        if (idx < activeStoryInGroupIndex) widthInterpolate = '100%';
                        else if (idx === activeStoryInGroupIndex) {
                          widthInterpolate = progressAnim.interpolate({
                            inputRange: [0, 1],
                            outputRange: ['0%', '100%']
                          });
                        } else {
                          widthInterpolate = '0%';
                        }

                        return (
                          <View key={st.id} style={[styles.storyProgressBarContainer, { backgroundColor: palette.bgElevated }]}>
                            <Animated.View style={[styles.storyProgressBarFill, { backgroundColor: palette.accent, width: widthInterpolate }]} />
                          </View>
                        );
                      })}
                    </View>

                    <View style={[styles.storyHeaderUserRow, rtlRow]}>
                      <TouchableOpacity
                        style={[styles.storyHeaderUserBtn, rtlRow]}
                        onPress={() => openUserProfileById(currentGroup.userUid, currentGroup.name)}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        activeOpacity={0.75}
                      >
                        <View style={[styles.storyHeaderAvatar, themedStyles.avatarPlaceholder]}>
                          <SafeImage
                            uri={currentGroup.avatarUrl}
                            style={styles.storyImg}
                            placeholderText={currentGroup.name || 'P'}
                            placeholderStyle={themedStyles.avatarPlaceholder}
                            textStyle={{ fontSize: 11 }}
                          />
                        </View>
                        <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 4 }, rtlRow]}>
                          <Text style={[styles.fullStoryName, themedStyles.postUserName]}>
                            {currentGroup.name} {isStoryMine ? tr('home_meSuffix', '(me)') : ''}
                          </Text>
                          {headerUserObj?.isVip && <Ionicons name="checkmark-circle" size={13} color={palette.accent} />}
                        </View>
                      </TouchableOpacity>
                      <Text style={{ color: palette.textMuted, fontSize: 11 }}>{storyTimeAgo}</Text>
                    </View>

                    <View style={styles.fullStoryMediaBox}>
                      {isStoryVideo ? (
                        <StoryVideoPlayer
                          key={currentStory.id}
                          uri={currentStory.imageUrl}
                          isActive={isScreenFocused && activeGroupIndex !== null && storyInsightsModal === null}
                          unavailableLabel={tr('home_storyVideoUnavailable', 'Story video unavailable')}
                        />
                      ) : (
                        <SafeImage
                          uri={currentStory.imageUrl}
                          style={styles.fullStoryImage}
                          placeholderText="STORY"
                          placeholderStyle={{ backgroundColor: '#121215' }}
                          textStyle={{ fontSize: 14, color: palette.textMuted }}
                          resizeMode="contain"
                        />
                      )}
                    </View>

                    {currentStory.caption && (
                      <View style={[
                        styles.captionViewerBox,
                        {
                          backgroundColor: currentStory.captionStyle?.backgroundColor || 'rgba(9,9,11,0.72)',
                          transform: [
                            { translateX: currentStory.captionStyle?.offsetX || 0 },
                            { translateY: currentStory.captionStyle?.offsetY || 0 }
                          ]
                        }
                      ]}>
                        <Text style={[styles.captionOverlayText, {
                          fontSize: currentStory.captionStyle?.fontSize || 20,
                          color: currentStory.captionStyle?.color || '#ffffff',
                          fontWeight: currentStory.captionStyle?.fontWeight || 'bold',
                          fontStyle: currentStory.captionStyle?.fontStyle || 'normal',
                          textAlign: currentStory.captionStyle?.textAlign || 'center',
                        }]}>
                          {currentStory.caption}
                        </Text>
                      </View>
                    )}

                    {/* Two Clean Buttons for Own Story */}
                    {isStoryMine ? (
                      <View
                        style={[styles.twoButtonsStoryBar, rtlRow]}
                        onStartShouldSetResponder={() => true}
                        onResponderTerminationRequest={() => false}
                      >
                        <TouchableOpacity
                          style={[styles.storyCleanActionBtn, themedStyles.storyLikeRow, rtlRow]}
                          onPress={() => openMyStoryInsights('views', currentStory.id)}
                          activeOpacity={0.8}
                        >
                          <Ionicons name="eye-outline" size={18} color={palette.accent} />
                          <Text style={[styles.storyCleanActionBtnText, { color: palette.textPrimary }]}>
                            {tr('home_viewsLabel', 'Views')} ({storyViewersList.length})
                          </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[styles.storyCleanActionBtn, themedStyles.storyLikeRow, rtlRow]}
                          onPress={() => openMyStoryInsights('engagement', currentStory.id)}
                          activeOpacity={0.8}
                        >
                          <Ionicons name="heart-outline" size={18} color={palette.danger} />
                          <Text style={[styles.storyCleanActionBtnText, { color: palette.textPrimary }]}>
                            {tr('home_likesAndRepliesLabel', 'Likes & Replies')} ({totalEngagementCount})
                          </Text>
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <View
                        style={{ alignItems: 'center', marginTop: 10, width: '100%', paddingHorizontal: 15, zIndex: 30 }}
                        onStartShouldSetResponder={() => true}
                      >
                        <TouchableOpacity style={[styles.storyLikeRow, themedStyles.storyLikeRow, rtlRow]} onPress={() => toggleStoryLike(currentStory.id)} activeOpacity={0.8}>
                          <Ionicons name={isStoryLiked ? "heart" : "heart-outline"} size={20} color={isStoryLiked ? palette.danger : palette.textPrimary} />
                          <Text style={{ color: palette.textPrimary, fontSize: 13, fontWeight: 'bold' }}>{storyLikesList.length} {tr('home_likesLabel', 'Likes')}</Text>
                        </TouchableOpacity>
                      </View>
                    )}

                    {!isStoryMine && (
                      <View
                        style={[styles.storyCommentInputRow, rtlRow, { zIndex: 30 }]}
                        onStartShouldSetResponder={() => true}
                      >
                        <TextInput
                          style={[styles.storyCommentInputField, themedStyles.commentInput, rtlTextAlign]}
                          placeholder={tr('home_replyToStoryPlaceholder', 'Reply to story...')}
                          placeholderTextColor={palette.textMuted}
                          value={storyCommentInput}
                          onChangeText={setStoryCommentInput}
                        />
                        <TouchableOpacity style={styles.storyCommentSendBtn} onPress={() => handleAddStoryComment(currentStory.id)} activeOpacity={0.85}>
                          <Ionicons name="send" size={14} color={palette.accentTextOnButton} />
                        </TouchableOpacity>
                      </View>
                    )}

                    {!isStoryMine && (
                      <TouchableOpacity
                        style={[styles.reportStoryIconBtn, themedStyles.storyFloatingBtn, { zIndex: 30 }]}
                        onPress={() => handleReportStory(currentStory.id)}
                        activeOpacity={0.8}
                      >
                        <Ionicons name="flag-outline" size={18} color={palette.textMuted} />
                      </TouchableOpacity>
                    )}

                    {isStoryMine && (
                      <TouchableOpacity
                        style={[styles.deleteStoryIconBtn, themedStyles.storyFloatingBtn, { zIndex: 30 }]}
                        onPress={() => handleDeleteStory(currentStory.id)}
                        activeOpacity={0.8}
                      >
                        <Ionicons name="trash-outline" size={18} color={palette.danger} />
                      </TouchableOpacity>
                    )}

                    <TouchableOpacity style={styles.storyTapLeft} onPress={handlePrevStoryInGroup} />
                    <TouchableOpacity style={styles.storyTapRight} onPress={handleNextStoryInGroup} />
                  </View>
                </View>
              </TouchableWithoutFeedback>
            );
          })()}
        </View>
      </Modal>

      {/* Story Views / Likes & Replies Clean Sheet Modal */}
      <Modal
        visible={storyInsightsModal !== null && activeInsightsStory !== null}
        transparent={true}
        animationType="slide"
        onRequestClose={closeMyStoryInsights}
      >
        <View style={[styles.modalOverlayCenter, themedStyles.modalOverlayCenter]}>
          <View style={[styles.modalContentCenter, themedStyles.modalContentCenter]}>
            <View style={[styles.modalHeader, rtlRow]}>
              <Text style={[styles.modalTitle, themedStyles.modalTitle, rtlTextAlign]}>
                {storyInsightsModal === 'views'
                  ? tr('home_storyViewsTitle', 'Story Views')
                  : tr('home_likesAndRepliesLabel', 'Likes & Replies')}
              </Text>
              <TouchableOpacity
                onPress={closeMyStoryInsights}
                activeOpacity={0.8}
              >
                <Ionicons name="close" size={24} color={palette.textPrimary} />
              </TouchableOpacity>
            </View>

            {activeInsightsStory && (() => {
              const storyLikesList = activeInsightsStory.likesList || [];
              const storyViewersList = activeInsightsStory.viewersList || [];
              const storyCommentsList = activeInsightsStory.storyComments || [];

              if (storyInsightsModal === 'views') {
                return (
                  <ScrollView style={{ maxHeight: 340 }} showsVerticalScrollIndicator={false}>
                    {storyViewersList.length === 0 ? (
                      <Text style={{ color: palette.textMuted, fontSize: 13, textAlign: 'center', paddingVertical: 24 }}>
                        {tr('home_noViewsYet', 'No views yet.')}
                      </Text>
                    ) : (
                      storyViewersList.map(viewerUid => {
                        const viewerUser = allUsersList.find(u => u.uid === viewerUid);
                        if (!viewerUser) return null;
                        return (
                          <TouchableOpacity
                            key={viewerUid}
                            style={[styles.listItem, themedStyles.listItem, rtlRow]}
                            onPress={() => openUserProfileById(viewerUser.uid, viewerUser.name)}
                            activeOpacity={0.8}
                          >
                            <View style={[styles.listAvatar, themedStyles.avatarPlaceholder, isRTL ? { marginRight: 0, marginLeft: 12 } : null]}>
                              <SafeImage
                                uri={viewerUser.avatar}
                                style={{ width: 36, height: 36, borderRadius: 18 }}
                                placeholderText={viewerUser.name || 'U'}
                                placeholderStyle={themedStyles.avatarPlaceholder}
                                textStyle={{ fontSize: 13 }}
                              />
                            </View>
                            <View style={{ flex: 1 }}>
                              <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 4 }, rtlRow]}>
                                <Text style={[styles.listName, themedStyles.listName, rtlTextAlign]}>{viewerUser.name}</Text>
                                {viewerUser.isVip && <Ionicons name="checkmark-circle" size={14} color={palette.accent} />}
                              </View>
                              <Text style={[styles.listCity, themedStyles.listCity, rtlTextAlign]}>{formatCountryCityAge(viewerUser)}</Text>
                            </View>
                            <Ionicons name={isRTL ? 'chevron-back' : 'chevron-forward'} size={16} color={palette.textMuted} />
                          </TouchableOpacity>
                        );
                      })
                    )}
                  </ScrollView>
                );
              }

              return (
                <ScrollView style={{ maxHeight: 360 }} showsVerticalScrollIndicator={false}>
                  <Text style={[{ color: palette.accent, fontSize: 13, fontWeight: '800', marginBottom: 8 }, rtlTextAlign]}>
                    {tr('home_likesLabel', 'Likes')} ({storyLikesList.length})
                  </Text>
                  {storyLikesList.length === 0 ? (
                    <Text style={[{ color: palette.textMuted, fontSize: 12, marginBottom: 14 }, rtlTextAlign]}>{tr('home_noLikesYet', 'No likes yet.')}</Text>
                  ) : (
                    <View style={{ marginBottom: 14 }}>
                      {storyLikesList.map(likerUid => {
                        const likerUser = allUsersList.find(u => u.uid === likerUid);
                        if (!likerUser) return null;
                        return (
                          <TouchableOpacity
                            key={likerUid}
                            style={[styles.listItem, themedStyles.listItem, rtlRow]}
                            onPress={() => openUserProfileById(likerUser.uid, likerUser.name)}
                            activeOpacity={0.8}
                          >
                            <View style={[styles.listAvatar, themedStyles.avatarPlaceholder, isRTL ? { marginRight: 0, marginLeft: 12 } : null]}>
                              <SafeImage
                                uri={likerUser.avatar}
                                style={{ width: 34, height: 34, borderRadius: 17 }}
                                placeholderText={likerUser.name || 'U'}
                                placeholderStyle={themedStyles.avatarPlaceholder}
                                textStyle={{ fontSize: 12 }}
                              />
                            </View>
                            <View style={{ flex: 1 }}>
                              <Text style={[styles.listName, themedStyles.listName, rtlTextAlign]}>{likerUser.name}</Text>
                              <Text style={[styles.listCity, themedStyles.listCity, rtlTextAlign]}>{formatCountryCityAge(likerUser)}</Text>
                            </View>
                            <Ionicons name="heart" size={16} color={palette.danger} />
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}

                  <Text style={[{ color: palette.accent, fontSize: 13, fontWeight: '800', marginBottom: 8 }, rtlTextAlign]}>
                    {tr('home_repliesLabel', 'Replies')} ({storyCommentsList.length})
                  </Text>
                  {storyCommentsList.length === 0 ? (
                    <Text style={[{ color: palette.textMuted, fontSize: 12 }, rtlTextAlign]}>{tr('home_noRepliesYet', 'No replies yet.')}</Text>
                  ) : (
                    storyCommentsList.map(sc => (
                      <View key={sc.id} style={[styles.listItem, themedStyles.listItem]}>
                        <View style={{ flex: 1 }}>
                          <Text style={[{ color: palette.accent, fontWeight: '700', fontSize: 12, marginBottom: 2 }, rtlTextAlign]}>{sc.user}</Text>
                          <Text style={[styles.listName, themedStyles.listName, rtlTextAlign]}>{sc.text}</Text>
                        </View>
                      </View>
                    ))
                  )}
                </ScrollView>
              );
            })()}
          </View>
        </View>
      </Modal>

      {/* Player Profile Modal (📍 Country, City | Age: X below Sports Tags) */}
      <Modal visible={!!selectedUserModalId && !targetActiveModalList && !selectedPostModal && !commentsModalPost} animationType="slide" transparent={true} onRequestClose={() => setSelectedUserModalId(null)}>
        <View style={[styles.modalOverlayCenter, themedStyles.modalOverlayCenter]}>
          <View style={[styles.modalContentHomeStyle, themedStyles.modalContentHomeStyle]}>

            <View style={[styles.modalHeader, rtlRow]}>
              <View style={{ alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
                <Text style={[styles.homeCategory, rtlTextAlign]}>{tr('home_playerProfileLabel', 'Player Profile')}</Text>
                <Text style={[styles.appTitle, themedStyles.appTitle, rtlTextAlign]}>World <Text style={{ color: palette.accent }}>Sports</Text></Text>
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
                      if (targetProfileUser.avatar && !isAnyBlockBetweenUs && isValidMediaUri(targetProfileUser.avatar)) {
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

                  <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }, rtlRow]}>
                    <Text style={[styles.profileName, themedStyles.postUserName]}>{targetProfileUser.name}</Text>
                    {targetProfileUser.isVip && <Ionicons name="checkmark-circle" size={18} color={palette.accent} />}
                    {targetProfileUser.isPrivate && <Ionicons name="lock-closed" size={14} color={palette.danger} />}
                  </View>

                  {!isAnyBlockBetweenUs && (
                    <View style={[styles.sportsTagsRow, rtlRow]}>
                      {targetSportsList.map((sport: string, index: number) => (
                        <View key={index} style={[styles.sportTagBadge, themedStyles.sportTagBadge, rtlRow]}>
                          <Ionicons name={getSportIconName(sport)} size={12} color={palette.accent} />
                          <Text style={styles.sportTagText}>{translateSportName(sport)}</Text>
                        </View>
                      ))}
                    </View>
                  )}

                  {!isAnyBlockBetweenUs && (
                    <Text style={[styles.postUserMeta, themedStyles.postUserMeta, { marginTop: 4, textAlign: 'center' }]}>
                      {formatCountryCityAge(targetProfileUser)}
                    </Text>
                  )}
                </View>

                {!isAnyBlockBetweenUs && (
                  <View style={[styles.statsRow, themedStyles.statsRow, rtlRow]}>
                    <TouchableOpacity
                      style={styles.statBox}
                      onPress={() => setTargetActiveModalList('followers')}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.statNumber, { color: palette.accent }]}>{targetProfileUser.followers?.length || 0}</Text>
                      <Text style={[styles.statLabel, themedStyles.postUserMeta]}>{tr('home_followersLabel', 'Followers')}</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.statBox}
                      onPress={() => setTargetActiveModalList('following')}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.statNumber, { color: palette.accent }]}>{targetProfileUser.following?.length || 0}</Text>
                      <Text style={[styles.statLabel, themedStyles.postUserMeta]}>{tr('home_followingLabel', 'Following')}</Text>
                    </TouchableOpacity>

                    <View style={styles.statBox}>
                      <Text style={[styles.statNumber, { color: palette.accent }]}>{targetUserPosts.length}</Text>
                      <Text style={[styles.statLabel, themedStyles.postUserMeta]}>{tr('home_postsLabel', 'Posts')}</Text>
                    </View>
                  </View>
                )}

                {!isViewingMyOwnProfile && (
                  <View style={{ marginBottom: 16, gap: 10 }}>
                    {!isAnyBlockBetweenUs && currentUserId && (
                      <TouchableOpacity
                        style={[
                          styles.profileFollowBtn,
                          isApprovedFollower && [styles.profileFollowingBtn, themedStyles.profileFollowingBtn],
                          hasRequestedFollow && [styles.secondaryActionChip, themedStyles.secondaryActionChip],
                        ]}
                        onPress={handleToggleFollowTarget}
                        activeOpacity={0.85}
                      >
                        <Text style={[
                          styles.profileFollowBtnText,
                          { color: palette.accentTextOnButton },
                          isApprovedFollower && styles.profileFollowingBtnText,
                          hasRequestedFollow && { color: palette.textPrimary }
                        ]}>
                          {isApprovedFollower
                            ? tr('home_followingBtn', 'Following')
                            : hasRequestedFollow
                              ? tr('home_requestedBtn', 'Requested')
                              : tr('home_followPlayerBtn', 'Follow Player')}
                        </Text>
                      </TouchableOpacity>
                    )}

                    {!isTargetBlockingMe && currentUserId && (
                      <TouchableOpacity
                        style={[
                          styles.blockProfileBtn,
                          themedStyles.blockProfileBtn,
                          rtlRow,
                          isTargetBlockedByMe && [styles.secondaryActionChip, themedStyles.secondaryActionChip],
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
                          {isTargetBlockedByMe ? tr('home_unblockAction', 'Unblock') : tr('home_blockAction', 'Block')}
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                )}

                {isAnyBlockBetweenUs ? (
                  <View style={[styles.privateAccountBox, themedStyles.privateAccountBox]}>
                    <Ionicons name="ban" size={40} color={palette.danger} style={{ marginBottom: 8 }} />
                    <Text style={[styles.privateAccountTitle, themedStyles.postUserName]}>
                      {isTargetBlockedByMe
                        ? tr('home_youBlockedUserTitle', 'You Blocked This User')
                        : tr('home_contentUnavailableTitle', 'Content Unavailable')}
                    </Text>
                    <Text style={[styles.privateAccountText, themedStyles.postUserMeta]}>
                      {isTargetBlockedByMe
                        ? tr('home_youBlockedUserBody', 'Unblock this user to view their profile or posts.')
                        : tr('home_contentUnavailableBody', 'You cannot view this profile.')}
                    </Text>
                  </View>
                ) : canViewFullProfile ? (
                  <>
                    <View style={[styles.postsSectionHeader, themedStyles.postsSectionHeader, rtlRow]}>
                      <Ionicons name="grid-outline" size={18} color={palette.accent} />
                      <Text style={[styles.sectionTitle, themedStyles.postUserName]}>{tr('home_playerPostsTitle', 'Player Posts')}</Text>
                    </View>

                    {targetUserPosts.length === 0 ? (
                      <View style={[styles.emptyPostsBox, themedStyles.emptyPostsBox]}>
                        <Ionicons name="images-outline" size={32} color={palette.textMuted} />
                        <Text style={[styles.emptyPostsText, themedStyles.postTime]}>{tr('home_noPlayerPosts', 'No posts shared yet by this user.')}</Text>
                      </View>
                    ) : (
                      <View style={[styles.postsGrid, rtlRow]}>
                        {targetUserPosts.map(post => {
                          const isVid = post.mediaType === 'video';
                          return (
                            <TouchableOpacity
                              key={post.id}
                              style={[styles.postThumbnailBox, themedStyles.postThumbnailBox]}
                              onPress={() => {
                                stopAllVideos();
                                setSelectedPostModal(post);
                              }}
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
                                <View style={[styles.postThumbnailImage, themedStyles.avatarPlaceholder, { position: 'relative' }]}>
                                  {!!post.imageUrl && <ProfileVideoThumbnail uri={post.imageUrl} />}
                                  <View style={styles.videoBadgeOverlay}>
                                    <Ionicons name="play" size={14} color="#FAFAFA" />
                                  </View>
                                </View>
                              ) : (
                                <View style={[styles.postThumbnailImage, styles.textPostThumbnail, themedStyles.avatarPlaceholder]}>
                                  <Ionicons name="document-text-outline" size={22} color={palette.accent} />
                                  <Text style={[styles.postThumbnailText, themedStyles.postText]} numberOfLines={5}>
                                    {post.text || tr('home_textPostFallback', 'Text post')}
                                  </Text>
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
                    <Ionicons name="lock-closed" size={40} color={palette.accent} style={{ marginBottom: 8 }} />
                    <Text style={[styles.privateAccountTitle, themedStyles.postUserName]}>{tr('home_privateAccountTitle', 'This Account is Private')}</Text>
                    <Text style={[styles.privateAccountText, themedStyles.postUserMeta]}>{tr('home_privateAccountBody', 'Follow this account to see their photos and videos.')}</Text>
                  </View>
                )}

              </ScrollView>
            )}

          </View>
        </View>
      </Modal>

      {/* Post Details Modal (No country/city/age in posts) */}
      <Modal visible={!!selectedPostModal} animationType="slide" transparent={true} onRequestClose={() => setSelectedPostModal(null)}>
        <View style={[styles.modalOverlayCenter, themedStyles.modalOverlayCenter]}>
          <View style={[styles.modalContentHomeStyle, themedStyles.modalContentHomeStyle]}>
            <View style={[styles.modalHeader, rtlRow]}>
              <Text style={[styles.modalTitle, themedStyles.modalTitle, rtlTextAlign]}>{tr('home_postDetailsTitle', 'Post Details')}</Text>
              <TouchableOpacity onPress={() => setSelectedPostModal(null)} activeOpacity={0.8} style={[styles.closeHomeModalBtn, themedStyles.closeHomeModalBtn]}>
                <Ionicons name="close" size={22} color={palette.textPrimary} />
              </TouchableOpacity>
            </View>

            {selectedPostModal && (() => {
              const modalAuthorObj = allUsersList.find(
                u => u.uid === selectedPostModal.userId || u.name === selectedPostModal.authorName
              );
              const isModalOwnPost = Boolean(
                (currentUserId && selectedPostModal.userId === currentUserId) ||
                  (liveName && selectedPostModal.authorName === liveName)
              );

              return (
                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 30 }} nestedScrollEnabled={true}>
                  <View style={[styles.postCard, themedStyles.postCard]}>
                    <View style={[styles.postHeader, rtlRow]}>
                      <TouchableOpacity
                        style={[styles.postAvatarBox, themedStyles.avatarPlaceholder]}
                        onPress={() => openUserProfileById(selectedPostModal.userId, selectedPostModal.authorName)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        activeOpacity={0.75}
                      >
                        <SafeImage
                          uri={selectedPostModal.avatarUrl}
                          style={styles.avatarImg}
                          placeholderText={selectedPostModal.authorName || 'P'}
                          placeholderStyle={themedStyles.avatarPlaceholder}
                        />
                      </TouchableOpacity>

                      <View style={[styles.postUserInfo, { alignItems: isRTL ? 'flex-end' : 'flex-start' }]}>
                        <TouchableOpacity
                          onPress={() => openUserProfileById(selectedPostModal.userId, selectedPostModal.authorName)}
                          hitSlop={{ top: 8, bottom: 8, left: 4, right: 8 }}
                          activeOpacity={0.75}
                        >
                          <View style={[styles.authorNameRow, rtlRow]}>
                            <Text style={[styles.postUserName, themedStyles.postUserName]}>{selectedPostModal.authorName}</Text>
                            {modalAuthorObj?.isVip && <Ionicons name="checkmark-circle" size={14} color={palette.accent} />}
                          </View>
                        </TouchableOpacity>
                        <View style={[styles.postMetaSubRow, rtlRow]}>
                          <Text style={[styles.postTime, themedStyles.postTime]} numberOfLines={1}>
                            {getTimeAgo(selectedPostModal.createdAt)}
                          </Text>
                        </View>
                      </View>

                      <View style={[styles.postHeaderRight, rtlRow]}>
                        {selectedPostModal.sport && (
                          <View style={[styles.sportBadge, themedStyles.sportBadge, rtlRow]}>
                            <Ionicons name={getSportIconName(selectedPostModal.sport)} size={12} color={palette.accent} />
                            <Text style={styles.sportBadgeText}>{translateSportName(selectedPostModal.sport)}</Text>
                          </View>
                        )}

                        {!isModalOwnPost && (
                          <TouchableOpacity
                            onPress={() => handleReportPost(selectedPostModal.id)}
                            style={[styles.postIconBtn, themedStyles.postIconBtn]}
                            activeOpacity={0.7}
                          >
                            <Ionicons name="flag-outline" size={14} color={palette.textMuted} />
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>

                    <Text style={[styles.postText, themedStyles.postText, rtlTextAlign]}>{selectedPostModal.text}</Text>

                    {selectedPostModal.imageUrl ? (
                      <TouchableWithoutFeedback onPress={() => handleDoubleTap(selectedPostModal.id)}>
                        <View style={[styles.postImageBox, themedStyles.postImageBox]}>
                          {selectedPostModal.mediaType === 'video' ? (
                            <PostVideoPlayer
                              key={`modal_${selectedPostModal.id}`}
                              uri={selectedPostModal.imageUrl}
                              isActive={true}
                              unavailableLabel={tr('home_videoUnavailable', 'Video unavailable')}
                            />
                          ) : (
                            <SafeImage
                              uri={selectedPostModal.imageUrl}
                              style={styles.postImageContent}
                              placeholderText="IMG"
                              placeholderStyle={themedStyles.postImageBox}
                              textStyle={{ fontSize: 14, color: palette.textMuted }}
                            />
                          )}
                        </View>
                      </TouchableWithoutFeedback>
                    ) : null}

                    <View style={[styles.postActionsRow, themedStyles.postActionsRow, rtlRow]}>
                      <TouchableOpacity style={[styles.actionBtn, rtlRow]} onPress={() => toggleLike(selectedPostModal.id)} activeOpacity={0.7}>
                        <Ionicons
                          name={selectedPostModal.isLiked ? "heart" : "heart-outline"}
                          size={20}
                          color={selectedPostModal.isLiked ? palette.danger : palette.textMuted}
                        />
                        <Text style={[styles.actionText, themedStyles.actionText, selectedPostModal.isLiked && { color: palette.danger, fontWeight: 'bold' }]}>
                          {selectedPostModal.likes} {tr('home_likesLabel', 'Likes')}
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity style={[styles.actionBtn, rtlRow]} onPress={() => { setSelectedPostModal(null); setCommentsModalPost(selectedPostModal); }} activeOpacity={0.7}>
                        <Ionicons name="chatbubble-outline" size={18} color={palette.textMuted} />
                        <Text style={[styles.actionText, themedStyles.actionText]}>{selectedPostModal.comments.length} {tr('home_commentsLabel', 'Comments')}</Text>
                      </TouchableOpacity>
                    </View>

                  </View>
                </ScrollView>
              );
            })()}
          </View>
        </View>
      </Modal>

      {/* Zoomed Avatar Modal */}
      <Modal visible={!!zoomedAvatarUri} transparent={true} animationType="fade" onRequestClose={() => setZoomedAvatarUri(null)}>
        <View style={styles.zoomedAvatarOverlay}>
          <TouchableOpacity
            style={[styles.closeZoomedBtn, themedStyles.storyFloatingBtn]}
            onPress={() => setZoomedAvatarUri(null)}
            activeOpacity={0.8}
          >
            <Ionicons name="close" size={24} color={palette.textPrimary} />
          </TouchableOpacity>
          {zoomedAvatarUri && isValidMediaUri(zoomedAvatarUri) && (
            <Image source={{ uri: zoomedAvatarUri }} style={styles.zoomedAvatarImage} resizeMode="contain" />
          )}
        </View>
      </Modal>

      {/* Followers / Following Modal (📍 Country, City | Age: X) */}
      <Modal visible={!!targetActiveModalList} animationType="slide" transparent={true} onRequestClose={() => setTargetActiveModalList(null)}>
        <View style={[styles.modalOverlayCenter, themedStyles.modalOverlayCenter]}>
          <View style={[styles.modalContentCenter, themedStyles.modalContentCenter]}>
            <View style={[styles.modalHeader, rtlRow]}>
              <Text style={[styles.modalTitle, themedStyles.modalTitle, rtlTextAlign]}>
                {targetActiveModalList === 'followers'
                  ? tr('home_followersLabel', 'Followers')
                  : tr('home_followingLabel', 'Following')}
              </Text>
              <TouchableOpacity onPress={() => setTargetActiveModalList(null)} activeOpacity={0.8}>
                <Ionicons name="close" size={24} color={palette.textPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 350 }} showsVerticalScrollIndicator={false}>
              {(targetActiveModalList === 'followers' ? targetFollowersList : targetFollowingList)
                .filter((item: any) => !isBlockedBidirectional(item.uid, item.name))
                .map((item: any) => (
                  <TouchableOpacity
                    key={item.uid}
                    style={[styles.listItem, themedStyles.listItem, rtlRow]}
                    onPress={() => openUserProfileById(item.uid, item.name)}
                    activeOpacity={0.85}
                  >
                    <View style={[styles.listAvatar, themedStyles.avatarPlaceholder, isRTL ? { marginRight: 0, marginLeft: 12 } : null]}>
                      <SafeImage
                        uri={item.avatar}
                        style={{ width: 36, height: 36, borderRadius: 18 }}
                        placeholderText={item.name || 'P'}
                        placeholderStyle={themedStyles.avatarPlaceholder}
                        textStyle={{ fontSize: 13 }}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 4 }, rtlRow]}>
                        <Text style={[styles.listName, themedStyles.listName, rtlTextAlign]}>{item.name}</Text>
                        {item.isVip && <Ionicons name="checkmark-circle" size={14} color={palette.accent} />}
                      </View>
                      <Text style={[styles.listCity, themedStyles.listCity, rtlTextAlign]}>
                        {formatCountryCityAge(item)}
                      </Text>
                    </View>
                    <Ionicons name={isRTL ? 'chevron-back' : 'chevron-forward'} size={18} color={palette.textMuted} />
                  </TouchableOpacity>
                ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Pro Create Post Modal */}
      <Modal
        visible={createPostVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => {
          if (!isUploadingMedia) {
            setCreatePostVisible(false);
          }
        }}
      >
        <View style={[styles.modalOverlayCenter, themedStyles.modalOverlayCenter]}>
          <View style={[styles.proCreatePostCard, themedStyles.modalContentCenter]}>
            <View style={[styles.proCreateHeader, themedStyles.postActionsRow, rtlRow]}>
              <View style={[styles.proCreateTitleGroup, rtlRow]}>
                <View style={[styles.proCreateIconBadge, { backgroundColor: palette.bgElevated, borderColor: palette.border }]}>
                  <Ionicons name="create-outline" size={18} color={palette.accent} />
                </View>
                <View style={{ alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
                  <Text style={[styles.proCreateTitle, themedStyles.modalTitle, rtlTextAlign]}>{tr('home_createPostTitle', 'Create Post')}</Text>
                  <Text style={[styles.proCreateSubtitle, themedStyles.postTime, rtlTextAlign]}>{tr('home_createPostSubtitle', 'Share a highlight or match thought')}</Text>
                </View>
              </View>

              <TouchableOpacity
                style={[styles.closeHomeModalBtn, themedStyles.closeHomeModalBtn]}
                onPress={() => !isUploadingMedia && setCreatePostVisible(false)}
                disabled={isUploadingMedia}
                activeOpacity={0.8}
              >
                <Ionicons name="close" size={20} color={palette.textPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 6 }}>
              <View style={[styles.proAuthorStrip, themedStyles.listItem, rtlRow]}>
                <View style={[styles.proAuthorAvatar, themedStyles.avatarPlaceholder, { borderColor: palette.accent }]}>
                  <SafeImage
                    uri={liveAvatar}
                    style={styles.avatarImg}
                    placeholderText={liveName || 'P'}
                    placeholderStyle={themedStyles.avatarPlaceholder}
                    textStyle={{ fontSize: 13 }}
                  />
                </View>
                <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
                  <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 4 }, rtlRow]}>
                    <Text style={[styles.postUserName, themedStyles.postUserName]}>{liveName}</Text>
                    {currentUserIsVip && <Ionicons name="checkmark-circle" size={14} color={palette.accent} />}
                  </View>
                  <Text style={[styles.postTime, themedStyles.postTime, rtlTextAlign]}>
                    {tr('home_postingToSport', 'Posting to {{sport}}', { sport: translateSportName(activePostSport) })}
                  </Text>
                </View>
                <View style={[styles.sportBadge, themedStyles.sportBadge, rtlRow]}>
                  <Ionicons name={getSportIconName(activePostSport)} size={12} color={palette.accent} />
                  <Text style={styles.sportBadgeText}>{translateSportName(activePostSport)}</Text>
                </View>
              </View>

              <View style={[styles.proComposerBox, themedStyles.commentInput]}>
                <TextInput
                  style={[styles.proComposerInput, { color: palette.textPrimary }, rtlTextAlign]}
                  placeholder={tr('home_composerPlaceholder', 'Write your sports update, match analysis, or callout...')}
                  placeholderTextColor={palette.textMuted}
                  multiline
                  maxLength={500}
                  value={newPostText}
                  onChangeText={newText => setNewPostText(newText)}
                />
                <View style={styles.proComposerFooter}>
                  <Text style={[styles.proCharCounter, themedStyles.postTime]}>{newPostText.length}/500</Text>
                </View>
              </View>

              <Text style={[styles.proSectionLabel, { color: palette.textPrimary }, rtlTextAlign]}>{tr('home_sportCategoryLabel', 'Sport Category')}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.proSportsScroll, rtlRow]}>
                {postSportOptions.map((sp) => {
                  const isSelected = activePostSport === sp;
                  return (
                    <TouchableOpacity
                      key={sp}
                      onPress={() => setSelectedPostSport(sp)}
                      style={[
                        styles.proSportChip,
                        themedStyles.sportBadge,
                        rtlRow,
                        isSelected && { backgroundColor: palette.accent, borderColor: palette.accent }
                      ]}
                      activeOpacity={0.8}
                    >
                      <Ionicons
                        name={getSportIconName(sp)}
                        size={14}
                        color={isSelected ? palette.accentTextOnButton : palette.accent}
                      />
                      <Text style={[
                        styles.proSportChipText,
                        { color: isSelected ? palette.accentTextOnButton : palette.textPrimary }
                      ]}>
                        {translateSportName(sp)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <View style={styles.proMediaSection}>
                {newPostImage ? (
                  <View style={[styles.proMediaPreviewCard, themedStyles.postImageBox]}>
                    {newPostMediaType === 'video' ? (
                      <View style={styles.proVideoAttachedBanner}>
                        <Ionicons name="videocam" size={22} color={palette.accent} />
                        <Text style={[styles.proVideoAttachedText, { color: palette.textPrimary }]}>{tr('home_videoClipReady', 'Video clip ready to upload')}</Text>
                      </View>
                    ) : (
                      <Image source={{ uri: newPostImage }} style={styles.proMediaPreviewImg} resizeMode="cover" />
                    )}

                    <View style={[styles.proMediaOverlayActions, rtlRow]}>
                      <TouchableOpacity
                        style={[styles.proMediaActionPill, { backgroundColor: palette.bgSurface, borderColor: palette.border }, rtlRow]}
                        onPress={pickPostMedia}
                        disabled={isUploadingMedia}
                        activeOpacity={0.8}
                      >
                        <Ionicons name="swap-horizontal" size={14} color={palette.accent} />
                        <Text style={[styles.proMediaActionPillText, { color: palette.textPrimary }]}>{tr('home_changeMediaBtn', 'Change')}</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.proMediaActionPill, { backgroundColor: palette.bgSurface, borderColor: palette.danger }, rtlRow]}
                        onPress={handleRemovePostMedia}
                        disabled={isUploadingMedia}
                        activeOpacity={0.8}
                      >
                        <Ionicons name="trash-outline" size={14} color={palette.danger} />
                        <Text style={[styles.proMediaActionPillText, { color: palette.danger }]}>{tr('home_removeMediaBtn', 'Remove')}</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={[styles.proDropzoneBtn, themedStyles.commentInput, rtlRow]}
                    onPress={pickPostMedia}
                    disabled={isUploadingMedia}
                    activeOpacity={0.8}
                  >
                    <View style={[styles.proDropzoneIcon, { backgroundColor: palette.bgElevated, borderColor: palette.border }]}>
                      <Ionicons name="images-outline" size={20} color={palette.accent} />
                    </View>
                    <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
                      <Text style={[styles.proDropzoneTitle, { color: palette.textPrimary }, rtlTextAlign]}>{tr('home_addPhotoOrVideo', 'Add Photo or Video')}</Text>
                      <Text style={[styles.proDropzoneSub, themedStyles.postTime, rtlTextAlign]}>{tr('home_selectMediaSub', 'Select high-resolution media from your library')}</Text>
                    </View>
                    <Ionicons name={isRTL ? 'chevron-back' : 'chevron-forward'} size={18} color={palette.textMuted} />
                  </TouchableOpacity>
                )}
              </View>

              <TouchableOpacity
                style={[styles.proPublishCta, { backgroundColor: palette.accent }, rtlRow, isUploadingMedia && { opacity: 0.7 }]}
                onPress={handleCreatePost}
                disabled={isUploadingMedia}
                activeOpacity={0.85}
              >
                {isUploadingMedia ? (
                  <ActivityIndicator size="small" color={palette.accentTextOnButton} />
                ) : (
                  <>
                    <Ionicons name="paper-plane-outline" size={17} color={palette.accentTextOnButton} />
                    <Text style={[styles.publishBtnText, { color: palette.accentTextOnButton, marginBottom: 0 }]}>{tr('home_publishPostBtn', 'Publish Post')}</Text>
                  </>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

    </View>
  );
}

const createThemedStyles = (palette: ThemePalette) =>
  StyleSheet.create({
    container: { backgroundColor: palette.bgPrimary },
    appTitle: { color: palette.textPrimary },
    notificationBellBtn: { backgroundColor: palette.bgSurface, borderColor: palette.border },
    storiesSectionWrapper: { borderBottomColor: palette.border },
    avatarPlaceholder: { backgroundColor: palette.bgElevated },
    storyName: { color: palette.textMuted },
    modalTitle: { color: palette.textPrimary },
    emptyFeedBox: { backgroundColor: palette.bgSurface, borderColor: palette.border },
    emptyFeedText: { color: palette.textMuted },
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
    modalOverlayCenter: { backgroundColor: palette.modalOverlay },
    modalContentCenter: { backgroundColor: palette.bgSurface, borderColor: palette.border },
    modalContentHomeStyle: { backgroundColor: palette.bgPrimary, borderColor: palette.border },
    closeHomeModalBtn: { backgroundColor: palette.bgSurface, borderColor: palette.border },
    listItem: { backgroundColor: palette.bgPrimary, borderColor: palette.border },
    listName: { color: palette.textPrimary },
    listCity: { color: palette.textMuted },
    secondaryActionChip: { backgroundColor: palette.bgElevated, borderWidth: 1, borderColor: palette.border },
    commentBubble: { backgroundColor: palette.bgElevated },
    commentText: { color: palette.textSecondary },
    commentInputRow: { borderTopColor: palette.border },
    commentInput: { backgroundColor: palette.bgPrimary, borderColor: palette.border, color: palette.textPrimary },
    storyFloatingBtn: { backgroundColor: palette.bgElevated, borderColor: palette.border },
    storyCanvasBox: { backgroundColor: palette.bgPrimary, borderColor: palette.border },
    controlGroup: { backgroundColor: palette.bgElevated, borderColor: palette.border },
    miniBtn: { backgroundColor: palette.bgPrimary, borderColor: palette.border },
    miniBtnText: { color: palette.textPrimary },
    bgOptionChip: { backgroundColor: palette.bgElevated, borderColor: palette.border },
    activeBgChip: { borderColor: palette.accent, backgroundColor: palette.bgPrimary },
    bgOptionText: { color: palette.textPrimary },
    storyLikeRow: { backgroundColor: palette.bgElevated, borderColor: palette.border },
    sportTagBadge: { backgroundColor: palette.bgElevated },
    statsRow: { backgroundColor: palette.bgElevated, borderColor: palette.border },
    profileFollowingBtn: { backgroundColor: palette.bgElevated },
    blockProfileBtn: { backgroundColor: palette.bgElevated, borderColor: palette.danger },
    postsSectionHeader: { borderTopColor: palette.border },
    emptyPostsBox: { backgroundColor: palette.bgElevated, borderColor: palette.border },
    postThumbnailBox: { backgroundColor: palette.bgSurface },
    privateAccountBox: { backgroundColor: palette.bgElevated, borderColor: palette.border },
  });

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#09090B' },
  scrollContent: { paddingHorizontal: 18, paddingTop: 50, paddingBottom: 40 },

  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  headerActionsRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  homeCategory: { color: '#EAB308', fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  appTitle: { color: '#FAFAFA', fontSize: 24, fontWeight: '900', fontStyle: 'italic', letterSpacing: 1 },

  createBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#EAB308', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, shadowColor: '#EAB308', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.2, shadowRadius: 6, elevation: 4 },
  createBtnText: { color: '#09090B', fontWeight: '800', fontSize: 12 },

  notificationBellBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#121215',
    borderWidth: 1,
    borderColor: '#27272A',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative'
  },
  notificationBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  notificationBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    lineHeight: 12,
  },

  /* Instagram-grade Stories Bar */
  storiesSectionWrapper: {
    marginBottom: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
    marginHorizontal: -18,
  },
  storiesScrollContent: {
    paddingHorizontal: 18,
    alignItems: 'flex-start',
  },
  storyItem: {
    alignItems: 'center',
    marginRight: 14,
    width: 76,
  },
  storyOuterRing: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 2.5,
    padding: 3,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  addStoryOuterRing: {
    borderStyle: 'dashed',
  },
  myStoryOuterRing: {
    borderWidth: 2.5,
  },
  storyInnerCircle: {
    width: '100%',
    height: '100%',
    borderRadius: 33,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  storyImg: { width: '100%', height: '100%' },
  avatarPlaceholder: { width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center', backgroundColor: '#18181B' },
  avatarPlaceholderText: { color: '#EAB308', fontSize: 20, fontWeight: 'bold' },
  plusBadge: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    borderRadius: 11,
    width: 22,
    height: 22,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
  },
  storyCountPill: {
    position: 'absolute',
    top: -3,
    right: -2,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  storyCountPillText: {
    fontSize: 9,
    fontWeight: '800',
  },
  storyLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    marginTop: 6,
    maxWidth: 76,
  },
  storyName: { color: '#A1A1AA', fontSize: 11.5, fontWeight: '600', textAlign: 'center' },

  emptyFeedBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 50, backgroundColor: '#121215', borderRadius: 20, borderWidth: 1, borderColor: '#27272A', marginBottom: 16 },
  emptyFeedText: { color: '#71717A', fontSize: 13, marginTop: 10, textAlign: 'center', paddingHorizontal: 20 },

  /* Clean Post Card */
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
  avatarImg: { width: '100%', height: '100%' },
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
  promotedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(59, 130, 246, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.45)',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
  },
  promotedTagText: {
    color: '#93C5FD',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.4,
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
  postImageBox: { height: 320, backgroundColor: '#09090B', borderRadius: 14, overflow: 'hidden', marginBottom: 12, borderWidth: 1, borderColor: '#27272A', position: 'relative' },
  postImageContent: { width: '100%', height: '100%' },
  videoInactiveBadge: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(9,9,11,0.75)',
    borderWidth: 1,
    borderColor: '#EAB308',
    justifyContent: 'center',
    alignItems: 'center',
  },

  postActionsRow: { flexDirection: 'row', gap: 20, borderTopWidth: 1, borderTopColor: '#27272A', paddingTop: 12 },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  actionText: { color: '#A1A1AA', fontSize: 13, fontWeight: '600' },

  commentRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10 },
  commentAvatar: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: '#EAB308', overflow: 'hidden' },
  commentAvatarPlaceholder: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: '#EAB308', backgroundColor: '#18181B', justifyContent: 'center', alignItems: 'center' },
  commentUser: { color: '#EAB308', fontSize: 12, fontWeight: '700' },
  commentText: { color: '#D4D4D8', fontSize: 13 },
  commentTimeText: { color: '#71717A', fontSize: 10 },
  commentBubble: { flex: 1, marginLeft: 10, backgroundColor: '#18181B', padding: 10, borderRadius: 12 },
  secondaryActionChip: { backgroundColor: '#27272A', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: '#52525B' },

  commentsModalContent: { backgroundColor: '#121215', borderRadius: 28, padding: 20, borderWidth: 1, borderColor: '#27272A', width: '100%', maxWidth: 400, height: '75%', shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.4, shadowRadius: 16, elevation: 10 },
  commentInputRow: { flexDirection: 'row', gap: 8, alignItems: 'center', borderTopWidth: 1, borderTopColor: '#27272A', paddingTop: 12, marginTop: 4 },
  commentInput: { flex: 1, backgroundColor: '#09090B', borderWidth: 1, borderColor: '#27272A', borderRadius: 12, height: 42, color: '#FAFAFA', paddingHorizontal: 12, fontSize: 13 },
  commentSendBtn: { backgroundColor: '#EAB308', width: 38, height: 42, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },

  /* Story Studio (Instagram-grade Editor) */
  storyEditorOverlay: {
    flex: 1,
    justifyContent: 'space-between',
    paddingTop: 50,
    paddingBottom: 20,
    paddingHorizontal: 16,
  },
  storyEditorTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  storyEditorCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  storyEditorTitle: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  storyEditorSharePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
  },
  storyEditorShareText: {
    fontSize: 12.5,
    fontWeight: '900',
  },
  storyEditorPreviewContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginVertical: 6,
  },
  storyCanvasBox: {
    width: '100%',
    height: '100%',
    maxHeight: height * 0.54,
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    borderWidth: 1,
  },
  storyCanvasRounded: {
    borderRadius: 22,
  },
  storyCanvasFramed: {
    borderRadius: 22,
    borderWidth: 2,
    padding: 8,
  },
  storyCanvasImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  storyEditorBottomDock: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 12,
  },
  storyEditorTabsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  storyEditorTabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
  },
  storyEditorTabLabel: {
    fontSize: 12,
    fontWeight: '700',
  },

  storyModalOverlay: { flex: 1, backgroundColor: 'rgba(9,9,11,0.95)', justifyContent: 'center', alignItems: 'center', position: 'relative' },
  closeStoryBtn: { position: 'absolute', top: 50, right: 20, zIndex: 35, backgroundColor: '#18181B', width: 36, height: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#27272A' },
  storyViewerScrollContentContainer: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: 10, width: '100%' },
  storyViewerCard: { width: width * 0.96, height: height * 0.92, backgroundColor: '#121215', borderRadius: 24, overflow: 'hidden', alignItems: 'center', position: 'relative', paddingBottom: 15, borderWidth: 1, borderColor: '#27272A' },

  storyControlsRow: { flexDirection: 'row', justifyContent: 'space-around', width: '100%', marginVertical: 4, flexWrap: 'wrap', gap: 6 },
  controlGroup: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#18181B', borderRadius: 10, padding: 3, borderWidth: 1, borderColor: '#27272A' },
  miniBtn: { width: 32, height: 30, justifyContent: 'center', alignItems: 'center', backgroundColor: '#09090B', borderRadius: 8, marginHorizontal: 2, borderWidth: 1, borderColor: '#27272A' },
  activeMiniBtn: { backgroundColor: '#EAB308', borderColor: '#EAB308' },
  miniBtnText: { color: '#FAFAFA', fontWeight: 'bold', fontSize: 12 },

  colorPaletteRow: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 8 },
  colorCircle: { width: 26, height: 26, borderRadius: 13, borderWidth: 1, borderColor: '#27272A' },

  bgOptionsRow: { flexDirection: 'row', marginBottom: 4, maxHeight: 34 },
  bgOptionChip: { backgroundColor: '#18181B', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, marginRight: 6, borderWidth: 1, borderColor: '#27272A', justifyContent: 'center' },
  activeBgChip: { borderColor: '#EAB308', backgroundColor: '#27272A' },
  bgOptionText: { color: '#FAFAFA', fontSize: 11, fontWeight: '700' },

  fullStoryMediaBox: {
    width: '100%',
    flex: 1,
    backgroundColor: '#000000',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden'
  },
  fullStoryImage: { width: '100%', height: '100%', resizeMode: 'contain' },
  fullStoryVideo: { width: '100%', height: '100%' },
  fullStoryName: { color: '#FAFAFA', fontSize: 14, fontWeight: '700' },

  storyHeaderUserRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: '100%', paddingHorizontal: 16, paddingVertical: 8, zIndex: 30 },
  storyHeaderUserBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, zIndex: 30 },
  storyHeaderAvatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#18181B', borderWidth: 1, borderColor: '#EAB308', justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },

  storyProgressBarsRow: { flexDirection: 'row', width: '92%', height: 3, backgroundColor: '#27272A', marginTop: 8, gap: 4, borderRadius: 2, overflow: 'hidden', zIndex: 25 },
  storyProgressBarContainer: { flex: 1, height: '100%', backgroundColor: '#3F3F46', overflow: 'hidden' },
  storyProgressBarFill: { height: '100%', backgroundColor: '#EAB308' },

  twoButtonsStoryBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 10,
    paddingHorizontal: 14,
    width: '100%',
    zIndex: 30,
  },
  storyCleanActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  storyCleanActionBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
  },

  storyLikeRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6, backgroundColor: '#18181B', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20, borderWidth: 1, borderColor: '#27272A' },

  storyCommentInputRow: { flexDirection: 'row', width: '90%', marginTop: 8, gap: 8, alignItems: 'center' },
  storyCommentInputField: { flex: 1, backgroundColor: '#09090B', borderWidth: 1, borderColor: '#27272A', borderRadius: 12, height: 36, color: '#FAFAFA', paddingHorizontal: 12, fontSize: 12 },
  storyCommentSendBtn: { backgroundColor: '#EAB308', width: 36, height: 36, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },

  deleteStoryIconBtn: { position: 'absolute', top: 52, left: 16, backgroundColor: '#18181B', width: 34, height: 34, borderRadius: 17, justifyContent: 'center', alignItems: 'center', zIndex: 30, borderWidth: 1, borderColor: '#27272A' },
  reportStoryIconBtn: { position: 'absolute', top: 52, left: 16, backgroundColor: '#18181B', width: 34, height: 34, borderRadius: 17, justifyContent: 'center', alignItems: 'center', zIndex: 30, borderWidth: 1, borderColor: '#27272A' },

  storyTapLeft: { position: 'absolute', top: 90, left: 0, width: '32%', height: '58%', zIndex: 10 },
  storyTapRight: { position: 'absolute', top: 90, right: 0, width: '32%', height: '58%', zIndex: 10 },

  captionOverlayBox: { position: 'absolute', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12, maxWidth: '88%', alignSelf: 'center' },
  captionViewerBox: { position: 'absolute', top: 200, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12, maxWidth: '85%', alignSelf: 'center', zIndex: 5 },
  captionOverlayText: {},

  storyTextInput: { width: '100%', backgroundColor: '#09090B', borderWidth: 1, borderColor: '#27272A', borderRadius: 12, color: '#FAFAFA', paddingHorizontal: 14, height: 42, marginBottom: 10, fontSize: 13 },

  modalOverlayCenter: { flex: 1, backgroundColor: 'rgba(9,9,11,0.85)', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 20 },

  modalContentHomeStyle: { backgroundColor: '#09090B', borderRadius: 28, padding: 20, borderWidth: 1, borderColor: '#27272A', width: '100%', maxWidth: 420, height: '88%', shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.5, shadowRadius: 16, elevation: 12 },
  closeHomeModalBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#121215', borderWidth: 1, borderColor: '#27272A', justifyContent: 'center', alignItems: 'center' },

  modalContentCenter: { backgroundColor: '#121215', borderRadius: 28, padding: 20, borderWidth: 1, borderColor: '#27272A', width: '100%', maxWidth: 400, maxHeight: '85%', shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.4, shadowRadius: 16, elevation: 10 },

  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { color: '#FAFAFA', fontSize: 18, fontWeight: '800' },

  /* Pro Create Post Modal Styles */
  proCreatePostCard: {
    borderRadius: 26,
    padding: 18,
    borderWidth: 1,
    width: '100%',
    maxWidth: 420,
    maxHeight: '88%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.45,
    shadowRadius: 18,
    elevation: 12,
  },
  proCreateHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 14,
    marginBottom: 14,
    borderBottomWidth: 1,
  },
  proCreateTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  proCreateIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  proCreateTitle: {
    fontSize: 17,
    fontWeight: '900',
  },
  proCreateSubtitle: {
    fontSize: 11.5,
    marginTop: 1,
  },
  proAuthorStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 12,
  },
  proAuthorAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1.5,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  proComposerBox: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
    marginBottom: 14,
  },
  proComposerInput: {
    minHeight: 96,
    maxHeight: 150,
    textAlignVertical: 'top',
    fontSize: 14,
    lineHeight: 20,
  },
  proComposerFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 6,
  },
  proCharCounter: {
    fontSize: 11,
    fontWeight: '600',
  },
  proSectionLabel: {
    fontSize: 12.5,
    fontWeight: '800',
    marginBottom: 8,
    letterSpacing: 0.2,
  },
  proSportsScroll: {
    gap: 8,
    paddingBottom: 4,
    marginBottom: 14,
  },
  proSportChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
  },
  proSportChipText: {
    fontSize: 12,
    fontWeight: '800',
  },
  proMediaSection: {
    marginBottom: 16,
  },
  proDropzoneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  proDropzoneIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  proDropzoneTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  proDropzoneSub: {
    fontSize: 11,
    marginTop: 2,
  },
  proMediaPreviewCard: {
    height: 150,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  proMediaPreviewImg: {
    width: '100%',
    height: '100%',
  },
  proVideoAttachedBanner: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  proVideoAttachedText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  proMediaOverlayActions: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    flexDirection: 'row',
    gap: 8,
  },
  proMediaActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  proMediaActionPillText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  proPublishCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 14,
    height: 48,
    shadowColor: '#EAB308',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 5,
  },

  publishBtnText: { color: '#09090B', fontWeight: '900', fontSize: 15 },

  headerProfile: { alignItems: 'center', marginBottom: 16, paddingHorizontal: 20 },
  avatarLarge: { width: 84, height: 84, borderRadius: 42, backgroundColor: '#18181B', borderWidth: 2, borderColor: '#EAB308', justifyContent: 'center', alignItems: 'center', marginBottom: 10, overflow: 'hidden' },
  avatarImage: { width: '100%', height: '100%' },
  avatarLargeText: { color: '#EAB308', fontSize: 32, fontWeight: 'bold' },
  profileName: { color: '#FAFAFA', fontSize: 20, fontWeight: '900' },
  sportsTagsRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, marginVertical: 8 },
  sportTagBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#18181B', borderWidth: 1, borderColor: '#EAB308', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  sportTagText: { color: '#EAB308', fontSize: 11, fontWeight: '700' },

  statsRow: { flexDirection: 'row', justifyContent: 'space-around', backgroundColor: '#18181B', borderRadius: 16, borderWidth: 1, borderColor: '#27272A', padding: 14, marginBottom: 16 },
  statBox: { alignItems: 'center' },
  statNumber: { color: '#EAB308', fontSize: 18, fontWeight: '900' },
  statLabel: { color: '#A1A1AA', fontSize: 12, marginTop: 2, fontWeight: '600' },

  profileFollowBtn: { backgroundColor: '#EAB308', borderRadius: 12, height: 44, justifyContent: 'center', alignItems: 'center' },
  profileFollowBtnText: { color: '#09090B', fontWeight: '900', fontSize: 13 },
  profileFollowingBtn: { backgroundColor: '#18181B', borderWidth: 1, borderColor: '#EAB308' },
  profileFollowingBtnText: { color: '#EAB308' },

  blockProfileBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', alignSelf: 'center', gap: 4, backgroundColor: '#18181B', borderWidth: 1, borderColor: '#EF4444', borderRadius: 8, height: 26, paddingHorizontal: 10 },
  blockProfileBtnText: { color: '#EF4444', fontWeight: '700', fontSize: 10 },

  postsSectionHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, gap: 6, borderTopWidth: 1, borderTopColor: '#27272A', paddingTop: 14 },
  sectionTitle: { color: '#FAFAFA', fontSize: 15, fontWeight: '700' },
  postsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 2 },
  postThumbnailBox: { width: (width * 0.85) / 3 - 4, height: (width * 0.85) / 3 - 4, backgroundColor: '#121215', borderRadius: 8, overflow: 'hidden' },
  postThumbnailImage: { width: '100%', height: '100%' },
  textPostThumbnail: { backgroundColor: '#18181B', justifyContent: 'center', alignItems: 'center', padding: 8 },
  postThumbnailText: { color: '#E4E4E7', fontSize: 10, lineHeight: 14, textAlign: 'center', marginTop: 5 },
  videoBadgeOverlay: { position: 'absolute', top: 6, right: 6, backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 10, width: 22, height: 22, justifyContent: 'center', alignItems: 'center' },
  emptyPostsBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 30, backgroundColor: '#18181B', borderRadius: 14, borderWidth: 1, borderColor: '#27272A' },
  emptyPostsText: { color: '#71717A', fontSize: 12, marginTop: 6 },

  privateAccountBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 40, paddingHorizontal: 20, backgroundColor: '#18181B', borderRadius: 16, borderWidth: 1, borderColor: '#27272A', marginTop: 10 },
  privateAccountTitle: { color: '#FAFAFA', fontSize: 16, fontWeight: 'bold', marginBottom: 6 },
  privateAccountText: { color: '#A1A1AA', fontSize: 12, textAlign: 'center', lineHeight: 18 },

  listItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#09090B', padding: 12, borderRadius: 14, marginBottom: 8, borderWidth: 1, borderColor: '#27272A' },
  listAvatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#18181B', justifyContent: 'center', alignItems: 'center', marginRight: 12, borderWidth: 1, borderColor: '#EAB308', overflow: 'hidden' },
  listName: { color: '#FAFAFA', fontSize: 14, fontWeight: '700' },
  listCity: { color: '#A1A1AA', fontSize: 11, marginTop: 2 },

  zoomedAvatarOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'center', alignItems: 'center' },
  closeZoomedBtn: { position: 'absolute', top: 50, right: 20, zIndex: 30, backgroundColor: '#121215', width: 36, height: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#27272A' },
  zoomedAvatarImage: { width: width * 0.9, height: width * 0.9, resizeMode: 'contain', borderRadius: 20 }
});