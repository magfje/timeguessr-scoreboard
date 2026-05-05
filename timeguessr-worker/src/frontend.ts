export function html(baseUrl: string) {
  const origin = new URL(baseUrl).origin;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>TimeGuessr Scoreboard</title>
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css" />
<script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"><\/script>
<link href="https://fonts.googleapis.com/css2?family=DM+Mono:wght@300;400;500&family=Fraunces:ital,opsz,wght@0,9..144,300..900;1,9..144,300..900&display=swap" rel="stylesheet">
<style>
  :root {
    --bg: #0a0c0f;
    --surface: #12151a;
    --surface2: #1a1e25;
    --border: #2a2f3a;
    --text: #e8e4dd;
    --text-dim: #8a8578;
    --accent: #e8c46c;
    --accent-dim: #b8943c;
    --green: #6bcb77;
    --red: #ee6b6b;
    --blue: #6ba3cb;
    --orange: #cb956b;
    --purple: #9b7bcb;
  }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body {
    background: var(--bg); color: var(--text);
    font-family: 'DM Mono', monospace; font-size: 13px;
    min-height: 100vh; overflow-x: hidden;
  }

  .header-bookmarklet { display:flex; flex-direction:row; align-items:center; gap:8px; }
  .bookmarklet-hint { font-size: 10px; color: var(--text-dim); }
  /* Header */
  .header {
    padding: 20px 28px 16px;
    border-bottom: 1px solid var(--border);
    display: flex; align-items: center; justify-content: space-between;
    flex-wrap: wrap; gap: 10px;
  }
  .header-left { display: flex; align-items: center; gap: 14px; }
  .header h1 {
    font-family: 'Fraunces', serif; font-weight: 400;
    font-size: 22px; letter-spacing: -0.5px;
  }
  .header h1 span { color: var(--accent); font-style: italic; }
  .badge {
    background: var(--surface2); border: 1px solid var(--border);
    padding: 4px 10px; font-size: 10px; color: var(--text-dim);
    letter-spacing: 1px; text-transform: uppercase;
  }
  .badge-accent { border-color: var(--accent-dim); color: var(--accent); }
  .header-nav { display: flex; gap: 4px; }
  .nav-btn {
    background: var(--surface2); border: 1px solid var(--border);
    color: var(--text-dim); padding: 5px 11px;
    font-family: 'DM Mono', monospace; font-size: 11px;
    cursor: pointer; text-decoration: none; transition: all 0.2s;
  }
  .nav-btn:hover, .nav-btn.active { border-color: var(--accent-dim); color: var(--text); }

  /* Group banner */
  .group-banner {
    padding: 10px 28px;
    background: var(--surface);
    border-bottom: 1px solid var(--border);
    display: flex; align-items: center; justify-content: space-between;
    font-size: 12px;
  }
  .group-banner-name {
    font-family: 'Fraunces', serif; font-size: 15px;
    color: var(--accent); font-style: italic;
  }
  .group-members-count { color: var(--text-dim); font-size: 11px; }

  /* Layout */
  .main-grid {
    display: grid; grid-template-columns: 1fr 480px;
    min-height: calc(100vh - 110px);
  }
  @media (max-width: 900px) {
    .main-grid { grid-template-columns: 1fr; }
    .map-section { min-height: 350px; }
  }
  .map-section { position: relative; border-right: 1px solid var(--border); }
  #map { width: 100%; height: 100%; min-height: 400px; background: var(--surface); }
  .leaflet-container { background: var(--bg) !important; }
  .map-legend {
    position: absolute; bottom: 16px; left: 16px; z-index: 1000;
    background: var(--surface); border: 1px solid var(--border);
    padding: 8px 12px; display: flex; gap: 12px; font-size: 11px;
  }
  .map-legend-item { display: flex; align-items: center; gap: 5px; }
  .legend-dot { width: 10px; height: 10px; border-radius: 50%; }

  .sidebar {
    display: flex; flex-direction: column;
    overflow-y: auto; max-height: calc(100vh - 110px);
  }
  .sidebar-section { padding: 14px 18px; border-bottom: 1px solid var(--border); }
  .section-label {
    font-size: 10px; text-transform: uppercase;
    letter-spacing: 2px; color: var(--text-dim); margin-bottom: 10px;
  }
  .paste-area {
    width: 100%; background: var(--surface2); border: 1px dashed var(--border);
    color: var(--text); font-family: 'DM Mono', monospace; font-size: 11px;
    padding: 9px 11px; resize: vertical; min-height: 52px; outline: none;
    transition: border-color 0.2s;
  }
  .paste-area:focus { border-color: var(--accent-dim); }
  .paste-area::placeholder { color: var(--text-dim); }
  .btn {
    background: var(--accent); color: var(--bg); border: none;
    padding: 7px 14px; font-family: 'DM Mono', monospace; font-size: 11px;
    font-weight: 500; cursor: pointer; text-transform: uppercase;
    letter-spacing: 1px; transition: background 0.2s;
  }
  .btn:hover { background: var(--accent-dim); }
  .btn-small { padding: 5px 10px; font-size: 10px; }
  .btn-outline {
    background: transparent; border: 1px solid var(--border); color: var(--text-dim);
  }
  .btn-outline:hover { border-color: var(--accent-dim); color: var(--text); background: transparent; }

  .input-field {
    background: var(--surface2); border: 1px solid var(--border);
    color: var(--text); font-family: 'DM Mono', monospace; font-size: 12px;
    padding: 8px 11px; outline: none; width: 100%;
    transition: border-color 0.2s;
  }
  .input-field:focus { border-color: var(--accent-dim); }
  .input-field::placeholder { color: var(--text-dim); }

  /* Leaderboard */
  .leaderboard-row {
    display: flex; align-items: center; justify-content: space-between;
    padding: 7px 0; border-bottom: 1px solid var(--border);
  }
  .leaderboard-row:last-child { border-bottom: none; }
  .lb-rank {
    width: 22px; font-family: 'Fraunces', serif; font-size: 16px;
    color: var(--accent); font-style: italic;
  }
  .lb-rank.first { font-size: 20px; }
  .lb-name { flex: 1; margin-left: 8px; font-size: 13px; }
  .lb-score {
    font-size: 15px; font-weight: 500; color: var(--accent);
    font-family: 'Fraunces', serif;
  }
  .lb-player-color {
    width: 8px; height: 8px; border-radius: 50%; margin-right: 6px;
  }

  /* Round cards */
  .round-card {
    background: var(--surface2); border: 1px solid var(--border);
    margin-bottom: 8px; cursor: pointer;
    transition: border-color 0.2s, background 0.2s; overflow: hidden;
  }
  .round-card:hover, .round-card.active { border-color: var(--accent-dim); background: #1e222b; }
  .round-img {
    width: 100%; height: 110px; object-fit: cover; display: block;
    filter: grayscale(0.3) brightness(0.85); transition: filter 0.3s; cursor: zoom-in;
  }
  .round-card:hover .round-img, .round-card.active .round-img {
    filter: grayscale(0) brightness(1);
  }
  #imgDialog {
    border: 1px solid var(--border); background: var(--bg);
    padding: 0; max-width: 90vw; max-height: 90vh; overflow: hidden;
    position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); margin: 0;
  }
  #imgDialog::backdrop { background: rgba(0,0,0,0.75); }
  #imgDialogImg {
    display: block; max-width: 85vw; max-height: 80vh;
    object-fit: contain; cursor: zoom-in; user-select: none;
  }
  #imgDialogCaption {
    padding: 8px 14px; font-size: 11px; color: var(--text-dim); text-align: center;
  }
  .round-body { padding: 11px 13px; }
  .round-header {
    display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 5px;
  }
  .round-number {
    font-family: 'Fraunces', serif; font-size: 13px;
    font-style: italic; color: var(--accent);
  }
  .round-country {
    font-size: 10px; text-transform: uppercase; letter-spacing: 1.5px; color: var(--text-dim);
  }
  .round-desc {
    font-size: 10px; color: var(--text-dim); margin-bottom: 7px; line-height: 1.4;
    overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical;
  }
  .round-players { display: flex; flex-direction: column; gap: 4px; }
  .round-player-row {
    display: flex; align-items: center; justify-content: space-between;
    font-size: 11px; gap: 6px;
  }
  .round-player-name { display: flex; align-items: center; gap: 5px; white-space: nowrap; }
  .round-player-meta { font-size: 10px; color: var(--text-dim); flex: 1; text-align: right; white-space: nowrap; }
  .score-bar-container { display: flex; align-items: center; gap: 7px; }
  .score-bar { width: 50px; height: 3px; background: var(--surface); overflow: hidden; }
  .score-bar-fill { height: 100%; transition: width 0.5s ease; }

  .players-list { display: flex; flex-wrap: wrap; gap: 4px; }
  .player-tag {
    display: inline-flex; align-items: center; gap: 4px;
    background: var(--surface2); border: 1px solid var(--border);
    padding: 3px 8px; font-size: 11px;
  }
  .player-remove { cursor: pointer; color: var(--text-dim); margin-left: 4px; }
  .player-remove:hover { color: var(--red); }

  /* All-time / history views */
  .content-view { max-width: 860px; margin: 0 auto; padding: 28px 24px; }
  .alltime-table { width: 100%; border-collapse: collapse; }
  .alltime-table th {
    font-size: 10px; text-transform: uppercase; letter-spacing: 1.5px;
    color: var(--text-dim); text-align: left; padding: 7px 10px;
    border-bottom: 1px solid var(--border);
  }
  .alltime-table th.num { text-align: right; }
  .alltime-table td {
    padding: 9px 10px; border-bottom: 1px solid var(--border); font-size: 13px;
  }
  .alltime-table td.num {
    text-align: right; font-family: 'Fraunces', serif; font-size: 14px;
  }
  .alltime-table tr:hover td { background: var(--surface2); }

  .history-card {
    background: var(--surface2); border: 1px solid var(--border);
    padding: 12px 16px; margin-bottom: 6px; display: flex;
    justify-content: space-between; align-items: center;
    cursor: pointer; transition: border-color 0.2s;
  }
  .history-card:hover { border-color: var(--accent-dim); }

  .bookmarklet-link {
    display: inline-block; background: var(--accent); color: var(--bg);
    padding: 6px 13px; text-decoration: none; font-family: 'DM Mono', monospace;
    font-size: 12px; font-weight: 500; cursor: grab; user-select: none;
  }
  .bookmarklet-link:active { cursor: grabbing; }
  code {
    background: var(--surface2); padding: 2px 5px; font-size: 11px; border: 1px solid var(--border);
  }
  .toast {
    position: fixed; bottom: 24px; left: 50%;
    transform: translateX(-50%) translateY(100px);
    background: var(--accent); color: var(--bg);
    padding: 10px 20px; font-family: 'DM Mono', monospace; font-size: 12px;
    z-index: 9999; opacity: 0;
    transition: transform 0.3s ease, opacity 0.3s ease;
  }
  .toast.show { transform: translateX(-50%) translateY(0); opacity: 1; }
  .empty-state {
    text-align: center; padding: 28px 16px;
    color: var(--text-dim); font-size: 12px; line-height: 1.6;
  }
  .loading { color: var(--text-dim); font-size: 12px; padding: 20px; text-align: center; }

  /* Group create/join card */
  .group-card {
    background: var(--surface2); border: 1px solid var(--border);
    padding: 16px 18px; margin-bottom: 12px;
  }
  .group-card h3 {
    font-family: 'Fraunces', serif; font-weight: 400; font-size: 15px;
    margin-bottom: 10px; color: var(--text);
  }
  .group-card p { font-size: 11px; color: var(--text-dim); margin-bottom: 10px; line-height: 1.5; }
  .inline-form { display: flex; gap: 6px; margin-top: 8px; }
  .inline-form .input-field { flex: 1; }
