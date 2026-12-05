import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
import {spawn,spawnSync} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import assert from 'node:assert/strict';
import {MongoClient} from 'mongodb';
import {makePdf} from '../tests/helpers/files.mjs';
import {Client,InMemoryTransport} from '@modelcontextprotocol/client';
import {createObairgoServer} from '../src/lib/server/mcp-server.js';

// The check runs its own server with a throw-away database (obairgo_e2e_*) and build folder,
// so your workspace in the obairgo database is never touched. OBAIRGO_TEST_URL uses a running server instead.
const output=process.env.OBAIRGO_TEST_OUTPUT||'/tmp/obairgo-ui-checks';
const dbName=`obairgo_e2e_${randomBytes(4).toString('hex')}`;
// OBAIRGO_TEST_BUILD=1 builds and starts a production server instead of `next dev`. Use it while another ObairGo dev
// server runs in this folder: a dev server reloads its pages whenever the other one writes into .next.
const production=process.env.OBAIRGO_TEST_BUILD==='1';
let server=null;let log='';let base=process.env.OBAIRGO_TEST_URL;
if(!base){
 const port=3100;base=`http://127.0.0.1:${port}`;
 const env={...process.env,MONGODB_URI:`mongodb://127.0.0.1:27017/${dbName}`,OBAIRGO_SECRET_KEY:randomBytes(32).toString('base64'),OBAIRGO_DIST_DIR:production?'.next-e2e-build':'.next-e2e',OBAIRGO_DAILY_CHECK:'off'};
 if(production&&spawnSync(process.execPath,['node_modules/next/dist/bin/next','build'],{env,stdio:'inherit'}).status!==0)throw new Error('The test build failed.');
 server=spawn(process.execPath,['node_modules/next/dist/bin/next',production?'start':'dev','--hostname','127.0.0.1','--port',String(port)],{env,stdio:['ignore','pipe','pipe']});
 server.stdout.on('data',d=>log+=d);server.stderr.on('data',d=>log+=d);
 const started=Date.now();
 while(true){
  try{if((await fetch(base+'/api/health')).ok)break;}catch{/* Not ready yet. */}
  if(Date.now()-started>120000||server.exitCode!==null)throw new Error(`The test server did not start.\n${log}`);
  await new Promise(r=>setTimeout(r,1000));
 }
}
async function cleanUp(){
 if(server){server.kill();const client=new MongoClient('mongodb://127.0.0.1:27017');await client.connect();await client.db(dbName).dropDatabase();await client.close();}
}
const browser=await chromium.launch({channel:'chrome'});
const context=await browser.newContext({viewport:{width:1664,height:1273}});
const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
await mkdir(output,{recursive:true});
// Waits until the workspace has been saved to MongoDB.
const saved=()=>page.waitForFunction(()=>document.documentElement.dataset.saving==='saved');
try {
 // A cold development server reloads pages while it compiles; visit them once first (these visits only read).
 for(const route of ['/','/dashboard','/onboarding','/connectors']){await page.goto(base+route,{waitUntil:'networkidle',timeout:120000});await page.waitForTimeout(1500);}
 // D37: a workspace an earlier version kept in this browser moves into the empty database once.
 await page.goto(base+'/',{waitUntil:'networkidle'});
 await page.evaluate(()=>localStorage.setItem('obairgo.workspace.v2',JSON.stringify({version:2,jobs:[],documents:[],profile:{},profileSaved:false,onboarded:false,preferences:{theme:'light',accent:'violet',motion:'system'},servers:[],resume:null})));
 // A new workspace is empty and goes to onboarding first (D17).
 await page.goto(base+'/dashboard');await page.waitForURL(/\/onboarding$/);
 assert.equal(await page.evaluate(()=>localStorage.getItem('obairgo.workspace.v2')),null);
 assert.equal(await page.locator('html').getAttribute('data-accent'),'violet');
 await page.getByRole('button',{name:'Skip setup for now'}).click();await page.waitForURL(/\/dashboard$/);await saved();
 await page.getByRole('heading',{name:'No jobs yet'}).waitFor();
 for(const [route,heading] of [['/','From a job link'],['/dashboard','Good (morning|afternoon|evening)|Hello'],['/jobs','Jobs'],['/applications','Your application library'],['/connectors','Connectors'],['/profile','Your profile'],['/appearance','Make ObairGo yours'],['/onboarding','Let’s get your']]){
  await page.goto(base+route,{waitUntil:'networkidle'});
  await page.getByRole('heading',{name:new RegExp(heading)}).first().waitFor();
  const missing=await page.evaluate(()=>[...document.images].filter(i=>i.getBoundingClientRect().width>0&&(!i.complete||!i.naturalWidth)).map(i=>i.getAttribute('src')));
  assert.deepEqual(missing,[],`Missing original assets at ${route}`);
  await page.screenshot({path:`${output}/${route.replaceAll('/','-')||'home'}-desktop.png`,fullPage:true});
 }
 // D83: Home explains ObairGo, the two ways to connect the AI and the usual questions.
 await page.goto(base+'/',{waitUntil:'networkidle'});
 for(const name of ['An AI job portal that works for the job seeker','Two ways to use AI. Pick one, or both.','Before you start'])await page.getByRole('heading',{name}).waitFor();
 for(const name of ['MCP connector · Claude Desktop','API key · OpenAI or Anthropic','Do I need an API key?'])await page.getByRole('heading',{name}).waitFor();
 assert.equal(await page.getByText('Frontend preview').count(),0);
 // D81: onboarding step 1 has the tabs "MCP connectors" and "API keys"; either one, or neither, leads on.
 await page.goto(base+'/onboarding/connect',{waitUntil:'networkidle'});
 const mcpTab=page.getByRole('tab',{name:/MCP connectors/});const keysTab=page.getByRole('tab',{name:'API keys'});
 assert.equal(await mcpTab.getAttribute('aria-selected'),'true');
 await page.getByRole('tabpanel',{name:/MCP connectors/}).getByRole('link',{name:'Connect ObairGo to Claude'}).waitFor();
 assert.equal(await page.locator('.setup-tab-panel .claude-apify').count(),0);
 await page.getByText('Not connected yet · you can connect later').waitFor();
 await page.screenshot({path:`${output}/onboarding-connect-mcp-desktop.png`,fullPage:true});
 await keysTab.click();
 assert.equal(await keysTab.getAttribute('aria-selected'),'true');
 assert.equal(await page.locator('#connect-panel-mcp').isHidden(),true);
 await page.locator('#connect-panel-keys .provider-card').first().waitFor();
 await page.getByText('No key yet · you can add one later').waitFor();
 await page.screenshot({path:`${output}/onboarding-connect-keys-desktop.png`,fullPage:true});
 await keysTab.press('ArrowLeft');assert.equal(await mcpTab.getAttribute('aria-selected'),'true');
 assert.equal(await page.getByRole('link',{name:'Continue'}).getAttribute('href'),'/onboarding/upload');
 await page.goto(base+'/jobs');
 await page.getByRole('button',{name:'Add job',exact:true}).click();
 await page.getByRole('button',{name:'Enter manually',exact:true}).click();
 await page.getByLabel('Job title *',{exact:true}).fill('Browser test engineer');
 await page.getByLabel('Company *',{exact:true}).fill('Example Studio');
 await page.getByLabel('Job description *',{exact:true}).fill('Build accessible React interfaces and collaborate with the product team.');
 await page.getByRole('button',{name:'Save job only'}).click();
 await page.getByRole('heading',{name:'Browser test engineer',exact:true}).waitFor();
 await page.getByLabel('Application stage',{exact:true}).selectOption('Interview');
 await saved();await page.reload();await page.getByRole('button',{name:/Browser test engineer/}).click();
 assert.equal(await page.getByLabel('Application stage',{exact:true}).inputValue(),'Interview');
 await page.getByRole('textbox',{name:'Search your jobs'}).fill('no matching company');
 await page.getByRole('heading',{name:'No jobs found'}).waitFor();
 await page.getByRole('button',{name:'Clear filters',exact:true}).click();
 // Document generation needs AI, so the editor is checked with a draft stored for the job created above.
 const docId=await page.evaluate(async()=>{const {workspace}=await fetch('/api/workspace').then(r=>r.json());const at=new Date().toISOString();const doc={id:'browser-email',jobId:workspace.jobs[0].id,type:'Email draft',text:'Hello',subject:'Hi',recipient:'',version:1,versions:[{version:1,text:'Hello',at}],updatedAt:at};const r=await fetch('/api/workspace',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({upsertDocuments:[doc],documentOrder:['browser-email']})});if(!r.ok)throw new Error('Could not add the test document');return doc.id;});
 await page.goto(base+'/documents/'+docId);
 await page.getByRole('textbox',{name:'Email subject'}).fill('Browser verified subject');
 await page.getByRole('button',{name:'Save draft',exact:true}).click();
 await saved();await page.reload();assert.equal(await page.getByRole('textbox',{name:'Email subject'}).inputValue(),'Browser verified subject');
 // Connectors: a rejected key is never saved; the monthly limit is saved in MongoDB.
 await page.goto(base+'/connectors');
 await page.getByRole('heading',{name:'Usage and limits'}).waitFor();
 await page.getByLabel('Monthly limit in US dollars').fill('5');await page.getByRole('button',{name:'Save limit'}).click();
 await page.getByText('of $5.00').waitFor();
 // D53: without a provider there is no model to choose, and nothing is sent.
 await page.getByRole('heading',{name:'Models for each task'}).waitFor();
 assert.equal(await page.getByRole('combobox',{name:'Model for writing',exact:true}).isDisabled(),true);
 const keyCheck=await page.evaluate(async()=>{const r=await fetch('/api/ai/providers/openai',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({apiKey:'short'})});const status=await fetch('/api/ai').then(r=>r.json());return [r.status,status.providers.every(p=>!p.connected)];});
 assert.deepEqual(keyCheck,[400,true]);
 assert.equal(await page.evaluate(async()=>(await fetch('/api/workspace',{method:'POST',headers:{'Content-Type':'text/plain'},body:'{}'})).status),415);
 // D79: "Connect ObairGo to Claude" downloads the Claude Desktop extension made for this folder.
 const claudeCard=page.locator('#claude');
 await claudeCard.getByText('Not connected').waitFor();
 const [extension]=await Promise.all([page.waitForEvent('download'),claudeCard.getByRole('link',{name:'Connect ObairGo to Claude'}).click()]);
 assert.equal(extension.suggestedFilename(),'obairgo.mcpb');
 await claudeCard.getByText('This card changes to Connected').waitFor();
 await page.screenshot({path:`${output}/connectors-claude-desktop.png`});
 // Resume (D46, D51): without a connected AI the file is still saved, and the details are entered by hand.
 await page.goto(base+'/onboarding/upload',{waitUntil:'networkidle'});
 await page.getByText('No API key? Upload your resume and Claude can read it for you').waitFor();
 const exampleResume={name:'example-resume.pdf',mimeType:'application/pdf',buffer:makePdf(['Riya Example','riya@example.com','Frontend Engineer, Example Studio, 01/2023 - Present'])};
 await page.getByLabel('Choose resume').setInputFiles(exampleResume);
 await page.locator('.resume-file').getByText('example-resume.pdf').waitFor();
 await page.locator('.reading-steps').getByText('PDF · 1 KB · 1 page').waitFor();
 await page.locator('.reading-steps').getByText('Read it in Claude, or connect an API key').waitFor();
 assert.equal(await page.locator('.form-error').count(),0,'No AI is not an error');
 const resumeState=await page.evaluate(async()=>(await fetch('/api/resume').then(r=>r.json())).resume);
 assert.equal(resumeState.parse.status,'no-ai');assert.equal(resumeState.hasText,true);
 assert.equal(await page.evaluate(async()=>{const form=new FormData();form.append('file',new Blob(['not a resume']),'notes.pdf');return (await fetch('/api/resume',{method:'POST',body:form})).status;}),400);
 // D82: without an API key Claude can read the resume; Claude Desktop is not connected yet here.
 await page.locator('.claude-read-box').getByRole('button',{name:'Read it in Claude'}).click();
 await page.getByText('Connect ObairGo to Claude first').waitFor();
 if(server){
  const mongo=await new MongoClient('mongodb://127.0.0.1:27017').connect();
  // D84: a saved key whose account has no API credit. The box says why Claude reads it, and nothing is shown as an error.
  const savedKeys=mongo.db(dbName).collection('providers');
  await savedKeys.insertOne({_id:'anthropic',key:'e2e-no-credit-placeholder',keyHint:'…0000',models:[],blocked:{code:'billing',message:'Your Anthropic account has no API credit. Add credit in the Anthropic billing page.',at:new Date()}});
  await page.reload({waitUntil:'networkidle'});
  const readBox=page.locator('.claude-read-box');
  await readBox.getByText('Your API key can’t run right now, so Claude reads it').waitFor();
  await readBox.getByText(/Anthropic account has no API credit\. .*Reading in Claude uses your Claude plan instead\./).waitFor();
  await Promise.all([page.waitForResponse(r=>r.url().endsWith('/api/resume/parse')),page.getByLabel('Choose resume').setInputFiles(exampleResume)]);
  await page.locator('.reading-steps').getByText('Read it in Claude, or connect an API key').waitFor();
  await readBox.getByRole('button',{name:'Read it in Claude'}).waitFor();
  assert.equal(await page.locator('.form-error').count(),0,'a key with no credit is not a resume error');
  await page.screenshot({path:`${output}/onboarding-upload-no-credit-desktop.png`,fullPage:true});
  await savedKeys.deleteOne({_id:'anthropic'});
  const claude=new Client({name:'claude-ai',version:'0.1.0'});const [a,b]=InMemoryTransport.createLinkedPair();
  await createObairgoServer({getDb:async()=>mongo.db(dbName),version:'0.1.0'}).connect(a);await claude.connect(b);
  const read=await claude.callTool({name:'read_resume',arguments:{}});
  assert.notEqual(read.isError,true,read.content?.[0]?.text);
  assert.doesNotMatch(read.content[0].text,/riya@example\.com/);assert.match(read.content[0].text,/\[email hidden\]/);
  const savedReading=await claude.callTool({name:'save_resume_reading',arguments:{name:'Riya Example',headline:{value:'Frontend Engineer',fromResume:true},experience:[{title:'Frontend Engineer',company:'Example Studio',start:'01/2023',end:'Present',current:true,bullets:[]}]}});
  await claude.close();await mongo.close();
  assert.notEqual(savedReading.isError,true,savedReading.content?.[0]?.text);
  await page.reload({waitUntil:'networkidle'});
  await page.locator('.reading-steps').getByText('Claude reads your resume').waitFor();
  await page.locator('.reading-steps').getByText('In your Claude chat · no API cost here').waitFor();
  await page.locator('.reading-steps').getByText(/email and phone by ObairGo/).waitFor();
  assert.equal(await page.locator('.claude-read-box').count(),0);
  await page.screenshot({path:`${output}/onboarding-upload-read-in-claude-desktop.png`,fullPage:true});
  // The profile below is entered by hand, so this draft is set aside.
  assert.equal(await page.evaluate(async()=>(await fetch('/api/resume/draft',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'dismissed'})})).status),200);
 }
 await page.goto(base+'/profile',{waitUntil:'networkidle'});
 await page.getByText('example-resume.pdf').waitFor();
 await page.getByLabel('Full name').fill('Riya Example');await page.getByLabel('Email').fill('riya@example.com');
 await page.getByRole('button',{name:'+ Add experience'}).click();
 const roleEditor=page.getByRole('group',{name:'Edit role'});
 await roleEditor.getByLabel('Job title').fill('Frontend Engineer');await roleEditor.getByLabel('Company').fill('Example Studio');await roleEditor.getByLabel('Start').fill('01/2023');
 await roleEditor.getByLabel('I work here now').check();await roleEditor.getByRole('button',{name:'Done'}).click();
 await page.getByRole('textbox',{name:'Skills',exact:true}).fill('React, CSS');await page.getByRole('button',{name:'Add skill'}).click();
 await page.getByLabel('I have reviewed the profile and the AI suggestions').check();
 await page.getByRole('button',{name:'Save profile'}).first().click();await saved();await page.reload();
 await page.getByRole('heading',{name:'Your profile'}).waitFor();
 await page.getByText('Example Studio · 01/2023–Present').waitFor();
 assert.equal(await page.getByRole('button',{name:'Remove CSS'}).count(),1);
 // Jobs (D63–D72) without an AI provider: a link to this computer is refused, analysis waits for a provider.
 await page.goto(base+'/jobs',{waitUntil:'networkidle'});
 await page.getByRole('button',{name:'Add job',exact:true}).click();
 await page.getByRole('button',{name:'Paste link',exact:true}).click();
 await page.getByLabel('Job post URL').fill('http://localhost/api/health');await page.getByRole('button',{name:'Read job',exact:true}).click();
 await page.getByRole('alert').getByText('only opens public job pages').waitFor();
 await page.screenshot({path:`${output}/jobs-add-link-desktop.png`});
 await page.keyboard.press('Escape');
 // D80: without an API key the AI buttons become "Do this in Claude"; before connecting, they point to Connectors.
 await page.locator('.match-card').getByRole('button',{name:'Do this in Claude'}).click();
 await page.locator('.match-card').getByText('Connect ObairGo to Claude first').waitFor();
 assert.equal(await page.locator('.match-card').getByRole('link',{name:'Go to Connectors'}).getAttribute('href'),'/connectors#claude');
 // A saved analysis (as the AI would return it) is checked against the profile in the browser, for free.
 const jobId=await page.evaluate(async()=>{const {workspace}=await fetch('/api/workspace').then(r=>r.json());const job={...workspace.jobs[0],analysis:{keywords:[{term:'React',aliases:['ReactJS'],importance:'high'},{term:'GraphQL',aliases:[],importance:'medium'},{term:'Kubernetes',aliases:['k8s'],importance:'low'}],experience:{min:3,max:null,text:''},degree:{level:'bachelor',field:'',text:''},recruiterEmail:'hiring@example.example',at:new Date().toISOString(),model:'claude-haiku-5-5',costUsd:0.0008},match:null};const at=new Date().toISOString();const doc={id:'browser-resume',jobId:job.id,type:'ATS resume',text:'Riya Example\nFrontend Engineer\nKochi | riya@example.com\n\nSKILLS\nReact, GraphQL\n\nEXPERIENCE\nFrontend Engineer, Example Studio | 01/2023 – Present | Kochi\n• Built accessible React screens',subject:'',recipient:'',version:1,versions:[{version:1,text:'x',at}],updatedAt:at};const r=await fetch('/api/workspace',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({upsertJobs:[job],upsertDocuments:[doc],documentOrder:['browser-email','browser-resume']})});if(!r.ok)throw new Error('Could not add the analysis');return job.id;});
 await page.goto(base+`/jobs?job=${jobId}`,{waitUntil:'networkidle'});
 const keywords=page.locator('.keyword-table');
 await keywords.getByRole('row',{name:/React/}).getByText('Skills').waitFor();
 await page.getByText('= 3 ÷ 6 = 50%').waitFor();
 await page.getByRole('checkbox',{name:'I have GraphQL'}).check();
 await page.getByText('Add GraphQL to your profile skills too?').waitFor();
 await page.getByRole('button',{name:'This job only'}).click();
 await page.getByText('= 5 ÷ 6 = 83%').waitFor();
 await page.getByText('Found in the job post:').waitFor();await page.getByRole('button',{name:'Use this address'}).click();
 await page.locator('.recruiter-email').getByText('hiring@example.example').waitFor();
 await page.locator('.tailored-match').getByText('tailored resume').waitFor();
 await saved();await page.reload();await page.locator('.match-ring').getByText('83%').waitFor();
 assert.equal(await page.getByRole('checkbox',{name:'I have GraphQL'}).isChecked(),true);
 await page.screenshot({path:`${output}/jobs-analyzed-desktop.png`,fullPage:true});
 // D79: Claude saves a cover letter through the ObairGo extension; the open page shows it without a reload.
 if(server){
  const mongo=await new MongoClient('mongodb://127.0.0.1:27017').connect();
  const claude=new Client({name:'claude-ai',version:'0.1.0'});const [a,b]=InMemoryTransport.createLinkedPair();
  await createObairgoServer({getDb:async()=>mongo.db(dbName),version:'0.1.0'}).connect(a);await claude.connect(b);
  const result=await claude.callTool({name:'save_documents',arguments:{job_id:jobId,cover_letter:'Dear Hiring Team,\n\nI build accessible React screens at Example Studio.\n\nSincerely,'}});
  await claude.close();await mongo.close();
  assert.notEqual(result.isError,true,result.content?.[0]?.text);
  await page.getByText(/^Updated from Claude: .*Cover letter (re)?written\.$/).waitFor({timeout:15000});
  await page.locator('.document-letter').getByText('Written in Claude').waitFor();
  await page.screenshot({path:`${output}/jobs-updated-from-claude-desktop.png`});
 }
 // D72: the resume downloads as a PDF made on this computer, named after the person, role and company.
 await page.locator('.document-resume summary').click();
 const [download]=await Promise.all([page.waitForEvent('download'),page.locator('.document-resume').getByRole('button',{name:'Download PDF'}).click()]);
 assert.equal(download.suggestedFilename(),'Riya Example – Browser test engineer – Example Studio.pdf');
 const head=await page.evaluate(async()=>{const r=await fetch('/api/documents/export',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:'Riya Example\n\nSUMMARY\nHi',format:'docx'})});return [r.status,r.headers.get('content-type')];});
 assert.deepEqual(head,[200,'application/vnd.openxmlformats-officedocument.wordprocessingml.document']);
 await page.goto(base+'/documents/browser-resume',{waitUntil:'networkidle'});
 await page.locator('.resume-paper .paper-entry').getByText('01/2023 – Present · Kochi').waitFor();
 await page.getByText(/This resume matches \d+% of the job’s keywords/).waitFor();
 await page.goto(base+'/appearance',{waitUntil:'networkidle'});await page.getByRole('radio',{name:/Dark/}).check();await page.getByRole('button',{name:'Save appearance'}).click();await saved();
 assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
 await page.setViewportSize({width:390,height:844});
 for(const route of ['/','/dashboard','/jobs','/applications','/connectors','/profile','/appearance','/onboarding','/onboarding/upload','/documents/browser-email','/documents/browser-resume']){
  await page.goto(base+route,{waitUntil:'networkidle'});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`Mobile overflow at ${route}`);
  await page.screenshot({path:`${output}/${route.replaceAll('/','-')||'home'}-mobile.png`,fullPage:true});
 }
 await page.goto(base+'/dashboard');await page.getByRole('button',{name:'Menu',exact:true}).click();
 await page.getByRole('dialog',{name:'Your workspace'}).waitFor();await page.keyboard.press('Escape');assert.equal(await page.getByRole('dialog').count(),0);
 assert.deepEqual(errors,[]);console.log('Migration, MongoDB persistence, connectors, resume upload, profile editing, job analysis, PDF export, document editing, themes, original assets and mobile checks passed.');
}catch(err){
 // The test server's last lines help when a page never loads.
 if(server)console.error(`Test server log (last lines):\n${log.split('\n').slice(-40).join('\n')}`);
 throw err;
}finally{await context.close();await browser.close();await cleanUp();}
