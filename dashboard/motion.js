// Chapter loops share one pause control. Hide expensive draws when a canvas is off screen.
function createMotion(data){
  const $=id=>document.getElementById(id);
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const listeners=[];
  const control=$("motionBtn");
  let running=!reduced.matches;
  function set(value){
    if(running===value && listeners.length)return;
    running=value;
    document.body.classList.toggle("paused",!value);
    control.title=value?"Pause animations":"Resume animations";
    control.setAttribute("aria-label",control.title);
    for(const notify of listeners)notify(value);
  }
  control.onclick=()=>set(!running);
  reduced.addEventListener("change",()=>set(!reduced.matches));
  set(running);

  const opening=workstation($("heroArm"),data.arm,"hero");
  const run=data.speeds[200].PSO;
  opening.load(run,true);
  const valley=$("valleys");
  const length=valley.getTotalLength();
  function atX(x){
    let a=0,b=length;
    for(let i=0;i<16;i++){
      const mid=(a+b)/2;
      if(valley.getPointAtLength(mid).x<x)a=mid;else b=mid;
    }
    return a;
  }
  const local=atX(125), crest=atX(223), global=atX(337);
  function place(id,d){
    const p=valley.getPointAtLength(d);
    $(id).setAttribute("cx",p.x);
    $(id).setAttribute("cy",p.y);
  }
  function landscape(t){
    // Two starting regions of an illustrative error surface, not experimental runs.
    const u=Math.min(1,t%5/3.5);
    const ease=1-(1-u)**3;
    place("localDot",local*ease);
    place("globalDot",crest+(global-crest)*ease);
  }
  let heroVisible=true, landscapeVisible=false, elapsed=0, previous=0;
  // Shared with the scroll opening, so both renderers show the same instant.
  function pose(){
    return {elapsed,frame:Math.floor(elapsed/run.dt)%(run.thetas.length-1),
      yaw:-1.1+.20*Math.sin(elapsed*.41),pitch:.34+.05*Math.sin(elapsed*.29)};
  }
  function draw(now){
    if(previous && running && !document.hidden)elapsed+=Math.max(0,now-previous)/1000;
    previous=now;
    if(heroVisible && !api.covered){
      const scroll=reduced.matches?0:introScroll();
      const {yaw,pitch,frame}=pose();
      opening.focus(null,1,yaw+scroll*.48,pitch+scroll*.18);
      opening.render(frame);
    }
    if(landscapeVisible)landscape(elapsed);
    if(running && (heroVisible||landscapeVisible))frameId=requestAnimationFrame(draw);
  }
  let frameId;
  // How far the page has moved past the pinned opening, from 0 to 1.
  function introScroll(){
    const extra=$("approach").offsetHeight-$("intro").offsetHeight;
    return Math.min(1,Math.max(0,(scrollY-extra)/$("intro").offsetHeight));
  }
  const api={get running(){return running}, set, onToggle(fn){listeners.push(fn)}, pose, introScroll, covered:false};
  function refresh(){
    cancelAnimationFrame(frameId);previous=0;draw(performance.now());
  }
  const visibility=new IntersectionObserver(entries=>{
    for(const e of entries){
      if(e.target.id==="intro")heroVisible=e.isIntersecting;
      else landscapeVisible=e.isIntersecting;
    }
    refresh();
  });
  visibility.observe($("intro"));
  visibility.observe($("optima"));
  document.addEventListener("visibilitychange",refresh);
  listeners.push(refresh);
  refresh();
  return api;
}

