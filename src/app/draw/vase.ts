import { seeded } from './random';

/** Radius of the vase from its lip to its foot. */
const PROFILE: [height: number, radius: number][] = [
  [0, 0.4],
  [0.022, 0.42],
  [0.045, 0.37],
  [0.08, 0.31],
  [0.15, 0.275],
  [0.21, 0.29],
  [0.245, 0.35],
  [0.285, 0.54],
  [0.34, 0.76],
  [0.4, 0.9],
  [0.46, 0.975],
  [0.53, 1],
  [0.6, 0.965],
  [0.67, 0.87],
  [0.74, 0.73],
  [0.8, 0.575],
  [0.86, 0.42],
  [0.9, 0.32],
  [0.925, 0.3],
  [0.945, 0.36],
  [0.97, 0.47],
  [1, 0.48],
];
const TURN = Math.PI * 2;
const GLAZE = '#1b0e08';
const CLAY = '#d9722b';
/** Pictures in each of the two bands. */
const AROUND = 8;
const BANDS_AT = [
  [0.322, 0.492],
  [0.534, 0.7],
] as const;

export interface Loaded {
  image: CanvasImageSource;
  width: number;
  height: number;
}

/** Fills a box with a picture, cutting what is left over. */
export function cover(
  g: CanvasRenderingContext2D,
  picture: Loaded,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const k = Math.max(w / picture.width, h / picture.height);
  const [cut, high] = [w / k, h / k];
  g.drawImage(
    picture.image,
    (picture.width - cut) / 2,
    (picture.height - high) / 2,
    cut,
    high,
    x,
    y,
    w,
    h,
  );
}

export function radiusAt(height: number): number {
  const y = Math.max(0, Math.min(1, height));
  let i = 0;
  while (i < PROFILE.length - 2 && y > PROFILE[i + 1][0]) i++;
  const [a, b] = [PROFILE[i], PROFILE[i + 1]];
  const before = PROFILE[Math.max(0, i - 1)][1];
  const after = PROFILE[Math.min(PROFILE.length - 1, i + 2)][1];
  const f = (y - a[0]) / (b[0] - a[0]);
  return (
    0.5 *
    (2 * a[1] +
      (b[1] - before) * f +
      (2 * before - 5 * a[1] + 4 * b[1] - after) * f * f +
      (3 * a[1] - before - 3 * b[1] + after) * f * f * f)
  );
}

