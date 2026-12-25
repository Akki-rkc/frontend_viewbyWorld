const { chromium, webkit } = require('playwright');
const path = require('node:path');
const fs = require('node:fs');
const base = 'http://127.0.0.1:8000/';
const evidence = path.resolve(__dirname, '../evidence/responsive-audit',process.env.AUDIT_BROWSER||'chrome'); fs.mkdirSync(evidence,{recursive:true});
const sizes = [[320,568],[390,844],[667,375],[768,1024],[1024,768],[1440,900],[1920,1080]];
const routes = {
  guest: ['explore',`photo/${process.env.VBW_TEST_PHOTO_ID}`,'creators',`portfolio/${process.env.VBW_TEST_CREATOR_ID}`,'discover/reverse','discover/map','discover/recommendations','discover/compare','community/competitions','community/services','creative/enhance','creative/assistant','creative/exhibition','creative/auctions','extras/settings','login','forgot'],
  buyer: ['profile','wishlist','cart','orders','licenses','community/collections','community/bookings','community/membership','community/requests','creative/galleries','creative/messages','extras/gifts','extras/affiliates','extras/fulfillment','extras/network'],
  creator: ['studio','profile','creative/copyright','creative/galleries','creative/auctions','creative/requests','extras/monitor'],
  admin: ['admin','extras/audit','extras/fulfillment']
};
(async () => {
 const browser = process.env.AUDIT_BROWSER==='webkit' ? await webkit.launch() : await chromium.launch({executablePath:process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 const rows = []; const failures = [];
 try {
  for (const [role, hashes] of Object.entries(routes)) {
   const page=await browser.newPage({viewport:{width:1440,height:900}});
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.on('response', r=>{if(r.status()>=500 && r.url().startsWith(base+'api/'))errors.push(r.status()+' '+r.url());});
   await page.goto(base);
   if(role!=='guest'){
    await page.getByRole('button',{name:'Sign in',exact:true}).click();
    await page.getByLabel('Email',{exact:true}).fill(process.env['VBW_TEST_'+role.toUpperCase()+'_EMAIL']);
    await page.getByLabel('Password',{exact:true}).fill(process.env.VBW_TEST_PASSWORD);
    await page.locator('.auth-card').getByRole('button',{name:'Sign in'}).click();
    await page.getByRole('button',{name:'Sign out'}).waitFor();
   }
   for(const hash of hashes){
    await page.goto(base+'#'+hash);
        await page.locator('main h1, main h2').first().waitFor();
    if(hash===`photo/${process.env.VBW_TEST_PHOTO_ID}`)await page.getByRole('heading',{name:process.env.VBW_TEST_PHOTO_TITLE,exact:true}).waitFor();
    if(hash==='discover/map')await page.locator('.map-pin').first().waitFor();
    if(hash==='discover/compare')await page.locator('.comparison').waitFor();
    if(hash==='creative/exhibition')await page.locator('.gallery-wall img').first().waitFor();
    await page.waitForLoadState('networkidle');
    for(const [width,height] of sizes){
     await page.setViewportSize({width,height});
     const result=await page.evaluate(()=>{
      const root=document.documentElement;
      const overflow=root.scrollWidth-root.clientWidth;
      const offenders=[...document.querySelectorAll('header,main,main *')].filter(el=>{
       if(el.closest('svg,.gallery-space,.visually-hidden')||!el.getClientRects().length)return false;
       const r=el.getBoundingClientRect();return r.width>0&&(r.right>innerWidth+2||r.left < -2);
      }).slice(0,5).map(el=>el.tagName+'.'+el.className);
      return {overflow,offenders,route:location.hash,title:document.querySelector('main h1,main h2')?.textContent?.trim()||'',alert:document.querySelector('main [role=alert], .notice.error')?.textContent?.trim()||''};
     });
     rows.push({role,hash,width,height,...result});
     if(result.overflow>2 ||result.route!=='#'+hash||result.alert||!result.title||(hash==='explore' && result.offenders.some(x=>x==='DIV.hero-copy'||x==='DIV.hero-image')))failures.push({role,hash,width,...result});
     if(width===390 && ['explore','discover/map','creative/exhibition','studio','admin'].includes(hash))await page.screenshot({path:path.join(evidence,hash.replace('/','-')+'-390.png')});
    }
   }
   await page.setViewportSize({width:320,height:568});
   await page.getByRole('button',{name:'Menu',exact:true}).click();
   await page.getByRole('navigation',{name:'Main navigation'}).getByRole('link',{name:'More',exact:true}).click();
   await page.getByRole('heading',{name:'Give the gift of photography.'}).waitFor();
   if(await page.getByRole('button',{name:'Menu',exact:true}).getAttribute('aria-expanded')!=='false')failures.push({role,error:'Navigation did not close'});
   failures.push(...errors.map(error=>({role,error})));
   await page.close();
  }
 } finally {
   await browser.close();
   fs.writeFileSync(path.join(evidence,'viewport-results.json'),JSON.stringify({checks:rows.length,failures,rows},null,2));
   console.log(JSON.stringify({checks:rows.length,failures},null,2));
 }
 if(failures.length)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1;});