// Two views of the same first target. PSO shares information. The highlighted SA chain never does.
function searchPair(record){
  const $=id=>document.getElementById(id);
  const target=record.target, swarm=record.frames, chains=record.sa;
  const last=swarm.length-1, count=swarm[0].costs.length;
  const mix=(a,b,u)=>a.map((v,i)=>v+(b[i]-v)*u);
  const extent=Math.max(...swarm.concat(chains).flatMap(f=>f.costs));
  const best=[];
  let champion={error:Infinity};
  swarm.forEach(frame=>{
    frame.costs.forEach((error,i)=>{
      if(error<champion.error)champion={error,point:frame.positions[i]};
    });
    best.push(champion);
  });
  function render(id,frames,n,u,chain){
    const pso=id==="pso", canvas=$(id+"Search");
    const ctx=canvas.getContext("2d"),w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const ratio=Math.min(devicePixelRatio,2);
    if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
      canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    }
    ctx.setTransform(ratio,0,0,ratio,0,0);
    ctx.clearRect(0,0,w,h);
    const accent=pso?"#cefa65":"#ffbe91",white="#f6fff9";
    const yaw=-.48, pitch=.56;
    const scale=Math.min(w,h)*.54/extent;
    const project=point=>{
      const [x,y,z]=point.map((v,i)=>v-target[i]);
      return [w/2+(x*Math.cos(yaw)-y*Math.sin(yaw))*scale,
        h/2+((x*Math.sin(yaw)+y*Math.cos(yaw))*Math.sin(pitch)-Math.cos(pitch)*z)*scale];
    };
    function line(a,b,color,width=1){
      ctx.beginPath();ctx.moveTo(...project(a));ctx.lineTo(...project(b));
      ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
    }
    const offset=(x,y)=>[target[0]+x,target[1]+y,target[2]];
    for(let i=-3;i<=3;i++){
      line(offset(i*.5,-1.5),offset(i*.5,1.5),"#b2ded432");
      line(offset(-1.5,i*.5),offset(1.5,i*.5),"#b2ded432");
    }
    const now=frames[n], next=frames[Math.min(n+1,frames.length-1)];
    const indices=pso?now.positions.map((_,i)=>i):[chain];
    for(const j of indices){
      for(let k=pso?Math.max(n-2,0):0;k<n;k++){
        line(frames[k].positions[j],frames[k+1].positions[j],pso?"#c9edaa53":"#ffbe91c9",pso?1:2);
      }
      const point=mix(now.positions[j],next.positions[j],u);
      line(now.positions[j],point,accent,1.6);
      if(!pso && n<last && !next.accepted[j]){
        const trial=next.trials[j];
        ctx.setLineDash([3,4]);line(point,trial,"#ffbe9199");ctx.setLineDash([]);
        const [tx,ty]=project(trial);
        ctx.beginPath();ctx.moveTo(tx-4,ty-4);ctx.lineTo(tx+4,ty+4);ctx.moveTo(tx+4,ty-4);ctx.lineTo(tx-4,ty+4);
        ctx.strokeStyle=white;ctx.stroke();
      }
      ctx.beginPath();ctx.arc(...project(point),pso?3.1:5.8,0,2*Math.PI);
      ctx.fillStyle=accent;ctx.fill();
    }
    searchMarkers(ctx,[w/2,h/2],pso?project(best[n].point):null,true);
    $(id+"Tag").textContent=pso?count+" particles":"Chain "+(chain+1)+" / "+count;
    $(id+"Round").textContent=pso?"Best "+best[n].error.toFixed(3)+" mm":
      (n===last?"End of search":next.accepted[chain]?"Accept move":"Reject move");
  }
  function draw(seconds){
    const cycle=10;
    const round=Math.min(last,(seconds%cycle)*last/8.6),n=Math.floor(round),u=round-n;
    const chain=Math.floor(seconds/cycle)%count;
    render("pso",swarm,n,u*u*(3-2*u),chain);
    render("sa",chains,n,u*u*(3-2*u),chain);
  }
  return {draw};
}


// Wide cyan sights remain visible when the gold best pose lands inside the target.
function searchMarkers(ctx, target, best, small=false){
  ctx.save();
  ctx.translate(...target);
  if(small)ctx.scale(.75,.75);
  ctx.beginPath();
  for(let i=0;i<4;i++){
    ctx.moveTo(11,0);ctx.lineTo(22,0);
    ctx.moveTo(15*Math.cos(.24),15*Math.sin(.24));ctx.arc(0,0,15,.24,Math.PI/2-.24);
    ctx.rotate(Math.PI/2);
  }
  ctx.lineCap="round";ctx.strokeStyle="#032332";ctx.lineWidth=5.5;ctx.stroke();
  ctx.strokeStyle="#5deaff";ctx.lineWidth=2.6;ctx.stroke();
  ctx.restore();
  if(!best)return;
  ctx.save();ctx.translate(...best);
  ctx.beginPath();
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5-Math.PI/2;
    const r=(i%2?5.8:13)*(small ? .78 : 1);
    ctx.lineTo(r*Math.cos(a),r*Math.sin(a));
  }
  ctx.closePath();ctx.lineJoin="round";ctx.strokeStyle="#372605";ctx.lineWidth=3.2;ctx.stroke();
  ctx.fillStyle="#ffd157";ctx.fill();ctx.restore();
}
