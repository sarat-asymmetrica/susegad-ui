// Shared ink-to-wash paper ShaderMaterial for Susegad UI's 3D paper structures.
// Lineage: after Dakshi Goel's `unfold` `paperMaterial.ts` (MIT License).
//
// Renders a live or baked CanvasTexture onto handmade cotton paper:
//   - procedural dual-frequency paper grain and cotton fibres
//   - 3x3 luminance Sobel edge-detection pass for fine-nib pen-and-ink line drawings
//   - delicate diagonal cross-hatching on tonal shadows & faces turned away from light
//   - uReveal (0 -> 1) washes seamlessly from pen-and-ink architecture into full colour
//   - spine and floor-crease ambient occlusion for real 90-degree corner depth
//   - optional uBlankBack for die-cut pop-up props (plain paper on reverse side)
//   - UV sub-rect (`uUvOffset`, `uUvScale`) so one live <sg-scene> canvas wraps seamlessly
//     across a 90-degree corner fold (left half on left wall, right half on right wall).

const VERTEX = /* glsl */ `
  uniform vec2 uUvOffset;
  uniform vec2 uUvScale;
  varying vec2 vUv;
  varying vec2 vRawUv;
  varying vec3 vNormal;
  void main() {
    vRawUv = uv;
    vUv = uUvOffset + uv * uUvScale;
    vNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  uniform sampler2D uTex;
  uniform float uReveal;
  uniform float uSeed;
  uniform float uBlankBack;
  uniform float uFlat;
  uniform float uOpacity;
  uniform float uDark;
  uniform float uSpineSide;
  uniform float uCreaseAo;
  uniform vec2 uTexel;
  uniform vec2 uUvOffset;
  uniform vec2 uUvScale;
  uniform vec3 uInk;
  uniform vec3 uPaper;
  uniform vec3 uLight;
  varying vec2 vUv;
  varying vec2 vRawUv;
  varying vec3 vNormal;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float sampleLum(vec2 offset, vec2 tx, vec2 uvMin, vec2 uvMax) {
    vec4 s = texture2D(uTex, clamp(vUv + offset * tx, uvMin, uvMax));
    float l = dot(s.rgb, vec3(0.299, 0.587, 0.114));
    float bgLum = uDark > 0.5 ? 0.08 : 0.94;
    return mix(bgLum, l, s.a);
  }

  void main() {
    vec4 tex = texture2D(uTex, vUv);
    if (tex.a < 0.08) discard;

    // Dual-frequency cotton paper grain + subtle horizontal/vertical rag fibres
    float fineGrain = noise(vRawUv * 390.0 + uSeed);
    float coarseGrain = noise(vRawUv * 82.0 - uSeed * 0.7);
    float fibre = noise(vec2(vRawUv.x * 26.0, vRawUv.y * 210.0) + uSeed * 1.3);
    float grain = fineGrain * 0.52 + coarseGrain * 0.34 + fibre * 0.14;
    vec3 paperCol = uPaper * (0.948 + 0.064 * grain);

    // Safe texel step clamped to the active UV sub-rect so Sobel never bleeds past the spine fold
    vec2 tx = max(uTexel, vec2(0.0006, 0.0008));
    vec2 uvMin = uUvOffset + tx * 0.5;
    vec2 uvMax = uUvOffset + uUvScale - tx * 0.5;

    // 3x3 luminance Sobel edge-detection for crisp architectural fine-nib line art
    float tl = sampleLum(vec2(-1.0,  1.0), tx, uvMin, uvMax);
    float tc = sampleLum(vec2( 0.0,  1.0), tx, uvMin, uvMax);
    float tr = sampleLum(vec2( 1.0,  1.0), tx, uvMin, uvMax);
    float ml = sampleLum(vec2(-1.0,  0.0), tx, uvMin, uvMax);
    float mr = sampleLum(vec2( 1.0,  0.0), tx, uvMin, uvMax);
    float bl = sampleLum(vec2(-1.0, -1.0), tx, uvMin, uvMax);
    float bc = sampleLum(vec2( 0.0, -1.0), tx, uvMin, uvMax);
    float br = sampleLum(vec2( 1.0, -1.0), tx, uvMin, uvMax);

    float gx = -tl - 2.0 * ml - bl + tr + 2.0 * mr + br;
    float gy = -tl - 2.0 * tc - tr + bl + 2.0 * bc + br;
    float edgeMag = sqrt(gx * gx + gy * gy);
    float nibBreakup = 0.88 + 0.24 * fineGrain;
    float lineInk = smoothstep(0.085, 0.34, edgeMag * nibBreakup);

    // Tonal ink wash + delicate diagonal cross-hatching on darker architectural values
    float lum = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
    float shadowTone = uDark > 0.5
      ? smoothstep(0.32, 0.84, lum)
      : (1.0 - smoothstep(0.14, 0.64, lum));

    float hatchWobble = noise(vRawUv * 30.0 + uSeed) * 0.24 + sin(vRawUv.y * 22.0 + uSeed) * 0.12;
    float hCoordA = (vRawUv.x + vRawUv.y * 0.62) * 54.0 + hatchWobble;
    float hCoordB = (vRawUv.x - vRawUv.y * 0.56) * 48.0 - hatchWobble * 0.8;
    float hatchA = smoothstep(0.11, 0.024, abs(fract(hCoordA) - 0.5));
    float hatchB = smoothstep(0.10, 0.026, abs(fract(hCoordB) - 0.5));
    float toneHatch = (hatchA * 0.34 + hatchB * 0.24 * shadowTone) * shadowTone;

    float sketchInk = clamp(max(lineInk * 0.90, max(shadowTone * 0.28, toneHatch)), 0.0, 0.92);
    vec3 sketchCol = mix(paperCol, uInk, sketchInk);

    // Watercolour / gouache wash blends paper tooth softly beneath full scene pigment
    vec3 paintedCol = mix(tex.rgb, tex.rgb * (0.955 + 0.052 * grain), 0.72);
    float wash = smoothstep(0.0, 1.0, uReveal);
    vec3 col = mix(sketchCol, paintedCol, wash);

    if (!gl_FrontFacing && uBlankBack > 0.5) {
      col = paperCol;
    }

    // Soft directional paper lighting
    float l = abs(dot(normalize(vNormal), uLight));
    col *= mix(mix(0.76 + 0.24 * l, 0.90 + 0.10 * l, wash), 1.0, uFlat);

    // Pen-hatching on folded faces angled away from the studio key light
    float shade = clamp((0.76 - l) / 0.46, 0.0, 1.0) * (1.0 - 0.76 * wash) * (1.0 - uFlat);
    float shadeHatch = smoothstep(0.085, 0.025, abs(fract(hCoordA * 0.82) - 0.5)) * shade * 0.36;
    col = mix(col, uInk, shadeHatch);

    // Physical spine & floor-crease ambient occlusion for 90-degree book corner depth
    float ao = 1.0;
    if (uCreaseAo > 0.5 && uFlat < 0.5) {
      if (uSpineSide > 1.5) {
        // Diagonal-creased floor: wall A at vRawUv.y=1, wall B at vRawUv.x=1, centre crease at x==y
        float wallA = mix(0.80, 1.0, smoothstep(0.0, 0.17, 1.0 - vRawUv.y));
        float wallB = mix(0.80, 1.0, smoothstep(0.0, 0.17, 1.0 - vRawUv.x));
        float diag = mix(0.88, 1.0, smoothstep(0.0, 0.09, abs(vRawUv.x - vRawUv.y)));
        ao = wallA * wallB * diag;
      } else {
        // Wall page: vertical spine edge + horizontal floor crease edge
        float spineDist = uSpineSide > 0.5 ? (1.0 - vRawUv.x) : vRawUv.x;
        float spineAo = mix(0.74, 1.0, smoothstep(0.0, 0.16, spineDist));
        float floorAo = mix(0.79, 1.0, smoothstep(0.0, 0.15, vRawUv.y));
        float foreVignette = mix(0.95, 1.0, smoothstep(0.0, 0.06, 1.0 - spineDist));
        ao = spineAo * floorAo * foreVignette;
      }
    }
    col *= ao;

    gl_FragColor = vec4(col, uOpacity * tex.a);
  }
`;

