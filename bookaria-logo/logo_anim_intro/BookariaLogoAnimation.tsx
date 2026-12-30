import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';

export const LOGO_FPS = 60;

export type LogoTheme = 'dark' | 'light' | 'transparent';
export type LogoVariant = 'intro' | 'sting' | 'squircle' | 'loop';

export interface BookariaLogoAnimationProps {
    theme?: LogoTheme;
    variant?: LogoVariant;
    tagline?: string;
    showFloorReflection?: boolean;
    scale?: number;
}

// Official Bookaria exact vector paths from public/brand/bookaria-wordmark.svg
// viewBox="-24 -28 1840.07 272"
// O1 center: (323, 108), O2 center: (573, 108), midpoint = (448, 108)
const PATH_B =
    'M0,0H108A54,54 0 0 1 133.82,101.43A59,59 0 0 1 114,216H0ZM22,22H108A32,32 0 0 1 108,86H22ZM22,120H114A37,37 0 0 1 114,194H22Z';
const PATH_K1 = 'M739,0 L761,0 L761,216 L739,216Z';
const PATH_K2 = 'M878.51,0 L911,0 L761,138 L761,108.11Z';
const PATH_K3 = 'M777.36,122.95 L793.61,108 L911,216 L878.51,216Z';
const PATH_A1 = 'M941,216 L1068.02,-4 L1195.03,216 L1169.63,216 L1068.02,40 L966.4,216Z';
const PATH_R_BOWL =
    'M1247.03,0H1345.03A61,61 0 0 1 1345.03,122H1247.03ZM1269.03,22H1345.03A39,39 0 0 1 1345.03,100H1269.03Z';
const PATH_R_LEG = 'M1277.92,105 L1309.03,105 L1420.03,216 L1388.92,216Z';
const PATH_R_STEM = 'M1247.03,0 L1269.03,0 L1269.03,216 L1247.03,216Z';
const PATH_I = 'M1476.03,0 L1498.03,0 L1498.03,216 L1476.03,216Z';
const PATH_A2 = 'M1538.03,216 L1665.05,-4 L1792.07,216 L1766.66,216 L1665.05,40 L1563.44,216Z';

const RING_R = 99;
const RING_STROKE = 22;
const RING_CIRC = 2 * Math.PI * RING_R;

const EASE_FLUID = Easing.bezier(0.22, 1, 0.36, 1);
const EASE_IN_OUT = Easing.bezier(0.45, 0, 0.55, 1);
const EASE_OUT_EXPO = Easing.bezier(0.16, 1, 0.3, 1);
const EASE_SOFT_SPRING = Easing.bezier(0.22, 1.18, 0.36, 1);

function p(frame: number, start: number, dur: number, easing = EASE_FLUID): number {
    return interpolate(frame, [start, start + dur], [0, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
        easing,
    });
}

const PALETTES = {
    dark: {
        bg: '#07080B',
        fg: '#EAECEF',
        wire: 'rgba(226,232,240,0.34)',
        wireAlt: 'rgba(186,198,216,0.24)',
        bloomPrimary: 'rgba(255,255,255,0.14)',
        bloomSecondary: 'rgba(203,213,225,0.06)',
        muted: 'rgba(234,236,239,0.58)',
        squircleBg: 'linear-gradient(145deg, #161820 0%, #090A0F 100%)',
        squircleBorder: 'rgba(255,255,255,0.16)',
    },
    light: {
        bg: '#FAFAF9',
        fg: '#0A0B0F',
        wire: 'rgba(15,17,21,0.28)',
        wireAlt: 'rgba(100,116,139,0.22)',
        bloomPrimary: 'rgba(15,17,21,0.12)',
        bloomSecondary: 'rgba(100,116,139,0.08)',
        muted: '#52525B',
        squircleBg: 'linear-gradient(145deg, #FFFFFF 0%, #F1EFEA 100%)',
        squircleBorder: 'rgba(15,17,21,0.14)',
    },
    transparent: {
        bg: 'transparent',
        fg: '#FFFFFF',
        wire: 'rgba(186,230,253,0.68)',
        wireAlt: 'rgba(255,255,255,0.45)',
        bloomPrimary: 'rgba(186,230,253,0.68)',
        bloomSecondary: 'rgba(255,255,255,0.30)',
        muted: 'rgba(255,255,255,0.85)',
        squircleBg: 'linear-gradient(145deg, rgba(26,29,38,0.92) 0%, rgba(9,10,15,0.96) 100%)',
        squircleBorder: 'rgba(255,255,255,0.28)',
    },
} as const;

// ============================================================================
// TRUE DISNEY/PIXAR BALLISTIC PHYSICS ENGINE (12 Principles of Animation!)
// - Exact parabolic gravity: y(u) = y_contact - 4*H*u*(1-u) -> real apex hang-time!
// - Strictly volume-preserving squash & stretch: sx * sy === 1.0!
// - Bottom edge strictly pinned to FLOOR_Y during ground contact compression!
// - Airborne stretch strictly aligned with tangent flight angle atan2(vy, vx)!
// ============================================================================
interface BallPhysics {
    x: number;
    y: number; // center y (relative to canvas center)
    sx: number;
    sy: number;
    rotDeg: number;
    opacity: number;
    altitude: number; // height above floor (0 when touching floor)
}

