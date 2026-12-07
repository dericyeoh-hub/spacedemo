import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { PLANETS, MOONS_BY_PARENT } from './data.js';
import { createMoonTexture, createGlowTexture } from './textures.js';

const DEG = Math.PI / 180;
const tmpV = new THREE.Vector3();

export function visualOrbitRadius(au) {
  return 10 + 24 * Math.log1p(au);
}

export function visualPlanetRadius(id) {
  return { mercury: 0.72, venus: 1.12, earth: 1.2, mars: 0.92, jupiter: 4.0, saturn: 3.45, uranus: 2.15, neptune: 2.1, pluto: 0.62 }[id] || 1;
}

const MOON_DISTANCES = {
  earth: [4.4], mars: [2.25, 3.1],
  jupiter: [6.3, 8.2, 10.8, 14.3],
  saturn: [5.5, 6.35, 7.25, 8.2, 9.35, 11.8, 17.2],
  uranus: [3.65, 4.45, 5.25, 6.15, 7.05],
  neptune: [4.35], pluto: [2.05],
};

function moonRadius(moon) {
  if (moon.id === 'moon') return 0.33;
  if (['io', 'europa', 'ganymede', 'callisto', 'titan', 'triton'].includes(moon.id)) {
    return THREE.MathUtils.clamp(0.25 + moon.radius / 6500, 0.43, 0.68);
  }
  return THREE.MathUtils.clamp(0.13 + Math.sqrt(moon.radius) / 115, 0.18, 0.34);
}

export function hashAngle(id) {
  let h = 0;
  for (const char of id) h = Math.imul(h ^ char.charCodeAt(0), 1597334677);
  return (h >>> 0) / 4294967296 * Math.PI * 2;
}

export function createStarfield(textures) {
  const group = new THREE.Group();
  const geometry = new THREE.SphereGeometry(2400, 48, 32);
  const material = new THREE.MeshBasicMaterial({
    map: textures.stars, side: THREE.BackSide, color: 0x657184, depthWrite: false,
  });
  const sphere = new THREE.Mesh(geometry, material);
  sphere.rotation.set(0.2, 1.1, -0.12);
  group.add(sphere);

  const count = 4200;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const color = new THREE.Color();
  for (let i = 0; i < count; i += 1) {
    const r = 1200 + Math.random() * 650;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.cos(phi);
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    const warmth = Math.random();
    color.setHSL(warmth > 0.82 ? 0.09 : 0.58, warmth > 0.82 ? 0.28 : 0.16, 0.55 + Math.random() * 0.4);
    colors[i * 3] = color.r; colors[i * 3 + 1] = color.g; colors[i * 3 + 2] = color.b;
  }
  const pointsGeometry = new THREE.BufferGeometry();
  pointsGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  pointsGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const points = new THREE.Points(pointsGeometry, new THREE.PointsMaterial({
    size: 1.35, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.72, depthWrite: false,
  }));
  group.add(points);
  return group;
}

export function createSun(radius, textures, pointLight = true) {
  const group = new THREE.Group();
  const material = new THREE.MeshBasicMaterial({ map: textures.sun, color: 0xffe1ac });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 64, 40), material);
  mesh.rotation.y = 1.2;
  group.add(mesh);

  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: createGlowTexture(), color: 0xffb45c, transparent: true, opacity: 0.8,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  glow.scale.setScalar(radius * 7.2);
  group.add(glow);

  if (pointLight) {
    // Distance attenuation is deliberately disabled for this compressed
    // educational scale; otherwise the outer planets become nearly black.
    const light = new THREE.PointLight(0xfff2dc, 2.8, 0, 0);
    light.decay = 0;
    group.add(light);
  }
  return { group, mesh };
}

export function createOrbitLine(radius, color = 0x6684a4, opacity = 0.23, segments = 256) {
  const points = [];
  for (let i = 0; i < segments; i += 1) {
    const a = i / segments * Math.PI * 2;
    points.push(new THREE.Vector3(Math.cos(a) * radius, 0, -Math.sin(a) * radius));
  }
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const material = new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
  return new THREE.LineLoop(geometry, material);
}