/** What is painted on the vase, unrolled. */
function paint(g: CanvasRenderingContext2D) {
  const { width: W, height: H } = g.canvas;
  const band = (from: number, to: number, colour = GLAZE) => {
    g.fillStyle = colour;
    g.fillRect(0, from * H, W, (to - from) * H);
  };
  const repeat = (
    from: number,
    to: number,
    times: number,
    shape: (x: number, y: number, w: number, h: number) => void,
  ) => {
    g.strokeStyle = g.fillStyle = GLAZE;
    for (let i = 0; i < times; i++) {
      g.beginPath();
      shape((i * W) / times, from * H, W / times, (to - from) * H);
    }
  };
  const meander = (x: number, y: number, w: number, h: number) => {
    g.lineWidth = h * 0.15;
    const points = [
      [0, 0.9],
      [0.84, 0.9],
      [0.84, 0.12],
      [0.2, 0.12],
      [0.2, 0.64],
      [0.54, 0.64],
      [0.54, 0.38],
    ];
    points.forEach(([a, b], i) =>
      i ? g.lineTo(x + w * a, y + h * b) : g.moveTo(x + w * a, y + h * b),
    );
    g.moveTo(x + w * 0.8, y + h * 0.9);
    g.lineTo(x + w, y + h * 0.9);
    g.stroke();
  };
  const zigzag = (x: number, y: number, w: number, h: number) => {
    g.lineWidth = h * 0.2;
    g.moveTo(x, y + h * 0.86);
    g.lineTo(x + w / 2, y + h * 0.14);
    g.lineTo(x + w, y + h * 0.86);
    g.stroke();
  };
  const ray = (x: number, y: number, w: number, h: number) => {
    g.moveTo(x + w * 0.08, y + h);
    g.lineTo(x + w / 2, y);
    g.lineTo(x + w * 0.92, y + h);
    g.fill();
  };
  const tongue = (x: number, y: number, w: number, h: number) => {
    g.moveTo(x + w * 0.14, y);
    g.lineTo(x + w * 0.86, y);
    g.lineTo(x + w * 0.86, y + h * 0.6);
    g.quadraticCurveTo(x + w * 0.5, y + h * 1.2, x + w * 0.14, y + h * 0.6);
    g.fill();
  };
  const check = (x: number, y: number, w: number, h: number) => {
    g.rect(x, y, w / 2, h / 2);
    g.rect(x + w / 2, y + h / 2, w / 2, h / 2);
    g.fill();
  };

  band(0, 1, CLAY);
  const random = seeded(3);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(${random() > 0.5 ? '255,190,120' : '90,34,8'},${random() * 0.14})`;
    g.fillRect(random() * W, random() * H, 2 + random() * 9, 1 + random() * 3);
  }
  band(0, 0.05);
  repeat(0.075, 0.135, 22, meander);
  band(0.148, 0.154);
  repeat(0.163, 0.195, 44, zigzag);
  band(0.205, 0.235);
  repeat(0.235, 0.295, 54, tongue);
  band(0.305, 0.311);
  band(...BANDS_AT[0]);
  repeat(0.5, 0.526, 60, zigzag);
  band(...BANDS_AT[1]);
  band(0.709, 0.714);
  repeat(0.72, 0.752, 64, check);
  band(0.758, 0.764);
  repeat(0.775, 0.905, 26, ray);
  band(0.905, 1);
}

const VERTEX =
  'attribute vec2 a;varying vec2 p;void main(){p=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}';
/** A body of revolution, seen a little from above: each point finds its height and its angle. */
const FRAGMENT = `precision highp float;varying vec2 p;uniform sampler2D skin,outline;uniform float turn;
float unit(float i){vec4 a=texture2D(outline,vec2((i+.5)/256.,.5));return (a.r*65280.+a.g*255.)/65535.;}
float radius(float y){float f=clamp(y,0.,1.)*255.,i=floor(f);return mix(unit(i),unit(min(i+1.,255.)),f-i);}
void main(){float x=(p.x-.5)*2.62,y=p.y*1.07-.028,z=0.,r=0.;
for(int i=0;i<5;i++){r=radius(y-.045*z);z=sqrt(max(r*r-x*x,0.));}
float v=y-.045*z;r=radius(v);
float alpha=smoothstep(0.,.012,r-abs(x))*smoothstep(-.001,.002,v)*smoothstep(1.001,.998,v);if(alpha<=0.)discard;
float s=clamp(x/r,-1.,1.);vec3 colour=texture2D(skin,vec2(fract(asin(s)/6.28318+turn),clamp(v,.001,.999))).rgb;
float slope=(radius(v+.008)-radius(v-.008))/.016*.36;vec3 n=normalize(vec3(s,-slope,sqrt(max(1.-s*s,0.))));
vec3 light=normalize(vec3(-.55,.5,.75));float d=max(dot(n,light),0.),e=pow(max(dot(reflect(-light,n),vec3(0.,0.,1.)),0.),26.);
colour*=.34+.86*d;colour+=vec3(1.,.86,.7)*e*.34;colour*=mix(.55,1.,smoothstep(0.,.34,sqrt(1.-s*s)));
gl_FragColor=vec4(colour*alpha,alpha);}`;

/** A vase that turns, with the pictures of the trip painted around it. */
export class Vase {
  private readonly skin = document.createElement('canvas');
  private readonly glass = document.createElement('canvas');
  private readonly gl: WebGLRenderingContext | null;
  private turnAt: WebGLUniformLocation | null = null;
  private turn = 0.12;
  private speed = 0.05;
  private last = 0;
  private drag: { x: number; at: number } | null = null;
  private pictures: Loaded[] = [];
  private next = 0;
  private back = 0;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.skin.width = 2048;
    this.skin.height = 1024;
    this.glass.width = canvas.width;
    this.glass.height = canvas.height;
    this.gl = this.glass.getContext('webgl', { alpha: true, premultipliedAlpha: true });
    if (this.gl) this.prepare(this.gl);
  }

  /**
   * Paints the pictures around the vase. When there are more than places, the ones that are left take
   * turns on the side that is not seen, so all of them go by while it turns.
   */
  dress(pictures: Loaded[]): void {
    const context = this.skin.getContext('2d');
    if (!context) return;
    this.pictures = pictures;
    this.next = 0;
    paint(context);
    for (let column = 0; column < AROUND; column++) this.fill(context, column);
    const { gl } = this;
    if (gl) {
      gl.activeTexture(gl.TEXTURE0);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.skin);
    }
    this.back = this.hidden();
    this.draw();
  }

  step(seconds: number): void {
    const passed = Math.min(0.05, Math.max(0, seconds - this.last));
    this.last = seconds;
    if (!this.drag) {
      this.speed += (0.05 - this.speed) * 0.02;
      this.turn += this.speed * passed;
    }
    this.draw();
  }

  grab(x: number, now: number): void {
    this.drag = { x, at: now };
    this.speed = 0;
  }

  pull(x: number, now: number): void {
    if (!this.drag) return;
    const moved = ((x - this.drag.x) / this.canvas.getBoundingClientRect().width) * 0.42;
    this.turn -= moved;
    this.speed = Math.max(
      -1.6,
      Math.min(1.6, -moved / Math.max(0.008, (now - this.drag.at) / 1000)),
    );
    this.drag = { x, at: now };
    this.draw();
  }

  release(): void {
    this.drag = null;
  }

  private prepare(gl: WebGLRenderingContext) {
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, FRAGMENT],
    ] as const) {
      const shader = gl.createShader(type);
      if (!shader) return;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const corner = gl.getAttribLocation(program, 'a');
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
    const texture = (unit: number, filter: number, wrap: number) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    };
    texture(1, gl.NEAREST, gl.CLAMP_TO_EDGE);
    const outline = new Uint8Array(1024);
    for (let i = 0; i < 256; i++) {
      const value = Math.round((Math.max(0, radiusAt(i / 255)) / 1.02) * 65535);
      outline.set([value >> 8, value & 255, 0, 255], i * 4);
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, outline);
    texture(0, gl.LINEAR, gl.REPEAT);
    gl.uniform1i(gl.getUniformLocation(program, 'skin'), 0);
    gl.uniform1i(gl.getUniformLocation(program, 'outline'), 1);
    this.turnAt = gl.getUniformLocation(program, 'turn');
  }

  /** The column that is right behind. */
  private hidden() {
    const around = this.turn + 0.5;
    return Math.floor((around - Math.floor(around)) * AROUND) % AROUND;
  }

  /** Paints the two places of a column with the pictures that come next. */
  private fill(g: CanvasRenderingContext2D, column: number) {
    const { width: W, height: H } = this.skin;
    const w = W / AROUND;
    for (const [from, to] of BANDS_AT) {
      const box = [column * w + 6.5, from * H + 6.5, w - 13, (to - from) * H - 13] as const;
      const picture = this.pictures.at(this.next % Math.max(1, this.pictures.length));
      this.next++;
      if (picture) cover(g, picture, ...box);
      else {
        g.fillStyle = CLAY;
        g.fillRect(...box);
      }
    }
  }

  private refill() {
    const column = this.hidden();
    if (column === this.back || this.pictures.length <= AROUND * BANDS_AT.length) return;
    this.back = column;
    const context = this.skin.getContext('2d', { willReadFrequently: false });
    if (!context) return;
    this.fill(context, column);
    const { gl } = this;
    if (!gl) return;
    const w = this.skin.width / AROUND;
    const piece = document.createElement('canvas');
    piece.width = w;
    piece.height = this.skin.height;
    piece.getContext('2d')?.drawImage(this.skin, -column * w, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, column * w, 0, gl.RGBA, gl.UNSIGNED_BYTE, piece);
  }

  private draw() {
    this.refill();
    const c = this.canvas.getContext('2d');
    if (!c) return;
    const { width: W, height: H } = this.canvas;
    c.clearRect(0, 0, W, H);
    const unit = W / 2.62;
    const down = (v: number) => ((v + 0.028) / 1.07) * H;

    c.save();
    c.translate(W / 2, down(0.985));
    c.scale(1, 0.1);
    const shadow = c.createRadialGradient(0, 0, 10, 0, 0, unit * 1.02);
    shadow.addColorStop(0, 'rgba(50,16,2,.6)');
    shadow.addColorStop(1, 'rgba(50,16,2,0)');
    c.fillStyle = shadow;
    c.fillRect(-W, -W, W * 2, W * 2);
    c.restore();

    const angle = -this.turn * TURN;
    for (const side of [TURN / 4, -TURN / 4]) this.handle(c, angle + side, false, unit, down);
    if (this.gl && this.turnAt) {
      const { gl } = this;
      gl.viewport(0, 0, W, H);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(this.turnAt, this.turn);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      c.drawImage(this.glass, 0, 0);
    } else {
      this.flat(c, unit);
    }
    for (const side of [TURN / 4, -TURN / 4]) this.handle(c, angle + side, true, unit, down);
  }

  /** Without a graphics card: the same vase, column by column. */
  private flat(c: CanvasRenderingContext2D, unit: number) {
    const { width: W, height: H } = this.canvas;
    for (let y = 0; y < H; y += 4) {
      const v = (y / H) * 1.07 - 0.028;
      if (v < 0 || v > 1) continue;
      const r = radiusAt(v) * unit;
      for (let x = -r; x < r; x += 7) {
        const around = Math.asin(x / r) / TURN + this.turn;
        c.drawImage(
          this.skin,
          (around - Math.floor(around)) * 2040,
          v * 1024,
          8,
          4,
          W / 2 + x,
          y,
          8,
          4.6,
        );
      }
    }
  }

  private handle(
    c: CanvasRenderingContext2D,
    angle: number,
    front: boolean,
    unit: number,
    down: (v: number) => number,
  ) {
    const [side, depth] = [Math.sin(angle), Math.cos(angle)];
    if (depth > 0 !== front) return;
    const curve = [
      [0.27, 0.07],
      [0.66, 0.02],
      [0.93, 0.15],
      [0.735, 0.335],
    ];
    const points = Array.from({ length: 19 }, (_, i) => {
      const t = i / 18;
      const weights = [(1 - t) ** 3, 3 * (1 - t) ** 2 * t, 3 * (1 - t) * t * t, t ** 3];
      const [out, height] = [0, 1].map((axis) =>
        weights.reduce((sum, w, k) => sum + w * curve[k][axis], 0),
      );
      return [this.canvas.width / 2 + out * side * unit, down(height + 0.045 * out * depth)];
    });
    const line = (width: number, colour: string, shift = 0) => {
      c.beginPath();
      points.forEach(([x, y], i) =>
        i ? c.lineTo(x - shift, y - shift) : c.moveTo(x - shift, y - shift),
      );
      c.lineWidth = width;
      c.strokeStyle = colour;
      c.lineCap = c.lineJoin = 'round';
      c.stroke();
    };
    line(27, '#0e0603');
    line(21, '#23130b');
    line(5, front ? 'rgba(255,205,160,.4)' : 'rgba(255,205,160,.14)', 5);
  }
}
