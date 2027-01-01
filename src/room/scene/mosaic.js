/** How many squares the picture is cut into, across and down. */
const [ACROSS, DOWN] = [7, 5]

/**
 * A patch of large squares over somebody who would like some privacy, as on television. It lies over
 * the picture and is made from what is under it, so it has to be drawn straight after the room is.
 */
export function makeMosaic(holder, canvas) {
  const patch = Object.assign(document.createElement('canvas'), { width: ACROSS, height: DOWN })
  patch.setAttribute('aria-hidden', 'true')
  Object.assign(patch.style, {
    position: 'absolute',
    top: '0',
    left: '0',
    imageRendering: 'pixelated',
    pointerEvents: 'none',
  })
  patch.hidden = true
  holder.append(patch)
  const c = patch.getContext('2d')
  return {
    /** Covers a part of the picture, whose middle and size are in the page's dots. */
    cover(x, y, wide) {
      const high = (wide * DOWN) / ACROSS
      const [left, top] = [x - wide / 2, y - high / 2]
      const dots = canvas.width / canvas.clientWidth
      c.clearRect(0, 0, ACROSS, DOWN)
      // Each square is one point of the picture, which moves a little as the picture does. All of them
      // are taken at once, as each look at the picture makes the graphics card stop and wait.
      c.imageSmoothingEnabled = false
      const part = [left, top, wide, high].map((v) => v * dots)
      c.drawImage(canvas, ...part, 0, 0, ACROSS, DOWN)
      Object.assign(patch.style, {
        width: `${wide}px`,
        height: `${high}px`,
        translate: `${canvas.offsetLeft + left}px ${canvas.offsetTop + top}px`,
        opacity: canvas.style.opacity,
      })
      patch.hidden = false
    },
    hide() {
      if (!patch.hidden) patch.hidden = true
    },
    remove: () => patch.remove(),
  }
}
