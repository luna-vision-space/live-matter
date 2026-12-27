# Live Matter

A realtime, pointer-reactive WebGL material experiment by **Seol Luna — Luna Space Design Lab**.

The surface is computed in a fragment shader, not a video or a 3D model. Its signed distance field is raymarched every frame; the same field drives reflection and deformation. Hover or touch to pull the surface.

![Live Matter still frame](./poster.png)

**Design lab:** [Luna Space](https://luna-space-vision.vercel.app/en/) · [Selected projects](https://luna-space-vision.vercel.app/en/work/)

## Try the demo

Clone or download this repository, then serve it locally (ES modules require HTTP):

```sh
python3 -m http.server 8000
```

Open http://localhost:8000. No build step, package installation, API key, external texture, analytics, or microphone permission is required. The demo respects reduced-motion preferences and displays a still image if paused or WebGL is unavailable.

## Use in your own page

Copy `live-matter.mjs`. The module creates a canvas inside a positioned scene and attaches pointer listeners to its chamber. Give the scene a nonzero height and the canvas the same dimensions:

```html
<style>
  #chamber { position: relative; width: 100%; height: 480px; }
  #scene, .live-material-canvas {
    position: absolute; inset: 0; width: 100%; height: 100%;
  }
  #scene { pointer-events: none; }
</style>
<div id="chamber"><div id="scene" aria-hidden="true"></div></div>
<script type="module">
  import { mountLiveMatter } from "./live-matter.mjs";

  const chamber = document.querySelector("#chamber");
  const scene = document.querySelector("#scene");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let matter;

  function sync() {
    matter?.dispose();
    matter = undefined;
    if (!reduced.matches) {
      matter = mountLiveMatter(scene, chamber, () => {
        matter = undefined;
        // Show your static fallback here.
      });
    }
  }

  reduced.addEventListener("change", sync);
  sync();
</script>
```

### API

| Function | Purpose |
| --- | --- |
| `mountLiveMatter(scene, chamber, onContextLost)` | Mount the WebGL canvas, pointer input, resize observer and animation loop. Returns a controller, or `undefined` if WebGL initialization fails. |
| `controller.dispose()` | Stop rendering, remove listeners and canvas, disconnect observer and release WebGL resources. Call before unmounting or remounting. |
| `controller.setSoundInput(fn)` | Optional callback returning a finite normalized sound amplitude (0–1). Pass `null` to disable. No microphone is accessed by this module or demo. |

Provide an accessible still fallback and allow motion to be paused. The renderer also pauses when the document is hidden. Performance is GPU-dependent; the renderer caps pixel density at 1.5.

## The shader

The fragment shader deforms the field locally using the smoothed pointer and pull uniforms:

```glsl
p.xy-=pull*local*0.75;
```

See `live-matter.mjs` for the complete implementation.

## Tests

```sh
node --test
```

The tests exercise mounting, pointer input, sound injection, visibility pause/resume, disposal, and context-loss cleanup with isolated browser/WebGL doubles.

## Credit

Original material and interaction experiment: Luna Space Design Lab, authored for the Luna Space entrance experience. This standalone distribution contains only the Live Matter implementation, a newly authored demo, and a still exported from the shader. It does not include website source, branding assets, client files, or private project material.

## License

The standalone module, demo and included assets are released under the [MIT License](LICENSE). © 2026 Seol Luna — Luna Space Design Lab.
