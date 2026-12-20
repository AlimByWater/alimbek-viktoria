(() => {
  if (atelier.theme !== 'porcelain') return;
  const host = document.querySelector('.picture');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const view = document.createElement('canvas');
  view.className = 'pomegranate';
  view.setAttribute('aria-label', 'Гранат с вышивкой. Нажмите, чтобы вышить цветок.');
  view.setAttribute('role', 'button');
  view.tabIndex = 0;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'bloom';
  button.innerHTML =
    '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"><path d="M12 9C-1 0 1 17 9 14C0 23 19 24 14 15C24 22 26 5 15 10C21 0 7 0 12 9Z"/><circle cx="12" cy="12" r="2"/></svg><span>Вышиваем…</span>';
  // The first flower sews itself, so the button waits until it is done.
  button.setAttribute('aria-busy', 'true');
  host.replaceChildren(view, button);
  const title = button.querySelector('span');
  const status = document.createElement('span');
  status.className = 'reader';
  status.setAttribute('role', 'status');
  host.append(status);
  const pi = Math.PI,
    tau = pi * 2,
    cos = Math.cos,
    sin = Math.sin;
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
  const mix = (a, b, t) => a + (b - a) * t;
  const plus = (a, b) => a.map((v, i) => v + b[i]),
    scale = (a, k) => a.map((v) => v * k),
    minus = (a, b) => plus(a, scale(b, -1));
  const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const norm = (a) => scale(a, 1 / (Math.hypot(...a) || 1));
  const cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  let seed = 127;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const pageWidth = 3.78,
    pageHeight = 2.76;

  // Column-major 4×4 matrices, as WebGL expects them.
  function mul(a, b) {
    const o = new Float32Array(16);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        let s = 0;
        for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k];
        o[i * 4 + j] = s;
      }
    return o;
  }
  function perspective(fovy, aspect, near, far) {
    const f = 1 / Math.tan(fovy / 2),
      d = 1 / (near - far);
    return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * d, -1, 0, 0, 2 * far * near * d, 0]);
  }
  function ortho(l, r, b, t, n, f) {
    return new Float32Array([
      2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, 0, 0, -2 / (f - n), 0,
      -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1,
    ]);
  }
  function lookAt(eye, target, up) {
    const z = norm(minus(eye, target)),
      x = norm(cross(up, z)),
      y = cross(z, x);
    return new Float32Array([
      x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0,
      -dot3(x, eye), -dot3(y, eye), -dot3(z, eye), 1,
    ]);
  }
  function apply(m, p) {
    const x = p[0], y = p[1], z = p[2];
    return [
      m[0] * x + m[4] * y + m[8] * z + m[12],
      m[1] * x + m[5] * y + m[9] * z + m[13],
      m[2] * x + m[6] * y + m[10] * z + m[14],
      m[3] * x + m[7] * y + m[11] * z + m[15],
    ];
  }
  // The fruit rests slightly tilted and spins around its own axis.
  function model(angle) {
    const c = cos(angle),
      s = sin(angle),
      c1 = cos(0.07),
      s1 = sin(0.07),
      c2 = cos(-0.1),
      s2 = sin(-0.1);
    function rot(x, y, z) {
      const X = c * x + s * z,
        Z = -s * x + c * z,
        Y = y * c1 - Z * s1;
      return [X * c2 - Y * s2, X * s2 + Y * c2, y * s1 + Z * c1];
    }
    return new Float32Array([...rot(1, 0, 0), 0, ...rot(0, 1, 0), 0, ...rot(0, 0, 1), 0, 0, 0, 0, 1]);
  }
  const target = [0, 0.1, 0],
    elevation = 0.3,
    distance = 8.2;
  const eye = plus(target, [0, sin(elevation) * distance, cos(elevation) * distance]);
  // The frame keeps the fruit's height; on wider screens the camera simply sees more of the table.
  let aspect = pageWidth / pageHeight,
    viewProj;
  function camera() {
    viewProj = mul(
      perspective(2 * Math.atan(pageHeight / 2 / distance), aspect, 4, 18),
      lookAt(eye, target, [0, 1, 0]),
    );
  }
  camera();
  const keyDir = norm([-0.56, 0.74, 0.38]);
  const lightProj = mul(ortho(-4.4, 4.4, -4.4, 4.4, 1, 15), lookAt(scale(keyDir, 7), [0, -0.2, 0], [0, 1, 0]));

  const vert = `#version 300 es
    precision highp float;
    layout(location=0) in vec3 point;
    layout(location=1) in vec3 surface;
    layout(location=2) in vec3 dye;
    layout(location=3) in vec2 uv;
    layout(location=4) in vec2 data;
    uniform mat4 model, viewProj, lightProj;
    uniform float steps, shadowPass;
    out vec3 world, normal, local, color;
    out vec2 tex;
    out vec4 shadowPos;
    flat out float kind;
    void main(){
      kind=data.x;
      bool moving=kind!=3.&&kind!=4.&&kind!=6.;
      vec3 p=point;
      if(kind==5.){
        float a=clamp(steps-data.y,0.,1.);
        if(a==0.)p=vec3(0.,-40.,0.);
        else if(a<1.)p-=surface*.022*(1.-a);
      }
      vec4 w=moving?model*vec4(p,1.):vec4(p,1.);
      world=w.xyz;
      normal=moving?mat3(model)*surface:surface;
      local=point;
      color=dye;
      tex=uv;
      shadowPos=lightProj*w;
      gl_Position=shadowPass>.5?shadowPos:viewProj*w;
    }`;
  const depthFrag = `#version 300 es
    precision mediump float;
    in vec2 tex;
    flat in float kind;
    uniform sampler2D leafTex;
    out vec4 result;
    void main(){
      if(kind==6.)discard;
      if(kind==3.&&texture(leafTex,tex).a<.5)discard;
      result=vec4(1.);
    }`;
  const frag = `#version 300 es
    precision highp float;
    precision highp sampler2DShadow;
    in vec3 world,normal,local,color;
    in vec2 tex;
    in vec4 shadowPos;
    flat in float kind;
    uniform sampler2D skinTex,crownTex,leafTex,noiseTex,depthRaw;
    uniform sampler2DShadow depthCmp;
    uniform vec3 eye,keyDir;
    uniform vec2 contact;
    uniform float exposure;
    out vec4 result;
    const vec2 disk[12]=vec2[](vec2(-.326,-.406),vec2(-.840,-.074),vec2(-.696,.457),vec2(-.203,.621),vec2(.962,-.195),vec2(.473,-.480),vec2(.519,.767),vec2(.185,-.893),vec2(.507,.064),vec2(.896,.412),vec2(-.322,-.933),vec2(-.792,-.598));
    float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return texture(noiseTex,(i+f+.5)/256.).r;}
    float fbm(vec2 p){return .5*noise(p)+.25*noise(p*2.03+17.)+.15*noise(p*4.07+5.)+.1*noise(p*8.11+9.);}
    float shadow(vec3 n){
      vec3 s=shadowPos.xyz/shadowPos.w*.5+.5;
      if(any(lessThan(s.xy,vec2(0.)))||any(greaterThan(s.xy,vec2(1.))))return 1.;
      float bias=.0008+.0022*(1.-clamp(dot(n,keyDir),0.,1.));
      vec2 texel=vec2(1./2048.);float found=0.,sum=0.;
      for(int i=0;i<12;i++){
        float d=texture(depthRaw,s.xy+disk[i]*texel*16.).r;
        if(d<s.z-bias){sum+=d;found++;}
      }
      if(found==0.)return 1.;
      float spread=clamp((s.z-sum/found)*460.,1.2,14.);
      float a=hash(gl_FragCoord.xy)*6.2832;
      mat2 r=mat2(cos(a),sin(a),-sin(a),cos(a));
      float lit=0.;
      for(int i=0;i<12;i++)lit+=texture(depthCmp,vec3(s.xy+r*disk[i]*texel*spread,s.z-bias));
      return lit/12.;
    }
    // A photo studio: one large warm softbox, a cool strip light behind on the right, pale walls.
    vec3 studio(vec3 r,float rough,bool lamps){
      float spread=.035+rough*rough*1.25;
      float k=acos(clamp(dot(r,keyDir),-1.,1.));
      float box=(1.-smoothstep(.27-spread*.4,.27+spread,k))*(.78+.22*(1.-smoothstep(0.,.27,k)));
      vec3 rimDir=normalize(vec3(.86,.3,-.52));
      float h=acos(clamp(dot(normalize(r.xz+1e-4),normalize(rimDir.xz)),-1.,1.));
      float strip=(1.-smoothstep(.06-spread*.3,.06+spread,h))*smoothstep(-.35-spread,-.05,r.y)*(1.-smoothstep(.7,.92+spread,r.y));
      float card=(1.-smoothstep(.45-spread*.3,.5+spread,acos(clamp(dot(r,normalize(vec3(.75,.05,.66))),-1.,1.))));
      vec3 room=mix(vec3(.36,.31,.3),vec3(.72,.76,.82),smoothstep(-.45,.85,r.y))*.42;
      if(!lamps)return room;
      float level=1./(1.+rough*rough*7.);
      return room+(box*vec3(1.,.93,.84)*15.+strip*vec3(.84,.91,1.)*7.+card*vec3(1.,.97,.93)*.9)*level;
    }
    vec3 envBRDF(vec3 f0,float rough,float nv){
      const vec4 c0=vec4(-1.,-.0275,-.572,.022);
      const vec4 c1=vec4(1.,.0425,1.04,-.04);
      vec4 r=rough*c0+c1;
      float a=min(r.x*r.x,exp2(-9.28*nv))*r.x+r.y;
      vec2 ab=vec2(-1.04,1.04)*a+r.zw;
      return f0*ab.x+ab.y;
    }
    vec3 bump(vec3 n,float h,float amount){
      vec3 dx=dFdx(world),dy=dFdy(world);
      float hx=dFdx(h),hy=dFdy(h);
      vec3 r1=cross(dy,n),r2=cross(n,dx);
      float det=dot(dx,r1);
      vec3 g=sign(det)*(hx*r1+hy*r2);
      return normalize(abs(det)*n-g*amount);
    }
    vec3 aces(vec3 x){return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);}
    void main(){
      if(kind==6.){
        float lit=shadow(vec3(0.,1.,0.));
        vec2 d=(world.xz-contact)*vec2(1.,1.2);
        float r2=dot(d,d);
        float blob=exp(-r2*3.6)*.55+exp(-r2*22.)*.75;
        float a=clamp((1.-lit)*.4+blob*.45,0.,.86)*(1.-smoothstep(2.4,3.6,abs(world.z+.6)))*(1.-smoothstep(7.,9.,abs(world.x)));
        result=vec4(vec3(.11,.04,.05)*a,a);
        return;
      }
      vec3 n=normalize(normal);
      if(!gl_FrontFacing)n=-n;
      vec3 v=normalize(eye-world);
      vec3 albedo=color*color;
      float rough=.5,coat=0.,ao=1.,wrap=0.,sheen=0.;
      vec3 scatter=vec3(0.);
      if(kind==0.||kind==7.){
        vec2 uv=vec2(tex.x*2.,tex.y*1.08);
        vec3 a=texture(skinTex,uv).rgb;
        vec3 b=texture(skinTex,uv*vec2(.57,.61)+vec2(.31,.17)).rgb;
        float blend=fbm(vec2(tex.x*7.,tex.y*4.2));
        albedo=mix(a,b,smoothstep(.38,.62,blend))*vec3(.72,.3,.36);
        float blot=fbm(vec2(tex.x*15.,tex.y*8.)+3.);
        albedo*=mix(vec3(1.),vec3(.62,.5,.56),smoothstep(.52,.78,blot)*.85);
        float sun=smoothstep(.2,.8,fbm(vec2(tex.x*4.,tex.y*2.)+11.));
        albedo=mix(albedo,albedo*vec3(1.3,1.12,.86),sun*.5*smoothstep(.75,.1,abs(local.y-.05)));
        float russet=smoothstep(.5,.75,fbm(vec2(tex.x*5.,tex.y*3.)+29.));
        albedo=mix(albedo,albedo*vec3(.58,.42,.36),russet*.7);
        float streak=fbm(vec2(tex.x*46.,tex.y*3.)+41.);
        albedo*=.86+.28*streak;
        float top=smoothstep(.62,.93,local.y);
        albedo=mix(albedo,vec3(.16,.026,.022),top*.62);
        albedo=mix(albedo,vec3(.2,.07,.035),smoothstep(-.7,-.86,local.y)*.55);
        float h=dot(texture(skinTex,uv).rgb,vec3(.3,.59,.11));
        float speck=smoothstep(.2,.32,h-dot(albedo,vec3(.33)));
        n=bump(n,h,.0065);
        rough=.3+.12*blend+.25*speck+.2*russet+.12*(1.-streak);
        coat=.42*(1.-speck);
        wrap=1.;
        scatter=vec3(.62,.12,.1);
        ao=1.-.5*top*(1.-smoothstep(.12,.3,length(local.xz)));
      }else if(kind==1.){
        vec3 a=texture(crownTex,tex*vec2(1.,1.6)).rgb;
        albedo=a*vec3(1.08,.82,.76);
        albedo=mix(albedo,albedo*vec3(1.5,1.2,.95),smoothstep(.45,1.,tex.y)*.55);
        float h=dot(a,vec3(.3,.59,.11));
        n=bump(n,h,.0035);
        rough=.56;
        coat=.12;
        wrap=.6;
        scatter=vec3(.35,.08,.05);
        ao=.55+.45*smoothstep(0.,.45,tex.y);
      }else if(kind==2.){
        albedo*=.75+.5*noise(tex*vec2(9.,40.)+local.xz*30.);
        rough=.66;
        ao=.45+.55*tex.y;
      }else if(kind==3.){
        vec4 t=texture(leafTex,tex);
        if(t.a<.5)discard;
        albedo=t.rgb*vec3(.86,.95,.8);
        n=bump(n,dot(t.rgb,vec3(.3,.59,.11)),.0016);
        rough=.36;
        coat=.25;
        scatter=vec3(.18,.32,.05);
      }else if(kind==4.){
        albedo*=.62+.38*fbm(tex*vec2(3.,60.));
        rough=.74;
      }else if(kind==5.){
        vec3 t=normalize(dFdx(world)*dFdy(tex.y)-dFdy(world)*dFdx(tex.y)+1e-6);
        float ply=.5+.5*sin(tex.x*18.85+tex.y*44.);
        n=normalize(n+t*(ply-.5)*.55);
        albedo*=.68+.45*ply;
        rough=.52;
        wrap=.35;
        scatter=albedo*.5;
        vec3 hv=normalize(keyDir+v);
        float th=dot(t,hv);
        sheen=pow(max(0.,sqrt(1.-th*th)),48.)*.32;
        ao=.68+.32*sin(3.1416*tex.y);
      }
      float nl=dot(n,keyDir);
      float lit=shadow(normal);
      vec3 lambert=vec3(max(nl,0.));
      if(wrap>0.){
        vec3 w=scatter*.9+.0001;
        lambert=mix(lambert,max(vec3(0.),(nl+w)/(1.+w)),wrap);
      }
      vec3 key=vec3(1.,.94,.86)*3.3;
      float nv=clamp(dot(n,v),.001,1.);
      vec3 r=reflect(-v,n);
      vec3 diffuse=albedo*(key*lambert*lit+studio(n,1.,false)*.8*ao);
      float occlude=mix(.3,1.,lit)*ao;
      vec3 spec=studio(r,rough,true)*envBRDF(vec3(.04),rough,nv)*occlude;
      vec3 wax=studio(r,.13,true)*envBRDF(vec3(.04),.13,nv)*coat*occlude;
      vec3 back=kind==3.?albedo*vec3(1.1,1.4,.5)*max(0.,-nl)*lit*1.1:vec3(0.);
      vec3 col=diffuse+spec+wax+back+key*sheen*lit*albedo;
      if(kind==0.||kind==7.)col+=albedo*scatter*.18*pow(1.-nv,2.)*key*lit;
      col=aces(col*exposure);
      col=pow(col,vec3(1./2.2))+(hash(gl_FragCoord.xy+7.)-.5)/255.;
      result=vec4(col,1.);
    }`;

  const points = [],
    indices = [];
  let number = 0;
  function rgb(col) {
    return [0, 2, 4].map((i) => parseInt(col.slice(i, i + 2), 16) / 255);
  }
  function grid(n, m, kind, col, fn, when = 0, flip = false, wrapU = false) {
    const first = number,
      tint = rgb(col);
    const rows = [];
    for (let j = 0; j <= m; j++) {
      const row = [];
      for (let i = 0; i <= n; i++) row.push(fn(i / n, j / m));
      rows.push(row);
    }
    for (let j = 0; j <= m; j++)
      for (let i = 0; i <= n; i++) {
        const left = wrapU && i === 0 ? rows[j][n - 1] : rows[j][Math.max(0, i - 1)];
        const right = wrapU && i === n ? rows[j][1] : rows[j][Math.min(n, i + 1)];
        const du = minus(right, left);
        const dv = minus(rows[Math.min(m, j + 1)][i], rows[Math.max(0, j - 1)][i]);
        const normal = norm(cross(du, dv));
        points.push(...rows[j][i], ...scale(normal, flip ? -1 : 1), ...tint, i / n, j / m, kind, when);
        if (i < n && j < m) {
          const id = first + j * (n + 1) + i,
            k = id + n + 1;
          indices.push(id, id + 1, k, k, id + 1, k + 1);
        }
        number++;
      }
  }
  function tube(path, radius, kind, col, segments = 12, sides = 7, when = 0) {
    const rings = [];
    for (let j = 0; j <= segments; j++) {
      const f = j / segments,
        p = path(f),
        t = norm(minus(path(Math.min(1, f + 0.01)), path(Math.max(0, f - 0.01))));
      const base = norm(cross(t, Math.abs(t[2]) > 0.94 ? [1, 0, 0] : [0, 0, 1])),
        b = cross(t, base);
      rings.push([p, base, b, typeof radius === 'number' ? radius : radius(f)]);
    }
    grid(
      sides,
      segments,
      kind,
      col,
      (u, v) => {
        const [p, a, b, r] = rings[Math.round(v * segments)];
        const t = u * tau;
        return plus(p, plus(scale(a, cos(t) * r), scale(b, sin(t) * r)));
      },
      when,
      false,
      true,
    );
  }
  function curve(a, b, c, t) {
    return a.map((v, i) => (1 - t) ** 2 * v + 2 * t * (1 - t) * b[i] + t * t * c[i]);
  }

  // A pomegranate is not a ball: six soft faces, broad shoulders, a neck and a leathery crown.
  function skin(theta, phi) {
    const q = sin(phi),
      b = Math.max(0, cos(phi));
    const shoulder = smooth((q + 0.15) / 0.9);
    const facet =
      1 +
      (0.034 * cos(6 * theta + 0.35) + 0.009 * cos(12 * theta + 0.7)) * b ** 0.5 * (0.45 + 0.55 * shoulder);
    const wobble = 1 + 0.02 * sin(theta * 2 + 0.6) + 0.013 * cos(3 * theta - 0.2) + 0.008 * sin(theta + q * 3);
    const r = b ** 0.8 * (0.99 - 0.035 * q - 0.04 * q * q * q) * facet * wobble;
    const y = q * (0.9 - 0.075 * Math.max(0, q) ** 3 - 0.035 * Math.max(0, -q) ** 4) + 0.012 * b * sin(theta - 0.4);
    return [sin(theta) * r, y, cos(theta) * r];
  }
  let ground = -0.9;
  const contact = [0, 0];
  function settle() {
    const m = model(0);
    let low = [0, 9, 0];
    for (let i = 0; i < 72; i++)
      for (let j = 0; j < 20; j++) {
        const p = apply(m, skin((i / 72) * tau, -pi / 2 + (j / 20) * 0.9));
        if (p[1] < low[1]) low = p;
      }
    ground = low[1] - 0.002;
    contact[0] = low[0];
    contact[1] = low[2];
  }
  function fruit() {
    grid(180, 96, 0, 'b61c27', (u, v) => skin(u * tau, (v - 0.5) * pi), 0, false, true);
    // neck rising from the shoulders
    grid(
      96,
      14,
      7,
      '8d1820',
      (u, v) => {
        const a = u * tau;
        const r = (0.205 - 0.05 * sin(pi * v * 0.85) + 0.035 * v ** 4) * (1 + 0.03 * cos(6 * a + 0.35));
        return [sin(a) * r, 0.74 + 0.25 * v, cos(a) * r];
      },
      0,
      false,
      true,
    );
    grid(48, 5, 2, '3b1a10', (u, v) => [0.17 * v * sin(u * tau), 0.955 - 0.03 * (1 - v), 0.17 * v * cos(u * tau)]);
    // six thick sepals curling outward
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * tau + 0.35 + (rand() - 0.5) * 0.18;
      const radial = [sin(a), 0, cos(a)],
        side = [cos(a), 0, -sin(a)];
      const length = 0.25 + rand() * 0.06,
        width = 0.2 + rand() * 0.025,
        open = 0.12 + rand() * 0.22,
        curl = 1.25 + rand() * 0.45;
      const spine = [],
        steps = 24;
      let p = plus(scale(radial, 0.178), [0, 0.975, 0]);
      for (let j = 0; j <= steps; j++) {
        const v = j / steps,
          tilt = mix(open, curl, v ** 1.4);
        const dir = plus(scale([0, 1, 0], cos(tilt)), scale(radial, sin(tilt)));
        spine.push({ p, dir, tilt });
        p = plus(p, scale(dir, length / steps));
      }
      grid(
        28,
        steps,
        1,
        '6b2216',
        (u, v) => {
          const s = spine[Math.round(v * steps)];
          const across = norm(cross(s.dir, side));
          const f = u * tau;
          const w = width * 0.5 * (1 - v) ** 0.85 + 0.004,
            t = 0.028 * (1 - v) + 0.005;
          const cup = cos(f) ** 2 * w * 0.45;
          return plus(
            s.p,
            plus(scale(side, cos(f) * w), scale(across, sin(f) * t - cup + 0.01 * sin(v * pi))),
          );
        },
        0,
        false,
        true,
      );
    }
    for (let i = 0; i < 90; i++) {
      const a = i * 2.39996,
        k = Math.sqrt(rand()) * 0.15,
        x = k * sin(a),
        z = k * cos(a),
        h = 0.05 + rand() * 0.07,
        lean = 0.3 + rand() * 0.5;
      tube(
        (t) => [x * (1 + lean * t), 0.95 + h * t, z * (1 + lean * t)],
        (t) => 0.0045 + (t > 0.85 ? 0.004 : 0),
        2,
        rand() > 0.45 ? 'b0783e' : '5d3019',
        4,
        4,
      );
    }
  }
  // Twig and leaves lying on the table; they stay fixed while the fruit turns.
  function leaf(x, z, angle, length, lift, cup, twist) {
    const d = [cos(angle), 0, sin(angle)],
      s = [-sin(angle), 0, cos(angle)];
    const width = length * 0.375;
    grid(8, 24, 3, 'ffffff', (u, v) => {
      const q = (u - 0.5) * 2;
      const bend = lift * v * v + cup * width * q * q * sin(pi * Math.min(1, v * 1.2)) + 0.006;
      const roll = twist * v;
      const p = plus([x, ground, z], plus(scale(d, v * length), scale(s, (u - 0.5) * width * cos(roll))));
      p[1] += bend + (u - 0.5) * width * sin(roll);
      return p;
    });
    // textures run tip-first from the top of the image
    for (let k = points.length - 25 * 9 * 13; k < points.length; k += 13) points[k + 10] = 1 - points[k + 10];
  }
  function twig(a, b, c, r) {
    tube(
      (t) => curve(a, b, c, t),
      (t) => r * (1 - 0.55 * t),
      4,
      '5a3220',
      24,
      7,
    );
  }
  function branch(side) {
    const g = ground + 0.035;
    // One sprig lies diagonally behind the fruit: toward the viewer on the left, away on the right.
    const a = [side * 0.75, g + 0.02, -1.3],
      b = side < 0 ? [-2.3, g + 0.01, -0.45] : [2.6, g + 0.01, -2.2],
      e = side < 0 ? [-9.5, g, 3.2] : [9.5, g, -4.4];
    twig(a, b, e, 0.05);
    for (let t = 0.08, k = 0; t < 0.97; t += 0.075 + rand() * 0.04, k++) {
      const p = curve(a, b, e, t),
        q = curve(a, b, e, Math.min(1, t + 0.01));
      const heading = Math.atan2(q[2] - p[2], q[0] - p[0]);
      const turn = (k % 2 ? 1 : -1) * (0.55 + rand() * 0.55);
      leaf(p[0], p[2], heading + turn, 0.72 + rand() * 0.34, 0.06 + rand() * 0.14, 0.32 + rand() * 0.12, (rand() - 0.5) * 0.8);
      if (rand() < 0.35) {
        const off = heading + (k % 2 ? -1 : 1) * (0.3 + rand() * 0.4);
        leaf(p[0], p[2], off, 0.55 + rand() * 0.25, 0.04 + rand() * 0.1, 0.38, (rand() - 0.5) * 0.8);
      }
    }
  }
  function table() {
    const g = ground + 0.035;
    twig([-1.7, g, -0.75], [-1.0, g + 0.01, -1.2], [0.15, g + 0.02, -1.15], 0.042);
    twig([-1.2, g, -1.0], [-1.42, g, -1.38], [-1.62, g, -1.56], 0.022);
    leaf(-1.0, -1.1, pi + 0.75, 0.86, 0.16, 0.36, 0.3);
    leaf(-0.6, -1.15, -pi / 2 - 0.4, 0.95, 0.22, 0.3, -0.3);
    leaf(-0.95, -0.6, pi - 0.15, 0.86, 0.1, 0.4, 0.3);
    leaf(-0.7, -0.15, pi - 0.72, 0.9, 0.06, 0.42, -0.28);
    leaf(0.45, -1.05, -pi / 2 + 0.55, 0.95, 0.2, 0.32, 0.32);
    leaf(0.78, -0.55, -0.3, 0.95, 0.12, 0.38, -0.3);
    leaf(0.8, 0.15, 0.42, 0.92, 0.06, 0.42, 0.28);
    branch(-1);
    branch(1);
    grid(1, 1, 6, 'ffffff', (u, v) => [(u - 0.5) * 20, ground + 0.001, (0.5 - v) * 8 - 0.6]);
  }

  const sequence = [],
    ends = [],
    edge = [];
  // The fruit and table never change; the embroidery is sewn anew on every visit and every
  // fresh start, so no two flowers come out quite alike.
  let fixed = null;
  function keep() {
    fixed = { points: Float32Array.from(points), indices: Uint32Array.from(indices), number };
    points.length = 0;
    indices.length = 0;
  }
  function sow() {
    points.length = 0;
    indices.length = 0;
    number = fixed.number;
    sequence.length = 0;
    edge.length = 0;
    ends.length = 0;
    for (let id = 0; id < 3; id++) bloom(id);
  }
  // Moves a colour a little around the wheel and up or down in lightness.
  function shade(col, turn, light) {
    let [r, g, b] = rgb(col);
    const max = Math.max(r, g, b),
      min = Math.min(r, g, b),
      l = (max + min) / 2,
      d = max - min;
    let h = 0,
      sat = 0;
    if (d) {
      sat = d / (1 - Math.abs(2 * l - 1));
      h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    }
    h = (((h * 60 + turn) % 360) + 360) % 360;
    const L = Math.min(0.97, Math.max(0.05, l + light)),
      C = (1 - Math.abs(2 * L - 1)) * sat,
      X = C * (1 - Math.abs(((h / 60) % 2) - 1)),
      m = L - C / 2;
    [r, g, b] = h < 60 ? [C, X, 0] : h < 120 ? [X, C, 0] : h < 180 ? [0, C, X] : h < 240 ? [0, X, C] : h < 300 ? [X, 0, C] : [C, 0, X];
    return [r, g, b].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('');
  }
  function bloom(id) {
    const vary = (size) => (Math.random() - 0.5) * 2 * size;
    const nudge = () => Math.round(vary(1.2));
    const base = -id * 1.52;
    const spacing = [0.053, 0.046, 0.048][id];
    const palette = [
      '#',
      '779c50',
      'b4bb63',
      '42683c',
      '3564ae',
      '528cdd',
      '82baff',
      'a6d8ff',
      'd4eeff',
      'fbefbf',
      'f0ae3b',
      '90622e',
      'fafaff',
    ];
    if (id === 1) palette.splice(4, 5, '404693', '6371ce', '8c9ff1', 'babffb', 'f3eaff');
    if (id === 2) palette.splice(4, 5, '275b92', '307eae', '5bb9cc', '9ae4de', 'dcf8ff');
    // Each flower gets its own dye lot: the same family of blues, a shade cooler or warmer.
    const petals = vary(13),
      depth = vary(0.045),
      heart = vary(9),
      green = vary(8);
    palette.forEach((col, i) => {
      if (i === 0) return;
      if (i < 4) palette[i] = shade(col, green, vary(0.02));
      else if (i < 9 || i === 12) palette[i] = shade(col, petals + vary(3), depth + vary(0.015));
      else palette[i] = shade(col, heart, vary(0.03));
    });
    const map = new Map();
    function add(x, y, col) {
      map.set(x + ':' + y, { x, y, col });
    }
    function flower(x, y, s) {
      s.forEach((row, i) =>
        Array.from(row, (ch, j) => {
          if (ch !== '.')
            add(x + j - Math.floor(row.length / 2), y + Math.floor(s.length / 2) - i, parseInt(ch, 16));
        }),
      );
    }
    const leaves = ['.....2..', '...221..', '..2113..', '.2113...', '113.....'];
    const wave = 0.15 + vary(0.5),
      lift = 1.23 + vary(0.35);
    for (let i = 0; i < 24; i++) {
      const x = Math.round(-6 + 0.51 * i);
      const y = Math.round(-6.3 + lift * sin(i * 0.27 + wave));
      add(x, y, i % 3 === 0 ? 2 : 1);
    }
    for (let i = 0; i <= 10; i++) add(Math.round(1.4 * sin(i * 0.38)), i - 6, 1);
    for (let i = 0; i < 6; i++) add(-8 + Math.round(0.7 * i), -1 - i, 1);
    for (let i = 0; i <= 6; i++) add(8 - Math.round(i * 0.4), -1 - i, 2);
    const mirror = (shape) => shape.map((s) => s.split('').reverse().join(''));
    flower(5 + nudge(), -3, leaves);
    flower(-4 + nudge(), -2, mirror(leaves));
    flower(3 + nudge(), -9, mirror(leaves));
    flower(-7, -8 + nudge(), ['221....', '.2113..', '..133..']);
    const bud = ['..7..', '.c67.', '86557', '.453.', '..2..'];
    flower(-9, nudge(), Math.random() < 0.5 ? bud : mirror(bud));
    flower(9, 1 + nudge(), Math.random() < 0.5 ? bud : mirror(bud));
    const big = [
      '.....888.....',
      '....87678....',
      '.88.86557.88.',
      '8768465468788',
      '8655544456578',
      '.75449a94556.',
      '..645aba454..',
      '...559a955...',
      '..76544556...',
      '.87565.5767..',
      '.8765..56678.',
      '..887...878..',
    ];
    const daisy = [
      '....88.88....',
      '...876.678...',
      '...765.567...',
      '887.65456.788',
      '7655454554567',
      '.76549a94567.',
      '...44aba44...',
      '.86549a94568.',
      '8655554555568',
      '.88.65456.88.',
      '...765.567...',
      '...876.678...',
      '....88.88....',
    ];
    const star = [
      '......c......',
      '.....868.....',
      '..7.87568.7..',
      '.76566556667.',
      '..765445566..',
      '887549a945788',
      '.7545aba5457.',
      '..6559a9556..',
      '..765555567..',
      '.78665456687.',
      '....87568....',
      '.....868.....',
      '......8......',
    ];
    // The needle never quite repeats itself: a petal turned the other way, a shade lighter
    // here, a darker one there, a tip stitch left out.
    let head = [big, daisy, star][id];
    if (Math.random() < 0.5) head = mirror(head);
    head = head.map((row, i) =>
      Array.from(row, (ch) => {
        const col = parseInt(ch, 16);
        if (ch === '.' || col < 5 || col > 8) return ch;
        if (col === 8 && Math.random() < 0.1 && i !== 0) return '.';
        if (Math.random() < 0.22) return Math.min(8, Math.max(5, col + (Math.random() < 0.5 ? -1 : 1))).toString(16);
        return ch;
      }).join(''),
    );
    flower(nudge(), 5, head);
    const sorted = [...map.values()].sort((a, b) => {
      const key = ({ x, y, col }) =>
        col < 4
          ? y + x * 0.04
          : Math.abs(x) > 6
            ? 20 + y + x * 0.05
            : col > 8 && col < 12
              ? 50
              : 34 + Math.atan2(y - 5, x) + 0.04 * Math.hypot(y - 5, x);
      return key(a) - key(b);
    });
    function stitch(x, y, height) {
      const theta = base + x * spacing;
      const phi = [0.16, 0.08, 0.18][id] + y * spacing;
      const p = skin(theta, phi);
      const a = minus(skin(theta + 0.001, phi), p),
        b = minus(skin(theta, phi + 0.001), p);
      return plus(p, scale(norm(cross(a, b)), height));
    }
    sorted.forEach(({ x, y, col }) => {
      const dye = palette[col];
      for (const dir of [-1, 1]) {
        const index = sequence.length;
        const path = (t) =>
          stitch(
            x + (t - 0.5) * 0.98,
            y + (t - 0.5) * dir,
            0.003 + sin(t * pi) * (dir === -1 ? 0.008 : 0.021),
          );
        sequence.push({ path, dye });
        tube(path, (t) => 0.0115 * (0.7 + 0.3 * sin(pi * t)), 5, dye, 6, 6, index);
        edge.push(fixed.indices.length + indices.length);
      }
    });
    ends.push(sequence.length);
  }

  function load(src) {
    const image = new Image();
    image.src = src;
    return image.decode().then(() => image);
  }
  function renderer(images) {
    const gl = view.getContext('webgl2', {
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      powerPreference: 'high-performance',
    });
    if (!gl) return null;
    function program(fs) {
      const handle = gl.createProgram();
      for (const [type, source] of [
        [gl.VERTEX_SHADER, vert],
        [gl.FRAGMENT_SHADER, fs],
      ]) {
        const s = gl.createShader(type);
        gl.shaderSource(s, source);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
        gl.attachShader(handle, s);
        gl.deleteShader(s);
      }
      gl.linkProgram(handle);
      if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(handle));
      const where = (name) => gl.getUniformLocation(handle, name);
      return { handle, where };
    }
    const main = program(frag),
      depth = program(depthFrag);
    const anisotropy = gl.getExtension('EXT_texture_filter_anisotropic');
    function texture(unit, image, repeat) {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      if (anisotropy) gl.texParameterf(gl.TEXTURE_2D, anisotropy.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    }
    texture(0, images[0], true);
    texture(1, images[1], true);
    texture(2, images[2], false);
    const randomBytes = new Uint8Array(256 * 256);
    for (let i = 0; i < randomBytes.length; i++) randomBytes[i] = rand() * 256;
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, randomBytes);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const size = [2048, 2048];
    const shadowMap = gl.createTexture();
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, shadowMap);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size[0], size[1]);
    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(gl.TEXTURE_2D, shadowMap);
    const compare = gl.createSampler();
    gl.samplerParameteri(compare, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.samplerParameteri(compare, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.samplerParameteri(compare, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.samplerParameteri(compare, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    gl.samplerParameteri(compare, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.samplerParameteri(compare, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const raw = gl.createSampler();
    gl.samplerParameteri(raw, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.samplerParameteri(raw, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.samplerParameteri(raw, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.samplerParameteri(raw, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindSampler(4, compare);
    gl.bindSampler(5, raw);
    const buffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowMap, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    gl.useProgram(main.handle);
    [['skinTex', 0], ['crownTex', 1], ['leafTex', 2], ['noiseTex', 3], ['depthCmp', 4], ['depthRaw', 5]].forEach(
      ([name, unit]) => gl.uniform1i(main.where(name), unit),
    );
    gl.uniform3fv(main.where('eye'), eye);
    gl.uniform3fv(main.where('keyDir'), keyDir);
    gl.uniform2fv(main.where('contact'), contact);
    gl.uniform1f(main.where('exposure'), 0.92);
    gl.uniformMatrix4fv(main.where('viewProj'), false, viewProj);
    gl.uniformMatrix4fv(main.where('lightProj'), false, lightProj);
    gl.uniform1f(main.where('shadowPass'), 0);
    gl.useProgram(depth.handle);
    gl.uniform1i(depth.where('leafTex'), 2);
    gl.uniformMatrix4fv(depth.where('viewProj'), false, viewProj);
    gl.uniformMatrix4fv(depth.where('lightProj'), false, lightProj);
    gl.uniform1f(depth.where('shadowPass'), 1);

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const vertices = gl.createBuffer(),
      triangles = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, triangles);
    let offset = 0;
    [3, 3, 3, 2, 2].forEach((size, index) => {
      gl.enableVertexAttribArray(index);
      gl.vertexAttribPointer(index, size, gl.FLOAT, false, 52, offset * 4);
      offset += size;
    });
    let count = 0;
    restitch = () => {
      sow();
      const all = new Float32Array(fixed.points.length + points.length);
      all.set(fixed.points);
      all.set(points, fixed.points.length);
      const order = new Uint32Array(fixed.indices.length + indices.length);
      order.set(fixed.indices);
      order.set(indices, fixed.indices.length);
      gl.bufferData(gl.ARRAY_BUFFER, all, gl.STATIC_DRAW);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, order, gl.STATIC_DRAW);
      count = order.length;
      points.length = 0;
      indices.length = 0;
    };
    restitch();
    return function render(matrix, stitches) {
      const drawn = edge[Math.ceil(stitches) - 1] || count;
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
      gl.viewport(0, 0, size[0], size[1]);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(depth.handle);
      gl.uniformMatrix4fv(depth.where('model'), false, matrix);
      gl.uniform1f(depth.where('steps'), stitches);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.6, 3);
      gl.disable(gl.BLEND);
      gl.drawElements(gl.TRIANGLES, drawn, gl.UNSIGNED_INT, 0);
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.enable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, view.width, view.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(main.handle);
      gl.uniformMatrix4fv(main.where('viewProj'), false, viewProj);
      gl.uniformMatrix4fv(main.where('model'), false, matrix);
      gl.uniform1f(main.where('steps'), stitches);
      gl.drawElements(gl.TRIANGLES, drawn, gl.UNSIGNED_INT, 0);
    };
  }
  const sewing = document.createElement('canvas');
  sewing.className = 'sewing';
  sewing.setAttribute('aria-hidden', 'true');
  host.append(sewing);
  const c = sewing.getContext('2d');
  function project(p, m) {
    const w = apply(m, p),
      clip = apply(viewProj, w);
    return [clip[0] / clip[3] / 2 + 0.5, 0.5 - clip[1] / clip[3] / 2];
  }
  function needle(matrix, count, u) {
    const item = sequence[Math.floor(count)];
    if (!item || u < 0.001) return;
    const [x, y] = project(item.path(count % 1), matrix);
    const width = view.clientWidth;
    const h = view.clientHeight;
    c.save();
    c.scale(sewing.width / width, sewing.height / h);
    c.translate(x * width, y * h);
    c.globalAlpha = u;
    const phase = count / 18;
    const l = width * (0.23 + 0.045 * sin(phase * tau)) + 0.01;
    c.rotate(-0.63 + 0.23 * cos(phase * 1.95));
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo(l * 0.43, 48, l * 0.84, 24, l - 5, 0);
    c.lineWidth = 2.2;
    c.strokeStyle = '#39162566';
    c.stroke();
    c.lineWidth = 1.45;
    c.strokeStyle = '#' + item.dye;
    c.stroke();
    c.shadowColor = '#21071955';
    c.shadowBlur = 6;
    c.shadowOffsetY = 4;
    const steel = c.createLinearGradient(0, -1.7, 0, 1.7);
    ['#363645', '#ffffff', '#b0c9d5', '#625650'].forEach((v, i) => steel.addColorStop(i / 3, v));
    c.fillStyle = steel;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(l - 8, -1.35);
    c.quadraticCurveTo(l + 8, 0, l - 8, 1.35);
    c.closePath();
    c.fill();
    c.shadowColor = 'transparent';
    c.beginPath();
    c.ellipse(l - 6, 0, 2.4, 0.62, 0, 0, tau);
    c.fillStyle = '#452a20';
    c.fill();
    c.restore();
  }

  let render = null,
    restitch = null;
  let state = 0,
    angle = -0.04,
    sway = 0,
    swayFrom = 0,
    swayUntil = 0,
    count = 0,
    playback = null,
    frame = 0,
    visible = true;
  const still = document.createElement('img');
  function fallback() {
    if (view.hidden) return;
    playback = null;
    button.removeAttribute('aria-busy');
    c.clearRect(0, 0, sewing.width, sewing.height);
    still.tabIndex = 0;
    still.setAttribute('role', 'button');
    still.onkeydown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        addFlower();
      }
    };
    view.hidden = true;
    still.className = 'pomegranate';
    still.alt = 'Гранат с голубыми цветами, вышитыми крестиком';
    host.prepend(still);
    title.textContent = state === 2 ? 'Начать заново' : 'Вышить ещё цветок';
    render = () => {
      still.src = ['bloom1.webp', 'bloom2.webp', 'bloom3.webp'][state];
    };
    ends.splice(0, 3, 1, 2, 3);
    count = ends[state];
    host.classList.add('ready');
    draw();
  }
  const draw = () => render && render(model(angle + sway), count);
  function layout() {
    if (view.hidden) return draw();
    const height = Math.round((host.clientWidth * pageHeight) / pageWidth);
    const width = document.documentElement.clientWidth;
    if (!height || !width) return;
    for (const el of [view, sewing]) {
      el.style.height = height + 'px';
      el.style.width = width + 'px';
      el.style.marginInline = 'calc(50% - ' + width / 2 + 'px)';
    }
    aspect = width / height;
    camera();
    // Next to a column of text the table fades out instead of running under the names.
    for (const el of [view, sewing]) {
      el.style.height = height + 'px';
      el.style.width = width + 'px';
      el.style.marginInline = 'calc(50% - ' + width / 2 + 'px)';
    }
    const origin = view.getBoundingClientRect().left;
    const words = document.querySelector('#cover h1').getBoundingClientRect(),
      area = host.getBoundingClientRect(),
      box = { left: area.left - origin, right: area.right - origin };
    words.x0 = words.left - origin;
    words.x1 = words.right - origin;
    let mask = '';
    if (words.right < area.left + 10) {
      const from = words.x1 + 16;
      mask = 'linear-gradient(90deg, transparent ' + from + 'px, #000 ' + Math.max(from + 60, box.left + 20) + 'px)';
    } else if (words.left > area.right - 10) {
      const to = words.x0 - 16;
      mask = 'linear-gradient(90deg, #000 ' + Math.min(to - 60, box.right - 20) + 'px, transparent ' + to + 'px)';
    }
    for (const el of [view, sewing]) {
      el.style.maskImage = mask;
      el.style.webkitMaskImage = mask;
    }
    const density = Math.min(Math.max(1.5, Math.min(devicePixelRatio, 2.6)), Math.sqrt(2.4e6 / (width * height)));
    view.width = sewing.width = Math.round(width * density);
    view.height = sewing.height = Math.round(height * density);
    draw();
  }
  settle();
  if (!document.createElement('canvas').getContext('webgl2')) fallback();
  else {
    table();
    fruit();
    keep();
    count = 0;
    Promise.all(['scene/skin.webp', 'scene/crown.webp', 'scene/leaf.webp'].map(load))
      .then((images) => {
        render = renderer(images);
        if (!render) return fallback();
        layout();
        host.classList.add('ready');
        if (!document.documentElement.hasAttribute('data-sealed')) setTimeout(sewFirst, 700);
      })
      .catch((error) => {
        console.warn(error.message || error);
        fallback();
      });
  }
  new ResizeObserver(layout).observe(host);
  // The first flower starts while the curtain is still parting.
  document.addEventListener('opening', () => setTimeout(sewFirst, 500));
  document.addEventListener('opened', () => {
    layout();
    sewFirst();
  });
  let started = false;
  function sewFirst() {
    if (started || !render || view.hidden) return;
    started = true;
    state = 0;
    schedule(-0.04, ends[0], 500, 4700);
  }

  // A slow sway shows that the fruit is round, without asking for a gesture.
  function idle(delay, length) {
    if (reduced.matches || view.hidden) return;
    swayFrom = performance.now() + delay;
    swayUntil = swayFrom + length;
    if (!frame) frame = requestAnimationFrame(tick);
  }
  function settleSway() {
    angle += sway;
    sway = 0;
    swayUntil = 0;
  }
  function finish() {
    angle = playback.end;
    count = playback.count;
    c.clearRect(0, 0, sewing.width, sewing.height);
    draw();
    title.textContent = state === 2 ? 'Начать заново' : 'Вышить ещё цветок';
    status.textContent = ['На гранате один цветок', 'Вышито два цветка', 'Вышито три цветка'][state];
    const next = playback.next;
    playback = null;
    if (next) return next();
    button.removeAttribute('aria-busy');
    idle(2600, 12000);
  }
  function tick(now) {
    frame = 0;
    if (!visible || document.hidden) return;
    const task = playback;
    if (!task) {
      if (down || now > swayUntil) {
        if (sway) {
          settleSway();
          draw();
        }
        return;
      }
      if (now > swayFrom) {
        const t = (now - swayFrom) / 1000,
          span = (swayUntil - swayFrom) / 1000;
        const envelope = smooth(t / 2.5) * smooth((span - t) / 2.5);
        sway = 0.42 * sin((t * tau) / 9) * envelope;
        draw();
      }
      frame = requestAnimationFrame(tick);
      return;
    }
    if (task.last) task.elapsed += Math.min(60, now - task.last);
    task.last = now;
    const ms = task.elapsed,
      turn = task.spin,
      part = clamp((ms - turn) / task.duration);
    if (ms >= turn + task.duration || reduced.matches) {
      finish();
      return;
    }
    const f = smooth(ms / turn);
    angle = mix(task.start, task.end, f);
    count = mix(task.old, task.count, part);
    const m = model(angle);
    render(m, count);
    c.clearRect(0, 0, sewing.width, sewing.height);
    if (task.count > task.old && part > 0) {
      needle(m, count, Math.min(1, part * 15, (1 - part) * 12));
      const beat = Math.floor(part * 6);
      if (beat !== task.beat) {
        task.beat = beat;
        document.dispatchEvent(new Event('sewn'));
      }
    }
    frame = requestAnimationFrame(tick);
  }
  function schedule(end, goal, spin, duration, next) {
    settleSway();
    playback = { start: angle, end, old: count, count: goal, spin, duration, elapsed: 0, last: 0, next };
    if (reduced.matches || view.hidden) {
      finish();
      return;
    }
    if (!frame) frame = requestAnimationFrame(tick);
  }
  function addFlower() {
    if (button.hasAttribute('aria-busy') || down || !render) return;
    if (view.hidden) document.dispatchEvent(new Event('sewn'));
    settleSway();
    state = (state + 1) % 3;
    const goal = state ? state * 1.52 + 0.12 : -0.04;
    const distance = (((goal - angle) % tau) + tau) % tau;
    button.setAttribute('aria-busy', 'true');
    title.textContent = state ? 'Вышиваем…' : 'Распускаем узор…';
    const end = angle + (distance > tau - 0.45 ? distance - tau : distance),
      spin = 900 + Math.abs(distance) * 145;
    if (state) schedule(end, ends[state], spin, 4700);
    // Starting over unpicks everything, then the first flower is sewn again.
    else
      schedule(end, 0, spin, 900, () => {
        restitch();
        title.textContent = 'Вышиваем…';
        schedule(angle, ends[0], 300, 4700);
      });
  }
  button.onclick = addFlower;
  let down = null;
  host.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0 || button.hasAttribute('aria-busy') || e.target.closest('button,small'))
      return;
    host.setPointerCapture(e.pointerId);
    settleSway();
    playback = null;
    down = { x: e.clientX, y: e.clientY, a: angle, moved: false };
    host.classList.add('held');
  });
  host.addEventListener('pointermove', (e) => {
    if (!down || !host.hasPointerCapture(e.pointerId)) return;
    const dx = e.clientX - down.x;
    if (Math.abs(dx) > 6) down.moved = true;
    if (down.moved) {
      angle = down.a + (dx * 6.3) / host.clientWidth;
      if (!frame)
        frame = requestAnimationFrame(() => {
          frame = 0;
          draw();
        });
    }
  });
  function release(e) {
    if (!down) return;
    const tap = !down.moved && e.type === 'pointerup' && Math.abs(e.clientY - down.y) < 10;
    down = null;
    host.classList.remove('held');
    if (tap) addFlower();
    else {
      draw();
      idle(4000, 9000);
    }
  }
  host.addEventListener('pointerup', release);
  host.addEventListener('pointercancel', release);
  view.addEventListener('keydown', (e) => {
    if (button.hasAttribute('aria-busy')) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      schedule(angle + (e.key === 'ArrowLeft' ? -0.6 : 0.6), count, 430, 1);
    }
    if (['Enter', ' '].includes(e.key)) {
      e.preventDefault();
      addFlower();
    }
  });
  function resume() {
    if (playback) playback.last = 0;
    if ((playback || swayUntil) && !frame && visible && !document.hidden) frame = requestAnimationFrame(tick);
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    resume();
  }).observe(host);
  document.addEventListener('visibilitychange', resume);
  view.addEventListener(
    'webglcontextlost',
    () => {
      fallback();
      if (playback) finish();
      else draw();
    },
    { once: true },
  );
})();
