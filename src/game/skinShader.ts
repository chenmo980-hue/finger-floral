import { HandPose, SkinToneId } from './types';

export interface SkinShaderParams {
  pose: HandPose;
  photo: HTMLImageElement;
  skinToneId: SkinToneId;
  careRatio: number;
  lightDirX: number;
  lightDirY: number;
  macroDetail: number;
}

const VERTEX_SHADER_SRC = `
  attribute vec2 aPos;
  varying vec2 vUv;
  void main() {
    vUv = aPos * 0.5 + 0.5;
    gl_Position = vec4(aPos, 0.0, 1.0);
  }
`;

/**
 * High-precision studio skin material fragment shader:
 * 1. Perceptual skin-probability masking (keeps white satin silk backdrop pristine).
 * 2. 13-tap edge-preserving bilateral frequency separation to smooth knuckle creases & micro-wrinkles
 *    while preserving crisp finger contours and ultra-fine natural satin epidermis grain.
 * 3. Multi-radius Subsurface Scattering (SSS) simulating deep rose-peach dermal transmittance
 *    into shadow penumbras and translucent fingertips.
 * 4. Smooth luminance-gradient micro-normal reconstruction driving dual-lobe studio micro-sheen
 *    (broad velvet satin reflection + dewy hydration micro-specular modulated by Hand Care).
 */
