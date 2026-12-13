import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  Modal,
  TextInput,
  Alert,
  Image,
  ImageBackground,
  KeyboardAvoidingView,
  Platform,
  Animated,
  PanResponder,
  Vibration,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import { VideoView, useVideoPlayer } from 'expo-video';
import { setAudioModeAsync } from 'expo-audio';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Purchases from 'react-native-purchases';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  arrayUnion,
  arrayRemove,
  query,
  orderBy,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../../firebase';

const { width } = Dimensions.get('window');

type MessageReactions = { [emoji: string]: string[] };

type ReplyInfo = {
  messageId: string;
  senderId?: string;
  senderName: string;
  text: string;
  mediaType?: 'image' | 'video';
};

type ChatMessage = {
  id: string;
  senderId?: string;
  senderName?: string;
  text: string;
  imageUrl?: string;
  videoUrl?: string;
  mediaType?: 'image' | 'video';
  edited?: boolean;
  reactions?: MessageReactions;
  replyTo?: ReplyInfo | null;
  createdAt?: any;
};

type PendingMediaDraft = {
  uri: string;
  type: 'image' | 'video';
};

type LightboxMedia = {
  uri: string;
  type: 'image' | 'video';
  caption?: string;
  senderName?: string;
};

type UserProfile = {
  uid: string;
  name?: string;
  userName?: string;
  displayName?: string;
  city?: string;
  country?: string;
  age?: number;
  avatar?: string;
  sports?: string[];
  sport?: string;
  followers?: string[];
  following?: string[];
  pendingRequests?: string[];
  isVip?: boolean;
  isPrivate?: boolean;
  blockedUsers?: string[];
  themeMode?: 'dark' | 'light';
  notifications_chat?: boolean;
  notifications_likes?: boolean;
  notifications_follows?: boolean;
  notifications_matchActivity?: boolean;
  notifications_adminActions?: boolean;
  notifications_storiesPosts?: boolean;
};

type PostComment = {
  id: string;
  userId?: string;
  user: string;
  avatarUrl: string;
  text: string;
  createdAt?: any;
};

type UserPostSummary = {
  id: string;
  userId?: string;
  userName?: string;
  authorName?: string;
  userEmail?: string;
  imageUrl?: string;
  videoUrl?: string;
  caption?: string;
  text?: string;
  sport?: string;
  avatarUrl?: string;
  authorMeta?: string;
  mediaType?: 'image' | 'video';
  likesList?: string[];
  comments?: PostComment[];
  createdAt?: any;
};

type PinnedMessageInfo = {
  id: string;
  text: string;
  senderName: string;
  senderId?: string;
};

type PersonalConversationItem = {
  chatId: string;
  otherUid: string;
  otherUser: UserProfile;
  lastMessageText: string;
  lastUpdated?: any;
  pinnedMessage?: PinnedMessageInfo | null;
};

type CityGroupChat = {
  id: string;
  name: string;
  description?: string;
  avatar?: string;
  wallpaperUrl?: string;
  city: string;
  country?: string;
  sports?: string[];
  accessMode: 'public' | 'private';
  creatorId: string;
  admins: string[];
  members: string[];
  pendingRequests: string[];
  bannedUsers: string[];
  boostCount: number;
  boostContributors?: { [uid: string]: number };
  pinnedMessage?: PinnedMessageInfo | null;
  lastMessageText?: string;
  lastUpdated?: any;
  createdAt?: any;
};

type PaymentResult = {
  success: boolean;
  transactionId?: string;
  cancelled?: boolean;
  errorMessage?: string;
};

const MAX_PINNED_GROUPS = 3;

const SPORT_OPTIONS = [
  'Football⚽',
  'Basketball🏀',
  'Tennis🎾',
  'Cycling🚴',
  'Running🏃',
  'Fitness💪',
  'Swimming🏊',
];

const SENDER_NAME_PALETTE = [
  '#38BDF8',
  '#4ADE80',
  '#F472B6',
  '#FB923C',
  '#A78BFA',
  '#2DD4BF',
  '#FACC15',
  '#F87171',
];

const QUICK_EMOJIS = [
  '👍', '❤️', '😂', '🔥', '😮', '👏',
  '😍', '🥳', '😭', '😡', '🙏', '💯',
  '⚽', '🏆', '🤝', '🫡', '🤔', '😅',
  '🎉', '💪', '👀', '✨', '❤️‍🔥', '💔',
];

const BOOST_PACKAGES = [
  {
    id: 'b1',
    boosts: 1,
    priceLabel: '$1',
    priceNum: 1,
    label: '1 Boost',
    badge: 'Starter',
    accentColor: '#22C55E',
    perk: 'Push your group toward Stage 2 (BG & 25 members)',
  },
  {
    id: 'b3',
    boosts: 3,
    priceLabel: '$2',
    priceNum: 2,
    label: '3 Boosts',
    badge: 'Save $1',
    accentColor: '#4ADE80',
    perk: 'Fast boost toward Stage 2 Silver Pulse',
  },
  {
    id: 'b5',
    boosts: 5,
    priceLabel: '$3',
    priceNum: 3,
    label: '5 Boosts',
    badge: 'Save $2',
    accentColor: '#38BDF8',
    perk: 'Halfway boost toward Stage 2 (up to 25 members)',
  },
  {
    id: 'b10',
    boosts: 10,
    priceLabel: '$5',
    priceNum: 5,
    label: '10 Boosts',
    badge: 'Save $5',
    accentColor: '#A78BFA',
    perk: 'Unlocks Stage 2 immediately (Chat BG + 25 members)',
  },
  {
    id: 'b15',
    boosts: 15,
    priceLabel: '$10',
    priceNum: 10,
    label: '15 Boosts',
    badge: 'Popular • Save $5',
    accentColor: '#EAB308',
    perk: 'Unlocks Stage 2 & pushes deep into Stage 3 (50 members)',
  },
  {
    id: 'b50',
    boosts: 50,
    priceLabel: '$35',
    priceNum: 35,
    label: '50 Boosts',
    badge: 'Pro Pack • Save $15',
    accentColor: '#EC4899',
    perk: 'Unlocks Stage 4 Platinum Riot (up to 100 members)',
  },
  {
    id: 'b100',
    boosts: 100,
    priceLabel: '$75',
    priceNum: 75,
    label: '100 Boosts',
    badge: 'Whale Pack • Save $25',
    accentColor: '#F97316',
    perk: 'Unlocks Stage 5 Diamond Overdrive (up to 200 members)',
  },
];

const BOOST_STAGES = [
  {
    stage: 1,
    minBoosts: 0,
    nextThreshold: 10,
    maxMembers: 10,
    allowBackground: false,
    title: 'Stage 1 • City Starter',
    shortBadge: 'T1',
    color: '#A1A1AA',
    exposureSummary: 'Up to 10 members • Standard city listing.',
  },
  {
    stage: 2,
    minBoosts: 10,
    nextThreshold: 25,
    maxMembers: 25,
    allowBackground: true,
    title: 'Stage 2 • Silver Pulse',
    shortBadge: 'T2',
    color: '#22C55E',
    exposureSummary: 'Up to 25 members • Silver Pulse spotlight + chat BG.',
  },
  {
    stage: 3,
    minBoosts: 25,
    nextThreshold: 50,
    maxMembers: 50,
    allowBackground: true,
    title: 'Stage 3 • Gold Spotlight',
    shortBadge: 'T3',
    color: '#EAB308',
    exposureSummary: 'Up to 50 members • Gold spotlight.',
  },
  {
    stage: 4,
    minBoosts: 50,
    nextThreshold: 90,
    maxMembers: 100,
    allowBackground: true,
    title: 'Stage 4 • Platinum Riot',
    shortBadge: 'T4',
    color: '#C084FC',
    exposureSummary: 'Up to 100 members • High city visibility.',
  },
  {
    stage: 5,
    minBoosts: 90,
    nextThreshold: 150,
    maxMembers: 200,
    allowBackground: true,
    title: 'Stage 5 • Diamond Overdrive',
    shortBadge: 'T5',
    color: '#38BDF8',
    exposureSummary: 'Up to 200 members • Elite city promotion.',
  },
  {
    stage: 6,
    minBoosts: 150,
    nextThreshold: null,
    maxMembers: null as number | null,
    allowBackground: true,
    title: 'Stage 6 • Mythic Crown',
    shortBadge: 'T6',
    color: '#F97316',
    exposureSummary: 'Unlimited members • Top reach & full group perks.',
  },
];

const REVENUECAT_PRODUCT_IDS: Record<string, string> = {
  b1: 'group_boost_1',
  b3: 'group_boost_3',
  b5: 'group_boost_5',
  b10: 'group_boost_10',
  b15: 'group_boost_15',
  b50: 'group_boost_50',
  b100: 'group_boost_100',
};

const getMessagesTheme = (isLight: boolean) => ({
  isLight,
  bg: isLight ? '#F8FAFC' : '#09090B',
  surface: isLight ? '#FFFFFF' : '#121215',
  surfaceAlt: isLight ? '#F1F5F9' : '#18181B',
  surfaceDeep: isLight ? '#E2E8F0' : '#09090B',
  border: isLight ? '#E2E8F0' : '#27272A',
  borderSubtle: isLight ? '#CBD5E1' : '#1E1E24',
  text: isLight ? '#0F172A' : '#FAFAFA',
  textSecondary: isLight ? '#334155' : '#E4E4E7',
  textMuted: isLight ? '#64748B' : '#A1A1AA',
  textSubtle: isLight ? '#64748B' : '#71717A',
  accent: '#EAB308',
  accentText: '#09090B',
  overlay: isLight ? 'rgba(15,23,42,0.55)' : 'rgba(9,9,11,0.85)',
  centerOverlay: isLight ? 'rgba(15,23,42,0.55)' : 'rgba(9,9,11,0.85)',
  sheetBackdrop: isLight ? 'rgba(15,23,42,0.45)' : 'rgba(0,0,0,0.72)',
  pinnedBg: isLight ? '#FEF9C3' : '#181509',
  pinnedCardBg: isLight ? '#FFFDF2' : '#17150B',
});

const getBoostStageInfo = (boostCount: number) => {
  const safeCount = Math.max(0, boostCount || 0);
  let current = BOOST_STAGES[0];
  for (const st of BOOST_STAGES) {
    if (safeCount >= st.minBoosts) {
      current = st;
    }
  }

  const nextStage = BOOST_STAGES.find(s => s.stage === current.stage + 1) || null;
  let progressPercent = 100;
  let boostsToNext = 0;

  if (nextStage) {
    const span = nextStage.minBoosts - current.minBoosts;
    const intoSpan = safeCount - current.minBoosts;
    progressPercent = Math.max(0, Math.min(100, Math.round((intoSpan / span) * 100)));
    boostsToNext = Math.max(0, nextStage.minBoosts - safeCount);
  }

  return {
    current,
    nextStage,
    progressPercent,
    boostsToNext,
    maxMembers: current.maxMembers,
    maxMembersLabel: current.maxMembers === null ? 'Unlimited' : String(current.maxMembers),
    allowBackground: current.allowBackground,
  };
};

const getSenderNameColor = (seed?: string): string => {
  const value = (seed || 'player').trim();
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }
  return SENDER_NAME_PALETTE[hash % SENDER_NAME_PALETTE.length];
};

