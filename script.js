const $=s=>document.querySelector(s),root=$('#root');
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}};
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const TF='True;False;Not Given';
const sample={id:'demo',title:'B1–B2 practice test 1',mins:60,
audio:'Good morning, everyone. Before we start the museum tour, a few notes. The tour lasts ninety minutes and begins in the East Hall. Photography is allowed, but please switch off your flash. The café on the second floor closes at four o’clock today. If you get lost, meet us at the main staircase.',
passage:'Cities around the world are planting trees to fight summer heat. A shaded street can be several degrees cooler than one without trees, and people are more willing to walk there.\n\nHowever, planting is only the beginning. Many young trees die within a few years because nobody waters them. Some councils now ask residents to adopt a tree and care for it during dry months. The idea has been popular, and survival rates have improved where neighbours take part.',
qs:`L|Multiple choice|How long is the tour?|60 minutes;90 minutes;2 hours|90 minutes|The speaker says it lasts ninety minutes.
L|True, false, not given|Visitors may take photos with flash.|${TF}|False|Photos are allowed, but flash must be off.
L|True, false, not given|The café sells hot meals.|${TF}|Not Given|Only its closing time is mentioned.
L|Gap filling|If you get lost, go to the main ____.||staircase|The meeting point is the main staircase.
R|Matching headings|Choose a heading for paragraph 2.|Why cities are hot;Keeping trees alive;The cost of wood|Keeping trees alive|Paragraph 2 is about care after planting.
R|Multiple choice|Why do many young trees die?|Pollution;Lack of water;Insects|Lack of water|The text says nobody waters them.
R|True, false, not given|Every city has an adoption scheme.|${TF}|False|Only some councils do this.
R|Sentence completion|A shaded street makes people more willing to ____.||walk|See the last sentence of paragraph 1.
R|Gap filling|Where neighbours take part, survival ____ have improved.||rates|The phrase is “survival rates”.`,
w1:'Your friend is visiting your town next month. Write an email suggesting two things to do together.',
w2:'Some people think city centres should be closed to private cars. Do you agree? Give reasons and examples.',
speak:'Describe a place you like to visit and explain why.\nWhat are the advantages and disadvantages of studying online?'};
let exams=load('cx_exams',[sample]),results=load('cx_results',[]),att=load('cx_att',null),page='dash',view=null,tick,rec,recT;
const qs=e=>e.qs.split('\n').filter(l=>l.trim()).map(l=>{const [s,type,q,o='',a='',x='']=l.split('|');return{s,type,q,o:o?o.split(';'):[],a,x}});
const items=e=>{const q=qs(e);return[...q.filter(i=>i.s==='L'),...q.filter(i=>i.s==='R'),{s:'W',n:1,q:e.w1,min:50,max:120},{s:'W',n:2,q:e.w2,min:150,max:250},...e.speak.split('\n').filter(x=>x.trim()).map(q=>({s:'S',q}))]};
const names={L:'Listening',R:'Reading',W:'Writing',S:'Speaking'};
const words=t=>(t||'').trim().split(/\s+/).filter(Boolean).length;

function idb(mode,fn){return new Promise((ok,no)=>{const o=indexedDB.open('cx',1);o.onupgradeneeded=()=>o.result.createObjectStore('f');o.onerror=()=>no(o.error);o.onsuccess=()=>{const r=fn(o.result.transaction('f',mode).objectStore('f'));r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}})}
const putFile=(k,v)=>idb('readwrite',s=>s.put(v,k)),getFile=k=>idb('readonly',s=>s.get(k));
function ask(msg,yes){const d=$('#dlg');d.innerHTML=`<p>${esc(msg)}</p><form method="dialog" class="row"><button value="n">${yes?'Cancel':'Close'}</button>${yes?'<button value="y" class="p">Confirm</button>':''}</form>`;d.returnValue='';d.onclose=()=>d.returnValue==='y'&&yes();d.showModal()}

