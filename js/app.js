// Simple Smart Study Planner - stores everything in localStorage
const LS_KEY = 'smart_study_planner_v1';
const defaultState = { subjects: [], sessions: [] };

// -- Helpers --
function uid(prefix='id') { return prefix+'_'+Math.random().toString(36).slice(2,9); }
function loadState(){ return JSON.parse(localStorage.getItem(LS_KEY) || JSON.stringify(defaultState)); }
function saveState(s){ localStorage.setItem(LS_KEY, JSON.stringify(s)); }

// -- DOM --
const subjectsList = document.getElementById('subjectsList');
const sessionsList = document.getElementById('sessionsList');
const sessionSubject = document.getElementById('sessionSubject');
const progressCanvas = document.getElementById('progressChart');
const statsDiv = document.getElementById('stats');
const timelineDiv = document.getElementById('timeline');

// Load & render
let state = loadState();
renderSubjects(); renderSessions(); renderOverview();

// Subject form
document.getElementById('subjectForm').addEventListener('submit', e=>{
  e.preventDefault();
  const name = document.getElementById('subjectName').value.trim();
  if(!name) return;
  state.subjects.push({ id: uid('sub'), name });
  saveState(state); document.getElementById('subjectName').value='';
  renderSubjects(); renderSessions(); renderOverview();
});

// Session form
document.getElementById('sessionForm').addEventListener('submit', e=>{
  e.preventDefault();
  const sId = document.getElementById('sessionSubject').value;
  const title = document.getElementById('sessionTitle').value.trim();
  const date = document.getElementById('sessionDate').value;
  const time = document.getElementById('sessionTime').value || '';
  const duration = parseInt(document.getElementById('sessionDuration').value || 0,10);
  const notes = document.getElementById('sessionNotes').value || '';
  if(!sId || !title || !date || !duration) return alert('Please fill required fields');
  state.sessions.push({ id: uid('ses'), subjectId: sId, title, date, time, duration, notes, completed:false, createdAt: new Date().toISOString() });
  saveState(state);
  document.getElementById('sessionForm').reset();
  renderSessions(); renderOverview();
});

