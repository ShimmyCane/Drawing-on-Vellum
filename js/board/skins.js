/* Drawing on Vellum: what a 3-D view shows when its textures are on. A part may carry
   skin: { axis: 'x' | 'y', out: 1 | -1, seeds: [[x, y, z, petals]], lines: [[[x, y, z]...]] }: black stripes that start as a
   dot at each seed, square off, turn wavy and then petalled, until they run into each other. They are worked out from where
   a place is in the model, so they carry on across the pieces of a wall and over its glass. lines are drawn on top, on the
   side out points to. A rod with light: 'rgb' is a rope light whose colours run along it. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const MOST = 16, // seeds on one wall
    STRIPE = 23; // inches from one black stripe to the next

  const PATTERN = `
    uniform vec4 uSeeds[${MOST}]; uniform int uCount; uniform int uAxis; uniform float uGlass;
    varying vec3 vModel; varying vec3 vFace;
    float shaped(float d, float th, float n) {
      float k = d / ${STRIPE}.0;
      float square = 0.86 / max(abs(cos(th - 0.785)), abs(sin(th - 0.785)));
      float wave = 1.0 + 0.11 * sin(2.0 * n * th);
      float petal = 0.72 + 0.55 * pow(abs(cos(n * th * 0.5)), 0.6);
      float v = mix(1.0, square, clamp(k - 0.8, 0.0, 1.0));
      v = mix(v, wave, clamp((k - 3.0) / 1.2, 0.0, 1.0));
      return mix(v, petal, clamp((k - 4.8) / 1.6, 0.0, 1.0));
    }
    float inked() {
      vec3 face = abs(vFace);
      if ((uAxis == 0 ? face.x : face.y) < 0.9) return 0.0; // the edges of a wall stay plain
      float a = 1e9, b = 1e9;
      for (int i = 0; i < ${MOST}; i++) {
        if (i >= uCount) break;
        vec4 s = uSeeds[i];
        vec3 q = vModel - s.xyz;
        vec2 p = uAxis == 0 ? q.yz : q.xz;
        float r = length(p), th = atan(p.y, p.x + 1e-4);
        float d = r / shaped(r, th, s.w);
        d = r / shaped(d, th, s.w);
        if (d < a) { b = a; a = d; } else if (d < b) b = d;
      }
      if (a > 1e8) return 0.0;
      float f = fract(a / ${STRIPE}.0), soft = clamp(fwidth(a / ${STRIPE}.0), 0.001, 0.5);
      float stripe = smoothstep(0.0, soft, f) - smoothstep(0.5, 0.5 + soft, f);
      float meet = 1.0 - smoothstep(4.0, 5.0 + fwidth(a), b - a); // where two run into each other
      return max(stripe, meet);
    }`;

  // part: with a skin. matrix: where its box sits, in model inches. o: { glass, cut, offset }
  function wall(T, part, matrix, o) {
    const seeds = (part.skin.seeds || []).slice(0, MOST),
      list = Array.from({ length: MOST }, (_, i) => new T.Vector4(...(seeds[i] || [0, 0, 0, 1])));
    const material = new T.MeshBasicMaterial({ transparent: o.glass, depthWrite: !o.glass, clippingPlanes: o.cut });
    Object.assign(material, { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        uSeeds: { value: list },
        uCount: { value: seeds.length },
        uAxis: { value: part.skin.axis === 'y' ? 1 : 0 },
        uGlass: { value: o.glass ? 1 : 0 },
        uPart: { value: matrix },
      });
      shader.vertexShader = `uniform mat4 uPart; varying vec3 vModel; varying vec3 vFace;\n${shader.vertexShader}`.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n vModel = (uPart * vec4(position, 1.0)).xyz; vFace = mat3(uPart) * normal;',
      );
      shader.fragmentShader = `${PATTERN}\n${shader.fragmentShader}`.replace(
        '#include <color_fragment>',
        `float ink = inked();
         diffuseColor.rgb = mix(uGlass > 0.5 ? vec3(0.32, 0.6, 0.8) : vec3(0.9, 0.88, 0.83), vec3(0.008), ink);
         diffuseColor.a = uGlass > 0.5 ? mix(0.3, 0.96, ink) : 1.0;`,
      );
    };
    material.customProgramCacheKey = () => 'vellum-stripes';
    return material;
  }

  // Flat strips along the lines, lift inches out from the face of the part they are on.
  function strips(T, part, width, lift, colour, cut) {
    const across = part.skin.axis === 'y' ? 1 : 0,
      along = 1 - across,
      out = part.skin.out < 0 ? -1 : 1,
      plane = part.center[across] + out * (part.size[across] / 2 + lift),
      points = [];
    const put = (a, z) => {
      const p = [0, 0, z];
      p[across] = plane;
      p[along] = a;
      points.push(...p);
    };
    for (const line of part.skin.lines)
      for (let i = 1; i < line.length; i++) {
        const a = [line[i - 1][along], line[i - 1][2]],
          b = [line[i][along], line[i][2]],
          long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
          d = [((b[0] - a[0]) / long) * (width / 2), ((b[1] - a[1]) / long) * (width / 2)],
          corner = (p, way, side) => [p[0] + way * d[0] - side * d[1], p[1] + way * d[1] + side * d[0]];
        const q = [corner(a, -1, -1), corner(b, 1, -1), corner(b, 1, 1), corner(a, -1, 1)];
        for (const k of [0, 1, 2, 0, 2, 3]) put(...q[k]);
      }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    return new T.Mesh(geometry, new T.MeshBasicMaterial({ color: colour, side: T.DoubleSide, clippingPlanes: cut }));
  }
  const lines = (T, part, cut) =>
    part.shape === 'box' && part.skin.lines && part.skin.lines.length
      ? [strips(T, part, 7, 0.7, 0xf4f1e8, cut), strips(T, part, 3.2, 1.3, 0x111111, cut)]
      : [];

  // The colours of a rope light; time is a uniform set before each picture (tick).
  function rope(T, part, time, cut) {
    const material = new T.MeshBasicMaterial({ clippingPlanes: cut }),
      start = ((part.from[0] + part.from[1]) / 400) % 1;
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { uT: time, uStart: { value: start } });
      shader.vertexShader = `varying float vAlong;\n${shader.vertexShader}`.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n vAlong = position.y;',
      );
      shader.fragmentShader = `uniform float uT; uniform float uStart; varying float vAlong;\n${shader.fragmentShader}`.replace(
        '#include <color_fragment>',
        `float hue = fract(vAlong / 260.0 - uT * 0.35 + uStart);
         diffuseColor.rgb = clamp(abs(fract(hue + vec3(0.0, 0.667, 0.333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0);`,
      );
    };
    material.customProgramCacheKey = () => 'vellum-rope';
    return material;
  }

  // Dresses the mesh of one part. Returns meshes to add beside it, or null when the part has nothing to show.
  function dress(T, part, mesh, cut) {
    if (part.light === 'rgb' && part.shape === 'rod') {
      const time = { value: 0 };
      mesh.material.dispose();
      mesh.material = rope(T, part, time, cut);
      mesh.userData.time = time;
      return [];
    }
    if (!part.skin) return null;
    mesh.updateMatrix();
    mesh.material.dispose();
    mesh.material = wall(T, part, mesh.matrix.clone(), { glass: part.color === 'glass', cut });
    return lines(T, part, cut);
  }
  const tick = (holder, seconds) => {
    for (const m of holder.children) if (m.userData.time) m.userData.time.value = seconds;
  };
  const has = (parts) => parts.some((p) => p.skin || p.light);
  const moves = (parts) => parts.some((p) => p.light);

  V.skins = { dress, tick, has, moves, MOST, STRIPE };
})(window);
