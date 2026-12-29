//! DompetKu (Finance-Note) — 16:9 Product Introduction Motion Graphic.
//!
//! 5 scenes (~25.4 s total @ 30 fps, 1920x1080):
//! 1. HookScene          — Relatable problem -> DompetKu brand emblem reveal
//! 2. VoiceWidgetScene   — 1x1 Android Home Screen widget -> live voice -> auto-saved tx
//! 3. DashboardScene     — Animated Rupiah balance counter & multi-wallet cards
//! 4. ReceiptBackupScene — Digital thermal receipt + 100% offline Google Drive JSON backup
//! 5. OutroScene         — Memorable brand lockup ("Cepat. Offline. Pribadi.")

use fframes::{
    AnimateRuntimeInput, AudioMap, AudioTimestamp::*, AudioTrack, Color, Duration, FFramesContext,
    FadeCurve, Frame, Overlap, Scene, Scenes, Svgr, Transform, Video,
    animation::{AnimationRuntime, Easing},
    include_media_dir,
};
use std::sync::LazyLock;

include_media_dir!(pub struct DompetkuIntroMedia, "media");

pub const WIDTH: usize = 1920;
pub const HEIGHT: usize = 1080;

// DompetKu 3-color editorial palette + crisp status accents
const PAPER: &str = "#EFF6EE";
const SURFACE: &str = "#E1EAE4";
const INK: &str = "#273043";
const DEEP_INK: &str = "#1D2433";
const CARD_DARK: &str = "#2B354B";
const STEEL: &str = "#9197AE";
const MUTED_LIGHT: &str = "#5B647A";
const MUTED_DARK: &str = "#B4B9CB";
const MINT: &str = "#2E9E76";
const MINT_SOFT: &str = "#D6EFE5";
const CORAL: &str = "#D96B6B";

const FONT_SANS: &str = "DM Sans";
const FONT_MONO: &str = "JetBrains Mono";

static EASE_OUT_FAST: LazyLock<AnimationRuntime> =
    LazyLock::new(|| AnimationRuntime::new(0.45, &Easing::EaseOut));
static EASE_OUT_MED: LazyLock<AnimationRuntime> =
    LazyLock::new(|| AnimationRuntime::new(0.75, &Easing::EaseOut));
static EASE_OUT_SLOW: LazyLock<AnimationRuntime> =
    LazyLock::new(|| AnimationRuntime::new(1.5, &Easing::EaseOut));
static EASE_IN_OUT: LazyLock<AnimationRuntime> =
    LazyLock::new(|| AnimationRuntime::new(0.9, &Easing::EaseInOut));
static EASE_IN_FAST: LazyLock<AnimationRuntime> =
    LazyLock::new(|| AnimationRuntime::new(0.35, &Easing::EaseIn));
static SPRING_SNAPPY: LazyLock<AnimationRuntime> = LazyLock::new(|| {
    AnimationRuntime::new(
        2.4,
        &Easing::Spring {
            mass: 1.0,
            stiffness: 260.0,
            damping: 24.0,
        },
    )
});
static SPRING_SOFT: LazyLock<AnimationRuntime> = LazyLock::new(|| {
    AnimationRuntime::new(
        2.8,
        &Easing::Spring {
            mass: 1.0,
            stiffness: 155.0,
            damping: 18.0,
        },
    )
});

pub struct DompetkuIntroVideo<'a> {
    pub media: &'a DompetkuIntroMedia,
    hook: HookScene<'a>,
    voice: VoiceWidgetScene,
    dashboard: DashboardScene,
    receipt: ReceiptBackupScene,
    outro: OutroScene<'a>,
}

impl<'a> DompetkuIntroVideo<'a> {
    pub fn new(media: &'a DompetkuIntroMedia, title: &'a str) -> Self {
        Self {
            media,
            hook: HookScene { title },
            voice: VoiceWidgetScene,
            dashboard: DashboardScene,
            receipt: ReceiptBackupScene,
            outro: OutroScene { title },
        }
    }
}

impl std::fmt::Debug for DompetkuIntroVideo<'_> {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("DompetkuIntroVideo").finish()
    }
}

