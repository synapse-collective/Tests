// Drawn art for Otter Haul: symbols, mascot, logo and the lagoon. All of it is original.
const GRADIENTS = `<linearGradient id="gold" x1="0" y1="0" x2="0" y2="1">
<stop offset="0.00" stop-color="#fff6b0"/>
<stop offset="0.50" stop-color="#ffc52e"/>
<stop offset="1.00" stop-color="#c76a00"/>
</linearGradient>
<linearGradient id="red" x1="0" y1="0" x2="0" y2="1">
<stop offset="0.00" stop-color="#ff8a6b"/>
<stop offset="0.50" stop-color="#e3263a"/>
<stop offset="1.00" stop-color="#8c0d2b"/>
</linearGradient>
<linearGradient id="wood" x1="0" y1="0" x2="0" y2="1">
<stop offset="0.00" stop-color="#d9954f"/>
<stop offset="0.50" stop-color="#98551f"/>
<stop offset="1.00" stop-color="#5a2c0c"/>
</linearGradient>
<linearGradient id="green" x1="0" y1="0" x2="0" y2="1">
<stop offset="0.00" stop-color="#b7f36b"/>
<stop offset="0.50" stop-color="#38a949"/>
<stop offset="1.00" stop-color="#0e5c38"/>
</linearGradient>
<linearGradient id="cream" x1="0" y1="0" x2="0" y2="1">
<stop offset="0.00" stop-color="#ffffff"/>
<stop offset="0.50" stop-color="#ffe9b8"/>
<stop offset="1.00" stop-color="#d9a85a"/>
</linearGradient>
<linearGradient id="yellow" x1="0" y1="0" x2="0" y2="1">
<stop offset="0.00" stop-color="#fff36b"/>
<stop offset="0.50" stop-color="#ffb60f"/>
<stop offset="1.00" stop-color="#c55f00"/>
</linearGradient>
<radialGradient id="fur" cx=".35" cy=".28" r=".85">
<stop offset="0.00" stop-color="#d89a62"/>
<stop offset="0.50" stop-color="#9a5a2e"/>
<stop offset="1.00" stop-color="#55280f"/>
</radialGradient>
<radialGradient id="muzzle" cx=".35" cy=".28" r=".85">
<stop offset="0.00" stop-color="#fff7e4"/>
<stop offset="0.50" stop-color="#f6d7a6"/>
<stop offset="1.00" stop-color="#d6a46c"/>
</radialGradient>
<radialGradient id="teal" cx=".35" cy=".28" r=".85">
<stop offset="0.00" stop-color="#d7fff0"/>
<stop offset="0.50" stop-color="#22d3c0"/>
<stop offset="1.00" stop-color="#05657a"/>
</radialGradient>
<radialGradient id="pink" cx=".35" cy=".28" r=".85">
<stop offset="0.00" stop-color="#ffe1f0"/>
<stop offset="0.50" stop-color="#ff6fae"/>
<stop offset="1.00" stop-color="#a8165e"/>
</radialGradient>
<radialGradient id="violet" cx=".35" cy=".28" r=".85">
<stop offset="0.00" stop-color="#efe0ff"/>
<stop offset="0.50" stop-color="#a773ff"/>
<stop offset="1.00" stop-color="#45209a"/>
</radialGradient>
<radialGradient id="blue" cx=".35" cy=".28" r=".85">
<stop offset="0.00" stop-color="#dcf3ff"/>
<stop offset="0.50" stop-color="#3fa9ff"/>
<stop offset="1.00" stop-color="#0b3f94"/>
</radialGradient>
<radialGradient id="amber" cx=".35" cy=".28" r=".85">
<stop offset="0.00" stop-color="#fff0c0"/>
<stop offset="0.50" stop-color="#ff9d2e"/>
<stop offset="1.00" stop-color="#b23b00"/>
</radialGradient>
<radialGradient id="glow" cx=".35" cy=".28" r=".85">
<stop offset="0.00" stop-color="#ffffff"/>
<stop offset="0.50" stop-color="#ffd94d"/>
<stop offset="1.00" stop-color="#ff7a0000"/>
</radialGradient>`;

// Each symbol sits on its own soft shadow, which is far cheaper on phones than a CSS filter.
const SHADOW = '<ellipse cx="32" cy="61" rx="23" ry="4" fill="#06121e" opacity=".2"/>';

