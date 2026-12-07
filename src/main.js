import './style.css';
import './responsive.css';
import * as THREE from 'three';
import { BODIES, BODY_MAP, PLANETS, MOONS_BY_PARENT, SEASONS } from './data.js';
import { loadTextures } from './textures.js';
import {
  createStarfield, createCameraController, buildSolarSystem, updateSolarSystem,
  createSeasonsScene, updateSeasonsScene, createEclipseScene, updateEclipseScene,
  flyCamera, focusDistanceForPlanet, projectLabel, visualOrbitRadius,
} from './celestial.js';

const $ = (selector) => document.querySelector(selector);
const canvas = $('#scene');
const labelLayer = $('#labels');
const clock = new THREE.Clock();

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
} catch (error) {
  $('#loading-progress').textContent = '当前浏览器未启用 WebGL 3D 加速。请在浏览器设置中开启硬件加速，或使用最新版 Chrome、Edge、Firefox、Safari 打开。';
  throw error;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.8));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x03060c);
const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.05, 6000);
camera.position.set(0, 105, 168);
const controls = createCameraController(camera, canvas);
controls.target.set(0, 0, 0);
controls.minDistance = 1.4;

scene.add(new THREE.AmbientLight(0x31445f, 0.3));

const state = {
  mode: 'system',
  selectedId: null,
  followingId: null,
  playing: true,
  daysPerSecond: 1,
  simDate: new Date(),
  speedExponent: 0,
  showOrbits: true,
  showLabels: true,
  showMoons: true,
  eclipseType: 'lunar',
  eclipseOffset: 0,
  season: null,
  transition: null,
  viewDistance: null,
  followVerticalOffset: 0,
  initialized: false,
};

let solar, seasons, eclipse, starfield;
const labelElements = new Map();
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const pointerDown = new THREE.Vector2();
const followTarget = new THREE.Vector3();
const desiredTarget = new THREE.Vector3();
const currentSunVector = new THREE.Vector3();

const BASE_DATE = new Date('2000-01-01T12:00:00Z');
const DAY_MS = 86400000;

function daysSinceJ2000() {
  return (state.simDate.getTime() - BASE_DATE.getTime()) / DAY_MS;
}

function formatDate(date = state.simDate) {
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'UTC', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(date);
}

function formatSpeed(value) {
  if (value === 0) return '暂停';
  if (value < 1) return `${(value * 24).toFixed(value * 24 < 10 ? 1 : 0)} 小时 / 秒`;
  if (value < 30) return `${value.toFixed(value < 10 ? 1 : 0)} 日 / 秒`;
  if (value < 365) return `${(value / 30.44).toFixed(1)} 月 / 秒`;
  return `${(value / 365.25).toFixed(1)} 年 / 秒`;
}

function updateSpeedUI() {
  $('#speed-range').value = state.speedExponent;
  const min = -1, max = 3;
  $('#speed-range').style.setProperty('--fill', `${(state.speedExponent - min) / (max - min) * 100}%`);
  $('#speed-label').textContent = formatSpeed(state.playing ? state.daysPerSecond : 0);
  $('#play-toggle').title = state.playing ? '暂停（空格）' : '继续（空格）';
  $('#play-toggle').setAttribute('aria-label', state.playing ? '暂停模拟' : '继续模拟');
  $('#pause-icon').hidden = !state.playing;
  $('#play-icon').hidden = state.playing;
}

function setPlaying(playing) {
  state.playing = playing;
  updateSpeedUI();
}

function buildPlanetNav() {
  const list = $('#planet-list');
  list.innerHTML = '';
  for (const body of [BODY_MAP.sun, ...PLANETS]) {
    const button = document.createElement('button');
    button.className = 'planet-item';
    button.dataset.id = body.id;
    button.style.setProperty('--planet-color', body.color);
    button.innerHTML = `<span class="planet-dot"></span><span class="planet-item-copy"><span class="planet-item-name">${body.name}</span><span class="planet-item-en">${body.en}</span></span>`;
    button.addEventListener('click', () => selectBody(body.id, true));
    list.appendChild(button);
  }
}

