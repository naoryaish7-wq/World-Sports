import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  StyleSheet,
  Text,
  View,
} from 'react-native';

type WorldSportsSplashProps = {
  visible: boolean;
  onFinish?: () => void;
  durationMs?: number;
  backgroundColor?: string;
  tagline?: string;
};

// עדכן לנתיב התמונה הקיימת בתיקיית assets שבשורש הפרויקט
const APP_LOGO = require('../../assets/notification-icon.png');

export function WorldSportsSplash({
  visible,
  onFinish,
  durationMs = 1200,
  backgroundColor = '#000000',
  tagline = 'PLAY BEYOND EVERY BORDER',
}: WorldSportsSplashProps) {
  const [rendered, setRendered] = useState(visible);

  const containerOpacity = useRef(new Animated.Value(1)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const taglineOpacity = useRef(new Animated.Value(0)).current;
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (!visible) return;

    setRendered(true);
    containerOpacity.setValue(1);
    logoOpacity.setValue(0);
    taglineOpacity.setValue(0);

    const fadeOutDuration = 180;
    const fadeOutStart = Math.max(0, durationMs - fadeOutDuration);

    Animated.parallel([
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 140,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.delay(80),
        Animated.timing(taglineOpacity, {
          toValue: 0.85,
          duration: 180,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    ]).start();

    const timer = setTimeout(() => {
      Animated.timing(containerOpacity, {
        toValue: 0,
        duration: fadeOutDuration,
        easing: Easing.in(Easing.ease),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished && mounted.current) {
          setRendered(false);
          onFinish?.();
        }
      });
    }, fadeOutStart);

    return () => {
      clearTimeout(timer);
    };
  }, [visible, durationMs, onFinish, containerOpacity, logoOpacity, taglineOpacity]);

  if (!rendered) return null;

  return (
    <Animated.View
      pointerEvents={visible ? 'auto' : 'none'}
      style={[
        styles.overlay,
        { backgroundColor, opacity: containerOpacity },
      ]}
    >
      <Animated.View style={{ opacity: logoOpacity, backgroundColor }}>
        <Image
          source={APP_LOGO}
          style={styles.logoImage}
          resizeMode="contain"
        />
      </Animated.View>

      <Animated.View
        pointerEvents="none"
        style={[styles.bottomTaglineWrap, { opacity: taglineOpacity }]}
      >
        <View style={styles.accentLine} />
        <Text style={styles.taglineText}>{tagline}</Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
  },
  logoImage: {
    width: 170,
    height: 170,
  },
  bottomTaglineWrap: {
    position: 'absolute',
    bottom: 64,
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 24,
  },
  accentLine: {
    width: 28,
    height: 1.5,
    borderRadius: 1,
    backgroundColor: '#facc15',
    opacity: 0.75,
  },
  taglineText: {
    color: '#F4F4F5',
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 2.6,
    textAlign: 'center',
    textTransform: 'uppercase',
  },
});