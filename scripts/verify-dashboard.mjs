import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const base=process.env.OBAIRGO_TEST_URL||'http://127.0.0.1:3000';
const output=process.env.OBAIRGO_TEST_OUTPUT||'/tmp/obairgo-ui-checks';
const browser=await chromium.launch({channel:'chrome'});
const context=await browser.newContext({viewport:{width:1664,height:1273}});
const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
await mkdir(output,{recursive:true});
try {
 // A new workspace is empty and goes to onboarding first (D17).
 await page.goto(base+'/dashboard');await page.waitForURL(/\/onboarding$/);
 await page.getByRole('button',{name:'Skip setup for now'}).click();await page.waitForURL(/\/dashboard$/);
 await page.getByRole('heading',{name:'No jobs yet'}).waitFor();
 for(const [route,heading] of [['/','From a job link'],['/dashboard','Good (morning|afternoon|evening)|Hello'],['/jobs','Jobs'],['/applications','Your application library'],['/connectors','Connectors'],['/profile','Your profile'],['/appearance','Make ObairGo yours'],['/onboarding','Let’s get your']]){
  await page.goto(base+route,{waitUntil:'networkidle'});
  await page.getByRole('heading',{name:new RegExp(heading)}).first().waitFor();
  const missing=await page.evaluate(()=>[...document.images].filter(i=>i.getBoundingClientRect().width>0&&(!i.complete||!i.naturalWidth)).map(i=>i.getAttribute('src')));
  assert.deepEqual(missing,[],`Missing original assets at ${route}`);
  await page.screenshot({path:`${output}/${route.replaceAll('/','-')||'home'}-desktop.png`,fullPage:true});
 }
 await page.goto(base+'/jobs');
 await page.getByRole('button',{name:'Add job',exact:true}).click();
 await page.getByRole('button',{name:'Enter manually',exact:true}).click();
 await page.getByLabel('Job title *',{exact:true}).fill('Browser test engineer');
 await page.getByLabel('Company *',{exact:true}).fill('Example Studio');
 await page.getByLabel('Job description *',{exact:true}).fill('Build accessible React interfaces and collaborate with the product team.');
 await page.getByRole('button',{name:'Save job only'}).click();
 await page.getByRole('heading',{name:'Browser test engineer',exact:true}).waitFor();
 await page.getByLabel('Application stage',{exact:true}).selectOption('Interview');
 await page.reload();await page.getByRole('button',{name:/Browser test engineer/}).click();
 assert.equal(await page.getByLabel('Application stage',{exact:true}).inputValue(),'Interview');
 await page.getByRole('textbox',{name:'Search your jobs'}).fill('no matching company');
 await page.getByRole('heading',{name:'No jobs found'}).waitFor();
 await page.getByRole('button',{name:'Clear filters',exact:true}).click();
 // Document generation needs AI, so the editor is checked with a draft stored for the job created above.
 const docId=await page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('obairgo.workspace.v2'));const job=s.jobs[0];const at=new Date().toISOString();s.documents.push({id:'browser-email',jobId:job.id,type:'Email draft',text:'Hello',subject:'Hi',recipient:'',version:1,versions:[{version:1,text:'Hello',at}],updatedAt:at});localStorage.setItem('obairgo.workspace.v2',JSON.stringify(s));return 'browser-email';});
 await page.goto(base+'/documents/'+docId);
 await page.getByRole('textbox',{name:'Email subject'}).fill('Browser verified subject');
 await page.getByRole('button',{name:'Save draft',exact:true}).click();
 await page.reload();assert.equal(await page.getByRole('textbox',{name:'Email subject'}).inputValue(),'Browser verified subject');
 await page.goto(base+'/appearance');await page.getByRole('radio',{name:/Dark/}).check();await page.getByRole('button',{name:'Save appearance'}).click();
 assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
 await page.setViewportSize({width:390,height:844});
 for(const route of ['/','/dashboard','/jobs','/applications','/connectors','/profile','/appearance','/onboarding','/onboarding/upload','/documents/browser-email']){
  await page.goto(base+route,{waitUntil:'networkidle'});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`Mobile overflow at ${route}`);
  await page.screenshot({path:`${output}/${route.replaceAll('/','-')||'home'}-mobile.png`,fullPage:true});
 }
 await page.goto(base+'/dashboard');await page.getByRole('button',{name:'Menu',exact:true}).click();
 await page.getByRole('dialog',{name:'Your workspace'}).waitFor();await page.keyboard.press('Escape');assert.equal(await page.getByRole('dialog').count(),0);
 assert.deepEqual(errors,[]);console.log('Workspace routes, local persistence, document editing, themes, original assets and mobile checks passed.');
}finally{await context.close();await browser.close();}