</style>
</head>
<body>

<div class="header">
  <div class="header-left">
    <h1 style="cursor:pointer" onclick="showView('daily')">Time<span>Guessr</span></h1>
    <div class="badge" id="dailyBadge">Scoreboard</div>
    <div class="badge badge-accent" id="groupBadge" style="display:none;"></div>
    <div id="groupSwitcher" style="display:flex;gap:4px;"></div>
  </div>
  <div class="header-bookmarklet">
    <a class="bookmarklet-link" id="bookmarkletLink" href="#">📋 Submit Score</a>
    <div class="bookmarklet-hint">Drag to bookmarks bar · click after playing to submit</div>
  </div>
  <div class="header-nav">
    <button class="nav-btn active" onclick="showView('daily')" id="navDaily">Today</button>
    <button class="nav-btn" onclick="showView('history')" id="navHistory">History</button>
    <button class="nav-btn" onclick="showView('alltime')" id="navAlltime">All-Time</button>
    <button class="nav-btn" onclick="showView('group')" id="navGroup">Group</button>
  </div>
</div>

<div class="group-banner" id="groupBannerEl" style="display:none;">
  <div>
    <span class="group-banner-name" id="groupBannerName"></span>
    <span class="group-members-count" id="groupBannerMembers"></span>
  </div>
  <button class="btn btn-small btn-outline" onclick="leaveGroup()">Leave</button>
