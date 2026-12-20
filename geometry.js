(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Geometry = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  const Materials = root.GameMaterials || (typeof require === 'function' ? require('./materials.js') : null);
  if (!Materials) throw new Error('Materials failed to load');
  const M = Materials.MATERIALS;

  function emptyData() {
    return { positions: [], normals: [], colors: [], materials: [] };
  }

  function normalize(vector) {
    const length = Math.hypot(vector[0], vector[1], vector[2]) || 1;
    return [vector[0] / length, vector[1] / length, vector[2] / length];
  }

  function cross(a, b) {
    return [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0]
    ];
  }

  function pushVertex(data, point, normal, color, material = M.DEFAULT) {
    data.positions.push(point[0], point[1], point[2]);
    data.normals.push(normal[0], normal[1], normal[2]);
    data.colors.push(color[0], color[1], color[2]);
    data.materials.push(material);
  }

  function addTriangle(data, a, b, c, color, material = M.DEFAULT) {
    const normal = normalize(cross(
      [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    ));
    pushVertex(data, a, normal, color, material);
    pushVertex(data, b, normal, color, material);
    pushVertex(data, c, normal, color, material);
  }

  function addQuad(data, a, b, c, d, color, material = M.DEFAULT) {
    addTriangle(data, a, b, c, color, material);
    addTriangle(data, a, c, d, color, material);
  }

  function addBox(data, center, size, color, material = M.DEFAULT) {
    const x = center[0];
    const y = center[1];
    const z = center[2];
    const width = size[0];
    const height = size[1];
    const depth = size[2];
    const x0 = x - width / 2;
    const x1 = x + width / 2;
    const y0 = y - height / 2;
    const y1 = y + height / 2;
    const z0 = z - depth / 2;
    const z1 = z + depth / 2;
    const faces = [
      [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]],
      [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]],
      [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]],
      [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]],
      [[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]],
      [[x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [x1, y0, z0]]
    ];
    faces.forEach((face) => addQuad(data, face[0], face[1], face[2], face[3], color, material));
  }

  function addTaperedBox(data, center, size, topScaleX, topScaleZ, color, material = M.DEFAULT) {
    const x = center[0];
    const y = center[1];
    const z = center[2];
    const width = size[0] / 2;
    const height = size[1] / 2;
    const depth = size[2] / 2;
    const topWidth = width * topScaleX;
    const topDepth = depth * topScaleZ;
    const y0 = y - height;
    const y1 = y + height;
    const bottom = [
      [x - width, y0, z + depth],
      [x + width, y0, z + depth],
      [x + width, y0, z - depth],
      [x - width, y0, z - depth]
    ];
    const top = [
      [x - topWidth, y1, z + topDepth],
      [x + topWidth, y1, z + topDepth],
      [x + topWidth, y1, z - topDepth],
      [x - topWidth, y1, z - topDepth]
    ];
    addQuad(data, bottom[0], bottom[1], top[1], top[0], color, material);
    addQuad(data, bottom[2], bottom[3], top[3], top[2], color, material);
    addQuad(data, top[0], top[1], top[2], top[3], color, material);
    addQuad(data, bottom[3], bottom[2], bottom[1], bottom[0], color, material);
    addQuad(data, bottom[0], top[0], top[3], bottom[3], color, material);
    addQuad(data, bottom[1], bottom[2], top[2], top[1], color, material);
  }

  function addCylinder(data, center, radius, length, segments, color, material = M.DEFAULT) {
    const x = center[0];
    const y = center[1];
    const z = center[2];
    const x0 = x - length / 2;
    const x1 = x + length / 2;
    for (let index = 0; index < segments; index += 1) {
      const angle0 = (index / segments) * Math.PI * 2;
      const angle1 = ((index + 1) / segments) * Math.PI * 2;
      const y0 = y + Math.sin(angle0) * radius;
      const z0 = z + Math.cos(angle0) * radius;
      const y1 = y + Math.sin(angle1) * radius;
      const z1 = z + Math.cos(angle1) * radius;
      addQuad(data, [x0, y0, z0], [x1, y0, z0], [x1, y1, z1], [x0, y1, z1], color, material);
      addTriangle(data, [x0, y, z], [x0, y0, z0], [x0, y1, z1], color, material);
      addTriangle(data, [x1, y, z], [x1, y1, z1], [x1, y0, z0], color, material);
    }
  }

  function addCylinderZ(data, center, radius, length, segments, color, material = M.DEFAULT) {
    const x = center[0];
    const y = center[1];
    const z = center[2];
    const z0 = z - length / 2;
    const z1 = z + length / 2;
    for (let index = 0; index < segments; index += 1) {
      const angle0 = (index / segments) * Math.PI * 2;
      const angle1 = ((index + 1) / segments) * Math.PI * 2;
      const x0 = x + Math.cos(angle0) * radius;
      const y0 = y + Math.sin(angle0) * radius;
      const x1 = x + Math.cos(angle1) * radius;
      const y1 = y + Math.sin(angle1) * radius;
      addQuad(data, [x0, y0, z0], [x0, y0, z1], [x1, y1, z1], [x1, y1, z0], color, material);
      addTriangle(data, [x, y, z0], [x1, y1, z0], [x0, y0, z0], color, material);
      addTriangle(data, [x, y, z1], [x0, y0, z1], [x1, y1, z1], color, material);
    }
  }

  return { emptyData, normalize, cross, pushVertex, addTriangle, addQuad, addBox, addTaperedBox, addCylinder, addCylinderZ };
});
