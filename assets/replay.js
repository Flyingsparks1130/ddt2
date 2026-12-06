/* Shared playback for every race export. */
(function(global){
 'use strict';
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const fmt=(v,n=1)=>Number.isFinite(v)?v.toFixed(n):'—';
 const startStatus=ms=>Number.isFinite(ms)?(ms>=66?'Late':'Normal'):null;
 const clean=x=>String(x||'').replace(/^@+/,'');
 const clock=seconds=>{
  const cs=Math.round(seconds*100);
  return Math.floor(cs/6000)+':'+String(Math.floor(cs/100)%60).padStart(2,'0')+'.'+String(cs%100).padStart(2,'0');
 };
 const colors=['#f48194','#70c5ff','#c4a2ff','#f4ca6a','#64d9ba','#f89862','#b5d877','#8fa9ff','#e6a7d5','#b6ccd6'];
 let labelsPromise;
 function sample(replay,time){
  const frames=replay.frames,t=Math.max(frames[0].t,Math.min(time,frames.at(-1).t));
  let lo=0,hi=frames.length-1;
  while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(frames[mid].t<=t)lo=mid;else hi=mid-1}
  const a=frames[lo],b=frames[lo+1]||a,w=b.t>a.t?(t-a.t)/(b.t-a.t):0;
  return {time:t,index:lo,rows:a.r.map((r,i)=>r.map((v,k)=>k<4?v+(b.r[i][k]-v)*w:(w>=.5?b.r[i][k]:v)))};
 }
 function orderRows(data,s){
  return data.results.map(r=>{const frame=data.replay.runners.find(x=>x.entry_id===r.entry_id);return {...r,frame,state:s.rows[frame.frame_index],finished:s.time>=r.raw_seconds}})
   .sort((a,b)=>a.finished&&b.finished?a.place-b.place:a.finished?-1:b.finished?1:b.state[0]-a.state[0]||a.gate-b.gate);
 }
 function raceMoments(data){
  const {frames,runners,distance_m}=data.replay;
  const moments=[];
  for(const left of [600,200,0]){
   const target=distance_m-left;
   if(target<=0)continue;
   let first=null;
   for(let i=1;i<frames.length&&!first;i++){
    const a=frames[i-1],b=frames[i];
    for(const runner of runners){
     const from=a.r[runner.frame_index][0],to=b.r[runner.frame_index][0];
     if(from>=target||to<target||to<=from)continue;
     const time=a.t+(b.t-a.t)*(target-from)/(to-from);
     if(!first||time<first.time)first={time,entry:runner.entry_id};
    }
   }
   if(first)moments.push({...first,label:left?'Final '+left+' m':'Finish line'});
  }
  return moments;
 }
 function recentSkills(replay,time){return replay.events.filter(e=>e.type===3&&e.params.length>1&&e.t<=time&&time-e.t<2)}
 // Retain each row and animate from its current visual position to its new rank.
 // Measuring before cancellation also makes interrupted overtakes continuous.
 function positionList(container,nodes,reducedMotion=()=>false){
  let order=[];const animations=new Map();
  function cancel(){for(const [id,a] of animations){a.cancel();nodes.get(id).style.zIndex=''}animations.clear()}
  function update(ids,animate=true){
   if(ids.length===order.length&&ids.every((id,i)=>id===order[i])){if(!animate||reducedMotion())cancel();return}
   const motion=animate&&order.length>0&&!reducedMotion();
   const before=new Map(motion?ids.map(id=>[id,nodes.get(id).getBoundingClientRect().top]):[]);
   cancel();
   for(const id of ids)container.appendChild(nodes.get(id));
   order=ids.slice();
   if(!motion)return;
   // Read all final positions together, then write animation styles.
   const moves=ids.map(id=>({id,delta:before.get(id)-nodes.get(id).getBoundingClientRect().top}));
   for(const {id,delta} of moves){
    const node=nodes.get(id);if(Math.abs(delta)<.5||!node.animate)continue;
    node.style.zIndex=delta>0?'3':'1';
    const animation=node.animate([{transform:`translateY(${delta}px)`},{transform:'translateY(0px)'}],{duration:440,easing:'cubic-bezier(.22,.7,.25,1)'});
    animations.set(id,animation);
    animation.onfinish=()=>{if(animations.get(id)===animation){animations.delete(id);node.style.zIndex=''}};
   }
  }
  return {update,cancel};
 }
 function placeBubbles(items,obstacles=[]){
  const occupied=obstacles.slice(),placed=[];
  const overlap=(a,b)=>a.x<b.x+b.w+4&&a.x+a.w+4>b.x&&a.y<b.y+b.h+4&&a.y+a.h+4>b.y;
  for(const item of items){
   const w=Math.min(292,Math.max(136,...item.lines.map(t=>Array.from(t).length*7.1+22))),h=item.lines.length*21+14;
   let best;
   for(const dx of [28,-w-28,180,-w-180,340,-w-340]){
    for(const dy of [0,-40,40,-80,80,-120,120,-160,160,-200,200,-240,240,-280,280]){
     const box={x:Math.max(55,Math.min(1065-w,item.ax+dx)),y:Math.max(32,Math.min(372-h,item.ay-h/2+dy)),w,h};
     const hits=occupied.filter(other=>overlap(box,other)).length;
     if(!best||hits<best.hits)best={...box,hits};
     if(!hits)break;
    }
    if(!best.hits)break;
   }
   occupied.push(best);placed.push({...item,...best});
  }
  return placed;
 }
 async function mount(host,data,teamName){
  let destroyed=false,raf=0,playing=false,last=0,time=0,speed=1,view='pack',selected='',showSkills=true,positions;
  const cleanup=()=>{destroyed=true;cancelAnimationFrame(raf);positions?.cancel();document.removeEventListener('visibilitychange',visibility);document.querySelector('.ra-dialog')?.close()};
  cleanup.pause=()=>{pause();document.querySelector('.ra-dialog')?.close()};
  function visibility(){if(document.hidden)pause()}
  function pause(){playing=false;cancelAnimationFrame(raf);const button=host.querySelector('[data-play]');if(button)button.textContent='Play'}
  labelsPromise??=Promise.all([
   fetch('assets/race-labels.json?v=20260913-r3').then(r=>{if(!r.ok)throw Error('labels');return r.json()}).catch(()=>({skills:{},cards:{},portraits:{}})),
   fetch('assets/skill-metadata.json?v=20260912-style').then(r=>{if(!r.ok)throw Error('skill icons');return r.json()}).catch(()=>({}))
  ]).then(([labels,skill_meta])=>({...labels,skill_meta}));
  const labels=await labelsPromise;
  if(!host.isConnected)return cleanup;
  const replay=data.replay?.status==='ready'?data.replay:null,info=new Map((replay?.runners||[]).map(r=>[r.entry_id,r]));
  const skill=id=>labels.skills[id]||`Skill ${id}`;
  const portrait=r=>labels.portraits[r.variant_id]?`<img class="rp-portrait" src="${esc(labels.portraits[r.variant_id])}" alt="" loading="lazy">`:`<span class="rp-number">${esc(r.gate)}</span>`;
  const runner=r=>`<button class="rp-runner" data-inspect="${esc(r.entry_id)}" aria-label="Analyze ${esc(r.uma)} — ${esc(clean(r.owner))}">${portrait(r)}<span><strong>${esc(r.uma)}</strong><span>${esc(clean(r.owner))} · ${esc(r.team_id?teamName(r.team_id):'Unassigned')}${r.disqualified_entry?' · Disqualified ('+esc(r.disqualified_entry.name)+')':r.eligible===false?' · Non-scoring':''}</span></span></button>`;
  const td=(label,value)=>`<td data-label="${label}">${value}</td>`;
  const resultRows=data.results.map(r=>{
   const points=Number.isFinite(r.points)?(r.points>0?'+'+r.points:String(r.points)):'—';
   return `<tr>${td('Place',`<b class="rp-place">${r.disqualified_entry?'DQ':esc(r.place)}</b>`)}${td('Runner',runner(r))}${td('Time',esc(r.raw_display))}${td('Points',`<strong class="rp-earned">${points}${data.scoring_verified?'':'*'}</strong>`)}</tr>`;
  }).join('');
  const totals=new Map();
  if(data.scoring_verified && data.results.every(r=>r.team_id&&Number.isFinite(r.points))){
   for(const r of data.results)totals.set(r.team_id,(totals.get(r.team_id)||0)+r.points);
  }
  const racePoints=totals.size?`<div class="rp-team-points"><span>Points this race</span>${[...totals].map(([id,pts])=>`<strong>${esc(teamName(id))} <b>+${pts}</b></strong>`).join('')}</div>`:'';
  const moments=replay?raceMoments(data):[];
  const highlights=moments.length?`<section class="rp-moments" id="race-moments"><div class="dt-caption"><h2>Race Moments</h2></div><div>${moments.map((moment,i)=>{
   const r=data.results.find(r=>r.entry_id===moment.entry);
   return `<button type="button" data-moment="${i}"><strong>${moment.label}</strong><span>${esc(r.uma)} · ${esc(clean(r.owner))}</span><b>▶ ${clock(moment.time)}</b></button>`;
  }).join('')}</div></section>`:'';
  const results=`<section class="rp-summary" id="race-results"><div class="dt-caption"><h2>Race Results</h2><span class="dt-small">Select a runner for details</span></div>${racePoints}<table class="rp-table rp-results-table"><colgroup><col style="width:10%"><col style="width:57%"><col style="width:18%"><col style="width:15%"></colgroup><thead><tr><th>Place</th><th>Umamusume / Player</th><th>Time</th><th>Race Points</th></tr></thead><tbody>${resultRows}</tbody></table></section>`;
  host.innerHTML=replay?`<nav class="rp-sections" aria-label="Race sections"><a href="#race-results">Results &amp; Points</a><a href="#playback">Replay</a>${highlights?'<a href="#race-moments">Race Moments</a>':''}</nav>
   ${results}<section class="rp-playback" id="playback"><div class="dt-caption"><h2>Race Replay</h2><strong class="rp-distance-left" data-distance-left></strong><button class="dt-button rp-expand" data-fullscreen>Full screen</button></div>
    <div class="rp-course"><div data-progress></div><span>Start</span><span>${replay.distance_m} m · finish</span></div>
    <div class="rp-race-stage ${data.course?.surface==='Dirt'?'is-dirt':''}">
    <div class="rp-track"><svg data-track viewBox="0 0 1120 420" role="img" aria-label="Race positions"><title>Race Replay</title><defs>${data.results.map(r=>`<clipPath id="rp-clip-${r.gate}"><circle cx="0" cy="0" r="18"/></clipPath>`).join('')}</defs><rect class="rp-course-bed" x="52" y="30" width="1020" height="345"/><path class="rp-course-stripes" fill="#ffffff" opacity=".035" d="M52 30h102v345H52z M256 30h102v345H256z M460 30h102v345H460z M664 30h102v345H664z M868 30h102v345H868z"/><path class="rp-rails" d="M52 30H1072 M52 375H1072"/><path class="rp-lanes" d="M52 116H1072 M52 202H1072 M52 289H1072"/><g data-grid></g><g data-markers>${data.results.map(r=>`<g data-marker="${esc(r.entry_id)}" tabindex="0" role="button" aria-label="Highlight ${esc(r.uma)} ${esc(clean(r.owner))}"><title>${esc(r.uma)} · ${esc(clean(r.owner))}</title><circle r="21" fill="#24212b" stroke="${colors[(r.gate-1)%colors.length]}" stroke-width="3"/>${labels.portraits[r.variant_id]?`<image href="${esc(labels.portraits[r.variant_id])}" x="-18" y="-18" width="36" height="36" clip-path="url(#rp-clip-${r.gate})"/>`:`<text y="6" text-anchor="middle" fill="#fff" font-size="18">${esc(r.gate)}</text>`}<text y="34" text-anchor="middle" fill="#fff" font-size="14" font-weight="700">#${r.gate}</text></g>`).join('')}</g><g data-popups></g><text x="4" y="30" fill="#b9b6c1" font-size="13">Outer</text><text x="4" y="375" fill="#b9b6c1" font-size="13">Inner</text></svg></div>
    <div class="rp-running-order" aria-label="Live running order" data-order></div></div>
    <div class="rp-controls"><button class="dt-button primary" data-play>Play</button><button class="dt-button" data-back aria-label="Previous recorded frame">‹ Frame</button><button class="dt-button" data-next aria-label="Next recorded frame">Frame ›</button>
     <label>Speed <select data-speed><option value="0.25">0.25×</option><option value="0.5">0.5×</option><option value="1" selected>1×</option><option value="2">2×</option><option value="4">4×</option></select></label>
     <label>View <select data-view><option value="pack">Follow pack</option><option value="full">Full distance</option></select></label>
     <label>Focus <select data-runner><option value="">Race leader</option>${data.results.map(r=>`<option value="${esc(r.entry_id)}">#${r.gate} ${esc(r.uma)} · ${esc(clean(r.owner))}</option>`).join('')}</select></label>
     <label class="rp-check"><input type="checkbox" data-skills checked> Skill popups</label>
    </div>
    <div class="rp-scrubber"><input data-time type="range" min="0" max="${replay.duration_s}" step="0.001" value="0" aria-label="Race playback time"><output data-clock></output></div><p class="rp-frame" data-frame></p>
    <section class="rp-telemetry" aria-label="Runner telemetry">
     <div class="rp-telemetry-head"><div><h3 data-focus-name></h3><span data-focus-owner></span></div>
      <div class="rp-readouts"><span>Speed <b data-focus-speed></b></span><span>HP <b data-focus-hp></b></span><span>To leader <b data-focus-gap></b></span><span>Lane <b data-focus-lane></b></span><span>Blocked by <b data-focus-blocker></b></span></div></div>
     <svg data-telemetry-chart viewBox="0 0 1000 90" preserveAspectRatio="none" role="img" aria-label="Speed and remaining HP over race time">
      <path d="M0 23H1000 M0 45H1000 M0 67H1000" stroke="#48404a" fill="none"/><path class="rp-speed-trace" data-speed-trace/><path class="rp-hp-trace" data-hp-trace/><line data-cursor x1="0" x2="0" y1="0" y2="90" stroke="#fff"/></svg>
     <div class="rp-chart-axis"><span>0:00</span><span>${clock(replay.duration_s)}</span></div>
     <label class="rp-event-filter">Skill activations <select data-event><option value="">Jump to a skill</option></select></label>
    </section>
   </section>
   ${highlights}
  `:`${results}<section class="dt-empty"><h2>Replay Unavailable</h2><p>This file has no supported replay data.</p></section>`;
  if(data.review_reasons?.length)host.insertAdjacentHTML('afterbegin','<div class="dt-notice">Team assignments need review. Points are provisional.</div>');
  function seek(value){if(!replay)return;pause();time=Math.max(0,Math.min(replay.duration_s,value));render()}
  host.addEventListener('click',e=>{const button=e.target.closest('[data-inspect]');if(!button)return;pause();const r=data.results.find(r=>r.entry_id===button.dataset.inspect);if(r)RunnerAnalysis.open({data,runner:r,labels,teamName,sample,seek})});
  if(!replay)return cleanup;
  const q=s=>host.querySelector(s),byIndex=new Map(replay.runners.map(m=>[m.frame_index,data.results.find(r=>r.entry_id===m.entry_id)]));
  const order=q('[data-order]'),badges=new Map();
  const ownerLabel=r=>r.disqualified_entry?clean(r.owner)+' · DQ':clean(r.owner);
  for(const r of data.results){
   const button=document.createElement('button');
   button.type='button';button.className='rp-order-runner';button.dataset.follow=r.entry_id;
   button.innerHTML=`<b data-position></b>${portrait(r)}<span class="rp-order-name"><strong>${esc(r.uma)}</strong><small>#${esc(r.gate)} · ${esc(ownerLabel(r))}</small></span><span class="rp-order-meta"><b class="rp-order-gap"></b><small class="rp-order-hp"></small></span>`;
   button.onclick=()=>focusRunner(selected===r.entry_id?'':r.entry_id);
   order.appendChild(button);
   badges.set(r.entry_id,{button,rank:button.firstElementChild,gap:button.querySelector('.rp-order-gap'),hp:button.querySelector('.rp-order-hp')});
  }
  const chart=q('[data-telemetry-chart]'),cursor=q('[data-cursor]'),events=q('[data-event]');
  let chartRunner=null;
  function focusRunner(id){selected=id;q('[data-runner]').value=id;render()}
  function showTelemetry(r,leader){
   if(chartRunner!==r.entry_id){
    chartRunner=r.entry_id;
    const index=r.frame.frame_index,peak=replay.frames.reduce((max,f)=>Math.max(max,f.r[index][2]),1);
    const trace=(col,max)=>replay.frames.map((f,i)=>{
     const x=1000*f.t/replay.duration_s,y=87-84*Math.max(0,Math.min(1,f.r[index][col]/max));
     return (i?'L':'M')+x.toFixed(1)+' '+y.toFixed(1);
    }).join(' ');
    q('[data-speed-trace]').setAttribute('d',trace(2,peak));q('[data-hp-trace]').setAttribute('d',trace(3,Math.max(1,r.frame.hp_start)));
    q('[data-focus-name]').textContent=r.uma;
    q('[data-focus-owner]').textContent=ownerLabel(r)+' · '+(r.team_id?teamName(r.team_id):'Unassigned');
    chart.setAttribute('aria-label',r.uma+' speed (0–'+fmt(peak,1)+' m/s) and HP (0–100%) over race time');
    const activations=replay.events.filter(e=>e.type===3&&e.params[0]===index&&e.params.length>1);
    events.innerHTML='<option value="">'+(activations.length?'Jump to a skill':'No recorded activations')+'</option>'+activations.map(e=>`<option value="${e.t}">${clock(e.t)} · ${esc(skill(e.params[1]))}</option>`).join('');
    events.disabled=!activations.length;
   }
   q('[data-focus-speed]').textContent=fmt(r.state[2],1)+' m/s';
   q('[data-focus-hp]').textContent=r.frame.hp_start>0?fmt(100*r.state[3]/r.frame.hp_start,0)+'%':'—';
   q('[data-focus-gap]').textContent=fmt(Math.max(0,leader-Math.min(r.state[0],replay.distance_m)),1)+' m';
   q('[data-focus-lane]').textContent=fmt(r.state[1]*100,0)+'%';
   q('[data-focus-blocker]').textContent=r.state[5]>=0?'#'+(byIndex.get(r.state[5])?.gate??'?'):'—';
   const x=1000*time/replay.duration_s;cursor.setAttribute('x1',x);cursor.setAttribute('x2',x);
  }
  events.onchange=()=>{if(events.value!==''){const t=Number(events.value);selected=chartRunner;q('[data-runner]').value=selected;events.value='';seek(t)}};
  chart.onclick=e=>{const box=chart.getBoundingClientRect();seek((e.clientX-box.left)/box.width*replay.duration_s)};
  const panel=q('#playback'),expand=q('[data-fullscreen]');
  expand.hidden=!document.fullscreenEnabled;
  panel.onfullscreenchange=()=>{expand.textContent=document.fullscreenElement===panel?'Exit full screen':'Full screen'};
  expand.onclick=async()=>{
   try{if(document.fullscreenElement===panel)await document.exitFullscreen();else await panel.requestFullscreen()}
   catch{expand.hidden=true}
  };
  const reduced=global.matchMedia?.('(prefers-reduced-motion: reduce)');
  positions=positionList(order,new Map([...badges].map(([id,b])=>[id,b.button])),()=>reduced?.matches||false);
  for(const button of host.querySelectorAll('[data-moment]'))button.onclick=()=>{
   const moment=moments[Number(button.dataset.moment)];
   selected=moment.entry;q('[data-runner]').value=selected;
   seek(moment.time);play();q('[data-play]').focus({preventScroll:true});panel.scrollIntoView({block:'start'});
  };
  const laneMax=replay.frames.reduce((max,f)=>f.r.reduce((m,h)=>Math.max(m,h[1]),max),.6)+.08;
  const markers=[...host.querySelectorAll('[data-marker]')];
  function render(){
   if(destroyed)return;
   const s=sample(replay,time),ordered=orderRows(data,s),leader=Math.min(replay.distance_m,Math.max(...s.rows.map(h=>h[0])));
   const span=view==='full'?replay.distance_m:Math.max(100,Math.min(300,leader-Math.min(...s.rows.map(h=>h[0]))+30));
   const start=view==='full'?0:Math.max(0,Math.min(replay.distance_m-span,leader-span+20));
   const x=d=>52+Math.max(0,Math.min(1,(Math.min(d,replay.distance_m)-start)/span))*1020,y=h=>354-h[1]/laneMax*294;
   q('[data-grid]').innerHTML=Array.from({length:6},(_,i)=>{const xx=52+i*204;return `<line x1="${xx}" x2="${xx}" y1="30" y2="375" stroke="#34313e"/><text x="${xx}" y="410" text-anchor="middle" fill="#bbb8c3" font-size="14">${Math.round(start+span*i/5)} m</text>`}).join('')+(start+span>=replay.distance_m?`<line x1="${x(replay.distance_m)}" x2="${x(replay.distance_m)}" y1="30" y2="375" stroke="#f48194" stroke-width="3"/>`:'');
   for(const marker of markers){const m=info.get(marker.dataset.marker),h=s.rows[m.frame_index];marker.setAttribute('transform',`translate(${x(h[0])} ${y(h)})`);marker.style.opacity=selected&&selected!==m.entry_id?'.28':'1';marker.querySelector('circle').setAttribute('stroke-width',selected===m.entry_id?'5':'3')}
   const recent=recentSkills(replay,time),skillsFor=i=>recent.filter(e=>e.params[0]===i).map(e=>skill(e.params[1]));
   const bubbles=showSkills?replay.runners.filter(m=>!selected||selected===m.entry_id).map(m=>{
    const all=skillsFor(m.frame_index),h=s.rows[m.frame_index];return {ax:x(h[0]),ay:y(h),lines:all.slice(0,3).concat(all.length>3?[`+${all.length-3} skills`]:[])};
   }).filter(b=>b.lines.length):[];
   const obstacles=s.rows.map(h=>({x:x(h[0])-23,y:y(h)-23,w:46,h:58}));
   q('[data-popups]').innerHTML=placeBubbles(bubbles,obstacles).map(b=>`<g class="rp-skill-popup"><line x1="${b.ax}" y1="${b.ay}" x2="${b.x+b.w/2}" y2="${b.y+b.h/2}"/><rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="5"/>${b.lines.map((line,i)=>`<text x="${b.x+11}" y="${b.y+22+i*21}">${esc(Array.from(line).length>38?Array.from(line).slice(0,37).join('')+'…':line)}</text>`).join('')}</g>`).join('');
   for(const [i,r] of ordered.entries()){
    const badge=badges.get(r.entry_id);
    badge.button.setAttribute('aria-pressed',String(selected===r.entry_id));
    badge.rank.textContent=time===0?'—':String(i+1);
    badge.gap.textContent=time===0?'—':r.finished?'Finish':i===0?'Lead':fmt(Math.max(0,leader-r.state[0]),1)+' m';
    badge.hp.textContent=r.frame.hp_start>0?fmt(100*r.state[3]/r.frame.hp_start,0)+'% HP':'';

   }
   positions.update(ordered.map(r=>r.entry_id),playing);
   showTelemetry(ordered.find(r=>r.entry_id===selected)||ordered[0],leader);
   q('[data-distance-left]').textContent=Math.round(replay.distance_m-leader).toLocaleString()+' m to finish';
   q('[data-progress]').style.width=100*leader/replay.distance_m+'%';q('[data-time]').value=time;
   q('[data-clock]').textContent=clock(time)+' / '+clock(replay.duration_s);
   q('[data-frame]').textContent=`Frame ${s.index+1} / ${replay.frame_count}`;
  }
  function tick(now){if(!playing||destroyed)return;time=Math.min(replay.duration_s,time+(now-last)/1000*speed);last=now;render();if(time>=replay.duration_s)pause();else raf=requestAnimationFrame(tick)}
  function play(){playing=true;last=performance.now();q('[data-play]').textContent='Pause';raf=requestAnimationFrame(tick)}
  q('[data-play]').onclick=()=>{if(playing){pause();return}if(time>=replay.duration_s){time=0;render()}play()};
  q('[data-time]').oninput=e=>seek(Number(e.target.value));
  q('[data-back]').onclick=()=>{const i=sample(replay,time).index;seek(replay.frames[Math.max(0,i-(Math.abs(time-replay.frames[i].t)<1e-6?1:0))].t)};
  q('[data-next]').onclick=()=>seek(replay.frames[Math.min(replay.frame_count-1,sample(replay,time).index+1)].t);
  q('[data-speed]').onchange=e=>{speed=Number(e.target.value)};q('[data-view]').onchange=e=>{view=e.target.value;render()};
  q('[data-runner]').onchange=e=>focusRunner(e.target.value);q('[data-skills]').onchange=e=>{showSkills=e.target.checked;render()};
  for(const marker of markers){const select=()=>focusRunner(selected===marker.dataset.marker?'':marker.dataset.marker);marker.onclick=select;marker.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select()}}}
  document.addEventListener('visibilitychange',visibility);render();return cleanup;
 }
 global.RaceReplay={mount,sample,orderRows,raceMoments,recentSkills,placeBubbles,startStatus,positionList};
})(typeof window==='undefined'?globalThis:window);