impl Video for DompetkuIntroVideo<'_> {
    const FPS: usize = 30;
    const WIDTH: usize = WIDTH;
    const HEIGHT: usize = HEIGHT;
    const BACKGROUND_COLOR: Color = Color::WHITE;

    fn duration(&self) -> Duration<'_> {
        Duration::Auto
    }

    fn audio(&self) -> AudioMap<'_> {
        AudioMap::from([
            AudioTrack::new("music.wav", Second(0.0)..Eof)
                .gain_db(-14.0)
                .fade_in(1.2)
                .fade_out(2.2)
                .fade_curve(FadeCurve::EqualPower)
                .duck_under_voice(),
        ])
    }

    fn define_scenes(&self) -> Scenes<'_> {
        Scenes::from(vec![
            &self.hook as &dyn Scene,
            &self.voice,
            &self.dashboard,
            &self.receipt,
            &self.outro,
        ])
    }

    fn render_frame<'a>(&'a self, frame: Frame, ctx: &FFramesContext<'a, '_>) -> Svgr<'a> {
        fframes::svgr!(
            <svg xmlns="http://www.w3.org/2000/svg" width={WIDTH} height={HEIGHT} viewBox="0 0 1920 1080">
                <rect width="1920" height="1080" fill={PAPER} />
                {ctx.render_scenes(&frame)}
            </svg>
        )
    }
}

fn anim(frame: &Frame, rt: &AnimationRuntime, start: f32, from: f32, to: f32) -> f32 {
    frame.animate_runtime(AnimateRuntimeInput {
        on_second: start,
        from,
        to,
        animation_runtime: rt,
    })
}

fn fade_in(frame: &Frame, start: f32) -> f32 {
    anim(frame, &EASE_OUT_FAST, start, 0.0, 1.0)
}

fn fade_out(frame: &Frame, start: f32) -> f32 {
    anim(frame, &EASE_IN_FAST, start, 1.0, 0.0)
}

fn scene_alpha(frame: &Frame, duration: f32, has_in: bool, has_out: bool) -> f32 {
    let a_in = if has_in { fade_in(frame, 0.0) } else { 1.0 };
    let a_out = if has_out {
        fade_out(frame, (duration - 0.38).max(0.0))
    } else {
        1.0
    };
    (a_in * a_out).clamp(0.0, 1.0)
}

fn format_idr(value: i64) -> String {
    let neg = value < 0;
    let abs = value.unsigned_abs().to_string();
    let mut out = String::with_capacity(abs.len() + abs.len() / 3);
    for (i, ch) in abs.chars().rev().enumerate() {
        if i > 0 && i % 3 == 0 {
            out.push('.');
        }
        out.push(ch);
    }
    let formatted: String = out.chars().rev().collect();
    if neg {
        format!("-Rp {formatted}")
    } else {
        format!("Rp {formatted}")
    }
}

/// Reusable DompetKu wallet emblem (exact path from src/app/icon.svg).
fn wallet_emblem<'a>(cx: f32, cy: f32, size: f32, bg: &'a str, fg: &'a str, stroke_progress: f32) -> Svgr<'a> {
    let half = size * 0.5;
    let rx = size * 0.25;
    let scale = (size / 64.0) * 1.5;
    let ox = cx - half + size * (14.0 / 64.0);
    let oy = cy - half + size * (14.0 / 64.0);
    let dash_len = 86.0;
    let dash_offset = dash_len * (1.0 - stroke_progress.clamp(0.0, 1.0));
    fframes::svgr!(
        <g>
            <rect x={cx - half} y={cy - half} width={size} height={size} rx={rx} fill={bg} />
            <g transform={format!("translate({ox:.2} {oy:.2}) scale({scale:.3})")} fill="none" stroke={fg} stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
                <path d="M17 14h.01" stroke-dasharray={dash_len} stroke-dashoffset={dash_offset} />
                <path d="M7 7h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14" stroke-dasharray={dash_len} stroke-dashoffset={dash_offset} />
            </g>
        </g>
    )
}

// ============================================================================
// SCENE 1: HOOK & BRAND REVEAL (4.4s)
// ============================================================================
#[derive(Debug)]
struct HookScene<'a> {
    title: &'a str,
}