const FLOOR_BOTTOM_Y = 176; // invisible floor plane (NO drawn line!)

function samplePhysicalBounce(frame: number, radius: number, isSting: boolean): BallPhysics {
    const restCenterY = FLOOR_BOTTOM_Y - radius; // center y when resting round on floor

    if (isSting) {
        // Snappy 2-hop physics (f 0 -> 36)
        // Arc 1: f 0..14 drop (-460, -140) -> (-180, restCenterY)
        // Contact 1: f 14..18 pinned compression crouch
        // Arc 2: f 18..36 ballistic leap (-180, restCenterY) -> weightless apex (0, 0)
        if (frame < 0 || frame > 37) {
            return { x: 0, y: 0, sx: 1, sy: 1, rotDeg: 0, opacity: 0, altitude: 999 };
        }
        if (frame <= 14) {
            const u = frame / 14;
            const x = -460 + 280 * u;
            const y0 = -150;
            const dy = restCenterY - y0;
            // Pure gravity acceleration from near-apex: y = y0 + dy * u^2
            const y = y0 + dy * u * u;
            const vx = 280 / 14;
            const vy = (2 * dy * u) / 14;
            const speed = Math.hypot(vx, vy);
            const stretch = 1 + Math.min(0.28, speed * 0.0065);
            const angle = (Math.atan2(vy, vx) * 180) / Math.PI;
            return {
                x,
                y,
                sx: stretch,
                sy: 1 / stretch,
                rotDeg: angle,
                opacity: Math.min(1, frame / 3),
                altitude: Math.max(0, restCenterY - y),
            };
        }
        if (frame <= 18) {
            // Pinned contact squash (bottom pixel strictly locked at FLOOR_BOTTOM_Y!)
            const u = (frame - 14) / 4;
            const squash = Math.sin(u * Math.PI); // 0 -> 1 -> 0
            const sy = 1 - 0.42 * squash;
            const sx = 1 / sy; // exact volume conservation!
            const y = FLOOR_BOTTOM_Y - radius * sy;
            return { x: -180, y, sx, sy, rotDeg: 0, opacity: 1, altitude: 0 };
        }
        // Hero leap to dead-center (0, 0) — arrives with vy = 0 at f = 36!
        const u = (frame - 18) / 18;
        const x = -180 * (1 - u);
        // Exact upward gravity deceleration hitting apex (vy = 0) at u = 1:
        // y(u) = 0 + restCenterY * (1 - u)^2
        const y = restCenterY * (1 - u) * (1 - u);
        const vx = 180 / 18;
        const vy = (-2 * restCenterY * (1 - u)) / 18;
        const speed = Math.hypot(vx, vy);
        const stretch = 1 + Math.min(0.26, speed * 0.0085) * (1 - u * 0.85);
        const angle = (Math.atan2(vy, vx) * 180) / Math.PI * (1 - u);
        return {
            x,
            y,
            sx: stretch,
            sy: 1 / stretch,
            rotDeg: angle,
            opacity: 1,
            altitude: Math.max(0, restCenterY - y),
        };
    }

    // FULL INTRO: Authentic 3-phase Pixar physical bounce (f 0 -> 66)!
    // 1. Arc 1 (f 0..18): Ballistic entry drop (-660, -230) -> (-370, restCenterY)
    // 2. Contact 1 (f 18..23): 5-frame juicy volume-preserving squash pinned at x = -370
    // 3. Arc 2 (f 23..45): True parabolic rebound hop (-370 -> -150, peak height H = 220px, genuine apex hang-time!)
    // 4. Contact 2 (f 45..50): 5-frame deeper anticipation crouch pinned at x = -150
    // 5. Arc 3 (f 50..66): Graceful ballistic leap (-150, restCenterY) -> weightless zero-velocity apex at dead-center (0, 0)!
    if (frame < 0 || frame > 67) {
        return { x: 0, y: 0, sx: 1, sy: 1, rotDeg: 0, opacity: 0, altitude: 999 };
    }

    if (frame <= 18) {
        const u = frame / 18;
        const x = -660 + 290 * u;
        const y0 = -230;
        const dy = restCenterY - y0;
        const y = y0 + dy * u * u; // true gravity free-fall!
        const vx = 290 / 18;
        const vy = (2 * dy * u) / 18;
        const speed = Math.hypot(vx, vy);
        const stretch = 1 + Math.min(0.30, speed * 0.0062);
        const angle = (Math.atan2(vy, vx) * 180) / Math.PI;
        return {
            x,
            y,
            sx: stretch,
            sy: 1 / stretch,
            rotDeg: angle,
            opacity: Math.min(1, frame / 5),
            altitude: Math.max(0, restCenterY - y),
        };
    }

    if (frame <= 23) {
        // Contact 1: pinned flush to FLOOR_BOTTOM_Y with exact volume conservation!
        const u = (frame - 18) / 5;
        const squash = Math.sin(u * Math.PI);
        const sy = 1 - 0.42 * squash;
        const sx = 1 / sy;
        const y = FLOOR_BOTTOM_Y - radius * sy;
        // Tiny natural forward roll-in during contact (6px)
        const x = -370 + u * 6;
        return { x, y, sx, sy, rotDeg: 0, opacity: 1, altitude: 0 };
    }

    if (frame <= 45) {
        // Arc 2: True symmetric gravity parabola from (-364, restCenterY) -> (-150, restCenterY)
        const u = (frame - 23) / 22;
        const x = -364 + 214 * u;
        const H = 225;
        const y = restCenterY - 4 * H * u * (1 - u);
        const vx = 214 / 22;
        const vy = (-4 * H * (1 - 2 * u)) / 22; // fast at takeoff/landing, 0 at apex u=0.5!
        const speed = Math.hypot(vx, vy);
        // Round near apex (weightless!), stretched near takeoff & landing!
        const airStretch = Math.min(0.28, Math.max(0, (speed - 9.5) * 0.0085));
        const stretch = 1 + airStretch;
        const angle = (Math.atan2(vy, vx) * 180) / Math.PI;
        return {
            x,
            y,
            sx: stretch,
            sy: 1 / stretch,
            rotDeg: angle,
            opacity: 1,
            altitude: Math.max(0, restCenterY - y),
        };
    }

    if (frame <= 50) {
        // Contact 2: Slightly deeper intentional anticipation crouch before heroic center leap!
        const u = (frame - 45) / 5;
        const squash = Math.sin(u * Math.PI);
        const sy = 1 - 0.46 * squash;
        const sx = 1 / sy;
        const y = FLOOR_BOTTOM_Y - radius * sy;
        const x = -150 + u * 5;
        return { x, y, sx, sy, rotDeg: 0, opacity: 1, altitude: 0 };
    }

    // Arc 3 (f 50..66): Heroic ballistic leap from (-145, restCenterY) -> dead-center (0, 0) arriving at vy = 0!
    const u = (frame - 50) / 16;
    const x = -145 * Math.pow(1 - u, 1.15);
    // Exact upward gravity parabola peaking at (0, 0) at u = 1:
    const y = restCenterY * (1 - u) * (1 - u);
    const vx = (145 * 1.15 * Math.pow(Math.max(0.001, 1 - u), 0.15)) / 16;
    const vy = (-2 * restCenterY * (1 - u)) / 16;
    const speed = Math.hypot(vx, vy);
    // Smoothly transitions from vertical velocity stretch into gentle horizontal mitosis anticipation at u > 0.85!
    const airStretch = Math.min(0.25, Math.max(0, (speed - 6) * 0.009)) * (1 - u);
    const preSplit = u > 0.82 ? Math.pow((u - 0.82) / 0.18, 1.5) * 0.22 : 0;
    const sx = (1 + airStretch) * (1 + preSplit);
    const sy = 1 / sx;
    const angle = (Math.atan2(vy, vx) * 180) / Math.PI * Math.pow(1 - u, 1.4);
    return {
        x,
        y,
        sx,
        sy,
        rotDeg: angle,
        opacity: 1,
        altitude: Math.max(0, restCenterY - y),
    };
}

