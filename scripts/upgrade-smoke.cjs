const { chromium } = require('playwright');
const path = require('node:path');
const fs = require('node:fs');
(async () => {
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
  const page=await browser.newPage({viewport:{width:1440,height:1000},acceptDownloads:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const dir=path.resolve(__dirname,'..','evidence','upgrade');fs.mkdirSync(dir,{recursive:true});
  async function snap(name){await page.evaluate(async()=>{await Promise.all(Array.from(document.images).map(img=>{img.loading='eager';return img.decode().catch(()=>{});}));});await page.screenshot({path:path.join(dir,name),fullPage:true});}
  async function loginAs(email){await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.getByLabel('Email',{exact:true}).fill(email);await page.getByLabel('Password',{exact:true}).fill(process.env.VBW_TEST_PASSWORD);await page.locator('.auth-card').getByRole('button',{name:'Sign in',exact:false}).click();await page.getByRole('button',{name:'Sign out'}).waitFor();}
  async function logout(){await page.getByRole('button',{name:'Sign out'}).click();await page.getByRole('button',{name:'Join now'}).waitFor();}
  try{
    await page.goto('http://127.0.0.1:8000/',{waitUntil:'networkidle'});
    await page.locator('.photo-card').first().waitFor();
    await snap('01-premium-storefront.png');
    await page.getByLabel('Search photographs').fill('snow leopard standing in snowy mountains');await page.locator('.hero-search button').click();
    await page.getByText('Ranked by CLIP visual similarity to your description.').waitFor();
    const top=await page.locator('.photo-title').first().innerText();
    if(top!==process.env.VBW_TEST_PHOTO_TITLE)throw new Error('Unexpected CLIP first result: '+top);
    await snap('02-ai-search.png');
    await loginAs(process.env.VBW_TEST_BUYER_EMAIL);
    await page.locator('.photo-title').first().waitFor();
    const card=page.locator('.photo-card').filter({hasText:process.env.VBW_TEST_PHOTO_TITLE});
    if(await card.getByRole('button',{name:'Remove from wishlist: '+process.env.VBW_TEST_PHOTO_TITLE}).count()){
      await card.getByRole('button',{name:'Remove from wishlist: '+process.env.VBW_TEST_PHOTO_TITLE}).click();
      await card.getByRole('button',{name:'Save to wishlist: '+process.env.VBW_TEST_PHOTO_TITLE}).waitFor();
    }
    await card.getByRole('button',{name:'Save to wishlist: '+process.env.VBW_TEST_PHOTO_TITLE}).click();
    await page.getByText('Saved to your wishlist.').waitFor();
    await page.getByRole('link',{name:'Wishlist',exact:true}).click();
    await page.getByText('Your wishlist').waitFor();
    await page.getByRole('link',{name:process.env.VBW_TEST_PHOTO_TITLE,exact:true}).click();
    await page.getByRole('heading',{name:process.env.VBW_TEST_PHOTO_TITLE,exact:true}).waitFor();
    await page.getByRole('button',{name:'Open full-screen image'}).click();await page.getByRole('dialog',{name:'Photograph preview'}).waitFor();await page.keyboard.press('Escape');
    await page.getByLabel('Select a license').selectOption('commercial');
    await page.getByRole('button',{name:'Add to cart'}).click();
    await page.getByText('Added to your cart.').waitFor();
    await snap('03-photo-licenses.png');
    await page.getByRole('link',{name:'Shopping cart'}).click();
    await page.getByLabel('Discount code').fill('WELCOME10');
    await page.getByRole('button',{name:'Apply coupon'}).click();
    await page.getByText('Discount applied.').waitFor();
    await page.getByRole('button',{name:'Continue to checkout'}).click();
    await page.getByRole('button',{name:'Simulate successful payment'}).waitFor();
    await snap('04-checkout.png');
    await page.getByRole('button',{name:'Simulate successful payment'}).click();
    await page.getByRole('link',{name:'Download PDF invoice'}).waitFor();
    let pending=page.waitForEvent('download');await page.getByRole('link',{name:'Download PDF invoice'}).click();let download=await pending;
    if(!download.suggestedFilename().endsWith('.pdf'))throw Error('Invoice download failed');
    await page.getByRole('button',{name:'View my licenses'}).click();
    const license=page.locator('.license-grid article').filter({hasText:process.env.VBW_TEST_PHOTO_TITLE}).first();
    await license.getByRole('link',{name:'Download original'}).waitFor();
    pending=page.waitForEvent('download');await license.getByRole('link',{name:'Download original'}).click();download=await pending;
    if(!download.suggestedFilename().startsWith('viewbyworld-'))throw Error('Signed original download failed');
    await snap('05-customer-licenses.png');
    await page.getByRole('link',{name:'Explore',exact:true}).click();
    await page.locator('.photo-card').filter({hasText:process.env.VBW_TEST_PHOTO_TITLE}).getByRole('link',{name:process.env.VBW_TEST_PHOTO_TITLE,exact:true}).click();
    await page.getByRole('heading',{name:'Verified customer reviews'}).waitFor();
    await page.getByLabel('Your review',{exact:true}).fill('Browser verification review of the demonstration photograph.');
    await page.getByRole('button',{name:'Submit verified purchase review'}).click();await page.getByText('Review saved.').waitFor();
    await page.getByText('Report copyright or content issue',{exact:true}).click();
    await page.getByLabel('Report reason',{exact:true}).fill('Browser verification report: demonstration only.');
    await page.getByRole('button',{name:'Submit report'}).click();await page.getByText('Report submitted for review.').waitFor();
    await page.getByRole('link',{name:'Photographers',exact:true}).click();
    await page.locator('.creator-card').first().waitFor();
    await page.locator('.creator-card').filter({hasText:'Mira Sen'}).click();
    await page.getByRole('heading',{name:'Mira Sen',exact:true}).waitFor();await snap('06-creator-portfolio.png');
    await logout();await loginAs(process.env.VBW_TEST_CREATOR2_EMAIL);await page.getByRole('link',{name:'Studio',exact:true}).click();
    await page.getByRole('heading',{name:'Earnings and payouts'}).waitFor();
    await page.getByLabel('Payout amount (INR)').fill('10');await page.getByRole('button',{name:'Request simulated payout'}).click();
    await page.getByText('Payout request submitted for simulated approval.').waitFor();await snap('07-creator-earnings.png');
    await logout();await loginAs(process.env.VBW_TEST_ADMIN_EMAIL);await page.getByRole('link',{name:'Admin',exact:true}).click();
    await page.getByRole('heading',{name:'Daily revenue'}).waitFor();await page.getByRole('button',{name:'Mark simulated paid'}).first().click();
    await page.getByText('Simulated payout decision recorded.').waitFor();
    await page.getByLabel('Resolution notes').fill('Demonstration reviewed and closed.');
    await page.getByRole('button',{name:'Resolve',exact:true}).first().click();await page.getByText('Report resolved.').waitFor();
    await snap('08-admin-analytics.png');
    await logout();await page.getByRole('button',{name:'Switch to dark mode'}).click();await snap('09-dark-mode.png');
    await page.setViewportSize({width:390,height:844});await page.getByRole('button',{name:'Switch to light mode'}).click();await snap('10-mobile.png');
    if(errors.length)throw Error(errors.join('\n'));
    fs.writeFileSync(path.join(dir,'browser-upgrade.txt'),'PASS: premium storefront, real CLIP retrieval (snow leopard ranked first), persistent wishlist, full-screen preview, commercial license and coupon, simulated checkout, PDF invoice, signed original download, verified review, copyright report and resolution, public creator portfolio, creator commission and simulated payout, admin analytics and approval, dark mode and mobile layout.\n');
    console.log('Upgraded end-to-end browser workflow passed.');
  }catch(error){console.error(error,errors);await snap('failed-browser-state.png');throw error;}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
