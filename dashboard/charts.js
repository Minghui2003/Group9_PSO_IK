// The SVGs are redrawn from the dashboard export on changes of width or path.
function createCharts(data,animation) {
  const $ = id => document.getElementById(id);
  const tip = $("tooltip");
  const runs = data.swarm.convergence;
  const samples = Array.from({length: Math.max(...runs.map(run => run.length))}, (_, i) => {
    const values = runs.map(run => run[i]).filter(Number.isFinite).sort((a,b) => a-b);
    const m = Math.floor(values.length / 2);
    const middle = values.length % 2 ? values[m] : (values[m-1] + values[m]) / 2;
    return {middle, count: values.length};
  });

  function element(parent, kind, attrs, content) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", kind);
    for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
    if (content !== undefined) el.textContent = content;
    parent.append(el);
    return el;
  }

  function plot(id, height, label) {
    const root = $(id);
    const w = root.clientWidth;
    root.replaceChildren();
    const svg = element(root, "svg", {viewBox: "0 0 " + w + " " + height, role:"group", "aria-label":label});
    const text = (x,y,value,anchor="start",style="") => element(svg,"text",{x,y,"text-anchor":anchor,class:style},value);
    const line = (x1,y1,x2,y2,style="grid") => element(svg,"line",{x1,y1,x2,y2,class:style});
    const target = (x,y,anchor) => {
      const t = text(x,y,"1 mm target",anchor,"strong");
      t.setAttribute("style","paint-order:stroke;stroke:var(--surface);stroke-width:6px;stroke-linejoin:round");
    };
    return {w,svg,text,line,target};
  }

  function hide() { tip.hidden = true; }
  function show(value, x, y) {
    tip.textContent = value;
    tip.hidden = false;
    tip.style.left = Math.max(10, Math.min(x+12, innerWidth-tip.offsetWidth-10)) + "px";
    tip.style.top = (y > tip.offsetHeight+24 ? y-tip.offsetHeight-10 : Math.min(innerHeight-tip.offsetHeight-10,y+18)) + "px";
  }
  // A single tab stop per chart. Arrow keys inspect every recorded point.
  function inspect(svg, points, vertical=false) {
    let i = 0;
    svg.setAttribute("tabindex", "0");
    svg.setAttribute("aria-description","Use the arrow keys to inspect exact values.");
    const marker = element(svg,"circle",{r:6,stroke:"var(--ink)","stroke-width":2,fill:"var(--paper)",visibility:"hidden","pointer-events":"none"});
    function display() {
      const p = points[i], rect = svg.getBoundingClientRect();
      marker.setAttribute("cx",p.x);
      marker.setAttribute("cy",p.y);
      marker.setAttribute("visibility","visible");
      show(p.detail,rect.left+p.x,rect.top+p.y);
    }
    function hover(e) {
      const rect = svg.getBoundingClientRect();
      const offset = vertical ? e.clientY-rect.top : e.clientX-rect.left;
      const coord = vertical ? "y" : "x";
      i = points.reduce((best,p,j) => Math.abs(p[coord]-offset)<Math.abs(points[best][coord]-offset) ? j : best,0);
      display();
    }
    const leave = () => { hide(); marker.setAttribute("visibility","hidden"); };
    svg.onpointermove = hover;
    svg.onpointerdown = hover;
    svg.onpointerleave = leave;
    svg.onblur = leave;
    svg.onfocus = e => { if(e.target.matches(":focus-visible")) display(); };
    svg.onkeydown = e => {
      if(e.key==="Escape") return leave();
      if(!e.key.startsWith("Arrow")) return;
      e.preventDefault();
      i = Math.min(points.length-1,Math.max(0,i+(/Right|Down/.test(e.key) ? 1 : -1)));
      display();
    };
  }
  window.addEventListener("scroll",hide,{passive:true});
  document.addEventListener("pointerdown",e=>{if(!e.target.closest(".plot"))hide();});

  const probe=$("iteration");
  probe.max=samples.length-1;
  const speeds=Object.keys(data.speeds).map(Number);
  const methods=["PSO","SA"];
  const row=(speed,method)=>data.speeds[speed][method].summary;
  const mean=r=>r.runs.reduce((n,x)=>n+x.mean_solver_ms,0)/r.runs.length;
  const reduction=s=>100*(1-row(s,"PSO").worst_mm/row(s,"SA").worst_mm);
  const mm=v=>v.toFixed(3)+" mm";
  const graph=$("sweep");
  let selected=400, round=0, speedClock=0, testClock=0;
  // Manual controls hold the selected measurement long enough to inspect it.
  const hold={curve:0,results:0,limit:0};
  const rest=key=>{hold[key]=performance.now()+12000};
  for(const event of ["pointerdown","keydown","input"]){
    probe.addEventListener(event,()=>rest("curve"));
    $("decision").addEventListener(event,()=>rest("limit"));
    $("paths").addEventListener(event,()=>rest("results"));
  }
  function curves(){
    const title="Best position error (mm, log scale)";
    const {w,svg,line,text,target}=plot("convergence",394,title);
    const xs=samples.map((_,i)=>i), layers=runs, main=samples.map(p=>p.middle);
    const values = layers.flat().concat(main);
    const min = Math.floor(Math.log10(Math.min(...values)));
    const max = Math.ceil(Math.log10(Math.max(...values)));
    const left=66, right=w-23, top=42, bottom=322;
    const x = value => left + (right-left) * value/xs.at(-1);
    const y = value => top+(bottom-top)*(max-Math.log10(value))/(max-min);
    text(0,17,title,"start","strong");
    for(let exponent=min;exponent<=max;exponent++) {
      const value=10**exponent;
      line(left,y(value),right,y(value),exponent===0?"limit":"grid");
      text(left-9,y(value)+5,Number(value.toPrecision(3)),"end","tick");
    }
    const step=xs.length>15?5:w<550?2:1;
    for(let k=0;k<=xs.at(-1);k+=step) text(x(k),bottom+24,k,"middle","tick");
    text((left+right)/2,382,"Iteration (count)","middle","strong");
    function path(series,highlight) {
      element(svg,"polyline",{
        points:series.map((v,i)=>x(xs[i])+","+y(v)).join(" "),fill:"none",
        stroke:highlight?"var(--accent)":"var(--grey)","stroke-width":highlight?3.3:1.3,"stroke-linejoin":"round"
      });
    }
    layers.forEach(series=>path(series,false));
    path(main,true);
    const points = xs.map((value,i)=>{
      return {x:x(value),y:y(main[i]),detail:"Round "+i+" · Median "+main[i].toFixed(7)+" mm"};
    });
    target(right,y(1)+20,"end");
    {
      const guide=line(0,top,0,bottom,"probe-line");
      const mark=element(svg,"circle",{r:5.5,fill:"var(--accent)",stroke:"var(--paper)","stroke-width":2});
      probe.oninput=()=>{
        const i=Number(probe.value);
        guide.setAttribute("x1",points[i].x);
        guide.setAttribute("x2",points[i].x);
        mark.setAttribute("cx",points[i].x);
        mark.setAttribute("cy",points[i].y);
        $("iterationValue").textContent=i;
        $("medianNote").textContent="Median error "+Number(samples[i].middle.toFixed(6))+" mm · "+samples[i].count+" recorded "+(samples[i].count===1?"run":"runs");
      };
      probe.oninput();
    }
    inspect(svg,points);
  }
  function bars(){
    const {w,svg,line,text,target}=plot("sweep",334,"Worst tracking error by speed");
    const start=44, span=(w-start-6)/3, width=Math.min(58,span*.34), points=[];
    const y=n=>265-n*215;
    text(0,18,"Worst error (mm)","start","strong");
    for(const v of [0,.25,.5,.75,1]){
      line(start,y(v),w-5,y(v),v===1?"limit":"grid");
      text(start-7,y(v)+5,v,"end","tick");
    }
    target(w-5,39,"end");
    speeds.forEach((s,i)=>{
      const mid=start+span*(i+.5);
      text(mid,290,s,"middle","strong");
      methods.forEach((method,k)=>{
        const value=row(s,method).worst_mm, x=mid+(k-.5)*(width+4);
        element(svg,"rect",{x:x-width/2,y:y(value),width,height:215*value,
          fill:k?"var(--sa)":"var(--accent)",class:"bar-value","data-speed":s,rx:2});
        if(span>146)text(x,y(value)-10,value.toFixed(3),"middle","strong");
        points.push({x,y:y(value),detail:s+" mm/s · "+method+" "+value.toFixed(7)+" mm"});
      });
    });
    text(w/2,328,"Commanded speed (mm/s)","middle","strong");
    inspect(svg,points);
    selectSpeed(selected);
  }

  function selectSpeed(s){
    selected=s;
    graph.querySelectorAll("rect").forEach(bar=>bar.classList.toggle("active",+bar.dataset.speed===s));
    [...$("reductions").children].forEach((el,i)=>el.classList.toggle("active",speeds[i]===s));
    for(const b of $("resultSpeed").children)b.setAttribute("aria-pressed",+b.value===s);
    for(const tr of $("values").children)tr.classList.toggle("chosen",+tr.dataset.speed===s);
    $("saving").textContent=reduction(s).toFixed(1)+"% lower with PSO";
    $("difference").textContent="At "+s+" mm/s, PSO peaked at "+mm(row(s,"PSO").worst_mm)+" and SA at "+mm(row(s,"SA").worst_mm)+".";
  }
  const csv=["Method,Speed (mm/s),Seed,Worst error (mm),Mean solve (ms),Late ticks,Motion (s),Placed,P1 (mm),P2 (mm),P3 (mm),P4 (mm),P5 (mm),P6 (mm),P7 (mm),P8 (mm),P9 (mm)"];
  function meter(label,value,total,unit,color){
    return '<div class="measure"><div><span>'+label+'</span><strong>'+value+unit+'</strong></div><div class="track"><i style="width:'+(value/total*100)+'%;background:'+color+'"></i></div></div>';
  }
  for(const speed of speeds){
    const button=document.createElement("button");
    button.value=speed;button.textContent=speed;button.onclick=()=>selectSpeed(speed);
    button.setAttribute("aria-label",speed+" mm/s");
    $("resultSpeed").append(button);
    $("trySpeed").add(new Option(row(speed,"PSO").level+" · "+speed+" mm/s",speed));
    $("reductions").innerHTML+=meter(speed+" mm/s",reduction(speed).toFixed(1),100,"%","var(--accent)");
    for(const method of methods){
      const r=row(speed,method),tr=document.createElement("tr");
      const passed=r.runs.filter(x=>x.max_mm<=data.limit && x.placed===9).length;
      tr.dataset.speed=speed;
      for(const v of [speed,method,r.worst_mm.toFixed(4),mean(r).toFixed(4),passed+"/30",r.motion_s.toFixed(2)]){
        const td=document.createElement("td");td.textContent=v;tr.append(td);
      }
      $("values").append(tr);
      r.runs.forEach(x=>csv.push([method,speed,x.seed,x.max_mm,x.mean_solver_ms,x.late_ticks,r.motion_s,x.placed,...x.placement_mm].join(",")));
    }
  }
  selectSpeed(400);
  $("saveCsv").onclick=()=>{
    const a=document.createElement("a");
    a.href=URL.createObjectURL(new Blob([csv.join("\r\n")],{type:"text/csv"}));
    a.download="Group09-PSO-SA.csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);
  };
  const p=row(400,"PSO"),sa=row(400,"SA");
  $("tableNote").textContent="180 trays · 1,620 placements. Motion includes return, excludes handling. Solve times depend on the computer.";
  $("whyText").textContent="At 400 mm/s, PSO left "+mm(data.limit-p.worst_mm)+" of margin. SA left "+mm(data.limit-sa.worst_mm)+".";
  $("whyTiming").textContent="At 400 mm/s, SA took "+mean(sa).toFixed(4)+" ms per solve and PSO took "+mean(p).toFixed(4)+" ms. Both averages were below 20 ms.";
  $("takeHome").textContent="90/90 trays passed per method. At 400 mm/s, PSO peaked at "+mm(p.worst_mm)+".";
  $("tradeoff").textContent="Same motion time · "+p.motion_s.toFixed(2)+" s. "+(mean(p)<mean(sa)?"PSO":"SA")+" solved slightly faster at this speed.";
  function check(){
    const limit=+$("tolerance").value,s=+$("trySpeed").value;
    $("tryRate").textContent=limit.toFixed(2)+" mm";
    $("original").setAttribute("aria-pressed",limit===.3);
    $("tighter").setAttribute("aria-pressed",limit===.2);
    const counts=methods.map(m=>row(s,m).runs.filter(r=>r.max_mm<=limit).length);
    if(!$("passBars").children.length){
      $("passBars").innerHTML=methods.map((m,k)=>meter(m,counts[k],30," / 30",k?"var(--sa)":"var(--accent)")).join("");
    }
    counts.forEach((count,i)=>{
      const bar=$("passBars").children[i];
      bar.querySelector("strong").textContent=count+" / 30";
      bar.querySelector("i").style.width=(100*count/30)+"%";
    });
    $("tryNote").textContent=counts.every(n=>n===30)?"Both methods pass every tray.":counts.every(n=>n<30)?"Neither method passes every tray.":methods[counts.indexOf(30)]+" alone passes every tray.";
  }
  $("trySpeed").value=400;
  $("trySpeed").onchange=$("tolerance").oninput=check;
  $("original").onclick=()=>{$("tolerance").value=.3;check()};
  $("tighter").onclick=()=>{$("tolerance").value=.2;check()};
  check();
  new ResizeObserver(curves).observe($("convergence"));
  new ResizeObserver(bars).observe(graph);
  // Keep the data readable. Move the probe and emphasis, never the measured values.
  let last=performance.now();
  setInterval(()=>{
    const now=performance.now(), dt=Math.min(now-last,500);
    last=now;
    if(!animation.running || document.hidden)return;
    if(now>hold.curve && probe.oninput && !probe.matches(":active")){
      round=(round+dt)%9000;
      const i=Math.min(samples.length-1,Math.floor(round*(samples.length-1)/6500));
      if(+probe.value!==i){probe.value=i;probe.oninput()}
    }
    if(now>hold.results && $("tooltip").hidden){
      speedClock+=dt;
      if(speedClock>=4600){
        speedClock=0;
        selectSpeed(speeds[(speeds.indexOf(selected)+1)%speeds.length]);
      }
    }
    if(now>hold.limit && !$("tolerance").matches(":active")){
      testClock+=dt;
      if(testClock>=5800){
        testClock=0;
        $("tolerance").value=+$("tolerance").value===.3 ? .2 : .3;
        check();
      }
    }
  },120);
}