// ============================================================================
// VARIANT A: NOWAK SQUIRCLE APP ICON LOOP (1080x1080 or 512x512, 180f = 3.0s)
// ============================================================================
const BookariaNowakSquircle: React.FC<{
    theme: LogoTheme;
    showFloorReflection: boolean;
    scale: number;
    loopOnly: boolean;
}> = ({ theme, showFloorReflection, scale, loopOnly }) => {
    const frame = useCurrentFrame();
    const { durationInFrames } = useVideoConfig();
    const pal = PALETTES[theme];
    const isDarkLike = theme !== 'light';

    const t = (frame % durationInFrames) / durationInFrames;
    const floatY = Math.sin(t * Math.PI * 2) * 7;

    const entryP = loopOnly ? 1 : p(frame, 4, 28, EASE_SOFT_SPRING);
    const fMod = frame % 180;
    const lookX = interpolate(fMod, [36, 50, 82, 96, 134, 150], [0, 24, 24, -18, -18, 0], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
        easing: EASE_IN_OUT,
    });
    const lookY = interpolate(fMod, [36, 50, 82, 96, 134, 150], [0, -7, -7, -9, -9, 0], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
        easing: EASE_IN_OUT,
    });
    const blinkY = interpolate(fMod, [106, 110, 113, 118, 122], [1, 0.05, 0.05, 1.06, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
        easing: EASE_IN_OUT,
    });

    const renderSquircleContent = (isReflection: boolean) => (
        <div
            style={{
                position: 'relative',
                width: 320,
                height: 320,
                borderRadius: 82,
                background: pal.squircleBg,
                border: `1.5px solid ${pal.squircleBorder}`,
                boxShadow:
                    isDarkLike && !isReflection
                        ? `0 28px 80px rgba(0,0,0,0.68), inset 0 1px 0 rgba(255,255,255,0.22)`
                        : 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                transform: `scale(${(entryP * scale).toFixed(4)})`,
            }}
        >
            <svg width={224} height={114} viewBox="195 -20 506 256" fill="none">
                <g transform={`translate(323, 108) scale(1, ${blinkY.toFixed(4)}) translate(-323, -108)`}>
                    <circle cx={323} cy={108} r={RING_R} stroke={pal.fg} strokeWidth={RING_STROKE} />
                    <circle cx={323 + lookX} cy={108 + lookY} r={30} fill={pal.fg} />
                </g>
                <g transform={`translate(573, 108) scale(1, ${blinkY.toFixed(4)}) translate(-573, -108)`}>
                    <circle cx={573} cy={108} r={RING_R} stroke={pal.fg} strokeWidth={RING_STROKE} />
                    <circle cx={573 + lookX} cy={108 + lookY} r={30} fill={pal.fg} />
                </g>
            </svg>
        </div>
    );

    return (
        <AbsoluteFill
            style={{
                backgroundColor: pal.bg,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
            }}
        >
            <div style={{ transform: `translate3d(0, ${floatY.toFixed(2)}px, 0)` }}>
                {renderSquircleContent(false)}
            </div>
            {showFloorReflection && theme !== 'transparent' && (
                <div
                    style={{
                        position: 'absolute',
                        top: '50%',
                        marginTop: 185,
                        transform: `translate3d(0, ${(-floatY * 0.4).toFixed(2)}px, 0) scaleY(-0.52)`,
                        opacity: isDarkLike ? 0.22 : 0.10,
                        filter: 'blur(9px)',
                        maskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.85) 0%, transparent 72%)',
                        WebkitMaskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.85) 0%, transparent 72%)',
                        pointerEvents: 'none',
                    }}
                >
                    {renderSquircleContent(true)}
                </div>
            )}
        </AbsoluteFill>
    );
};

