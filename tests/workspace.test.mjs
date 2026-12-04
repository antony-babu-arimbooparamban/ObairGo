import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyWorkspace,hydrateWorkspace,addWorkspaceJob,changeStage,removeWorkspaceJob,saveDocumentVersion,safeServerUrl,safeDatabaseUri,workspaceStats,weeklyActivity} from '../src/lib/workspace.js';
import {mailDraftUrl} from '../src/lib/client-files.js';
const at='2026-12-03T12:00:00.000Z';
const input={role:'Engineer',company:'Example',description:'Build accessible React applications.'};
const doc=(id,jobId,type='Email draft')=>({id,jobId,type,text:'Hello',subject:'Hi',recipient:'',version:1,versions:[{version:1,text:'Hello',at}],updatedAt:at});
function workspaceWithJobs(){
 let s=emptyWorkspace();
 s=addWorkspaceJob(s,input,'a',at).state;
 s=addWorkspaceJob(s,{...input,role:'Designer'},'b',at).state;
 return {...s,documents:[doc('a-email','a'),doc('a-letter','a','Cover letter'),doc('b-email','b')]};
}

test('a new workspace starts empty and needs onboarding',()=>{
 const s=emptyWorkspace();
 assert.deepEqual([s.jobs,s.documents,s.resume,s.onboarded,s.profileSaved],[[],[],null,false,false]);
 assert.ok(Object.entries(s.profile).every(([k,v])=>k==='reviewed'?v===false:v===''));
 assert.deepEqual(hydrateWorkspace(null),emptyWorkspace());
});
test('manual jobs have no fabricated analysis and survive stage changes and reload',()=>{
 const {state,job}=addWorkspaceJob(emptyWorkspace(),input,'manual-1',at);
 assert.equal(job.match,null);assert.equal(job.localDraft,true);
 const staged=changeStage(state,job.id,'Interview',at);
 const loaded=hydrateWorkspace(JSON.stringify(staged));
 assert.equal(loaded.jobs[0].stage,'Interview');assert.equal(loaded.jobs[0].activity[0].text,'Marked as Interview');
 assert.equal(workspaceStats(loaded).counts.Interview,1);assert.equal(loaded.onboarded,true);
 assert.equal(changeStage(loaded,job.id,'Invalid'),loaded);
});
test('removing one job cascades its documents and retains unrelated files',()=>{
 const s=workspaceWithJobs();const next=removeWorkspaceJob(s,'a');
 assert.deepEqual(next.jobs.map(j=>j.id),['b']);assert.deepEqual(next.documents.map(d=>d.id),['b-email']);
 assert.equal(s.documents.length,3);
});
test('document versions retain email metadata and keep the latest 20 snapshots',()=>{
 let s=workspaceWithJobs();
 for(let i=0;i<25;i++)s=saveDocumentVersion(s,'a-email',{text:`Draft ${i}`,recipient:'test@example.com',subject:`Subject ${i}`},at);
 const d=hydrateWorkspace(JSON.stringify(s)).documents.find(d=>d.id==='a-email');
 assert.equal(d.version,26);assert.equal(d.versions.length,20);assert.equal(d.versions.at(-1).subject,'Subject 24');assert.equal(d.versions.at(-1).recipient,'test@example.com');
});
test('storage discards orphan documents, duplicates, secrets and unsafe settings',()=>{
 const s=workspaceWithJobs();s.jobs[0].apiKey='secret';s.documents[0].apiKey='secret';s.apiKey='secret';
 s.jobs.push(s.jobs[0]);s.documents.push({...s.documents[0],id:'orphan',jobId:'missing'});
 s.servers=[{id:'s',name:'MCP',url:'https://tools.example/mcp',token:'secret'}];s.database='mongodb://user:secret@remote.example/db';
 const loaded=hydrateWorkspace(JSON.stringify(s));
 assert.equal(loaded.jobs.length,2);assert.equal(loaded.documents.length,3);assert.ok(!JSON.stringify(loaded).includes('secret'));
 assert.deepEqual(hydrateWorkspace('bad JSON'),emptyWorkspace());
});
test('design examples saved by earlier versions are dropped, the user’s own data is kept',()=>{
 const own=addWorkspaceJob(emptyWorkspace(),input,'mine',at).state.jobs[0];
 const old={...emptyWorkspace(),onboarded:undefined,jobs:[{...own,id:'northwind',sample:true,match:78},own],documents:[{...doc('n-email','northwind'),sample:true},doc('m-email','mine')],profile:{name:'Anjali Menon',email:'anjali@portfolio.example'},profileSaved:false,resume:{name:'Sample.pdf',size:1,sample:true}};
 const loaded=hydrateWorkspace(JSON.stringify(old));
 assert.deepEqual(loaded.jobs.map(j=>j.id),['mine']);assert.deepEqual(loaded.documents.map(d=>d.id),['m-email']);
 assert.equal(loaded.profile.name,'');assert.equal(loaded.resume,null);assert.equal(loaded.onboarded,true);
 assert.ok(!JSON.stringify(loaded).includes('"sample"'));
 const saved=hydrateWorkspace(JSON.stringify({...emptyWorkspace(),profile:{name:'Asha',email:'asha@example.com'},profileSaved:true}));
 assert.equal(saved.profile.name,'Asha');assert.equal(saved.onboarded,true);
 assert.equal(hydrateWorkspace(JSON.stringify({...emptyWorkspace(),onboarded:true})).onboarded,true);
});
test('weekly activity counts applied jobs and responses in the last eight weeks',()=>{
 const now=new Date(2026,11,4,15);
 const jobs=[
  {id:'a',activity:[{text:'Marked as Interview',at:new Date(2026,11,2).toISOString()},{text:'Marked as Applied',at:new Date(2026,11,1).toISOString()}]},
  {id:'b',activity:[{text:'Marked as Applied',at:new Date(2026,10,24).toISOString()},{text:'Marked as Applied',at:new Date(2026,10,25).toISOString()},{text:'Marked as Applied',at:new Date(2026,6,1).toISOString()},{text:'Job saved manually',at:new Date(2026,11,3).toISOString()},{text:'Marked as Offer',at:'not a date'}]},
 ];
 const weeks=weeklyActivity(jobs,now);
 assert.equal(weeks.length,8);assert.equal(weeks.at(-1).week,'Nov 30');
 assert.deepEqual(weeks.at(-1),{week:'Nov 30',applied:1,responses:1});
 assert.deepEqual(weeks.at(-2),{week:'Nov 23',applied:1,responses:0});
 assert.equal(weeks.reduce((n,w)=>n+w.applied,0),2);
});
test('older drafts migrate with fields required by the Jobs workspace',()=>{
 const s=hydrateWorkspace(null,JSON.stringify([{...input,id:'legacy'}]));
 assert.equal(s.jobs[0].id,'legacy');assert.deepEqual(s.jobs[0].confirmed,[]);assert.ok(Array.isArray(s.jobs[0].activity));assert.equal(s.onboarded,true);
});
test('connector definitions and mail links reject credentials and header injection',()=>{
 assert.equal(safeServerUrl('https://user:secret@tools.example/mcp'),'');assert.equal(safeServerUrl('https://tools.example/mcp?token=secret'),'');
 assert.equal(safeServerUrl('http://tools.example'),'');assert.equal(safeDatabaseUri('mongodb://localhost:27017/obairgo'),'mongodb://localhost:27017/obairgo');
 assert.equal(mailDraftUrl('test@example.com\r\nBcc:other@example.com','Test','Hello'),'');
 assert.ok(mailDraftUrl('test@example.com','Subject & detail','Hello\nWorld').includes('Subject%20%26%20detail'));
});
