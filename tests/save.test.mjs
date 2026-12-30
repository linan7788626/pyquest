import test from 'node:test';
import assert from 'node:assert/strict';
import {G,resetState} from '../src/core/state.js';
import {saveGame,loadGame,clearSave,beginNewGame,initAutosave,exportSaveJson,importSaveJson} from '../src/core/save.js';
globalThis.document=new EventTarget();globalThis.window=new EventTarget();
const data=new Map();globalThis.localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
const key='pyquest:save:v2';
initAutosave();
test('title writes are gated and restart cannot restore previous progress',()=>{
 clearSave();data.set(key,'existing');window.dispatchEvent(new Event('beforeunload'));assert.equal(data.get(key),'existing');
 beginNewGame();G.current=4;G.progress[3].done=true;saveGame();assert.equal(JSON.parse(data.get(key)).current,4);
 clearSave();window.dispatchEvent(new Event('beforeunload'));assert.equal(data.has(key),false);
});
test('bad saves do not reset the active state or overwrite original data',()=>{
 clearSave();G.current=4;data.set(key,'{broken');assert.equal(loadGame(),false);assert.equal(G.current,4);assert.equal(data.get(key),'{broken');
 data.set(key,JSON.stringify({v:2,answered:7}));assert.equal(loadGame(),false);assert.equal(G.current,4);
});
test('v1 is retained if migration cannot persist v2',()=>{
 clearSave();localStorage.setItem('pyquest:save:v1',JSON.stringify({v:1,ch1Done:true}));
 const write=localStorage.setItem;localStorage.setItem=()=>{throw Error('full');};
 assert.equal(loadGame(),true);assert(data.has('pyquest:save:v1'));localStorage.setItem=write;clearSave();resetState();
});
test('unknown save version v:3 is rejected without touching state',()=>{
 clearSave();G.current=4;data.set(key,JSON.stringify({v:3,hearts:6,current:2}));
 assert.equal(loadGame(),false);assert.equal(G.current,4);assert.equal(JSON.parse(data.get(key)).v,3);
});
test('out-of-range current chapter is treated as a corrupt save',()=>{
 clearSave();G.current=4;
 data.set(key,JSON.stringify({v:2,current:12}));assert.equal(loadGame(),false);assert.equal(G.current,4);
 data.set(key,JSON.stringify({v:2,current:0}));assert.equal(loadGame(),false);assert.equal(G.current,4);
 // Legacy 11-chapter save migrates cleanly into the 7-chapter campaign (current 11 -> 7, progress[8] -> progress[6])
 data.set(key,JSON.stringify({v:2,current:11}));assert.equal(loadGame(),true);assert.equal(G.current,7);
 data.set(key,JSON.stringify({v:2,current:8,progress:{8:{shards:3,gateOpen:true,bossShielded:false,bossDefeated:true,done:true}}}));
 assert.equal(loadGame(),true);assert.equal(G.current,6);assert.equal(G.progress[6].done,true);assert.equal(G.progress[7].done,false);assert.equal(G.progress[7].shardsNeeded,4);resetState();
});
test('exportSaveJson and importSaveJson round-trip cleanly and reject corrupt backups',()=>{
 clearSave();beginNewGame();G.current=6;G.progress[5].done=true;G.chapterStats[5].bestRank='S';G.mistakes.v1=2;
 const backup=exportSaveJson();
 resetState();assert.equal(G.current,1);
 assert.equal(importSaveJson('{corrupt'),false);assert.equal(G.current,1);
 assert.equal(importSaveJson(JSON.stringify({v:3,current:2})),false);assert.equal(G.current,1);
 assert.equal(importSaveJson(backup),true);
 assert.equal(G.current,6);assert.equal(G.progress[5].done,true);assert.equal(G.chapterStats[5].bestRank,'S');assert.equal(G.mistakes.v1,2);
 clearSave();resetState();
});
test('save v2 persists chests, cloaks, and bounties while rejecting invalid cloak ids',()=>{
 clearSave();beginNewGame();
 G.maxHearts=7;G.hearts=7;
 G.chestsOpened.add('chest_ch2');G.unlockedCloaks.add('azure');G.activeCloak='azure';G.bounties.add('treasure_hunter');
 saveGame();
 resetState();assert.equal(G.activeCloak,'classic');assert.equal(G.chestsOpened.size,0);
 assert.equal(loadGame(),true);
 assert.equal(G.maxHearts,7);assert.equal(G.chestsOpened.has('chest_ch2'),true);
 assert.equal(G.unlockedCloaks.has('azure'),true);assert.equal(G.activeCloak,'azure');
 assert.equal(G.bounties.has('treasure_hunter'),true);
 // Invalid activeCloak is rejected without touching active state
 data.set(key,JSON.stringify({v:2,activeCloak:'hacked_cloak'}));
 assert.equal(loadGame(),false);assert.equal(G.activeCloak,'azure');
 clearSave();resetState();
});
test('save v2 persists optional hardcore mode, defaults maxHearts=4, and rejects non-boolean hardcore',()=>{
 clearSave();beginNewGame({hardcore:true});
 assert.equal(G.hardcore,true);assert.equal(G.maxHearts,4);assert.equal(G.hearts,4);
 saveGame();resetState();assert.equal(G.hardcore,false);assert.equal(G.maxHearts,6);
 assert.equal(loadGame(),true);assert.equal(G.hardcore,true);assert.equal(G.maxHearts,4);assert.equal(G.hearts,4);
 // Non-boolean hardcore rejected without mutating state
 data.set(key,JSON.stringify({v:2,hardcore:'yes'}));
 assert.equal(loadGame(),false);assert.equal(G.hardcore,true);
 // Minimal hardcore save without explicit maxHearts defaults to 4 hearts
 data.set(key,JSON.stringify({v:2,hardcore:true}));
 assert.equal(loadGame(),true);assert.equal(G.hardcore,true);assert.equal(G.maxHearts,4);assert.equal(G.hearts,4);
 clearSave();resetState();
});
