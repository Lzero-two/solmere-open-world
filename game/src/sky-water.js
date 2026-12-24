// Atmospheric scattering sky dome with northern aurora curtains, luminous stylized clouds,
// multi-directional turquoise caustic water shader, and dynamic day/night + weather rig.

import * as THREE from 'three';
import { TIME_PRESETS, WATER_LEVEL, WEATHER_MODES, WORLD_SIZE } from './config.js';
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
  uniform vec3 uHorizonColor;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform float uStarAlpha;
  uniform float uAuroraAlpha;
  uniform float uTime;
  varying vec3 vWorldPos;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  void main() {
    vec3 dir = normalize(vWorldPos);
    float h = clamp(dir.y, 0.0, 1.0);
    float horizonCurve = pow(1.0 - h, 2.2);
    vec3 col = mix(uTopColor, uHorizonColor, horizonCurve);

    // Twilight violet mid-sky bridge so dusk stays cobalt-violet-gold instead of muddy brown
    float duskBand = smoothstep(0.05, 0.32, h) * (1.0 - smoothstep(0.32, 0.72, h)) * uAuroraAlpha;
    col = mix(col, vec3(0.32, 0.22, 0.52), duskBand * 0.42);

    // Warm Mie scattering sun halo & crisp solar disk
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    float sunHalo = pow(sunDot, 10.0) * 0.36 + pow(sunDot, 48.0) * 0.45;
    float sunDisk = smoothstep(0.9962, 0.9988, sunDot);
    col += uSunColor * (sunHalo + sunDisk * 1.75);

    // Soft bright atmospheric mist right along horizon
    float band = exp(-abs(dir.y) * 16.0) * 0.16;
    col = mix(col, uHorizonColor * 1.08, band);

    // Crisp stars & vivid flowing northern aurora ribbon above Frostcrown Peaks
    if (uStarAlpha > 0.02 && dir.y > 0.04) {
      vec3 scaled = dir * 168.0;
      vec3 cell = floor(scaled);
      vec3 local = fract(scaled) - 0.5;
      float rnd = hash31(cell);
      if (rnd > 0.982) {
        float starDisc = 1.0 - smoothstep(0.05, 0.24, length(local));
        float twinkle = 0.65 + 0.35 * sin(uTime * 2.5 + rnd * 120.0);
        col += vec3(0.92, 0.96, 1.0) * starDisc * smoothstep(0.06, 0.32, dir.y) * uStarAlpha * twinkle;
      }
    }

    if (uAuroraAlpha > 0.02 && dir.y > 0.05) {
      // Flowing silk-curtain northern aurora ribbons with vertical shimmering folds
      float north = smoothstep(0.12, -0.58, dir.z);
      float w1 = sin(dir.x * 4.2 + uTime * 0.22) * 0.045 + cos(dir.x * 8.5) * 0.018;
      float w2 = cos(dir.x * 5.6 - uTime * 0.18) * 0.04 + sin(dir.x * 11.0) * 0.015;
      float y1 = dir.y - (0.23 + w1);
      float y2 = dir.y - (0.35 + w2);
      // Sharp glowing lower curtain edge tapering gracefully upward like true polar aurora
      float c1 = smoothstep(-0.02, 0.025, y1) * exp(-max(y1, 0.0) * 8.5);
      float c2 = smoothstep(-0.02, 0.03, y2) * exp(-max(y2, 0.0) * 7.5);
      float folds = 0.48 + 0.52 * pow(sin(dir.x * 32.0 + sin(dir.x * 7.0) * 2.4 + uTime * 0.4) * 0.5 + 0.5, 1.4);
      vec3 aur1 = mix(vec3(0.14, 1.0, 0.76), vec3(0.24, 0.78, 1.0), clamp(y1 * 5.5, 0.0, 1.0));
      vec3 aur2 = mix(vec3(0.28, 0.88, 0.96), vec3(0.66, 0.36, 1.0), clamp(y2 * 5.0, 0.0, 1.0));
      col += (aur1 * c1 * 1.15 + aur2 * c2 * 0.9) * folds * north * uAuroraAlpha;
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

const WATER_VERTEX_SHADER = `
  uniform float uTime;
  attribute float aDepth;
  varying vec3 vWorldPos;
  varying float vDepth;
  varying float vWave;

  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    float w1 = sin(wp.x * 0.09 + wp.z * 0.07 + uTime * 1.15);
    float w2 = cos(wp.x * 0.14 - wp.z * 0.12 - uTime * 1.45) * 0.55;
    float shoreCalm = clamp(aDepth * 0.38, 0.12, 1.0);
    float disp = (w1 * 0.16 + w2 * 0.10) * shoreCalm;
    wp.y += disp;
    vWorldPos = wp.xyz;
    vDepth = aDepth;
    vWave = disp;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

// High-frequency non-orthogonal multi-wave normal water shader with turquoise shallows,
// animated caustic mesh, crisp jewel-blue depth, golden sun glints, and stylized dual shore foam.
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
  varying float vWave;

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
    // Organic non-periodic rotated wave octaves (eliminates checkerboard grid completely!)
    vec2 p1 = mat2(0.86, 0.50, -0.50, 0.86) * (p * 0.14) + vec2(t * 0.35, -t * 0.22);
    vec2 p2 = mat2(0.42, -0.91, 0.91, 0.42) * (p * 0.29) + vec2(-t * 0.48, t * 0.31);
    vec2 p3 = mat2(-0.74, 0.67, -0.67, -0.74) * (p * 0.56) + vec2(t * 0.65, t * 0.44);
    float n = vnoise(p1) * 0.52 + vnoise(p2) * 0.32 + vnoise(p3) * 0.16;
    return (n - 0.5) * 1.45;
  }

  void main() {
    float t = uTime;
    vec2 p = vWorldPos.xz;
    float eps = 0.55;
    float h0 = waveHeight(p, t);
    float hx = waveHeight(p + vec2(eps, 0.0), t);
    float hz = waveHeight(p + vec2(0.0, eps), t);
    vec3 normal = normalize(vec3((h0 - hx) * 0.42, 1.0, (h0 - hz) * 0.42));

    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float ndv = max(dot(viewDir, normal), 0.0);
    float fresnel = pow(1.0 - ndv, 3.2);

    // Organic turquoise-to-sapphire water color gradient + natural domain-warped caustics
    float depthT = clamp(vDepth / 11.5, 0.0, 1.0);
    float warp = vnoise(p * 0.055 + vec2(t * 0.12, -t * 0.09));
    float cNoise = vnoise(p * 0.22 + vec2(warp * 2.4 + t * 0.3, -warp * 2.1 - t * 0.24));
    float caustic = smoothstep(0.56, 0.88, cNoise);

    vec3 waterCol = mix(uShallowColor, uDeepColor, clamp(pow(depthT, 0.68) * (0.76 + warp * 0.26), 0.0, 1.0));
    waterCol += vec3(0.22, 0.92, 0.9) * caustic * mix(0.38, 0.12, depthT);

    // Rich directional ripple shading & vivid sky reflection
    vec3 sunN = normalize(uSunDir);
    float facetLight = clamp(dot(normal, normalize(vec3(sunN.x, 0.78, sunN.z))), 0.0, 1.0);
    waterCol *= 0.88 + facetLight * 0.28;

    vec3 skyReflect = mix(uSkyTop * 1.22, uSkyHorizon * 1.04, 0.4);
    vec3 col = mix(waterCol, skyReflect, clamp(fresnel * 0.5 + 0.05, 0.0, 0.56));

    // Organic golden sun sparkles across smooth wave slopes (zero grid dots)
    vec3 halfVec = normalize(sunN + viewDir);
    float specBroad = pow(max(dot(normal, halfVec), 0.0), 36.0) * 0.46;
    float specSharp = pow(max(dot(normal, halfVec), 0.0), 150.0) * 2.35;
    float fineGlint = smoothstep(0.76, 0.94, vnoise(p * 0.65 + vec2(t * 0.7, -t * 0.55))) * pow(max(dot(normal, halfVec), 0.0), 14.0);
    col += uSunColor * (specBroad + specSharp + fineGlint * 1.15);

    // Stylized dual shoreline surf rings + soft organic whitecap highlights
    float shore = clamp(vDepth, 0.0, 3.2);
    float innerFoam = 1.0 - smoothstep(0.0, 0.78, shore + h0 * 0.18);
    float outerBand = smoothstep(0.9, 1.25, shore + sin(t * 2.1 - shore * 3.0 + warp * 4.0) * 0.22)
                    * (1.0 - smoothstep(1.25, 1.8, shore));
    float crestSpark = smoothstep(0.46, 0.68, h0) * 0.14;
    float foam = clamp(innerFoam * 0.88 + outerBand * 0.56 + crestSpark, 0.0, 0.92);
    col = mix(col, vec3(0.96, 0.99, 1.0), foam);

    // Distance aerial perspective matching terrain fog
    float camDist = length(cameraPosition - vWorldPos);
    float fogFactor = 1.0 - exp(-pow(camDist * uFogDensity * 0.92, 2.0));
    col = mix(col, uFogColor, clamp(fogFactor, 0.0, 0.92));

    float alpha = mix(0.84, 0.97, clamp(depthT + fresnel * 0.28 + foam * 0.3, 0.0, 1.0));
    gl_FragColor = vec4(col, alpha);
  }
`;

export function createSkyDome(scene, initialPreset) {
  const skyUniforms = {
    uTopColor: { value: new THREE.Color(initialPreset.skyTop) },
    uHorizonColor: { value: new THREE.Color(initialPreset.skyHorizon) },
    uSunDir: { value: new THREE.Vector3(-0.4, 0.55, -0.7).normalize() },
    uSunColor: { value: new THREE.Color(initialPreset.sunColor) },
    uStarAlpha: { value: initialPreset.starAlpha },
    uAuroraAlpha: { value: initialPreset.auroraAlpha },
    uTime: { value: 0.0 },
  };
  const skyGeo = new THREE.SphereGeometry(980, 36, 22);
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

export function buildVolumetricClouds(scene) {
  const cloudsGroup = new THREE.Group();
  // Custom sunlit-top / sky-blue-bottom cloud shader (eliminates gray pebble bottoms completely)
  const cloudUniforms = {
    uTopCol: { value: new THREE.Color(0xffffff) },
    uBotCol: { value: new THREE.Color(0xc4e3fa) },
    uOpacity: { value: 0.86 },
  };
  const cloudMat = new THREE.ShaderMaterial({
    uniforms: cloudUniforms,
    vertexShader: `
      varying vec3 vNormalW;
      void main() {
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTopCol;
      uniform vec3 uBotCol;
      uniform float uOpacity;
      varying vec3 vNormalW;
      void main() {
        float up = clamp(vNormalW.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(uBotCol, uTopCol, smoothstep(0.18, 0.82, up));
        gl_FragColor = vec4(col, uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
    fog: false,
  });
  const puffGeo = new THREE.SphereGeometry(1, 12, 9);
  const rng = createRng(9027);
  const cloudUnits = [];
  for (let i = 0; i < 20; i += 1) {
    const cluster = new THREE.Group();
    const puffs = 5 + Math.floor(rng() * 3);
    for (let p = 0; p < puffs; p += 1) {
      const m = new THREE.Mesh(puffGeo, cloudMat);
      const t = p / (puffs - 1) - 0.5;
      const bell = 1.0 - Math.abs(t) * 0.58;
      const s = (10 + rng() * 11) * bell;
      m.scale.set(s * 1.65, s * (0.42 + bell * 0.2), s * 1.05);
      m.position.set(t * 36 + (rng() - 0.5) * 5, bell * 3.4 + (rng() - 0.5) * 1.2, (rng() - 0.5) * 8);
      cluster.add(m);
    }
    const cx = (rng() - 0.5) * 780;
    const cy = 188 + rng() * 52;
    const cz = (rng() - 0.5) * 780;
    cluster.position.set(cx, cy, cz);
    cloudsGroup.add(cluster);
    cloudUnits.push({ group: cluster, speed: 1.2 + rng() * 1.6 });
  }
  // Distant scenic cumulus accents framing the northern & eastern blue sky without touching screen edges
  const heroClouds = [
    [-75, 136, -360],
    [165, 138, -260],
    [300, 134, -95],
  ];
  for (const [hx, hy, hz] of heroClouds) {
    const cluster = new THREE.Group();
    for (let p = 0; p < 6; p += 1) {
      const m = new THREE.Mesh(puffGeo, cloudMat);
      const t = p / 5 - 0.5;
      const bell = 1.0 - Math.abs(t) * 0.55;
      const s = (12 + (p % 2) * 3.5) * bell;
      m.scale.set(s * 1.75, s * (0.44 + bell * 0.18), s * 1.1);
      m.position.set(t * 42, bell * 3.8, (p % 3 - 1) * 4);
      cluster.add(m);
    }
    cluster.position.set(hx, hy, hz);
    cloudsGroup.add(cluster);
    cloudUnits.push({ group: cluster, speed: 1.4 });
  }
  scene.add(cloudsGroup);
  return { cloudsGroup, cloudUniforms, cloudUnits };
}

export function createWaterSurface(scene, initialPreset, sunDir) {
  const waterGeo = new THREE.PlaneGeometry(WORLD_SIZE * 2.15, WORLD_SIZE * 2.15, 168, 168);
  waterGeo.rotateX(-Math.PI / 2);
  const wPos = waterGeo.attributes.position;
  const depthAttr = new Float32Array(wPos.count);
  for (let i = 0; i < wPos.count; i += 1) {
    const wx = wPos.getX(i);
    const wz = wPos.getZ(i);
    const groundY = Math.abs(wx) < WORLD_SIZE * 0.52 && Math.abs(wz) < WORLD_SIZE * 0.52
      ? sampleTerrainHeight(wx, wz)
      : -12;
    depthAttr[i] = Math.max(0.0, WATER_LEVEL - groundY);
  }
  waterGeo.setAttribute('aDepth', new THREE.BufferAttribute(depthAttr, 1));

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
  const defaultPreset = TIME_PRESETS[1];
  const fog = new THREE.FogExp2(defaultPreset.fogColor, defaultPreset.fogDensity);
  scene.fog = fog;

  const sunLight = new THREE.DirectionalLight(defaultPreset.sunColor, defaultPreset.sunIntensity);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.camera.near = 20;
  sunLight.shadow.camera.far = 440;
  const shadowHalf = 155;
  sunLight.shadow.camera.left = -shadowHalf;
  sunLight.shadow.camera.right = shadowHalf;
  sunLight.shadow.camera.top = shadowHalf;
  sunLight.shadow.camera.bottom = -shadowHalf;
  sunLight.shadow.bias = -0.00042;
  sunLight.shadow.normalBias = 0.04;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const hemiLight = new THREE.HemisphereLight(defaultPreset.hemiSky, defaultPreset.hemiGround, defaultPreset.hemiIntensity);
  scene.add(hemiLight);

  // Subtle cool-blue sky bounce fill so shadowed cliff faces never collapse to pitch black
  const fillLight = new THREE.DirectionalLight(0x88c4ff, 0.52);
  fillLight.position.set(140, 85, 160);
  scene.add(fillLight);

  const { skyMesh, skyUniforms } = createSkyDome(scene, defaultPreset);
  const { cloudUniforms, cloudUnits } = buildVolumetricClouds(scene);
  const { waterUniforms } = createWaterSurface(scene, defaultPreset, skyUniforms.uSunDir.value);

  // Drizzle rain streaks (visible in Misty Drizzle weather)
  const rng = createRng(5519);
  const rainCount = 650;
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
    opacity: 0.5,
    depthWrite: false,
  });
  const rainPoints = new THREE.Points(rainGeo, rainMat);
  rainPoints.visible = false;
  scene.add(rainPoints);

  let presetIndex = 1;
  let weatherIndex = 0;
  let clockHour = TIME_PRESETS[1].hour;
  let cycleRunning = true;
  let lampGlowIntensity = TIME_PRESETS[1].lampGlow;

  const tmpTop = new THREE.Color();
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
    skyUniforms.uHorizonColor.value.copy(tmpHor);
    skyUniforms.uSunDir.value.copy(sunDir);
    skyUniforms.uSunColor.value.copy(tmpSun);
    skyUniforms.uStarAlpha.value = lerp(a.starAlpha, b.starAlpha, t);
    skyUniforms.uAuroraAlpha.value = lerp(a.auroraAlpha, b.auroraAlpha, t);

    const fogD = lerp(a.fogDensity, b.fogDensity, t) * weather.fogBoost;
    fog.color.copy(tmpFog);
    fog.density = fogD;

    sunLight.color.copy(tmpSun);
    sunLight.intensity = lerp(a.sunIntensity, b.sunIntensity, t) * (weather.id === 'mist' ? 0.8 : 1.0);
    hemiLight.color.copy(tmpHemiSky);
    hemiLight.groundColor.copy(tmpHemiGnd);
    hemiLight.intensity = lerp(a.hemiIntensity, b.hemiIntensity, t);
    fillLight.color.copy(tmpHemiSky);
    fillLight.intensity = lerp(a.starAlpha, b.starAlpha, t) > 0.5 ? 0.62 : 0.48;

    waterUniforms.uSunDir.value.copy(sunDir);
    waterUniforms.uSunColor.value.copy(tmpSun);
    waterUniforms.uShallowColor.value.copy(tmpShal);
    waterUniforms.uDeepColor.value.copy(tmpDeep);
    waterUniforms.uSkyTop.value.copy(tmpTop);
    waterUniforms.uSkyHorizon.value.copy(tmpHor);
    waterUniforms.uFogColor.value.copy(tmpFog);
    waterUniforms.uFogDensity.value = fogD;

    const isNight = lerp(a.starAlpha, b.starAlpha, t) > 0.45;
    cloudUniforms.uTopCol.value.copy(isNight ? new THREE.Color(0x9cb4e0) : new THREE.Color(0xffffff));
    cloudUniforms.uBotCol.value.copy(isNight ? tmpTop : new THREE.Color(0xffffff).lerp(tmpHor, 0.34));
    cloudUniforms.uOpacity.value = isNight ? 0.0 : 0.88;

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
      clockHour = (clockHour + dt * 0.035) % 24;
      let a = TIME_PRESETS[TIME_PRESETS.length - 1];
      let b = TIME_PRESETS[0];
      let span = (b.hour + 24) - a.hour;
      let offset = (clockHour - a.hour + 24) % 24;
      for (let i = 0; i < TIME_PRESETS.length - 1; i += 1) {
        if (clockHour >= TIME_PRESETS[i].hour && clockHour <= TIME_PRESETS[i + 1].hour) {
          a = TIME_PRESETS[i];
          b = TIME_PRESETS[i + 1];
          span = b.hour - a.hour;
          offset = clockHour - a.hour;
          presetIndex = i;
          break;
        }
      }
      applyBlendedPreset(a, b, clamp(offset / Math.max(0.1, span), 0, 1));
    }

    const sDir = skyUniforms.uSunDir.value;
    const fx = Math.round(focusPos.x / 4) * 4;
    const fz = Math.round(focusPos.z / 4) * 4;
    sunLight.target.position.set(fx, focusPos.y, fz);
    sunLight.position.set(fx + sDir.x * 220, focusPos.y + sDir.y * 220, fz + sDir.z * 220);
    sunLight.target.updateMatrixWorld();

    skyMesh.position.set(focusPos.x, 0, focusPos.z);

    const windMul = WEATHER_MODES[weatherIndex].windScale;
    for (let i = 0; i < cloudUnits.length; i += 1) {
      const c = cloudUnits[i];
      c.group.position.x += c.speed * windMul * dt;
      if (c.group.position.x > 410) c.group.position.x = -410;
    }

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

  setTimePreset(1);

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
