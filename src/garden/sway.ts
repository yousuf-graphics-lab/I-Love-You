import * as THREE from 'three';

/** Shared clock (seconds) that drives the wind for every swaying material. */
export const windTime = { value: 0 };

/**
 * Patches a MeshStandardMaterial so instanced flowers, stems and grass sway in the
 * vertex shader. No per-frame CPU work is needed, which keeps tens of thousands of
 * instances smooth on phones.
 *  - 'stem'  bends more toward the top (local y)
 *  - 'head'  moves rigidly with the top of its stem
 *  - 'grass' bends blades from their base
 */
export function swayMaterial(mat: THREE.Material, kind: 'stem' | 'head' | 'grass', amp: number): void {
  const factor = kind === 'head' ? '1.0' : kind === 'grass' ? 'position.y * 2.6' : 'position.y';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windTime;
    shader.uniforms.uAmp = { value: amp };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform float uAmp;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec3 swayIp = vec3(0.0);
        #ifdef USE_INSTANCING
          swayIp = instanceMatrix[3].xyz;
        #endif
        float swayPh = swayIp.x * 0.37 + swayIp.z * 0.53;
        float swayS = sin(uTime * 1.3 + swayPh) * 0.7 + sin(uTime * 2.7 + swayPh * 1.9) * 0.3;
        float swayF = ${factor};
        transformed.x += swayS * uAmp * swayF;
        transformed.z += cos(uTime * 1.1 + swayPh * 1.3) * uAmp * 0.45 * swayF;`,
      );
  };
  mat.customProgramCacheKey = () => `sway-${kind}-${amp}`;
}
