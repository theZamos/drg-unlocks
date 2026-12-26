// Small WebGL2 renderer that copies the game's icon studio: its cameras, its four spotlights, its plain mannequin.
(function(){
const VS=`#version 300 es
in vec3 p;in vec2 t;in vec4 c;uniform mat4 VP;uniform vec3 O;uniform float S;uniform vec2 Y;uniform vec2 PV;uniform vec4 UO;uniform vec4 CK;
out vec3 w;out vec3 lp;out vec2 T;out vec4 A;
vec3 rot(vec3 v){return vec3(Y.x*v.x-Y.y*v.y,Y.y*v.x+Y.x*v.y,v.z);}
void main(){vec3 q=p*65535.*S+O;lp=q;q.xy-=PV;w=rot(q);w.xy+=PV;T=t*65535.*UO.zw+UO.xy;A=mix(CK,c,lessThan(CK,vec4(0.)));gl_Position=VP*vec4(w,1.);}`;
// lights, tone curve and output shared by every material
const FA=`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;precision highp sampler2DShadow;
in vec3 w;in vec3 lp;in vec2 T;in vec4 A;out vec4 F;
uniform vec3 C;uniform vec3 LP[4];uniform vec3 LC[4];uniform vec3 AM;uniform float EX;uniform vec3 PO;uniform float TM;uniform vec2 RS;uniform float BI;uniform int BP;uniform vec3 CG;uniform float CS;uniform float NG;
uniform mat4 SM[2];uniform sampler2DShadow S0;uniform sampler2DShadow S1;uniform sampler2D GL;
float shade(sampler2DShadow s,mat4 m,vec3 p){vec4 q=m*vec4(p,1.);vec3 u=q.xyz/q.w*.5+.5;if(any(lessThan(u,vec3(0.)))||any(greaterThan(u,vec3(1.))))return 1.;
 float t=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)t+=texture(s,vec3(u.xy+vec2(x,y)*.0009765625,u.z-.0004));return t/9.;}
// Unreal's filmic curve with the studio camera's settings
float lg(float x){return log(x)/2.302585;}
float curve(float c){float sl=.88,toe=NG>0.?.55:.45,sh=.26,bc=0.,wc=.04,ts=1.+bc-toe,ss=1.+wc-sh;float bt=(.18+bc)/ts-1.;float tm=lg(.18)-.5*log((1.+bt)/(1.-bt))*(ts/sl);
 float st=(1.-toe)/sl-tm,sm=sh/sl-st,l=lg(max(c,1e-6)),li=sl*(l+st);float a=-bc+2.*ts/(1.+exp(-2.*sl/ts*(l-tm))),b=1.+wc-2.*ss/(1.+exp(2.*sl/ss*(l-sm)));
 a=l<tm?a:li;b=l>sm?b:li;float t=clamp((l-tm)/(sm-tm),0.,1.);t=sm<tm?1.-t:t;t=(3.-2.*t)*t*t;return max(0.,mix(a,b,t));}
const mat3 TO=mat3(.6131,.0702,.0206,.3395,.9164,.1096,.0474,.0135,.8698),FROM=mat3(1.7051,-.1302,-.0240,-.6218,1.1408,-.1290,-.0833,-.0106,1.1530);
const vec3 YY=vec3(.2722,.6741,.0537);
const mat3 A10=mat3(.6954522,.0447946,-.0055259,.1406787,.8596711,.0040252,.1638691,.0955343,1.0015007),A01=mat3(1.4514393,-.0765538,.0083161,-.2365107,1.1762297,-.0060324,-.2149286,-.0996759,.9977163),
 BC=mat3(.9404373,.0083787,.0005471,-.0183069,.8286600,-.0008834,.0778696,.1629613,1.0003362),BU=mat3(1.06318,-.0106337,-.000590887,.0233956,1.20632,.00105248,-.0865726,-.19569,.999538),
 X1=mat3(1.6410234,-.6636629,.0117219,-.3248033,1.6153316,-.0082844,-.2364247,.0167563,.9883949),WX=mat3(.5441691,.2394656,-.0023439,.2395926,.7021530,.0361834,.1666943,.0583814,1.0552183);
vec3 film(vec3 c){c=max(TO*c,0.);
 {float l=max(dot(c,YY),1e-6);vec3 h=c/l-1.;float e=(1.-exp2(-4.*dot(h,h)))*(1.-exp2(-4.*l*l));c=max(mix(c,X1*WX*FROM*c,e),0.);}
 float y=dot(c,YY);if(CS>0.){c=max(mix(vec3(y),c,1.1),0.);}if(NG<.5){c=pow(c/.18,vec3(1.02))*.18;c=mix(pow(c,vec3(1./1.2)),pow(c,vec3(1./1.1)),smoothstep(0.,.09,y));}if(CS>0.)c=pow(c,vec3(1./1.1));c*=CG;
 c=max(A10*mix(c,BC*c,.6),0.);
 {float M=max(c.r,max(c.g,c.b)),m=min(c.r,min(c.g,c.b)),s=(max(M,1e-10)-max(m,1e-10))/max(M,1e-2),yc=(c.r+c.g+c.b+1.75*sqrt(max(c.b*(c.b-c.g)+c.g*(c.g-c.r)+c.r*(c.r-c.b),0.)))/3.;
  float x=(s-.4)*5.,t=max(1.-abs(.5*x),0.),gg=.05*.5*(1.+sign(x)*(1.-t*t));c*=1.+(yc<=.16/3.?gg:yc>=.16?0.:gg*(.08/yc-.5));
  float hu=atan(1.7320508*(c.g-c.b),2.*c.r-c.g-c.b+1e-9)*57.29578,hw=smoothstep(0.,1.,1.-abs(2.*hu/135.));c.r+=hw*hw*s*(.03-c.r)*.18;}
 c=max(A01*c,0.);c=mix(vec3(dot(c,YY)),c,.96);c=vec3(curve(c.r),curve(c.g),curve(c.b));c=max(mix(vec3(dot(c,YY)),c,.93),0.);c=mix(c,BU*c,.6);return clamp(FROM*max(c,0.),0.,1.);}
vec3 show(vec3 col){col=film(col);col=mix(col*12.92,1.055*pow(col,vec3(1./2.4))-.055,step(.0031308,col));
 col=pow(col,vec3(PO.x))*PO.y;return clamp(mix(vec3(dot(col,vec3(.3,.59,.11))),col,PO.z),0.,1.);}
vec3 light(vec3 a,float met,float sp,float ro,vec3 sub,float op,vec3 n,vec3 V){float nv=clamp(abs(dot(n,V))+1e-5,0.,1.),al=max(ro*ro,.0064),al2=al*al;vec3 f0=mix(vec3(.08*sp),a,met),df=a*(1.-met),col=vec3(0.);
 float sv[4];sv[0]=shade(S0,SM[0],w+n*.25);sv[1]=1.;sv[2]=shade(S1,SM[1],w+n*.25);sv[3]=1.;
 for(int i=0;i<4;i++){vec3 L=normalize(LP[i]-w),H=normalize(L+V);float nl=clamp(dot(n,L),0.,1.),nh=clamp(dot(n,H),0.,1.),vh=clamp(dot(V,H),0.,1.);
  float d=(nh*al2-nh)*nh+1.,D=al2/(3.14159*d*d),vis=.5/(nl*(nv*(1.-al)+al)+nv*(nl*(1.-al)+al));vec3 Fr=f0+(clamp(50.*f0.g,0.,1.)-f0)*pow(1.-vh,5.);
  col+=((df/3.14159+D*vis*Fr)*nl+sub*mix(clamp(nh*op+1.-op,0.,1.)/6.28318,1.,clamp(pow(clamp(-dot(L,V),0.,1.),12.)*mix(3.,.1,op),0.,1.)))*LC[i]*sv[i];}
 return col+(df+f0*.6)*AM*mix(.75,1.15,n.z*.5+.5);}
void put(vec3 col,float al){if(BP==1){F=vec4(min(col,vec3(400.)),1.);return;}
 col=col*(1.+.602*BI)+texture(GL,gl_FragCoord.xy/RS).rgb*BI;F=vec4(show(col)*al,al);}
`;
const FM=`
void main(){vec3 V=normalize(C-w),g=normalize(cross(dFdx(w),dFdy(w)));if(dot(g,V)<0.)g=-g;const vec3 U=vec3(1.,-1.,1.);
 vec3 X0=normalize(dFdx(w)*dFdy(T.y)-dFdy(w)*dFdx(T.y)+vec3(1e-9,0.,0.));
 gbuffer((w-C)*U,g*U,X0*U,T,A,TM,lp*U);
 int sm=int(o2.w*255.+.5)&15;vec3 em=max(o0.rgb,0.);if(sm==0){put(em*EX,1.);return;}
 vec3 n=(o1.xyz*2.-1.)*U;n=dot(n,n)>.01?normalize(n):g;float nv=dot(n,V);if(nv<0.)n=normalize(n-V*nv*1.02);
 vec3 col=light(clamp(o3.rgb,0.,1.),clamp(o2.x,0.,1.),clamp(o2.y,0.,1.),clamp(o2.z,.02,1.),sm==2?o4.rgb*o4.rgb:vec3(0.),clamp(o4.a,0.,1.),n,V);
 put((col+em)*EX,1.);}`;
// see-through parts: tint, glow at the rim and the lights' reflections
const FG=`uniform vec3 ga;uniform vec3 gb;uniform vec3 gg;uniform vec4 gh;uniform vec4 gs;uniform vec2 gz;
void main(){vec3 V=normalize(C-w),n=normalize(cross(dFdx(w),dFdy(w)));if(dot(n,V)<0.)n=-n;float fr=1.-clamp(dot(n,V),0.,1.);
 float t=clamp((lp.z-gh.x)/max(gz.y-gz.x,1.)+.5-(gz.y+gz.x)*.5/max(gz.y-gz.x,1.),0.,1.);t=pow(t,max(gh.y,.05));vec3 c=mix(gb,ga,t);float al=mix(gh.w,gh.z,t);
 float r=gs.w<-8.?pow(fr,max(gs.z,.1))*.6:clamp(mix(-gs.z,1.+gs.z,fr)+gs.w,0.,1.);
 vec3 s=light(vec3(0.),0.,gs.x,gs.y,vec3(0.),1.,n,V),d=light(c,0.,0.,1.,vec3(0.),1.,n,V)*.45+c*.06;
 col0=(d*al+gg*r+s)*EX;float a=clamp(al+max(r*max(gg.r,max(gg.g,gg.b)),max(s.r,max(s.g,s.b))),0.,1.);
 if(BP==1){F=vec4(min(gg*r*EX,vec3(400.)),0.);return;}F=vec4(show(col0/max(a,.02))*a,a);}`.replace('void main(){','vec3 col0;void main(){');
const FH=`
void main(){vec3 c=texture(GL,gl_FragCoord.xy/RS).rgb*BI;c=show(c);F=vec4(c,max(c.r,max(c.g,c.b)));}`;
// blur for the glow: three widths of the game's bloom, as fractions of the picture's width
const FB=`#version 300 es
precision highp float;uniform sampler2D I;uniform vec2 D;uniform vec3 G;in vec2 q;out vec4 F;
void main(){vec3 c=vec3(0.);for(int k=0;k<3;k++){if(G[k]<0.)continue;vec3 a=vec3(0.);float W=0.,s=max(G[k],.4);for(int i=-26;i<=26;i++){float x=float(i)*max(s*3./26.,.34);float g=exp(-x*x/(2.*s*s));a+=texture(I,q+D*x).rgb*g;W+=g;}c+=a/W;}F=vec4(c,1.);}`;
const VH=`#version 300 es
out vec3 w;out vec3 lp;out vec2 T;out vec4 A;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;w=lp=vec3(0.);T=q;A=vec4(1.);gl_Position=vec4(q*2.-1.,0.,1.);}`;
const VQ=`#version 300 es
out vec2 q;void main(){q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;gl_Position=vec4(q*2.-1.,0.,1.);}`;
const DS=`#version 300 es
precision highp float;void main(){}`;
const SV=`#version 300 es
in vec3 p;uniform mat4 VP;uniform vec3 O;uniform float S;uniform vec2 Y;uniform vec2 PV;
void main(){vec3 v=p*65535.*S+O;v.xy-=PV;v=vec3(Y.x*v.x-Y.y*v.y,Y.y*v.x+Y.x*v.y,v.z);v.xy+=PV;gl_Position=VP*vec4(v,1.);}`;
const CAM={Armor:[-284.32,263.24,41.31],BeardsLarge:[-206.22,185.03,63.06],BeardsSmall:[-108.36,92.65,82.83],Eyebrows:[-114.04,107.47,89.30],FullHeadClose:[-151.98,143.96,82.72],FullHeadFar:[-198.74,188.77,77.26],HeadwearLarge:[-177.35,163.58,85.75],HeadwearSmall:[-131.77,120.55,92.46],HeadwearSmallLow:[-131.26,120.32,88.21],MoustachesLarge:[-164.83,151.57,76.15],MoustachesSmall:[-107.49,94.39,90.80],Sideburns:[-114.04,107.47,89.30]};
const ARM={LeftArm:{pos:[-83.17,211.94,114.55],rot:[-8.645,-64,-5.933],fov:10},RightArm:{pos:[-114.69,-197.17,110.98],rot:[-8.645,55.051,7.547],fov:10}};
const PICK={Blade:[-150,-10.75,26.5],Head:[-110.8,0,27.2],Shaft:[-140.9,0,17.7],Handle:[-136.7,0,.74],Pommel:[-84.2,0,-8.9],Full:[-299.4,0,9.05]};
const sc_l1=20;
const LI=[[[-39.84,-404.91,52.45],[0,.434,1],sc_l1],[[-168.86,-248.19,172.81],[1,1,1],10],[[-248.97,33.10,54.52],[1,.921,.737],5],[[260.93,-2.26,171.91],[1,.738,.451],10]];
const LP_=[[[133.38,-369.52,95.48],[0,.434,1],5],[[-215,150,165],[1,.921,.737],5],[[260.93,-2.26,171.91],[1,.738,.451],10],[[0,0,0],[0,0,0],0]];
const rad=Math.PI/180;
window.DRG3D=function(canvas,o={}){
 const gl=canvas.getContext('webgl2',{antialias:true,alpha:true,premultipliedAlpha:true,preserveDrawingBuffer:!!o.keep});if(!gl)return null;
 const sh=(t,s)=>{const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(x));return x};
 const hdr=!!gl.getExtension('EXT_color_buffer_float')||!!gl.getExtension('EXT_color_buffer_half_float');
 const link=(v,f)=>{const P=gl.createProgram();gl.attachShader(P,sh(gl.VERTEX_SHADER,v));gl.attachShader(P,sh(gl.FRAGMENT_SHADER,f));['p','t','c'].forEach((n,i)=>gl.bindAttribLocation(P,i,n));gl.linkProgram(P);if(!gl.getProgramParameter(P,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(P));
  const u={};for(let i=gl.getProgramParameter(P,gl.ACTIVE_UNIFORMS);i--;){const n=gl.getActiveUniform(P,i).name.replace('[0]','');u[n]=gl.getUniformLocation(P,n)}return{P,u}};
 const progs={},prog=k=>progs[k]??=link(k==='H'?VH:VS,FA+(k==='G'?FG:k==='H'?FH:src[k]+FM));let blurP=null,src=[],tabs=[],tx=[];
 const Q=gl.createProgram();gl.attachShader(Q,sh(gl.VERTEX_SHADER,SV));gl.attachShader(Q,sh(gl.FRAGMENT_SHADER,DS));gl.bindAttribLocation(Q,0,'p');gl.linkProgram(Q);if(!gl.getProgramParameter(Q,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(Q));
 const qu={};for(const k of['VP','O','S','Y','PV'])qu[k]=gl.getUniformLocation(Q,k);
 const SZ=1024,sm=[0,1].map(i=>{gl.activeTexture(gl.TEXTURE1+i);const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SZ,SZ);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL]])gl.texParameteri(gl.TEXTURE_2D,k,v);
  const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,t,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);return f});gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.activeTexture(gl.TEXTURE0);
 const lookM=(e,c,r)=>{const n=(v,l=Math.hypot(...v))=>v.map(x=>x/l),X=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],D=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],f=n(c.map((v,i)=>v-e[i])),s=n(X(f,[0,0,1])),u=X(s,f),d=Math.hypot(...c.map((v,i)=>v-e[i])),g=d/r,ne=d-r*1.2,fa=d+r*1.2,q=(fa+ne)/(fa-ne),qq=-2*fa*ne/(fa-ne),M=[];const a=-D(s,e),b=-D(u,e),z=-D(f,e);for(let i=0;i<3;i++)M.push(g*s[i],g*u[i],q*f[i],f[i]);M.push(g*a,g*b,q*z+qq,z);return M};
 const T0=5,white=new Uint8Array([255,255,255,255]);
 const blank=(()=>{const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+T0);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);return t})();
 const noise=(()=>{const t=gl.createTexture(),n=16,d=new Uint8Array(n*n*n*4);let r=7;for(let i=0;i<d.length;i++){r=(r*1103515245+12345)>>>0;d[i]=r>>>16&255}gl.activeTexture(gl.TEXTURE0+T0);gl.bindTexture(gl.TEXTURE_3D,t);gl.texImage3D(gl.TEXTURE_3D,0,gl.RGBA,n,n,n,0,gl.RGBA,gl.UNSIGNED_BYTE,d);for(const k of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_3D,k,gl.LINEAR);return t})();
 const mesh=new Map();let mats=[];const empty=gl.createVertexArray();
 const quad=()=>{gl.bindVertexArray(empty);gl.drawArrays(gl.TRIANGLES,0,3)};
 // small buffers for the glow
 let gb=null;const glowBuf=(W,H)=>{const k=160/Math.max(W,H),w=Math.max(8,Math.round(W*k)),h=Math.max(8,Math.round(H*k));if(gb&&gb.w===w&&gb.h===h)return gb;if(gb){gb.t.forEach(t=>gl.deleteTexture(t));gb.f.forEach(f=>gl.deleteFramebuffer(f));gl.deleteRenderbuffer(gb.d)}
  gb={w,h,t:[],f:[],d:gl.createRenderbuffer()};gl.bindRenderbuffer(gl.RENDERBUFFER,gb.d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);gl.activeTexture(gl.TEXTURE0);
  for(let i=0;i<6;i++){const t=gl.createTexture(),f=gl.createFramebuffer();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA16F,w,h);for(const q of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,q,gl.LINEAR);for(const q of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,q,gl.CLAMP_TO_EDGE);
   gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);if(!i)gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,gb.d);gb.t.push(t);gb.f.push(f)}
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)gb.bad=1;return gb};
 const api={gl,CAM,setMaterials(m,s,t){mats=m;src=s;tabs=t},tx,moves:sc=>sc.parts.some(p=>p.mt.some(i=>{const m=mats[i];return m?.length&&/\bTIME[;,)*]/.test(src[m[0]].slice(src[m[0]].indexOf('{')))})),
 texOf:sc=>{const s=new Set();for(const p of sc.parts)for(const i of p.mt){const m=mats[i];if(m?.length)m[2].forEach(t=>t>=0&&s.add(t))}return[...s]},
 setTexture(i,img,[srgb,ax,ay]){const t=gl.createTexture(),W=[gl.REPEAT,gl.CLAMP_TO_EDGE,gl.MIRRORED_REPEAT];gl.activeTexture(gl.TEXTURE0+T0);gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);gl.texImage2D(gl.TEXTURE_2D,0,srgb?gl.SRGB8_ALPHA8:gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,img);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,W[ax]);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,W[ay]);tx[i]=t},
 // a texture as the game stores it, already compressed for the graphics card, with its smaller sizes
 setBC(i,{f,mips,srgb,ax,ay}){const E=n=>gl.getExtension(n),s=E('WEBGL_compressed_texture_s3tc'),q=E('WEBGL_compressed_texture_s3tc_srgb'),R=E('EXT_texture_compression_rgtc'),B=E('EXT_texture_compression_bptc'),W=[gl.REPEAT,gl.CLAMP_TO_EDGE,gl.MIRRORED_REPEAT];
  const F={PF_DXT1:s&&q&&(srgb?q.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT:s.COMPRESSED_RGBA_S3TC_DXT1_EXT),PF_DXT3:s&&q&&(srgb?q.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT:s.COMPRESSED_RGBA_S3TC_DXT3_EXT),PF_DXT5:s&&q&&(srgb?q.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT:s.COMPRESSED_RGBA_S3TC_DXT5_EXT),PF_BC4:R&&R.COMPRESSED_RED_RGTC1_EXT,PF_BC5:R&&R.COMPRESSED_RED_GREEN_RGTC2_EXT,PF_BC7:B&&(srgb?B.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:B.COMPRESSED_RGBA_BPTC_UNORM_EXT)}[f];if(!F)throw Error('no compressed textures');
  const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+T0);gl.bindTexture(gl.TEXTURE_2D,t);mips.forEach((m,l)=>gl.compressedTexImage2D(gl.TEXTURE_2D,l,F,Math.max(1,mips[0].w>>l),Math.max(1,mips[0].h>>l),0,m.data));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAX_LEVEL,mips.length-1);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mips.length>1?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,W[ax]);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,W[ay]);tx[i]=t},
 has:k=>mesh.has(k),
 pts(k){const V=mesh.get(k).pts,o=[1e9,-1e9,1e9,-1e9,1e9,-1e9];for(let i=0;i<V.length;i+=3){o[0]=Math.min(o[0],V[i]);o[1]=Math.max(o[1],V[i]);o[2]=Math.min(o[2],V[i+1]);o[3]=Math.max(o[3],V[i+1]);o[4]=Math.min(o[4],V[i+2]);o[5]=Math.max(o[5],V[i+2])}return o},
 addMesh(k,h,z){ // z: Uint8Array of byte planes, deltas and high-water indices (see pack() in the exporter)
  const n=h.n,I=h.i;let c=0;const pl=m=>{const o=new Uint16Array(m);for(let i=0;i<m;i++)o[i]=z[c+i]|z[c+m+i]<<8;c+=2*m;return o};
  const code=pl(I),hi=h.b?z.subarray(c,c+=I):null,ix=h.b?new Uint32Array(I):new Uint16Array(I);for(let i=0,w=0;i<I;i++){const d=code[i]+(hi?hi[i]*65536:0);ix[i]=w-d;if(!d)w++}
  const V=new DataView(new ArrayBuffer(n*16));for(let q=0;q<5;q++){const d=pl(n);for(let i=0,a=0;i<n;i++){a=a+((d[i]>>>1)^-(d[i]&1))&65535;V.setUint16(i*16+q*2,a,true)}}
  for(let q=0;q<4;q++)if(h.c[q]<0){for(let i=0,a=0;i<n;i++){a=a+z[c+i]&255;V.setUint8(i*16+12+q,a)}c+=n}
  this.addRaw(k,h,V,ix)},
 // V: 16 bytes a vertex (place 3x16 bit, texture place 2x16 bit, color 4x8 bit); ix: the triangles
 addRaw(k,h,V,ix){const n=h.n;
  const v=gl.createVertexArray();gl.bindVertexArray(v);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,V.buffer,gl.STATIC_DRAW);
  [[3,gl.UNSIGNED_SHORT,0],[2,gl.UNSIGNED_SHORT,6],[4,gl.UNSIGNED_BYTE,12]].forEach(([c,t,of],l)=>{gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,c,t,true,16,of)});
  const e=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,e);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ix,gl.STATIC_DRAW);gl.bindVertexArray(null);
  const q=(i,k)=>V.getUint16(i*16+k*2,true),st=Math.max(1,n/3000|0),pts=[];const far=new Map();for(let x=-2;x<=2;x++)for(let y=-2;y<=2;y++)for(let z=-1;z<=1;z++){let b=-1e9,k=0;for(let i=0;i<n;i++){const d=q(i,0)*x+q(i,1)*y+q(i,2)*z;if(d>b){b=d;k=i}}far.set(k)}for(let i=0;i<n;i+=st)far.set(i);for(const i of far.keys())pts.push(q(i,0)*h.s+h.o[0],q(i,1)*h.s+h.o[1],q(i,2)*h.s+h.o[2]);mesh.set(k,{h,v,pts,ck:h.c.map((x,q)=>x<0?-1:x/255)})},
 // sc: {parts:[{m,mt:[ids]}],cam:'Armor'|{pos,look,fov},yaw,zoom}
 draw(sc){const W=canvas.width,H=canvas.height;gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,H);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);
  let c,p=7.1212,y=-43.8827,r=-2.5627,f=10;const cm=sc.cam;if(ARM[cm]){const q=ARM[cm];c=q.pos;[p,y,r]=q.rot;f=q.fov}else if(typeof cm==='string')c=CAM[cm];else if(cm.pos){c=cm.pos;[p,y,r]=cm.rot;f=cm.fov}else if(cm.pick){c=PICK[cm.pick];p=y=r=0}else{c=cm.pos;[p,y,r]=cm.rot||[p,y,r];f=cm.fov||10}
  p*=rad;y*=rad;r*=rad;const cp=Math.cos(p),sp=Math.sin(p),cy=Math.cos(y),sy=Math.sin(y),cr=Math.cos(r),sr=Math.sin(r);
  const X=[cp*cy,cp*sy,sp],Yv=[sr*sp*cy-cr*sy,sr*sp*sy+cr*cy,-sr*cp],Z=[-(cr*sp*cy+sr*sy),cy*sr-cr*sp*sy,cr*cp],fl=v=>[v[0],-v[1],v[2]];
  if(cm.off){c=c.map((q,i)=>q+Yv[i]*cm.off[0]+Z[i]*cm.off[1]-X[i]*(cm.off[2]||0))}
  const F=fl(X),Rt=fl(Yv),Up=fl(Z),E=fl(c),g=1/Math.tan(f*rad/2)*(sc.zoom||1),as=W/H,D=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],ne=5,fa=2000;
  const q=(fa+ne)/(fa-ne),qq=-2*fa*ne/(fa-ne),gx=as>=1?g/as:g,gy=as>=1?g:g*as,a=-D(Rt,E),b=-D(Up,E),d=-D(F,E);
  const M4=[];const mk=(k,cx,cy)=>{const X4=[...Rt,a].map((v,i)=>k*(gx*v-cx*[...F,d][i])),Y4=[...Up,b].map((v,i)=>k*(gy*v-cy*[...F,d][i]));for(let i=0;i<4;i++)M4.push(X4[i],Y4[i],i<3?q*F[i]:q*d+qq,i<3?F[i]:d)};
  let fk=1,fx=0,fy=0;if(sc.fit){fx=sc.fit[0];fy=sc.fit[1];fk=sc.fit[2]}mk(fk,fx,fy);
  if(sc.measure){const o=[9,-9,9,-9];for(const pt of sc.parts)if(pt.fit||sc.all){const h=mesh.get(pt.m);if(!h)continue;const V=h.pts,pv=sc.pivot||[0,0],turns=sc.all===2?[...Array(24).keys()].map(i=>i*15):[sc.all?.turn||0];for(const t of turns){const q=(t+(pt.yaw||0))*rad,C=Math.cos(q),N=Math.sin(q);for(let i=0;i<V.length;i+=3){const px=V[i]-pv[0],py=V[i+1]-pv[1],x=C*px-N*py+pv[0],y=N*px+C*py+pv[1],z=V[i+2];const w=F[0]*x+F[1]*y+F[2]*z+d,nx=gx*(Rt[0]*x+Rt[1]*y+Rt[2]*z+a)/w,ny=gy*(Up[0]*x+Up[1]*y+Up[2]*z+b)/w;o[0]=Math.min(o[0],nx);o[1]=Math.max(o[1],nx);o[2]=Math.min(o[2],ny);o[3]=Math.max(o[3],ny)}}}return o}
  const li0=sc.li||(cm.pick?LP_:LI),yaw0=(sc.yaw||0)*rad,pv=sc.pivot||[0,0],ctr=sc.ctr||[0,0,80],rr=sc.rad||95;const SMs=[0,2].map(i=>lookM(fl(li0[i][0]),ctr,rr));
  gl.useProgram(Q);gl.disable(gl.BLEND);gl.depthMask(true);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(2,4);SMs.forEach((M,i)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,sm[i]);gl.viewport(0,0,SZ,SZ);gl.clear(gl.DEPTH_BUFFER_BIT);gl.uniformMatrix4fv(qu.VP,false,M);gl.uniform2fv(qu.PV,pv);for(const pt of sc.parts){const H=mesh.get(pt.m);if(!H)continue;const q=yaw0+(pt.yaw||0)*rad;gl.uniform2f(qu.Y,Math.cos(q),Math.sin(q));gl.uniform3fv(qu.O,H.h.o);gl.uniform1f(qu.S,H.h.s);gl.bindVertexArray(H.v);H.h.g.forEach(([st,n],j)=>{if(!mats[pt.mt[j]]?.length)return;gl.drawElements(gl.TRIANGLES,n*3,H.h.b?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT,st*(H.h.b?4:2))})}});
  gl.disable(gl.POLYGON_OFFSET_FILL);
  const li=li0,yw=yaw0,lw=sc.lw||[1,1,.7,.8],Lp=li.flatMap(l=>fl(l[0])),Lc=li.flatMap((l,i)=>l[1].map(z=>z*l[2]*lw[i])),BI=hdr?sc.bloom??o.bloom??.675:0,EX=sc.ex||o.ex||.48,inkOf=sc.tat||[];
  const use=(k,bp,w,h,gt)=>{const{P,u}=prog(k);gl.useProgram(P);gl.uniformMatrix4fv(u.VP,false,M4);gl.uniform3fv(u.C,E);gl.uniform3fv(u.LP,Lp);gl.uniform3fv(u.LC,Lc);gl.uniform3fv(u.AM,sc.amb||o.amb||[0,0,0]);gl.uniform1f(u.EX,EX);gl.uniform3fv(u.PO,sc.po||[1.15,1.2,1.1]);gl.uniform3fv(u.CG,sc.gain||[1,1,1]);gl.uniform1f(u.CS,sc.gain?1:0);gl.uniform1f(u.NG,cm.pick&&!sc.gun?1:0);gl.uniform1f(u.TM,sc.time??o.time??0);gl.uniform2f(u.RS,w,h);gl.uniform1f(u.BI,bp?0:BI);gl.uniform1i(u.BP,bp);
   gl.uniformMatrix4fv(u.SM,false,SMs.flat());gl.uniform1i(u.S0,1);gl.uniform1i(u.S1,2);gl.uniform1i(u.GL,0);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,gt);gl.uniform2fv(u.PV,pv);return u};
  const pass=(bp,w,h,gt)=>{const seen={};for(const see of[0,1])for(const pt of sc.parts){const M=mesh.get(pt.m);if(!M)continue;gl.bindVertexArray(M.v);const q=yw+(pt.yaw||0)*rad;
   M.h.g.forEach(([st,n],i)=>{const m=mats[pt.mt[i]];if(!m||m.k==='x')return;const G=m.k==='G';if(G!==!!see||m.k==='N'&&see)return;const k=G?'G':m.length?m[0]:-1;if(k===-1)return;
    if(see){gl.enable(gl.BLEND);bp?gl.blendFunc(gl.ONE,gl.ONE):gl.blendFuncSeparate(gl.ONE,m.add?gl.ONE:gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(!!m.d)}else{gl.disable(gl.BLEND);gl.depthMask(true)}
    const u=seen[k]||(seen[k]=1,use(k,bp,w,h,gt));if(u!==progs[k].u||1){gl.useProgram(progs[k].P)}const U=progs[k].u;
    gl.uniform2f(U.Y,Math.cos(q),Math.sin(q));gl.uniform3fv(U.O,M.h.o);gl.uniform1f(U.S,M.h.s);gl.uniform4fv(U.UO,M.h.u);gl.uniform4fv(U.CK,pt.mt[i]===sc.plain?[M.ck[0],1,1,M.ck[3]]:M.ck);
    if(G){gl.uniform3fv(U.ga,m.a);gl.uniform3fv(U.gb,m.b);gl.uniform3fv(U.gg,m.g);gl.uniform4f(U.gh,m.h[0],m.h[1],m.o[0],m.o[1]);gl.uniform4f(U.gs,m.s,m.r,m.f[0],m.f[1]);gl.uniform2f(U.gz,M.h.o[2],Math.max(...M.pts.filter((_,i)=>i%3===2)))}
    else{let K=tabs[k][m[1]],tt=m[2];const ink=pt.ink===pt.mt[i]?inkOf:null;if(ink){K=K.slice();tt=tt.slice();for(const q of ink)if(q){for(const[a,b,v]of q.M)K[a*4+b]=v;for(const[a,b]of q.T)tt[a]=b}}
     gl.uniform4fv(U.M,K);tt.forEach((t,j)=>{gl.activeTexture(gl.TEXTURE0+T0+j)});let j=0;for(const nm in U)if(/^t\d+$/.test(nm)){const r=+nm.slice(1),ti=tt[r];gl.activeTexture(gl.TEXTURE0+T0+j);if(vol(k,nm)){gl.bindTexture(gl.TEXTURE_3D,noise)}else gl.bindTexture(gl.TEXTURE_2D,ti>=0&&tx[ti]||blank);gl.uniform1i(U[nm],T0+j);j++}gl.activeTexture(gl.TEXTURE0)}
    gl.drawElements(gl.TRIANGLES,n*3,M.h.b?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT,st*(M.h.b?4:2))})}gl.depthMask(true)};
  let gt=blank;
  if(BI>0){const g=glowBuf(W,H);if(!g.bad){gl.bindFramebuffer(gl.FRAMEBUFFER,g.f[0]);gl.viewport(0,0,g.w,g.h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);pass(1,g.w,g.h,blank);
    blurP??=link(VQ,FB);gl.useProgram(blurP.P);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.uniform1i(blurP.u.I,0);gl.activeTexture(gl.TEXTURE0);
    const N=Math.max(g.w,g.h),sg=[.0087,.026,.055].map(x=>x*N);sg.forEach((s,i)=>{for(const v of[0,1]){gl.bindFramebuffer(gl.FRAMEBUFFER,g.f[v?2+i:1]);gl.bindTexture(gl.TEXTURE_2D,g.t[v?1:0]);gl.uniform2f(blurP.u.D,v?0:1/g.w,v?1/g.h:0);gl.uniform3f(blurP.u.G,s,-1,-1);quad()}});
    gl.bindFramebuffer(gl.FRAMEBUFFER,g.f[5]);gl.clear(gl.COLOR_BUFFER_BIT);gl.enable(gl.BLEND);gl.blendColor(0,0,0,0);gl.uniform2f(blurP.u.D,0,0);[.066,.066,.061].forEach((t,i)=>{gl.blendColor(t,t,t,t);gl.blendFunc(gl.CONSTANT_COLOR,gl.ONE);gl.bindTexture(gl.TEXTURE_2D,g.t[2+i]);quad()});gl.disable(gl.BLEND);gt=g.t[5]}}
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,H);
  if(gt!==blank){gl.disable(gl.DEPTH_TEST);use('H',0,W,H,gt);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);quad();gl.disable(gl.BLEND)}
  gl.enable(gl.DEPTH_TEST);pass(0,W,H,gt);gl.disable(gl.BLEND)}};
 const vol=(k,nm)=>src[k].includes('sampler3D '+nm+';');
 return api}
})();