function stat(label, value) {
  return `<div class="stat"><span>${label}</span><strong>${value}</strong></div>`;
}

function renderInfo(id) {
  const body = BODY_MAP[id];
  if (!body) {
    $('#info-content').innerHTML = `
      <p class="info-kicker">CELESTIAL NAVIGATION</p>
      <h2>选择一颗天体</h2>
      <p class="info-description">点击场景中的行星、月球或土星环，也可以从左侧列表选择。跟随视角可近距离观察自转、昼夜和卫星。</p>
      <p class="info-note">提示：天体大小、轨道距离和卫星距离经过视觉压缩；时间流速可以在底部调整。</p>`;
    return;
  }
  const isPlanet = PLANETS.some(p => p.id === id);
  const moons = isPlanet ? MOONS_BY_PARENT[id] || [] : [];
  const radius = body.radius >= 1000 ? `${body.radius.toLocaleString('zh-CN')} km` : `${body.radius.toLocaleString('zh-CN')} km`;
  const distance = body.distance == null ? '—' : isPlanet
    ? `${body.distance} AU`
    : `${body.distance.toLocaleString('zh-CN')} km`;
  const retrogradePeriod = body.period < 0 ? ' · 逆行' : '';
  const retrogradeRotation = body.rotation < 0 ? ' · 逆向' : '';
  const period = body.period == null ? '—' : Math.abs(body.period) < 1
    ? `${(Math.abs(body.period) * 24).toFixed(1)} 小时${retrogradePeriod}`
    : `${Math.abs(body.period).toLocaleString('zh-CN', { maximumFractionDigits: 2 })} 日${retrogradePeriod}`;
  const rotation = body.rotation == null ? '—' : Math.abs(body.rotation) < 1
    ? `${(Math.abs(body.rotation) * 24).toFixed(1)} 小时${retrogradeRotation}`
    : `${Math.abs(body.rotation).toLocaleString('zh-CN', { maximumFractionDigits: 2 })} 日${retrogradeRotation}`;

  $('#info-content').innerHTML = `
    <p class="info-kicker">${isPlanet ? 'PLANETARY PROFILE' : body.id === 'sun' ? 'STAR PROFILE' : 'NATURAL SATELLITE'}</p>
    <div class="info-title-row"><h2>${body.name.split(' · ')[0]}</h2></div>
    <div class="info-title-en">${body.en}${body.name.includes(' · ') ? ` · ${body.name.split(' · ')[1]}` : ''}</div>
    <span class="info-type">${body.type}</span>
    <p class="info-description">${body.description}</p>
    <div class="info-stats">
      ${stat('平均半径', radius)}
      ${stat(isPlanet ? '轨道半长轴' : body.id === 'sun' ? '赤道半径' : '距母行星', distance)}
      ${stat('公转周期', period)}
      ${stat(body.id === 'sun' ? '赤道自转周期' : '自转周期', rotation)}
      ${stat('自转轴倾角', `${body.tilt.toFixed(2)}°`)}
      ${stat(isPlanet || body.id === 'sun' ? '表面 / 云顶温度' : '数据类型', body.temp || '平均轨道参数')}
    </div>
    <p class="info-note">${body.fact}</p>
    ${body.procedural ? '<p class="info-note">外观说明：尚未使用完整实测全球地图，当前球体为依据已知颜色与地貌特征生成的近似示意。</p>' : ''}
    ${moons.length ? `<div class="info-moons"><h3>主要卫星 · 点击名称靠近</h3><div class="moon-chips">${moons.map(m => `<button class="moon-chip" data-moon="${m.id}">${m.name.split(' · ')[0]}</button>`).join('')}</div></div>` : ''}
    <button class="info-action" id="follow-button">${state.followingId === id ? '取消跟随 · 返回自由视角' : `跟随${body.name.split(' · ')[0]} →`}</button>
  `;
  $('#info-content').querySelectorAll('[data-moon]').forEach(button => {
    button.addEventListener('click', () => selectBody(button.dataset.moon, true));
  });
  $('#follow-button').addEventListener('click', () => {
    if (state.followingId === id) clearFollowing();
    else followBody(id);
  });
}