// ============================================================================
// MAIN CINEMATIC COMPONENT V4:
// TRUE-PHYSICS BOUNCING DOT -> LIQUID SPLIT INTO ⊙⊙ -> EYES WATCH B⊙⊙KARIA UNFOLD!
// ZERO horizon line, ZERO clunky box, ZERO tagline/underline — PURE LIQUID MOTION!
// Intro = 240f (4.00s @ 60fps), Sting = 120f (2.00s @ 60fps)
// ============================================================================
export const BookariaLogoAnimation: React.FC<BookariaLogoAnimationProps> = ({
    theme = 'dark',
    variant = 'intro',
    tagline = '',
    showFloorReflection = theme !== 'transparent',
    scale = 1,
}) => {
    const frame = useCurrentFrame();

    if (variant === 'squircle' || variant === 'loop') {
        return (
            <BookariaNowakSquircle
                theme={theme}
                showFloorReflection={showFloorReflection}
                scale={scale}
                loopOnly={variant === 'loop'}
            />
        );
    }

    const pal = PALETTES[theme];
    const isDarkLike = theme !== 'light';
    const isSting = variant === 'sting';

    // Continuous overlapping choreography (no dead pauses, every beat flows into the next!)
    const T = isSting
        ? {
              splitFrame: 36,
              splitDur: 18,
              blinkStart: 50,
              glideStart: 60,
              glideDur: 30,
              lettersStart: 68,
              letterStagger: 2.5,
              sheenStart: 92,
          }
        : {
              splitFrame: 66,
              splitDur: 24,
              blinkStart: 88,
              glideStart: 106,
              glideDur: 42,
              lettersStart: 118,
              letterStagger: 4.5,
              sheenStart: 158,
          };

    const lockupW = 1080;
    const lockupH = (1080 * 272) / 1840.07;
    const pxPerUnit = lockupW / 1840.07;

    // Exact hero scale of ⊙⊙ before gliding into BOOKARIA (1.58x)
    const HERO_EYE_SCALE = 1.58;
    // Exact matching dot radius in px so the ball IS the pupil (zero pop/mismatch on split!)
    const dotRadiusPx = 30 * pxPerUnit * HERO_EYE_SCALE;

    // ---------------- PHASE 1: TRUE BALLISTIC BOUNCING DOT ----------------
    const showDot = frame < T.splitFrame;
    const ball = samplePhysicalBounce(frame, dotRadiusPx, isSting);
    const echo1 = samplePhysicalBounce(frame - 2, dotRadiusPx, isSting);
    const echo2 = samplePhysicalBounce(frame - 4, dotRadiusPx, isSting);

    // Contact floor ripples exactly when the ball touches down
    const bounceContacts = isSting
        ? [{ f: 15, x: -180 }]
        : [
              { f: 19, x: -370 },
              { f: 46, x: -150 },
          ];

    // ---------------- PHASE 2: LIQUID MITOSIS SPLIT -> AWAKENING ⊙⊙ EYES ----------------
    const splitP = p(frame, T.splitFrame, T.splitDur, EASE_SOFT_SPRING);
    const eyeSeparation = 125 * splitP;
    const leftEyeCx = 448 - eyeSeparation;
    const rightEyeCx = 448 + eyeSeparation;

    // Silky liquid stretch on pupils right as they divide (f splitFrame..splitFrame+14)
    const splitStretch =
        frame >= T.splitFrame && frame < T.splitFrame + 16
            ? 1 + Math.sin(((frame - T.splitFrame) / 16) * Math.PI) * 0.22
            : 1;

    // Outer rings sweep smoothly around both eyes (slight organic 3f stagger between left & right!)
    const ringLeftP = p(frame, T.splitFrame + 2, 24, EASE_OUT_EXPO);
    const ringRightP = p(frame, T.splitFrame + 5, 24, EASE_OUT_EXPO);
    const ringLeftOp = interpolate(frame, [T.splitFrame + 1, T.splitFrame + 6], [0, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
    });
    const ringRightOp = interpolate(frame, [T.splitFrame + 4, T.splitFrame + 9], [0, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
    });

    // Single whisper-thin optical energy ripple expanding cleanly from center at mitosis (NO rigid box!)
    const rippleP = p(frame, T.splitFrame, 30, EASE_OUT_EXPO);
    const rippleOp = interpolate(rippleP, [0, 0.16, 1], [0, 0.52, 0]);

    // Natural joyful blink before gliding into wordmark
    const blinkScaleY = interpolate(
        frame,
        [T.blinkStart, T.blinkStart + 4, T.blinkStart + 7, T.blinkStart + 13],
        [1, 0.05, 0.05, 1],
        { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE_IN_OUT },
    );

    // ---------------- PHASE 3: CONTINUOUS FLUID GLIDE & EYE-TRACKED UNFOLD ----------------
    const glideP = p(frame, T.glideStart, T.glideDur, EASE_FLUID);
    const heroScale = interpolate(glideP, [0, 1], [HERO_EYE_SCALE, 1.0]);
    const svgShiftXUnits = interpolate(glideP, [0, 1], [448.035, 0]);

    // SIGNATURE PIXAR DETAIL:
    // As K · A · R · I · A unfolds to the right, the eyes smoothly look RIGHT to watch the letters appear,
    // then calmly glide back DEAD-CENTER right as the final 'A' lands!
    const lookX = isSting
        ? interpolate(
              frame,
              [T.glideStart - 2, T.glideStart + 10, T.sheenStart - 6, T.sheenStart + 10],
              [0, 22, 22, 0],
              { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE_IN_OUT },
          )
        : interpolate(
              frame,
              [T.glideStart - 4, T.glideStart + 14, T.lettersStart + 26, T.sheenStart + 12],
              [0, 26, 22, 0],
              { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE_IN_OUT },
          );
    const lookY = isSting
        ? 0
        : interpolate(
              frame,
              [T.glideStart - 4, T.glideStart + 14, T.lettersStart + 26, T.sheenStart + 12],
              [0, -4, -2, 0],
              { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE_IN_OUT },
          );

    // Smooth organic letter unfold with delicate optical wireframe trails (no harsh cut-clip!)
    const letterWave = (idx: number) => {
        const st = T.lettersStart + idx * T.letterStagger;
        const cur = p(frame, st, 26, EASE_FLUID);
        const echo = p(Math.max(0, frame - 3), st, 26, EASE_FLUID);
        const echoOp = interpolate(cur, [0.06, 0.45, 0.94], [0, 0.48, 0], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
        });
        return { cur, echo, echoOp };
    };
    const lB = letterWave(0);
    const lK = letterWave(0.6);
    const lA1 = letterWave(1.5);
    const lR = letterWave(2.4);
    const lI = letterWave(3.3);
    const lA2 = letterWave(4.2);

    // Subtle refined silver sheen across completed wordmark (balanced, never blinding!)
    const sheenP = p(frame, T.sheenStart, 32, EASE_IN_OUT);
    const sheenX = interpolate(sheenP, [0, 1], [-360, 2120]);
    const sheenOp = interpolate(sheenP, [0, 0.25, 0.75, 1], [0, 0.42, 0.42, 0]);

    // Ultra-restrained crispness envelope (ZERO heavy bloom halo that blurs edges!)
    const bloomStrength = interpolate(
        frame,
        [T.splitFrame - 4, T.splitFrame + 6, T.glideStart + 12, T.sheenStart + 12, T.sheenStart + 46],
        [0.10, 0.24, 0.10, 0.16, 0.0],
        { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
    );

    const renderWordmarkSvg = (uid: string, isReflection: boolean) => (
        <div
            style={{
                width: lockupW,
                height: lockupH,
                overflow: 'visible',
                transform: `translate3d(${(svgShiftXUnits * pxPerUnit * heroScale).toFixed(2)}px, 0, 0) scale(${heroScale.toFixed(4)})`,
                transformOrigin: 'center center',
                // ZERO CSS drop-shadow blur on SVG container -> 100% razor-sharp crisp vector edges at every scale!
                filter: 'none',
            }}
        >
            <svg width={lockupW} height={lockupH} viewBox="-24 -28 1840.07 272" fill="none" shapeRendering="geometricPrecision" style={{ overflow: 'visible' }}>
                <defs>
                    <linearGradient id={`prism-sheen-${uid}`} x1="0%" y1="0%" x2="100%" y2="15%">
                        <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
                        <stop offset="42%" stopColor="#E2E8F0" stopOpacity="0.45" />
                        <stop offset="52%" stopColor="#FFFFFF" stopOpacity="0.92" />
                        <stop offset="66%" stopColor="#CBD5E1" stopOpacity="0.40" />
                        <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                    </linearGradient>
                    <mask id={`wm-mask-${uid}`}>
                        <g fill="#FFFFFF">
                            <path fillRule="evenodd" d={PATH_B} />
                            <circle cx={323} cy={108} r={RING_R} fill="none" stroke="#FFFFFF" strokeWidth={RING_STROKE} />
                            <circle cx={323} cy={108} r={30} />
                            <circle cx={573} cy={108} r={RING_R} fill="none" stroke="#FFFFFF" strokeWidth={RING_STROKE} />
                            <circle cx={573} cy={108} r={30} />
                            <path d={PATH_K1} />
                            <path d={PATH_K2} />
                            <path d={PATH_K3} />
                            <path d={PATH_A1} />
                            <path fillRule="evenodd" d={PATH_R_BOWL} />
                            <path d={PATH_R_LEG} />
                            <path d={PATH_R_STEM} />
                            <path d={PATH_I} />
                            <path d={PATH_A2} />
                        </g>
                    </mask>
                </defs>

                {/* Letter B — glides smoothly left from behind O1 */}
                {lB.echoOp > 0.01 && (
                    <path
                        fillRule="evenodd"
                        d={PATH_B}
                        fill="none"
                        stroke={pal.wire}
                        strokeWidth={3.5}
                        opacity={lB.echoOp}
                        transform={`translate(${((1 - lB.echo) * 95).toFixed(2)}, 0)`}
                    />
                )}
                <path
                    fillRule="evenodd"
                    d={PATH_B}
                    fill={pal.fg}
                    opacity={lB.cur}
                    transform={`translate(${((1 - lB.cur) * 95).toFixed(2)}, 0)`}
                />

                {/* THE LIVING EYES ⊙⊙ (Smoothly born from the bouncing dot!) */}
                {frame >= T.splitFrame && (
                    <g>
                        {/* Left Eye O1 */}
                        <g
                            transform={`translate(${leftEyeCx.toFixed(2)}, 108) scale(1, ${blinkScaleY.toFixed(4)}) translate(${(-leftEyeCx).toFixed(2)}, -108)`}
                        >
                            <circle
                                cx={leftEyeCx}
                                cy={108}
                                r={RING_R}
                                stroke={pal.fg}
                                strokeWidth={RING_STROKE}
                                strokeDasharray={RING_CIRC}
                                strokeDashoffset={RING_CIRC * (1 - ringLeftP)}
                                strokeLinecap="round"
                                opacity={ringLeftOp}
                                transform={`rotate(-110 ${leftEyeCx} 108)`}
                            />
                            <g
                                transform={`translate(${(leftEyeCx + lookX).toFixed(2)}, ${(108 + lookY).toFixed(2)}) scale(${splitStretch.toFixed(4)}, ${(1 / splitStretch).toFixed(4)})`}
                            >
                                <circle cx={0} cy={0} r={30} fill={pal.fg} />
                            </g>
                        </g>

                        {/* Right Eye O2 */}
                        <g
                            transform={`translate(${rightEyeCx.toFixed(2)}, 108) scale(1, ${blinkScaleY.toFixed(4)}) translate(${(-rightEyeCx).toFixed(2)}, -108)`}
                        >
                            <circle
                                cx={rightEyeCx}
                                cy={108}
                                r={RING_R}
                                stroke={pal.fg}
                                strokeWidth={RING_STROKE}
                                strokeDasharray={RING_CIRC}
                                strokeDashoffset={RING_CIRC * (1 - ringRightP)}
                                strokeLinecap="round"
                                opacity={ringRightOp}
                                transform={`rotate(-70 ${rightEyeCx} 108)`}
                            />
                            <g
                                transform={`translate(${(rightEyeCx + lookX).toFixed(2)}, ${(108 + lookY).toFixed(2)}) scale(${splitStretch.toFixed(4)}, ${(1 / splitStretch).toFixed(4)})`}
                            >
                                <circle cx={0} cy={0} r={30} fill={pal.fg} />
                            </g>
                        </g>
                    </g>
                )}

                {/* Letters K · A · R · I · A — Organic silky wave unfold watched by the eyes! */}
                {/* K */}
                {lK.echoOp > 0.01 && (
                    <g stroke={pal.wire} strokeWidth={3} fill="none" opacity={lK.echoOp} transform={`translate(${((1 - lK.echo) * -65).toFixed(2)}, ${((1 - lK.echo) * 14).toFixed(2)})`}>
                        <path d={PATH_K1} />
                        <path d={PATH_K2} />
                        <path d={PATH_K3} />
                    </g>
                )}
                <g fill={pal.fg} opacity={lK.cur} transform={`translate(${((1 - lK.cur) * -65).toFixed(2)}, ${((1 - lK.cur) * 14).toFixed(2)})`}>
                    <path d={PATH_K1} />
                    <path d={PATH_K2} />
                    <path d={PATH_K3} />
                </g>

                {/* A1 */}
                {lA1.echoOp > 0.01 && (
                    <path d={PATH_A1} fill="none" stroke={pal.wireAlt} strokeWidth={3} opacity={lA1.echoOp} transform={`translate(${((1 - lA1.echo) * -55).toFixed(2)}, ${((1 - lA1.echo) * 16).toFixed(2)})`} />
                )}
                <path d={PATH_A1} fill={pal.fg} opacity={lA1.cur} transform={`translate(${((1 - lA1.cur) * -55).toFixed(2)}, ${((1 - lA1.cur) * 16).toFixed(2)})`} />

                {/* R */}
                {lR.echoOp > 0.01 && (
                    <g stroke={pal.wire} strokeWidth={3} fill="none" opacity={lR.echoOp} transform={`translate(${((1 - lR.echo) * -55).toFixed(2)}, ${((1 - lR.echo) * 16).toFixed(2)})`}>
                        <path fillRule="evenodd" d={PATH_R_BOWL} />
                        <path d={PATH_R_LEG} />
                        <path d={PATH_R_STEM} />
                    </g>
                )}
                <g fill={pal.fg} opacity={lR.cur} transform={`translate(${((1 - lR.cur) * -55).toFixed(2)}, ${((1 - lR.cur) * 16).toFixed(2)})`}>
                    <path fillRule="evenodd" d={PATH_R_BOWL} />
                    <path d={PATH_R_LEG} />
                    <path d={PATH_R_STEM} />
                </g>

                {/* I */}
                {lI.echoOp > 0.01 && (
                    <path d={PATH_I} fill="none" stroke={pal.wireAlt} strokeWidth={3} opacity={lI.echoOp} transform={`translate(${((1 - lI.echo) * -45).toFixed(2)}, ${((1 - lI.echo) * 16).toFixed(2)})`} />
                )}
                <path d={PATH_I} fill={pal.fg} opacity={lI.cur} transform={`translate(${((1 - lI.cur) * -45).toFixed(2)}, ${((1 - lI.cur) * 16).toFixed(2)})`} />

                {/* A2 */}
                {lA2.echoOp > 0.01 && (
                    <path d={PATH_A2} fill="none" stroke={pal.wire} strokeWidth={3} opacity={lA2.echoOp} transform={`translate(${((1 - lA2.echo) * -55).toFixed(2)}, ${((1 - lA2.echo) * 16).toFixed(2)})`} />
                )}
                <path d={PATH_A2} fill={pal.fg} opacity={lA2.cur} transform={`translate(${((1 - lA2.cur) * -55).toFixed(2)}, ${((1 - lA2.cur) * 16).toFixed(2)})`} />

                {/* Silky silver-ice light sheen across finished BOOKARIA */}
                {!isReflection && sheenOp > 0.01 && (
                    <g mask={`url(#wm-mask-${uid})`} opacity={sheenOp}>
                        <polygon
                            points={`${sheenX},-40 ${sheenX + 320},-40 ${sheenX + 180},260 ${sheenX - 140},260`}
                            fill={`url(#prism-sheen-${uid})`}
                        />
                    </g>
                )}
            </svg>
        </div>
    );

    return (
        <AbsoluteFill
            style={{
                backgroundColor: pal.bg,
                fontFamily: '"BookariaInter", "Inter", "Segoe UI", system-ui, sans-serif',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
            }}
        >
            {/* Deep matte studio backdrop with whisper-soft center tonal falloff (ZERO bright fog!) */}
            {theme === 'dark' && (
                <div
                    style={{
                        position: 'absolute',
                        inset: 0,
                        background: `radial-gradient(ellipse 42% 38% at 50% 48%, rgba(226,232,240,${(0.035 + 0.035 * bloomStrength).toFixed(3)}) 0%, rgba(7,8,11,0) 70%)`,
                        pointerEvents: 'none',
                    }}
                />
            )}

            {theme === 'light' && (
                <div
                    style={{
                        position: 'absolute',
                        inset: 0,
                        backgroundImage:
                            'linear-gradient(to right, rgba(15,17,21,0.030) 1px, transparent 1px), linear-gradient(to bottom, rgba(15,17,21,0.030) 1px, transparent 1px)',
                        backgroundSize: '72px 72px',
                        pointerEvents: 'none',
                    }}
                />
            )}

            {/* ---------------- PHASE 1: TRUE-PHYSICS BOUNCING DOT + REAL GROUND SHADOW ---------------- */}
            {(showDot || frame < T.splitFrame + 26) && (
                <div
                    style={{
                        position: 'absolute',
                        inset: 0,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        pointerEvents: 'none',
                        zIndex: 4,
                    }}
                >
                    <svg width={1920} height={1080} viewBox="-960 -540 1920 1080" fill="none">
                        {/* Subtle optical ripple on each floor touchdown */}
                        {bounceContacts.map((imp, idx) => {
                            const rp = p(frame, imp.f, 24, EASE_OUT_EXPO);
                            const rop = interpolate(rp, [0, 0.14, 1], [0, 0.58, 0]);
                            if (rop <= 0.005) return null;
                            return (
                                <ellipse
                                    key={idx}
                                    cx={imp.x}
                                    cy={FLOOR_BOTTOM_Y + 2}
                                    rx={20 + rp * 110}
                                    ry={4 + rp * 18}
                                    stroke={isDarkLike ? pal.wire : pal.fg}
                                    strokeWidth={2}
                                    opacity={rop}
                                />
                            );
                        })}

                        {/* Subtle single expanding mitosis halo at dead-center (replaces boxy cage!) */}
                        {rippleOp > 0.005 && (
                            <circle
                                cx={0}
                                cy={0}
                                r={30 + rippleP * 260}
                                stroke={isDarkLike ? pal.wire : pal.fg}
                                strokeWidth={2 * (1 - rippleP * 0.6)}
                                opacity={rippleOp}
                            />
                        )}

                        {/* Ground contact glow/shadow directly beneath the ball's X (tightens when touching floor, softens when high!) */}
                        {showDot && showFloorReflection && theme !== 'transparent' && (
                            <ellipse
                                cx={ball.x}
                                cy={FLOOR_BOTTOM_Y + 8}
                                rx={dotRadiusPx * (1.25 - Math.min(0.45, ball.altitude / 480)) * (ball.altitude < 4 ? ball.sx * 0.92 : 1)}
                                ry={dotRadiusPx * (0.28 - Math.min(0.14, ball.altitude / 1200))}
                                fill={isDarkLike ? '#CBD5E1' : '#0A0B0F'}
                                opacity={
                                    ball.opacity *
                                    interpolate(ball.altitude, [0, 260], [isDarkLike ? 0.16 : 0.18, 0.02], {
                                        extrapolateLeft: 'clamp',
                                        extrapolateRight: 'clamp',
                                    })
                                }
                                style={{ filter: `blur(${(6 + ball.altitude * 0.05).toFixed(1)}px)` }}
                            />
                        )}

                        {/* Lagging wireframe ghost echo #2 (4 frames behind) */}
                        {showDot && echo2.opacity > 0.08 && (
                            <g
                                transform={`translate(${echo2.x.toFixed(2)}, ${echo2.y.toFixed(2)}) rotate(${echo2.rotDeg.toFixed(2)}) scale(${echo2.sx.toFixed(4)}, ${echo2.sy.toFixed(4)})`}
                                opacity={0.22 * echo2.opacity}
                            >
                                <circle cx={0} cy={0} r={dotRadiusPx} stroke={pal.wireAlt} strokeWidth={2} fill="none" />
                            </g>
                        )}

                        {/* Lagging wireframe ghost echo #1 (2 frames behind) */}
                        {showDot && echo1.opacity > 0.08 && (
                            <g
                                transform={`translate(${echo1.x.toFixed(2)}, ${echo1.y.toFixed(2)}) rotate(${echo1.rotDeg.toFixed(2)}) scale(${echo1.sx.toFixed(4)}, ${echo1.sy.toFixed(4)})`}
                                opacity={0.46 * echo1.opacity}
                            >
                                <circle cx={0} cy={0} r={dotRadiusPx} stroke={pal.wire} strokeWidth={2.5} fill="none" />
                            </g>
                        )}

                        {/* Main Crisp Physical Bouncing Ball (ZERO blurry halo!) */}
                        {showDot && (
                            <g
                                transform={`translate(${ball.x.toFixed(2)}, ${ball.y.toFixed(2)}) rotate(${ball.rotDeg.toFixed(2)}) scale(${ball.sx.toFixed(4)}, ${ball.sy.toFixed(4)})`}
                                opacity={ball.opacity}
                            >
                                <circle cx={0} cy={0} r={dotRadiusPx} fill={pal.fg} />
                            </g>
                        )}
                    </svg>
                </div>
            )}

            {/* ---------------- PHASE 2–4: LIVING ⊙⊙ EYES -> PURE B⊙⊙KARIA ---------------- */}
            <div
                style={{
                    position: 'relative',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transform: `scale(${scale.toFixed(4)})`,
                    zIndex: 5,
                }}
            >
                {renderWordmarkSvg('main', false)}

                {tagline ? (
                    <div
                        style={{
                            marginTop: 36,
                            fontSize: 22,
                            fontWeight: 600,
                            letterSpacing: '0.28em',
                            color: pal.muted,
                            textTransform: 'uppercase',
                            opacity: p(frame, T.sheenStart - 2, 24, EASE_FLUID),
                        }}
                    >
                        {tagline}
                    </div>
                ) : null}
            </div>

            {/* ---------------- SUBTLE CLEAN FLOOR REFLECTION (RESTRAINED, ZERO HAZE!) ---------------- */}
            {showFloorReflection && theme !== 'transparent' && glideP > 0.12 && (
                <div
                    style={{
                        position: 'absolute',
                        top: '50%',
                        marginTop: 92,
                        transform: `scale(${scale.toFixed(4)}, ${(-0.42 * scale).toFixed(4)})`,
                        opacity:
                            (isDarkLike ? 0.11 : 0.06) *
                            interpolate(glideP, [0.12, 0.85], [0, 1], {
                                extrapolateLeft: 'clamp',
                                extrapolateRight: 'clamp',
                            }),
                        filter: 'blur(4.5px)',
                        maskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.82) 0%, transparent 66%)',
                        WebkitMaskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.82) 0%, transparent 66%)',
                        pointerEvents: 'none',
                        zIndex: 2,
                    }}
                >
                    {renderWordmarkSvg('refl', true)}
                </div>
            )}
        </AbsoluteFill>
    );
};
