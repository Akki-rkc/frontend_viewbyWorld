const {chromium,webkit,devices}=require('playwright');
const fs=require('node:fs');const path=require('node:path');
const base='http://127.0.0.1:8000/';
(async()=>{
 const webkitTest=process.env.DEVICE_ENGINE==='webkit';
 const browser=webkitTest?await webkit.launch():await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 const preset=webkitTest?'iPhone 13':'Pixel 7';
 const page=await browser.newPage({...devices[preset]});
 const checks=[];
 try{
  await page.goto(base);
  await page.locator('.photo-card').first().waitFor();
  await page.getByRole('button',{name:'Menu',exact:true}).tap();
  await page.getByRole('navigation',{name:'Main navigation'}).getByRole('link',{name:'Discover',exact:true}).tap();
  await page.getByRole('link',{name:'World map'}).tap();
  await page.locator('.map-pin').first().waitFor();
  await page.locator('.map-pin[aria-label="Tokyo, Japan"]').tap();
  await page.getByRole('heading',{name:'Tokyo, Japan'}).waitFor();
  await page.getByRole('button',{name:'Zoom to location'}).tap();
  checks.push('Touch navigation, map marker and zoom');
  await page.getByRole('button',{name:'Sign in',exact:true}).tap();
  await page.getByLabel('Email',{exact:true}).fill(process.env.VBW_TEST_BUYER_EMAIL);
  await page.getByLabel('Password',{exact:true}).fill(process.env.VBW_TEST_PASSWORD);
  await page.locator('.auth-card').getByRole('button',{name:'Sign in'}).tap();
  await page.getByRole('button',{name:'Sign out'}).waitFor();
  const orders=await (await page.request.get(base+'api/orders')).json();
  if(!Array.isArray(orders)||!orders.length)throw Error('Buyer checkout fixture missing.');
  await page.goto(base+'#checkout/'+orders[0].id);
  await page.getByRole('heading',{name:'Order #'+orders[0].id,exact:true}).waitFor();
  if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2))throw Error('Checkout breaks out of the viewport.');
  checks.push('Touch sign-in and checkout layout');
  const gift=orders.find(order=>order.kind==='gift'&&order.status==='paid');
  if(!gift)throw Error('Paid gift-card checkout fixture missing.');
  await page.goto(base+'#checkout/'+gift.id);
  await page.getByText('Your gift card is active.',{exact:true}).waitFor();
  await page.getByRole('link',{name:'View gift cards'}).waitFor();
  checks.push('Gift-card receipt shows gift status and action');
  await page.goto(base+'#photo/'+process.env.VBW_TEST_PHOTO_ID);
  await page.getByRole('heading',{name:process.env.VBW_TEST_PHOTO_TITLE,exact:true}).waitFor();
  await page.getByRole('button',{name:'Open full-screen image'}).tap();
  await page.getByRole('dialog',{name:'Photograph preview'}).waitFor();
  await page.locator('.fullscreen-close').tap();
  await page.getByRole('dialog',{name:'Photograph preview'}).waitFor({state:'hidden'});
  checks.push('Touch full-screen gallery open and close');
  const file=path.resolve(__dirname,'../evidence/responsive-audit',webkitTest?'iphone-webkit.txt':'android-chrome.txt');
  fs.writeFileSync(file,checks.map(s=>'PASS '+s).join('\n')+'\n');
  console.log(preset,checks);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});