function selectBody(id, focus = false) {
  state.selectedId = id;
  document.querySelectorAll('.planet-item').forEach(item => item.classList.toggle('active', item.dataset.id === id));
  renderInfo(id);
  if (focus) focusBody(id);
  if (window.innerWidth <= 760) {
    $('#planet-nav').classList.remove('open');
    $('#info-panel').classList.add('open');
  }
}

function getObjectRecord(id) {
  if (id === 'sun') return { kind: 'sun', object: solar.sun.group, mesh: solar.sun.mesh, data: BODY_MAP.sun, radius: 10.5 };
  if (solar.planets.has(id)) {
    const p = solar.planets.get(id);
    return { kind: 'planet', object: p.bodyGroup, mesh: p.mesh, data: p.data, radius: p.radius, planet: p };
  }
  if (solar.moonObjects.has(id)) {
    const m = solar.moonObjects.get(id);
    return { kind: 'moon', object: m.group, mesh: m.mesh, data: m.data, radius: m.radius, moon: m };
  }
  return null;
}

function focusBody(id) {
  if (state.mode !== 'system') switchMode('system', false);
  const record = getObjectRecord(id);
  if (!record) return;
  state.followingId = id;
  const target = new THREE.Vector3();
  record.object.getWorldPosition(target);
  let distance = record.radius * 6;
  if (record.kind === 'planet') distance = focusDistanceForPlanet(record.planet);
  if (record.kind === 'sun') distance = 42;
  if (record.kind === 'moon') distance = Math.max(record.radius * 7, 3.2);
  const direction = camera.position.clone().sub(controls.target).normalize();
  if (direction.lengthSq() < 0.1) direction.set(0.5, 0.55, 1);
  state.viewDistance = distance;
  state.followVerticalOffset = window.innerWidth <= 560 ? distance * 0.12 : 0;
  target.y -= state.followVerticalOffset;
  state.transition = flyCamera(camera, controls, target, distance, direction);
  renderInfo(id);
  hideGestureHint();
}

function followBody(id) {
  state.followingId = id;
  const record = getObjectRecord(id);
  if (record) {
    const distance = record.kind === 'planet' ? focusDistanceForPlanet(record.planet) : Math.max(record.radius * 7, 3.2);
    state.viewDistance = distance;
    state.followVerticalOffset = window.innerWidth <= 560 ? distance * 0.12 : 0;
    const dir = camera.position.clone().sub(controls.target).normalize();
    record.object.getWorldPosition(followTarget);
    followTarget.y -= state.followVerticalOffset;
    state.transition = flyCamera(camera, controls, followTarget, distance, dir);
  }
  renderInfo(id);
}

function clearFollowing() {
  const wasFollowing = Boolean(state.followingId);
  state.followingId = null;
  if (wasFollowing && state.mode === 'system') {
    state.transition = flyCamera(camera, controls, new THREE.Vector3(), 300, new THREE.Vector3(0, 0.285, 1), 1100);
  }
  renderInfo(state.selectedId);
}

function resetView() {
  state.followingId = null;
  state.transition = null;
  if (state.mode === 'system') {
    state.transition = flyCamera(camera, controls, new THREE.Vector3(), 300, new THREE.Vector3(0, 0.285, 1), 1200);
  } else if (state.mode === 'seasons') {
    state.transition = flyCamera(camera, controls, new THREE.Vector3(), 39, new THREE.Vector3(0.35, 0.68, 1), 1000);
  } else {
    state.transition = flyCamera(camera, controls, new THREE.Vector3(-3, 0, 0), 36, new THREE.Vector3(0.2, 0.42, 1), 1000);
  }
  renderInfo(state.selectedId);
}

