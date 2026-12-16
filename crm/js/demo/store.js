/* ==========================================================
   DEMO ONLY · browser storage for the demo data
   ========================================================== */
'use strict';

const DEMO_KEY = 'innersparc.agent.demo.v4';

let mem = null;

const store = {
  read() { try { return JSON.parse(localStorage.getItem(DEMO_KEY)); } catch { return mem; } },
  write(db) { mem = db; try { localStorage.setItem(DEMO_KEY, JSON.stringify(db)); } catch { /* storage blocked */ } }
};

// Returns the demo database, creating or upgrading it when needed.
function demoDb() {
  let d = store.read();
  if (!d) d = seedDemo();
  if (!d.cases) d.cases = seedCases();
  if (!d.convos || !d.pages) Object.assign(d, seedComms());
  if (!d.recruits) d.recruits = seedRecruits();
  if (!d.profiles) d.profiles = {};
  if (!d.agentsDir) Object.assign(d, seedAdmin());
  store.write(d);
  return d;
}
