import React, { useEffect, useRef } from "react";
import { Animated, Easing, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { VideoView, useVideoPlayer } from "expo-video";

/**
 * Splash video. To use your generated clip:
 *   1. Save it as apps/mobile/assets/splash.mp4 (9:16, ≤ 6 s, H.264, ideally < 3 MB).
 *   2. Replace `null` below with: require("../../assets/splash.mp4")
 *   3. Rebuild the app (EAS) — assets are bundled at build time.
 * While it's null, an animated logo intro is shown instead.
 */
const SPLASH_VIDEO: number | null = require("../../assets/splash.mp4");

// Matches the video's background (and the native splash in app.json), so launch → video → app has no colour jump.
const NAVY = "#000215";
const SKY = "#7CC4FF";
const MAX_MS = 8000; // never hold the user longer than this, even if the video stalls
const TEXT_AT = 3.9; // seconds into the clip: the logo has settled, so the wordmark can start
const HOLD_MS = 900; // how long the finished title card stays before fading into the app
const WORD = "AquaFlow";
const TAGLINE = "PURE WATER, DELIVERED";

export function Splash({ onDone }: { onDone: () => void }) {
  return SPLASH_VIDEO ? <VideoSplash source={SPLASH_VIDEO} onDone={onDone} /> : <LogoSplash onDone={onDone} />;
}

function VideoSplash({ source, onDone }: { source: number; onDone: () => void }) {
  const done = useRef(false);
  const textStarted = useRef(false);
  const fade = useRef(new Animated.Value(1)).current;
  const letters = useRef(WORD.split("").map(() => new Animated.Value(0))).current;
  const line = useRef(new Animated.Value(0)).current;
  const tag = useRef(new Animated.Value(0)).current;

  // Fade the frozen last frame + title out over the app instead of cutting away.
  const finish = () => {
    if (done.current) return;
    done.current = true;
    Animated.timing(fade, { toValue: 0, duration: 380, easing: Easing.out(Easing.quad), useNativeDriver: true }).start(onDone);
  };

  // Letters rise in one after another, then a light rule draws out and the tagline fades up.
  const startText = () => {
    if (textStarted.current) return;
    textStarted.current = true;
    Animated.sequence([
      Animated.stagger(55, letters.map((v) =>
        Animated.spring(v, { toValue: 1, useNativeDriver: true, speed: 14, bounciness: 9 }))),
      Animated.parallel([
        Animated.timing(line, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.timing(tag, { toValue: 1, duration: 480, delay: 120, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ]),
      Animated.delay(HOLD_MS),
    ]).start(({ finished }) => finished && finish());
  };

  const player = useVideoPlayer(source, (p) => {
    p.muted = true;
    p.loop = false;
    p.timeUpdateEventInterval = 0.1;
    p.play();
  });
  useEffect(() => {
    const tick = player.addListener("timeUpdate", ({ currentTime }) => currentTime >= TEXT_AT && startText());
    // The clip freezes on its last frame; the title animation decides when we leave.
    const end = player.addListener("playToEnd", startText);
    const err = player.addListener("statusChange", ({ status }) => status === "error" && finish());
    const cap = setTimeout(finish, MAX_MS);
    return () => { tick.remove(); end.remove(); err.remove(); clearTimeout(cap); };
  }, [player]);

  return (
    <Animated.View style={[styles.fill, { opacity: fade }]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={finish} accessibilityLabel="Skip intro">
        <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={false} />
        {/* Sits just under the logo, which the clip centres at roughly 33–67% of the height. */}
        <View pointerEvents="none" style={styles.title}>
          <View style={{ flexDirection: "row" }}>
            {WORD.split("").map((ch, i) => (
              <Animated.Text
                key={i}
                style={[styles.word, i >= 4 && { color: SKY }, {
                  opacity: letters[i],
                  transform: [
                    { translateY: letters[i].interpolate({ inputRange: [0, 1], outputRange: [22, 0] }) },
                    { scale: letters[i].interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) },
                  ],
                }]}
              >
                {ch}
              </Animated.Text>
            ))}
          </View>
          <Animated.View style={[styles.rule, { opacity: line, transform: [{ scaleX: line }] }]} />
          <Animated.Text
            style={[styles.tag, { opacity: tag, transform: [{ translateY: tag.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }]}
          >
            {TAGLINE}
          </Animated.Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

function LogoSplash({ onDone }: { onDone: () => void }) {
  const mark = useRef(new Animated.Value(0)).current;
  const word = useRef(new Animated.Value(0)).current;
  const out = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.sequence([
      Animated.spring(mark, { toValue: 1, useNativeDriver: true, speed: 8, bounciness: 10 }),
      Animated.timing(word, { toValue: 1, duration: 380, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.delay(450),
      Animated.timing(out, { toValue: 0, duration: 260, useNativeDriver: true }),
    ]).start(onDone);
  }, []);
  // Starts at the native splash's size (160dp) so the hand-off is invisible, then settles.
  const scale = mark.interpolate({ inputRange: [0, 1], outputRange: [1, 0.86] });
  const lift = mark.interpolate({ inputRange: [0, 1], outputRange: [0, -36] });
  const rise = word.interpolate({ inputRange: [0, 1], outputRange: [14, 0] });
  return (
    <Animated.View style={[styles.fill, styles.center, { opacity: out }]}>
      <Animated.View style={{ transform: [{ translateY: lift }, { scale }] }}>
        <Image source={require("../../assets/splash-icon.png")} style={{ width: 160, height: 160 }} />
      </Animated.View>
      <Animated.View style={{ opacity: word, transform: [{ translateY: rise }], alignItems: "center", marginTop: -20 }}>
        <Text style={styles.word}>Aqua<Text style={{ color: "#7CC4FF" }}>Flow</Text></Text>
        <Text style={styles.tag}>PURE WATER, DELIVERED</Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: NAVY },
  center: { alignItems: "center", justifyContent: "center" },
  title: { position: "absolute", left: 0, right: 0, top: "69.5%", alignItems: "center" },
  rule: { width: 120, height: 2, borderRadius: 1, backgroundColor: SKY, marginTop: 10, opacity: 0.8 },
  word: { color: "#fff", fontSize: 38, fontFamily: "Manrope_800ExtraBold", letterSpacing: -0.8 },
  tag: { color: "#9FB6D8", fontSize: 12, fontFamily: "Manrope_600SemiBold", letterSpacing: 3.5, marginTop: 6 },
});