function updateFollow() {
  if (!state.followingId || state.mode !== 'system') return;
  const record = getObjectRecord(state.followingId);
  if (!record) return;
  record.object.getWorldPosition(desiredTarget);
  desiredTarget.y -= state.followVerticalOffset;
  if (state.transition) return;
  const delta = desiredTarget.clone().sub(controls.target);
  camera.position.add(delta);
  controls.target.copy(desiredTarget);
}

function createLabels() {
  for (const body of BODIES) {
    const element = document.createElement('div');
    element.className = `object-label${body.radius < 3000 && !PLANETS.some(p => p.id === body.id) ? ' moon-label' : ''}`;
    element.textContent = body.name.split(' · ')[0];
    element.dataset.id = body.id;
    labelLayer.appendChild(element);
    labelElements.set(body.id, element);
  }
  for (const [id, text] of [['sun-anchor', '太阳'], ['earth-anchor', '地球'], ['moon-anchor', '月球'], ['umbra-anchor', '地球本影']]) {
    const element = document.createElement('div');
    element.className = 'object-label';
    element.textContent = text;
    labelLayer.appendChild(element);
    labelElements.set(id, element);
  }
}

function updateLabels() {
  const width = window.innerWidth, height = window.innerHeight;
  const hideNavMoonLabels = camera.position.distanceTo(controls.target) > 85;
  for (const [id, element] of labelElements) {
    let object = null;
    if (id.endsWith('-anchor')) {
      element.classList.add('hidden-label');
      continue;
    }
    if (state.mode === 'system') {
      const record = getObjectRecord(id);
      if (!record) { element.classList.add('hidden-label'); continue; }
      object = record.mesh;
      if (record.kind === 'moon' && (!state.showMoons || hideNavMoonLabels)) { element.classList.add('hidden-label'); continue; }
      if (record.kind === 'planet' && state.followingId && state.followingId !== id) {
        const dist = camera.position.distanceTo(controls.target);
        if (dist < 60) { element.classList.add('hidden-label'); continue; }
      }
    } else if (state.mode === 'seasons') {
      if (id === 'earth') object = seasons.earth.mesh;
      else { element.classList.add('hidden-label'); continue; }
    } else {
      if (id === 'earth') object = eclipse.earth.mesh;
      else if (id === 'moon') object = eclipse.moon;
      else { element.classList.add('hidden-label'); continue; }
    }
    const projected = projectLabel(object, camera, width, height);
    const body = BODY_MAP[id];
    const radiusOffset = body ? Math.min(26, 8 + Math.sqrt(body.radius) * 0.18) : 12;
    if (!projected.visible || !state.showLabels) {
      element.classList.add('hidden-label');
      continue;
    }
    element.classList.remove('hidden-label');
    element.classList.toggle('selected', state.selectedId === id);
    element.style.transform = `translate3d(${projected.x + 9}px, ${projected.y - radiusOffset}px, 0)`;
    element.style.opacity = projected.distance > 500 ? '0.55' : '1';
  }

  const anchors = state.mode === 'eclipse'
    ? [['sun-anchor', eclipse.sunLabelAnchor], ['earth-anchor', eclipse.earthLabelAnchor], ['moon-anchor', eclipse.moonLabelAnchor], ['umbra-anchor', eclipse.umbraLabelAnchor]]
    : [];
  for (const [id, object] of anchors) {
    const element = labelElements.get(id);
    const projected = projectLabel(object, camera, width, height);
    if (!state.showLabels || !projected.visible) element.classList.add('hidden-label');
    else {
      element.classList.remove('hidden-label');
      element.style.transform = `translate3d(${projected.x}px, ${projected.y}px, 0)`;
      if (id === 'umbra-anchor') element.textContent = state.eclipseType === 'lunar' ? '地影（示意）' : '月影（示意）';
    }
  }
}

