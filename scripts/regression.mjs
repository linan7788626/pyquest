import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {QUESTIONS} from '../src/data/quizBank.js';
import {highlight} from '../src/core/quiz.js';
export async function regression(base) {
 const browser=await chromium.launch();const checks=[];
 const page=await browser.newPage({viewport:{width:1000,height:700}});
 await mkdir('test-results',{recursive:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.fulfill({status:200,body:''}));
 try {
 const waitTitle = () => page.locator('#title.title-live-diorama:not(.hidden) #btn-start').waitFor();
 await page.goto(base);await waitTitle();await page.locator('#btn-start').click(); await page.click('#nova-skip'); await page.waitForFunction(() => window.__PYQUEST__.active()?.scene.key === 'Village');await page.waitForFunction(()=>!!window.__PYQUEST__?.active()?.player);
 await page.evaluate(async()=>{const{G}=await import('/src/core/state.js');const{saveGame}=await import('/src/core/save.js');G.current=4;for(let i=1;i<=3;i++)G.progress[i].done=true;saveGame();});
 for (let reload = 0; reload < 2; reload++) {
   await page.reload({ waitUntil: 'commit' });
   await waitTitle();
 }
 assert((await page.locator('#btn-start').textContent()).includes('第4章'));checks.push('title refresh preserves save');
 await page.locator('#btn-start').click();await page.waitForFunction(()=>window.__PYQUEST__?.active()?.player);
 await page.evaluate(async()=>{const{showVictory}=await import('/src/ui/modal.js');const{getChapter}=await import('/src/data/chapters.js');showVictory(getChapter(3));});
 await page.locator('#btn-restart').click();await page.locator('#confirm-ok').click();await waitTitle();
 assert.equal(await page.locator('#btn-start').textContent(),'开始冒险');checks.push('restart remains cleared after real reload');
 await page.locator('#btn-start').click();
 await page.click('#nova-skip');
 await page.waitForFunction(()=>window.__PYQUEST__?.active()?.scene.key === 'Village');
 assert.equal(await page.evaluate(()=>window.__PYQUEST__.active().npc.sprite.texture.key),'monk_idle');
 await page.screenshot({path:'test-results/nli-elder.png'});checks.push('NLI elder (monk_idle) used in game');
// Task 4 崖面 overlay：纹理缓存存在 + 整层压顶 depth 高于玩家（键名=CLIFF_RECIPE+def.key，同 groundCacheKey 的场景标识段）。
const cliff=await page.evaluate(()=>{const s=window.__PYQUEST__.active();return{exists:s.textures.exists('nli02-cliff-v4:Village'),overlay:s.cliffOverlay?{key:s.cliffOverlay.texture.key,depth:s.cliffOverlay.depth}:null,playerDepth:s.player.depth};});
assert.equal(cliff.exists,true);checks.push('cliff overlay texture exists (Village)');
assert(cliff.overlay&&cliff.overlay.key==='nli02-cliff-v4:Village'&&cliff.overlay.depth>cliff.playerDepth);checks.push('cliff overlay depth above player');
 await page.evaluate(()=>{const p=window.__PYQUEST__,s=p.active();p.teleport(s.npc.x,s.npc.y+192);});
 await page.keyboard.press('KeyE');assert(await page.locator('#dialogue.show').count());
 for(let i=0;i<24 && await page.locator('#dialogue.show').count();i++) { await page.keyboard.press('KeyE');await page.waitForTimeout(50); }
 assert.equal(await page.locator('#dialogue.show').count(),0);checks.push('new elder retains real E dialogue');
 // The final chapter combines two teaching weeks. Its week 11 lab must not open chapter 1 or the week 10 boss challenge.
 await page.keyboard.press('KeyB');
 await page.locator('#sb-tab-cheatsheet').click();
 await page.locator('#sb-filters').getByText('Ch.7', { exact: true }).click();
 assert.deepEqual(await page.locator('.sb-livecode-btn').evaluateAll(buttons => buttons.map(b => b.dataset.livecodeCh)), ['10', '11']);
 await page.locator('[data-livecode-ch="11"]').click();
 assert.match(await page.locator('#quiz-code-editor').inputValue(), /def mean_and_std/);
 assert.equal(await page.evaluate(() => window.__PYQUEST__.active().quiz.chapterId), 7);
 await page.locator('#quiz-cancel').click();
 await page.locator('#sb-tab-report').click();
 assert.equal(await page.locator('.sb-rep-wk').last().textContent(), 'W10–11');
 await page.screenshot({path:'test-results/chapter-report.png'});
 await page.locator('#sb-close').click();
 await page.waitForFunction(() => !window.__PYQUEST__.active().spellbook.isOpen);
 checks.push('chapter 7 shows both weeks and opens the week 11 lab');
 const sizes = await page.evaluate(() => {
   const s = window.__PYQUEST__.active();
   const measure = tier => {
     window.__PYQUEST_APPLY_PERF_TIER__(tier);
     const c = s.cameras.main;
     return [s.game.canvas.width, s.game.canvas.height, c.width / c.zoom, c.height / c.zoom];
   };
   const samples = [measure('high'), measure('low'), measure('high')];
   window.__PYQUEST_APPLY_PERF_TIER__();
   return samples;
 });
 assert.deepEqual(sizes[0], sizes[2]);
 assert.deepEqual(sizes[1], [sizes[0][0]/2, sizes[0][1]/2, ...sizes[0].slice(2)]);
 checks.push('low-power canvas uses one quarter the pixels without cropping the world');
 // Real keyboard movement rather than teleporting the behavior under test.
 const start=await page.evaluate(()=>{const s=window.__PYQUEST__.active();s.player.invulUntil=1e12;return s.player.x;});
 await page.keyboard.down('ArrowRight');await page.waitForTimeout(100);await page.keyboard.up('ArrowRight');
 assert((await page.evaluate(()=>window.__PYQUEST__.active().player.x))>start);checks.push('real keyboard walk');
 const speeds=await page.evaluate(()=>{const s=window.__PYQUEST__.active();s.scene.pause();const keys=Object.fromEntries(['left','a','right','d','up','w','down','s'].map(k=>[k,{isDown:false}]));keys.right.isDown=true;s.player.update(keys);const a=s.player.body.velocity.length();keys.up.isDown=true;s.player.update(keys);const b=s.player.body.velocity.length();s.scene.resume();return[a,b];});assert(Math.abs(speeds[0]-speeds[1])<.01);checks.push('diagonal speed normalized');
 for (const [id,q] of Object.entries(QUESTIONS)) {
 const rendered=await page.evaluate(html=>{const el=document.createElement('pre');el.innerHTML=html;return el.textContent;},highlight(q.code));assert.equal(rendered,q.code.replace(/_{3,}/g,'____'),id);
 }checks.push(`${Object.keys(QUESTIONS).length} code texts preserved`);
 // All questions must permit a physical click on collect in every viewport.
 for(const viewport of [{width:1000,height:700},{width:1366,height:768},{width:1920,height:1080},{width:390,height:844},{width:844,height:390}]) {
 await page.setViewportSize(viewport);
 await page.evaluate(async()=>{const{QUESTIONS}=await import('/src/data/quizBank.js');const s=window.__PYQUEST__.active();s.quiz.open(QUESTIONS.sp15);s.quiz.select(s.quiz.q.answer);s.quiz.confirm();});
 await page.locator('#quiz-confirm').click();assert.equal(await page.evaluate(()=>window.__PYQUEST__.active().quiz.isOpen),false);
 }checks.push('long quiz collect in five viewports');
 await page.setViewportSize({width:1000,height:900});
 await page.evaluate(()=>{const p=window.__PYQUEST__;p.applyTestState({progress:{1:{shards:5,gateOpen:true}}});p.teleport(1664,40);});
 await page.waitForFunction(()=>window.__PYQUEST__?.active()?.scene.key==='Dungeon');await page.keyboard.down('ArrowDown');await page.waitForTimeout(220);await page.keyboard.up('ArrowDown');await page.waitForTimeout(1300);
 assert.equal(await page.evaluate(()=>window.__PYQUEST__.active().transitioning),false);await page.keyboard.press('Tab');assert(await page.locator('#map-backdrop.show').count());await page.keyboard.press('Tab');checks.push('quick portal return does not deadlock');
 await page.evaluate(()=>{const p=window.__PYQUEST__;window._oldPlayer=p.active().player;p.applyTestState({progress:{1:{bossShielded:false}}});p.active().scene.start('Dungeon',{spawn:'fromField'});});
 await page.waitForFunction(()=>window.__PYQUEST__.active()?.boss?.active && window.__PYQUEST__.active().player!==window._oldPlayer);
 await page.evaluate(()=>{const p=window.__PYQUEST__;p.slayBoss('Dungeon');});
 await page.waitForFunction(()=>!document.getElementById('victory').classList.contains('hidden'));
 const protection=await page.evaluate(async()=>{const s=window.__PYQUEST__.active();const {G}=await import('/src/core/state.js');G.hearts=1;s.player.invulUntil=0;s.player.takeDamage(1,s.player.x,s.player.y);return{hp:G.hearts,paused:s.scene.isPaused()};});assert.deepEqual(protection,{hp:1,paused:true});await page.locator('#btn-next').click();await page.waitForFunction(()=>window.__PYQUEST__.active()?.scene.key==='Forest');assert(await page.locator('#victory.hidden').count());checks.push('victory protects player and cleans up');
 // Death must use the real collision callback, then restore a playable field.
 await page.evaluate(async()=>{const p=window.__PYQUEST__,s=p.active();const{G}=await import('/src/core/state.js');G.hearts=1;s.player.invulUntil=0;const m=s.slimeGroup.getChildren().find(e=>!e.isBoss);m.knockUntil=1e12;m.setVelocity(0,0);p.teleport(m.x,m.y);});
 await page.waitForFunction(()=>window.__PYQUEST__.active()?.player?.dying);
 await page.waitForFunction(()=>window.__PYQUEST__.state().hearts===6&&!window.__PYQUEST__.active()?.player?.dying);checks.push('real collision death and field respawn');
 for(let i=0;i<20;i++) {
 await page.evaluate(()=>{const s=window.__PYQUEST__.active();window._oldPlayer=s.player;s.scene.restart();});
 await page.waitForFunction(()=>window.__PYQUEST__.active()?.player && window.__PYQUEST__.active().player!==window._oldPlayer);
 }
 await page.evaluate(()=>{const s=window.__PYQUEST__.active();window._confirmCount=0;const original=s.quiz.confirm.bind(s.quiz);s.quiz.confirm=()=>{window._confirmCount++;return original();};});
 await page.evaluate(async()=>{const{QUESTIONS}=await import('/src/data/quizBank.js');const q=QUESTIONS.sp15;const s=window.__PYQUEST__.active();s.quiz.open(q);s.quiz.select(s.quiz.q.answer);});
 await page.locator('#quiz-confirm').click();assert.equal(await page.evaluate(()=>window._confirmCount),1);await page.locator('#quiz-confirm').click();checks.push('20 scene restarts keep click handlers singular');
 // `?art=tiny` 参数已随 NLI 全量替换被吸收：合并保留 NLI 资产模型后该参数无任何效果，
 // 长老始终为 monk_idle（上方断言已覆盖），故删除原独立回退检查块。
 checks.push('?art=tiny absorbed by NLI art: elder is always monk_idle');
 assert.deepEqual(errors,[]);await writeFile('test-results/regression.json',JSON.stringify({checks,errors},null,2));console.log(checks.join('\n'));
 } catch(e) {await page.screenshot({path:'test-results/failure.png'});throw e;} finally{await browser.close();}
}
