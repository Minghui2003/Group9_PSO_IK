// Scroll opening: one hundred working arms, then one. World units are millimetres, Z is vertical.
// The featured arm is the same model, pose and light as #heroArm, so the last frame lines up with it.
function createOpening(data,animation) {
  "use strict";
  const T=window.THREE;
  const $=id=>document.getElementById(id);
  const track=$("approach"), layer=$("opening"), intro=$("intro"), hero=$("heroArm");
  const captions=[...layer.querySelectorAll("[data-from]")];
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const clamp=n=>Math.max(0,Math.min(1,n));
  const ramp=(a,b,n)=>{const t=clamp((n-a)/(b-a));return t*t*(3-2*t);};
  const off={active:false,end:0,offset:()=>0};
  const {stage}=workstation($("floor"),data.arm,"opening");
  if(!stage) return off;

  const {renderer,scene}=stage;
  const run=data.speeds[200].PSO, frames=run.thetas.length;
  const {d1,a2}=data.arm;
  const FLOOR=-840, ROOF=5600, NIGHT=0x18352d;
  const PITCH=1800, ROWS=10, PAIR=3600, PAIRS=5, FRONT=-2, LINE=750;

  /* ---------- Turn the detailed arm into four light parts that can be repeated ---------- */
  stage.load(run);
  stage.rest();
  scene.updateMatrixWorld(true);
  const {body,joints}=stage;
  function simple(mesh){
    const g=mesh.geometry, p=g.parameters||{};
    if(g.type==="CylinderGeometry")return new T.CylinderGeometry(p.radiusTop,p.radiusBottom,p.height,p.radiusTop>30?20:p.radiusTop>9?12:6);
    if(g.type==="ExtrudeGeometry"){
      const {depth}=p.options;
      return new T.ExtrudeGeometry(p.shapes,{depth,bevelEnabled:false,curveSegments:7});
    }
    if(g.type==="TubeGeometry")return new T.TubeGeometry(p.path,10,p.radius,5,false);
    return g;
  }
  const tint=new T.Color(), point=new T.Vector3();
  function part(root,skip=[],lit=false){
    const inverse=root.matrixWorld.clone().invert();
    const position=[], normal=[], color=[];
    (function visit(node){
      if(skip.includes(node) || !node.visible)return;
      if(node.isMesh && !!node.material.isMeshBasicMaterial===lit){
        node.geometry.computeBoundingSphere();
        // Pins and screws are smaller than a pixel from the aisle.
        if(node.geometry.boundingSphere.radius>5.5){
          const source=simple(node), geo=source.index?source.toNonIndexed():source;
          const m=inverse.clone().multiply(node.matrixWorld), n=new T.Matrix3().getNormalMatrix(m);
          tint.copy(node.material.color);
          const a=geo.attributes.position, b=geo.attributes.normal;
          for(let i=0;i<a.count;i++){
            position.push(...point.fromBufferAttribute(a,i).applyMatrix4(m).toArray());
            normal.push(...point.fromBufferAttribute(b,i).applyMatrix3(n).normalize().toArray());
            color.push(tint.r,tint.g,tint.b);
          }
        }
      }
      node.children.forEach(visit);
    })(root);
    const geo=new T.BufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute(position,3));
    geo.setAttribute("normal",new T.Float32BufferAttribute(normal,3));
    geo.setAttribute("color",new T.Float32BufferAttribute(color,3));
    return geo;
  }
  const loose=[body,stage.carried,stage.marker];
  const shapes={
    base:part(scene,loose), rim:part(scene,loose,true),
    body:part(body,[joints.upper,joints.lower,joints.elbow]),
    upper:part(joints.upper), lower:part(joints.lower), chip:part(stage.carried)
  };

  /* ---------- The electronics hall ---------- */
  const hall=new T.Group();
  scene.background=new T.Color(NIGHT);
  scene.fog=new T.FogExp2(NIGHT,.000045);
  // Our own arm keeps its light while the hall darkens.
  scene.traverse(node=>{if(node.material)node.material.fog=false;});
  scene.add(hall);
  const painted=new T.MeshStandardMaterial({vertexColors:true,metalness:.16,roughness:.48});
  const glowing=new T.MeshBasicMaterial({vertexColors:true});
  const structure=new T.MeshStandardMaterial({metalness:.1,roughness:.62});
  const lamp=new T.MeshBasicMaterial();
  const ground=new T.MeshStandardMaterial({color:0x2c433b,roughness:.6,transparent:true,opacity:.8});
  const dimmed=[painted,glowing,structure,lamp];
  const groundColor=ground.color.clone(), night=new T.Color(NIGHT), dusk=new T.Color(0x0b1713);
  function repeat(geo,mat,count){
    const mesh=new T.InstancedMesh(geo,mat,count);
    mesh.frustumCulled=false;
    hall.add(mesh);
    return mesh;
  }

  // Conveyor lines run away from the camera, with an arm on either side.
  const cells=[];
  for(let pair=0;pair<PAIRS;pair++)for(let row=0;row<ROWS;row++)for(const side of [0,1]){
    const x=(pair-2)*PAIR+(side?LINE*2:0), y=(row+FRONT)*PITCH;
    const at=new T.Matrix4().makeRotationZ(side*Math.PI).setPosition(x,y,0);
    cells.push({x,y,at,side,ours:x===0 && y===0,shift:Math.floor((pair*977+row*389+side*613)%frames)});
  }
  const others=cells.filter(c=>!c.ours);
  const fleet={};
  for(const name of ["base","rim","body","upper","lower","chip"])fleet[name]=repeat(shapes[name],name==="rim"?glowing:painted,others.length);
  others.forEach((c,i)=>{fleet.base.setMatrixAt(i,c.at);fleet.rim.setMatrixAt(i,c.at);});

  const solid=[], lights=[];
  function box(x,y,z,w,d,h,color,lit=false){(lit?lights:solid).push([x,y,z,w,d,h,color]);}
  const deep=0x121d1a, shell=0x3f544d, alloy=0x7d908a, glow=0xe6fff4, lime=0xb7ed79;
  for(const {x,y,side} of cells){
    // Cabinet under each arm, with a service door, vents and an operator screen.
    const k=side?-1:1, cx=x+130*k;
    box(cx,y,-56,560,500,46,deep);
    box(cx,y,-440,520,460,720,shell);
    box(cx,y,FLOOR+20,540,480,40,deep);
    box(cx,y-232,-430,440,6,560,alloy);
    for(let j=0;j<5;j++)box(cx,y-237,-560-j*28,300,4,9,deep);
    box(cx+150*k,y-238,-210,60,4,16,lime,true);
    box(x-190*k,y+225,170,26,26,410,deep);
    box(x-190*k,y+205,330,210,16,140,deep);
    box(x-190*k,y+195,330,186,4,116,0x3f8f86,true);
    for(let j=0;j<3;j++)box(x-(225-j*18)*k,y+191,302+j*24,90-j*22,3,7,0xc9ffe0,true);
    // Status tower.
    box(x-190*k,y+225,425,40,40,30,0x57f39c,true);
    box(x-190*k,y+225,458,40,40,30,0x5f4522);
    box(x-190*k,y+225,491,40,40,30,0x5c2f27);
  }
  const start=(FRONT-.7)*PITCH, stop=(FRONT+ROWS-.3)*PITCH, middle=(start+stop)/2, length=stop-start;
  for(let pair=0;pair<PAIRS;pair++){
    const x=(pair-2)*PAIR+LINE, aisle=x-PAIR/2;
    box(x,middle,-120,400,length,40,deep);
    for(const s of [-1,1]){
      box(x+s*214,middle,-104,28,length,86,alloy);
      box(x+s*230,middle,-104,3,length,12,lime,true);
      box(aisle+s*520,middle,FLOOR+3,46,length+6000,4,0x9aa64a);
    }
    for(let y=start+300;y<stop;y+=PITCH){
      box(x,y,-480,300,90,700,shell);
      // Hangers for the task light above the line.
      box(x,y,(2300+ROOF)/2,16,16,ROOF-2300,shell);
    }
    box(x,middle,2262,110,length,26,glow,true);
    box(x,middle,2295,190,length,40,shell);
    for(const lane of [x,aisle])for(let y=-8000;y<19000;y+=2600)box(lane,y,ROOF-420,240,1900,40,glow,true);
    for(const s of [-1,1])box(aisle+s*420,5000,ROOF-650,120,30000,110,0x5d716a);
  }
  for(let y=-9000;y<20000;y+=2000){
    box(LINE,y,ROOF-230,24000,150,190,0x2a3a35);
    for(const s of [-1,1]){
      const x=LINE+s*11300;
      box(x,y,1100,260,320,3900,shell);
      box(x+s*120,y+1000,1500,60,1500,1100,0x7fb8a8,true);
      box(x,y+1000,-100,400,1660,1400,0x2f433c);
    }
  }
  box(LINE,5000,ROOF+60,24000,32000,80,deep);
  for(const s of [-1,1])box(LINE+s*11600,5000,ROOF/2-400,100,32000,ROOF+1200,0x22322c);
  box(LINE,20600,ROOF/2-400,24000,100,ROOF+1200,0x22322c);
  for(let i=-5;i<=5;i++){
    box(LINE+i*2050,20500,2100,1750,30,1500,0xa9d8c8,true);
    box(LINE+i*2050,20480,0,1500,60,1500,shell);
  }
  // Self-driving carts carry trays along the aisles.
  const cartParts=[[0,0,-690,620,900,190,shell],[0,0,-585,560,840,24,deep],[-140,-160,-535,220,300,70,alloy],[150,180,-535,220,340,70,0x587a43]];
  const cartGlow=[[0,-452,-690,520,8,26,lime],[0,452,-690,520,8,26,0xff8b52]];
  const unit=new T.BoxGeometry();
  const dummy=new T.Matrix4();
  function place(mesh,i,[x,y,z,w,d,h,color],dy=0,paint=true){
    mesh.setMatrixAt(i,dummy.makeScale(w,d,h).setPosition(x,y+dy,z));
    if(paint)mesh.setColorAt(i,tint.set(color));
  }
  const frame=repeat(unit,structure,solid.length), strips=repeat(unit,lamp,lights.length*2);
  solid.forEach((b,i)=>place(frame,i,b));
  lights.forEach((b,i)=>{
    place(strips,i,b);
    // A mirrored copy below the polished floor reads as its reflection.
    const m=[...b];m[2]=2*FLOOR-b[2];place(strips,lights.length+i,m);
  });
  const slab=new T.Mesh(new T.PlaneGeometry(24000,34000),ground);
  slab.position.set(LINE,5000,FLOOR);
  hall.add(slab);

  // Circuit boards travelling along the five lines.
  const boardGap=520, perLine=Math.floor(length/boardGap), boards=[];
  for(let i=0;i<PAIRS;i++)for(let j=0;j<perLine;j++)boards.push([(i-2)*PAIR+LINE,j]);
  const pcb=repeat(unit,structure,boards.length*3);
  const boardParts=[[0,0,-92,230,300,14,0x1f7a56],[-40,50,-78,90,90,16,0x18211f],[50,-70,-78,60,110,16,0x9fb0a9]];
  boards.forEach((b,i)=>boardParts.forEach((q,k)=>pcb.setColorAt(i*3+k,tint.set(q[6]))));
  const carts=[-1,0,1,2].map((n,i)=>({x:n*PAIR+LINE-PAIR/2+(i%2?230:-230),phase:i*5900+1500,way:i%2?1:-1}));
  const cartBody=repeat(unit,structure,carts.length*cartParts.length), cartLamp=repeat(unit,lamp,carts.length*cartGlow.length);

  const turn=new T.Matrix4(), lift=new T.Matrix4(), hold=new T.Matrix4();
  const hidden=new T.Matrix4().makeScale(0,0,0);
  function work(seconds,index){
    others.forEach((c,i)=>{
      const n=(index+c.shift)%frames, [t1,t2,t3]=run.thetas[n];
      turn.makeRotationZ(t1).premultiply(c.at);
      fleet.body.setMatrixAt(i,turn);
      lift.makeRotationY(-t2).setPosition(0,0,d1);
      fleet.upper.setMatrixAt(i,hold.multiplyMatrices(turn,lift));
      lift.makeRotationY(-t2-t3).setPosition(a2*Math.cos(t2),0,d1+a2*Math.sin(t2));
      fleet.lower.setMatrixAt(i,hold.multiplyMatrices(turn,lift));
      const slot=run.starts.findLastIndex(s=>s<=n);
      if(n<run.releases[slot])fleet.chip.setMatrixAt(i,lift.makeTranslation(...stage.tip(n)).premultiply(c.at));
      else fleet.chip.setMatrixAt(i,hidden);
    });
    for(const name of ["body","upper","lower","chip"])fleet[name].instanceMatrix.needsUpdate=true;
    boards.forEach(([x,j],i)=>{
      const y=start+(j*boardGap+seconds*170)%(perLine*boardGap);
      boardParts.forEach((q,k)=>pcb.setMatrixAt(i*3+k,dummy.makeScale(q[3],q[4],q[5]).setPosition(x+q[0],y+q[1],q[2])));
    });
    pcb.instanceMatrix.needsUpdate=true;
    carts.forEach((c,i)=>{
      const lap=24000, far=(c.phase+seconds*620)%lap, y=c.way>0?far-6000:18000-far;
      cartParts.forEach((q,k)=>place(cartBody,i*cartParts.length+k,[q[0]+c.x,...q.slice(1)],y));
      cartGlow.forEach((q,k)=>place(cartLamp,i*cartGlow.length+k,[q[0]+c.x,q[1]*-c.way,...q.slice(2)],y));
    });
    cartBody.instanceMatrix.needsUpdate=cartLamp.instanceMatrix.needsUpdate=true;
  }

  /* ---------- Camera: distance and framed height are keyed separately, which sets the lens ---------- */
  const camera=new T.PerspectiveCamera(40,1,100,60000);
  camera.up.set(0,0,1);
  // Smooth interpolation that never overshoots a key.
  function curve(keys){
    const xs=keys.map(k=>k[0]), ys=keys.map(k=>k[1]), last=xs.length-1;
    const slope=xs.slice(1).map((x,i)=>(ys[i+1]-ys[i])/(x-xs[i]));
    const m=xs.map((_,i)=>i===0||i===last||slope[i-1]*slope[i]<=0?0:2*slope[i-1]*slope[i]/(slope[i-1]+slope[i]));
    return p=>{
      if(p<=xs[0])return ys[0];
      if(p>=xs[last])return ys[last];
      const i=xs.findLastIndex(x=>x<=p), h=xs[i+1]-xs[i], t=(p-xs[i])/h, u=1-t;
      return ys[i]*(1+2*t)*u*u+m[i]*h*t*u*u+ys[i+1]*t*t*(3-2*t)-m[i+1]*h*t*t*u;
    };
  }
  const AIM=[145,0,126], CLOSE=.72, LAND=.9;
  const aim=[
    curve([[0,LINE],[.42,500],[CLOSE,AIM[0]]]),
    curve([[0,4600],[.42,2300],[CLOSE,AIM[1]]]),
    curve([[0,150],[.42,60],[CLOSE,AIM[2]]])
  ];
  const distance=curve([[0,Math.log(13600)],[.42,Math.log(5000)],[CLOSE,Math.log(2050)],[LAND,Math.log(12500)]]);
  let width=0, height=0, ratio=Math.min(devicePixelRatio,1.5);
  function shoot(p,pose){
    const box=hero.getBoundingClientRect(), nav=intro.getBoundingClientRect();
    const w=hero.clientWidth, h=hero.clientHeight;
    // Same fit as the ortho view of the hero canvas, in millimetres per pixel.
    const scale=Math.max(565/w,520/h), final=scale*height;
    const tall=height>width?1.3:1;
    const view=Math.exp(curve([[0,Math.log(12600*tall)],[.42,Math.log(4300*tall)],[CLOSE,Math.log(final*.86)],[LAND,Math.log(final)]])(p));
    const D=Math.exp(distance(p)), toHero=ramp(.3,CLOSE,p);
    const yaw=(-Math.PI/2-.16)*(1-toHero)+pose.yaw*toHero, pitch=.235*(1-toHero)+pose.pitch*toHero;
    const at=aim.map(f=>f(p));
    camera.position.set(at[0]+D*Math.cos(yaw)*Math.cos(pitch),at[1]+D*Math.sin(yaw)*Math.cos(pitch),at[2]+D*Math.sin(pitch));
    camera.lookAt(...at);
    camera.fov=2*Math.atan(view/2/D)*180/Math.PI;
    camera.aspect=width/height;
    camera.near=D*.03;
    // Slide the picture so the arm arrives over the hero canvas, not the middle of the window.
    const cx=box.left+w/2, cy=nav.top+hero.offsetTop+h/2;
    camera.setViewOffset(width,height,(width/2-cx)*toHero,(height/2-cy)*toHero,width,height);
    const dark=1-.9*ramp(.6,LAND,p);
    dimmed.forEach(mat=>mat.color.setScalar(dark));
    ground.color.copy(groundColor).multiplyScalar(dark);
    scene.background.copy(night).lerp(dusk,1-dark);
    scene.fog.color.copy(scene.background);
  }

  /* ---------- Scroll and frame loop ---------- */
  let shown=0, wanted=0, before=0, request=0, live=false, slow=0;
  const api={
    active:true,
    get end(){return track.offsetHeight-intro.offsetHeight;},
    offset:()=>live||!reduced.matches?api.end:0
  };
  function resize(){
    width=layer.clientWidth;height=layer.clientHeight;
    if(!width||!height)return;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width,height,false);
  }
  function caption(p){
    for(const el of captions){
      const a=+el.dataset.from,b=+el.dataset.to;
      const opacity=(a<0?1:ramp(a,a+.07,p))*(1-ramp(b-.07,b,p));
      el.style.opacity=opacity;
      el.style.transform="translateY("+(p-(a+b)/2)*-90+"px)";
      el.style.visibility=opacity<.02?"hidden":"visible";
    }
  }
  function draw(now){
    request=0;
    const gap=before?now-before:16;
    before=now;
    // Ease between wheel notches, but never trail behind once the page itself is moving.
    shown=wanted>=1?1:shown+(wanted-shown)*(1-Math.exp(-Math.min(gap,60)/110));
    if(Math.abs(wanted-shown)<.0004)shown=wanted;
    animation.covered=shown<.86;
    document.body.classList.toggle("in-opening",shown<.9);
    layer.style.opacity=1-ramp(.9,.985,shown);
    layer.style.visibility=shown>=1?"hidden":"visible";
    layer.style.setProperty("--shade",1-ramp(.58,.86,shown));
    caption(shown);
    if(shown>=1){before=0;return;}
    // Drop resolution on slower laptops and projectors.
    slow=gap>30&&gap<400?slow+1:Math.max(0,slow-.5);
    if(slow>24&&ratio>.7){ratio=Math.max(.7,ratio*.8);slow=0;resize();}
    const pose=animation.pose();
    stage.pose(pose.frame);
    work(pose.elapsed,pose.frame);
    shoot(shown,pose);
    renderer.render(scene,camera);
    if((animation.running && !document.hidden) || shown!==wanted)wake();
  }
  function wake(){if(live && !request)request=requestAnimationFrame(draw);}
  function scrolled(){
    wanted=clamp(scrollY/Math.max(1,api.end));
    if(wanted<1 || shown<1)wake();
  }
  function setup(){
    live=!reduced.matches;
    document.body.classList.toggle("has-opening",live);
    if(!live){
      cancelAnimationFrame(request);request=0;
      animation.covered=false;
      document.body.classList.remove("in-opening");
      return;
    }
    resize();scrolled();shown=wanted;wake();
  }
  window.addEventListener("scroll",scrolled,{passive:true});
  new ResizeObserver(()=>{if(live){resize();scrolled();wake();}}).observe(layer);
  document.addEventListener("visibilitychange",()=>{before=0;wake();});
  animation.onToggle(()=>{before=0;wake();});
  reduced.addEventListener("change",setup);
  setup();
  return api;
}
