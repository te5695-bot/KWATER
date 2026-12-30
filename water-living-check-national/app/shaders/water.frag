// Water Living Check 3D — 물 입자 프래그먼트 셰이더 (app/exp/waterParticles.js WATER_FRAG 와 동일 내용)
uniform vec3 uColor;
uniform vec3 uHighlight;
varying float vAlpha;
void main() {
  vec2 c = gl_PointCoord - vec2(0.5);
  float d = length(c);
  if (d > 0.5) discard;
  float core = smoothstep(0.5, 0.10, d);
  float hi = smoothstep(0.22, 0.0, length(c - vec2(-0.12, -0.14)));
  vec3 col = mix(uColor, uHighlight, hi * 0.85);
  float a = core * vAlpha;
  if (a < 0.01) discard;
  gl_FragColor = vec4(col, a);
}
