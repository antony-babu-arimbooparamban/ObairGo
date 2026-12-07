import {chromium} from 'playwright';
import {mkdir,rm,stat} from 'node:fs/promises';
import {spawn,spawnSync} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {MongoClient} from 'mongodb';
import sharp from 'sharp';
import {previewWorkspace} from '../src/lib/home-preview.js';

// README screenshots (`npm run screenshots`). Starts its own production server on port 3300 with a throw-away
// database (obairgo_shots_*) filled with the fictional Home preview workspace, so your own `obairgo` data is never
// shown or touched. Saves optimised WebP files in docs/screenshots and drops the database afterwards.
const out='docs/screenshots';
const dbName=`obairgo_shots_${randomBytes(4).toString('hex')}`;
const port=3300;const base=`http://127.0.0.1:${port}`;
const env={...process.env,MONGODB_URI:`mongodb://127.0.0.1:27017/${dbName}`,OBAIRGO_SECRET_KEY:randomBytes(32).toString('base64'),OBAIRGO_DIST_DIR:'.next-shots',OBAIRGO_DAILY_CHECK:'off'};

// The fictional workspace, with keyword analyses so the match views have something to show.
const keyword=(term,importance)=>({term,aliases:[],importance});
const analyses={
 northwind:[keyword('React','high'),keyword('TypeScript','high'),keyword('Next.js','high'),keyword('Accessibility','medium'),keyword('Jest','medium'),keyword('Playwright','medium'),keyword('GraphQL','medium'),keyword('Storybook','low'),keyword('AWS','low')],
 brightwave:[keyword('React','high'),keyword('Node.js','high'),keyword('TypeScript','high'),keyword('REST APIs','medium'),keyword('Git','low')],
 kestrel:[keyword('React Native','high'),keyword('TypeScript','high'),keyword('Jest','medium'),keyword('Accessibility','low')],
};
const seed=previewWorkspace();
seed.onboarded=true;seed.profileSaved=true;
seed.profile={...seed.profile,reviewed:true};
seed.jobs=seed.jobs.map(job=>({...job,sample:false,analysis:analyses[job.id]?{keywords:analyses[job.id],at:'2026-12-03T10:00:00.000Z',model:'claude-haiku-4-5'}:undefined}));
seed.documents=seed.documents.map(doc=>({...doc,sample:false}));

const shots=[
 // [file, path, selector or null for the viewport, viewport]
 ['home-hero','/','.hero-v2','desktop'],
 ['home-how-it-works','/','#what-it-is','desktop'],
 ['home-what-it-does','/','.home-capabilities','desktop'],
 ['home-connect-ai','/','#connect-ai','desktop'],
 ['home-questions','/','#questions','desktop'],
 ['home-footer','/','.home-footer','desktop'],
 ['dashboard','/dashboard',null,'desktop'],
 ['jobs-match','/jobs?job=northwind',null,'desktop'],
 ['applications','/applications',null,'desktop'],
 ['document-editor','/documents/resume-northwind',null,'desktop'],
 ['profile','/profile',null,'desktop'],
 ['connectors','/connectors',null,'desktop'],
 ['onboarding','/onboarding/connect',null,'desktop'],
 ['appearance','/appearance',null,'desktop'],
 ['mobile-home','/',null,'mobile'],
 ['mobile-dashboard','/dashboard',null,'mobile'],
 ['mobile-jobs','/jobs?job=northwind',null,'mobile'],
];