function render(){clearInterval(tick);if(att)return exam();
const nav=[['dash','Dashboard'],['exams','Mock exams'],['results','Results'],['admin','Admin']];
let h='';
const card=e=>`<div class="card row sp"><div><h3>${esc(e.title)}</h3><span class="mute">${e.mins} minutes, ${results.some(r=>r.exam.id===e.id)?'completed':'not yet taken'}</span></div><button class="p" data-a="start" data-v="${e.id}">Start exam</button></div>`;
const list=()=>results.length?results.map((r,i)=>`<div class="card row sp"><span>${esc(r.exam.title)}<br><span class="mute">${r.date}: ${r.pct}%, ${r.level}</span></span><button data-a="review" data-v="${i}">Review answers</button></div>`).join(''):'<p class="mute">No results yet. Start a mock exam to see your score here.</p>';
if(page==='dash'){const done=exams.filter(e=>results.some(r=>r.exam.id===e.id)).length;
h=`<h1>Welcome back</h1><p class="mute">Practise under exam conditions and track your level.</p><div class="card stats"><div><b>${done}</b>completed</div><div><b>${exams.length-done}</b>remaining</div><div><b>${results.length?Math.round(results.reduce((a,r)=>a+r.pct,0)/results.length)+'%':'–'}</b>average score</div><div><b>${results[0]?.level||'–'}</b>latest level</div></div><div class="bar"><i style="width:${exams.length?done/exams.length*100:0}%"></i></div><h2>Available exams</h2>${exams.map(card).join('')}<h2>Latest results</h2>${list()}`}
if(page==='exams')h='<h1>Mock exams</h1>'+(exams.map(card).join('')||'<p>Create an exam in Admin.</p>');
if(page==='results')h=view===null?'<h1>Results</h1>'+list():report(results[view]);
if(page==='admin')h=admin();
root.innerHTML=`<div class="app"><nav>${nav.map(([k,n])=>`<button data-a="go" data-v="${k}" class="${page===k?'on':''}">${n}</button>`).join('')}<button data-a="theme">Switch theme</button></nav><main>${h}</main></div>`;
if(page==='results'&&view!==null)audioEls(results[view].id)}

function report(r){const all=items(r.exam),by={};let rows='';
all.forEach((it,i)=>{const a=r.ans[i]||'';if(it.s==='L'||it.s==='R'){const ok=right(it,a),k=names[it.s]+': '+it.type.toLowerCase();by[k]=by[k]||[0,0];by[k][0]+=ok;by[k][1]++;
rows+=`<div class="card"><b>${esc(it.q)}</b><br><span class="${ok?'ok':'bad'}">${ok?'Correct':'Incorrect'}. Your answer: ${esc(a||'none')}</span>${ok?'':`<br>Correct answer: ${esc(it.a)}`}<br><span class="mute">${esc(it.x)}</span></div>`}
else rows+=`<div class="card"><b>${names[it.s]}: ${esc(it.q)}</b>${it.s==='W'?`<p style="white-space:pre-wrap">${esc(a||'No response')}</p><span class="mute">${words(a)} words. For teacher evaluation.</span>`:`<div data-audio="${i}" class="mute">No recording</div>`}</div>`});
const bars=Object.entries(by).map(([k,[c,t]])=>`${esc(k)}: ${c}/${t}<div class="bar"><i style="width:${c/t*100}%"></i></div>`).join('');
const pick=f=>Object.entries(by).filter(([,[c,t]])=>f(c/t)).map(x=>x[0]).join(', ')||'none yet';
return`<button data-a="go" data-v="results">Back to results</button><h1>${esc(r.exam.title)}</h1><div class="card"><div class="stats"><div><b>${r.level}</b>estimated level</div><div><b>${r.pct}%</b>Listening and Reading</div></div><p class="mute">An indication from this short practice test only, not an official CEFR result.</p>${bars}<p><b>Strengths:</b> ${esc(pick(p=>p>=.7))}<br><b>To improve:</b> ${esc(pick(p=>p<.7))}</p></div>${rows}`}
const norm=s=>s.trim().toLowerCase();
const right=(it,a)=>it.a.split('/').some(x=>norm(x)===norm(a));
function audioEls(id){document.querySelectorAll('[data-audio]').forEach(async el=>{try{const b=await getFile(id+'-'+el.dataset.audio);if(b)el.innerHTML=`<audio controls src="${URL.createObjectURL(b)}"></audio>`}catch(e){}})}