const modeCopy = {
  seasons: `
    <p class="eyebrow">EARTH · AXIAL TILT 23.44°</p>
    <h1>一年四季</h1>
    <p>地轴在公转中保持近似平行，太阳直射点在南北回归线之间移动。<br>选择节气，观察南北半球的光照与极昼极夜。</p>
    <div class="season-switch">${SEASONS.map(s => `<button class="season-button" data-season="${s.id}">${s.name}</button>`).join('')}</div>
    <div id="season-readout" class="season-readout"></div>`,
  eclipse: `
    <p class="eyebrow">SUN · EARTH · MOON ALIGNMENT</p>
    <h1 id="eclipse-title">月食 · 月球进入地影</h1>
    <p id="eclipse-description">满月时，若月球运行到地球背阳面的影子中，就会发生月食。地球大气把部分红光折射到月面，使全食阶段的月亮呈铜红色。</p>
    <div class="eclipse-controls glass">
      <div class="eclipse-control-head"><label for="eclipse-offset">偏离交点 / 白纬（示意）</label><output id="eclipse-offset-value">0.0°</output></div>
      <input id="eclipse-offset" type="range" min="-7" max="7" step="0.1" value="0" />
      <div class="eclipse-presets">
        <button data-eclipse="lunar" class="active">月食</button>
        <button data-eclipse="solar">日食</button>
        <button data-offset="0">中心食</button>
        <button data-offset="1.1">偏食</button>
        <button data-offset="5.5">无交食</button>
      </div>
      <div id="eclipse-status" class="eclipse-status" data-kind="total"><span class="eclipse-status-dot"></span><span></span></div>
    </div>`,
};

