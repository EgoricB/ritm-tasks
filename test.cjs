const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const http=require('node:http');
const fs=require('node:fs');
const types={'index.html':'text/html','app.js':'text/javascript','style.css':'text/css','hills.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{
 const file=req.url==='/'?'index.html':req.url.slice(1);
 if(!Object.hasOwn(types,file))return res.writeHead(404).end();
 res.writeHead(200,{'Content-Type':types[file]+'; charset=utf-8'});
 res.end(fs.readFileSync(path.join(__dirname,file)));
});
async function check(){
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
 for(const width of [1280,390,320]){
 const p=await browser.newPage({viewport:{width,height:900}});
 p.setDefaultTimeout(2800);
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:'+server.address().port);
 const count=async n=>assert.equal(await p.locator('li').count(),n);
 await count(4);
 if(process.env.SHOTS)await p.screenshot({path:path.join(process.env.SHOTS,width+'.png'),fullPage:true});
 await p.click('#examples');await count(0);
 await p.reload();await count(0);
 await p.fill('#title','   ');await p.press('#title','Enter');await count(0);
 await p.fill('#title','Первая <b>тест</b>');
 await p.click('#schedule');await p.click('#next');await p.check('#important');await p.click('#apply');
 await p.press('#title','Enter');await count(1);
 assert.equal(await p.locator('.task').textContent(),'Первая <b>тест</b>');
 assert.equal(await p.locator('.star').count(),1);
 await p.click('.tick');await p.reload();
 assert.equal(await p.locator('.done').count(),1);
 await p.click('.tick');
 await p.click('.edit');await p.fill('#name','Обновить');await p.click('#apply');
 await p.fill('#title','Вторая');await p.press('#title','Enter');
 await p.selectOption('#sort','star');
 assert.equal(await p.locator('.task').first().textContent(),'Обновить');
 await p.click('#find');await p.fill('#search','ОБНОВ');await count(1);
 await p.click('.trash');await count(0);await p.click('#undo');await count(1);
 await p.click('.tick');await p.click('#find');
 await p.click('[data-mode=done]');await count(1);await p.click('#clear');await count(0);
 await p.click('[data-mode=all]');await count(1);
 await p.click('#theme');await p.reload();await count(1);
 assert.equal(await p.locator('html').getAttribute('class'),'dark');
 await p.fill('#title','Ы'.repeat(160));await p.press('#title','Enter');
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.click('#help');await p.keyboard.press('Escape');
 assert.deepEqual(errors,[]);
 console.log(width,'OK');
 await p.close();
 }
 }finally{await browser.close()}
}
server.listen(0,'127.0.0.1',()=>check().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close()));
