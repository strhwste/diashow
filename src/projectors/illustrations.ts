// diashow — refined 1970s industrial hardware illustrations for every projector model.
// Drawn in cohesive die-cast charcoal & brushed-aluminum technical profile style so each
// mechanism (linear magazine, top carousel, vertical drum, dual-lens dissolve, 6x6 cube,
// loose stack chute) is immediately distinct and authentically vintage.

export function getProjectorIllustration(id: string, mechanism: string): string {
  switch (id) {
    case 'ektalite':
      // Rochester K-850: iconic round top-mounted 80-slide carousel drum & low American deck
      return `<svg viewBox="0 0 96 60" fill="none" xmlns="http://www.w3.org/2000/svg" class="proj-thumb">
        <path d="M22 18 C22 11 76 11 76 18 L76 24 C76 29 22 29 22 24 Z" fill="#2b2824" stroke="#8e8679" stroke-width="1.3"/>
        <ellipse cx="49" cy="18" rx="27" ry="6.2" fill="#1e1c19" stroke="#a69e8f" stroke-width="1.2"/>
        <ellipse cx="49" cy="18" rx="14" ry="3.2" fill="#12110f" stroke="#5e584f" stroke-width="1"/>
        <circle cx="49" cy="18" r="2.6" fill="#7d7569"/>
        <path d="M31 15 L36 16.5 M67 15 L62 16.5 M35 21 L39 19.8 M63 21 L59 19.8 M49 12.2 L49 14.4" stroke="#5e584f" stroke-width="1"/>
        <rect x="17" y="26" width="64" height="23" rx="2" fill="#201e1b" stroke="#968e80" stroke-width="1.3"/>
        <line x1="17" y1="33" x2="81" y2="33" stroke="#3c3831" stroke-width="1"/>
        <rect x="10" y="30" width="7" height="14" rx="1" fill="#2d2a25" stroke="#968e80" stroke-width="1.2"/>
        <rect x="4" y="31.5" width="6" height="11" rx="1" fill="#151412" stroke="#c8c0b0" stroke-width="1.3"/>
        <line x1="6.5" y1="33" x2="6.5" y2="41" stroke="#f0a83e" stroke-width="1.6" opacity="0.8"/>
        <circle cx="31" cy="41" r="4" fill="#12110f" stroke="#6b655a" stroke-width="1.1"/>
        <line x1="31" y1="41" x2="33.5" y2="38.5" stroke="#c8c0b0" stroke-width="1.1"/>
        <path d="M46 37 H74 M46 40.5 H74 M46 44 H74" stroke="#4d4840" stroke-width="1.3"/>
        <rect x="22" y="49" width="8" height="3.5" rx="0.8" fill="#4f4a42"/>
        <rect x="68" y="49" width="8" height="3.5" rx="0.8" fill="#4f4a42"/>
      </svg>`

    case 'valenta':
      // Wetzlar P-250: razor-sleek low German precision chassis + long straight 50-slide magazine
      return `<svg viewBox="0 0 96 60" fill="none" xmlns="http://www.w3.org/2000/svg" class="proj-thumb">
        <rect x="20" y="18" width="70" height="9" rx="1" fill="#25231f" stroke="#857e72" stroke-width="1.2"/>
        <path d="M26 18 V27 M32 18 V27 M38 18 V27 M44 18 V27 M50 18 V27 M56 18 V27 M62 18 V27 M68 18 V27 M74 18 V27 M80 18 V27 M86 18 V27" stroke="#575249" stroke-width="0.9"/>
        <path d="M22 27 H76 L79 30 V48 H22 Z" fill="#1e1c19" stroke="#a69e8f" stroke-width="1.3"/>
        <rect x="22" y="27" width="54" height="4.5" fill="#2e2b26"/>
        <rect x="13" y="31" width="9" height="13" rx="1" fill="#2b2824" stroke="#a69e8f" stroke-width="1.2"/>
        <rect x="5" y="32.5" width="8" height="10" rx="1" fill="#141311" stroke="#d5cec0" stroke-width="1.3"/>
        <line x1="9" y1="32.5" x2="9" y2="42.5" stroke="#8e8679" stroke-width="1"/>
        <line x1="6.8" y1="34" x2="6.8" y2="41" stroke="#f0a83e" stroke-width="1.6" opacity="0.85"/>
        <rect x="29" y="36" width="26" height="6" rx="1" fill="#131210" stroke="#4d4840" stroke-width="1"/>
        <circle cx="66" cy="39" r="3.8" fill="#2c2925" stroke="#8e8679" stroke-width="1.2"/>
        <rect x="26" y="48" width="7" height="3.5" rx="0.8" fill="#4f4a42"/>
        <rect x="67" y="48" width="7" height="3.5" rx="0.8" fill="#4f4a42"/>
      </svg>`

    case 'rollei-twin':
      // Braunschweig Twin-38: unmistakable stacked dual-lens dissolve chassis
      return `<svg viewBox="0 0 96 60" fill="none" xmlns="http://www.w3.org/2000/svg" class="proj-thumb">
        <rect x="24" y="14" width="60" height="35" rx="2" fill="#1f1d1a" stroke="#a69e8f" stroke-width="1.3"/>
        <line x1="24" y1="31.5" x2="84" y2="31.5" stroke="#3c3831" stroke-width="1.2"/>
        <rect x="15" y="18" width="9" height="10" rx="1" fill="#2b2824" stroke="#968e80" stroke-width="1.1"/>
        <rect x="6" y="19.5" width="9" height="7" rx="1" fill="#141311" stroke="#d5cec0" stroke-width="1.3"/>
        <line x1="8" y1="21" x2="8" y2="25" stroke="#f0a83e" stroke-width="1.5"/>
        <rect x="15" y="34" width="9" height="10" rx="1" fill="#2b2824" stroke="#968e80" stroke-width="1.1"/>
        <rect x="6" y="35.5" width="9" height="7" rx="1" fill="#141311" stroke="#d5cec0" stroke-width="1.3"/>
        <line x1="8" y1="37" x2="8" y2="41" stroke="#f0a83e" stroke-width="1.5" opacity="0.55"/>
        <rect x="33" y="20" width="42" height="6" rx="1" fill="#131210" stroke="#575249" stroke-width="1"/>
        <rect x="33" y="38" width="38" height="3" rx="1" fill="#11100e" stroke="#4d4840" stroke-width="0.9"/>
        <rect x="49" y="35.5" width="6" height="8" rx="1" fill="#968e80" stroke="#141311" stroke-width="1"/>
        <rect x="29" y="49" width="8" height="3.5" rx="0.8" fill="#4f4a42"/>
        <rect x="70" y="49" width="8" height="3.5" rx="0.8" fill="#4f4a42"/>
      </svg>`

    case 'hasselblad-pcp80':
      // Göteborg M-66: stately architectural 6x6 Swedish cube with massive lens & top drum
      return `<svg viewBox="0 0 96 60" fill="none" xmlns="http://www.w3.org/2000/svg" class="proj-thumb">
        <ellipse cx="53" cy="14" rx="25" ry="5.5" fill="#262420" stroke="#b5ada0" stroke-width="1.3"/>
        <ellipse cx="53" cy="13.5" rx="14" ry="2.8" fill="#141311" stroke="#6b655a" stroke-width="1"/>
        <rect x="23" y="19" width="58" height="30" rx="1.5" fill="#1b1a17" stroke="#c0b8a8" stroke-width="1.4"/>
        <line x1="23" y1="22.5" x2="81" y2="22.5" stroke="#857e72" stroke-width="1.2"/>
        <rect x="13" y="25" width="10" height="19" rx="1" fill="#2b2824" stroke="#b5ada0" stroke-width="1.3"/>
        <rect x="4" y="27" width="9" height="15" rx="1" fill="#12110f" stroke="#e6dece" stroke-width="1.4"/>
        <line x1="6.8" y1="29" x2="6.8" y2="40" stroke="#f0a83e" stroke-width="2" opacity="0.85"/>
        <rect x="31" y="28" width="18" height="14" rx="1" fill="#11100e" stroke="#6b655a" stroke-width="1"/>
        <text x="40" y="38" fill="#c8c0b0" font-size="7.5" font-family="monospace" font-weight="700" text-anchor="middle">6×6</text>
        <path d="M56 29 H74 M56 33 H74 M56 37 H74 M56 41 H74" stroke="#524d45" stroke-width="1.3"/>
        <rect x="28" y="49" width="9" height="3.5" rx="0.8" fill="#4f4a42"/>
        <rect x="66" y="49" width="9" height="3.5" rx="0.8" fill="#4f4a42"/>
      </svg>`

    case 'paximat':
      // kronberg d-40: minimalist Ulm-school silhouette with vertical side rotary drum
      return `<svg viewBox="0 0 96 60" fill="none" xmlns="http://www.w3.org/2000/svg" class="proj-thumb">
        <circle cx="64" cy="27" r="18.5" fill="#24221e" stroke="#a69e8f" stroke-width="1.3"/>
        <circle cx="64" cy="27" r="12" fill="#171614" stroke="#5c564d" stroke-width="1"/>
        <circle cx="64" cy="27" r="3.2" fill="#8e8679"/>
        <path d="M64 9 V14 M64 40 V45 M46 27 H51 M77 27 H82" stroke="#5c564d" stroke-width="1"/>
        <rect x="19" y="26" width="42" height="23" rx="1.5" fill="#1b1a17" stroke="#b5ada0" stroke-width="1.3"/>
        <rect x="6" y="31" width="13" height="11" rx="1" fill="#141311" stroke="#d5cec0" stroke-width="1.3"/>
        <line x1="8.5" y1="32.8" x2="8.5" y2="40.2" stroke="#f0a83e" stroke-width="1.5" opacity="0.85"/>
        <path d="M27 33 H48 M27 37 H48 M27 41 H48" stroke="#4d4840" stroke-width="1.2" stroke-dasharray="2 3"/>
        <rect x="24" y="49" width="7" height="3.5" rx="0.8" fill="#4f4a42"/>
        <rect x="52" y="49" width="7" height="3.5" rx="0.8" fill="#4f4a42"/>
      </svg>`

    case 'stack-loader':
      // Rochester Stack-40: compact body with angled gravity slide stack hopper on top
      return `<svg viewBox="0 0 96 60" fill="none" xmlns="http://www.w3.org/2000/svg" class="proj-thumb">
        <path d="M37 8 V26 M67 8 V26" stroke="#857e72" stroke-width="1.4"/>
        <rect x="39" y="10" width="26" height="3.2" rx="0.5" fill="#d8d0bf" stroke="#5c564d" stroke-width="0.8"/>
        <rect x="39" y="14" width="26" height="3.2" rx="0.5" fill="#c7bfb0" stroke="#5c564d" stroke-width="0.8"/>
        <rect x="39" y="18" width="26" height="3.2" rx="0.5" fill="#d8d0bf" stroke="#5c564d" stroke-width="0.8"/>
        <rect x="39" y="22" width="26" height="3.2" rx="0.5" fill="#b8b0a0" stroke="#5c564d" stroke-width="0.8"/>
        <rect x="20" y="26" width="58" height="23" rx="2" fill="#211f1c" stroke="#968e80" stroke-width="1.3"/>
        <rect x="12" y="30" width="8" height="13" rx="1" fill="#2b2824" stroke="#968e80" stroke-width="1.2"/>
        <rect x="5" y="31.5" width="7" height="10" rx="1" fill="#141311" stroke="#d5cec0" stroke-width="1.3"/>
        <line x1="7.2" y1="33.2" x2="7.2" y2="39.8" stroke="#f0a83e" stroke-width="1.5" opacity="0.85"/>
        <rect x="31" y="34" width="38" height="7" rx="1" fill="#131210" stroke="#575249" stroke-width="1"/>
        <rect x="25" y="49" width="8" height="3.5" rx="0.8" fill="#4f4a42"/>
        <rect x="65" y="49" width="8" height="3.5" rx="0.8" fill="#4f4a42"/>
      </svg>`

    case 'slide-cube':
      // Chicago Cube-980: space-age translucent cube cartridge atop low walnut-trim American deck
      return `<svg viewBox="0 0 96 60" fill="none" xmlns="http://www.w3.org/2000/svg" class="proj-thumb">
        <!-- Translucent slide cube cartridge -->
        <rect x="46" y="7" width="22" height="20" rx="1.5" fill="#2b2824" stroke="#b5ada0" stroke-width="1.2"/>
        <line x1="48" y1="12" x2="66" y2="12" stroke="#d8d0bf" stroke-width="1.1" opacity="0.6"/>
        <line x1="48" y1="16" x2="66" y2="16" stroke="#d8d0bf" stroke-width="1.1" opacity="0.6"/>
        <line x1="48" y1="20" x2="66" y2="20" stroke="#d8d0bf" stroke-width="1.1" opacity="0.6"/>
        <line x1="48" y1="24" x2="66" y2="24" stroke="#d8d0bf" stroke-width="1.1" opacity="0.6"/>
        <!-- Low wide space-age deck -->
        <path d="M18 27 H82 L85 32 V49 H18 Z" fill="#201e1b" stroke="#968e80" stroke-width="1.3"/>
        <rect x="18" y="42" width="67" height="4" fill="#3a2f24"/>
        <!-- Stepped lens -->
        <rect x="6" y="31" width="12" height="11" rx="1" fill="#141311" stroke="#d5cec0" stroke-width="1.3"/>
        <line x1="8.5" y1="33" x2="8.5" y2="40" stroke="#f0a83e" stroke-width="1.5" opacity="0.85"/>
        <!-- Turntable preview window -->
        <circle cx="34" cy="35" r="4.5" fill="#131210" stroke="#7d7569" stroke-width="1.1"/>
        <rect x="24" y="49" width="8" height="3.5" rx="0.8" fill="#4f4a42"/>
        <rect x="70" y="49" width="8" height="3.5" rx="0.8" fill="#4f4a42"/>
      </svg>`

    case 'tokyo-mini':
      // Tokyo Mini-35: ultra-compact Japanese folding travel projector with telescoping lens
      return `<svg viewBox="0 0 96 60" fill="none" xmlns="http://www.w3.org/2000/svg" class="proj-thumb">
        <!-- Manual push-pull slide carrier sticking through center -->
        <rect x="33" y="21" width="38" height="5" rx="1" fill="#2b2824" stroke="#968e80" stroke-width="1.1"/>
        <!-- Tiny compact boxy Japanese body -->
        <rect x="28" y="26" width="46" height="22" rx="2" fill="#1f1d1a" stroke="#b5ada0" stroke-width="1.3"/>
        <!-- Telescoping chrome-ringed lens -->
        <rect x="17" y="30" width="11" height="12" rx="1" fill="#2b2824" stroke="#a69e8f" stroke-width="1.2"/>
        <rect x="7" y="31.5" width="10" height="9" rx="1" fill="#141311" stroke="#e6dece" stroke-width="1.3"/>
        <line x1="9.5" y1="33" x2="9.5" y2="39" stroke="#f0a83e" stroke-width="1.5" opacity="0.85"/>
        <!-- Compact top carry handle + fine vents -->
        <path d="M40 26 V22 H62 V26" stroke="#7d7569" stroke-width="1.2"/>
        <path d="M44 33 H66 M44 36.5 H66 M44 40 H66" stroke="#4d4840" stroke-width="1.3"/>
        <rect x="32" y="48" width="6" height="3.5" rx="0.8" fill="#4f4a42"/>
        <rect x="64" y="48" width="6" height="3.5" rx="0.8" fill="#4f4a42"/>
      </svg>`

    case 'portland-s700':
      // Portland S-700: iconic 100-slide vertical Rototray wheel mounted beside low American chassis
      return `<svg viewBox="0 0 96 60" fill="none" xmlns="http://www.w3.org/2000/svg" class="proj-thumb">
        <circle cx="62" cy="25" r="20" fill="#23211d" stroke="#b5ada0" stroke-width="1.3"/>
        <circle cx="62" cy="25" r="14" fill="#151412" stroke="#5c564d" stroke-width="1" stroke-dasharray="2 2"/>
        <circle cx="62" cy="25" r="4.5" fill="#2e2b26" stroke="#8e8679" stroke-width="1.1"/>
        <rect x="16" y="29" width="48" height="20" rx="2" fill="#1e1c19" stroke="#a69e8f" stroke-width="1.3"/>
        <rect x="6" y="33" width="10" height="11" rx="1" fill="#141311" stroke="#d5cec0" stroke-width="1.3"/>
        <line x1="8.5" y1="34.8" x2="8.5" y2="42.2" stroke="#f0a83e" stroke-width="1.5" opacity="0.85"/>
        <rect x="24" y="35" width="22" height="7" rx="1" fill="#131210" stroke="#575249" stroke-width="1"/>
        <rect x="22" y="49" width="8" height="3.5" rx="0.8" fill="#4f4a42"/>
        <rect x="54" y="49" width="8" height="3.5" rx="0.8" fill="#4f4a42"/>
      </svg>`

    case 'osaka-omni':
      // Osaka Omni-250: rugged Japanese pro AV auditorium carousel with heavy metal housing
      return `<svg viewBox="0 0 96 60" fill="none" xmlns="http://www.w3.org/2000/svg" class="proj-thumb">
        <path d="M24 16 C24 10 76 10 76 16 L76 22 C76 26 24 26 24 22 Z" fill="#2a2723" stroke="#9e9688" stroke-width="1.3"/>
        <ellipse cx="50" cy="16" rx="26" ry="5.5" fill="#1b1a17" stroke="#c0b8a8" stroke-width="1.2"/>
        <circle cx="50" cy="16" r="4" fill="#5c564d"/>
        <rect x="18" y="24" width="64" height="25" rx="1.5" fill="#1d1b18" stroke="#b5ada0" stroke-width="1.4"/>
        <rect x="18" y="24" width="64" height="5" fill="#2c2925"/>
        <rect x="10" y="28" width="8" height="16" rx="1" fill="#2b2824" stroke="#a69e8f" stroke-width="1.2"/>
        <rect x="4" y="30" width="6" height="12" rx="1" fill="#12110f" stroke="#e6dece" stroke-width="1.4"/>
        <line x1="6.6" y1="32" x2="6.6" y2="40" stroke="#f0a83e" stroke-width="1.8" opacity="0.9"/>
        <path d="M30 34 H52 M30 38 H52 M30 42 H52" stroke="#524d45" stroke-width="1.4"/>
        <rect x="60" y="33" width="14" height="10" rx="1" fill="#131210" stroke="#756e62" stroke-width="1"/>
        <rect x="23" y="49" width="9" height="3.5" rx="0.8" fill="#4f4a42"/>
        <rect x="68" y="49" width="9" height="3.5" rx="0.8" fill="#4f4a42"/>
      </svg>`

    case 'giga':
      // Leverkusen A-150: boxy 1970s German living-room workhorse with CS linear tray & side louvers
      return `<svg viewBox="0 0 96 60" fill="none" xmlns="http://www.w3.org/2000/svg" class="proj-thumb">
        <rect x="18" y="17" width="68" height="9" rx="1" fill="#282521" stroke="#968e80" stroke-width="1.2"/>
        <path d="M25 17 V26 M32 17 V26 M39 17 V26 M46 17 V26 M53 17 V26 M60 17 V26 M67 17 V26 M74 17 V26" stroke="#5c564d" stroke-width="1"/>
        <rect x="20" y="26" width="60" height="23" rx="2" fill="#23211d" stroke="#a69e8f" stroke-width="1.3"/>
        <rect x="12" y="29.5" width="8" height="14" rx="1" fill="#2c2925" stroke="#968e80" stroke-width="1.2"/>
        <rect x="5" y="31" width="7" height="11" rx="1" fill="#141311" stroke="#d5cec0" stroke-width="1.3"/>
        <line x1="7.2" y1="32.8" x2="7.2" y2="40.2" stroke="#f0a83e" stroke-width="1.6" opacity="0.85"/>
        <rect x="28" y="32" width="16" height="10" rx="1" fill="#151412" stroke="#6b655a" stroke-width="1"/>
        <path d="M51 32 H73 M51 35.5 H73 M51 39 H73 M51 42.5 H73" stroke="#575249" stroke-width="1.4"/>
        <rect x="25" y="49" width="8" height="3.5" rx="0.8" fill="#4f4a42"/>
        <rect x="67" y="49" width="8" height="3.5" rx="0.8" fill="#4f4a42"/>
      </svg>`

    default:
      if (mechanism === 'carousel') {
        return getProjectorIllustration('ektalite', 'carousel')
      }
      // Valenta 74: classic balanced 1974 home projector with angled front bezel & straight tray
      return `<svg viewBox="0 0 96 60" fill="none" xmlns="http://www.w3.org/2000/svg" class="proj-thumb">
        <rect x="22" y="18" width="62" height="8" rx="1" fill="#262420" stroke="#8e8679" stroke-width="1.2"/>
        <path d="M29 18 V26 M36 18 V26 M43 18 V26 M50 18 V26 M57 18 V26 M64 18 V26 M71 18 V26" stroke="#575249" stroke-width="0.9"/>
        <path d="M22 26 H78 V49 H19 L22 26 Z" fill="#201e1b" stroke="#a69e8f" stroke-width="1.3"/>
        <rect x="6" y="31" width="14" height="11" rx="1" fill="#141311" stroke="#d5cec0" stroke-width="1.3"/>
        <line x1="8.5" y1="33" x2="8.5" y2="40" stroke="#f0a83e" stroke-width="1.5" opacity="0.85"/>
        <rect x="30" y="33" width="20" height="8" rx="1" fill="#131210" stroke="#575249" stroke-width="1"/>
        <circle cx="65" cy="37" r="4.2" fill="#161513" stroke="#7d7569" stroke-width="1.1"/>
        <rect x="24" y="49" width="8" height="3.5" rx="0.8" fill="#4f4a42"/>
        <rect x="66" y="49" width="8" height="3.5" rx="0.8" fill="#4f4a42"/>
      </svg>`
  }
}
