// Playback only. The solver and all recorded results stay in the Python project.
(function () {
  "use strict";
  const D = window.TRAY;
  const $ = id => document.getElementById(id);
  const path = $("pathSelect"), speed = $("speedSelect"), slider = $("wpSlider");
  const play = $("playBtn"), sound = $("soundBtn");
  const threshold = D.limit;
  const view = workstation($("armCanvas"),D.arm);
  // A return has the same duration as its outward move.
  for(const run of Object.values(D.speeds)){
    let start=0;
    const starts=run.releases.map(release=>{
      const first=start;
      start+=2*(release-first);
      return first;
    });
    for(const method of ["PSO","SA"]){
      Object.assign(run[method],{method,starts,slots:D.slots,dt:D.dt,desired:run.desired,releases:run.releases});
    }
  }
  const animation=createMotion(D);
  createCharts(D,animation);
  const story = createStory(D,animation);
  createSwarm(D,D.swarm,animation);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const mobile = matchMedia("(max-width: 950px)");
  const clips = [new Audio("pick.wav"), new Audio("place.wav")];
  let audio, motor, volume, enabled=false;
  let anim, index=0, elapsed=0, lastTime, visible=true, first=0, end=0;
  let playing=!reduce.matches, tourTimer=null, tourFrame;
  const mm = v => v.toFixed(3)+" mm";

  // Recorded jaw clicks, plus a quiet motor tone driven by the exported joint speeds.
  function silence(){
    clips.forEach(clip=>clip.pause());
    if(volume) volume.gain.setTargetAtTime(0,audio.currentTime,.015);
  }
  function effect(i){
    if(!enabled || !visible || document.hidden) return;
    const clip=clips[i];
    clip.volume=.6;
    clip.currentTime=0;
    clip.play().catch(()=>{});
  }
  function setSound(value){
    enabled=value;
    if(enabled) {
      if(!audio && window.AudioContext) {
        audio=new AudioContext();
        motor=audio.createOscillator();
        volume=audio.createGain();
        volume.gain.value=0;
        motor.type="triangle";
        motor.connect(volume).connect(audio.destination);
        motor.start();
      }
      audio?.resume().catch(()=>{});
      effect(0);
    } else silence();
    sound.setAttribute("aria-pressed",String(enabled));
    sound.querySelector("span").textContent=enabled?"Sound on":"Sound off";
  }
  function drive(){
    if(!enabled || !volume) return;
    const ratio=Math.max(...anim.thetas[index].map((v,i)=>Math.abs(v-anim.thetas[Math.max(0,index-1)][i])*180/Math.PI/anim.dt/D.arm.vel_max_deg[i]));
    const gain=playing && visible && !document.hidden ? Math.min(1,ratio)*.035 : 0;
    volume.gain.setTargetAtTime(gain,audio.currentTime,.045);
    motor.frequency.setTargetAtTime(122+ratio*210,audio.currentTime,.06);
  }
  function setPlay(value){
    playing=value;
    lastTime=undefined;
    play.textContent=playing?"Pause":"Play";
    if(!playing) silence();
  }
  function render(){
    const error=anim.errors[index], ok=error<=threshold;
    const slot=anim.starts.findLastIndex(i=>i<=index);
    slider.value=index;
    $("errNow").textContent=mm(error);
    $("timeLabel").textContent=((index-first)*anim.dt).toFixed(2)+" s";
    slider.setAttribute("aria-valuetext",$("timeLabel").textContent);
    $("verdict").textContent=ok?"PASS":"FAIL";
    $("verdict").className=ok?"pass":"fail";
    $("takeAway").textContent=(ok?"Within ":"Above ")+threshold+" mm at this sample";
    const count=anim.releases.filter(r=>r<=index).length;
    const phase=index===end && count===9?"Complete":index>=anim.releases[slot]?"Return":index===anim.starts[slot]?"Pick":"Transfer";
    $("stageStatus").textContent="P"+(slot+1)+" · "+phase+" · "+count+"/9";
    if(visible) view.render(index);
    drive();
  }
  function load(){
    anim=D.speeds[speed.value].PSO;
    const slot=Number(path.value);
    first=slot<0?0:anim.starts[slot];
    end=slot<0?anim.thetas.length-1:(anim.starts[slot+1]??anim.thetas.length)-1;
    index=first;elapsed=0;lastTime=undefined;
    silence();
    slider.min=first;slider.max=end;
    $("duration").textContent=((end-first)*anim.dt).toFixed(2)+" s";
    view.load(anim,true);
    render();
  }
  function tick(time){
    if(playing && animation.running && !document.hidden && visible) {
      const seconds=lastTime===undefined?0:(time-lastTime)/1000;
      elapsed+=seconds;
      const cycle=(end-first+1)*anim.dt;
      const next=Math.min(end,first+Math.floor((elapsed%cycle)/anim.dt));
      if(next!==index) {
        if(next<index || anim.starts.some(i=>index<i && i<=next)) effect(0);
        else if(anim.releases.some(i=>index<i && i<=next)) effect(1);
        index=next;render();
      }
    }
    lastTime=time;
    requestAnimationFrame(tick);
  }

  function toggleTeam(expanded){
    $("team").hidden=!expanded;
    $("teamBtn").setAttribute("aria-expanded",String(expanded));
  }
  animation.onToggle(running=>{
    if(!running)silence();
    setPlay(running);
    if(!running)stopTour();
  });
  const opening=createOpening(D,animation);
  const factory=factoryView($("factory"));
  const menu=$("menu"), links=[...menu.querySelectorAll("a")];
  const chapters=[...document.querySelectorAll("main>section")];
  let queued=false;
  function scrollScene(){
    queued=false;
    const h=$("top").offsetHeight;
    const section=chapters.filter(node=>node.getBoundingClientRect().top<h+innerHeight*.36).at(-1)||chapters[0];
    const active=({intro:"workstation",objectives:"workstation",pso:"swarm",optima:"decision"})[section.id]||section.id;
    links.forEach(a=>{
      if(a.hash==="#"+active)a.setAttribute("aria-current","location");
      else a.removeAttribute("aria-current");
    });
    const before=opening.offset();
    const t=Math.max(0,scrollY-before)/Math.max(1,document.documentElement.scrollHeight-innerHeight-before);
    document.documentElement.style.setProperty("--read",100*t+"%");
    $("intro").style.setProperty("--scroll",reduce.matches?0:animation.introScroll());
    if(!animation.covered)factory.draw(reduce.matches?0:t*10);
  }
  function queue(){
    if(!queued)requestAnimationFrame(scrollScene);
    queued=true;
  }
  function menuOpen(value){
    $("menuBtn").setAttribute("aria-expanded",value);
    menu.classList.toggle("open",value);
  }
  $("menuBtn").onclick=()=>menuOpen(!menu.classList.contains("open"));
  document.addEventListener("click",e=>{if(!e.target.closest("#menuBtn"))menuOpen(false)});
  window.addEventListener("scroll",queue,{passive:true});
  window.addEventListener("resize",()=>{factory.resize();queue()});
  factory.resize();queue();
  function stopTour(){
    if(tourTimer===null)return;
    clearTimeout(tourTimer);
    cancelAnimationFrame(tourFrame);
    tourTimer=null;
    $("playAll").textContent="Play all";
  }
  function glide(top,duration){
    const from=scrollY, distance=top-from, started=performance.now();
    const scrollFrame=now=>{
      const t=Math.min(1,(now-started)/duration);
      window.scrollTo({top:from+distance*t*t*(3-2*t),behavior:"instant"});
      if(t<1) tourFrame=requestAnimationFrame(scrollFrame);
    };
    cancelAnimationFrame(tourFrame);
    tourFrame=requestAnimationFrame(scrollFrame);
  }
  const FLIGHT=11000;
  $("fly").onclick=e=>{e.preventDefault();glide(opening.offset(),FLIGHT*(1-scrollY/Math.max(1,opening.offset())));};
  $("playAll").onclick=()=>{
    if(tourTimer!==null) return stopTour();
    const sections=["intro","workstation","objectives",.07,.50,.98,"swarm","pso","compare","paths","values","why","decision","optima","scope"];
    animation.set(true);setPlay(true);
    let step=0;
    $("playAll").textContent="Stop tour";
    function advance(){
      if(step===sections.length) return stopTour();
      const section=sections[step++];
      const behavior=reduce.matches?"instant":"smooth";
      const flying=section==="intro" && opening.offset()>0;
      if(flying){
        window.scrollTo({top:0,behavior:"instant"});
        glide(opening.offset(),FLIGHT);
      } else if(typeof section==="number" && !reduce.matches) glide(story.chapterY(section),2800);
      else if(typeof section==="number") window.scrollTo({top:story.chapterY(section),behavior});
      else $(section).scrollIntoView({behavior,block:section==="values"?"center":"start"});
      if(section==="compare" && !reduce.matches) {
        story.restart();
      }
      tourTimer=setTimeout(advance,flying?FLIGHT+6500:section==="swarm"?13500:typeof section==="number"?5900:8000);
    }
    advance();
  };
  window.addEventListener("wheel",()=>{cancelAnimationFrame(tourFrame);stopTour()},{passive:true});
  window.addEventListener("touchstart",()=>cancelAnimationFrame(tourFrame),{passive:true});
  document.addEventListener("pointerdown",e=>{if(!e.target.closest("#playAll"))stopTour();});
  document.addEventListener("keydown",e=>{
    if(["Escape","PageDown","PageUp","Home","End","ArrowDown","ArrowUp"].includes(e.key)){cancelAnimationFrame(tourFrame);stopTour();}
    if(e.key==="Escape")menuOpen(false);
    if(e.target.closest("input,button,select,a"))return;
    if(e.code==="Space" && !$("workstation").matches(":focus-within") && !visible){
      e.preventDefault();animation.set(!animation.running);return;
    }
    if(e.code==="Space"){e.preventDefault();play.click();}
    if(e.key.toLowerCase()==="r") view.reset();
    if(/^[1-4]$/.test(e.key)) view.preset(Number(e.key));
  });
  document.addEventListener("visibilitychange",()=>{
    lastTime=undefined;
    if(document.hidden){silence();stopTour();}
  });
  reduce.addEventListener("change",e=>{if(e.matches) setPlay(false);});
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    lastTime=undefined;
    if(!visible)silence();
    else if(anim)render();
  }).observe($("workstation"));

  const headerObserver=new ResizeObserver(()=>{
    const height=$("top").offsetHeight;

    document.documentElement.style.setProperty("--nav",height+"px");
    document.documentElement.style.setProperty("--top-height",height+"px");
  });
  headerObserver.observe($("top"));


  document.fonts.ready.then(()=>view.resize());
  mobile.addEventListener("change",()=>toggleTeam(!mobile.matches));
  $("teamBtn").onclick=()=>toggleTeam($("team").hidden);
  sound.onclick=()=>setSound(!enabled);
  play.onclick=()=>animation.running?setPlay(!playing):animation.set(true);
  $("resetView").onclick=view.reset;
  path.onchange=load;
  speed.onchange=load;
  $("baselineBtn").onclick=()=>{path.value=-1;load();animation.set(true);setPlay(true)};
  $("stressBtn").onclick=()=>{speed.value=400;load();animation.set(true);setPlay(true)};
  slider.oninput=()=>{
    setPlay(false);
    index=Number(slider.value);
    elapsed=(index-first)*anim.dt;
    render();
  };
  $("hz").textContent=D.arm.control_hz+" Hz";
  toggleTeam(!mobile.matches);
  path.add(new Option("Full tray · P1–P9",-1));
  D.slots.forEach((p,i)=>path.add(new Option("P"+(i+1)+" · "+p.slice(0,2).join(", ")+" mm",i)));
  for(const [rate,row] of Object.entries(D.speeds))speed.add(new Option(row.PSO.summary.level+" · "+rate+" mm/s",rate));
  speed.value=200;
  load();
  setPlay(playing);
  requestAnimationFrame(tick);
})();
