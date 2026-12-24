// Atmospheric scattering sky dome, stylized clouds, sun/moon/stars,
// dynamic wave-and-shoreline Mirrormere water shader, and day/night + weather controller.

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
    float horizonCurve = pow(1.0 - h, 2.35);
    vec3 col = mix(uTopColor, uHorizonColor, horizonCurve);

    // Subtle warm/cool Mie scattering glow around sun/moon
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    float sunHalo = pow(sunDot, 12.0) * 0.42;
    float sunDisk = smoothstep(0.9965, 0.9988, sunDot);
    col += uSunColor * (sunHalo + sunDisk * 1.65);

    // Subtle horizon mist band
    float band = exp(-abs(dir.y) * 14.0) * 0.18;
    col = mix(col, uHorizonColor * 1.08, band);

    // Crisp circular twilight stars and subtle northern aurora above Frostcrown Peaks
    if (uStarAlpha > 0.02 && dir.y > 0.05) {
      vec3 scaled = dir * 160.0;
      vec3 cell = floor(scaled);
      vec3 local = fract(scaled) - 0.5;
      float rnd = hash31(cell);
      if (rnd > 0.986) {
        float distFromCenter = length(local);
        float starDisc = 1.0 - smoothstep(0.06, 0.24, distFromCenter);
        float twinkle = 0.65 + 0.35 * sin(uTime * 2.5 + rnd * 120.0);
        col += vec3(0.9, 0.95, 1.0) * starDisc * smoothstep(0.08, 0.35, dir.y) * uStarAlpha * twinkle;
      }
      // Faint aurora ribbon in the northern sky above Frostcrown Peaks
      float northness = smoothstep(-0.2, -0.85, dir.z) * smoothstep(0.08, 0.45, dir.y) * (1.0 - smoothstep(0.45, 0.78, dir.y));
      float wave = sin(dir.x * 7.5 + uTime * 0.35 + sin(dir.y * 9.0) * 1.4) * 0.5 + 0.5;
      vec3 aurora = mix(vec3(0.18, 0.85, 0.68), vec3(0.48, 0.42, 0.96), wave);
      col += aurora * northness * wave * uStarAlpha * 0.32;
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
    float w1 = sin(wp.x * 0.11 + uTime * 1.25) * cos(wp.z * 0.09 - uTime * 0.95);
    float w2 = sin((wp.x * 0.18 - wp.z * 0.15) + uTime * 1.65) * 0.55;
    float shoreCalm = clamp(aDepth * 0.35, 0.15, 1.0);
    float disp = (w1 * 0.22 + w2 * 0.14) * shoreCalm;
    wp.y += disp;
    vWorldPos = wp.xyz;
    vDepth = aDepth;
    vWave = disp;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const WATER_FRAGMENT_SHADER = `
  uniform float uTime;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uShallowColor;
  uniform vec3 uDeepColor;
  uniform vec3 uSkyHorizon;
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  varying vec3 vWorldPos;
  varying float vDepth;
  varying float vWave;

  void main() {
    // Rich multi-layered animated wave normals for lively liquid reflections
    float t = uTime;
    float nx = cos(vWorldPos.x * 0.22 + t * 1.6) * 0.16
             + cos((vWorldPos.x * 0.34 - vWorldPos.z * 0.29) - t * 2.1) * 0.11
             + sin((vWorldPos.x * 0.58 + vWorldPos.z * 0.44) + t * 2.7) * 0.06;
    float nz = sin(vWorldPos.z * 0.20 - t * 1.4) * 0.16
             + sin((vWorldPos.x * 0.31 + vWorldPos.z * 0.36) + t * 1.9) * 0.11
             + cos((vWorldPos.x * 0.46 - vWorldPos.z * 0.55) - t * 2.4) * 0.06;
    vec3 normal = normalize(vec3(-nx, 1.0, -nz));

    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), 2.8);

    // Subtle animated turquoise caustic shimmer in shallow water
    float rippleBand = sin(vWorldPos.x * 0.28 + sin(vWorldPos.z * 0.24 + t) * 1.8 + t * 1.5) * 0.5 + 0.5;
    float depthT = clamp(vDepth / 7.5, 0.0, 1.0);
    vec3 baseCol = mix(uShallowColor * (0.94 + rippleBand * 0.16), uDeepColor, pow(depthT, 0.62));

    // Crisp sky reflection blend (keeps vibrant azure water even at low angles)
    vec3 col = mix(baseCol, uSkyHorizon * 1.06, clamp(fresnel * 0.62 + 0.08, 0.0, 0.72));

    // Sunlit sparkle glints across wave facets
    vec3 halfVec = normalize(normalize(uSunDir) + viewDir);
    float specBroad = pow(max(dot(normal, halfVec), 0.0), 32.0) * 0.5;
    float specSharp = pow(max(dot(normal, halfVec), 0.0), 160.0) * 1.6;
    col += uSunColor * (specBroad + specSharp);

    // Animated shoreline surf foam ring + delicate sunlit wave crests
    float shoreDist = clamp(vDepth, 0.0, 3.2);
    float foamPulse = sin(shoreDist * 7.0 - t * 2.4 + vWorldPos.x * 0.18 + vWorldPos.z * 0.14) * 0.5 + 0.5;
    float foamEdge = (1.0 - smoothstep(0.0, 1.65, shoreDist)) * (0.55 + 0.45 * foamPulse);
    float crestFoam = smoothstep(0.14, 0.28, vWave + rippleBand * 0.08) * 0.24;
    col = mix(col, vec3(0.96, 0.99, 1.0), clamp(foamEdge + crestFoam, 0.0, 0.88));

    // Exponential squared fog matching scene.fog
    float camDist = length(cameraPosition - vWorldPos);
    float fogFactor = 1.0 - exp(-pow(camDist * uFogDensity, 2.0));
    col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

    float alpha = mix(0.78, 0.95, clamp(depthT + fresnel * 0.35, 0.0, 1.0));
    gl_FragColor = vec4(col, alpha);
  }
`;

export function createAtmosphereAndWater(scene) {
  // Exponential aerial perspective fog
  const fog = new THREE.FogExp2(TIME_PRESETS[1].fogColor, TIME_PRESETS[1].fogDensity);
  scene.fog = fog;

  // Lighting rig: directional sun with high-res shadow frustum + hemisphere sky/ground + subtle fill
  const sunLight = new THREE.DirectionalLight(0xffe4b3, 2.4);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.camera.near = 20;
  sunLight.shadow.camera.far = 420;
  const shadowHalf = 145;
  sunLight.shadow.camera.left = -shadowHalf;
  sunLight.shadow.camera.right = shadowHalf;
  sunLight.shadow.camera.top = shadowHalf;
  sunLight.shadow.camera.bottom = -shadowHalf;
  sunLight.shadow.bias = -0.00045;
  sunLight.shadow.normalBias = 0.04;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const hemiLight = new THREE.HemisphereLight(0x8cc7ff, 0x615943, 0.92);
  scene.add(hemiLight);

  // Sky dome mesh
  const skyUniforms = {
    uTopColor: { value: new THREE.Color(TIME_PRESETS[1].skyTop) },
    uHorizonColor: { value: new THREE.Color(TIME_PRESETS[1].skyHorizon) },
    uSunDir: { value: new THREE.Vector3(-0.6, 0.5, -0.6).normalize() },
    uSunColor: { value: new THREE.Color(TIME_PRESETS[1].sunColor) },
    uStarAlpha: { value: 0.0 },
    uTime: { value: 0.0 },
  };
  const skyGeo = new THREE.SphereGeometry(950, 32, 20);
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

  // Stylized multi-puff volumetric clouds drifting overhead (bright backlit, no muddy gray underside)
  const cloudsGroup = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xdbeeff,
    emissiveIntensity: 0.48,
    roughness: 1.0,
    metalness: 0.0,
    transparent: true,
    opacity: 0.88,
  });
  const puffGeo = new THREE.IcosahedronGeometry(1, 2);
  const rng = createRng(9021);
  const cloudUnits = [];
  for (let i = 0; i < 30; i += 1) {
    const cluster = new THREE.Group();
    const puffs = 4 + Math.floor(rng() * 4);
    for (let p = 0; p < puffs; p += 1) {
      const m = new THREE.Mesh(puffGeo, cloudMat);
      const s = 9 + rng() * 14;
      m.scale.set(s * (1.2 + rng() * 0.5), s * (0.45 + rng() * 0.25), s * (0.9 + rng() * 0.4));
      m.position.set((p - puffs * 0.5) * 11 + (rng() - 0.5) * 8, (rng() - 0.5) * 3.5, (rng() - 0.5) * 10);
      cluster.add(m);
    }
    const cx = (rng() - 0.5) * 760;
    const cy = 112 + rng() * 58;
    const cz = (rng() - 0.5) * 760;
    cluster.position.set(cx, cy, cz);
    cloudsGroup.add(cluster);
    cloudUnits.push({ group: cluster, speed: 1.4 + rng() * 1.8 });
  }
  scene.add(cloudsGroup);

  // Water surface spanning inland Mirrormere + surrounding ocean horizon
  const waterGeo = new THREE.PlaneGeometry(WORLD_SIZE * 2.1, WORLD_SIZE * 2.1, 160, 160);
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
    uSunDir: { value: skyUniforms.uSunDir.value.clone() },
    uSunColor: { value: new THREE.Color(TIME_PRESETS[1].sunColor) },
    uShallowColor: { value: new THREE.Color(TIME_PRESETS[1].waterShallow) },
    uDeepColor: { value: new THREE.Color(TIME_PRESETS[1].waterDeep) },
    uSkyHorizon: { value: new THREE.Color(TIME_PRESETS[1].skyHorizon) },
    uFogColor: { value: new THREE.Color(TIME_PRESETS[1].fogColor) },
    uFogDensity: { value: TIME_PRESETS[1].fogDensity },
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

  // Drizzle rain streaks (visible in Misty Drizzle weather)
  const rainCount = 700;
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
    size: 0.48,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const rainPoints = new THREE.Points(rainGeo, rainMat);
  rainPoints.visible = false;
  scene.add(rainPoints);

  let presetIndex = 1; // Default: Crisp Afternoon
  let weatherIndex = 0; // Default: Clear Skies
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

    const fogD = lerp(a.fogDensity, b.fogDensity, t) * weather.fogBoost;
    fog.color.copy(tmpFog);
    fog.density = fogD;

    sunLight.color.copy(tmpSun);
    sunLight.intensity = lerp(a.sunIntensity, b.sunIntensity, t) * (weather.id === 'mist' ? 0.78 : 1.0);
    hemiLight.color.copy(tmpHemiSky);
    hemiLight.groundColor.copy(tmpHemiGnd);
    hemiLight.intensity = lerp(a.hemiIntensity, b.hemiIntensity, t);

    waterUniforms.uSunDir.value.copy(sunDir);
    waterUniforms.uSunColor.value.copy(tmpSun);
    waterUniforms.uShallowColor.value.copy(tmpShal);
    waterUniforms.uDeepColor.value.copy(tmpDeep);
    waterUniforms.uSkyHorizon.value.copy(tmpHor);
    waterUniforms.uFogColor.value.copy(tmpFog);
    waterUniforms.uFogDensity.value = fogD;

    // Keep clouds luminous & atmospheric without muddy gray undersides
    cloudMat.color.copy(tmpHor).lerp(new THREE.Color(0xffffff), 0.72);
    cloudMat.emissive.copy(tmpHor).lerp(tmpSun, 0.28);
    cloudMat.emissiveIntensity = a.starAlpha > 0.5 ? 0.22 : 0.48;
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

    // Subtle real-time progression through day/night unless locked for shot
    if (cycleRunning) {
      clockHour = (clockHour + dt * 0.035) % 24;
      // Blend smoothly between adjacent presets by clock hour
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

    // Anchor shadow camera near player for crisp local shadows across the huge world
    const sDir = skyUniforms.uSunDir.value;
    const fx = Math.round(focusPos.x / 4) * 4;
    const fz = Math.round(focusPos.z / 4) * 4;
    sunLight.target.position.set(fx, focusPos.y, fz);
    sunLight.position.set(fx + sDir.x * 210, focusPos.y + sDir.y * 210, fz + sDir.z * 210);
    sunLight.target.updateMatrixWorld();

    // Keep sky dome centered on viewer
    skyMesh.position.set(focusPos.x, 0, focusPos.z);

    // Drift stylized clouds across the horizon
    const windMul = WEATHER_MODES[weatherIndex].windScale;
    for (let i = 0; i < cloudUnits.length; i += 1) {
      const c = cloudUnits[i];
      c.group.position.x += c.speed * windMul * dt;
      if (c.group.position.x > 400) c.group.position.x = -400;
    }

    // Update drizzle rain volume around player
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
