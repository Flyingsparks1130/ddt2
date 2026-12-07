/* DDT2's public interface. All competition views use the current event index. */
(function(global){
 'use strict';
 const Guide=global.DDT2Guide||(typeof require==='function'?require('./ddt2-guide.js'):null);
 const Matchday=global.DDT2Matchday||(typeof require==='function'?require('./ddt2-matchday.js'):null);
 const Companion=global.CompanionContract||(typeof require==='function'?require('./companion-contract.js'):null);
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const icons={bracket:'<path d="M5 5h9v9H5zM5 26h9v9H5zM27 15h9v9h-9zM14 9h6v20h-6M20 20h7"/>',clubs:'<path d="M20 3 35 9v11c0 9-15 17-15 17S5 29 5 20V9Z"/><path d="m12 14 4 5 4-9 4 9 4-5-2 12H14Z"/>',stats:'<path d="M5 35h31M9 28V18M20 28V6M31 28V12"/>',drafts:'<path d="M7 5h26v31H7Z M13 13h14M13 20h14M13 27h8"/>'};
 const matchLabel=id=>String(id).replace(/^r([1-4])-m(\d+)$/i,(_,round,slot)=>['Round 1','Round 2 / Quarterfinals','Semifinals','Grand Final'][Number(round)-1]+' · Match '+slot);
 const icon=k=>`<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true">${icons[k]||icons.bracket}</svg>`;
 const state=(type,title,description)=>`<div class="season-empty">${icon(type)}<h2>${title}</h2><p>${description}</p></div>`;
 const head=(title,description='')=>`<section class="season-heading"><h1 tabindex="-1">${title}</h1>${description?`<p>${description}</p>`:''}</section>`;
 const metric=(value,label,note='')=>`<div class="season-metric"><strong>${esc(value)}</strong><span>${label}</span>${note?`<small>${note}</small>`:''}</div>`;
 const startDate=event=>event.start_date?new Intl.DateTimeFormat('en-US',{month:'long',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(event.start_date)):'';
 const shortDate=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
 function status(m,roundSchedule,view){
  if(view!=='draft' && m.status!=='ready' && m.status!=='awaiting_opponent'){
   return {complete:'Final',forfeit:'Forfeit',in_progress:'In progress',needs_review:'Under review'}[m.status]||'Pending';
  }
  const date=roundSchedule?.[m.round]?.[view==='draft'?'draft':'races'];
  const when=date?`<time datetime="${esc(date)}">${shortDate.format(new Date(date))}</time>`:'TBD';
  if(view==='draft' && m.draft?.status==='locked'){
   const indicator='<span class="draft-complete"><span aria-hidden="true">✓</span> Draft complete</span>';
   return date?when+' · '+indicator:indicator;
  }
  return when;
 }
 const matchURL=(m,view='results')=>`archive.html?${new URLSearchParams({round:m.round,match:m.id,view})}`;
 const lineup=m=>(m.lineup?.length?m.lineup:m.draft_lineup?.length?m.draft_lineup:m.draft?.roster||[]).filter(p=>!p.benched);
 function art(row){return global.UmaRaceArt?global.UmaRaceArt.figure(row):'<span class="uma-art-placeholder" aria-label="Character artwork unavailable">◇</span>';}
 function match(m,view,teamArtwork,roundSchedule,finalists=[]){return `<a class="season-match${m.round==='R4'&&m.participants?.every(t=>t?.id)?' gf-match':''}" data-match-id="${esc(m.id)}" href="${esc(matchURL(m,view))}"><div class="season-match-meta"><span>${esc(matchLabel(m.id))}</span><span class="match-status">${status(m,roundSchedule,view)}</span></div><div class="season-match-sides">${(m.participants||[]).map((team,i)=>`<section data-club-id="${esc(team?.id)}" class="${Matchday.outcome(m,team)}${finalists.includes(team?.id)?' gf-path':''}"><span class="season-team-label">${team?Matchday.teamCrest(team.id,teamArtwork):''}${esc(team?.name||(m.sources?.[i]?.winner_of?'Winner of '+matchLabel(m.sources[i].winner_of):'To be confirmed'))}${Matchday.winMark(Matchday.outcome(m,team))}</span>${team && m.scores?.[team.id]!=null && (m.winner_id || m.status==='in_progress' || Object.values(m.scores).some(Number))?`<strong class="season-score">${esc(m.scores[team.id])}</strong>`:''}</section>`).join('<span class="season-vs">VS</span>')}</div><div class="season-match-bottom">${view==='draft'?'Match Draft':'Match Details'} <span>↗</span></div></a>`;}

 const finalistArt={111501:'orfevre',106401:'mejiro-palmer'};
 const finalCrown='<svg class="gf-crown" aria-hidden="true" viewBox="0 0 64 46" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12l16 11L32 4l11 19 16-11-8 25H13zM14 42h36"/><path d="m28 25 4-6 4 6-4 6z"/></svg>';
 function championship(index){
  return index.matches.find(m=>m.round==='R4' && m.participants?.length===2 && m.participants.every(t=>t?.id));
 }
 function finalPoster(d,m,onHome){
  const dates=d.event.round_schedule?.[m.round]||{};
  const winner=m.participants.find(t=>t.id===m.winner_id);
  const scored=winner||m.status==='in_progress'||Object.values(m.scores||{}).some(Number);
  const sides=m.participants.map((t,i)=>{
   const artName=finalistArt[d.event.team_artwork?.[t.id]?.card];
   const portrait=artName?`<img class="gf-art" src="assets/ddt2/${artName}.webp" alt="" fetchpriority="high">`:Matchday.teamCrest(t.id,d.event.team_artwork);
   return `<div class="gf-side gf-side-${i} ${Matchday.outcome(m,t)}">${portrait}<div class="gf-name"><a href="team.html?id=${encodeURIComponent(t.id)}">${esc(t.name)}</a>${scored&&m.scores?.[t.id]!=null?`<b>${esc(m.scores[t.id])}</b>`:''}</div></div>`;
  });
  const when=[['draft','Draft'],['races','Races']].filter(([k])=>dates[k]).map(([k,label])=>`<span>${label} <time datetime="${esc(dates[k])}">${shortDate.format(new Date(dates[k]))}</time></span>`).join('');
  return `<section class="gf-poster" aria-label="Grand Final matchup"><div class="gf-stage">${sides[0]}<div class="gf-title">${finalCrown}<p>Dominator Draft Tournament 2</p><h1 tabindex="-1">Grand <em>Final</em></h1>${winner?`<strong class="gf-champion">Champion · ${esc(winner.name)}</strong>`:'<span class="gf-vs" aria-label="versus">VS</span>'}</div>${sides[1]}</div><div class="gf-bar"><div class="gf-dates">${when}</div>${onHome?`<a class="season-button" href="${esc(matchURL(m))}">View Grand Final <span aria-hidden="true">↗</span></a>`:'<a class="season-text-link" href="bracket.html#draw-R4">Tournament Bracket ↗</a>'}</div></section>`;
 }
 function finalRoad(d,m){
  const names={R2:'Quarterfinal',R3:'Semifinal'};
  const teams=m.participants.map(t=>{
   const wins=d.index.matches.filter(r=>names[r.round]&&r.winner_id===t.id).sort((a,b)=>a.round.localeCompare(b.round));
   const links=wins.map(r=>{
    const opponent=r.participants.find(o=>o&&o.id!==t.id);
    if(!opponent)return '';
    const score=r.scores?.[t.id]!=null&&r.scores?.[opponent.id]!=null?`${r.scores[t.id]}–${r.scores[opponent.id]}`:'Win';
    return `<a href="${esc(matchURL(r))}"><small>${names[r.round]}</small><span>vs ${esc(opponent.name)}</span><b>${esc(score)}</b><i aria-hidden="true">↗</i></a>`;
   }).join('');
   return links?`<article><h3>${Matchday.teamCrest(t.id,d.event.team_artwork)}${esc(t.name)}</h3>${links}</article>`:'';
  }).join('');
  return teams?`<section class="gf-road"><header><h2>Road to the Final</h2><a class="season-text-link" href="bracket.html">Full bracket ↗</a></header><div>${teams}</div></section>`:'';
 }


 function home(d){
  const final=championship(d.index);
  if(final?.winner_id==='dominant-h' && final.status==='complete'){
   const winners=final.lineup.filter(p=>p.team_id===final.winner_id).map(p=>p.display_name);
   const poster='assets/ddt2/dominant-h-champions';
   const scored=rankPlayers(d.index.matches);
   const leaders=scored.filter(p=>p.points===scored[0]?.points);
   const mvp=leaders.map(p=>{
    const team=d.index.teams.find(t=>t.id===p.team);
    const runner=final.lineup.find(r=>r.team_id===p.team&&r.display_name===p.name);
    const stream=p.name==='Iviers'&&p.team==='dominance'&&p.points===28;
    return `<article class="champ-mvp"><header><p>Tournament MVP</p><h2>${esc(p.name)}</h2><span>${esc(team?.name)}</span></header>${runner?.card_id?`<img src="${Number(runner.card_id)===102401?'assets/ddt2/mayano-top-gun.webp':'assets/runners/'+Number(runner.card_id)+'.webp'}" alt="" class="mvp-art">`:''}<div class="champ-mvp-total"><strong>${esc(p.points)}</strong><span>Tournament points</span></div><div class="champ-links">${stream?'<a href="assets/ddt2/iviers-tournament-mvp.webp">Open MVP poster ↗</a>':''}<a href="stats.html#player-points">Individual points →</a></div></article>`;
   }).join('');
   return `<section class="champ-edition" aria-label="Tournament champions and MVP"><div class="champ-team"><h1 class="champ-sr" tabindex="-1">Dominant H · Tournament Champions</h1><a href="${poster}.webp" aria-label="Open Dominant H championship poster"><picture><source media="(max-width:650px)" srcset="${poster}-mobile.webp"><img src="${poster}.webp" width="1920" height="1080" fetchpriority="high" alt="Dominant H won the Grand Final 25–24 over Dominance. Champions: ${esc(winners.join(', '))}."></picture></a><div class="champ-links"><a href="${matchURL(final)}">Grand Final results &amp; replays →</a><a href="team.html?id=dominant-h">Meet the champions ↗</a></div></div>${mvp}</section>`+Matchday.hub(d)+Guide.invitation();
  }
  if(final)return finalPoster(d,final,true)+finalRoad(d,final)+Matchday.hub(d)+Guide.invitation();
  const prize=d.event.prize;return `<section class="season-home-hero"><div class="season-home-copy"><p class="season-eyebrow">Dominator Network</p><div class="season-title-art" aria-label="DDT2">DDT<span>2</span></div><h1 tabindex="-1">Who Will Dominate?</h1><p class="season-home-description">${d.event.start_date?`Starts <time datetime="${esc(d.event.start_date)}">${startDate(d.event)}</time>`:"Dominator Draft Tournament 2"}</p><div class="season-home-actions"><a class="season-button" href="bracket.html">Tournament Bracket <span>↗</span></a><a class="season-text-link" href="teams.html">Participating Teams <span>→</span></a></div></div></section>${Matchday.hub(d)}${Guide.invitation()}<section class="season-section"><div class="season-section-top"><h2>Tournament</h2></div><div class="season-entry-grid">${[['bracket','Tournament Bracket','Round structure, matchups and official results.'],['clubs','Participating Teams','Team rosters, selected Umas and submitted builds.'],['stats','Tournament Stats','Team standings, race performance and draft statistics.']].map(([key,title,copy])=>`<a class="season-entry" href="${key==='clubs'?'teams':key}.html">${icon(key)}<h3>${title}</h3><p>${copy}</p><b aria-hidden="true">↗</b></a>`).join('')}</div></section><section class="season-announcements"><div><h2>Announcements</h2><p>${d.event.start_date?`DDT2 begins <time datetime="${esc(d.event.start_date)}">${startDate(d.event)}</time>. Match times will be announced here.`:"Team registration and the match schedule will be announced here."}</p></div><div class="season-prize"><strong>${prize.count}</strong><div><h3>Discord Nitro Prizes</h3><p>Prize allocation will be announced with the tournament rules.</p></div></div></section>`;}
 function bracket(d) {
  const {rounds, matches, teams} = d.index;
  const heading = head('Tournament Bracket',
   rounds.length ? esc(teams.length + ' teams · Single elimination' + (d.event.start_date ? ' · ' + startDate(d.event) : '')) : 'Draw pending');
  if (!rounds.length) return heading + '<div class="season-workspace">' +
   state('bracket', 'Bracket Not Confirmed', 'The draw, rounds and matchups have not been announced.') +
   '</div>';
  const titles = {R1:'Round 1', R2:'Round 2 / Quarterfinals', R3:'Semifinals', R4:'Grand Final'};
  const finalists=championship(d.index)?.participants.map(t=>t.id)||[];
  const shortcuts = rounds.map(r => `<a href="#draw-${esc(r.id)}" class="${r.id==='R4'&&finalists.length?'gf-jump':''}">${esc(r.name || r.id)}</a>`).join('');
  const columns = rounds.map(r => {
   const fixtures = matches.filter(m => m.round === r.id);
   return `<section class="season-bracket-round" id="draw-${esc(r.id)}">
    <header><h2>${esc(titles[r.id] || r.name || r.id)}</h2></header>
    <div class="draw-fixtures">${fixtures.map(m => match(m,undefined,d.event.team_artwork,d.event.round_schedule,finalists)).join('') || '<p>No matches scheduled.</p>'}</div>
   </section>`;
  }).join('');
  return heading + `<div class="draw-toolbar">${Matchday.bracketTools(d)}<a class="season-text-link" href="tracks.html">Matches ↗</a></div>
   <nav class="draw-jumps" aria-label="Jump to round">${shortcuts}</nav>
   <div class="season-workspace draw-panel"><div class="season-bracket-scroll" tabindex="0" aria-label="Tournament rounds">
    <div class="matchday-bracket-board"><svg class="matchday-path-lines" aria-hidden="true" preserveAspectRatio="none"></svg>${columns}</div>
   </div></div>`;
 }
 function matchTabs(view,resultsURL,draftURL){
  return `<nav class="match-view-switch" aria-label="Match views"><a href="${esc(resultsURL)}" ${view==='results'?'aria-current="page"':''}>Results</a><a href="${esc(draftURL)}" ${view==='draft'?'aria-current="page"':''}>Drafts</a></nav>`;
 }
 function matches(d){
  const view=d.params.get('view')==='draft'?'draft':'results';
  const tabs=matchTabs(view,'tracks.html','tracks.html?view=draft');
  const final=championship(d.index);
  const fixtures=final?[final,...d.index.matches.filter(m=>m!==final)]:d.index.matches;
  const cards=fixtures.map(m=>match(m,view,d.event.team_artwork,d.event.round_schedule));
  return head('Matches')+tabs+(cards.length?`<div class="season-match-grid">${cards.join('')}</div>`:'<p class="season-no-data">No matches announced.</p>');
 }
 function members(d,id){return d.index.team_rosters?.[id]?.members||d.index.club_rosters?.[id]?.members||[];}
 function record(d,id){const matches=d.index.matches.filter(m=>m.winner_id&&m.participants.some(p=>p?.id===id));return {wins:matches.filter(m=>m.winner_id===id).length,losses:matches.filter(m=>m.loser_id===id).length,points:matches.reduce((n,m)=>n+(m.scores?.[id]||0),0)};}
 function roster(d,id,showLabel=true,query=''){const rows=members(d,id);return `<div class="season-team-roster">${showLabel?'<div class="season-roster-heading"><span>Players</span></div>':''}${rows.length?`<ul>${rows.map(p=>`<li>${highlightTrainer(p.display_name,query)}</li>`).join('')}</ul>`:'<p>Players have not been announced.</p>'}</div>`;}
 function highlightTrainer(name, query) {
  if (!query) return esc(name);
  const literal = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return String(name).split(new RegExp('(' + literal + ')', 'gi'))
   .map((part, i) => i % 2 ? '<mark>' + esc(part) + '</mark>' : esc(part)).join('');
 }
 function directoryCards(d, query = '') {
  const q = query.trim().toLowerCase();
  const teams = d.index.teams.filter(team => !q || team.name.toLowerCase().includes(q) ||
   members(d, team.id).some(player => player.display_name.toLowerCase().includes(q)));
  const ordered = [...teams.filter(team => team.id === d.favorite), ...teams.filter(team => team.id !== d.favorite)];
  return ordered.map(team => clubCard(d, team, q)).join('') || '<p class="season-no-data">No teams match your search.</p>';
 }
 function clubCard(d,team,query) {
  return `<article class="matchday-club-card">
   <a class="season-club" href="team.html?id=${encodeURIComponent(team.id)}">
    <header><div class="season-crest">${Matchday.teamCrest(team.id,d.event.team_artwork)}</div><h2>${esc(team.name)}</h2><span class="season-club-arrow" aria-hidden="true">↗</span></header>
    ${roster(d,team.id,false,query)}
   </a><div class="matchday-club-actions">${Matchday.followButton(d,team.id)}</div>
  </article>`;
 }
 function clubs(d){return head('Teams')+`<div class="season-toolbar"><p><b>${d.index.teams.length}</b> confirmed teams</p><label class="season-search"><span>Search teams</span><input id="season-club-search" aria-label="Search teams or trainers" type="search" placeholder="Team or player name" ${d.index.teams.length?'':'disabled'}></label></div><div id="season-club-list" class="season-club-grid">${d.index.teams.length?directoryCards(d):`<div class="season-workspace">${state('clubs','Teams to Be Announced','Participating teams and their lineups will be published after registration is confirmed.')}</div>`}</div>`;}
 function teamHeading(d,team) {
  const title=Matchday.teamCrest(team.id,d.event.team_artwork)+esc(team.name);
  const card=d.event.team_artwork?.[team.id]?.card;
  if(!card || !global.UmaRaceArt?.resolve({card_id:card}))return head(title);
  return `<div class="team-art-backdrop" aria-hidden="true">${art({card_id:card})}</div>`+head(title);
 }
 function teamPlayerPoints(d,team,fixtures){
  const players=new Map();
  function player(name){
   if(!players.has(name))players.set(name,{name,total:0,matches:new Map()});
   return players.get(name);
  }
  for(const member of members(d,team.id))player(member.display_name);
  const scored=fixtures.filter(m=>m.player_points_recorded&&m.player_points?.some(p=>p.team_id===team.id&&!p.benched&&p.display_name));
  for(const m of scored)for(const row of m.player_points){
   if(row.team_id!==team.id||!row.display_name||row.benched)continue;
   const p=player(row.display_name),cell=p.matches.get(m.id)||{points:0,dq:false};
   cell.points+=row.points;
   cell.dq||=!!row.disqualified;
   p.matches.set(m.id,cell);
   p.total+=row.points;
  }
  if(!players.size)return '<p class="season-no-data">Players have not been announced.</p>';
  const roundName=id=>d.index.rounds.find(r=>r.id===id)?.name.split(' / ')[0]||id;
  const columns=scored.map(m=>`<th scope="col"><a href="${esc(matchURL(m))}">${esc(roundName(m.round))}<small>vs ${esc(m.participants.find(t=>t&&t.id!==team.id)?.name||'TBD')}</small></a></th>`);
  const rows=[...players.values()].sort((a,b)=>b.total-a.total).map(p=>`<tr><th scope="row">${esc(p.name)}</th><td class="profile-points-total">${p.matches.size?p.total:'—'}</td>${scored.map(m=>{
   const cell=p.matches.get(m.id);
   return `<td>${cell?cell.points:'—'}${cell?.dq?' <abbr class="matchday-dq" title="Disqualified in this matchup">DQ</abbr>':''}</td>`;
  }).join('')}</tr>`);
  return `<div class="profile-points-scroll"><table class="profile-points" aria-label="${esc(team.name)} player points"><thead><tr><th scope="col">Player</th><th scope="col">Total</th>${columns.join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>${scored.length?'':'<p class="season-no-data">Awaiting the first match result.</p>'}`;
 }
 function club(d){const c=d.index.teams.find(c=>c.id===d.params.get('id'));if(!c)return head('Team Details','The requested team is not registered for DDT2.')+`<div class="season-workspace">${state('clubs','Team Not Available','See the current list of confirmed participants.')}<a class="season-empty-link" href="teams.html">View teams →</a></div>`;const r=record(d,c.id);
  const fixtures=d.index.matches.filter(m=>m.participants.some(t=>t?.id===c.id));
  return teamHeading(d,c)
   + `<div class="matchday-club-toolbar"><a class="season-text-link" href="teams.html">← All teams</a>${Matchday.followButton(d,c.id)}<p role="status">${d.followNotice||''}</p></div>
    <div class="profile-grid"><section id="player-points" class="season-section season-team-section profile-roster"><h2>Player Points</h2>${teamPlayerPoints(d,c,fixtures)}</section>
    <section class="season-section season-team-section profile-fixtures"><h2>Matches</h2>${fixtures.length?`<div class="season-match-grid">${fixtures.map(m=>match(m,undefined,d.event.team_artwork,d.event.round_schedule)).join('')}</div>`:'<p class="season-no-data">The draw is pending.</p>'}</section>
    <section class="season-section season-team-section profile-lineup"><h2>Uma Lineup</h2>${Matchday.clubLineup(d,c.id)}</section></div>
    ${r.wins+r.losses?`<div class="season-metrics">${metric(r.wins,'Wins')}${metric(r.losses,'Losses')}${metric(r.points,'Points')}</div>`:''}`;
 }
 function rankPanel(title,rows,note,artKind=''){
  if(!rows?.length)return '';
  function renderRow(row,index){
   let image='';
   if(artKind==='support'&&row.thumbnail){
    const [sheet,column,line]=row.thumbnail;
    image=`<i class="stat-card-art" aria-hidden="true" style="background-image:url(assets/supports/stats-${Number(sheet)}.webp);background-position:${Number(column)*20}% ${Number(line)*100/3}%"></i>`;
   }else if(artKind&&row.image){
    image=`<img class="stat-rank-art" src="${esc(row.image)}" alt="" loading="lazy">`;
   }
   return `<li><span>${row.rank||index+1}</span>${image}<strong>${esc(row.name)}</strong><b>${row.count}</b></li>`;
  }
  return `<article class="season-stat-panel"><header><h2>${title}</h2><p>${note}</p></header><ol class="season-rank-list">${rows.slice(0,10).map(renderRow).join('')}</ol></article>`;
 }
 function draftRanking(title,group,choices){
  const options=Object.keys(choices);
  const panels=options.map((key,i)=>{
   const rows=group?.[key]||[];
   const renderRows=list=>list.map(row=>`<li><span>${esc(row.rank)}</span>${row.image?`<img src="${esc(row.image)}" alt="" width="42" height="42" loading="lazy">`:''}<div><strong>${esc(row.outfit||row.name)}</strong>${row.outfit?`<small>${esc(row.name)}</small>`:''}</div><b>${esc(row.count)}</b></li>`).join('');
   return `<div data-ranking="${key}"${i?' hidden':''}><p class="ranking-note">${choices[key][1]}</p>${rows.length?`<ol class="draft-ranking-list">${renderRows(rows.slice(0,5))}</ol>${rows.length>5?`<details><summary>Show ${rows.length-5} more</summary><ol class="draft-ranking-list" start="6">${renderRows(rows.slice(5))}</ol></details>`:''}`:'<p>No entries in completed drafts.</p>'}</div>`;
  }).join('');
  return `<article class="season-stat-panel draft-ranking"><header><h2>${title}</h2><select data-ranking-select aria-label="${title} ranking">${options.map(k=>`<option value="${k}">${choices[k][0]}</option>`).join('')}</select></header>${panels}</article>`;
 }
 function rankPlayers(matches){
  const players=new Map();
  for(const match of matches){
   if(!match.player_points_recorded)continue;
   for(const row of match.player_points||[]){
    if(!row.display_name||row.benched)continue;
    const key=JSON.stringify([row.team_id,row.display_name]);
    const entry=players.get(key)||{name:row.display_name,team:row.team_id,points:0};
    entry.points+=row.points;
    if(matches.length===1)entry.dq=!!row.disqualified;
    players.set(key,entry);
   }
  }
  return [...players.values()].sort((a,b)=>b.points-a.points||a.name.localeCompare(b.name));
 }
 function individualPoints(d,matches){
  const sorted=rankPlayers(matches);
  if(!sorted.length)return '';
  const teams=new Map(d.index.teams.map(t=>[t.id,t.name]));
  let rank=0;
  const rows=sorted.map((p,i)=>{
   if(!i||p.points!==sorted[i-1].points)rank=i+1;
   return `<tr><td>${rank}</td><th scope="row">${esc(p.name)}${p.dq?' <small class="matchday-dq">DQ</small>':''}</th><td>${esc(teams.get(p.team)||p.team)}</td><td><strong>${esc(p.points)}</strong></td></tr>`;
  });
  const table=items=>`<div class="season-table-wrap player-points-table"><table aria-label="Individual points"><thead><tr><th>Rank</th><th>Player</th><th>Team</th><th>Points</th></tr></thead><tbody>${items.join('')}</tbody></table></div>`;
  const limit=matches.length===1?rows.length:5;
  return `<section id="player-points" class="season-stat-panel"><header><h2>Individual Points</h2><p>${matches.length===1?'Points earned in this matchup.':'Total points earned across published matchups.'}</p></header>${table(rows.slice(0,limit))}${rows.length>limit?`<details><summary>Show remaining ${rows.length-limit} players</summary>${table(rows.slice(limit))}</details>`:''}</section>`;
 }
 function stats(d){
  const s=d.stats?.statistics||{}, c=s.coverage||{}, draft=s.drafts;
  const teams=d.index.teams.map(t=>({...t,...record(d,t.id)})).sort((a,b)=>b.wins-a.wins||b.points-a.points||a.name.localeCompare(b.name));
  const played=d.index.matches.some(m=>m.winner_id);
  const raceRanks=rankPanel('Umas Ran',s.umas_ran,'Matchups run by each Uma. All outfits count together.','uma')+
   rankPanel('Support Cards',s.support,'Builds using each support card.','support')+
   rankPanel('Fielded Lineups',s.fielded,'Active selections in submitted match lineups.','uma');
  const sum=rows=>(rows||[]).reduce((n,r)=>n+r.count,0);
  const metrics=`<div class="season-metrics">${metric(draft?.matches||0,'Completed Drafts')}${metric(sum(draft?.umas.picks),'Uma Picks')}${metric(sum(draft?.tracks.scheduled),'Scheduled Races')}${metric(c.reported_races||0,'Recorded Races')}</div>`;
  const individual=individualPoints(d,d.index.matches);
  const nav='<nav class="season-stat-nav" aria-label="Statistics sections">'+(individual?'<a href="#player-points">Individual Points</a>':'')+'<a href="#standings">Team Standings</a><a href="#draft-stats">Drafts</a>'+(raceRanks?'<a href="#race-stats">Race Statistics</a>':'')+(c.builds?'<a href="#build-stats">Build Statistics</a>':'')+'</nav>';
  let drafts='<p class="season-no-data">Draft rankings will appear after a matchup’s draft is complete.</p>';
  if(draft?.matches){
   const umas=draftRanking('Uma Outfits',draft.umas,{
    picks:['All Picks','Selections from both pick phases, including picks later vetoed.'],
    eligible:['Eligible Picks','Selections remaining after Uma vetoes.'],
    prebans:['Pre-Bans','Outfits banned before either team picked.'],
    vetoes:['Vetoes','Picked outfits removed by the opponent.']
   });
   const tracks=draftRanking('Courses',draft.tracks,{
    scheduled:['Race Schedule','Regular races on the final schedules.'],
    picks:['Map Picks','All course picks before track vetoes.'],
    vetoes:['Track Vetoes','Courses removed by the opposing team.'],
    reserve:['Tiebreakers','Reserve courses scheduled if a matchup needs a seventh race.']
   });
   const distances=Object.entries(draft.distances),max=Math.max(1,...distances.map(([,v])=>v));
   drafts=`<div class="season-stat-grid">${umas}${tracks}</div><section class="season-stat-panel distance-mix"><header><h2>Scheduled Race Distances</h2></header><div>${distances.map(([label,n])=>`<div><span>${esc(label)}</span><b>${n}</b><div class="distance-track"><i style="width:${100*n/max}%"></i></div></div>`).join('')}</div></section>`;
  }
  const table=`<div class="season-table-wrap"><table><thead><tr><th scope="col">Team</th><th scope="col">Played</th><th scope="col">Won</th><th scope="col">Lost</th><th scope="col">Points</th></tr></thead><tbody>${teams.map(t=>`<tr><th scope="row"><a href="team.html?id=${encodeURIComponent(t.id)}">${Matchday.teamCrest(t.id,d.event.team_artwork)}${esc(t.name)}</a></th><td>${t.wins+t.losses}</td><td>${t.wins}</td><td>${t.losses}</td><td>${t.points}</td></tr>`).join('')}</tbody></table></div>`;
  const standings=`<section class="season-stat-panel" id="standings"><header><h2>Team Standings</h2></header>${played?table:'<p>Standings will appear after the first confirmed matchup.</p>'}</section>`;
  const racePanels=raceRanks?`<div class="season-stat-grid" id="race-stats">${raceRanks}</div>`:'';
  const builds=c.builds?`<section class="season-stat-panel" id="build-stats"><header><h2>Build Statistics</h2><p>Median base stats across ${c.builds} verified builds.</p></header><div class="season-build-stats">${[['speed','Speed'],['stamina','Stamina'],['power','Power'],['guts','Guts'],['wisdom','Wit']].map(([k,n])=>`<div><span>${n}</span><strong>${s.distributions?.[k]?.n?Math.round(s.distributions[k].median):'—'}</strong></div>`).join('')}</div></section>`:'';
  return head('Tournament Stats')+metrics+nav+individual+standings+`<section id="draft-stats">${drafts}</section>`+racePanels+builds;
 }
 function rules(d){return head('Tournament Rules','Draft format, build requirements and match scoring.')+`
  ${d.event.start_date?`<p class="season-home-description">Tournament starts <time datetime="${esc(d.event.start_date)}">${startDate(d.event)}</time>.</p>`:''}
  <div class="season-rules-grid"><section class="season-stat-panel"><header><h2>What Is a Draft?</h2></header><p>Two teams of five trainers race on six tracks chosen during the draft. Each trainer enters one Uma from their team’s picks and uses the same build throughout the match.</p><a class="season-text-link" href="#draft-process">Draft Process ↓</a></section><section class="season-stat-panel season-rules-prize"><p class="season-eyebrow">Prize pool</p><strong>${d.event.prize.count}</strong><h2>Discord Nitro Prizes</h2><p>Prize allocation will be announced separately.</p></section></div>
  ${Guide.walkthrough()}
  <div class="season-rules-grid season-section"><section class="season-stat-panel"><header><h2>Match Scoring</h2></header><p>The top three finishers in each race earn points for their team.</p><div class="matchday-points"><div><span>1st place</span><strong>4</strong><small>points</small></div><div><span>2nd place</span><strong>2</strong><small>points</small></div><div><span>3rd place</span><strong>1</strong><small>point</small></div></div><p>Each match lasts <strong>4–7 races</strong>. The first team to reach <strong>25 points</strong> wins, and the match ends immediately. A team can reach 25 as early as the fourth race.</p><p>If neither team reaches 25 after six races, they run a seventh race on the tiebreaker track drawn at the start of the draft. The tiebreaker uses the same 4/2/1 scoring.</p></section><section class="season-stat-panel"><header><h2>Build Requirements</h2></header><ul class="matchday-requirements"><li>Each trainer must submit exactly one Uma from their team’s final lineup.</li><li>All builds must be trained in <strong>Unity Cup</strong>.</li><li>Training and submission must be completed within the 24-hour window.</li><li>The same submitted build must be used for every race, including the tiebreaker.</li></ul></section></div>${Guide.scoring()}`;}

 function results(m){
  const draft=m.draft||{}, slots=new Map();
  const slot=number=>{
   if(!slots.has(number))slots.set(number,{number,files:[]});
   return slots.get(number);
  };
  (draft.final_tracks||[]).forEach((track,i)=>{slot(i+1).track=track;});
  if(draft.tiebreaker_track)slot(7).track=draft.tiebreaker_track;
  for(const race of m.reported_results?.races||[])slot(Number(race.number)).result=race;
  const archives=new Map();
  for(const file of m.races||[]){
   if(!archives.has(file.race_folder))archives.set(file.race_folder,[]);
   archives.get(file.race_folder).push(file);
  }
  for(const [folder,files] of archives){
   const number=Number(folder.match(/^\d+/)?.[0]);
   if(number)slot(number).files.push(...files);
   else slots.set(folder,{files,track:folder});
  }
  const rows=[...slots.values()].sort((a,b)=>(a.number||Infinity)-(b.number||Infinity)).map(s=>{
   const r=s.result, label=s.number===7?'Tiebreaker':s.number?'Race '+s.number:'Race';
   const file=s.files[0];
   const course=resultCourse(s.track,r,file);
   const replay=m.helper_replays?.[r?.fingerprint];
   const query={round:m.round,match:m.id};
   const confirmed=Boolean(r||file);
   const winner=r?.podium?.find(p=>p.place===1)?.display_name;
   let href,action;
   if(replay&&replay.number===s.number){
    href='race.html?'+new URLSearchParams({...query,replay:r.fingerprint});action='Watch replay';
   }else if(file){
    href='race.html?'+new URLSearchParams({...query,race:file.race_folder,...(s.files.length===1?{file:file.id}:{})});action='Race analysis';
   }else if(r?.source==='horseACT'&&m.companion_series){
    href='companion.html?'+new URLSearchParams({match:m.companion_series.id,race:r.number})+'#race-results';action='View results';
   }
   const status=m.winner_id?'Not needed':s.number===7?'If needed':'Awaiting result';
   const content=courseRow(label,course,winner)+`<span class="result-action">${esc(action||(confirmed?'Podium':status))}${href?' →':''}</span>`;
   if(href)return `<li><a class="course-row" href="${esc(href)}">${content}</a></li>`;
   if(r)return `<li><details><summary class="course-row">${content}</summary><ol class="podium-list">${(r.podium||[]).map(p=>`<li><span>${esc(p.place)}</span><strong>${esc(p.display_name||p.uma)}</strong><b>+${esc(p.points)}</b></li>`).join('')}</ol></details></li>`;
   return `<li><div class="course-row result-pending">${content}</div></li>`;
  });
  return `<section class="season-section match-race-results"><h2>Race Results</h2>${m.companion_conflict?'<p>Results are under review.</p>':''}${m.companion_series?.manualOverride?'<p>Scores adjusted by the tournament organizer.</p>':''}${rows.length?`<ol class="match-result-list">${rows.join('')}</ol>`:'<p class="season-no-data">Awaiting the race schedule.</p>'}</section>`;
 }
 const weatherAndSeasons=new Set(['sunny','cloudy','rainy','snowy','spring','summer','fall','winter']);
 const courseSymbols=new Set(['left','right','turf','dirt','firm','good','soft','heavy']);
 function conditionBadge(value){
  const key=value.toLowerCase();
  let icon='';
  if(weatherAndSeasons.has(key))icon=`<img alt="" width="22" height="22" src="assets/track-conditions/${key}.png">`;
  if(courseSymbols.has(key))icon=`<svg aria-hidden="true" width="20" height="20"><use href="assets/track-conditions/course.svg#${key}"/></svg>`;
  return `<span class="course-condition" data-condition="${esc(key)}">${icon}${esc(value)}</span>`;
 }
 function distanceBadge(track,metres){
  const distance=metres??Number(track.replace(/,/g,'').match(/\b(\d{3,4})\s*m\b/i)?.[1]);
  const label=Matchday.distanceType(distance);
  return label?` <span class="course-distance">${label}</span>`:'';
 }
 function parseCourse(track=''){
  const [first,...conditions]=track.split(' · ');
  const title=/^[\d,]+\s*m$/i.test(conditions[0]||'')?first+' '+conditions.shift():first;
  return {title,conditions};
 }
 function resultCourse(scheduled,result,file){
  const draft=parseCourse(scheduled);
  const actual=result?.source!=='manual'&&result?.track;
  const course=parseCourse(actual||file?.race_folder.replace(/^\d+\s*-\s*/,'')||scheduled||'Course unavailable');
  if(result?.recordedTrack){
   const t=result.recordedTrack,{surface,season,weather,going}=Companion.courseConditions(t);
   // The Helper captures the venue and distance but omits the course direction.
   const venue=draft.title.replace(/\s*\((?:outer|inner)\)/ig,'').replace(/\s*[\d,]+\s*m$/i,'').trim();
   const sameRoute=venue&&venue.toLowerCase()===t.name?.toLowerCase()&&
    Number(draft.title.replace(/,/g,'').match(/(\d+)\s*m$/i)?.[1])===t.distance&&draft.conditions.includes(surface);
   if(sameRoute)course.title=draft.title;
   course.conditions=[surface,sameRoute&&draft.conditions.find(v=>/^(left|right)$/i.test(v)),season,weather==='Snow'?'Snowy':weather,going].filter(Boolean);
  }else if(file?.course&&!actual){
   const c=file.course;
   if(c.distance_m&&!/\d\s*m\b/i.test(course.title))course.title+=' '+c.distance_m+' m';
   course.conditions=[c.surface,c.turn,c.season,c.weather==='Snow'?'Snowy':c.weather,({Good:'Firm',Soft:'Good',Hard:'Soft',Bad:'Heavy'})[c.condition]||c.condition].filter(v=>typeof v==='string'&&v&&v!=='Unknown');
  }
  return course;
 }
 function courseRow(label,{title,conditions},winner){
  return `<span class="course-race-label">${esc(label)}</span><span class="course-title"><strong>${esc(title)}</strong>${distanceBadge(title)}${winner?`<small>1st · ${esc(winner)}</small>`:''}</span><span class="course-conditions">${conditions.map(conditionBadge).join('')}</span>`;
 }
 function scheduleRow(track,label){
  return `<li><div class="course-row">${courseRow(label,parseCourse(track))}</div></li>`;
 }
 function umaTile(entry, status=''){
  const portrait=entry.portrait|| (Number.isInteger(entry.variant_id)?'assets/runners/'+entry.variant_id+'.webp':'');
  const art=portrait?`<img src="${esc(portrait)}" alt="">`:'';
  const card=global.UmaRaceArt?.resolve(entry);
  const name=card?.character_name||entry.uma;
  return `<li class="draft-uma-tile${status?' is-out':''}"><div class="draft-portrait">${art}${status?`<span class="draft-stamp">${status}</span>`:''}</div><span class="draft-uma-name">${esc(card?.outfit_name||name)}${card?.outfit_name?`<small class="draft-outfit">${esc(name)}</small>`:''}</span></li>`;
 }
 function draftBoard(m,teamArtwork){
  const draft=m.draft||{},teams=(m.participants||[]).filter(Boolean);
  if(teams.length===2 && teams[1].id===draft.track_picks?.[0]?.team_id)teams.reverse();
  const names=new Map(teams.map(t=>[t.id,t.name]));
  const schedule=(draft.final_tracks||[]).map((track,i)=>scheduleRow(track,'Race '+(i+1)));
  if(draft.tiebreaker_track)schedule.push(scheduleRow(draft.tiebreaker_track,'Tiebreaker'));
  const trackVetoes=(draft.track_vetoes||[]).map(v=>`<li><span aria-hidden="true">×</span><div><s>${esc(v.track)}</s>${distanceBadge(v.track)}</div><small>Vetoed by ${esc(names.get(v.team_id)||v.team_id)}</small></li>`);
  const courses=`<section class="season-section draft-schedule"><h2>Race Schedule</h2>${schedule.length?`<ol class="draft-course-list">${schedule.join('')}</ol>`:'<p class="season-no-data">Draft tracks unavailable.</p>'}${trackVetoes.length?`<h3>Track Vetoes</h3><ul class="draft-track-vetoes">${trackVetoes.join('')}</ul>`:''}</section>`;
  const actions=key=>m.draft_uma_actions?.[key]||draft[key]||[];
  const teamHeader=t=>`<h3>${Matchday.teamCrest(t.id,teamArtwork)}${esc(t.name)}</h3>`;
  const bans=[],picks=[];
  for(const team of teams){
   const byTeam=rows=>rows.filter(r=>r.team_id===team.id);
   const pre=byTeam(actions('uma_pre_bans'));
   if(pre.length)bans.push(`<article class="draft-team">${teamHeader(team)}<ul class="draft-ban-grid">${pre.map(r=>umaTile(r,'Banned')).join('')}</ul></article>`);
   const vetoes=actions('uma_bans').filter(r=>r.team_id!==team.id);
   const removed=new Set(vetoes.map(r=>r.uma));
   const selected=byTeam(actions('uma_selections'));
   const eligible=selected.length?selected:[...byTeam(actions('uma_picks')).filter(r=>!removed.has(r.uma)),...byTeam(actions('uma_additions'))];
   const out=vetoes.map(v=>`<div class="draft-removed"><ul>${umaTile(v,'Vetoed')}</ul><small>Vetoed by <strong>${esc(names.get(v.team_id)||v.team_id)}</strong></small></div>`).join('');
   if(eligible.length||out)picks.push(`<article class="draft-team">${teamHeader(team)}<ul class="draft-pick-grid">${eligible.map(r=>umaTile(r)).join('')}</ul>${out}</article>`);
  }
  const section=(title,teams)=>teams.length?`<section class="season-section draft-uma-section"><h2>${title}</h2><div class="draft-team-grid">${teams.join('')}</div></section>`:'';
  return `<div class="draft-board">${courses}${section('Uma Pre-Bans',bans)}${section('Uma Picks',picks)}</div>`;
 }
 function archive(d){
  const m=d.index.matches.find(m=>m.id===d.params.get('match'));
  if(!m)return bracket(d);
  const view=d.params.get('view')==='draft'?'draft':'results';
  const details=[esc(matchLabel(m.id)),status(m,d.event.round_schedule,view)];
  if(m.draft?.external_match_id)details.push('Match ID '+esc(m.draft.external_match_id));
  if(m.draft?.notes)details.push(esc(m.draft.notes));
  const final=m===championship(d.index);
  const title=final?finalPoster(d,m,false)+(details.length>2?'<p>'+details.slice(2).join(' · ')+'</p>':''):head('Match Details',details.join(' · '));
  const panels=title+matchTabs(view,matchURL(m),matchURL(m,'draft'))+(final?'':Matchday.entrance(d,m));
  if(final)return panels+(view==='draft'?draftBoard(m,d.event.team_artwork):results(m)+individualPoints(d,[m])+(lineup(m).length?`<section class="season-section"><h2>Lineups</h2>${Matchday.lineups(d,m)}</section>`:''))+finalRoad(d,m);
  return panels+
   (view==='draft'?draftBoard(m,d.event.team_artwork):results(m)+individualPoints(d,[m])+`<section class="season-section"><h2>Lineups</h2>${Matchday.lineups(d,m)}</section>`);
 }
 const views={home,bracket,tracks:matches,clubs,club,stats,rules,archive};
 global.DDT2Views={views,record,lineup,match,esc};
 if(typeof module!=='undefined'&&module.exports){module.exports=global.DDT2Views;return;}
 const root=document.getElementById('season-root');if(!root)return;
 document.addEventListener('change',event=>{
  const select=event.target.closest?.('[data-ranking-select]');
  if(select)for(const panel of select.closest('.draft-ranking').querySelectorAll('[data-ranking]'))panel.hidden=panel.dataset.ranking!==select.value;
 });
 const routes={index:'home',bracket:'bracket',tracks:'tracks',clubs:'clubs',club:'club',teams:'clubs',team:'club',stats:'stats',rules:'rules',archive:'archive'};
 let data,currentURL=location.href,navigating=false,clubQuery='',refreshing=false;
 const read=async p=>{const r=await fetch(p,{cache:'no-store'});if(!r.ok)throw Error('Tournament information could not be loaded.');return r.json();};
 const page=u=>routes[u.pathname.split('/').pop().replace('.html','')||'index']||'home';
 const pose=key=>['bracket','stats','tracks','archive'].includes(key)?'assets/ddt2/gentildonna-concept.png':'assets/ddt2/gentildonna-race.png';
 const scene=document.querySelector('.season-scene');
 function render(url,focus){const key=page(url);data.params=url.searchParams;root.innerHTML=(data.index.companion_warning?'<p class="season-no-data" role="status">'+esc(data.index.companion_warning)+'</p>':'')+views[key](data);document.body.dataset.section=key;document.title=({home:'DDT2 · Who Will Dominate?',bracket:'Bracket · DDT2',tracks:'Matches · DDT2',clubs:'Teams · DDT2',club:'Team · DDT2',stats:'Stats · DDT2',rules:'Rules · DDT2',archive:'Match · DDT2'})[key];const navKey=key==='archive'?'tracks':key==='club'?'clubs':key;document.querySelectorAll('.season-header .ddt-nav a').forEach(link=>{if(page(new URL(link.href,location.href))===navKey)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');});document.querySelector('.season-character').src=pose(key);currentURL=url.href;document.querySelectorAll('[data-art-id]').forEach(global.UmaRaceArt?.attach||(()=>{}));const input=document.getElementById('season-club-search');if(input){input.value=clubQuery;const filter=()=>{clubQuery=input.value;document.getElementById('season-club-list').innerHTML=directoryCards(data,clubQuery);global.UmaRaceArt?.attachAll();};input.addEventListener('input',filter);if(clubQuery)filter();}Matchday.present(root,data);Guide.present(root,key);if(focus)root.querySelector('h1')?.focus({preventScroll:true});}
 function redraw(){
  const active=document.activeElement, group=active?.closest?.('[data-lineup-group]');
  const saved={id:active?.id,follow:active?.dataset?.follow,runner:active?.dataset?.runner,group:group?.dataset.lineupGroup};
  render(new URL(location.href),false);
  let target=saved.id&&document.getElementById(saved.id);
  if(!target&&saved.follow!==undefined)target=[...root.querySelectorAll('[data-follow]')].find(el=>el.dataset.follow===saved.follow);
  if(!target&&saved.runner!==undefined)target=[...root.querySelectorAll('[data-lineup-group]')].find(el=>el.dataset.lineupGroup===saved.group)?.querySelectorAll('[data-runner]')[Number(saved.runner)];
  target?.focus({preventScroll:true});
 }
 Matchday.bind(root,()=>data,redraw);Guide.bind(root);
 async function refreshPublished(){
  if(!data||refreshing||navigating||document.hidden)return;
  refreshing=true;
  try{
   const [index,stats]=await Promise.all([read('data/tournament-index.json').then(index=>global.DDT2CompanionFeed?global.DDT2CompanionFeed.merge(index):index),read('data/tournament-statistics.json')]);
   if(index.id!==data.index.id||!Array.isArray(index.matches)||!Array.isArray(index.teams))throw Error('Invalid event update');
   const changed=JSON.stringify(index)!==JSON.stringify(data.index),recovered=data.syncError;
   data.syncError=false;
   if(changed){data.index=index;data.stats=stats;data.favorite=Matchday.preference.get(data.event.id,index.teams);}
   if(changed||recovered)redraw();
  }catch{if(!data.syncError){data.syncError=true;redraw();}}
  finally{refreshing=false;}
 }
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshPublished();});
 window.setInterval?.(refreshPublished,60000);
 function scrollToSection(url,reset=false){let target;try{target=url.hash&&document.getElementById(decodeURIComponent(url.hash.slice(1)));}catch{}if(target)target.scrollIntoView({behavior:'instant',block:'start'});else if(reset)window.scrollTo({top:0,behavior:'instant'});}
 function navigate(url,{historyChange=true}={}){
  navigating=true;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stage=document.querySelector('.season-character-stage'),character=document.querySelector('.season-character');
  const before=!reduced&&stage?.getBoundingClientRect?.();
  const previous=character?.getAttribute?.('src');
  const leaving=!reduced&&previous!==pose(page(url))?character?.cloneNode?.(false):null;
  const opacity=Number(global.getComputedStyle?.(root)?.opacity??1);
  for(const element of [root,stage,character])element?.getAnimations?.().forEach(a=>a.cancel());
  stage?.querySelectorAll?.('.season-character-leaving').forEach(el=>el.remove());
  try{
   if(historyChange)history.pushState({},'',url);
   render(url,true);scrollToSection(url,true);Matchday.present(root,data,{enter:true});
   if(!reduced&&page(url)!=='archive'){
    const timing={duration:360,easing:'cubic-bezier(.22,1,.36,1)'};
    root.animate([{opacity:Math.max(.35,Math.min(.65,opacity)),transform:'translateY(6px)'},{opacity:1,transform:'none'}],timing);
    const after=stage?.getBoundingClientRect?.();
    if(before&&before.bottom>0&&before.top<(global.innerHeight||Infinity)&&after?.width&&after?.height){
     stage.style.transformOrigin='top left';
     stage.animate([{transform:'translate('+ (before.left-after.left)+'px,'+(before.top-after.top)+'px) scale('+(before.width/after.width)+','+(before.height/after.height)+')'},{transform:'none'}],{...timing,duration:460});
    }
    if(leaving&&stage){
     leaving.classList.add('season-character-leaving');stage.append(leaving);
     const fade=leaving.animate([{opacity:1},{opacity:0}],{...timing,duration:220});
     fade.finished.then(()=>leaving.remove(),()=>leaving.remove());
     character.animate([{opacity:0,transform:'translateX(12px)'},{opacity:1,transform:'none'}],{...timing,duration:420});
    }
   }
  }catch{if(currentURL!==url.href)location.assign(url.href);}
  finally{navigating=false;}
 }
 document.addEventListener('click',e=>{const link=e.target.closest('a[href]');if(!link||e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||link.hasAttribute('download')||link.target&&link.target!=='_self')return;const u=new URL(link.href,location.href),now=new URL(location.href),file=u.pathname.split('/').pop().replace('.html','');if(u.origin!==now.origin||u.pathname.slice(0,u.pathname.lastIndexOf('/'))!==now.pathname.slice(0,now.pathname.lastIndexOf('/'))||!(file in routes))return;if(!navigating&&u.pathname===now.pathname&&u.search===now.search&&u.hash)return;e.preventDefault();if(!navigating&&u.href===currentURL){window.scrollTo({top:0,behavior:'smooth'});return;}navigate(u);});
 window.addEventListener('popstate',()=>{if(!data)return;const next=new URL(location.href),previous=new URL(currentURL);if(next.pathname===previous.pathname&&next.search===previous.search){currentURL=next.href;return;}navigate(next,{historyChange:false});});
 document.querySelector('.season-footer').innerHTML=DDT2.footer();document.querySelector('.season-header').innerHTML=DDT2.header(page(new URL(location.href)));
 Promise.all([read('data/tournament-index.json').then(index=>global.DDT2CompanionFeed?global.DDT2CompanionFeed.merge(index):index),read('data/tournament-statistics.json'),read('config/event.json'),global.UmaRaceArt?.load(),read('assets/support-cards.json').catch(()=>({cards:{}}))]).then(([index,stats,event,_art,supports])=>{data={index,stats,event,supports,favorite:Matchday.preference.get(event.id,index.teams)};render(new URL(location.href),false);scrollToSection(new URL(location.href));Matchday.present(root,data,{enter:true});for(const src of ['assets/ddt2/gentildonna-race.png','assets/ddt2/gentildonna-concept.png']){const im=new Image();im.src=src;im.decode().catch(()=>{});}}).catch(()=>{root.innerHTML='<section class="season-workspace season-load-error"><h1>Tournament Information Unavailable</h1><p>Please refresh to try again.</p><button class="season-button" onclick="location.reload()">Refresh</button></section>';});
})(typeof window!=='undefined'?window:globalThis);