impl Scene for HookScene<'_> {
    fn name(&self) -> &'static str {
        "Hook"
    }

    fn duration(&self) -> Duration<'_> {
        Duration::Seconds(5.0)
    }

    fn audio(&self) -> AudioMap<'_> {
        AudioMap::from([
            AudioTrack::new("vo_01.wav", Second(0.15)..Eof).voice(),
            AudioTrack::new("whoosh.wav", Second(2.05)..Eof).gain_db(-12.0),
        ])
    }

    fn render_frame<'a>(&'a self, frame: Frame, _ctx: &FFramesContext<'a, '_>) -> Svgr<'a> {
        let t = frame.seconds();
        let alpha = scene_alpha(&frame, 5.0, false, true);

        // Ambient drifting geometric rings so nothing is ever static
        let drift = (t * 0.9).sin() * 14.0;

        // Phase A (0.0 .. 2.15): Relatable hook question
        let hook_out_y = anim(&frame, &EASE_IN_FAST, 1.95, 0.0, -70.0);
        let hook_out_a = fade_out(&frame, 1.9);
        let line1_y = anim(&frame, &SPRING_SNAPPY, 0.0, 26.0, 0.0);
        let line2_y = anim(&frame, &SPRING_SNAPPY, 0.14, 42.0, 0.0);
        let line2_a = fade_in(&frame, 0.12);
        let pill_a = fade_in(&frame, 0.35);

        // Phase B (2.15 .. 5.0): DompetKu Emblem + Brand Wordmark
        let brand_y = anim(&frame, &SPRING_SOFT, 2.15, 72.0, 0.0);
        let brand_a = fade_in(&frame, 2.15);
        let icon_draw = anim(&frame, &EASE_OUT_MED, 2.2, 0.0, 1.0);
        let sub_y = anim(&frame, &SPRING_SOFT, 2.42, 40.0, 0.0);
        let sub_a = fade_in(&frame, 2.42);
        let accent_w = anim(&frame, &EASE_IN_OUT, 2.55, 0.5, 220.0).max(0.5);

        fframes::svgr!(
            <g opacity={alpha} font-family={FONT_SANS} font-weight="500">
                <rect width="1920" height="1080" fill={PAPER} />

                // Subtle editorial grid rings
                <circle cx="1640" cy={210.0 + drift} r="280" fill="none" stroke={STEEL} stroke-opacity="0.18" stroke-width="2" />
                <circle cx="240" cy={880.0 - drift} r="220" fill="none" stroke={STEEL} stroke-opacity="0.16" stroke-width="2" />

                // Phase A: Hook
                <g opacity={hook_out_a} transform={Transform::translate(0.0, hook_out_y)}>
                    <g opacity={pill_a}>
                        <rect x="780" y="328" width="360" height="54" rx="27" fill={SURFACE} stroke={STEEL} stroke-opacity="0.4" stroke-width="1.5" />
                        <text x="960" y="365" text-anchor="middle" font-family={FONT_MONO} font-size="28" fill={MUTED_LIGHT}>"KEUANGAN HARIAN"</text>
                    </g>
                    <g transform={Transform::translate(0.0, line1_y)}>
                        <text x="960" y="510" text-anchor="middle" font-size="112" letter-spacing="-3" fill={INK}>"Sering lupa"</text>
                    </g>
                    <g opacity={line2_a} transform={Transform::translate(0.0, line2_y)}>
                        <text x="960" y="638" text-anchor="middle" font-size="112" letter-spacing="-3" fill={MUTED_LIGHT}>"catat pengeluaran?"</text>
                    </g>
                </g>

                // Phase B: Brand Reveal
                <g opacity={brand_a} transform={Transform::translate(0.0, brand_y)}>
                    {wallet_emblem(960.0, 368.0, 148.0, INK, PAPER, icon_draw)}
                    <text x="960" y="582" text-anchor="middle" font-size="152" letter-spacing="-4" fill={INK}>{self.title}</text>
                </g>
                <g opacity={sub_a} transform={Transform::translate(0.0, sub_y)}>
                    <rect x={960.0 - accent_w * 0.5} y="644" width={accent_w} height="5" rx="2.5" fill={MINT} />
                    <text x="960" y="724" text-anchor="middle" font-size="48" fill={MUTED_LIGHT}>"Catat keuangan. Tanpa ribet."</text>
                </g>
            </g>
        )
    }
}

// ============================================================================
// SCENE 2: 1x1 VOICE WIDGET -> AUTO-SAVED TRANSACTION (5.8s, overlap 0.4s)
// ============================================================================
#[derive(Debug)]
struct VoiceWidgetScene;

