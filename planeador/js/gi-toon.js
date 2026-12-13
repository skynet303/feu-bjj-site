/*
 * Gi figures - the cartoon look:
 *   - toon materials: three flat bands of light (lit / turning away / shade), cast shadows that
 *     fall in clean shapes, and a thin rim of light on the edges turned towards the key light
 *   - ink lines drawn after the fact from what the camera sees: every part writes its outward
 *     normal, a part id and depth to a buffer, and lines go where the id changes (one part over
 *     another), the depth jumps (a silhouette) or the surface folds sharply. This works for open
 *     cloth (sleeves, skirt flaps) where the usual "inflated back-face" outline breaks.
 *     Ink is dark on light parts and a warm light grey on the black gi, as in the flat figures.
 * Colours are used as given (three's legacy colour mode), so they match the page's CSS.
 */
(() => {
  const T = window.THREE;

  function ramp(levels) {
    const data = new Uint8Array(levels.length * 4);
    levels.forEach((v, i) => data.set([v, v, v, 255], i * 4));
    const tex = new T.DataTexture(data, levels.length, 1, T.RGBAFormat);
    tex.minFilter = T.NearestFilter;
    tex.magFilter = T.NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return tex;
  }
  // dot(n, l) from -1 to 1 across the texels: shade, turning away, lit
  const RAMP = ramp([92, 92, 178, 255, 255]);

  /** shared per frame: the key light's direction in view space (for the rim) */
  const shared = { lightView: { value: new T.Vector3(0, 1, 0) } };

  /**
   * a toon material; opts: { side, vertexColors, rim (0..1), rimColor, hole }
   * hole: the geometry has a `hole` attribute (signed, > 0 inside) and is cut open there - the V of
   * the jacket, with a smooth edge wherever it crosses the triangles
   */
  function material(color, { side = T.FrontSide, vertexColors = false, rim = 0.22, rimColor = '#fff6ea', hole = false } = {}) {
    const m = new T.MeshToonMaterial({ color: new T.Color(color), gradientMap: RAMP, side, vertexColors });
    m.userData.rim = { value: rim };
    m.userData.rimColor = { value: new T.Color(rimColor) };
    m.onBeforeCompile = (sh) => {
      addRim(m, sh);
      if (hole) addHole(sh);
    };
    m.customProgramCacheKey = () => (hole ? 'gi-toon-hole' : 'gi-toon');
    return m;
  }

  const HOLE_VERT = ['attribute float hole;\nvarying float vHole;\n', '#include <begin_vertex>', '#include <begin_vertex>\n  vHole = hole;'];
  const HOLE_FRAG = ['varying float vHole;\n', 'void main() {', 'void main() {\n  if (vHole > 0.0) discard;'];
  function addHole(sh) {
    sh.vertexShader = HOLE_VERT[0] + sh.vertexShader.replace(HOLE_VERT[1], HOLE_VERT[2]);
    sh.fragmentShader = HOLE_FRAG[0] + sh.fragmentShader.replace(HOLE_FRAG[1], HOLE_FRAG[2]);
  }

  /** the shadow-map material for a mesh cut by `hole` (so the cut-out part casts no shadow either) */
  function holeDepthMaterial() {
    const m = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide });
    m.onBeforeCompile = addHole;
    m.customProgramCacheKey = () => 'gi-depth-hole';
    return m;
  }

  /** the rim of light on edges turned towards the key light */
  function addRim(m, sh) {
    sh.uniforms.rimStrength = m.userData.rim;
    sh.uniforms.rimColor = m.userData.rimColor;
    sh.uniforms.lightView = shared.lightView;
    sh.fragmentShader = `uniform float rimStrength;\nuniform vec3 rimColor;\nuniform vec3 lightView;\n${sh.fragmentShader}`.replace(
      '#include <output_fragment>',
      `{
        vec3 vd = normalize(vViewPosition);
        float edge = 1.0 - clamp(dot(normal, vd), 0.0, 1.0);
        float towards = smoothstep(-0.15, 0.45, dot(normal, lightView));
        outgoingLight += rimColor * rimStrength * smoothstep(0.6, 0.78, edge) * towards;
      }
      #include <output_fragment>`,
    );
  }

  /**
   * The characters' bodies: skin from the texture, but painted in the gi's colour wherever the gi
   * covers it (`cover` vertex attribute, 0..1), so a gap between two pieces of cloth shows gi, not
   * underwear; and pulled in under the gi (`deflate` metres), so skin never pokes through the
   * cloth. tint: multiplies the skin.
   */
  function bodyMaterial({ map, gi, hair = '#3a2a20', tint = '#ffffff', deflate = 0.018 }) {
    const m = material('#ffffff', { rim: 0.16 });
    m.map = map;
    m.userData.gi = { value: new T.Color(gi) };
    m.userData.hair = { value: new T.Color(hair) };
    m.userData.tint = { value: new T.Color(tint) };
    m.userData.deflate = { value: deflate };
    m.onBeforeCompile = (sh) => {
      addRim(m, sh);
      sh.uniforms.giColor = m.userData.gi;
      sh.uniforms.hairColor = m.userData.hair;
      sh.uniforms.skinTint = m.userData.tint;
      sh.uniforms.deflate = m.userData.deflate;
      // cover: x painted in the gi's colour, y tucked in (x deflate), z painted in the hair's colour
      // (the scalp under the hair), w below the belt (gi-character.js)
      // (along the bind-pose `normal`: by now objectNormal has been skinned, and `transformed` is
      // skinned after this - using it pushed rotated limbs sideways, out through the gi)
      sh.vertexShader = `attribute vec4 cover;\nvarying vec2 vPaint;\nuniform float deflate;\n${sh.vertexShader}`.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n  vPaint = cover.xz;\n  transformed -= normal * cover.y * deflate;',
      );
      sh.fragmentShader = `varying vec2 vPaint;\nuniform vec3 giColor;\nuniform vec3 hairColor;\nuniform vec3 skinTint;\n${sh.fragmentShader}`.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
  diffuseColor.rgb = mix(diffuseColor.rgb * skinTint, giColor, smoothstep(0.35, 0.65, vPaint.x));
  diffuseColor.rgb = mix(diffuseColor.rgb, hairColor, smoothstep(0.3, 0.7, vPaint.y));`,
      );
    };
    m.customProgramCacheKey = () => 'gi-body';
    return m;
  }

  // ---------------------------------------------------------------- ink lines
  // works for plain and skinned meshes (three adds USE_SKINNING for a SkinnedMesh); with COVER
  // the body's gi-covered parts are pulled in exactly as bodyMaterial does, and take the gi's ink
  const ID_VERT = `
    #include <common>
    #include <skinning_pars_vertex>
    #ifdef COVER
      attribute vec4 cover;
      uniform float deflate;
      varying vec3 vCoverId;
    #endif
    #ifdef HOLE
      attribute float hole;
      varying float vHole;
    #endif
    varying vec3 vN;
    void main() {
      #include <beginnormal_vertex>
      #include <skinbase_vertex>
      #include <skinnormal_vertex>
      #include <defaultnormal_vertex>
      #include <begin_vertex>
      #ifdef COVER
        transformed -= normal * cover.y * deflate; // bind-pose normal, as bodyMaterial
        vCoverId = cover.xzw;
      #endif
      #ifdef HOLE
        vHole = hole;
      #endif
      #include <skinning_vertex>
      #include <project_vertex>
      vN = normalize(transformedNormal);
    }`;
  const ID_FRAG = `
    uniform float id;
    #ifdef COVER
      uniform float idGi;
      uniform float idLow;
      uniform float idHair;
      varying vec3 vCoverId;
    #endif
    #ifdef HOLE
      varying float vHole;
    #endif
    varying vec3 vN;
    void main() {
      #ifdef HOLE
        if (vHole > 0.0) discard;
      #endif
      vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
      float i = id;
      #ifdef COVER
        // painted parts are drawn as the part they imitate: no outline against it
        if (vCoverId.x > 0.5) i = vCoverId.z > 0.5 ? idLow : idGi;
        if (vCoverId.y > 0.5) i = idHair;
      #endif
      gl_FragColor = vec4(n * 0.5 + 0.5, i);
    }`;
  const idValue = (id, light) => (id + (light ? 128 : 0)) / 255;
  /**
   * id material for one part: id 1..127; light = this part takes light ink (the black gi).
   * cover: { light, deflate, id, low, hair } for a character body: its painted parts are drawn as
   * the part they imitate - the jacket (`id`), the trousers below the belt (`low`), the hair over
   * the scalp (`hair`) - so they never get an outline against it;
   * hole: the part is cut open like its toon material
   */
  function idMaterial(id, light, cover = null, hole = false) {
    const uniforms = { id: { value: idValue(id, light) } };
    if (cover) {
      uniforms.idGi = { value: idValue(cover.id || id, cover.light) };
      uniforms.idLow = { value: idValue(cover.low || cover.id || id, cover.light) };
      uniforms.idHair = { value: idValue(cover.hair || id, false) };
      uniforms.deflate = { value: cover.deflate };
    }
    const defines = {};
    if (cover) defines.COVER = '';
    if (hole) defines.HOLE = '';
    return new T.ShaderMaterial({ uniforms, vertexShader: ID_VERT, fragmentShader: ID_FRAG, side: T.DoubleSide, defines });
  }

  const QUAD_VERT = `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }`;

  const LINES_FRAG = `
    uniform sampler2D tId;
    uniform sampler2D tDepth;
    uniform vec2 px;
    uniform float near;
    uniform float far;
    uniform vec3 inkDark;
    uniform vec3 inkLight;
    uniform float lightAlpha;
    varying vec2 vUv;
    float lin(float d) {
      float z = d * 2.0 - 1.0;
      return 2.0 * near * far / (far + near - z * (far - near));
    }
    // part id without the ink flag (bit 7): a flag change alone is not an edge
    float part(float a) {
      return mod(floor(a * 255.0 + 0.5), 128.0);
    }
    void main() {
      vec4 c = texture2D(tId, vUv);
      float dc = lin(texture2D(tDepth, vUv).x);
      float e = 0.0;
      float nearest = dc;
      float nearId = c.a;
      float pc = part(c.a);
      for (int i = 0; i < 8; i++) {
        float a = float(i) * 0.785398;
        vec2 uv = vUv + vec2(cos(a), sin(a)) * px;
        vec4 g = texture2D(tId, uv);
        float d = lin(texture2D(tDepth, uv).x);
        float edge = step(0.5, abs(part(g.a) - pc));
        edge = max(edge, smoothstep(0.035, 0.07, abs(d - dc)));
        if (c.a > 0.0 && g.a > 0.0) {
          float nd = dot(c.rgb * 2.0 - 1.0, g.rgb * 2.0 - 1.0);
          edge = max(edge, smoothstep(0.62, 0.3, nd));
        }
        e += edge;
        if (d < nearest) {
          nearest = d;
          nearId = g.a;
        }
      }
      e = clamp(e / 2.5, 0.0, 1.0);
      bool light = nearId > 0.5;
      float a = e * (light ? lightAlpha : 1.0);
      gl_FragColor = vec4((light ? inkLight : inkDark) * a, a);
    }`;

  function linesMaterial() {
    return new T.ShaderMaterial({
      uniforms: {
        tId: { value: null },
        tDepth: { value: null },
        px: { value: new T.Vector2() },
        near: { value: 1 },
        far: { value: 10 },
        inkDark: { value: new T.Color('#231a14') },
        inkLight: { value: new T.Color('#9b9087') },
        lightAlpha: { value: 0.85 },
      },
      vertexShader: QUAD_VERT,
      fragmentShader: LINES_FRAG,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      blendSrcAlpha: T.OneFactor,
      blendDstAlpha: T.OneMinusSrcAlphaFactor,
    });
  }

  /** draws a (premultiplied) render target over the canvas at some opacity: ghosts and cross-fades */
  function overlayMaterial() {
    return new T.ShaderMaterial({
      uniforms: { tex: { value: null }, opacity: { value: 1 } },
      vertexShader: QUAD_VERT,
      fragmentShader: `
        uniform sampler2D tex;
        uniform float opacity;
        varying vec2 vUv;
        void main() { gl_FragColor = texture2D(tex, vUv) * opacity; }`,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      blendSrcAlpha: T.OneFactor,
      blendDstAlpha: T.OneMinusSrcAlphaFactor,
    });
  }

  /** a full-screen pass: render(renderer, material, target) */
  function quad() {
    const scene = new T.Scene();
    const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), null);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return (renderer, mat) => {
      mesh.material = mat;
      renderer.render(scene, camera);
    };
  }

  window.GiToon = { material, bodyMaterial, holeDepthMaterial, idMaterial, linesMaterial, overlayMaterial, quad, shared, RAMP };
})();
