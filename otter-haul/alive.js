// Otter Haul's moving characters. Each painted picture is bent on the graphics chip: an otter blinks,
// opens its mouth and tips its hat, a fish beats its tail, a lantern swings. Where that is not possible,
// or the player asked for less motion, the still picture stays.

// A picture that can move. It is a plain picture until alive.add() finds it.
const puppet = (name, alt = '') => `<span class="actor" data-rig="${name}">${pic(name, alt)}</span>`;
// the same, dressed for the place the player is in
const actor = (name, alt) => puppet(dressed(name), alt);

/* ---------- how each picture moves ---------- */
// A rig returns what to bend at time t. Places are fractions of the picture, from its top left corner.
// bones: soft patches { at, size, pivot, turn, move, scale, soft, disc }, outermost first.
// lids + blink: eyelids. tail: a swimming wave. ripple: a wavering patch. glow: a pulsing light. sheen: a passing glint.
// m holds the moment: win, hooked and tense ease between 0 and 1; land, gulp, cheer and cast fall from 1 to 0.
// A rig returns null while it has nothing to move.
const sin = Math.sin, beat = (t, every, length) => { const k = (t % every) / length; return k < 1 ? sin(k * Math.PI) : 0; };
const swing = (k, turns = 3) => k * k * sin((1 - k) * Math.PI * 2 * turns);
const EVERYWHERE = { at: [.5, .5], size: [9, 9] };

const face = ({ neck, head, hat, brim, pom, jaw, nose, lids, chest, tail }) => (t, m) => {
  const laugh = Math.max(m.win, Math.min(1, m.cheer * 1.6)), ha = laugh * Math.abs(sin(t * 9));
  const tip = Math.min(1, m.cheer * 2) * (.7 + .3 * sin(t * 5)), breath = sin(t * 1.7), lean = swing(m.cast, 1);
  return {
    bones: [
      { ...EVERYWHERE, pivot: [.5, 1], turn: lean * .035, scale: [1, 1 + m.land * swing(m.land, 2) * .05] },
      { at: chest[0], size: chest[1], pivot: [.5, 1], scale: [1 + breath * .006, 1 + breath * .014 + ha * .012] },
      ...(tail ? [{ ...tail, turn: sin(t * 1.3) * .1 + sin(t * 9) * laugh * .08, scale: [1, 1 + sin(t * 1.3 + 1) * .05] }] : []),
      { at: head[0], size: head[1], pivot: neck, soft: .62, turn: sin(t * .83) * .028 + sin(t * .37) * .022 - laugh * .05 * sin(t * 4.5) - lean * .09 + m.gulp * .05, move: [sin(t * .6) * .004, -breath * .005 - ha * .008 + m.gulp * .012] },
      { at: hat[0], size: hat[1], pivot: brim, soft: .72, turn: -tip * .1, move: [0, -tip * .025 - m.land * .05 * Math.abs(sin(m.land * 7))] },
      ...(pom ? [{ at: pom[0], size: pom[1], pivot: pom[2], soft: .7, turn: sin(t * 2.3) * .1 + sin(t * 9) * laugh * .16 + swing(m.land) * .4 + lean * .3 }] : []),
      { at: jaw[0], size: jaw[1], soft: .35, move: [0, jaw[2] * (ha * .8 + Math.sin(Math.min(1, m.gulp * 1.4) * Math.PI) * 1.2)] },
      { at: nose[0], size: nose[1], soft: .2, scale: [1 + beat(t + 1, 3.1, .5) * .07 * sin(t * 40), 1], move: [0, -beat(t + 1, 3.1, .5) * .004] }
    ],
    lids, blink: Math.max(beat(t, 4.3, .26), beat(t + 2.9, 7.1, .22), Math.min(.3, laugh * .4))
  };
};
const swimmer = ({ jaw, hinge, fins = [], tail = .55, speed = 1, extra = () => [] }) => (t, m) => {
  const fight = Math.max(m.hooked, m.land * .7), wild = Math.max(fight, m.win * .4), phase = t * 5.2 * speed + m.beats * 2.2;
  const gape = Math.max(beat(t, 2.6, .9) * .55, fight * (.6 + .4 * sin(t * 21)), m.win * (.5 + .5 * sin(t * 7)));
  return {
    bones: [
      { ...EVERYWHERE, pivot: [.42, .5], turn: sin(t * 1.5 * speed) * .025 + sin(phase) * wild * .07, move: [sin(t * .9) * .008, sin(t * 1.9 * speed) * .022] },
      { at: [.92, .5], size: [.3, .8], pivot: [.76, .48], soft: .1, turn: sin(phase - .9) * (.09 + wild * .12), scale: [.93 + .1 * sin(phase * 1 + .6), 1] },
      ...fins.map(([at, size, pivot, reach], i) => ({ at, size, pivot, soft: .15, turn: sin(t * 3.1 * speed + i * 1.7) * reach * (1 + wild) })),
      { at: jaw[0], size: jaw[1], pivot: hinge, soft: .3, turn: -gape * jaw[2] },
      ...extra(t, m)
    ],
    tail: [.02 + wild * .035, tail, phase], sheen: m.win > .05 ? t * .8 % 1.6 : 0
  };
};
// the card letters stand still until they land in a win
const letter = (t, m) => m.win < .02 && !m.land ? null : {
  bones: [{ at: [.5, 0], size: [2, .95], pivot: [.5, 1], soft: 0, turn: sin(t * 6) * .075 * m.win, scale: [1, 1 + sin(t * 12) * .03 * m.win] },
    { at: [.5, 1], size: [2, .8], pivot: [.5, .5], soft: 0, turn: sin(t * 6 - 1.2) * -.05 * m.win }],
  sheen: m.win > .02 ? .1 + t * 1.1 % 1.5 : 0
};

