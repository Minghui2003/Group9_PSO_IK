// Every scene replays recorded frames. Scroll controls the camera and sample, not the solver.
function createStory(data,animation) {
  const $ = id=>document.getElementById(id);
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const transfer = data.speeds[200].PSO;
  const steps = [...document.querySelectorAll(".steps button")];
  const pages = [...document.querySelectorAll(".narration article")];
  const clamp = n=>Math.max(0,Math.min(1,n));
  const smooth = n=>n*n*(3-2*n);
  const limit=data.limit;
  const job=$("story"), pinned=job.firstElementChild;
  let film, step=-1, scrollQueued=false;

  $("landing").textContent=transfer.errors[transfer.releases[0]].toFixed(4)+" mm from the target.";
  $("landingNote").textContent="At 200 mm/s, the chip reaches P1 within the "+limit+" mm target.";
  const words=$("brief").textContent.split(" ").map(word=>{
    const span=document.createElement("span");
    span.textContent=word+" ";
    return span;
  });
  $("brief").replaceChildren(...words);
  for(const name of ["Base","Shoulder","Elbow"]) {
    const row=document.createElement("div");
    row.innerHTML="<dt>"+name+"</dt><dd></dd>";
    $("angles").append(row);
  }
  const angles=[...$("angles").querySelectorAll("dd")];
  function chapterY(fraction) {
    return job.offsetTop-$("top").offsetHeight+(job.offsetHeight-pinned.offsetHeight)*fraction;
  }
  steps.forEach((b,i)=>b.onclick=()=>window.scrollTo({
    top:chapterY([.08,.48,.95][i]),behavior:motion.matches?"instant":"smooth"
  }));
  function ensureFilm() {
    if(!film) {
      film=workstation($("transferView"),data.arm,"story");
      film.load(transfer,true);
    }
  }
  function show(p) {
    ensureFilm();
    const n=p<.27?0:p<.81?1:2;
    if(n!==step) {
      step=n;
      steps.forEach((b,i)=>{
        pages[i].hidden=i!==n;
        b.setAttribute("aria-pressed",i===n);
      });
    }
    if(n===0) words.forEach((word,i)=>word.classList.toggle("read",motion.matches || i<words.length*(p/.22+.08)));
    const progress=motion.matches?[0,.55,1][n]:smooth(clamp((p-.2)/.61));
    const i=Math.round(progress*transfer.releases[0]);
    const chip=transfer.desired[i];
    const focus=motion.matches?1:1.22+1.48*(1-smooth(clamp(p/.32)))+1.95*smooth(clamp((p-.62)/.32));
    film.focus(chip,focus,motion.matches?-.8:-1.17+.66*p,.42+.32*progress);
    film.render(i);
    angles.forEach((el,j)=>el.textContent=(transfer.thetas[i][j]*180/Math.PI).toFixed(1)+"°");
    $("sampleTime").textContent="Straight line · 200 mm/s · "+(i*transfer.dt).toFixed(2)+" s";
  }

  // Use the transfer renderer again for the final overhead shot.
  let closingVisible=false;
  function closingFrame(){
    if(!closingVisible)return;
    ensureFilm();
    const end=transfer.thetas.length-1;
    const source=$("transferView"), dest=$("finishView");
    const t=motion.matches?1:smooth(clamp(1-$("scope").getBoundingClientRect().top/innerHeight));
    const framing={tray:true,span:245-58*t,aspect:dest.clientWidth/dest.clientHeight};
    film.focus(transfer.slots[4],framing,-.97-.4*t,.7+.6*t);
    film.render(end);
    const scale=Math.min(devicePixelRatio,2);
    if(dest.width!==Math.floor(dest.clientWidth*scale))dest.width=dest.clientWidth*scale;
    if(dest.height!==Math.floor(dest.clientHeight*scale))dest.height=dest.clientHeight*scale;
    if(!source.width || !source.height)return;
    const ratio=Math.max(dest.width/source.width,dest.height/source.height);
    const w=source.width*ratio,h=source.height*ratio;
    const ctx=dest.getContext("2d");
    ctx.clearRect(0,0,dest.width,dest.height);
    ctx.drawImage(source,(dest.width-w)/2,(dest.height-h)/2,w,h);
  }
  new IntersectionObserver(([entry])=>{
    closingVisible=entry.isIntersecting;
    closingFrame();
  }).observe($("scope"));
  window.addEventListener("resize",closingFrame);

  // Same seed, same clock and the same measurement scale on both sides.
  const slider=$("pairSlider"), speed=$("pairSpeed"), play=$("playPair");
  const methods=["PSO","SA"];
  const searches=searchPair(data.swarm);
  let searchTime=0;
  let views, run, peak, time=0, playing=false, visible=false, last, request;
  let paused=motion.matches;
  for(const [rate,d] of Object.entries(data.speeds))speed.add(new Option(d.PSO.summary.level+" · "+rate+" mm/s",rate));
  speed.value=400;
  function load(){
    run=data.speeds[speed.value];
    slider.max=run.desired.length-1;
    time=0;last=null;searchTime=0;
    const gap=run.PSO.errors.map((e,i)=>Math.abs(e-run.SA.errors[i]));
    peak=gap.indexOf(Math.max(...gap));
    if(views)views.forEach((v,k)=>v.load(run[methods[k]],true));
    drawPair();
  }
  function trace(canvas,errors,frame,color){
    const ctx=canvas.getContext("2d"), w=canvas.clientWidth,h=canvas.clientHeight;
    const scale=Math.min(devicePixelRatio,2);
    if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)){
      canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
    }
    ctx.setTransform(scale,0,0,scale,0,0);
    ctx.clearRect(0,0,w,h);
    const x=i=>4+(w-8)*i/(errors.length-1), y=e=>h-21-e*(h-41)/.5;
    ctx.textAlign="left";ctx.fillStyle="#dee9e1";ctx.font="600 14px Barlow";
    ctx.fillText("0.5 mm",4,15);ctx.fillText("0 s",4,h-3);
    ctx.textAlign="right";ctx.fillText(((errors.length-1)*data.dt).toFixed(2)+" s",w-4,h-3);
    ctx.strokeStyle="#65736b";ctx.lineWidth=1;
    for(const n of [0,.5]){ctx.beginPath();ctx.moveTo(4,y(n));ctx.lineTo(w-4,y(n));ctx.stroke()}
    ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=1.6;
    for(let i=0;i<=frame;i++)ctx.lineTo(x(i),y(errors[i]));
    ctx.stroke();ctx.fillStyle=color;
    ctx.beginPath();ctx.arc(x(frame),y(errors[frame]),3.7,0,Math.PI*2);ctx.fill();
  }
  function drawPair(){
    if(!views)return;
    const i=Math.min(+slider.max,Math.round(time/data.dt));
    slider.value=i;
    searches.draw(searchTime);
    const t=(i*data.dt).toFixed(2)+" s";
    $("pairTime").textContent=t;
    slider.setAttribute("aria-valuetext",t);
    methods.forEach((method,k)=>{
      const id=method.toLowerCase();
      views[k].render(i);
      $(id+"Now").textContent=run[method].errors[i].toFixed(4)+" mm";
      trace($(id+"Trace"),run[method].errors,i,k?"#ffbe91":"#cefa65");
    });
    const gap=Math.abs(run.PSO.errors[i]-run.SA.errors[i]);
    $("pairNote").textContent=(i===peak?"Largest gap":"Error gap")+" · "+gap.toFixed(4)+" mm at "+t+" · "+run.releases.filter(j=>i>=j).length+" of 9 placed";
  }
  function advance(now){
    if(!playing)return;
    if(last!=null){
      time+=(now-last)*Number($("playRate").value)/1000;
      searchTime+=(now-last)/1000;
    }
    last=now;
    if(time>(+slider.max+1)*data.dt)time=0;
    drawPair();
    request=requestAnimationFrame(advance);
  }
  function setPlay(value){
    paused=!value;playing=visible && value;
    cancelAnimationFrame(request);last=null;
    play.textContent=playing?"Pause":"Play both";
    if(playing)request=requestAnimationFrame(advance);
  }
  function restart(){time=0;searchTime=0;setPlay(true);drawPair()}
  speed.onchange=load;
  animation.onToggle(setPlay);
  play.onclick=()=>animation.running?setPlay(!playing):animation.set(true);
  $("peak").onclick=()=>{setPlay(false);time=peak*data.dt;drawPair()};
  slider.oninput=()=>{setPlay(false);time=+slider.value*data.dt;drawPair()};
  load();
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    if(visible && !views){
      views=methods.map(method=>{
        const view=workstation($(method.toLowerCase()+"View"),data.arm,"compare");
        view.load(run[method],true);
        view.focus(null,1,-.92,.41);
        return view;
      });
      drawPair();
    }
    setPlay(!paused);
  }).observe($("compare"));
  window.addEventListener("resize",drawPair);
  document.addEventListener("visibilitychange",()=>{last=null});
  motion.addEventListener("change",()=>{if(motion.matches)setPlay(false)});
  window.addEventListener("scroll",()=>$("tooltip").hidden=true,{passive:true});
  for(const method of methods){
    const chart=$(method.toLowerCase()+"Trace");
    chart.onpointermove=e=>{
      const i=Math.min(+slider.value,Math.round(clamp((e.offsetX-4)/(chart.clientWidth-8))*slider.max));
      const tip=$("tooltip");
      tip.textContent=method+" · "+(i*data.dt).toFixed(2)+" s · "+run[method].errors[i].toFixed(6)+" mm";
      tip.hidden=false;
      tip.style.left=Math.min(innerWidth-tip.offsetWidth-8,e.clientX+8)+"px";
      tip.style.top=Math.max(0,e.clientY-55)+"px";
    };
    chart.onpointerleave=()=>$("tooltip").hidden=true;
  }
  function scroll(){
    scrollQueued=false;
    if(closingVisible)closingFrame();
    const rect=job.getBoundingClientRect(),nav=$("top").offsetHeight;
    if(rect.bottom>nav && rect.top<innerHeight) show(clamp((nav-rect.top)/(rect.height-pinned.offsetHeight)));
  }
  function refresh(){
    if(!scrollQueued){scrollQueued=true;requestAnimationFrame(scroll);}
  }
  window.addEventListener("scroll",refresh,{passive:true});
  window.addEventListener("resize",refresh);
  scroll();
  return {chapterY,restart};
}