const SYMBOL_ART = {
 reed:`<g stroke="#2a0f1c" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"><path d="M30 62C28 46 14 40 6 38c14-2 24 6 28 18M34 62c2-20 14-30 26-32-8 8-18 18-20 32Z" fill="url(#green)"/><path d="M32 62V34M22 62 19 40M42 62l4-24" stroke="#1f7a3c" stroke-width="4" fill="none"/><g transform="rotate(0 32 24)"><path d="M32 10v-7" fill="none"/><rect x="26" y="10" width="12" height="28" rx="6" fill="url(#wood)"/><ellipse cx="30" cy="18" rx="1.6" ry="6" transform="rotate(0 30 18)" fill="#fff" opacity=".65" stroke="none"/></g><g transform="rotate(-12 18 32)"><path d="M18 18v-7" fill="none"/><rect x="12" y="18" width="12" height="28" rx="6" fill="url(#wood)"/><ellipse cx="16" cy="26" rx="1.6" ry="6" transform="rotate(0 16 26)" fill="#fff" opacity=".65" stroke="none"/></g><g transform="rotate(12 47 30)"><path d="M47 16v-7" fill="none"/><rect x="41" y="16" width="12" height="28" rx="6" fill="url(#wood)"/><ellipse cx="45" cy="24" rx="1.6" ry="6" transform="rotate(0 45 24)" fill="#fff" opacity=".65" stroke="none"/></g></g>`,
 shell:`<g stroke="#2a0f1c" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"><path d="M24 50h16l4 10H20Z" fill="url(#pink)"/><path d="M32 57 5 32C2 22 10 17 15 19 16 9 26 6 32 11 38 6 48 9 49 19 54 17 62 22 59 32Z" fill="url(#pink)"/><path d="M32 55 15 22M32 55 24 14M32 55V13M32 55 40 14M32 55 49 22" fill="none" stroke="#a8165e" stroke-width="2"/><circle cx="32" cy="46" r="9" fill="url(#cream)"/><ellipse cx="29" cy="43" rx="3" ry="2" transform="rotate(-30 29 43)" fill="#fff" opacity=".65" stroke="none"/><ellipse cx="17" cy="24" rx="6" ry="3" transform="rotate(-50 17 24)" fill="#fff" opacity=".65" stroke="none"/></g>`,
 lily:`<g stroke="#2a0f1c" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"><path d="M32 40 58 36c6 8 2 22-26 22S0 46 8 37c5-6 16-7 24 3Z" fill="url(#green)"/><path d="M32 44C14 44 5 30 6 20c10 2 17 8 20 14-6-12-2-24 6-30 8 6 12 18 6 30 3-6 10-12 20-14 1 10-8 24-26 24Z" fill="url(#violet)"/><path d="M32 46c-9-2-15-10-15-18 7 2 11 6 13 9-1-8 0-13 2-16 2 3 3 8 2 16 2-3 6-7 13-9 0 8-6 16-15 18Z" fill="url(#pink)"/><circle cx="32" cy="42" r="7" fill="url(#gold)"/><ellipse cx="30" cy="39" rx="3" ry="2" transform="rotate(-30 30 39)" fill="#fff" opacity=".65" stroke="none"/></g>`,
 pebble:`<g stroke="#2a0f1c" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"><path d="M4 46c0-10 12-18 22-14s14 14 6 22S4 58 4 46Z" fill="url(#blue)"/><path d="M30 44c4-10 20-12 27-4s0 20-12 20-19-7-15-16Z" fill="url(#teal)"/><path d="M14 22C16 8 36 2 46 12s2 24-12 26-22-4-20-16Z" fill="url(#violet)"/><path d="M24 14l10 8-4 14M34 22l12-6" fill="none" stroke="#fff" stroke-width="1.5" opacity=".6"/><ellipse cx="24" cy="13" rx="6" ry="3.5" transform="rotate(-30 24 13)" fill="#fff" opacity=".65" stroke="none"/><ellipse cx="13" cy="41" rx="5" ry="2.5" transform="rotate(-30 13 41)" fill="#fff" opacity=".65" stroke="none"/><ellipse cx="40" cy="42" rx="5" ry="2.5" transform="rotate(-30 40 42)" fill="#fff" opacity=".65" stroke="none"/></g>`,
 boot:`<g stroke="#2a0f1c" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"><path d="M18 9h24l-1 27c14 1 21 9 21 19H17l2-24Z" fill="url(#yellow)"/><path d="M15 53h48v5c0 3-2 4-4 4H20c-3 0-5-2-5-4Z" fill="url(#wood)"/><rect x="15" y="4" width="30" height="11" rx="4" fill="url(#red)"/><path d="M19 30h22" fill="none" stroke="#c55f00"/><path d="M45 45c7 1 11 4 12 7" fill="none" stroke="#fff6b0" stroke-width="3"/><ellipse cx="24" cy="26" rx="3" ry="11" transform="rotate(0 24 26)" fill="#fff" opacity=".65" stroke="none"/></g>`,
 lure:`<g stroke="#2a0f1c" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"><path d="M32 2v10" stroke="#ffd34d" stroke-width="5"/><path d="M32 53v9" stroke="#ffd34d" stroke-width="5"/><ellipse cx="32" cy="33" rx="21" ry="24" fill="url(#cream)"/><path d="M11 33C11 18 20 9 32 9s21 9 21 24c-10 6-32 6-42 0Z" fill="url(#red)"/><path d="M11 33c10 6 32 6 42 0" fill="none" stroke="url(#gold)" stroke-width="6"/><ellipse cx="22" cy="20" rx="5" ry="9" transform="rotate(35 22 20)" fill="#fff" opacity=".65" stroke="none"/><ellipse cx="21" cy="45" rx="3" ry="5" transform="rotate(-35 21 45)" fill="#fff" opacity=".65" stroke="none"/></g>`,
 net:`<g stroke="#2a0f1c" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"><path d="M44 26 58 4" stroke="#2a0f1c" stroke-width="10"/><path d="M44 26 58 4" stroke="#d9954f" stroke-width="6"/><path d="M6 26h42c-1 24-10 36-21 36S7 50 6 26Z" fill="url(#teal)" fill-opacity=".85"/><path d="M11 30l26 28M23 29l20 22M36 29l10 12M43 30 17 58M31 29 11 51M18 29 8 41" fill="none" stroke="#fff" stroke-width="1.4" opacity=".8"/><ellipse cx="27" cy="26" rx="23" ry="8" fill="#0a3a52" stroke="#2a0f1c" stroke-width="7"/><ellipse cx="27" cy="26" rx="23" ry="8" fill="none" stroke="url(#gold)" stroke-width="4"/><path d="M22 27c6-8 14-6 18 0-4 6-12 8-18 0l-7 5v-10Z" fill="url(#amber)"/></g>`,
 boat:`<g stroke="#2a0f1c" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"><path d="M31 4v40" stroke="#5a2c0c" stroke-width="4"/><path d="M34 8c17 7 23 19 23 31H34Z" fill="url(#cream)"/><path d="M28 12C16 20 8 30 6 39h22Z" fill="url(#amber)"/><path d="M31 4h13l-4 4 4 4H31Z" fill="url(#red)"/><path d="M2 42h60c-3 10-9 17-15 18H17C9 58 4 50 2 42Z" fill="url(#wood)"/><path d="M5 47h54" stroke="#ffc52e" stroke-width="3.5"/><circle cx="21" cy="53" r="3" fill="url(#gold)"/><circle cx="33" cy="53" r="3" fill="url(#gold)"/><circle cx="45" cy="53" r="3" fill="url(#gold)"/></g>`,
 fish:`<g stroke="#2a0f1c" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"><path d="M42 32 61 14c2 12 0 14-4 18 4 4 6 8 4 19Z" fill="url(#amber)"/><path d="M20 16c6-10 18-9 22-2L32 22ZM24 46c4 9 12 10 17 6l-7-9Z" fill="url(#amber)"/><path d="M3 33C6 20 18 13 30 14s17 10 20 18c-4 10-11 18-22 18S6 44 3 33Z" fill="url(#teal)"/><path d="M27 20q9 12 0 25" fill="none" stroke="#05657a"/><path d="M34 27q4 3 0 6m5-2q4 3 0 6m-7 2q4 3 0 6" fill="none" stroke="#fff" stroke-width="1.6" opacity=".7"/><circle cx="16" cy="28" r="7.5" fill="#fff"/><circle cx="14.5" cy="28" r="4" fill="#2a0f1c" stroke="none"/><circle cx="13" cy="26.5" r="1.5" fill="#fff" stroke="none"/><path d="M4 37q6 4 11 1" fill="none"/><ellipse cx="28" cy="19" rx="9" ry="2.5" transform="rotate(4 28 19)" fill="#fff" opacity=".65" stroke="none"/></g>`,
 otter:`<g stroke="#2a0f1c" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"><circle cx="11" cy="25" r="7.5" fill="url(#fur)"/><circle cx="53" cy="25" r="7.5" fill="url(#fur)"/><path d="M8 40C8 22 19 14 32 14s24 8 24 26-11 23-24 23S8 58 8 40Z" fill="url(#fur)"/><path d="M15 46c0-9 8-11 17-7 9-4 17-2 17 7 0 10-8 14-17 14s-17-4-17-14Z" fill="url(#muzzle)"/><path d="M22 49q10 14 20 0Z" fill="#7a1f33"/><path d="M28 54q4-3 8 0-4 4-8 0Z" fill="#ff7a8a" stroke="none"/><path d="M26 41q6-5 12 0-2 6-6 6t-6-6Z" fill="#2a0f1c"/><path d="M18 34q4-7 9 0M37 34q4-7 9 0" fill="none" stroke-width="3.4"/><path d="M15 46 2 43M15 50 3 53M49 46l13-3M49 50l12 3" fill="none" stroke-width="1.4"/><path d="M7 22c3-11 11-12 13-17 6-5 18-5 24 0 2 5 10 6 13 17-12-6-38-6-50 0Z" fill="url(#yellow)"/><ellipse cx="27" cy="7" rx="7" ry="2.5" transform="rotate(-8 27 7)" fill="#fff" opacity=".65" stroke="none"/><ellipse cx="16" cy="36" rx="3" ry="6" transform="rotate(30 16 36)" fill="#fff" opacity=".65" stroke="none"/></g>`,
 lantern:`<circle cx="32" cy="36" r="32" fill="url(#glow)" opacity=".75"/><g stroke="#2a0f1c" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"><path d="M20 15C20 0 44 0 44 15" fill="none" stroke="url(#gold)" stroke-width="4"/><path d="M15 21 22 12h20l7 9Z" fill="url(#red)"/><path d="M19 21h26c9 9 9 23 0 32H19c-9-9-9-23 0-32Z" fill="url(#amber)"/><path d="M32 27c11 13 7 20 0 21-7-1-11-8 0-21Z" fill="url(#glow)" stroke="none"/><path d="M24 22c-6 9-6 21 0 30M40 22c6 9 6 21 0 30" fill="none" stroke="url(#gold)" stroke-width="3"/><path d="M15 53h34l-3 9H18Z" fill="url(#red)"/><ellipse cx="20" cy="31" rx="2.5" ry="7" transform="rotate(20 20 31)" fill="#fff" opacity=".65" stroke="none"/></g>`
};

