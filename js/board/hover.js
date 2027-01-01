/* Drawing on Vellum: a pen or a mouse over the board with nothing pressed. The cursor says what a press would do there,
   the name of a button shows as its title, and a tool may show where it would land. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});

  // el: the board. hands: as pointers.js is given it. gestures: V.createGestures(app).
  // Gives hover(e, [x, y], tool, space, kept): tool is the one in hand, space whether the space bar is held, kept what
  // a tool of many taps has kept from its last one ({ tool, g } or null).
  V.createHover = function (el, hands, gestures) {
    const { ground, gesture } = gestures;
    return function hover(e, p, tool, space, kept) {
      const corner = hands.corner(p[0], p[1], 16),
        h = corner ? null : hands.hit(p);
      let cursor = 'grab';
      el.title = (h && h.command && h.command.name) || '';
      if (corner) cursor = corner.side[0] < 0 ? 'nesw-resize' : 'nwse-resize';
      else if (h && (h.part === 'fold' || h.part === 'quick')) cursor = 'pointer';
      else if (h && h.part === 'bar') cursor = 'move';
      else if (tool && tool.down && !space) {
        const on = ground(tool, h, p, false);
        if (on) {
          cursor = tool.cursor || 'crosshair';
          if (tool.hover) {
            const g = gesture(on, e, p);
            if (tool.many && kept && kept.tool === tool) g.data = kept.g.data;
            tool.hover(g);
          }
        }
      }
      if (el.style.cursor !== cursor) el.style.cursor = cursor;
    };
  };
})(window);
