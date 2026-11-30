import {reservePlayers} from './model.js';
const $=id=>document.getElementById(id),make=(tag,value,cls)=>{const e=document.createElement(tag);if(value!=null)e.textContent=value;if(cls)e.className=cls;return e;};
let state=null,lastRevision=-1,source=null,busy=false,review=null;
export const outfitCatalog=fetch('/api/ops/uma-catalog').then(r=>{
 if(!r.ok)throw Error('Uma list unavailable.');return r.json();
}).catch(()=>[]);
const tab=(id,label)=>`<button class="tab" data-tab="${id}">${label}</button>`;
document.querySelector('nav[aria-label="Workspace"]').insertAdjacentHTML('beforeend',tab('roster','Teams & bracket')+tab('corrections','Finalize')+tab('previews','OBS & in-game preview'));
document.querySelector('footer').textContent='DDT2 tournament companion · Approve locally, then publish separately.';
document.querySelector('.eyebrow').textContent='DDT2 / TOURNAMENT OPERATIONS';$('version').textContent='COMPANION 0.6.14';
document.querySelector('.shell').insertAdjacentHTML('beforeend',`
<section class="view" id="roster" hidden><section class="card"><div class="card-heading"><div><p class="eyebrow">DDT2 CONNECTION</p><h2>Teams, players & published bracket</h2></div><span class="badge" id="site-status">Not connected</span></div><p id="site-summary" class="help"></p><div class="actions"><button id="site-preview">Check DDT2 for updates</button><button class="quiet" id="site-offline">Use offline bracket</button><button id="site-import" class="secondary" disabled>Import reviewed update</button><button id="switch-ddt2" class="secondary" hidden>Back up and switch to DDT2</button><button id="open-race-desk" class="quiet" hidden>Open Race Desk</button></div><p class="help" role="status" id="site-preview-text">Click Check DDT2 for updates to load teams and matchups.</p></section><section class="card" id="site-bracket" aria-label="Tournament bracket" hidden></section><section class="card"><h2>Team Roster</h2><div class="fields two"><label>Search teams or players<input type="search" id="roster-search" placeholder="Team or player name"></label><label>Team<select id="roster-team"></select></label></div><div id="team-roster"></div></section></section>
<section class="view" id="corrections" hidden><div class="correction-banner"><b>Finalize matchup</b><p>Check both team totals and confirm the winner to unlock the match ZIP.</p></div><div class="setup-grid"><form id="correction-form" class="card"><h2>Series scores & outcome</h2><label>Series<select id="correction-match"></select></label><label>Change<select id="correction-kind"><option value="outcome">Finalize matchup winner</option><option value="score">Set static team scores</option><option value="automatic">Return to calculated scores</option><option value="reopen">Reopen series / clear outcome</option></select></label><div class="fields two" id="score-inputs"><label><span id="score-label-a">Team A</span><input id="manual-score-a" type="number" min="0" max="10000" value="0"></label><label><span id="score-label-b">Team B</span><input id="manual-score-b" type="number" min="0" max="10000" value="0"></label></div><label id="winner-input" hidden>Winner<select id="manual-winner"></select></label><label>Reason<input id="correction-reason" maxlength="500" required placeholder="Why this correction or outcome is correct"></label><p class="help">Static scores stay fixed until you approve “Return to calculated scores”. Confirming a winner is separate from approving an individual race.</p><button>Review change</button> <a id="final-match-zip" hidden download>Download match ZIP</a></form>
<form id="manual-heat-form" class="card"><h2>Enter a missing race manually</h2><p class="help">Use the verified podium if capture failed. This is identified as a manual result; it does not invent a horseACT file, race time or telemetry.</p><label>Race slot<select id="manual-heat"></select></label><label>1st place · 4 points<select id="manual-first" required></select></label><label>2nd place · 2 points<select id="manual-second" required></select></label><label>3rd place · 1 point<select id="manual-third" required></select></label><label>Track label<input id="manual-track" maxlength="120" placeholder="Optional track label"></label><label>Reason<input id="manual-reason" maxlength="500" required placeholder="Capture failed; podium checked on results screen"></label><button>Stage manual podium</button></form>
<section class="card"><h2>Corrections awaiting review</h2><div id="correction-queue"></div></section><section class="card"><h2>Manual race results</h2><div id="manual-queue"></div></section></div></section>
<section class="view" id="previews" hidden><section class="card"><h2>OBS sources</h2><p class="help">Add each URL as an OBS Browser Source. Keep the race tracker above your game capture. The matchup and scoreboard use only approved series scores.</p><div class="source-grid"><div><h3>Live race tracker</h3><code id="race-source"></code><p>440 × 1080 · or 880 × 2160 with <code>?renderScale=2</code></p><button class="secondary preview-source" data-url="/overlay?demo=1&count=10">Preview race tracker</button></div><div><h3>Team matchup</h3><code id="matchup-source"></code><p>1920 × 1080 · five players per team with exact Uma outfits</p><button class="secondary preview-source" data-url="/matchup?demo=1">Preview matchup</button></div><div><h3>Series scoreboard</h3><code id="scoreboard-source"></code><p>1920 × 1080 · points by race, series totals and the latest podium</p><button class="secondary preview-source" data-url="/scoreboard?demo=1">Preview scoreboard</button></div></div><label class="check"><input type="checkbox" id="preview-live" checked>Show current match</label><div class="preview-stage"><iframe id="obs-preview" title="OBS overlay preview" src="/matchup"></iframe></div></section>
<form id="game-preview-form" class="card"><h2>In-game / Hachimi preview</h2><p class="help">Dominator Network draws the test overlay through its own Hachimi plugin callback. Hachimi and horseACT files are unchanged. OBS sources continue working independently.</p><p id="preview-bridge" class="help"></p><div class="fields two"><label class="check"><input id="game-preview-enabled" type="checkbox">Show overlay inside Umamusume</label><label class="check"><input id="game-preview-demo" type="checkbox" checked>Use sample racers for visual testing</label><label>X position (1920 canvas)<input id="game-preview-x" type="number" min="0" max="3840" value="16"></label><label>Y position (1080 canvas)<input id="game-preview-y" type="number" min="0" max="2160" value="100"></label><label>Scale<input id="game-preview-scale" type="number" min="0.45" max="2" step="0.05" value="1"></label><label>Opacity<input id="game-preview-opacity" type="number" min="0.45" max="1" step="0.05" value="1"></label></div><button>Apply in-game preview</button><p class="help">Also available in Hachimi’s plugin menu. F8 toggles only the in-game drawing. Sample mode is never scored or published.</p></form></section>
<dialog id="correction-dialog"><div class="card-heading"><h2>Approve reviewed change</h2><button type="button" class="quiet" id="close-correction">Close</button></div><pre id="correction-preview"></pre><p id="correction-problems" class="problems"></p><label>Operator<input id="correction-operator" maxlength="80" required></label><label class="check"><input id="correction-confirm" type="checkbox">I checked the teams and scores. Any race shown here has finished on the broadcast.</label><button id="approve-correction" disabled>Approve locally</button><p class="help">This does not publish to GitHub.</p></dialog>`);
document.querySelector('.shell').append(document.querySelector('footer'));
document.querySelector('#show .primary').insertAdjacentHTML('afterbegin','<section class="card" id="series-card"><p class="eyebrow">CURRENT SERIES</p><h2 id="series-title">Select a matchup</h2><div id="series-score" class="series-score"></div><p id="series-state" class="help"></p><div id="series-races" class="series-races"></div><button id="review-outcome" class="secondary">Finalize matchup</button></section>');
for(const [key,route] of [['race','overlay'],['matchup','matchup'],['scoreboard','scoreboard']])$(key+'-source').textContent=location.origin+'/'+route;
const message=(text,error=false)=>{$('notice').hidden=false;$('notice').textContent=text;$('notice').classList.toggle('error',error);};
async function api(route,body){const r=await fetch('/api/ops/'+route,body===undefined?{cache:'no-store'}:{method:'POST',headers:{'Content-Type':'application/json','X-Dominator-Ops':'1'},body:JSON.stringify({...body,revision:state.revision})});const data=await r.json();if(!r.ok)throw Error(data.error||'Operation failed');return data;}
async function act(fn){if(busy)return;busy=true;try{await fn();document.dispatchEvent(new Event('opsrefresh'));}catch(e){message(e.message,true);}finally{busy=false;}}
function chooseTab(id){for(const v of document.querySelectorAll('.view'))v.hidden=v.id!==id;for(const t of document.querySelectorAll('[data-tab]'))t.classList.toggle('active',t.dataset.tab===id);}
document.querySelector('nav[aria-label="Workspace"]').addEventListener('click',e=>{const t=e.target.closest('[data-tab]');if(t)chooseTab(t.dataset.tab);});
function options(select,rows,pick){const old=select.value;select.replaceChildren(...rows.map(r=>{const o=make('option',r.name);o.value=r.id;return o;}));if(rows.some(r=>r.id===old))select.value=old;else if(rows.some(r=>r.id===pick))select.value=pick;}
function current(){return state?.series.find(s=>s.races.some(r=>r.heatId===state.activeHeatId))||state?.series.find(s=>state.matches.find(m=>m.id===s.id)?.heats.some(h=>h.id===state.activeHeatId));}
function correctionFields(){const s=state?.series.find(s=>s.id===$('correction-match').value),kind=$('correction-kind').value;$('correction-reason').required=kind!=='outcome';$('correction-reason').closest('label').hidden=kind==='outcome';$('score-inputs').hidden=kind!=='score';$('winner-input').hidden=kind!=='outcome';const zip=$('final-match-zip');zip.hidden=!(s?.status==='confirmed'&&s.teams.some(t=>t.id===s.winnerId&&t.points>=s.target));if(zip.hidden)zip.removeAttribute('href');else zip.href='/api/ops/match-zip?match='+encodeURIComponent(s.id);if(!s)return;for(const [i,key] of ['a','b'].entries()){$('score-label-'+key).textContent=s.teams[i].name;$('manual-score-'+key).value=s.teams[i].points;}const eligible=s.teams.filter(t=>t.points>=s.target);options($('manual-winner'),eligible,s.leaderId);const button=$('correction-form').querySelector('button');button.disabled=kind==='outcome'&&(!eligible.length||s.status==='confirmed');button.textContent=kind==='outcome'?'Review matchup winner':'Review change';}
function heatPlayers(){const m=state.matches.find(m=>m.heats.some(h=>h.id===$('manual-heat').value));const rows=state.tournament.players.filter(p=>m?.playerIds.includes(p.id));for(const key of ['first','second','third'])options($('manual-'+key),[{id:'',name:'Select registered finisher'},...rows.map(p=>({id:p.id,name:p.name+' · '+p.team}))]);reservePlayers(podiumFields);}
const podiumFields=['first','second','third'].map(place=>$('manual-'+place));
for(const field of podiumFields)field.addEventListener('change',()=>reservePlayers(podiumFields));
function choices(select, rows, value, placeholder) {
 select.replaceChildren(new Option(placeholder,''),...rows.map(([id,label])=>new Option(label,String(id))));
 select.value=String(value||'');
}
export const courseCatalogReady=fetch('/api/ops/courses').then(r=>{if(!r.ok)throw Error();return r.json();}).then(rows=>{
 choices($('expected-track'),rows.map(c=>[c.id,c.name]),null,'Any track');
 return rows;
}).catch(()=>{message('Course list unavailable. Reload the desk to try again.',true);return [];});
function showRoster(){
 if(!state)return;
 const players=state.tournament.players.filter(p=>!p.retired);
 const search=$('roster-search').value.trim().toLowerCase(),select=$('roster-team');
 const teams=(state.tournament.teams||[]).filter(t=>t.name.toLowerCase().includes(search)||players.some(p=>p.teamId===t.id&&p.name.toLowerCase().includes(search)));
 const teamId=teams.some(t=>t.id===select.value)?select.value:teams[0]?.id;
 choices(select,teams.map(t=>[t.id,t.name]),teamId,'Choose a team');
 const roster=$('team-roster');roster.replaceChildren();
 if(!teams.length){roster.textContent='No teams found.';return;}
 const names=[...new Set([...players.map(p=>p.name),...players.map(p=>p.gameName),...(state.trainerNames||[])].filter(Boolean))].sort((a,b)=>a.localeCompare(b));
 for(const player of players.filter(p=>p.teamId===teamId)){
  const row=make('div',null,'roster-player'),label=make('label',player.name),alias=make('select'),button=make('button','Save','quiet');
  choices(alias,names.map(n=>[n,n]),player.gameName,'Choose in-game name');
  alias.setAttribute('aria-label','In-game name for '+player.name);
  button.type='button';button.onclick=()=>act(async()=>{await api('player-alias',{playerId:player.id,gameName:alias.value});message('In-game name saved.');});
  label.append(alias);row.append(label,button);roster.append(row);
 }
}
$('roster-search').oninput=showRoster;$('roster-team').onchange=showRoster;
export function publishedOutcome(result,teams){
 if(!result)return '';
 const team=teams?.find(t=>t.id===result.winnerId);
 if(!team)return '';
 const scores=result.scores||{};
 const other=Object.entries(scores).find(([id])=>id!==team.id);
 const margin=other && Number.isFinite(scores[team.id])?' · '+scores[team.id]+'–'+other[1]:'';
 return team.name+' wins'+margin;
}
function showBracket(rounds) {
 const panel = $('site-bracket');
 panel.hidden = !rounds?.some(round => round.matches.length);
 panel.replaceChildren(...(rounds || []).map(round => {
  const section = make('section');
  section.append(make('h3', round.name));
  for (const match of round.matches) {
   const row=make('p',match.sides.join(' vs '));
   const outcome=publishedOutcome(match.result,state?.tournament.teams);
   if(outcome)row.append(make('strong',' · '+outcome));
   section.append(row);
  }
  return section;
 }));
}
const statusNames={'not-started':'Ready · 4 / 2 / 1 points per race. First to 25.','in-progress':'Series in progress. One race does not decide the series.','awaiting-confirmation':'25 reached. Review and confirm the series winner.','tiebreaker-required':'Six races complete. Run the reserved tiebreaker track.','manual-score':'Static manual scores are active. Return to calculated scores when resolved.','confirmed':'Series winner confirmed. No automatic bracket advancement.','outcome-needs-review':'Scores changed after confirmation. The old outcome is withheld until reviewed.'};
function render(next){state=next;$('preview-bridge').textContent=state.bridge.connected?`Game bridge ${state.bridge.version} connected.`:'Start Umamusume to see the in-game preview. The saved toggle applies when the updated plugin loads.';$('version').textContent='COMPANION '+state.version;if(lastRevision===state.revision)return;lastRevision=state.revision;
 showBracket(source?.bracket || state.site?.bracket);
 const connected=state.tournament.id==='ddt2',teams=state.tournament.teams||[];$('site-status').textContent=connected?(state.site?.offline?'Offline bracket loaded':'DDT2 connected'):'Not connected';$('site-summary').textContent=connected?`${teams.length} teams · ${state.tournament.players.filter(p=>!p.retired).length} players · ${state.matches.length} local series. Source ${state.site?.commit?.slice(0,8)||'—'}. ${state.site?.pendingMatchIds?.length||0} matchups awaiting confirmed participants.`:'Connect the published DDT2 roster to this desk.';
 showRoster();
 $('match-form').hidden=connected;$('tournament-form').hidden=connected;
 options($('correction-match'),state.series,current()?.id);correctionFields();const heats=state.matches.flatMap(m=>m.heats.map(h=>({id:h.id,name:`${m.name} · Race ${h.number}${h.tiebreaker?' · Tiebreaker':''}`})));options($('manual-heat'),heats,state.activeHeatId);heatPlayers();
 const s=current();$('series-title').textContent=s?.name||'Select a matchup';$('series-score').replaceChildren(...(s?.teams||[]).map(t=>{const el=make('div');el.append(make('span',t.name),make('strong',t.points));return el;}));$('series-state').textContent=s?`${statusNames[s.status]} ${s.raceCount} approved races.`:'Choose a match and race on the Race Desk.';$('series-races').replaceChildren(...Array.from({length:s?7:0},(_,i)=>{const r=s.races.find(r=>r.number===i+1);return make('span',`${i===6?'TB':'R'+(i+1)} ${r?(r.manual?'Manual':'✓'):'—'}`,r?'done':'');}));
 $('correction-queue').replaceChildren();for(const c of state.corrections.filter(c=>c.status==='pending')){const row=make('div',null,'queue-item'),b=make('button','Review','secondary'),discard=make('button','Discard','quiet');row.append(make('strong',state.matches.find(m=>m.id===c.matchId)?.name),make('p',c.kind+' · '+c.reason));b.onclick=()=>act(()=>openReview('correction',c.id));discard.onclick=()=>act(async()=>{await api('correction-discard',{correctionId:c.id});message('Pending correction discarded.');});row.append(b,discard);$('correction-queue').append(row);}if(!$('correction-queue').children.length)$('correction-queue').textContent='No pending corrections.';
 $('manual-queue').replaceChildren();for(const m of [...state.manualHeats].reverse()){const row=make('div',null,'queue-item');row.append(make('strong',`${state.matches.find(x=>x.id===m.matchId)?.name} · ${m.status}`),make('p',m.rows.map(r=>`${r.rank}. ${r.playerName} (${r.points})`).join(' · ')),make('small',m.reason));if(m.status==='pending'){const b=make('button','Review','secondary');b.onclick=()=>act(()=>openReview('manual',m.id));row.append(b);}if(m.status!=='void'){const reason=make('input'),b=make('button','Void manual result','quiet');reason.placeholder='Reason for voiding';reason.setAttribute('aria-label','Reason for voiding manual result');b.onclick=()=>act(()=>api('manual-void',{manualId:m.id,reason:reason.value}));row.append(reason,b);}$('manual-queue').append(row);}if(!$('manual-queue').children.length)$('manual-queue').textContent='No manual race results.';
}
document.addEventListener('opsstate',e=>render(e.detail));
$('open-race-desk').onclick=()=>{chooseTab('show');$('match-select').focus();};
$('switch-ddt2').onclick=()=>act(async()=>{
 if(!confirm('Save a backup of the current tournament and open DDT2? Your race files stay on this PC.'))return;
 await applyBracket('switch-to-ddt2');
});
async function applyBracket(route='ddt2-sync'){
 let result;
 try{result=await api(route,{sourceHash:source.hash,offline:source.offline,confirm:route==='switch-to-ddt2'});}
 catch(error){$('switch-ddt2').hidden=!error.message.includes('another tournament');throw error;}
 $('switch-ddt2').hidden=true;
 $('open-race-desk').hidden=false;
 $('site-import').disabled=true;
 const notes=[result.readyMatches+' matchups ready in Race Desk.'];
 if(result.backup)notes.push('Previous tournament saved to '+result.backup+'.');
 for(const change of result.rosterUpdates||[])notes.push(change.match+' — added '+change.added.join(', ')+', removed '+change.removed.join(', ')+'.');
 for(const name of result.historicalMatches||[])notes.push(name+' keeps its recorded lineup because it has a score or a result under review.');
 $('site-preview-text').textContent=notes.join(' ');
}
for(const [button,offline] of [['site-preview',false],['site-offline',true]]){
 $(button).onclick=()=>act(async()=>{
  source=null;$('switch-ddt2').hidden=true;
  $('site-import').disabled=true;
  const status=$('site-preview-text');
  status.textContent=offline?'Loading offline bracket...':'Checking DDT2...';
  try{
   if(offline && state?.site?.offline===false){
    showBracket(state.site.bracket);$('open-race-desk').hidden=false;
    status.textContent='Saved bracket · '+state.matches.filter(m=>m.siteMatchId).length+' matchups ready in Race Desk.';
    return;
   }
   source=await api('ddt2-preview'+(offline?'?offline=1':''));
   showBracket(source.bracket);
   if(offline){
    status.textContent='Offline draw ready. Click Import reviewed update to load it.';
    $('site-import').disabled=false;
   }else await applyBracket();
  }catch(error){
   status.textContent=error.message;
   throw error;
  }
 });
}
$('site-import').onclick=()=>act(async()=>{
 try{await applyBracket();}
 catch(error){$('site-preview-text').textContent=error.message;throw error;}
});
$('correction-match').onchange=correctionFields;$('correction-kind').onchange=correctionFields;$('manual-heat').onchange=heatPlayers;
$('correction-form').onsubmit=e=>{e.preventDefault();act(async()=>{const s=state.series.find(s=>s.id===$('correction-match').value);if(!s)throw Error('Select a series first.');const result=await api('correction-draft',{matchId:s.id,kind:$('correction-kind').value,reason:$('correction-kind').value==='outcome'?'Matchup finalized':$('correction-reason').value,winnerId:$('manual-winner').value,scores:Object.fromEntries(s.teams.map((t,i)=>[t.id,Number($('manual-score-'+['a','b'][i]).value)]))});state=await api('state');await openReview('correction',result.id);});};
let editingPodium=null;
document.addEventListener('editmanual',e=>{
 const record=state.manualHeats.find(r=>r.id===e.detail&&r.status==='approved');if(!record)return;
 chooseTab('corrections');editingPodium=record.id;$('manual-heat').value=record.heatId;heatPlayers();
 podiumFields.forEach((field,i)=>field.value=record.rows[i].playerId);reservePlayers(podiumFields);
 $('manual-track').value=record.trackName||'';$('manual-reason').value='';$('manual-heat-form').scrollIntoView();
});
$('manual-heat').addEventListener('change',()=>editingPodium=null);
$('manual-heat-form').onsubmit=e=>{e.preventDefault();act(async()=>{const result=await api('manual-draft',{replaces:editingPodium,heatId:$('manual-heat').value,podium:['first','second','third'].map(k=>$('manual-'+k).value),trackName:$('manual-track').value,reason:$('manual-reason').value});state=await api('state');editingPodium=null;await openReview('manual',result.id);});};
async function openReview(kind,id){const data=await api(kind+'/'+id);review={kind,id,...data};const payload=data.correction?{series:data.current.name,change:data.correction.kind,currentScores:data.current.teams.map(t=>({id:t.id,team:t.name,points:t.points})),newScores:data.correction.scores||null,winner:data.current.teams.find(t=>t.id===data.correction.winnerId)?.name||null,reason:data.correction.reason}:{podium:data.manual.rows,reason:data.manual.reason};$('approve-correction').textContent=data.correction?.kind==='outcome'?'Confirm matchup winner':'Confirm result';$('correction-preview').textContent=JSON.stringify(payload,null,2);$('correction-problems').textContent=(data.problems||[]).join(' ');$('correction-confirm').checked=false;$('approve-correction').disabled=true;$('correction-dialog').showModal();}
function reviewReady(){$('approve-correction').disabled=!review||!$('correction-confirm').checked||!$('correction-operator').value.trim()||!!review.problems?.length;}
$('correction-confirm').onchange=reviewReady;$('correction-operator').oninput=reviewReady;$('close-correction').onclick=()=>$('correction-dialog').close();
$('approve-correction').onclick=()=>act(async()=>{await api(review.kind==='manual'?'manual-approve':'correction-approve',{manualId:review.id,correctionId:review.id,reviewHash:review.hash,operator:$('correction-operator').value,confirm:true,broadcastFinished:true});$('correction-dialog').close();message('Result confirmed.');});
$('review-outcome').onclick=()=>{chooseTab('corrections');const s=current();if(s)$('correction-match').value=s.id;$('correction-kind').value='outcome';correctionFields();if(s?.leaderId)$('manual-winner').value=s.leaderId;};
let previewURL='/matchup?demo=1';function framePreview(){const u=new URL(previewURL,location.origin);if($('preview-live').checked)u.searchParams.delete('demo');$('obs-preview').src=u.pathname+u.search;$('obs-preview').classList.toggle('race-preview',u.pathname==='/overlay');}
for(const b of document.querySelectorAll('.preview-source'))b.onclick=()=>{previewURL=b.dataset.url;framePreview();};$('preview-live').onchange=framePreview;
$('game-preview-form').onsubmit=e=>{e.preventDefault();act(async()=>{await api('game-preview',Object.fromEntries(['enabled','demo','x','y','scale','opacity'].map(k=>[k,['enabled','demo'].includes(k)?$('game-preview-'+k).checked:Number($('game-preview-'+k).value)])));message('In-game preview settings saved. F8 toggles the independent plugin drawing.');});};
try{render(await api('state'));const p=await api('game-preview');for(const k of ['enabled','demo','x','y','scale','opacity'])if(['enabled','demo'].includes(k))$('game-preview-'+k).checked=p[k];else $('game-preview-'+k).value=p[k];}catch(e){message(e.message,true);}