const NAMES = { reed: 'Reeds', shell: 'Shell', lily: 'Water lily', pebble: 'Pebbles', boot: 'Boot', lure: 'Float',
  net: 'Net', boat: 'Boat', fish: 'Fish', otter: 'Otter', lantern: 'Lantern' };

const MASCOT = `<svg class="otter" viewBox="0 0 220 340" aria-hidden="true"><g stroke="#0b2a3c" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">
<path d="M62 262C20 270 6 306 24 326c16 8 30-18 62-26Z" fill="#8a4f28"/>
<g class="rod"><path d="M176 40 150 270" stroke-width="16"/><path d="M176 40 150 270" stroke="#d9954f" stroke-width="8"/>
<path d="M176 6c20 6 24 38 12 52-12 6-32-2-34-14-2-18 8-40 22-38Z" fill="#ff7a59"/></g>
<ellipse cx="78" cy="315" rx="30" ry="16" fill="#8a4f28"/><ellipse cx="138" cy="315" rx="30" ry="16" fill="#8a4f28"/>
<path d="M58 180C44 230 52 300 78 312h62c28-12 34-82 18-132Z" fill="#ffd21f"/>
<path d="M108 180v130" fill="none"/><circle cx="120" cy="208" r="6" fill="#0b2a3c"/><circle cx="120" cy="240" r="6" fill="#0b2a3c"/><circle cx="120" cy="272" r="6" fill="#0b2a3c"/>
<path d="M62 188c-26 16-34 46-24 62 14 8 24-6 40-32Z" fill="#f2b90f"/><circle cx="44" cy="250" r="15" fill="#9a5a2e"/>
<path d="M152 186c20 8 26 24 18 42-12 10-28 2-36-18Z" fill="#f2b90f"/><circle cx="160" cy="208" r="16" fill="#9a5a2e"/>
<circle cx="46" cy="90" r="18" fill="#9a5a2e"/><circle cx="166" cy="90" r="18" fill="#9a5a2e"/>
<path d="M40 126C40 80 68 56 106 56s66 24 66 70-30 68-66 68-66-22-66-68Z" fill="#b5703c"/>
<path d="M58 144c0-24 26-28 48-16 22-12 48-8 48 16 0 26-24 38-48 38s-48-12-48-38Z" fill="#fbe3b8"/>
<path d="M80 152q26 34 52 0Z" fill="#7a1f33"/><path d="M95 166q11-9 22 0-11 10-22 0Z" fill="#ff7a8a" stroke="none"/>
<path d="M90 130q16-13 32 0-6 16-16 16t-16-16Z" fill="#0b2a3c"/>
<path d="M62 108q12-18 26 0M124 108q12-18 26 0" fill="none" stroke-width="8"/>
<path d="M58 146 20 140M58 158 24 168M154 146l38-6M154 158l34 10" fill="none" stroke-width="3"/>
<path d="M28 92c8-30 30-30 36-54 20-20 64-20 84 0 6 24 28 24 36 54-42-18-114-18-156 0Z" fill="#ffd21f"/>
<ellipse cx="78" cy="42" rx="18" ry="6" transform="rotate(-25 78 42)" fill="#fff" opacity=".7" stroke="none"/></g></svg>`;

