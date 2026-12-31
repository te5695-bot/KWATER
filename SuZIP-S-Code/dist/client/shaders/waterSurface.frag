// Water Living Check 3D — 물 표면 프래그먼트 셰이더 (물통 충전 장면)
uniform vec3 uColor;
uniform vec3 uColor2;
uniform float uOpacity;
varying vec2 vUv;
varying float vWave;
void main() {
  vec3 col = mix(uColor2, uColor, 0.5 + 0.5 * vWave);
  float fres = pow(1.0 - abs(vWave) * 0.5, 2.0);
  gl_FragColor = vec4(col + fres * 0.08, uOpacity);
}