/**
 * Create a Susegad ink-to-wash paper ShaderMaterial using the caller's lazy-loaded `THREE`.
 */
export function makePaperMaterial(THREE, texture, {
  side = THREE.DoubleSide,
  blankBack = false,
  seed = 1,
  flat = false,
  transparent = false,
  dark = false,
  ink = dark ? '#ebe5d6' : '#1d2742',
  paper = dark ? '#151a2b' : '#f4efe5',
  uvOffset = [0, 0],
  uvScale = [1, 1],
  texel = [0.0014, 0.002],
  spineSide = 0,
  creaseAo = 1,
} = {}) {
  const light = new THREE.Vector3(-0.55, 0.7, 0.45).normalize();
  return new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    side,
    transparent,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
    uniforms: {
      uTex: { value: texture },
      uReveal: { value: 0 },
      uSeed: { value: seed },
      uBlankBack: { value: blankBack ? 1 : 0 },
      uFlat: { value: flat ? 1 : 0 },
      uOpacity: { value: 1 },
      uDark: { value: dark ? 1 : 0 },
      uSpineSide: { value: spineSide },
      uCreaseAo: { value: creaseAo ? 1 : 0 },
      uTexel: { value: new THREE.Vector2(texel[0], texel[1]) },
      uInk: { value: new THREE.Color(ink) },
      uPaper: { value: new THREE.Color(paper) },
      uLight: { value: light },
      uUvOffset: { value: new THREE.Vector2(uvOffset[0], uvOffset[1]) },
      uUvScale: { value: new THREE.Vector2(uvScale[0], uvScale[1]) },
    },
  });
}
