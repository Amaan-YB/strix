import sharp from 'sharp';
import fs from 'fs';
import path from 'path';

// Create a highly detailed vintage SVG illustration of Mikhail Tal with his iconic cigar and intense eyes in 1960s chiaroscuro style
const svgTal = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <!-- Background Vignette & Chiaroscuro -->
    <radialGradient id="bgVignette" cx="50%" cy="45%" r="65%">
      <stop offset="0%" stop-color="#3d2a1d" />
      <stop offset="45%" stop-color="#1f140e" />
      <stop offset="85%" stop-color="#0c0704" />
      <stop offset="100%" stop-color="#050302" />
    </radialGradient>

    <!-- Warm Sepia Light source from upper right (Tal's left) -->
    <radialGradient id="faceLight" cx="62%" cy="38%" r="48%">
      <stop offset="0%" stop-color="#f5d6ba" />
      <stop offset="40%" stop-color="#dfb28e" />
      <stop offset="75%" stop-color="#996845" />
      <stop offset="100%" stop-color="#4a2818" />
    </radialGradient>

    <!-- Shadow on Tal's right side -->
    <linearGradient id="deepShadow" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#140b06" stop-opacity="0.95" />
      <stop offset="45%" stop-color="#2a160d" stop-opacity="0.6" />
      <stop offset="100%" stop-color="#2a160d" stop-opacity="0" />
    </linearGradient>

    <!-- Cigar Ember Glow -->
    <radialGradient id="emberGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#ffffff" />
      <stop offset="25%" stop-color="#ff9a3c" />
      <stop offset="60%" stop-color="#ff3b00" />
      <stop offset="100%" stop-color="#801000" stop-opacity="0" />
    </radialGradient>

    <!-- Cigar Body Gradient -->
    <linearGradient id="cigarBody" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#5a3825" />
      <stop offset="40%" stop-color="#7c4f34" />
      <stop offset="80%" stop-color="#452717" />
      <stop offset="100%" stop-color="#2c160b" />
    </linearGradient>

    <!-- Smoke Curl Gradient -->
    <linearGradient id="smokeGrad" x1="0%" y1="100%" x2="50%" y2="0%">
      <stop offset="0%" stop-color="#e8ded1" stop-opacity="0.85" />
      <stop offset="35%" stop-color="#c9b8a3" stop-opacity="0.65" />
      <stop offset="70%" stop-color="#968574" stop-opacity="0.35" />
      <stop offset="100%" stop-color="#554b42" stop-opacity="0" />
    </linearGradient>

    <!-- Vintage Film Grain Filter -->
    <filter id="vintageGrain" x="0%" y="0%" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.65" numOctaves="3" result="noise" />
      <feColorMatrix type="matrix" values="0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0 0 0 0.12 0" />
      <feBlend mode="multiply" in="SourceGraphic" result="blend" />
    </filter>

    <!-- Subtle blur for smoke -->
    <filter id="smokeBlur" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="3.5" />
    </filter>
  </defs>

  <!-- 1. Background Canvas -->
  <rect width="512" height="512" fill="url(#bgVignette)" />

  <!-- Background: Soft Chessboard Silhouette & Wood Grain -->
  <g opacity="0.18">
    <path d="M 0 340 L 512 340 L 512 512 L 0 512 Z" fill="#180e07" />
    <!-- Perspective Chess Grid Lines -->
    <line x1="30" y1="512" x2="160" y2="340" stroke="#d4a373" stroke-width="2" />
    <line x1="120" y1="512" x2="210" y2="340" stroke="#d4a373" stroke-width="2" />
    <line x1="220" y1="512" x2="260" y2="340" stroke="#d4a373" stroke-width="2" />
    <line x1="320" y1="512" x2="310" y2="340" stroke="#d4a373" stroke-width="2" />
    <line x1="420" y1="512" x2="360" y2="340" stroke="#d4a373" stroke-width="2" />
    <!-- Horizontal Perspective Lines -->
    <line x1="0" y1="460" x2="512" y2="460" stroke="#d4a373" stroke-width="1.5" />
    <line x1="0" y1="410" x2="512" y2="410" stroke="#d4a373" stroke-width="1.5" />
    <line x1="0" y1="370" x2="512" y2="370" stroke="#d4a373" stroke-width="1.5" />

    <!-- Silhouetted Chess Pieces in background -->
    <!-- King / Queen / Knight shadow outlines -->
    <path d="M 60 410 C 60 380 75 365 75 350 C 70 345 70 335 75 330 C 72 325 78 315 85 315 C 92 315 98 325 95 330 C 100 335 100 345 95 350 C 95 365 110 380 110 410 Z" fill="#2d190e" />
    <path d="M 430 430 C 430 400 420 375 410 360 C 410 345 425 330 435 340 C 445 350 455 360 450 375 C 460 390 455 415 455 430 Z" fill="#2d190e" />
  </g>

  <!-- 2. Mikhail Tal Figure -->
  <g>
    <!-- Dark 1960s Wool Suit Shoulders -->
    <path d="M 50 512 C 55 440 100 390 170 375 L 210 365 L 256 385 L 302 365 L 342 375 C 412 390 457 440 462 512 Z" fill="#131012" />
    <path d="M 120 460 C 140 415 180 395 230 385 L 256 460 L 120 512 Z" fill="#1c1619" opacity="0.6" />
    <!-- Suit Lapels -->
    <path d="M 190 370 L 235 450 L 256 450 L 215 368 Z" fill="#231a20" />
    <path d="M 322 370 L 277 450 L 256 450 L 297 368 Z" fill="#2b2027" />

    <!-- Vintage Cream Shirt Collar -->
    <polygon points="215,365 256,410 240,362" fill="#d9cdb8" />
    <polygon points="297,365 256,410 272,362" fill="#ece3cf" />
    <!-- Dark Burgundy Tie -->
    <polygon points="252,382 260,382 265,490 256,512 247,490" fill="#4a151b" />
    <polygon points="252,382 260,382 263,420 249,420" fill="#661c24" />

    <!-- Neck & Adam's Apple -->
    <path d="M 218 310 C 218 350 228 375 256 375 C 284 375 294 350 294 310 Z" fill="#a4724c" />
    <!-- Shadow beneath chin -->
    <path d="M 218 310 C 235 335 277 335 294 310 C 285 330 225 330 218 310 Z" fill="#3b1d0e" />

    <!-- Head & Face Structure -->
    <!-- Jawline & Temples -->
    <path d="M 175 190 C 170 240 185 295 224 322 C 242 334 270 334 288 322 C 327 295 342 240 337 190 C 335 140 315 115 256 112 C 197 115 177 140 175 190 Z" fill="url(#faceLight)" />

    <!-- Deep Dramatic Chiaroscuro Side Shadow on Tal's Right (Viewer's Left) -->
    <path d="M 175 190 C 170 240 185 295 224 322 C 240 332 256 333 256 310 C 235 295 220 260 218 215 C 215 175 200 150 185 135 C 178 152 176 170 175 190 Z" fill="#2c1409" opacity="0.75" />

    <!-- Iconic Wild / Tousled Dark Hair of Mikhail Tal -->
    <path d="M 160 185 C 150 140 170 85 215 65 C 245 50 280 52 315 68 C 345 82 365 115 362 160 C 360 178 352 195 345 205 C 342 185 340 160 332 145 C 322 130 300 120 280 122 C 250 125 235 110 205 125 C 185 135 175 155 172 180 C 168 180 163 182 160 185 Z" fill="#140a05" />
    <!-- Individual expressive hair tufts / swept strands -->
    <path d="M 195 90 C 220 60 265 55 285 70 C 300 80 325 85 340 110 C 325 105 305 98 285 96 C 255 92 230 100 205 115 Z" fill="#23130b" />
    <path d="M 220 68 C 245 42 285 45 308 60 C 325 50 350 75 355 100 C 345 88 330 75 310 75 C 275 75 250 90 220 68 Z" fill="#2c180e" />
    <path d="M 160 185 C 165 215 170 235 174 250 C 170 235 166 210 163 190 Z" fill="#140a05" />
    <path d="M 345 195 C 350 215 350 235 342 255 C 346 235 348 215 345 195 Z" fill="#140a05" />

    <!-- Ear (Right side / Viewer's Left in shadow) -->
    <path d="M 172 205 C 166 215 166 235 173 250 C 176 240 178 220 176 208 Z" fill="#693b22" />
    <!-- Ear (Left side / Viewer's Right in warm light) -->
    <path d="M 336 205 C 344 215 344 238 336 250 C 334 235 334 220 335 208 Z" fill="#ba8663" />

    <!-- Forehead & Brow Furrow (Deep analytical intensity) -->
    <path d="M 215 165 C 235 158 275 158 295 165" stroke="#7e4c29" stroke-width="2" stroke-linecap="round" fill="none" />
    <path d="M 230 155 C 245 150 265 150 280 155" stroke="#7e4c29" stroke-width="1.5" stroke-linecap="round" fill="none" opacity="0.6" />
    <!-- Distinctive vertical furrow between eyebrows -->
    <path d="M 252 178 L 253 192" stroke="#68391b" stroke-width="2" stroke-linecap="round" />
    <path d="M 258 178 L 257 192" stroke="#68391b" stroke-width="2" stroke-linecap="round" />

    <!-- Thick Dark Eyebrows -->
    <!-- Right Eyebrow (Viewer's Left) -->
    <path d="M 198 185 C 212 176 230 176 248 184 C 235 180 215 180 200 187 Z" fill="#180c06" />
    <!-- Left Eyebrow (Viewer's Right, arched with Tal's calculating intensity) -->
    <path d="M 264 184 C 282 175 302 175 316 185 C 302 179 282 179 268 186 Z" fill="#180c06" />

    <!-- THE EYES OF TAL — Hypnotic, Burning, Deep Dark Pupils with Pinpoint Reflection -->
    <!-- Right Eye (Viewer's Left, deeper in shadow) -->
    <path d="M 205 204 C 215 197 232 198 242 206 C 232 212 215 211 205 204 Z" fill="#2d1c14" />
    <ellipse cx="224" cy="204" rx="7" ry="7" fill="#120904" />
    <circle cx="225" cy="202" r="1.8" fill="#fff" opacity="0.9" />

    <!-- Left Eye (Viewer's Right, piercing forward gaze) -->
    <path d="M 270 206 C 280 198 297 197 307 204 C 297 212 280 212 270 206 Z" fill="#42291d" />
    <ellipse cx="288" cy="204" rx="7.5" ry="7.5" fill="#0f0703" />
    <circle cx="286.5" cy="202" r="2.2" fill="#fff" opacity="0.95" />
    <!-- Catchlight reflection for burning gaze -->
    <circle cx="290" cy="206" r="1" fill="#ffb070" opacity="0.8" />

    <!-- Distinctive Aquiline / Prominent Nose -->
    <path d="M 254 185 L 252 245 L 243 252 C 248 258 262 258 267 252 L 258 245 Z" fill="#8f5d3b" />
    <path d="M 255 188 L 257 245 L 266 251 C 263 245 260 220 258 190 Z" fill="#dfb08c" opacity="0.8" />
    <!-- Left Nostril highlight & Right Nostril shadow -->
    <ellipse cx="244" cy="250" rx="3.5" ry="2" fill="#32170b" />
    <ellipse cx="266" cy="250" rx="3.5" ry="2" fill="#4a2211" />

    <!-- Tal's Trademark Enigmatic, Knowing Half-Smirk -->
    <path d="M 226 280 C 242 278 268 276 286 274" stroke="#4a1e0f" stroke-width="3" stroke-linecap="round" fill="none" />
    <!-- Slight upturn at the left corner (Viewer's right) -->
    <path d="M 284 275 C 290 273 294 270 296 266" stroke="#4a1e0f" stroke-width="2.5" stroke-linecap="round" fill="none" />
    <!-- Lower Lip with warm light -->
    <path d="M 235 284 C 248 292 268 292 280 286" stroke="#874a2f" stroke-width="3" stroke-linecap="round" fill="none" />
    <path d="M 245 285 C 255 290 268 290 274 286" stroke="#c88261" stroke-width="1.8" stroke-linecap="round" fill="none" />

    <!-- Cheekbones & Chiseled Features -->
    <!-- Left Cheekbone Highlight -->
    <path d="M 280 222 C 305 224 322 238 325 255 C 315 250 295 242 280 238 Z" fill="#f0caaa" opacity="0.4" />
    <!-- Chin & Cleft -->
    <path d="M 244 314 C 256 317 268 317 274 314" stroke="#68381e" stroke-width="2" stroke-linecap="round" fill="none" />

    <!-- 3. THE ICONIC CIGAR & HAND (Held casually near lips) -->
    <!-- Tal's hand holding cigar (vintage Soviet chess tournament style) -->
    <!-- Fingers -->
    <!-- Index Finger -->
    <path d="M 292 315 C 305 295 320 280 340 270 C 346 267 352 272 348 278 C 335 292 320 310 305 328 Z" fill="#b9825e" />
    <!-- Middle Finger -->
    <path d="M 285 330 C 305 315 328 300 348 292 C 354 290 358 296 352 302 C 335 315 315 332 295 345 Z" fill="#a46f4d" />
    <!-- Knuckles & back of hand -->
    <path d="M 298 330 C 325 325 355 330 380 355 C 390 365 385 385 370 395 C 345 380 320 365 298 350 Z" fill="#915e3c" />

    <!-- The Cigar itself (angled toward his lips) -->
    <!-- Cigar Body: Slanted cylinder extending from lips outward -->
    <g transform="rotate(-18, 275, 275)">
      <!-- Main body -->
      <rect x="270" y="270" width="85" height="13" rx="3" fill="url(#cigarBody)" />
      <!-- Gold/Red Band (Cuban cigar band style) -->
      <rect x="295" y="269" width="14" height="15" rx="1" fill="#d4af37" />
      <rect x="298" y="271" width="8" height="11" fill="#a11b1b" />
      <!-- Ash at the tip -->
      <path d="M 353 270 Q 360 276 353 283 Z" fill="#88817a" />
      <!-- Glowing Ember -->
      <circle cx="355" cy="276" r="5" fill="url(#emberGlow)" />
      <!-- Tiny Sparks / Ember Flecks -->
      <circle cx="363" cy="273" r="1.2" fill="#ffb443" opacity="0.9" />
      <circle cx="360" cy="281" r="0.9" fill="#ff7a18" opacity="0.8" />
      <circle cx="368" cy="269" r="0.7" fill="#ffd080" opacity="0.7" />
    </g>

    <!-- 4. ATMOSPHERIC RISING CIGAR SMOKE -->
    <!-- Delicate, mystical curls of smoke weaving upward past the chessboard into the night -->
    <g filter="url(#smokeBlur)">
      <!-- Primary billowing smoke curl -->
      <path d="M 350 250 C 365 230 355 200 375 175 C 395 150 410 130 400 95 C 390 60 415 35 435 15" stroke="url(#smokeGrad)" stroke-width="8" stroke-linecap="round" fill="none" opacity="0.75" />
      <!-- Secondary wispy tendril crossing across forehead / hat level -->
      <path d="M 345 255 C 340 220 325 195 310 170 C 290 140 295 105 320 80 C 340 60 330 30 350 10" stroke="url(#smokeGrad)" stroke-width="5" stroke-linecap="round" fill="none" opacity="0.5" />
      <!-- Soft ambient haze around the tip -->
      <ellipse cx="355" cy="255" rx="18" ry="14" fill="#d9cfbe" opacity="0.25" />
    </g>
  </g>

  <!-- 5. Vintage Chess Emblem / Stamp in Bottom Corner -->
  <g opacity="0.35" transform="translate(30, 30)">
    <circle cx="24" cy="24" r="22" stroke="#d4a373" stroke-width="1.5" fill="none" stroke-dasharray="3, 2" />
    <!-- Knight Piece Icon -->
    <path d="M 18 34 L 30 34 L 29 28 C 29 24 33 22 33 18 C 33 14 28 12 24 14 C 22 13 18 15 17 19 C 16 23 18 24 20 24 C 18 26 17 28 18 34 Z" fill="#d4a373" />
  </g>

  <!-- Title Ribbon in vintage typography aesthetic -->
  <text x="256" y="498" font-family="'Cinzel', 'Playfair Display', 'Georgia', serif" font-size="11" font-weight="bold" letter-spacing="4" fill="#a4886f" text-anchor="middle" opacity="0.75">
    MIKHAIL TAL · THE MAGICIAN FROM RIGA
  </text>
</svg>
`;

async function generateTalPortrait() {
  const destPath = path.join(process.cwd(), 'src', 'assets', 'images', 'coach_mikhail_tal.jpg');
  console.log('Rendering vintage Mikhail Tal portrait to:', destPath);

  const buffer = Buffer.from(svgTal);
  await sharp(buffer)
    .resize(512, 512)
    .jpeg({ quality: 94 })
    .toFile(destPath);

  console.log('Successfully created Mikhail Tal portrait at:', destPath);
}

generateTalPortrait().catch(err => {
  console.error('Error generating portrait:', err);
  process.exit(1);
});