</div>

<!-- DAILY VIEW -->
<div id="viewDaily" class="main-grid">
  <div class="map-section">
    <div id="map"></div>
    <div class="map-legend">
      <div class="map-legend-item"><div class="legend-dot" style="background:var(--accent)"></div>Actual</div>
      <div class="map-legend-item"><div class="legend-dot" style="background:var(--blue)"></div>Guesses</div>
    </div>
  </div>
  <div class="sidebar">
    <div class="sidebar-section">
      <div class="section-label">Load Daily</div>
      <div class="inline-form">
        <input class="input-field" id="loadDailyInput" placeholder="Daily number (e.g. 996)" type="number" />
        <button class="btn" onclick="loadDaily(+document.getElementById('loadDailyInput').value)">Load</button>
      </div>
    </div>
    <div class="sidebar-section" id="playersSection" style="display:none;">
      <div class="section-label">Players</div>
      <div class="players-list" id="playersList"></div>
    </div>
    <div class="sidebar-section" id="leaderboardSection" style="display:none;">
      <div class="section-label">Leaderboard</div>
      <div id="leaderboard"></div>
    </div>
    <div class="sidebar-section">
      <div class="section-label">Rounds</div>
      <div id="roundCards"><div class="empty-state">Submit a score to see results.</div></div>
    </div>
  </div>
</div>

<!-- HISTORY VIEW -->
<div id="viewHistory" class="content-view" style="display:none;">
  <div class="section-label" style="margin-bottom:14px;">Recent Dailies</div>
  <div id="historyList"><div class="loading">Loading...</div></div>
</div>

<!-- ALL-TIME VIEW -->
<div id="viewAlltime" class="content-view" style="display:none;">
  <div class="section-label" style="margin-bottom:14px;">All-Time Leaderboard</div>
  <div id="alltimeContent"><div class="loading">Loading...</div></div>
</div>

<!-- GROUP VIEW -->
<div id="viewGroup" class="content-view" style="display:none;">
  <div class="section-label" style="margin-bottom:14px;">Groups</div>
  <div id="groupContent"></div>
</div>

<div class="toast" id="toast"></div>

<dialog id="imgDialog">
  <img id="imgDialogImg" src="" alt="" />
  <p id="imgDialogCaption"></p>
</dialog>

<script>
const API = '${origin}';
const COLORS = ['#6ba3cb','#cb956b','#9b7bcb','#6bcb77','#ee6b6b','#cbc36b','#cb6b8a','#6bcbb5'];

function safeImg(url) {
  return url && typeof url === 'string' && url.startsWith('https://') ? url : '';
}

