# Vendored Three.js — 0.170.0 (r170)

Source package: https://registry.npmjs.org/three/-/three-0.170.0.tgz
Upstream: https://github.com/mrdoob/three.js/tree/r170
License: MIT, reproduced in `THREE-LICENSE.txt`; applies to all four JavaScript files.

| Local file | Package source |
| --- | --- |
| `three.module.js` | `build/three.module.js` |
| `GLTFLoader.js` | `examples/jsm/loaders/GLTFLoader.js` |
| `OrbitControls.js` | `examples/jsm/controls/OrbitControls.js` |
| `BufferGeometryUtils.js` | `examples/jsm/utils/BufferGeometryUtils.js` |

Only vendor modification: GLTFLoader's relative import `../utils/BufferGeometryUtils.js`
is changed to `./BufferGeometryUtils.js` to match this flat vendor directory.
No library functionality is patched. VRM culling and expressions are implemented in
`../viewer.js`, without modifying the original model files.

The page must declare the sole bare-module mapping before loading viewer.js:

```html
<script type="importmap">
{"imports":{"three":"./vendor/three.module.js"}}
</script>
```

All runtime imports and model assets are same-site. No CDN, npm install, build step,
VRM package, workers, decoder binaries, or external runtime requests are required.
Serve over HTTP(S) with JavaScript MIME types. Browser requirements: ES modules,
import maps, WebGL2, Fetch; ResizeObserver is used when available.