const earthVertex = /* glsl */`
  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPosition;
  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorldPosition = world.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const earthFragment = /* glsl */`
  uniform sampler2D uDayMap;
  uniform sampler2D uNightMap;
  uniform vec3 uSunPosition;
  uniform float uNightStrength;
  uniform float uSolarEclipse;
  uniform float uShadowRadius;
  uniform float uShadowPenumbra;
  uniform float uShadowCenterY;
  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPosition;

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 L = normalize(uSunPosition - vWorldPosition);
    float sunDot = dot(N, L);
    float dayMix = smoothstep(-0.13, 0.22, sunDot);
    vec3 dayColor = texture2D(uDayMap, vUv).rgb;
    vec3 nightTex = texture2D(uNightMap, vUv).rgb;
    vec3 nightColor = nightTex * vec3(1.55, 1.35, 1.05) * uNightStrength;
    float cityMask = smoothstep(0.08, 0.65, max(max(nightTex.r, nightTex.g), nightTex.b));
    nightColor += nightTex * cityMask * 1.7;
    vec3 color = mix(nightColor, dayColor * 1.12, dayMix);

    float twilight = exp(-abs(sunDot) * 13.0) * smoothstep(-0.35, 0.28, sunDot);
    color += vec3(0.20, 0.075, 0.025) * twilight;

    if (uSolarEclipse > 0.5) {
      float radial = length(vWorldPosition.yz - vec2(uShadowCenterY, 0.0));
      float umbra = 1.0 - smoothstep(uShadowRadius * 0.82, uShadowRadius * 1.12, radial);
      float penumbra = 1.0 - smoothstep(uShadowPenumbra * 0.82, uShadowPenumbra * 1.08, radial);
      float darkness = clamp(umbra * 0.97 + penumbra * 0.48 * (1.0 - umbra), 0.0, 0.98);
      color *= 1.0 - darkness * dayMix;
    }
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createEarth(textures, radius, sunPosition = new THREE.Vector3(0, 0, 0)) {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uDayMap: { value: textures.earth },
      uNightMap: { value: textures['earth-night'] },
      uSunPosition: { value: sunPosition.clone() },
      uNightStrength: { value: 1.15 },
      uSolarEclipse: { value: 0 },
      uShadowRadius: { value: 0.25 },
      uShadowPenumbra: { value: 1.3 },
      uShadowCenterY: { value: 0 },
    },
    vertexShader: earthVertex,
    fragmentShader: earthFragment,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 72, 48), material);
  mesh.userData.isEarth = true;

  const cloudMaterial = new THREE.MeshStandardMaterial({
    map: textures['earth-clouds'], transparent: true, opacity: 0.52,
    depthWrite: false, roughness: 1, metalness: 0,
  });
  const clouds = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.014, 64, 40), cloudMaterial);
  clouds.renderOrder = 2;

  const atmosphereMaterial = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(0x5b9fe8) } },
    vertexShader: /* glsl */`
      varying vec3 vNormalW;
      varying vec3 vWorld;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */`
      uniform vec3 uColor;
      varying vec3 vNormalW;
      varying vec3 vWorld;
      void main() {
        vec3 V = normalize(cameraPosition - vWorld);
        float rim = pow(1.0 - max(dot(normalize(vNormalW), V), 0.0), 3.2);
        gl_FragColor = vec4(uColor, rim * 0.58);
      }
    `,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const atmosphere = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.065, 64, 40), atmosphereMaterial);
  atmosphere.renderOrder = 3;

  return { mesh, clouds, atmosphere, material };
}

export function createPlanetMesh(body, radius, textures) {
  if (body.id === 'earth') return createEarth(textures, radius).mesh;
  const texture = textures[body.texture] || null;
  const material = new THREE.MeshStandardMaterial({
    map: texture, color: texture ? 0xffffff : new THREE.Color(body.color),
    roughness: 0.94, metalness: 0,
    emissive: new THREE.Color(body.color),
    emissiveMap: texture,
    emissiveIntensity: body.distance > 5 ? 0.055 : 0.018,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 64, 40), material);
  return mesh;
}

export function createRings(body, radius, textures) {
  const group = new THREE.Group();
  if (body.id === 'saturn') {
    const inner = radius * 1.28, outer = radius * 2.32;
    const geometry = new THREE.RingGeometry(inner, outer, 160, 8);
    const pos = geometry.attributes.position;
    const uv = geometry.attributes.uv;
    for (let i = 0; i < pos.count; i += 1) {
      const r = Math.hypot(pos.getX(i), pos.getY(i));
      uv.setXY(i, (r - inner) / (outer - inner), 0.5);
    }
    const material = new THREE.MeshStandardMaterial({
      map: textures['saturn-ring'], color: 0xe3d2aa, side: THREE.DoubleSide,
      transparent: true, opacity: 0.94, roughness: 1, metalness: 0,
      alphaTest: 0.025, depthWrite: true,
    });
    const ring = new THREE.Mesh(geometry, material);
    ring.rotation.x = -Math.PI / 2;
    group.add(ring);
  } else if (body.id === 'uranus') {
    const inner = radius * 1.55, outer = radius * 1.94;
    const geometry = new THREE.RingGeometry(inner, outer, 128, 1);
    const material = new THREE.MeshBasicMaterial({ color: 0x8fa8b2, side: THREE.DoubleSide, transparent: true, opacity: 0.2 });
    const ring = new THREE.Mesh(geometry, material);
    ring.rotation.x = -Math.PI / 2;
    group.add(ring);
  }
  return group;
}

export function buildSolarSystem(scene, textures) {
  const root = new THREE.Group();
  scene.add(root);
  const sun = createSun(10.5, textures);
  root.add(sun.group);

  const planets = new Map();
  const moonObjects = new Map();
  const pickables = [];

  for (const body of [{ id: 'sun', mesh: sun.mesh, group: sun.group }]) {
    sun.mesh.userData.bodyId = body.id;
    pickables.push(sun.mesh);
  }

  for (const planetData of PLANETS) {
    const radius = visualPlanetRadius(planetData.id);
    const orbitRadius = visualOrbitRadius(planetData.distance);
    const inclinationGroup = new THREE.Group();
    inclinationGroup.rotation.x = planetData.inclination * DEG;
    const orbitPivot = new THREE.Group();
    const bodyGroup = new THREE.Group();
    bodyGroup.position.x = orbitRadius;
    orbitPivot.add(bodyGroup);
    inclinationGroup.add(orbitPivot);
    root.add(inclinationGroup);

    const orbit = createOrbitLine(orbitRadius, planetData.id === 'pluto' ? 0x927e70 : 0x6e8aa8, planetData.id === 'pluto' ? 0.17 : 0.22);
    inclinationGroup.add(orbit);

    const axis = new THREE.Group();
    // At December angle 0 Earth is on +X. Negative Z tilt points its
    // north axis toward +X, away from the Sun; the same fixed axis points
    // toward the Sun at June's -X position.
    axis.rotation.z = -planetData.tilt * DEG;
    bodyGroup.add(axis);

    let earthParts = null;
    let mesh;
    if (planetData.id === 'earth') {
      earthParts = createEarth(textures, radius);
      mesh = earthParts.mesh;
      axis.add(mesh, earthParts.clouds, earthParts.atmosphere);
    } else {
      mesh = createPlanetMesh(planetData, radius, textures);
      axis.add(mesh);
    }
    mesh.userData.bodyId = planetData.id;
    pickables.push(mesh);

    const rings = createRings(planetData, radius, textures);
    axis.add(rings);
    for (const child of rings.children) {
      if (child.isMesh) { child.userData.bodyId = planetData.id; pickables.push(child); }
    }

    const moons = [];
    const moonData = MOONS_BY_PARENT[planetData.id] || [];
    moonData.forEach((moonDataItem, index) => {
      const moonRadiusValue = moonRadius(moonDataItem);
      const distance = MOON_DISTANCES[planetData.id]?.[index] || (radius * 2.4 + index * 0.8);
      const plane = new THREE.Group();
      plane.rotation.x = (moonDataItem.inclination || 0) * DEG;
      bodyGroup.add(plane);
      const pivot = new THREE.Group();
      pivot.rotation.y = hashAngle(moonDataItem.id);
      plane.add(pivot);
      const moonGroup = new THREE.Group();
      moonGroup.position.x = distance;
      pivot.add(moonGroup);
      const moonAxis = new THREE.Group();
      moonAxis.rotation.z = -(moonDataItem.tilt || 0) * DEG;
      moonGroup.add(moonAxis);

      let moonMaterial;
      if (moonDataItem.id === 'moon') {
        moonMaterial = new THREE.MeshStandardMaterial({ map: textures.moon, roughness: 1 });
      } else {
        const map = createMoonTexture(moonDataItem.id, moonDataItem.kind, moonDataItem.color);
        moonMaterial = new THREE.MeshStandardMaterial({ map, roughness: 1, color: 0xf0eee8 });
      }
      const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(moonRadiusValue, 36, 24), moonMaterial);
      moonMesh.userData.bodyId = moonDataItem.id;
      moonAxis.add(moonMesh);
      pickables.push(moonMesh);

      const moonOrbit = createOrbitLine(distance, 0x829ab2, 0.13, 96);
      plane.add(moonOrbit);
      const record = {
        data: moonDataItem, pivot, mesh: moonMesh, group: moonGroup, orbit: moonOrbit,
        angle: hashAngle(moonDataItem.id), radius: moonRadiusValue, planet: planetData.id,
      };
      moons.push(record);
      moonObjects.set(moonDataItem.id, record);
    });

    planets.set(planetData.id, {
      data: planetData, radius, orbitRadius, orbitPivot, bodyGroup, axis, mesh, moons, orbit, earthParts,
      angle: hashAngle(planetData.id),
    });
  }

  return { root, sun, planets, moonObjects, pickables };
}

export function updateSolarSystem(model, daysSinceJ2000, simDate, showMoons, showOrbits = true) {
  const earthAngleFromDate = getEarthOrbitAngle(simDate);
  for (const [id, planet] of model.planets) {
    const { data } = planet;
    if (id === 'earth') planet.angle = earthAngleFromDate;
    else planet.angle = hashAngle(id) + daysSinceJ2000 / data.period * Math.PI * 2;
    planet.orbitPivot.rotation.y = planet.angle;
    planet.bodyGroup.rotation.y = -planet.angle;
    // For obliquity > 90°, the tilted north pole already encodes the
    // retrograde spin convention; do not reverse it a second time.
    const spinPeriod = data.tilt > 90 ? Math.abs(data.rotation) : data.rotation;
    const rotation = hashAngle(id + 'spin') + daysSinceJ2000 / spinPeriod * Math.PI * 2;
    planet.mesh.rotation.y = rotation;
    if (planet.earthParts) {
      planet.earthParts.clouds.rotation.y = rotation * 1.035 + 0.28;
      planet.earthParts.material.uniforms.uSunPosition.value.set(0, 0, 0);
    }
    for (const moon of planet.moons) {
      moon.orbit.visible = showMoons && showOrbits;
      moon.mesh.visible = showMoons;
      moon.group.visible = showMoons;
      if (!showMoons) continue;
      moon.angle = hashAngle(moon.data.id) + daysSinceJ2000 / moon.data.period * Math.PI * 2;
      moon.pivot.rotation.y = moon.angle;
      // Every listed major moon is modeled as tidally locked. Its mesh is
      // carried by the orbital pivot, so zero extra spin preserves the same
      // face toward the parent; the pivot supplies the one rotation per orbit.
      moon.mesh.rotation.y = 0;
    }
  }
}

export function getEarthOrbitAngle(date) {
  const decSolstice = Date.UTC(date.getUTCFullYear() - 1, 11, 21, 12);
  const days = (date.getTime() - decSolstice) / 86400000;
  return days / 365.256 * Math.PI * 2;
}

export function createSeasonsScene(scene, textures) {
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);
  const sun = createSun(2.2, textures);
  root.add(sun.group);
  const orbitRadius = 15;
  const orbit = createOrbitLine(orbitRadius, 0x789abd, 0.35);
  root.add(orbit);
  const earth = createEarth(textures, 2.05);
  earth.mesh.userData.bodyId = 'earth';
  earth.clouds.userData.bodyId = 'earth';
  const axis = new THREE.Group();
  axis.rotation.z = -23.4393 * DEG;
  axis.add(earth.mesh, earth.clouds, earth.atmosphere);
  const axisGeometry = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -3.5, 0), new THREE.Vector3(0, 3.5, 0)]);
  const axisLine = new THREE.Line(axisGeometry, new THREE.LineDashedMaterial({ color: 0x9fc9ef, dashSize: 0.18, gapSize: 0.13, transparent: true, opacity: 0.65 }));
  axisLine.computeLineDistances();
  axis.add(axisLine);
  const northCone = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.35, 12), new THREE.MeshBasicMaterial({ color: 0x9fc9ef }));
  northCone.position.y = 3.62;
  axis.add(northCone);
  const bodyGroup = new THREE.Group();
  bodyGroup.add(axis);
  root.add(bodyGroup);

  const markers = [];
  const seasonAngles = [Math.PI / 2, Math.PI, Math.PI * 1.5, 0];
  const seasonIds = ['march', 'june', 'september', 'december'];
  seasonAngles.forEach((angle, i) => {
    const marker = new THREE.Mesh(new THREE.RingGeometry(0.25, 0.34, 32), new THREE.MeshBasicMaterial({ color: 0x7fa6ca, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
    marker.rotation.x = -Math.PI / 2;
    marker.position.set(Math.cos(angle) * orbitRadius, -0.03, -Math.sin(angle) * orbitRadius);
    root.add(marker);
    markers.push({ id: seasonIds[i], position: marker.position });
  });

  return { root, earth, bodyGroup, axis, orbitRadius, markers, pickables: [earth.mesh] };
}

export function updateSeasonsScene(model, date, days) {
  const angle = getEarthOrbitAngle(date);
  model.angle = angle;
  model.bodyGroup.position.set(Math.cos(angle) * model.orbitRadius, 0, -Math.sin(angle) * model.orbitRadius);
  model.earth.mesh.rotation.y = 1.1 + days / 0.997269 * Math.PI * 2;
  model.earth.clouds.rotation.y = model.earth.mesh.rotation.y * 1.025;
  model.earth.material.uniforms.uSunPosition.value.set(0, 0, 0);
}

const moonEclipseVertex = earthVertex;
const moonEclipseFragment = /* glsl */`
  uniform sampler2D uMoonMap;
  uniform vec3 uSunPosition;
  uniform vec3 uEarthPosition;
  uniform float uLunarEclipse;
  uniform float uEarthRadius;
  uniform float uShadowLength;
  uniform float uPenumbraEnd;
  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPosition;
  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 L = normalize(uSunPosition - vWorldPosition);
    float direct = max(dot(N, L), 0.0);
    vec3 tex = texture2D(uMoonMap, vUv).rgb;
    float x = vWorldPosition.x - uEarthPosition.x;
    float umbraRadius = uEarthRadius * max(0.0, 1.0 - x / uShadowLength);
    float penumbraRadius = mix(uEarthRadius * 1.04, uPenumbraEnd, clamp(x / uShadowLength, 0.0, 1.0));
    float radial = length(vWorldPosition.yz - uEarthPosition.yz);
    float umbra = 1.0 - smoothstep(umbraRadius * 0.9, umbraRadius * 1.04, radial);
    float penumbra = 1.0 - smoothstep(penumbraRadius * 0.9, penumbraRadius * 1.03, radial);
    float occlusion = uLunarEclipse * clamp(umbra * 0.98 + penumbra * 0.52 * (1.0 - umbra), 0.0, 0.98);
    vec3 color = tex * (0.035 + direct * 1.25 * (1.0 - occlusion));
    vec3 copper = vec3(0.34, 0.075, 0.026) * tex * 1.6;
    color += copper * umbra * uLunarEclipse * (0.35 + direct * 0.9);
    color += vec3(0.055, 0.009, 0.003) * umbra * uLunarEclipse;
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function shadowCone(startX, length, startRadius, endRadius, color, opacity) {
  const geometry = new THREE.CylinderGeometry(endRadius, startRadius, length, 72, 1, true);
  const material = new THREE.MeshBasicMaterial({
    color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false,
    blending: THREE.NormalBlending,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.z = -Math.PI / 2;
  mesh.position.x = startX + length / 2;
  mesh.renderOrder = 1;
  return mesh;
}

export function createEclipseScene(scene, textures) {
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);
  const sun = createSun(2.7, textures);
  sun.group.position.x = -20;
  root.add(sun.group);

  const earth = createEarth(textures, 2);
  earth.mesh.rotation.z = -23.4 * DEG;
  earth.clouds.rotation.z = -23.4 * DEG;
  root.add(earth.mesh, earth.clouds, earth.atmosphere);

  const moonMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uMoonMap: { value: textures.moon },
      uSunPosition: { value: new THREE.Vector3(-20, 0, 0) },
      uEarthPosition: { value: new THREE.Vector3(0, 0, 0) },
      uLunarEclipse: { value: 1 },
      uEarthRadius: { value: 2 },
      uShadowLength: { value: 18 },
      uPenumbraEnd: { value: 4.8 },
    },
    vertexShader: moonEclipseVertex,
    fragmentShader: moonEclipseFragment,
  });
  const moon = new THREE.Mesh(new THREE.SphereGeometry(0.56, 64, 40), moonMaterial);
  root.add(moon);

  const umbra = shadowCone(0, 18, 2.02, 0.03, 0x02040a, 0.34);
  const penumbra = shadowCone(0, 18, 2.04, 4.8, 0x667991, 0.075);
  root.add(penumbra, umbra);

  const solarUmbra = shadowCone(-5.2, 6.6, 0.57, 0.035, 0x02040a, 0.42);
  const solarPenumbra = shadowCone(-5.2, 6.6, 0.58, 2.65, 0x718399, 0.09);
  solarUmbra.visible = false; solarPenumbra.visible = false;
  root.add(solarPenumbra, solarUmbra);

  const sunLabelAnchor = new THREE.Object3D(); sunLabelAnchor.position.set(-20, 3.4, 0); root.add(sunLabelAnchor);
  const earthLabelAnchor = new THREE.Object3D(); earthLabelAnchor.position.set(0, 2.8, 0); root.add(earthLabelAnchor);
  const moonLabelAnchor = new THREE.Object3D(); root.add(moonLabelAnchor);
  const umbraLabelAnchor = new THREE.Object3D(); umbraLabelAnchor.position.set(10, 0.6, 0); root.add(umbraLabelAnchor);

  return {
    root, sun, earth, moon, umbra, penumbra, solarUmbra, solarPenumbra,
    sunLabelAnchor, earthLabelAnchor, moonLabelAnchor, umbraLabelAnchor,
    earthRadius: 2, moonDistance: 7.6, solarMoonX: -5.2,
  };
}