// Escape HTML to prevent XSS
function esc(s) {
  if (!s) return '';
  const d = document.createElement('div');
  d.appendChild(document.createTextNode(String(s)));
  return d.innerHTML;
}

let players = [];
let hasSpoilers = false;
let playerGroups = [];
let dailyInfo = null;
let activeRound = null;
let currentDaily = null;

// Group state
let groupSlug = null;
let groupInfo = null;
let playerName = localStorage.getItem('tg_player_name') || null;
let playerToken = localStorage.getItem('tg_player_token') || null;

function saveIdentity(name, token) {
  playerName = name;
  playerToken = token;
  localStorage.setItem('tg_player_name', name);
  localStorage.setItem('tg_player_token', token);
}

// ─── INIT ───
async function init() {
  const params = new URLSearchParams(window.location.search);

  // Auto-register from magic link sent via /timeguessr register
  const tgName = params.get('tg_name');
  if (tgName && !playerName) {
    const cleanUrl = new URL(window.location.href);
    cleanUrl.searchParams.delete('tg_name');
    window.history.replaceState({}, '', cleanUrl.toString());

    const regRes = await fetch(API + '/api/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: tgName }),
    });
    const regData = await regRes.json();
    if (regRes.ok) {
      saveIdentity(regData.name, regData.token);
      updateBookmarklet();
    } else {
      playerName = tgName; // pre-fill register form with the attempted name
    }
  }

  // Detect group from URL: /g/groupname or /g/groupname?daily=996
      loadPlayerGroups();
      const pathMatch = window.location.pathname.match(/^\\/g\\/([a-z0-9-]+)/);
  if (pathMatch) {
    groupSlug = pathMatch[1];
    await loadGroupInfo();

    if (playerName && playerToken && groupInfo && !groupInfo.members.includes(playerName)) {
      await fetch(API + '/api/groups/' + groupSlug + '/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ player: playerName, token: playerToken }),
      });
      await loadGroupInfo();
    }
  }

  const dailyParam = params.get('daily');
  if (dailyParam) {
    loadDaily(parseInt(dailyParam));
  } else {
    // Try to load the latest daily
    try {
      const url = groupSlug
        ? API + '/api/groups/' + groupSlug + '/dailies?limit=1'
        : API + '/api/dailies?limit=1';
      const res = await fetch(url);
      const data = await res.json();
      if (data.dailies && data.dailies.length > 0) {
        loadDaily(data.dailies[0].daily_number);
      } else {
        render();
      }
    } catch(e) { render(); }
  }

  renderGroupView();
  updateBookmarklet();
}

// ─── MAP ───
const map = L.map('map', { zoomControl: false, attributionControl: false }).setView([30, 10], 2);
L.control.zoom({ position: 'topright' }).addTo(map);
L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
  maxZoom: 19, subdomains: 'abcd'
}).addTo(map);
let mapLayers = L.layerGroup().addTo(map);

