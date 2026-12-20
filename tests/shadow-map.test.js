const test = require('node:test');
const assert = require('node:assert/strict');
const ShadowMapping = require('../shadow-map.js');

function identity() {
  const value = new Float32Array(16);
  value[0] = 1;
  value[5] = 1;
  value[10] = 1;
  value[15] = 1;
  return value;
}

function createGL() {
  const state = {
    draws: [],
    uniforms: new Map(),
    deletedTextures: [],
    deletedFramebuffers: [],
    boundFramebuffer: undefined,
    status: 1,
    FRAMEBUFFER_COMPLETE: 1,
    TEXTURE_2D: 2,
    RGBA: 3,
    UNSIGNED_BYTE: 4,
    TEXTURE_MIN_FILTER: 5,
    NEAREST: 6,
    TEXTURE_MAG_FILTER: 7,
    DEPTH_COMPONENT: 8,
    UNSIGNED_INT: 9,
    TEXTURE_WRAP_S: 10,
    TEXTURE_WRAP_T: 11,
    CLAMP_TO_EDGE: 12,
    FRAMEBUFFER: 13,
    COLOR_ATTACHMENT0: 14,
    DEPTH_ATTACHMENT: 15,
    VERTEX_SHADER: 16,
    FRAGMENT_SHADER: 17,
    COMPILE_STATUS: 18,
    LINK_STATUS: 19,
    ARRAY_BUFFER: 20,
    FLOAT: 21,
    TRIANGLES: 22,
    BLEND: 23,
    CULL_FACE: 24,
    DEPTH_TEST: 25,
    COLOR_BUFFER_BIT: 1,
    DEPTH_BUFFER_BIT: 2
  };
  state.getExtension = (name) => name === 'WEBGL_depth_texture' ? {} : null;
  state.createTexture = () => ({});
  state.bindTexture = () => {};
  state.texImage2D = () => {};
  state.texParameteri = () => {};
  state.createFramebuffer = () => ({});
  state.bindFramebuffer = (target, framebuffer) => { state.boundFramebuffer = framebuffer; };
  state.framebufferTexture2D = () => {};
  state.checkFramebufferStatus = () => state.status;
  state.createShader = () => ({});
  state.shaderSource = () => {};
  state.compileShader = () => {};
  state.getShaderParameter = () => true;
  state.getShaderInfoLog = () => '';
  state.deleteShader = () => {};
  state.createProgram = () => ({});
  state.attachShader = () => {};
  state.linkProgram = () => {};
  state.getProgramParameter = () => true;
  state.deleteProgram = () => {};
  state.getAttribLocation = (program, name) => name === 'aPosition' ? 0 : 1;
  state.getUniformLocation = (program, name) => ({ name });
  state.viewport = () => {};
  state.depthMask = () => {};
  state.disable = () => {};
  state.enable = () => {};
  state.clearColor = () => {};
  state.clear = () => {};
  state.useProgram = () => {};
  state.uniformMatrix4fv = (location, transpose, value) => state.uniforms.set(location.name, Array.from(value));
  state.bindBuffer = () => {};
  state.enableVertexAttribArray = () => {};
  state.vertexAttribPointer = () => {};
  state.drawArrays = (mode, first, count) => state.draws.push({ mode, first, count });
  state.deleteTexture = (texture) => state.deletedTextures.push(texture);
  state.deleteFramebuffer = (framebuffer) => state.deletedFramebuffers.push(framebuffer);
  return state;
}

test('shadow matrices use a finite light view and orthographic projection', () => {
  const view = ShadowMapping.lookAt([0, 0, 10], [0, 0, 0], [0, 1, 0]);
  const projection = ShadowMapping.orthographic(-10, 10, -10, 10, 1, 100);
  const matrix = ShadowMapping.shadowMatrix(view, projection);
  assert.equal(view[14], -10);
  assert.ok(Math.abs(projection[0] - 0.1) < 0.000001);
  assert.equal(matrix.length, 16);
  assert.ok(matrix.every(Number.isFinite));
  assert.deepEqual(Array.from(ShadowMapping.multiply(identity(), identity())), Array.from(identity()));
  const camera = ShadowMapping.lightCamera([0, 1, 0], [0, 0, 0]);
  assert.ok(camera.eye[1] > 0);
  assert.ok(camera.view.every(Number.isFinite));
  assert.ok(camera.projection.every(Number.isFinite));
});

test('shadow map renders depth geometry and releases GPU resources', () => {
  const gl = createGL();
  const shadow = ShadowMapping.create(gl, 128);
  assert.ok(shadow);
  assert.equal(gl.boundFramebuffer, null);
  shadow.begin(identity(), identity());
  assert.ok(gl.boundFramebuffer);
  shadow.draw({ position: {}, material: {}, count: 3 }, identity());
  shadow.end();
  assert.equal(gl.boundFramebuffer, null);
  assert.equal(gl.draws.length, 1);
  assert.equal(gl.draws[0].count, 3);
  assert.equal(gl.uniforms.get('uModel').length, 16);
  shadow.dispose();
  assert.equal(gl.deletedFramebuffers.length, 1);
  assert.equal(gl.deletedTextures.length, 2);
});

test('shadow map fails safely and cleans up incomplete framebuffers', () => {
  const gl = createGL();
  gl.status = 999;
  assert.equal(ShadowMapping.create(gl, 128), null);
  assert.equal(gl.deletedFramebuffers.length, 1);
  assert.equal(gl.deletedTextures.length, 2);
  assert.equal(ShadowMapping.create(null), null);
});