impl Scene for VoiceWidgetScene {
    fn name(&self) -> &'static str {
        "VoiceWidget"
    }

    fn duration(&self) -> Duration<'_> {
        Duration::Seconds(7.4)
    }

    fn overlap(&self) -> Overlap {
        Overlap::Previous(0.4)
    }

    fn audio(&self) -> AudioMap<'_> {
        AudioMap::from([
            AudioTrack::new("whoosh.wav", Second(0.0)..Eof).gain_db(-11.0),
            AudioTrack::new("vo_02.wav", Second(0.45)..Eof).voice(),
            AudioTrack::new("mic_ping.wav", Second(1.1)..Eof).gain_db(-10.0),
            AudioTrack::new("chime.wav", Second(2.65)..Eof).gain_db(-9.0),
        ])
    }

    fn render_frame<'a>(&'a self, frame: Frame, _ctx: &FFramesContext<'a, '_>) -> Svgr<'a> {
        let t = frame.seconds();
        let alpha = scene_alpha(&frame, 7.8, true, true);

        // Left editorial copy
        let h_y = anim(&frame, &SPRING_SOFT, 0.25, 58.0, 0.0);
        let h_a = fade_in(&frame, 0.25);
        let sub_y = anim(&frame, &SPRING_SOFT, 0.42, 44.0, 0.0);
        let sub_a = fade_in(&frame, 0.42);
        let badge_a = fade_in(&frame, 0.65);

        // Right phone card entrance
        let phone_x = anim(&frame, &SPRING_SOFT, 0.2, 110.0, 0.0);
        let phone_a = fade_in(&frame, 0.2);

        // Expanding pulse ring on the 1x1 Mic Widget
        let pulse_phase = ((t - 1.1).max(0.0) % 1.4) / 1.4;
        let pulse_r = 46.0 + pulse_phase * 54.0;
        let pulse_op = if t >= 1.1 && t < 3.6 {
            (1.0 - pulse_phase) * 0.65
        } else {
            0.0
        };

        // Speech bubble enters at 1.4s
        let speech_y = anim(&frame, &SPRING_SNAPPY, 1.4, 36.0, 0.0);
        let speech_a = fade_in(&frame, 1.4);

        // Live soundwave bars inside speech bubble
        let wave_bars: Vec<Svgr> = (0..7)
            .map(|i| {
                let phase = t * 9.0 + i as f32 * 0.85;
                let h = (14.0 + (phase.sin().abs()) * 28.0).max(4.0);
                let x = 1146 + i * 14;
                fframes::svgr!(
                    <rect x={x} y={536.0 - h * 0.5} width="7" height={h} rx="3.5" fill={MINT} />
                )
            })
            .collect();

        // Auto-saved transaction card pops in at 2.65s
        let tx_y = anim(&frame, &SPRING_SNAPPY, 2.65, 54.0, 0.0);
        let tx_a = fade_in(&frame, 2.65);
        let check_a = fade_in(&frame, 3.05);

        fframes::svgr!(
            <g opacity={alpha} font-family={FONT_SANS} font-weight="500">
                <rect width="1920" height="1080" fill={DEEP_INK} />

                // Left column (safe margin x=170)
                <g opacity={h_a} transform={Transform::translate(0.0, h_y)}>
                    <text x="170" y="340" font-family={FONT_MONO} font-size="30" letter-spacing="3" fill={MINT}>"WIDGET 1×1 · 100% OFFLINE"</text>
                    <text x="170" y="458" font-size="112" letter-spacing="-3" fill={PAPER}>"Cukup bicara."</text>
                    <text x="170" y="576" font-size="112" letter-spacing="-3" fill={STEEL}>"Langsung catat."</text>
                </g>

                <g opacity={sub_a} transform={Transform::translate(0.0, sub_y)}>
                    <text x="170" y="674" font-size="44" fill={MUTED_DARK}>"Ketuk widget di Home Screen,"</text>
                    <text x="170" y="734" font-size="44" fill={MUTED_DARK}>"ucapkan transaksi — otomatis masuk."</text>
                </g>

                <g opacity={badge_a}>
                    <rect x="170" y="800" width="440" height="68" rx="16" fill={CARD_DARK} stroke={STEEL} stroke-opacity="0.35" stroke-width="1.5" />
                    <circle cx="212" cy="834" r="10" fill={MINT} />
                    <text x="238" y="845" font-family={FONT_MONO} font-size="30" fill={PAPER}>"Parser Lokal < 5 ms"</text>
                </g>

                // Right column: Stylized Phone & Voice Flow
                <g opacity={phone_a} transform={Transform::translate(phone_x, 0.0)}>
                    // Phone frame
                    <rect x="1070" y="130" width="680" height="820" rx="44" fill={INK} stroke={STEEL} stroke-opacity="0.35" stroke-width="2" />
                    // Status bar pill
                    <rect x="1340" y="158" width="140" height="10" rx="5" fill={STEEL} fill-opacity="0.35" />

                    // Home screen 1x1 icon row (3 muted placeholders + 1 highlighted DompetKu Mic Widget)
                    <g>
                        // Highlighted 1x1 DompetKu Widget
                        <circle cx="1196" cy="296" r={pulse_r} fill="none" stroke={MINT} stroke-width="3" opacity={pulse_op} />
                        <rect x="1144" y="244" width="104" height="104" rx="26" fill={PAPER} stroke={MINT} stroke-width="3" />
                        // Mic icon inside widget
                        <g transform="translate(1176 274) scale(1.7)" fill={INK}>
                            <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z" />
                            <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" />
                        </g>
                        <text x="1196" y="384" text-anchor="middle" font-size="28" fill={PAPER}>"Catat Suara"</text>

                        // Neighboring muted 1x1 icons for realistic scale
                        <rect x="1306" y="244" width="104" height="104" rx="26" fill={CARD_DARK} />
                        <rect x="1448" y="244" width="104" height="104" rx="26" fill={CARD_DARK} />
                        <rect x="1590" y="244" width="104" height="104" rx="26" fill={CARD_DARK} />
                    </g>

                    // Live Speech Bubble
                    <g opacity={speech_a} transform={Transform::translate(0.0, speech_y)}>
                        <rect x="1116" y="458" width="588" height="156" rx="24" fill={CARD_DARK} stroke={MINT} stroke-opacity="0.6" stroke-width="2" />
                        {wave_bars}
                        <text x="1264" y="524" font-size="34" fill={PAPER}>"“40rb makan nasi goreng”"</text>
                        <text x="1264" y="572" font-family={FONT_MONO} font-size="28" fill={MUTED_DARK}>"Mendengarkan · id-ID"</text>
                    </g>

                    // Auto-saved Transaction Result Card
                    <g opacity={tx_a} transform={Transform::translate(0.0, tx_y)}>
                        <rect x="1116" y="658" width="588" height="218" rx="26" fill={PAPER} />
                        <text x="1156" y="726" font-size="38" fill={INK}>"Nasi Goreng"</text>
                        <text x="1156" y="774" font-size="28" fill={MUTED_LIGHT}>"Makanan & Minuman · Cash"</text>
                        <text x="1664" y="728" text-anchor="end" font-family={FONT_MONO} font-weight="700" font-size="34" fill={CORAL}>"-Rp 40.000"</text>

                        // Saved badge + Undo pill
                        <g opacity={check_a}>
                            <rect x="1156" y="806" width="276" height="44" rx="22" fill={MINT_SOFT} />
                            <text x="1294" y="838" text-anchor="middle" font-family={FONT_MONO} font-weight="700" font-size="28" fill={MINT}>"✓ Tersimpan"</text>
                            <rect x="1488" y="806" width="176" height="44" rx="22" fill={SURFACE} />
                            <text x="1576" y="838" text-anchor="middle" font-size="28" fill={INK}>"Batalkan"</text>
                        </g>
                    </g>
                </g>
            </g>
        )
    }
}