const RIGS = {
  jack: letter, queen: letter, king: letter, ace: letter,
  otter: face({ neck: [.48, .62], head: [[.48, .2], [.62, .47]], hat: [[.5, .1], [.44, .26]], brim: [.36, .27], jaw: [[.47, .555], [.15, .075], .03], nose: [[.475, .41], [.1, .06]], lids: [[.388, .344, .029, .024, .3], [.58, .344, .029, .024, -.3]], chest: [[.5, .95], [.75, .45]] }),
  hero: face({ neck: [.48, .62], head: [[.48, .2], [.62, .47]], hat: [[.5, .1], [.44, .26]], brim: [.36, .27], jaw: [[.47, .545], [.15, .075], .03], nose: [[.48, .41], [.1, .06]], lids: [[.388, .344, .029, .024, .3], [.583, .344, .029, .024, -.3]], chest: [[.5, .95], [.75, .45]] }),
  captain: face({ neck: [.4, .24], head: [[.4, .1], [.5, .16]], hat: [[.4, .05], [.42, .105]], brim: [.3, .11], jaw: [[.395, .2], [.09, .025], .008], nose: [[.395, .172], [.06, .02]], lids: [[.33, .1445, .021, .0095, .3], [.478, .1445, .021, .0095, -.3]], chest: [[.42, .42], [.55, .3]], tail: { at: [.92, .82], size: [.3, .14], pivot: [.72, .87], soft: .1 } }),
  // the same three in a Santa hat, with a pompom that swings
  otter_x: face({ neck: [.48, .66], head: [[.48, .22], [.62, .5]], hat: [[.5, .13], [.44, .27]], brim: [.34, .29], pom: [[.81, .31], [.15, .2], [.74, .2]], jaw: [[.495, .59], [.15, .07], .03], nose: [[.483, .486], [.1, .06]], lids: [[.394, .398, .029, .025, .3], [.586, .398, .029, .025, -.3]], chest: [[.5, .95], [.75, .4]] }),
  hero_x: face({ neck: [.48, .66], head: [[.48, .22], [.62, .5]], hat: [[.5, .13], [.44, .27]], brim: [.34, .29], pom: [[.81, .31], [.15, .2], [.74, .2]], jaw: [[.495, .59], [.15, .07], .03], nose: [[.483, .486], [.1, .06]], lids: [[.394, .398, .029, .025, .3], [.586, .398, .029, .025, -.3]], chest: [[.5, .95], [.75, .4]] }),
  captain_x: face({ neck: [.35, .28], head: [[.36, .13], [.5, .19]], hat: [[.4, .08], [.4, .11]], brim: [.24, .13], pom: [[.635, .065], [.09, .06], [.57, .045]], jaw: [[.342, .24], [.09, .022], .007], nose: [[.328, .202], [.06, .018]], lids: [[.27, .172, .021, .0095, .3], [.436, .172, .021, .0095, -.2]], chest: [[.42, .42], [.55, .3]], tail: { at: [.88, .82], size: [.3, .14], pivot: [.72, .87], soft: .1 } }),
  minnow: swimmer({ speed: 1.35, jaw: [[.07, .62], [.16, .2], .22], hinge: [.16, .5], fins: [[[.46, .52], [.13, .16], [.34, .53], .16], [[.45, .82], [.12, .2], [.39, .7], .18], [[.66, .71], [.1, .18], [.62, .6], .12]] }),
  perch: swimmer({ speed: 1.1, jaw: [[.09, .62], [.18, .17], .16], hinge: [.2, .56], fins: [[[.49, .53], [.13, .15], [.39, .54], .2], [[.47, .84], [.12, .19], [.41, .74], .16], [[.71, .75], [.12, .18], [.65, .64], .12]] }),
  koi: swimmer({ speed: .85, tail: .5, jaw: [[.09, .62], [.13, .14], .12], hinge: [.17, .58], fins: [[[.46, .82], [.15, .22], [.38, .68], .2], [[.66, .62], [.1, .14], [.62, .56], .12]] }),
  sturgeon: swimmer({ speed: .8, jaw: [[.08, .63], [.17, .13], .13], hinge: [.2, .58], fins: [[[.45, .82], [.13, .22], [.38, .68], .18], [[.72, .66], [.1, .16], [.67, .58], .12]] }),
  legend: swimmer({ speed: .75, jaw: [[.12, .66], [.24, .16], .2], hinge: [.27, .56], fins: [[[.53, .55], [.16, .15], [.41, .55], .16], [[.52, .82], [.18, .2], [.4, .7], .14], [[.65, .74], [.1, .13], [.62, .68], .14]],
    extra: (t, m) => [{ at: [.28, .18], size: [.14, .16], pivot: [.28, .32], soft: .55, turn: sin(t * 2.3) * .05, move: [0, -Math.abs(sin(t * 6)) * .02 * Math.max(m.win, m.hooked)] }] }),
  frost: swimmer({ speed: .95, jaw: [[.09, .66], [.13, .13], .14], hinge: [.18, .6], fins: [[[.45, .57], [.13, .16], [.36, .6], .2], [[.45, .87], [.12, .18], [.39, .77], .16], [[.72, .74], [.1, .15], [.67, .64], .12]] }),
  ember: swimmer({ speed: .9, jaw: [[.09, .64], [.14, .1], .16], hinge: [.19, .63], fins: [[[.51, .54], [.14, .15], [.39, .6], .2], [[.5, .86], [.12, .2], [.4, .74], .16], [[.7, .77], [.1, .16], [.64, .68], .12]] }),
  ghost: swimmer({ speed: .7, jaw: [[.07, .59], [.12, .09], .14], hinge: [.14, .58], fins: [[[.48, .51], [.14, .15], [.38, .6], .2], [[.5, .85], [.17, .2], [.35, .7], .18], [[.61, .68], [.09, .14], [.56, .6], .12]] }),
  leviathan: swimmer({ speed: .6, tail: .5, jaw: [[.1, .55], [.2, .12], .16], hinge: [.24, .5], fins: [[[.56, .5], [.14, .14], [.45, .48], .16], [[.56, .72], [.12, .12], [.48, .62], .16]],
    extra: (t, m) => [{ at: [.46, .14], size: [.2, .2], pivot: [.4, .34], soft: .55, turn: sin(t * 2.1) * .04 }] }),
  lantern: (t, m) => {
    const lively = Math.max(m.win, m.tense), glow = .16 + .1 * sin(t * 7.3) * sin(t * 3.1) + lively * (.3 + .15 * sin(t * 11)) + m.land * .6;
    return {
      bones: [{ ...EVERYWHERE, pivot: [.5, .06], turn: sin(t * 1.9) * .05 + swing(m.land) * .24 + sin(t * 6) * lively * .09 },
        { at: [.5, .43], size: [.22, .16], pivot: [.5, .62], soft: .1, scale: [1 - .05 * sin(t * 8), 1 + .1 * sin(t * 5.7) + lively * .08] }],
      ripple: [.5, .48, .22, .17, .028, .012, 5, 34, -t * 11], glow: [.5, .52, .34, glow]
    };
  },
  chest: (t, m) => {
    const lively = Math.max(m.win, m.tense), hop = Math.abs(sin(t * 7)) * lively, lift = lively * (.6 + .4 * sin(t * 7)) + swing(m.land) * .8 + beat(t, 3.7, .8) * .35;
    return {
      bones: [{ ...EVERYWHERE, pivot: [.5, .95], turn: sin(t * 14) * lively * .02, scale: [1 - hop * .02, 1 + hop * .03] },
        { at: [.36, .16], size: [.66, .32], pivot: [.09, .44], soft: .66, turn: -lift * .07 },
        { at: [.53, .46], size: [.34, .14], pivot: [.5, .56], soft: .1, scale: [1, 1 + lively * .16 * Math.abs(sin(t * 9)) + m.land * .12], move: [0, -beat(t, 3.7, .8) * .008] }],
      glow: [.5 + .22 * sin(t * 1.3), .47 + .04 * sin(t * 2.1), .13, .5 + .4 * sin(t * 4.3) + lively * .5]
    };
  },
  // a shut chest on the sea floor rattles now and then, as if something wants out
  shut: t => {
    const k = beat(t, 5.5, 1.1);
    return k ? { bones: [{ ...EVERYWHERE, pivot: [.5, 1], turn: sin(t * 26) * k * .025 }, { at: [.5, .05], size: [.95, .42], pivot: [.5, .42], soft: .7, move: [0, -k * .05 * Math.abs(sin(t * 13))] },
      { at: [.53, .66], size: [.13, .28], pivot: [.53, .42], soft: .7, turn: sin(t * 13) * k * .22 }], glow: [.5, .42, .5, k * .35] } : null;
  },
  crab: t => ({ bones: [{ at: [.5, .32], size: [.5, .28], pivot: [.5, .5], soft: .4, move: [sin(t * 3) * .012, sin(t * 6) * .012] },
    { at: [.24, .2], size: [.17, .17], pivot: [.27, .34], soft: .4, turn: sin(t * 7) * .22 }, { at: [.77, .17], size: [.18, .2], pivot: [.72, .34], soft: .4, turn: sin(t * 7 + 2) * .2 },
    { at: [.7, .48], size: [.16, .1], pivot: [.76, .42], soft: .3, turn: sin(t * 5) * .14 }] }),
  compass: (t, m) => ({ bones: [
    { at: [.535, .62], size: [.335, .165], pivot: [.535, .62], soft: .9, disc: true, turn: sin(t * .9) * .16 + sin(t * 2.3) * .07 + swing(m.land) * 1.2 + m.win * sin(t * 3.2) * .9 },
    { at: [.26, .2], size: [.34, .33], pivot: [.33, .45], soft: .62, turn: sin(t * 1.4) * .02 + swing(m.land) * .16 + m.win * sin(t * 6) * .07 }], sheen: m.win > .05 ? t % 1.7 : 0 }),
  lure: (t, m) => ({ bones: [
    { ...EVERYWHERE, pivot: [.55, .3], turn: sin(t * 1.3) * .03 + swing(m.land) * .15 + m.win * sin(t * 7) * .07 },
    { at: [.22, .83], size: [.24, .29], pivot: [.09, .54], soft: .72, turn: sin(t * 2.1) * .09 + swing(m.land) * .4 + m.win * sin(t * 7 - 1) * .2 },
    { at: [.72, .66], size: [.28, .24], pivot: [.64, .42], soft: .72, turn: sin(t * 2.1 + 1) * .09 + swing(m.land) * .4 + m.win * sin(t * 7 - 1.4) * .2 }], sheen: m.win > .05 ? t % 1.7 : beat(t, 5.3, 1.3) && (t % 5.3) }),
  net: (t, m) => ({ bones: [
    { ...EVERYWHERE, pivot: [.5, .03], turn: sin(t * 1.6) * .035 + swing(m.land) * .16 + m.win * sin(t * 5) * .09 },
    { at: [.5, .67], size: [.62, .42], pivot: [.5, .5], soft: .4, scale: [1 + sin(t * 3.2) * .016 + m.win * sin(t * 10) * .05, 1 - sin(t * 3.2) * .016 - m.win * sin(t * 10) * .05] }],
    ripple: [.5, .67, .36, .22, .007 + m.win * .01, .007 + m.win * .01, 26, 22, t * (4 + m.win * 9)] }),
  boat: (t, m) => ({ bones: [{ at: [.5, .3], size: [1.1, .72], pivot: [.5, .8], soft: .5, turn: sin(t * 1.4) * .05 + m.win * sin(t * 4) * .06 + swing(m.land) * .1, move: [0, sin(t * 1.4 + 1.4) * .02] }],
    ripple: [.5, .87, .62, .15, .012, .022 + m.win * .015, 16, 3, t * 4], glow: [.55, .52, .16, .25 + .15 * sin(t * 2.7)] }),
  pelican: t => { const flap = sin(t * 11); return { bones: [
    { ...EVERYWHERE, move: [0, -flap * .03] },
    { at: [.24, .3], size: [.5, .5], pivot: [.5, .62], soft: .62, turn: flap * .3, scale: [1, .92 + flap * .12] },
    { at: [.82, .5], size: [.3, .36], pivot: [.64, .55], soft: .5, turn: -flap * .05 }, { at: [.84, .66], size: [.18, .16], pivot: [.72, .47], soft: .2, turn: .06 + sin(t * 5) * .06 }] }; }
};