function switchMode(mode, resetCamera = true) {
  state.mode = mode;
  state.transition = null;
  state.followingId = null;
  document.querySelectorAll('.mode-tab').forEach(button => {
    const active = button.dataset.mode === mode;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  solar.root.visible = mode === 'system';
  seasons.root.visible = mode === 'seasons';
  eclipse.root.visible = mode === 'eclipse';
  starfield.position.copy(camera.position).multiplyScalar(0);
  $('#mode-overlay').hidden = mode === 'system';
  $('#mode-overlay').innerHTML = modeCopy[mode] || '';
  $('#planet-nav').style.display = mode === 'system' ? '' : 'none';
  $('#info-panel').style.display = mode === 'system' ? '' : 'none';
  $('.legend').style.display = mode === 'system' ? '' : 'none';
  $('#gesture-hint').textContent = mode === 'eclipse' ? '拖拽观察本影与半影 · 滑块改变月球轨道偏离' : mode === 'seasons' ? '拖拽观察地轴方向与南北半球光照 · 点击节气切换' : '拖拽旋转 · 滚轮缩放 · 点击天体查看详情';
  if (mode === 'seasons') {
    selectSeason(state.season || 'june', true);
    bindModeControls();
    if (resetCamera) state.transition = flyCamera(camera, controls, new THREE.Vector3(), 39, new THREE.Vector3(0.28, 0.6, 1));
  } else if (mode === 'eclipse') {
    bindModeControls();
    updateEclipseUI();
    if (resetCamera) state.transition = flyCamera(camera, controls, new THREE.Vector3(-3, 0, 0), 35, new THREE.Vector3(0.15, 0.36, 1));
  } else if (resetCamera) {
    state.transition = flyCamera(camera, controls, new THREE.Vector3(), 300, new THREE.Vector3(0, 0.285, 1));
  }
  renderInfo(state.selectedId);
}

function selectSeason(id, moveDate = true) {
  const season = SEASONS.find(s => s.id === id);
  if (!season) return;
  state.season = id;
  document.querySelectorAll('.season-button').forEach(button => button.classList.toggle('active', button.dataset.season === id));
  const readout = $('#season-readout');
  if (readout) readout.innerHTML = `<strong>${season.name}</strong> · ${season.date}<br>${season.description}`;
  if (moveDate) {
    const year = state.simDate.getUTCFullYear();
    const dates = { march: `${year}-03-20T12:00:00Z`, june: `${year}-06-21T12:00:00Z`, september: `${year}-09-22T12:00:00Z`, december: `${year}-12-21T12:00:00Z` };
    state.simDate = new Date(dates[id]);
    simulatedDays = (state.simDate.getTime() - BASE_DATE.getTime()) / DAY_MS;
    updateDateAndBodies(simulatedDays);
    $('#sim-date').textContent = formatDate();
  }
}

function eclipseGeometry() {
  const offset = Math.abs(state.eclipseOffset);
  // This is an illustrative angular separation, not a Besselian reduction.
  const limitTotal = state.eclipseType === 'lunar' ? 0.55 : 0.42;
  const limitPartial = state.eclipseType === 'lunar' ? 1.45 : 1.25;
  if (offset < limitTotal) return { kind: 'total', title: state.eclipseType === 'lunar' ? '月全食 · 月球完全进入本影' : '日全食 · 月球本影扫过地球' };
  if (offset < limitPartial) return { kind: 'partial', title: state.eclipseType === 'lunar' ? '月偏食 · 部分月面进入本影' : '日偏食 · 只有半影或部分本影覆盖' };
  return { kind: 'none', title: state.eclipseType === 'lunar' ? '无月食 · 月球没有进入地影' : '无日食 · 月影没有落到地球' };
}

function updateEclipseUI() {
  if (state.mode !== 'eclipse') return;
  const result = eclipseGeometry();
  const offset = $('#eclipse-offset');
  if (offset) {
    offset.value = state.eclipseOffset;
    offset.style.setProperty('--fill', `${(state.eclipseOffset + 7) / 14 * 100}%`);
  }
  const output = $('#eclipse-offset-value');
  if (output) output.textContent = `${state.eclipseOffset > 0 ? '+' : ''}${state.eclipseOffset.toFixed(1)}°`;
  const title = $('#eclipse-title');
  if (title) title.textContent = result.title;
  const description = $('#eclipse-description');
  if (description) description.textContent = state.eclipseType === 'lunar'
    ? '满月时，若月球运行到地球背阳面的影子中，就会发生月食。地球大气把部分红光折射到月面，使全食阶段的月亮呈铜红色。'
    : '新月时，若月球恰好位于太阳与地球之间，月影会落到地表。本影区可见日全食，半影区可见日偏食；日食只在狭窄地带可见。';
  const status = $('#eclipse-status');
  if (status) {
    status.dataset.kind = result.kind;
    status.querySelector('span:last-child').textContent = result.kind === 'none'
      ? '当前偏离过大：不会发生交食。真实轨道还要求太阳位于月球交点附近；这里的角度与距离为教学示意，不用于预报。'
      : result.kind === 'total'
        ? '近似中心对齐。请观察半影、本影的层次；真实交食还受月球视直径、地球大气与观测地点影响。'
        : '仅部分重叠。真实预报需要精确的月球轨道、地球自转和观测者位置，本页不提供交食时刻。';
  }
  document.querySelectorAll('[data-eclipse]').forEach(button => button.classList.toggle('active', button.dataset.eclipse === state.eclipseType));
}

function bindModeControls() {
  document.querySelectorAll('.season-button').forEach(button => button.addEventListener('click', () => selectSeason(button.dataset.season)));
  document.querySelectorAll('[data-eclipse]').forEach(button => button.addEventListener('click', () => {
    state.eclipseType = button.dataset.eclipse;
    updateEclipseScene(eclipse, state.eclipseType, state.eclipseOffset, daysSinceJ2000());
    updateEclipseUI();
  }));
  document.querySelectorAll('[data-offset]').forEach(button => button.addEventListener('click', () => {
    state.eclipseOffset = Number(button.dataset.offset);
    updateEclipseScene(eclipse, state.eclipseType, state.eclipseOffset, daysSinceJ2000());
    updateEclipseUI();
  }));
  const slider = $('#eclipse-offset');
  if (slider) slider.addEventListener('input', () => {
    state.eclipseOffset = Number(slider.value);
    updateEclipseScene(eclipse, state.eclipseType, state.eclipseOffset, daysSinceJ2000());
    updateEclipseUI();
  });
}

function pickBody(event) {
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  let roots = [];
  if (state.mode === 'system') roots = [solar.root];
  else if (state.mode === 'seasons') roots = [seasons.root];
  else roots = [eclipse.root];
  const hits = raycaster.intersectObjects(roots, true);
  for (const hit of hits) {
    let object = hit.object;
    while (object) {
      if (object.userData.bodyId && BODY_MAP[object.userData.bodyId]) {
        const id = object.userData.bodyId;
        if (state.mode !== 'system' && id !== 'earth') return;
        selectBody(id, false);
        if (state.mode === 'system') focusBody(id);
        return;
      }
      object = object.parent;
    }
  }
}

function showToast(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove('show'), 2200);
}

function hideGestureHint() {
  const hint = $('#gesture-hint');
  if (hint) hint.style.opacity = '0';
}

function updateDateAndBodies(days) {
  state.simDate = new Date(BASE_DATE.getTime() + days * DAY_MS);
  $('#sim-date').textContent = formatDate();
  if (state.mode === 'system') updateSolarSystem(solar, days, state.simDate, state.showMoons, state.showOrbits);
  if (state.mode === 'seasons') updateSeasonsScene(seasons, state.simDate, days);
  if (state.mode === 'eclipse') updateEclipseScene(eclipse, state.eclipseType, state.eclipseOffset, days);
}

let simulatedDays = daysSinceJ2000();
let lastInfoUpdate = 0;

function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.25);
  if (state.playing) {
    simulatedDays += delta * state.daysPerSecond;
    updateDateAndBodies(simulatedDays);
  }
  if (state.transition) {
    const done = state.transition.update(performance.now());
    if (done) state.transition = null;
  } else {
    updateFollow();
    controls.update();
  }
  // Keep the star sphere centered on the viewer so travel never leaves it.
  starfield.position.copy(camera.position);
  updateLabels();
  renderer.render(scene, camera);

  if (state.followingId && performance.now() - lastInfoUpdate > 1000) {
    lastInfoUpdate = performance.now();
    const body = BODY_MAP[state.followingId];
    if (body && $('#follow-button')) {
      // Keep the action label in sync without rebuilding the whole stats panel.
      $('#follow-button').textContent = `跟随${body.name.split(' · ')[0]}中 · 点击取消跟随`;
    }
  }
}

