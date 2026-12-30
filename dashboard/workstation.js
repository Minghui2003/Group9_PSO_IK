// World units are millimetres. Z is vertical, as in the exported joint coordinates.
function workstation(canvas, arm, mode="main") {
  const {d1,a2,a3}=arm;
  const T=window.THREE;
  const main=mode==="main", opening=mode==="opening", hero=mode==="hero" || opening;
  let scrollZoom=1, look=null, filled=[], activeSlot=-1;
  const v = p=>new T.Vector3(...p);
  const css = key=>getComputedStyle(document.documentElement).getPropertyValue(key).trim();
  let anim, positions, frame=0, yaw=-.80, pitch=.38, zoom=1, held=false;
  let layout, isTransfer, backWall, renderer, scene, camera, joints, body, wrist, carried, source, destination;
  let requested, travelled, marker, fingers, key, ambient;
  const pi=Math.PI;
  function points([base,shoulder,elbow]) {
    const r=a2*Math.cos(shoulder), z=d1+a2*Math.sin(shoulder);
    const reach=r+a3*Math.cos(shoulder+elbow);
    const point=(radius,height)=>[radius*Math.cos(base),radius*Math.sin(base),height];
    return [[0,0,0],[0,0,d1],point(r,z),point(reach,z+a3*Math.sin(shoulder+elbow))];
  }
  const material=(color,metalness=.1,roughness=.5)=>new T.MeshStandardMaterial({color,metalness,roughness});
  let orange,graphite,rubber,steel,table,bolt;
  function add(parent,obj,xyz=[0,0,0]) {
    obj.position.set(...xyz);
    parent.add(obj);
    return obj;
  }
  const group=(parent,xyz)=>add(parent,new T.Group(),xyz);
  function mesh(parent,geo,mat,xyz) {
    const obj=add(parent,new T.Mesh(geo,mat),xyz);
    obj.castShadow=true;
    obj.receiveShadow=true;
    return obj;
  }
  const box=(parent,dims,xyz,mat)=>mesh(parent,new T.BoxGeometry(...dims),mat,xyz);
  function disc(parent,r,h,xyz,mat,axis="z",segments=48) {
    const obj=mesh(parent,new T.CylinderGeometry(r,r,h,segments),mat,xyz);
    if(axis==="z") obj.rotation.x=pi/2;
    if(axis==="x") obj.rotation.z=pi/2;
    return obj;
  }
  // Recessed side plates on the two aluminium links, with the hinge axes on the centre line.
  function link(parent,length,radius,depth) {
    const part=group(parent);
    function plate(start,end,r,d,mat) {
      const profile=new T.Shape();
      profile.absarc(start,0,r,pi/2,3*pi/2,false);
      profile.absarc(end,0,r,-pi/2,pi/2,false);
      profile.closePath();
      const geo=new T.ExtrudeGeometry(profile,{depth:d,bevelSize:2,bevelThickness:2,bevelSegments:3,curveSegments:18});
      const obj=mesh(part,geo,mat,[0,d/2,0]);
      obj.rotation.x=pi/2;
    }
    plate(0,length,radius,depth,orange);
    plate(53,length-43,radius*.44,depth+1.8,graphite);
    plate(53,length-43,radius*.36,depth+3,orange);
    for(const x of [53,length-43]) disc(part,3,depth+10,[x,0,0],bolt,"y",6);
    return part;
  }
  function hinge(parent,radius) {
    const hub=group(parent);
    disc(hub,radius,82,[0,0,0],orange,"y");
    disc(hub,radius*.89,86,[0,0,0],steel,"y");
    disc(hub,radius*.79,89,[0,0,0],graphite,"y");
    disc(hub,radius*.44,91,[0,0,0],rubber,"y");
    disc(hub,radius*.28,93,[0,0,0],steel,"y");
    for(let i=0;i<6;i++) {
      const t=i*pi/3;
      disc(hub,2.6,92,[Math.cos(t)*radius*.64,0,Math.sin(t)*radius*.64],bolt,"y",6);
    }
    return hub;
  }
  function chip(parent,xyz) {
    const item=group(parent,xyz);
    box(item,[23,23,6],[0,0,0],rubber);
    box(item,[17,17,1],[0,0,3],graphite);
    box(item,[9,7,.5],[0,0,3.75],material(0x607977,.4));
    disc(item,1,.5,[-8,-8,3.5],steel);
    for(const side of [-1,1]) for(let pin=-2;pin<=2;pin++) {
      box(item,[3,2,2],[side*12,pin*4,-1],steel);
    }
    return item;
  }
  function tray(centre,direction) {
    const base=group(scene,centre);
    const y=direction*40;
    box(base,[126,126,12],[0,y,-10],graphite);
    const h=centre[2]-16;
    box(base,[124,124,6],[0,y,-19],steel);
    box(base,[128,128,7],[0,y,-h-12.5],graphite);
    for(const sx of [-1,1]) for(const sy of [-1,1]) {
      const corner=[sx*54,y+sy*54];
      // Grounded aluminium standoffs allow for the two recorded tray heights.
      const postHeight=h-13;
      disc(base,8,postHeight,[...corner,-22-postHeight/2],steel);
      disc(base,10,5,[...corner,-24],graphite);
      disc(base,4,3,[...corner,-3],bolt,"z",6);
      disc(base,11,4,[...corner,-h-7],steel);
    }
    for(let row=0;row<3;row++) for(let col=-1;col<=1;col++) {
      const pos=[col*40,direction*row*40,-3.5];
      box(base,[31,31,1],pos,rubber);
      if(direction===1) {
        filled.push(chip(base,[pos[0],pos[1],0]));
      } else if(row || col) {
        const part=group(base,[pos[0],pos[1],0]);
        box(part,[23,23,6],[0,0,0],rubber);
        for(const side of [-1,1]) box(part,[2,19,2],[side*12,0,0],steel);
      }
    }
    return base;
  }
  function build() {
    scene=new T.Scene();
    camera=new T.OrthographicCamera(-1,1,1,-1,1,3500);
    camera.up.set(0,0,1);
    orange=material(0xf47a20,.13,.36);
    graphite=material(0x383b3d,.28);
    steel=material(0xb9bdbf,.38,.36);
    table=material(0x989b9d,.18,.6);
    rubber=material(0x17191a,.08,.68);
    bolt=material(0xd3d5d5,.35);
    scene.fog=new T.Fog(0xe2e9e5,1590,2200);
    if(hero) {
      // Compact milled base for the opening product shot.
      backWall=group(scene);
      const plate=(z,depth,inset,mat)=>{
        const outline=new T.Shape();
        const xy=[[-105,-91],[-90,-106],[86,-106],[148,-178],[340,-178],[365,-153],[365,176],[340,201],[148,201],[86,106],[-90,106],[-105,91]];
        for(const [i,[x,y]] of xy.entries()){
          const k=1-inset;
          outline[i?"lineTo":"moveTo"]((x-130)*k+130,y*k);
        }
        outline.closePath();
        mesh(scene,new T.ExtrudeGeometry(outline,{depth,bevelEnabled:true,bevelSegments:3,bevelSize:1.8,bevelThickness:1.6}),mat,[0,0,z]);
      };
      plate(-32,10,.02,rubber);
      plate(-19,2,.012,new T.MeshBasicMaterial({color:0xb7ed79}));
      plate(-14,12,0,material(0x384342,.43,.38));
      for(const x of [187,338]) for(const y of [-148,165]){
        disc(scene,6,2,[x,y,.7],steel);
        disc(scene,3,3,[x,y,1],rubber,"z",6);
      }
      for(const x of [188,331])box(scene,[2,225,1],[x,0,0],rubber);
      for(let i=0;i<9;i++)box(scene,[18,4,1],[134,38-i*10,0],rubber);
      const halo=new T.DirectionalLight(0xe2ffec,1.8);
      add(scene,halo,[-200,420,480]);
    }else{
      // The worktop and the rear fixture sit outside the simulated chain.
      box(scene,[740,644,22],[128,0,-12],table);
      box(scene,[746,650,10],[128,0,-25],rubber);
      for(const side of [-1,1]) {
        for(const x of [-202,458]){
          box(scene,[42,42,610],[x,side*285,-330],graphite);
          box(scene,[44,5,610],[x,side*285,-330],steel);
        }
        box(scene,[740,13,11],[128,side*317,-14],graphite);
        box(scene,[740,4,3],[128,side*324,-10],steel);
      }
      for(let i=-5;i<=5;i++) {
        box(scene,[740,2,1],[128,58*i,-.7],graphite);
        box(scene,[740,1,1],[128,58*i+2,-.7],steel);
      }
      backWall=group(scene);
      // Status tower and an electronics test fixture, separate from the robot.
      box(backWall,[74,88,24],[353,268,12],graphite);
      disc(backWall,7,175,[353,268,109],steel);
      disc(backWall,16,9,[353,268,192],rubber);
      [0x64f3a2,0x96642e,0x813e2d].forEach((color,i)=>{
        disc(backWall,15,23,[353,268,208+i*27],i?material(color):new T.MeshBasicMaterial({color}));
        disc(backWall,16,4,[353,268,222+i*27],rubber);
      });
      for(const x of [-171,416]) for(const y of [-254,-145,87,246]) {
        disc(scene,8,2,[x,y,1],steel);
        disc(scene,5,3,[x,y,2],graphite,"z",6);
      }
      for(let i=0;i<2;i++) {
        box(backWall,[103,90,10],[83+118*i,252,9],rubber);
        box(backWall,[97,84,3],[83+118*i,252,16],material(0x204942));
        for(let j=0;j<4;j++)box(backWall,[34,12,4],[77+118*i,223+j*18,20],graphite);
        for(let j=0;j<8;j++)box(backWall,[5,5,2],[116+118*i,220+j*9,19],steel);
      }
    }
    const base=group(scene);
    box(base,[158,158,11],[0,0,5],graphite);
    for(const x of [-65,65]) for(const y of [-65,65]) disc(base,6,7,[x,y,14],bolt,"z",6);
    disc(base,73,19,[0,0,20],steel);
    disc(base,70,8,[0,0,32],rubber);
    disc(base,64,28,[0,0,49],orange);
    disc(base,65,3,[0,0,39],steel);
    disc(base,65,2,[0,0,57],graphite);
    disc(base,61,6,[0,0,64],graphite);
    body=group(scene);
    box(body,[78,75,42],[0,0,81],orange);
    const upper=link(body,a2,32,61);
    const hose=new T.CatmullRomCurve3([[32,1,24],[55,1,43],[98,1,48],[183,1,48],[216,1,39],[231,1,28]].map(v));
    mesh(upper,new T.TubeGeometry(hose,36,4.5,10,false),rubber);
    for (const x of [100,178]) box(upper,[7,14,20],[x,1,42],graphite);
    upper.position.z=d1;
    const lower=link(body,a3-78,23,46);
    const shoulder=hinge(body,44);
    shoulder.position.z=d1;
    const elbow=hinge(body,38);
    joints={upper,lower,elbow};

    // The end point of the kinematic chain is the centre of the gripped component.
    wrist=group(lower,[a3,0,0]);
    disc(wrist,19,15,[-54,0,0],graphite,"x");
    disc(wrist,17,9,[-45,0,0],steel,"x");
    disc(wrist,14,5,[-39,0,0],rubber,"x");
    box(wrist,[14,46,25],[-31,0,0],steel);
    box(wrist,[5,45,19],[-22,0,0],graphite);
    for(const side of [-1,1]){
      disc(wrist,18,3,[-78,side*26,0],steel,"y");
      disc(wrist,13,5,[-78,side*27,0],graphite,"y");
      disc(wrist,6,7,[-78,side*27,0],bolt,"y",6);
    }
    fingers=[-1,1].map(side=>{
      const jaw=group(wrist,[0,side*14,0]);
      box(jaw,[18,5,13],[-13,0,0],steel);
      box(jaw,[10,5,10],[-2,0,0],rubber);
      return jaw;
    });
    carried=chip(scene,[0,0,0]);

    marker=mesh(scene,new T.TorusGeometry(13,1.7,8,36),new T.MeshBasicMaterial({depthTest:false}));
    marker.renderOrder=4;
    requested=add(scene,new T.Line(new T.BufferGeometry(),new T.LineDashedMaterial({dashSize:9,gapSize:7,depthTest:false})));
    requested.renderOrder=3;
    travelled=mesh(scene,new T.BufferGeometry(),new T.MeshBasicMaterial({depthTest:false}));
    travelled.renderOrder=2;
    ambient=add(scene,new T.HemisphereLight(0xffffff,0x98999b,1.8));
    ambient.position.set(0,0,600);
    key=add(scene,new T.DirectionalLight(0xffffff,2.2),[-150,-390,820]);
    key.castShadow=true;
    key.shadow.mapSize.set(1024,1024);
    Object.assign(key.shadow.camera,{left:-680,right:680,top:630,bottom:-630,near:10,far:1800});
    key.shadow.normalBias=.7;
    add(scene,new T.DirectionalLight(0xffffff,1.25),[450,200,300]);
  }
  try {
    if(T && canvas.getContext("webgl2",{antialias:true,alpha:true})) {
      renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true});
      renderer.setPixelRatio(Math.min(devicePixelRatio,mode==="compare"?1.25:1.6));
      renderer.shadowMap.enabled=true;
      renderer.shadowMap.type=T.PCFSoftShadowMap;
      build();
    }
  } catch (error) {
    console.warn("Switching to the projected view",error);
    renderer=null;
    const replacement=canvas.cloneNode();
    canvas.replaceWith(replacement);
    canvas=replacement;
  }
  if(!renderer && main) {
    const hint=document.getElementById("dragHint");
    hint.textContent="2D view · drag to rotate";
    hint.classList.add("fallback");
  }
  function theme() {
    if(!renderer) return;
    const dark=document.documentElement.dataset.theme==="dark";
    table.color.set(dark?0x484b4a:0xb7bfbd);
    scene.fog.color.set(css("--stage"));
    scene.fog.near=dark?1410:1480;
    scene.fog.far=dark?2120:2080;
    marker.material.color.set(css("--accent"));
    requested.material.color.set(css("--ink"));
    travelled.material.color.set(css("--accent"));
    ambient.intensity=dark?1.32:1.85;
    key.intensity=dark?2:2.25;
  }
  function load(next,transfer) {
    anim=next;
    isTransfer=transfer;
    layout=null;
    positions=anim.thetas.map(points);
    frame=0;
    if(!renderer) return;
    if(transfer && !source) { source=tray(anim.desired[0],-1); destination=tray(anim.slots[1],1); }
    carried.visible=transfer;
    if(source) source.visible=destination.visible=transfer;
    if(transfer) {
      source.position.set(...anim.desired[0]);
      destination.position.set(...anim.slots[1]);
    }
    activeSlot=-1;
  }
  function route(slot){
    if(activeSlot===slot)return;
    activeSlot=slot;
    const {starts,releases}=anim;
    const first=starts[slot], last=releases[slot];
    requested.geometry.dispose();
    requested.geometry=new T.BufferGeometry().setFromPoints(anim.desired.slice(first,last+1).map(v));
    requested.computeLineDistances();
    travelled.geometry.dispose();
    // Tubes follow the sampled positions, including the acceleration ramps.
    const ends=positions.slice(first,last+1).map(p=>v(p[3]));
    const curve=new T.Curve();
    curve.getPointAt=(t,out=new T.Vector3())=>{
      const u=t*(ends.length-1), j=Math.min(Math.floor(u),ends.length-2);
      return out.copy(ends[j]).lerp(ends[j+1],u-j);
    };
    curve.getTangentAt=(t,out=new T.Vector3())=>{
      let j=Math.min(Math.floor(t*(ends.length-1)),ends.length-2);
      while(j>0 && ends[j+1].equals(ends[j])) j--;
      return out.copy(ends[j+1]).sub(ends[j]).normalize();
    };
    travelled.geometry=new T.TubeGeometry(curve,ends.length-1,1.45,6,false);
  }
  function resize() {
    layout=null;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(renderer) renderer.setSize(w,h,false);
    else { canvas.width=w*devicePixelRatio; canvas.height=h*devicePixelRatio; }
    draw();
  }
  // Fit the whole replay once. This keeps the camera still as the arm moves.
  function screen([x,y,z]) {
    return [y*Math.cos(yaw)-x*Math.sin(yaw),
      (x*Math.cos(yaw)+y*Math.sin(yaw))*Math.sin(pitch)-z*Math.cos(pitch)];
  }
  function fit(w,h) {
    if(hero){
      const scale=Math.max(565/w,520/h);
      const [sx,sy]=screen([145,0,126]);
      return {scale,x:sx-w*scale/2,y:sy-h*scale/2};
    }
    const side=document.querySelector(".control").getBoundingClientRect();
    const title=document.querySelector(".stage-title");
    const usable=main && side.left>w/2 ? side.left : w;
    const head=main ? title.offsetTop+title.offsetHeight+5 : 10;
    const foot=main && w<620 ? 50 : 20;
    let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
    function include(point,radius) {
      const [x,y]=screen(point);
      left=Math.min(left,x-radius);right=Math.max(right,x+radius);
      top=Math.min(top,y-radius);bottom=Math.max(bottom,y+radius);
    }
    include([0,0,0],62);
    for (let i=0;i<positions.length;i+=5) {
      const pose=positions[i];
      include(pose[1],51);include(pose[2],59);include(pose[3],25);
    }
    for(const p of anim.slots)include(p,15);
    if(isTransfer) for(const direction of [-1,1]) {
      const [x,y,z]=direction<0?anim.desired[0]:anim.slots[1];
      for(const dx of [-64,64]) for(const dy of [-22,106]) {
        include([x+dx,y+dy*direction,0],3);
        include([x+dx,y+dy*direction,z],3);
      }
    }
    const padding=mode==="compare"?8:main && w<620?12:26;
    const scale=Math.max((right-left)/(usable-padding),(bottom-top)/(h-head-foot))/zoom;
    return {scale, x:(left+right-usable*scale)/2, y:(top+bottom-(h+head-foot)*scale)/2};
  }
  function draw() {
    // The scroll opening frames this model with its own camera.
    if(!anim || opening) return;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w || !h) return;
    if(!layout) layout=fit(w,h);
    let {x,y,scale}=layout;
    if(look){
      const [sx,sy]=screen(look);
      // Centre the final shot on the middle slot, allowing for the crop of its destination canvas.
      if(scrollZoom.tray){
        const ratio=scrollZoom.aspect;
        scale=scrollZoom.span/Math.min(w,h,w/ratio,h*ratio);
        x=sx-scale*w/2;
        y=sy-scale*h/2;
      }else{
        const pct=1-1/scrollZoom;
        x+=(sx-x-scale*w/2)*pct;
        y+=(sy-y-scale*h/2)*pct;
        scale/=scrollZoom;
      }
    }
    if(!renderer)return projected(w,h,x,y,scale);
    Object.assign(camera,{left:x,right:x+scale*w,top:-y,bottom:-y-scale*h});
    camera.updateProjectionMatrix();
    camera.position.set(Math.cos(yaw)*Math.cos(pitch),Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch));
    camera.position.multiplyScalar(1350);
    camera.lookAt(0,0,0);
    backWall.visible=main && w>620 && Math.sin(yaw)<-.12;
    pose();
    renderer.render(scene,camera);
  }
  function pose() {
    const [t1,t2,t3]=anim.thetas[frame];
    const p=positions[frame];
    body.rotation.z=t1;
    joints.upper.rotation.y=-t2;
    joints.lower.rotation.y=-t2-t3;
    joints.lower.position.set(a2*Math.cos(t2),0,p[2][2]);
    joints.elbow.position.copy(joints.lower.position);

    const slot=anim.starts.findLastIndex(i=>i<=frame);
    if(!hero)route(slot);
    held=frame<anim.releases[slot];
    fingers.forEach((part,i)=>part.position.y=(i?1:-1)*(held?13.5:18));
    carried.visible=held;
    if(held)carried.position.set(...p[3]);
    filled.forEach((item,i)=>{item.visible=frame>=anim.releases[i]});
    marker.position.set(...anim.desired[frame]);
    if(!hero)travelled.geometry.setDrawRange(0,(frame-anim.starts[slot])*36);
    travelled.visible=requested.visible=marker.visible=held && !hero;
    if(mode==="compare") {
      travelled.material.color.set(anim.method==="PSO"?0xcefa65:0xffbd8e);
      marker.material.color.copy(travelled.material.color);
    }
  }
  function projected(w,h,left,top,scale) {
    const ctx=canvas.getContext("2d");
    ctx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0);
    ctx.clearRect(0,0,w,h);
    const project=p=>{
      const [x,y]=screen(p);
      return [(x-left)/scale,(y-top)/scale];
    };
    function stroke(arr,color,width,dash=[]) {
      ctx.beginPath();ctx.lineWidth=width;ctx.lineCap="round";ctx.strokeStyle=color;ctx.setLineDash(dash);
      arr.forEach((p,i)=>i?ctx.lineTo(...project(p)):ctx.moveTo(...project(p)));ctx.stroke();
    }
    function face(vertices,fill){
      ctx.beginPath();
      vertices.forEach((p,i)=>i?ctx.lineTo(...project(p)):ctx.moveTo(...project(p)));
      ctx.closePath();ctx.fillStyle=fill;ctx.fill();
    }
    function tile([x,y,z],r,color){
      face([[-r,-r],[r,-r],[r,r],[-r,r]].map(([a,b])=>[x+a,y+b,z]),color);
    }
    tile([135,0,0],310,"#434d49");
    for (const c of [anim.desired[0],anim.slots[4]]) tile(c,62,"#788783");
    anim.slots.forEach((p,i)=>{
      tile(p,16,"#19221f");
      if(frame>=anim.releases[i])tile(p,11,"#b0bcad");
    });
    const slot=anim.starts.findLastIndex(i=>i<=frame);
    stroke(positions[frame],"#f47a20",1/scale*38);
    for(const p of positions[frame]) {
      ctx.beginPath();ctx.arc(...project(p),1/scale*20,0,2*pi);
      ctx.fillStyle="#333638";ctx.fill();
      ctx.beginPath();ctx.arc(...project(p),1/scale*10,0,2*pi);
      ctx.fillStyle="#c5c7c7";ctx.fill();
    }
    stroke(positions.slice(anim.starts[slot],frame+1).map(p=>p[3]),css("--accent"),5);
    stroke(anim.desired.slice(anim.starts[slot],anim.releases[slot]+1),css("--ink"),2,[7,6]);
  }
  function reset() {yaw=-.80;pitch=.38;zoom=1;layout=null;draw();}
  function rotate(dx,dy) {layout=null;yaw-=dx*.008;pitch=Math.min(1.53,Math.max(.1,pitch+dy*.008));draw();}
  if(main) canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId);
  canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))rotate(e.movementX,e.movementY);};
  if(main) canvas.onwheel=e=>{
    if(!e.shiftKey) return;
    e.preventDefault();
    layout=null;
    zoom=Math.max(.65,Math.min(2,zoom-e.deltaY*.001));
    draw();
  };
  canvas.onkeydown=e=>{
    if(!e.key.startsWith("Arrow")) return;
    e.preventDefault();
    rotate(({ArrowLeft:-15,ArrowRight:15})[e.key]||0,({ArrowUp:15,ArrowDown:-15})[e.key]||0);
  };
  const observer=new ResizeObserver(resize);
  if(!opening)observer.observe(canvas);
  theme();
  function preset(number) {
    const angles=[[-.80,.38,1],[-1.2,.32,1.28],[-Math.PI/2,1.5,1],[.5,.2,1]];
    [yaw,pitch,zoom]=angles[number-1];
    layout=null;
    draw();
  }
  const stage=opening && renderer && {renderer,scene,body,joints,carried,marker,
    load(run){load(run,true)},
    pose(index){frame=index;pose()},
    tip:index=>positions[index][3],
    // Straight reference pose with a part-filled tray, used when copying the arm.
    rest(){
      body.rotation.z=joints.upper.rotation.y=joints.lower.rotation.y=0;
      joints.lower.position.set(0,0,0);joints.elbow.position.set(0,0,0);
      filled.forEach((item,i)=>{item.visible=i<5});
    }};
  return {stage,load,reset,resize,theme,preset,
    focus(point,magnification,angle,elevation) {
      look=point;
      scrollZoom=magnification;
      if(yaw!==angle || pitch!==elevation) layout=null;
      yaw=angle;pitch=elevation;
    },
    render(index){
    frame=index; draw();
  }};
}