// ============================================================================
// SCENE 3: DASHBOARD & MULTI-WALLET CLARITY (5.8s, overlap 0.4s)
// ============================================================================
#[derive(Debug)]
struct DashboardScene;

impl Scene for DashboardScene {
    fn name(&self) -> &'static str {
        "Dashboard"
    }

    fn duration(&self) -> Duration<'_> {
        Duration::Seconds(6.7)
    }

    fn overlap(&self) -> Overlap {
        Overlap::Previous(0.4)
    }

    fn audio(&self) -> AudioMap<'_> {
        AudioMap::from([
            AudioTrack::new("whoosh.wav", Second(0.0)..Eof).gain_db(-11.0),
            AudioTrack::new("vo_03.wav", Second(0.45)..Eof).voice(),
            AudioTrack::new("pop.wav", Second(0.85)..Eof).gain_db(-12.0),
            AudioTrack::new("pop.wav", Second(1.01)..Eof).gain_db(-12.0),
            AudioTrack::new("pop.wav", Second(1.17)..Eof).gain_db(-12.0),
        ])
    }

    fn render_frame<'a>(&'a self, frame: Frame, _ctx: &FFramesContext<'a, '_>) -> Svgr<'a> {
        let alpha = scene_alpha(&frame, 7.1, true, true);

        // Hero balance card slides up from left
        let card_y = anim(&frame, &SPRING_SOFT, 0.2, 64.0, 0.0);
        let card_a = fade_in(&frame, 0.2);

        // Animated Rupiah counter (0 -> 11.867.009)
        let balance_p = anim(&frame, &EASE_OUT_SLOW, 0.45, 0.0, 1.0);
        let balance_val = (11_867_009.0 * balance_p).round() as i64;
        let income_val = (5_500_000.0 * balance_p).round() as i64;
        let expense_val = (1_240_000.0 * balance_p).round() as i64;

        // Right headline
        let h_y = anim(&frame, &SPRING_SOFT, 0.3, 50.0, 0.0);
        let h_a = fade_in(&frame, 0.3);

        // 3 Wallet cards staggered
        let wallets: Vec<Svgr> = [
            ("BCA", "Bank Utama", "Rp 8.450.000", 0.72_f32, INK),
            ("Uang Tunai", "Cash Harian", "Rp 1.850.000", 0.36_f32, MUTED_LIGHT),
            ("GoPay & DANA", "E-Wallet", "Rp 1.567.009", 0.28_f32, MINT),
        ]
        .into_iter()
        .enumerate()
        .map(|(i, (name, kind, amt, ratio, bar_color))| {
            let start = 0.85 + i as f32 * 0.16;
            let wx = anim(&frame, &SPRING_SNAPPY, start, 70.0, 0.0);
            let wa = fade_in(&frame, start);
            let bar_p = anim(&frame, &EASE_IN_OUT, start + 0.15, 0.0, 1.0);
            let bar_w = (580.0 * ratio * bar_p).max(0.5);
            let y = 486 + i * 146;
            fframes::svgr!(
                <g opacity={wa} transform={Transform::translate(wx, 0.0)}>
                    <rect x="1030" y={y} width="720" height="122" rx="22" fill="#FFFFFF" stroke={STEEL} stroke-opacity="0.32" stroke-width="1.5" />
                    <text x="1066" y={y + 52} font-size="38" fill={INK}>{name}</text>
                    <text x="1066" y={y + 88} font-size="28" fill={MUTED_LIGHT}>{kind}</text>
                    <text x="1714" y={y + 56} text-anchor="end" font-family={FONT_MONO} font-weight="700" font-size="36" fill={INK}>{amt}</text>
                    <rect x="1066" y={y + 102} width="648" height="8" rx="4" fill={SURFACE} />
                    <rect x="1066" y={y + 102} width={bar_w} height="8" rx="4" fill={bar_color} />
                </g>
            )
        })
        .collect();

        fframes::svgr!(
            <g opacity={alpha} font-family={FONT_SANS} font-weight="500">
                <rect width="1920" height="1080" fill={PAPER} />

                // Left: Hero Balance Card (DompetKu signature dark slate card)
                <g opacity={card_a} transform={Transform::translate(0.0, card_y)}>
                    <rect x="170" y="196" width="780" height="688" rx="36" fill={INK} />
                    <text x="234" y="286" font-family={FONT_MONO} font-size="30" letter-spacing="3" fill={MUTED_DARK}>"TOTAL KEKAYAAN"</text>
                    <rect x="694" y="250" width="196" height="48" rx="24" fill={CARD_DARK} />
                    <text x="792" y="284" text-anchor="middle" font-family={FONT_MONO} font-size="28" fill={PAPER}>"Aktif"</text>

                    <text x="234" y="424" font-family={FONT_MONO} font-weight="700" font-size="82" letter-spacing="-2" fill={PAPER}>{format_idr(balance_val)}</text>
                    <path d="M234 486 H886" stroke={STEEL} stroke-opacity="0.28" stroke-width="2" />

                    // Income & Expense subcards
                    <rect x="234" y="534" width="316" height="148" rx="22" fill={CARD_DARK} />
                    <text x="262" y="588" font-size="28" fill={MUTED_DARK}>"Pemasukan"</text>
                    <text x="262" y="646" font-family={FONT_MONO} font-weight="700" font-size="28" fill={MINT}>{format!("+{}", format_idr(income_val))}</text>

                    <rect x="570" y="534" width="316" height="148" rx="22" fill={CARD_DARK} />
                    <text x="598" y="588" font-size="28" fill={MUTED_DARK}>"Pengeluaran"</text>
                    <text x="598" y="646" font-family={FONT_MONO} font-weight="700" font-size="28" fill={CORAL}>{format!("-{}", format_idr(expense_val))}</text>

                    // Clean bottom caption inside hero card
                    <text x="234" y="794" font-size="32" fill={MUTED_DARK}>"Saldo otomatis terhitung real-time"</text>
                    <text x="234" y="838" font-size="32" fill={MUTED_DARK}>"di setiap transaksi & transfer."</text>
                </g>

                // Right: Headline + Multi-Wallet Stack
                <g opacity={h_a} transform={Transform::translate(0.0, h_y)}>
                    <text x="1030" y="266" font-family={FONT_MONO} font-size="30" letter-spacing="3" fill={MINT}>"MULTI-DOMPET"</text>
                    <text x="1030" y="366" font-size="96" letter-spacing="-3" fill={INK}>"Semua dompet,"</text>
                    <text x="1030" y="452" font-size="96" letter-spacing="-3" fill={MUTED_LIGHT}>"satu layar."</text>
                </g>
                {wallets}
            </g>
        )
    }
}

