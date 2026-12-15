// Downloads REAL finished matches from StatsBomb open data (free, on GitHub, no API-Football request spent)
// and turns each one into a compact replay: events with their minute (incl. 45+x / 90+x / extra time) and,
// for every player, each stat action (pass, tackle, shot…) at the minute it happened.
// replay.mjs then serves them minute by minute exactly like API-Football does (lagging running totals).
//
// Data: StatsBomb Open Data (https://github.com/statsbomb/open-data), free for non-commercial use with credit.
// Used here only to test the app on this computer. Nothing is shipped in the app, and data/ is not committed.
//
// Usage: node tools/sim/fetch-real.mjs [max matches]   ->  tools/sim/data/<match id>.json
import fs from 'node:fs';
import path from 'node:path';

const OUT = path.join(path.dirname(new URL(import.meta.url).pathname), 'data');
const RAW = 'https://raw.githubusercontent.com/statsbomb/open-data/master/data/';
const SEASONS = [[43, 106, 'FIFA World Cup 2022', 1], [55, 282, 'UEFA Euro 2024', 4], [9, 281, '1. Bundesliga 2023/2024', 78]];
const MAX = Number(process.argv[2]) || 149;
fs.mkdirSync(OUT, { recursive: true });

const get = async u => { for (let t = 0; t < 4; t++) { try { const r = await fetch(u); if (r.ok) return r.json(); } catch (e) {} await new Promise(r => setTimeout(r, 1000 * (t + 1))); } throw new Error('download failed ' + u); };
const POS = n => /Goalkeeper/.test(n) ? 'G' : /Back|Defender/.test(n) ? 'D' : /Forward|Striker|Wing$/.test(n) && !/Wing Back/.test(n) ? 'F' : 'M';

// API-Football minute of a StatsBomb event: elapsed shown = minute + 1, with added time as 45+x, 90+x, 105+x, 120+x
function apiTime(period, minute) {
  const m = minute + 1, cap = [0, 45, 90, 105, 120][period] || 120;
  return m > cap ? [cap, m - cap] : [Math.max(m, [0, 1, 46, 91, 106][period] || 1), 0];
}

