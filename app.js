/* LIFE OS — no framework, no account, local-first storage */
(() => {
  "use strict";
  const KEY = "lifeOS.v1";
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const today = () => new Date().toLocaleDateString("en-CA");
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);
  const defaultState = () => ({
    settings: { name: "", accent: "#f4f1e9", focus: "", compact: false },
    tasks: [], habits: [
      {id:uid(),name:"Drink water",doneDates:[]},
      {id:uid(),name:"Move my body",doneDates:[]},
      {id:uid(),name:"Read or learn",doneDates:[]},
      {id:uid(),name:"Reset my space",doneDates:[]},
      {id:uid(),name:"Plan tomorrow",doneDates:[]}
    ],
    workouts: [], skills: [], assignments: [], grades: [], journal: [],
    schedule: [
      {id:uid(),time:"07:00",title:"Morning reset"},
      {id:uid(),time:"16:00",title:"Focused work"},
      {id:uid(),time:"20:30",title:"Evening reset"}
    ]
  });
  let state = loadState();
  let currentFilter = "all";
  let toastTimer;
  function loadState() {
    try {
      const parsed = JSON.parse(localStorage.getItem(KEY));
      if (!parsed || typeof parsed !== "object") return defaultState();
      const defaults = defaultState();
      return { ...defaults, ...parsed, settings:{...defaults.settings,...parsed.settings},
        tasks:Array.isArray(parsed.tasks)?parsed.tasks:defaults.tasks,
        habits:Array.isArray(parsed.habits)?parsed.habits:defaults.habits,
        workouts:Array.isArray(parsed.workouts)?parsed.workouts:[],
        skills:Array.isArray(parsed.skills)?parsed.skills:[],
        assignments:Array.isArray(parsed.assignments)?parsed.assignments:[],
        grades:Array.isArray(parsed.grades)?parsed.grades:[],
        journal:Array.isArray(parsed.journal)?parsed.journal:[],
        schedule:Array.isArray(parsed.schedule)?parsed.schedule:defaults.schedule };
    } catch { return defaultState(); }
  }
  function save() { localStorage.setItem(KEY, JSON.stringify(state)); renderAll(); }
  function escapeHTML(value) { return String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch])); }
  function dateLabel(date = new Date()) { return date.toLocaleDateString(undefined,{weekday:"short",month:"short",day:"numeric"}).toUpperCase(); }
  function toast(message) {
    const el = $("#toast"); el.textContent = message; el.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(()=>el.classList.remove("show"),2200);
  }
  function empty(message) { return `<li class="empty-state">${escapeHTML(message)}</li>`; }
  function isDoneToday(habit) { return (habit.doneDates || []).includes(today()); }
  function completedTasks() { return state.tasks.filter(t=>t.done).length; }
  function dailyPercent() {
    const total = state.tasks.length + state.habits.length;
    const complete = completedTasks() + state.habits.filter(isDoneToday).length;
    return total ? Math.round(complete/total*100) : 0;
  }
  function addTask(title, priority="normal", due="") {
    state.tasks.unshift({id:uid(),title:title.trim(),priority,due,done:false,created:today()});
    save(); toast("Task added.");
  }
  function renderTasks() {
    const open = state.tasks.filter(t=>!t.done).length;
    $("#open-tasks").textContent = open;
    $("#task-count").textContent = `${completedTasks()} / ${state.tasks.length}`;
    $("#daily-percent").textContent = dailyPercent();
    $("#daily-progress").style.width = `${dailyPercent()}%`;
    const item = (t) => `<li class="task-row"><button class="check-button ${t.done?"checked":""}" data-task-toggle="${t.id}" aria-label="${t.done?"Mark incomplete":"Complete task"}">${t.done?"✓":""}</button><div class="task-copy"><span class="task-title ${t.done?"done":""}">${escapeHTML(t.title)}</span><div class="task-meta">${t.due?`DUE ${escapeHTML(t.due)}`:"NO DEADLINE"}${t.priority==="normal"?"":` · <span class="priority ${t.priority}">${t.priority.toUpperCase()}</span>`}</div></div><button class="delete-button" data-task-delete="${t.id}" aria-label="Delete task">×</button></li>`;
    const todayTasks = state.tasks.filter(t=>!t.done).slice(0,5);
    $("#overview-task-list").innerHTML = todayTasks.length ? todayTasks.map(item).join("") : empty("No open tasks. Add one when you're ready.");
    const filtered = state.tasks.filter(t=>currentFilter==="all" || (currentFilter==="open"&&!t.done) || (currentFilter==="done"&&t.done));
    $("#planner-task-list").innerHTML = filtered.length ? filtered.map(item).join("") : empty("Nothing here yet.");
    $$("[data-filter]").forEach(b=>b.classList.toggle("active",b.dataset.filter===currentFilter));
  }
  function renderHabits() {
    const done = state.habits.filter(isDoneToday).length;
    $("#habit-count").textContent = `${done}/${state.habits.length}`;
    $("#habit-progress-label").textContent = `${done} / ${state.habits.length}`;
    $("#habit-progress-fill").style.width = `${state.habits.length?done/state.habits.length*100:0}%`;
    $("#overview-habit-list").innerHTML = state.habits.length ? state.habits.slice(0,5).map(h=>habitItem(h)).join("") : empty("Add your first habit.");
    $("#full-habit-list").innerHTML = state.habits.length ? state.habits.map(h=>habitItem(h,true)).join("") : empty("Add your first habit.");
  }
  function habitItem(h,full=false) {
    const checked = isDoneToday(h);
    return `<li class="habit-row"><input class="habit-check" type="checkbox" data-habit-toggle="${h.id}" ${checked?"checked":""} aria-label="Mark ${escapeHTML(h.name)} complete"><label>${escapeHTML(h.name)}</label>${full?`<span class="task-meta">${(h.doneDates||[]).length} CHECK-INS</span><button class="delete-button" data-habit-delete="${h.id}" aria-label="Delete habit">×</button>`:""}</li>`;
  }
  function renderSchedule() {
    $("#schedule-list").innerHTML = state.schedule.length ? [...state.schedule].sort((a,b)=>a.time.localeCompare(b.time)).map(s=>`<div class="schedule-item"><time>${escapeHTML(s.time)}</time><span>${escapeHTML(s.title)}</span><button data-schedule-delete="${s.id}" aria-label="Remove time block">×</button></div>`).join("") : empty("No time blocks yet.");
  }
  function renderFitness() {
    const mins = state.workouts.reduce((sum,w)=>sum+Number(w.duration||0),0);
    const weekStart = new Date(); weekStart.setHours(0,0,0,0); weekStart.setDate(weekStart.getDate()-6);
    const weekCount = state.workouts.filter(w=>new Date(`${w.date}T12:00:00`)>=weekStart).length;
    $("#workout-count").textContent = weekCount;
    $("#fitness-sessions").textContent = state.workouts.length;
    $("#fitness-minutes").textContent = mins;
    $("#workout-list").innerHTML = state.workouts.length ? state.workouts.slice(0,12).map(w=>`<li class="record-row"><div class="record-main"><strong>${escapeHTML(w.name)}</strong><small>${escapeHTML(w.date)}${w.notes?` · ${escapeHTML(w.notes)}`:""}</small></div><span class="record-side">${Number(w.duration)} MIN</span><button class="delete-button" data-workout-delete="${w.id}" aria-label="Delete workout">×</button></li>`).join("") : empty("No sessions logged yet.");
    $("#skill-list").innerHTML = state.skills.length ? state.skills.map(s=>`<li class="record-row"><div class="record-main"><strong>${escapeHTML(s.name)}</strong><small>Milestone added ${escapeHTML(s.date)}</small></div><button class="delete-button" data-skill-delete="${s.id}" aria-label="Delete milestone">×</button></li>`).join("") : empty("Add a skill or milestone you're working toward.");
  }
  function renderSchool() {
    $("#school-list").innerHTML = state.assignments.length ? [...state.assignments].sort((a,b)=>a.due.localeCompare(b.due)).map(a=>`<li class="task-row"><button class="check-button ${a.done?"checked":""}" data-assignment-toggle="${a.id}" aria-label="Toggle assignment">${a.done?"✓":""}</button><div class="task-copy"><span class="task-title ${a.done?"done":""}">${escapeHTML(a.name)}</span><div class="task-meta">${escapeHTML(a.subject)} · DUE ${escapeHTML(a.due)}</div></div><button class="delete-button" data-assignment-delete="${a.id}" aria-label="Delete assignment">×</button></li>`).join("") : empty("No assignments added.");
    $("#grade-list").innerHTML = state.grades.length ? state.grades.map(g=>`<li class="record-row"><div class="record-main"><strong>${escapeHTML(g.subject)}</strong><small>Added ${escapeHTML(g.date)}</small></div><span class="record-side">${escapeHTML(g.grade)}</span><button class="delete-button" data-grade-delete="${g.id}" aria-label="Delete grade">×</button></li>`).join("") : empty("Your gradebook is empty.");
  }
  function renderJournal() {
    const entry = state.journal.find(j=>j.date===($("#journal-date").value||today()));
    $("#journal-text").value = entry ? entry.text : "";
    $("#journal-list").innerHTML = state.journal.length ? [...state.journal].sort((a,b)=>b.date.localeCompare(a.date)).map(j=>`<li class="record-row"><div class="record-main"><strong>${escapeHTML(j.date)}</strong><small>${escapeHTML(j.text.slice(0,130))}${j.text.length>130?"…":""}</small></div><button class="text-button" data-journal-edit="${j.date}">Edit</button><button class="delete-button" data-journal-delete="${j.date}" aria-label="Delete journal entry">×</button></li>`).join("") : empty("No entries yet. Make space to think.");
  }
  function renderWater() {
    const cups = Number(localStorage.getItem(`${KEY}.water.${today()}`)||0);
    $("#water-count").textContent = cups;
    $("#water-dots").innerHTML = Array.from({length:8},(_,i)=>`<span class="${i<cups?"filled":""}"></span>`).join("");
  }
  function renderChart() {
    const canvas = $("#activity-chart"); if(!canvas) return;
    const ctx = canvas.getContext("2d"); const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(1,rect.width*dpr); canvas.height = Math.max(1,rect.height*dpr);
    ctx.scale(dpr,dpr); const w=rect.width,h=rect.height;
    ctx.clearRect(0,0,w,h);
    const days=[];
    for(let i=6;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);const iso=d.toLocaleDateString("en-CA");days.push({iso,label:d.toLocaleDateString(undefined,{weekday:"short"}).slice(0,2),mins:state.workouts.filter(x=>x.date===iso).reduce((s,x)=>s+Number(x.duration||0),0)});}
    const max=Math.max(30,...days.map(d=>d.mins));const pad={l:4,r:4,t:12,b:24};const plotH=h-pad.t-pad.b;const gap=9;const barW=(w-pad.l-pad.r-gap*6)/7;
    ctx.font="10px 'DM Mono', monospace";ctx.textAlign="center";
    for(let i=0;i<4;i++){const y=pad.t+plotH*i/3;ctx.strokeStyle="#34383a";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
    days.forEach((d,i)=>{const x=pad.l+i*(barW+gap);const bh=d.mins/max*plotH;ctx.fillStyle=d.mins?"var(--accent)":"#34383a";ctx.fillStyle=d.mins?getComputedStyle(document.documentElement).getPropertyValue("--accent").trim():"#34383a";ctx.beginPath();const y=pad.t+plotH-bh;const r=Math.min(5,barW/2);ctx.roundRect(x,y,barW,Math.max(3,bh),[r,r,2,2]);ctx.fill();ctx.fillStyle="#929795";ctx.fillText(d.label,x+barW/2,h-7);});
  }
  function renderSettings() {
    document.documentElement.style.setProperty("--accent",state.settings.accent||"#f4f1e9");
    document.body.classList.toggle("compact",!!state.settings.compact);
    $("#user-name").value=state.settings.name||"";$("#accent-select").value=state.settings.accent||"#f4f1e9";
    $("#focus-setting").value=state.settings.focus||"";$("#compact-setting").checked=!!state.settings.compact;
    $("#greeting").innerHTML=state.settings.name?`WELCOME<br><span class="outline">${escapeHTML(state.settings.name.toUpperCase().slice(0,14))}</span><br>LET'S GO<span class="accent">.</span>`:"LIFE<br><span class=\"outline\">OS</span><br>DASHBOARD<span class=\"accent\">.</span>";
  }
  function renderAll() {
    renderSettings();renderTasks();renderHabits();renderSchedule();renderFitness();renderSchool();renderJournal();renderWater();renderChart();
  }
  function setPage(name) {
    $$(".page").forEach(p=>p.classList.toggle("active",p.id===`page-${name}`));
    $$(".nav-tab").forEach(b=>b.classList.toggle("active",b.dataset.page===name));
    if(name==="settings") renderSettings();
    window.scrollTo({top:0,behavior:"smooth"});
  }
  $("#date-label").textContent=dateLabel();
  $("#today-label").textContent=new Date().toLocaleDateString(undefined,{weekday:"long"}).toUpperCase();
  $("#task-date").value=today();$("#workout-date").value=today();$("#school-date").value=today();$("#journal-date").value=today();
  $$(".nav-tab").forEach(b=>b.addEventListener("click",()=>setPage(b.dataset.page)));
  $$("[data-go]").forEach(b=>b.addEventListener("click",()=>setPage(b.dataset.go)));
  $("#open-settings").addEventListener("click",()=>setPage("settings"));
  $("#quick-add").addEventListener("click",()=>{setPage("planner");$("#planner-task").focus();});
  $("#task-form").addEventListener("submit",e=>{e.preventDefault();const input=$("#task-input");if(input.value.trim()){addTask(input.value);input.value="";}});
  $("#planner-form").addEventListener("submit",e=>{e.preventDefault();addTask($("#planner-task").value,$("#task-priority").value,$("#task-date").value);$("#planner-task").value="";});
  $$("[data-filter]").forEach(b=>b.addEventListener("click",()=>{currentFilter=b.dataset.filter;renderTasks();}));
  $("#habit-form").addEventListener("submit",e=>{e.preventDefault();const name=$("#habit-input").value.trim();if(name){state.habits.push({id:uid(),name,doneDates:[]});$("#habit-input").value="";save();toast("Habit added.");}});
  $("#schedule-form").addEventListener("submit",e=>{e.preventDefault();state.schedule.push({id:uid(),time:$("#schedule-time").value,title:$("#schedule-title").value.trim()});$("#schedule-title").value="";save();toast("Time block added.");});
  $("#workout-form").addEventListener("submit",e=>{e.preventDefault();state.workouts.unshift({id:uid(),name:$("#workout-name").value.trim(),duration:Number($("#workout-duration").value),date:$("#workout-date").value,notes:$("#workout-notes").value.trim()});$("#workout-name").value="";$("#workout-notes").value="";save();toast("Session logged.");});
  $("#skill-form").addEventListener("submit",e=>{e.preventDefault();const name=$("#skill-input").value.trim();if(name){state.skills.unshift({id:uid(),name,date:today()});$("#skill-input").value="";save();toast("Milestone added.");}});
  $("#school-form").addEventListener("submit",e=>{e.preventDefault();state.assignments.push({id:uid(),name:$("#school-name").value.trim(),subject:$("#school-subject").value.trim(),due:$("#school-date").value,done:false});$("#school-name").value="";$("#school-subject").value="";save();toast("Assignment added.");});
  $("#grade-form").addEventListener("submit",e=>{e.preventDefault();state.grades.unshift({id:uid(),subject:$("#grade-subject").value.trim(),grade:$("#grade-value").value.trim(),date:today()});$("#grade-subject").value="";$("#grade-value").value="";save();toast("Grade saved.");});
  $("#journal-date").addEventListener("change",renderJournal);
  $("#journal-form").addEventListener("submit",e=>{e.preventDefault();const date=$("#journal-date").value;const text=$("#journal-text").value.trim();const index=state.journal.findIndex(j=>j.date===date);if(index>=0)state.journal[index].text=text;else state.journal.unshift({date,text});save();toast("Journal entry saved.");});
  $$(".prompt").forEach(b=>b.addEventListener("click",()=>{const ta=$("#journal-text");ta.value+=(ta.value?"\n\n":"")+b.dataset.prompt+"\n";ta.focus();}));
  $("#settings-form").addEventListener("submit",e=>{e.preventDefault();state.settings={name:$("#user-name").value.trim(),accent:$("#accent-select").value,focus:$("#focus-setting").value.trim(),compact:$("#compact-setting").checked};save();$("#settings-feedback").textContent="Settings saved.";toast("Settings saved.");});
  $("#export-data").addEventListener("click",()=>{const blob=new Blob([JSON.stringify(state,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=`life-os-backup-${today()}.json`;a.click();URL.revokeObjectURL(url);toast("Backup exported.");});
  $("#import-data").addEventListener("change",async e=>{const file=e.target.files[0];if(!file)return;try{const parsed=JSON.parse(await file.text());if(!parsed||typeof parsed!=="object"||!Array.isArray(parsed.tasks)||!Array.isArray(parsed.habits))throw new Error("Invalid backup");state={...defaultState(),...parsed};save();toast("Backup imported.");}catch{toast("That file isn't a valid Life OS backup.");}e.target.value="";});
  $("#reset-data").addEventListener("click",()=>{if(confirm("Reset all Life OS data in this browser? Export a backup first if you want to keep it.")){localStorage.removeItem(KEY);state=defaultState();save();toast("Life OS reset.");}});
  document.addEventListener("click",e=>{
    const el=e.target.closest("[data-task-toggle],[data-task-delete],[data-habit-toggle],[data-habit-delete],[data-schedule-delete],[data-workout-delete],[data-skill-delete],[data-assignment-toggle],[data-assignment-delete],[data-grade-delete],[data-journal-edit],[data-journal-delete]");
    if(!el)return;
    const d=el.dataset;
    if(d.taskToggle){const t=state.tasks.find(x=>x.id===d.taskToggle);if(t)t.done=!t.done;}
    if(d.taskDelete)state.tasks=state.tasks.filter(x=>x.id!==d.taskDelete);
    if(d.habitToggle){const h=state.habits.find(x=>x.id===d.habitToggle);if(h){h.doneDates=h.doneDates||[];h.doneDates=isDoneToday(h)?h.doneDates.filter(x=>x!==today()):[...h.doneDates,today()];}}
    if(d.habitDelete)state.habits=state.habits.filter(x=>x.id!==d.habitDelete);
    if(d.scheduleDelete)state.schedule=state.schedule.filter(x=>x.id!==d.scheduleDelete);
    if(d.workoutDelete)state.workouts=state.workouts.filter(x=>x.id!==d.workoutDelete);
    if(d.skillDelete)state.skills=state.skills.filter(x=>x.id!==d.skillDelete);
    if(d.assignmentToggle){const a=state.assignments.find(x=>x.id===d.assignmentToggle);if(a)a.done=!a.done;}
    if(d.assignmentDelete)state.assignments=state.assignments.filter(x=>x.id!==d.assignmentDelete);
    if(d.gradeDelete)state.grades=state.grades.filter(x=>x.id!==d.gradeDelete);
    if(d.journalEdit){$("#journal-date").value=d.journalEdit;renderJournal();setPage("journal");}
    if(d.journalDelete)state.journal=state.journal.filter(x=>x.date!==d.journalDelete);
    if(!d.journalEdit){save();}
  });
  const routines={
    "Morning reset":["Make bed","Drink water","Review today's priorities"],
    "Evening reset":["Tidy for 5 minutes","Prepare tomorrow's essentials","Write a quick reflection"],
    "Room reset":["Clear desk","Put clothes and items away","Reset floor and surfaces"]
  };
  $$("[data-routine]").forEach(b=>b.addEventListener("click",()=>{const names=routines[b.dataset.routine]||[];names.forEach(title=>state.tasks.push({id:uid(),title,priority:"normal",due:today(),done:false,created:today()}));save();$("#routine-feedback").textContent=`${b.dataset.routine} added ${names.length} steps to your planner.`;toast("Routine added to planner.");}));
  $("#water-dots").addEventListener("click",()=>{const key=`${KEY}.water.${today()}`;let n=Number(localStorage.getItem(key)||0);n=(n+1)%9;localStorage.setItem(key,String(n));renderWater();toast(n?`Water check-in: ${n}/8 cups.`:"Water counter reset.");});
  window.addEventListener("resize",()=>{if($("#page-overview").classList.contains("active"))renderChart();});
  renderAll();
})();