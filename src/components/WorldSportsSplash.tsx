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
};

// עדכן לנתיב התמונה הקיימת בתיקיית assets שבשורש הפרויקט (למשל ../../assets/icon.png)
const APP_LOGO = require('../../assets/notification-icon.png');

export function WorldSportsSplash({
  visible,
  onFinish,
  durationMs = 5000,
}: WorldSportsSplashProps) {
  const [rendered, setRendered] = useState(visible);

  const containerOpacity = useRef(new Animated.Value(1)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const logoScale = useRef(new Animated.Value(0.88)).current;
  const ringScale = useRef(new Animated.Value(0.75)).current;
  const ringOpacity = useRef(new Animated.Value(0)).current;
  const sheenTranslate = useRef(new Animated.Value(-180)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;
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
    logoScale.setValue(0.88);
    ringScale.setValue(0.75);
    ringOpacity.setValue(0);
    sheenTranslate.setValue(-180);
    progressAnim.setValue(0);

    const entrance = Animated.parallel([
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 520,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(logoScale, {
        toValue: 1,
        friction: 7,
        tension: 65,
        useNativeDriver: true,
      }),
    ]);

    const radarPulse = Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(ringOpacity, {
            toValue: 0.45,
            duration: 220,
            easing: Easing.out(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(ringScale, {
            toValue: 1.75,
            duration: 1550,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
        Animated.timing(ringOpacity, {
          toValue: 0,
          duration: 380,
          easing: Easing.in(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(ringScale, {
          toValue: 0.75,
          duration: 0,
          useNativeDriver: true,
        }),
      ])
    );

    const sheenLoop = Animated.loop(
      Animated.sequence([
        Animated.delay(700),
        Animated.timing(sheenTranslate, {
          toValue: 180,
          duration: 950,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(sheenTranslate, {
          toValue: -180,
          duration: 0,
          useNativeDriver: true,
        }),
        Animated.delay(550),
      ])
    );

    const progressBar = Animated.timing(progressAnim, {
      toValue: 1,
      duration: durationMs,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: false,
    });

    entrance.start();
    radarPulse.start();
    sheenLoop.start();
    progressBar.start();

    const timer = setTimeout(() => {
      radarPulse.stop();
      sheenLoop.stop();

      Animated.timing(containerOpacity, {
        toValue: 0,
        duration: 380,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished && mounted.current) {
          setRendered(false);
          onFinish?.();
        }
      });
    }, durationMs);

    return () => {
      clearTimeout(timer);
      radarPulse.stop();
      sheenLoop.stop();
    };
  }, [
    visible,
    durationMs,
    onFinish,
    containerOpacity,
    logoOpacity,
    logoScale,
    ringScale,
    ringOpacity,
    sheenTranslate,
    progressAnim,
  ]);

  if (!rendered) return null;

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <Animated.View
      pointerEvents={visible ? 'auto' : 'none'}
      style={[styles.overlay, { opacity: containerOpacity }]}
    >
      <View pointerEvents="none" style={styles.gridRingOuter} />
      <View pointerEvents="none" style={styles.gridRingInner} />
      <View pointerEvents="none" style={styles.glow} />

      <Animated.View
        style={[
          styles.centerBlock,
          { opacity: logoOpacity, transform: [{ scale: logoScale }] },
        ]}
      >
        <View style={styles.badgeStage}>
          <Animated.View
            pointerEvents="none"
            style={[
              styles.pulseRing,
              { opacity: ringOpacity, transform: [{ scale: ringScale }] },
            ]}
          />

          <View style={styles.badge}>
            <Image
              source={APP_LOGO}
              style={styles.logoImage}
              resizeMode="cover"
            />
            <Animated.View
              pointerEvents="none"
              style={[
                styles.sheenBand,
                { transform: [{ translateX: sheenTranslate }, { rotate: '24deg' }] },
              ]}
            />
          </View>
        </View>

        <Text style={styles.brandWordmark}>
          <Text style={styles.worldText}>World </Text>
          <Text style={styles.sportsText}>Sports</Text>
        </Text>

        <View style={styles.pillRow}>
          <View style={styles.liveDot} />
          <Text style={styles.subtitle}>LIVE RADAR • COURTS • SQUADS</Text>
        </View>
      </Animated.View>

      <View style={styles.bottomArea}>
        <View style={styles.progressTrack}>
          <Animated.View style={[styles.progressFill, { width: progressWidth }]} />
        </View>
        <Text style={styles.bottomHint}>SYNCING NEARBY MATCHES</Text>
      </View>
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
    backgroundColor: '#06080C',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
  },
  glow: {
    position: 'absolute',
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: '#facc15',
    opacity: 0.08,
  },
  gridRingOuter: {
    position: 'absolute',
    width: 320,
    height: 320,
    borderRadius: 160,
    borderWidth: 1,
    borderColor: 'rgba(250, 204, 21, 0.09)',
  },
  gridRingInner: {
    position: 'absolute',
    width: 210,
    height: 210,
    borderRadius: 105,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  centerBlock: {
    alignItems: 'center',
  },
  badgeStage: {
    width: 118,
    height: 118,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 22,
  },
  pulseRing: {
    position: 'absolute',
    width: 98,
    height: 98,
    borderRadius: 32,
    borderWidth: 2,
    borderColor: '#facc15',
  },
  badge: {
    width: 98,
    height: 98,
    borderRadius: 32,
    backgroundColor: '#11151E',
    borderWidth: 1.5,
    borderColor: '#facc15',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    shadowColor: '#facc15',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 12,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  sheenBand: {
    position: 'absolute',
    width: 44,
    height: 180,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  brandWordmark: {
    fontSize: 34,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 0.6,
  },
  worldText: {
    color: '#FFFFFF',
  },
  sportsText: {
    color: '#EAB308',
  },
  pillRow: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(250, 204, 21, 0.2)',
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#facc15',
  },
  subtitle: {
    color: '#D4D4D8',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  bottomArea: {
    position: 'absolute',
    bottom: 68,
    alignItems: 'center',
    width: '100%',
  },
  progressTrack: {
    width: 210,
    height: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#facc15',
  },
  bottomHint: {
    marginTop: 10,
    color: '#71717A',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.8,
  },
});