function onResize() {
  const width = window.innerWidth, height = window.innerHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.8));
}

function bindGlobalControls() {
  document.querySelectorAll('.mode-tab').forEach(button => button.addEventListener('click', () => switchMode(button.dataset.mode)));
  $('#play-toggle').addEventListener('click', () => setPlaying(!state.playing));
  $('#speed-range').addEventListener('input', event => {
    state.speedExponent = Number(event.target.value);
    state.daysPerSecond = Math.pow(10, state.speedExponent);
    updateSpeedUI();
  });
  $('#today-button').addEventListener('click', () => {
    simulatedDays = daysSinceJ2000();
    state.simDate = new Date();
    simulatedDays = (state.simDate.getTime() - BASE_DATE.getTime()) / DAY_MS;
    updateDateAndBodies(simulatedDays);
    showToast('已回到今天的近似行星位置');
  });
  $('#toggle-orbits').addEventListener('change', event => {
    state.showOrbits = event.target.checked;
    for (const planet of solar.planets.values()) planet.orbit.visible = state.showOrbits;
    for (const moon of solar.moonObjects.values()) moon.orbit.visible = state.showOrbits && state.showMoons;
  });
  $('#toggle-labels').addEventListener('change', event => { state.showLabels = event.target.checked; });
  $('#toggle-moons').addEventListener('change', event => {
    state.showMoons = event.target.checked;
    for (const moon of solar.moonObjects.values()) {
      moon.mesh.visible = state.showMoons;
      moon.group.visible = state.showMoons;
      moon.orbit.visible = state.showMoons && state.showOrbits;
    }
  });
  $('#reset-view').addEventListener('click', resetView);
  $('#brand-reset').addEventListener('click', () => {
    if (state.mode !== 'system') switchMode('system', false);
    resetView();
  });
  $('#zoom-in').addEventListener('click', () => zoomCamera(0.82));
  $('#zoom-out').addEventListener('click', () => zoomCamera(1.2));
  $('#about-button').addEventListener('click', () => $('#about-dialog').showModal());
  $('#close-about').addEventListener('click', () => $('#about-dialog').close());
  $('#about-dialog').addEventListener('click', event => { if (event.target === event.currentTarget) event.currentTarget.close(); });
  $('#close-info').addEventListener('click', () => {
    if (window.innerWidth <= 760) $('#info-panel').classList.remove('open');
    else { state.selectedId = null; clearFollowing(); renderInfo(null); }
  });
  $('#mobile-info').addEventListener('click', () => $('#info-panel').classList.toggle('open'));
  $('#mobile-planets').addEventListener('click', () => $('#planet-nav').classList.toggle('open'));
  window.addEventListener('resize', onResize);

  canvas.addEventListener('pointerdown', event => pointerDown.set(event.clientX, event.clientY));
  canvas.addEventListener('pointerup', event => {
    if (pointerDown.distanceTo(new THREE.Vector2(event.clientX, event.clientY)) < 5) pickBody(event);
    hideGestureHint();
  });
  canvas.addEventListener('wheel', hideGestureHint, { passive: true });
  controls.addEventListener('start', () => { state.transition = null; hideGestureHint(); });

  window.addEventListener('keydown', event => {
    if (event.target.matches('input, textarea, select') || $('#about-dialog').open) return;
    if (event.code === 'Space') { event.preventDefault(); setPlaying(!state.playing); }
    if (event.key === 'Escape') {
      clearFollowing();
      $('#info-panel').classList.remove('open');
      $('#planet-nav').classList.remove('open');
    }
  });
}

