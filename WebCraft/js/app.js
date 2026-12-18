'use strict';
const $=(s,r=document)=>r.querySelector(s),V=$('#view');
const esc=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const toast=m=>{const t=$('#toast');t.textContent=m;t.classList.add('on');setTimeout(()=>t.classList.remove('on'),2200)};
const S=Object.assign({theme:'dark',auto:true,font:13,device:'100%'},JSON.parse(localStorage.wc||'{}'));
const saveS=()=>{localStorage.wc=JSON.stringify(S);document.documentElement.dataset.theme=S.theme};saveS();
/* storage */
const dbp=new Promise((ok,no)=>{const r=indexedDB.open('webcraft',1);r.onupgradeneeded=()=>r.result.createObjectStore('p',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const tx=async(m,f)=>{const d=await dbp;return new Promise((ok,no)=>{const t=d.transaction('p',m),q=f(t.objectStore('p'));t.oncomplete=()=>ok(q.result);t.onerror=()=>no(t.error)})};
const all=()=>tx('readonly',s=>s.getAll()),put=p=>tx('readwrite',s=>s.put(p)),del=id=>tx('readwrite',s=>s.delete(id));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
/* templates */
const page=(t,css,body,js='')=>({'index.html':`<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="UTF-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<title>${t}</title>\n<link rel="stylesheet" href="style.css">\n</head>\n<body>\n${body}\n<script src="script.js"></script>\n</body>\n</html>`,'style.css':css,'script.js':js});
const base='body{margin:0;font-family:system-ui,sans-serif;line-height:1.6;color:#222}.wrap{max-width:900px;margin:auto;padding:24px}';
const TPL=[
 {id:'blank',name:'Blank page',cat:'Starter',desc:'A minimal HTML, CSS and JS starter.',files:page('My Website','body{font-family:system-ui,sans-serif;padding:2rem}','<h1>Hello, World!</h1>\n<p>Welcome to WebCraft!</p>','console.log("Hello from WebCraft");')},
 {id:'portfolio',name:'Portfolio',cat:'Personal',desc:'Intro, projects and contact for a personal site.',files:page('Portfolio',base+'header{background:linear-gradient(135deg,#6c4cf1,#4f7cff);color:#fff;padding:64px 0}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px}.c{border:1px solid #ddd;border-radius:14px;padding:18px}','<header><div class="wrap"><h1>Hi, I\'m Alex</h1><p>Designer and developer.</p></div></header>\n<div class="wrap"><h2>Projects</h2><div class="grid"><div class="c"><h3>Project one</h3><p>Describe it here.</p></div><div class="c"><h3>Project two</h3><p>Describe it here.</p></div></div><h2>Contact</h2><p><a id="m" href="mailto:you@example.com">you@example.com</a></p></div>')},
 {id:'landing',name:'Landing page',cat:'Business',desc:'Hero, features and a call to action.',files:page('Landing',base+'.hero{text-align:center;padding:90px 20px;background:#f3f0ff}button{background:#6c4cf1;color:#fff;border:0;padding:12px 22px;border-radius:10px;cursor:pointer;font-size:16px}','<section class="hero"><h1>Launch your idea</h1><p>One clear sentence about your product.</p><button id="cta">Get started</button></section>\n<div class="wrap"><h2>Features</h2><p>Fast. Simple. Yours.</p></div>','document.getElementById("cta").onclick=()=>alert("Clicked!");')},
 {id:'blog',name:'Blog',cat:'Blog',desc:'A simple reading-first blog layout.',files:page('Blog',base+'article{border-bottom:1px solid #ddd;padding:18px 0}time{color:#888;font-size:13px}','<div class="wrap"><h1>My Blog</h1><article><time>Today</time><h2>First post</h2><p>Write something worth reading.</p></article><article><time>Yesterday</time><h2>Second post</h2><p>More words here.</p></article></div>')}
];
/* state */
let P=null,cur='',open=[],timer=null,status='Saved',ST={u:[],r:[]};
const nav=v=>{document.querySelectorAll('#nav button').forEach(b=>b.classList.toggle('on',b.dataset.go===v));({home,templates,settings,about})[v]()};
document.querySelectorAll('#nav button').forEach(b=>b.onclick=()=>{flush();nav(b.dataset.go)});
async function create(tpl){const p={id:uid(),name:tpl.name==='Blank page'?'My Website':tpl.name+' site',type:tpl.cat,mod:Date.now(),files:{}};for(const k in tpl.files)p.files[k]={t:tpl.files[k]};await put(p);edit(p.id)}
async function home(){const ps=(await all()).sort((a,b)=>b.mod-a.mod);
V.innerHTML=`<div class="hero"><h1>Welcome to WebCraft</h1><p class="mu">Build, edit and preview websites in your browser. Download your site and upload it to a host like GitHub Pages, Netlify, Cloudflare Pages or Vercel.</p><div class="row"><button class="btn p" id="c">Create website</button><button class="btn" id="i">Import project</button></div></div>
<h2>Your projects</h2>${ps.length?`<div class="grid">${ps.map(p=>`<div class="card"><div class="thumb"></div><b>${esc(p.name)}</b><div class="mu">${esc(p.type)} · ${new Date(p.mod).toLocaleString()}</div><div class="row" style="margin-top:10px"><button class="btn p" data-o="${p.id}">Open</button><select data-m="${p.id}"><option>More…</option><option>Rename</option><option>Duplicate</option><option>Export</option><option>Delete</option></select></div></div>`).join('')}</div>`:'<p class="mu">No projects yet. Create one to get started.</p>'}
<h2>Getting started</h2><p class="mu">1. Pick a template or start blank. 2. Edit HTML, CSS and JS and watch the preview update. 3. Download the ZIP and upload it to your host.</p>`;
$('#c').onclick=()=>nav('templates');$('#i').onclick=importPick;
V.querySelectorAll('[data-o]').forEach(b=>b.onclick=()=>edit(b.dataset.o));
V.querySelectorAll('[data-m]').forEach(s=>s.onchange=async()=>{const p=ps.find(x=>x.id===s.dataset.m),a=s.value;
 if(a==='Rename'){const n=prompt('New name',p.name);if(n){p.name=n;p.mod=Date.now();await put(p)}}
 if(a==='Duplicate'){await put({...structuredClone(p),id:uid(),name:p.name+' copy',mod:Date.now()})}
 if(a==='Export')return exportZip(p);
 if(a==='Delete'&&confirm(`Delete "${p.name}"? This can't be undone. Export a backup first if unsure.`))await del(p.id);
 home()})}
function templates(){V.innerHTML=`<h1>Templates</h1><p class="mu">Each template creates your own editable copy.</p><div class="grid">${TPL.map(t=>`<div class="card"><div class="thumb"></div><b>${t.name}</b><div class="mu">${t.cat}</div><p class="mu">${t.desc}</p><button class="btn p" data-t="${t.id}">Use template</button></div>`).join('')}</div>`;
V.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>create(TPL.find(t=>t.id===b.dataset.t)))}
function settings(){V.innerHTML=`<h1>Settings</h1><div class="card dlg"><p><label>Theme <select id="th"><option value="dark">Dark</option><option value="light">Light</option></select></label></p><p><label>Editor font size <input type="number" id="fs" min="10" max="24" value="${S.font}"></label></p><p><label><input type="checkbox" id="au" ${S.auto?'checked':''}> Auto-save</label></p><p><label>Default preview <select id="dv"><option value="100%">Desktop</option><option value="768px">Tablet</option><option value="375px">Mobile</option></select></label></p><button class="btn" id="cl">Clear all project data</button></div>`;
$('#th').value=S.theme;$('#dv').value=S.device;
$('#th').onchange=e=>{S.theme=e.target.value;saveS()};$('#fs').onchange=e=>{S.font=+e.target.value;saveS()};$('#au').onchange=e=>{S.auto=e.target.checked;saveS()};$('#dv').onchange=e=>{S.device=e.target.value;saveS()};
$('#cl').onclick=async()=>{if(confirm('Delete ALL projects stored in this browser? This cannot be undone.')){for(const p of await all())await del(p.id);toast('Project data cleared')}}}
function about(){V.innerHTML=`<h1>About & publishing</h1><div class="card dlg"><p>WebCraft is a development tool. It does <b>not</b> host or publish websites. Projects are stored in this browser on this device only, so download backups regularly.</p><h2>Publish your site elsewhere</h2><p><b>GitHub Pages:</b> create a repository, upload the unzipped files, then enable Pages in Settings → Pages.</p><p><b>Netlify:</b> sign in, open Sites, and drag the unzipped folder onto the deploy area.</p><p><b>Cloudflare Pages:</b> create a project, choose direct upload, and upload the folder.</p><p><b>Vercel:</b> import a Git repository containing the files, or deploy the folder with the Vercel CLI.</p></div>`}
/* editor */
const isTxt=f=>f.t!==undefined;
async function edit(id){P=(await all()).find(p=>p.id===id);open=[];cur=Object.keys(P.files).includes('index.html')?'index.html':Object.keys(P.files)[0];if(cur)open=[cur];ST={u:[],r:[]};renderEd()}
function renderEd(){document.querySelectorAll('#nav button').forEach(b=>b.classList.remove('on'));
V.innerHTML=`<div id="ed"><div class="bar"><button class="btn" id="bk">← Projects</button><b>${esc(P.name)}</b><span class="mu" id="st">${status}</span><span class="sp"></span><button class="btn" id="un">Undo</button><button class="btn" id="re">Redo</button><button class="btn" id="sv">Save</button><button class="btn" id="fu">Full screen</button><button class="btn p" id="dl">Download ZIP</button></div>
<div class="ws"><div class="files"><div class="row"><button class="btn" id="nf">+ File</button><button class="btn" id="up">Upload</button></div><div id="fl"></div></div>
<div class="pane"><div class="tabs" id="tb"></div><div class="code"><div class="gut" id="gu"></div><textarea id="ta" spellcheck="false"></textarea></div></div>
<div class="prev"><div class="row"><button class="btn" data-w="100%">Desktop</button><button class="btn" data-w="768px">Tablet</button><button class="btn" data-w="375px">Mobile</button><button class="btn" id="rf">Refresh</button></div><iframe id="fr" sandbox="allow-scripts allow-forms allow-modals" style="width:${S.device}"></iframe></div></div></div>`;
$('#bk').onclick=()=>{flush();home()};$('#sv').onclick=()=>save(true);$('#dl').onclick=()=>exportZip(P);
$('#un').onclick=()=>{$('#ta').focus();document.execCommand('undo')};$('#re').onclick=()=>{$('#ta').focus();document.execCommand('redo')};
$('#fu').onclick=()=>$('#fr').requestFullscreen();$('#rf').onclick=prev;
V.querySelectorAll('[data-w]').forEach(b=>b.onclick=()=>$('#fr').style.width=b.dataset.w);
$('#nf').onclick=()=>{const n=prompt('File path (e.g. about.html or css/extra.css)');if(!n)return;if(P.files[n])return toast('That file already exists');P.files[n]={t:''};cur=n;open.push(n);dirty();draw()};
$('#up').onclick=()=>{const i=$('#pick');i.multiple=true;i.accept='';i.onchange=async()=>{await addFiles([...i.files]);i.value='';dirty();draw()};i.click()};
const ta=$('#ta');ta.style.fontSize=S.font+'px';$('#gu').style.fontSize=S.font+'px';
ta.oninput=()=>{if(cur&&isTxt(P.files[cur])){P.files[cur].t=ta.value;dirty();gut();prev()}};
ta.onscroll=()=>$('#gu').scrollTop=ta.scrollTop;
ta.onkeydown=e=>{if(e.key==='Tab'){e.preventDefault();document.execCommand('insertText',false,'  ')}if((e.ctrlKey||e.metaKey)&&e.key==='s'){e.preventDefault();save(true)}};
draw()}
function draw(){const fl=$('#fl');fl.innerHTML=Object.keys(P.files).sort().map(f=>`<div class="f ${f===cur?'on':''}" data-f="${esc(f)}">${esc(f)}<i data-d="${esc(f)}">✕</i></div>`).join('');
fl.querySelectorAll('[data-f]').forEach(e=>e.onclick=()=>{cur=e.dataset.f;if(!open.includes(cur))open.push(cur);draw()});
fl.querySelectorAll('[data-d]').forEach(e=>e.onclick=ev=>{ev.stopPropagation();const f=e.dataset.d;if(confirm(`Delete ${f}?`)){delete P.files[f];open=open.filter(x=>x!==f);if(cur===f)cur=open[0]||'';dirty();draw()}});
$('#tb').innerHTML=open.map(f=>`<div class="tab ${f===cur?'on':''}" data-t="${esc(f)}">${esc(f)}</div>`).join('');
$('#tb').querySelectorAll('.tab').forEach(e=>e.onclick=()=>{cur=e.dataset.t;draw()});
const ta=$('#ta'),f=P.files[cur];ta.disabled=!f||!isTxt(f);ta.value=f&&isTxt(f)?f.t:(f?'(Binary asset – shown in preview)':'Select or create a file.');gut();prev()}
function gut(){$('#gu').textContent=Array.from({length:$('#ta').value.split('\n').length},(_,i)=>i+1).join('\n')}
function dirty(){status='Unsaved changes';const s=$('#st');if(s)s.textContent=status;clearTimeout(timer);if(S.auto)timer=setTimeout(()=>save(),700)}
async function save(manual){clearTimeout(timer);if(!P)return;status='Saving...';$('#st')&&($('#st').textContent=status);try{P.mod=Date.now();await put(P);status='Saved'}catch(e){status='Save failed';toast('Save failed: '+e.message)}$('#st')&&($('#st').textContent=status);manual&&toast('Saved')}
function flush(){if(P&&status==='Unsaved changes')save()}
addEventListener('beforeunload',e=>{if(status==='Unsaved changes'){e.preventDefault();e.returnValue=''}});
function prev(){const fr=$('#fr');if(!fr||!P)return;const hs=Object.keys(P.files).filter(f=>f.endsWith('.html'));const h=P.files[cur&&cur.endsWith('.html')?cur:(P.files['index.html']?'index.html':hs[0])];
if(!h)return fr.srcdoc='<p style="font-family:sans-serif;padding:20px">Add an HTML file to see a preview.</p>';
const get=p=>{p=p.replace(/^\.\//,'');return P.files[p]};let d=h.t||'';
d=d.replace(/<link[^>]*href=["']([^"']+)["'][^>]*>/gi,(m,u)=>{const f=get(u);return f&&/stylesheet/i.test(m)&&isTxt(f)?`<style>${f.t}</style>`:m});
d=d.replace(/<script([^>]*)src=["']([^"']+)["']([^>]*)><\/script>/gi,(m,a,u,b)=>{const f=get(u);return f&&isTxt(f)?`<script>${f.t.replace(/<\/script/gi,'<\\/script')}<\/script>`:m});
d=d.replace(/(src|href)=["']([^"':#]+)["']/gi,(m,a,u)=>{const f=get(u);return f&&f.d?`${a}="${f.d}"`:m});
fr.srcdoc=d}
/* import / export */
async function addFiles(fs,pre=''){for(const f of fs){const n=pre+f.name;if(/\.(html?|css|js|json|txt|md|svg)$/i.test(n))P.files[n]={t:await f.text()};else P.files[n]={d:await new Promise(r=>{const x=new FileReader;x.onload=()=>r(x.result);x.readAsDataURL(f)})}}}
async function exportZip(p){if(!window.JSZip)return toast('ZIP library failed to load. Check your connection.');const z=new JSZip();for(const k in p.files){const f=p.files[k];isTxt(f)?z.file(k,f.t):z.file(k,f.d.split(',')[1],{base64:true})}
const b=await z.generateAsync({type:'blob'}),a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=p.name.replace(/\W+/g,'-')+'.zip';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);toast('Downloaded. Upload it to your own host to publish.')}
function importPick(){const i=$('#pick');i.multiple=true;i.accept='.zip,.html,.css,.js,image/*';i.onchange=async()=>{const fs=[...i.files];i.value='';if(!fs.length)return;
 P={id:uid(),name:fs[0].name.replace(/\.\w+$/,''),type:'Imported',mod:Date.now(),files:{}};
 try{if(fs[0].name.endsWith('.zip')){if(!window.JSZip)throw Error('ZIP library not loaded');const z=await JSZip.loadAsync(fs[0]);const names=Object.keys(z.files).filter(n=>!z.files[n].dir&&!n.startsWith('__MACOSX'));const top=names.every(n=>n.includes('/')&&n.split('/')[0]===names[0].split('/')[0])?names[0].split('/')[0]+'/':'';
 for(const n of names){const r=n.slice(top.length);if(/\.(html?|css|js|json|txt|md|svg)$/i.test(r))P.files[r]={t:await z.files[n].async('string')};else P.files[r]={d:'data:application/octet-stream;base64,'+await z.files[n].async('base64')}}}
 else await addFiles(fs);await put(P);toast('Imported');edit(P.id)}catch(e){toast('Import failed: '+e.message)}};i.click()}
home();
