const test = require('node:test');
const assert = require('node:assert/strict');
const logic = require('../logic.js');
const { MATERIALS } = require('../materials.js');

function createWebGLMock(options = {}) {
  const draws = [];
  const buffers = new Map();
  const attributes = new Map();
  const uniforms = new Map();
  let nextBuffer = 1;
  let boundBuffer = null;
  const gl = {
    VERTEX_SHADER: 1,
    FRAGMENT_SHADER: 2,
    COMPILE_STATUS: 3,
    LINK_STATUS: 4,
    ARRAY_BUFFER: 5,
    DYNAMIC_DRAW: 6,
    FLOAT: 7,
    TRIANGLES: 8,
    DEPTH_TEST: 9,
    CULL_FACE: 10,
    BLEND: 11,
    SRC_ALPHA: 12,
    ONE_MINUS_SRC_ALPHA: 13,
    COLOR_BUFFER_BIT: 1,
    DEPTH_BUFFER_BIT: 2,
    createShader: () => ({}),
    shaderSource() {},
    compileShader() {},
    getShaderParameter: () => true,
    getShaderInfoLog: () => '',
    createProgram: () => ({}),
    attachShader() {},
    linkProgram() {},
    getProgramParameter: () => true,
    getProgramInfoLog: () => '',
    useProgram() {},
    getAttribLocation: (program, name) => name,
    getUniformLocation: (program, name) => ({ name }),
    createBuffer: () => ({ id: nextBuffer++ }),
    bindBuffer: (target, buffer) => { boundBuffer = buffer; },
    bufferData: (target, data) => { buffers.set(boundBuffer.id, Array.from(data)); },
    enableVertexAttribArray() {},
    vertexAttribPointer: (name) => { attributes.set(name, boundBuffer.id); },
    drawArrays: (mode, first, count) => {
      draws.push({ count, position: buffers.get(attributes.get('aPosition')), material: buffers.get(attributes.get('aMaterial')), model: uniforms.get('uModel') });
    },
    viewport() {},
    clearColor() {},
    clear() {},
    enable() {},
    disable() {},
    uniformMatrix4fv: (location, transpose, value) => { uniforms.set(location.name, Array.from(value)); },
    uniform3fv: (location, value) => { uniforms.set(location.name, Array.from(value)); },
    uniform2fv: (location, value) => { uniforms.set(location.name, Array.from(value)); },
    uniform1f: (location, value) => { uniforms.set(location.name, value); },
    uniform1i() {},
    blendFunc() {},
    depthMask() {}
  };
  if (options.depthTexture) {
    Object.assign(gl, {
      TEXTURE0: 30,
      TEXTURE1: 31,
      TEXTURE2: 32,
      TEXTURE_2D: 33,
      RGBA: 34,
      UNSIGNED_BYTE: 35,
      DEPTH_COMPONENT: 36,
      UNSIGNED_INT: 37,
      TEXTURE_MIN_FILTER: 38,
      NEAREST: 39,
      TEXTURE_MAG_FILTER: 40,
      LINEAR: 41,
      TEXTURE_WRAP_S: 42,
      TEXTURE_WRAP_T: 43,
      CLAMP_TO_EDGE: 44,
      LINEAR_MIPMAP_LINEAR: 45,
      FRAMEBUFFER: 46,
      COLOR_ATTACHMENT0: 47,
      DEPTH_ATTACHMENT: 48,
      FRAMEBUFFER_COMPLETE: 1,
      getExtension: (name) => name === 'WEBGL_depth_texture' ? {} : null,
      createTexture: () => ({}),
      bindTexture() {},
      texImage2D() {},
      texParameteri() {},
      activeTexture() {},
      generateMipmap() {},
      createFramebuffer: () => ({}),
      bindFramebuffer() {},
      framebufferTexture2D() {},
      checkFramebufferStatus: () => gl.FRAMEBUFFER_COMPLETE
    });
  }
  return { gl, draws, uniforms };
}

test('WebGL road rain adds animated 3D geometry', () => {
  global.window = globalThis;
  require('../renderer.js');
  const { gl, draws } = createWebGLMock();
  const canvas = { width: 960, height: 600, getContext: (type) => type === 'webgl' ? gl : null };
  const renderer = window.EngineRenderer.create(canvas, logic);
  const state = logic.createState('comet', 'time-trial');
  state.timeOfDay = 'day';
  state.weather = 'rain';
  renderer.render(state, {}, 0, 0);
  const firstWorld = draws[0];
  const rainVertexCount = firstWorld.count;
  const firstPositions = firstWorld.position;
  draws.length = 0;
  renderer.render(state, {}, 0, 1000);
  const laterWorld = draws[0];
  assert.notDeepEqual(firstPositions, laterWorld.position);
  draws.length = 0;
  state.weather = 'clear';
  renderer.render(state, {}, 0, 0);
  assert.ok(rainVertexCount > draws[0].count);
});