// ============================================================================
// SCENE 4: DIGITAL RECEIPT & GOOGLE DRIVE BACKUP (5.4s, overlap 0.4s)
// ============================================================================
#[derive(Debug)]
struct ReceiptBackupScene;

impl Scene for ReceiptBackupScene {
    fn name(&self) -> &'static str {
        "ReceiptBackup"
    }

    fn duration(&self) -> Duration<'_> {
        Duration::Seconds(6.0)
    }

    fn overlap(&self) -> Overlap {
        Overlap::Previous(0.4)
    }

    fn audio(&self) -> AudioMap<'_> {
        AudioMap::from([
            AudioTrack::new("whoosh.wav", Second(0.0)..Eof).gain_db(-11.0),
            AudioTrack::new("vo_04.wav", Second(0.45)..Eof).voice(),
            AudioTrack::new("pop.wav", Second(0.75)..Eof).gain_db(-12.0),
            AudioTrack::new("pop.wav", Second(1.0)..Eof).gain_db(-12.0),
        ])
    }

    fn render_frame<'a>(&'a self, frame: Frame, _ctx: &FFramesContext<'a, '_>) -> Svgr<'a> {
        let alpha = scene_alpha(&frame, 6.4, true, true);

        // Left: Thermal receipt slides up
        let rec_y = anim(&frame, &SPRING_SOFT, 0.2, 84.0, 0.0);
        let rec_a = fade_in(&frame, 0.2);

        // Animated category bars inside receipt
        let cat_bars: Vec<Svgr> = [
            ("Makanan & Minum", "Rp 620.000", 0.78_f32),
            ("Transportasi", "Rp 340.000", 0.44_f32),
            ("Tagihan & WiFi", "Rp 280.000", 0.36_f32),
        ]
        .into_iter()
        .enumerate()
        .map(|(i, (label, amt, ratio))| {
            let start = 0.65 + i as f32 * 0.14;
            let p = anim(&frame, &EASE_IN_OUT, start, 0.0, 1.0);
            let w = (460.0 * ratio * p).max(0.5);
            let y = 432 + i * 96;
            fframes::svgr!(
                <g opacity={fade_in(&frame, start)}>
                    <text x="214" y={y} font-family={FONT_MONO} font-size="28" fill={INK}>{label}</text>
                    <text x="746" y={y} text-anchor="end" font-family={FONT_MONO} font-weight="700" font-size="28" fill={INK}>{amt}</text>
                    <rect x="214" y={y + 18} width="532" height="10" rx="5" fill={SURFACE} />
                    <rect x="214" y={y + 18} width={w} height="10" rx="5" fill={INK} />
                </g>
            )
        })
        .collect();

        // Right column headline & 2 feature cards
        let h_y = anim(&frame, &SPRING_SOFT, 0.28, 52.0, 0.0);
        let h_a = fade_in(&frame, 0.28);

        let f1_x = anim(&frame, &SPRING_SNAPPY, 0.75, 68.0, 0.0);
        let f1_a = fade_in(&frame, 0.75);
        let f2_x = anim(&frame, &SPRING_SNAPPY, 1.0, 68.0, 0.0);
        let f2_a = fade_in(&frame, 1.0);

        fframes::svgr!(
            <g opacity={alpha} font-family={FONT_SANS} font-weight="500">
                <rect width="1920" height="1080" fill={DEEP_INK} />

                // Left: Crisp Digital Receipt Card
                <g opacity={rec_a} transform={Transform::translate(0.0, rec_y)}>
                    <rect x="160" y="160" width="640" height="760" rx="28" fill={PAPER} />
                    <text x="480" y="236" text-anchor="middle" font-family={FONT_MONO} font-weight="700" font-size="34" letter-spacing="4" fill={INK}>"STRUK BULANAN"</text>
                    <text x="480" y="280" text-anchor="middle" font-family={FONT_MONO} font-size="28" fill={MUTED_LIGHT}>"DOMPETKU · DESEMBER"</text>
                    <path d="M214 316 H746" stroke={STEEL} stroke-width="2" stroke-dasharray="10 8" />

                    <text x="214" y="370" font-family={FONT_MONO} font-size="28" fill={MUTED_LIGHT}>"RINGKASAN PENGELUARAN"</text>
                    {cat_bars}

                    <path d="M214 736 H746" stroke={STEEL} stroke-width="2" stroke-dasharray="10 8" />
                    <text x="214" y="794" font-family={FONT_MONO} font-size="28" fill={MUTED_LIGHT}>"SALDO BERSIH"</text>
                    <text x="746" y="796" text-anchor="end" font-family={FONT_MONO} font-weight="700" font-size="30" fill={MINT}>"+Rp 4.260.000"</text>
                    <text x="480" y="870" text-anchor="middle" font-family={FONT_MONO} font-size="28" fill={MUTED_LIGHT}>"Siap simpan sebagai PNG"</text>
                </g>

                // Right: Privacy & Google Drive Backup Story
                <g opacity={h_a} transform={Transform::translate(0.0, h_y)}>
                    <text x="890" y="274" font-family={FONT_MONO} font-size="30" letter-spacing="3" fill={MINT}>"TANPA SERVER · MILIK ANDA"</text>
                    <text x="890" y="378" font-size="102" letter-spacing="-3" fill={PAPER}>"Data aman,"</text>
                    <text x="890" y="476" font-size="102" letter-spacing="-3" fill={STEEL}>"mudah dicadangkan."</text>
                </g>

                // Feature Card 1: Digital Receipt
                <g opacity={f1_a} transform={Transform::translate(f1_x, 0.0)}>
                    <rect x="890" y="546" width="850" height="150" rx="24" fill={CARD_DARK} stroke={STEEL} stroke-opacity="0.3" stroke-width="1.5" />
                    <rect x="926" y="582" width="78" height="78" rx="18" fill={INK} />
                    <text x="965" y="634" text-anchor="middle" font-family={FONT_MONO} font-weight="700" font-size="34" fill={MINT}>"01"</text>
                    <text x="1036" y="614" font-size="40" fill={PAPER}>"Struk Digital Instan"</text>
                    <text x="1036" y="662" font-size="30" fill={MUTED_DARK}>"Laporan mingguan & bulanan siap dibagikan"</text>
                </g>

                // Feature Card 2: Google Drive JSON Backup
                <g opacity={f2_a} transform={Transform::translate(f2_x, 0.0)}>
                    <rect x="890" y="726" width="850" height="150" rx="24" fill={CARD_DARK} stroke={MINT} stroke-opacity="0.45" stroke-width="1.5" />
                    <rect x="926" y="762" width="78" height="78" rx="18" fill={INK} />
                    <text x="965" y="814" text-anchor="middle" font-family={FONT_MONO} font-weight="700" font-size="34" fill={MINT}>"02"</text>
                    <text x="1036" y="794" font-size="40" fill={PAPER}>"Backup File ke Google Drive"</text>
                    <text x="1036" y="842" font-size="30" fill={MUTED_DARK}>"Simpan & muat ulang file .json kapan saja"</text>
                </g>
            </g>
        )
    }
}

