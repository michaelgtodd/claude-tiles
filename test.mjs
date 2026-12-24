// Browser tests against a stand-in page (not claude.ai). `npm test` runs every group
// at once; `node test.mjs core` runs one. Set CHROME to use a particular browser.
import http from 'http'; import fs from 'fs'; import os from 'os'; import path from 'path';
import {spawn,execFileSync} from 'child_process'; import {chromium} from 'playwright-core';
const GROUPS=['core','states','orb','touch'];
if(!process.argv[2]){
 const codes=await Promise.all(GROUPS.map(g=>new Promise(done=>{let out='';const c=spawn(process.execPath,[process.argv[1],g]);
  c.stdout.on('data',d=>out+=d);c.stderr.on('data',d=>out+=d);c.on('close',code=>{console.log(`== ${g}\n${out}`);done(code)})})));
 process.exit(codes.some(Boolean)?1:0);
}
if(!GROUPS.includes(process.argv[2])){console.error('groups: '+GROUPS.join(', '));process.exit(2)}
const CHROME=process.env.CHROME||['/mnt/c/Program Files/Google/Chrome/Application/chrome.exe','C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
 '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/chromium'].find(f=>fs.existsSync(f));
if(!CHROME){console.error('Chrome not found: set CHROME to its path');process.exit(2)}
// Windows Chrome started from WSL needs its throwaway profile on the Windows side.
const wsl=CHROME.startsWith('/mnt/');
const tmp=wsl?execFileSync('wslpath',['-u',execFileSync('powershell.exe',['-NoProfile','-Command','$env:TEMP']).toString().trim()]).toString().trim():os.tmpdir();
const profile=fs.mkdtempSync(path.join(tmp,'claude-tiles-test-'));
const profileArg=wsl?execFileSync('wslpath',['-w',profile]).toString().trim():profile;
fs.mkdirSync('shots',{recursive:true});
const PART=process.argv[2],N={core:0,states:1,orb:2,touch:3}[PART],ISO=process.env.ISOLATED?1:0,PORT=8799-2*N-20*ISO,DBG=9377+N+10*ISO;
const src=fs.readFileSync(new URL('./claude-tiles.user.js',import.meta.url),'utf8');
const srv=http.createServer((q,r)=>{if(q.url==='/i.svg'){r.setHeader('content-type','image/svg+xml');return r.end('<svg xmlns="http://www.w3.org/2000/svg" width="60" height="60"><rect width="60" height="60" fill="#48c"/></svg>')}
 if(q.url==='/s.css'){r.setHeader('content-type','text/css');return r.end('.off{position:fixed;left:-300px;top:10px;width:280px}.sr{position:absolute;width:1px;height:1px;overflow:hidden;margin:0}.th{width:36px;height:42px;overflow:hidden}.th img{width:36px;height:300px;object-fit:cover;display:block}.pic{display:flex;align-items:center;gap:4px;position:relative}.side{order:9999;margin-left:auto;display:inline-flex;height:1lh;flex-shrink:0;align-items:center}.w1{display:flex;height:24px;flex-shrink:0;align-items:center;gap:8px}.w2{display:flex;height:24px;align-items:center;gap:4px}.ct{display:contents}.th{height:24px;min-width:24px;max-width:44px;flex-shrink:0;overflow:hidden;border:1px solid #555;position:relative;padding:0}.th img{display:block;height:100%;width:auto;min-width:100%;max-width:100%;object-fit:cover;object-position:left top}body{margin:0;background:#1a1a1a;color:#eee;height:100vh;display:flex;flex-direction:column}header{padding:12px}#sc{flex:1;overflow-y:auto;min-height:0}.col{max-width:700px;margin:0 auto;padding:0 32px;display:flex;flex-direction:column;gap:24px}.row{padding:12px 24px;width:100%;box-sizing:border-box}.tool{height:32px;margin:6px 0;display:block}.bubble{background:#333;padding:16px;border-radius:12px}p{font-size:16px;margin:12px 0}')}
 r.setHeader('X-Frame-Options','SAMEORIGIN');r.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'");
 if(q.url==='/app.js'){r.setHeader('content-type','text/javascript');return r.end("document.querySelector('.col').style.paddingTop='40px';{const b=document.createElement('button');b.id='pb';document.querySelector('header').append(b);const set=o=>{b.dataset.o=o?1:'';b.setAttribute('aria-label',o?'Hide side panel':'Show side panel');b.textContent=o?'<':'>'};set(true);b.onclick=()=>set(!b.dataset.o);let wide=innerWidth>900;addEventListener('resize',()=>{const w=innerWidth>900;if(w&&!wide)set(true);wide=w})};{const b=document.createElement('button');b.id='sb';document.querySelector('header').append(b);const set=o=>{b.dataset.o=o?1:'';b.setAttribute('aria-label',o?'Close sidebar':'Open sidebar');b.textContent='='};set(true);b.onclick=()=>set(!b.dataset.o)};window.finish=()=>{document.getElementById('stop')?.remove();document.querySelector('textarea').placeholder='Type / for commands'};document.getElementById('go').onclick=()=>{history.pushState({},'','/code/session_x');document.title='session_x | Claude'}")}
 const busy=q.url.includes('busy'),bg=q.url.includes('bg'),ask=q.url.includes('ask');r.setHeader('content-type','text/html');
 const msg=(i)=>`<div class=row><p>Message ${i}: the tests pass.</p><p>Second paragraph with <code>code</code>.</p></div><div class=row><button class=tool>Ran 2 commands</button></div>`;
 // A tool row with a count and several pictures, the last carrying a "+2" for narrow screens.
 const strip=n=>`<div class="pic strip"><span class=lab>Read ${n+2} files</span><span class=side><div class=w1><span class=cnt>+${n}</span><div class=w2>${[1,2,3].map(i=>`<div class=ct><button class=th><img src=/i.svg>${i===3?'<span class=sr>+2</span>':''}</button></div>`).join('')}</div></div></span></div>`;
 r.end(`<!doctype html><title>Claude Code</title><link rel=stylesheet href=/s.css><div class=off><span>Claude Code</span><span>New session</span></div><h1 class=sr>Claude Code</h1><header><span id=h>Demo ${q.url.split('/')[2]||''}</span></header><div id=sc><div class=col><div class="row"><div class=bubble><p>My prompt</p></div></div><table><thead><tr><th>Color</th><th>Meaning</th></tr></thead><tbody><tr><td>Red</td><td>Working</td></tr><tr><td>Cyan</td><td>Your turn</td></tr></tbody></table><div class=pic><p>Read chart.png</p><span class=ar>&gt;</span><span class=side><div class=w1><div class=w2><div class=ct><button class=th><img src=/i.svg></button></div></div></div></span></div><div class=after><p>Edited a file</p></div>${strip(1)}${strip(2)}<div class=after2><p>Ran a command</p></div>${[1,2,3,4,5,6].map(msg).join('')}</div>${bg?'<div class=st>'+[...'1 subagent working 1 background monitor running'].map(c=>'<span>'+c+'</span>').join('')+'</div>':''}<div class=tm></div></div><button id=go>open</button>${ask?'<button>Allow once</button>':''}<textarea placeholder="${busy?'Ctrl+Enter to queue':'Type / for commands'}"></textarea>${busy?'<button id=stop aria-label="Stop">x</button>':''}<script src=/app.js></script>`)}).listen(PORT,'127.0.0.1');