export function updateEclipseScene(model, type, offset, days = 0) {
  const lunar = type === 'lunar';
  model.moon.position.set(lunar ? model.moonDistance : model.solarMoonX, offset, 0);
  model.moon.rotation.y = days * 0.08;
  model.moonLabelAnchor.position.copy(model.moon.position).add(new THREE.Vector3(0, 0.85, 0));
  model.umbra.visible = lunar;
  model.penumbra.visible = lunar;
  model.solarUmbra.visible = !lunar;
  model.solarPenumbra.visible = !lunar;
  model.solarUmbra.position.y = lunar ? 0 : offset;
  model.solarPenumbra.position.y = lunar ? 0 : offset;
  model.umbraLabelAnchor.position.set(lunar ? 9 : -1.8, lunar ? 0.8 : 1.2, 0);
  model.earth.material.uniforms.uSunPosition.value.set(-20, 0, 0);
  model.earth.material.uniforms.uSolarEclipse.value = lunar ? 0 : 1;
  model.earth.material.uniforms.uShadowCenterY.value = offset;
  model.earth.material.uniforms.uShadowRadius.value = 0.28;
  model.earth.material.uniforms.uShadowPenumbra.value = 1.45;
  model.moon.material.uniforms.uEarthPosition.value.set(0, 0, 0);
  model.moon.material.uniforms.uLunarEclipse.value = lunar ? 1 : 0;
}