// ============================================================================
// SCENE 5: OUTRO LOCKUP (4.0s, overlap 0.4s)
// ============================================================================
#[derive(Debug)]
struct OutroScene<'a> {
    title: &'a str,
}

impl Scene for OutroScene<'_> {
    fn name(&self) -> &'static str {
        "Outro"
    }

    fn duration(&self) -> Duration<'_> {
        Duration::Seconds(5.8)
    }

    fn overlap(&self) -> Overlap {
        Overlap::Previous(0.4)
    }

    fn audio(&self) -> AudioMap<'_> {
        AudioMap::from([
            AudioTrack::new("whoosh.wav", Second(0.0)..Eof).gain_db(-11.0),
            AudioTrack::new("vo_05.wav", Second(0.35)..Eof).voice(),
        ])
    }

    fn render_frame<'a>(&'a self, frame: Frame, _ctx: &FFramesContext<'a, '_>) -> Svgr<'a> {
        let t = frame.seconds();
        let alpha = scene_alpha(&frame, 6.2, true, false);
        let breathe = (t * 1.4).sin() * 10.0;

        let logo_y = anim(&frame, &SPRING_SOFT, 0.25, 56.0, 0.0);
        let logo_a = fade_in(&frame, 0.25);
        let icon_draw = anim(&frame, &EASE_OUT_MED, 0.3, 0.0, 1.0);

        let tag_y = anim(&frame, &SPRING_SOFT, 0.55, 36.0, 0.0);
        let tag_a = fade_in(&frame, 0.55);

        let pill_y = anim(&frame, &SPRING_SNAPPY, 0.85, 28.0, 0.0);
        let pill_a = fade_in(&frame, 0.85);

        fframes::svgr!(
            <g opacity={alpha} font-family={FONT_SANS} font-weight="500">
                <rect width="1920" height="1080" fill={PAPER} />

                // Subtle ambient rings
                <circle cx="960" cy="520" r={390.0 + breathe} fill="none" stroke={STEEL} stroke-opacity="0.18" stroke-width="2" />
                <circle cx="960" cy="520" r={520.0 - breathe} fill="none" stroke={STEEL} stroke-opacity="0.11" stroke-width="2" />

                <g opacity={logo_a} transform={Transform::translate(0.0, logo_y)}>
                    {wallet_emblem(960.0, 354.0, 156.0, INK, PAPER, icon_draw)}
                    <text x="960" y="576" text-anchor="middle" font-size="160" letter-spacing="-4" fill={INK}>{self.title}</text>
                </g>

                <g opacity={tag_a} transform={Transform::translate(0.0, tag_y)}>
                    <text x="960" y="662" text-anchor="middle" font-size="52" fill={MUTED_LIGHT}>"Cepat.  Offline.  Pribadi."</text>
                </g>

                <g opacity={pill_a} transform={Transform::translate(0.0, pill_y)}>
                    <rect x="690" y="730" width="540" height="76" rx="38" fill={INK} />
                    <text x="960" y="780" text-anchor="middle" font-family={FONT_MONO} font-size="32" fill={PAPER}>"Android APK & Web App"</text>
                </g>
            </g>
        )
    }
}
