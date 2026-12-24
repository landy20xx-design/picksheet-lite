import {test} from 'node:test';
import assert from 'node:assert/strict';
import {match,indexFiles,csv,archive,maxZip} from '../src/picks.ts';
import {unzipSync} from 'fflate';
const files=['A/DSC_0001.ARW','A/DSC_0002.JPG','B/IMG_0001.jpg','A/DSC_0002.xmp','C/DSC_1001.CR3','._DSC_0001.NEF','A/DSC_0003.DNG'].map(path=>({path}));
const ix=indexFiles(files,'all');
test('Exact trailing numbers only, duplicates, Chinese punctuation, extension aliases and collisions',()=>{
  const r=match('０００１，2、0002 001;1001\ndSc_0003.jpg 4 abc12 1-99',ix,new Map());
  assert.deepEqual(r.map(x=>x.status),['待确认','已匹配','重复','重复','已匹配','已匹配','未找到','未找到','未找到']);
  assert.equal(r[0].candidates.length,2);
  assert.equal(match('01',ix,new Map([['#1',files[2]]]))[0].source,files[2]);
  assert.equal(match('01',indexFiles(files,'raw'),new Map())[0].source,files[0]);
  assert.equal(match('1',indexFiles(files,'jpg'),new Map())[0].source,files[2]);
  assert.equal(match('DSC_0001 1',indexFiles(files,'raw'),new Map())[1].status,'重复');
  assert.deepEqual(match('',ix,new Map()),[]);
  assert.ok(csv(match('=HYPERLINK',ix,new Map())).includes("'=HYPERLINK"));
});
test('No source overwrites, ZIP UTF8 and same-name originals roundtrip',async()=>{
  const a=new File(['first'],'原片.NEF'),b=new File([new Uint8Array(1200000).fill(19)],'原片.NEF');
  const zip=unzipSync(new Uint8Array(await (await archive([a,b])).arrayBuffer()));
  assert.deepEqual(Object.keys(zip),['001_原片.NEF','002_原片.NEF']);
  assert.deepEqual(zip['001_原片.NEF'],new Uint8Array(await a.arrayBuffer()));
  assert.deepEqual(zip['002_原片.NEF'],new Uint8Array(await b.arrayBuffer()));
  await assert.rejects(archive([]));
  await assert.rejects(archive([{size:maxZip+1}]));
});
test('10,000 file catalog, 500 unambiguous requests',()=>{
  const many=Array.from({length:10000},(_,i)=>({path:'DSC_'+i+'.ARW'}));
  const r=match(Array.from({length:500},(_,i)=>i*19).join(' '),indexFiles(many,'all'),new Map());
  assert.equal(r.filter(x=>x.status==='已匹配').length,500);
  assert.equal(r[499].source,many[9481]);
});
