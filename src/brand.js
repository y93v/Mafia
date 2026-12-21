/**
 * Original SVG Brand Identity — القرية الملعونة | MAFIA
 * Combines Venetian Mafia mask, watchful crimson eye, gothic watchtower spire,
 * crescent moon, and vertical dagger-compass seal.
 * Provides scalable light & dark variants for Splash, Home, Header, Lobby, Victory, and Favicon.
 */
let uidSeq = 0;

export function createBrandEmblemSVG({ variant = 'dark', size = 84, animated = true } = {}) {
    const id = ++uidSeq;
    const isLight = variant === 'light';
    const metal1 = isLight ? '#9A722E' : '#EAD097';
    const metal2 = isLight ? '#76531C' : '#C9A461';
    const metal3 = isLight ? '#4A320D' : '#87662E';
    const crimson1 = isLight ? '#B81D27' : '#DF313E';
    const crimson2 = isLight ? '#6F0C13' : '#7B1018';
    const maskFill = isLight ? '#1F1B25' : '#14111A';
    const socketFill = isLight ? '#F5EFE3' : '#070609';
    const pupilFill = isLight ? '#1C1821' : '#F7EFE2';
    const bladeFill = isLight ? '#4E4954' : '#D9D2C5';

    return `<svg class="brand-emblem-svg ${animated ? 'is-animated' : ''} is-${variant}" width="${size}" height="${size}" viewBox="0 0 280 280" fill="none" role="img" aria-label="القرية الملعونة MAFIA">
        <defs>
            <radialGradient id="cg_${id}" cx="50%" cy="46%" r="48%">
                <stop offset="0%" stop-color="${crimson1}" stop-opacity="${isLight ? '0.18' : '0.35'}"/>
                <stop offset="60%" stop-color="${metal2}" stop-opacity="0.09"/>
                <stop offset="100%" stop-color="#08070B" stop-opacity="0"/>
            </radialGradient>
            <linearGradient id="mg_${id}" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="${metal1}"/>
                <stop offset="50%" stop-color="${metal2}"/>
                <stop offset="100%" stop-color="${metal3}"/>
            </linearGradient>
            <linearGradient id="rg_${id}" x1="50%" y1="0%" x2="50%" y2="100%">
                <stop offset="0%" stop-color="${crimson1}"/>
                <stop offset="100%" stop-color="${crimson2}"/>
            </linearGradient>
        </defs>
        <circle cx="140" cy="134" r="118" fill="url(#cg_${id})"/>
        <circle cx="140" cy="134" r="102" stroke="url(#mg_${id})" stroke-width="2.1" stroke-opacity="0.9"/>
        <circle cx="140" cy="134" r="93" stroke="${metal2}" stroke-width="0.95" stroke-dasharray="3 5" stroke-opacity="0.55"/>
        <path d="M140 16 L146 34 L140 40 L134 34 Z" fill="url(#mg_${id})"/>
        <path d="M140 252 L146 234 L140 228 L134 234 Z" fill="url(#mg_${id})"/>
        <path d="M22 134 L40 128 L46 134 L40 140 Z" fill="url(#mg_${id})"/>
        <path d="M258 134 L240 128 L234 134 L240 140 Z" fill="url(#mg_${id})"/>
        <path d="M167 60 A46 46 0 1 0 198 112 A36 36 0 1 1 167 60 Z" fill="url(#mg_${id})" fill-opacity="0.88"/>
        <path d="M140 42 L152 80 L158 80 L156 122 L124 122 L122 80 L128 80 Z" fill="${maskFill}" stroke="url(#mg_${id})" stroke-width="1.5"/>
        <path d="M137 88 H143 V100 H137 Z" fill="${crimson1}"/>
        <path d="M140 112 L145 196 L140 218 L135 196 Z" fill="${bladeFill}" stroke="${maskFill}" stroke-width="0.8"/>
        <path d="M120 176 Q140 168 160 176 L154 182 Q140 176 126 182 Z" fill="url(#mg_${id})"/>
        <path d="M78 118 C96 104 124 106 140 117 C156 106 184 104 202 118 C198 148 176 168 140 174 C104 168 82 148 78 118 Z" fill="${maskFill}" stroke="url(#mg_${id})" stroke-width="2.2"/>
        <path d="M88 124 C102 115 123 116 138 125 C157 116 178 115 192 124" stroke="${metal2}" stroke-width="0.9" stroke-opacity="0.5"/>
        <path d="M95 133 Q112 121 128 134 Q112 145 95 133 Z" fill="${socketFill}" stroke="${metal2}" stroke-width="1.2"/>
        <path d="M152 134 Q168 121 185 133 Q168 145 152 134 Z" fill="${socketFill}" stroke="${metal2}" stroke-width="1.2"/>
        <circle class="emblem-eye" cx="112" cy="133" r="4.6" fill="url(#rg_${id})"/>
        <circle cx="112" cy="133" r="1.8" fill="${pupilFill}"/>
        <circle class="emblem-eye" cx="168" cy="133" r="4.6" fill="url(#rg_${id})"/>
        <circle cx="168" cy="133" r="1.8" fill="${pupilFill}"/>
        <path d="M131 118 Q140 110 149 118 Q140 126 131 118 Z" fill="url(#rg_${id})" stroke="${metal1}" stroke-width="1"/>
        <circle cx="140" cy="118" r="2" fill="${socketFill}"/>
    </svg>`;
}

export function createBrandLockupHTML({ variant = 'dark', size = 84, compact = false, subtitle = 'MAFIA' } = {}) {
    return `<div class="brand-lockup is-${variant} ${compact ? 'is-compact' : ''}">
        <div class="brand-lockup-icon">${createBrandEmblemSVG({ variant, size, animated: !compact })}</div>
        <div class="brand-lockup-text">
            <span class="brand-lockup-ar">القرية الملعونة</span>
            <span class="brand-lockup-en">${subtitle}</span>
        </div>
    </div>`;
}
