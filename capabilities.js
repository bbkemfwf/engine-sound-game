(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.RenderCapabilities = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function detectWebGL(gl) {
    const result = {
      available: Boolean(gl),
      antialias: false,
      depthTexture: false,
      floatTextures: false,
      maxTextureSize: 0,
      textureUnits: 0
    };
    if (!gl) return result;
    try {
      if (typeof gl.getContextAttributes === 'function') {
        const attributes = gl.getContextAttributes();
        result.antialias = Boolean(attributes && attributes.antialias);
      }
    } catch (error) {
      result.antialias = false;
    }
    try {
      if (typeof gl.getExtension === 'function') {
        result.depthTexture = Boolean(gl.getExtension('WEBGL_depth_texture'));
        result.floatTextures = Boolean(gl.getExtension('OES_texture_float'));
      }
    } catch (error) {
      result.depthTexture = false;
      result.floatTextures = false;
    }
    try {
      if (typeof gl.getParameter === 'function') {
        if (Number.isFinite(gl.MAX_TEXTURE_SIZE)) result.maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 0;
        if (Number.isFinite(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS)) result.textureUnits = gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS) || 0;
      }
    } catch (error) {
      result.maxTextureSize = 0;
      result.textureUnits = 0;
    }
    return result;
  }

  return { detectWebGL };
});