const logo = id => `<svg class="logo" viewBox="0 0 600 270" role="img" aria-label="Otter Haul">
<defs>
<linearGradient id="logo-${id}" x1="0" y1="0" x2="0" y2="1">
<stop offset="0.00" stop-color="#ffffff"/>
<stop offset="0.50" stop-color="#fff3c4"/>
<stop offset="1.00" stop-color="#ffc94a"/>
</linearGradient>
</defs>
<g stroke="#0b2a3c" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">
<path d="M170 92c20-30 50-18 66-6 18-40 48-44 66-18 20-32 58-28 68 14 22-16 52-14 62 14Z" fill="#bff6ff"/>
<path d="M250 62c22-46 82-56 112-20l34-20c4 20 0 30-8 38 10 8 12 20 8 34l-36-20c-30 30-86 28-110-12Z" fill="#ff8a3d"/>
<circle cx="276" cy="56" r="10" fill="#fff" stroke-width="3"/>
<circle cx="274" cy="56" r="4" fill="#0b2a3c" stroke="none"/>
<path d="M42 100q40-20 90-8 150-24 330 0 60-16 96 14-18 40 4 80-50 32-110 14-160 24-300 0-60 20-108-12 24-44-2-88Z" fill="#0d7f8c"/>
</g>
<circle cx="150" cy="40" r="9" fill="#dffcff"/>
<circle cx="120" cy="70" r="6" fill="#dffcff"/>
<circle cx="450" cy="34" r="10" fill="#dffcff"/>
<circle cx="485" cy="68" r="6" fill="#dffcff"/>
<circle cx="430" cy="12" r="5" fill="#dffcff"/>
<circle cx="175" cy="14" r="5" fill="#dffcff"/>
<text x="300" y="178" text-anchor="middle" font-family="Lilita One,Impact,sans-serif" font-size="90" textLength="470" lengthAdjust="spacingAndGlyphs" fill="url(#logo-${id})" stroke="#0b2a3c" stroke-width="12" stroke-linejoin="round" paint-order="stroke">OTTER HAUL</text>
<g stroke="#0b2a3c" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">
<path d="M180 206h240l24 24-24 24H180l-24-24Z" fill="#ff6257"/>
</g>
<text x="300" y="240" text-anchor="middle" font-family="Lilita One,Impact,sans-serif" font-size="29" fill="#fff">LAGOON CATCH</text>
</svg>`;

