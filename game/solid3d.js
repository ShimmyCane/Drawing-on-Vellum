/* The wall in 3-D: the engine's renderer (js/board/solid.js) and camera (js/board/orbit.js), turned by a finger, and a
   tap read as a place on the face of the wall that is looked at. */
(function (root) {
  'use strict';
  const V = root.VL, G = V.game;
  const HOME = { theta: -0.42, phi: 1.33 };

  // Far enough back to see the whole wall in a view of this shape.
  function fit(o, w, h) {
    const tan = Math.tan((V.orbit.FOV * Math.PI) / 360);
    return Math.max((o.height + 14) / 2 / tan, (o.length + 14) / 2 / (tan * (w / h))) + 8;
  }

  // The camera as the renderer sets it for this spec, to read a tap or place a point.
  function lens(s) {
    const T = root.THREE, at = V.orbit.middle(s.parts), c = V.orbit.whole(s.camera, at.span);
    const camera = new T.PerspectiveCamera(V.orbit.FOV, s.w / s.h, 0.5, 60000);
    camera.position.set(...V.orbit.eye(c, at.at));
    camera.lookAt(at.at[0] + c.pan[0], at.at[1] + c.pan[1], at.at[2] + c.pan[2]);
    camera.updateMatrixWorld(true);
    return camera;
  }
  // One finger turns, two come closer, a still finger is a tap. on: { turn(dx, dy), closer(k), tap(x, y) }
  function gestures(el, on) {
    const down = new Map();
    let moved = 0, spread = 0;
    el.addEventListener('pointerdown', (e) => {
      el.setPointerCapture(e.pointerId);
      if (!down.size) moved = 0;
      down.set(e.pointerId, [e.clientX, e.clientY]);
      spread = 0;
    });
    el.addEventListener('pointermove', (e) => {
      const was = down.get(e.pointerId);
      if (!was) return;
      down.set(e.pointerId, [e.clientX, e.clientY]);
      moved += Math.hypot(e.clientX - was[0], e.clientY - was[1]);
      if (down.size > 1) {
        const [a, b] = [...down.values()], now = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (spread) on.closer(now / spread);
        spread = now;
        moved += 100;
      } else if (moved > 8) on.turn(e.clientX - was[0], e.clientY - was[1]);
    });
    const up = (e) => {
      if (down.delete(e.pointerId) && !down.size && moved <= 8 && e.type === 'pointerup') on.tap(e.clientX, e.clientY);
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', (e) => { e.preventDefault(); on.closer(e.deltaY < 0 ? 1.1 : 1 / 1.1); }, { passive: false });
  }

  G.createSolid = function (host, onTap) {
    let scene = null, cam = Object.assign({}, HOME), zoom = 1, waiting = false, canvas = null;
    const renderer = V.createSolid({ changed: () => draw(scene), failed: () => {} });
    const spec = () => {
      const w = host.clientWidth, h = host.clientHeight, k = Math.min(root.devicePixelRatio || 1, 2);
      const camera = Object.assign({}, cam, { radius: fit(scene.wall, w, h) / zoom });
      // Hints are shown as yellow parts with red edges; the load path as yellow parts.
      const parts = scene.parts.map((p) => (scene.glow.has(p.id) ? Object.assign({}, p, { color: 'yellow' }) : p))
        .concat(scene.ghosts.map((p) => Object.assign({}, p, { id: 'ghost', color: 'yellow' })));
      return { parts, camera, w: w * k, h: h * k, key: null, red: true, marked: new Set([...scene.wrong, 'ghost']),
        picked: [...scene.picked][0] };
    };
    function paint() {
      waiting = false;
      if (!scene || !host.clientWidth) return;
      const got = renderer.render(spec());
      if (renderer.state() === 'none') host.innerHTML = '<p class="none">This browser cannot draw 3-D. Use the elevation.</p>';
      if (!got || canvas === got) return;
      canvas = got;
      canvas.setAttribute('aria-label', 'The wall in 3-D');
      host.append(canvas);
      gestures(canvas, { turn, closer, tap });
    }
    function draw(next) {
      scene = next;
      if (!waiting) { waiting = true; root.requestAnimationFrame(paint); }
    }
    const turn = (dx, dy) => { cam = V.orbit.turn(cam, dx, dy); draw(scene); };
    const face = () => (Math.cos(cam.theta) >= 0 ? 1 : -1) * scene.wall.depth / 2;      // the side looked at
    function tap(x, y) {
      const T = root.THREE, box = canvas.getBoundingClientRect(), fx = (x - box.left) / box.width, fy = (y - box.top) / box.height;
      const camera = lens(spec()), ray = new T.Raycaster(), got = new T.Vector3();
      ray.setFromCamera(new T.Vector2(fx * 2 - 1, 1 - fy * 2), camera);
      if (!ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 0, 1), -face()), got)) return;
      const id = renderer.pick(spec(), fx, fy), perPx = (2 * camera.position.distanceTo(got) * Math.tan((V.orbit.FOV * Math.PI) / 360)) / box.height;
      onTap({ u: got.x + scene.wall.length / 2, z: got.y, id: id && id !== 'ghost' ? id : null, tol: 16 * perPx });
    }
    function closer(k) { zoom = Math.min(3, Math.max(0.6, zoom * k)); draw(scene); }
    function front() { cam = Object.assign({}, HOME); zoom = 1; draw(scene); }
    // Where (u, z) on the looked-at face is on the page, for the tests.
    function toPage(u, z) {
      const p = new root.THREE.Vector3(u - scene.wall.length / 2, z, face()).project(lens(spec())), box = canvas.getBoundingClientRect();
      return [box.left + ((p.x + 1) / 2) * box.width, box.top + ((1 - p.y) / 2) * box.height];
    }
    return { draw, front, toPage, ready: () => !!canvas, camera: () => Object.assign({}, cam) };
  };
})(window);
