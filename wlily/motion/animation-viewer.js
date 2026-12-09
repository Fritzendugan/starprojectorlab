import * as THREE from 'three';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { OrbitControls } from '../vendor/OrbitControls.js';

// Derived glTF motion playback; no VRM physics. Retain original unlit materials.
// reset() resets camera/expressions only; stopAnimation() restores original transforms.
// VRM 0 faces -Z. Move the camera, never rotate/rewrite the preserved asset.
const VIEWS = Object.freeze({ front: [0, 0, -1], back: [0, 0, 1], left: [-1, 0, 0], right: [1, 0, 0] });
const OWNERS = new WeakMap();
const BASE = new URL('.', import.meta.url);
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const abortError = () => new DOMException('Model load superseded or viewer disposed.', 'AbortError');
const materialsOf = (mesh) => Array.isArray(mesh.material) ? mesh.material : [mesh.material].filter(Boolean);

function abortable(promise, signal) {
  if (signal.aborted) {
    promise.catch(() => {}); // A parse already started may still fail after cancellation.
    return Promise.reject(abortError());
  }
  return new Promise((resolve, reject) => {
    const abort = () => reject(abortError());
    signal.addEventListener('abort', abort, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', abort));
  });
}

function freeze(value) {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

// A per-parse owner also catches dependencies resolving AFTER an aborted parse.
// No global Three cache, no shared asset resources across viewer/model instances.
function resourceOwner() {
  const resources = new Set();
  const freed = new WeakSet();
  const closedImages = new WeakSet();
  let retired = false;
  function releaseOne(item) {
    if (!item || freed.has(item)) return;
    freed.add(item);
    item.dispose?.();
    if (item.isTexture) {
      const images = Array.isArray(item.source?.data) ? item.source.data : [item.source?.data];
      for (const image of images) {
        if (image && typeof image.close === 'function' && !closedImages.has(image)) {
          closedImages.add(image);
          image.close();
        }
      }
    }
  }
  function add(item) {
    if (!item || freed.has(item)) return;
    if (retired) releaseOne(item);
    else resources.add(item);
  }
  function material(item) {
    for (const value of Object.values(item)) if (value?.isTexture) add(value);
    add(item);
  }
  function capture(item) {
    if (!item) return item;
    if (item.isTexture || item.isBufferGeometry) add(item);
    else if (item.isMaterial) material(item);
    else if (item.isObject3D) item.traverse((node) => {
      if (node.geometry) add(node.geometry);
      materialsOf(node).forEach(material);
      if (node.skeleton) add(node.skeleton);
    });
    return item;
  }
  return {
    capture,
    plugin(parser) {
      const getDependency = parser.getDependency.bind(parser);
      parser.getDependency = (type, index) => getDependency(type, index).then(capture);
      return { name: 'WLILY_resource_owner', afterRoot(gltf) { gltf.scenes.forEach(capture); } };
    },
    dispose() {
      retired = true;
      resources.forEach(releaseOne);
      resources.clear();
    },
  };
}

function prepareModel(gltf, model, owner, wireframe) {
  const root = gltf.scene;
  const json = gltf.parser.json;
  const vrm = json.extensions?.VRM;
  if (!vrm) throw new Error('This inspector expects a VRM 0 model.');
  const meshes = [];
  const materialSet = new Set();
  const bySourceMesh = new Map();
  const baseWeights = new Map();
  const warnings = [];
  root.traverse((node) => {
    if (!node.isMesh) return;
    meshes.push(node);
    // Mesh primitives carry their source mesh index; never guess from names/order.
    const association = gltf.parser.associations.get(node);
    const index = association?.meshes;
    if (Number.isInteger(index)) {
      if (!bySourceMesh.has(index)) bySourceMesh.set(index, []);
      bySourceMesh.get(index).push(node);
    }
    if (node.morphTargetInfluences) baseWeights.set(node, [...node.morphTargetInfluences]);
    node.frustumCulled = false; // Skinned/morph bounds otherwise become stale after expressions.
    for (const material of materialsOf(node)) {
      const materialIndex = gltf.parser.associations.get(material)?.materials;
      const raw = vrm.materialProperties?.[materialIndex];
      const cull = raw?.floatProperties?._CullMode;
      // Unity Cull Off/Front/Back -> Three DoubleSide/BackSide/FrontSide.
      // glTF's doubleSided cannot express a front-culled inverted-hull shell.
      if (cull === 0) material.side = THREE.DoubleSide;
      else if (cull === 1) material.side = THREE.BackSide;
      else if (cull === 2) material.side = THREE.FrontSide;
      material.toneMapped = false;
      material.wireframe = wireframe;
      material.needsUpdate = true;
      materialSet.add(material);
    }
  });
  if (!meshes.length) throw new Error('The model contains no renderable meshes.');
  const groups = new Map();
  for (const group of vrm.blendShapeMaster?.blendShapeGroups || []) {
    if (!group.binds?.length) continue;
    const name = group.name || group.presetName;
    if (!name || groups.has(name)) {
      warnings.push('Skipped an unnamed or duplicate expression group.');
      continue;
    }
    const binds = [];
    for (const bind of group.binds) {
      if (!Number.isInteger(bind.mesh) || !Number.isInteger(bind.index) || !Number.isFinite(bind.weight)) continue;
      for (const mesh of bySourceMesh.get(bind.mesh) || []) {
        if (mesh.morphTargetInfluences && bind.index >= 0 && bind.index < mesh.morphTargetInfluences.length) {
          binds.push({ mesh, index: bind.index, weight: bind.weight / 100 });
        }
      }
    }
    if (!binds.length) {
      warnings.push(`Expression ${name} has no usable mesh bindings.`);
      continue;
    }
    groups.set(name, { name, preset: group.presetName || 'unknown', binary: !!group.isBinary, binds, value: 0 });
  }
  root.updateMatrixWorld(true);
  for (const mesh of meshes) mesh.skeleton?.update();
  const bounds = new THREE.Box3().setFromObject(root, true);
  const size = bounds.getSize(new THREE.Vector3());
  if (bounds.isEmpty() || ![...bounds.min, ...bounds.max].every(Number.isFinite) || size.length() <= 0) {
    throw new Error('The model has invalid or empty bounds.');
  }
  // Re-capture material clones created by GLTFLoader's vertex-colour/normal handling.
  owner.capture(root);
  const bindTransforms = new Map();
  root.traverse((node) => bindTransforms.set(node, { position: node.position.clone(), quaternion: node.quaternion.clone(), scale: node.scale.clone() }));
  return {
    clips: gltf.animations, mixer: new THREE.AnimationMixer(root), action: null, playing: false, bindTransforms,
    root, owner, json, vrm, meshes, materials: [...materialSet], groups, baseWeights, bounds,
    center: bounds.getCenter(new THREE.Vector3()), radius: size.length() / 2,
    model: { id: model.id, file: model.file, source_member: model.source_member ?? null },
    associations: gltf.parser.associations, warnings, frames: 0,
  };
}

/**
 * Create one canvas in container. Requires importmap {"three":"./vendor/three.module.js"}.
 * Initialization rejects cleanly if WebGL2 is unavailable; the parent owns fallback UI.
 */
export async function createViewer(container, { onStatus, onExpressions, onAnimations } = {}) {
  if (!container || container.nodeType !== 1) throw new TypeError('A viewer container element is required.');
  if (OWNERS.has(container)) throw new Error('This container already owns a viewer. Dispose it before creating another.');
  const notify = (callback, payload) => {
    try { callback?.(payload); } catch (error) { console.error('Viewer callback failed:', error); }
  };
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'low-power' });
  } catch (error) {
    notify(onStatus, { state: 'error', message: 'WebGL2 is unavailable. Previews and downloads are still usable.', id: null });
    throw new Error('Cannot initialize the 3D viewer: WebGL2 is unavailable.', { cause: error });
  }
  const canvas = renderer.domElement;
  canvas.className = 'vrm-canvas';
  canvas.setAttribute('aria-label', 'Interactive 3D model. Drag to orbit; scroll or pinch to zoom.');
  canvas.setAttribute('role', 'img');
  canvas.tabIndex = 0;
  Object.assign(canvas.style, { width: '100%', height: '100%', display: 'block', touchAction: 'none' });
  container.appendChild(canvas);
  OWNERS.set(container, canvas);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = false;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#17141f');
  const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 100);
  camera.position.set(0, 1, -4);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = false; // Demand rendering: no idle frame loop.
  controls.autoRotateSpeed = 1.2;
  controls.target.set(0, 1, 0);
  controls.update();
  const grid = new THREE.GridHelper(1, 10, 0x70647d, 0x3b3545);
  grid.visible = false;
  scene.add(grid);
  let current = null;
  let pending = null;
  let generation = 0;
  let disposed = false;
  let contextLost = false;
  let raf = 0;
  let drawing = false;
  let lastTime = 0;
  let frames = 0;
  let rotate = false;
  let animationSpeed = 1;
  let wireframe = false;
  let view = 'front';
  let state = 'idle';
  let message = '';
  let requestedId = null;
  let width = 0;
  let height = 0;
  let dpr = 1;
  let loadTimer = null;
  const alive = () => { if (disposed) throw new Error('This viewer has been disposed.'); };
  function status(next, text, id = requestedId) {
    state = next;
    message = text;
    notify(onStatus, { state: next, message: text, id });
  }
  function expressionList() {
    return current ? [...current.groups.values()].map(({ name, preset }) => ({ name, preset })) : [];
  }
  function getAnimations() {
    return freeze(current ? current.clips.map(({ name, duration }) => ({ name, duration })) : []);
  }
  function animationState() {
    return { name: current?.action?.getClip().name ?? null, time: current?.action?.time ?? 0,
      duration: current?.action?.getClip().duration ?? 0, playing: !!current?.playing, speed: animationSpeed };
  }
  function updateSkeleton() {
    if (!current) return;
    current.root.updateMatrixWorld(true);
    for (const mesh of current.meshes) mesh.skeleton?.update();
  }
  function restoreBindPose() {
    if (!current) return;
    current.mixer.stopAllAction();
    for (const [node, bind] of current.bindTransforms) {
      node.position.copy(bind.position); node.quaternion.copy(bind.quaternion); node.scale.copy(bind.scale);
    }
    current.action = null; current.playing = false;
    updateSkeleton();
  }
  function stopAnimation() {
    alive(); restoreBindPose(); lastTime = 0; requestRender();
    return animationState();
  }
  function playAnimation(name) {
    alive();
    const clip = current?.clips.find((clip) => clip.name === name);
    if (!clip) throw new RangeError(`No animation named ${name}.`);
    if (current.action?.getClip() !== clip) {
      restoreBindPose();
      current.action = current.mixer.clipAction(clip).reset().setLoop(THREE.LoopRepeat, Infinity).play();
    }
    current.action.paused = false;
    current.action.setEffectiveTimeScale(animationSpeed);
    current.playing = true;
    current.mixer.update(0); updateSkeleton(); lastTime = 0; requestRender();
    return animationState();
  }
  function pauseAnimation() {
    alive();
    if (current?.action) current.action.paused = true;
    if (current) current.playing = false;
    lastTime = 0; requestRender(); return animationState();
  }
  function setAnimationTime(seconds) {
    alive();
    if (!Number.isFinite(seconds)) throw new TypeError('Animation time must be finite.');
    if (!current?.action) throw new Error('Select an animation before seeking.');
    current.action.time = clamp(seconds, 0, current.action.getClip().duration);
    current.mixer.update(0); updateSkeleton(); lastTime = 0; requestRender();
    return animationState();
  }
  function setAnimationSpeed(rate) {
    alive();
    if (!Number.isFinite(rate) || rate <= 0) throw new RangeError('Animation speed must be finite and positive.');
    animationSpeed = rate;
    if (current?.action) current.action.setEffectiveTimeScale(rate);
    lastTime = 0; requestRender(); return animationState();
  }
  function fitDistance(direction) {
    if (!current) return 4;
    const right = new THREE.Vector3().crossVectors(camera.up, direction).normalize();
    // At an orbit pole, use the camera's actual right vector.
    if (right.lengthSq() < 0.5) right.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
    const up = new THREE.Vector3().crossVectors(direction, right).normalize();
    const tanY = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const tanX = tanY * camera.aspect;
    let distance = current.radius * 0.1;
    for (const x of [current.bounds.min.x, current.bounds.max.x]) {
      for (const y of [current.bounds.min.y, current.bounds.max.y]) {
        for (const z of [current.bounds.min.z, current.bounds.max.z]) {
          const offset = new THREE.Vector3(x, y, z).sub(current.center);
          distance = Math.max(distance, offset.dot(direction) + 1.12 * Math.max(Math.abs(offset.dot(right)) / tanX, Math.abs(offset.dot(up)) / tanY));
        }
      }
    }
    return distance;
  }
  function cameraLimits() {
    if (!current) return;
    const centerDistance = camera.position.distanceTo(current.center);
    // Keep depth precision at full-model distances (thin outline shells matter),
    // while allowing close inspection without clipping at the old fit distance.
    camera.near = Math.max(current.radius / 1000, centerDistance - current.radius * 1.5, 0.00001);
    camera.far = Math.max(current.radius * 8, centerDistance + current.radius * 4);
    controls.minDistance = current.radius * 0.025;
    controls.maxDistance = Math.max(current.radius * 50, fitDistance(camera.position.clone().sub(controls.target).normalize()) * 5);
    camera.updateProjectionMatrix();
  }
  function setView(name) {
    alive();
    if (!Object.hasOwn(VIEWS, name)) throw new RangeError('View must be front, back, left, or right.');
    view = name;
    const direction = new THREE.Vector3(...VIEWS[name]);
    controls.target.copy(current?.center || new THREE.Vector3(0, 1, 0));
    camera.position.copy(controls.target).addScaledVector(direction, fitDistance(direction));
    cameraLimits();
    // Do not allow enabled auto-rotation to perturb a named view/reset immediately.
    const auto = controls.autoRotate;
    controls.autoRotate = false;
    controls.update();
    controls.autoRotate = auto;
    requestRender();
  }
  function resize() {
    if (disposed) return;
    const style = getComputedStyle(container);
    const w = Math.max(0, Math.floor(container.clientWidth - parseFloat(style.paddingLeft || 0) - parseFloat(style.paddingRight || 0)));
    const h = Math.max(0, Math.floor(container.clientHeight - parseFloat(style.paddingTop || 0) - parseFloat(style.paddingBottom || 0)));
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    if (w === width && h === height && ratio === dpr) return;
    const direction = camera.position.clone().sub(controls.target).normalize();
    const zoomRatio = camera.position.distanceTo(controls.target) / fitDistance(direction);
    const oldAspect = camera.aspect;
    width = w; height = h; dpr = ratio;
    renderer.setPixelRatio(dpr);
    renderer.setSize(Math.max(1, width), Math.max(1, height), false);
    camera.aspect = width && height ? width / height : oldAspect;
    if (current && width && height) {
      camera.position.copy(controls.target).addScaledVector(direction, fitDistance(direction) * zoomRatio);
      cameraLimits();
    }
    camera.updateProjectionMatrix();
    requestRender();
  }
  function renderNow() {
    if (disposed || contextLost || !width || !height) return false;
    updateSkeleton();
    renderer.render(scene, camera);
    frames++;
    if (current) current.frames++;
    return true;
  }
  function frame(time) {
    raf = 0;
    if (disposed || contextLost || document.hidden) return;
    drawing = true;
    try {
      resize();
      if (current?.playing) current.mixer.update(lastTime ? Math.min((time - lastTime) / 1000, 0.1) : 0);
      if (rotate && current) {
        controls.update(lastTime ? Math.min((time - lastTime) / 1000, 0.1) : 0);
        view = 'orbit';
      }
      renderNow();
    } catch (error) {
      rotate = false;
      if (current) current.playing = false;
      controls.autoRotate = false;
      status('error', `Rendering failed: ${error.message}`);
    } finally { drawing = false; }
    lastTime = time;
    if ((rotate || current?.playing) && current && width && height) requestRender();
  }
  function requestRender() {
    if (!disposed && !contextLost && !drawing && !raf && !document.hidden) raf = requestAnimationFrame(frame);
  }
  const onControlsChange = () => { cameraLimits(); requestRender(); };
  const onControlsStart = () => { view = 'orbit'; };
  controls.addEventListener('change', onControlsChange);
  controls.addEventListener('start', onControlsStart);
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
  observer?.observe(container);
  window.addEventListener('resize', resize);
  const onVisibility = () => {
    lastTime = 0;
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
    else { resize(); requestRender(); }
  };
  document.addEventListener('visibilitychange', onVisibility);
  const onContextLost = (event) => {
    event.preventDefault();
    contextLost = true;
    controls.enabled = false;
    cancelAnimationFrame(raf); raf = 0;
    status('error', 'The graphics context was lost. Waiting for browser recovery; previews and downloads remain usable.');
  };
  const onContextRestored = () => {
    if (disposed) return;
    contextLost = false;
    controls.enabled = true;
    lastTime = 0;
    requestRender();
    if (pending) status('loading', 'Graphics restored. Loading model…');
    else if (current) status('ready', 'Graphics restored.', current.model.id);
  };
  canvas.addEventListener('webglcontextlost', onContextLost);
  canvas.addEventListener('webglcontextrestored', onContextRestored);

  function releaseCurrent() {
    if (!current) return;
    current.mixer.stopAllAction();
    current.mixer.uncacheRoot(current.root);
    scene.remove(current.root);
    current.owner.dispose();
    current = null;
    renderer.renderLists.dispose();
  }
  function applyExpressions() {
    if (!current) return;
    for (const [mesh, weights] of current.baseWeights) {
      weights.forEach((weight, index) => { mesh.morphTargetInfluences[index] = weight; });
    }
    for (const group of current.groups.values()) {
      const value = group.binary ? (group.value >= 0.5 ? 1 : 0) : group.value;
      for (const bind of group.binds) bind.mesh.morphTargetInfluences[bind.index] += bind.weight * value;
    }
    // Shared target contributions accumulate rather than the last slider winning.
    for (const [mesh] of current.baseWeights) {
      mesh.morphTargetInfluences.forEach((weight, index) => { mesh.morphTargetInfluences[index] = clamp(weight, 0, 1); });
    }
    requestRender();
  }
  function clearExpressions() {
    alive();
    if (current) for (const group of current.groups.values()) group.value = 0;
    applyExpressions();
  }
  async function loadModel(model) {
    alive();
    const token = ++generation;
    pending?.abort();
    clearTimeout(loadTimer);
    const controller = new AbortController();
    pending = controller;
    requestedId = model?.id ?? null;
    releaseCurrent();
    notify(onExpressions, []);
    notify(onAnimations, []);
    status('loading', 'Loading derived animated GLB…');
    requestRender();
    const owner = resourceOwner();
    const resourceErrors = [];
    let adopted = false;
    let timedOut = false;
    loadTimer = setTimeout(() => { timedOut = true; controller.abort(); }, 90000);
    try {
      if (!model || typeof model.file !== 'string' || typeof model.id !== 'string') throw new TypeError('Model requires manifest id and file strings.');
      const url = new URL(model.file, BASE);
      if (url.origin !== BASE.origin || !['http:', 'https:'].includes(url.protocol)) throw new Error('Models must be served locally from this site over HTTP(S).');
      const response = await fetch(url, { signal: controller.signal, credentials: 'same-origin', redirect: 'error' });
      if (!response.ok) throw new Error(`Model request failed (HTTP ${response.status}).`);
      const data = await response.arrayBuffer();
      if (disposed || token !== generation) throw abortError();
      const manager = new THREE.LoadingManager();
      manager.setURLModifier((resource) => {
        if (/^(blob:|data:)/.test(resource)) return resource;
        const asset = new URL(resource, url);
        if (asset.origin !== BASE.origin) throw new Error('External model resources are disabled.');
        return asset.href;
      });
      manager.onError = (resource) => resourceErrors.push(resource);
      const loader = new GLTFLoader(manager);
      loader.register((parser) => owner.plugin(parser));
      const gltf = await abortable(loader.parseAsync(data, new URL('.', url).href), controller.signal);
      if (disposed || token !== generation) throw abortError();
      if (timedOut) throw new Error('Model loading timed out. Try selecting it again.');
      if (resourceErrors.length) throw new Error('One or more embedded model resources could not be decoded.');
      const prepared = prepareModel(gltf, model, owner, wireframe);
      current = prepared;
      scene.add(current.root);
      grid.position.set(current.center.x, current.bounds.min.y - current.radius * 0.002, current.center.z);
      grid.scale.setScalar(current.radius * 3);
      setView('front');
      renderNow(); // A ready model has passed a real render, unless its container is hidden.
      adopted = true;
      canvas.setAttribute('aria-label', `Interactive 3D model: ${model.id}. Drag to orbit; scroll or pinch to zoom.`);
      notify(onExpressions, expressionList());
      notify(onAnimations, getAnimations());
      if (!contextLost) status('ready', 'Original pose · derived clips ready · unlit textures', model.id);
      return getState();
    } catch (error) {
      if (token !== generation || disposed) throw abortError();
      if (current?.owner === owner) releaseCurrent();
      const failure = timedOut ? new Error('Model loading timed out. Try selecting it again.') : error;
      status('error', `Could not load model: ${failure.message}`, requestedId);
      requestRender();
      throw failure;
    } finally {
      if (!adopted) owner.dispose();
      if (token === generation) {
        clearTimeout(loadTimer);
        loadTimer = null;
        pending = null;
      }
    }
  }
  function getState() {
    const materialInfo = current?.materials.map((material) => {
      const index = current.associations.get(material)?.materials ?? null;
      return {
        index, name: material.name, type: material.type,
        unlit: material.isMeshBasicMaterial === true,
        side: ['front', 'back', 'double'][material.side],
        sourceCullMode: current.vrm.materialProperties?.[index]?.floatProperties?._CullMode ?? null,
        transparent: material.transparent, opacity: material.opacity, alphaTest: material.alphaTest,
        vertexColors: material.vertexColors, textured: !!material.map, wireframe: material.wireframe,
      };
    }) || [];
    const meshInfo = current?.meshes.map((mesh) => ({
      name: mesh.name, sourceMesh: current.associations.get(mesh)?.meshes ?? null,
      sourcePrimitive: current.associations.get(mesh)?.primitives ?? null,
      vertices: mesh.geometry.attributes.position?.count || 0,
      triangles: (mesh.geometry.index?.count ?? mesh.geometry.attributes.position?.count ?? 0) / 3,
      skinned: !!mesh.isSkinnedMesh, morphTargets: mesh.morphTargetInfluences?.length || 0,
      morphInfluences: mesh.morphTargetInfluences ? [...mesh.morphTargetInfluences] : [],
    })) || [];
    return freeze({
      animation: animationState(), animations: getAnimations(),
      state: disposed ? 'disposed' : state, message, id: current?.model.id ?? null,
      loadedId: current?.model.id ?? null, requestedId, loaded: current ? { ...current.model } : null,
      threeRevision: THREE.REVISION, materials: materialInfo, meshes: meshInfo,
      bounds: current ? {
        min: current.bounds.min.toArray(), max: current.bounds.max.toArray(),
        size: current.bounds.getSize(new THREE.Vector3()).toArray(), center: current.center.toArray(),
      } : null,
      camera: { position: camera.position.toArray(), target: controls.target.toArray(), near: camera.near, far: camera.far, fov: camera.fov, aspect: camera.aspect, view, frontAxis: '-Z' },
      renderedFrames: frames, modelRenderedFrames: current?.frames || 0,
      viewport: { width, height, dpr, pixelWidth: canvas.width, pixelHeight: canvas.height },
      rotate, wireframe, grid: grid.visible, background: `#${scene.background.getHexString()}`,
      contextLost, expressions: current ? [...current.groups.values()].map(({ name, preset, value, binds }) => ({ name, preset, value, resolvedBindings: binds.length })) : [],
      warnings: current ? [...current.warnings] : [],
      memory: { geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures },
    });
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    generation++;
    pending?.abort(); pending = null;
    clearTimeout(loadTimer);
    cancelAnimationFrame(raf); raf = 0;
    observer?.disconnect();
    window.removeEventListener('resize', resize);
    document.removeEventListener('visibilitychange', onVisibility);
    canvas.removeEventListener('webglcontextlost', onContextLost);
    canvas.removeEventListener('webglcontextrestored', onContextRestored);
    controls.removeEventListener('change', onControlsChange);
    controls.removeEventListener('start', onControlsStart);
    controls.dispose();
    releaseCurrent();
    grid.geometry.dispose();
    materialsOf(grid).forEach((material) => material.dispose());
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
    OWNERS.delete(container);
  }
  resize();
  requestRender();
  return Object.freeze({
    loadModel, getState, setView, clearExpressions, dispose,
    playAnimation, pauseAnimation, stopAnimation, setAnimationTime, setAnimationSpeed, getAnimations,
    reset() { alive(); rotate = false; controls.autoRotate = false; clearExpressions(); setView('front'); },
    zoom(factor) {
      alive();
      if (!Number.isFinite(factor) || factor <= 0) throw new RangeError('Zoom factor must be a positive number; >1 zooms in.');
      const direction = camera.position.clone().sub(controls.target);
      const distance = clamp(direction.length() / factor, controls.minDistance, controls.maxDistance);
      camera.position.copy(controls.target).addScaledVector(direction.normalize(), distance);
      cameraLimits(); requestRender();
    },
    setRotate(enabled) { alive(); rotate = !!enabled; controls.autoRotate = rotate; lastTime = 0; requestRender(); },
    setWireframe(enabled) {
      alive(); wireframe = !!enabled;
      for (const material of current?.materials || []) { material.wireframe = wireframe; material.needsUpdate = true; }
      requestRender();
    },
    setGrid(enabled) { alive(); grid.visible = !!enabled; requestRender(); },
    setBackground(cssHex) {
      alive();
      if (typeof cssHex !== 'string' || !/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(cssHex)) throw new TypeError('Background must be #rgb or #rrggbb.');
      scene.background.set(cssHex); requestRender();
    },
    setExpression(name, value) {
      alive();
      const group = current?.groups.get(name);
      if (!group) throw new RangeError(`No usable source expression named ${name}.`);
      if (!Number.isFinite(value)) throw new TypeError('Expression value must be a number from 0 to 1.');
      group.value = clamp(value, 0, 1); applyExpressions();
    },
    screenshot() {
      alive();
      if (!current) throw new Error('Load a model before taking a screenshot.');
      if (contextLost) throw new Error('The graphics context is currently unavailable.');
      resize();
      if (!renderNow()) throw new Error('The viewer must have a nonzero visible size for a screenshot.');
      // Read immediately, without costly preserveDrawingBuffer or an idle render loop.
      return canvas.toDataURL('image/png');
    },
  });
}