// These belong to one place only and are fetched on the way there.
const AWAY = ['frost', 'ember', 'ghost', 'otter_x', 'hero_x', 'captain_x'];

/* ---------- drawing ---------- */
const alive = (() => {
  const PAD = .12, SHEET = 1280, BONES = 9, MOMENTS = { land: .8, gulp: .4, cheer: 1.8, cast: .9 };
  const sheet = document.createElement('canvas'), actors = new Map(), pictures = {}, spare = [];
  sheet.width = sheet.height = SHEET;
  // A device that cannot keep up gets softer pictures and fewer frames, then still ones: [sharpness, energetic, idle].
  // SLOW is the time between frames, and BUSY the time spent drawing one, that is too long. (Battery saving gives 33 ms.)
  const QUALITY = [[1, 1, 2], [.65, 2, 3], [.5, 3, 5]], SLOW = 40, BUSY = 11;
  let quality = 0, pace = 17, work = 0, patience = 60;
  let gl = null, at = {}, running = false, tick = 0, last = 0;

  const VERTEX = 'attribute vec2 a; uniform vec4 box; varying vec2 q; void main() { q = a * (1. + 2. * float(' + PAD + ')) - float(' + PAD + '); gl_Position = vec4(box.xy + a * box.zw, 0., 1.); }';
  const FRAGMENT = `precision highp float;
    varying vec2 q; uniform sampler2D tex; uniform float asp, blink, sheen;
    uniform vec4 A[${BONES}], B[${BONES}], C[${BONES}], lidA, lidB, ripA, ripB, glow; uniform vec2 pivot[${BONES}], lidTurn; uniform vec3 tail; uniform float ripPhase;
    vec2 turn(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(c * v.x + s * v.y, c * v.y - s * v.x); }
    vec4 look(vec2 p) { vec2 u = vec2(p.x / asp, p.y); return u.x < 0. || u.x > 1. || u.y < 0. || u.y > 1. ? vec4(0.) : texture2D(tex, u); }
    vec4 lid(vec4 col, vec2 p, vec4 e, float a) {
      if (blink < .02 || e.z == 0.) return col;
      vec2 v = turn(p - e.xy, a) / e.zw;
      float d = length(v), edge = -1. + 2. * blink;
      if (d > 1.25 || v.y > edge + .25) return col;
      vec4 fur = look(p - turn(vec2(0., e.w * 2.1), -a));
      fur.rgb *= .9 - .65 * smoothstep(edge - .5, edge, v.y);
      return mix(col, fur, (1. - smoothstep(.95, 1.25, d)) * (1. - smoothstep(edge, edge + .25, v.y)) * col.a);
    }
    void main() {
      vec2 p = vec2(q.x * asp, q.y);
      for (int i = 0; i < ${BONES}; i++) {
        if (A[i].z == 0.) break;
        float w = 1. - smoothstep(B[i].y, 1., length((p - A[i].xy) * A[i].zw));
        if (w > 0.) {
          vec2 v = p - pivot[i] - C[i].xy, k = B[i].z > 0. ? A[i].zw : vec2(1.);
          p = mix(p, pivot[i] + turn(v * k, B[i].x) / k / C[i].zw, w);
        }
      }
      float s = max(0., p.x / asp - tail.y);
      p.y += tail.x * sin(s * 7. - tail.z) * smoothstep(0., .4, s) * 1.4;
      if (ripA.z > 0.) {
        float w = 1. - smoothstep(.3, 1., length((p - ripA.xy) * ripA.zw));
        p += w * ripB.xy * vec2(sin(p.y * ripB.w - ripPhase), sin(p.x * ripB.z - ripPhase));
      }
      vec4 col = lid(lid(look(p), p, lidA, lidTurn.x), p, lidB, lidTurn.y);
      float shine = dot(col.rgb, vec3(.4, .4, .2));
      if (glow.w != 0.) { float d = length(p - glow.xy) / glow.z; col.rgb += col.rgb * glow.w * exp(-d * d) * (.4 + shine); }
      if (sheen > 0.) { float d = (q.x * .55 + q.y * .45 - (sheen - .2)) / .07; col.rgb += col.a * .5 * exp(-d * d) * (.35 + shine); }
      gl_FragColor = vec4(min(col.rgb, col.a), col.a);
    }`;

  function begin() {
    gl = sheet.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
    if (!gl) return;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { gl = null; return; }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const spot = gl.getAttribLocation(program, 'a');
    gl.enableVertexAttribArray(spot);
    gl.vertexAttribPointer(spot, 2, gl.FLOAT, false, 0, 0);
    at = Object.fromEntries('box asp blink sheen A B C pivot lidA lidB lidTurn ripA ripB ripPhase glow tail'.split(' ').map(x => [x, gl.getUniformLocation(program, x)]));
    for (const x in pictures) pictures[x].texture = null;
  }
  // The browser may take the graphics chip back. The still pictures show until it returns.
  sheet.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; actors.forEach(still); });
  sheet.addEventListener('webglcontextrestored', () => { begin(); wake(); });

  function picture(name) {
    const p = pictures[name] ??= { img: Object.assign(new Image(), { src: `img/${name}.webp` }), texture: null };
    if (!p.texture && p.img.complete && p.img.naturalWidth) {
      p.w = p.img.naturalWidth;
      p.h = p.img.naturalHeight;
      p.texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, p.texture);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, p.img);
      for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    }
    return p.texture ? p : null;
  }
  // show the plain picture again and keep the canvas for the next actor
  function still(a) {
    if (!a.canvas) return;
    a.canvas.remove();
    a.node.classList.remove('moving');
    if (spare.length < 24) spare.push(a.canvas);
    a.canvas = null;
  }
  function fit(a, p) {
    const w = a.node.offsetWidth, h = a.node.offsetHeight, size = Math.min(w / p.w, h / p.h), foot = /^(hero|captain)/.test(a.name);
    a.w = p.w * size * (1 + 2 * PAD);
    a.h = p.h * size * (1 + 2 * PAD);
    a.x = (w - a.w) / 2;
    a.y = foot ? h - p.h * size * (1 + PAD) : (h - a.h) / 2;
    const big = Math.max(a.w, a.h), k = QUALITY[quality][0] * Math.min(devicePixelRatio || 1, big > 200 ? 2 : 2.5, p.w * (1 + 2 * PAD) * 1.1 / a.w, 1100 / big);
    a.pw = Math.max(1, Math.round(a.w * k));
    a.ph = Math.max(1, Math.round(a.h * k));
  }
  function put(a) {
    if (!a.canvas) {
      a.canvas = spare.pop() ?? document.createElement('canvas');
      a.node.append(a.canvas);
      a.node.classList.add('moving');
    }
    const c = a.canvas;
    if (c.width !== a.pw || c.height !== a.ph) { c.width = a.pw; c.height = a.ph; }
    const css = `left:${a.x}px;top:${a.y}px;width:${a.w}px;height:${a.h}px`;
    if (c.dataset.css !== css) { c.style.cssText = css; c.dataset.css = css; }
    const g = c.getContext('2d');
    g.globalCompositeOperation = 'copy';
    g.drawImage(sheet, a.sx, a.sy, a.pw, a.ph, 0, 0, a.pw, a.ph);
  }
  const A = new Float32Array(BONES * 4), B = new Float32Array(BONES * 4), C = new Float32Array(BONES * 4), P = new Float32Array(BONES * 2);
  function draw(a, p, r) {
    const asp = p.w / p.h, eye = ([x, y, w, h] = [0, 0, 0, 0]) => [x * asp, y, w * asp, h];
    A.fill(0);
    r.bones.forEach((b, i) => {
      const { at: [x, y], size: [w, h], pivot = b.at, turn = 0, move = [0, 0], scale = [1, 1], soft = 0, disc = false } = b;
      A.set([x * asp, y, 1 / (w * asp), 1 / h], i * 4);
      B.set([turn, soft, disc ? 1 : 0, 0], i * 4);
      C.set([move[0] * asp, move[1], scale[0], scale[1]], i * 4);
      P.set([pivot[0] * asp, pivot[1]], i * 2);
    });
    gl.bindTexture(gl.TEXTURE_2D, p.texture);
    gl.uniform4f(at.box, a.sx / SHEET * 2 - 1, 1 - a.sy / SHEET * 2, a.pw / SHEET * 2, -a.ph / SHEET * 2);
    gl.uniform1f(at.asp, asp);
    gl.uniform4fv(at.A, A);
    gl.uniform4fv(at.B, B);
    gl.uniform4fv(at.C, C);
    gl.uniform2fv(at.pivot, P);
    const lids = r.lids ?? [];
    gl.uniform4fv(at.lidA, eye(lids[0]));
    gl.uniform4fv(at.lidB, eye(lids[1]));
    gl.uniform2f(at.lidTurn, lids[0]?.[4] ?? 0, lids[1]?.[4] ?? 0);
    gl.uniform1f(at.blink, r.blink ?? 0);
    gl.uniform3fv(at.tail, r.tail ?? [0, 0, 0]);
    const [x, y, w, h, ax, ay, kx, ky, phase] = r.ripple ?? [0, 0, 0, 0, 0, 0, 0, 0, 0];
    gl.uniform4f(at.ripA, x * asp, y, w && 1 / (w * asp), h && 1 / h);
    gl.uniform4f(at.ripB, ax * asp, ay, kx / asp, ky);
    gl.uniform1f(at.ripPhase, phase);
    const g = r.glow ?? [0, 0, 1, 0];
    gl.uniform4f(at.glow, g[0] * asp, g[1], g[2], g[3]);
    gl.uniform1f(at.sheen, r.sheen || 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  // Everything on show is drawn on one sheet, then handed out to the canvases.
  function frame(now) {
    if (!gl || calm.matches || !actors.size || !QUALITY[quality]) { running = false; actors.forEach(still); return; }
    requestAnimationFrame(frame);
    if (now - last < 250) pace += (now - last - pace) * .05;
    last = now;
    if (--patience < 0 && (pace > SLOW || work > BUSY)) {
      quality++;
      pace = 17;
      work = 0;
      patience = 40;
      actors.forEach(a => { a.measure = 0; });
      return;
    }
    // idle swaying gets fewer frames, to save the battery
    const [, brisk, lazy] = QUALITY[quality];
    tick++;
    if (tick % brisk && tick % lazy) return;
    const began = performance.now(), idle = tick % lazy;
    let batch = [], x = 0, y = 0, row = 0;
    const flush = () => { batch.forEach(put); batch = []; x = y = row = 0; };
    const clear = () => { gl.viewport(0, 0, SHEET, SHEET); gl.clear(gl.COLOR_BUFFER_BIT); };
    let clean = false;
    for (const a of actors.values()) {
      if (!a.node.isConnected) { still(a); actors.delete(a.node); continue; }
      a.reel ??= a.node.closest('.reel') ?? false;
      const { cell, reel } = a, win = !!cell?.classList.contains('win') || a.node.dataset.mood === 'win', m = a.m;
      const step = Math.min(1, (now - a.seen) / 1000 * 7);
      const lively = win || a.hooked || now < a.until || m.win > .02;
      if (lively ? tick % brisk : idle) continue;
      a.seen = now;
      m.win += ((win ? 1 : 0) - m.win) * step;
      m.hooked += ((a.hooked ? 1 : 0) - m.hooked) * step;
      m.tense += ((reel && reel.parentNode.classList.contains('waiting') ? 1 : 0) - m.tense) * step;
      m.beats += (m.hooked * 3 + m.win) * step;
      if (reel && reel.classList.contains('rolling')) continue;
      for (const k in MOMENTS) m[k] = Math.max(0, 1 - (now - a[k]) / 1000 / MOMENTS[k]) || 0;
      const p = picture(a.name), r = p && RIGS[a.name](now / 1000 + a.seed, m);
      if (!r) { still(a); continue; }
      if (tick >= a.measure) { fit(a, p); a.measure = tick + 24; }
      if (!a.w) continue; // not on show
      if (x + a.pw > SHEET) { x = 0; y += row + 2; row = 0; }
      if (y + a.ph > SHEET) { flush(); clear(); }
      if (!clean) { clear(); clean = true; }
      a.sx = x;
      a.sy = y;
      x += a.pw + 2;
      row = Math.max(row, a.ph);
      draw(a, p, r);
      batch.push(a);
    }
    flush();
    work += (performance.now() - began - work) * .05;
  }
  function wake() {
    if (running || !gl || calm.matches || !actors.size || !QUALITY[quality]) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  }
  calm.addEventListener?.('change', wake);
  addEventListener('resize', () => actors.forEach(a => { a.measure = 0; }));
  begin();

  return {
    // finds the actors in a part of the page and sets them moving
    add(root) {
      const found = root.matches?.('.actor') ? [root] : root.querySelectorAll('.actor');
      found.forEach(node => {
        if (!RIGS[node.dataset.rig] || actors.has(node)) return;
        const cell = node.closest('.cell');
        actors.set(node, { node, name: node.dataset.rig, cell, reel: null, seed: Math.random() * 60, seen: performance.now(), until: 0, measure: 0, hooked: false, m: { win: 0, hooked: 0, tense: 0, beats: 0 } });
      });
      wake();
      return root;
    },
    // starts a moment, such as 'land' or 'gulp', for every actor in a part of the page
    act(root, moment) {
      actors.forEach(a => {
        if (!root.contains(a.node)) return;
        a[moment] = performance.now();
        a.until = a[moment] + MOMENTS[moment] * 1000;
      });
    },
    hook(root, on) { actors.forEach(a => { if (root.contains(a.node)) a.hooked = on; }); },
    // hands the pictures to the graphics chip ahead of time, a few at a time
    async ready() {
      for (const name in RIGS) {
        if (!gl) return;
        if (AWAY.includes(name)) continue;
        await (picture(name), pictures[name].img.decode().catch(() => {}));
        if (gl) picture(name);
        await new Promise(go => setTimeout(go, 15));
      }
      // loading is never smooth, so judge the device from here
      [quality, pace, work, patience] = [0, 17, 0, 60];
      wake();
    },
    get quality() { return quality; }
  };
})();