function exam(){clearInterval(tick);const e=att.exam,all=items(e),i=att.i,it=all[i],a=att.ans[i]||'';let main;
if(it.s==='L'||it.s==='R'){const q=`<div class="card"><span class="mute">${esc(it.type)}</span><h3>${esc(it.q)}</h3>${it.o.length?it.o.map(o=>`<label class="opt"><input type="radio" name="o" value="${esc(o)}" ${a===o?'checked':''}>${esc(o)}</label>`).join(''):`<input id="ans" placeholder="Type your answer" value="${esc(a)}">`}</div>`;
const src=it.s==='R'?`<div class="card passage">${esc(e.passage)}</div>`:`<div class="card"><h3>Recording</h3><p>You can play it twice. Plays left: ${2-att.plays}</p><button class="p" data-a="play" ${att.plays>=2?'disabled':''}>Play recording</button></div>`;
main=`<div class="split">${src}${q}</div>`}
else if(it.s==='W')main=`<div class="one card"><h2>Writing task ${it.n}</h2><p>${esc(it.q)}</p><textarea id="ans" rows="14">${esc(a)}</textarea><span id="wc"></span></div>`;
else main=`<div class="one card"><h2>Speaking</h2><p>${esc(it.q)}</p><div class="row"><button class="p" data-a="rec">Start recording</button><span id="rt">Up to 2 minutes</span></div><div data-audio="${i}" class="mute">No recording yet</div></div>`;
root.innerHTML=`<div class="exam"><header class="row sp"><div class="row">${Object.keys(names).map(s=>{const j=all.findIndex(x=>x.s===s);return j<0?'':`<button data-a="jump" data-v="${j}" class="${it.s===s?'on':''}">${names[s]}</button>`}).join('')}</div><div class="row"><b id="time"></b><button data-a="full">Full screen</button><button data-a="quit">Leave</button><button class="p" data-a="submit">Submit exam</button></div></header><div class="body">${main}</div><footer><div class="row nums">${all.map((x,j)=>`<button data-a="jump" data-v="${j}" aria-label="Question ${j+1}" class="${j===i?'cur':''} ${att.ans[j]?'done':''} ${att.flag[j]?'flag':''}">${j+1}</button>`).join('')}</div><div class="row sp" style="margin-top:8px"><button data-a="jump" data-v="${i-1}" ${i?'':'disabled'}>Previous</button><button data-a="flag">${att.flag[i]?'Remove review mark':'Mark for review'}</button><button data-a="jump" data-v="${i+1}" ${i<all.length-1?'':'disabled'}>Next</button></div></footer></div>`;
count();audioEls(att.id);const t=()=>{const s=Math.max(0,Math.ceil((att.end-Date.now())/1000));if(!s)return finish();$('#time').textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};tick=setInterval(t,500);t()}
function count(){const it=items(att.exam)[att.i];if(it.s!=='W')return;const n=words($('#ans').value),w=$('#wc');w.textContent=`${n} words (${it.min} to ${it.max})`;w.className=n<it.min||n>it.max?'bad':'ok'}
function finish(){clearInterval(tick);stop();speechSynthesis?.cancel();$('#dlg').close();window.player?.pause();
const all=items(att.exam),m=all.map((x,i)=>[x,i]).filter(([x])=>x.a!==undefined),c=m.filter(([x,i])=>right(x,att.ans[i]||'')).length,pct=m.length?Math.round(c/m.length*100):0;
const level=['A1','A2','B1','B2','C1','C2'][[20,35,50,70,85].filter(v=>pct>=v).length];
results.unshift({id:att.id,exam:att.exam,ans:att.ans,pct,level,date:new Date().toLocaleDateString()});save('cx_results',results);att=null;save('cx_att',null);page='results';view=0;render()}
function stop(){clearInterval(recT);if(rec?.state==='recording')rec.stop();rec=null}
async function record(btn){if(rec){stop();btn.textContent='Record again';return}
const key=att.id+'-'+att.i,i=att.i;try{const st=await navigator.mediaDevices.getUserMedia({audio:true});const r=new MediaRecorder(st),parts=[];rec=r;r.ondataavailable=e=>parts.push(e.data);
r.onstop=async()=>{st.getTracks().forEach(t=>t.stop());try{await putFile(key,new Blob(parts,{type:r.mimeType}));if(att){att.ans[i]='recorded';save('cx_att',att);if(att.i===i)exam()}}catch(e){ask('The recording could not be saved.')}};
r.start();let s=0;btn.textContent='Stop recording';recT=setInterval(()=>{$('#rt').textContent=`Recording ${++s}s`;if(s>=120)stop()},1000)}catch(e){ask('The microphone is unavailable. Allow microphone access, or open the downloaded file in your browser.')}}

let editing=null;
function admin(){const e=editing;if(!e)return`<h1>Admin</h1><button class="p" data-a="edit" data-v="">Create exam</button><p></p>${exams.map(x=>`<div class="card row sp">${esc(x.title)}<span><button data-a="edit" data-v="${x.id}">Edit</button> <button data-a="del" data-v="${x.id}">Delete</button></span></div>`).join('')}<p class="mute">Student results saved in this browser are listed under Results.</p>`;
const f=(k,l,r)=>`<label>${l}${r?`<textarea name="${k}" rows="${r}">${esc(e[k])}</textarea>`:`<input name="${k}" value="${esc(e[k])}">`}</label>`;
return`<h1>Edit exam</h1><form id="ed" class="card">${f('title','Title')}${f('mins','Time limit in minutes')}<label>Listening audio file (optional, replaces the spoken script)<input type="file" name="file" accept="audio/*"></label>${f('audio','Listening script',4)}${f('passage','Reading passage',8)}<p class="mute">One question per line: L or R | type | question | options separated by ; (empty for typed answers) | answer | explanation</p>${f('qs','Questions',10)}${f('w1','Writing task 1',3)}${f('w2','Writing task 2',3)}${f('speak','Speaking questions, one per line',3)}<p id="err" class="bad"></p><button class="p">Save exam</button> <button type="button" data-a="go" data-v="admin">Cancel</button></form>`}