const normalizeCity = (rawCity?: string): string => {
  const cleaned = (rawCity || '')
    .replace(/[-–]?(yafo|יפו)$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return 'Netanya';
  const lower = cleaned.toLowerCase();
  if (cleaned.includes('נתניה') || lower.includes('netanya')) return 'Netanya';
  if (cleaned.includes('תל אביב') || lower.includes('tel aviv') || lower.includes('tel-aviv')) return 'Tel Aviv';
  if (cleaned.includes('חיפה') || lower.includes('haifa')) return 'Haifa';
  if (cleaned.includes('ראשון לציון') || lower.includes('rishon')) return 'Rishon LeZion';
  if (cleaned.includes('ירושלים') || lower.includes('jerusalem')) return 'Jerusalem';
  if (cleaned.includes('באר שבע') || lower.includes('beer sheva') || lower.includes('beersheva')) return 'Beer Sheva';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
};

const normalizeCountry = (rawCountry?: string): string => {
  const value = (rawCountry || '').trim();
  if (!value) return 'Israel';
  const lower = value.toLowerCase();
  if (value.includes('ישראל') || lower === 'il' || lower === 'israel') return 'Israel';
  if (lower === 'us' || lower === 'usa' || lower.includes('united states')) return 'United States';
  if (lower === 'uk' || lower.includes('united kingdom')) return 'United Kingdom';
  return value.charAt(0).toUpperCase() + value.slice(1);
};

const getDisplayName = (user?: Partial<UserProfile> | null): string => {
  if (!user) return 'Player';
  return (user.name || user.userName || user.displayName || 'Player').trim();
};

const formatTimeShort = (timestamp: any): string => {
  if (!timestamp) return '';
  try {
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    if (isNaN(date.getTime())) return '';
    const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
    if (diffSec < 60) return 'Now';
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h`;
    return date.toLocaleDateString([], { day: '2-digit', month: '2-digit' });
  } catch {
    return '';
  }
};

const getTimeAgo = (timestamp: any): string => {
  if (!timestamp) return 'Just now';
  try {
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    if (isNaN(date.getTime())) return 'Just now';
    const seconds = Math.floor((new Date().getTime() - date.getTime()) / 1000);

    let interval = seconds / 31536000;
    if (interval > 1) return `${Math.floor(interval)}y ago`;
    interval = seconds / 2592000;
    if (interval > 1) return `${Math.floor(interval)}mo ago`;
    interval = seconds / 86400;
    if (interval > 1) return `${Math.floor(interval)}d ago`;
    interval = seconds / 3600;
    if (interval > 1) return `${Math.floor(interval)}h ago`;
    interval = seconds / 60;
    if (interval > 1) return `${Math.floor(interval)}m ago`;
    return 'Just now';
  } catch {
    return 'Just now';
  }
};

const extractImageUrlFromText = (text?: string): string | null => {
  if (!text) return null;
  const match = text.match(/https?:\/\/\S+\.(?:png|jpe?g|webp|gif)(?:\?\S*)?/i);
  return match ? match[0] : null;
};

const isVideoFileExtension = (url?: string): boolean => {
  if (!url) return false;
  return /\.(?:mp4|mov|m4v|webm|3gp)(?:\?\S*)?$/i.test(url);
};

const resolveMessageMedia = (msg: ChatMessage): {
  imageUri: string | null;
  videoUri: string | null;
} => {
  if (msg.mediaType === 'image' && msg.imageUrl) {
    return { imageUri: msg.imageUrl, videoUri: null };
  }
  if (msg.mediaType === 'video' && msg.videoUrl) {
    return { imageUri: null, videoUri: msg.videoUrl };
  }
  if (msg.videoUrl) {
    return { imageUri: null, videoUri: msg.videoUrl };
  }
  if (msg.imageUrl) {
    if (isVideoFileExtension(msg.imageUrl)) {
      return { imageUri: null, videoUri: msg.imageUrl };
    }
    return { imageUri: msg.imageUrl, videoUri: null };
  }
  const textImg = extractImageUrlFromText(msg.text);
  if (textImg) {
    return { imageUri: textImg, videoUri: null };
  }
  return { imageUri: null, videoUri: null };
};

const resolvePostMedia = (post: UserPostSummary): {
  uri: string | null;
  type: 'image' | 'video';
} => {
  if (post.videoUrl) {
    return { uri: post.videoUrl, type: 'video' };
  }
  if (post.mediaType === 'video' && post.imageUrl) {
    return { uri: post.imageUrl, type: 'video' };
  }
  if (post.imageUrl) {
    if (isVideoFileExtension(post.imageUrl)) {
      return { uri: post.imageUrl, type: 'video' };
    }
    return { uri: post.imageUrl, type: 'image' };
  }
  const fromText = extractImageUrlFromText(post.caption || post.text);
  if (fromText) {
    return { uri: fromText, type: 'image' };
  }
  return { uri: null, type: 'image' };
};

const processBoostPayment = async (
  pkg: (typeof BOOST_PACKAGES)[number],
  group: CityGroupChat,
  userId: string
): Promise<PaymentResult> => {
  try {
    if (!userId || !group?.id || pkg.priceNum <= 0) {
      return { success: false, errorMessage: 'Invalid payment details.' };
    }

    const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
    if (Platform.OS === 'web' || isExpoGo) {
      return {
        success: true,
        transactionId: `mock_boost_${pkg.id}_${Date.now()}`,
      };
    }

    const productIdentifier = REVENUECAT_PRODUCT_IDS[pkg.id] || pkg.id;
    const offerings = await Purchases.getOfferings();
    const packageToPurchase = offerings.current?.availablePackages.find(
      p => p.product.identifier === productIdentifier
    );

    if (!packageToPurchase) {
      return {
        success: false,
        errorMessage: `Boost package "${productIdentifier}" is not available in current store offerings.`,
      };
    }

    const { customerInfo } = await Purchases.purchasePackage(packageToPurchase);
    if (!customerInfo) {
      return { success: false, errorMessage: 'Could not verify purchase.' };
    }

    return {
      success: true,
      transactionId:
        customerInfo.latestExpirationDate || `rc_boost_${pkg.id}_${Date.now()}`,
    };
  } catch (err: any) {
    if (err?.userCancelled) {
      return { success: false, cancelled: true };
    }
    return {
      success: false,
      errorMessage: err?.message || 'Payment failed.',
    };
  }
};

function ChatVideoPreview({
  uri,
  style,
  styles,
  onLongPress,
  onPress,
}: {
  uri: string;
  style: any;
  styles: ReturnType<typeof createStyles>;
  onLongPress?: () => void;
  onPress?: () => void;
}) {
  const previewPlayer = useVideoPlayer(uri, p => {
    p.loop = false;
    p.muted = true;
    p.volume = 0;
  });

  useEffect(() => {
    try {
      previewPlayer.pause();
      previewPlayer.muted = true;
      previewPlayer.currentTime = 0;
    } catch {}

    return () => {
      try {
        previewPlayer.pause();
        previewPlayer.muted = true;
      } catch {}
    };
  }, [previewPlayer, uri]);

  return (
    <TouchableOpacity
      activeOpacity={0.88}
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={260}
      style={[style, styles.videoPreviewCard]}
    >
      <VideoView
        player={previewPlayer}
        style={StyleSheet.absoluteFill}
        nativeControls={false}
        contentFit="cover"
      />
      <View style={styles.videoPlayCircle}>
        <Ionicons name="play" size={20} color="#09090B" />
      </View>
    </TouchableOpacity>
  );
}

function ProfileVideoThumbnail({ uri, style }: { uri: string; style: any }) {
  const player = useVideoPlayer(uri, p => {
    p.loop = false;
    p.staysActiveInBackground = false;
    p.muted = true;
  });

  useEffect(() => {
    try {
      player.pause();
      player.muted = true;
      player.currentTime = 0;
    } catch {}

    return () => {
      try {
        player.pause();
        player.muted = true;
      } catch {}
    };
  }, [player]);

  return (
    <VideoView
      style={style}
      player={player}
      nativeControls={false}
      contentFit="cover"
    />
  );
}

function PostVideoPlayer({
  uri,
  isPaused,
  style,
}: {
  uri: string;
  isPaused: boolean;
  style: any;
}) {
  const player = useVideoPlayer(uri, p => {
    p.loop = true;
    p.staysActiveInBackground = false;
    p.muted = false;
    if (!isPaused) {
      try {
        p.play();
      } catch {}
    }
  });

  useEffect(() => {
    try {
      if (isPaused) {
        player.pause();
      } else {
        player.play();
      }
    } catch {}
  }, [isPaused, player]);

  useEffect(() => {
    return () => {
      try {
        player.pause();
      } catch {}
    };
  }, [player]);

  return (
    <VideoView
      style={style}
      player={player}
      nativeControls={true}
      contentFit="cover"
    />
  );
}

function FullscreenMediaPlayer({
  uri,
  styles,
}: {
  uri: string;
  styles: ReturnType<typeof createStyles>;
}) {
  const player = useVideoPlayer(uri, p => {
    p.loop = false;
    p.muted = false;
    p.volume = 1.0;
  });

  useEffect(() => {
    try {
      player.play();
    } catch {}
    return () => {
      try {
        player.pause();
        player.muted = true;
      } catch {}
    };
  }, [player, uri]);

  return (
    <VideoView
      player={player}
      style={styles.lightboxVideo}
      nativeControls
      contentFit="contain"
    />
  );
}

function SwipeableMessageBubble({
  isMe,
  canReply = true,
  styles,
  onTriggerReply,
  onLayout,
  children,
}: {
  isMe: boolean;
  canReply?: boolean;
  styles: ReturnType<typeof createStyles>;
  onTriggerReply: () => void;
  onLayout?: (e: any) => void;
  children: React.ReactNode;
}) {
  const translateX = useRef(new Animated.Value(0)).current;
  const triggeredRef = useRef(false);
  const mountedRef = useRef(true);
  const onTriggerReplyRef = useRef(onTriggerReply);
  const canReplyRef = useRef(canReply);

  useEffect(() => {
    onTriggerReplyRef.current = onTriggerReply;
    canReplyRef.current = canReply;
  }, [onTriggerReply, canReply]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      translateX.stopAnimation();
    };
  }, [translateX]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onStartShouldSetPanResponderCapture: () => false,
        onMoveShouldSetPanResponder: (_, gesture) =>
          mountedRef.current &&
          canReplyRef.current &&
          Math.abs(gesture.dx) > 20 &&
          Math.abs(gesture.dx) > Math.abs(gesture.dy) * 2.0,
        onMoveShouldSetPanResponderCapture: (_, gesture) =>
          mountedRef.current &&
          canReplyRef.current &&
          Math.abs(gesture.dx) > 26 &&
          Math.abs(gesture.dx) > Math.abs(gesture.dy) * 2.4,
        onPanResponderGrant: () => {
          triggeredRef.current = false;
          translateX.stopAnimation();
        },
        onPanResponderMove: (_, gesture) => {
          if (!mountedRef.current || !canReplyRef.current) return;
          const clampedDx = Math.max(-72, Math.min(72, gesture.dx));
          translateX.setValue(clampedDx);
          if (Math.abs(clampedDx) >= 50 && !triggeredRef.current) {
            triggeredRef.current = true;
            try {
              Vibration.vibrate(10);
            } catch {}
          }
        },
        onPanResponderRelease: (_, gesture) => {
          if (!mountedRef.current) return;
          const shouldReply = canReplyRef.current && Math.abs(gesture.dx) >= 50;
          translateX.setValue(0);
          if (shouldReply) {
            onTriggerReplyRef.current();
          }
        },
        onPanResponderTerminate: () => {
          if (!mountedRef.current) return;
          translateX.setValue(0);
        },
      }),
    [translateX]
  );

  const leftIconOpacity = translateX.interpolate({
    inputRange: [14, 50],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  const rightIconOpacity = translateX.interpolate({
    inputRange: [-50, -14],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  return (
    <View
      onLayout={onLayout}
      style={[styles.swipeWrapper, isMe ? styles.bubbleRight : styles.bubbleLeft]}
    >
      {canReply && (
        <Animated.View style={[styles.swipeReplyIconLeft, { opacity: leftIconOpacity }]}>
          <Ionicons name="arrow-undo" size={16} color="#09090B" />
        </Animated.View>
      )}

      {canReply && (
        <Animated.View style={[styles.swipeReplyIconRight, { opacity: rightIconOpacity }]}>
          <Ionicons name="arrow-undo" size={16} color="#09090B" />
        </Animated.View>
      )}

      <Animated.View
        {...panResponder.panHandlers}
        style={[
          styles.swipeAnimatedBubble,
          isMe ? styles.bubbleRight : styles.bubbleLeft,
          { transform: [{ translateX }] },
        ]}
      >
        {children}
      </Animated.View>
    </View>
  );
}

export default function MessagesScreen() {
  const insets = useSafeAreaInsets();
  const topSafePadding = Math.max(insets.top + 8, Platform.OS === 'ios' ? 50 : 24);
  const roomTopSafePadding = Math.max(insets.top + 6, Platform.OS === 'ios' ? 46 : 18);

  const [isLightMode, setIsLightMode] = useState(false);
  const theme = useMemo(() => getMessagesTheme(isLightMode), [isLightMode]);
  const styles = useMemo(
    () => createStyles(theme, topSafePadding, roomTopSafePadding),
    [theme, topSafePadding, roomTopSafePadding]
  );

  const [activeTab, setActiveTab] = useState<'personal' | 'groups' | 'leaderboard'>('personal');
  const [currentUserId, setCurrentUserId] = useState('');
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [allPosts, setAllPosts] = useState<UserPostSummary[]>([]);
  const [blockedUsers, setBlockedUsers] = useState<string[]>([]);
  const [userCity, setUserCity] = useState('Netanya');
  const [userCountry, setUserCountry] = useState('Israel');

  const [localPersonalWallpapers, setLocalPersonalWallpapers] = useState<{ [chatId: string]: string }>({});

  const [leaderboardScope, setLeaderboardScope] = useState<'all' | 'country' | 'city'>('country');
  const [leaderboardSortBy, setLeaderboardSortBy] = useState<'reach' | 'boost' | 'members'>('reach');

  const [personalSearch, setPersonalSearch] = useState('');
  const [groupSearch, setGroupSearch] = useState('');
  const [groupSearchSports, setGroupSearchSports] = useState<string[]>(['All Sports']);
  const [groupFilterPanelOpen, setGroupFilterPanelOpen] = useState(false);

  const [rawPersonalChats, setRawPersonalChats] = useState<
    Array<{
      chatId: string;
      otherUid: string;
      lastMessageText: string;
      lastUpdated?: any;
      pinnedMessage?: PinnedMessageInfo | null;
    }>
  >([]);
  const [cityGroups, setCityGroups] = useState<CityGroupChat[]>([]);
  const [pinnedGroupIds, setPinnedGroupIds] = useState<string[]>([]);

  const [newChatModalVisible, setNewChatModalVisible] = useState(false);
  const [newChatSearch, setNewChatSearch] = useState('');

  const [activePersonalUser, setActivePersonalUser] = useState<UserProfile | null>(null);
  const [inRoomProfileUser, setInRoomProfileUser] = useState<UserProfile | null>(null);
  const [inRoomFollowersListMode, setInRoomFollowersListMode] = useState<'followers' | 'following' | null>(null);
  const [inRoomPostDetail, setInRoomPostDetail] = useState<UserPostSummary | null>(null);
  const [inRoomCommentsPost, setInRoomCommentsPost] = useState<UserPostSummary | null>(null);
  const [inRoomLightboxMedia, setInRoomLightboxMedia] = useState<LightboxMedia | null>(null);
  const [personalMessages, setPersonalMessages] = useState<ChatMessage[]>([]);
  const [personalMessageInput, setPersonalMessageInput] = useState('');
  const [personalReplyTarget, setPersonalReplyTarget] = useState<ReplyInfo | null>(null);
  const [pendingPersonalMedia, setPendingPersonalMedia] = useState<PendingMediaDraft | null>(null);
  const [sendingPersonalMedia, setSendingPersonalMedia] = useState(false);
  const [personalSettingsVisible, setPersonalSettingsVisible] = useState(false);
  const [personalSettingsSection, setPersonalSettingsSection] = useState<'wall' | 'media'>('wall');
  const personalScrollRef = useRef<any>(null);
  const personalMessageOffsetsRef = useRef<{ [msgId: string]: number }>({});
  const [highlightedPersonalMsgId, setHighlightedPersonalMsgId] = useState<string | null>(null);

  const [createGroupModalVisible, setCreateGroupModalVisible] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupDesc, setNewGroupDesc] = useState('');
  const [newGroupSports, setNewGroupSports] = useState<string[]>(['All Sports']);
  const [newGroupAccess, setNewGroupAccess] = useState<'public' | 'private'>('public');
  const [creatingGroup, setCreatingGroup] = useState(false);

  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [rawGroupMessages, setRawGroupMessages] = useState<ChatMessage[]>([]);
  const [groupMessageInput, setGroupMessageInput] = useState('');
  const [groupReplyTarget, setGroupReplyTarget] = useState<ReplyInfo | null>(null);
  const [pendingGroupMedia, setPendingGroupMedia] = useState<PendingMediaDraft | null>(null);
  const [sendingGroupMedia, setSendingGroupMedia] = useState(false);
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(null);
  const messageOffsetsRef = useRef<{ [msgId: string]: number }>({});

  const [groupSettingsModalVisible, setGroupSettingsModalVisible] = useState(false);
  const [groupSettingsSection, setGroupSettingsSection] = useState<'overview' | 'boost' | 'media' | 'members'>('overview');
  const [editGroupNameInput, setEditGroupNameInput] = useState('');
  const [editGroupDescInput, setEditGroupDescInput] = useState('');
  const [savingGroupInfo, setSavingGroupInfo] = useState(false);
  const [purchasingBoost, setPurchasingBoost] = useState(false);
  const [leavingOrClosingGroup, setLeavingOrClosingGroup] = useState(false);

  const [profileModalUser, setProfileModalUser] = useState<UserProfile | null>(null);
  const [targetActiveModalList, setTargetActiveModalList] = useState<'followers' | 'following' | null>(null);
  const [selectedPostModal, setSelectedPostModal] = useState<UserPostSummary | null>(null);
  const [commentsModalPost, setCommentsModalPost] = useState<UserPostSummary | null>(null);
  const [modalCommentInput, setModalCommentInput] = useState('');
  const [lightboxMedia, setLightboxMedia] = useState<LightboxMedia | null>(null);

  const [messageActionSheet, setMessageActionSheet] = useState<{
    scope: 'personal' | 'group';
    chatId?: string;
    group?: CityGroupChat;
    message: ChatMessage;
  } | null>(null);

  const [editingMessageTarget, setEditingMessageTarget] = useState<{
    scope: 'personal' | 'group';
    chatId?: string;
    groupId?: string;
    messageId: string;
    text: string;
  } | null>(null);
  const [editMessageDraft, setEditMessageDraft] = useState('');

  const groupScrollRef = useRef<any>(null);
  const overlayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const usersMap = useMemo(() => {
    const map = new Map<string, UserProfile>();
    allUsers.forEach(u => {
      if (u.uid) map.set(u.uid, u);
    });
    return map;
  }, [allUsers]);

  const activeGroup = useMemo(
    () => cityGroups.find(g => g.id === activeGroupId) || null,
    [cityGroups, activeGroupId]
  );
  const settingsGroup = activeGroup;
  const activeGroupWallpaper = activeGroup?.wallpaperUrl;
  const activeGroupStageInfo = useMemo(
    () => getBoostStageInfo(activeGroup?.boostCount || 0),
    [activeGroup?.boostCount]
  );
  const isSportFilterActive = !groupSearchSports.includes('All Sports');

  const personalChatId =
    currentUserId && activePersonalUser
      ? [currentUserId, activePersonalUser.uid].sort().join('_')
      : undefined;

  const isBlockedBidirectional = useCallback(
    (otherUid?: string, otherUserName?: string): boolean => {
      const cleanName = (otherUserName || '').trim().toLowerCase();
      let otherObj = otherUid ? usersMap.get(otherUid) : undefined;
      if (!otherObj && cleanName) {
        for (const u of usersMap.values()) {
          if (getDisplayName(u).trim().toLowerCase() === cleanName) {
            otherObj = u;
            break;
          }
        }
      }
      const resolvedUid = otherObj?.uid || otherUid;
      if (!resolvedUid || resolvedUid === currentUserId) return false;

      const iBlocked = blockedUsers.includes(resolvedUid);
      const theyBlocked =
        Array.isArray(otherObj?.blockedUsers) && currentUserId
          ? otherObj.blockedUsers.includes(currentUserId)
          : false;
      return iBlocked || theyBlocked;
    },
    [currentUserId, usersMap, blockedUsers]
  );

  const personalConversations: PersonalConversationItem[] = useMemo(() => {
    const items: PersonalConversationItem[] = [];
    for (const raw of rawPersonalChats) {
      if (isBlockedBidirectional(raw.otherUid)) continue;
      const otherUser = usersMap.get(raw.otherUid) || {
        uid: raw.otherUid,
        name: raw.otherUid,
        city: userCity,
      };
      items.push({
        chatId: raw.chatId,
        otherUid: raw.otherUid,
        otherUser,
        lastMessageText: raw.lastMessageText,
        lastUpdated: raw.lastUpdated,
        pinnedMessage: raw.pinnedMessage,
      });
    }
    return items;
  }, [rawPersonalChats, userCity, isBlockedBidirectional, usersMap]);

  const groupMessages: ChatMessage[] = useMemo(() => {
    return rawGroupMessages.filter(m => !isBlockedBidirectional(m.senderId));
  }, [rawGroupMessages, isBlockedBidirectional]);

  const activePersonalConv = useMemo(
    () => personalConversations.find(c => c.chatId === personalChatId) || null,
    [personalConversations, personalChatId]
  );

  useEffect(() => {
    return () => {
      if (overlayTimerRef.current) {
        clearTimeout(overlayTimerRef.current);
      }
      if (scrollTimerRef.current) {
        clearTimeout(scrollTimerRef.current);
      }
    };
  }, []);

  const clearAllTransientOverlays = useCallback(() => {
    if (overlayTimerRef.current) {
      clearTimeout(overlayTimerRef.current);
      overlayTimerRef.current = null;
    }
    setMessageActionSheet(null);
    setEditingMessageTarget(null);
    setEditMessageDraft('');
    setSelectedPostModal(null);
    setCommentsModalPost(null);
    setTargetActiveModalList(null);
    setLightboxMedia(null);
    setInRoomProfileUser(null);
    setInRoomFollowersListMode(null);
    setInRoomPostDetail(null);
    setInRoomCommentsPost(null);
    setInRoomLightboxMedia(null);
  }, []);

  const closeAllChatRooms = useCallback(() => {
    if (scrollTimerRef.current) {
      clearTimeout(scrollTimerRef.current);
      scrollTimerRef.current = null;
    }
    clearAllTransientOverlays();
    setPersonalSettingsVisible(false);
    setGroupSettingsModalVisible(false);
    setNewChatModalVisible(false);
    setNewChatSearch('');
    setPendingPersonalMedia(null);
    setPendingGroupMedia(null);
    setPersonalReplyTarget(null);
    setGroupReplyTarget(null);
    setActivePersonalUser(null);
    setActiveGroupId(null);
  }, [clearAllTransientOverlays]);

  const buildReplyPayload = useCallback(
    (msg: ChatMessage, fallbackSenderName: string): ReplyInfo => {
      const { imageUri, videoUri } = resolveMessageMedia(msg);
      const mediaType: 'image' | 'video' | undefined = videoUri
        ? 'video'
        : imageUri
        ? 'image'
        : undefined;
      const summaryText =
        msg.text?.trim() ||
        (mediaType === 'video' ? '🎬 Video' : mediaType === 'image' ? '🖼️ Photo' : 'Message');

      return {
        messageId: msg.id,
        senderId: msg.senderId,
        senderName:
          msg.senderId === currentUserId
            ? getDisplayName(currentUser)
            : msg.senderName || fallbackSenderName,
        text: summaryText,
        ...(mediaType ? { mediaType } : {}),
      };
    },
    [currentUserId, currentUser]
  );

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
          setIsLightMode(prev => {
            const next = savedTheme === 'light';
            return prev !== next ? next : prev;
          });
        }
        if (savedEmail) {
          const uid = savedEmail.toLowerCase().replace(/[^a-z0-9]/g, '_');
          setCurrentUserId(prev => (prev !== uid ? uid : prev));
        }
      } catch (e) {
        console.error('Error syncing theme in Messages:', e);
      }
    };

    syncSavedThemeAndUser();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: false,
      interruptionMode: 'mixWithOthers',
    }).catch(() => {});
  }, []);

  const toggleSportInMultiSelect = (
    currentSelection: string[],
    sport: string,
    setter: React.Dispatch<React.SetStateAction<string[]>>
  ) => {
    if (sport === 'All Sports') {
      setter(['All Sports']);
      return;
    }
    const withoutAll = currentSelection.filter(s => s !== 'All Sports');
    if (withoutAll.includes(sport)) {
      const next = withoutAll.filter(s => s !== sport);
      setter(next.length > 0 ? next : ['All Sports']);
    } else {
      setter([...withoutAll, sport]);
    }
  };

  const persistPinnedGroups = useCallback(
    async (nextPins: string[]) => {
      const capped = nextPins.slice(0, MAX_PINNED_GROUPS);
      setPinnedGroupIds(capped);
      if (currentUserId) {
        try {
          await AsyncStorage.setItem(`@pinned_city_groups_${currentUserId}`, JSON.stringify(capped));
        } catch (e) {
          console.error('Error saving pinned groups:', e);
        }
      }
    },
    [currentUserId]
  );

  const persistLocalPersonalWallpaper = useCallback(
    async (chatId: string, uri: string) => {
      setLocalPersonalWallpapers(prev => {
        const next = { ...prev };
        if (uri) {
          next[chatId] = uri;
        } else {
          delete next[chatId];
        }
        if (currentUserId) {
          AsyncStorage.setItem(
            `@personal_chat_wallpapers_${currentUserId}`,
            JSON.stringify(next)
          ).catch(() => {});
        }
        return next;
      });
    },
    [currentUserId]
  );

  const sendExpoPushNotification = useCallback(
    async (targetUserId: string, title: string, body: string, data?: any) => {
      try {
        const userSnap = await getDoc(doc(db, 'users', targetUserId));
        if (!userSnap.exists()) return;

        const userData = userSnap.data() as any;
        const pushToken = userData?.pushToken || userData?.expoPushToken;

        if (!pushToken || typeof pushToken !== 'string' || !pushToken.startsWith('ExponentPushToken[')) {
          return;
        }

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
            title,
            body,
            data: data || {},
          }),
        });
      } catch (error) {
        console.error('Error sending Expo push notification:', error);
      }
    },
    []
  );

  const sendSyncedNotification = useCallback(
    async (
      recipientUid: string,
      payload: {
        type: string;
        message: string;
        status?: string;
        groupId?: string;
        postId?: string;
      },
      prefKey?: 'chat' | 'likes' | 'follows' | 'matchActivity' | 'adminActions' | 'storiesPosts'
    ) => {
      if (!currentUserId || !recipientUid || recipientUid === currentUserId) return;
      if (isBlockedBidirectional(recipientUid)) return;

      const recipientObj = usersMap.get(recipientUid);
      if (prefKey && recipientObj && recipientObj[`notifications_${prefKey}`] === false) {
        return;
      }

      try {
        await addDoc(collection(db, 'users', recipientUid, 'notifications'), {
          senderUid: currentUserId,
          senderName: getDisplayName(currentUser),
          type: payload.type,
          message: payload.message,
          status: payload.status || 'unread',
          ...(payload.groupId ? { groupId: payload.groupId } : {}),
          ...(payload.postId ? { postId: payload.postId } : {}),
          createdAt: serverTimestamp(),
        });

        await sendExpoPushNotification(
          recipientUid,
          'World Sports • Activity',
          payload.message,
          {
            type: payload.type,
            senderUid: currentUserId,
            ...(payload.groupId ? { groupId: payload.groupId } : {}),
            ...(payload.postId ? { postId: payload.postId } : {}),
          }
        );
      } catch (e) {
        console.error('Error sending synced notification:', e);
      }
    },
    [currentUserId, currentUser, isBlockedBidirectional, sendExpoPushNotification, usersMap]
  );

  useEffect(() => {
    let isMounted = true;
    let unsubUser: (() => void) | undefined;
    let liveDetectedCity = false;

    (async () => {
      try {
        if (currentUserId) {
          const savedPinsRaw = await AsyncStorage.getItem(`@pinned_city_groups_${currentUserId}`);
          if (!isMounted) return;
          if (savedPinsRaw) {
            const parsedPins = JSON.parse(savedPinsRaw);
            if (Array.isArray(parsedPins)) {
              setPinnedGroupIds(parsedPins.slice(0, MAX_PINNED_GROUPS));
            }
          }

          const savedWallsRaw = await AsyncStorage.getItem(`@personal_chat_wallpapers_${currentUserId}`);
          if (!isMounted) return;
          if (savedWallsRaw) {
            const parsedWalls = JSON.parse(savedWallsRaw);
            if (parsedWalls && typeof parsedWalls === 'object') {
              setLocalPersonalWallpapers(parsedWalls);
            }
          }

          unsubUser = onSnapshot(doc(db, 'users', currentUserId), snap => {
            if (!isMounted) return;
            if (snap.exists()) {
              const data = { uid: snap.id, ...(snap.data() as Omit<UserProfile, 'uid'>) };
              setCurrentUser(data);
              setBlockedUsers(Array.isArray(data.blockedUsers) ? data.blockedUsers : []);

              if (data.themeMode === 'light' || data.themeMode === 'dark') {
                setIsLightMode(data.themeMode === 'light');
                AsyncStorage.setItem('@world_sports_theme_mode', data.themeMode).catch(() => {});
              }

              if (data.country) {
                const normCountry = normalizeCountry(data.country);
                setUserCountry(normCountry);
              }
              if (!liveDetectedCity && data.city) {
                setUserCity(normalizeCity(data.city));
              }
            }
          });
        }

        const { status } = await Location.requestForegroundPermissionsAsync();
        if (!isMounted || status !== 'granted') return;

        const loc = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        if (!isMounted) return;

        const geo = await Location.reverseGeocodeAsync({
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
        });
        if (!isMounted) return;

        if (geo.length > 0) {
          const rawDetected = geo[0].city || geo[0].subregion || '';
          if (rawDetected) {
            liveDetectedCity = true;
            setUserCity(normalizeCity(rawDetected));
          }
          if (geo[0].country) {
            const normGeoCountry = normalizeCountry(geo[0].country);
            setUserCountry(normGeoCountry);
          }
        }
      } catch (e) {
        console.error('Error initializing MessagesScreen:', e);
      }
    })();

    return () => {
      isMounted = false;
      if (unsubUser) unsubUser();
    };
  }, [currentUserId]);

  useEffect(() => {
    const unsubUsers = onSnapshot(collection(db, 'users'), snap => {
      const list: UserProfile[] = snap.docs.map(d => ({
        uid: d.id,
        ...(d.data() as Omit<UserProfile, 'uid'>),
      }));
      setAllUsers(list);
    });
    return () => unsubUsers();
  }, []);

  useEffect(() => {
    const unsubPosts = onSnapshot(collection(db, 'posts'), snap => {
      const list: UserPostSummary[] = snap.docs.map(d => ({
        id: d.id,
        ...(d.data() as any),
      }));
      setAllPosts(list);
    });
    return () => unsubPosts();
  }, []);

  useEffect(() => {
    if (!currentUserId) {
      setRawPersonalChats([]);
      return;
    }

    const qChats = query(collection(db, 'chats'), orderBy('lastUpdated', 'desc'));

    const unsubChats = onSnapshot(qChats, snap => {
      const items: Array<{
        chatId: string;
        otherUid: string;
        lastMessageText: string;
        lastUpdated?: any;
        pinnedMessage?: PinnedMessageInfo | null;
      }> = [];
      const seenOtherUids = new Set<string>();

      snap.docs.forEach(docSnap => {
        const data = docSnap.data();
        const participants: string[] = Array.isArray(data.participants) ? data.participants : [];
        if (!participants.includes(currentUserId)) return;

        const otherUid = participants.find(p => p !== currentUserId);
        if (!otherUid || seenOtherUids.has(otherUid)) return;

        seenOtherUids.add(otherUid);
        items.push({
          chatId: docSnap.id,
          otherUid,
          lastMessageText: data.lastMessageText || 'Start chatting...',
          lastUpdated: data.lastUpdated,
          pinnedMessage: data.pinnedMessage || null,
        });
      });

      setRawPersonalChats(items);
    });

    return () => unsubChats();
  }, [currentUserId]);

  useEffect(() => {
    const qGroups = query(collection(db, 'cityGroups'), orderBy('lastUpdated', 'desc'));
    const unsubGroups = onSnapshot(qGroups, snap => {
      const list: CityGroupChat[] = snap.docs.map(d => {
        const raw = d.data() as any;
        return {
          id: d.id,
          name: raw.name || 'City Group',
          description: raw.description || '',
          avatar: raw.avatar || '',
          wallpaperUrl: raw.wallpaperUrl || '',
          city: normalizeCity(raw.city),
          country: normalizeCountry(raw.country),
          sports: Array.isArray(raw.sports) && raw.sports.length > 0 ? raw.sports : ['All Sports'],
          accessMode: raw.accessMode === 'private' ? 'private' : 'public',
          creatorId: raw.creatorId || '',
          admins: Array.isArray(raw.admins) ? raw.admins : raw.creatorId ? [raw.creatorId] : [],
          members: Array.isArray(raw.members) ? raw.members : [],
          pendingRequests: Array.isArray(raw.pendingRequests) ? raw.pendingRequests : [],
          bannedUsers: Array.isArray(raw.bannedUsers) ? raw.bannedUsers : [],
          boostCount: typeof raw.boostCount === 'number' ? raw.boostCount : 0,
          boostContributors:
            raw.boostContributors && typeof raw.boostContributors === 'object' ? raw.boostContributors : {},
          pinnedMessage: raw.pinnedMessage || null,
          lastMessageText: raw.lastMessageText || '',
          lastUpdated: raw.lastUpdated,
          createdAt: raw.createdAt,
        };
      });
      setCityGroups(list);
    });

    return () => unsubGroups();
  }, []);

  useEffect(() => {
    if (!currentUserId || !activePersonalUser) {
      setPersonalMessages([]);
      return;
    }

    const chatId = [currentUserId, activePersonalUser.uid].sort().join('_');
    const qMsgs = query(
      collection(db, 'chats', chatId, 'messages'),
      orderBy('createdAt', 'asc')
    );

    const unsubMsgs = onSnapshot(qMsgs, snap => {
      const msgs: ChatMessage[] = snap.docs.map(d => ({
        id: d.id,
        ...(d.data() as any),
      }));
      setPersonalMessages(msgs);
      if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
      scrollTimerRef.current = setTimeout(() => {
        (personalScrollRef.current as any)?.scrollToEnd({ animated: true });
      }, 90);
    });

    return () => {
      unsubMsgs();
      if (scrollTimerRef.current) {
        clearTimeout(scrollTimerRef.current);
        scrollTimerRef.current = null;
      }
    };
  }, [currentUserId, activePersonalUser]);

  useEffect(() => {
    if (!activeGroupId) {
      setRawGroupMessages([]);
      return;
    }

    const qGroupMsgs = query(
      collection(db, 'cityGroups', activeGroupId, 'messages'),
      orderBy('createdAt', 'asc')
    );

    const unsubGroupMsgs = onSnapshot(qGroupMsgs, snap => {
      const msgs: ChatMessage[] = snap.docs.map(d => ({
        id: d.id,
        ...(d.data() as any),
      }));
      setRawGroupMessages(msgs);
      if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
      scrollTimerRef.current = setTimeout(() => {
        (groupScrollRef.current as any)?.scrollToEnd({ animated: true });
      }, 90);
    });

    return () => {
      unsubGroupMsgs();
      if (scrollTimerRef.current) {
        clearTimeout(scrollTimerRef.current);
        scrollTimerRef.current = null;
      }
    };
  }, [activeGroupId]);

  const isCurrentUserGroupCreator = useCallback(
    (group: CityGroupChat | null): boolean => {
      if (!group || !currentUserId) return false;
      return group.creatorId === currentUserId;
    },
    [currentUserId]
  );

  const isCurrentUserGroupAdmin = useCallback(
    (group: CityGroupChat | null): boolean => {
      if (!group || !currentUserId) return false;
      return group.admins.includes(currentUserId) || group.creatorId === currentUserId;
    },
    [currentUserId]
  );

  const isCurrentUserGroupMember = useCallback(
    (group: CityGroupChat | null): boolean => {
      if (!group || !currentUserId) return false;
      if (group.bannedUsers?.includes(currentUserId)) return false;
      return group.members.includes(currentUserId) || group.admins.includes(currentUserId);
    },
    [currentUserId]
  );

  const resolveProfileObject = useCallback(
    (targetUid?: string, fallbackName?: string): UserProfile | null => {
      const cleanName = (fallbackName || '').trim().toLowerCase();
      if (!targetUid && !cleanName) return null;

      let found: UserProfile | undefined = targetUid ? usersMap.get(targetUid) : undefined;
      if (!found && cleanName) {
        for (const u of usersMap.values()) {
          if (getDisplayName(u).trim().toLowerCase() === cleanName) {
            found = u;
            break;
          }
        }
      }

      return (
        found || {
          uid: targetUid || cleanName,
          name: fallbackName || targetUid || 'Player',
          city: userCity,
          country: userCountry,
          sports: ['Football'],
          followers: [],
          following: [],
          pendingRequests: [],
        }
      );
    },
    [usersMap, userCity, userCountry]
  );

  const handleOpenUserProfile = useCallback(
    (targetUid?: string, fallbackName?: string) => {
      const resolvedProfile = resolveProfileObject(targetUid, fallbackName);
      if (!resolvedProfile) return;

      if (overlayTimerRef.current) {
        clearTimeout(overlayTimerRef.current);
        overlayTimerRef.current = null;
      }

      clearAllTransientOverlays();
      setPersonalSettingsVisible(false);
      setGroupSettingsModalVisible(false);
      setPendingPersonalMedia(null);
      setPendingGroupMedia(null);
      setPersonalReplyTarget(null);
      setGroupReplyTarget(null);

      // בתוך חדר צ'אט פעיל מציגים תצוגת פרופיל פנימית ללא Modal מקונן כדי למנוע קפיאות ב-iOS.
      if (activePersonalUser || activeGroupId) {
        setInRoomFollowersListMode(null);
        setInRoomPostDetail(null);
        setInRoomCommentsPost(null);
        setInRoomLightboxMedia(null);
        setInRoomProfileUser(resolvedProfile);
        return;
      }

      if (newChatModalVisible) {
        setNewChatModalVisible(false);
        setNewChatSearch('');
        overlayTimerRef.current = setTimeout(() => {
          setProfileModalUser(resolvedProfile);
        }, 70);
        return;
      }

      setProfileModalUser(resolvedProfile);
    },
    [
      resolveProfileObject,
      activePersonalUser,
      activeGroupId,
      newChatModalVisible,
      clearAllTransientOverlays,
    ]
  );

  const handleOpenMediaLightbox = useCallback(
    (media: LightboxMedia) => {
      if (!media?.uri) return;

      if (overlayTimerRef.current) {
        clearTimeout(overlayTimerRef.current);
        overlayTimerRef.current = null;
      }

      setMessageActionSheet(null);
      setInRoomLightboxMedia(null);
      setLightboxMedia(null);

      if (activePersonalUser || activeGroupId) {
        setInRoomPostDetail(null);
        setInRoomCommentsPost(null);
        setInRoomFollowersListMode(null);
        setInRoomProfileUser(null);

        overlayTimerRef.current = setTimeout(() => {
          setInRoomLightboxMedia(media);
        }, 70);
        return;
      }

      setSelectedPostModal(null);
      setCommentsModalPost(null);
      setTargetActiveModalList(null);
      setProfileModalUser(null);

      overlayTimerRef.current = setTimeout(() => {
        setLightboxMedia(media);
      }, 70);
    },
    [activePersonalUser, activeGroupId]
  );

  const handleCloseInRoomLightbox = useCallback(() => {
    if (overlayTimerRef.current) {
      clearTimeout(overlayTimerRef.current);
      overlayTimerRef.current = null;
    }
    setInRoomLightboxMedia(null);
  }, []);

  const handleCloseOuterLightbox = useCallback(() => {
    if (overlayTimerRef.current) {
      clearTimeout(overlayTimerRef.current);
      overlayTimerRef.current = null;
    }
    setLightboxMedia(null);
  }, []);

  const handleCloseProfileModal = useCallback(() => {
    clearAllTransientOverlays();
    setProfileModalUser(null);
  }, [clearAllTransientOverlays]);

  const handleReportPostFromDetail = useCallback(
    async (postItem: UserPostSummary) => {
      if (!currentUserId || !postItem?.id) return;
      if (postItem.userId && postItem.userId === currentUserId) return;

      const ownerName = postItem.userName || postItem.authorName || 'Player';
      Alert.alert(
        'Report Post',
        `Report this post by ${ownerName} for inappropriate content or policy violation?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Report',
            style: 'destructive',
            onPress: async () => {
              try {
                const payload = {
                  reporterId: currentUserId,
                  reporterName: getDisplayName(currentUser) || 'Player',
                  reportedUserId: postItem.userId || '',
                  reportedUserName: ownerName,
                  postId: postItem.id,
                  postCaption: postItem.caption || postItem.text || '',
                  source: 'post_detail',
                  status: 'open',
                  createdAt: serverTimestamp(),
                };
                await addDoc(collection(db, 'postReports'), payload);
                await addDoc(collection(db, 'reports'), payload);
                Alert.alert('Report Sent', 'Thank you. This post has been reported for review.');
              } catch (e: any) {
                console.error('Error reporting post:', e);
                Alert.alert('Report Failed', e?.message || 'Could not report this post.');
              }
            },
          },
        ]
      );
    },
    [currentUserId, currentUser]
  );

  const handleToggleFollowInProfileModal = async (targetUser: UserProfile) => {
    if (!currentUserId || !targetUser?.uid || targetUser.uid === currentUserId) return;
    if (isBlockedBidirectional(targetUser.uid, getDisplayName(targetUser))) {
      Alert.alert('Unavailable', 'You cannot follow this user while a block is active.');
      return;
    }

    const isApproved = Array.isArray(targetUser.followers) && targetUser.followers.includes(currentUserId);
    const hasRequested =
      Array.isArray(targetUser.pendingRequests) && targetUser.pendingRequests.includes(currentUserId);
    const isPrivate = targetUser.isPrivate === true;

    try {
      const myRef = doc(db, 'users', currentUserId);
      const targetRef = doc(db, 'users', targetUser.uid);

      if (isApproved) {
        await updateDoc(targetRef, { followers: arrayRemove(currentUserId) });
        await updateDoc(myRef, { following: arrayRemove(targetUser.uid) });
        setProfileModalUser(prev =>
          prev && prev.uid === targetUser.uid
            ? { ...prev, followers: (prev.followers || []).filter(id => id !== currentUserId) }
            : prev
        );
        setInRoomProfileUser(prev =>
          prev && prev.uid === targetUser.uid
            ? { ...prev, followers: (prev.followers || []).filter(id => id !== currentUserId) }
            : prev
        );
      } else if (hasRequested) {
        await updateDoc(targetRef, { pendingRequests: arrayRemove(currentUserId) });
        setProfileModalUser(prev =>
          prev && prev.uid === targetUser.uid
            ? {
                ...prev,
                pendingRequests: (prev.pendingRequests || []).filter(id => id !== currentUserId),
              }
            : prev
        );
        setInRoomProfileUser(prev =>
          prev && prev.uid === targetUser.uid
            ? {
                ...prev,
                pendingRequests: (prev.pendingRequests || []).filter(id => id !== currentUserId),
              }
            : prev
        );
      } else if (isPrivate) {
        await updateDoc(targetRef, { pendingRequests: arrayUnion(currentUserId) });
        await sendSyncedNotification(
          targetUser.uid,
          {
            type: 'follow_request',
            message: `${getDisplayName(currentUser)} requested to follow you. 🔒`,
            status: 'pending',
          },
          'follows'
        );
        setProfileModalUser(prev =>
          prev && prev.uid === targetUser.uid
            ? { ...prev, pendingRequests: [...(prev.pendingRequests || []), currentUserId] }
            : prev
        );
        setInRoomProfileUser(prev =>
          prev && prev.uid === targetUser.uid
            ? { ...prev, pendingRequests: [...(prev.pendingRequests || []), currentUserId] }
            : prev
        );
      } else {
        await updateDoc(targetRef, { followers: arrayUnion(currentUserId) });
        await updateDoc(myRef, { following: arrayUnion(targetUser.uid) });
        await sendSyncedNotification(
          targetUser.uid,
          {
            type: 'follow',
            message: `${getDisplayName(currentUser)} started following you! 🤝`,
            status: 'unread',
          },
          'follows'
        );
        setProfileModalUser(prev =>
          prev && prev.uid === targetUser.uid
            ? { ...prev, followers: [...(prev.followers || []), currentUserId] }
            : prev
        );
        setInRoomProfileUser(prev =>
          prev && prev.uid === targetUser.uid
            ? { ...prev, followers: [...(prev.followers || []), currentUserId] }
            : prev
        );
      }
    } catch (e) {
      console.error('Error toggling follow from profile modal:', e);
    }
  };

  const handleToggleBlockInProfileModal = async (targetUser: UserProfile) => {
    if (!currentUserId || !targetUser?.uid || targetUser.uid === currentUserId) return;
    const alreadyBlocked = blockedUsers.includes(targetUser.uid);

    if (alreadyBlocked) {
      Alert.alert(
        'Unblock User',
        `Are you sure you want to unblock ${getDisplayName(targetUser)}?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Unblock',
            onPress: async () => {
              try {
                await updateDoc(doc(db, 'users', currentUserId), {
                  blockedUsers: arrayRemove(targetUser.uid),
                });
                Alert.alert('User Unblocked', 'You can now see and interact with this user again.');
              } catch (e) {
                console.error('Error unblocking user:', e);
              }
            },
          },
        ]
      );
      return;
    }

    Alert.alert(
      'Block User',
      `Block ${getDisplayName(targetUser)}? You will not see each other's content or messages.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Block',
          style: 'destructive',
          onPress: async () => {
            try {
              await updateDoc(doc(db, 'users', currentUserId), {
                blockedUsers: arrayUnion(targetUser.uid),
                following: arrayRemove(targetUser.uid),
                followers: arrayRemove(targetUser.uid),
                pendingRequests: arrayRemove(targetUser.uid),
              });
              await updateDoc(doc(db, 'users', targetUser.uid), {
                following: arrayRemove(currentUserId),
                followers: arrayRemove(currentUserId),
                pendingRequests: arrayRemove(currentUserId),
              });
              handleCloseProfileModal();
              if (activePersonalUser?.uid === targetUser.uid) {
                setActivePersonalUser(null);
                setPersonalSettingsVisible(false);
              }
              Alert.alert('User Blocked', `${getDisplayName(targetUser)} has been blocked.`);
            } catch (e) {
              console.error('Error blocking user:', e);
            }
          },
        },
      ]
    );
  };

  const toggleProfilePostLike = async (postId: string) => {
    if (!currentUserId) return;
    const post =
      allPosts.find(p => p.id === postId) ||
      selectedPostModal ||
      commentsModalPost ||
      inRoomPostDetail ||
      inRoomCommentsPost;
    if (!post) return;
    if (isBlockedBidirectional(post.userId, post.userName || post.authorName)) return;

    try {
      const likesList = post.likesList || [];
      const hasLiked = likesList.includes(currentUserId);
      const updatedLikes = hasLiked
        ? likesList.filter(id => id !== currentUserId)
        : [...likesList, currentUserId];

      await updateDoc(doc(db, 'posts', postId), { likesList: updatedLikes });

      if (selectedPostModal?.id === postId) {
        setSelectedPostModal({ ...selectedPostModal, likesList: updatedLikes });
      }
      if (commentsModalPost?.id === postId) {
        setCommentsModalPost({ ...commentsModalPost, likesList: updatedLikes });
      }
      if (inRoomPostDetail?.id === postId) {
        setInRoomPostDetail({ ...inRoomPostDetail, likesList: updatedLikes });
      }
      if (inRoomCommentsPost?.id === postId) {
        setInRoomCommentsPost({ ...inRoomCommentsPost, likesList: updatedLikes });
      }

      if (!hasLiked && post.userId && post.userId !== currentUserId) {
        await sendSyncedNotification(
          post.userId,
          {
            type: 'post_like',
            message: `${getDisplayName(currentUser)} liked your post! ❤️`,
            postId,
            status: 'unread',
          },
          'likes'
        );
      }
    } catch (e) {
      console.error('Error toggling post like in profile:', e);
    }
  };

  const handleAddProfilePostComment = async (postId: string) => {
    if (!modalCommentInput.trim() || !currentUserId) return;
    const post =
      allPosts.find(p => p.id === postId) ||
      commentsModalPost ||
      selectedPostModal ||
      inRoomCommentsPost ||
      inRoomPostDetail;
    if (!post) return;
    if (isBlockedBidirectional(post.userId, post.userName || post.authorName)) {
      Alert.alert('Blocked', 'You cannot comment on posts from this user because a block is active.');
      return;
    }

    const trimmed = modalCommentInput.trim();
    const commenterName = getDisplayName(currentUser);
    const newComment: PostComment = {
      id: Date.now().toString(),
      userId: currentUserId,
      user: commenterName,
      avatarUrl: currentUser?.avatar || '',
      text: trimmed,
      createdAt: serverTimestamp(),
    };

    try {
      const updatedComments = [...(post.comments || []), newComment];
      await updateDoc(doc(db, 'posts', postId), { comments: updatedComments });

      setModalCommentInput('');
      if (commentsModalPost?.id === postId) {
        setCommentsModalPost(prev => (prev ? { ...prev, comments: updatedComments } : null));
      }
      if (selectedPostModal?.id === postId) {
        setSelectedPostModal(prev => (prev ? { ...prev, comments: updatedComments } : null));
      }
      if (inRoomCommentsPost?.id === postId) {
        setInRoomCommentsPost(prev => (prev ? { ...prev, comments: updatedComments } : null));
      }
      if (inRoomPostDetail?.id === postId) {
        setInRoomPostDetail(prev => (prev ? { ...prev, comments: updatedComments } : null));
      }

      if (post.userId && post.userId !== currentUserId) {
        await sendSyncedNotification(
          post.userId,
          {
            type: 'post_comment',
            message: `${commenterName} commented on your post: "${trimmed.slice(0, 60)}" 💬`,
            postId,
            status: 'unread',
          },
          'likes'
        );
      }
    } catch (e) {
      console.error('Error adding comment in profile:', e);
    }
  };

  const handlePickPersonalWallpaper = async (chatId: string) => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Permission Needed', 'Please allow photo library access.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [9, 16],
        quality: 0.7,
      });

      if (!result.canceled && result.assets && result.assets[0]?.uri) {
        await persistLocalPersonalWallpaper(chatId, result.assets[0].uri);
      }
    } catch (e) {
      console.error('Error updating personal chat wallpaper:', e);
    }
  };

  const handleClearPersonalWallpaper = async (chatId: string) => {
    try {
      await persistLocalPersonalWallpaper(chatId, '');
    } catch (e) {
      console.error('Error clearing personal wallpaper:', e);
    }
  };

  const handlePinMessage = async (
    payload: {
      scope: 'personal' | 'group';
      chatId?: string;
      groupId?: string;
      message: ChatMessage;
    }
  ) => {
    const pinnedObj: PinnedMessageInfo = {
      id: payload.message.id,
      text:
        payload.message.text ||
        (payload.message.mediaType === 'video' ? '🎬 Video' : '🖼️ Photo'),
      senderName: payload.message.senderName || 'Player',
      senderId: payload.message.senderId,
    };

    try {
      if (payload.scope === 'personal' && payload.chatId) {
        await setDoc(doc(db, 'chats', payload.chatId), { pinnedMessage: pinnedObj }, { merge: true });
      } else if (payload.scope === 'group' && payload.groupId) {
        await updateDoc(doc(db, 'cityGroups', payload.groupId), { pinnedMessage: pinnedObj });
      }
    } catch (e) {
      console.error('Error pinning message:', e);
    }
  };

  const handleUnpinPersonalMessage = async (chatId: string) => {
    try {
      await setDoc(doc(db, 'chats', chatId), { pinnedMessage: null }, { merge: true });
    } catch (e) {
      console.error('Error unpinning personal message:', e);
    }
  };

  const handleJumpToPersonalMessage = (msgId: string) => {
    const yOffset = personalMessageOffsetsRef.current[msgId];
    if (typeof yOffset === 'number' && personalScrollRef.current) {
      personalScrollRef.current.scrollTo({ y: Math.max(0, yOffset - 16), animated: true });
      setHighlightedPersonalMsgId(msgId);
      setTimeout(() => {
        setHighlightedPersonalMsgId(prev => (prev === msgId ? null : prev));
      }, 1600);
    }
  };

  const handleOpenGroupSettings = (
    group: CityGroupChat,
    initialSection: 'overview' | 'boost' | 'media' | 'members' = 'overview'
  ) => {
    if (!isCurrentUserGroupMember(group)) {
      Alert.alert('Join Required', 'Join the group first to open group settings.');
      return;
    }
    setEditGroupNameInput(group.name || '');
    setEditGroupDescInput(group.description || '');
    setGroupSettingsSection(initialSection);
    setGroupSettingsModalVisible(true);
  };

  const handleCloseGroupSettings = () => {
    setGroupSettingsModalVisible(false);
  };

  const handleLeaveGroup = async (group: CityGroupChat) => {
    if (!currentUserId || !isCurrentUserGroupMember(group) || leavingOrClosingGroup) return;

    const allParticipants = Array.from(new Set([...group.admins, ...group.members]));
    const remainingOthers = allParticipants.filter(uid => uid !== currentUserId);
    const isCreator = group.creatorId === currentUserId;
    const isOnlyAdmin =
      group.admins.includes(currentUserId) &&
      group.admins.filter(uid => uid !== currentUserId).length === 0;

    if (isCreator && isOnlyAdmin && remainingOthers.length === 0) {
      Alert.alert(
        'Last Member in Group',
        'You are the creator and the last member. Do you want to close and delete this group instead?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Close Group',
            style: 'destructive',
            onPress: () => handleCloseGroup(group),
          },
        ]
      );
      return;
    }

    Alert.alert(
      'Leave Group',
      `Leave "${group.name}"?${
        isCreator && isOnlyAdmin && remainingOthers.length > 0
          ? ' Admin rights will pass to another group member.'
          : ''
      }`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Leave',
          style: 'destructive',
          onPress: async () => {
            setLeavingOrClosingGroup(true);
            try {
              const nextMembers = group.members.filter(uid => uid !== currentUserId);
              let nextAdmins = group.admins.filter(uid => uid !== currentUserId);
              if (nextAdmins.length === 0 && remainingOthers.length > 0) {
                nextAdmins = [remainingOthers[0]];
              }

              await updateDoc(doc(db, 'cityGroups', group.id), {
                members: nextMembers,
                admins: nextAdmins,
                pendingRequests: arrayRemove(currentUserId),
              });

              if (pinnedGroupIds.includes(group.id)) {
                await persistPinnedGroups(pinnedGroupIds.filter(id => id !== group.id));
              }

              closeAllChatRooms();
              Alert.alert('Left Group', `You have left "${group.name}".`);
            } catch (e) {
              console.error('Error leaving group:', e);
              Alert.alert('Error', 'Could not leave the group.');
            } finally {
              setLeavingOrClosingGroup(false);
            }
          },
        },
      ]
    );
  };

  const handleCloseGroup = async (group: CityGroupChat) => {
    if (!currentUserId || !isCurrentUserGroupCreator(group) || leavingOrClosingGroup) {
      if (!isCurrentUserGroupCreator(group)) {
        Alert.alert('Creator Only', 'Only the group creator can close this group.');
      }
      return;
    }

    Alert.alert(
      'Close Group Permanently',
      `Close "${group.name}" for all members? This will permanently remove the group and its chat.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Close Group',
          style: 'destructive',
          onPress: async () => {
            setLeavingOrClosingGroup(true);
            try {
              const memberTargets = Array.from(
                new Set([...group.members, ...group.admins])
              ).filter(uid => uid && uid !== currentUserId && !isBlockedBidirectional(uid));

              await Promise.all(
                memberTargets.map(uid =>
                  sendSyncedNotification(
                    uid,
                    {
                      type: 'group_closed',
                      message: `The group "${group.name}" was closed by its creator.`,
                      status: 'unread',
                    },
                    'adminActions'
                  )
                )
              );

              if (pinnedGroupIds.includes(group.id)) {
                await persistPinnedGroups(pinnedGroupIds.filter(id => id !== group.id));
              }

              closeAllChatRooms();

              await deleteDoc(doc(db, 'cityGroups', group.id));
              Alert.alert('Group Closed', `"${group.name}" has been closed.`);
            } catch (e) {
              console.error('Error closing group:', e);
              Alert.alert('Error', 'Could not close the group.');
            } finally {
              setLeavingOrClosingGroup(false);
            }
          },
        },
      ]
    );
  };

  const handleLongPressPinGroup = async (group: CityGroupChat) => {
    if (group.bannedUsers?.includes(currentUserId)) return;
    const isAlreadyPinned = pinnedGroupIds.includes(group.id);
    let nextPins: string[];

    if (isAlreadyPinned) {
      nextPins = pinnedGroupIds.filter(id => id !== group.id);
    } else {
      if (pinnedGroupIds.length >= MAX_PINNED_GROUPS) {
        Alert.alert(
          'Pin Limit Reached',
          `You can pin up to ${MAX_PINNED_GROUPS} groups. Long-press a pinned group to unpin it.`
        );
        return;
      }
      nextPins = [group.id, ...pinnedGroupIds];
    }

    await persistPinnedGroups(nextPins);
  };

  const handleSaveGroupDetails = async (group: CityGroupChat) => {
    if (!isCurrentUserGroupAdmin(group)) {
      Alert.alert('Admins Only', 'Only group admins can edit the group name or description.');
      return;
    }
    if (!editGroupNameInput.trim()) {
      Alert.alert('Missing Name', 'Group name cannot be empty.');
      return;
    }

    setSavingGroupInfo(true);
    try {
      await updateDoc(doc(db, 'cityGroups', group.id), {
        name: editGroupNameInput.trim(),
        description: editGroupDescInput.trim(),
      });
      Alert.alert('Saved', 'Group name and description updated.');
    } catch (e) {
      console.error('Error saving group details:', e);
      Alert.alert('Error', 'Could not update group details.');
    } finally {
      setSavingGroupInfo(false);
    }
  };

  const handlePickGroupAvatar = async (group: CityGroupChat) => {
    if (!isCurrentUserGroupAdmin(group)) {
      Alert.alert('Admins Only', 'Only group admins can change the group profile photo.');
      return;
    }

    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Permission Needed', 'Please allow photo library access.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });

      if (!result.canceled && result.assets && result.assets[0]?.uri) {
        await updateDoc(doc(db, 'cityGroups', group.id), {
          avatar: result.assets[0].uri,
        });
      }
    } catch (e) {
      console.error('Error updating group avatar:', e);
      Alert.alert('Error', 'Could not update group photo.');
    }
  };

  const handlePickGroupWallpaper = async (group: CityGroupChat) => {
    if (!isCurrentUserGroupAdmin(group)) {
      Alert.alert('Admins Only', 'Only group admins can change the chat background.');
      return;
    }

    const stageInfo = getBoostStageInfo(group.boostCount || 0);
    if (!stageInfo.allowBackground) {
      Alert.alert(
        'Boost Stage 2 Required',
        'Chat background images unlock at Boost Stage 2 (10+ boosts, up to 25 members). Open the Boost tab to upgrade!'
      );
      return;
    }

    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Permission Needed', 'Please allow photo library access to set a background image.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [9, 16],
        quality: 0.7,
      });

      if (!result.canceled && result.assets && result.assets[0]?.uri) {
        await updateDoc(doc(db, 'cityGroups', group.id), {
          wallpaperUrl: result.assets[0].uri,
        });
      }
    } catch (e) {
      console.error('Error picking group wallpaper:', e);
      Alert.alert('Error', 'Could not update group background image.');
    }
  };

  const handleClearGroupWallpaper = async (group: CityGroupChat) => {
    if (!isCurrentUserGroupAdmin(group)) {
      Alert.alert('Admins Only', 'Only group admins can remove the chat background.');
      return;
    }
    try {
      await updateDoc(doc(db, 'cityGroups', group.id), {
        wallpaperUrl: '',
      });
    } catch (e) {
      console.error('Error clearing group wallpaper:', e);
    }
  };

  const handleBuyGroupBoost = async (group: CityGroupChat, pkg: (typeof BOOST_PACKAGES)[number]) => {
    if (!currentUserId) {
      Alert.alert('Error', 'User session not found.');
      return;
    }

    Alert.alert(
      `Confirm Payment • ${pkg.priceLabel}`,
      `Charge ${pkg.priceLabel} for ${pkg.label} on "${group.name}"?\n(${pkg.perk})`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: `Pay ${pkg.priceLabel}`,
          onPress: async () => {
            setPurchasingBoost(true);
            try {
              const payment = await processBoostPayment(pkg, group, currentUserId);

              if (!payment.success) {
                if (!payment.cancelled) {
                  Alert.alert(
                    'Payment Not Completed',
                    payment.errorMessage || 'Could not complete the payment.'
                  );
                }
                return;
              }

              const currentBoosts = group.boostCount || 0;
              const nextBoosts = currentBoosts + pkg.boosts;
              const prevUserBoosts =
                (group.boostContributors && group.boostContributors[currentUserId]) || 0;
              const nextStageInfo = getBoostStageInfo(nextBoosts);

              await addDoc(collection(db, 'boostTransactions'), {
                groupId: group.id,
                groupName: group.name,
                buyerId: currentUserId,
                packageId: pkg.id,
                productId: REVENUECAT_PRODUCT_IDS[pkg.id] || pkg.id,
                boostsAdded: pkg.boosts,
                amountUsd: pkg.priceNum,
                transactionId: payment.transactionId || `tx_${Date.now()}`,
                status: 'paid',
                createdAt: serverTimestamp(),
              });

              await updateDoc(doc(db, 'cityGroups', group.id), {
                boostCount: nextBoosts,
                [`boostContributors.${currentUserId}`]: prevUserBoosts + pkg.boosts,
              });

              Alert.alert(
                'Payment Approved!',
                `Charged ${pkg.priceLabel} • +${pkg.boosts} boosts added (${nextBoosts} total).\nCurrent Tier: ${nextStageInfo.current.title} (${
                  nextStageInfo.maxMembers === null
                    ? 'Unlimited members'
                    : `Max ${nextStageInfo.maxMembers} members`
                })`
              );
            } catch (e) {
              console.error('Error boosting group:', e);
              Alert.alert('Error', 'Could not complete boost purchase.');
            } finally {
              setPurchasingBoost(false);
            }
          },
        },
      ]
    );
  };

  const handleUnpinGroupMessage = async (group: CityGroupChat) => {
    if (!isCurrentUserGroupAdmin(group)) {
      return;
    }
    try {
      await updateDoc(doc(db, 'cityGroups', group.id), {
        pinnedMessage: null,
      });
    } catch (e) {
      console.error('Error unpinning message:', e);
    }
  };

  const handleJumpToGroupMessage = (msgId: string) => {
    const yOffset = messageOffsetsRef.current[msgId];
    if (typeof yOffset === 'number' && groupScrollRef.current) {
      groupScrollRef.current.scrollTo({ y: Math.max(0, yOffset - 16), animated: true });
      setHighlightedMessageId(msgId);
      setTimeout(() => {
        setHighlightedMessageId(prev => (prev === msgId ? null : prev));
      }, 1600);
    }
  };

  const handleKickUserFromGroup = async (group: CityGroupChat, targetUid?: string) => {
    if (!targetUid) return;
    if (!isCurrentUserGroupAdmin(group)) {
      Alert.alert('Admins Only', 'Only group admins can kick members from the group.');
      return;
    }
    if (targetUid === group.creatorId) {
      Alert.alert('Protected Creator', 'The group creator cannot be kicked.');
      return;
    }

    const targetUser = usersMap.get(targetUid);
    const targetName = getDisplayName(targetUser) || targetUid;

    Alert.alert(
      'Kick From Group',
      `Remove ${targetName} from "${group.name}"? They can rejoin if the group is public.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Kick',
          style: 'destructive',
          onPress: async () => {
            try {
              await updateDoc(doc(db, 'cityGroups', group.id), {
                members: arrayRemove(targetUid),
                admins: arrayRemove(targetUid),
                pendingRequests: arrayRemove(targetUid),
              });
              await sendSyncedNotification(
                targetUid,
                {
                  type: 'admin_kick',
                  message: `You were removed from the group "${group.name}".`,
                  groupId: group.id,
                  status: 'unread',
                },
                'adminActions'
              );
              Alert.alert('Kicked', `${targetName} has been removed from "${group.name}".`);
            } catch (e) {
              console.error('Error kicking user from group:', e);
              Alert.alert('Error', 'Could not kick user.');
            }
          },
        },
      ]
    );
  };

  const handleBanUserFromGroup = async (group: CityGroupChat, targetUid?: string) => {
    if (!targetUid) return;
    if (!isCurrentUserGroupAdmin(group)) {
      Alert.alert('Admins Only', 'Only group admins can ban users from the group.');
      return;
    }
    if (targetUid === group.creatorId) {
      Alert.alert('Protected Creator', 'The group creator cannot be banned.');
      return;
    }

    const targetUser = usersMap.get(targetUid);
    const targetName = getDisplayName(targetUser) || targetUid;

    Alert.alert(
      'Ban & Block From Group',
      `Ban ${targetName} from "${group.name}"? They will be removed and will no longer see this group.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Ban User',
          style: 'destructive',
          onPress: async () => {
            try {
              await updateDoc(doc(db, 'cityGroups', group.id), {
                bannedUsers: arrayUnion(targetUid),
                members: arrayRemove(targetUid),
                admins: arrayRemove(targetUid),
                pendingRequests: arrayRemove(targetUid),
              });
              await sendSyncedNotification(
                targetUid,
                {
                  type: 'admin_ban',
                  message: `You were banned from the group "${group.name}".`,
                  groupId: group.id,
                  status: 'unread',
                },
                'adminActions'
              );
              Alert.alert('Banned', `${targetName} is now banned from seeing "${group.name}".`);
            } catch (e) {
              console.error('Error banning user from group:', e);
              Alert.alert('Error', 'Could not ban user.');
            }
          },
        },
      ]
    );
  };

  const handleUnbanUserFromGroup = async (group: CityGroupChat, targetUid: string) => {
    if (!isCurrentUserGroupAdmin(group)) return;
    try {
      await updateDoc(doc(db, 'cityGroups', group.id), {
        bannedUsers: arrayRemove(targetUid),
      });
    } catch (e) {
      console.error('Error unbanning user:', e);
    }
  };

  const handleToggleEmojiReaction = async (
    payload: {
      scope: 'personal' | 'group';
      chatId?: string;
      groupId?: string;
      message: ChatMessage;
    },
    emoji: string
  ) => {
    if (!currentUserId || payload.message.senderId === currentUserId) return;
    const msgRef =
      payload.scope === 'personal' && payload.chatId
        ? doc(db, 'chats', payload.chatId, 'messages', payload.message.id)
        : payload.groupId
        ? doc(db, 'cityGroups', payload.groupId, 'messages', payload.message.id)
        : null;

    if (!msgRef) return;

    const currentList =
      (payload.message.reactions && Array.isArray(payload.message.reactions[emoji])
        ? payload.message.reactions[emoji]
        : []) || [];
    const hasReacted = currentList.includes(currentUserId);
    const updatedList = hasReacted
      ? currentList.filter(u => u !== currentUserId)
      : [...currentList, currentUserId];

    try {
      await updateDoc(msgRef, {
        [`reactions.${emoji}`]: updatedList,
      });
    } catch (e) {
      console.error('Error updating reaction:', e);
    }
  };

  const handleDeleteMessage = async (payload: {
    scope: 'personal' | 'group';
    chatId?: string;
    groupId?: string;
    message: ChatMessage;
    groupObj?: CityGroupChat;
  }) => {
    const isSender = !!currentUserId && payload.message.senderId === currentUserId;
    const isGroupAdmin =
      payload.scope === 'group' && isCurrentUserGroupAdmin(payload.groupObj || null);

    if (!isSender && !isGroupAdmin) {
      Alert.alert('Not Allowed', 'You can only delete your own messages unless you are a group admin.');
      return;
    }

    const msgRef =
      payload.scope === 'personal' && payload.chatId
        ? doc(db, 'chats', payload.chatId, 'messages', payload.message.id)
        : payload.groupId
        ? doc(db, 'cityGroups', payload.groupId, 'messages', payload.message.id)
        : null;

    if (!msgRef) return;

    Alert.alert('Delete Message', 'Delete this message permanently?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteDoc(msgRef);
            if (
              payload.scope === 'group' &&
              payload.groupId &&
              payload.groupObj?.pinnedMessage?.id === payload.message.id
            ) {
              await updateDoc(doc(db, 'cityGroups', payload.groupId), {
                pinnedMessage: null,
              });
            } else if (
              payload.scope === 'personal' &&
              payload.chatId &&
              activePersonalConv?.pinnedMessage?.id === payload.message.id
            ) {
              await setDoc(doc(db, 'chats', payload.chatId), { pinnedMessage: null }, { merge: true });
            }
          } catch (e) {
            console.error('Error deleting message:', e);
            Alert.alert('Error', 'Could not delete message.');
          }
        },
      },
    ]);
  };

  const handleStartEditMessage = (payload: {
    scope: 'personal' | 'group';
    chatId?: string;
    groupId?: string;
    message: ChatMessage;
  }) => {
    if (!currentUserId || payload.message.senderId !== currentUserId) {
      Alert.alert('Sender Only', 'Only the message sender can edit this message.');
      return;
    }
    setEditingMessageTarget({
      scope: payload.scope,
      chatId: payload.chatId,
      groupId: payload.groupId,
      messageId: payload.message.id,
      text: payload.message.text || '',
    });
    setEditMessageDraft(payload.message.text || '');
  };

  const handleSaveEditedMessage = async () => {
    if (!editingMessageTarget) return;
    const trimmed = editMessageDraft.trim();
    if (!trimmed) {
      Alert.alert('Empty Message', 'Message text cannot be empty.');
      return;
    }

    const msgRef =
      editingMessageTarget.scope === 'personal' && editingMessageTarget.chatId
        ? doc(db, 'chats', editingMessageTarget.chatId, 'messages', editingMessageTarget.messageId)
        : editingMessageTarget.groupId
        ? doc(db, 'cityGroups', editingMessageTarget.groupId, 'messages', editingMessageTarget.messageId)
        : null;

    if (!msgRef) return;

    try {
      await updateDoc(msgRef, {
        text: trimmed,
        edited: true,
      });
      setEditingMessageTarget(null);
      setEditMessageDraft('');
    } catch (e) {
      console.error('Error saving edited message:', e);
      Alert.alert('Error', 'Could not edit message.');
    }
  };

  const handleReportMessage = async (msg: ChatMessage, groupId?: string) => {
    if (!currentUserId || !msg?.id || msg.senderId === currentUserId) return;

    try {
      await addDoc(collection(db, 'reports'), {
        type: 'message',
        reporterId: currentUserId,
        reporterName: getDisplayName(currentUser) || 'Player',
        reportedSenderId: msg.senderId || '',
        reportedSenderName: msg.senderName || 'Player',
        messageId: msg.id,
        messageText: msg.text || '',
        chatType: groupId ? 'group' : 'personal',
        groupId: groupId || null,
        status: 'pending',
        createdAt: serverTimestamp(),
      });

      Alert.alert('Report Sent', 'Thank you. This message has been reported for review.');
    } catch (e: any) {
      console.error('Error reporting message to Firestore:', e?.code || e?.message || e);
      Alert.alert(
        'Report Failed',
        e?.message || 'Could not submit report. Check Firestore rules and connection.'
      );
    }
  };

  const handleOpenPersonalChat = (user: UserProfile) => {
    if (user.uid === currentUserId) return;
    if (isBlockedBidirectional(user.uid)) {
      Alert.alert('Unavailable', 'You cannot chat with this user.');
      return;
    }
    clearAllTransientOverlays();
    setNewChatModalVisible(false);
    setNewChatSearch('');
    setPendingPersonalMedia(null);
    setPersonalReplyTarget(null);
    setPersonalSettingsVisible(false);
    setActiveGroupId(null);
    setActivePersonalUser(user);
  };

  const handlePickPersonalMediaDraft = async (mode: 'image' | 'video') => {
    if (!currentUserId || !activePersonalUser) return;
    if (isBlockedBidirectional(activePersonalUser.uid)) {
      Alert.alert('Blocked', 'Messaging is unavailable between you and this user.');
      return;
    }

    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Permission Needed', 'Please allow photo & video library access.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: mode === 'video' ? ['videos'] : ['images'],
        allowsEditing: false,
        quality: 0.75,
        videoQuality: ImagePicker.UIImagePickerControllerQualityType.Medium,
      });

      if (result.canceled || !result.assets || !result.assets[0]?.uri) return;

      setPendingPersonalMedia({
        uri: result.assets[0].uri,
        type: mode,
      });
    } catch (e) {
      console.error('Error selecting personal media:', e);
      Alert.alert('Error', 'Could not select media.');
    }
  };

  const handleSendPersonalMessage = async () => {
    if (!currentUserId || !activePersonalUser || sendingPersonalMedia) return;
    if (isBlockedBidirectional(activePersonalUser.uid)) {
      Alert.alert('Blocked', 'Messaging is unavailable between you and this user.');
      return;
    }

    const text = personalMessageInput.trim();
    const media = pendingPersonalMedia;
    const replyPayload = personalReplyTarget;

    if (!text && !media) return;

    const detectedImage = !media ? extractImageUrlFromText(text) : null;
    setPersonalMessageInput('');
    setPendingPersonalMedia(null);
    setPersonalReplyTarget(null);
    if (media) setSendingPersonalMedia(true);

    const chatId = [currentUserId, activePersonalUser.uid].sort().join('_');
    const previewText =
      text || (media?.type === 'video' ? 'Sent a video' : media?.type === 'image' ? 'Sent a photo' : '');

    try {
      await setDoc(
        doc(db, 'chats', chatId),
        {
          participants: [currentUserId, activePersonalUser.uid],
          lastMessageText: previewText,
          lastUpdated: serverTimestamp(),
        },
        { merge: true }
      );

      await addDoc(collection(db, 'chats', chatId, 'messages'), {
        senderId: currentUserId,
        senderName: getDisplayName(currentUser),
        text,
        ...(replyPayload ? { replyTo: replyPayload } : {}),
        ...(media
          ? {
              mediaType: media.type,
              ...(media.type === 'video' ? { videoUrl: media.uri } : { imageUrl: media.uri }),
            }
          : detectedImage
          ? { imageUrl: detectedImage, mediaType: 'image' as const }
          : {}),
        createdAt: serverTimestamp(),
      });

      await sendSyncedNotification(
        activePersonalUser.uid,
        {
          type: 'message',
          message: `${getDisplayName(currentUser)} sent you a message: "${previewText.slice(0, 40)}" 💬`,
          status: 'unread',
        },
        'chat'
      );
    } catch (e) {
      console.error('Error sending personal message:', e);
      Alert.alert('Error', 'Could not send message.');
    } finally {
      setSendingPersonalMedia(false);
    }
  };

  const handleCreateCityGroup = async () => {
    if (!newGroupName.trim()) {
      Alert.alert('Missing Name', 'Please enter a group chat name.');
      return;
    }
    if (!currentUserId) {
      Alert.alert('Error', 'User session not found.');
      return;
    }

    setCreatingGroup(true);
    try {
      const normalizedCity = normalizeCity(userCity);
      const normalizedCountry = normalizeCountry(userCountry);
      const docRef = await addDoc(collection(db, 'cityGroups'), {
        name: newGroupName.trim(),
        description: newGroupDesc.trim(),
        avatar: '',
        wallpaperUrl: '',
        city: normalizedCity,
        country: normalizedCountry,
        sports: newGroupSports.length > 0 ? newGroupSports : ['All Sports'],
        accessMode: newGroupAccess,
        creatorId: currentUserId,
        admins: [currentUserId],
        members: [currentUserId],
        pendingRequests: [],
        bannedUsers: [],
        boostCount: 0,
        boostContributors: {},
        pinnedMessage: null,
        lastMessageText: 'Group created',
        lastUpdated: serverTimestamp(),
        createdAt: serverTimestamp(),
      });

      setNewGroupName('');
      setNewGroupDesc('');
      setNewGroupSports(['All Sports']);
      setNewGroupAccess('public');
      setCreateGroupModalVisible(false);
      setActiveGroupId(docRef.id);
    } catch (e) {
      console.error('Error creating city group:', e);
      Alert.alert('Error', 'Could not create group chat.');
    } finally {
      setCreatingGroup(false);
    }
  };

  const handleJoinOrRequestGroup = async (group: CityGroupChat) => {
    if (!currentUserId) return;
    if (group.bannedUsers?.includes(currentUserId)) {
      Alert.alert('Banned', 'You are banned from this group.');
      return;
    }

    const isMember = isCurrentUserGroupMember(group);
    if (isMember) {
      setActiveGroupId(group.id);
      return;
    }

    const stageInfo = getBoostStageInfo(group.boostCount || 0);
    const currentMemberCount = Array.from(new Set([...group.admins, ...group.members])).length;
    if (stageInfo.maxMembers !== null && currentMemberCount >= stageInfo.maxMembers) {
      Alert.alert(
        'Group Capacity Reached',
        `This group is currently at ${stageInfo.current.title} (${stageInfo.maxMembers} members max). Boosting increases the member limit.`
      );
      return;
    }

    if (group.accessMode === 'public') {
      try {
        await updateDoc(doc(db, 'cityGroups', group.id), {
          members: arrayUnion(currentUserId),
        });
      } catch (e) {
        console.error('Error joining public group:', e);
        Alert.alert('Error', 'Could not join group.');
      }
      return;
    }

    const alreadyRequested = group.pendingRequests.includes(currentUserId);
    try {
      if (alreadyRequested) {
        await updateDoc(doc(db, 'cityGroups', group.id), {
          pendingRequests: arrayRemove(currentUserId),
        });
        Alert.alert('Request Cancelled', 'Join request cancelled.');
      } else {
        await updateDoc(doc(db, 'cityGroups', group.id), {
          pendingRequests: arrayUnion(currentUserId),
        });

        const adminTargets = Array.from(
          new Set(group.admins.length > 0 ? group.admins : [group.creatorId])
        ).filter(uid => uid && uid !== currentUserId && !isBlockedBidirectional(uid));

        await Promise.all(
          adminTargets.map(adminUid =>
            sendSyncedNotification(
              adminUid,
              {
                type: 'group_join_request',
                message: `${getDisplayName(currentUser)} requested to join "${group.name}". 🔒`,
                groupId: group.id,
                status: 'unread',
              },
              'follows'
            )
          )
        );

        Alert.alert('Request Sent', 'Your request was sent to the group admins.');
      }
    } catch (e) {
      console.error('Error toggling group request:', e);
      Alert.alert('Error', 'Could not update join request.');
    }
  };

  const handleApproveGroupRequest = async (group: CityGroupChat, reqUid: string) => {
    const stageInfo = getBoostStageInfo(group.boostCount || 0);
    const currentMemberCount = Array.from(new Set([...group.admins, ...group.members])).length;
    if (stageInfo.maxMembers !== null && currentMemberCount >= stageInfo.maxMembers) {
      Alert.alert(
        'Member Limit Reached',
        `Cannot approve more members at ${stageInfo.current.title} (Max ${stageInfo.maxMembers}). Boost the group to raise the limit.`
      );
      return;
    }

    try {
      await updateDoc(doc(db, 'cityGroups', group.id), {
        pendingRequests: arrayRemove(reqUid),
        members: arrayUnion(reqUid),
      });
      await sendSyncedNotification(
        reqUid,
        {
          type: 'group_request_approved',
          message: `You were approved to join "${group.name}"! 🎉`,
          groupId: group.id,
          status: 'unread',
        },
        'matchActivity'
      );
    } catch (e) {
      console.error('Error approving group request:', e);
    }
  };

  const handleRejectGroupRequest = async (group: CityGroupChat, reqUid: string) => {
    try {
      await updateDoc(doc(db, 'cityGroups', group.id), {
        pendingRequests: arrayRemove(reqUid),
      });
    } catch (e) {
      console.error('Error rejecting group request:', e);
    }
  };

  const handleToggleGroupAdmin = async (group: CityGroupChat, targetUid: string) => {
    if (targetUid === group.creatorId) {
      Alert.alert('Group Owner', 'The group creator always keeps admin privileges.');
      return;
    }

    const isTargetAdmin = group.admins.includes(targetUid);
    try {
      await updateDoc(doc(db, 'cityGroups', group.id), {
        admins: isTargetAdmin ? arrayRemove(targetUid) : arrayUnion(targetUid),
        members: arrayUnion(targetUid),
      });
    } catch (e) {
      console.error('Error updating group admin:', e);
    }
  };

  const handlePickGroupMediaDraft = async (mode: 'image' | 'video') => {
    if (!currentUserId || !activeGroup || !isCurrentUserGroupMember(activeGroup)) return;

    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Permission Needed', 'Please allow photo & video library access.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: mode === 'video' ? ['videos'] : ['images'],
        allowsEditing: false,
        quality: 0.75,
        videoQuality: ImagePicker.UIImagePickerControllerQualityType.Medium,
      });

      if (result.canceled || !result.assets || !result.assets[0]?.uri) return;

      setPendingGroupMedia({
        uri: result.assets[0].uri,
        type: mode,
      });
    } catch (e) {
      console.error('Error selecting group media:', e);
      Alert.alert('Error', 'Could not select media.');
    }
  };

  const handleSendGroupMessage = async () => {
    if (!currentUserId || !activeGroup || sendingGroupMedia) return;
    if (!isCurrentUserGroupMember(activeGroup)) {
      Alert.alert('Members Only', 'Join the group first to send messages.');
      return;
    }

    const text = groupMessageInput.trim();
    const media = pendingGroupMedia;
    const replyPayload = groupReplyTarget;
    if (!text && !media) return;

    const detectedImage = !media ? extractImageUrlFromText(text) : null;
    setGroupMessageInput('');
    setPendingGroupMedia(null);
    setGroupReplyTarget(null);
    if (media) setSendingGroupMedia(true);

    const previewText =
      text || (media?.type === 'video' ? 'Sent a video' : media?.type === 'image' ? 'Sent a photo' : '');

    try {
      await addDoc(collection(db, 'cityGroups', activeGroup.id, 'messages'), {
        senderId: currentUserId,
        senderName: getDisplayName(currentUser),
        text,
        ...(replyPayload ? { replyTo: replyPayload } : {}),
        ...(media
          ? {
              mediaType: media.type,
              ...(media.type === 'video' ? { videoUrl: media.uri } : { imageUrl: media.uri }),
            }
          : detectedImage
          ? { imageUrl: detectedImage, mediaType: 'image' as const }
          : {}),
        createdAt: serverTimestamp(),
      });

      await updateDoc(doc(db, 'cityGroups', activeGroup.id), {
        lastMessageText: `${getDisplayName(currentUser)}: ${previewText}`,
        lastUpdated: serverTimestamp(),
      });
    } catch (e) {
      console.error('Error sending group message:', e);
      Alert.alert('Error', 'Could not send group message.');
    } finally {
      setSendingGroupMedia(false);
    }
  };

  const existingPersonalChatUserIds = useMemo(() => {
    const set = new Set<string>();
    personalConversations.forEach(conv => {
      if (conv.otherUser?.uid) {
        set.add(conv.otherUser.uid);
      }
    });
    return set;
  }, [personalConversations]);

  const filteredPersonalChats = personalConversations.filter(item => {
    if (!personalSearch.trim()) return true;
    const q = personalSearch.trim().toLowerCase();
    const nameMatch = getDisplayName(item.otherUser).toLowerCase().includes(q);
    const msgMatch = item.lastMessageText.toLowerCase().includes(q);
    return nameMatch || msgMatch;
  });

  const filteredCityGroups = cityGroups
    .filter(group => {
      if (currentUserId && group.bannedUsers?.includes(currentUserId)) return false;
      const sameCity = normalizeCity(group.city).toLowerCase() === normalizeCity(userCity).toLowerCase();
      if (!sameCity) return false;

      const groupSports =
        Array.isArray(group.sports) && group.sports.length > 0 ? group.sports : ['All Sports'];
      const matchesSportFilter =
        groupSearchSports.includes('All Sports') ||
        groupSports.includes('All Sports') ||
        groupSports.some(s => groupSearchSports.includes(s));

      if (!matchesSportFilter) return false;

      if (!groupSearch.trim()) return true;
      const q = groupSearch.trim().toLowerCase();
      return (
        group.name.toLowerCase().includes(q) ||
        (group.description || '').toLowerCase().includes(q) ||
        groupSports.some(s => s.toLowerCase().includes(q))
      );
    })
    .sort((a, b) => {
      const aPinIdx = pinnedGroupIds.indexOf(a.id);
      const bPinIdx = pinnedGroupIds.indexOf(b.id);
      if (aPinIdx !== -1 && bPinIdx !== -1) return aPinIdx - bPinIdx;
      if (aPinIdx !== -1) return -1;
      if (bPinIdx !== -1) return 1;
      return (b.boostCount || 0) - (a.boostCount || 0);
    });

  const rankedCountryGroups = useMemo(() => {
    const visibleGroups = cityGroups.filter(
      g => !(currentUserId && g.bannedUsers?.includes(currentUserId))
    );
    const targetCountry = normalizeCountry(userCountry);
    const targetCity = normalizeCity(userCity);

    const scopedGroups =
      leaderboardScope === 'city'
        ? visibleGroups.filter(g => normalizeCity(g.city).toLowerCase() === targetCity.toLowerCase())
        : leaderboardScope === 'country'
        ? visibleGroups.filter(
            g => normalizeCountry(g.country).toLowerCase() === targetCountry.toLowerCase()
          )
        : visibleGroups;

    return scopedGroups
      .map(g => {
        const stageInfo = getBoostStageInfo(g.boostCount || 0);
        const membersCount = Array.from(new Set([...g.admins, ...g.members])).length;
        const reachScore =
          (g.boostCount || 0) * 120 + membersCount * 25 + (g.accessMode === 'public' ? 60 : 20);
        return {
          group: g,
          stageInfo,
          membersCount,
          reachScore,
        };
      })
      .sort((a, b) => {
        if (leaderboardSortBy === 'boost') {
          return (b.group.boostCount || 0) - (a.group.boostCount || 0) || b.reachScore - a.reachScore;
        }
        if (leaderboardSortBy === 'members') {
          return b.membersCount - a.membersCount || b.reachScore - a.reachScore;
        }
        return b.reachScore - a.reachScore;
      });
  }, [cityGroups, currentUserId, userCountry, userCity, leaderboardScope, leaderboardSortBy]);

  const selectableUsersForNewChat = allUsers.filter(u => {
    if (!u.uid || u.uid === currentUserId) return false;
    if (existingPersonalChatUserIds.has(u.uid)) return false;
    if (isBlockedBidirectional(u.uid)) return false;
    if (!newChatSearch.trim()) return true;
    const q = newChatSearch.trim().toLowerCase();
    const display = getDisplayName(u).toLowerCase();
    const city = (u.city || '').toLowerCase();
    const country = (u.country || '').toLowerCase();
    return display.includes(q) || city.includes(q) || country.includes(q);
  });

  const groupMediaItems = groupMessages
    .map(msg => {
      const { imageUri, videoUri } = resolveMessageMedia(msg);
      const uri = imageUri || videoUri;
      if (!uri) return null;
      return {
        id: msg.id,
        uri,
        type: (videoUri ? 'video' : 'image') as 'image' | 'video',
        caption: msg.text || '',
        senderName: msg.senderName || 'Player',
        createdAt: msg.createdAt,
      };
    })
    .filter(
      (
        m
      ): m is {
        id: string;
        uri: string;
        type: 'image' | 'video';
        caption: string;
        senderName: string;
        createdAt: any;
      } => !!m
    );

  const personalMediaItems = personalMessages
    .map(msg => {
      const { imageUri, videoUri } = resolveMessageMedia(msg);
      const uri = imageUri || videoUri;
      if (!uri) return null;
      return {
        id: msg.id,
        uri,
        type: (videoUri ? 'video' : 'image') as 'image' | 'video',
        caption: msg.text || '',
        senderName: msg.senderName || 'Player',
        createdAt: msg.createdAt,
      };
    })
    .filter(
      (
        m
      ): m is {
        id: string;
        uri: string;
        type: 'image' | 'video';
        caption: string;
        senderName: string;
        createdAt: any;
      } => !!m
    );

  const isMemberInActiveGroup = isCurrentUserGroupMember(activeGroup);
  const activePersonalWallpaper = personalChatId ? localPersonalWallpapers[personalChatId] || '' : '';

  const liveInRoomProfileUser = inRoomProfileUser
    ? allUsers.find(u => u.uid === inRoomProfileUser.uid) || inRoomProfileUser
    : null;

  const isInRoomProfileBlockedBidirectional = liveInRoomProfileUser
    ? isBlockedBidirectional(liveInRoomProfileUser.uid, getDisplayName(liveInRoomProfileUser))
    : false;

  const liveInRoomProfilePosts =
    liveInRoomProfileUser && !isInRoomProfileBlockedBidirectional
      ? allPosts.filter(
          p =>
            p.userId === liveInRoomProfileUser.uid ||
            p.userName === liveInRoomProfileUser.name ||
            p.authorName === liveInRoomProfileUser.name
        )
      : [];

  const liveProfileUser = profileModalUser
    ? allUsers.find(u => u.uid === profileModalUser.uid) || profileModalUser
    : null;

  const isProfileBlockedBidirectional = liveProfileUser
    ? isBlockedBidirectional(liveProfileUser.uid, getDisplayName(liveProfileUser))
    : false;

  const liveProfilePosts =
    liveProfileUser && !isProfileBlockedBidirectional
      ? allPosts.filter(
          p =>
            p.userId === liveProfileUser.uid ||
            p.userName === liveProfileUser.name ||
            p.authorName === liveProfileUser.name
        )
      : [];

  const targetFollowersList = liveProfileUser
    ? allUsers.filter(
        u =>
          Array.isArray(liveProfileUser.followers) &&
          liveProfileUser.followers.includes(u.uid) &&
          !isBlockedBidirectional(u.uid, getDisplayName(u))
      )
    : [];

  const targetFollowingList = liveProfileUser
    ? allUsers.filter(
        u =>
          Array.isArray(liveProfileUser.following) &&
          liveProfileUser.following.includes(u.uid) &&
          !isBlockedBidirectional(u.uid, getDisplayName(u))
      )
    : [];

  const myFollowersList = currentUser
    ? allUsers.filter(
        u =>
          Array.isArray(currentUser.followers) &&
          currentUser.followers.includes(u.uid) &&
          !isBlockedBidirectional(u.uid, getDisplayName(u))
      )
    : [];

  const myFollowingList = currentUser
    ? allUsers.filter(
        u =>
          Array.isArray(currentUser.following) &&
          currentUser.following.includes(u.uid) &&
          !isBlockedBidirectional(u.uid, getDisplayName(u))
      )
    : [];

  const renderDiscoverStylePostDetailBody = (
    postItem: UserPostSummary,
    isVideoPaused: boolean,
    onSelectAuthor: (uid?: string, name?: string) => void,
    onOpenComments: (postObj: UserPostSummary) => void
  ) => {
    const postOwner = allUsers.find(
      u =>
        u.uid === postItem.userId ||
        u.name === postItem.userName ||
        u.name === postItem.authorName
    );
    const resolved = resolvePostMedia(postItem);
    const isVid = resolved.type === 'video';
    const ownerDisplay =
      getDisplayName(postOwner) || postItem.userName || postItem.authorName || 'Player';
    const hasLiked = !!(currentUserId && postItem.likesList?.includes(currentUserId));
    const canReportPost = !!currentUserId && postItem.userId !== currentUserId;

    return (
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 30 }}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled={true}
      >
        <View style={styles.postDetailCard}>
          <View style={styles.postDetailHeader}>
            <TouchableOpacity
              style={styles.postDetailAvatarBox}
              onPress={() => onSelectAuthor(postItem.userId, ownerDisplay)}
              activeOpacity={0.85}
            >
              {postOwner?.avatar || postItem.avatarUrl ? (
                <Image
                  source={{ uri: postOwner?.avatar || postItem.avatarUrl }}
                  style={styles.avatarImg}
                />
              ) : (
                <View style={styles.postDetailAvatarPlaceholder}>
                  <Text style={styles.postDetailAvatarPlaceholderText}>
                    {ownerDisplay[0]?.toUpperCase() || 'P'}
                  </Text>
                </View>
              )}
            </TouchableOpacity>

            <View style={styles.postDetailUserInfo}>
              <TouchableOpacity
                onPress={() => onSelectAuthor(postItem.userId, ownerDisplay)}
                activeOpacity={0.85}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Text style={styles.postDetailUserName}>{ownerDisplay}</Text>
                  {postOwner?.isVip && (
                    <Ionicons name="checkmark-circle" size={14} color="#EAB308" />
                  )}
                </View>
              </TouchableOpacity>
            </View>

            {postItem.sport && (
              <View style={styles.postSportBadge}>
                <Text style={styles.postSportBadgeText}>{postItem.sport}</Text>
              </View>
            )}
            <Text style={styles.postDetailTime}>{getTimeAgo(postItem.createdAt)}</Text>

            {canReportPost && (
              <TouchableOpacity
                style={styles.postTopRightReportIcon}
                onPress={() => handleReportPostFromDetail(postItem)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                activeOpacity={0.75}
              >
                <Ionicons name="flag-outline" size={16} color="#9CA3AF" />
              </TouchableOpacity>
            )}
          </View>

          <Text style={styles.postDetailBodyText}>
            {postItem.caption || postItem.text}
          </Text>

          {resolved.uri ? (
            <View style={styles.postDetailMediaBox}>
              {isVid ? (
                <PostVideoPlayer
                  key={`discover_style_vid_${postItem.id}`}
                  uri={resolved.uri}
                  isPaused={isVideoPaused}
                  style={styles.postDetailMediaContent}
                />
              ) : (
                <TouchableOpacity
                  activeOpacity={0.9}
                  style={{ flex: 1 }}
                  onPress={() =>
                    handleOpenMediaLightbox({
                      uri: resolved.uri!,
                      type: 'image',
                      caption: postItem.caption || postItem.text,
                      senderName: ownerDisplay,
                    })
                  }
                >
                  <Image
                    source={{ uri: resolved.uri }}
                    style={styles.postDetailMediaContent}
                  />
                </TouchableOpacity>
              )}
            </View>
          ) : null}

          <View style={styles.postDetailActionsRow}>
            <TouchableOpacity
              style={styles.postActionBtn}
              onPress={() => toggleProfilePostLike(postItem.id)}
              activeOpacity={0.7}
            >
              <Ionicons
                name={hasLiked ? 'heart' : 'heart-outline'}
                size={20}
                color={hasLiked ? '#EF4444' : theme.textMuted}
              />
              <Text
                style={[
                  styles.postActionText,
                  hasLiked && {
                    color: '#EF4444',
                    fontWeight: 'bold',
                  },
                ]}
              >
                {postItem.likesList?.length || 0} Likes
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.postActionBtn}
              onPress={() => onOpenComments(postItem)}
              activeOpacity={0.7}
            >
              <Ionicons name="chatbubble-outline" size={18} color={theme.textMuted} />
              <Text style={styles.postActionText}>
                {postItem.comments?.length || 0} Comments
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    );
  };

  const renderDiscoverStyleCommentsBody = (
    postItem: UserPostSummary,
    onSelectCommentAuthor: (uid?: string, name?: string) => void
  ) => {
    const liveCommentsPost = allPosts.find(p => p.id === postItem.id) || postItem;
    const visibleComments = (liveCommentsPost.comments || []).filter(
      c => !isBlockedBidirectional(c.userId, c.user)
    );

    return (
      <View style={{ flex: 1, width: '100%' }}>
        <ScrollView
          style={{ flex: 1, marginVertical: 10 }}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 15 }}
          keyboardShouldPersistTaps="handled"
        >
          {visibleComments.length === 0 ? (
            <Text
              style={{
                color: theme.textMuted,
                textAlign: 'center',
                marginVertical: 30,
                fontSize: 13,
              }}
            >
              No comments yet. Be the first to comment!
            </Text>
          ) : (
            visibleComments.map(c => {
              const commentTimeAgo = getTimeAgo(c.createdAt);
              const commentUserObj = allUsers.find(
                u => u.uid === c.userId || u.name === c.user
              );
              return (
                <View key={c.id} style={styles.commentRow}>
                  <TouchableOpacity
                    onPress={() => onSelectCommentAuthor(c.userId, c.user)}
                    activeOpacity={0.85}
                  >
                    {c.avatarUrl ? (
                      <Image source={{ uri: c.avatarUrl }} style={styles.commentAvatar} />
                    ) : (
                      <View style={styles.commentAvatarPlaceholder}>
                        <Text
                          style={{ color: '#EAB308', fontSize: 10, fontWeight: 'bold' }}
                        >
                          {c.user ? c.user[0].toUpperCase() : 'U'}
                        </Text>
                      </View>
                    )}
                  </TouchableOpacity>
                  <View style={styles.commentBubble}>
                    <View
                      style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 2,
                      }}
                    >
                      <TouchableOpacity
                        onPress={() => onSelectCommentAuthor(c.userId, c.user)}
                        activeOpacity={0.85}
                      >
                        <View
                          style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
                        >
                          <Text style={styles.commentUser}>{c.user}</Text>
                          {commentUserObj?.isVip && (
                            <Ionicons name="checkmark-circle" size={12} color="#EAB308" />
                          )}
                        </View>
                      </TouchableOpacity>
                      <Text style={styles.commentTimeText}>{commentTimeAgo}</Text>
                    </View>
                    <Text style={styles.commentText}>{c.text}</Text>
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>

        <View style={styles.commentInputRow}>
          <TextInput
            style={styles.commentInput}
            placeholder="Write a comment..."
            placeholderTextColor={theme.textSubtle}
            value={modalCommentInput}
            onChangeText={setModalCommentInput}
          />
          <TouchableOpacity
            style={styles.commentSendBtn}
            onPress={() => handleAddProfilePostComment(liveCommentsPost.id)}
            activeOpacity={0.85}
          >
            <Ionicons name="send" size={14} color="#09090B" />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderDiscoverStyleProfileBody = (
    profileTarget: UserProfile,
    options: {
      followersCount: number;
      followingCount: number;
      postsList: UserPostSummary[];
      isAnyBlock: boolean;
      isBlockedByMe: boolean;
      isBlockingMe: boolean;
      onOpenFollowersList: () => void;
      onOpenFollowingList: () => void;
      onOpenPost: (post: UserPostSummary) => void;
      onSecondaryActionPress?: () => void;
      secondaryActionLabel?: string;
      secondaryActionIcon?: keyof typeof Ionicons.glyphMap;
      isSecondaryOutline?: boolean;
      showFollowButton?: boolean;
    }
  ) => {
    const pName = getDisplayName(profileTarget);
    const sportsArr =
      Array.isArray(profileTarget.sports) && profileTarget.sports.length > 0
        ? profileTarget.sports
        : [profileTarget.sport || 'Football'];
    const isMe = !!currentUserId && profileTarget.uid === currentUserId;
    const isFollowing =
      Array.isArray(profileTarget.followers) &&
      profileTarget.followers.includes(currentUserId);
    const hasRequested =
      Array.isArray(profileTarget.pendingRequests) &&
      profileTarget.pendingRequests.includes(currentUserId);
    const isPrivate = profileTarget.isPrivate === true;
    const canSeePosts = !options.isAnyBlock && (isMe || !isPrivate || isFollowing);

    return (
      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 36 }}
        nestedScrollEnabled={true}
      >
        <View style={styles.profileCenterHeader}>
          <TouchableOpacity
            style={styles.profileAvatarLg}
            activeOpacity={0.7}
            onPress={() => {
              if (profileTarget.avatar && !options.isAnyBlock) {
                handleOpenMediaLightbox({
                  uri: profileTarget.avatar,
                  type: 'image',
                  senderName: pName,
                });
              }
            }}
          >
            {profileTarget.avatar && !options.isAnyBlock ? (
              <Image source={{ uri: profileTarget.avatar }} style={styles.avatarImage} />
            ) : (
              <Text style={styles.profileAvatarLgText}>
                {pName[0]?.toUpperCase() || 'P'}
              </Text>
            )}
          </TouchableOpacity>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
            <Text style={styles.profileModalName}>{pName}</Text>
            {profileTarget.isVip && (
              <Ionicons name="checkmark-circle" size={18} color="#EAB308" />
            )}
            {profileTarget.isPrivate && (
              <Ionicons name="lock-closed" size={14} color="#EF4444" />
            )}
          </View>

          {!options.isAnyBlock && (
            <>
              <View style={styles.profileSportsRow}>
                {sportsArr.map((sp, idx) => (
                  <View key={idx} style={styles.profileSportPill}>
                    <Text style={styles.profileSportPillText}> {sp}</Text>
                  </View>
                ))}
              </View>
              <Text style={styles.profileMetaLine}>
                📍 {normalizeCountry(profileTarget.country)}, {normalizeCity(profileTarget.city)} | Age:{' '}
                {profileTarget.age || 20}
              </Text>
            </>
          )}
        </View>

        {!options.isAnyBlock && (
          <View style={styles.profileStatsBar}>
            <TouchableOpacity
              style={styles.profileStatItem}
              activeOpacity={canSeePosts ? 0.8 : 1}
              onPress={() => {
                if (!canSeePosts) return;
                options.onOpenFollowersList();
              }}
            >
              <Text style={styles.profileStatNum}>{options.followersCount}</Text>
              <Text style={styles.profileStatLabel}>Followers</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.profileStatItem}
              activeOpacity={canSeePosts ? 0.8 : 1}
              onPress={() => {
                if (!canSeePosts) return;
                options.onOpenFollowingList();
              }}
            >
              <Text style={styles.profileStatNum}>{options.followingCount}</Text>
              <Text style={styles.profileStatLabel}>Following</Text>
            </TouchableOpacity>

            <View style={styles.profileStatItem}>
              <Text style={styles.profileStatNum}>{options.postsList.length}</Text>
              <Text style={styles.profileStatLabel}>Posts</Text>
            </View>
          </View>
        )}

        {!isMe && currentUserId && (
          <View style={{ marginBottom: 16, gap: 10 }}>
            {!options.isAnyBlock && (
              <View style={{ gap: 8 }}>
                {options.showFollowButton !== false && (
                  <TouchableOpacity
                    style={[
                      styles.profileFollowBtn,
                      isFollowing && styles.profileFollowingBtnAlt,
                      hasRequested && {
                        backgroundColor: theme.surfaceAlt,
                        borderWidth: 1,
                        borderColor: theme.border,
                      },
                    ]}
                    onPress={() => handleToggleFollowInProfileModal(profileTarget)}
                    activeOpacity={0.85}
                  >
                    <Text
                      style={[
                        styles.profileFollowBtnText,
                        isFollowing && { color: '#EAB308' },
                        hasRequested && { color: theme.text },
                      ]}
                    >
                      {isFollowing
                        ? 'Following ✓'
                        : hasRequested
                        ? 'Requested ⏳'
                        : 'Follow Player 🤝'}
                    </Text>
                  </TouchableOpacity>
                )}

                {options.onSecondaryActionPress && options.secondaryActionLabel && (
                  <TouchableOpacity
                    style={[
                      styles.profilePrimaryBtn,
                      options.isSecondaryOutline && {
                        backgroundColor: theme.surfaceAlt,
                        borderWidth: 1,
                        borderColor: '#EAB308',
                      },
                    ]}
                    onPress={options.onSecondaryActionPress}
                    activeOpacity={0.85}
                  >
                    {options.secondaryActionIcon && (
                      <Ionicons
                        name={options.secondaryActionIcon}
                        size={16}
                        color={options.isSecondaryOutline ? '#EAB308' : '#09090B'}
                      />
                    )}
                    <Text
                      style={[
                        styles.profilePrimaryBtnText,
                        options.isSecondaryOutline && { color: '#EAB308' },
                      ]}
                    >
                      {options.secondaryActionLabel}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            {!options.isBlockingMe && (
              <TouchableOpacity
                style={[
                  styles.profileBlockBtn,
                  options.isBlockedByMe && {
                    backgroundColor: theme.surfaceAlt,
                    borderColor: theme.borderSubtle,
                  },
                ]}
                onPress={() => handleToggleBlockInProfileModal(profileTarget)}
                activeOpacity={0.85}
              >
                <Ionicons
                  name={options.isBlockedByMe ? 'person-add-outline' : 'ban-outline'}
                  size={12}
                  color={options.isBlockedByMe ? theme.text : '#EF4444'}
                />
                <Text
                  style={[
                    styles.profileBlockBtnText,
                    options.isBlockedByMe && { color: theme.text },
                  ]}
                >
                  {options.isBlockedByMe ? 'Unblock' : 'Block'}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {options.isAnyBlock ? (
          <View style={styles.privateAccountBox}>
            <Ionicons name="ban" size={40} color="#EF4444" style={{ marginBottom: 8 }} />
            <Text style={styles.privateAccountTitle}>
              {options.isBlockedByMe ? 'You Blocked This User' : 'Content Unavailable'}
            </Text>
            <Text style={styles.privateAccountText}>
              {options.isBlockedByMe
                ? 'Unblock this user to view their profile or posts.'
                : 'You cannot view this profile.'}
            </Text>
          </View>
        ) : !canSeePosts ? (
          <View style={styles.privateAccountBox}>
            <Ionicons name="lock-closed" size={40} color="#EAB308" style={{ marginBottom: 8 }} />
            <Text style={styles.privateAccountTitle}>This Account is Private 🔒</Text>
            <Text style={styles.privateAccountText}>
              Follow this account to see their photos and videos.
            </Text>
          </View>
        ) : (
          <>
            <View style={styles.postsSectionHeader}>
              <Ionicons name="grid-outline" size={18} color="#EAB308" />
              <Text style={styles.profileSectionTitle}>Player Posts</Text>
            </View>

            {options.postsList.length === 0 ? (
              <View style={styles.emptyPostsBox}>
                <Ionicons name="images-outline" size={32} color={theme.textSubtle} />
                <Text style={styles.emptyPostsText}>No posts shared yet by this user.</Text>
              </View>
            ) : (
              <View style={styles.postsGrid}>
                {options.postsList.map(p => {
                  const resolved = resolvePostMedia(p);
                  if (!resolved.uri) return null;
                  const isVid = resolved.type === 'video';

                  return (
                    <TouchableOpacity
                      key={p.id}
                      style={styles.postThumbnailBox}
                      activeOpacity={0.7}
                      onPress={() =>
                        options.onOpenPost({
                          ...p,
                          imageUrl: resolved.uri!,
                          mediaType: resolved.type,
                        })
                      }
                    >
                      {isVid ? (
                        <View
                          style={[
                            styles.postThumbnailImage,
                            { backgroundColor: '#000', position: 'relative' },
                          ]}
                        >
                          <ProfileVideoThumbnail
                            uri={resolved.uri!}
                            style={styles.postThumbnailImage}
                          />
                          <View style={styles.videoBadgeOverlay}>
                            <Ionicons name="play" size={14} color="#FAFAFA" />
                          </View>
                        </View>
                      ) : (
                        <Image
                          source={{ uri: resolved.uri! }}
                          style={styles.postThumbnailImage}
                        />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </>
        )}
      </ScrollView>
    );
  };

  const renderInRoomProfileView = (
    profileTarget: UserProfile,
    backToChatLabel: string,
    onMessageAction?: () => void
  ) => {
    const isMe = !!currentUserId && profileTarget.uid === currentUserId;
    const isBlockedByMe = blockedUsers.includes(profileTarget.uid);
    const isBlockingMe =
      Array.isArray(profileTarget.blockedUsers) && currentUserId
        ? profileTarget.blockedUsers.includes(currentUserId)
        : false;
    const anyBlock =
      !isMe && (isBlockedByMe || isBlockingMe || isInRoomProfileBlockedBidirectional);

    const roomFollowers = allUsers.filter(
      u =>
        Array.isArray(profileTarget.followers) &&
        profileTarget.followers.includes(u.uid) &&
        !isBlockedBidirectional(u.uid, getDisplayName(u))
    );
    const roomFollowing = allUsers.filter(
      u =>
        Array.isArray(profileTarget.following) &&
        profileTarget.following.includes(u.uid) &&
        !isBlockedBidirectional(u.uid, getDisplayName(u))
    );

    if (inRoomCommentsPost) {
      return (
        <View style={{ flex: 1 }}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Comments 💬</Text>
            <TouchableOpacity
              style={styles.closeFullScreenBtn}
              onPress={() => setInRoomCommentsPost(null)}
              activeOpacity={0.8}
            >
              <Ionicons name="close" size={22} color={theme.text} />
            </TouchableOpacity>
          </View>

          {renderDiscoverStyleCommentsBody(inRoomCommentsPost, (uid, name) => {
            setInRoomCommentsPost(null);
            setInRoomPostDetail(null);
            handleOpenUserProfile(uid, name);
          })}
        </View>
      );
    }

    if (inRoomPostDetail) {
      const livePost =
        allPosts.find(p => p.id === inRoomPostDetail.id) || inRoomPostDetail;

      return (
        <View style={{ flex: 1 }}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Post Details 📷</Text>
            <TouchableOpacity
              style={styles.closeFullScreenBtn}
              onPress={() => setInRoomPostDetail(null)}
              activeOpacity={0.8}
            >
              <Ionicons name="close" size={22} color={theme.text} />
            </TouchableOpacity>
          </View>

          {renderDiscoverStylePostDetailBody(
            livePost,
            !inRoomPostDetail || !!inRoomCommentsPost || !!inRoomLightboxMedia,
            (uid, name) => {
              setInRoomPostDetail(null);
              handleOpenUserProfile(uid, name);
            },
            postObj => {
              setInRoomPostDetail(null);
              setInRoomCommentsPost(postObj);
            }
          )}
        </View>
      );
    }

    if (inRoomFollowersListMode) {
      const listUsers = inRoomFollowersListMode === 'followers' ? roomFollowers : roomFollowing;
      return (
        <View style={{ flex: 1 }}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>
              {inRoomFollowersListMode === 'followers' ? 'Followers 👥' : 'Following 🤝'}
            </Text>
            <TouchableOpacity
              style={styles.closeFullScreenBtn}
              onPress={() => setInRoomFollowersListMode(null)}
              activeOpacity={0.8}
            >
              <Ionicons name="close" size={22} color={theme.text} />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={{ maxHeight: 420 }}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 24 }}
          >
            {listUsers.length === 0 ? (
              <Text style={styles.mutedNote}>No users in this list yet.</Text>
            ) : (
              listUsers.map(item => {
                const itemName = getDisplayName(item);
                return (
                  <TouchableOpacity
                    key={item.uid}
                    style={styles.listItem}
                    onPress={() => {
                      setInRoomFollowersListMode(null);
                      handleOpenUserProfile(item.uid, itemName);
                    }}
                    activeOpacity={0.85}
                  >
                    <View style={styles.smallAvatar}>
                      {item.avatar ? (
                        <Image source={{ uri: item.avatar }} style={styles.avatarImg} />
                      ) : (
                        <Text style={styles.avatarLetter}>
                          {itemName[0]?.toUpperCase() || 'P'}
                        </Text>
                      )}
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Text style={styles.cardTitle}>{itemName}</Text>
                        {item.isVip && (
                          <Ionicons name="checkmark-circle" size={14} color="#EAB308" />
                        )}
                      </View>
                      <Text style={styles.cardSubtitle}>
                        📍{normalizeCountry(item.country)}, {normalizeCity(item.city)}
                        {item.age ? ` | Age: ${item.age}` : ''}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={theme.textSubtle} />
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>
        </View>
      );
    }

    const isDirectChatWithThisUser =
      !!activePersonalUser && activePersonalUser.uid === profileTarget.uid;

    return (
      <View style={{ flex: 1 }}>
        <View style={styles.modalHeader}>
          <View>
            <Text style={styles.eyebrow}>Player Profile</Text>
            <Text style={styles.headerTitle}>
              World <Text style={styles.accent}>Sports</Text>
            </Text>
          </View>

          <TouchableOpacity
            style={styles.closeFullScreenBtn}
            onPress={() => setInRoomProfileUser(null)}
            activeOpacity={0.8}
          >
            <Ionicons name="close" size={22} color={theme.text} />
          </TouchableOpacity>
        </View>

        {renderDiscoverStyleProfileBody(profileTarget, {
          followersCount: roomFollowers.length,
          followingCount: roomFollowing.length,
          postsList: liveInRoomProfilePosts,
          isAnyBlock: anyBlock,
          isBlockedByMe,
          isBlockingMe,
          onOpenFollowersList: () => setInRoomFollowersListMode('followers'),
          onOpenFollowingList: () => setInRoomFollowersListMode('following'),
          onOpenPost: postObj => setInRoomPostDetail(postObj),
          onSecondaryActionPress: () => {
            if (isDirectChatWithThisUser) {
              setInRoomProfileUser(null);
            } else if (onMessageAction) {
              onMessageAction();
            } else {
              const userObj = resolveProfileObject(profileTarget.uid, getDisplayName(profileTarget));
              setInRoomProfileUser(null);
              if (userObj) {
                handleOpenPersonalChat(userObj);
              }
            }
          },
          secondaryActionLabel: isDirectChatWithThisUser ? backToChatLabel : 'Send Message',
          secondaryActionIcon: 'chatbubble-ellipses-outline',
          isSecondaryOutline: isDirectChatWithThisUser,
          showFollowButton: true,
        })}
      </View>
    );
  };

  const renderMessageOverlays = () => (
    <>
      {Boolean(inRoomLightboxMedia) && inRoomLightboxMedia ? (
        <View
          style={[
            styles.floatingLightbox,
            {
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              zIndex: 99998,
              elevation: 98,
            },
          ]}
        >
          <View style={styles.lightboxTopBar}>
            <TouchableOpacity
              style={styles.closeFullScreenBtn}
              onPress={handleCloseInRoomLightbox}
            >
              <Ionicons name="close" size={24} color="#FAFAFA" />
            </TouchableOpacity>
          </View>

          <View style={styles.lightboxBody}>
            {inRoomLightboxMedia.type === 'video' ? (
              <FullscreenMediaPlayer
                key={inRoomLightboxMedia.uri}
                uri={inRoomLightboxMedia.uri}
                styles={styles}
              />
            ) : (
              <Image
                source={{ uri: inRoomLightboxMedia.uri }}
                style={styles.lightboxImage}
                resizeMode="contain"
              />
            )}
          </View>

          <View style={styles.lightboxBottomCaptionCard}>
            {!!inRoomLightboxMedia.senderName && (
              <Text style={styles.lightboxSender}>{inRoomLightboxMedia.senderName}</Text>
            )}
            <Text style={styles.lightboxBottomCaptionText}>
              {inRoomLightboxMedia.caption?.trim()
                ? inRoomLightboxMedia.caption
                : 'No additional text attached'}
            </Text>
          </View>
        </View>
      ) : null}

      {Boolean(messageActionSheet) && messageActionSheet ? (
        <TouchableOpacity
          style={[
            styles.actionSheetBackdrop,
            {
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              zIndex: 99999,
              elevation: 99,
            },
          ]}
          activeOpacity={1}
          onPress={() => setMessageActionSheet(null)}
        >
          {(() => {
            const isSender =
              Boolean(currentUserId) && messageActionSheet.message.senderId === currentUserId;
            const isGroupAdmin =
              messageActionSheet.scope === 'group' &&
              isCurrentUserGroupAdmin(messageActionSheet.group || null);
            const canPinMessage = messageActionSheet.scope === 'group' && isGroupAdmin;
            const canDeleteMessage = isSender || isGroupAdmin;

            return (
              <TouchableOpacity
                activeOpacity={1}
                style={styles.actionSheetBox}
                onPress={() => {}}
              >
                {!isSender && (
                  <>
                    <Text style={styles.actionSheetLabel}>React with Emoji</Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      style={styles.emojiPickerScroll}
                      contentContainerStyle={styles.emojiPickerRow}
                    >
                      {QUICK_EMOJIS.map(emoji => {
                        const list =
                          (messageActionSheet.message.reactions &&
                            messageActionSheet.message.reactions[emoji]) ||
                          [];
                        const selected = list.includes(currentUserId);
                        return (
                          <TouchableOpacity
                            key={emoji}
                            style={[
                              styles.emojiChoiceBtn,
                              selected && styles.emojiChoiceBtnSelected,
                            ]}
                            onPress={async () => {
                              const target = messageActionSheet;
                              setMessageActionSheet(null);
                              await handleToggleEmojiReaction(
                                {
                                  scope: target.scope,
                                  chatId: target.chatId,
                                  groupId: target.group?.id,
                                  message: target.message,
                                },
                                emoji
                              );
                            }}
                          >
                            <Text style={styles.emojiChoiceText}>{emoji}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>

                    <TouchableOpacity
                      style={styles.actionRowBtn}
                      onPress={() => {
                        const target = messageActionSheet;
                        setMessageActionSheet(null);
                        const fallbackName =
                          target.scope === 'personal'
                            ? getDisplayName(activePersonalUser)
                            : 'Player';
                        const payload = buildReplyPayload(target.message, fallbackName);
                        if (target.scope === 'personal') {
                          setPersonalReplyTarget(payload);
                        } else {
                          setGroupReplyTarget(payload);
                        }
                      }}
                    >
                      <Ionicons name="arrow-undo-outline" size={18} color="#EAB308" />
                      <Text style={styles.actionRowBtnText}>Reply to Message</Text>
                    </TouchableOpacity>
                  </>
                )}

                {canPinMessage && (
                  <TouchableOpacity
                    style={styles.actionRowBtn}
                    onPress={async () => {
                      const target = messageActionSheet;
                      setMessageActionSheet(null);
                      await handlePinMessage({
                        scope: target.scope,
                        chatId: target.chatId,
                        groupId: target.group?.id,
                        message: target.message,
                      });
                    }}
                  >
                    <Ionicons name="pin-outline" size={18} color="#EAB308" />
                    <Text style={styles.actionRowBtnText}>Pin Message</Text>
                  </TouchableOpacity>
                )}

                {messageActionSheet.message.senderId && !isSender && (
                  <TouchableOpacity
                    style={styles.actionRowBtn}
                    onPress={() => {
                      const target = messageActionSheet;
                      setMessageActionSheet(null);
                      handleOpenUserProfile(
                        target.message.senderId,
                        target.message.senderName
                      );
                    }}
                  >
                    <Ionicons name="person-outline" size={18} color="#38BDF8" />
                    <Text style={styles.actionRowBtnText}>View Sender Profile</Text>
                  </TouchableOpacity>
                )}

                {isSender && (
                  <TouchableOpacity
                    style={styles.actionRowBtn}
                    onPress={() => {
                      const target = messageActionSheet;
                      setMessageActionSheet(null);
                      handleStartEditMessage({
                        scope: target.scope,
                        chatId: target.chatId,
                        groupId: target.group?.id,
                        message: target.message,
                      });
                    }}
                  >
                    <Ionicons name="create-outline" size={18} color="#EAB308" />
                    <Text style={styles.actionRowBtnText}>Edit Message</Text>
                  </TouchableOpacity>
                )}

                {canDeleteMessage && (
                  <TouchableOpacity
                    style={styles.actionRowBtn}
                    onPress={() => {
                      const target = messageActionSheet;
                      setMessageActionSheet(null);
                      handleDeleteMessage({
                        scope: target.scope,
                        chatId: target.chatId,
                        groupId: target.group?.id,
                        message: target.message,
                        groupObj: target.group,
                      });
                    }}
                  >
                    <Ionicons name="trash-outline" size={18} color="#EF4444" />
                    <Text style={[styles.actionRowBtnText, { color: '#EF4444' }]}>
                      Delete Message
                    </Text>
                  </TouchableOpacity>
                )}

                {messageActionSheet.scope === 'group' &&
                  messageActionSheet.group &&
                  isCurrentUserGroupAdmin(messageActionSheet.group) &&
                  messageActionSheet.message.senderId &&
                  messageActionSheet.message.senderId !== currentUserId &&
                  messageActionSheet.message.senderId !== messageActionSheet.group.creatorId && (
                    <>
                      <TouchableOpacity
                        style={styles.actionRowBtn}
                        onPress={() => {
                          const target = messageActionSheet;
                          setMessageActionSheet(null);
                          if (target.group) {
                            handleKickUserFromGroup(target.group, target.message.senderId);
                          }
                        }}
                      >
                        <Ionicons name="walk-outline" size={18} color="#F97316" />
                        <Text style={[styles.actionRowBtnText, { color: '#F97316' }]}>
                          Kick User From Group
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.actionRowBtn}
                        onPress={() => {
                          const target = messageActionSheet;
                          setMessageActionSheet(null);
                          if (target.group) {
                            handleBanUserFromGroup(target.group, target.message.senderId);
                          }
                        }}
                      >
                        <Ionicons name="ban-outline" size={18} color="#EF4444" />
                        <Text style={[styles.actionRowBtnText, { color: '#EF4444' }]}>
                          Ban User From Group
                        </Text>
                      </TouchableOpacity>
                    </>
                  )}

                {!isSender && (
                  <TouchableOpacity
                    style={styles.actionRowBtn}
                    onPress={() => {
                      const target = messageActionSheet;
                      setMessageActionSheet(null);
                      handleReportMessage(target.message, target.group?.id);
                    }}
                  >
                    <Ionicons name="flag-outline" size={18} color="#F97316" />
                    <Text style={[styles.actionRowBtnText, { color: '#F97316' }]}>
                      Report Message
                    </Text>
                  </TouchableOpacity>
                )}
              </TouchableOpacity>
            );
          })()}
        </TouchableOpacity>
      ) : null}

      {Boolean(editingMessageTarget) && editingMessageTarget ? (
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={[
            styles.actionSheetBackdrop,
            {
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              zIndex: 99999,
              elevation: 99,
              justifyContent: 'flex-end',
            },
          ]}
        >
          <View style={styles.actionSheetBox}>
            <Text style={styles.modalTitle}>Edit Message</Text>
            <TextInput
              style={[styles.input, { marginTop: 12 }]}
              value={editMessageDraft}
              onChangeText={setEditMessageDraft}
              placeholder="Update your message..."
              placeholderTextColor={theme.textSubtle}
              multiline
              autoFocus
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity
                style={[styles.wallpaperClearBtn, { flex: 1, alignItems: 'center' }]}
                onPress={() => {
                  setEditingMessageTarget(null);
                  setEditMessageDraft('');
                }}
              >
                <Text style={styles.wallpaperClearBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primarySubmitBtn, { flex: 1 }]}
                onPress={handleSaveEditedMessage}
              >
                <Text style={styles.primarySubmitBtnText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      ) : null}
    </>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>Messages</Text>
          <Text style={styles.headerTitle}>
            World <Text style={styles.accent}>Sports</Text>
          </Text>
        </View>
      </View>

      <View style={styles.subTabsRow}>
        <TouchableOpacity
          style={[styles.subTabBtn, activeTab === 'personal' && styles.subTabBtnActive]}
          onPress={() => setActiveTab('personal')}
          activeOpacity={0.85}
        >
          <Ionicons
            name="chatbubble-ellipses"
            size={15}
            color={activeTab === 'personal' ? '#09090B' : theme.textMuted}
          />
          <Text style={[styles.subTabText, activeTab === 'personal' && styles.subTabTextActive]}>
            Personal
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.subTabBtn, activeTab === 'groups' && styles.subTabBtnActive]}
          onPress={() => setActiveTab('groups')}
          activeOpacity={0.85}
        >
          <Ionicons
            name="people"
            size={15}
            color={activeTab === 'groups' ? '#09090B' : theme.textMuted}
          />
          <Text style={[styles.subTabText, activeTab === 'groups' && styles.subTabTextActive]}>
            Groups
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.subTabBtn, activeTab === 'leaderboard' && styles.subTabBtnActive]}
          onPress={() => setActiveTab('leaderboard')}
          activeOpacity={0.85}
        >
          <Ionicons
            name="trophy"
            size={15}
            color={activeTab === 'leaderboard' ? '#09090B' : theme.textMuted}
          />
          <Text style={[styles.subTabText, activeTab === 'leaderboard' && styles.subTabTextActive]}>
            Boards
          </Text>
        </TouchableOpacity>
      </View>

      {activeTab === 'personal' ? (
        <View style={styles.tabBody}>
          <View style={styles.searchActionRow}>
            <View style={styles.searchBox}>
              <Ionicons name="search" size={16} color={theme.textSubtle} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search"
                placeholderTextColor={theme.textSubtle}
                value={personalSearch}
                onChangeText={setPersonalSearch}
              />
              {personalSearch.length > 0 && (
                <TouchableOpacity onPress={() => setPersonalSearch('')}>
                  <Ionicons name="close-circle" size={16} color={theme.textSubtle} />
                </TouchableOpacity>
              )}
            </View>

            <TouchableOpacity
              style={styles.iconActionBtn}
              onPress={() => {
                setNewChatSearch('');
                setNewChatModalVisible(true);
              }}
              activeOpacity={0.85}
            >
              <Ionicons name="create-outline" size={20} color="#09090B" />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
            {filteredPersonalChats.length === 0 ? (
              <View style={styles.emptyCard}>
                <Ionicons name="chatbubbles-outline" size={38} color={theme.textSubtle} />
                <Text style={styles.emptyTitle}>No personal chats yet</Text>
                <Text style={styles.emptySub}>
                  Tap the compose icon to search a player and start a direct chat.
                </Text>
                <TouchableOpacity
                  style={styles.emptyPrimaryBtn}
                  onPress={() => {
                    setNewChatSearch('');
                    setNewChatModalVisible(true);
                  }}
                >
                  <Text style={styles.emptyPrimaryBtnText}>New Chat</Text>
                </TouchableOpacity>
              </View>
            ) : (
              filteredPersonalChats.map(conv => {
                const name = getDisplayName(conv.otherUser);
                return (
                  <TouchableOpacity
                    key={conv.chatId}
                    style={styles.listCard}
                    onPress={() => handleOpenPersonalChat(conv.otherUser)}
                    activeOpacity={0.85}
                  >
                    <TouchableOpacity
                      style={styles.avatarCircle}
                      onPress={() => handleOpenUserProfile(conv.otherUser.uid, name)}
                      activeOpacity={0.8}
                    >
                      {conv.otherUser.avatar ? (
                        <Image source={{ uri: conv.otherUser.avatar }} style={styles.avatarImg} />
                      ) : (
                        <Text style={styles.avatarLetter}>{name[0]?.toUpperCase() || 'P'}</Text>
                      )}
                    </TouchableOpacity>

                    <View style={{ flex: 1 }}>
                      <View style={styles.cardTopLine}>
                        <TouchableOpacity
                          onPress={() => handleOpenUserProfile(conv.otherUser.uid, name)}
                          style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
                        >
                          <Text style={styles.cardTitle}>{name}</Text>
                          {conv.otherUser.isVip && (
                            <Ionicons name="checkmark-circle" size={14} color="#EAB308" />
                          )}
                        </TouchableOpacity>
                        <Text style={styles.timeLabel}>{formatTimeShort(conv.lastUpdated)}</Text>
                      </View>
                      <Text style={styles.cardSubtitle} numberOfLines={1}>
                        {conv.lastMessageText}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>
        </View>
      ) : activeTab === 'groups' ? (
        <View style={styles.tabBody}>
          <View style={styles.searchActionRow}>
            <View style={styles.searchBox}>
              <Ionicons name="search" size={16} color={theme.textSubtle} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search groups..."
                placeholderTextColor={theme.textSubtle}
                value={groupSearch}
                onChangeText={setGroupSearch}
              />
              {groupSearch.length > 0 && (
                <TouchableOpacity onPress={() => setGroupSearch('')}>
                  <Ionicons name="close-circle" size={16} color={theme.textSubtle} />
                </TouchableOpacity>
              )}
            </View>

            <TouchableOpacity
              style={[
                styles.filterBtn,
                (groupFilterPanelOpen || isSportFilterActive) && styles.filterBtnActive,
              ]}
              onPress={() => setGroupFilterPanelOpen(prev => !prev)}
              activeOpacity={0.85}
            >
              <Ionicons
                name="options-outline"
                size={19}
                color={groupFilterPanelOpen || isSportFilterActive ? '#09090B' : '#EAB308'}
              />
              {isSportFilterActive && <View style={styles.filterActiveDot} />}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.iconActionBtn}
              onPress={() => setCreateGroupModalVisible(true)}
              activeOpacity={0.85}
            >
              <Ionicons name="add" size={22} color="#09090B" />
            </TouchableOpacity>
          </View>

          {groupFilterPanelOpen && (
            <View style={styles.filterDrawerCard}>
              <View style={styles.filterDrawerHeader}>
                <Text style={styles.filterDrawerTitle}>
                  Filter by Sport ({isSportFilterActive ? groupSearchSports.join(', ') : 'All Sports'})
                </Text>
                {isSportFilterActive && (
                  <TouchableOpacity onPress={() => setGroupSearchSports(['All Sports'])}>
                    <Text style={styles.filterResetText}>Reset</Text>
                  </TouchableOpacity>
                )}
              </View>
              <View style={styles.multiSportWrap}>
                {['All Sports', ...SPORT_OPTIONS].map(sp => {
                  const active = groupSearchSports.includes(sp);
                  return (
                    <TouchableOpacity
                      key={sp}
                      style={[styles.sportFilterChip, active && styles.sportFilterChipActive]}
                      onPress={() => toggleSportInMultiSelect(groupSearchSports, sp, setGroupSearchSports)}
                    >
                      <Text style={[styles.sportFilterChipText, active && styles.sportFilterChipTextActive]}>
                        {sp}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          <Text style={styles.pinHelperText} />

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
            {filteredCityGroups.length === 0 ? (
              <View style={styles.emptyCard}>
                <Ionicons name="people-outline" size={38} color={theme.textSubtle} />
                <Text style={styles.emptyTitle}>No groups available yet</Text>
                <Text style={styles.emptySub}>
                  Create a public or private group chat for your sport.
                </Text>
                <TouchableOpacity
                  style={styles.emptyPrimaryBtn}
                  onPress={() => setCreateGroupModalVisible(true)}
                >
                  <Text style={styles.emptyPrimaryBtnText}>Create Group</Text>
                </TouchableOpacity>
              </View>
            ) : (
              filteredCityGroups.map(group => {
                const isMember = isCurrentUserGroupMember(group);
                const isAdmin = isCurrentUserGroupAdmin(group);
                const isPending = group.pendingRequests.includes(currentUserId);
                const isPrivate = group.accessMode === 'private';
                const isPinned = pinnedGroupIds.includes(group.id);
                const stageInfo = getBoostStageInfo(group.boostCount || 0);
                const memberTotal = Array.from(new Set([...group.admins, ...group.members])).length;
                const sportsLabel =
                  Array.isArray(group.sports) && group.sports.length > 0
                    ? group.sports.join(' • ')
                    : 'All Sports';

                return (
                  <TouchableOpacity
                    key={group.id}
                    style={[
                      styles.listCard,
                      isPinned && styles.pinnedListCard,
                      !isPinned && stageInfo.current.stage >= 3 && { borderColor: `${stageInfo.current.color}88` },
                    ]}
                    onPress={() => {
                      setPendingGroupMedia(null);
                      setGroupReplyTarget(null);
                      setActivePersonalUser(null);
                      setActiveGroupId(group.id);
                    }}
                    onLongPress={() => handleLongPressPinGroup(group)}
                    delayLongPress={320}
                    activeOpacity={0.85}
                  >
                    <View
                      style={[
                        styles.groupBadgeIcon,
                        {
                          backgroundColor: isPrivate ? '#EAB30822' : '#22C55E22',
                          borderColor: isPrivate ? '#EAB308' : '#22C55E',
                          overflow: 'hidden',
                        },
                      ]}
                    >
                      {group.avatar ? (
                        <Image source={{ uri: group.avatar }} style={styles.avatarImg} />
                      ) : (
                        <Ionicons
                          name={isPrivate ? 'lock-closed' : 'people'}
                          size={18}
                          color={isPrivate ? '#EAB308' : '#22C55E'}
                        />
                      )}
                    </View>

                    <View style={{ flex: 1 }}>
                      <View style={styles.cardTopLine}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, flex: 1 }}>
                          {isPinned && <Ionicons name="pin" size={13} color="#EAB308" />}
                          <Text style={styles.cardTitle} numberOfLines={1}>
                            {group.name}
                          </Text>
                          <View style={[styles.boostBadgeSmall, { borderColor: stageInfo.current.color }]}>
                            <Ionicons name="rocket" size={10} color={stageInfo.current.color} />
                            <Text style={[styles.boostBadgeSmallText, { color: stageInfo.current.color }]}>
                              {group.boostCount || 0} • {stageInfo.current.shortBadge}
                            </Text>
                          </View>
                        </View>
                        <Text style={styles.timeLabel}>{formatTimeShort(group.lastUpdated)}</Text>
                      </View>

                      <Text style={styles.groupSportsSubtitle} numberOfLines={1}>
                        {sportsLabel}
                      </Text>

                      <Text style={styles.cardSubtitle} numberOfLines={1}>
                        {group.lastMessageText || group.description || 'Group chat'}
                      </Text>

                      <View style={styles.groupMetaRow}>
                        <Text style={styles.metaChipText}>
                          {isPrivate ? 'Private' : 'Public'} • {memberTotal}/{stageInfo.maxMembersLabel} members
                        </Text>
                        {isAdmin && group.pendingRequests.length > 0 && (
                          <View style={styles.pendingPill}>
                            <Text style={styles.pendingPillText}>
                              {group.pendingRequests.length} requests
                            </Text>
                          </View>
                        )}
                        {!isMember && (
                          <Text style={[styles.metaChipText, { color: isPrivate ? '#EAB308' : '#22C55E' }]}>
                            {isPrivate
                              ? isPending
                                ? '• Requested'
                                : '• Tap to view & request'
                              : '• Tap to view & join'}
                          </Text>
                        )}
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>
        </View>
      ) : (
        <View style={styles.tabBody}>
          <View style={styles.compactScopeRow}>
            {(
              [
                { key: 'all', label: 'All' },
                { key: 'country', label: 'Country' },
                { key: 'city', label: 'City' },
              ] as const
            ).map(scopeItem => (
              <TouchableOpacity
                key={scopeItem.key}
                style={[styles.compactScopeBtn, leaderboardScope === scopeItem.key && styles.compactScopeBtnActive]}
                onPress={() => setLeaderboardScope(scopeItem.key)}
                activeOpacity={0.85}
              >
                <Text
                  style={[
                    styles.compactScopeText,
                    leaderboardScope === scopeItem.key && styles.compactScopeTextActive,
                  ]}
                >
                  {scopeItem.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {leaderboardScope === 'country' && (
            <Text style={styles.countrySubheader}>
              {normalizeCountry(userCountry)}
            </Text>
          )}

          {leaderboardScope === 'city' && (
            <Text style={styles.countrySubheader}>
              {normalizeCity(userCity)}
            </Text>
          )}

          <View style={styles.leaderboardSortRow}>
            {(
              [
                { key: 'reach', label: 'Top Reach' },
                { key: 'boost', label: 'Highest Boost' },
                { key: 'members', label: 'Most People' },
              ] as const
            ).map(item => (
              <TouchableOpacity
                key={item.key}
                style={[styles.sortPillBtn, leaderboardSortBy === item.key && styles.sortPillBtnActive]}
                onPress={() => setLeaderboardSortBy(item.key)}
              >
                <Text
                  style={[
                    styles.sortPillText,
                    leaderboardSortBy === item.key && styles.sortPillTextActive,
                  ]}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.leaderboardHeaderBar}>
            <Text style={[styles.lbColText, { width: 32 }]}>#</Text>
            <Text style={[styles.lbColText, { flex: 1 }]}>Group</Text>
            <Text style={[styles.lbColText, { width: 56, textAlign: 'center' }]}>Reach</Text>
            <Text style={[styles.lbColText, { width: 64, textAlign: 'center' }]}>People</Text>
            <Text style={[styles.lbColText, { width: 62, textAlign: 'right' }]}>Boost</Text>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
            {rankedCountryGroups.length === 0 ? (
              <View style={styles.emptyCard}>
                <Ionicons name="trophy-outline" size={36} color={theme.textSubtle} />
                <Text style={styles.emptyTitle}>No groups found</Text>
                <Text style={styles.emptySub}>
                  Create a group to appear on the board.
                </Text>
              </View>
            ) : (
              rankedCountryGroups.map((row, index) => {
                const rankColor =
                  index === 0 ? '#EAB308' : index === 1 ? '#CBD5E1' : index === 2 ? '#FB923C' : theme.textMuted;
                const rowLocationSubtitle =
                  leaderboardScope === 'country'
                    ? normalizeCountry(row.group.country)
                    : leaderboardScope === 'city'
                    ? normalizeCity(row.group.city)
                    : `${normalizeCity(row.group.city)} • ${normalizeCountry(row.group.country)}`;

                return (
                  <TouchableOpacity
                    key={row.group.id}
                    style={[styles.leaderboardRowCard, index === 0 && { borderColor: '#EAB308' }]}
                    onPress={() => {
                      setPendingGroupMedia(null);
                      setGroupReplyTarget(null);
                      setActivePersonalUser(null);
                      setActiveGroupId(row.group.id);
                    }}
                    activeOpacity={0.85}
                  >
                    <Text style={[styles.lbRankNum, { width: 32, color: rankColor }]}>#{index + 1}</Text>

                    <View style={styles.lbGroupLogoBox}>
                      {row.group.avatar ? (
                        <Image source={{ uri: row.group.avatar }} style={styles.avatarImg} />
                      ) : (
                        <Text style={styles.lbGroupLogoLetter}>
                          {row.group.name?.[0]?.toUpperCase() || 'G'}
                        </Text>
                      )}
                    </View>

                    <View style={{ flex: 1, paddingRight: 6 }}>
                      <Text style={styles.cardTitle} numberOfLines={1}>
                        {row.group.name}
                      </Text>
                      <Text style={styles.cardSubtitle} numberOfLines={1}>
                        {rowLocationSubtitle}
                      </Text>
                    </View>

                    <Text style={[styles.lbMetricValue, { width: 56, textAlign: 'center', color: '#38BDF8' }]}>
                      {row.reachScore}
                    </Text>
                    <Text style={[styles.lbMetricValue, { width: 64, textAlign: 'center' }]}>
                      {row.stageInfo.maxMembers === null
                        ? `${row.membersCount}/∞`
                        : `${row.membersCount}/${row.stageInfo.maxMembers}`}
                    </Text>
                    <View style={{ width: 62, alignItems: 'flex-end' }}>
                      <Text style={[styles.lbMetricValue, { color: row.stageInfo.current.color }]}>
                        🚀 {row.group.boostCount || 0}
                      </Text>
                      <Text style={styles.lbStageSub}>Stg {row.stageInfo.current.stage}</Text>
                    </View>
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>
        </View>
      )}

      {/* Upgraded New Personal Chat Modal */}
      <Modal
        visible={newChatModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => {
          setNewChatModalVisible(false);
          setNewChatSearch('');
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.fullScreenSheet}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.eyebrow}>Direct Messages</Text>
                <Text style={styles.headerTitle}>
                  World <Text style={styles.accent}>Sports</Text>
                </Text>
              </View>
              <TouchableOpacity
                style={styles.closeFullScreenBtn}
                onPress={() => {
                  setNewChatModalVisible(false);
                  setNewChatSearch('');
                }}
              >
                <Ionicons name="close" size={22} color={theme.text} />
              </TouchableOpacity>
            </View>

            <View style={styles.newChatHeroBanner}>
              <View style={styles.newChatHeroIconBox}>
                <Ionicons name="chatbubble-ellipses" size={18} color="#09090B" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.newChatHeroTitle}>New Chat</Text>
                <Text style={styles.newChatHeroSub}>
                  Tap a player to open chat, or tap their name to inspect profile.
                </Text>
              </View>
            </View>

            <View style={styles.compactSearchBox}>
              <Ionicons name="search" size={16} color="#EAB308" />
              <TextInput
                style={styles.compactSearchInput}
                placeholder="Search player by name, country or city..."
                placeholderTextColor={theme.textSubtle}
                value={newChatSearch}
                onChangeText={setNewChatSearch}
                returnKeyType="search"
              />
              {newChatSearch.length > 0 && (
                <TouchableOpacity onPress={() => setNewChatSearch('')}>
                  <Ionicons name="close-circle" size={16} color={theme.textSubtle} />
                </TouchableOpacity>
              )}
            </View>

            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={{ paddingBottom: 32 }}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {selectableUsersForNewChat.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Ionicons name="people-outline" size={36} color={theme.textSubtle} />
                  <Text style={styles.emptyTitle}>No available users found</Text>
                  <Text style={styles.emptySub}>
                    You already have a chat with matching players or no users match your search.
                  </Text>
                </View>
              ) : (
                selectableUsersForNewChat.map(u => {
                  const name = getDisplayName(u);
                  const countryLabel = normalizeCountry(u.country);
                  const cityLabel = normalizeCity(u.city);
                  const ageLabel = u.age || 20;

                  return (
                    <TouchableOpacity
                      key={u.uid}
                      style={styles.newChatUserCard}
                      onPress={() => handleOpenPersonalChat(u)}
                      activeOpacity={0.85}
                    >
                      <TouchableOpacity
                        style={styles.newChatAvatarBox}
                        onPress={() => handleOpenUserProfile(u.uid, name)}
                        activeOpacity={0.8}
                      >
                        {u.avatar ? (
                          <Image source={{ uri: u.avatar }} style={styles.avatarImg} />
                        ) : (
                          <Text style={styles.avatarLetter}>{name[0]?.toUpperCase() || 'P'}</Text>
                        )}
                      </TouchableOpacity>

                      <View style={{ flex: 1 }}>
                        <TouchableOpacity
                          onPress={() => handleOpenUserProfile(u.uid, name)}
                          activeOpacity={0.8}
                          style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}
                        >
                          <Text style={styles.newChatUserName} numberOfLines={1}>
                            {name}
                          </Text>
                          {u.isVip && (
                            <Ionicons name="checkmark-circle" size={14} color="#EAB308" />
                          )}
                        </TouchableOpacity>

                        <View style={styles.newChatMetaRow}>
                          <Text style={styles.newChatMetaText} numberOfLines={1}>
                            📍 {countryLabel}, {cityLabel} | Age: {ageLabel}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.newChatStartBadge}>
                        <Ionicons name="chatbubble-ellipses-outline" size={15} color="#09090B" />
                      </View>
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Personal Chat Room Modal */}
      <Modal
        visible={!!activePersonalUser}
        transparent
        animationType="slide"
        onRequestClose={closeAllChatRooms}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <View style={styles.roomSheet}>
            {liveInRoomProfileUser && activePersonalUser ? (
              renderInRoomProfileView(
                liveInRoomProfileUser,
                'Back to Chat',
                () => setInRoomProfileUser(null)
              )
            ) : personalSettingsVisible && activePersonalUser ? (
              <>
                <View style={styles.roomHeader}>
                  <TouchableOpacity
                    style={styles.backIconBtn}
                    onPress={() => setPersonalSettingsVisible(false)}
                  >
                    <Ionicons name="arrow-back" size={20} color={theme.text} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={{ flex: 1 }}
                    onPress={() =>
                      handleOpenUserProfile(
                        activePersonalUser.uid,
                        getDisplayName(activePersonalUser)
                      )
                    }
                  >
                    <Text style={styles.eyebrow}>Direct Messages</Text>
                    <Text style={styles.roomTitle}>{getDisplayName(activePersonalUser)}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.closeFullScreenBtn}
                    onPress={() => setPersonalSettingsVisible(false)}
                  >
                    <Ionicons name="close" size={20} color={theme.text} />
                  </TouchableOpacity>
                </View>

                <View style={[styles.settingsPillsRow, { marginTop: 12 }]}>
                  <TouchableOpacity
                    style={[
                      styles.settingsPillBtn,
                      personalSettingsSection === 'wall' && styles.settingsPillActive,
                    ]}
                    onPress={() => setPersonalSettingsSection('wall')}
                  >
                    <Text
                      style={[
                        styles.settingsPillText,
                        personalSettingsSection === 'wall' && styles.settingsPillTextActive,
                      ]}
                    >
                      My Background & User
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.settingsPillBtn,
                      personalSettingsSection === 'media' && styles.settingsPillActive,
                    ]}
                    onPress={() => setPersonalSettingsSection('media')}
                  >
                    <Text
                      style={[
                        styles.settingsPillText,
                        personalSettingsSection === 'media' && styles.settingsPillTextActive,
                      ]}
                    >
                      Media ({personalMediaItems.length})
                    </Text>
                  </TouchableOpacity>
                </View>

                <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
                  {personalSettingsSection === 'wall' ? (
                    <>
                      <Text style={styles.sectionHeading}>My Chat Background (Visible Only To You)</Text>
                      <View style={styles.wallpaperActionsRow}>
                        <TouchableOpacity
                          style={styles.wallpaperPrimaryBtn}
                          onPress={() => personalChatId && handlePickPersonalWallpaper(personalChatId)}
                        >
                          <Ionicons name="image-outline" size={16} color="#09090B" />
                          <Text style={styles.wallpaperPrimaryBtnText}>
                            {activePersonalWallpaper ? 'Change My Background' : 'Set My Background'}
                          </Text>
                        </TouchableOpacity>
                        {!!activePersonalWallpaper && personalChatId && (
                          <TouchableOpacity
                            style={styles.wallpaperClearBtn}
                            onPress={() => handleClearPersonalWallpaper(personalChatId)}
                          >
                            <Text style={styles.wallpaperClearBtnText}>Remove</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                      {!!activePersonalWallpaper && (
                        <Image
                          source={{ uri: activePersonalWallpaper }}
                          style={styles.wallpaperPreview}
                          resizeMode="cover"
                        />
                      )}

                      <View style={styles.membershipActionsBox}>
                        <Text style={styles.sectionHeading}>Player Actions</Text>
                        <TouchableOpacity
                          style={styles.primarySubmitBtn}
                          onPress={() =>
                            handleOpenUserProfile(
                              activePersonalUser.uid,
                              getDisplayName(activePersonalUser)
                            )
                          }
                        >
                          <Text style={styles.primarySubmitBtnText}>Open Player Profile</Text>
                        </TouchableOpacity>
                      </View>
                    </>
                  ) : (
                    <>
                      <Text style={styles.sectionHeading}>
                        Media History ({personalMediaItems.length}) • Tap to open
                      </Text>
                      {personalMediaItems.length === 0 ? (
                        <Text style={styles.mutedNote}>No photos or videos shared in this chat yet.</Text>
                      ) : (
                        <View style={styles.mediaGrid}>
                          {personalMediaItems.map(media => (
                            <TouchableOpacity
                              key={media.id}
                              style={styles.mediaTile}
                              activeOpacity={0.85}
                              onPress={() =>
                                handleOpenMediaLightbox({
                                  uri: media.uri,
                                  type: media.type,
                                  caption: media.caption,
                                  senderName: media.senderName,
                                })
                              }
                            >
                              {media.type === 'video' ? (
                                <ChatVideoPreview
                                  uri={media.uri}
                                  style={styles.mediaTileImg}
                                  styles={styles}
                                  onPress={() =>
                                    handleOpenMediaLightbox({
                                      uri: media.uri,
                                      type: media.type,
                                      caption: media.caption,
                                      senderName: media.senderName,
                                    })
                                  }
                                />
                              ) : (
                                <Image
                                  source={{ uri: media.uri }}
                                  style={styles.mediaTileImg}
                                  resizeMode="cover"
                                />
                              )}
                              <Text style={styles.mediaTileCaption} numberOfLines={1}>
                                {media.type === 'video' ? '🎬 ' : '🖼️ '}
                                {media.senderName}
                              </Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                      )}
                    </>
                  )}
                </ScrollView>
              </>
            ) : (
              <>
                <View style={styles.roomHeader}>
                  <TouchableOpacity
                    style={styles.backIconBtn}
                    onPress={closeAllChatRooms}
                  >
                    <Ionicons name="arrow-back" size={20} color={theme.text} />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}
                    onPress={() =>
                      handleOpenUserProfile(
                        activePersonalUser?.uid,
                        getDisplayName(activePersonalUser)
                      )
                    }
                    activeOpacity={0.8}
                  >
                    <View style={styles.smallAvatar}>
                      {activePersonalUser?.avatar ? (
                        <Image source={{ uri: activePersonalUser.avatar }} style={styles.avatarImg} />
                      ) : (
                        <Text style={styles.avatarLetter}>
                          {getDisplayName(activePersonalUser)[0]?.toUpperCase() || 'P'}
                        </Text>
                      )}
                    </View>

                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Text style={styles.roomTitle}>{getDisplayName(activePersonalUser)}</Text>
                        {activePersonalUser?.isVip && (
                          <Ionicons name="checkmark-circle" size={14} color="#EAB308" />
                        )}
                      </View>
                    </View>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.backIconBtn}
                    onPress={() => {
                      setPersonalSettingsSection('wall');
                      setPersonalSettingsVisible(true);
                    }}
                  >
                    <Ionicons name="options-outline" size={18} color="#EAB308" />
                  </TouchableOpacity>
                </View>

                {activePersonalConv?.pinnedMessage && (
                  <TouchableOpacity
                    style={styles.pinnedBanner}
                    onPress={() => handleJumpToPersonalMessage(activePersonalConv.pinnedMessage!.id)}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="pin" size={14} color="#EAB308" />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.pinnedBannerTitle} numberOfLines={1}>
                        Pinned by {activePersonalConv.pinnedMessage.senderName}
                      </Text>
                      <Text style={styles.pinnedBannerText} numberOfLines={1}>
                        {activePersonalConv.pinnedMessage.text}
                      </Text>
                    </View>
                    {personalChatId && (
                      <TouchableOpacity
                        onPress={() => handleUnpinPersonalMessage(personalChatId)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <Ionicons name="close" size={16} color={theme.textMuted} />
                      </TouchableOpacity>
                    )}
                  </TouchableOpacity>
                )}

                <View style={{ flex: 1, overflow: 'hidden', borderRadius: 14, marginTop: 8 }}>
                  {activePersonalWallpaper ? (
                    <ImageBackground
                      source={{ uri: activePersonalWallpaper }}
                      style={{ flex: 1 }}
                      imageStyle={{ opacity: 0.25 }}
                    >
                      <ScrollView
                        ref={(el: any) => {
                          personalScrollRef.current = el;
                        }}
                        style={styles.messagesScroll}
                        contentContainerStyle={{ paddingVertical: 12 }}
                        showsVerticalScrollIndicator={false}
                        keyboardShouldPersistTaps="handled"
                      >
                        {personalMessages.length === 0 ? (
                          <Text style={styles.emptyChatHint}>Send a message to start the conversation.</Text>
                        ) : (
                          personalMessages.map(msg => {
                            const isMe = msg.senderId === currentUserId;
                            const canReplyMsg = !isMe;
                            const { imageUri, videoUri } = resolveMessageMedia(msg);
                            const isHighlighted = highlightedPersonalMsgId === msg.id;
                            const senderDisplay = isMe
                              ? getDisplayName(currentUser)
                              : msg.senderName || getDisplayName(activePersonalUser);
                            const reactionEntries = Object.entries(msg.reactions || {}).filter(
                              ([, uids]) => Array.isArray(uids) && uids.length > 0
                            );
                            const openSheet = () =>
                              setMessageActionSheet({
                                scope: 'personal',
                                chatId: personalChatId,
                                message: msg,
                              });

                            return (
                              <SwipeableMessageBubble
                                key={msg.id}
                                isMe={isMe}
                                canReply={canReplyMsg}
                                styles={styles}
                                onLayout={e => {
                                  personalMessageOffsetsRef.current[msg.id] = e.nativeEvent.layout.y;
                                }}
                                onTriggerReply={() =>
                                  setPersonalReplyTarget(buildReplyPayload(msg, senderDisplay))
                                }
                              >
                                <TouchableOpacity
                                  activeOpacity={0.95}
                                  onLongPress={openSheet}
                                  delayLongPress={260}
                                  style={[styles.bubbleRow, isMe ? styles.bubbleRight : styles.bubbleLeft]}
                                >
                                  <View
                                    style={[
                                      styles.bubble,
                                      isMe ? styles.bubbleMe : styles.bubbleOther,
                                      isHighlighted && styles.highlightedBubble,
                                    ]}
                                  >
                                    {msg.replyTo && (
                                      <TouchableOpacity
                                        activeOpacity={0.8}
                                        onPress={() => handleJumpToPersonalMessage(msg.replyTo!.messageId)}
                                        style={[
                                          styles.replyQuoteBox,
                                          isMe ? styles.replyQuoteBoxMe : styles.replyQuoteBoxOther,
                                        ]}
                                      >
                                        <Text
                                          style={[
                                            styles.replyQuoteAuthor,
                                            isMe && { color: '#09090B' },
                                          ]}
                                          numberOfLines={1}
                                        >
                                          {msg.replyTo.senderName}
                                        </Text>
                                        <Text
                                          style={[
                                            styles.replyQuoteText,
                                            isMe && { color: '#27272A' },
                                          ]}
                                          numberOfLines={2}
                                        >
                                          {msg.replyTo.text}
                                        </Text>
                                      </TouchableOpacity>
                                    )}
                                    {videoUri && (
                                      <ChatVideoPreview
                                        uri={videoUri}
                                        style={styles.chatInlineVideo}
                                        styles={styles}
                                        onLongPress={openSheet}
                                        onPress={() =>
                                          handleOpenMediaLightbox({
                                            uri: videoUri,
                                            type: 'video',
                                            caption: msg.text,
                                            senderName: senderDisplay,
                                          })
                                        }
                                      />
                                    )}
                                    {imageUri && (
                                      <TouchableOpacity
                                        activeOpacity={0.88}
                                        onLongPress={openSheet}
                                        delayLongPress={260}
                                        onPress={() =>
                                          handleOpenMediaLightbox({
                                            uri: imageUri,
                                            type: 'image',
                                            caption: msg.text,
                                            senderName: senderDisplay,
                                          })
                                        }
                                      >
                                        <Image
                                          source={{ uri: imageUri }}
                                          style={styles.chatInlineMedia}
                                          resizeMode="cover"
                                        />
                                      </TouchableOpacity>
                                    )}
                                    {!!msg.text && (
                                      <Text style={[styles.bubbleText, isMe && { color: '#09090B' }]}>
                                        {msg.text}
                                        {msg.edited ? ' (edited)' : ''}
                                      </Text>
                                    )}
                                    <Text style={[styles.bubbleTime, isMe && { color: '#27272A' }]}>
                                      {formatTimeShort(msg.createdAt)}
                                    </Text>

                                    {reactionEntries.length > 0 && (
                                      <View style={styles.reactionsRow}>
                                        {reactionEntries.map(([emoji, uids]) => {
                                          const mine = uids.includes(currentUserId);
                                          return (
                                            <TouchableOpacity
                                              key={emoji}
                                              style={[styles.reactionChip, mine && styles.reactionChipMine]}
                                              onPress={() =>
                                                handleToggleEmojiReaction(
                                                  { scope: 'personal', chatId: personalChatId, message: msg },
                                                  emoji
                                                )
                                              }
                                            >
                                              <Text style={styles.reactionChipText}>
                                                {emoji} {uids.length}
                                              </Text>
                                            </TouchableOpacity>
                                          );
                                        })}
                                      </View>
                                    )}
                                  </View>
                                </TouchableOpacity>
                              </SwipeableMessageBubble>
                            );
                          })
                        )}
                      </ScrollView>
                    </ImageBackground>
                  ) : (
                    <ScrollView
                      ref={(el: any) => {
                        personalScrollRef.current = el;
                      }}
                      style={styles.messagesScroll}
                      contentContainerStyle={{ paddingVertical: 12 }}
                      showsVerticalScrollIndicator={false}
                      keyboardShouldPersistTaps="handled"
                    >
                      {personalMessages.length === 0 ? (
                        <Text style={styles.emptyChatHint}>Send a message to start the conversation.</Text>
                      ) : (
                        personalMessages.map(msg => {
                          const isMe = msg.senderId === currentUserId;
                          const canReplyMsg = !isMe;
                          const { imageUri, videoUri } = resolveMessageMedia(msg);
                          const isHighlighted = highlightedPersonalMsgId === msg.id;
                          const senderDisplay = isMe
                            ? getDisplayName(currentUser)
                            : msg.senderName || getDisplayName(activePersonalUser);
                          const reactionEntries = Object.entries(msg.reactions || {}).filter(
                            ([, uids]) => Array.isArray(uids) && uids.length > 0
                          );
                          const openSheet = () =>
                            setMessageActionSheet({
                              scope: 'personal',
                              chatId: personalChatId,
                              message: msg,
                            });

                          return (
                            <SwipeableMessageBubble
                              key={msg.id}
                              isMe={isMe}
                              canReply={canReplyMsg}
                              styles={styles}
                              onLayout={e => {
                                personalMessageOffsetsRef.current[msg.id] = e.nativeEvent.layout.y;
                              }}
                              onTriggerReply={() =>
                                setPersonalReplyTarget(buildReplyPayload(msg, senderDisplay))
                              }
                            >
                              <TouchableOpacity
                                activeOpacity={0.95}
                                onLongPress={openSheet}
                                delayLongPress={260}
                                style={[styles.bubbleRow, isMe ? styles.bubbleRight : styles.bubbleLeft]}
                              >
                                <View
                                  style={[
                                    styles.bubble,
                                    isMe ? styles.bubbleMe : styles.bubbleOther,
                                    isHighlighted && styles.highlightedBubble,
                                  ]}
                                >
                                  {msg.replyTo && (
                                    <TouchableOpacity
                                      activeOpacity={0.8}
                                      onPress={() => handleJumpToPersonalMessage(msg.replyTo!.messageId)}
                                      style={[
                                        styles.replyQuoteBox,
                                        isMe ? styles.replyQuoteBoxMe : styles.replyQuoteBoxOther,
                                      ]}
                                    >
                                      <Text
                                        style={[
                                          styles.replyQuoteAuthor,
                                          isMe && { color: '#09090B' },
                                        ]}
                                        numberOfLines={1}
                                      >
                                        {msg.replyTo.senderName}
                                      </Text>
                                      <Text
                                        style={[
                                          styles.replyQuoteText,
                                          isMe && { color: '#27272A' },
                                        ]}
                                        numberOfLines={2}
                                      >
                                        {msg.replyTo.text}
                                      </Text>
                                    </TouchableOpacity>
                                  )}
                                  {videoUri && (
                                    <ChatVideoPreview
                                      uri={videoUri}
                                      style={styles.chatInlineVideo}
                                      styles={styles}
                                      onLongPress={openSheet}
                                      onPress={() =>
                                        handleOpenMediaLightbox({
                                          uri: videoUri,
                                          type: 'video',
                                          caption: msg.text,
                                          senderName: senderDisplay,
                                        })
                                      }
                                    />
                                  )}
                                  {imageUri && (
                                    <TouchableOpacity
                                      activeOpacity={0.88}
                                      onLongPress={openSheet}
                                      delayLongPress={260}
                                      onPress={() =>
                                        handleOpenMediaLightbox({
                                          uri: imageUri,
                                          type: 'image',
                                          caption: msg.text,
                                          senderName: senderDisplay,
                                        })
                                      }
                                    >
                                      <Image
                                        source={{ uri: imageUri }}
                                        style={styles.chatInlineMedia}
                                        resizeMode="cover"
                                      />
                                    </TouchableOpacity>
                                  )}
                                  {!!msg.text && (
                                    <Text style={[styles.bubbleText, isMe && { color: '#09090B' }]}>
                                      {msg.text}
                                      {msg.edited ? ' (edited)' : ''}
                                    </Text>
                                  )}
                                  <Text style={[styles.bubbleTime, isMe && { color: '#27272A' }]}>
                                    {formatTimeShort(msg.createdAt)}
                                  </Text>

                                  {reactionEntries.length > 0 && (
                                    <View style={styles.reactionsRow}>
                                      {reactionEntries.map(([emoji, uids]) => {
                                        const mine = uids.includes(currentUserId);
                                        return (
                                          <TouchableOpacity
                                            key={emoji}
                                            style={[styles.reactionChip, mine && styles.reactionChipMine]}
                                            onPress={() =>
                                              handleToggleEmojiReaction(
                                                { scope: 'personal', chatId: personalChatId, message: msg },
                                                emoji
                                              )
                                            }
                                          >
                                            <Text style={styles.reactionChipText}>
                                              {emoji} {uids.length}
                                            </Text>
                                          </TouchableOpacity>
                                        );
                                      })}
                                    </View>
                                  )}
                                </View>
                              </TouchableOpacity>
                            </SwipeableMessageBubble>
                          );
                        })
                      )}
                    </ScrollView>
                  )}
                </View>

                {pendingPersonalMedia && (
                  <View style={styles.pendingMediaPreviewBox}>
                    {pendingPersonalMedia.type === 'video' ? (
                      <ChatVideoPreview
                        uri={pendingPersonalMedia.uri}
                        style={styles.pendingMediaThumb}
                        styles={styles}
                      />
                    ) : (
                      <Image
                        source={{ uri: pendingPersonalMedia.uri }}
                        style={styles.pendingMediaThumb}
                        resizeMode="cover"
                      />
                    )}
                    <View style={{ flex: 1 }}>
                      <Text style={styles.pendingMediaTitle}>
                        {pendingPersonalMedia.type === 'video' ? 'Video attached' : 'Photo attached'}
                      </Text>
                      <Text style={styles.pendingMediaSub}>
                        Type a message below and press send
                      </Text>
                    </View>
                    <TouchableOpacity onPress={() => setPendingPersonalMedia(null)}>
                      <Ionicons name="close-circle" size={22} color="#EF4444" />
                    </TouchableOpacity>
                  </View>
                )}

                {personalReplyTarget && (
                  <View style={styles.replyComposerBanner}>
                    <View style={styles.replyComposerAccentBar} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.replyComposerTitle} numberOfLines={1}>
                        Replying to {personalReplyTarget.senderName}
                      </Text>
                      <Text style={styles.replyComposerText} numberOfLines={1}>
                        {personalReplyTarget.text}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => setPersonalReplyTarget(null)}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Ionicons name="close-circle" size={20} color={theme.textMuted} />
                    </TouchableOpacity>
                  </View>
                )}

                <View style={styles.composerRow}>
                  <TouchableOpacity
                    style={[styles.mediaAttachBtn, sendingPersonalMedia && { opacity: 0.5 }]}
                    onPress={() => handlePickPersonalMediaDraft('image')}
                    disabled={sendingPersonalMedia}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="image-outline" size={19} color="#EAB308" />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.mediaAttachBtn, sendingPersonalMedia && { opacity: 0.5 }]}
                    onPress={() => handlePickPersonalMediaDraft('video')}
                    disabled={sendingPersonalMedia}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="videocam-outline" size={19} color="#38BDF8" />
                  </TouchableOpacity>

                  <TextInput
                    style={styles.composerInput}
                    placeholder={pendingPersonalMedia ? 'Add text with media...' : 'Write a message...'}
                    placeholderTextColor={theme.textSubtle}
                    value={personalMessageInput}
                    onChangeText={setPersonalMessageInput}
                    multiline
                  />
                  <TouchableOpacity
                    style={[styles.sendBtn, sendingPersonalMedia && { opacity: 0.5 }]}
                    onPress={handleSendPersonalMessage}
                    disabled={sendingPersonalMedia}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="send" size={16} color="#09090B" />
                  </TouchableOpacity>
                </View>
              </>
            )}

            {renderMessageOverlays()}
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Create Group Modal */}
      <Modal
        visible={createGroupModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setCreateGroupModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Create Group</Text>
              <TouchableOpacity onPress={() => setCreateGroupModalVisible(false)}>
                <Ionicons name="close" size={24} color={theme.text} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <Text style={styles.fieldLabel}>Group Name *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Football & Match Discussions"
                placeholderTextColor={theme.textSubtle}
                value={newGroupName}
                onChangeText={setNewGroupName}
              />

              <Text style={styles.fieldLabel}>Description</Text>
              <TextInput
                style={styles.input}
                placeholder="What is this group about?"
                placeholderTextColor={theme.textSubtle}
                value={newGroupDesc}
                onChangeText={setNewGroupDesc}
              />

              <Text style={styles.fieldLabel}>Sports (One, Multiple, or All)</Text>
              <View style={styles.multiSportWrap}>
                {['All Sports', ...SPORT_OPTIONS].map(sp => {
                  const selected = newGroupSports.includes(sp);
                  return (
                    <TouchableOpacity
                      key={sp}
                      style={[styles.sportFilterChip, selected && styles.sportFilterChipActive]}
                      onPress={() => toggleSportInMultiSelect(newGroupSports, sp, setNewGroupSports)}
                    >
                      <Text style={[styles.sportFilterChipText, selected && styles.sportFilterChipTextActive]}>
                        {sp}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.fieldLabel}>Group Privacy</Text>
              <View style={styles.privacyRow}>
                <TouchableOpacity
                  style={[styles.privacyCard, newGroupAccess === 'public' && styles.privacyCardPublic]}
                  onPress={() => setNewGroupAccess('public')}
                >
                  <Ionicons
                    name="globe-outline"
                    size={18}
                    color={newGroupAccess === 'public' ? '#22C55E' : theme.textMuted}
                  />
                  <Text
                    style={[styles.privacyTitle, newGroupAccess === 'public' && { color: '#22C55E' }]}
                  >
                    Public
                  </Text>
                  <Text style={styles.privacySub}>Anyone can join</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.privacyCard,
                    newGroupAccess === 'private' && styles.privacyCardPrivate,
                  ]}
                  onPress={() => setNewGroupAccess('private')}
                >
                  <Ionicons
                    name="lock-closed-outline"
                    size={18}
                    color={newGroupAccess === 'private' ? '#EAB308' : theme.textMuted}
                  />
                  <Text
                    style={[styles.privacyTitle, newGroupAccess === 'private' && { color: '#EAB308' }]}
                  >
                    Private
                  </Text>
                  <Text style={styles.privacySub}>Admins approve requests</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={[styles.primarySubmitBtn, creatingGroup && { opacity: 0.6 }]}
                onPress={handleCreateCityGroup}
                disabled={creatingGroup}
              >
                <Text style={styles.primarySubmitBtnText}>
                  {creatingGroup ? 'Creating...' : 'Create Group Chat'}
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Group Chat Room Modal */}
      <Modal
        visible={!!activeGroup}
        transparent
        animationType="slide"
        onRequestClose={closeAllChatRooms}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <View style={styles.roomSheet}>
            {liveInRoomProfileUser && activeGroup ? (
              renderInRoomProfileView(
                liveInRoomProfileUser,
                'Back to Group',
                () => setInRoomProfileUser(null)
              )
            ) : activeGroup && groupSettingsModalVisible && settingsGroup ? (
              <>
                <View style={styles.fullScreenSettingsHeader}>
                  <TouchableOpacity
                    style={styles.backIconBtn}
                    onPress={handleCloseGroupSettings}
                  >
                    <Ionicons name="arrow-back" size={20} color={theme.text} />
                  </TouchableOpacity>

                  <View style={{ flex: 1 }}>
                    <Text style={styles.eyebrow}>Group Management</Text>
                    <Text style={styles.fullScreenSettingsTitle} numberOfLines={1}>
                      {settingsGroup.name}
                    </Text>
                  </View>

                  <TouchableOpacity
                    style={styles.closeFullScreenBtn}
                    onPress={handleCloseGroupSettings}
                  >
                    <Ionicons name="close" size={22} color={theme.text} />
                  </TouchableOpacity>
                </View>

                <View style={styles.settingsPillsRow}>
                  <TouchableOpacity
                    style={[styles.settingsPillBtn, groupSettingsSection === 'overview' && styles.settingsPillActive]}
                    onPress={() => setGroupSettingsSection('overview')}
                  >
                    <Text style={[styles.settingsPillText, groupSettingsSection === 'overview' && styles.settingsPillTextActive]}>
                      Info & Wall
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.settingsPillBtn, groupSettingsSection === 'boost' && styles.settingsPillActive]}
                    onPress={() => setGroupSettingsSection('boost')}
                  >
                    <Text style={[styles.settingsPillText, groupSettingsSection === 'boost' && styles.settingsPillTextActive]}>
                      Boost ({settingsGroup.boostCount || 0})
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.settingsPillBtn, groupSettingsSection === 'media' && styles.settingsPillActive]}
                    onPress={() => setGroupSettingsSection('media')}
                  >
                    <Text style={[styles.settingsPillText, groupSettingsSection === 'media' && styles.settingsPillTextActive]}>
                      Media ({groupMediaItems.length})
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.settingsPillBtn, groupSettingsSection === 'members' && styles.settingsPillActive]}
                    onPress={() => setGroupSettingsSection('members')}
                  >
                    <Text style={[styles.settingsPillText, groupSettingsSection === 'members' && styles.settingsPillTextActive]}>
                      People ({Array.from(new Set([...settingsGroup.admins, ...settingsGroup.members])).length})
                    </Text>
                  </TouchableOpacity>
                </View>

                <ScrollView
                  style={{ flex: 1 }}
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={{ paddingBottom: 40 }}
                >
                  {groupSettingsSection === 'overview' && (
                    <>
                      <View style={styles.groupProfileEditRow}>
                        <TouchableOpacity
                          style={styles.groupEditAvatarBox}
                          onPress={() => handlePickGroupAvatar(settingsGroup)}
                        >
                          {settingsGroup.avatar ? (
                            <Image source={{ uri: settingsGroup.avatar }} style={styles.avatarImg} />
                          ) : (
                            <Ionicons name="camera" size={22} color="#EAB308" />
                          )}
                        </TouchableOpacity>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.cardTitle}>{settingsGroup.name}</Text>
                          <Text style={styles.cardSubtitle}>
                            {isCurrentUserGroupAdmin(settingsGroup)
                              ? 'Tap avatar to change group photo • Admins can edit details'
                              : 'Only admins can change group photo, name, description & wallpaper'}
                          </Text>
                        </View>
                      </View>

                      <Text style={styles.fieldLabel}>Group Name</Text>
                      <TextInput
                        style={[styles.input, !isCurrentUserGroupAdmin(settingsGroup) && { opacity: 0.6 }]}
                        value={editGroupNameInput}
                        onChangeText={setEditGroupNameInput}
                        editable={isCurrentUserGroupAdmin(settingsGroup)}
                        placeholder="Group name"
                        placeholderTextColor={theme.textSubtle}
                      />

                      <Text style={styles.fieldLabel}>Group Description</Text>
                      <TextInput
                        style={[styles.input, !isCurrentUserGroupAdmin(settingsGroup) && { opacity: 0.6 }]}
                        value={editGroupDescInput}
                        onChangeText={setEditGroupDescInput}
                        editable={isCurrentUserGroupAdmin(settingsGroup)}
                        placeholder="Group description"
                        placeholderTextColor={theme.textSubtle}
                      />

                      {isCurrentUserGroupAdmin(settingsGroup) && (
                        <TouchableOpacity
                          style={[styles.primarySubmitBtn, { marginBottom: 18 }, savingGroupInfo && { opacity: 0.6 }]}
                          onPress={() => handleSaveGroupDetails(settingsGroup)}
                          disabled={savingGroupInfo}
                        >
                          <Text style={styles.primarySubmitBtnText}>
                            {savingGroupInfo ? 'Saving...' : 'Save Group Details'}
                          </Text>
                        </TouchableOpacity>
                      )}

                      <Text style={styles.sectionHeading}>
                        Chat Background Image {getBoostStageInfo(settingsGroup.boostCount || 0).allowBackground ? '(Unlocked)' : '(Unlocks at Stage 2)'}
                      </Text>
                      <View style={styles.wallpaperActionsRow}>
                        <TouchableOpacity
                          style={[
                            styles.wallpaperPrimaryBtn,
                            (!isCurrentUserGroupAdmin(settingsGroup) ||
                              !getBoostStageInfo(settingsGroup.boostCount || 0).allowBackground) && { opacity: 0.5 },
                          ]}
                          onPress={() => handlePickGroupWallpaper(settingsGroup)}
                        >
                          <Ionicons name="image-outline" size={16} color="#09090B" />
                          <Text style={styles.wallpaperPrimaryBtnText}>
                            {settingsGroup.wallpaperUrl ? 'Change Background' : 'Set Background Image'}
                          </Text>
                        </TouchableOpacity>

                        {settingsGroup.wallpaperUrl && isCurrentUserGroupAdmin(settingsGroup) && (
                          <TouchableOpacity
                            style={styles.wallpaperClearBtn}
                            onPress={() => handleClearGroupWallpaper(settingsGroup)}
                          >
                            <Text style={styles.wallpaperClearBtnText}>Remove</Text>
                          </TouchableOpacity>
                        )}
                      </View>

                      {settingsGroup.wallpaperUrl && (
                        <Image
                          source={{ uri: settingsGroup.wallpaperUrl }}
                          style={styles.wallpaperPreview}
                          resizeMode="cover"
                        />
                      )}

                      {isCurrentUserGroupAdmin(settingsGroup) && (
                        <>
                          <Text style={[styles.sectionHeading, { marginTop: 20 }]}>
                            Pending Join Requests ({settingsGroup.pendingRequests.length})
                          </Text>

                          {settingsGroup.pendingRequests.length === 0 ? (
                            <Text style={styles.mutedNote}>No pending requests right now.</Text>
                          ) : (
                            settingsGroup.pendingRequests.map(reqUid => {
                              const reqUser = allUsers.find(u => u.uid === reqUid);
                              const reqName = getDisplayName(reqUser) || reqUid;
                              return (
                                <View key={reqUid} style={styles.manageRow}>
                                  <TouchableOpacity onPress={() => handleOpenUserProfile(reqUid, reqName)}>
                                    <Text style={styles.cardTitle}>{reqName}</Text>
                                  </TouchableOpacity>
                                  <View style={{ flexDirection: 'row', gap: 8 }}>
                                    <TouchableOpacity
                                      style={styles.approveBtn}
                                      onPress={() => handleApproveGroupRequest(settingsGroup, reqUid)}
                                    >
                                      <Text style={styles.approveBtnText}>Approve</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                      style={styles.rejectBtn}
                                      onPress={() => handleRejectGroupRequest(settingsGroup, reqUid)}
                                    >
                                      <Text style={styles.rejectBtnText}>Decline</Text>
                                    </TouchableOpacity>
                                  </View>
                                </View>
                              );
                            })
                          )}
                        </>
                      )}

                      <View style={styles.membershipActionsBox}>
                        <Text style={styles.sectionHeading}>Group Membership</Text>

                        {isCurrentUserGroupMember(settingsGroup) && (
                          <TouchableOpacity
                            style={[
                              styles.leaveGroupBtn,
                              leavingOrClosingGroup && { opacity: 0.6 },
                            ]}
                            onPress={() => handleLeaveGroup(settingsGroup)}
                            disabled={leavingOrClosingGroup}
                            activeOpacity={0.85}
                          >
                            <Ionicons name="exit-outline" size={18} color="#F97316" />
                            <Text style={styles.leaveGroupBtnText}>Leave Group</Text>
                          </TouchableOpacity>
                        )}

                        {isCurrentUserGroupCreator(settingsGroup) && (
                          <TouchableOpacity
                            style={[
                              styles.closeGroupBtn,
                              leavingOrClosingGroup && { opacity: 0.6 },
                            ]}
                            onPress={() => handleCloseGroup(settingsGroup)}
                            disabled={leavingOrClosingGroup}
                            activeOpacity={0.85}
                          >
                            <Ionicons name="trash-outline" size={18} color="#EF4444" />
                            <Text style={styles.closeGroupBtnText}>Close Group</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    </>
                  )}

                  {groupSettingsSection === 'boost' && (() => {
                    const currentCount = settingsGroup.boostCount || 0;
                    const stageInfo = getBoostStageInfo(currentCount);
                    const memberCount = Array.from(
                      new Set([...settingsGroup.admins, ...settingsGroup.members])
                    ).length;

                    return (
                      <>
                        <View style={[styles.boostHeroCard, { borderColor: `${stageInfo.current.color}88` }]}>
                          <View style={styles.boostHeroTop}>
                            <View style={{ flex: 1 }}>
                              <View style={[styles.boostStageChip, { backgroundColor: `${stageInfo.current.color}22`, borderColor: stageInfo.current.color }]}>
                                <Ionicons name="sparkles" size={12} color={stageInfo.current.color} />
                                <Text style={[styles.boostStageChipText, { color: stageInfo.current.color }]}>
                                  {stageInfo.current.title}
                                </Text>
                              </View>
                              <Text style={styles.boostHeroSubtitle}>
                                {stageInfo.current.exposureSummary}
                              </Text>
                            </View>

                            <View style={styles.boostTotalBadge}>
                              <Ionicons name="rocket" size={15} color="#09090B" />
                              <Text style={styles.boostTotalBadgeText}>{currentCount}</Text>
                            </View>
                          </View>

                          <View style={styles.boostStatsStrip}>
                            <View style={styles.boostStatBox}>
                              <Text style={styles.boostStatLabel}>Capacity</Text>
                              <Text style={styles.boostStatValue}>
                                {memberCount}/{stageInfo.maxMembersLabel}
                              </Text>
                            </View>
                            <View style={styles.boostStatDivider} />
                            <View style={styles.boostStatBox}>
                              <Text style={styles.boostStatLabel}>Chat Wallpaper</Text>
                              <Text
                                style={[
                                  styles.boostStatValue,
                                  { color: stageInfo.allowBackground ? '#22C55E' : theme.textMuted },
                                ]}
                              >
                                {stageInfo.allowBackground ? 'Unlocked' : 'Stage 2+'}
                              </Text>
                            </View>
                            <View style={styles.boostStatDivider} />
                            <View style={styles.boostStatBox}>
                              <Text style={styles.boostStatLabel}>Next Milestone</Text>
                              <Text style={[styles.boostStatValue, { color: '#EAB308' }]}>
                                {stageInfo.nextStage ? `+${stageInfo.boostsToNext} boosts` : 'Max Tier'}
                              </Text>
                            </View>
                          </View>

                          <View style={styles.progressBarTrack}>
                            <View
                              style={[
                                styles.progressBarFill,
                                {
                                  width: `${stageInfo.progressPercent}%`,
                                  backgroundColor: stageInfo.current.color,
                                },
                              ]}
                            />
                          </View>

                          <Text style={styles.boostProgressCaption}>
                            {stageInfo.nextStage
                              ? `${stageInfo.progressPercent}% toward ${stageInfo.nextStage.title} (${
                                  stageInfo.nextStage.maxMembers === null
                                    ? 'Unlimited members'
                                    : `Up to ${stageInfo.nextStage.maxMembers} members`
                                })`
                              : 'All boost stages unlocked — maximum group capacity & visibility active.'}
                          </Text>
                        </View>

                        <View style={styles.boostSectionHeaderRow}>
                          <Text style={styles.sectionHeading}>Boost Packs</Text>
                          <Text style={styles.boostSectionHint}>Instant group upgrade</Text>
                        </View>

                        {BOOST_PACKAGES.map(pkg => (
                          <TouchableOpacity
                            key={pkg.id}
                            style={[
                              styles.boostPackCard,
                              { borderColor: `${pkg.accentColor}66` },
                              purchasingBoost && { opacity: 0.6 },
                            ]}
                            onPress={() => handleBuyGroupBoost(settingsGroup, pkg)}
                            disabled={purchasingBoost}
                            activeOpacity={0.85}
                          >
                            <View
                              style={[
                                styles.boostPackIconBadge,
                                {
                                  backgroundColor: `${pkg.accentColor}1E`,
                                  borderColor: pkg.accentColor,
                                },
                              ]}
                            >
                              <Ionicons name="rocket" size={18} color={pkg.accentColor} />
                            </View>

                            <View style={{ flex: 1 }}>
                              <View style={styles.boostPackTitleRow}>
                                <Text style={styles.boostPackTitle}>{pkg.label}</Text>
                                <View
                                  style={[
                                    styles.packTagPill,
                                    {
                                      borderColor: `${pkg.accentColor}88`,
                                      backgroundColor: `${pkg.accentColor}14`,
                                    },
                                  ]}
                                >
                                  <Text style={[styles.boostPackTagText, { color: pkg.accentColor }]}>
                                    {pkg.badge}
                                  </Text>
                                </View>
                              </View>
                              <Text style={styles.boostPackPerk} numberOfLines={2}>
                                {pkg.perk}
                              </Text>
                            </View>

                            <View style={[styles.boostBuyPill, { backgroundColor: pkg.accentColor }]}>
                              <Text style={styles.boostBuyPillText}>{pkg.priceLabel}</Text>
                            </View>
                          </TouchableOpacity>
                        ))}

                        <View style={[styles.boostSectionHeaderRow, { marginTop: 14 }]}>
                          <Text style={styles.sectionHeading}>Stages & Capacity Roadmap</Text>
                          <Text style={styles.boostSectionHint}>6 Tiers</Text>
                        </View>

                        {BOOST_STAGES.map(st => {
                          const unlocked = currentCount >= st.minBoosts;
                          const isCurrentStage = stageInfo.current.stage === st.stage;
                          return (
                            <View
                              key={st.stage}
                              style={[
                                styles.stageRoadmapCard,
                                {
                                  borderColor: isCurrentStage
                                    ? st.color
                                    : unlocked
                                    ? `${st.color}55`
                                    : theme.border,
                                  backgroundColor: isCurrentStage ? `${st.color}10` : theme.surface,
                                },
                              ]}
                            >
                              <View
                                style={[
                                  styles.stageTierBadge,
                                  {
                                    backgroundColor: unlocked ? `${st.color}22` : theme.surfaceAlt,
                                    borderColor: unlocked ? st.color : theme.borderSubtle,
                                  },
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.stageTierBadgeText,
                                    { color: unlocked ? st.color : theme.textSubtle },
                                  ]}
                                >
                                  {st.shortBadge}
                                </Text>
                              </View>

                              <View style={{ flex: 1 }}>
                                <View style={styles.stageTitleLine}>
                                  <Text
                                    style={[
                                      styles.stageCardTitle,
                                      { color: unlocked ? st.color : theme.textSecondary },
                                    ]}
                                  >
                                    {st.title}
                                  </Text>
                                  <Text style={styles.stageThresholdTag}>
                                    {st.minBoosts === 0 ? '0+ boosts' : `${st.minBoosts}+ boosts`}
                                  </Text>
                                </View>
                                <Text style={styles.stageCardSub}>
                                  {st.maxMembers === null
                                    ? 'Unlimited members'
                                    : `Up to ${st.maxMembers} members`}{' '}
- {st.exposureSummary}
                                </Text>
                              </View>

                              <Ionicons
                                name={unlocked ? 'checkmark-circle' : 'lock-closed-outline'}
                                size={17}
                                color={unlocked ? st.color : theme.textSubtle}
                              />
                            </View>
                          );
                        })}
                      </>
                    );
                  })()}

                  {groupSettingsSection === 'media' && (
                    <>
                      <Text style={styles.sectionHeading}>
                        Media History ({groupMediaItems.length}) • Tap to open
                      </Text>
                      {groupMediaItems.length === 0 ? (
                        <Text style={styles.mutedNote}>No photos or videos shared in this group yet.</Text>
                      ) : (
                        <View style={styles.mediaGrid}>
                          {groupMediaItems.map(media => (
                            <TouchableOpacity
                              key={media.id}
                              style={styles.mediaTile}
                              activeOpacity={0.85}
                              onPress={() =>
                                handleOpenMediaLightbox({
                                  uri: media.uri,
                                  type: media.type,
                                  caption: media.caption,
                                  senderName: media.senderName,
                                })
                              }
                            >
                              {media.type === 'video' ? (
                                <ChatVideoPreview
                                  uri={media.uri}
                                  style={styles.mediaTileImg}
                                  styles={styles}
                                  onPress={() =>
                                    handleOpenMediaLightbox({
                                      uri: media.uri,
                                      type: media.type,
                                      caption: media.caption,
                                      senderName: media.senderName,
                                    })
                                  }
                                />
                              ) : (
                                <Image source={{ uri: media.uri }} style={styles.mediaTileImg} resizeMode="cover" />
                              )}
                              <Text style={styles.mediaTileCaption} numberOfLines={1}>
                                {media.type === 'video' ? '🎬 ' : '🖼️ '}
                                {media.senderName}
                              </Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                      )}
                    </>
                  )}

                  {groupSettingsSection === 'members' && (
                    <>
                      <Text style={styles.sectionHeading}>
                        Members & Admins ({Array.from(new Set([...settingsGroup.admins, ...settingsGroup.members])).length}/{getBoostStageInfo(settingsGroup.boostCount || 0).maxMembersLabel}) • Tap name for profile
                      </Text>

                      {Array.from(new Set([...settingsGroup.admins, ...settingsGroup.members])).map(mUid => {
                        const mUser = allUsers.find(u => u.uid === mUid);
                        const mName = getDisplayName(mUser) || mUid;
                        const isAdmin = settingsGroup.admins.includes(mUid) || settingsGroup.creatorId === mUid;
                        const isOwner = settingsGroup.creatorId === mUid;
                        const canManageOther = isCurrentUserGroupAdmin(settingsGroup) && !isOwner;

                        return (
                          <View key={mUid} style={styles.manageRow}>
                            <TouchableOpacity
                              style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}
                              onPress={() => handleOpenUserProfile(mUid, mName)}
                            >
                              <View style={styles.smallAvatar}>
                                {mUser?.avatar ? (
                                  <Image source={{ uri: mUser.avatar }} style={styles.avatarImg} />
                                ) : (
                                  <Text style={styles.avatarLetter}>{mName[0]?.toUpperCase() || 'P'}</Text>
                                )}
                              </View>
                              <View style={{ flex: 1 }}>
                                <Text style={[styles.cardTitle, { color: getSenderNameColor(mUid) }]} numberOfLines={1}>
                                  {mName}
                                </Text>
                                <Text style={styles.cardSubtitle}>
                                  {isOwner ? 'Group Creator (Protected)' : isAdmin ? 'Admin' : 'Member'}
                                </Text>
                              </View>
                            </TouchableOpacity>

                            {canManageOther && (
                              <View style={{ flexDirection: 'row', gap: 5 }}>
                                <TouchableOpacity
                                  style={[styles.roleToggleBtn, isAdmin && styles.roleToggleBtnActive]}
                                  onPress={() => handleToggleGroupAdmin(settingsGroup, mUid)}
                                >
                                  <Text
                                    style={[
                                      styles.roleToggleText,
                                      isAdmin && { color: '#EF4444' },
                                    ]}
                                  >
                                    {isAdmin ? 'Demote' : 'Admin'}
                                  </Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                  style={styles.kickBtn}
                                  onPress={() => handleKickUserFromGroup(settingsGroup, mUid)}
                                >
                                  <Text style={styles.kickBtnText}>Kick</Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                  style={styles.rejectBtn}
                                  onPress={() => handleBanUserFromGroup(settingsGroup, mUid)}
                                >
                                  <Text style={styles.rejectBtnText}>Ban</Text>
                                </TouchableOpacity>
                              </View>
                            )}
                          </View>
                        );
                      })}

                      {isCurrentUserGroupAdmin(settingsGroup) && (settingsGroup.bannedUsers?.length || 0) > 0 && (
                        <>
                          <Text style={[styles.sectionHeading, { marginTop: 18 }]}>
                            Banned Users ({settingsGroup.bannedUsers.length})
                          </Text>
                          {settingsGroup.bannedUsers.map(bUid => {
                            const bUser = allUsers.find(u => u.uid === bUid);
                            const bName = getDisplayName(bUser) || bUid;
                            return (
                              <View key={bUid} style={styles.manageRow}>
                                <TouchableOpacity onPress={() => handleOpenUserProfile(bUid, bName)}>
                                  <Text style={styles.cardTitle}>{bName}</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                  style={styles.approveBtn}
                                  onPress={() => handleUnbanUserFromGroup(settingsGroup, bUid)}
                                >
                                  <Text style={styles.approveBtnText}>Unban</Text>
                                </TouchableOpacity>
                              </View>
                            );
                          })}
                        </>
                      )}
                    </>
                  )}
                </ScrollView>
              </>
            ) : activeGroup ? (
              <>
                <View style={styles.roomHeader}>
                  <TouchableOpacity
                    style={styles.backIconBtn}
                    onPress={closeAllChatRooms}
                  >
                    <Ionicons name="arrow-back" size={20} color={theme.text} />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}
                    onPress={() => {
                      if (isMemberInActiveGroup) {
                        handleOpenGroupSettings(activeGroup, 'overview');
                      }
                    }}
                    activeOpacity={isMemberInActiveGroup ? 0.8 : 1}
                  >
                    <View style={styles.groupHeaderAvatar}>
                      {activeGroup.avatar ? (
                        <Image source={{ uri: activeGroup.avatar }} style={styles.avatarImg} />
                      ) : (
                        <Text style={styles.avatarLetter}>
                          {activeGroup.name?.[0]?.toUpperCase() || 'G'}
                        </Text>
                      )}
                    </View>

                    <View style={{ flex: 1 }}>
                      <Text style={styles.roomTitle} numberOfLines={1}>
                        {activeGroup.name}
                      </Text>
                      <Text style={styles.roomSubtitle}>
                        {Array.from(new Set([...activeGroup.admins, ...activeGroup.members])).length}/{activeGroupStageInfo.maxMembersLabel} members • {activeGroup.boostCount || 0} boosts
                        {isMemberInActiveGroup ? ' • Tap row for settings' : ' • Live preview'}
                      </Text>
                    </View>

                    {isMemberInActiveGroup && (
                      <Ionicons name="chevron-forward" size={18} color="#EAB308" />
                    )}
                  </TouchableOpacity>
                </View>

                {activeGroup.pinnedMessage && (
                  <TouchableOpacity
                    style={styles.pinnedBanner}
                    onPress={() => handleJumpToGroupMessage(activeGroup.pinnedMessage!.id)}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="pin" size={14} color="#EAB308" />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.pinnedBannerTitle} numberOfLines={1}>
                        Pinned by {activeGroup.pinnedMessage.senderName}
                      </Text>
                      <Text style={styles.pinnedBannerText} numberOfLines={1}>
                        {activeGroup.pinnedMessage.text}
                      </Text>
                    </View>
                    {isCurrentUserGroupAdmin(activeGroup) && (
                      <TouchableOpacity
                        onPress={() => handleUnpinGroupMessage(activeGroup)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <Ionicons name="close" size={16} color={theme.textMuted} />
                      </TouchableOpacity>
                    )}
                  </TouchableOpacity>
                )}

                <View style={{ flex: 1, overflow: 'hidden', borderRadius: 14, marginTop: 8 }}>
                  {activeGroupWallpaper && activeGroupStageInfo.allowBackground ? (
                    <ImageBackground
                      source={{ uri: activeGroupWallpaper }}
                      style={{ flex: 1 }}
                      imageStyle={{ opacity: 0.25 }}
                    >
                      <ScrollView
                        ref={(el: any) => {
                          groupScrollRef.current = el;
                        }}
                        style={styles.messagesScroll}
                        contentContainerStyle={{ paddingVertical: 12 }}
                        showsVerticalScrollIndicator={false}
                        keyboardShouldPersistTaps="handled"
                      >
                        {groupMessages.length === 0 ? (
                          <Text style={styles.emptyChatHint}>No messages in this group yet.</Text>
                        ) : (
                          groupMessages.map(msg => {
                            const isMe = msg.senderId === currentUserId;
                            const canReplyMsg = !isMe;
                            const senderObj = allUsers.find(u => u.uid === msg.senderId);
                            const senderName = isMe
                              ? getDisplayName(currentUser)
                              : msg.senderName || getDisplayName(senderObj);
                            const nameColor = getSenderNameColor(msg.senderId || senderName);
                            const senderIsAdmin =
                              !!msg.senderId &&
                              (activeGroup.admins.includes(msg.senderId) ||
                                activeGroup.creatorId === msg.senderId);
                            const { imageUri, videoUri } = resolveMessageMedia(msg);
                            const isHighlighted = highlightedMessageId === msg.id;
                            const reactionEntries = Object.entries(msg.reactions || {}).filter(
                              ([, uids]) => Array.isArray(uids) && uids.length > 0
                            );
                            const openGroupSheet = () =>
                              setMessageActionSheet({
                                scope: 'group',
                                group: activeGroup,
                                message: msg,
                              });

                            return (
                              <SwipeableMessageBubble
                                key={msg.id}
                                isMe={isMe}
                                canReply={canReplyMsg}
                                styles={styles}
                                onLayout={e => {
                                  messageOffsetsRef.current[msg.id] = e.nativeEvent.layout.y;
                                }}
                                onTriggerReply={() =>
                                  setGroupReplyTarget(buildReplyPayload(msg, senderName))
                                }
                              >
                                <TouchableOpacity
                                  activeOpacity={0.95}
                                  onLongPress={openGroupSheet}
                                  delayLongPress={260}
                                  style={[styles.bubbleRow, isMe ? styles.bubbleRight : styles.bubbleLeft]}
                                >
                                  <View
                                    style={[
                                      styles.bubble,
                                      isMe ? styles.bubbleMe : styles.bubbleOther,
                                      isHighlighted && styles.highlightedBubble,
                                    ]}
                                  >
                                    <TouchableOpacity
                                      onPress={() => handleOpenUserProfile(msg.senderId, senderName)}
                                      activeOpacity={0.75}
                                      style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 3 }}
                                    >
                                      <Text
                                        style={[
                                          styles.senderTag,
                                          { color: isMe ? '#09090B' : nameColor },
                                        ]}
                                      >
                                        {senderName}
                                      </Text>
                                      {senderIsAdmin && <Text style={styles.adminTag}>ADMIN</Text>}
                                    </TouchableOpacity>
                                    {msg.replyTo && (
                                      <TouchableOpacity
                                        activeOpacity={0.8}
                                        onPress={() => handleJumpToGroupMessage(msg.replyTo!.messageId)}
                                        style={[
                                          styles.replyQuoteBox,
                                          isMe ? styles.replyQuoteBoxMe : styles.replyQuoteBoxOther,
                                        ]}
                                      >
                                        <Text
                                          style={[
                                            styles.replyQuoteAuthor,
                                            {
                                              color: isMe
                                                ? '#09090B'
                                                : getSenderNameColor(
                                                    msg.replyTo.senderId || msg.replyTo.senderName
                                                  ),
                                            },
                                          ]}
                                          numberOfLines={1}
                                        >
                                          {msg.replyTo.senderName}
                                        </Text>
                                        <Text
                                          style={[
                                            styles.replyQuoteText,
                                            isMe && { color: '#27272A' },
                                          ]}
                                          numberOfLines={2}
                                        >
                                          {msg.replyTo.text}
                                        </Text>
                                      </TouchableOpacity>
                                    )}
                                    {videoUri && (
                                      <ChatVideoPreview
                                        uri={videoUri}
                                        style={styles.chatInlineVideo}
                                        styles={styles}
                                        onLongPress={openGroupSheet}
                                        onPress={() =>
                                          handleOpenMediaLightbox({
                                            uri: videoUri,
                                            type: 'video',
                                            caption: msg.text,
                                            senderName,
                                          })
                                        }
                                      />
                                    )}
                                    {imageUri && (
                                      <TouchableOpacity
                                        activeOpacity={0.88}
                                        onLongPress={openGroupSheet}
                                        delayLongPress={260}
                                        onPress={() =>
                                          handleOpenMediaLightbox({
                                            uri: imageUri,
                                            type: 'image',
                                            caption: msg.text,
                                            senderName,
                                          })
                                        }
                                      >
                                        <Image
                                          source={{ uri: imageUri }}
                                          style={styles.chatInlineMedia}
                                          resizeMode="cover"
                                        />
                                      </TouchableOpacity>
                                    )}
                                    {!!msg.text && (
                                      <Text style={[styles.bubbleText, isMe && { color: '#09090B' }]}>
                                        {msg.text}
                                        {msg.edited ? ' (edited)' : ''}
                                      </Text>
                                    )}
                                    <View style={styles.bubbleFooterRow}>
                                      <Text style={[styles.bubbleTime, isMe && { color: '#27272A' }]}>
                                        {formatTimeShort(msg.createdAt)}
                                      </Text>
                                    </View>

                                    {reactionEntries.length > 0 && (
                                      <View style={styles.reactionsRow}>
                                        {reactionEntries.map(([emoji, uids]) => {
                                          const mine = uids.includes(currentUserId);
                                          return (
                                            <TouchableOpacity
                                              key={emoji}
                                              style={[styles.reactionChip, mine && styles.reactionChipMine]}
                                              onPress={() =>
                                                handleToggleEmojiReaction(
                                                  { scope: 'group', groupId: activeGroup.id, message: msg },
                                                  emoji
                                                )
                                              }
                                            >
                                              <Text style={styles.reactionChipText}>
                                                {emoji} {uids.length}
                                              </Text>
                                            </TouchableOpacity>
                                          );
                                        })}
                                      </View>
                                    )}
                                  </View>
                                </TouchableOpacity>
                              </SwipeableMessageBubble>
                            );
                          })
                        )}
                      </ScrollView>
                    </ImageBackground>
                  ) : (
                    <ScrollView
                      ref={(el: any) => {
                        groupScrollRef.current = el;
                      }}
                      style={styles.messagesScroll}
                      contentContainerStyle={{ paddingVertical: 12 }}
                      showsVerticalScrollIndicator={false}
                      keyboardShouldPersistTaps="handled"
                    >
                      {groupMessages.length === 0 ? (
                        <Text style={styles.emptyChatHint}>No messages in this group yet.</Text>
                      ) : (
                        groupMessages.map(msg => {
                          const isMe = msg.senderId === currentUserId;
                          const canReplyMsg = !isMe;
                          const senderObj = allUsers.find(u => u.uid === msg.senderId);
                          const senderName = isMe
                            ? getDisplayName(currentUser)
                            : msg.senderName || getDisplayName(senderObj);
                          const nameColor = getSenderNameColor(msg.senderId || senderName);
                          const senderIsAdmin =
                            !!msg.senderId &&
                            (activeGroup.admins.includes(msg.senderId) ||
                              activeGroup.creatorId === msg.senderId);
                          const { imageUri, videoUri } = resolveMessageMedia(msg);
                          const isHighlighted = highlightedMessageId === msg.id;
                          const reactionEntries = Object.entries(msg.reactions || {}).filter(
                            ([, uids]) => Array.isArray(uids) && uids.length > 0
                          );
                          const openGroupSheet = () =>
                            setMessageActionSheet({
                              scope: 'group',
                              group: activeGroup,
                              message: msg,
                            });

                          return (
                            <SwipeableMessageBubble
                              key={msg.id}
                              isMe={isMe}
                              canReply={canReplyMsg}
                              styles={styles}
                              onLayout={e => {
                                messageOffsetsRef.current[msg.id] = e.nativeEvent.layout.y;
                              }}
                              onTriggerReply={() =>
                                setGroupReplyTarget(buildReplyPayload(msg, senderName))
                              }
                            >
                              <TouchableOpacity
                                activeOpacity={0.95}
                                onLongPress={openGroupSheet}
                                delayLongPress={260}
                                style={[styles.bubbleRow, isMe ? styles.bubbleRight : styles.bubbleLeft]}
                              >
                                <View
                                  style={[
                                    styles.bubble,
                                    isMe ? styles.bubbleMe : styles.bubbleOther,
                                    isHighlighted && styles.highlightedBubble,
                                  ]}
                                >
                                  <TouchableOpacity
                                    onPress={() => handleOpenUserProfile(msg.senderId, senderName)}
                                    activeOpacity={0.75}
                                    style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 3 }}
                                  >
                                    <Text
                                      style={[
                                        styles.senderTag,
                                        { color: isMe ? '#09090B' : nameColor },
                                      ]}
                                    >
                                      {senderName}
                                    </Text>
                                    {senderIsAdmin && <Text style={styles.adminTag}>ADMIN</Text>}
                                  </TouchableOpacity>
                                  {msg.replyTo && (
                                    <TouchableOpacity
                                      activeOpacity={0.8}
                                      onPress={() => handleJumpToGroupMessage(msg.replyTo!.messageId)}
                                      style={[
                                        styles.replyQuoteBox,
                                        isMe ? styles.replyQuoteBoxMe : styles.replyQuoteBoxOther,
                                      ]}
                                    >
                                      <Text
                                        style={[
                                          styles.replyQuoteAuthor,
                                          {
                                            color: isMe
                                              ? '#09090B'
                                              : getSenderNameColor(
                                                  msg.replyTo.senderId || msg.replyTo.senderName
                                                ),
                                          },
                                        ]}
                                        numberOfLines={1}
                                      >
                                        {msg.replyTo.senderName}
                                      </Text>
                                      <Text
                                        style={[
                                          styles.replyQuoteText,
                                          isMe && { color: '#27272A' },
                                        ]}
                                        numberOfLines={2}
                                      >
                                        {msg.replyTo.text}
                                      </Text>
                                    </TouchableOpacity>
                                  )}
                                  {videoUri && (
                                    <ChatVideoPreview
                                      uri={videoUri}
                                      style={styles.chatInlineVideo}
                                      styles={styles}
                                      onLongPress={openGroupSheet}
                                      onPress={() =>
                                        handleOpenMediaLightbox({
                                          uri: videoUri,
                                          type: 'video',
                                          caption: msg.text,
                                          senderName,
                                        })
                                      }
                                    />
                                  )}
                                  {imageUri && (
                                    <TouchableOpacity
                                      activeOpacity={0.88}
                                      onLongPress={openGroupSheet}
                                      delayLongPress={260}
                                      onPress={() =>
                                        handleOpenMediaLightbox({
                                          uri: imageUri,
                                          type: 'image',
                                          caption: msg.text,
                                          senderName,
                                        })
                                      }
                                    >
                                      <Image
                                        source={{ uri: imageUri }}
                                        style={styles.chatInlineMedia}
                                        resizeMode="cover"
                                      />
                                    </TouchableOpacity>
                                  )}
                                  {!!msg.text && (
                                    <Text style={[styles.bubbleText, isMe && { color: '#09090B' }]}>
                                      {msg.text}
                                      {msg.edited ? ' (edited)' : ''}
                                    </Text>
                                  )}
                                  <View style={styles.bubbleFooterRow}>
                                    <Text style={[styles.bubbleTime, isMe && { color: '#27272A' }]}>
                                      {formatTimeShort(msg.createdAt)}
                                    </Text>
                                  </View>

                                  {reactionEntries.length > 0 && (
                                    <View style={styles.reactionsRow}>
                                      {reactionEntries.map(([emoji, uids]) => {
                                        const mine = uids.includes(currentUserId);
                                        return (
                                          <TouchableOpacity
                                            key={emoji}
                                            style={[styles.reactionChip, mine && styles.reactionChipMine]}
                                            onPress={() =>
                                              handleToggleEmojiReaction(
                                                { scope: 'group', groupId: activeGroup.id, message: msg },
                                                emoji
                                              )
                                            }
                                          >
                                            <Text style={styles.reactionChipText}>
                                              {emoji} {uids.length}
                                            </Text>
                                          </TouchableOpacity>
                                        );
                                      })}
                                    </View>
                                  )}
                                </View>
                              </TouchableOpacity>
                            </SwipeableMessageBubble>
                          );
                        })
                      )}
                    </ScrollView>
                  )}
                </View>

                {isMemberInActiveGroup ? (
                  <>
                    {pendingGroupMedia && (
                      <View style={styles.pendingMediaPreviewBox}>
                        {pendingGroupMedia.type === 'video' ? (
                          <ChatVideoPreview
                            uri={pendingGroupMedia.uri}
                            style={styles.pendingMediaThumb}
                            styles={styles}
                          />
                        ) : (
                          <Image
                            source={{ uri: pendingGroupMedia.uri }}
                            style={styles.pendingMediaThumb}
                            resizeMode="cover"
                          />
                        )}
                        <View style={{ flex: 1 }}>
                          <Text style={styles.pendingMediaTitle}>
                            {pendingGroupMedia.type === 'video' ? 'Video attached' : 'Photo attached'}
                          </Text>
                          <Text style={styles.pendingMediaSub}>
                            Type a message below and press send
                          </Text>
                        </View>
                        <TouchableOpacity onPress={() => setPendingGroupMedia(null)}>
                          <Ionicons name="close-circle" size={22} color="#EF4444" />
                        </TouchableOpacity>
                      </View>
                    )}

                    {groupReplyTarget && (
                      <View style={styles.replyComposerBanner}>
                        <View style={styles.replyComposerAccentBar} />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.replyComposerTitle} numberOfLines={1}>
                            Replying to {groupReplyTarget.senderName}
                          </Text>
                          <Text style={styles.replyComposerText} numberOfLines={1}>
                            {groupReplyTarget.text}
                          </Text>
                        </View>
                        <TouchableOpacity
                          onPress={() => setGroupReplyTarget(null)}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <Ionicons name="close-circle" size={20} color={theme.textMuted} />
                        </TouchableOpacity>
                      </View>
                    )}

                    <View style={styles.composerRow}>
                      <TouchableOpacity
                        style={[styles.mediaAttachBtn, sendingGroupMedia && { opacity: 0.5 }]}
                        onPress={() => handlePickGroupMediaDraft('image')}
                        disabled={sendingGroupMedia}
                        activeOpacity={0.85}
                      >
                        <Ionicons name="image-outline" size={19} color="#EAB308" />
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.mediaAttachBtn, sendingGroupMedia && { opacity: 0.5 }]}
                        onPress={() => handlePickGroupMediaDraft('video')}
                        disabled={sendingGroupMedia}
                        activeOpacity={0.85}
                      >
                        <Ionicons name="videocam-outline" size={19} color="#38BDF8" />
                      </TouchableOpacity>

                      <TextInput
                        style={styles.composerInput}
                        placeholder={
                          pendingGroupMedia ? 'Add text with media...' : 'Write a message...'
                        }
                        placeholderTextColor={theme.textSubtle}
                        value={groupMessageInput}
                        onChangeText={setGroupMessageInput}
                        multiline
                      />
                      <TouchableOpacity
                        style={[styles.sendBtn, sendingGroupMedia && { opacity: 0.5 }]}
                        onPress={handleSendGroupMessage}
                        disabled={sendingGroupMedia}
                        activeOpacity={0.85}
                      >
                        <Ionicons name="send" size={16} color="#09090B" />
                      </TouchableOpacity>
                    </View>
                  </>
                ) : (
                  <View style={styles.joinFooterBox}>
                    <Text style={styles.joinFooterHint}>
                      Watching live messages • Join to send messages & open settings
                    </Text>
                    <TouchableOpacity
                      style={styles.joinGroupPrimaryBtn}
                      onPress={() => handleJoinOrRequestGroup(activeGroup)}
                      activeOpacity={0.85}
                    >
                      <Ionicons
                        name={activeGroup.accessMode === 'private' ? 'lock-closed' : 'enter'}
                        size={17}
                        color="#09090B"
                      />
                      <Text style={styles.joinGroupPrimaryBtnText}>
                        {activeGroup.accessMode === 'private'
                          ? activeGroup.pendingRequests.includes(currentUserId)
                            ? 'Cancel Join Request'
                            : 'Request to Join'
                          : 'Join Group'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </>
            ) : null}

            {renderMessageOverlays()}
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Target User Followers / Following List Modal */}
      <Modal
        visible={!!targetActiveModalList && !!liveProfileUser}
        transparent
        animationType="slide"
        onRequestClose={() => setTargetActiveModalList(null)}
      >
        <View style={styles.floatingOverlayCenter}>
          <View style={styles.modalContentCenter}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {targetActiveModalList === 'followers' ? 'Followers 👥' : 'Following 🤝'}
              </Text>
              <TouchableOpacity
                onPress={() => setTargetActiveModalList(null)}
                activeOpacity={0.8}
                style={styles.closeFullScreenBtn}
              >
                <Ionicons name="close" size={22} color={theme.text} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
              {(targetActiveModalList === 'followers' ? targetFollowersList : targetFollowingList)
                .length === 0 ? (
                <Text style={styles.mutedNote}>No users in this list yet.</Text>
              ) : (
                (targetActiveModalList === 'followers' ? targetFollowersList : targetFollowingList).map(
                  item => {
                    const itemName = getDisplayName(item);
                    return (
                      <TouchableOpacity
                        key={item.uid}
                        style={styles.listItem}
                        onPress={() => {
                          setTargetActiveModalList(null);
                          handleOpenUserProfile(item.uid, itemName);
                        }}
                        activeOpacity={0.85}
                      >
                        <View style={styles.smallAvatar}>
                          {item.avatar ? (
                            <Image source={{ uri: item.avatar }} style={styles.avatarImg} />
                          ) : (
                            <Text style={styles.avatarLetter}>
                              {itemName[0]?.toUpperCase() || 'P'}
                            </Text>
                          )}
                        </View>
                        <View style={{ flex: 1 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                            <Text style={styles.cardTitle}>{itemName}</Text>
                            {item.isVip && (
                              <Ionicons name="checkmark-circle" size={14} color="#EAB308" />
                            )}
                          </View>
                          <Text style={styles.cardSubtitle}>
                            📍{normalizeCountry(item.country)}, {normalizeCity(item.city)} 
                            {item.age ? ` | Age: ${item.age}` : ''}
                          </Text>
                        </View>
                        <Ionicons name="chevron-forward" size={18} color={theme.textSubtle} />
                      </TouchableOpacity>
                    );
                  }
                )
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Discover-Style Player Profile Modal */}
      <Modal
        visible={!!liveProfileUser && !targetActiveModalList && !selectedPostModal && !commentsModalPost}
        transparent
        animationType="slide"
        onRequestClose={handleCloseProfileModal}
      >
        <View style={styles.floatingOverlayCenter}>
          {!!liveProfileUser && (
            <View style={styles.profileModalSheet}>
              <View style={styles.modalHeader}>
                <View>
                  <Text style={styles.eyebrow}>Player Profile</Text>
                  <Text style={styles.headerTitle}>
                    World <Text style={styles.accent}>Sports</Text>
                  </Text>
                </View>

                <TouchableOpacity
                  style={styles.closeFullScreenBtn}
                  onPress={handleCloseProfileModal}
                  activeOpacity={0.8}
                >
                  <Ionicons name="close" size={22} color={theme.text} />
                </TouchableOpacity>
              </View>

              {(() => {
                const isBlockedByMe = blockedUsers.includes(liveProfileUser.uid);
                const isBlockingMe =
                  Array.isArray(liveProfileUser.blockedUsers) && currentUserId
                    ? liveProfileUser.blockedUsers.includes(currentUserId)
                    : false;
                const anyBlock =
                  liveProfileUser.uid !== currentUserId &&
                  (isBlockedByMe || isBlockingMe || isProfileBlockedBidirectional);

                return renderDiscoverStyleProfileBody(liveProfileUser, {
                  followersCount: targetFollowersList.length,
                  followingCount: targetFollowingList.length,
                  postsList: liveProfilePosts,
                  isAnyBlock: anyBlock,
                  isBlockedByMe,
                  isBlockingMe,
                  onOpenFollowersList: () => setTargetActiveModalList('followers'),
                  onOpenFollowingList: () => setTargetActiveModalList('following'),
                  onOpenPost: postObj => setSelectedPostModal(postObj),
                  onSecondaryActionPress: () => {
                    const targetObj = liveProfileUser;
                    handleCloseProfileModal();
                    handleOpenPersonalChat(targetObj);
                  },
                  secondaryActionLabel: 'Send Message',
                  secondaryActionIcon: 'chatbubble-ellipses-outline',
                  isSecondaryOutline: false,
                  showFollowButton: true,
                });
              })()}
            </View>
          )}
        </View>
      </Modal>

      {/* Post Detail Modal */}
      <Modal
        visible={!!selectedPostModal}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedPostModal(null)}
      >
        <View style={styles.floatingOverlayCenter}>
          {!!selectedPostModal && (
            <View style={styles.profileModalSheet}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Post Details 📷</Text>
                <TouchableOpacity
                  onPress={() => setSelectedPostModal(null)}
                  activeOpacity={0.8}
                  style={styles.closeFullScreenBtn}
                >
                  <Ionicons name="close" size={22} color={theme.text} />
                </TouchableOpacity>
              </View>

              {renderDiscoverStylePostDetailBody(
                allPosts.find(p => p.id === selectedPostModal.id) || selectedPostModal,
                !selectedPostModal || !!commentsModalPost || !!lightboxMedia,
                (uid, name) => {
                  setSelectedPostModal(null);
                  handleOpenUserProfile(uid, name);
                },
                postObj => {
                  setSelectedPostModal(null);
                  setCommentsModalPost(postObj);
                }
              )}
            </View>
          )}
        </View>
      </Modal>

      {/* Post Comments Modal */}
      <Modal
        visible={!!commentsModalPost}
        transparent
        animationType="slide"
        onRequestClose={() => setCommentsModalPost(null)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.floatingOverlayCenter}
        >
          {!!commentsModalPost && (
            <View style={styles.profileModalSheet}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Comments 💬</Text>
                <TouchableOpacity
                  onPress={() => setCommentsModalPost(null)}
                  activeOpacity={0.8}
                  style={styles.closeFullScreenBtn}
                >
                  <Ionicons name="close" size={22} color={theme.text} />
                </TouchableOpacity>
              </View>

              {renderDiscoverStyleCommentsBody(commentsModalPost, (uid, name) => {
                setCommentsModalPost(null);
                handleOpenUserProfile(uid, name);
              })}
            </View>
          )}
        </KeyboardAvoidingView>
      </Modal>

      {/* Fullscreen Media Lightbox Modal (Outside Chat Rooms) */}
      <Modal
        visible={!!lightboxMedia}
        transparent
        animationType="fade"
        onRequestClose={handleCloseOuterLightbox}
      >
        {!!lightboxMedia && (
          <View style={styles.floatingLightbox}>
            <View style={styles.lightboxTopBar}>
              <TouchableOpacity
                style={styles.closeFullScreenBtn}
                onPress={handleCloseOuterLightbox}
              >
                <Ionicons name="close" size={24} color="#FAFAFA" />
              </TouchableOpacity>
            </View>

            <View style={styles.lightboxBody}>
              {lightboxMedia.type === 'video' ? (
                <FullscreenMediaPlayer
                  key={lightboxMedia.uri}
                  uri={lightboxMedia.uri}
                  styles={styles}
                />
              ) : (
                <Image
                  source={{ uri: lightboxMedia.uri }}
                  style={styles.lightboxImage}
                  resizeMode="contain"
                />
              )}
            </View>

            <View style={styles.lightboxBottomCaptionCard}>
              {!!lightboxMedia.senderName && (
                <Text style={styles.lightboxSender}>{lightboxMedia.senderName}</Text>
              )}
              <Text style={styles.lightboxBottomCaptionText}>
                {lightboxMedia.caption?.trim()
                  ? lightboxMedia.caption
                  : 'No additional text attached'}
              </Text>
            </View>
          </View>
        )}
      </Modal>
    </View>
  );
}

const createStyles = (
  theme: ReturnType<typeof getMessagesTheme>,
  topSafePadding: number,
  roomTopSafePadding: number
) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.bg,
      paddingTop: topSafePadding,
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingBottom: 12,
      marginBottom: 14,
      borderBottomWidth: 1,
      borderBottomColor: theme.border,
    },
    eyebrow: {
      color: '#EAB308',
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 0.5,
      marginBottom: 2,
    },
    headerTitle: {
      color: theme.text,
      fontSize: 24,
      fontWeight: '900',
      fontStyle: 'italic',
      letterSpacing: 1,
    },
    accent: {
      color: '#EAB308',
    },
    subTabsRow: {
      flexDirection: 'row',
      marginHorizontal: 20,
      marginBottom: 12,
      backgroundColor: theme.surface,
      borderRadius: 14,
      padding: 4,
      borderWidth: 1,
      borderColor: theme.border,
      gap: 6,
    },
    subTabBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 10,
      borderRadius: 10,
    },
    subTabBtnActive: {
      backgroundColor: '#EAB308',
    },
    subTabText: {
      color: theme.textMuted,
      fontSize: 13,
      fontWeight: '700',
    },
    subTabTextActive: {
      color: '#09090B',
      fontWeight: '800',
    },
    tabBody: {
      flex: 1,
      paddingHorizontal: 20,
    },
    searchActionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      marginBottom: 10,
    },
    searchBox: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.border,
      paddingHorizontal: 12,
      height: 44,
      gap: 8,
    },
    searchInput: {
      flex: 1,
      color: theme.text,
      fontSize: 14,
    },
    filterBtn: {
      width: 44,
      height: 44,
      borderRadius: 12,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      justifyContent: 'center',
      alignItems: 'center',
      position: 'relative',
    },
    filterBtnActive: {
      backgroundColor: '#EAB308',
      borderColor: '#EAB308',
    },
    filterActiveDot: {
      position: 'absolute',
      top: 7,
      right: 7,
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: '#22C55E',
    },
    iconActionBtn: {
      width: 44,
      height: 44,
      borderRadius: 12,
      backgroundColor: '#EAB308',
      justifyContent: 'center',
      alignItems: 'center',
    },
    filterDrawerCard: {
      backgroundColor: theme.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: theme.border,
      padding: 12,
      marginBottom: 10,
    },
    filterDrawerHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 10,
    },
    filterDrawerTitle: {
      color: theme.textSecondary,
      fontSize: 12,
      fontWeight: '700',
      flex: 1,
    },
    filterResetText: {
      color: '#EAB308',
      fontSize: 12,
      fontWeight: '800',
    },
    multiSportWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      marginBottom: 6,
    },
    sportFilterChip: {
      paddingHorizontal: 11,
      paddingVertical: 7,
      borderRadius: 999,
      backgroundColor: theme.surfaceAlt,
      borderWidth: 1,
      borderColor: theme.borderSubtle,
    },
    sportFilterChipActive: {
      backgroundColor: '#EAB308',
      borderColor: '#EAB308',
    },
    sportFilterChipText: {
      color: theme.textMuted,
      fontSize: 12,
      fontWeight: '600',
    },
    sportFilterChipTextActive: {
      color: '#09090B',
      fontWeight: '800',
    },
    pinHelperText: {
      color: theme.textSubtle,
      fontSize: 11,
      marginBottom: 8,
    },
    compactScopeRow: {
      flexDirection: 'row',
      backgroundColor: theme.surface,
      borderRadius: 12,
      padding: 3,
      borderWidth: 1,
      borderColor: theme.border,
      marginBottom: 10,
      gap: 4,
    },
    compactScopeBtn: {
      flex: 1,
      paddingVertical: 7,
      borderRadius: 9,
      alignItems: 'center',
    },
    compactScopeBtnActive: {
      backgroundColor: '#EAB308',
    },
    compactScopeText: {
      color: theme.textMuted,
      fontSize: 12,
      fontWeight: '700',
    },
    compactScopeTextActive: {
      color: '#09090B',
      fontWeight: '800',
    },
    countrySubheader: {
      color: '#EAB308',
      fontSize: 13,
      fontWeight: '800',
      marginBottom: 8,
    },
    leaderboardSortRow: {
      flexDirection: 'row',
      gap: 8,
      marginBottom: 10,
    },
    sortPillBtn: {
      flex: 1,
      paddingVertical: 8,
      borderRadius: 10,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      alignItems: 'center',
    },
    sortPillBtnActive: {
      backgroundColor: '#EAB308',
      borderColor: '#EAB308',
    },
    sortPillText: {
      color: theme.textMuted,
      fontSize: 12,
      fontWeight: '700',
    },
    sortPillTextActive: {
      color: '#09090B',
      fontWeight: '800',
    },
    leaderboardHeaderBar: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 10,
      paddingBottom: 6,
      borderBottomWidth: 1,
      borderBottomColor: theme.border,
      marginBottom: 8,
    },
    lbColText: {
      color: theme.textSubtle,
      fontSize: 11,
      fontWeight: '800',
    },
    leaderboardRowCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.surface,
      borderRadius: 14,
      padding: 10,
      marginBottom: 8,
      borderWidth: 1,
      borderColor: theme.border,
      gap: 8,
    },
    lbRankNum: {
      fontSize: 13,
      fontWeight: '900',
    },
    lbGroupLogoBox: {
      width: 38,
      height: 38,
      borderRadius: 11,
      backgroundColor: '#EAB30822',
      borderWidth: 1,
      borderColor: '#EAB30866',
      justifyContent: 'center',
      alignItems: 'center',
      overflow: 'hidden',
    },
    lbGroupLogoLetter: {
      color: '#EAB308',
      fontSize: 15,
      fontWeight: '800',
    },
    lbMetricValue: {
      color: theme.text,
      fontSize: 12,
      fontWeight: '800',
    },
    lbStageSub: {
      color: theme.textSubtle,
      fontSize: 10,
      fontWeight: '700',
    },
    listCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.surface,
      borderRadius: 14,
      padding: 12,
      marginBottom: 10,
      borderWidth: 1,
      borderColor: theme.border,
      gap: 12,
    },
    pinnedListCard: {
      borderColor: '#EAB30899',
      backgroundColor: theme.pinnedCardBg,
    },
    avatarCircle: {
      width: 46,
      height: 46,
      borderRadius: 23,
      backgroundColor: '#EAB30822',
      borderWidth: 1,
      borderColor: '#EAB30855',
      justifyContent: 'center',
      alignItems: 'center',
      overflow: 'hidden',
    },
    smallAvatar: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: '#EAB30822',
      borderWidth: 1,
      borderColor: '#EAB30855',
      justifyContent: 'center',
      alignItems: 'center',
      overflow: 'hidden',
    },
    groupHeaderAvatar: {
      width: 36,
      height: 36,
      borderRadius: 11,
      backgroundColor: '#EAB30822',
      borderWidth: 1,
      borderColor: '#EAB30866',
      justifyContent: 'center',
      alignItems: 'center',
      overflow: 'hidden',
    },
    avatarImg: {
      width: '100%',
      height: '100%',
    },
    avatarLetter: {
      color: '#EAB308',
      fontSize: 16,
      fontWeight: '800',
    },
    cardTopLine: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 3,
      gap: 6,
    },
    cardTitle: {
      color: theme.text,
      fontSize: 15,
      fontWeight: '700',
    },
    timeLabel: {
      color: theme.textSubtle,
      fontSize: 11,
      fontWeight: '600',
    },
    groupSportsSubtitle: {
      color: '#EAB308',
      fontSize: 11,
      fontWeight: '700',
      marginBottom: 2,
    },
    cardSubtitle: {
      color: theme.textMuted,
      fontSize: 13,
    },
    groupBadgeIcon: {
      width: 46,
      height: 46,
      borderRadius: 14,
      borderWidth: 1,
      justifyContent: 'center',
      alignItems: 'center',
    },
    boostBadgeSmall: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 999,
      borderWidth: 1,
      backgroundColor: theme.surfaceAlt,
    },
    boostBadgeSmallText: {
      fontSize: 10,
      fontWeight: '800',
    },
    groupMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 8,
      marginTop: 6,
    },
    metaChipText: {
      color: theme.textSubtle,
      fontSize: 11,
      fontWeight: '600',
    },
    pendingPill: {
      backgroundColor: '#EAB30822',
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: 6,
    },
    pendingPillText: {
      color: '#EAB308',
      fontSize: 11,
      fontWeight: '700',
    },
    emptyCard: {
      backgroundColor: theme.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.border,
      padding: 28,
      alignItems: 'center',
      marginTop: 18,
    },
    emptyTitle: {
      color: theme.text,
      fontSize: 16,
      fontWeight: '700',
      marginTop: 10,
      marginBottom: 4,
    },
    emptySub: {
      color: theme.textMuted,
      fontSize: 13,
      textAlign: 'center',
      marginBottom: 14,
    },
    emptyPrimaryBtn: {
      backgroundColor: '#EAB308',
      paddingHorizontal: 18,
      paddingVertical: 10,
      borderRadius: 10,
    },
    emptyPrimaryBtnText: {
      color: '#09090B',
      fontSize: 13,
      fontWeight: '800',
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: theme.overlay,
      justifyContent: 'flex-end',
    },
    fullScreenSheet: {
      flex: 1,
      backgroundColor: theme.bg,
      paddingTop: roomTopSafePadding,
      paddingHorizontal: 20,
      paddingBottom: 16,
    },
    modalSheet: {
      backgroundColor: theme.surface,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      padding: 20,
      maxHeight: '88%',
      borderTopWidth: 1,
      borderColor: theme.border,
    },
    roomSheet: {
      flex: 1,
      backgroundColor: theme.bg,
      paddingTop: roomTopSafePadding,
      paddingHorizontal: 16,
      paddingBottom: 14,
    },
    newChatHeroBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: theme.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.border,
      padding: 14,
      marginBottom: 12,
    },
    newChatHeroIconBox: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: '#EAB308',
      justifyContent: 'center',
      alignItems: 'center',
    },
    newChatHeroTitle: {
      color: theme.text,
      fontSize: 16,
      fontWeight: '800',
      marginBottom: 2,
    },
    newChatHeroSub: {
      color: theme.textMuted,
      fontSize: 12,
    },
    compactSearchBox: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: '#EAB30855',
      paddingHorizontal: 12,
      height: 44,
      gap: 8,
      marginBottom: 14,
    },
    compactSearchInput: {
      flex: 1,
      color: theme.text,
      fontSize: 13,
    },
    newChatUserCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.border,
      padding: 12,
      marginBottom: 10,
      gap: 12,
    },
    newChatAvatarBox: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: '#EAB30822',
      borderWidth: 1,
      borderColor: '#EAB30866',
      justifyContent: 'center',
      alignItems: 'center',
      overflow: 'hidden',
    },
    newChatUserName: {
      color: theme.text,
      fontSize: 15,
      fontWeight: '800',
    },
    newChatMetaRow: {
      marginTop: 4,
    },
    newChatMetaText: {
      color: theme.textMuted,
      fontSize: 12,
      fontWeight: '600',
    },
    newChatStartBadge: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: '#EAB308',
      justifyContent: 'center',
      alignItems: 'center',
    },
    fullScreenSettingsHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: theme.border,
      marginBottom: 14,
    },
    fullScreenSettingsTitle: {
      color: theme.text,
      fontSize: 18,
      fontWeight: '800',
    },
    closeFullScreenBtn: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: theme.surfaceAlt,
      borderWidth: 1,
      borderColor: theme.borderSubtle,
      justifyContent: 'center',
      alignItems: 'center',
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 14,
    },
    modalTitle: {
      color: theme.text,
      fontSize: 18,
      fontWeight: '800',
    },
    roomHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingBottom: 10,
      borderBottomWidth: 1,
      borderBottomColor: theme.border,
    },
    backIconBtn: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      justifyContent: 'center',
      alignItems: 'center',
    },
    roomTitle: {
      color: theme.text,
      fontSize: 16,
      fontWeight: '800',
    },
    roomSubtitle: {
      color: theme.textMuted,
      fontSize: 11,
      marginTop: 1,
    },
    pinnedBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: theme.pinnedBg,
      borderWidth: 1,
      borderColor: '#EAB30866',
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 8,
      marginTop: 8,
    },
    pinnedBannerTitle: {
      color: '#EAB308',
      fontSize: 11,
      fontWeight: '800',
    },
    pinnedBannerText: {
      color: theme.textSecondary,
      fontSize: 12,
      marginTop: 1,
    },
    messagesScroll: {
      flex: 1,
    },
    emptyChatHint: {
      color: theme.textSubtle,
      textAlign: 'center',
      marginTop: 36,
      fontSize: 13,
    },
    swipeWrapper: {
      position: 'relative',
      marginBottom: 10,
      maxWidth: '84%',
    },
    swipeAnimatedBubble: {
      maxWidth: '100%',
    },
    swipeReplyIconLeft: {
      position: 'absolute',
      left: -30,
      top: '50%',
      marginTop: -13,
      width: 26,
      height: 26,
      borderRadius: 13,
      backgroundColor: '#EAB308',
      justifyContent: 'center',
      alignItems: 'center',
    },
    swipeReplyIconRight: {
      position: 'absolute',
      right: -30,
      top: '50%',
      marginTop: -13,
      width: 26,
      height: 26,
      borderRadius: 13,
      backgroundColor: '#EAB308',
      justifyContent: 'center',
      alignItems: 'center',
    },
    bubbleRow: {
      maxWidth: '100%',
    },
    bubbleLeft: {
      alignSelf: 'flex-start',
    },
    bubbleRight: {
      alignSelf: 'flex-end',
    },
    bubble: {
      borderRadius: 16,
      paddingHorizontal: 13,
      paddingVertical: 9,
      borderWidth: 1,
    },
    bubbleMe: {
      backgroundColor: '#EAB308',
      borderColor: '#FACC15',
    },
    bubbleOther: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
    },
    highlightedBubble: {
      borderColor: '#38BDF8',
      borderWidth: 2,
    },
    replyQuoteBox: {
      borderLeftWidth: 3,
      borderRadius: 8,
      paddingHorizontal: 8,
      paddingVertical: 5,
      marginBottom: 6,
    },
    replyQuoteBoxMe: {
      backgroundColor: 'rgba(9,9,11,0.12)',
      borderLeftColor: '#09090B',
    },
    replyQuoteBoxOther: {
      backgroundColor: theme.surfaceAlt,
      borderLeftColor: '#EAB308',
    },
    replyQuoteAuthor: {
      fontSize: 11,
      fontWeight: '800',
      marginBottom: 1,
    },
    replyQuoteText: {
      color: theme.textMuted,
      fontSize: 11,
    },
    senderTag: {
      fontSize: 11,
      fontWeight: '800',
    },
    adminTag: {
      color: '#EAB308',
      fontSize: 10,
      fontWeight: '900',
      backgroundColor: '#EAB30822',
      paddingHorizontal: 5,
      paddingVertical: 1,
      borderRadius: 4,
    },
    chatInlineMedia: {
      width: 210,
      height: 150,
      borderRadius: 12,
      marginBottom: 6,
      backgroundColor: theme.surfaceAlt,
    },
    chatInlineVideo: {
      width: 210,
      height: 150,
      borderRadius: 12,
      marginBottom: 6,
    },
    videoPreviewCard: {
      backgroundColor: '#000',
      justifyContent: 'center',
      alignItems: 'center',
      overflow: 'hidden',
      position: 'relative',
    },
    videoPlayCircle: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: 'rgba(234,179,8,0.92)',
      justifyContent: 'center',
      alignItems: 'center',
    },
    bubbleText: {
      color: theme.text,
      fontSize: 14,
      lineHeight: 19,
    },
    bubbleFooterRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'flex-end',
      marginTop: 4,
    },
    bubbleTime: {
      color: theme.textSubtle,
      fontSize: 10,
      textAlign: 'right',
    },
    reactionsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 5,
      marginTop: 6,
    },
    reactionChip: {
      backgroundColor: theme.surfaceAlt,
      borderWidth: 1,
      borderColor: theme.borderSubtle,
      borderRadius: 999,
      paddingHorizontal: 7,
      paddingVertical: 2,
    },
    reactionChipMine: {
      borderColor: '#EAB308',
      backgroundColor: '#EAB30822',
    },
    reactionChipText: {
      color: theme.text,
      fontSize: 11,
      fontWeight: '700',
    },
    pendingMediaPreviewBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: '#EAB30866',
      borderRadius: 12,
      padding: 8,
      marginTop: 8,
    },
    pendingMediaThumb: {
      width: 50,
      height: 50,
      borderRadius: 8,
      backgroundColor: theme.surfaceAlt,
    },
    pendingMediaTitle: {
      color: theme.text,
      fontSize: 12,
      fontWeight: '800',
    },
    pendingMediaSub: {
      color: theme.textMuted,
      fontSize: 11,
      marginTop: 1,
    },
    replyComposerBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 12,
      paddingHorizontal: 10,
      paddingVertical: 7,
      marginTop: 8,
    },
    replyComposerAccentBar: {
      width: 3,
      height: 28,
      borderRadius: 2,
      backgroundColor: '#EAB308',
    },
    replyComposerTitle: {
      color: '#EAB308',
      fontSize: 11,
      fontWeight: '800',
    },
    replyComposerText: {
      color: theme.textMuted,
      fontSize: 12,
      marginTop: 1,
    },
    composerRow: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: 7,
      paddingTop: 8,
      borderTopWidth: 1,
      borderTopColor: theme.border,
    },
    mediaAttachBtn: {
      width: 38,
      height: 42,
      borderRadius: 12,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      justifyContent: 'center',
      alignItems: 'center',
    },
    composerInput: {
      flex: 1,
      backgroundColor: theme.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: theme.border,
      paddingHorizontal: 12,
      paddingVertical: 10,
      color: theme.text,
      fontSize: 14,
      maxHeight: 100,
    },
    sendBtn: {
      width: 42,
      height: 42,
      borderRadius: 14,
      backgroundColor: '#EAB308',
      justifyContent: 'center',
      alignItems: 'center',
    },
    joinFooterBox: {
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 14,
      padding: 12,
      marginTop: 8,
      gap: 8,
    },
    joinFooterHint: {
      color: theme.textMuted,
      fontSize: 12,
      textAlign: 'center',
    },
    joinGroupPrimaryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      backgroundColor: '#EAB308',
      borderRadius: 12,
      paddingVertical: 12,
    },
    joinGroupPrimaryBtnText: {
      color: '#09090B',
      fontSize: 14,
      fontWeight: '800',
    },
    fieldLabel: {
      color: theme.textSecondary,
      fontSize: 13,
      fontWeight: '700',
      marginBottom: 6,
      marginTop: 10,
    },
    input: {
      backgroundColor: theme.surfaceAlt,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.borderSubtle,
      paddingHorizontal: 14,
      paddingVertical: 11,
      color: theme.text,
      fontSize: 14,
    },
    privacyRow: {
      flexDirection: 'row',
      gap: 10,
      marginTop: 4,
    },
    privacyCard: {
      flex: 1,
      backgroundColor: theme.surfaceAlt,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.borderSubtle,
      padding: 12,
      alignItems: 'center',
      gap: 4,
    },
    privacyCardPublic: {
      borderColor: '#22C55E',
      backgroundColor: '#22C55E12',
    },
    privacyCardPrivate: {
      borderColor: '#EAB308',
      backgroundColor: '#EAB30812',
    },
    privacyTitle: {
      color: theme.text,
      fontSize: 14,
      fontWeight: '800',
    },
    privacySub: {
      color: theme.textMuted,
      fontSize: 11,
      textAlign: 'center',
    },
    primarySubmitBtn: {
      backgroundColor: '#EAB308',
      borderRadius: 12,
      paddingVertical: 13,
      alignItems: 'center',
      marginTop: 16,
    },
    primarySubmitBtnText: {
      color: '#09090B',
      fontSize: 15,
      fontWeight: '800',
    },
    settingsPillsRow: {
      flexDirection: 'row',
      gap: 6,
      marginBottom: 14,
    },
    settingsPillBtn: {
      flex: 1,
      paddingVertical: 8,
      borderRadius: 10,
      backgroundColor: theme.surfaceAlt,
      borderWidth: 1,
      borderColor: theme.borderSubtle,
      alignItems: 'center',
    },
    settingsPillActive: {
      backgroundColor: '#EAB308',
      borderColor: '#EAB308',
    },
    settingsPillText: {
      color: theme.textMuted,
      fontSize: 11,
      fontWeight: '700',
    },
    settingsPillTextActive: {
      color: '#09090B',
      fontWeight: '800',
    },
    groupProfileEditRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: theme.surfaceAlt,
      padding: 12,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: theme.borderSubtle,
      marginBottom: 6,
    },
    groupEditAvatarBox: {
      width: 56,
      height: 56,
      borderRadius: 16,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: '#EAB30866',
      justifyContent: 'center',
      alignItems: 'center',
      overflow: 'hidden',
    },
    sectionHeading: {
      color: '#EAB308',
      fontSize: 13,
      fontWeight: '800',
      marginBottom: 8,
    },
    mutedNote: {
      color: theme.textMuted,
      fontSize: 13,
      marginBottom: 10,
    },
    wallpaperActionsRow: {
      flexDirection: 'row',
      gap: 10,
      marginBottom: 10,
    },
    wallpaperPrimaryBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      backgroundColor: '#EAB308',
      borderRadius: 11,
      paddingVertical: 11,
    },
    wallpaperPrimaryBtnText: {
      color: '#09090B',
      fontSize: 13,
      fontWeight: '800',
    },
    wallpaperClearBtn: {
      paddingHorizontal: 14,
      justifyContent: 'center',
      borderRadius: 11,
      backgroundColor: theme.surfaceAlt,
      borderWidth: 1,
      borderColor: theme.borderSubtle,
    },
    wallpaperClearBtnText: {
      color: theme.textSecondary,
      fontSize: 12,
      fontWeight: '700',
    },
    wallpaperPreview: {
      width: '100%',
      height: 150,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.borderSubtle,
      marginBottom: 12,
    },
    boostHeroCard: {
      backgroundColor: theme.surfaceAlt,
      borderRadius: 16,
      borderWidth: 1,
      padding: 14,
      marginBottom: 14,
    },
    boostHeroTop: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      gap: 10,
      marginBottom: 12,
    },
    boostStageChip: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: 5,
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: 999,
      borderWidth: 1,
      marginBottom: 6,
    },
    boostStageChipText: {
      fontSize: 12,
      fontWeight: '800',
    },
    boostHeroSubtitle: {
      color: theme.textSecondary,
      fontSize: 12,
      lineHeight: 17,
    },
    boostTotalBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: '#EAB308',
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 12,
    },
    boostTotalBadgeText: {
      color: '#09090B',
      fontSize: 14,
      fontWeight: '900',
    },
    boostStatsStrip: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.borderSubtle,
      paddingVertical: 9,
      paddingHorizontal: 6,
      marginBottom: 12,
    },
    boostStatBox: {
      flex: 1,
      alignItems: 'center',
    },
    boostStatDivider: {
      width: 1,
      height: 26,
      backgroundColor: theme.borderSubtle,
    },
    boostStatLabel: {
      color: theme.textSubtle,
      fontSize: 10,
      fontWeight: '700',
      marginBottom: 2,
    },
    boostStatValue: {
      color: theme.text,
      fontSize: 12,
      fontWeight: '800',
    },
    progressBarTrack: {
      height: 8,
      borderRadius: 999,
      backgroundColor: theme.surface,
      overflow: 'hidden',
      marginBottom: 7,
    },
    progressBarFill: {
      height: '100%',
      borderRadius: 999,
    },
    boostProgressCaption: {
      color: theme.textMuted,
      fontSize: 11,
      fontWeight: '600',
    },
    boostSectionHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 8,
    },
    boostSectionHint: {
      color: theme.textSubtle,
      fontSize: 11,
      fontWeight: '700',
    },
    boostPackCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.surfaceAlt,
      borderRadius: 14,
      borderWidth: 1,
      padding: 12,
      marginBottom: 10,
      gap: 11,
    },
    boostPackIconBadge: {
      width: 40,
      height: 40,
      borderRadius: 12,
      borderWidth: 1,
      justifyContent: 'center',
      alignItems: 'center',
    },
    boostPackTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginBottom: 3,
      flexWrap: 'wrap',
    },
    boostPackTitle: {
      color: theme.text,
      fontSize: 14,
      fontWeight: '800',
    },
    packTagPill: {
      borderWidth: 1,
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: 999,
    },
    boostPackTagText: {
      fontSize: 10,
      fontWeight: '800',
    },
    boostPackPerk: {
      color: theme.textMuted,
      fontSize: 11,
      lineHeight: 15,
    },
    boostBuyPill: {
      paddingHorizontal: 13,
      paddingVertical: 8,
      borderRadius: 10,
    },
    boostBuyPillText: {
      color: '#09090B',
      fontSize: 13,
      fontWeight: '900',
    },
    stageRoadmapCard: {
      flexDirection: 'row',
      alignItems: 'center',
      borderRadius: 14,
      borderWidth: 1,
      padding: 11,
      marginBottom: 8,
      gap: 10,
    },
    stageTierBadge: {
      width: 34,
      height: 34,
      borderRadius: 10,
      borderWidth: 1,
      justifyContent: 'center',
      alignItems: 'center',
    },
    stageTierBadgeText: {
      fontSize: 12,
      fontWeight: '900',
    },
    stageTitleLine: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 6,
      marginBottom: 2,
    },
    stageCardTitle: {
      fontSize: 13,
      fontWeight: '800',
      flex: 1,
    },
    stageThresholdTag: {
      color: theme.textSubtle,
      fontSize: 11,
      fontWeight: '700',
    },
    stageCardSub: {
      color: theme.textMuted,
      fontSize: 11,
      lineHeight: 15,
    },
    mediaGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
    },
    mediaTile: {
      width: '48%',
      backgroundColor: theme.surfaceAlt,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.borderSubtle,
      overflow: 'hidden',
    },
    mediaTileImg: {
      width: '100%',
      height: 118,
      backgroundColor: theme.surface,
    },
    mediaTileCaption: {
      color: theme.textSecondary,
      fontSize: 11,
      fontWeight: '600',
      padding: 7,
    },
    manageRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      backgroundColor: theme.surfaceAlt,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.borderSubtle,
      padding: 10,
      marginBottom: 8,
      gap: 8,
    },
    approveBtn: {
      backgroundColor: '#22C55E',
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 8,
    },
    approveBtnText: {
      color: '#09090B',
      fontSize: 12,
      fontWeight: '800',
    },
    rejectBtn: {
      backgroundColor: '#EF444422',
      borderWidth: 1,
      borderColor: '#EF4444',
      paddingHorizontal: 9,
      paddingVertical: 6,
      borderRadius: 8,
    },
    rejectBtnText: {
      color: '#EF4444',
      fontSize: 11,
      fontWeight: '800',
    },
    kickBtn: {
      backgroundColor: '#F9731622',
      borderWidth: 1,
      borderColor: '#F97316',
      paddingHorizontal: 9,
      paddingVertical: 6,
      borderRadius: 8,
    },
    kickBtnText: {
      color: '#F97316',
      fontSize: 11,
      fontWeight: '800',
    },
    roleToggleBtn: {
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: '#EAB308',
      paddingHorizontal: 9,
      paddingVertical: 6,
      borderRadius: 8,
    },
    roleToggleBtnActive: {
      borderColor: '#EF4444',
    },
    roleToggleText: {
      color: '#EAB308',
      fontSize: 11,
      fontWeight: '800',
    },
    membershipActionsBox: {
      marginTop: 22,
      paddingTop: 16,
      borderTopWidth: 1,
      borderTopColor: theme.borderSubtle,
      gap: 10,
    },
    leaveGroupBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: '#F9731618',
      borderWidth: 1,
      borderColor: '#F97316',
      borderRadius: 12,
      paddingVertical: 12,
    },
    leaveGroupBtnText: {
      color: '#F97316',
      fontSize: 14,
      fontWeight: '800',
    },
    closeGroupBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: '#EF444418',
      borderWidth: 1,
      borderColor: '#EF4444',
      borderRadius: 12,
      paddingVertical: 12,
    },
    closeGroupBtnText: {
      color: '#EF4444',
      fontSize: 14,
      fontWeight: '800',
    },
    actionSheetBackdrop: {
      flex: 1,
      backgroundColor: theme.sheetBackdrop,
      justifyContent: 'flex-end',
    },
    actionSheetBox: {
      backgroundColor: theme.surface,
      borderTopLeftRadius: 22,
      borderTopRightRadius: 22,
      borderTopWidth: 1,
      borderColor: theme.border,
      padding: 18,
      paddingBottom: 28,
    },
    actionSheetLabel: {
      color: theme.textMuted,
      fontSize: 12,
      fontWeight: '700',
      marginBottom: 8,
    },
    emojiPickerScroll: {
      maxHeight: 46,
      marginBottom: 12,
    },
    emojiPickerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingRight: 8,
    },
    emojiChoiceBtn: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: theme.surfaceAlt,
      borderWidth: 1,
      borderColor: theme.borderSubtle,
      justifyContent: 'center',
      alignItems: 'center',
    },
    emojiChoiceBtnSelected: {
      borderColor: '#EAB308',
      backgroundColor: '#EAB30828',
    },
    emojiChoiceText: {
      fontSize: 20,
    },
    actionRowBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 12,
      borderTopWidth: 1,
      borderTopColor: theme.border,
    },
    actionRowBtnText: {
      color: theme.text,
      fontSize: 14,
      fontWeight: '700',
    },
    floatingOverlayCenter: {
      flex: 1,
      backgroundColor: theme.centerOverlay,
      justifyContent: 'center',
      padding: 16,
    },
    modalContentCenter: {
      backgroundColor: theme.surface,
      borderRadius: 20,
      padding: 20,
      borderWidth: 1,
      borderColor: theme.border,
    },
    profileModalSheet: {
      backgroundColor: theme.surface,
      borderRadius: 20,
      padding: 20,
      maxHeight: '88%',
      minHeight: 360,
      borderWidth: 1,
      borderColor: theme.border,
      flex: 1,
    },
    profileCenterHeader: {
      alignItems: 'center',
      marginBottom: 16,
    },
    profileAvatarLg: {
      width: 82,
      height: 82,
      borderRadius: 41,
      backgroundColor: theme.surfaceAlt,
      borderWidth: 2,
      borderColor: '#EAB308',
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 10,
      overflow: 'hidden',
    },
    avatarImage: {
      width: '100%',
      height: '100%',
    },
    profileAvatarLgText: {
      color: '#EAB308',
      fontSize: 32,
      fontWeight: 'bold',
    },
    profileModalName: {
      color: theme.text,
      fontSize: 21,
      fontWeight: 'bold',
      marginBottom: 4,
    },
    profileSportsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'center',
      gap: 6,
      marginVertical: 6,
    },
    profileSportPill: {
      backgroundColor: theme.surfaceAlt,
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderWidth: 1,
      borderColor: theme.borderSubtle,
    },
    profileSportPillText: {
      color: '#EAB308',
      fontSize: 12,
      fontWeight: '600',
    },
    profileMetaLine: {
      color: theme.textMuted,
      fontSize: 12,
      marginTop: 4,
      textAlign: 'center',
    },
    profileStatsBar: {
      flexDirection: 'row',
      justifyContent: 'space-around',
      alignItems: 'center',
      backgroundColor: theme.surfaceAlt,
      borderRadius: 14,
      paddingVertical: 12,
      marginBottom: 14,
      borderWidth: 1,
      borderColor: theme.borderSubtle,
    },
    profileStatItem: {
      alignItems: 'center',
      flex: 1,
    },
    profileStatNum: {
      color: theme.text,
      fontSize: 17,
      fontWeight: 'bold',
    },
    profileStatLabel: {
      color: theme.textMuted,
      fontSize: 11,
      marginTop: 2,
    },
    profileFollowBtn: {
      backgroundColor: '#EAB308',
      borderRadius: 12,
      paddingVertical: 12,
      alignItems: 'center',
    },
    profileFollowingBtnAlt: {
      backgroundColor: theme.surfaceAlt,
      borderWidth: 1,
      borderColor: '#EAB308',
    },
    profileFollowBtnText: {
      color: '#09090B',
      fontSize: 14,
      fontWeight: 'bold',
    },
    profilePrimaryBtn: {
      backgroundColor: '#EAB308',
      borderRadius: 12,
      paddingVertical: 12,
      paddingHorizontal: 16,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    profilePrimaryBtnText: {
      color: '#09090B',
      fontSize: 14,
      fontWeight: '800',
    },
    profileBlockBtn: {
      alignSelf: 'flex-start',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 9,
      paddingVertical: 5,
      borderRadius: 8,
      backgroundColor: '#EF444415',
      borderWidth: 1,
      borderColor: '#EF444455',
    },
    profileBlockBtnText: {
      color: '#EF4444',
      fontSize: 11,
      fontWeight: '700',
    },
    privateAccountBox: {
      backgroundColor: theme.surfaceAlt,
      borderRadius: 14,
      padding: 24,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: theme.borderSubtle,
      marginTop: 8,
    },
    privateAccountTitle: {
      color: theme.text,
      fontSize: 16,
      fontWeight: 'bold',
      marginBottom: 4,
    },
    privateAccountText: {
      color: theme.textMuted,
      fontSize: 13,
      textAlign: 'center',
    },
    postsSectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginBottom: 10,
    },
    profileSectionTitle: {
      color: '#EAB308',
      fontSize: 14,
      fontWeight: 'bold',
    },
    emptyPostsBox: {
      backgroundColor: theme.surfaceAlt,
      borderRadius: 14,
      padding: 24,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: theme.borderSubtle,
    },
    emptyPostsText: {
      color: theme.textMuted,
      fontSize: 13,
      marginTop: 8,
    },
    postsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    postThumbnailBox: {
      width: (width - 88) / 3,
      height: (width - 88) / 3,
      borderRadius: 10,
      overflow: 'hidden',
      backgroundColor: theme.surfaceAlt,
      borderWidth: 1,
      borderColor: theme.borderSubtle,
    },
    postThumbnailImage: {
      width: '100%',
      height: '100%',
    },
    videoBadgeOverlay: {
      position: 'absolute',
      top: 6,
      right: 6,
      backgroundColor: 'rgba(0,0,0,0.65)',
      borderRadius: 6,
      padding: 3,
    },
    postDetailCard: {
      backgroundColor: theme.surfaceAlt,
      borderRadius: 14,
      padding: 14,
      borderWidth: 1,
      borderColor: theme.borderSubtle,
    },
    postDetailHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 10,
      gap: 10,
    },
    postDetailAvatarBox: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: '#EAB308',
      justifyContent: 'center',
      alignItems: 'center',
      overflow: 'hidden',
    },
    postDetailAvatarPlaceholder: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: theme.surface,
      justifyContent: 'center',
      alignItems: 'center',
    },
    postDetailAvatarPlaceholderText: {
      color: '#EAB308',
      fontSize: 14,
      fontWeight: 'bold',
    },
    postDetailUserInfo: {
      flex: 1,
    },
    postDetailUserName: {
      color: theme.text,
      fontSize: 14,
      fontWeight: 'bold',
    },
    postSportBadge: {
      backgroundColor: theme.surface,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: theme.borderSubtle,
    },
    postSportBadgeText: {
      color: '#EAB308',
      fontSize: 11,
      fontWeight: '600',
    },
    postDetailTime: {
      color: theme.textSubtle,
      fontSize: 11,
    },
    postTopRightReportIcon: {
      padding: 4,
    },
    postDetailBodyText: {
      color: theme.textSecondary,
      fontSize: 14,
      lineHeight: 20,
      marginBottom: 12,
    },
    postDetailMediaBox: {
      width: '100%',
      height: 280,
      borderRadius: 12,
      overflow: 'hidden',
      backgroundColor: '#000',
      marginBottom: 12,
    },
    postDetailMediaContent: {
      width: '100%',
      height: '100%',
    },
    postDetailActionsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-around',
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: theme.borderSubtle,
    },
    postActionBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingVertical: 4,
    },
    postActionText: {
      color: theme.textMuted,
      fontSize: 13,
      fontWeight: '600',
    },
    commentRow: {
      flexDirection: 'row',
      gap: 8,
      marginBottom: 12,
    },
    commentAvatar: {
      width: 28,
      height: 28,
      borderRadius: 14,
    },
    commentAvatarPlaceholder: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: theme.surfaceAlt,
      justifyContent: 'center',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: '#EAB30866',
    },
    commentBubble: {
      flex: 1,
      backgroundColor: theme.surfaceAlt,
      borderRadius: 12,
      padding: 10,
      borderWidth: 1,
      borderColor: theme.borderSubtle,
    },
    commentUser: {
      color: '#EAB308',
      fontSize: 12,
      fontWeight: 'bold',
    },
    commentTimeText: {
      color: theme.textSubtle,
      fontSize: 10,
    },
    commentText: {
      color: theme.textSecondary,
      fontSize: 13,
      lineHeight: 18,
    },
    commentInputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: theme.border,
    },
    commentInput: {
      flex: 1,
      backgroundColor: theme.surfaceAlt,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 10,
      color: theme.text,
      fontSize: 13,
      borderWidth: 1,
      borderColor: theme.borderSubtle,
    },
    commentSendBtn: {
      backgroundColor: '#EAB308',
      width: 38,
      height: 38,
      borderRadius: 12,
      justifyContent: 'center',
      alignItems: 'center',
    },
    listItem: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.surfaceAlt,
      borderRadius: 12,
      padding: 12,
      marginBottom: 10,
      borderWidth: 1,
      borderColor: theme.borderSubtle,
      gap: 10,
    },
    floatingLightbox: {
      flex: 1,
      backgroundColor: '#050507',
      justifyContent: 'space-between',
      paddingTop: roomTopSafePadding,
      paddingBottom: 24,
      paddingHorizontal: 16,
    },
    lightboxTopBar: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      alignItems: 'center',
      marginBottom: 8,
    },
    lightboxBody: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
    },
    lightboxImage: {
      width: '100%',
      height: '82%',
      borderRadius: 14,
    },
    lightboxVideo: {
      width: '100%',
      height: '72%',
      borderRadius: 14,
      backgroundColor: '#000',
    },
    lightboxBottomCaptionCard: {
      backgroundColor: 'rgba(20, 20, 25, 0.94)',
      borderWidth: 1,
      borderColor: '#2E2E38',
      borderRadius: 14,
      paddingHorizontal: 14,
      paddingVertical: 11,
      marginTop: 10,
    },
    lightboxSender: {
      color: '#EAB308',
      fontSize: 12,
      fontWeight: '800',
      marginBottom: 3,
    },
    lightboxBottomCaptionText: {
      color: '#FAFAFA',
      fontSize: 14,
      lineHeight: 20,
    },
  });