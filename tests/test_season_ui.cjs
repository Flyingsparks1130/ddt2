'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const UI=require('../assets/ddt2-app.js');
const data={index:require('../data/tournament-index.json'),stats:require('../data/tournament-statistics.json'),event:require('../config/event.json'),params:new URLSearchParams()};
assert.deepEqual(data.index.teams.map(t=>t.name),['Dominator','Dominare','Domineer','Dominium','Domimoon','Dominance','Domimommy','Dominacion','Dominant H','Dominate','Dominion','Dominante']);assert.deepEqual(data.index.rounds.map(r=>r.name),['Round 1', 'Round 2 / Quarterfinals', 'Semifinals', 'Grand Final']);assert.equal(data.index.matches.length,11);
for(const [key,view] of Object.entries(UI.views)){
 const html=view(data);assert(!/undefined|NaN/.test(html),key);assert(!/Dominator Player|Domichill|Trophy room|Award/i.test(html),key);
 assert(/<h1/.test(html),key);
 assert(!/\bclubs?\b/i.test(html.replace(/<[^>]*>/g,'')),key+' uses team wording');
}
assert.match(UI.views.home(data),/>6<\/strong>/);assert.match(UI.views.rules(data),/>6<\/strong>/);
assert.equal((UI.views.bracket(data).match(/data-match-id=/g)||[]).length,11);
assert.match(UI.views.bracket(data),/Grand Final/);
const scheduled={...data.index.matches[0],status:'ready'};
{
 const draft={final_tracks:['Kyoto 1600 m · Turf','Tokyo 2000 m · Turf · Left · Spring · Sunny · Firm'],tiebreaker_track:'Hakodate 2000 m · Turf'};
 const render=overrides=>UI.views.archive({...data,index:{...data.index,matches:[{...scheduled,draft,...overrides}]},params:new URLSearchParams({match:scheduled.id})});
 const pending=render({});
 assert.equal((pending.match(/Awaiting result/g)||[]).length,2);
 assert.match(pending,/Hakodate 2000 m/);
 const conditions=html=>[...html.matchAll(/data-condition="([^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual(conditions(pending),['turf','turf','left','spring','sunny','firm','turf']);
 assert.deepEqual([...pending.matchAll(/class="course-distance">([^<]+)/g)].map(m=>m[1]),['Mile','Medium','Medium']);
 assert.match(pending,/If needed/);
 assert.doesNotMatch(pending,/Watch replay/);
 const race={number:2,track:'Recorded course',source:'horseACT',fingerprint:'abc',podium:[]};
 const confirmed={reported_results:{races:[race]},companion_series:{id:'test'}};
 assert.match(render(confirmed),/View results/);
 assert.deepEqual([...render(confirmed).matchAll(/class="course-distance">([^<]+)/g)].map(m=>m[1]),['Mile','Medium']);
 const available=render({...confirmed,helper_replays:{abc:{number:2}}});
 assert.match(available,/race\.html\?round=R1&amp;match=r1-m1&amp;replay=abc/);
 assert.match(available,/Watch replay/);
 const captured={...race,track:'Tokyo · 2,000 m · Turf',recordedTrack:{name:'Tokyo',distance:2000,surface:1,season:4,weather:4,going:3}};
 assert.deepEqual(conditions(render({reported_results:{races:[captured]}})),['turf','turf','left','winter','snowy','soft','turf']);
 captured.recordedTrack.name='Oi';
 assert.ok(!conditions(render({reported_results:{races:[captured]}})).includes('left'));
 assert.equal((available.match(/Awaiting result/g)||[]).length,1);
}
const upcoming={...data,index:{...data.index,matches:[scheduled]},event:{...data.event,round_schedule:{R1:{draft:'2026-11-29',races:'2026-11-30'}}}};
for(const status of ['pending','in_progress','locked']){
 const fixture={...scheduled,draft:{...scheduled.draft,status}};
 for(const view of ['draft','results']){
  const page={...upcoming,index:{...upcoming.index,matches:[fixture]},params:new URLSearchParams({match:fixture.id,view})};
  for(const render of [UI.views.tracks,UI.views.archive]){
   assert.equal(render(page).includes('Draft complete'),view==='draft'&&status==='locked');
  }
  assert.equal(UI.views.archive(page).includes('<h2>Lineups</h2>'),view==='results');
 }
}
for(const view of ['results','draft']){
 const selected={...upcoming,params:new URLSearchParams({match:scheduled.id,view})};
 for(const render of [UI.views.tracks,UI.views.archive]){
  const html=render(selected);
  assert.ok(html.includes(view==='draft'?'Nov 29':'Nov 30'));
  assert.ok(!html.includes(view==='draft'?'Nov 30':'Nov 29'));
  assert.match(html,new RegExp('aria-current="page">'+(view==='draft'?'Drafts':'Results')+'</a>'));
 }
 assert.ok(UI.views.tracks(selected).includes('view='+view+'"'));
}
assert.match(UI.views.bracket(upcoming),/<time datetime="2026-11-30">Nov 30<\/time>/);
const palmerPortrait='src="assets/runners/106401.webp"';
for (const view of ['clubs','tracks','bracket']) {
 assert.ok(UI.views[view](data).includes(palmerPortrait),view+' shows the assigned portrait');
}
const profileFor=id=>UI.views.club({...data,params:new URLSearchParams({id})});
{
 const team=data.index.teams.find(t=>t.id==='dominante');
 const fixture=data.index.matches.find(m=>m.id==='r1-m3');
 const scored=(id,round,points,dq=false)=>({...fixture,id,round,player_points_recorded:true,
  player_points:[{team_id:team.id,display_name:'Bloop',points,disqualified:dq}]});
 const matches=[scored('r1-m3','R1',0,true),scored('r2-m3','R2',6)];
 const html=UI.views.club({...data,index:{...data.index,matches},params:new URLSearchParams({id:team.id})});
 assert.match(html,/<th scope="row">Bloop<\/th><td class="profile-points-total">6<\/td><td>0 <abbr[^>]*>DQ<\/abbr><\/td><td>6<\/td>/);
 assert.match(html,/<th scope="row">Dinomar<\/th><td class="profile-points-total">—<\/td><td>—<\/td><td>—<\/td>/);
 assert.match(profileFor('dominator'),/Awaiting the first match result/);
}
assert.ok(profileFor('dominant-h').includes(palmerPortrait));
assert.ok(!profileFor('domineer').includes(palmerPortrait));

assert.match(UI.views.stats(data),/Team Standings/);
assert.match(UI.views.stats({...data,stats:{statistics:{}}}),/Draft rankings will appear/);
const teamList=UI.views.clubs(data);
assert(!/Roster full|season-roster-status|5\/5/.test(teamList));
assert.equal((teamList.match(/<li>/g)||[]).length,60);
const {teamCrest}=require('../assets/ddt2-matchday.js');
assert.equal(new Set(data.index.teams.map(team=>teamCrest(team.id))).size,12);
const followedList=UI.views.clubs({...data,favorite:'dominante'});
assert.equal(followedList.match(/team\.html\?id=([^"]+)/)[1],'dominante');
assert.equal(data.index.teams[0].id,'dominator','Following a team preserves the registration order');
for(const team of data.index.teams){
 const detail=UI.views.club({...data,params:new URLSearchParams({id:team.id})});
 assert.match(teamList,new RegExp('team.html\\?id='+team.id));
 for(const member of team.members){assert(teamList.includes(member.display_name));assert(detail.includes(member.display_name));}
 assert.match(detail,/Match Details/);assert.match(detail,/No Uma builds have been submitted yet/);
 assert(!detail.includes('data-runner='),'Registration cannot invent Uma selections');
}
const empty={...data,index:{...data.index,teams:[],team_rosters:{},club_rosters:{}}};
assert.match(UI.views.clubs(empty),/Teams to Be Announced/);assert.match(UI.views.stats(empty),/Standings will appear/);
const unsafe={...data,index:{...data.index,team_rosters:{dominare:{members:[{display_name:'<img src=x onerror=alert(1)>'}]}},club_rosters:{}}};
assert.match(UI.views.clubs(unsafe),/&lt;img src=x onerror=alert\(1\)&gt;/);
assert(!UI.views.clubs(unsafe).includes('<img src=x'));
// Future data remains functional and cannot fabricate a winner from a high score.
const future=JSON.parse(JSON.stringify(data));future.params=new URLSearchParams('id=a');
future.index.teams=[{id:'a',name:'<Club A>'},{id:'b',name:'Club B'}];future.index.rounds=[{id:'R1',name:'Opening round'}];
const match={id:'r1-m1',round:'R1',participants:future.index.teams,status:'in_progress',winner_id:null,scores:{a:99,b:1},draft_lineup:[{team_id:'a',uma:'Gentildonna',variant_id:111602,benched:false}],races:[]};future.index.matches=[match];
assert.deepEqual(UI.record(future,'a'),{wins:0,losses:0,points:0});assert.match(UI.views.bracket(future),/&lt;Club A&gt;/);assert(!UI.views.bracket(future).includes('<Club A>'));
match.winner_id='b';match.loser_id='a';assert.deepEqual(UI.record(future,'a'),{wins:0,losses:1,points:99});
const html=UI.views.stats(future);assert.match(html,/Club B/);assert.match(html,/Team Standings/);
console.log('DDT2 views: twelve full team rosters, confirmed bracket and pending builds, future fixtures, official decisions and escaped names passed.');

// The interactive guide is a self-contained example, never a tournament mutation.
{
 const vm=require('node:vm'),handlers={},browser={matchMedia:()=>({matches:false})},context={window:browser};
 vm.createContext(context);vm.runInContext(fs.readFileSync(require.resolve('../assets/ddt2-guide.js'),'utf8'),context);
 const guide=browser.DDT2Guide;
 for(let mask=0;mask<8;mask++){
  const podium=[0,1,2].map(i=>mask&(1<<i)?'a':'b'),score=guide.totals(podium);
  assert.equal(score.a+score.b,7,'All podium assignments conserve the seven race points');
  assert.equal(score.a,podium.reduce((sum,t,i)=>sum+(t==='a'?[4,2,1][i]:0),0));
 }
 const untouched=JSON.stringify(data.index);let animations=0,cancelled=0,focused=-1;
 const steps=Array.from({length:6},(_,i)=>({dataset:{guideStep:String(i)},setAttribute(k,v){this[k]=v;},focus(){focused=i;}}));
 const moves=[-1,1].map(i=>({dataset:{guideMove:String(i)}})),position={textContent:''};
 const panel={innerHTML:'',getAnimations:()=>[{cancel(){cancelled++;}}],querySelector:()=>({animate(){animations++;}})};
 const scoreButtons=[0,1,2].flatMap(i=>['a','b'].map(t=>({dataset:{scorePlace:String(i),scoreTeam:t},setAttribute(k,v){this[k]=v;}})));
 const totals={a:{textContent:4},b:{textContent:3}},fractions={},lanes=Object.fromEntries(['a','b'].map(t=>[t,{style:{setProperty(k,v){fractions[t]=v;}}}])),announcement={textContent:''};
 const root={addEventListener:(name,fn)=>handlers[name]=fn,querySelectorAll:s=>s==='[data-guide-step]'?steps:s==='[data-guide-move]'?moves:scoreButtons,
  querySelector:s=>s==='#draft-stage'?panel:s==='[data-guide-position]'?position:s==='[data-score-announcement]'?announcement:s.startsWith('[data-score-total')?totals[s.includes('"a"')?'a':'b']:lanes[s.includes('"a"')?'a':'b']};
 guide.bind(root);
 const click=(selector,element)=>handlers.click({target:{closest:s=>s===selector?element:null}});
 click('[data-guide-step]',steps[5]);assert.match(panel.innerHTML,/Train in Unity Cup/);assert.equal(moves[1].disabled,true);
 click('[data-guide-step]',steps[1]);assert.match(panel.innerHTML,/six remaining tracks/);assert.equal(position.textContent,'Stage 2 of 6');assert.equal(steps[1]['aria-pressed'],'true');
 assert.equal(cancelled,2,'Rapid selections cancel the old illustration and render immediately');
 click('[data-guide-step]',steps[1]);assert.equal(cancelled,2,'The current stage does not replay');
 handlers.keydown({key:'Home',target:{closest:()=>steps[1]},preventDefault(){}});assert.equal(focused,0);assert.equal(moves[0].disabled,true);
 click('[data-guide-move]',moves[0]);assert.equal(position.textContent,'Stage 1 of 6','Previous at the first stage is bounded');
 const before=animations;browser.matchMedia=()=>({matches:true});click('[data-guide-step]',steps[4]);assert.equal(animations,before);assert.match(panel.innerHTML,/remaining Uma is benched/);
 assert.match(guide.walkthrough(),/data-guide-step="4" aria-pressed="true"/,'Stage choice survives a page redraw');
 handlers.toggle({target:{classList:{contains:()=>true},open:true}});assert.match(guide.walkthrough(),/guide-transcript" open/,'Expanded written steps survive refresh');
 click('[data-guide-step]',steps[2]);
 assert.match(panel.innerHTML,/Each team bans two Umas/);
 assert.deepEqual(panel.innerHTML.split('class="guide-ban-pair"').slice(1).map(team=>(team.match(/class="guide-ban-card"/g)||[]).length),[2,2]);
 click('[data-score-place]',scoreButtons[2]);assert.equal(totals.a.textContent,6);assert.equal(totals.b.textContent,1);
 click('[data-score-place]',scoreButtons[4]);assert.equal(totals.a.textContent,7);assert.equal(totals.b.textContent,0);assert.equal(fractions.a,1);assert.equal(fractions.b,0);
 assert.equal(announcement.textContent,'Team A: 7 points. Team B: 0 points.');
 assert.match(guide.scoring(),/data-score-place="2" data-score-team="a" aria-pressed="true"/,'Example choices survive redraw');
 click('[data-score-place]',{dataset:{scorePlace:'9',scoreTeam:'c'}});assert.equal(totals.a.textContent,7);
 assert.equal(JSON.stringify(data.index),untouched,'The scoring illustration cannot change published data');
 console.log('Interactive guide: all scoring combinations, immediate stage changes, bounded controls, keyboard, reduced motion and redraw persistence passed.');
}

// Exercise the real controller: hash history must not replace the page or reset its scroll.
(async()=>{
 const vm=require('node:vm'),listeners={},location=new URL('https://example.test/ddt2/stats.html#build-stats');
 let renders=0,scrolls=0,anchors=0,animations=0,searchHandler,searchResults='';
 const searchInput={value:'',addEventListener:(_name,fn)=>{searchHandler=fn;}},searchList={set innerHTML(v){searchResults=v;}};
 const root={set innerHTML(value){renders++;},addEventListener(){},querySelector:()=>({focus(){}}),querySelectorAll:()=>[],animate(){animations++;}};
 const scene={},section={scrollIntoView(){anchors++;}},document={
  body:{dataset:{}},getElementById:id=>id==='season-root'?root:id==='build-stats'?section:document.body.dataset.section==='clubs'&&id==='season-club-search'?searchInput:id==='season-club-list'?searchList:null,
  querySelector:()=>scene,querySelectorAll:()=>[],addEventListener:(name,fn)=>{listeners['document:'+name]=fn;}
 };
 const browser={addEventListener:(name,fn)=>{listeners[name]=fn;},scrollTo(){scrolls++;}};
 const context={window:browser,document,location,URL,URLSearchParams,console,
  DDT2:{header:()=>'',footer:()=>''},matchMedia:()=>({matches:true}),
  history:{pushState:(_state,_unused,url)=>{location.href=url.href;}},
  Image:class{decode(){return Promise.resolve();}},
  fetch:async path=>({ok:true,json:async()=>path.includes('index')?data.index:path.includes('statistics')?data.stats:data.event})
 };
 const settle=()=>new Promise(resolve=>setImmediate(resolve));
 vm.createContext(context);
 vm.runInContext(fs.readFileSync(require.resolve('../assets/ddt2-matchday.js'),'utf8'),context);
 vm.runInContext(fs.readFileSync(require.resolve('../assets/ddt2-guide.js'),'utf8'),context);
 vm.runInContext(fs.readFileSync(require.resolve('../assets/ddt2-app.js'),'utf8'),context);
 await settle();assert.equal(anchors,1,'Direct section links scroll after data loads');
 const before=renders;location.hash='standings';listeners.popstate();await settle();
 assert.equal(renders,before,'Hash navigation preserves the rendered page');assert.equal(scrolls,0,'Hash navigation preserves native scrolling');
 function click(href){listeners['document:click']({button:0,target:{closest:()=>({href,hasAttribute:()=>false})},preventDefault(){}});}
 click('https://example.test/ddt2/bracket.html');await settle();assert.equal(document.body.dataset.section,'bracket');
 click('https://example.test/ddt2/teams.html');assert.equal(document.body.dataset.section,'clubs');assert.equal(document.title,'Teams · DDT2');
 searchInput.value='OoDv';searchHandler();assert.match(searchResults,/<li>Bl<mark>oodv<\/mark>volf<\/li>/);assert.match(searchResults,/Dominare/);assert(!searchResults.includes('Domineer'));
 searchInput.value='';searchHandler();
 click('https://example.test/ddt2/team.html?id=dominium');assert.equal(document.body.dataset.section,'club');assert.equal(document.title,'Team · DDT2');
 click('https://example.test/ddt2/stats.html#build-stats');await settle();assert.equal(anchors,2,'Cross-page section links reach their target');
 assert.equal(animations,0,'Device reduced-motion preference also covers the fallback transition');
 let cancelled=0;const active=[];
 context.matchMedia=()=>({matches:false});
 root.getAnimations=()=>active.filter(a=>!a.cancelled);
 root.animate=()=>{animations++;const a={cancelled:false,cancel(){this.cancelled=true;cancelled++;}};active.push(a);return a;};
 click('https://example.test/ddt2/clubs.html');click('https://example.test/ddt2/bracket.html');click('https://example.test/ddt2/rules.html');
 assert.equal(document.body.dataset.section,'rules','Rapid clicks reach the latest destination immediately');
 assert(cancelled>=2,'New navigation cancels earlier entrance animations');
 click('https://example.test/ddt2/clubs.html');click('https://example.test/ddt2/rules.html');
 assert.equal(document.body.dataset.section,'rules','Returning to the starting page is not ignored');
 click('https://example.test/ddt2/bracket.html');click('https://example.test/ddt2/rules.html#draft-process');
 assert.equal(document.body.dataset.section,'rules');assert.equal(location.hash,'#draft-process');
 console.log('Navigation: same-page anchors, direct section links, cross-page section links and reduced motion passed.');
})().catch(error=>{console.error(error);process.exitCode=1;});

{
 const participants=[{id:'dominance',name:'Dominance'},{id:'dominant-h',name:'Dominant H'}];
 const final={...data.index.matches.find(m=>m.round==='R4'),participants,status:'ready',scores:null};
 const page={...data,index:{...data.index,matches:[...data.index.matches.filter(m=>m.round!=='R4'),final]}};
 const poster=UI.views.home(page);
 assert.match(poster,/View Grand Final/);
 assert.match(poster,/orfevre.webp/);
 assert.match(poster,/mejiro-palmer.webp/);
 assert.doesNotMatch(poster,/Champion ·/);
 assert.match(UI.views.tracks(page),/data-match-id="r4-m1"[\s\S]*data-match-id="r1-m1"/);
 final.scores={dominance:25,'dominant-h':17};
 assert.doesNotMatch(UI.views.home(page),/Champion ·/);
 final.winner_id='dominance';
 assert.match(UI.views.home(page),/Champion · Dominance/);
 assert.match(UI.views.home(page),/gf-side-1 result-loser/);
}