const FRAGMENT_SHADER_SRC = `
  precision highp float;

  uniform sampler2D uTex;
  uniform vec2 uTexel;
  uniform vec2 uUvScale;
  uniform vec2 uUvOffset;
  uniform int uSkinTone;
  uniform float uCareRatio;
  uniform vec3 uLightDir;
  uniform float uMacroDetail;

  varying vec2 vUv;

  float luma(vec3 c) {
    return dot(c, vec3(0.299, 0.587, 0.114));
  }

  // Smoothly isolates warm rosy-porcelain skin from the cool-pearl alabaster mist backdrop (#ECE8EB)
  // Always evaluated on pre-smoothed color so 8x8 JPEG block artifacts can NEVER appear!
  float computeSmoothSkinMask(vec3 c) {
    float rb = c.r - c.b;
    float rg = c.r - c.g;
    // Backdrop & white silk cuff have R-B <= 0.032 and R-G <= 0.020;
    // Luminous porcelain hand skin has R-B >= 0.095 and R-G >= 0.065 across the entire hand.
    float mWarm = smoothstep(0.036, 0.095, rb);
    float mRosy = smoothstep(0.026, 0.064, rg);
    return clamp(mWarm * mRosy, 0.0, 1.0);
  }

  // Soft RGB sampling clamped safely inside image bounds
  vec3 samplePhoto(vec2 uv) {
    return texture2D(uTex, clamp(uv, vec2(0.001), vec2(0.999))).rgb;
  }

  void main() {
    // Flip Y so canvas world y=0 (top) maps cleanly to texture top
    vec2 canvasUv = vec2(vUv.x, 1.0 - vUv.y);
    vec2 photoUv = canvasUv * uUvScale + uUvOffset;

    vec3 center = samplePhoto(photoUv);

    // =========================================================================
    // 1. Wide Pre-Smoothed Chroma & Edge-Preserving Bilateral Smoothing
    // =========================================================================
    vec2 offs1[6];
    offs1[0] = vec2( 1.0,  0.0);
    offs1[1] = vec2( 0.5,  0.866);
    offs1[2] = vec2(-0.5,  0.866);
    offs1[3] = vec2(-1.0,  0.0);
    offs1[4] = vec2(-0.5, -0.866);
    offs1[5] = vec2( 0.5, -0.866);

    vec2 offs2[6];
    offs2[0] = vec2( 0.866,  0.5);
    offs2[1] = vec2( 0.0,    1.0);
    offs2[2] = vec2(-0.866,  0.5);
    offs2[3] = vec2(-0.866, -0.5);
    offs2[4] = vec2( 0.0,   -1.0);
    offs2[5] = vec2( 0.866, -0.5);

    // Compute ultra-smooth skin mask from a clean 7-tap neighborhood (zero blockiness!)
    vec3 maskAvg = center * 2.0;
    vec2 maskStep = uTexel * 3.0;
    for (int i = 0; i < 6; i++) {
      maskAvg += samplePhoto(photoUv + offs1[i] * maskStep);
    }
    maskAvg /= 8.0;
    float skinMask = computeSmoothSkinMask(maskAvg);

    // Keep the cool-pearl studio backdrop & white silk cuff 100% pure and untouched
    if (skinMask < 0.001) {
      gl_FragColor = vec4(clamp(center, 0.0, 1.0), 1.0);
      return;
    }

    float sigmaColor = mix(0.052, 0.072, uCareRatio) + uMacroDetail * 0.014;
    float invTwoSigma2 = 1.0 / (2.0 * sigmaColor * sigmaColor);

    vec3 accumSmooth = center * 1.8;
    float wSum = 1.8;

    vec2 r1 = uTexel * 1.65;
    for (int i = 0; i < 6; i++) {
      vec3 s = samplePhoto(photoUv + offs1[i] * r1);
      vec3 dc = s - center;
      float rw = exp(-dot(dc, dc) * invTwoSigma2) * 0.78;
      accumSmooth += s * rw;
      wSum += rw;
    }

    vec2 r2 = uTexel * 3.4;
    for (int i = 0; i < 6; i++) {
      vec3 s = samplePhoto(photoUv + offs2[i] * r2);
      vec3 dc = s - center;
      float rw = exp(-dot(dc, dc) * (invTwoSigma2 * 0.75)) * 0.45;
      accumSmooth += s * rw;
      wSum += rw;
    }

    vec3 smoothSkin = accumSmooth / wSum;
    vec3 baseSkin = mix(center, smoothSkin, 0.55 + 0.30 * uCareRatio);

    // =========================================================================
    // 2. Separable Subsurface Scattering (SSS · 凝脂透粉自然散射)
    // =========================================================================
    vec3 sssAccum = smoothSkin * 0.8;
    float sssWSum = 0.8;
    vec2 rSss1 = uTexel * 6.5;
    vec2 rSss2 = uTexel * 12.0;

    for (int i = 0; i < 6; i++) {
      vec3 sA = samplePhoto(photoUv + offs1[i] * rSss1);
      float mA = computeSmoothSkinMask(sA);
      float wA = (0.20 + 0.80 * mA) * 0.82;
      sssAccum += sA * wA;
      sssWSum += wA;

      vec3 sB = samplePhoto(photoUv + offs2[i] * rSss2);
      float mB = computeSmoothSkinMask(sB);
      float wB = (0.15 + 0.85 * mB) * 0.44;
      sssAccum += sB * wB;
      sssWSum += wB;
    }

    vec3 sssBlurred = sssAccum / sssWSum;

    // Gentle dermal transmittance: rosy-peach warmth softens shadow troughs without shifting base tone
    vec3 dermalWeights = vec3(0.32, 0.16, 0.12);
    vec3 scatteredColor = mix(baseSkin, sssBlurred, dermalWeights * (0.45 + 0.25 * uCareRatio));

    float localLuma = luma(smoothSkin);
    float broadLuma = luma(sssBlurred);
    float shadowTrough = max(broadLuma - localLuma, 0.0);
    vec3 dermalTint = vec3(1.00, 0.76, 0.74);
    float sssStrength = 0.22 + 0.14 * uCareRatio + 0.08 * uMacroDetail;
    vec3 skinColor = scatteredColor + dermalTint * shadowTrough * 0.95 * sssStrength;

    // =========================================================================
    // 3. Smooth Luminance-Gradient Micro-Normal & Delicate Satin Micro-Sheen
    // =========================================================================
    vec2 gnStep = uTexel * 3.0;
    float lL = luma(samplePhoto(photoUv - vec2(gnStep.x, 0.0)));
    float lR = luma(samplePhoto(photoUv + vec2(gnStep.x, 0.0)));
    float lU = luma(samplePhoto(photoUv - vec2(0.0, gnStep.y)));
    float lD = luma(samplePhoto(photoUv + vec2(0.0, gnStep.y)));

    vec3 normal = normalize(vec3((lL - lR) * 4.2, (lU - lD) * 4.2, 1.0));
    vec3 viewDir = vec3(0.0, 0.0, 1.0);
    vec3 lightDir = normalize(uLightDir);
    vec3 halfVec = normalize(lightDir + viewDir);

    float ndl = max(dot(normal, lightDir), 0.0);
    float ndh = max(dot(normal, halfVec), 0.0);
    float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 2.4);

    // Subtle wrap-diffuse studio key light (gentle, never washes out delicate rosy blush)
    float wrapLight = clamp((dot(normal, lightDir) + 0.70) / 1.70, 0.0, 1.0);
    skinColor *= (0.985 + 0.028 * wrapLight);

    // Lobe A: Silky satin highlight
    float broadSheen = pow(ndh, 10.0) * (0.024 + 0.036 * uCareRatio) * smoothstep(0.62, 0.94, localLuma);
    // Lobe B: Dewy hydrated micro-specular (enhanced softly after Hand Cream care)
    float microSpecExp = mix(24.0, 42.0, uCareRatio);
    float microSpec = pow(ndh, microSpecExp) * (0.016 + 0.056 * uCareRatio + 0.024 * uMacroDetail) * smoothstep(0.70, 0.96, localLuma);
    // Lobe C: Subtle translucent rosy rim scatter
    float rimGlow = fresnel * (0.028 + 0.024 * uCareRatio) * ndl;

    vec3 specularColor = vec3(1.0, 0.985, 0.978) * (broadSheen + microSpec)
                       + vec3(1.0, 0.88, 0.86) * rimGlow;

    skinColor += specularColor;

    // =========================================================================
    // 4. Faithful Perceptual Skin-Tone Grading (Preserves Artist Skin Uniformity!)
    // =========================================================================
    if (uSkinTone == 0) {
      // 冷白瓷 (Porcelain): preserves the pure rosy-ivory master-painted porcelain hue with gentle fairness
      skinColor = pow(max(skinColor, vec3(0.0)), vec3(0.975, 0.985, 0.975));
      skinColor = mix(skinColor, vec3(1.0, 0.955, 0.945), 0.025 + 0.025 * uCareRatio);
    } else if (uSkinTone == 1) {
      // 奶油象牙 (Ivory): warm luminous creamy-peach glow
      skinColor = pow(max(skinColor, vec3(0.0)), vec3(0.985, 1.01, 1.055));
      skinColor *= vec3(1.0, 0.992, 0.978);
    } else if (uSkinTone == 2) {
      // 暖杏自然 (Warm): sunlit apricot-peach complexion
      skinColor = pow(max(skinColor, vec3(0.0)), vec3(1.01, 1.11, 1.24));
      skinColor *= vec3(0.985, 0.958, 0.922);
    } else {
      // 焦糖蜜肤 (Honey): silky golden-honey glow
      skinColor = pow(max(skinColor, vec3(0.0)), vec3(1.09, 1.26, 1.48));
      skinColor *= vec3(0.935, 0.885, 0.835);
    }

    vec3 finalRgb = mix(center, skinColor, skinMask);
    gl_FragColor = vec4(clamp(finalRgb, 0.0, 1.0), 1.0);
  }
`;

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export class SkinShaderRenderer {
  private canvas: HTMLCanvasElement;
  private gl: WebGLRenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private textures: Partial<Record<HandPose, { tex: WebGLTexture; img: HTMLImageElement }>> = {};
  private uniforms: {
    uTex: WebGLUniformLocation | null;
    uTexel: WebGLUniformLocation | null;
    uUvScale: WebGLUniformLocation | null;
    uUvOffset: WebGLUniformLocation | null;
    uSkinTone: WebGLUniformLocation | null;
    uCareRatio: WebGLUniformLocation | null;
    uLightDir: WebGLUniformLocation | null;
    uMacroDetail: WebGLUniformLocation | null;
  } | null = null;
  private lastRenderKey = '';
  private ready = false;

  constructor(private width: number, private height: number) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = width;
    this.canvas.height = height;
    this.initWebGL();
  }

  private initWebGL(): void {
    try {
      const gl =
        (this.canvas.getContext('webgl2', {
          alpha: false,
          antialias: false,
          depth: false,
          stencil: false,
          preserveDrawingBuffer: true,
        }) as WebGLRenderingContext | null) ||
        (this.canvas.getContext('webgl', {
          alpha: false,
          antialias: false,
          depth: false,
          stencil: false,
          preserveDrawingBuffer: true,
        }) as WebGLRenderingContext | null);

      if (!gl) return;

      const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC);
      if (!vs || !fs) return;

      const prog = gl.createProgram();
      if (!prog) return;
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        gl.deleteProgram(prog);
        return;
      }

      gl.deleteShader(vs);
      gl.deleteShader(fs);

      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
        gl.STATIC_DRAW
      );

      const aPos = gl.getAttribLocation(prog, 'aPos');
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

      this.gl = gl;
      this.program = prog;
      this.uniforms = {
        uTex: gl.getUniformLocation(prog, 'uTex'),
        uTexel: gl.getUniformLocation(prog, 'uTexel'),
        uUvScale: gl.getUniformLocation(prog, 'uUvScale'),
        uUvOffset: gl.getUniformLocation(prog, 'uUvOffset'),
        uSkinTone: gl.getUniformLocation(prog, 'uSkinTone'),
        uCareRatio: gl.getUniformLocation(prog, 'uCareRatio'),
        uLightDir: gl.getUniformLocation(prog, 'uLightDir'),
        uMacroDetail: gl.getUniformLocation(prog, 'uMacroDetail'),
      };
      this.ready = true;
    } catch {
      this.ready = false;
    }
  }

  public isReady(): boolean {
    return this.ready && this.gl !== null;
  }

  private getOrUploadTexture(pose: HandPose, img: HTMLImageElement): WebGLTexture | null {
    const gl = this.gl;
    if (!gl) return null;

    const basePose: HandPose = pose === 'lotus' ? 'open' : pose === 'swan' ? 'heart' : pose;
    const cached = this.textures[basePose];
    if (cached && cached.img === img) {
      return cached.tex;
    }
    if (cached) {
      gl.deleteTexture(cached.tex);
    }

    const tex = gl.createTexture();
    if (!tex) return null;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);

    this.textures[basePose] = { tex, img };
    return tex;
  }

  public render(params: SkinShaderParams): HTMLCanvasElement | null {
    if (!this.ready || !this.gl || !this.program || !this.uniforms) return null;
    const { pose, photo, skinToneId, careRatio, lightDirX, lightDirY, macroDetail } = params;
    if (!photo.complete || photo.naturalWidth <= 0 || photo.naturalHeight <= 0) return null;

    const basePose: HandPose = pose === 'lotus' ? 'open' : pose === 'swan' ? 'heart' : pose;
    // Skip GPU shader re-execution entirely when hand & fixed light parameters are unchanged
    const clampedCare = Math.max(0, Math.min(1, careRatio));
    const clampedMacro = Math.max(0, Math.min(1, macroDetail));
    const renderKey = `${basePose}|${photo.src}|${skinToneId}|${clampedCare.toFixed(4)}|${lightDirX.toFixed(4)}|${lightDirY.toFixed(4)}|${clampedMacro.toFixed(4)}`;
    if (renderKey === this.lastRenderKey) {
      return this.canvas;
    }

    const gl = this.gl;
    const tex = this.getOrUploadTexture(basePose, photo);
    if (!tex) return null;

    // Exact cover-crop UV mapping matching drawImage(photo, ox, oy, dw, dh) in 1200x760 world space
    const natW = photo.naturalWidth;
    const natH = photo.naturalHeight;
    const coverScale = Math.max(this.width / natW, this.height / natH);
    const dw = natW * coverScale;
    const dh = natH * coverScale;
    const uvScaleX = this.width / dw;
    const uvScaleY = this.height / dh;
    const uvOffsetX = (1 - uvScaleX) * 0.5;
    const uvOffsetY = (1 - uvScaleY) * 0.5;

    const skinIdx =
      skinToneId === 'porcelain' ? 0 : skinToneId === 'ivory' ? 1 : skinToneId === 'warm' ? 2 : 3;

    gl.viewport(0, 0, this.width, this.height);
    gl.useProgram(this.program);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(this.uniforms.uTex, 0);
    gl.uniform2f(this.uniforms.uTexel, 1 / natW, 1 / natH);
    gl.uniform2f(this.uniforms.uUvScale, uvScaleX, uvScaleY);
    gl.uniform2f(this.uniforms.uUvOffset, uvOffsetX, uvOffsetY);
    gl.uniform1i(this.uniforms.uSkinTone, skinIdx);
    gl.uniform1f(this.uniforms.uCareRatio, clampedCare);
    gl.uniform3f(this.uniforms.uLightDir, lightDirX, lightDirY, 0.85);
    gl.uniform1f(this.uniforms.uMacroDetail, clampedMacro);

    gl.drawArrays(gl.TRIANGLES, 0, 6);
    this.lastRenderKey = renderKey;
    return this.canvas;
  }

  public dispose(): void {
    const gl = this.gl;
    if (!gl) return;
    for (const key of Object.keys(this.textures) as HandPose[]) {
      const entry = this.textures[key];
      if (entry) gl.deleteTexture(entry.tex);
    }
    this.textures = {};
    if (this.program) {
      gl.deleteProgram(this.program);
      this.program = null;
    }
    this.ready = false;
  }
}
