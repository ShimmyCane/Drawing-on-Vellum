/* Drawing on Vellum: the model in 3-D (three.js r160, read the first time a view needs it). One WebGL view serves every
   3-D sheet: it draws a picture when asked and the board keeps it, so a table of views costs no more than pictures. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const COLOR = {
    wood: 0xe0c491,
    darkwood: 0xb88c60,
    metal: 0xc0c9d0,
    black: 0x4a4641,
    red: 0xdb7061,
    green: 0x92c192,
    blue: 0x93bde0,
    yellow: 0xf0cd66,
    white: 0xf6f1e6,
    glass: 0x9acbea,
    picked: 0x6db8e8,
    pickedEdge: 0x14557d,
    proposed: 0xd9552b,
    ink: 0x2d2a26,
    paper: 0xfdfbf4,
  };
  const degrees = (list) => list.map((d) => (d * Math.PI) / 180);

  // Reads three.js once. This release says, at each load, that a later one will come as modules only; that line is left out.
  let reading = null;
  function read() {
    if (root.THREE) return Promise.resolve(root.THREE);
    if (reading) return reading;
    const say = root.console.warn;
    root.console.warn = (...a) => {
      if (!/build\/three/.test(String(a[0]))) say.apply(root.console, a);
    };
    return (reading = new Promise((done, no) => {
      const el = document.createElement('script');
      el.src = `vendor/three/three.min.js?b=${V.BUILD}`;
      el.onload = () => {
        root.console.warn = say;
        done(root.THREE);
      };
      el.onerror = () => {
        root.console.warn = say;
        reading = null;
        el.remove();
        no(new Error('The 3-D view could not be loaded. Check the connection and open the page again.'));
      };
      document.head.append(el);
    }));
  }

  // A blade's sides, as triangles facing out (core/views.js says where it bends).
  function bladeShape(T, part) {
    const [, thick, deep] = part.size.map((k) => k / 2),
      runs = V.views.runs(part),
      points = [];
    const quad = (...q) => [0, 1, 2, 0, 2, 3].forEach((k) => points.push(...q[k]));
    runs.forEach(([x0, x1, a, b], i) => {
      const y = thick;
      quad([x0, -y, a], [x1, -y, b], [x1, -y, deep], [x0, -y, deep]);
      quad([x1, y, b], [x0, y, a], [x0, y, deep], [x1, y, deep]);
      quad([x0, -y, deep], [x1, -y, deep], [x1, y, deep], [x0, y, deep]);
      quad([x0, y, a], [x1, y, b], [x1, -y, b], [x0, -y, a]);
      if (!i) quad([x0, y, a], [x0, -y, a], [x0, -y, deep], [x0, y, deep]);
      if (i === runs.length - 1) quad([x1, -y, b], [x1, y, b], [x1, y, deep], [x1, -y, deep]);
    });
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    geometry.computeVertexNormals();
    return geometry;
  }

  // One part's shape in model inches, z up. rough: fewer faces, for files.
  function mesh(part, rough) {
    const T = root.THREE,
      n = (fine, few) => (rough ? few : fine);
    if (part.shape === 'rod') {
      const a = new T.Vector3(...part.from),
        dir = new T.Vector3(...part.to).sub(a),
        m = new T.Mesh(new T.CylinderGeometry(part.d / 2, part.d / 2, dir.length(), n(24, 16)));
      m.position.copy(a).addScaledVector(dir, 0.5);
      m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize()); // cylinders are made along y
      return m;
    }
    const make = {
      box: () => (part.wave ? bladeShape(T, part) : new T.BoxGeometry(...part.size)),
      disc: () => new T.CylinderGeometry(part.d / 2, part.d / 2, part.t, n(40, 32)),
      ring: () => new T.TorusGeometry(part.d / 2 - part.t / 2, part.t / 2, n(12, 8), n(48, 24)),
      cone: () => new T.ConeGeometry(part.d / 2, part.h, part.sides || 24),
      ball: () => new T.SphereGeometry(part.d / 2, n(24, 14), n(16, 9)),
    };
    const m = new T.Mesh((make[part.shape] || make.ball)()),
      q = Math.PI / 2;
    if (part.shape === 'box') m.rotation.set(...degrees(part.turn || [0, 0, 0]));
    if (part.shape === 'disc') {
      if (part.axis === 'x') m.rotation.z = q;
      if (part.axis === 'z') m.rotation.x = q;
    }
    if (part.shape === 'ring') {
      if (part.axis === 'x') m.rotation.y = q;
      if (part.axis === 'y') m.rotation.x = q;
    }
    if (part.shape === 'cone') m.rotation.x = q;
    m.position.set(part.center[0], part.center[1], part.center[2] + (part.shape === 'cone' ? part.h / 2 : 0));
    return m;
  }
  // The parts as plain triangles for a file (board/export3d.js).
  function triangles(parts) {
    const at = new root.THREE.Vector3(),
      same = (a, b) => a.every((q, k) => Math.abs(q - b[k]) < 1e-6);
    return parts.map((part) => {
      const m = mesh(part, true),
        flat = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry,
        p = flat.attributes.position,
        tris = [],
        hex = COLOR[part.color] || COLOR.wood;
      m.updateMatrix();
      for (let i = 0; i + 2 < p.count; i += 3) {
        const t = [0, 1, 2].map((k) =>
          at
            .fromBufferAttribute(p, i + k)
            .applyMatrix4(m.matrix)
            .toArray(),
        );
        if (!same(t[0], t[1]) && !same(t[1], t[2]) && !same(t[2], t[0])) tris.push(...t.flat()); // not the poles of a ball
      }
      if (flat !== m.geometry) flat.dispose();
      m.geometry.dispose();
      return {
        id: part.id,
        name: part.name,
        color: part.color,
        rgb: [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255].map((c) => c / 255),
        opacity: part.color === 'glass' ? 0.45 : 1,
        tris,
      };
    });
  }

  function world(T) {
    const scene = new T.Scene(),
      sun = new T.DirectionalLight(0xffffff, 1.5),
      holder = new T.Group(),
      floor = new T.GridHelper(120, 20, 0xd8d0bc, 0xe8e1d0); // 6 in squares
    sun.position.set(-200, 400, 250);
    holder.rotation.x = -Math.PI / 2; // the model's z is the scene's y
    scene.add(new T.HemisphereLight(0xffffff, 0xa79c88, 2.2), sun, floor, holder);
    return { scene, floor, holder };
  }
  // The lines round a part. The picked one's show through what is in front of it.
  function edges(T, shape, marked, picked, cut) {
    const colour = picked ? COLOR.pickedEdge : marked ? COLOR.proposed : COLOR.ink,
      material = new T.LineBasicMaterial({ color: colour, transparent: true, opacity: marked || picked ? 1 : 0.5, depthTest: !picked, clippingPlanes: cut }),
      lines = new T.LineSegments(new T.EdgesGeometry(shape, 35), material);
    if (picked) lines.renderOrder = 2;
    return lines;
  }
  // What a cut keeps, as three.js planes: spec.cut is a height, or a list of planes { n, d } that keep n . p <= d
  // (core/slice.js), in the model. Scene [x, y, z] is model [x, -z, y]. null: nothing is cut.
  function clips(T, cut) {
    const list = Number.isFinite(cut) ? [{ n: [0, 0, 1], d: cut }] : Array.isArray(cut) ? cut : [];
    return list.length ? list.map((q) => new T.Plane(new T.Vector3(-q.n[0], -q.n[2], q.n[1]), q.d)) : null;
  }
  // spec: { parts, marked: the ids that are proposals, with red edges, red: fill them red too, cut: a height, planes, or undefined,
  //         picked: a part id, hidden: ids not to show, skins: textures and lights on (board/skins.js) }
  function build(T, holder, spec) {
    for (const m of holder.children.slice()) {
      holder.remove(m);
      m.geometry.dispose();
      m.material.dispose();
    }
    const cut = clips(T, spec.cut);
    const add = (shape, material, like) => {
      const q = shape(material);
      q.position.copy(like.position);
      q.quaternion.copy(like.quaternion);
      holder.add(q);
    };
    const hidden = new Set(spec.hidden);
    for (const part of spec.parts) {
      if (hidden.has(part.id)) continue;
      const picked = part.id === spec.picked,
        marked = spec.marked.has(part.id),
        red = marked && spec.red,
        glass = part.color === 'glass',
        m = mesh(part),
        colour = picked ? COLOR.picked : red ? COLOR.proposed : COLOR[part.color] || COLOR.wood;
      m.material = new T.MeshLambertMaterial({
        color: colour,
        transparent: glass || red,
        opacity: glass ? 0.45 : red ? 0.78 : 1,
        depthWrite: !glass,
        clippingPlanes: cut,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1,
      });
      m.userData.id = part.id; // what a tap can find (pick)
      holder.add(m);
      // Textures and lights. A picked part, or a proposal filled red, keeps its plain colour.
      const extra = spec.skins && V.skins && !picked && !red ? V.skins.dress(T, part, m, cut) : null;
      if (extra) holder.add(...extra, ...(extra.length ? [] : [m]));
      // The inside, seen through the cut, flat and dark: the solid looks filled.
      if (cut && !glass)
        add(
          (k) => new T.Mesh(m.geometry.clone(), k),
          new T.MeshBasicMaterial({ color: new T.Color(colour).multiplyScalar(0.45), side: T.BackSide, clippingPlanes: cut }),
          m,
        );
      if (part.shape !== 'ball' && part.shape !== 'ring' && !(extra && !marked)) { // a textured wall shows no seams
        const lines = edges(T, m.geometry, marked, picked, cut);
        lines.position.copy(m.position);
        lines.quaternion.copy(m.quaternion);
        holder.add(lines);
      }
    }
  }
  // The id of the part seen at x, y (-1 to 1, y up), or null. Above the cut there is nothing; at it, the inside is met.
  function hitAt(T, holder, camera, x, y, cut) {
    const ray = new T.Raycaster(),
      meshes = holder.children.filter((q) => q.userData.id),
      sides = meshes.map((q) => q.material.side);
    holder.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
    ray.setFromCamera(new T.Vector2(x, y), camera);
    const planes = clips(T, cut);
    if (planes) for (const m of meshes) m.material.side = T.DoubleSide;
    const got = ray.intersectObjects(meshes, false).find((q) => !planes || planes.every((k) => k.distanceToPoint(q.point) >= -1e-3));
    meshes.forEach((m, i) => {
      m.material.side = sides[i];
    });
    return got ? got.object.userData.id : null;
  }

  // render({ parts, marked, cut, key, camera or shot, w, h, through }) -> a canvas, good until the next call. The same key means
  // the same parts, so nothing is built again. null: not ready, see state(). o.changed(): it is ready now, or came back.
  V.createSolid = function (o) {
    let renderer = null,
      made = null,
      at = null,
      w3 = null,
      camera = null,
      state = 'asleep';
    function start(T) {
      const canvas = document.createElement('canvas');
      try {
        renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
      } catch (e) {
        state = 'none';
        o.changed();
        return;
      }
      canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
      canvas.addEventListener('webglcontextrestored', () => {
        made = null;
        o.changed();
      });
      renderer.localClippingEnabled = true;
      renderer.setPixelRatio(1);
      w3 = world(T);
      camera = new T.PerspectiveCamera(V.orbit.FOV, 1, 0.5, 60000);
      state = 'ready';
      o.changed();
    }
    function wake() {
      if (state !== 'asleep') return;
      state = 'reading';
      read()
        .then(start)
        .catch((err) => {
          state = 'none';
          o.failed(err);
          o.changed();
        });
    }
    // A shot (core/camera.js): a camera standing in the model, held level, so upright lines stay upright. A higher or lower
    // aim slides the picture (lens shift) and never tilts it. updateProjectionMatrix takes the shift off again.
    function stand(shot) {
      const f = V.camshot.frame(V.camshot.kept(shot), camera.aspect),
        scene = (p) => [p[0], p[2], -p[1]];
      camera.fov = f.fovY;
      camera.near = 2; // inches: close enough to stand in a room
      camera.far = 60000;
      camera.updateProjectionMatrix();
      camera.projectionMatrix.elements[9] = f.shift;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); // for pick
      camera.position.set(...scene(f.eye));
      camera.lookAt(...scene(f.level));
    }
    // The camera that goes round the model, looking at its middle.
    function circle(view) {
      const cam = V.orbit.whole(view, at.span);
      camera.fov = V.orbit.FOV;
      camera.near = Math.max(0.1, cam.radius / 400);
      camera.far = cam.radius * 20 + at.span * 10;
      camera.updateProjectionMatrix();
      camera.position.set(...V.orbit.eye(cam, at.at));
      camera.lookAt(at.at[0] + cam.pan[0], at.at[1] + cam.pan[1], at.at[2] + cam.pan[2]);
    }
    // Builds what is asked for and puts the camera where it is looked at from.
    function aim(spec) {
      const T = root.THREE;
      if (made !== spec.key || !spec.key) {
        build(T, w3.holder, spec);
        at = V.orbit.middle(spec.parts);
        made = spec.key;
      }
      const w = Math.max(1, Math.round(spec.w)),
        h = Math.max(1, Math.round(spec.h));
      w3.scene.background = spec.through ? null : new T.Color(COLOR.paper);
      w3.floor.visible = !spec.through;
      camera.aspect = w / h;
      if (spec.shot && V.camshot) stand(spec.shot); // the game page has no shots
      else circle(spec.camera);
    }
    function render(spec) {
      if (state !== 'ready') {
        wake();
        return null;
      }
      const T = root.THREE,
        w = Math.max(1, Math.round(spec.w)),
        h = Math.max(1, Math.round(spec.h));
      if (renderer.domElement.width !== w || renderer.domElement.height !== h) renderer.setSize(w, h, false);
      aim(spec);
      if (V.skins) V.skins.tick(w3.holder, spec.time || 0); // the game page has no textures
      renderer.render(w3.scene, camera);
      return renderer.domElement;
    }
    // The part seen at fx, fy of the picture, each from 0 to 1 from the upper left: its id, null for none. undefined: not ready.
    function pick(spec, fx, fy) {
      if (state !== 'ready') return undefined;
      aim(spec);
      return hitAt(root.THREE, w3.holder, camera, fx * 2 - 1, 1 - fy * 2, spec.cut);
    }
    return { render, pick, state: () => state };
  };
  V.solid = { COLOR, read, mesh, triangles };
})(window);