test('low graphics quality disables contact shadows and reduces rain geometry', () => {
  global.window = globalThis;
  require('../renderer.js');
  const { gl, draws, uniforms } = createWebGLMock();
  const canvas = { width: 960, height: 600, getContext: (type) => type === 'webgl' ? gl : null };
  const renderer = window.EngineRenderer.create(canvas, logic);
  const state = logic.createState('comet', 'time-trial');
  state.weather = 'rain';
  state.quality = 'low';
  renderer.render(state, {}, 0, 0);
  const lowWorldCount = draws[0].count;
  assert.ok(!draws.some((draw) => draw.count === 60));
  assert.equal(uniforms.get('uReflections'), 0);
  draws.length = 0;
  state.quality = 'high';
  renderer.render(state, {}, 0, 0);
  assert.ok(draws.some((draw) => draw.count === 60));
  assert.ok(draws[0].count > lowWorldCount);
  assert.equal(uniforms.get('uReflections'), 1);
});

test('high quality enables the depth shadow pass only when supported', () => {
  global.window = globalThis;
  require('../renderer.js');
  const { gl, draws, uniforms } = createWebGLMock({ depthTexture: true });
  const canvas = { width: 960, height: 600, getContext: (type) => type === 'webgl' ? gl : null };
  const renderer = window.EngineRenderer.create(canvas, logic);
  const state = logic.createState('comet', 'time-trial');
  state.quality = 'high';
  state.timeMinutes = 720;
  state.weather = 'clear';
  renderer.render(state, {}, 0, 0);
  assert.equal(uniforms.get('uShadowEnabled'), 1);
  assert.ok(draws.length >= 5);
  draws.length = 0;
  state.quality = 'low';
  renderer.render(state, {}, 0, 0);
  assert.equal(uniforms.get('uShadowEnabled'), 0);
});

test('jet landing gear stays in the mesh and its shadow stays on the ground', () => {
  global.window = globalThis;
  require('../renderer.js');
  const { gl, draws, uniforms } = createWebGLMock();
  const canvas = { width: 960, height: 600, getContext: (type) => type === 'webgl' ? gl : null };
  const renderer = window.EngineRenderer.create(canvas, logic);
  const state = logic.createState('fighter-jet', 'time-trial');
  state.timeOfDay = 'day';
  state.weather = 'clear';
  state.altitude = 5;
  state.landingGear = false;
  renderer.render(state, {}, 0, 0);
  const shadow = draws.find((draw) => draw.count === 60);
  const retractedCar = draws[draws.length - 1];
  assert.ok(shadow);
  assert.ok(shadow.material.every((material) => material === MATERIALS.SHADOW));
  assert.ok(retractedCar.material.includes(MATERIALS.PAINT_METALLIC));
  assert.ok(retractedCar.material.includes(MATERIALS.GLASS));
  assert.equal(shadow.model[13], 0);
  assert.equal(retractedCar.model[13], 5);
  for (let index = 1; index < shadow.position.length; index += 3) {
    assert.ok(Math.abs(shadow.position[index] - 0.055) < 0.000001);
  }
  draws.length = 0;
  state.altitude = 0;
  state.landingGear = true;
  renderer.render(state, {}, 0, 0);
  const extendedCar = draws[draws.length - 1];
  assert.equal(retractedCar.count, extendedCar.count);
  assert.notDeepEqual(retractedCar.position, extendedCar.position);
  draws.length = 0;
  state.altitude = 80;
  state.landingGear = false;
  renderer.render(state, {}, 0, 0);
  const highShadow = draws.find((draw) => draw.count === 60);
  const highCar = draws[draws.length - 1];
  assert.equal(highShadow.model[13], 0);
  assert.equal(highCar.model[13], 80);
  const view = uniforms.get('uView');
  const projection = uniforms.get('uProjection');
  const lightDirection = uniforms.get('uLightDirection');
  assert.ok(Math.abs(Math.hypot(...lightDirection) - 1) < 0.000001);
  const transform = (matrix, point) => [
    matrix[0] * point[0] + matrix[4] * point[1] + matrix[8] * point[2] + matrix[12],
    matrix[1] * point[0] + matrix[5] * point[1] + matrix[9] * point[2] + matrix[13],
    matrix[2] * point[0] + matrix[6] * point[1] + matrix[10] * point[2] + matrix[14],
    matrix[3] * point[0] + matrix[7] * point[1] + matrix[11] * point[2] + matrix[15]
  ];
  for (const point of [[0, 0.055, state.progress], [0, 80.8, state.progress]]) {
    const viewPoint = transform(view, point);
    const clip = transform(projection, viewPoint);
    assert.ok(Math.abs(clip[0] / clip[3]) <= 1);
    assert.ok(Math.abs(clip[1] / clip[3]) <= 1);
  }
});