// ─── BOOKMARKLET ───
// Generated dynamically with user's identity baked in
function generateBookmarklet() {
  if (!playerName || !playerToken) return 'javascript:void(alert("Register on the scoreboard first!"))';
  const safeApi = API.replace(/'/g, "\\\\'");
  const safeName = playerName.replace(/'/g, "\\\\'");
  const safeToken = playerToken.replace(/'/g, "\\\\'");
  return \`javascript:void(function(){try{var r=['one','two','three','four','five'];var da=JSON.parse(localStorage.getItem('dailyArray')||'[]');var imgs=da.filter(function(x){return x.URL}).map(function(x){return{img:x.URL,country:x.Country,year:+x.Year,desc:x.Description}});var rounds=r.map(function(n){return{gl:+localStorage.getItem(n+'Lt'),gn:+localStorage.getItem(n+'Lng'),tl:+localStorage.getItem(n+'TrueLt'),tn:+localStorage.getItem(n+'TrueLng'),gy:+localStorage.getItem(n+'GuessedYear'),gs:+localStorage.getItem(n+'Geo'),ts:+localStorage.getItem(n+'Time'),tt:+localStorage.getItem(n+'Total')}});var dn=+localStorage.getItem('dailyNumber');var total=rounds.reduce(function(s,r){return s+r.tt},0);fetch('\${safeApi}/api/submit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({player:'\${safeName}',token:'\${safeToken}',daily_number:dn,rounds:rounds,daily_info:imgs.length===5?imgs:null})}).then(function(r){return r.json()}).then(function(d){if(d.ok){var msg='\${safeName} scored '+total.toLocaleString()+' on Daily %23'+dn;navigator.clipboard.writeText(msg).then(function(){alert('Submitted! Score copied to clipboard.')}).catch(function(){alert('Submitted! Score: '+total)})}else{alert('Error: '+(d.error||'Submit failed'))}}).catch(function(e){alert('Network error: '+e.message)})}catch(e){alert('Error: '+e.message)}})()\`;
}

function updateBookmarklet() {
  const el = document.getElementById('bookmarkletLink');
  el.href = generateBookmarklet();
  el.textContent = playerName && playerToken ? '📋 ' + playerName + "'s TG Score" : '📋 Register first';
}
updateBookmarklet();

// ─── NAV ───
function showView(view) {
  ['Daily','History','Alltime','Group'].forEach(v => {
    document.getElementById('view'+v).style.display = 'none';
    document.getElementById('nav'+v).classList.remove('active');
  });
  const cap = view.charAt(0).toUpperCase() + view.slice(1);
  document.getElementById('view'+cap).style.display = view === 'daily' ? 'grid' : 'block';
  document.getElementById('nav'+cap).classList.add('active');

  if (view === 'history') loadHistory();
  if (view === 'alltime') loadAlltime();
  if (view === 'group') renderGroupView();
  if (view === 'daily') setTimeout(() => map.invalidateSize(), 50);
}

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2500);
}

// ─── GROUP LOGIC ───
function renderGroupSwitcher() {
  const el = document.getElementById('groupSwitcher');
  if (!el) return;
  el.innerHTML = playerGroups
    .filter(g => g.group_slug !== groupSlug)
    .map(g => '<a href="/g/' + esc(g.group_slug) + '" class="nav-btn" title="' + esc(g.name) + '">' + esc(g.group_slug) + '</a>')
    .join('');
}

async function loadPlayerGroups() {
  if (!playerName) return;
  const res = await fetch(API + '/api/players/' + encodeURIComponent(playerName) + '/groups');
  if (res.ok) {
    playerGroups = (await res.json()).groups || [];
    renderGroupSwitcher();
  }
}

async function loadGroupInfo() {
  try {
    const res = await fetch(API + '/api/groups/' + groupSlug);
    if (!res.ok) { groupSlug = null; return; }
    groupInfo = await res.json();

    document.getElementById('groupBadge').style.display = '';
    document.getElementById('groupBadge').textContent = groupInfo.name;
    document.getElementById('groupBannerEl').style.display = 'flex';
    document.getElementById('groupBannerName').textContent = groupInfo.name;
    document.getElementById('groupBannerMembers').textContent =
      ' · ' + groupInfo.members.length + ' member' + (groupInfo.members.length !== 1 ? 's' : '');
  } catch(e) { console.error('Group load failed', e); }
}

async function createGroup() {
  const slug = document.getElementById('newGroupSlug').value.trim().toLowerCase();
  const name = document.getElementById('newGroupName').value.trim();
  if (!slug || !name) return showToast('Fill in both fields');

  const res = await fetch(API + '/api/groups', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ slug, name }),
  });
  const data = await res.json();
  if (!res.ok) return showToast(data.error || 'Failed');

  // Auto-join if we have identity
  if (playerName && playerToken) {
    await fetch(API + '/api/groups/' + data.slug + '/join', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ player: playerName, token: playerToken }),
    });
  }

  window.location.href = '/g/' + data.slug;
}

async function joinGroup(slug) {
  if (!slug) slug = document.getElementById('joinGroupSlug').value.trim().toLowerCase();
  if (!slug) return showToast('Enter a group code');

  // Ensure we have identity
  if (!playerName || !playerToken) {
    const name = prompt('Your player name:');
    if (!name) return;
    const regRes = await fetch(API + '/api/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, token: playerToken }),
    });
    const regData = await regRes.json();
    if (!regRes.ok) return showToast(regData.error || 'Registration failed');
    saveIdentity(name, regData.token);
  }

  const res = await fetch(API + '/api/groups/' + slug + '/join', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ player: playerName, token: playerToken }),
  });

  if (!res.ok) {
    const data = await res.json();
    return showToast(data.error || 'Failed to join');
  }

  window.location.href = '/g/' + slug;
}

async function leaveGroup() {
  if (!groupSlug || !playerName || !playerToken) return;

  await fetch(API + '/api/groups/' + groupSlug + '/leave', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ player: playerName, token: playerToken }),
  });

  window.location.href = '/';
}

function renderGroupView() {
  const container = document.getElementById('groupContent');

  const currentGroupHtml = groupSlug && groupInfo ? \`
    <div class="group-card">
      <h3>Current group: <span style="color:var(--accent)">\${esc(groupInfo.name)}</span></h3>
      <p>Share this link with your friends:</p>
      <div class="input-field" style="user-select:all;cursor:text;margin-bottom:8px;">
        \${window.location.origin}/g/\${esc(groupSlug)}
      </div>
      <p>Members: \${groupInfo.members.map(m => esc(m)).join(', ') || 'None yet'}</p>
    </div>
  \` : '';

  container.innerHTML = \`
    \${currentGroupHtml}

    <div class="group-card">
      <h3>Join a group</h3>
      <p>Enter a group code shared by a friend:</p>
      <div class="inline-form">
        <input class="input-field" id="joinGroupSlug" placeholder="e.g. supergroup" />
        <button class="btn" onclick="joinGroup()">Join</button>
      </div>
    </div>

    <div class="group-card">
      <h3>Create a group</h3>
      <p>Start a new group for your team or friends:</p>
      <input class="input-field" id="newGroupSlug" placeholder="Code (e.g. supergroup)" style="margin-bottom:6px;" />
      <input class="input-field" id="newGroupName" placeholder="Display name (e.g. supergroup Pro)" />
      <div style="margin-top:8px;">
        <button class="btn" onclick="createGroup()">Create</button>
      </div>
    </div>

    <div class="group-card">
      <h3>Your identity</h3>
      \${playerName && playerToken ? \`
        <p>Registered as <strong style="color:var(--accent)">\${esc(playerName)}</strong></p>
        <p style="margin-top:6px;">Your token is stored in this browser. If you switch browsers or clear data, you'll need to re-register with a new name.</p>
        <details style="margin-top:8px;">
          <summary style="cursor:pointer;color:var(--text-dim);font-size:11px;">Show token (keep secret)</summary>
          <div class="input-field" style="margin-top:6px;font-size:10px;word-break:break-all;user-select:all;">\${esc(playerToken)}</div>
        </details>
        <div style="margin-top:8px;">
          <input class="input-field" id="importTokenInput" placeholder="Import token from another browser" style="margin-bottom:6px;" />
          <button class="btn btn-small btn-outline" onclick="importToken()">Import token</button>
        </div>
      \` : \`
        <p>Register a name to claim it. This prevents others from submitting scores as you.</p>
        <div class="inline-form">
          <input class="input-field" id="playerNameInput" placeholder="Choose a name" value="\${playerName || ''}" />
          <button class="btn" onclick="saveName()">Register</button>
        </div>
      \`}
    </div>
  \`;
}

async function saveName() {
  const name = document.getElementById('playerNameInput').value.trim();
  if (!name) return;

  const res = await fetch(API + '/api/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, token: playerToken }),
  });
  const data = await res.json();

  if (!res.ok) {
    showToast(data.error || 'Name unavailable');
    return;
  }

  saveIdentity(name, data.token);
  updateBookmarklet();

  if (groupSlug && groupInfo && !groupInfo.members.includes(name)) {
    await fetch(API + '/api/groups/' + groupSlug + '/join', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ player: name, token: data.token }),
    });
    await loadGroupInfo();
    showToast('Registered as ' + name + ' and joined ' + groupInfo.name);
  } else {
    showToast('Registered as ' + name);
  }
  renderGroupView();
}

async function importToken() {
  const token = document.getElementById('importTokenInput').value.trim();
  if (!token) return showToast('Paste your token');

  // Look up what name this token belongs to by trying to register with it
  // We need to know the name — ask the user
  const name = prompt('What name is this token for?');
  if (!name) return;

  const res = await fetch(API + '/api/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, token }),
  });
  const data = await res.json();

  if (!res.ok) {
    showToast(data.error || 'Token invalid for that name');
    return;
  }

  saveIdentity(name, token);
  showToast('Identity restored as ' + name);
  updateBookmarklet();
  renderGroupView();
}

// ─── API HELPERS (group-aware) ───
function apiBase() {
  return groupSlug ? API + '/api/groups/' + groupSlug : API + '/api';
}

// ─── LOAD DAILY ───
async function loadDaily(num) {
  try {
    const url = groupSlug
      ? API + '/api/groups/' + groupSlug + '/daily/' + num
      : API + '/api/daily/' + num;
    const res = await fetch(url);
    const data = await res.json();

    const allPlayers = data.players.map(p => ({ p: p.name, d: data.daily_number, r: p.rounds }));
    const hasSubmitted = playerName && allPlayers.some(p => p.p === playerName);
    hasSpoilers = !hasSubmitted && allPlayers.length > 0;
    players = hasSpoilers ? [] : allPlayers;
    dailyInfo = data.daily_info;
    currentDaily = data.daily_number;
    document.getElementById('dailyBadge').textContent = 'Daily #' + data.daily_number;

    showView('daily');
    render();
  } catch(e) {
    showToast('Failed to load daily');
  }
}

async function loadHistory() {
  const container = document.getElementById('historyList');
  try {
    const url = groupSlug
      ? API + '/api/groups/' + groupSlug + '/dailies'
      : API + '/api/dailies';
    const res = await fetch(url);
    const data = await res.json();

    if (!data.dailies || data.dailies.length === 0) {
      container.innerHTML = '<div class="empty-state">No dailies yet.</div>';
      return;
    }

    container.innerHTML = data.dailies.map(d => \`
      <div class="history-card" onclick="loadDaily(\${d.daily_number})">
        <div>
          <div style="font-family:'Fraunces',serif;font-size:15px;color:var(--accent);font-style:italic;">
            Daily #\${d.daily_number}
          </div>
          <div style="font-size:11px;color:var(--text-dim);margin-top:3px;">
            \${d.player_count} player\${d.player_count !== 1 ? 's' : ''}
            \${d.winner ? ' · Winner: ' + esc(d.winner) : ''}
          </div>
        </div>
        <div style="font-family:'Fraunces',serif;font-size:17px;color:var(--text);">
          \${d.top_score ? d.top_score.toLocaleString() : '—'}
        </div>
      </div>
    \`).join('');
  } catch(e) {
    container.innerHTML = '<div class="empty-state">Could not load history.</div>';
  }
}

async function loadAlltime() {
  const container = document.getElementById('alltimeContent');
  try {
    const url = groupSlug
      ? API + '/api/groups/' + groupSlug + '/leaderboard'
      : API + '/api/leaderboard';
    const res = await fetch(url);
    const data = await res.json();

    if (!data.leaderboard || data.leaderboard.length === 0) {
      container.innerHTML = '<div class="empty-state">No data yet.</div>';
      return;
    }

    const topBest = Math.max(...data.leaderboard.map(p => p.best_score));
    container.innerHTML = \`<table class="alltime-table">
      <thead><tr>
        <th>#</th><th>Player</th><th class="num">Played</th>
        <th class="num">Wins</th><th class="num">Avg</th>
        <th class="num">Best</th><th class="num">Total</th>
      </tr></thead>
      <tbody>\${data.leaderboard.map((p, i) => \`
        <tr>
          <td style="font-family:'Fraunces',serif;font-style:italic;color:var(--accent);">\${i+1}</td>
          <td>\${esc(p.player_name)}</td>
          <td class="num">\${p.games_played}</td>
          <td class="num" style="color:var(--accent);">\${p.wins}</td>
          <td class="num">\${Math.round(p.avg_score).toLocaleString()}</td>
          <td class="num">\${p.best_score === topBest ? '⭐ ' : ''}\${p.best_score.toLocaleString()}</td>
          <td class="num">\${p.total_points.toLocaleString()}</td>
        </tr>
      \`).join('')}</tbody>
    </table>\`;
  } catch(e) {
    container.innerHTML = '<div class="empty-state">Could not load leaderboard.</div>';
  }
}

// ─── RENDER HELPERS ───
function totalScore(p) { return p.r.reduce((s, r) => s + r.tt, 0); }

function getDistance(r) {
  const R = 6371;
  const dLat = (r.tl - r.gl) * Math.PI / 180;
  const dLon = (r.tn - r.gn) * Math.PI / 180;
  const a = Math.sin(dLat/2)**2 + Math.cos(r.gl*Math.PI/180)*Math.cos(r.tl*Math.PI/180)*Math.sin(dLon/2)**2;
  const d = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return d < 1 ? (d*1000).toFixed(0) + ' m' : d.toFixed(1) + ' km';
}

function removePlayer(name) {
  players = players.filter(p => p.p !== name);
  if (!players.length) { activeRound = null; dailyInfo = null; }
  render();
}

function focusRound(i) {
  activeRound = activeRound === i ? null : i;
  renderRounds();
  renderMap();
}

function render() { renderPlayers(); renderLeaderboard(); renderRounds(); renderMap(); }

function renderPlayers() {
  const s = document.getElementById('playersSection');
  const l = document.getElementById('playersList');
  if (!players.length) { s.style.display = 'none'; return; }
  s.style.display = 'block';
  l.innerHTML = players.map((p, i) => \`
    <span class="player-tag">
      <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:\${COLORS[i%COLORS.length]}"></span>
      \${esc(p.p)}
      <span class="player-remove" data-name="\${esc(p.p)}">&times;</span>
    </span>
  \`).join('');
  l.querySelectorAll('.player-remove').forEach(el => {
    el.addEventListener('click', () => removePlayer(el.dataset.name));
  });
}

function renderLeaderboard() {
  const s = document.getElementById('leaderboardSection');
  const c = document.getElementById('leaderboard');
  if (!players.length) { s.style.display = 'none'; return; }
  s.style.display = 'block';
  const sorted = [...players].sort((a, b) => totalScore(b) - totalScore(a));
  c.innerHTML = sorted.map((p, i) => {
    const ci = players.indexOf(p);
    return \`<div class="leaderboard-row">
      <span class="lb-rank \${i===0?'first':''}">\${i+1}</span>
      <span class="lb-player-color" style="background:\${COLORS[ci%COLORS.length]}"></span>
      <span class="lb-name">\${esc(p.p)}</span>
      <span class="lb-score">\${totalScore(p).toLocaleString()}</span>
    </div>\`;
  }).join('');
}

function renderRounds() {
  const c = document.getElementById('roundCards');
  if (!players.length) {
    c.innerHTML = hasSpoilers
      ? '<div class="empty-state">🔒 Submit your score first to see how others did.<br><a href="https://timeguessr.com" target="_blank" style="color:var(--accent);text-decoration:none;">Play now →</a></div>'
      : '<div class="empty-state">Submit a score to see round details.</div>';
    return;
  }
  c.innerHTML = [0,1,2,3,4].map(i => {
    const info = dailyInfo ? dailyInfo[i] : {};
    return \`<div class="round-card \${activeRound===i?'active':''}" onclick="focusRound(\${i})">
      \${safeImg(info.img) ? '<img class="round-img" src="'+safeImg(info.img)+'" alt="R'+(i+1)+'" data-caption="'+esc(info.desc||info.country||'')+'" loading="lazy" onclick="event.stopPropagation();openImgDialog(this.src,this.dataset.caption);"/>' : ''}
      <div class="round-body">
        <div class="round-header">
          <span class="round-number">Round \${i+1}</span>
          <span class="round-country">\${esc(info.country)||''}\${info.year?' · '+info.year:''}</span>
        </div>
        \${info.desc ? '<div class="round-desc">'+esc(info.desc)+'</div>' : ''}
        <div class="round-players">
        \${[...players].map((p,pi) => ({p,pi})).sort((a,b) => b.p.r[i].tt - a.p.r[i].tt).map(({p,pi}) => {
          const r = p.r[i], pct = (r.tt/10000*100).toFixed(0);
          return '<div class="round-player-row">' +
            '<span class="round-player-name">' +
              '<span style="display:inline-block;width:6px;height:6px;border-radius:50%;background:'+COLORS[pi%COLORS.length]+'"></span> ' + esc(p.p) +
            '</span>' +
            '<span class="round-player-meta" style="color:'+COLORS[pi%COLORS.length]+'88">'+getDistance(r)+(info.year ? ' · '+(r.gy-info.year>0?'+':'')+(r.gy-info.year)+' yrs ('+r.gy+')' : ' · '+r.gy)+'</span>' +
            '<div class="score-bar-container">' +
              '<div class="score-bar"><div class="score-bar-fill" style="width:'+pct+'%;background:'+COLORS[pi%COLORS.length]+'"></div></div>' +
              '<span style="font-size:12px;font-family:Fraunces,serif;min-width:40px;text-align:right;">'+r.tt.toLocaleString()+'</span>' +
            '</div></div>';
        }).join('')}
        </div>
      </div>
    </div>\`;
  }).join('');
}

function renderMap() {
  mapLayers.clearLayers();
  const bounds = [];
  const rounds = activeRound !== null ? [activeRound] : [0,1,2,3,4];

  rounds.forEach(ri => {
    if (!players[0]) return;
    const r0 = players[0].r[ri];

    const ai = L.divIcon({
      className: '',
      html: '<div style="width:14px;height:14px;background:#e8c46c;border:2px solid #0a0c0f;border-radius:50%;position:relative;">' +
        '<span style="position:absolute;top:-18px;left:50%;transform:translateX(-50%);font-size:10px;font-family:DM Mono,monospace;color:#e8c46c;white-space:nowrap;text-shadow:0 0 4px #0a0c0f,0 0 8px #0a0c0f;">R'+(ri+1)+'</span></div>',
      iconSize:[14,14], iconAnchor:[7,7]
    });
    mapLayers.addLayer(L.marker([r0.tl, r0.tn], { icon: ai }));
    bounds.push([r0.tl, r0.tn]);

    players.forEach((p, pi) => {
      const r = p.r[ri], color = COLORS[pi % COLORS.length];
      mapLayers.addLayer(L.polyline([[r.gl,r.gn],[r.tl,r.tn]], {
        color, weight:1.5, opacity:0.4, dashArray:'4 4'
      }));
      const gi = L.divIcon({
        className: '',
        html: '<div style="width:10px;height:10px;background:'+color+';border:2px solid #0a0c0f;border-radius:50%;"></div>',
        iconSize:[10,10], iconAnchor:[5,5]
      });
      const info = dailyInfo ? dailyInfo[ri] : {};
      const m = L.marker([r.gl, r.gn], { icon: gi });
      m.bindPopup(
        '<div style="font-family:DM Mono,monospace;font-size:11px;line-height:1.6;">' +
        '<strong>'+esc(p.p)+'</strong> — R'+(ri+1)+'<br>' +
        'Distance: '+getDistance(r)+'<br>Year: '+r.gy+(info.year?' (actual: '+info.year+')':'')+'<br>' +
        'Score: '+r.tt.toLocaleString()+'</div>'
      );
      mapLayers.addLayer(m);
      bounds.push([r.gl, r.gn]);
    });
  });

  if (bounds.length) map.fitBounds(bounds, { padding:[40,40], maxZoom:10 });
}

// ─── IMAGE LIGHTBOX ───
let imgScale = 1, imgOX = 0, imgOY = 0;
let imgDrag = false, imgDragX = 0, imgDragY = 0, imgDragOX = 0, imgDragOY = 0;

function applyImgTransform() {
  const img = document.getElementById('imgDialogImg');
  img.style.transform = 'translate('+imgOX+'px,'+imgOY+'px) scale('+imgScale+')';
  img.style.cursor = imgScale > 1 ? (imgDrag ? 'grabbing' : 'grab') : 'zoom-in';
}

function openImgDialog(src, caption) {
  imgScale = 1; imgOX = 0; imgOY = 0; imgDrag = false;
  const img = document.getElementById('imgDialogImg');
  img.src = src;
  applyImgTransform();
  document.getElementById('imgDialogCaption').textContent = caption || '';
  document.getElementById('imgDialog').showModal();
}

document.getElementById('imgDialogImg').addEventListener('wheel', function(e) {
  e.preventDefault();
  const rect = this.getBoundingClientRect();
  const mx = e.clientX - rect.left - rect.width/2;
  const my = e.clientY - rect.top - rect.height/2;
  const factor = e.deltaY < 0 ? 1.12 : 0.89;
  const next = Math.min(Math.max(imgScale * factor, 1), 5);
  const ratio = next / imgScale;
  imgOX = mx - ratio * (mx - imgOX);
  imgOY = my - ratio * (my - imgOY);
  imgScale = next;
  if (imgScale <= 1) { imgScale = 1; imgOX = 0; imgOY = 0; }
  applyImgTransform();
}, { passive: false });

document.getElementById('imgDialogImg').addEventListener('mousedown', function(e) {
  if (imgScale <= 1) return;
  e.preventDefault();
  imgDrag = true;
  imgDragX = e.clientX; imgDragY = e.clientY;
  imgDragOX = imgOX; imgDragOY = imgOY;
  applyImgTransform();
});
document.addEventListener('mousemove', function(e) {
  if (!imgDrag) return;
  imgOX = imgDragOX + (e.clientX - imgDragX);
  imgOY = imgDragOY + (e.clientY - imgDragY);
  applyImgTransform();
});
document.addEventListener('mouseup', function() {
  imgDrag = false;
  applyImgTransform();
});
document.getElementById('imgDialog').addEventListener('click', function(e) {
  if (e.target === this) this.close();
});

// ─── GO ───
init();
<\/script>
</body>
</html>`;
}
