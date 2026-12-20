(() => {
  if (atelier.theme === 'silver') return;
  const cover = document.querySelector('#cover');
  const scene = document.documentElement.dataset.scene;
  const mode = scene === 'intaglio' ? 0 : 1;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const view = document.createElement('canvas');
  view.className = 'illumination';
  view.setAttribute('aria-hidden', 'true');
  const vert =
    'attribute vec2 a; varying vec2 uv; void main(){ uv=a*.5+.5; gl_Position=vec4(a,0.,1.); }';
  const frag = `
  precision highp float;
  varying vec2 uv;
  uniform vec4 pointer;
  uniform vec2 center;
  uniform float t, aspect;
  #define MODE ${mode}
  const vec3 honey=vec3(1.,.72,.38);
  const vec3 ice=vec3(.39,.69,1.);
  float power4(float v){ v*=v; return v*v; }
  float random(vec2 p){
    vec3 n=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
    n+=dot(n,n.yzx+33.33);
    return fract((n.x+n.y)*n.z);
  }
  float glimmer(vec2 p){
    vec2 grid=p*11.;
    vec2 id=floor(grid);
    float v=random(id);
    vec2 d=fract(grid)-.23-.54*vec2(random(id+8.7),v);
    float r=dot(d,d);
    float br=.5+.5*sin(v*64.+t*(.65+v));
    return step(.66,v)*(.3+.7*br)*(1.02/(1.+r*4300.)+.12/(1.+r*85.));
  }
  void main(){
    vec2 q=vec2(uv.x,1.-uv.y);
    vec2 ratio=vec2(aspect,1.);
    vec2 p=q*ratio;
    vec2 delta=(q-pointer.xy)*ratio;
    float radius=length(delta);
    float age=max(0.,t-pointer.z);
    float touch=pointer.w*(1.-smoothstep(.0,1.5,age));
    float dist=radius-.28*age;
    float ring=touch*(smoothstep(-.067,-.002,dist)-smoothstep(-.002,.009,dist));
    float border=smoothstep(.15,.48,abs(q.x-.5));
    vec3 col=vec3(0.);
    #if MODE==0
      float x=p.x+.43*q.y+.047*sin(t*.4);
      float vein=.5+.5*sin(18.*x+.83*sin(31.*x+t*.17)+.25*sin(5.*q.y+t*.36));
      float breath=.64+.22*sin(t*.45);
      vec2 uvLight=(q-vec2(.39+.35*cos(.32*t),.34+.23*sin(.56*t)))*ratio;
      float shine=breath/(1.+dot(uvLight,uvLight)*22.);
      col=vec3(1.,.79,.54)*(.12*shine+.082*power4(vein)*shine);
      vec2 dust=(p+vec2(.006*t,.019*t));
      col+=glimmer(dust)*vec3(1.,.85,.61)*(.12+.73*shine);
      col+=vec3(.72,.86,1.)*touch*.18/(1.+radius*radius*32.);
    #elif MODE==1
      float x=p.x+.48*q.y-.081*sin(.22*t);
      float stripe=power4(.5+.5*sin(19.*x+.45*sin(q.y*4.+t*.4)));
      col=vec3(.085,.061,.025)*stripe*(.6+.35*sin(8.*x+t*.32));
      col+=ice*.052*power4(.5+.5*sin(11.*x+.3*t));
    #endif
    if(MODE==0)ring*=.25;
    col+=mix(ice,honey,.54)*(.26*ring+.15*touch/(1.+radius*radius*75.));
    gl_FragColor=vec4(col,1.);
  }`;
  let gl,
    program,
    locations,
    frame = 0,
    last = 0,
    elapsed = 0,
    refreshUntil = 0;
  let visible = false,
    failed = false,
    clockPaused = true;
  const touch = [0.5, 0.5, -10, 0];
  let aspect, center;
  function fallback() {
    failed = true;
    atelier.fallbackLight?.();
    cover.classList.remove('lit');
    view.remove();
    cancelAnimationFrame(frame);
    frame = 0;
  }
  function compile(type, src) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  function init() {
    gl = view.getContext('webgl', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'low-power',
    });
    if (!gl) return fallback();
    program = gl.createProgram();
    compile(gl.VERTEX_SHADER, vert);
    compile(gl.FRAGMENT_SHADER, frag);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return fallback();
    gl.useProgram(program);
    const loc = gl.getAttribLocation(program, 'a');
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(loc);
    locations = Object.fromEntries(
      ['pointer', 'center', 'aspect', 't'].map((key) => [key, gl.getUniformLocation(program, key)]),
    );
    cover.append(view);
    cover.classList.add('lit');
    view.addEventListener('webglcontextlost', fallback, { once: true });
    const resize = new ResizeObserver(measure);
    resize.observe(cover);
    measure();
  }
  function measure() {
    if (failed) return;
    const rect = cover.getBoundingClientRect();
    const scale = Math.min(1, Math.sqrt(295000 / (rect.width * rect.height)));
    view.width = Math.round(rect.width * scale);
    view.height = Math.round(rect.height * scale);
    gl.viewport(0, 0, view.width, view.height);
    aspect = rect.width / rect.height;
    const dial = cover.querySelector('.picture')?.getBoundingClientRect() || rect;
    center = [
      (dial.left + dial.width / 2 - rect.left) / rect.width,
      (dial.top + dial.height / 2 - rect.top) / rect.height,
    ];
    wake(2);
  }
  function draw() {
    const now = performance.now();
    frame = 0;
    if (!visible || document.hidden || atelier.hold || reduced.matches || failed) {
      last = 0;
      return;
    }
    if (!gl) {
      try {
        init();
      } catch {
        fallback();
      }
      return;
    }
    if (!last || now - last >= 39) {
      elapsed += last ? Math.min(now - last, 100) * 0.001 : 0;
      last = now;
      gl.uniform1f(locations.t, elapsed);
      gl.uniform1f(locations.aspect, aspect);
      gl.uniform2fv(locations.center, center);
      gl.uniform4fv(locations.pointer, touch);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (now < refreshUntil) frame = requestAnimationFrame(draw);
    else last = 0;
  }
  function wake(seconds = 18) {
    clockPaused = !visible || document.hidden;
    cover.classList.toggle('resting', clockPaused);
    if (reduced.matches) atelier.fallbackLight?.();
    if (failed || clockPaused || atelier.hold || reduced.matches) return;
    refreshUntil = Math.max(refreshUntil, performance.now() + seconds * 1000);
    if (!frame) frame = requestAnimationFrame(draw);
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    wake();
  }).observe(cover);
  cover.addEventListener(
    'pointerdown',
    (e) => {
      if (atelier.busy || reduced.matches || failed) return;
      const box = cover.getBoundingClientRect();
      touch[0] = (e.clientX - box.left) / box.width;
      touch[1] = (e.clientY - box.top) / box.height;
      touch[2] = elapsed;
      touch[3] = 1;
      wake(4);
    },
    { passive: true },
  );
  document.addEventListener('visibilitychange', () => wake());
  document.addEventListener('unroll', () => wake());
  document.addEventListener('lamps', () => wake());
  reduced.addEventListener('change', () => wake());
})();