document.addEventListener('submit',async ev=>{if(ev.target.id!=='ed')return;ev.preventDefault();const d=new FormData(ev.target),n={...editing};
for(const k of['title','mins','audio','passage','qs','w1','w2','speak'])n[k]=d.get(k).trim();n.mins=Number(n.mins);
const bad=qs(n).findIndex(q=>!['L','R'].includes(q.s)||!q.q||!q.a||(q.o.length&&!q.o.some(o=>right(q,o))));
const err=!n.title?'Add a title.':!(n.mins>0)?'Time limit must be a number above 0.':!n.qs?'Add at least one question.':bad>=0?`Check question line ${bad+1}: section, question and an answer matching an option are required.`:!n.w1||!n.w2?'Add both writing tasks.':'';
if(err)return $('#err').textContent=err;
const file=d.get('file');if(file.size){try{await putFile('a'+n.id,file);n.file=true}catch(e){return $('#err').textContent='The audio file could not be stored.'}}
exams=exams.filter(x=>x.id!==n.id).concat(n);save('cx_exams',exams);editing=null;render()});
document.addEventListener('input',ev=>{if(!att)return;const t=ev.target;if(t.id==='ans'||t.name==='o'){att.ans[att.i]=t.value;save('cx_att',att);count();document.querySelector('.nums .cur').classList.toggle('done',!!t.value)}});
document.addEventListener('click',async ev=>{const b=ev.target.closest('[data-a]');if(!b)return;const a=b.dataset.a,v=b.dataset.v;
if(a==='go'){page=v;view=null;editing=null;render()}
if(a==='theme'){const r=document.documentElement,dark=r.dataset.theme?r.dataset.theme==='dark':matchMedia('(prefers-color-scheme:dark)').matches;r.dataset.theme=dark?'light':'dark'}
if(a==='start'){const e=exams.find(x=>x.id===v);ask(`Start “${e.title}”? The ${e.mins}-minute timer begins now.`,()=>{att={id:'t'+Date.now(),exam:e,i:0,ans:{},flag:{},plays:0,end:Date.now()+e.mins*60000};save('cx_att',att);render()})}
if(a==='review'){page='results';view=+v;render()}
if(a==='jump'){stop();att.i=+v;save('cx_att',att);render()}
if(a==='flag'){att.flag[att.i]=!att.flag[att.i];save('cx_att',att);render()}
if(a==='full')document.documentElement.requestFullscreen?.().catch(()=>ask('Full screen is blocked here. The exam still fills this window.'));
if(a==='submit'){const n=items(att.exam).filter((x,i)=>!att.ans[i]).length;ask(`Submit the exam? ${n} item(s) are unanswered. You cannot change answers afterwards.`,finish)}
if(a==='quit')ask('Leave and discard this attempt? Your answers will be lost.',()=>{stop();window.player?.pause();speechSynthesis?.cancel();att=null;save('cx_att',null);render()});
if(a==='rec')record(b);
if(a==='play'){const e=att.exam,used=()=>{att.plays++;save('cx_att',att);exam()};b.disabled=true;
if(e.file){try{const p=new Audio(URL.createObjectURL(await getFile('a'+e.id)));await p.play();used();window.player=p}catch(x){b.disabled=false;ask('The audio could not be played.')}}
else if(window.speechSynthesis){const u=new SpeechSynthesisUtterance(e.audio);u.lang='en-GB';u.rate=.9;speechSynthesis.cancel();speechSynthesis.speak(u);used()}
else ask('This browser cannot read the script aloud. Try another browser.')}
if(a==='edit'){editing=exams.find(x=>x.id===v)||{id:'e'+Date.now(),title:'',mins:60,audio:'',passage:'',qs:'',w1:'',w2:'',speak:''};render()}
if(a==='del')ask('Delete this exam? This cannot be undone.',()=>{exams=exams.filter(x=>x.id!==v);save('cx_exams',exams);render()})});
addEventListener('beforeunload',e=>{if(att){e.preventDefault();e.returnValue=''}});
render();
