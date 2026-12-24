const { chromium } = require('playwright');
const path = require('node:path');
const fs = require('node:fs');
(async () => {
 const browser = await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 const page = await browser.newPage({viewport:{width:1440,height:1000}});
 const dir = path.resolve(__dirname,'../evidence/discovery-upgrade');
 const base = 'http://127.0.0.1:8000/';
 const errors=[]; page.on('pageerror',e=>errors.push(e.message));
 async function go(hash){await page.goto(base+hash);}
 async function snap(name){await page.evaluate(async()=>{await Promise.all(Array.from(document.images).map(i=>{i.loading='eager';return i.decode().catch(()=>{});}));});await page.screenshot({path:path.join(dir,name),fullPage:true});}
 async function login(email){await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.getByLabel('Email',{exact:true}).fill(email);await page.getByLabel('Password',{exact:true}).fill('ViewWorldDemo!2026');await page.locator('.auth-card').getByRole('button',{name:'Sign in'}).click();await page.getByRole('button',{name:'Sign out'}).waitFor();}
 async function logout(){await page.getByRole('button',{name:'Sign out'}).click();await page.getByRole('button',{name:'Join now'}).waitFor();}
 try {
 await go('#discover/reverse');await page.locator('input[type=file]').setInputFiles(path.resolve(__dirname,'../backend/demo_assets/leopard.jpg'));await page.getByRole('button',{name:'Find similar photos'}).click();await page.locator('.hub-score').first().waitFor({timeout:90000});const first=await page.locator('.hub-card strong').first().innerText();if(first!=='The silent summit')throw Error('Reverse search top: '+first);const score=await page.locator('.hub-score').first().innerText();if(parseFloat(score)<99)throw Error(score);console.log('PASS reverse search: '+first+' '+score);await snap('01-reverse-image-search.png');
 await go('#discover/map');await page.locator('.map-pin').first().waitFor();await page.locator('.map-pin[aria-label="Tokyo, Japan"]').click();await page.getByRole('heading',{name:'Tokyo, Japan'}).waitFor();await page.getByRole('button',{name:'Zoom to location'}).click();await snap('02-world-map.png');console.log('PASS interactive map pin and zoom');
 await login('buyer@example.test');await go('#discover/reverse');await page.locator('input[type=file]').setInputFiles(path.resolve(__dirname,'../backend/demo_assets/leopard.jpg'));await page.getByRole('button',{name:'Find similar photos'}).click();await page.locator('.hub-card').first().waitFor({timeout:90000});await page.locator('.hub-card').first().click();await page.getByRole('heading',{name:'The silent summit',exact:true}).waitFor();await go('#discover/recommendations');await page.getByText('Personalized',{exact:true}).waitFor();await page.getByRole('heading',{name:'Recently viewed'}).waitFor();await page.locator('.hub-card').filter({hasText:'The silent summit'}).last().waitFor();await snap('03-personalized.png');console.log('PASS personalized recommendations and history');
 await go('#discover/compare');await page.locator('.comparison').waitFor();await page.locator('input[type=range]').fill('70');await snap('04-compare.png');console.log('PASS comparison slider');
 await logout();await login('creator@example.test');await go('#studio');await page.locator('input[type=file]').first().setInputFiles(path.resolve(__dirname,'../backend/demo_assets/fern.jpg'));await page.locator('select[name=category]').selectOption({index:1});await page.getByRole('button',{name:'Analyze photo & detect duplicates'}).click();await page.getByRole('heading',{name:'Photo quality analysis'}).waitFor({timeout:90000});await page.locator('.analysis-box').getByText(/exact/i).first().waitFor();await snap('05-quality-and-duplicates.png');console.log('PASS photo quality analysis and exact duplicate detection');
 await logout();await login('admin@example.test');await go('#admin');await page.getByRole('heading',{name:'Duplicate & similar-image review'}).waitFor();await snap('06-admin-review.png');console.log('PASS admin duplicate review');
 await page.waitForFunction(async()=>!!await navigator.serviceWorker.getRegistration(),undefined,{timeout:30000});console.log('PASS PWA registered');if(errors.length)throw Error(errors.join('\n'));fs.writeFileSync(path.join(dir,'browser-discovery.txt'),'PASS: reverse CLIP search, map pins and zoom, recommendations and history, comparison slider, quality analysis and exact duplicates, admin duplicate review, service worker registration.\n');
 } catch(e){await snap('failed-browser-state.png');throw e;} finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});

