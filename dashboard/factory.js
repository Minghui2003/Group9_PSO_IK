// A single factory surrounds the workcell. Repaint only when the camera moves.
function factoryView(canvas) {
  const T=window.THREE;
  const gl=T && canvas.getContext("webgl2",{antialias:true});
  if(!gl) return factoryBackup(canvas);
  const renderer=new T.WebGLRenderer({canvas,context:gl,antialias:true});
  const room=new T.Scene(), camera=new T.PerspectiveCamera(55,1,.05,50);
  room.background=new T.Color(0x1d3530);
  room.fog=new T.FogExp2(0x243833,.052);
  const light=new T.HemisphereLight(0xe2fff9,0x536760,1.75);
  room.add(light);
  const key=new T.DirectionalLight(0xf2fffe,1.65);
  key.position.set(6,10,3);room.add(key);
  // Instance the repeated machine panels, infeed rails, lights and ceiling trusses.
  const painted=[],lit=[];
  function box(x,y,z,w,h,d,c,on=false) {
    const mat=new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z);
    (on?lit:painted).push([mat,new T.Color(c)]);
  }
  const aluminium=0x819493, casing=0x526561, dark=0x142120, black=0x0b1314;
  box(0,-.09,-5,36,.16,45,0x3a4d4d);
  box(0,5.56,-5,36,.12,45,dark);
  for(let i=-4;i<=11;i++){
    box(0,5.35,-i*2,36,.15,.14,casing);
    box(0,0,-i*2,36,.004,.016,dark);
    for(let j=-4;j<=4;j++){
      box(j*3,5.4,-i*2,.1,.18,2,casing);
      box(j*3,5.26,-i*2,.48,.07,1.7,0xe1fff8,true);
      box(j*3,5.22,-i*2,.035,.08,1.72,casing);
    }
  }
  for(const side of [-1,1]){
    box(side*1.8,0,-6,.065,.01,36,0xd2be69);
    for(let i=-3;i<=6;i++){
      const z=-i*3;
      // Pick-and-place enclosures with a glazed inspection window and tool gantry.
      for(const x of [3.45,8.8,14.15]){
        const a=x*side;
        const panel=(u,y,v,w,h,d,c,on)=>box(a+side*u,y,z+v,w,h,d,c,on);
        panel(0,.67,0,2.32,1.3,2.8,casing);
        panel(0,2.9,0,2.38,.47,2.83,aluminium);
        panel(0,1.93,0,2.18,1.6,2.68,black);
        panel(0,2.56,0,2.24,.057,2.72,0xb8e9e2,true);
        panel(0,2.34,.25,1.98,.13,2.07,aluminium);
        panel(.27,2.05,0,.39,.61,1.35,casing);
        for(let j=0;j<8;j++)panel(-.13+j*.14,1.73,1,.06,.3,.07,aluminium);
        for(const b of [-1,1]){
          panel(b*1.11,1.99,1.36,.14,1.59,.16,aluminium);
          panel(-1.15,1.99,b*1.31,.16,1.59,.14,aluminium);
          panel(b*.56,.68,1.41,1.05,1.09,.04,aluminium);
          panel(-1.18,.68,b*.68,.06,1.09,1.26,aluminium);
        }
        panel(-1.18,1.44,0,.22,.07,3,dark);
        panel(-1.3,1.5,0,.05,.06,3,aluminium);
        panel(-1.31,2.06,.95,.2,.75,.68,black);
        panel(-1.42,2.08,.95,.03,.55,.56,0x4a9b94,true);
        for(let j=0;j<5;j++)panel(-1.44,2.27-j*.1,.95,.03,.035,.47,0xbefad6,true);
        panel(-1,3.39,1,.045,.56,.045,dark);
        for(let j=0;j<3;j++)panel(-1,3.54+j*.112,1,.13,.1,.13,[0x4af9a4,0x745529,0x693938][j],!j);
        for(let j=0;j<7;j++)panel(.5,.21+j*.053,1.44,.74,.025,.04,dark);
      }
      box(side*5.45,2.7,z,.3,5.4,.34,casing);
      box(side*3.7,4.43,z,.52,.41,3,aluminium);
      for(let j=0;j<4;j++) box(side*(2+j*.13),4.77,z,.09,.1,3,casing);
    }
  }
  for(let i=-9;i<=9;i++){
    box(2*i,2.4,-19,1.94,5,1,casing);
    box(2*i,2.5,-18.45,1.75,1.6,.1,0xb3d4ce,true);
  }
  for(const list of [painted,lit]){
    const mat=list===lit?new T.MeshBasicMaterial():new T.MeshStandardMaterial({roughness:.68});
    const inst=new T.InstancedMesh(new T.BoxGeometry(),mat,list.length);
    list.forEach(([transform,color],i)=>{inst.setMatrixAt(i,transform);inst.setColorAt(i,color)});
    room.add(inst);
  }
  function draw(k){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    camera.aspect=w/h;
    camera.position.set(.82*Math.sin(k*1.48),1.4+.28*Math.cos(k*1.7),4-k*1.55);
    camera.lookAt(camera.position.x+2.1*Math.sin(k*1.32+.28),1.66+.28*Math.cos(k*1.92),camera.position.z-3.3);
    camera.updateProjectionMatrix();
    renderer.render(room,camera);
  }
  const resize=()=>renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);
  resize();
  return {draw,resize};
}

// Perspective view for projectors with hardware acceleration disabled.
function factoryBackup(canvas){
  const c=canvas.getContext('2d');
  function draw(k){
    const w=canvas.width,h=canvas.height;
    c.fillStyle='#253b34';c.fillRect(0,0,w,h);
    const x=w*(.5+.37*Math.sin(k*1.32)),y=h*(.42+.17*Math.cos(k*1.92));
    for(let i=25;i>0;i--){
      const s=w/(i+1-(k%1));
      for(const side of [-1,1]){
        const a=x+side*.85*s;
        c.fillStyle='#8fa5a2';c.fillRect(a-s*.3,y-s*.4,s*.6,s*.83);
        c.fillStyle='#112124';c.fillRect(a-s*.27,y-s*.31,s*.54,s*.36);
        c.fillStyle='#bde6d8';c.fillRect(a-s*.26,y-s*.3,s*.52,s*.03);
        c.fillRect(x+side*.4*s,y-s*.83,.22*s,.05*s);
        c.fillStyle='#76f3b0';c.fillRect(a,y-s*.47,.03*s,.07*s);
      }
    }
  }
  return {draw,resize(){canvas.width=canvas.clientWidth;canvas.height=canvas.clientHeight}};
}