const ch=spawn(CHROME,['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+profileArg,'--no-first-run','about:blank'],{stdio:'ignore'});
let b;for(let i=0;i<40&&!b;i++){try{b=await chromium.connectOverCDP('http://127.0.0.1:'+DBG)}catch{await new Promise(r=>setTimeout(r,500))}}
if(!b){console.log('no browser');ch.kill();process.exit(1)}
// Userscript managers run the script in the page or in an isolated world; ISOLATED=1 tests the second.
const inject=async(p,pre='')=>{const code=pre+src;if(!process.env.ISOLATED)return p.evaluate(code);
 const s=await p.context().newCDPSession(p),{frameTree}=await s.send('Page.getFrameTree');
 const {executionContextId}=await s.send('Page.createIsolatedWorld',{frameId:frameTree.frame.id,worldName:'userscript'});
 const r=await s.send('Runtime.evaluate',{expression:code,contextId:executionContextId});
 if(r.exceptionDetails)throw new Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text)};
let bad=0;const ok=(n,c,x='')=>{if(!c)bad++;console.log(c?'PASS':'FAIL',n,x)};
try{
const ctx=await b.newContext({viewport:{width:1366,height:900}});const p=await ctx.newPage();p.on('pageerror',e=>ok('page error',false,e.message));
const go=async(h='')=>{await p.goto('about:blank');await p.goto(`http://127.0.0.1:${PORT}/code`+h);await inject(p);await p.waitForTimeout(700)};
const n=()=>p.locator('#claude-tiles iframe').count(); const click=t=>p.locator('#claude-tiles button',{hasText:t}).first().click();
const box=()=>p.evaluate(()=>[...document.querySelectorAll('#claude-tiles iframe')].map(f=>{const r=f.getBoundingClientRect();return[r.x,r.y,r.width,r.height].map(Math.round)}));
if(PART==='core'){
await go();await p.locator('button',{hasText:'[tiles]'}).click();await p.waitForTimeout(500);ok('opens one pane',await n()===1);
await click('[|]');await p.waitForTimeout(500);ok('split right',await n()===2,JSON.stringify(await box()));
await click('[-]');await p.waitForTimeout(500);ok('split down',await n()===3,JSON.stringify(await box()));
const f=p.frames().filter(x=>x!==p.mainFrame());
ok('all panes load',f.length===3&&(await Promise.all(f.map(x=>x.locator('#h').count()))).every(c=>c===1));
ok('mono + square inside pane',await f[0].evaluate(()=>getComputedStyle(document.querySelector('p')).fontFamily.includes('Cascadia')&&getComputedStyle(document.querySelector('p')).fontSize==='13px'));
ok('site outside panes unstyled',await p.evaluate(()=>!getComputedStyle(document.querySelector('#h')).fontFamily.includes('Cascadia')));
const lab=(f,q)=>f.locator(q).getAttribute('aria-label');ok('session list stays open before a session is picked',await lab(f[0],'#sb')==='Close sidebar');
await f[0].locator('#go').click();await f[0].evaluate(()=>document.getElementById('h').textContent='session_x');await p.waitForTimeout(3500);ok('session list hides once picked',await lab(f[0],'#sb')==='Open sidebar');ok('tab title follows navigation',(await p.locator('#claude-tiles').innerText()).includes('session_x'));
await f[0].locator('textarea').click();await p.keyboard.press('Alt+Shift+Equal');await p.waitForTimeout(500);ok('shortcut works while typing in pane',await n()===4);
await p.keyboard.press('Alt+Shift+KeyW');await p.waitForTimeout(300);ok('close pane',await n()===3);
const b0=await box();const x=b0[0][0]+b0[0][2]+2;await p.mouse.move(x,400);await p.mouse.down();await p.mouse.move(x-250,400,{steps:5});await p.mouse.up();const b1=await box();ok('drag divider',Math.abs(b0[0][2]-b1[0][2]-250)<5,b0[0][2]+'->'+b1[0][2]);
await p.screenshot({path:'shots/shot.png'});
await click('[z]');await p.waitForTimeout(200);ok('zoom',await p.evaluate(()=>[...document.querySelectorAll('#claude-tiles iframe')].filter(f=>f.style.visibility==='visible').length)===1);await click('[z]');
await click('[z]');await p.locator('#claude-tiles button',{hasText:/^2:/}).click();await p.waitForTimeout(300);
ok('zoomed: another tab opens zoomed too',await p.evaluate(()=>[...document.querySelectorAll('#claude-tiles iframe')].map(f=>f.style.visibility).join())==='hidden,visible,hidden');await click('[z]');
await click('[exit]');ok('exit restores page',await n()===0);
await p.evaluate(()=>{localStorage.removeItem('claude-tiles-closed');localStorage.setItem('claude-tiles-layout',JSON.stringify({dir:'row',ratio:.3,a:{url:'/code'},b:{dir:'col',ratio:.6,a:{url:'/code/busy'},b:{url:'/code/idle'}}}))});
await go('#tiles');await p.waitForTimeout(500);
const urls=()=>p.evaluate(()=>[...document.querySelectorAll('#claude-tiles iframe')].map(f=>{const r=f.getBoundingClientRect();return[f.contentWindow.location.pathname,...[r.x,r.y,r.width,r.height].map(Math.round)].join(' ')}).sort().join('|'));
const undo=p.locator('#claude-tiles button',{hasText:'[undo]'}),tab=k=>p.locator('#claude-tiles button',{hasText:new RegExp('^'+k+':')}).click();
const all=await urls();ok('no undo button until something is closed',await undo.count()===0);
await tab(2);await click('[x]');await p.waitForTimeout(300);ok('closing a session offers undo',await n()===2&&await undo.count()===1);
await undo.click();await p.waitForTimeout(700);ok('undo brings the same session back in place',await urls()===all,await urls());ok('and the button goes away',await undo.count()===0);
await tab(3);await click('[x]');await tab(2);await click('[x]');await p.waitForTimeout(300);ok('two closed',await n()===1);
await undo.click();await p.waitForTimeout(300);await p.keyboard.press('Alt+Shift+KeyR');await p.waitForTimeout(700);ok('undo twice restores both',await urls()===all,await urls());
await tab(1);await click('[x]');await p.waitForTimeout(300);ok('an empty pane is not remembered',await n()===2&&await undo.count()===0);
await tab(1);await p.frames().find(x=>x.url().endsWith('/busy')).evaluate(()=>history.pushState({},'','/code/session_new'));await click('[x]');await p.waitForTimeout(300);
await go('#tiles');await p.waitForTimeout(300);await undo.click();await p.waitForTimeout(700);ok('still there after a reload, on the session last shown',await n()===2&&(await urls()).includes('/code/session_new'),await urls());
}
if(PART==='states'){await go();

await p.evaluate(()=>localStorage.setItem('claude-tiles-layout',JSON.stringify({dir:'row',ratio:.5,a:{dir:'col',ratio:.5,a:{url:'/code/busy'},b:{url:'/code/idle'}},b:{dir:'col',ratio:.5,a:{url:'/code/bg'},b:{url:'/code/ask'}}})));
await go('#tiles');await p.waitForTimeout(3000);
const dots=()=>p.evaluate(()=>[...document.querySelectorAll('#claude-tiles button span')].map(d=>d.style.background));
console.log('dots work/idle/bg/ask',await dots(),'bar',(await p.locator('#claude-tiles > div').first().innerText()).replace(/\n/g,' '));
const bf=p.frames().find(x=>x.url().endsWith('/busy'));
console.log('transcript',await bf.evaluate(()=>{const q=s=>document.querySelector(s),c=getComputedStyle(q('.col')),b=q('.bubble');return{tagged:q('#sc').hasAttribute('data-ct-scroll'),width:q('.col').clientWidth,pane:innerWidth,gap:c.rowGap,spacerKept:c.paddingTop,side:c.paddingLeft,bubble:getComputedStyle(b).padding,height:q('#sc').scrollHeight,textLeft:q('.row p:not(.bubble p)').getBoundingClientRect().x,textW:q('.row p:not(.bubble p)').clientWidth,toolRow:q('.tool').parentElement.clientHeight}}));
ok('tabs show session names',(await p.locator('#claude-tiles > div').first().innerText()).includes('1:Demo busy'));
await bf.evaluate(()=>{const s=document.querySelector('#sc');s.style.width='50%';const d=document.createElement('div');d.className='row';d.id='late';const q=document.createElement('p');q.textContent='Arrived with the side panel open';d.append(q);document.querySelector('.col').append(d)});await p.waitForTimeout(800);
ok('no indent beside side panel',await bf.evaluate(()=>document.querySelector('#late p').getBoundingClientRect().x)===8);await bf.evaluate(()=>{document.querySelector('#sc').style.width=''});
for(let i=0;i<4;i++){await p.screenshot({path:`shots/w${i}.png`});await p.waitForTimeout(230)}
console.log('fps',await p.evaluate(()=>new Promise(r=>{let n=0,t=performance.now();const f=()=>{n++;performance.now()-t>1000?r(n):requestAnimationFrame(f)};f()})));
const lab=(f,q)=>f.locator(q).getAttribute('aria-label');
ok('both panels start hidden',await lab(bf,'#pb')==='Show side panel'&&await lab(bf,'#sb')==='Open sidebar');
const pb=()=>bf.locator('#pb').getAttribute('aria-label');
const fs0=await bf.evaluate(()=>getComputedStyle(document.querySelector('.row p')).fontSize);await click('[A+]');await click('[A+]');ok('text size buttons',fs0==='13px'&&await bf.evaluate(()=>getComputedStyle(document.querySelector('.row p')).fontSize)==='15px');await click('[A-]');await click('[A-]');
await p.setViewportSize({width:2400,height:900});await p.waitForTimeout(1200);ok('panel auto-opened by widening is closed',await pb()==='Show side panel');
await p.setViewportSize({width:1366,height:900});await p.waitForTimeout(3200);await bf.locator('#pb').click();await p.waitForTimeout(800);await p.setViewportSize({width:2400,height:900});await p.waitForTimeout(1200);ok('panel you opened stays open',await pb()==='Hide side panel');
await bf.locator('#pb').click();await p.setViewportSize({width:1366,height:900});
await click('[z]');await p.setViewportSize({width:2400,height:1400});await p.waitForTimeout(900);console.log('zoomed out',await bf.evaluate(()=>({pane:innerWidth,text:document.querySelectorAll('.row p')[2].clientWidth})));await p.setViewportSize({width:1366,height:900});await click('[z]');const pic=()=>bf.evaluate(()=>{const g=q=>document.querySelector(q).getBoundingClientRect(),i=g('.th img'),t=g('.pic p'),n=g('.after p');return{h:Math.round(i.height),w:Math.round(i.width),under:i.top>=t.bottom,clear:n.top>=i.bottom,left:i.left<20}});
const good=o=>o.h===180&&o.w>100&&o.under&&o.clear&&o.left;
ok('preview large, under its label, covering nothing',good(await pic()),JSON.stringify(await pic()));
await bf.evaluate(()=>{const o=document.querySelector('.side'),n=document.createElement('span');n.className='side';for(const c of o.children)n.append(c.cloneNode(true));o.replaceWith(n)});await p.waitForTimeout(900);
ok('same after the site redraws it',good(await pic()),JSON.stringify(await pic()));await p.screenshot({path:'shots/pic.png'});
ok('version shown',(await p.locator('#claude-tiles > div').first().innerText()).includes('v'+src.match(/@version\s+(\S+)/)[1]));
ok('table lines visible',await bf.evaluate(()=>{const c=getComputedStyle(document.querySelector('td'));return parseFloat(c.borderLeftWidth)>=1&&c.borderLeftStyle==='solid'&&/0\.45/.test(c.borderLeftColor)}),await bf.evaluate(()=>getComputedStyle(document.querySelector('td')).borderLeftColor));
ok('arrow stays next to its label',await bf.evaluate(()=>{const a=document.querySelector('.ar').getBoundingClientRect(),t=document.querySelector('.pic p').getBoundingClientRect();return a.top<t.bottom&&a.left>=t.right&&a.left-t.right<12}));
const strips=await bf.evaluate(()=>{const R=e=>e.getBoundingClientRect(),hit=(a,b)=>a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1;
 const im=[...document.querySelectorAll('.strip img, .pic:not(.strip) img')].map(R),tx=[...document.querySelectorAll('.lab,.cnt,.after p,.after2 p')].map(R);
 return{h:im.map(i=>Math.round(i.height)),imgs:im.some((a,i)=>im.some((b,j)=>j>i&&hit(a,b))),text:im.some(a=>tx.some(b=>hit(a,b))),under:[...document.querySelectorAll('.strip')].every(s=>[...s.querySelectorAll('img')].every(i=>R(i).top>=R(s.querySelector('.lab')).bottom-1))}});
ok('several pictures in a row: large, under the label, no overlap',strips.h.every(h=>h>=170)&&!strips.imgs&&!strips.text&&strips.under,JSON.stringify(strips));
ok('picture on its own line under the text',await bf.evaluate(()=>{const i=document.querySelector('.pic img').getBoundingClientRect(),t=document.querySelector('.pic p').getBoundingClientRect();return i.top>=t.bottom&&i.left<20}));
await click('[exit]');await p.evaluate(()=>localStorage.setItem('claude-tiles-layout',JSON.stringify({dir:'row',ratio:.5,a:{url:'/code/session_x'},b:{dir:'col',ratio:.5,a:{url:'/code'},b:{url:'/code'}}})));
await go('#tiles');ok('reopens saved layout',await n()===3&&p.frames().some(x=>x.url().endsWith('/code/session_x')));
}
if(PART==='orb'){await go();await p.evaluate(()=>localStorage.setItem('claude-tiles-layout',JSON.stringify({dir:'row',ratio:.5,a:{url:'/code/busy'},b:{url:'/code/bg'}})));await go('#tiles');await p.waitForTimeout(2000);
const [bf,gf]=['busy','bg'].map(n=>p.frames().find(x=>x.url().endsWith('/'+n)));
const hue=async i=>{const c=(await p.evaluate(()=>[...document.querySelectorAll('#claude-tiles button span')].map(d=>d.style.background)))[i].match(/\d+/g).map(Number);return c[0]>200&&c[2]<60?'red':c[0]<60&&c[2]>150?'cyan':'mid '+c};
ok('animated background line reads as working',await hue(1)==='red');
await bf.evaluate(()=>{finish();document.querySelector('textarea').value='draft';let n=5;window.iv=setInterval(()=>document.querySelector('.tm').textContent='Running tests 1m '+(n++)+'s',1000)});
await gf.evaluate(()=>{const s=document.querySelector('#sc');document.querySelector('.col').style.minHeight='3000px';s.scrollTop=0;document.querySelector('.st').remove()});
await p.waitForTimeout(8500);
ok('typing a draft while it works stays red',await hue(0)==='red');ok('scrolled up with background work stays red',await hue(1)==='red');
await bf.evaluate(()=>clearInterval(iv));await gf.evaluate(()=>{const s=document.querySelector('#sc');s.scrollTop=s.scrollHeight});
await p.waitForTimeout(2500);ok('short pause does not turn cyan',await hue(0)==='red'&&await hue(1)==='red');
await p.waitForTimeout(12000);ok('cyan once really done',await hue(0)==='cyan'&&await hue(1)==='cyan',await hue(0)+' '+await hue(1));
}
if(PART==='touch'){
// Stand-in for iPad Safari: a visualViewport driven by attributes, so it works from either world. Not the real thing.
const fake=`{const D=document.documentElement,t=new EventTarget(),n=(k,d)=>Number(D.dataset[k]??d);
 Object.defineProperties(t,{height:{get:()=>n('vh',innerHeight)},offsetTop:{get:()=>n('vo',0)},scale:{get:()=>1}});
 Object.defineProperty(window,'visualViewport',{value:t,configurable:true});addEventListener('kb',()=>t.dispatchEvent(new Event('resize')));
 window.scrollTo=()=>{if(D.dataset.stuck)return;D.dataset.vo=0;t.dispatchEvent(new Event('scroll'))}};`;
const c2=await b.newContext({viewport:{width:1180,height:820},hasTouch:true,isMobile:true,userAgent:'Mozilla/5.0 (iPad; CPU OS 26_0 like Mac OS X) AppleWebKit/605.1.15 Version/26.0 Safari/604.1'});
const q=await c2.newPage();q.on('pageerror',e=>ok('page error',false,e.message));
const U=`http://127.0.0.1:${PORT}`,tiles=()=>q.locator('#claude-tiles iframe').count();
const kb=(vh,vo=0,stuck='')=>q.evaluate(([vh,vo,stuck])=>{const d=document.documentElement.dataset;d.vh=vh;d.vo=vo;d.stuck=stuck;dispatchEvent(new Event('kb'))},[vh,vo,stuck]);
const look=()=>q.evaluate(()=>{const R=e=>{const r=e.getBoundingClientRect();return[r.x,r.y,r.width,r.height].map(Math.round)};return{root:R(document.querySelector('#claude-tiles')),panes:[...document.querySelectorAll('#claude-tiles iframe')].map(f=>({box:R(f),on:f.style.visibility==='visible'}))}});
await q.goto(U+'/code/session_x');await inject(q,fake);await q.waitForTimeout(300);
await Promise.all([q.waitForNavigation(),q.locator('button',{hasText:'[tiles]'}).click()]);
ok('opens at the address with no app banner',q.url()===U+'/code#no_universal_links',q.url());
await inject(q,fake);await q.waitForTimeout(700);
ok('tiles reopen there, on the session you were in',await tiles()===1&&q.frames().some(f=>f.url().endsWith('/code/session_x')));
await q.locator('#claude-tiles button',{hasText:'[exit]'}).click();
await q.goto('about:blank');await q.goto(U+'/code');await inject(q,fake);await q.waitForTimeout(300);
await Promise.all([q.waitForNavigation(),q.locator('button',{hasText:'[tiles]'}).click()]);ok('same from the session list',q.url()===U+'/code#no_universal_links');
await q.evaluate(()=>localStorage.setItem('claude-tiles-layout',JSON.stringify({dir:'col',ratio:.5,a:{url:'/code/idle'},b:{url:'/code/busy'}})));
await inject(q,fake);await q.waitForTimeout(1200);
const before=await look();ok('fills the screen, both panes showing',before.root[3]===820&&before.panes.every(x=>x.on),JSON.stringify(before));
const low=q.frames().find(f=>f.url().endsWith('/busy'));
await low.locator('textarea').click();await kb(400,300);await q.waitForTimeout(600);
const up=await look(),ta=await low.evaluate(()=>{const r=document.querySelector('textarea').getBoundingClientRect(),f=frameElement.getBoundingClientRect();return[r.top+f.top,r.bottom+f.top]});
ok('keyboard up: the pane you type in fills the visible part',up.root[1]===0&&up.root[3]===400&&!up.panes[0].on&&up.panes[1].on&&up.panes[1].box[3]>300,JSON.stringify(up));
ok('text field is above the keyboard',ta[0]>=0&&ta[1]<=400,JSON.stringify(ta));const slip=await q.evaluate(async()=>{const s=document.querySelector('#claude-tiles').children[1],f=s.querySelectorAll('iframe')[1],y=()=>f.getBoundingClientRect().top,a=y();
 s.scrollTop=99;const now=a-y();await new Promise(r=>setTimeout(r,200));const clip=now;s.style.overflow='hidden';s.scrollTop=99;await new Promise(r=>setTimeout(r,200));const later=a-y();s.style.overflow='clip';s.scrollTop=0;return{now:clip,later}});
ok('panes cannot slide up under the tab bar',slip.now===0&&slip.later===0,JSON.stringify(slip));
ok('still typing in the same field',await low.evaluate(()=>document.activeElement.localName==='textarea'));
ok('page underneath does not show through',await q.evaluate(()=>getComputedStyle(document.body).visibility==='hidden'));await q.screenshot({path:'shots/keyboard.png'});
const moves=await q.evaluate(()=>new Promise(done=>{let n=0;const o=new MutationObserver(l=>n+=l.length);for(const f of document.querySelectorAll('#claude-tiles iframe'))o.observe(f,{attributes:true,attributeFilter:['style']});
 let i=0;const d=document.documentElement.dataset,set=up=>{d.vh=up?400:820;d.vo=up?300:0;dispatchEvent(new Event('kb'))};
 // First evenly, then with the keyboard size showing for only 10ms in every 100.
 const t=setInterval(()=>{if(i<20)set(i%2);else if(i%2){set(1);setTimeout(()=>{if(i<=40)set(0)},10)}if(++i>40){clearInterval(t);d.vh=400;d.vo=0;dispatchEvent(new Event('kb'));setTimeout(()=>{o.disconnect();done(n)},300)}},50)}));
ok('rapid size changes do not move the panes',moves===0,moves);
const blips=await q.evaluate(async()=>{let n=0;const o=new MutationObserver(l=>n+=l.length);for(const f of document.querySelectorAll('#claude-tiles iframe'))o.observe(f,{attributes:true,attributeFilter:['style']});
 const d=document.documentElement.dataset,wait=t=>new Promise(r=>setTimeout(r,t)),set=h=>{d.vh=h;dispatchEvent(new Event('kb'))};
 for(let i=0;i<10;i++){await wait(250);set(820);await wait(120);set(400)}await wait(200);o.disconnect();return n});
ok('one short blip never moves the panes, whenever it comes',blips===0,blips);
await kb(400,300,'1');await q.waitForTimeout(700);const st=await look();ok('follows if the page will not slide back',st.root[1]===300&&st.root[3]===400,JSON.stringify(st.root));
await kb(820,0);await low.evaluate(()=>document.activeElement.blur());await q.waitForTimeout(1200);
ok('keyboard down: the layout comes back',JSON.stringify(await look())===JSON.stringify(before));
const zlit=()=>q.locator('#claude-tiles button',{hasText:'[z]'}).evaluate(b=>b.style.background==='rgb(95, 175, 255)');
ok('zoom button unlit with panes showing',!await zlit());
await low.locator('textarea').click();const early=await look();ok('next time, room is made before the keyboard arrives',early.root[3]===400&&!early.panes[0].on,JSON.stringify(early));
await kb(400,0);await q.waitForTimeout(400);ok('zoom button lit while typing',await zlit());
await q.locator('#claude-tiles button',{hasText:'[z]'}).click();ok('zoom button closes the keyboard',await low.evaluate(()=>document.activeElement.localName!=='textarea'));
await q.waitForTimeout(250);await kb(820,0);await q.waitForTimeout(300);ok('and brings the panes back, unlit',JSON.stringify(await look())===JSON.stringify(before)&&!await zlit());
await low.locator('textarea').click();await kb(400,0);await q.waitForTimeout(400);await kb(820,0);await q.waitForTimeout(1300);
ok('keyboard hidden but field still focused: panes return',JSON.stringify(await look())===JSON.stringify(before)&&await low.evaluate(()=>document.activeElement.localName==='textarea'));
await low.locator('textarea').click();const again=await look();ok('tapping that field again makes room early too',again.root[3]===400&&!again.panes[0].on,JSON.stringify(again.root));
await kb(400,0);await q.waitForTimeout(400);await kb(820,0);await low.evaluate(()=>document.activeElement.blur());await q.waitForTimeout(900);
await low.locator('textarea').click();await q.waitForTimeout(1300);ok('no keyboard came: panes return while still in the field',JSON.stringify(await look())===JSON.stringify(before)&&await low.evaluate(()=>document.activeElement.localName==='textarea'));
await low.evaluate(()=>document.activeElement.blur());await low.locator('textarea').click();await q.waitForTimeout(150);ok('and it does not guess again',JSON.stringify(await look())===JSON.stringify(before));await low.evaluate(()=>document.activeElement.blur());
await kb(765,0);await q.waitForTimeout(400);const hw=await look();ok('hardware keyboard bar only trims the height',hw.root[3]===765&&hw.panes.every(x=>x.on));
await kb(820,0);await q.waitForTimeout(400);await q.locator('#claude-tiles button',{hasText:'[exit]'}).click();ok('exit unlocks the page',await tiles()===0&&await q.evaluate(()=>!document.body.style.overflow&&!document.body.style.visibility&&!document.documentElement.style.overflow&&!document.documentElement.style.background));
await q.evaluate(()=>localStorage.setItem('claude-tiles-layout',JSON.stringify({dir:'row',ratio:.5,a:{url:'/code/idle'},b:{url:'/code/busy'}})));
await q.locator('button',{hasText:'[tiles]'}).click();await q.waitForTimeout(2500);
const side=q.frames().find(f=>f.url().endsWith('/busy')),is=s=>side.locator(s).getAttribute('aria-label');
ok('side by side: panels start hidden',await is('#pb')==='Show side panel'&&await is('#sb')==='Open sidebar');
await kb(765,-55);await q.waitForTimeout(300);ok('bouncing past the edge does not resize the tiles',(await look()).root[3]===820);await kb(820,0);
await side.locator('textarea').click();await kb(400,0);await q.waitForTimeout(2600);
ok('panel the site opens because typing widened the pane is closed',await is('#pb')==='Show side panel',await is('#pb'));
await side.evaluate(()=>document.activeElement.blur());await kb(820,0);await q.waitForTimeout(1500);
await side.locator('textarea').click();await kb(400,0);await q.waitForTimeout(400);
await q.locator('#claude-tiles button',{hasText:/^1:/}).click();await side.evaluate(()=>document.activeElement.blur());await q.waitForTimeout(250);await kb(820,0);await q.waitForTimeout(1200);
const sw=await look();ok('full size for typing: another tab opens full size too',sw.panes[0].on&&!sw.panes[1].on&&sw.panes[0].box[2]===1180&&sw.panes[0].box[3]>700&&await zlit(),JSON.stringify(sw));
await q.locator('#claude-tiles button',{hasText:/^2:/}).click();await q.waitForTimeout(300);ok('and so does the next',(await look()).panes[1].on&&!(await look()).panes[0].on);
if(await zlit())await q.locator('#claude-tiles button',{hasText:'[z]'}).click();await q.waitForTimeout(300);ok('zoom button brings the panes back',(await look()).panes.every(x=>x.on));await q.waitForTimeout(1500);
await side.locator('#sb').click();await q.waitForTimeout(2200);ok('sidebar you open stays open',await is('#sb')==='Close sidebar');
await side.locator('#go').click();await q.waitForTimeout(2500);ok('and hides once you pick another session',await is('#sb')==='Open sidebar');
}
}finally{const s=await b.newBrowserCDPSession();await s.send('Browser.close').catch(()=>{});srv.close();setTimeout(()=>{try{fs.rmSync(profile,{recursive:true,force:true})}catch(e){console.log('cleanup',e.code)};console.log('failures',bad);process.exit(bad?1:0)},2500)}
