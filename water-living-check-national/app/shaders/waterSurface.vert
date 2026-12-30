// Water Living Check 3D — 물 표면(수면 잔물결) 정점 셰이더 (물통 충전 장면)
uniform float uTime;
uniform float uAmp;
varying vec2 vUv;
varying float vWave;
void main() {
  vUv = uv;
  vec3 p = position;
  float w = sin(p.x * 18.0 + uTime * 3.0) * 0.5 + sin(p.z * 15.0 - uTime * 2.3) * 0.5;
  p.y += w * uAmp;
  vWave = w;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