// Export, import, reset
document.getElementById('exportBtn').addEventListener('click', ()=>{
  const blob = new Blob([JSON.stringify(state, null, 2)], {type:'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href=url; a.download='smart_study_planner_backup.json'; a.click(); URL.revokeObjectURL(url);
});
document.getElementById('importBtn').addEventListener('click', ()=> document.getElementById('importFile').click());
document.getElementById('importFile').addEventListener('change', e=>{
  const f = e.target.files[0]; if(!f) return;
  const reader = new FileReader(); reader.onload = ev => {
    try{ const imported = JSON.parse(ev.target.result); if(imported.subjects && imported.sessions){ state = imported; saveState(state); renderSubjects(); renderSessions(); renderOverview(); alert('Import successful'); } else alert('Invalid file'); } catch(err){ alert('Could not parse JSON'); }
  }; reader.readAsText(f); e.target.value='';
});
document.getElementById('clearBtn').addEventListener('click', ()=>{
  if(confirm('Clear all planner data? This cannot be undone.')){ state = JSON.parse(JSON.stringify(defaultState)); saveState(state); renderSubjects(); renderSessions(); renderOverview(); }
});

// Filters
document.getElementById('filterToday').addEventListener('click', ()=> renderSessions({today:true}));
document.getElementById('showAll').addEventListener('click', ()=> renderSessions({today:false}));
document.getElementById('search').addEventListener('input', e=> renderSessions({query:e.target.value}));

// Render functions
function renderSubjects(){
  subjectsList.innerHTML='';
  sessionSubject.innerHTML = '<option value="">Select subject</option>';
  state.subjects.forEach(s => {
    const li = document.createElement('li');
    li.innerHTML = `<div>${escapeHtml(s.name)}</div>
      <div style="display:flex;gap:8px">
        <button data-id="${s.id}" class="rename">Rename</button>
        <button data-id="${s.id}" class="del">Delete</button>
      </div>`;
    subjectsList.appendChild(li);
    const opt = document.createElement('option'); opt.value=s.id; opt.text=s.name; sessionSubject.appendChild(opt);
  });
  // attach handlers
  subjectsList.querySelectorAll('.rename').forEach(btn=> btn.onclick = ()=>{
    const id=btn.dataset.id; const name = prompt('New subject name');
    if(name){ const sub = state.subjects.find(x=>x.id===id); if(sub){ sub.name = name; saveState(state); renderSubjects(); renderSessions(); renderOverview(); } }
  });
  subjectsList.querySelectorAll('.del').forEach(btn=> btn.onclick = ()=>{
    const id=btn.dataset.id;
    if(confirm('Delete subject and its sessions?')){
      state.subjects = state.subjects.filter(x=>x.id!==id);
      state.sessions = state.sessions.filter(x=>x.subjectId!==id);
      saveState(state); renderSubjects(); renderSessions(); renderOverview();
    }
  });
}

function renderSessions(opts={}){
  sessionsList.innerHTML='';
  const q = (opts.query||'').toLowerCase();
  const todayOnly = !!opts.today;
  const todayStr = new Date().toISOString().slice(0,10);
  const list = state.sessions.slice().sort((a,b)=> a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  const filtered = list.filter(s=>{
    if(todayOnly && s.date !== todayStr) return false;
    if(q && !(s.title.toLowerCase().includes(q) || (s.notes||'').toLowerCase().includes(q) || (getSubjectName(s.subjectId)||'').toLowerCase().includes(q))) return false;
    return true;
  });
  if(filtered.length===0) sessionsList.innerHTML = '<li class="empty">No sessions</li>';
  filtered.forEach(s=>{
    const li = document.createElement('li');
    li.innerHTML = `<div style="width:100%;display:flex;justify-content:space-between;align-items:center">
        <div>
          <strong>${escapeHtml(s.title)}</strong> <span class="meta">(${escapeHtml(getSubjectName(s.subjectId))})</span><br/>
          <span class="meta">${s.date} ${s.time? ' · '+s.time : ''} · ${s.duration} mins</span>
        </div>
        <div style="display:flex;gap:6px;align-items:center">
          <button class="toggle" data-id="${s.id}">${s.completed? 'Undo' : 'Done'}</button>
          <button class="edit" data-id="${s.id}">Edit</button>
          <button class="del" data-id="${s.id}">Del</button>
        </div>
      </div>
      <div style="margin-top:8px"><small>${escapeHtml(s.notes||'')}</small></div>`;
    if(s.completed) li.style.opacity = 0.6;
    sessionsList.appendChild(li);
  });
  // handlers
  sessionsList.querySelectorAll('.toggle').forEach(btn=> btn.onclick = ()=>{
    const id = btn.dataset.id; const ses = state.sessions.find(x=>x.id===id); if(ses){ ses.completed = !ses.completed; saveState(state); renderSessions(opts); renderOverview(); }
  });
  sessionsList.querySelectorAll('.edit').forEach(btn=> btn.onclick = ()=>{
    const id = btn.dataset.id; const ses = state.sessions.find(x=>x.id===id);
    if(!ses) return;
    const title = prompt('Title', ses.title); if(title===null) return;
    const date = prompt('Date (YYYY-MM-DD)', ses.date); if(date===null) return;
    const time = prompt('Time (HH:MM)', ses.time||''); if(time===null) return;
    const duration = prompt('Duration (mins)', ses.duration); if(duration===null) return;
    ses.title = title; ses.date = date; ses.time = time; ses.duration = parseInt(duration,10)||ses.duration;
    saveState(state); renderSessions(opts); renderOverview();
  });
  sessionsList.querySelectorAll('.del').forEach(btn=> btn.onclick = ()=>{
    const id = btn.dataset.id; if(confirm('Delete this session?')){ state.sessions = state.sessions.filter(x=>x.id!==id); saveState(state); renderSessions(opts); renderOverview(); }
  });
}

function renderOverview(){
  // Stats
  const total = state.sessions.length;
  const completed = state.sessions.filter(s=>s.completed).length;
  const upcoming = state.sessions.filter(s=> !s.completed && s.date >= new Date().toISOString().slice(0,10)).length;
  statsDiv.innerHTML = `<div>Total sessions: ${total}</div><div>Completed: ${completed}</div><div>Upcoming: ${upcoming}</div>`;
  // Timeline - next 20 items
  timelineDiv.innerHTML = '';
  const tlist = state.sessions.slice().sort((a,b)=> a.date.localeCompare(b.date)).slice(0,20);
  tlist.forEach(s=>{
    const el = document.createElement('div'); el.className='timeline-item';
    el.innerHTML = `<strong>${escapeHtml(s.title)}</strong><div class="meta">${s.date} ${s.time? ' · '+s.time : ''} · ${escapeHtml(getSubjectName(s.subjectId))}</div>`;
    timelineDiv.appendChild(el);
  });
  // Chart - simple bar of completed per subject
  drawChart();
}

function drawChart(){
  const ctx = progressCanvas.getContext('2d');
  const w = progressCanvas.width, h = progressCanvas.height;
  ctx.clearRect(0,0,w,h);
  if(state.subjects.length===0){ ctx.fillText('Add subjects to see progress',10,20); return; }
  // compute per subject completion percent
  const labels = state.subjects.map(s=>s.name);
  const vals = state.subjects.map(s=>{
    const all = state.sessions.filter(x=>x.subjectId===s.id);
    if(all.length===0) return 0;
    return Math.round((all.filter(x=>x.completed).length / all.length) * 100);
  });
  // draw simple horizontal bars
  const pad = 10, barH = Math.floor((h - pad*2) / labels.length) - 6;
  labels.forEach((lab,i)=>{
    const v = vals[i];
    const y = pad + i*(barH+6);
    // label
    ctx.font = '12px sans-serif'; ctx.fillStyle = '#0f172a'; ctx.fillText(lab, 8, y + 12);
    // background bar
    const bx = 110, by = y+2, bw = w - bx - 12;
    ctx.fillStyle = '#e6eefc'; ctx.fillRect(bx, by, bw, barH);
    // value bar
    ctx.fillStyle = '#4b83ff'; ctx.fillRect(bx, by, Math.max(3, Math.round(bw * (v/100))), barH);
    // percent text
    ctx.fillStyle = '#0f172a'; ctx.fillText(v+'%', bx + bw + 6, y + 12);
  });
}

// small helpers
function getSubjectName(id){ const s = state.subjects.find(x=>x.id===id); return s? s.name : '—'; }
function escapeHtml(t){ return String(t||'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'); }

// initial demo data if empty (helps user see app immediately)
if(state.subjects.length===0 && state.sessions.length===0){
  state.subjects.push({id:uid('sub'),'name':'Maths'},{id:uid('sub'),'name':'Physics'},{id:uid('sub'),'name':'Chemistry'});
  state.sessions.push({id:uid('ses'),subjectId:state.subjects[0].id,title:'Algebra - Chapter 4',date:new Date().toISOString().slice(0,10),time:'18:00',duration:60,notes:'Practice problems',completed:false,createdAt:new Date().toISOString()});
  saveState(state); renderSubjects(); renderSessions(); renderOverview();
}
