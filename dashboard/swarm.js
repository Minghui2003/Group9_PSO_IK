// The solver ranks particles by Euclidean distance. Display distance to the target in mm.
function createSwarm(data, replay, animation) {
  const $=id=>document.getElementById(id);
  const canvas=$("cloud"),ctx=canvas.getContext("2d");
  const slider=$("swarmSlider"), select=$("particle"), play=$("swarmPlay");
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const frames=replay.frames, target=replay.target;
  const last=frames.length-1, count=frames[0].positions.length, pace=6500/last;
  const distance=p=>Math.hypot(...p.map((v,j)=>v-target[j]));
  const best=[], personal=[];
  // Preserve historical bests even if a particle moves away again.
  for(const [i,frame] of frames.entries()){
    const memory=frame.costs.map((cost,j)=>{
      const prev=personal[i-1]?.[j];
      return !prev || cost<prev.cost ? {cost,j,i,point:frame.positions[j]} : prev;
    });
    personal.push(memory);
    best.push(memory.reduce((a,b)=>a.cost<=b.cost?a:b));
  }
  $("searchHeading").textContent="How do "+count+" particles find one point?";
  for(let i=0;i<count;i++)select.add(new Option("Particle "+(i+1),i));
  select.value=best[last].j;
  slider.max=last;
  let index=0, yaw=-.6, pitch=.45, playing=false, visible=false, enabled=animation.running;
  let playingId, previous=0;
  const unit=n=>n.toFixed(5)+" mm";
  const css=name=>getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  let markers=[],pressed=null;
  const lerp=(a,b,t)=>a+(b-a)*t;
  const palette=()=>({ink:css("--ink"),soft:css("--soft"),grey:css("--grey"),grid:css("--rule"),accent:css("--accent"),paper:css("--paper")});

  function draw(progress=0){
    if(typeof progress!=="number")progress=0;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w || !h)return;
    const dpr=Math.min(devicePixelRatio,2);
    if(canvas.width!==Math.round(w*dpr) || canvas.height!==Math.round(h*dpr)){
      canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    }
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,w,h);
    ctx.lineCap="round";
    // Ease the dots between recorded positions. The readings remain on the sampled round.
    const c=palette(),j=Number(select.value);
    const cloud=frames[index].positions.map((p,k)=>p.map((v,axis)=>
      lerp(v,frames[Math.min(last,index+1)].positions[k][axis],progress)));
    const chosen=cloud[j];
    // Keep all recent waypoints in frame as the search narrows. Scale is labelled.
    const first=Math.max(0,index-5);
    const trail=frames.slice(first,index+1);
    let extent=Math.max(distance(best[index].point),distance(personal[index][j].point));
    for(const frame of trail) for(const point of frame.positions) extent=Math.max(extent,distance(point));
    const scale=Math.min(w,h)*.408/Math.max(extent,1e-6);
    const sx=Math.cos(yaw),sy=Math.sin(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
    function project([x,y,z]){
      x-=target[0];y-=target[1];z-=target[2];
      const depth=x*sy+y*sx;
      return [w/2+(x*sx-y*sy)*scale,h/2+(sp*depth-cp*z)*scale,cp*depth+sp*z];
    }
    function line(a,b,color,width=1,opacity=1){
      ctx.globalAlpha=opacity;ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();ctx.globalAlpha=1;
    }
    function dot(point,size,color){
      ctx.beginPath();ctx.arc(point[0],point[1],size,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
    }
    const offset=(x,y,z)=>project([target[0]+x,target[1]+y,target[2]+z]);
    const step=10**Math.floor(Math.log10(extent*.53));
    const gap=step*(extent/step>=12?5:extent/step>=6?2:1);
    const reach=gap*Math.max(1,Math.round(extent/gap*.68));
    for(let tick=-reach;tick<reach+gap*.1;tick+=gap){
      line(offset(tick,-reach,0),offset(tick,reach,0),c.grid);
      line(offset(-reach,tick,0),offset(reach,tick,0),c.grid);
    }
    ctx.font="600 "+(w<510?13:16)+"px Barlow";
    ctx.fillStyle=c.soft;ctx.textAlign="center";ctx.textBaseline="middle";
    const axis=reach*1.14;
    [[axis,0,0],[0,axis,0],[0,0,axis]].forEach((p,k)=>{
      const a=offset(...p);
      line(project(target),a,c.grey,1.4);
      const b=offset(...p.map(value=>value*1.12));
      ctx.fillText(["X","Y","Z"][k]+" (mm)",Math.max(30,Math.min(w-30,b[0])),Math.max(16,Math.min(h-15,b[1])));
    });
    const order=cloud.map((p,k)=>({p:project(p),k})).sort((a,b)=>a.p[2]-b.p[2]);
    markers=order;
    for(const {k} of order){
      if(!validTrail(k))continue;
      if(progress)line(project(frames[index].positions[k]),project(cloud[k]),k===j?c.accent:c.grey,k===j?2.8:1.2,.6);
      for(let t=1;t<trail.length;t++){
        const a=project(trail[t-1].positions[k]),b=project(trail[t].positions[k]);
        line(a,b,k===j?c.accent:c.grey,k===j?2.8:1.2,lerp(.10,k===j?1:.58,t/(trail.length-1)));
      }
    }
    function validTrail(k){return k===j || $("allTrails").checked;}
    for(const {p,k} of order) if(k!==j) {
      dot(p,4.4,c.paper);dot(p,3.4,c.soft);
    }
    const center=project(target);
    const optimum=project(best[index].point);
    const selected=project(chosen);
    dot(selected,8,c.paper);dot(selected,6.2,c.accent);
    searchMarkers(ctx,center,optimum);
    // If the selected particle is also the best, keep its green centre visible.
    if(Math.hypot(selected[0]-optimum[0],selected[1]-optimum[1])<7){
      dot(selected,4.7,c.paper);dot(selected,3.5,c.accent);
    }
    const [px,py]=project(chosen);
    const side=px>w*.72?-1:1;
    const rise=py<h*.28?1:-1;
    const labelX=px+side*28, labelY=py+rise*27;
    line([px+side*16,py+rise*16],[labelX,labelY],c.accent,1.6);
    ctx.textAlign=side===1?"left":"right";
    ctx.lineWidth=5;ctx.strokeStyle=c.paper;
    ctx.strokeText("P"+(j+1),labelX+side*4,labelY);
    ctx.fillStyle=c.accent;
    ctx.fillText("P"+(j+1),labelX+side*4,labelY);
    ctx.fillStyle=c.soft;ctx.textAlign="left";
    ctx.fillText("Grid spacing "+Number(gap.toPrecision(3))+" mm",5,h-14);
    ctx.fillText("Drag to rotate",5,16);
  }
  function display(i){
    index=i;
    slider.value=i;
    const j=Number(select.value),frame=frames[index];
    $("swarmCount").textContent="Iteration "+index+" / "+last;
    $("angleGuess").textContent=frame.angles[j].map((a,k)=>"θ"+(k+1)+" "+(a*180/Math.PI).toFixed(1)+"°").join("  ·  ");
    $("particleNow").textContent=unit(distance(frame.positions[j]));
    $("personal").textContent=unit(distance(personal[i][j].point));
    $("global").textContent=unit(distance(best[i].point));
    $("searchNote").textContent="Best · Particle "+(best[i].j+1)+" at round "+best[i].i+" · Grid adjusts to fit.";
    draw();
  }
  function stop(){
    playing=false;
    cancelAnimationFrame(playingId);
    play.textContent=index===last?"Replay":"Play";
  }
  function animate(now){
    if(!playing)return;
    if(index===last){
      if(now-previous>=1800){previous=now;display(0)}
    }else if(now-previous>=pace){
      previous=now;
      display(index+1);

    }else if(!reduced.matches){
      const t=Math.min(1,(now-previous)/pace);
      draw(t*t*(3-2*t));
    }
    playingId=requestAnimationFrame(animate);
  }
  function start(){
    if(playing)return;
    if(index===last) display(0);
    playing=true;
    play.textContent="Pause";
    previous=performance.now();
    playingId=requestAnimationFrame(animate);
  }
  function sync(){
    if(enabled && visible && !document.hidden)start();
    else stop();
  }
  animation.onToggle(value=>{enabled=value;sync()});
  play.onclick=()=>{
    if(!animation.running)return animation.set(true);
    enabled=!playing;sync();
  };
  $("swarmStart").onclick=()=>{enabled=true;animation.set(true);stop();display(0);start();};
  slider.oninput=()=>{enabled=false;display(+slider.value);stop();};
  select.onchange=()=>display(index);
  $("allTrails").onchange=()=>draw();
  $("swarmReset").onclick=()=>{yaw=-.6;pitch=.45;draw();};
  function rotate(x,y){
    yaw+=x*.008;pitch=Math.max(-1.35,Math.min(1.35,pitch+y*.008));draw();
  }
  canvas.onpointerdown=e=>{
    pressed=[e.offsetX,e.offsetY];
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointerup=e=>{
    if(!pressed || Math.hypot(pressed[0]-e.offsetX,pressed[1]-e.offsetY)>5)return;
    const nearest=markers.map(({p,k})=>({k,d:Math.hypot(p[0]-e.offsetX,p[1]-e.offsetY)})).sort((a,b)=>a.d-b.d)[0];
    if(nearest?.d<15){select.value=nearest.k;display(index);}
  };
  canvas.onpointercancel=()=>{pressed=null;};
  canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))rotate(e.movementX,e.movementY);};
  canvas.onkeydown=e=>{
    if(!e.key.startsWith("Arrow"))return;
    e.preventDefault();
    rotate(({ArrowLeft:-14,ArrowRight:14})[e.key]||0,({ArrowUp:14,ArrowDown:-14})[e.key]||0);
  };
  new ResizeObserver(draw).observe(canvas);
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    sync();
  }).observe(canvas);
  document.addEventListener("visibilitychange",sync);
  display(0);
  return {draw};
}
