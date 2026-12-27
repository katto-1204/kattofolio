import * as THREE from 'three';

/**
 * Custom GLSL Filmic Post-Processing Shader:
 * - Subtle optical vignette framing the overhead desk
 * - Subtle warm/crimson studio shadow tint & contrast S-curve
 * - Ultra-fine analog film grain (breaks up digital banding on dark felt)
 * - Subtle edge chromatic micro-dispersion
 */
export const FilmicDeskShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uVignette: { value: 0.34 },
    uGrain: { value: 0.022 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uVignette;
    uniform float uGrain;
    varying vec2 vUv;

    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float dist = length(centered);

      // Subtle optical micro-chromatic aberration only near corners
      float ca = dist * dist * 0.0022;
      float r = texture2D(tDiffuse, vUv + centered * ca).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, vUv - centered * ca).b;
      vec3 col = vec3(r, g, b);

      // Soft studio contrast polish
      col = mix(col, col * col * (3.0 - 2.0 * col), 0.14);

      // Subtle optical lens vignette
      float vig = smoothstep(0.92, 0.24, dist);
      col *= mix(1.0 - uVignette, 1.0, vig);

      // Ultra-fine animated analog sensor grain
      float grain = (hash(vUv * 1024.0 + fract(uTime) * 37.0) - 0.5) * uGrain;
      col += grain;

      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `,
};

/**
 * Floating ambient dust motes drifting lazily through the overhead studio key light
 * using custom GLSL ShaderMaterial.
 */
export function createAmbientDustMotes(count = 75): {
  points: THREE.Points;
  update: (elapsed: number) => void;
} {
  const positions = new Float32Array(count * 3);
  const scales = new Float32Array(count);
  const seeds = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 11;
    positions[i * 3 + 1] = 0.6 + Math.random() * 5.2;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 7.5;
    scales[i] = 0.6 + Math.random() * 1.6;
    seeds[i] = Math.random() * Math.PI * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

  const uniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float aScale;
      attribute float aSeed;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vAlpha;

      void main() {
        vec3 p = position;
        p.x += sin(uTime * 0.24 + aSeed) * 0.28;
        p.y += cos(uTime * 0.18 + aSeed * 1.7) * 0.16;
        p.z += sin(uTime * 0.21 + aSeed * 0.8) * 0.22;

        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (22.0 * aScale * uPixelRatio) / max(1.0, -mv.z);
        vAlpha = (0.2 + 0.16 * sin(uTime * 0.7 + aSeed));
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float glow = smoothstep(0.5, 0.05, d);
        gl_FragColor = vec4(1.0, 0.93, 0.88, glow * vAlpha);
      }
    `,
  });

  const points = new THREE.Points(geo, mat);
  points.raycast = () => {};
  return {
    points,
    update: (elapsed: number) => {
      uniforms.uTime.value = elapsed;
    },
  };
}