// The README banner: two desktop screens and a phone on ObairGo's deep-green gradient.
async function frame(file,width,radius){
 const img=sharp(`${out}/${file}.webp`).resize({width});const {height}=await img.clone().toBuffer({resolveWithObject:true}).then(r=>r.info);
 const mask=Buffer.from(`<svg width="${width}" height="${height}"><rect width="${width}" height="${height}" rx="${radius}" ry="${radius}"/></svg>`);
 const rounded=await img.composite([{input:mask,blend:'dest-in'}]).png().toBuffer();
 const pad=40;const shadow=await sharp(Buffer.from(`<svg width="${width+pad*2}" height="${height+pad*2}"><defs><filter id="s"><feGaussianBlur stdDeviation="16"/></filter></defs><rect x="${pad}" y="${pad+14}" width="${width}" height="${height}" rx="${radius}" fill="rgba(0,0,0,.45)" filter="url(#s)"/></svg>`)).png().toBuffer();
 return {input:await sharp(shadow).composite([{input:rounded,left:pad,top:pad}]).png().toBuffer(),pad};
}
async function banner(){
 const W=1600,H=900;
 const bg=Buffer.from(`<svg width="${W}" height="${H}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#12573e"/><stop offset=".55" stop-color="#0b3a2a"/><stop offset="1" stop-color="#072a1f"/></linearGradient>
  <radialGradient id="r" cx=".85" cy=".1" r=".6"><stop offset="0" stop-color="#34c38f" stop-opacity=".35"/><stop offset="1" stop-color="#34c38f" stop-opacity="0"/></radialGradient></defs>
  <rect width="${W}" height="${H}" fill="url(#g)"/><rect width="${W}" height="${H}" fill="url(#r)"/>
  <text x="80" y="118" font-family="Poppins, Helvetica, Arial" font-size="58" font-weight="700" fill="#fff">ObairGo</text>
  <text x="80" y="166" font-family="Poppins, Helvetica, Arial" font-size="25" fill="#cfeee0">From a job link to a tailored application,</text><text x="80" y="200" font-family="Poppins, Helvetica, Arial" font-size="25" fill="#cfeee0">with the AI you already use.</text></svg>`);
 const back=await frame('home-hero',860,18);const front=await frame('dashboard',900,18);const phone=await frame('mobile-jobs',250,30);
 await sharp(bg).composite([
  {input:back.input,left:680-back.pad,top:60-back.pad},
  {input:front.input,left:80-front.pad,top:270-front.pad},
  {input:phone.input,left:1290-phone.pad,top:300-phone.pad},
 ]).webp({quality:82,effort:6}).toFile(`${out}/banner.webp`);
 console.log(`${out}/banner.webp ${Math.round((await stat(`${out}/banner.webp`)).size/1024)} KB`);
}

if(spawnSync(process.execPath,['node_modules/next/dist/bin/next','build'],{env,stdio:'inherit'}).status!==0)throw new Error('The screenshot build failed.');
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port',String(port)],{env,stdio:['ignore','pipe','pipe']});
let log='';server.stdout.on('data',d=>log+=d);server.stderr.on('data',d=>log+=d);
const started=Date.now();
while(true){
 try{if((await fetch(base+'/api/health')).ok)break;}catch{/* Not ready yet. */}
 if(Date.now()-started>120000||server.exitCode!==null)throw new Error(`The screenshot server did not start.\n${log}`);
 await new Promise(r=>setTimeout(r,1000));
}

const browser=await chromium.launch({channel:'chrome'});
const viewports={desktop:{viewport:{width:1440,height:900},deviceScaleFactor:1},mobile:{viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true}};
try{
 await mkdir(out,{recursive:true});
 // An earlier browser-only workspace moves into the empty database once (D37): that is how the sample data gets in.
 const setup=await browser.newContext(viewports.desktop);const page=await setup.newPage();
 await page.goto(base+'/',{waitUntil:'networkidle'});
 await page.evaluate(data=>localStorage.setItem('obairgo.workspace.v2',JSON.stringify(data)),seed);
 await page.goto(base+'/dashboard',{waitUntil:'networkidle'});
 await page.waitForFunction(()=>document.documentElement.dataset.saving==='saved',null,{timeout:30000}).catch(()=>{});
 await page.waitForTimeout(1500);await setup.close();

 for(const kind of ['desktop','mobile']){
  // Reduced motion shows every section at rest, without scroll animations half-way through.
  const context=await browser.newContext({...viewports[kind],reducedMotion:'reduce'});const page=await context.newPage();
  for(const [file,path,selector,size] of shots.filter(s=>s[3]===kind)){
   await page.goto(base+path,{waitUntil:'networkidle'});
   await page.evaluate(()=>document.fonts.ready);
   const target=selector?page.locator(selector).first():page;
   if(selector)await target.scrollIntoViewIfNeeded();
   await page.evaluate(async()=>{for(const img of document.images){img.loading='eager';if(!img.complete)await new Promise(r=>{img.onload=img.onerror=r;});}});
   await page.waitForTimeout(800);
   const png=await target.screenshot({animations:'disabled'});
   const dest=`${out}/${file}.webp`;
   await sharp(png).resize({width:size==='mobile'?780:1440,withoutEnlargement:true}).webp({quality:80,effort:6}).toFile(dest);
   console.log(`${dest} ${Math.round((await stat(dest)).size/1024)} KB`);
  }
  await context.close();
 }
 await banner();
}finally{
 await browser.close();server.kill();
 const client=new MongoClient('mongodb://127.0.0.1:27017');await client.connect();await client.db(dbName).dropDatabase();await client.close();
 await rm('.next-shots',{recursive:true,force:true});
}