const SCENE = `<svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
<stop offset="0.00" stop-color="#1f8fe8"/>
<stop offset="0.50" stop-color="#7fd4ff"/>
<stop offset="1.00" stop-color="#e8fbff"/>
</linearGradient>
<linearGradient id="water" x1="0" y1="0" x2="0" y2="1">
<stop offset="0.00" stop-color="#2fd6d2"/>
<stop offset="0.33" stop-color="#0b86a8"/>
<stop offset="0.67" stop-color="#063a63"/>
<stop offset="1.00" stop-color="#04213f"/>
</linearGradient>
</defs>
<rect width="1600" height="640" fill="url(#sky)"/>
<path d="M800 -80L-200 620H-110Z" fill="#fff" opacity=".13"/>
<path d="M800 -80L60 620H150Z" fill="#fff" opacity=".13"/>
<path d="M800 -80L320 620H410Z" fill="#fff" opacity=".13"/>
<path d="M800 -80L580 620H670Z" fill="#fff" opacity=".13"/>
<path d="M800 -80L840 620H930Z" fill="#fff" opacity=".13"/>
<path d="M800 -80L1100 620H1190Z" fill="#fff" opacity=".13"/>
<path d="M800 -80L1360 620H1450Z" fill="#fff" opacity=".13"/>
<path d="M800 -80L1620 620H1710Z" fill="#fff" opacity=".13"/>
<circle cx="1330" cy="130" r="120" fill="#fff6a8" opacity=".4"/>
<circle cx="1330" cy="130" r="66" fill="#fff27a"/>
<g fill="#fff" opacity=".92" transform="translate(130 150) scale(1.2)">
<circle r="34"/>
<circle cx="42" cy="-18" r="46"/>
<circle cx="92" cy="0" r="36"/>
<rect x="0" y="-4" width="92" height="40" rx="20"/>
</g>
<g fill="#fff" opacity=".92" transform="translate(560 90) scale(0.7)">
<circle r="34"/>
<circle cx="42" cy="-18" r="46"/>
<circle cx="92" cy="0" r="36"/>
<rect x="0" y="-4" width="92" height="40" rx="20"/>
</g>
<g fill="#fff" opacity=".92" transform="translate(1010 190) scale(0.9)">
<circle r="34"/>
<circle cx="42" cy="-18" r="46"/>
<circle cx="92" cy="0" r="36"/>
<rect x="0" y="-4" width="92" height="40" rx="20"/>
</g>
<ellipse cx="120" cy="640" rx="360" ry="260" fill="#2f9e75"/>
<circle cx="166" cy="393" r="31" fill="#2f9e75"/>
<circle cx="-216" cy="583" r="18" fill="#2f9e75"/>
<circle cx="-36" cy="417" r="26" fill="#2f9e75"/>
<circle cx="-220" cy="595" r="30" fill="#2f9e75"/>
<circle cx="207" cy="398" r="28" fill="#2f9e75"/>
<circle cx="459" cy="591" r="20" fill="#2f9e75"/>
<circle cx="-190" cy="530" r="27" fill="#2f9e75"/>
<circle cx="281" cy="419" r="30" fill="#2f9e75"/>
<circle cx="366" cy="465" r="22" fill="#2f9e75"/>
<circle cx="455" cy="579" r="19" fill="#2f9e75"/>
<circle cx="-188" cy="527" r="19" fill="#2f9e75"/>
<circle cx="-202" cy="550" r="18" fill="#2f9e75"/>
<circle cx="-2" cy="406" r="16" fill="#2f9e75"/>
<circle cx="88" cy="391" r="32" fill="#2f9e75"/>
<circle cx="-139" cy="475" r="18" fill="#2f9e75"/>
<circle cx="-115" cy="457" r="24" fill="#2f9e75"/>
<circle cx="354" cy="456" r="22" fill="#2f9e75"/>
<circle cx="-219" cy="590" r="24" fill="#2f9e75"/>
<circle cx="449" cy="563" r="16" fill="#2f9e75"/>
<circle cx="453" cy="574" r="32" fill="#2f9e75"/>
<circle cx="379" cy="475" r="17" fill="#2f9e75"/>
<circle cx="432" cy="533" r="31" fill="#2f9e75"/>
<circle cx="410" cy="504" r="23" fill="#2f9e75"/>
<circle cx="252" cy="409" r="24" fill="#2f9e75"/>
<circle cx="-178" cy="514" r="17" fill="#2f9e75"/>
<circle cx="379" cy="475" r="27" fill="#2f9e75"/>
<ellipse cx="1500" cy="640" rx="400" ry="300" fill="#2f9e75"/>
<circle cx="1778" cy="441" r="28" fill="#2f9e75"/>
<circle cx="1860" cy="540" r="25" fill="#2f9e75"/>
<circle cx="1872" cy="569" r="19" fill="#2f9e75"/>
<circle cx="1127" cy="571" r="30" fill="#2f9e75"/>
<circle cx="1248" cy="422" r="26" fill="#2f9e75"/>
<circle cx="1491" cy="352" r="27" fill="#2f9e75"/>
<circle cx="1838" cy="503" r="28" fill="#2f9e75"/>
<circle cx="1425" cy="358" r="18" fill="#2f9e75"/>
<circle cx="1273" cy="408" r="30" fill="#2f9e75"/>
<circle cx="1464" cy="353" r="34" fill="#2f9e75"/>
<circle cx="1452" cy="354" r="28" fill="#2f9e75"/>
<circle cx="1202" cy="458" r="28" fill="#2f9e75"/>
<circle cx="1136" cy="548" r="18" fill="#2f9e75"/>
<circle cx="1192" cy="468" r="33" fill="#2f9e75"/>
<circle cx="1126" cy="573" r="22" fill="#2f9e75"/>
<circle cx="1716" cy="402" r="20" fill="#2f9e75"/>
<circle cx="1865" cy="550" r="18" fill="#2f9e75"/>
<circle cx="1330" cy="382" r="30" fill="#2f9e75"/>
<circle cx="1871" cy="565" r="28" fill="#2f9e75"/>
<circle cx="1220" cy="443" r="33" fill="#2f9e75"/>
<circle cx="1767" cy="433" r="18" fill="#2f9e75"/>
<circle cx="1125" cy="580" r="33" fill="#2f9e75"/>
<circle cx="1416" cy="359" r="23" fill="#2f9e75"/>
<circle cx="1831" cy="494" r="26" fill="#2f9e75"/>
<circle cx="1761" cy="429" r="32" fill="#2f9e75"/>
<circle cx="1503" cy="352" r="30" fill="#2f9e75"/>
<ellipse cx="420" cy="660" rx="300" ry="150" fill="#47bd6c"/>
<circle cx="586" cy="542" r="25" fill="#47bd6c"/>
<circle cx="686" cy="605" r="22" fill="#47bd6c"/>
<circle cx="150" cy="609" r="16" fill="#47bd6c"/>
<circle cx="702" cy="631" r="26" fill="#47bd6c"/>
<circle cx="143" cy="621" r="20" fill="#47bd6c"/>
<circle cx="286" cy="533" r="19" fill="#47bd6c"/>
<circle cx="428" cy="516" r="28" fill="#47bd6c"/>
<circle cx="538" cy="529" r="28" fill="#47bd6c"/>
<circle cx="331" cy="523" r="34" fill="#47bd6c"/>
<circle cx="425" cy="516" r="20" fill="#47bd6c"/>
<circle cx="427" cy="516" r="27" fill="#47bd6c"/>
<circle cx="308" cy="527" r="24" fill="#47bd6c"/>
<circle cx="205" cy="564" r="28" fill="#47bd6c"/>
<circle cx="474" cy="519" r="21" fill="#47bd6c"/>
<circle cx="477" cy="519" r="16" fill="#47bd6c"/>
<circle cx="270" cy="537" r="16" fill="#47bd6c"/>
<circle cx="251" cy="543" r="32" fill="#47bd6c"/>
<circle cx="668" cy="586" r="29" fill="#47bd6c"/>
<circle cx="683" cy="602" r="18" fill="#47bd6c"/>
<circle cx="247" cy="545" r="20" fill="#47bd6c"/>
<circle cx="434" cy="516" r="31" fill="#47bd6c"/>
<circle cx="560" cy="534" r="23" fill="#47bd6c"/>
<circle cx="193" cy="571" r="20" fill="#47bd6c"/>
<circle cx="606" cy="550" r="27" fill="#47bd6c"/>
<circle cx="603" cy="549" r="17" fill="#47bd6c"/>
<circle cx="457" cy="517" r="27" fill="#47bd6c"/>
<ellipse cx="1190" cy="665" rx="330" ry="160" fill="#47bd6c"/>
<circle cx="882" cy="630" r="21" fill="#47bd6c"/>
<circle cx="1224" cy="512" r="19" fill="#47bd6c"/>
<circle cx="1148" cy="513" r="26" fill="#47bd6c"/>
<circle cx="959" cy="560" r="33" fill="#47bd6c"/>
<circle cx="918" cy="586" r="29" fill="#47bd6c"/>
<circle cx="962" cy="558" r="22" fill="#47bd6c"/>
<circle cx="1449" cy="577" r="34" fill="#47bd6c"/>
<circle cx="1122" cy="515" r="33" fill="#47bd6c"/>
<circle cx="1503" cy="641" r="27" fill="#47bd6c"/>
<circle cx="1187" cy="511" r="17" fill="#47bd6c"/>
<circle cx="1078" cy="521" r="28" fill="#47bd6c"/>
<circle cx="1471" cy="594" r="29" fill="#47bd6c"/>
<circle cx="1306" cy="522" r="22" fill="#47bd6c"/>
<circle cx="1240" cy="513" r="21" fill="#47bd6c"/>
<circle cx="1496" cy="626" r="18" fill="#47bd6c"/>
<circle cx="1473" cy="596" r="24" fill="#47bd6c"/>
<circle cx="1472" cy="595" r="31" fill="#47bd6c"/>
<circle cx="1497" cy="628" r="21" fill="#47bd6c"/>
<circle cx="1403" cy="551" r="16" fill="#47bd6c"/>
<circle cx="1488" cy="613" r="33" fill="#47bd6c"/>
<circle cx="1048" cy="528" r="23" fill="#47bd6c"/>
<circle cx="1499" cy="630" r="21" fill="#47bd6c"/>
<circle cx="882" cy="629" r="34" fill="#47bd6c"/>
<circle cx="1262" cy="515" r="22" fill="#47bd6c"/>
<circle cx="1326" cy="526" r="26" fill="#47bd6c"/>
<circle cx="1008" cy="539" r="20" fill="#47bd6c"/>
<path d="M0 622q50 -22 100 0t100 0q50 -22 100 0t100 0q50 -22 100 0t100 0q50 -22 100 0t100 0q50 -22 100 0t100 0q50 -22 100 0t100 0q50 -22 100 0t100 0q50 -22 100 0t100 0V1000H0Z" fill="url(#water)" opacity="1"/>
<path d="M150 640L-10 1000H110L190 640Z" fill="#bffcff" opacity=".11"/>
<path d="M380 640L220 1000H340L420 640Z" fill="#bffcff" opacity=".11"/>
<path d="M610 640L450 1000H570L650 640Z" fill="#bffcff" opacity=".11"/>
<path d="M840 640L680 1000H800L880 640Z" fill="#bffcff" opacity=".11"/>
<path d="M1070 640L910 1000H1030L1110 640Z" fill="#bffcff" opacity=".11"/>
<path d="M1300 640L1140 1000H1260L1340 640Z" fill="#bffcff" opacity=".11"/>
<path d="M1530 640L1370 1000H1490L1570 640Z" fill="#bffcff" opacity=".11"/>
<path d="M1760 640L1600 1000H1720L1800 640Z" fill="#bffcff" opacity=".11"/>
<path d="M0 628q50 -22 100 0t100 0q50 -22 100 0t100 0q50 -22 100 0t100 0q50 -22 100 0t100 0q50 -22 100 0t100 0q50 -22 100 0t100 0q50 -22 100 0t100 0q50 -22 100 0t100 0V1000H0Z" fill="#8ff5ee" opacity="0.22"/>
<path d="M10 1010q9 -70 0 -168q7 -40 -3 -48" stroke="#1f9e62" stroke-width="20" fill="none" stroke-linecap="round"/>
<path d="M42 1010q-50 -70 0 -133q24 -40 9 -78" stroke="#1f9e62" stroke-width="15" fill="none" stroke-linecap="round"/>
<path d="M74 1010q20 -70 0 -168q-35 -40 4 -50" stroke="#35b56a" stroke-width="17" fill="none" stroke-linecap="round"/>
<path d="M106 1010q42 -70 0 -144q-20 -40 -10 -55" stroke="#1f9e62" stroke-width="11" fill="none" stroke-linecap="round"/>
<path d="M138 1010q-34 -70 0 -154q35 -40 -16 -64" stroke="#35b56a" stroke-width="11" fill="none" stroke-linecap="round"/>
<path d="M170 1010q-13 -70 0 -116q-12 -40 6 -45" stroke="#137a63" stroke-width="13" fill="none" stroke-linecap="round"/>
<path d="M202 1010q0 -70 0 -125q3 -40 -18 -52" stroke="#35b56a" stroke-width="10" fill="none" stroke-linecap="round"/>
<path d="M234 1010q2 -70 0 -97q8 -40 11 -48" stroke="#1f9e62" stroke-width="13" fill="none" stroke-linecap="round"/>
<path d="M266 1010q4 -70 0 -184q-26 -40 18 -40" stroke="#1f9e62" stroke-width="19" fill="none" stroke-linecap="round"/>
<path d="M298 1010q-25 -70 0 -115q2 -40 -20 -45" stroke="#1f9e62" stroke-width="18" fill="none" stroke-linecap="round"/>
<path d="M1270 1010q-48 -70 0 -154q-30 -40 16 -71" stroke="#35b56a" stroke-width="13" fill="none" stroke-linecap="round"/>
<path d="M1302 1010q3 -70 0 -98q10 -40 -8 -80" stroke="#1f9e62" stroke-width="19" fill="none" stroke-linecap="round"/>
<path d="M1334 1010q-32 -70 0 -112q37 -40 -18 -43" stroke="#137a63" stroke-width="18" fill="none" stroke-linecap="round"/>
<path d="M1366 1010q37 -70 0 -167q-21 -40 -3 -76" stroke="#1f9e62" stroke-width="11" fill="none" stroke-linecap="round"/>
<path d="M1398 1010q40 -70 0 -141q-10 -40 -10 -79" stroke="#35b56a" stroke-width="10" fill="none" stroke-linecap="round"/>
<path d="M1430 1010q44 -70 0 -136q26 -40 17 -76" stroke="#35b56a" stroke-width="11" fill="none" stroke-linecap="round"/>
<path d="M1462 1010q-6 -70 0 -104q34 -40 3 -68" stroke="#1f9e62" stroke-width="16" fill="none" stroke-linecap="round"/>
<path d="M1494 1010q-25 -70 0 -163q-38 -40 4 -78" stroke="#137a63" stroke-width="10" fill="none" stroke-linecap="round"/>
<path d="M1526 1010q5 -70 0 -104q-13 -40 -6 -68" stroke="#137a63" stroke-width="15" fill="none" stroke-linecap="round"/>
<path d="M1558 1010q-39 -70 0 -129q40 -40 -2 -46" stroke="#35b56a" stroke-width="10" fill="none" stroke-linecap="round"/>
<path d="M1590 1010q-47 -70 0 -138q31 -40 7 -71" stroke="#137a63" stroke-width="13" fill="none" stroke-linecap="round"/>
</svg>`;

const ICONS = {
  sound: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4Z" fill="currentColor"/><path class="on" d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path class="off" d="m16 9 6 6m0-6-6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  turbo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 10-13h-7Z" fill="currentColor"/></svg>',
  info: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M12 11v6" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/><circle cx="12" cy="7.2" r="1.7" fill="currentColor"/></svg>'
};
