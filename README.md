# Live Matter

An interactive chrome-like surface from the [Luna Space](https://luna-space-vision.vercel.app/en/) entrance. Move your pointer or drag across the material to deform its shape and reflections.

![Silver-violet material rendered by the Live Matter shader](./preview.png)

[Explore the original interaction](https://luna-space-vision.vercel.app/en/) · [Read the shader](./live-matter.mjs)

## Run locally

```sh
git clone https://github.com/luna-vision-space/live-matter.git
cd live-matter
python3 -m http.server 8000
```

Open [localhost:8000](http://localhost:8000). The local demo needs no build step or npm packages.

## How it works

The shape is a raymarched distance field, rendered with a WebGL fragment shader. The same field defines the surface normals, so reflections follow the deformation. Pointer movement modifies the field near the point of contact:

```glsl
p.xy-=pull*local*0.75;
```

## Use it

Copy [live-matter.mjs](./live-matter.mjs) into your project. Give the chamber a size and position the canvas inside it:

```html
<style>
  #chamber { position: relative; height: 480px; }
  #scene, .live-material-canvas {
    position: absolute; inset: 0; width: 100%; height: 100%;
  }
  #scene { pointer-events: none; }
</style>
<div id="chamber">
  <div id="scene" aria-hidden="true"></div>
</div>
<script type="module">
  import { mountLiveMatter } from "./live-matter.mjs";

  const scene = document.querySelector("#scene");
  const chamber = document.querySelector("#chamber");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let matter;

  function sync() {
    matter?.dispose();
    matter = undefined;
    if (!reduced.matches) {
      matter = mountLiveMatter(scene, chamber, () => {
        matter = undefined;
        // Restore your static fallback.
      });
    }
  }

  reduced.addEventListener("change", sync);
  sync();
</script>
```

Keep a still fallback available and provide a way to stop motion. The [demo source](./demo.mjs) shows an example. A transparent [poster](./poster.png) is included for the fallback.

| API | Behavior |
| --- | --- |
| `mountLiveMatter(scene, chamber, onContextLost)` | Mounts the canvas and returns a controller, or `undefined` if WebGL cannot initialize. |
| `dispose()` | Releases the canvas, GPU resources, event listeners and observers. |
| `setSoundInput(fn)` | Optional function returning a normalized amplitude (0–1). Pass `null` to turn it off. The module does not request microphone access. |

The renderer pauses while the tab is hidden and caps pixel density at 1.5. Performance depends on the device and GPU.

## Tests

```sh
node --test
```

The tests cover lifecycle cleanup, pointer input, context loss and the optional sound callback with WebGL and DOM test doubles.

## License

MIT · [Seol Luna / Luna Space Design Lab](https://luna-space-vision.vercel.app/en/) · [LICENSE](./LICENSE)
