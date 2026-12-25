// Painterly atmospheric scattering sky dome (Rayleigh/Mie sun disc, god-ray veil,
// drifting layered shader cloud strata & northern aurora ribbons), crystal depth-graded
// caustic water with viaduct pier foam rings & golden sun glitter, plus dynamic weather.

import * as THREE from 'three';
import { BRIDGES, TIME_PRESETS, WATER_LEVEL, WEATHER_MODES, WORLD_SIZE } from './config.js';
import { clamp, createRng, lerp } from './noise-math.js';
import { sampleTerrainHeight } from './world-terrain.js';

const SKY_VERTEX_SHADER = `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_FRAGMENT_SHADER = `
  uniform vec3 uTopColor;
  uniform vec3 uMidColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform float uStarAlpha;
  uniform float uAuroraAlpha;
  uniform float uCloudOpacity;
  uniform float uTime;
  varying vec3 vWorldPos;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  float fbmCloud(vec2 p) {
    float v = 0.0;
    float a = 0.52;
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += a * vnoise2(p);
      p = rot * p * 2.04 + vec2(1.7, -1.2);
      a *= 0.5;
    }
    return v;
  }

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  void main() {
    vec3 dir = normalize(vWorldPos);
    float h = clamp(dir.y, 0.0, 1.0);

    // Three-stop painterly sky gradient (zenith -> azure/violet mid -> golden horizon mist)
    vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.34, h));
    col = mix(col, uTopColor, smoothstep(0.28, 0.85, h));

    // Warm Mie atmospheric scattering, crisp solar disk, and controlled golden veil (never washes out skyline!)
    vec3 sunN = normalize(uSunDir);
    float sunDot = max(dot(dir, sunN), 0.0);
    float wideGlow = pow(sunDot, 3.6) * 0.17;
    float sunHalo = pow(sunDot, 18.0) * 0.25 + pow(sunDot, 92.0) * 0.30;
    float sunDisk = smoothstep(0.9972, 0.9992, sunDot);

    float rayAngle = atan(dir.y - sunN.y, dot(dir.xz, vec2(-sunN.z, sunN.x)));
    float rays = pow(sin(rayAngle * 7.0 + uTime * 0.12) * 0.5 + 0.5, 3.0)
               * pow(sunDot, 7.0) * (1.0 - smoothstep(0.18, 0.52, h));
    col += uSunColor * (wideGlow + sunHalo + rays * 0.14 + sunDisk * 1.22);

    float band = exp(-abs(dir.y) * 14.0) * 0.16;
    col = mix(col, mix(uHorizonColor, uSunColor, 0.28) * 1.04, band);

    // Painterly drifting volumetric cloud strata projected onto sky dome (zero plastic spheres!)
    if (uCloudOpacity > 0.02 && dir.y > 0.03) {
      vec2 skyUv = dir.xz / (dir.y + 0.24);
      vec2 drift = vec2(uTime * 0.011, -uTime * 0.005);
      float cBase = fbmCloud(skyUv * 0.58 + drift);
      float cFine = fbmCloud(skyUv * 1.45 + drift * 1.8 + vec2(cBase * 0.45, -cBase * 0.3));
      float density = smoothstep(0.47, 0.78, cBase * 0.72 + cFine * 0.38);
      // Taper clouds gracefully near the horizon so silhouettes stay crisp
      float horizonFade = smoothstep(0.04, 0.22, dir.y) * (1.0 - smoothstep(0.68, 0.96, dir.y));
      float cloudAlpha = density * horizonFade * uCloudOpacity;

      // Directional rim lighting: silver-gold lit edges facing the sun, soft periwinkle undersides
      float cLit = fbmCloud((skyUv + sunN.xz * 0.08) * 0.6 + drift);
      float selfShadow = clamp(0.55 + (cBase - cLit) * 2.1 + pow(sunDot, 3.0) * 0.45, 0.0, 1.0);
      vec3 cloudShadowCol = mix(uMidColor * 0.88 + vec3(0.14, 0.12, 0.18), uHorizonColor * 0.86, 0.42);
      vec3 cloudBrightCol = mix(vec3(1.0, 0.98, 0.95), uSunColor * 1.15, 0.45 + pow(sunDot, 4.0) * 0.4);
      vec3 cloudCol = mix(cloudShadowCol, cloudBrightCol, smoothstep(0.18, 0.88, selfShadow));
      col = mix(col, cloudCol, clamp(cloudAlpha, 0.0, 0.88));
    }

    // Crisp twinkling stars & flowing emerald-violet aurora ribbons above Frostcrown Peaks
    if (uStarAlpha > 0.02 && dir.y > 0.05) {
      vec3 scaled = dir * 168.0;
      vec3 cell = floor(scaled);
      vec3 local = fract(scaled) - 0.5;
      float rnd = hash31(cell);
      if (rnd > 0.981) {
        float starDisc = 1.0 - smoothstep(0.05, 0.24, length(local));
        float twinkle = 0.65 + 0.35 * sin(uTime * 2.5 + rnd * 120.0);
        col += vec3(0.94, 0.97, 1.0) * starDisc * smoothstep(0.06, 0.32, dir.y) * uStarAlpha * twinkle;
      }
    }

    if (uAuroraAlpha > 0.02 && dir.y > 0.05) {
      float north = smoothstep(0.14, -0.56, dir.z);
      float w1 = sin(dir.x * 4.2 + uTime * 0.22) * 0.045 + cos(dir.x * 8.5) * 0.018;
      float w2 = cos(dir.x * 5.6 - uTime * 0.18) * 0.04 + sin(dir.x * 11.0) * 0.015;
      float y1 = dir.y - (0.22 + w1);
      float y2 = dir.y - (0.35 + w2);
      float c1 = smoothstep(-0.02, 0.025, y1) * exp(-max(y1, 0.0) * 8.2);
      float c2 = smoothstep(-0.02, 0.03, y2) * exp(-max(y2, 0.0) * 7.2);
      float folds = 0.48 + 0.52 * pow(sin(dir.x * 32.0 + sin(dir.x * 7.0) * 2.4 + uTime * 0.4) * 0.5 + 0.5, 1.4);
      vec3 aur1 = mix(vec3(0.14, 1.0, 0.78), vec3(0.24, 0.80, 1.0), clamp(y1 * 5.5, 0.0, 1.0));
      vec3 aur2 = mix(vec3(0.28, 0.88, 0.98), vec3(0.68, 0.38, 1.0), clamp(y2 * 5.0, 0.0, 1.0));
      col += (aur1 * c1 * 1.2 + aur2 * c2 * 0.95) * folds * north * uAuroraAlpha;
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

const WATER_VERTEX_SHADER = `
  uniform float uTime;
  attribute float aDepth;
  attribute float aPierFoam;
  varying vec3 vWorldPos;
  varying float vDepth;
  varying float vPierFoam;

  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    float w1 = sin(wp.x * 0.085 + wp.z * 0.068 + uTime * 1.15);
    float w2 = cos(wp.x * 0.135 - wp.z * 0.115 - uTime * 1.45) * 0.55;
    float shoreCalm = clamp(aDepth * 0.4, 0.12, 1.0);
    float disp = (w1 * 0.18 + w2 * 0.11) * shoreCalm;
    wp.y += disp;
    vWorldPos = wp.xyz;
    vDepth = aDepth;
    vPierFoam = aPierFoam;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

// Crystal stylized coastal sea shader: emerald shallows, jewel-blue depth, animated caustics,
// warm sun-glitter path, dual shore surf rings, and lively viaduct pier wake foam!
const WATER_FRAGMENT_SHADER = `
  uniform float uTime;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uShallowColor;
  uniform vec3 uDeepColor;
  uniform vec3 uSkyTop;
  uniform vec3 uSkyHorizon;
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  varying vec3 vWorldPos;
  varying float vDepth;
  varying float vPierFoam;

  float vhash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(vhash(i), vhash(i + vec2(1.0, 0.0)), f.x),
      mix(vhash(i + vec2(0.0, 1.0)), vhash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }
  float waveHeight(vec2 p, float t) {
    vec2 p1 = mat2(0.86, 0.50, -0.50, 0.86) * (p * 0.18) + vec2(t * 0.42, -t * 0.26);
    vec2 p2 = mat2(0.42, -0.91, 0.91, 0.42) * (p * 0.42) + vec2(-t * 0.58, t * 0.36);
    vec2 p3 = mat2(-0.74, 0.67, -0.67, -0.74) * (p * 0.92) + vec2(t * 0.82, t * 0.54);
    vec2 p4 = mat2(0.62, 0.78, -0.78, 0.62) * (p * 1.65) + vec2(-t * 1.15, t * 0.85);
    float n = vnoise(p1) * 0.40 + vnoise(p2) * 0.28 + vnoise(p3) * 0.20 + vnoise(p4) * 0.12;
    return (n - 0.5) * 1.65;
  }

  void main() {
    float t = uTime;
    vec2 p = vWorldPos.xz;
    float eps = 0.36;
    float h0 = waveHeight(p, t);
    float hx = waveHeight(p + vec2(eps, 0.0), t);
    float hz = waveHeight(p + vec2(0.0, eps), t);
    vec3 normal = normalize(vec3((h0 - hx) * 0.72, 1.0, (h0 - hz) * 0.72));

    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float ndv = max(dot(viewDir, normal), 0.0);
    float fresnel = pow(1.0 - ndv, 3.0);

    // Vivid turquoise shallows & crisp rippled ocean jewel tones (zero muddy grey blur!)
    float depthT = clamp(vDepth / 10.5, 0.0, 1.0);
    float warp = vnoise(p * 0.075 + vec2(t * 0.15, -t * 0.12));
    float cNoise = vnoise(p * 0.36 + vec2(warp * 2.4 + t * 0.34, -warp * 2.1 - t * 0.26));
    float caustic = smoothstep(0.56, 0.86, cNoise);
    float rippleCrest = smoothstep(0.18, 0.62, h0);

    vec3 waterCol = mix(uShallowColor, uDeepColor, clamp(pow(depthT, 0.68) * (0.72 + warp * 0.24), 0.0, 1.0));
    waterCol += vec3(0.20, 0.96, 0.94) * caustic * mix(0.46, 0.16, depthT);
    waterCol *= 0.90 + rippleCrest * 0.22;

    vec3 sunN = normalize(uSunDir);
    float facetLight = clamp(dot(normal, normalize(vec3(sunN.x, 0.74, sunN.z))), 0.0, 1.0);
    waterCol *= 0.88 + facetLight * 0.28;

    vec3 skyReflect = mix(uSkyTop * 1.12, uSkyHorizon * 1.02, 0.42 + fresnel * 0.32);
    vec3 col = mix(waterCol, skyReflect, clamp(fresnel * 0.42 + 0.04, 0.0, 0.52));

    // Crisp sun-glitter sparkles across fine wave crests
    vec3 halfVec = normalize(sunN + viewDir);
    float ndh = max(dot(normal, halfVec), 0.0);
    float specBroad = pow(ndh, 30.0) * 0.52;
    float specSharp = pow(ndh, 145.0) * 2.6;
    float fineGlint = smoothstep(0.70, 0.90, vnoise(p * 1.1 + vec2(t * 0.85, -t * 0.65))) * pow(ndh, 12.0);
    col += uSunColor * (specBroad + specSharp + fineGlint * 1.55);

    // Stylized dual shoreline surf rings + animated bridge-pier wake collars + wave whitecaps
    float shore = clamp(vDepth, 0.0, 3.6);
    float innerFoam = 1.0 - smoothstep(0.0, 0.86, shore + h0 * 0.22);
    float outerBand = smoothstep(0.95, 1.32, shore + sin(t * 2.2 - shore * 2.9 + warp * 4.2) * 0.24)
                    * (1.0 - smoothstep(1.32, 1.95, shore));
    float pierRipple = sin(vPierFoam * 10.0 - t * 3.0 + warp * 2.5) * 0.5 + 0.5;
    float pierRing = smoothstep(0.18, 0.78, vPierFoam) * (0.65 + pierRipple * 0.45);
    float crestSpark = smoothstep(0.42, 0.66, h0) * 0.24;
    float foam = clamp(innerFoam * 0.92 + outerBand * 0.62 + pierRing * 0.92 + crestSpark, 0.0, 0.95);
    col = mix(col, mix(vec3(0.96, 0.99, 1.0), uSunColor, 0.14), foam);

    // Atmospheric distance mist matching terrain aerial perspective
    float camDist = length(cameraPosition - vWorldPos);
    float fogFactor = 1.0 - exp(-pow(camDist * uFogDensity * 0.94, 2.0));
    col = mix(col, uFogColor, clamp(fogFactor, 0.0, 0.92));

    float alpha = mix(0.84, 0.98, clamp(depthT + fresnel * 0.3 + foam * 0.35, 0.0, 1.0));
    gl_FragColor = vec4(col, alpha);
  }
`;

export function createSkyDome(scene, initialPreset) {
  const skyUniforms = {
    uTopColor: { value: new THREE.Color(initialPreset.skyTop) },
    uMidColor: { value: new THREE.Color(initialPreset.skyMid) },
    uHorizonColor: { value: new THREE.Color(initialPreset.skyHorizon) },
    uSunDir: { value: new THREE.Vector3(0.6, 0.3, -0.7).normalize() },
    uSunColor: { value: new THREE.Color(initialPreset.sunColor) },
    uStarAlpha: { value: initialPreset.starAlpha },
    uAuroraAlpha: { value: initialPreset.auroraAlpha },
    uCloudOpacity: { value: 0.78 },
    uTime: { value: 0.0 },
  };
  const skyGeo = new THREE.SphereGeometry(980, 42, 26);
  const skyMat = new THREE.ShaderMaterial({
    vertexShader: SKY_VERTEX_SHADER,
    fragmentShader: SKY_FRAGMENT_SHADER,
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.frustumCulled = false;
  scene.add(skyMesh);
  return { skyMesh, skyUniforms };
}

function collectBridgePierPositions() {
  const piers = [];
  for (const br of BRIDGES) {
    for (let p = 1; p < br.arches; p += 1) {
      const t = p / br.arches;
      piers.push({
        x: lerp(br.start.x, br.end.x, t),
        z: lerp(br.start.z, br.end.z, t),
        r: br.width * 0.75 + 2.4,
      });
    }
  }
  return piers;
}

export function createWaterSurface(scene, initialPreset, sunDir) {
  const waterGeo = new THREE.PlaneGeometry(WORLD_SIZE * 2.15, WORLD_SIZE * 2.15, 192, 192);
  waterGeo.rotateX(-Math.PI / 2);
  const wPos = waterGeo.attributes.position;
  const depthAttr = new Float32Array(wPos.count);
  const pierAttr = new Float32Array(wPos.count);
  const piers = collectBridgePierPositions();

  for (let i = 0; i < wPos.count; i += 1) {
    const wx = wPos.getX(i);
    const wz = wPos.getZ(i);
    const groundY = Math.abs(wx) < WORLD_SIZE * 0.52 && Math.abs(wz) < WORLD_SIZE * 0.52
      ? sampleTerrainHeight(wx, wz)
      : -12;
    depthAttr[i] = Math.max(0.0, WATER_LEVEL - groundY);

    let pFoam = 0;
    for (let p = 0; p < piers.length; p += 1) {
      const d = Math.hypot(wx - piers[p].x, wz - piers[p].z);
      if (d < piers[p].r) {
        pFoam = Math.max(pFoam, 1.0 - d / piers[p].r);
      }
    }
    pierAttr[i] = pFoam;
  }
  waterGeo.setAttribute('aDepth', new THREE.BufferAttribute(depthAttr, 1));
  waterGeo.setAttribute('aPierFoam', new THREE.BufferAttribute(pierAttr, 1));

  const waterUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: sunDir.clone() },
    uSunColor: { value: new THREE.Color(initialPreset.sunColor) },
    uShallowColor: { value: new THREE.Color(initialPreset.waterShallow) },
    uDeepColor: { value: new THREE.Color(initialPreset.waterDeep) },
    uSkyTop: { value: new THREE.Color(initialPreset.skyTop) },
    uSkyHorizon: { value: new THREE.Color(initialPreset.skyHorizon) },
    uFogColor: { value: new THREE.Color(initialPreset.fogColor) },
    uFogDensity: { value: initialPreset.fogDensity },
  };
  const waterMat = new THREE.ShaderMaterial({
    vertexShader: WATER_VERTEX_SHADER,
    fragmentShader: WATER_FRAGMENT_SHADER,
    uniforms: waterUniforms,
    transparent: true,
    depthWrite: false,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = WATER_LEVEL;
  waterMesh.renderOrder = 2;
  scene.add(waterMesh);
  return { waterMesh, waterUniforms };
}

export function createAtmosphereAndWater(scene) {
  const defaultPreset = TIME_PRESETS[0]; // Golden Horizon first-frame impact!
  const fog = new THREE.FogExp2(defaultPreset.fogColor, defaultPreset.fogDensity);
  scene.fog = fog;

  const sunLight = new THREE.DirectionalLight(defaultPreset.sunColor, defaultPreset.sunIntensity);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.camera.near = 20;
  sunLight.shadow.camera.far = 480;
  const shadowHalf = 165;
  sunLight.shadow.camera.left = -shadowHalf;
  sunLight.shadow.camera.right = shadowHalf;
  sunLight.shadow.camera.top = shadowHalf;
  sunLight.shadow.camera.bottom = -shadowHalf;
  sunLight.shadow.bias = -0.00042;
  sunLight.shadow.normalBias = 0.045;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const hemiLight = new THREE.HemisphereLight(defaultPreset.hemiSky, defaultPreset.hemiGround, defaultPreset.hemiIntensity);
  scene.add(hemiLight);

  // Cool sky bounce light opposite the sun so shadowed cliffs glow with rich cerulean atmosphere
  const fillLight = new THREE.DirectionalLight(0x7db8ff, 0.58);
  fillLight.position.set(-140, 80, 150);
  scene.add(fillLight);

  const { skyMesh, skyUniforms } = createSkyDome(scene, defaultPreset);
  const { waterUniforms } = createWaterSurface(scene, defaultPreset, skyUniforms.uSunDir.value);

  // Drizzle rain streaks (visible in Misty Drizzle weather)
  const rng = createRng(5519);
  const rainCount = 720;
  const rainPos = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i += 1) {
    rainPos[i * 3] = (rng() - 0.5) * 140;
    rainPos[i * 3 + 1] = rng() * 65;
    rainPos[i * 3 + 2] = (rng() - 0.5) * 140;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.PointsMaterial({
    color: 0xd6eeff,
    size: 0.44,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  const rainPoints = new THREE.Points(rainGeo, rainMat);
  rainPoints.visible = false;
  scene.add(rainPoints);

  let presetIndex = 0;
  let weatherIndex = 0;
  let clockHour = TIME_PRESETS[0].hour;
  let cycleRunning = true;
  let lampGlowIntensity = TIME_PRESETS[0].lampGlow;

  const tmpTop = new THREE.Color();
  const tmpMid = new THREE.Color();
  const tmpHor = new THREE.Color();
  const tmpSun = new THREE.Color();
  const tmpHemiSky = new THREE.Color();
  const tmpHemiGnd = new THREE.Color();
  const tmpFog = new THREE.Color();
  const tmpShal = new THREE.Color();
  const tmpDeep = new THREE.Color();

  function applyBlendedPreset(a, b, t) {
    const weather = WEATHER_MODES[weatherIndex];
    tmpTop.setHex(a.skyTop).lerp(new THREE.Color(b.skyTop), t);
    tmpMid.setHex(a.skyMid).lerp(new THREE.Color(b.skyMid), t);
    tmpHor.setHex(a.skyHorizon).lerp(new THREE.Color(b.skyHorizon), t);
    tmpSun.setHex(a.sunColor).lerp(new THREE.Color(b.sunColor), t);
    tmpHemiSky.setHex(a.hemiSky).lerp(new THREE.Color(b.hemiSky), t);
    tmpHemiGnd.setHex(a.hemiGround).lerp(new THREE.Color(b.hemiGround), t);
    tmpFog.setHex(a.fogColor).lerp(new THREE.Color(b.fogColor), t);
    tmpShal.setHex(a.waterShallow).lerp(new THREE.Color(b.waterShallow), t);
    tmpDeep.setHex(a.waterDeep).lerp(new THREE.Color(b.waterDeep), t);

    const az = lerp(a.sunAzimuth, b.sunAzimuth, t);
    const el = lerp(a.sunElevation, b.sunElevation, t);
    const sunDir = new THREE.Vector3(
      Math.cos(el) * Math.sin(az),
      Math.sin(el),
      Math.cos(el) * Math.cos(az),
    ).normalize();

    skyUniforms.uTopColor.value.copy(tmpTop);
    skyUniforms.uMidColor.value.copy(tmpMid);
    skyUniforms.uHorizonColor.value.copy(tmpHor);
    skyUniforms.uSunDir.value.copy(sunDir);
    skyUniforms.uSunColor.value.copy(tmpSun);
    skyUniforms.uStarAlpha.value = lerp(a.starAlpha, b.starAlpha, t);
    skyUniforms.uAuroraAlpha.value = lerp(a.auroraAlpha, b.auroraAlpha, t);
    skyUniforms.uCloudOpacity.value = lerp(a.auroraAlpha, b.auroraAlpha, t) > 0.65 ? 0.16 : 0.78;

    const fogD = lerp(a.fogDensity, b.fogDensity, t) * weather.fogBoost;
    fog.color.copy(tmpFog);
    fog.density = fogD;

    sunLight.color.copy(tmpSun);
    sunLight.intensity = lerp(a.sunIntensity, b.sunIntensity, t) * (weather.id === 'mist' ? 0.8 : 1.0);
    hemiLight.color.copy(tmpHemiSky);
    hemiLight.groundColor.copy(tmpHemiGnd);
    hemiLight.intensity = lerp(a.hemiIntensity, b.hemiIntensity, t);
    fillLight.color.copy(tmpHemiSky);
    fillLight.intensity = lerp(a.starAlpha, b.starAlpha, t) > 0.5 ? 0.68 : 0.56;

    waterUniforms.uSunDir.value.copy(sunDir);
    waterUniforms.uSunColor.value.copy(tmpSun);
    waterUniforms.uShallowColor.value.copy(tmpShal);
    waterUniforms.uDeepColor.value.copy(tmpDeep);
    waterUniforms.uSkyTop.value.copy(tmpTop);
    waterUniforms.uSkyHorizon.value.copy(tmpHor);
    waterUniforms.uFogColor.value.copy(tmpFog);
    waterUniforms.uFogDensity.value = fogD;

    lampGlowIntensity = lerp(a.lampGlow, b.lampGlow, t);
    rainPoints.visible = weather.rainCount > 0;
  }

  function setTimePreset(indexOrId) {
    const idx = typeof indexOrId === 'number'
      ? ((indexOrId % TIME_PRESETS.length) + TIME_PRESETS.length) % TIME_PRESETS.length
      : Math.max(0, TIME_PRESETS.findIndex((p) => p.id === indexOrId));
    presetIndex = idx;
    clockHour = TIME_PRESETS[idx].hour;
    applyBlendedPreset(TIME_PRESETS[idx], TIME_PRESETS[idx], 0);
  }

  function cycleTimePreset() {
    setTimePreset(presetIndex + 1);
    return TIME_PRESETS[presetIndex];
  }

  function setWeather(indexOrId) {
    const idx = typeof indexOrId === 'number'
      ? ((indexOrId % WEATHER_MODES.length) + WEATHER_MODES.length) % WEATHER_MODES.length
      : Math.max(0, WEATHER_MODES.findIndex((w) => w.id === indexOrId));
    weatherIndex = idx;
    applyBlendedPreset(TIME_PRESETS[presetIndex], TIME_PRESETS[presetIndex], 0);
    return WEATHER_MODES[weatherIndex];
  }

  function cycleWeather() {
    return setWeather(weatherIndex + 1);
  }

  function update(dt, elapsed, focusPos) {
    skyUniforms.uTime.value = elapsed;
    waterUniforms.uTime.value = elapsed;

    if (cycleRunning) {
      // Smooth perceptible living-sky cycle (~1 game hour every 8 seconds)
      clockHour = (clockHour + dt * 0.12) % 24;
      const ordered = [TIME_PRESETS[1], TIME_PRESETS[2], TIME_PRESETS[0], TIME_PRESETS[3]];
      let a = ordered[ordered.length - 1];
      let b = ordered[0];
      let span = (b.hour + 24) - a.hour;
      let offset = (clockHour - a.hour + 24) % 24;
      for (let i = 0; i < ordered.length - 1; i += 1) {
        if (clockHour >= ordered[i].hour && clockHour <= ordered[i + 1].hour) {
          a = ordered[i];
          b = ordered[i + 1];
          span = b.hour - a.hour;
          offset = clockHour - a.hour;
          presetIndex = TIME_PRESETS.indexOf(a);
          break;
        }
      }
      applyBlendedPreset(a, b, clamp(offset / Math.max(0.1, span), 0, 1));
    }

    const sDir = skyUniforms.uSunDir.value;
    const fx = Math.round(focusPos.x / 4) * 4;
    const fz = Math.round(focusPos.z / 4) * 4;
    sunLight.target.position.set(fx, focusPos.y, fz);
    sunLight.position.set(fx + sDir.x * 230, focusPos.y + sDir.y * 230, fz + sDir.z * 230);
    sunLight.target.updateMatrixWorld();

    skyMesh.position.set(focusPos.x, 0, focusPos.z);

    if (rainPoints.visible) {
      rainPoints.position.set(focusPos.x, focusPos.y, focusPos.z);
      const arr = rainGeo.attributes.position.array;
      for (let i = 0; i < rainCount; i += 1) {
        arr[i * 3 + 1] -= 42 * dt;
        arr[i * 3] -= 5 * dt;
        if (arr[i * 3 + 1] < -5) {
          arr[i * 3 + 1] = 60;
          arr[i * 3] = (Math.sin(i * 12.9898 + elapsed) * 0.5) * 140;
        }
      }
      rainGeo.attributes.position.needsUpdate = true;
    }
  }

  function formatClock() {
    const h = Math.floor(clockHour);
    const m = Math.floor((clockHour - h) * 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  setTimePreset(0);

  return {
    update,
    setTimePreset,
    cycleTimePreset,
    setWeather,
    cycleWeather,
    setCycleRunning(val) { cycleRunning = Boolean(val); },
    getTimeLabel: () => TIME_PRESETS[presetIndex].label,
    getWeatherLabel: () => WEATHER_MODES[weatherIndex].label,
    getClockText: formatClock,
    getLampGlow: () => lampGlowIntensity,
    getSunDir: () => skyUniforms.uSunDir.value,
  };
}
