// gl.ts — VÒNG 21: port verbatim từ ref src/engine/viral/gl.ts
// (GlPass + runGlPass + isWebGL2Available). Dùng cho Art WebGL2.
// Lưu ý ref: probe isWebGL2Available chỉ tạo 1 context rồi loseContext
// ngay để không cạn ngân sách ~16 context của trình duyệt.
// Shared WebGL2 single-pass helper for the Mission 2 (viral) effects.

export type GlUniformValue = number | [number, number] | [number, number, number];

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  src: string,
): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("WebGL2: could not create shader");
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`WebGL2 shader compile failed: ${log}`);
  }
  return shader;
}

export const VIRAL_VERTEX_SHADER = `#version 300 es
in vec2 a_position;
in vec2 a_texCoord;
out vec2 v_texCoord;
void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
  v_texCoord = a_texCoord;
}
`;

/** True when this browser can create a WebGL2 context at all. */
let webgl2AvailableCache: boolean | null = null;
export function isWebGL2Available(): boolean {
  if (typeof document === "undefined") return false;
  if (webgl2AvailableCache !== null) return webgl2AvailableCache;
  const c = document.createElement("canvas");
  const gl = c.getContext("webgl2");
  webgl2AvailableCache = !!gl;
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  return webgl2AvailableCache;
}

/**
 * One fragment-shader pass over a source image. Create once per shader,
 * call setImage() when the source changes, render() on every state change.
 * The canvas passed in is both the GL surface and the output: after
 * render() its pixels hold the result (preserveDrawingBuffer is on, so
 * drawImage()/toDataURL() can read them back).
 */
export class GlPass {
  // VÒNG 21: public để art.ts đọc kích thước + drawImage từ canvas GL
  // (bản ref dùng parameter property `private canvas`; logic không đổi).
  public canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext;
  private program: WebGLProgram;
  private texture: WebGLTexture | null = null;
  private texWidth = 0;
  private texHeight = 0;
  private locations = new Map<string, WebGLUniformLocation | null>();
  private ready = false;

  constructor(
    canvas: HTMLCanvasElement,
    fragmentSrc: string,
    uniformNames: string[],
  ) {
    this.canvas = canvas;
    const gl = canvas.getContext("webgl2", {
      premultipliedAlpha: false,
      preserveDrawingBuffer: true,
      antialias: false,
    });
    if (!gl) throw new Error("WebGL2 is not available in this browser");
    this.gl = gl;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VIRAL_VERTEX_SHADER);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSrc);
    const program = gl.createProgram();
    if (!program) throw new Error("WebGL2: could not create program");
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(`WebGL2 program link failed: ${gl.getProgramInfoLog(program)}`);
    }
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    this.program = program;
    gl.useProgram(program);

    const positions = new Float32Array([
      -1, -1, 0, 1,
       1, -1, 1, 1,
      -1,  1, 0, 0,
      -1,  1, 0, 0,
       1, -1, 1, 1,
       1,  1, 1, 0,
    ]);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, positions, gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(program, "a_position");
    const aTex = gl.getAttribLocation(program, "a_texCoord");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(aTex);
    gl.vertexAttribPointer(aTex, 2, gl.FLOAT, false, 16, 8);

    for (const name of ["u_image", "u_texel", ...uniformNames]) {
      this.locations.set(name, gl.getUniformLocation(program, name));
    }
    gl.uniform1i(this.locations.get("u_image") ?? null, 0);
  }

  setImage(img: HTMLImageElement | HTMLCanvasElement | ImageBitmap): void {
    const gl = this.gl;
    if (this.texture) gl.deleteTexture(this.texture);
    const tex = gl.createTexture();
    if (!tex) throw new Error("WebGL2: could not create texture");
    this.texture = tex;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    this.texWidth = img.width;
    this.texHeight = img.height;
    this.ready = true;
  }

  get isReady(): boolean {
    return this.ready;
  }

  render(uniforms: Record<string, GlUniformValue> = {}): void {
    if (!this.ready || !this.texture) return;
    const gl = this.gl;
    const w = this.canvas.width;
    const h = this.canvas.height;
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.uniform2f(
      this.locations.get("u_texel") ?? null,
      1 / Math.max(1, this.texWidth),
      1 / Math.max(1, this.texHeight),
    );
    for (const [name, value] of Object.entries(uniforms)) {
      const loc = this.locations.get(name) ?? null;
      if (typeof value === "number") gl.uniform1f(loc, value);
      else if (value.length === 2) gl.uniform2f(loc, value[0], value[1]);
      else gl.uniform3f(loc, value[0], value[1], value[2]);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  dispose(): void {
    const gl = this.gl;
    if (this.texture) gl.deleteTexture(this.texture);
    this.texture = null;
    gl.deleteProgram(this.program);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    this.ready = false;
  }
}

export function runGlPass(
  source: HTMLCanvasElement,
  fragmentSrc: string,
  uniformNames: string[],
  uniforms: Record<string, GlUniformValue>,
): HTMLCanvasElement {
  const out = document.createElement("canvas");
  out.width = source.width;
  out.height = source.height;
  const pass = new GlPass(out, fragmentSrc, uniformNames);
  pass.setImage(source);
  pass.render(uniforms);
  const copy = document.createElement("canvas");
  copy.width = out.width;
  copy.height = out.height;
  const ctx = copy.getContext("2d");
  if (ctx) ctx.drawImage(out, 0, 0);
  pass.dispose();
  return copy;
}