export function createCameraController(camera, domElement) {
  const controls = new OrbitControls(camera, domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.rotateSpeed = 0.55;
  controls.zoomSpeed = 0.8;
  controls.panSpeed = 0.65;
  controls.minDistance = 1.6;
  controls.maxDistance = 3500;
  controls.enablePan = true;
  return controls;
}

export function flyCamera(camera, controls, toTarget, distance, direction, duration = 1100) {
  const startPosition = camera.position.clone();
  const startTarget = controls.target.clone();
  const dir = direction.clone().normalize();
  const endPosition = toTarget.clone().add(dir.multiplyScalar(distance));
  return {
    start: performance.now(), duration, startPosition, startTarget, endPosition,
    getEndTarget: () => toTarget.clone(),
    update(now) {
      const t = THREE.MathUtils.clamp((now - this.start) / this.duration, 0, 1);
      const k = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      const endTarget = toTarget.clone();
      const movingEndPosition = endTarget.clone().add(endPosition.clone().sub(toTarget));
      camera.position.lerpVectors(startPosition, movingEndPosition, k);
      controls.target.lerpVectors(startTarget, endTarget, k);
      controls.update();
      return t >= 1;
    },
  };
}

export function focusDistanceForPlanet(planet) {
  const maxOrbit = Math.max(0, ...planet.moons.map(moon => moon.group.position.x));
  return Math.max(planet.radius * 5.4, maxOrbit * 2.45, 6.5);
}

export function projectLabel(object, camera, width, height) {
  object.getWorldPosition(tmpV);
  const distance = camera.position.distanceTo(tmpV);
  tmpV.project(camera);
  return {
    x: (tmpV.x * 0.5 + 0.5) * width,
    y: (-tmpV.y * 0.5 + 0.5) * height,
    visible: tmpV.z > -1 && tmpV.z < 1 && Math.abs(tmpV.x) < 1.15 && Math.abs(tmpV.y) < 1.15,
    distance,
  };
}
