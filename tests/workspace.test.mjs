import test from 'node:test';
import assert from 'node:assert/strict';
import {seedWorkspace,hydrateWorkspace,addWorkspaceJob,changeStage,removeWorkspaceJob,saveDocumentVersion,safeServerUrl,safeDatabaseUri,workspaceStats} from '../src/lib/workspace.js';
import {mailDraftUrl} from '../src/lib/client-files.js';
const at='2026-12-03T12:00:00.000Z';
const input={role:'Engineer',company:'Example',description:'Build accessible React applications.'};

test('manual jobs have no fabricated analysis and survive stage changes and reload',()=>{
 const {state,job}=addWorkspaceJob(seedWorkspace(),input,'manual-1',at);
 assert.equal(job.match,null);assert.equal(job.localDraft,true);
 const staged=changeStage(state,job.id,'Interview',at);
 const loaded=hydrateWorkspace(JSON.stringify(staged));
 assert.equal(loaded.jobs[0].stage,'Interview');assert.equal(loaded.jobs[0].activity[0].text,'Marked as Interview');
 assert.equal(workspaceStats(loaded).counts.Interview,2);
 assert.equal(changeStage(loaded,job.id,'Invalid'),loaded);
});
test('removing one job cascades its documents and retains unrelated files',()=>{
 const s=seedWorkspace();const next=removeWorkspaceJob(s,'northwind');
 assert.ok(!next.jobs.some(j=>j.id==='northwind'));assert.ok(!next.documents.some(d=>d.jobId==='northwind'));
 assert.equal(next.documents.length,2);assert.equal(s.documents.length,5);
});
test('document versions retain email metadata and keep the latest 20 snapshots',()=>{
 let s=seedWorkspace();
 for(let i=0;i<25;i++)s=saveDocumentVersion(s,'email-northwind',{text:`Draft ${i}`,recipient:'test@example.com',subject:`Subject ${i}`},at);
 const d=hydrateWorkspace(JSON.stringify(s)).documents.find(d=>d.id==='email-northwind');
 assert.equal(d.version,26);assert.equal(d.versions.length,20);assert.equal(d.versions.at(-1).subject,'Subject 24');assert.equal(d.versions.at(-1).recipient,'test@example.com');
});
test('storage discards orphan documents, duplicates, secrets and unsafe settings',()=>{
 const s=seedWorkspace();s.jobs[0].apiKey='secret';s.documents[0].apiKey='secret';s.apiKey='secret';
 s.jobs.push(s.jobs[0]);s.documents.push({...s.documents[0],id:'orphan',jobId:'missing'});
 s.servers=[{id:'s',name:'MCP',url:'https://tools.example/mcp',token:'secret'}];s.database='mongodb://user:secret@remote.example/db';
 const loaded=hydrateWorkspace(JSON.stringify(s));
 assert.equal(loaded.jobs.length,8);assert.equal(loaded.documents.length,5);assert.ok(!JSON.stringify(loaded).includes('secret'));
 assert.deepEqual(hydrateWorkspace('bad JSON'),seedWorkspace());
});
test('older drafts migrate with fields required by the Jobs workspace',()=>{
 const s=hydrateWorkspace(null,JSON.stringify([{...input,id:'legacy'}]));
 assert.equal(s.jobs[0].id,'legacy');assert.deepEqual(s.jobs[0].confirmed,[]);assert.ok(Array.isArray(s.jobs[0].activity));
});
test('connector definitions and mail links reject credentials and header injection',()=>{
 assert.equal(safeServerUrl('https://user:secret@tools.example/mcp'),'');assert.equal(safeServerUrl('https://tools.example/mcp?token=secret'),'');
 assert.equal(safeServerUrl('http://tools.example'),'');assert.equal(safeDatabaseUri('mongodb://localhost:27017/obairgo'),'mongodb://localhost:27017/obairgo');
 assert.equal(mailDraftUrl('test@example.com\r\nBcc:other@example.com','Test','Hello'),'');
 assert.ok(mailDraftUrl('test@example.com','Subject & detail','Hello\nWorld').includes('Subject%20%26%20detail'));
});
