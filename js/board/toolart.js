/* Drawing on Vellum: pictures of the tools that lie on the drafting table, carried over from V1.7.0. Each lies from its
   tip at 0,0 to the right, about 170 long. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const { tile, seeded } = V.paint;
  function barrel(c, x, w, h, cols) {
    const g = c.createLinearGradient(0, -h / 2, 0, h / 2);
    cols.forEach((q, i) => g.addColorStop(i / (cols.length - 1), q));
    c.fillStyle = g;
    c.fillRect(x, -h / 2, w, h);
  }
  const metal = ['#f4f6f6', '#c3c9cb', '#8b9396', '#5f676a'];
  const wooden = (col, tip) => (c) => {
    c.fillStyle = tip;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(7, -1.7);
    c.lineTo(7, 1.7);
    c.fill();
    c.fillStyle = '#e4c08d';
    c.beginPath();
    c.moveTo(6, -1.5);
    c.lineTo(25, -5);
    c.lineTo(25, 5);
    c.lineTo(6, 1.5);
    c.fill();
    barrel(c, 24, 116, 10, col);
    c.fillStyle = 'rgba(255,255,255,.5)';
    c.fillRect(24, -1.8, 116, 1);
    barrel(c, 140, 12, 10, metal);
    barrel(c, 152, 11, 9, ['#eea79d', '#d9766a', '#b3564b']);
  };
  const penOf = (band, wide) => (c) => {
    c.fillStyle = '#c9ced0';
    c.fillRect(0, -wide / 2, 9, wide);
    barrel(c, 9, 14, 6, metal);
    barrel(c, 23, 9, 11, [band, band]);
    barrel(c, 32, 118, 13, ['#4b5052', '#25292b', '#101314']);
    barrel(c, 128, 5, 14, [band, band]);
    c.fillStyle = 'rgba(255,255,255,.35)';
    c.fillRect(34, -4, 90, 1.3);
  };
  const ART = {
    h2: wooden(['#4d8a72', '#2e6b55', '#1c4a39'], '#777'),
    hb: wooden(['#f7cf5a', '#e6ad2a', '#b9821a'], '#333'),
    b2: wooden(['#4f7fc0', '#2d5c9c', '#1b3d6d'], '#1b1b1b'),
    red: wooden(['#e36a55', '#c43a26', '#8d2314'], '#c43422'),
    fine: penOf('#e9e6dc', 1.3),
    bold: penOf('#4c7fc4', 2.6),
    marker: (c) => {
      c.fillStyle = '#777d86';
      c.beginPath();
      c.moveTo(0, 4);
      c.lineTo(10, -5);
      c.lineTo(16, -5);
      c.lineTo(16, 5);
      c.fill();
      barrel(c, 16, 24, 16, ['#777', '#444', '#222']);
      barrel(c, 40, 100, 21, ['#fff', '#d9d8d2', '#a8a69c']);
      barrel(c, 122, 18, 22, ['#8d939c', '#737984', '#565b64']);
    },
    scale: (c) => {
      barrel(c, 0, 168, 25, ['#fbf4dc', '#efe3bd', '#cdbb88', '#a8935f']);
      c.strokeStyle = '#4a3f27';
      c.lineWidth = 0.7;
      for (let i = 0; i <= 40; i++) {
        c.beginPath();
        c.moveTo(4 + i * 4, -12.5);
        c.lineTo(4 + i * 4, i % 10 ? (i % 5 ? -8.5 : -6) : -3);
        c.stroke();
      }
      c.strokeStyle = 'rgba(180,50,30,.8)';
      c.beginPath();
      c.moveTo(0, 2);
      c.lineTo(168, 2);
      c.stroke();
    },
    tri: (c) => {
      c.fillStyle = 'rgba(238,150,70,.38)';
      c.strokeStyle = 'rgba(150,80,25,.85)';
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(0, 34);
      c.lineTo(140, 34);
      c.lineTo(0, -48);
      c.closePath();
      c.moveTo(22, 20);
      c.lineTo(22, -12);
      c.lineTo(76, 20);
      c.closePath();
      c.fill('evenodd');
      c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.7)';
      c.beginPath();
      c.moveTo(3, 31);
      c.lineTo(3, -40);
      c.stroke();
    },
    curve: (c) => {
      c.fillStyle = 'rgba(110,175,150,.42)';
      c.strokeStyle = 'rgba(35,95,75,.85)';
      c.lineWidth = 1.3;
      c.beginPath();
      c.moveTo(4, 14);
      c.bezierCurveTo(-8, -24, 46, -38, 60, -12);
      c.bezierCurveTo(72, 8, 108, -28, 146, -8);
      c.bezierCurveTo(158, 2, 138, 18, 110, 14);
      c.bezierCurveTo(80, 10, 66, 36, 38, 30);
      c.bezierCurveTo(20, 28, 8, 28, 4, 14);
      c.closePath();
      c.moveTo(38, 2);
      c.ellipse(28, 2, 11, 14, 0.5, 0, 7);
      c.fill('evenodd');
      c.stroke();
    },
    rubber: (c) => {
      barrel(c, 0, 30, 25, ['#fff', '#f3f2ec', '#cfcdc2']);
      barrel(c, 26, 48, 27, ['#5e92c9', '#326aa5', '#214a78']);
      c.fillStyle = 'rgba(255,255,255,.75)';
      c.fillRect(26, -4, 48, 7);
    },
    shield: (c) => {
      barrel(c, 0, 96, 50, ['#f3f5f5', '#c8cdcf', '#aab1b3', '#cfd4d5']);
      c.globalCompositeOperation = 'destination-out';
      for (const [x, y, w, h] of [
        [10, -16, 34, 4],
        [10, -6, 22, 3],
        [54, -16, 7, 26],
        [70, -14, 12, 12],
        [10, 6, 34, 7],
      ])
        c.fillRect(x, y, w, h);
      c.beginPath();
      c.arc(76, 10, 6, 0, 7);
      c.fill();
      c.globalCompositeOperation = 'source-over';
    },
    brush: (c) => {
      barrel(c, 70, 104, 11, ['#d59a5c', '#a86a34', '#74441d']);
      barrel(c, 0, 74, 14, ['#d59a5c', '#a86a34', '#74441d']);
      const r = seeded(4);
      for (let i = 0; i < 120; i++) {
        const x = 3 + r() * 68;
        c.strokeStyle = `rgba(${40 + r() * 60},${30 + r() * 40},25,.75)`;
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(x, 6);
        c.lineTo(x + (r() - 0.5) * 8, 26 + r() * 7);
        c.stroke();
      }
    },
  };
  const W = 190,
    H = 124,
    OX = 8,
    OY = 62,
    SHARP = 2.5;
  const made = {};
  // Drawn once each, with the shadow baked in, so a table full of them stays quick.
  function art(id) {
    if (made[id]) return made[id];
    const plain = tile(W * SHARP, H * SHARP, (c) => {
      c.setTransform(SHARP, 0, 0, SHARP, OX * SHARP, OY * SHARP);
      ART[id](c);
    });
    return (made[id] = tile(W * SHARP, H * SHARP, (c) => {
      c.shadowColor = 'rgba(20,18,10,.5)';
      c.shadowBlur = 7 * SHARP;
      c.shadowOffsetX = 3 * SHARP;
      c.shadowOffsetY = 5 * SHARP;
      c.drawImage(plain, 0, 0);
    }));
  }
  // Puts a tool with its tip at x,y, turned by a, in the units of the canvas as it stands.
  function put(c, id, x, y, a, s) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.scale(s, s);
    c.drawImage(art(id), -OX, -OY, W, H);
    c.restore();
  }
  // The empty place it was picked up from.
  function place(c, id, x, y, a, s) {
    const [l, t, r, b] = V.desk.boxOf(id);
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.scale(s, s);
    c.strokeStyle = 'rgba(30,28,20,.4)';
    c.lineWidth = 1.2;
    c.setLineDash([5, 5]);
    c.strokeRect(l, t, r - l, b - t);
    c.restore();
  }
  V.toolArt = { put, place };
})(window);
