const { chromium, webkit, devices } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const base = 'http://127.0.0.1:8000/';
const engine = process.env.DEVICE_ENGINE === 'webkit' ? 'webkit' : 'chrome';
const desktop=process.env.UI_TEST_DESKTOP==='1';
const output = path.resolve(__dirname, '../evidence', process.env.UI_TEST_EVIDENCE || 'ui-polish', desktop?'desktop':engine);
fs.mkdirSync(output,{recursive:true});

async function run() {
  const browser = engine==='webkit' ? await webkit.launch() : await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  const page = await browser.newPage(desktop?{viewport:{width:1440,height:950},hasTouch:true}:devices[engine==='webkit'?'iPhone 13':'Pixel 7']);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const log=[];
  async function screenshot(name){await page.screenshot({path:path.join(output,name+'.png')});}
  async function noOverflow(){assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));}
  try {
    await page.goto(base);
    await page.locator('.photo-card').first().waitFor();
    const csrf=(await page.context().cookies()).find(c=>c.name==='csrftoken');
    assert.ok(csrf);
    const response=await page.request.post(base+'api/auth/register',{headers:{'X-CSRFToken':csrf.value},data:{name:'UI test buyer',email:'polish-'+Date.now()+'-'+engine+'@example.test',password:'ViewWorldAudit!2026',role:'customer'}});
    assert.equal(response.status(),201,await response.text());
    await page.reload();
    await page.getByRole('button',{name:'Sign out'}).waitFor();
    await noOverflow();
    await screenshot('01-home-mobile');
    await page.getByLabel('Search photographs').fill('snow leopard standing in snowy mountains');
    await page.locator('.hero-search button').tap();
    await page.getByRole('heading',{name:'Search results',exact:true}).waitFor();
    const listing=page.locator('.photo-card').first().getByRole('link',{name:process.env.VBW_TEST_PHOTO_TITLE,exact:true});
    await listing.waitFor();
    await listing.scrollIntoViewIfNeeded();
    const previousScroll=await page.evaluate(()=>scrollY);
    assert.ok(previousScroll>100);
    await listing.tap();
    await page.getByRole('heading',{name:process.env.VBW_TEST_PHOTO_TITLE,exact:true}).waitFor();
    await page.getByRole('link',{name:'Back to collection'}).tap();
    await page.getByRole('heading',{name:'Search results',exact:true}).waitFor();
    await page.waitForFunction(y=>Math.abs(scrollY-y)<120,previousScroll);
    assert.equal(await page.getByLabel('Search photographs').inputValue(),'snow leopard standing in snowy mountains');
    await page.getByRole('button',{name:'Clear all'}).tap();
    await page.getByRole('heading',{name:'Explore photographs',exact:true}).waitFor();
    assert.equal(await page.getByLabel('Search photographs').inputValue(),'');
    log.push('PASS homepage search, clear filters and return to prior scroll position');
    await page.goto(base+'#photo/'+process.env.VBW_TEST_PHOTO_ID);
    await page.getByRole('heading',{name:process.env.VBW_TEST_PHOTO_TITLE,exact:true}).waitFor();
    const purchase=page.getByRole('region',{name:'Purchase license'});
    await page.locator('.detail-image img').evaluate(img=>img.decode());
    const addButton=purchase.getByRole('button',{name:'Add to cart'});
    const cartPosition=await addButton.boundingBox();
    assert.ok(cartPosition && cartPosition.y+cartPosition.height <= page.viewportSize().height, 'Add to cart is below the initial mobile viewport');
    await purchase.getByLabel('Select a license').selectOption('commercial');
    await purchase.getByText(/Commercial license/,{exact:false}).first().waitFor();
    await noOverflow();
    await screenshot('02-photo-detail-mobile');
    await purchase.getByRole('button',{name:'Add to cart'}).tap();
    await page.getByText('Added to your cart.').waitFor();
    await page.getByRole('link',{name:'Shopping cart'}).tap();

    await page.getByRole('button',{name:'Continue to checkout'}).tap();
    await page.getByRole('heading',{name:'Order summary'}).waitFor();
    await page.getByRole('region',{name:'Order summary'}).getByText('commercial license',{exact:true}).waitFor();
    await noOverflow();
    await screenshot('03-checkout-mobile');
    await page.getByRole('button',{name:'Simulate failed payment'}).tap();
    await page.getByText('Payment failed. Your order is still awaiting payment. Use Retry payment to try again.').waitFor();
    await screenshot('03b-retry-payment-mobile');
    await page.getByRole('button',{name:'Retry payment (demo)',exact:true}).tap();
    await page.getByRole('heading',{name:'Payment confirmed'}).waitFor();
    await page.getByRole('link',{name:'Download PDF invoice'}).waitFor();
    await page.getByRole('button',{name:'View my licenses'}).waitFor();
    assert.deepEqual(errors,[]);
    log.push('PASS above-the-fold Add to cart, commercial license, order summary and labeled payment retry');
    await screenshot('04-payment-confirmation-mobile');
    fs.writeFileSync(path.join(output,'workflow.txt'),log.join('\n')+'\n');
    console.log(engine,log);
  } catch(e) {await screenshot('failed');throw e;}
  finally {await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});