function zoomCamera(factor) {
  state.transition = null;
  const target = controls.target.clone();
  const offset = camera.position.clone().sub(target).multiplyScalar(factor);
  const endPosition = target.clone().add(offset);
  const start = performance.now();
  const startPosition = camera.position.clone();
  const animation = {
    update(now) {
      const t = THREE.MathUtils.clamp((now - start) / 280, 0, 1);
      camera.position.lerpVectors(startPosition, endPosition, t);
      controls.update();
      return t >= 1;
    },
  };
  state.transition = animation;
}

async function init() {
  buildPlanetNav();
  renderInfo(null);
  createLabels();
  bindGlobalControls();
  updateSpeedUI();
  $('#sim-date').textContent = formatDate();

  try {
    const textures = await loadTextures((loaded, total) => {
      $('#loading-progress').textContent = `正在载入行星表面 ${loaded} / ${total}`;
    });
    starfield = createStarfield(textures);
    scene.add(starfield);
    solar = buildSolarSystem(scene, textures);
    // buildSolarSystem is async only for data import; normalize its return.
    if (solar instanceof Promise) solar = await solar;
    seasons = createSeasonsScene(scene, textures);
    eclipse = createEclipseScene(scene, textures);
    for (const p of solar.planets.values()) {
      p.mesh.userData.bodyId = p.data.id;
      for (const moon of p.moons) moon.mesh.userData.bodyId = moon.data.id;
    }
    updateDateAndBodies(simulatedDays);
    switchMode('system', false);
    camera.position.set(0, 82, 288);
    controls.target.set(0, 0, 0);
    controls.update();
    state.initialized = true;
    $('#loading').classList.add('done');
    setTimeout(() => { $('#gesture-hint').style.opacity = '0'; }, 9000);
    animate();
    window.solarDemo = { state, camera, scene, renderer, solar, seasons, eclipse, selectBody, switchMode };
  } catch (error) {
    console.error(error);
    $('#loading-progress').textContent = `初始化失败：${error.message}。请使用支持 WebGL 的现代浏览器。`;
  }
}

init();