function convert(meta, evs, comp, leagueId) {
  const home = { id: meta.home_team.home_team_id, name: meta.home_team.home_team_name };
  const away = { id: meta.away_team.away_team_id, name: meta.away_team.away_team_name };
  const players = {}, events = [], acts = [];
  const tid = t => t && (t.id === home.id ? 'h' : 'a');
  // Starting XI (with shirt numbers and positions)
  evs.filter(e => e.type.name === 'Starting XI').forEach(e => e.tactics.lineup.forEach(l => {
    players[l.player.id] = { name: l.player.name, num: l.jersey_number, pos: POS(l.position.name), team: tid(e.team), start: true };
  }));
  const periods = {};
  evs.forEach(e => { if (e.period <= 4) periods[e.period] = Math.max(periods[e.period] || 0, e.minute); });
  const add = (e, key, d = 1, who) => { const p = who || (e.player && e.player.id); if (!p || e.period > 4) return; acts.push([e.period, e.minute, e.second, p, key, d]); };
  let lastShooterGoal = null;
  for (const e of evs) {
    const t = e.type.name, pid = e.player && e.player.id;
    if (pid && !players[pid]) players[pid] = { name: e.player.name, num: null, pos: e.position ? POS(e.position.name) : 'M', team: tid(e.team), start: false };
    if (e.period > 4) continue; // shootout: not counted by API-Football
    const [el, ex] = apiTime(e.period, e.minute), T = { period: e.period, el, ex, team: tid(e.team) };
    if (t === 'Pass') {
      const p = e.pass;
      if (p.type && ['Kick Off', 'Throw-in', 'Goal Kick', 'Corner', 'Free Kick'].includes(p.type.name) && p.type.name !== 'Corner') { /* set pieces still count as passes */ }
      add(e, 'passTot');
      if (!p.outcome) add(e, 'passOk');
      if (p.outcome && p.outcome.name === 'Pass Offside') add(e, 'offsides');
      if (p.shot_assist || p.goal_assist) add(e, 'key');
    } else if (t === 'Shot') {
      const s = e.shot, out = s.outcome.name, pen = s.type.name === 'Penalty';
      add(e, 'shotTot'); if (out === 'Goal' || out === 'Saved' || out === 'Saved To Post') add(e, 'shotOn');
      if (out === 'Goal') {
        add(e, 'goal');
        // assist = the pass with goal_assist just before
        const kp = s.key_pass_id && evs.find(x => x.id === s.key_pass_id);
        const ass = kp && kp.pass && kp.pass.goal_assist ? kp.player.id : null;
        if (ass) add(e, 'assist', 1, ass);
        lastShooterGoal = { ...T, type: 'Goal', detail: pen ? 'Penalty' : 'Normal Goal', player: pid, assist: ass };
        events.push(lastShooterGoal);
      } else if (pen) { add(e, 'penMissed'); events.push({ ...T, type: 'Goal', detail: 'Missed Penalty', player: pid, assist: null }); }
    } else if (t === 'Own Goal Against') {
      events.push({ ...T, type: 'Goal', detail: 'Own Goal', player: pid, assist: null, og: true });
    } else if (t === 'Dribble') { add(e, 'dribAtt'); if (e.dribble && e.dribble.outcome && e.dribble.outcome.name === 'Complete') add(e, 'dribOk'); }
    else if (t === 'Dribbled Past') add(e, 'past');
    else if (t === 'Interception') add(e, 'inter');
    else if (t === 'Block') add(e, 'blocks');
    else if (t === 'Duel') {
      const d = e.duel, o = d && d.outcome && d.outcome.name;
      if (d && d.type && d.type.name === 'Tackle') add(e, 'tackles');
      if (o && /Won|Success/.test(o)) add(e, 'duelsWon');
    } else if (t === 'Foul Committed') {
      add(e, 'foulsC'); const f = e.foul_committed || {};
      if (f.penalty) add(e, 'penCommitted');
      if (f.card) cardEv(f.card.name);
    } else if (t === 'Foul Won') { add(e, 'foulsD'); if (e.foul_won && e.foul_won.penalty) add(e, 'penWon'); }
    else if (t === 'Bad Behaviour') { const c = e.bad_behaviour && e.bad_behaviour.card; if (c) cardEv(c.name); }
    else if (t === 'Goal Keeper') {
      const g = e.goalkeeper && e.goalkeeper.type && e.goalkeeper.type.name;
      if (/Shot Saved|Penalty Saved|^Save$/.test(g || '')) add(e, 'saves');
      if (g === 'Penalty Saved') add(e, 'penSaved');
      if (g === 'Goal Conceded' || g === 'Penalty Conceded') add(e, 'conceded');
    } else if (t === 'Offside') add(e, 'offsides');
    else if (t === 'Substitution') {
      const inn = e.substitution.replacement;
      if (!players[inn.id]) players[inn.id] = { name: inn.name, num: null, pos: e.position ? POS(e.position.name) : 'M', team: tid(e.team), start: false };
      events.push({ ...T, type: 'subst', detail: 'Substitution', player: pid, assist: inn.id });
    }
    function cardEv(c) {
      const det = c === 'Yellow Card' ? 'Yellow Card' : c === 'Second Yellow' ? 'Second Yellow card' : 'Red Card';
      events.push({ ...T, type: 'Card', detail: det, player: pid, assist: null });
      add(e, c === 'Yellow Card' ? 'yellow' : 'red');
    }
  }
  // Minutes played (for games.minutes)
  const end = Math.max(...Object.values(periods)) + 1;
  return { id: meta.match_id, comp, leagueId, date: meta.match_date + 'T' + (meta.kick_off || '20:00:00.000').slice(0, 8) + 'Z', home, away,
    score: [meta.home_score, meta.away_score], periods, end, players, events, acts, source: 'StatsBomb open data' };
}

let n = 0;
for (const [c, s, comp, leagueId] of SEASONS) {
  const ms = await get(RAW + `matches/${c}/${s}.json`);
  for (const m of ms) {
    if (n >= MAX) break;
    const file = path.join(OUT, m.match_id + '.json');
    if (fs.existsSync(file)) { n++; continue; }
    const evs = await get(RAW + `events/${m.match_id}.json`);
    fs.writeFileSync(file, JSON.stringify(convert(m, evs, comp, leagueId)));
    n++; process.stdout.write(`${n} ${m.home_team.home_team_name} - ${m.away_team.away_team_name}\n`);
  }
}
console.log('done', n, 'replays in', OUT);
