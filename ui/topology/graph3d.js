/* Native WebGL topology: two physical platforms, box nodes and cubic 3D arcs. */
(() => {
  'use strict';
  const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),scale=(a,s)=>a.map(v=>v*s);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>scale(a,1/(Math.hypot(...a)||1));
  function multiply(a,b){const m=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)m[c*4+r]+=a[k*4+r]*b[c*4+k];return m;}
  function perspective(fov,aspect,near,far){const f=1/Math.tan(fov/2);return new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)/(near-far),-1,0,0,2*far*near/(near-far),0]);}
  function lookAt(eye,target){const z=unit(sub(eye,target)),x=unit(cross([0,1,0],z)),y=cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1]);}
  const empty=()=>({vertices:[],normals:[],colors:[]});
  function cube(target,position,size,color){
    const p=[[-.5,-.5,-.5],[.5,-.5,-.5],[.5,.5,-.5],[-.5,.5,-.5],[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]];
    const faces=[[[0,3,2,1],[0,0,-1]],[[4,5,6,7],[0,0,1]],[[0,4,7,3],[-1,0,0]],[[1,2,6,5],[1,0,0]],[[3,7,6,2],[0,1,0]],[[0,1,5,4],[0,-1,0]]];
    faces.forEach(([ids,n])=>[0,1,2,0,2,3].forEach(i=>{target.vertices.push(...p[ids[i]].map((v,k)=>v*size[k]+position[k]));target.normals.push(...n);target.colors.push(...color);}));
  }
  function line(target,a,b,color){target.vertices.push(...a,...b);target.normals.push(0,1,0,0,1,0);target.colors.push(...color,...color);}
  function frame(target,position,size,color){const points=[];for(const x of [-.5,.5])for(const y of [-.5,.5])for(const z of [-.5,.5])points.push(add(position,[x*size[0],y*size[1],z*size[2]]));for(let i=0;i<8;i++)for(let j=i+1;j<8;j++)if([0,1,2].filter(k=>points[i][k]!==points[j][k]).length===1)line(target,points[i],points[j],color);}
  // Traffic outcomes are the ONLY meaning of the three edge colors.
  const palette={normal:[.27,.64,1],processed:[1,.69,.20],blocked:[1,.31,.39]};
  const lightPalette={normal:[.20,.38,.84],processed:[.70,.37,.05],blocked:[.72,.14,.19]};
  const rgb={normal:'#49a8ff',processed:'#ffb950',blocked:'#ff5869'};
  const lightRgb={normal:'#315fd2',processed:'#a85a13',blocked:'#b42332'};
  const arcSteps = 48;
  const dotTravelDuration = 3_400;
  const trailDuration = 6_500;
  const trailFadeDuration = 1_200;
  const maxSelectedPaths = 12;

  function pointOnPath(points, position) {
    const index = Math.floor(position);
    const start = points[index];
    const fraction = position - index;
    if (!fraction) return start;
    const end = points[index + 1];
    return {
      x: start.x + (end.x - start.x) * fraction,
      y: start.y + (end.y - start.y) * fraction,
      visible: start.visible && end.visible,
    };
  }

  class Topology3D {
    constructor({canvas,labels,access,tooltip,data,onSelect}){
      Object.assign(this,{canvas,labels,access,tooltip,data,onSelect});
      this.gl=canvas.getContext('webgl',{alpha:true,antialias:true,preserveDrawingBuffer:true});if(!this.gl)throw new Error('3D 화면을 표시하려면 WebGL을 사용할 수 있는 브라우저가 필요합니다.');
      this.ctx=labels.getContext('2d');this.nodes=data.nodes;this.edges=[];this.selection=null;this.related=new Set();this.relatedEdges=new Set();this.theme=document.documentElement.dataset.theme==='dark'?'dark':'light';this.camera={yaw:0,pitch:.98,zoom:1,pan:[0,0,0]};this.fitTarget=[0,0,0];this.fitDistance=2000;this.autoFit=true;this.frame=0;
      this.trails = [];
      this.pathCache = new Map();
      this.trafficMotion = new window.KisewayTrafficMotion.TrafficMotion();
      this.visiblePaths = [];
      this.selectedPaths = [];
      this.motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
      this.motionPreference.addEventListener('change', () => { if (this.motionPreference.matches) this.clearTraffic(); });
      const gl=this.gl;
      const vs='attribute vec3 a_position;attribute vec3 a_normal;attribute vec4 a_color;uniform mat4 u_matrix;uniform vec3 u_offset;uniform vec3 u_size;varying vec3 v_normal;varying vec4 v_color;void main(){v_normal=a_normal;v_color=a_color;gl_Position=u_matrix*vec4(a_position*u_size+u_offset,1.0);}';
      const fs='precision mediump float;varying vec3 v_normal;varying vec4 v_color;uniform float u_unlit;void main(){vec3 n=normalize(v_normal);float diffuse=max(dot(n,normalize(vec3(-.42,1.0,.55))),0.0);float top=pow(max(n.y,0.0),3.0);float light=.45+.43*diffuse+.12*top;gl_FragColor=vec4(v_color.rgb*mix(light,1.0,u_unlit),v_color.a);}';
      const shader=(kind,source)=>{const s=gl.createShader(kind);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s;};
      const v=shader(gl.VERTEX_SHADER,vs),f=shader(gl.FRAGMENT_SHADER,fs);this.program=gl.createProgram();gl.attachShader(this.program,v);gl.attachShader(this.program,f);gl.linkProgram(this.program);if(!gl.getProgramParameter(this.program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(this.program));gl.deleteShader(v);gl.deleteShader(f);gl.useProgram(this.program);
      this.loc={position:gl.getAttribLocation(this.program,'a_position'),normal:gl.getAttribLocation(this.program,'a_normal'),color:gl.getAttribLocation(this.program,'a_color')};for(const name of ['matrix','offset','size','unlit'])this.loc[name]=gl.getUniformLocation(this.program,'u_'+name);
      gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
      this.buildPlatform(data);
      this.buildNodeAccess(data);
      canvas.dataset.renderer='webgl';canvas.dataset.plateCount=String(data.plates.length);
      this.resize=new ResizeObserver(()=>{if(this.autoFit)this.fitToView();else this.invalidate();});this.resize.observe(canvas);
      canvas.addEventListener('contextmenu',event=>event.preventDefault());
      canvas.addEventListener('pointerdown', event => {
        canvas.focus({ preventScroll: true });
        const bounds = canvas.getBoundingClientRect();
        const hit = this.pick(event.clientX - bounds.left, event.clientY - bounds.top);
        this.drag = { x: event.clientX, y: event.clientY, sx: event.clientX, sy: event.clientY, moved: false, pan: event.button === 2 || event.shiftKey, hit };
        canvas.setPointerCapture(event.pointerId);
        tooltip.hidden = true;
      });
      canvas.addEventListener('pointermove',event=>{
        if(this.drag){const d=this.drag,dx=event.clientX-d.x,dy=event.clientY-d.y;d.moved ||= Math.hypot(event.clientX-d.sx,event.clientY-d.sy)>4;if(d.moved){this.autoFit=false;if(d.pan){const amount=this.distance/this.height*.65;this.camera.pan=add(this.camera.pan,add(scale([Math.cos(this.camera.yaw),0,-Math.sin(this.camera.yaw)],-dx*amount),scale([-Math.sin(this.camera.yaw)*Math.sin(this.camera.pitch),Math.cos(this.camera.pitch),-Math.cos(this.camera.yaw)*Math.sin(this.camera.pitch)],dy*amount)));}else{this.camera.yaw-=dx*.005;this.camera.pitch=Math.max(.12,Math.min(1.45,this.camera.pitch+dy*.005));}canvas.classList.add('dragging');this.invalidate();}d.x=event.clientX;d.y=event.clientY;return;}
        const rect=canvas.getBoundingClientRect(),hit=this.pick(event.clientX-rect.left,event.clientY-rect.top);this.hover=hit;canvas.style.cursor=hit?'pointer':'grab';tooltip.hidden=!hit;if(hit){const n=this.data.nodeById.get(hit.id);tooltip.textContent=hit.type==='node'?(n.kind==='key'?n.name:n.kind==='route'?n.path:hit.id)+' · '+(n.outcome?'처리 결과':this.data.kindNames[n.kind]):this.edgeLabel(this.edges.find(e=>e.id===hit.id));tooltip.style.left=Math.max(8,Math.min(event.clientX-rect.left+14,this.width-240))+'px';tooltip.style.top=Math.max(8,event.clientY-rect.top-35)+'px';}this.invalidate();
      });
      canvas.addEventListener('pointerup', () => {
        if (this.drag && !this.drag.moved && this.drag.hit) this.onSelect(this.drag.hit.type, this.drag.hit.id);
        this.drag = null;
        canvas.classList.remove('dragging');
      });
      for(const name of ['pointercancel','lostpointercapture'])canvas.addEventListener(name,()=>{this.drag=null;canvas.classList.remove('dragging');});
      canvas.addEventListener('pointerleave',()=>{tooltip.hidden=true;this.hover=null;this.invalidate();});
      canvas.addEventListener('wheel',event=>{event.preventDefault();this.zoom(Math.exp(-event.deltaY*.001));},{passive:false});
      canvas.addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-','0'].includes(event.key))return;event.preventDefault();if(event.key==='0'){this.reset();return;}this.autoFit=false;if(event.key==='ArrowLeft')this.camera.yaw-=.12;if(event.key==='ArrowRight')this.camera.yaw+=.12;if(event.key==='ArrowUp')this.camera.pitch=Math.min(1.45,this.camera.pitch+.1);if(event.key==='ArrowDown')this.camera.pitch=Math.max(.12,this.camera.pitch-.1);if(event.key==='+'||event.key==='=')this.zoom(1.15);if(event.key==='-')this.zoom(1/1.15);this.invalidate();});
      canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();this.clearTraffic();document.querySelector('#graph-error').hidden=false;});
    }
    buildPlatform(data){
      const platformKey=JSON.stringify([this.theme,data.plates,data.groups,data.tiles]);
      if(this.platformKey===platformKey)return;
      this.platformKey=platformKey;
      for(const key of ['ground','ambientGrid','surfaceGrid','borders','rails'])this.dispose(this[key]);
      const gl=this.gl,ground=empty(),borders=empty(),rails=empty(),surfaceGrid=empty(),ambientGrid=empty();
      const light=this.theme==='light';
      const upper=p=>p.position[1]+p.size[1]/2;
      const topOutline=(p,c)=>{const [x,,z]=p.position,[w,,d]=p.size,h=upper(p)+.45;const a=[x-w/2,h,z-d/2],b=[x+w/2,h,z-d/2],c1=[x+w/2,h,z+d/2],d1=[x-w/2,h,z+d/2];line(borders,a,b,c);line(borders,b,c1,c);line(borders,c1,d1,c);line(borders,d1,a,c);};
      const ledRail=(p,c)=>{const [x,,z]=p.position,[w,,d]=p.size,h=upper(p)+1.8;cube(rails,[x,h,z-d/2],[w,2.4,2.6],c);cube(rails,[x,h,z+d/2],[w,2.4,2.6],c);cube(rails,[x-w/2,h,z],[2.6,2.4,d],c);cube(rails,[x+w/2,h,z],[2.6,2.4,d],c);};
      data.plates.forEach(p=>{const isClient=p.id==='clients';cube(ground,p.position,p.size,light?(isClient?[.85,.90,.99,1]:[.84,.95,.96,1]):(isClient?[.052,.088,.139,1]:[.049,.105,.142,1]));frame(borders,p.position,p.size,light?[.40,.52,.72,.38]:[.15,.30,.40,.44]);topOutline(p,light?(isClient?[.27,.42,.78,.72]:[.10,.53,.58,.72]):(isClient?[.19,.51,.82,.68]:[.11,.60,.69,.70]));ledRail(p,light?(isClient?[.35,.48,.82,.44]:[.21,.64,.65,.44]):(isClient?[.10,.44,.79,.62]:[.07,.51,.59,.64]));const h=upper(p)+.65;for(let x=p.position[0]-p.size[0]/2+48;x<p.position[0]+p.size[0]/2;x+=64)line(surfaceGrid,[x,h,p.position[2]-p.size[2]/2+12],[x,h,p.position[2]+p.size[2]/2-12],light?[.31,.43,.65,.19]:[.24,.50,.69,.13]);for(let z=p.position[2]-p.size[2]/2+44;z<p.position[2]+p.size[2]/2;z+=64)line(surfaceGrid,[p.position[0]-p.size[0]/2+12,h,z],[p.position[0]+p.size[0]/2-12,h,z],light?[.31,.43,.65,.19]:[.24,.50,.69,.13]);});
      const groupTint=light?{users:[.78,.86,.96,1],keys:[.87,.82,.97,1],routes:[.77,.92,.90,1],gateway:[.72,.87,.93,1]}:{users:[.094,.154,.218,1],keys:[.111,.119,.225,1],routes:[.070,.165,.179,1],gateway:[.085,.192,.211,1]},groupLine=light?{users:[.29,.45,.72,.43],keys:[.48,.36,.75,.55],routes:[.12,.54,.51,.53],gateway:[.12,.49,.69,.61]}:{users:[.28,.49,.69,.35],keys:[.44,.38,.80,.60],routes:[.15,.72,.67,.54],gateway:[.17,.71,.81,.70]};
      data.groups.forEach(p=>{cube(ground,p.position,p.size,groupTint[p.id]);topOutline(p,groupLine[p.id]);if(p.id!=='gateway')ledRail(p,groupLine[p.id].map((v,i)=>i===3?.20:v));});
      data.tiles.forEach(p=>{cube(ground,p.position,p.size,light?[.75,.83,.95,1]:[.090,.160,.237,1]);topOutline(p,light?[.34,.49,.72,.28]:[.19,.37,.51,.20]);});
      const depth=Math.max(1080,...data.plates.map(p=>p.size[2]));
      for(let x=-1350;x<=1350;x+=110)line(ambientGrid,[x,-63,-depth/2],[x,-63,depth/2],light?[.32,.44,.62,.12]:[.12,.32,.47,.10]);
      for(let z=-depth/2;z<=depth/2;z+=110)line(ambientGrid,[-1350,-63,z],[1350,-63,z],light?[.32,.44,.62,.12]:[.12,.32,.47,.10]);
      this.ground=this.mesh(ground);this.ambientGrid=this.mesh(ambientGrid,gl.LINES);this.surfaceGrid=this.mesh(surfaceGrid,gl.LINES);this.borders=this.mesh(borders,gl.LINES);this.rails=this.mesh(rails);
    }
    buildNodeAccess(data){
      this.nodeAccess=new Map();const fragment=document.createDocumentFragment();
      const denseRequests=this.nodes.filter(n=>n.kind==='request').length>100;
      this.nodes.forEach(n=>{if(denseRequests&&n.kind==='request')return;const button=document.createElement('button');button.type='button';button.className='graph-access';button.dataset.node=n.id;button.dataset.kind=n.kind;button.dataset.parent=n.parent;button.textContent=n.outcome?n.name+' · 처리 결과 상세':(n.kind==='key'?n.name:n.kind==='route'?n.id+' · '+n.path:this.displayId(n))+' · '+data.kindNames[n.kind]+' 상세';button.setAttribute('aria-label',button.textContent);this.nodeAccess.set(n.id,button);fragment.append(button);});
      this.access.querySelectorAll('[data-node]').forEach(button=>button.remove());this.access.append(fragment);
    }
    displayId(node){return node?.kind==='client'?node.clientIdentity||node.id:node?.kind==='request'?node.requestId+' (client_id 미기록)':node?.id||'';}
    setData(data){this.canvas.dataset.plateCount=String(data.plates.length);this.data=data;this.nodes=data.nodes;this.buildPlatform(data);this.buildNodeAccess(data);this.hover=null;this.tooltip.hidden=true;}
    setTheme(theme){
      const next=theme==='dark'?'dark':'light';if(this.theme===next)return;
      this.theme=next;this.buildPlatform(this.data);
      this.update({edges:this.edges,selection:this.selection,related:this.related,relatedEdges:this.relatedEdges});
    }
    mesh(source,mode=this.gl.TRIANGLES){const gl=this.gl,buffers=[gl.createBuffer(),gl.createBuffer(),gl.createBuffer()];[source.vertices,source.normals,source.colors].forEach((array,i)=>{gl.bindBuffer(gl.ARRAY_BUFFER,buffers[i]);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(array),gl.STATIC_DRAW);});return{buffers,count:source.vertices.length/3,mode};}
    dispose(mesh){if(mesh)mesh.buffers.forEach(b=>this.gl.deleteBuffer(b));}
    draw(mesh,offset=[0,0,0],size=[1,1,1],unlit=0){if(!mesh)return;const gl=this.gl;[this.loc.position,this.loc.normal,this.loc.color].forEach((location,i)=>{gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffers[i]);gl.enableVertexAttribArray(location);gl.vertexAttribPointer(location,i===2?4:3,gl.FLOAT,false,0,0);});gl.uniform3fv(this.loc.offset,offset);gl.uniform3fv(this.loc.size,size);gl.uniform1f(this.loc.unlit,unlit);gl.drawArrays(mesh.mode,0,mesh.count);}
    edgeLabel(edge){const target=this.data.nodeById.get(edge.to),source=this.data.nodeById.get(edge.from);return (source.kind==='gateway'?source.name:this.displayId(source))+' ↔ '+(target.kind==='key'||target.kind==='gateway'?target.name:target.path)+' · '+this.data.statusNames[edge.kind];}
    update({edges,selection,related,relatedEdges}){
      this.selection=selection;this.related=related||new Set();this.relatedEdges=relatedEdges||new Set();
      const light=this.theme==='light',trafficPalette=light?lightPalette:palette;
      for(const key of ['nodeMesh','nodeBaseMesh','nodeCapMesh','focusMesh'])this.dispose(this[key]);
      const edgeMap=new Map();
      edges.filter(e=>!selection||this.relatedEdges.has(e.id)).forEach(e=>{
        const previous=edgeMap.get(e.from);
        if(!previous||this.data.priority[e.kind]>this.data.priority[previous.kind])edgeMap.set(e.from,e);
      });
      const vertices=empty(),bases=empty(),caps=empty(),focus=empty();
      this.nodes.forEach(n=>{
        const relevant=!selection||this.related.has(n.id),selected=selection?.type==='node'&&selection.id===n.id;
        let color=(light?{gateway:[.10,.48,.65],user:[.36,.48,.68],client:[.19,.40,.78],request:[.30,.47,.69],key:[.48,.33,.79],route:[.08,.50,.49]}:{gateway:[.19,.81,.88],user:[.48,.62,.72],client:[.25,.53,.85],request:[.45,.73,.88],key:[.58,.45,.96],route:[.13,.73,.70]})[n.kind];
        if(n.tint)color=n.tint;
        if(['client','request'].includes(n.kind)&&edgeMap.has(n.id))color=trafficPalette[edgeMap.get(n.id).kind];
        if(selected)color=light?[.15,.34,.77]:[.78,.96,1];
        if(!relevant)color=color.map(v=>light?v*.37+.46:v*.29);
        const [x,y,z]=n.position,[w,h,d]=n.size;
        const isUser=n.kind==='user';
        // A base, colored core and luminous cap make dense nodes readable without moving them.
        cube(bases,[x,y-h/2+1.3,z],[w*(isUser?1.45:1.67),3.2,d*(isUser?1.45:1.67)],light?[.55,.68,.84,relevant?.94:.43]:[.16,.31,.43,relevant?.94:.43]);
        cube(vertices,n.position,n.size,[...color,1]);
        cube(caps,[x,y+h/2+1.15,z],[w*(isUser?1.24:1.25),2.6,d*(isUser?1.24:1.25)],[...color,selected?1:relevant?.96:.33]);
        if(n.kind==='gateway'){
          cube(caps,[x,y+h/2+6,z],[w*.57,4,d*.57],light?[.29,.62,.78,relevant?.96:.35]:[.33,.95,1,relevant?.96:.35]);
        }
        if(selected){
          frame(focus,n.position,n.size.map(v=>v+11),light?[.22,.42,.85,1]:[.61,.93,1,1]);
          frame(focus,[x,y-h/2+1,z],[w*2.35,2,d*2.35],light?[.25,.48,.91,.88]:[.38,.88,1,.88]);
        }
      });
      this.nodeBaseMesh=this.mesh(bases);
      this.nodeMesh=this.mesh(vertices);
      this.nodeCapMesh=this.mesh(caps);
      this.focusMesh=this.mesh(focus,this.gl.LINES);
      this.edges=edges.map(edge=>{
        const relevant = !selection || this.relatedEdges.has(edge.id);
        const rendered = { ...edge, projected: null, relevant, highlighted: !!selection && relevant };
        Object.defineProperty(rendered, 'points', { get: () => this.pointsFor(rendered) });
        return rendered;
      });
      this.edgesById = new Map(this.edges.map(edge => [edge.id, edge]));
      this.selectedPaths = this.edges.filter(edge => edge.highlighted).slice(0, maxSelectedPaths);
      this.viewKey = null;
      this.access.querySelectorAll('[data-edge]').forEach(el=>el.remove());
      const fragment=document.createDocumentFragment(),denseRequests=this.edges.filter(edge=>this.data.nodeById.get(edge.from)?.kind==='request').length>100;
      let accessCount=0;
      this.edges.forEach(edge=>{edge.access=null;if(accessCount>=200||denseRequests&&this.data.nodeById.get(edge.from)?.kind==='request')return;accessCount++;const b=document.createElement('button');b.type='button';b.className='graph-access';b.dataset.edge=edge.id;b.dataset.from=edge.from;b.dataset.to=edge.to;b.dataset.status=edge.kind;b.dataset.highlighted=String(edge.highlighted);b.textContent=this.edgeLabel(edge)+' · '+edge.requests.length+'건';fragment.append(b);edge.access=b;});this.access.append(fragment);this.canvas.dataset.edgeCount=this.edges.length;this.invalidate();
    }
    curveFor(edge) {
      const source=this.data.nodeById.get(edge.from),target=this.data.nodeById.get(edge.to);
      const a=add(source.position,[0,source.size[1]/2,0]),b=add(target.position,[0,target.size[1]/2,0]);
      const seed=[...edge.id].reduce((hash,c)=>(hash*31+c.charCodeAt(0))>>>0,0);
      const height=145+Math.abs(a[0]-b[0])*.09+Math.abs(a[2]-b[2])*.08+(seed%9)*10+(target.kind==='route'?25:0);
      const result=this.data.nodeById.get(edge.resultTo),end=result?add(result.position,[0,result.size[1]/2,0]):null;
      return { a,b,p1:add(a,[0,height,0]),p2:add(b,[-48,height*.91,0]),end,firstSteps:end?36:arcSteps };
    }
    curvePoint(curve, step) {
      let {a,b,p1,p2,end,firstSteps}=curve;
      let t=step/firstSteps;
      if(step>firstSteps){t=(step-firstSteps)/(arcSteps-firstSteps);a=b;b=end;const gap=(b[0]-a[0])*.4;p1=add(a,[gap,75,0]);p2=add(b,[-gap,75,0]);}
      const s=1-t;
      return add(add(scale(a,s*s*s),scale(p1,3*s*s*t)),add(scale(p2,3*s*t*t),scale(b,t*t*t)));
    }
    pointsFor(edge) {
      const curve=this.curveFor(edge),key=JSON.stringify(curve),cached=this.pathCache.get(edge.id);
      if(cached?.key===key){this.pathCache.delete(edge.id);this.pathCache.set(edge.id,cached);return cached.points;}
      const points=Array.from({length:arcSteps+1},(_,step)=>this.curvePoint(curve,step));
      this.pathCache.delete(edge.id);this.pathCache.set(edge.id,{key,points});
      while(this.pathCache.size>96)this.pathCache.delete(this.pathCache.keys().next().value);
      return points;
    }
    project(point){const p=[...point,1],clip=[0,0,0,0],m=this.matrix;for(let r=0;r<4;r++)for(let c=0;c<4;c++)clip[r]+=m[c*4+r]*p[c];return{x:(clip[0]/clip[3]+1)*this.width/2,y:(1-clip[1]/clip[3])*this.height/2,z:clip[2]/clip[3],w:clip[3],visible:clip[3]>0&&Math.abs(clip[0]/clip[3])<1.06&&Math.abs(clip[1]/clip[3])<1.06};}
    showTraffic(edgeIds) {
      if (this.motionPreference.matches || !edgeIds.length) return;
      const now = performance.now();
      this.trafficMotion.enqueue([...new Set(edgeIds)].filter(id => this.edgesById.has(id)).map(id => { const edge=this.edgesById.get(id); return { id, lane: JSON.stringify([edge.from,edge.to,edge.resultTo]) }; }), now);
      this.trails = this.trafficMotion.tick(now);
      this.invalidate();
    }
    clearTraffic() {
      this.trafficMotion.clear();
      this.trails = [];
      this.invalidate();
    }
    paintPath(edge, from, to, color, opacity, width) {
      if (to <= from) return;
      const points = edge.projected ??= edge.points.map(point => this.project(point));
      const ctx = this.ctx;
      ctx.beginPath();
      let previous = pointOnPath(points, from);
      ctx.moveTo(previous.x, previous.y);
      for (let next = Math.floor(from) + 1; next <= Math.ceil(to); next++) {
        const point = pointOnPath(points, Math.min(next, to));
        if (previous.visible && point.visible) ctx.lineTo(point.x, point.y);
        else ctx.moveTo(point.x, point.y);
        previous = point;
      }
      ctx.strokeStyle = color;
      ctx.globalAlpha = opacity;
      ctx.lineWidth = width;
      ctx.stroke();
    }
    drawTraffic(now) {
      const ctx = this.ctx;
      const colors = this.theme === 'light' ? lightRgb : rgb;
      this.visiblePaths = [];
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.setLineDash([14, 10]);
      ctx.lineDashOffset = this.motionPreference.matches ? 0 : -now * .018;
      for (const edge of this.selectedPaths) {
        const hovered = this.hover?.type === 'edge' && this.hover.id === edge.id;
        this.paintPath(edge, 0, arcSteps, colors[edge.kind], hovered ? .75 : .4, hovered ? 1.5 : 1);
        this.visiblePaths.push({ edge, from: 0, to: arcSteps });
      }
      this.trails = this.trafficMotion.tick(now);
      for (const { id, start } of this.trails) {
        if (now <= start) continue;
        const edge = this.edgesById.get(id);
        if (!edge?.relevant) continue;
        const elapsed = now - start;
        const fade = Math.min(1, elapsed / 180, (trailDuration - elapsed) / trailFadeDuration);
        const color = colors[edge.kind];
        const selectedPath = this.selectedPaths.includes(edge);
        // A quiet dashed route and one luminous marker keep each request distinct.
        if (!selectedPath) this.paintPath(edge, 0, arcSteps, color, .35 * fade, 1);
        const progress = elapsed / dotTravelDuration;
        if (progress >= 0 && progress <= 1) {
          const position = progress * progress * (3 - 2 * progress) * arcSteps;
          const point = pointOnPath(edge.projected, position);
          if (point.visible) {
            const before = pointOnPath(edge.projected, Math.max(0, position - .25));
            const after = pointOnPath(edge.projected, Math.min(arcSteps, position + .25));
            const angle = Math.atan2(after.y - before.y, after.x - before.x);
            const halo = ctx.createRadialGradient(point.x, point.y, 0, point.x, point.y, 10);
            halo.addColorStop(0, color + 'b8');
            halo.addColorStop(.25, color + '65');
            halo.addColorStop(.6, color + '18');
            halo.addColorStop(1, color + '00');
            ctx.globalAlpha = Math.min(1, progress * 16, (1 - progress) * 16) * fade;
            ctx.fillStyle = halo;
            ctx.beginPath();
            ctx.arc(point.x, point.y, 10, 0, Math.PI * 2);
            ctx.fill();
            const core = ctx.createRadialGradient(point.x - .6, point.y - .6, 0, point.x, point.y, 3.3);
            core.addColorStop(0, '#ffffff');
            core.addColorStop(.4, '#eaf6ff');
            core.addColorStop(1, color);
            ctx.fillStyle = core;
            ctx.beginPath();
            ctx.ellipse(point.x, point.y, 3.3, 1.9, angle, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        if (!selectedPath) this.visiblePaths.push({ edge, from: 0, to: arcSteps });
      }
      ctx.restore();
      if (this.hover?.type === 'edge' && !this.visiblePaths.some(({ edge }) => edge.id === this.hover.id)) {
        this.hover = null;
        this.tooltip.hidden = true;
        this.canvas.style.cursor = 'grab';
      }
    }
    render(now){
      this.frame=0;const rect=this.canvas.getBoundingClientRect();if(!rect.width||!rect.height)return;this.width=rect.width;this.height=rect.height;
      const dpr=Math.min(devicePixelRatio||1,2),w=Math.round(rect.width*dpr),h=Math.round(rect.height*dpr);for(const canvas of [this.canvas,this.labels])if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
      const gl=this.gl,ctx=this.ctx;gl.viewport(0,0,w,h);ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,this.width,this.height);
      this.distance=this.fitDistance/this.camera.zoom;
      const {yaw,pitch,pan}=this.camera,target=add(this.fitTarget,pan),eye=add(target,scale([Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)],this.distance));
      const viewKey = [this.width, this.height, yaw, pitch, ...target, this.distance].join('|');
      if (this.viewKey !== viewKey) {
        this.viewKey = viewKey;
        this.matrix = multiply(perspective(.73, this.width / this.height, 5, Math.max(12000, this.distance * 4)), lookAt(eye, target));
        for (const edge of this.edges) {
          edge.projected = null;
          if (!edge.access) continue;
          const midpoint = this.project(this.curvePoint(this.curveFor(edge), Math.floor(arcSteps / 2)));
          edge.access.dataset.x = midpoint.x;
          edge.access.dataset.y = midpoint.y;
          edge.access.style.left = midpoint.x + 'px';
          edge.access.style.top = midpoint.y + 'px';
        }
        this.nodes.forEach(n=>{n.projected=this.project(n.position);const top=this.project(add(n.position,[0,n.size[1]/2,0])),side=this.project(add(n.position,[n.size[0]/2,0,0]));n.radius=Math.max(2,Math.abs(side.x-n.projected.x),Math.abs(top.y-n.projected.y));const button=this.nodeAccess.get(n.id);if(button){button.dataset.x=n.projected.x;button.dataset.y=n.projected.y;button.style.left=n.projected.x+'px';button.style.top=n.projected.y+'px';}});
      }
      gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(this.program);gl.uniformMatrix4fv(this.loc.matrix,false,this.matrix);
      this.draw(this.ambientGrid,[0,0,0],[1,1,1],1);
      this.draw(this.ground);
      this.draw(this.surfaceGrid,[0,0,0],[1,1,1],1);
      this.draw(this.borders,[0,0,0],[1,1,1],1);
      this.draw(this.rails,[0,0,0],[1,1,1],1);
      this.draw(this.nodeBaseMesh);
      this.draw(this.nodeMesh);
      this.draw(this.nodeCapMesh,[0,0,0],[1,1,1],1);
      this.draw(this.focusMesh,[0,0,0],[1,1,1],1);
      this.drawTraffic(now);
      this.drawLabels(rect);
      this.canvas.dataset.camera=[yaw.toFixed(3),pitch.toFixed(3),this.camera.zoom.toFixed(2),...pan.map(n=>n.toFixed(1))].join(',');
      if(this.trafficMotion.busy&&!document.hidden)this.invalidate();
    }
    drawLabels(viewport){
      const ctx=this.ctx,margin=8,light=this.theme==='light',clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
      const overlap=(a,b)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
      const occupied=[...this.canvas.parentElement.querySelectorAll('.legend,.scene-inventory,.scene-controls,.layout-controls')].map(el=>el.getBoundingClientRect()).filter(r=>r.width&&r.height).map(r=>({x:r.left-viewport.left-4,y:r.top-viewport.top-4,w:r.width+8,h:r.height+8}));
      const viewKey=[this.width,this.height,this.camera.yaw,this.camera.pitch,this.camera.zoom,...this.camera.pan,...this.fitTarget,this.fitDistance,this.selection?.type,this.selection?.id].join('|');
      const previous=this.labelViewKey===viewKey?new Map((this.labelHitBoxes||[]).map(r=>[r.id,r])):new Map();
      this.labelViewKey=viewKey;
      this.labelHitBoxes=[];
      const place=(lines,anchor,{required=false,background=false,node=null}={})=>{
        if(anchor.w<=0||!anchor.visible&&!required)return;
        // Keep an ID and its path together. Long selected names wrap, never truncate.
        const maxWidth=Math.max(40,Math.min(280,this.width-margin*2)-16),rows=[];
        for(const item of lines){
          ctx.font=item.font;const size=Number(item.font.match(/([\d.]+)px/)[1]);let text='';
          if(ctx.measureText(item.text).width<=maxWidth){rows.push({...item,size});continue;}
          for(const char of item.text){if(text&&ctx.measureText(text+char).width>maxWidth){rows.push({...item,text,size});text='';}text+=char;}
          rows.push({...item,text,size});
        }
        const width=Math.max(...rows.map(row=>{ctx.font=row.font;return ctx.measureText(row.text).width;}))+16;
        const height=rows.reduce((sum,row)=>sum+row.size+4,0)+8;
        const offsets=required?[[0,6],[0,-height-10],[width/2+16,-height/2],[-width/2-16,-height/2],[0,32],[0,-height-36],[width/2+16,24],[-width/2-16,24],[width/2+16,-height-24],[-width/2-16,-height-24],[0,64],[0,-height-68]]:[[0,6]];
        let best=null;
        for(const [dx,dy] of offsets){
          const r={x:clamp(anchor.x-width/2+dx,margin,this.width-width-margin),y:clamp(anchor.y+dy,margin,this.height-height-margin),w:width,h:height};
          const collision=occupied.reduce((sum,o)=>sum+overlap(r,o),0);
          if(!best||collision<best.collision)best={...r,collision};
          if(!collision)break;
        }
        if(best.collision&&!required)return;
        const r=best;occupied.push({x:r.x-3,y:r.y-2,w:r.w+6,h:r.h+4});
        if(node)this.labelHitBoxes.push({...r,id:node.id,foreground:background||required});
        ctx.save();ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;ctx.shadowBlur=0;
        if(node&&(required||background)){
          const pin=node.projected,end={x:clamp(pin.x,r.x,r.x+r.w),y:clamp(pin.y,r.y,r.y+r.h)};
          if(pin.visible&&Math.hypot(pin.x-end.x,pin.y-end.y)>12){ctx.beginPath();ctx.moveTo(pin.x,pin.y);ctx.lineTo(end.x,end.y);ctx.strokeStyle=light?'#667eae90':'#63859a90';ctx.lineWidth=.75;ctx.stroke();}
        }
        if(background||required){ctx.fillStyle=light?'#fffffff2':'#071522f2';ctx.fillRect(r.x,r.y,r.w,r.h);ctx.fillStyle=light?(required?'#3b5bdb':'#a6b8db'):(required?'#79b9d6':'#1c4867');ctx.fillRect(r.x,r.y,2,r.h);}
        ctx.textAlign='center';ctx.textBaseline='top';let y=r.y+4;
        for(const row of rows){ctx.font=row.font;ctx.fillStyle=row.color;ctx.fillText(row.text,r.x+r.w/2,y);y+=row.size+4;}
        ctx.restore();
      };
      const activeIds=new Set([this.selection,this.hover].filter(s=>s?.type==='node').map(s=>s.id));
      const nodeLabel=(n,active=false)=>{
        const color=light?(active?'#172554':(!this.selection||this.related.has(n.id))?(n.kind==='route'?'#0c6c63':n.kind==='key'?'#6344a0':'#344b70'):'#98a2b3'):(active?'#f4fcff':(!this.selection||this.related.has(n.id))?(n.kind==='route'?'#b6efe7':n.kind==='key'?'#b5b2e3':'#a1bfd4'):'#60778b');
        const title=n.outcome||n.kind==='key'||n.kind==='request'?n.name:n.kind==='gateway'?'Kiseway · '+n.id:this.displayId(n);
        const rows=[{text:title,font:n.kind==='gateway'?'600 12px system-ui':(active?'600 12px':'10px')+' monospace',color}];
        if(n.outcome)rows.push({text:Number(n.count).toLocaleString('ko-KR')+'건',font:'600 12px system-ui',color});
        else if(n.kind==='route')rows.push({text:n.path,font:'11px monospace',color});
        if(n.kind==='request')rows.push({text:'client_id 미기록 · 개별 요청',font:'10px system-ui',color});
        let anchor=this.project(add(n.position,[0,n.kind==='gateway'?65:0,n.kind==='client'?27:19]));
        const prior=active?previous.get(n.id):null;
        // A hovered callout must not jump away from the pointer before a click.
        if(prior)anchor={...anchor,x:prior.x+prior.w/2,y:prior.y-6};
        place(rows,anchor,{required:active||n.kind==='route'||n.kind==='gateway',background:active||n.kind==='route'||n.kind==='gateway',node:n});
      };
      // Selected/hovered labels reserve space before all other labels.
      for(const id of activeIds){const n=this.data.nodeById.get(id);if(n)nodeLabel(n,true);}
      this.nodes.filter(n=>n.kind==='route'&&!activeIds.has(n.id)&&n.projected.visible).forEach(n=>nodeLabel(n));
      this.data.plates.forEach(p=>place([{text:p.title,font:'700 18px system-ui',color:light?(p.id==='kiseway'?'#176d73':'#3155a4'):(p.id==='kiseway'?'#b5f2f3':'#b7dfff')}],this.project(add(p.position,[0,7,p.size[2]/2+43])),{required:true,background:true}));
      if(!activeIds.has('G-001'))nodeLabel(this.data.nodeById.get('G-001'));
      this.data.groups.filter(g=>g.id!=='gateway').forEach(g=>place([{text:g.title,font:'600 10px system-ui',color:light?(g.id==='keys'?'#684da4':g.id==='routes'?'#17766e':'#536c91'):(g.id==='keys'?'#c1b2ff':g.id==='routes'?'#87eee1':'#a4c4d5')}],this.project(add(g.position,[0,8,-g.size[2]/2-18])),{background:true}));
      const ordered=[...this.nodes].sort((a,b)=>a.projected.w-b.projected.w);
      for(const n of ordered){
        if(activeIds.has(n.id)||!['client','key'].includes(n.kind)||!n.projected.visible)continue;
        if(this.selection&&!this.related.has(n.id))continue;
        // Screen-space spacing responds to zoom, camera angle and panel width.
        const step=this.project(add(n.position,[n.kind==='client'?65:80,0,0]));
        const spacing=Math.hypot(step.x-n.projected.x,step.y-n.projected.y);
        ctx.font='10px monospace';const labelWidth=ctx.measureText(n.kind==='key'?n.name:this.displayId(n)).width+16;
        const stride=Math.min(12,Math.max(1,Math.ceil(labelWidth/Math.max(1,spacing))));
        if((Number(n.order)||0)%stride!==0)continue;
        nodeLabel(n);
      }
    }
    pick(x,y){
      if(!this.matrix)return null;
      const labels=this.labelHitBoxes||[],contains=r=>x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h;
      // Opaque callouts cover the 3D scene. Hit-test them in paint order so
      // clicking a route path cannot select a node hidden underneath it.
      for(let i=labels.length-1;i>=0;i--)if(labels[i].foreground&&contains(labels[i]))return{type:'node',id:labels[i].id};
      const hits=this.nodes.filter(n=>n.projected?.visible).map(n=>({node:n,d:Math.hypot(n.projected.x-x,n.projected.y-y)})).filter(h=>h.d<Math.max(h.node.radius+3,h.node.kind==='user'?4:7)).sort((a,b)=>a.d-b.d||a.node.projected.w-b.node.projected.w);
      if(hits.length)return{type:'node',id:hits[0].node.id};
      const label=labels.find(contains);
      if(label)return{type:'node',id:label.id};
      let best=null;
      for (const { edge, from, to } of this.visiblePaths) {
        for (let index = Math.floor(from); index < to; index++) {
          const a = pointOnPath(edge.projected, Math.max(from, index));
          const b = pointOnPath(edge.projected, Math.min(to, index + 1));
          if (!a.visible || !b.visible) continue;
          const dx = b.x - a.x, dy = b.y - a.y;
          const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
          const distance = Math.hypot(x - a.x - t * dx, y - a.y - t * dy);
          if (distance < 5 && (!best || distance < best.distance)) best = { type: 'edge', id: edge.id, distance };
        }
      }
      return best;
    }
    invalidate(){if(!this.frame)this.frame=requestAnimationFrame(t=>this.render(t));}
    fitToView(){
      const rect=this.canvas.getBoundingClientRect();if(!rect.width||!rect.height)return;
      const points=[];
      this.data.plates.forEach(plate=>{for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1])points.push(add(plate.position,[x*plate.size[0]/2,y*plate.size[1]/2,z*plate.size[2]/2]));});
      this.nodes.forEach(node=>{points.push(node.position);points.push(add(node.position,[0,node.size[1]/2,0]));});
      this.edges.forEach(edge=>{const curve=this.curveFor(edge);for(let index=0;index<=arcSteps;index+=12)points.push(this.curvePoint(curve,index));});
      if(!points.length)return;
      const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
      points.forEach(point=>point.forEach((value,index)=>{min[index]=Math.min(min[index],value);max[index]=Math.max(max[index],value);}));
      const target=min.map((value,index)=>(value+max[index])/2);
      // Face the two platforms straight on so the client-to-gateway path stays horizontal.
      const yaw=0,pitch=.98,forward=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)];
      const right=[Math.cos(yaw),0,-Math.sin(yaw)],up=[-Math.sin(yaw)*Math.sin(pitch),Math.cos(pitch),-Math.cos(yaw)*Math.sin(pitch)];
      const vertical=Math.tan(.73/2)*.94,horizontal=vertical*rect.width/rect.height;
      let distance=900;
      points.forEach(point=>{const offset=sub(point,target),front=dot(offset,forward);distance=Math.max(distance,front+Math.abs(dot(offset,right))/horizontal,front+Math.abs(dot(offset,up))/vertical);});
      // Leave room below the larger desktop platforms for their labels and Reset button.
      const depthShift=rect.width/rect.height>1.4?70:0;
      this.fitTarget=add(target,[0,0,depthShift]);this.fitDistance=distance*1.03;this.camera={yaw,pitch,zoom:1,pan:[0,0,0]};this.autoFit=true;this.invalidate();
    }
    zoom(factor){this.autoFit=false;this.camera.zoom=Math.max(.55,Math.min(3.5,this.camera.zoom*factor));this.invalidate();}
    reset(){this.fitToView();}
  }
  window.KisewayTopology3D=Topology3D;
})();
