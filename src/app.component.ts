import { ChangeDetectorRef, Component, HostListener, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { DiscoveryComponent } from './discovery.component';
import { CommunityComponent } from './community.component';
import { CreativeComponent } from './creative.component';
import { ExtrasComponent } from './extras.component';
import { apiUrl } from './api-client';

interface Account {id:number;email:string;name:string;role:string;bio:string;location:string;website:string;email_verified:boolean;totp_enabled:boolean;story:string;cover_photo_id:number|null;verification_status:string;personalization:boolean}
interface LicenseOption {kind:string;label:string;price:string|number;terms:string}
interface Quality {overall:number;sharpness:number;exposure:number;contrast:number;resolution:number;composition:number;clip_aesthetic:number|null;megapixels:number;clipping_percent:number;tips:string[];method:string}
interface Photo {id:number;title:string;description:string;price:string;category:string;category_id:number;photographer:string;photographer_id:number;width:number;height:number;status:string;license_terms:string;preview:string;thumbnail?:string;tags:string[];color:string;rating:number;rating_count:number;license_options:LicenseOption[];location_name:string;latitude:number|null;longitude:number|null;location_kind:string;quality:Quality}
interface Collection {id:number;title:string;description:string;public:boolean;count:number;cover:string|null}
interface Analysis {quality:Quality;tags:string[];suggestion:{title:string;description:string;price:string};duplicates:{photo_id:number;title:string;kind:string;similarity:number|null;preview:string}[];width:number;height:number;ai_available:boolean}
interface DuplicateGroup {id:number;title:string;status:string;preview:string;matches:{photo_id:number;title:string;kind:string;similarity:number|null;preview:string}[]}
interface RiskEvent {id:number;reason:string;severity:string;order_id:number|null;resolved:boolean;note:string;date:string}
interface Verification {id:number;name:string;status:string;note:string}
interface InstallPrompt extends Event {prompt():Promise<void>;userChoice:Promise<{outcome:string}>}
interface Cart {items:{id:number;photo:Photo;license_kind:string;license_label:string;price:string}[];total:string}
interface Order {id:number;kind?:string;total:string;subtotal:string;discount:string;coupon:string;status:string;currency:string;created_at:string;items:{id:number;title:string;price:string;terms:string;license_kind:string;license_id:number|null}[]}
interface License {id:number;title:string;terms:string;issued_at:string;preview:string;download:string}
interface Category {id:number;name:string}
interface Balance {gross:string;discounts:string;commission:string;net:string;available:string}
interface Payout {id:number;amount:string;status:string;note:string;date:string;creator?:string}
interface Photographer {photos:Photo[];photos_count:number;photos_next:boolean;sales:{order:number;title:string;price:string;date:string;fee:string;net:string}[];sales_count:number;sales_next:boolean;revenue:string;balance:Balance;audience?:{views:number;downloads:number;wishlists:number;followers:number}}
interface Admin {photos:Photo[];photos_next:boolean;reports:{id:number;photo:string;photo_id:number;reason:string;kind:string;resolved:boolean;resolution:string;review_status:string;creator_response:string;investigation_note:string}[];reports_next:boolean;orders:Order[];orders_next:boolean;users:number}
interface CopyrightCase {id:number;photo:string;reason:string;status:string;response:string;investigation_note:string;resolution:string}
interface Metric {label:string;value:string}
interface Analytics {days:number;revenue:string;commission:string;orders:number;paid:number;downloads:number;pending_reviews:number;open_reports:number;users:number;series:Metric[];categories:Metric[];creators:Metric[];payouts:Payout[]}
interface Creator {id:number;name:string;bio:string;location:string;photos:number;cover:string|null}
interface Portfolio {id:number;name:string;bio:string;location:string;website:string;photos:Photo[];sales:number;ratings:{avg:number|null;count:number};story:string;cover:string|null;followers:number;verified:boolean;collections:Collection[];services:{id:number;title:string;price:string;location:string}[]}
interface Review {id:number;name:string;rating:number;comment:string;created_at:string}
interface Page {count:number;next:string|null;previous:string|null;results:Photo[];ai_available:boolean;ai_used:boolean;translated_query:string}
interface PaymentOptions {razorpay:boolean;razorpay_live?:boolean;simulator:boolean}
interface RegistrationChallenge {otp_required:true;email_hint:string;totp_required:boolean;expires_in:number;resend_after:number;registration_required?:boolean}
interface TotpChallenge {totp_required:true}
interface EmailChangeChallenge {otp_required:true;email_hint:string;expires_in:number;resend_after:number}
interface RazorpayOrder {key:string;order_id:string;amount:number;currency:string;email:string;local_order_id:number}
interface RazorpayResult {razorpay_payment_id:string;razorpay_order_id:string;razorpay_signature:string}
interface RazorpayCheckout {open():void;on(event:string,callback:(error:unknown)=>void):void}
const zeroBalance:Balance={gross:'0',discounts:'0',commission:'0',net:'0',available:'0'};

@Component({selector:'app-root',standalone:true,imports:[CommonModule,FormsModule,DiscoveryComponent,CommunityComponent,CreativeComponent,ExtrasComponent],templateUrl:'./app.component.html',styleUrl:'./styles.component.css'})
export class AppComponent implements OnInit {
  user:Account|null=null; view='explore'; photos:Photo[]=[]; categories:Category[]=[]; selected:Photo|null=null;
  wishlistPhotos:Photo[]=[]; similarPhotos:Photo[]=[]; reviewsList:Review[]=[]; creatorList:Creator[]=[]; portfolio:Portfolio|null=null;
  cart:Cart={items:[],total:'0'}; orders:Order[]=[]; licenses:License[]=[];
  photographer:Photographer={photos:[],photos_count:0,photos_next:false,sales:[],sales_count:0,sales_next:false,revenue:'0',balance:zeroBalance};
  admin:Admin={photos:[],photos_next:false,reports:[],reports_next:false,orders:[],orders_next:false,users:0}; analytics:Analytics|null=null; analyticsDays='30'; payouts:Payout[]=[]; payoutAmount='';
  q=''; category=''; sort='relevance'; min=''; max=''; orientation=''; resolutionFilter=''; colorFilter=''; searchMode='ai'; aiAvailable=false; aiUsed=false;
  page=1; count=0; hasNext=false; loading=false; bootLoading=true; routeLoading=false; catalogLoading=false; catalogError='';
  private _message=''; private _error=''; private messageTimer:ReturnType<typeof setTimeout>|null=null; private errorTimer:ReturnType<typeof setTimeout>|null=null;
  get message(){return this._message;} set message(value:string){this._message=value;this.scheduleNoticeExpiry('message');}
  get error(){return this._error;} set error(value:string){this._error=value;this.scheduleNoticeExpiry('error');}
  dark=localStorage.getItem('vbw-dark')==='true'; previewPhoto:Photo|null=null; previewGallery:Photo[]=[];previewIndex=0; selectedLicense='standard'; rating=5; reviewComment='';
  authMode='login'; auth={name:'',email:'',password:'',role:'customer',code:''};confirmPassword='';showPassword=false;showConfirmPassword=false;emailOtp='';loginTotpStage=false;registrationOtpStage=false;registrationOtpHint='';
  resetUid=''; resetToken=''; verifyToken=''; resetPassword=''; authPassword=''; totpCode=''; totpSetup:{secret:string;qr:string}|null=null;
  uploadForm={title:'',description:'',category:'',price:'',rights:false}; uploadFile:File|null=null;
  editing:Photo|null=null; reportReason=''; reportKind='copyright'; reviewReason=''; resolution=''; profileName=''; profileBio=''; profileLocation=''; profileWebsite='';newEmail='';emailChangeOtp='';emailChangeStage=false;emailChangeHint='';
  currentOrder:Order|null=null; paymentEvent=''; paymentOptions:PaymentOptions={razorpay:false,simulator:true};
  couponInput=''; coupon:{code:string;percent:number}|null=null;
  mobileMenuOpen=false;extrasSection='gifts';creativeSection='enhance';discoverySection='reverse';communitySection='collections';hubItemId='';translatedQuery='';memberDiscount=0;
  collectionList:Collection[]=[];selectedCollection=0;followedIds:number[]=[];analysis:Analysis|null=null;
  bulkFiles:File[]=[];bulkResults:string[]=[];uploadLocation='';uploadLatitude='';uploadLongitude='';
  profileStory='';profilePersonalization=true;profileCover:number|null=null;verificationNote='';
  verificationQueue:Verification[]=[];duplicateQueue:DuplicateGroup[]=[];riskQueue:RiskEvent[]=[];adminNote='';
  copyrightCases:CopyrightCase[]=[];copyrightResponse='';
  installPrompt:InstallPrompt|null=null;
  appliedQuery=''; appliedFilters:string[]=[]; paymentFailed=false;
  private catalogScroll=0;
  private catalogRequest=0;
  private routeRequest=0;
  constructor(private http:HttpClient,private changeDetector:ChangeDetectorRef){}
  async ngOnInit(){
    this.applyTheme();
    try{const [user,categories]=await Promise.all([this.get<Account|null>('/auth/session'),this.get<Category[]>('/categories')]);this.user=user;this.categories=categories;if(this.user)await Promise.all([this.refreshCart(),this.refreshWishlist(),this.refreshCommunity()]);}catch(e){this.fail(e);}finally{this.bootLoading=false;this.changeDetector.detectChanges();}
    await this.readHash();
  }
  private clearRecoveredNetworkError(){if(this.error==='Cannot reach the server. Check your connection and try again.')this.error='';}
  async get<T>(path:string,params?:HttpParams){const result=await firstValueFrom(this.http.get<T>('/api'+path,{params}));this.clearRecoveredNetworkError();return result;}
  apiUrl(path:string){return apiUrl(path);}
  async post<T>(path:string,data:unknown){const result=await firstValueFrom(this.http.post<T>('/api'+path,data));this.clearRecoveredNetworkError();return result;}
  async patch<T>(path:string,data:unknown){const result=await firstValueFrom(this.http.patch<T>('/api'+path,data));this.clearRecoveredNetworkError();return result;}
  async delete(path:string){const result=await firstValueFrom(this.http.delete('/api'+path));this.clearRecoveredNetworkError();return result;}
  private scheduleNoticeExpiry(kind:'message'|'error'){
    const field=kind==='error'?'errorTimer':'messageTimer';
    const current=this[field];if(current)clearTimeout(current);
    if(!this[kind]){this[field]=null;return;}
    this[field]=setTimeout(()=>{this[kind]='';this.changeDetector.markForCheck();},3000);
  }
  fail(error:unknown){
    const e=error instanceof HttpErrorResponse?error:null;
    if(!e){this.error=error instanceof Error&&error.message?error.message:'Something went wrong. Please try again.';return;}
    if(e.status===0){this.error='Cannot reach the server. Check your connection and try again.';return;}
    const payload=e.error;
    const messages:string[]=[];
    const collect=(value:unknown)=>{
      if(typeof value==='string'&&value.trim()&&value.length<=300&&!/^\s*</.test(value))messages.push(value.trim());
      else if(Array.isArray(value))value.forEach(collect);
      else if(value&&typeof value==='object')Object.values(value as Record<string,unknown>).forEach(collect);
    };
    collect(payload);
    const detail=messages.slice(0,3).join(' · ');
    const fallback:Record<number,string>={
      400:'Some information is invalid. Review the fields and try again.',
      401:'Your session has expired. Please sign in again.',
      403:'This action is not allowed right now. Refresh the page and try again.',
      404:'The requested item could not be found.',
      408:'The request took too long. Please try again.',
      429:'Too many attempts. Wait a moment, then try again.'
    };
    const message=detail||fallback[e.status]||(e.status>=500?'The server encountered a problem. Please try again shortly.':'Request failed. Please try again.');
    const requestId=e.status>=500?e.headers.get('X-Request-ID'):null;
    this.error=requestId?`${message} (Reference: ${requestId})`:message;
  }
  async run(task:()=>Promise<void>){this.error='';this.message='';this.loading=true;try{await task();}catch(e){this.fail(e);}finally{this.loading=false;this.changeDetector.detectChanges();}}
  notify(text:string){this.message=text;this.error='';}
  applyTheme(){document.documentElement.classList.toggle('dark',this.dark);document.documentElement.dataset['palette']=localStorage.getItem('vbw-palette')||'classic';}
  toggleTheme(){this.dark=!this.dark;localStorage.setItem('vbw-dark',String(this.dark));this.applyTheme();}
  @HostListener('window:beforeinstallprompt',['$event']) captureInstall(event:Event){event.preventDefault();this.installPrompt=event as InstallPrompt;this.changeDetector.detectChanges();}
  async installApp(){if(!this.installPrompt)return;await this.installPrompt.prompt();await this.installPrompt.userChoice;this.installPrompt=null;this.changeDetector.detectChanges();}
  openFullScreen(photo:Photo|null,event:Event){event.stopPropagation();if(!photo)return;const pool=this.view==='photo'?[photo,...this.similarPhotos]:this.view==='portfolio'?(this.portfolio?.photos||[]):this.view==='wishlist'?this.wishlistPhotos:this.photos;this.previewGallery=pool.some(p=>p.id===photo.id)?pool:[photo];this.previewIndex=this.previewGallery.findIndex(p=>p.id===photo.id);this.previewPhoto=photo;this.changeDetector.detectChanges();}
  galleryMove(delta:number,event?:Event){event?.stopPropagation();if(!this.previewPhoto||this.previewGallery.length<2)return;this.previewIndex=(this.previewIndex+delta+this.previewGallery.length)%this.previewGallery.length;this.previewPhoto=this.previewGallery[this.previewIndex];this.changeDetector.detectChanges();}
  @HostListener('window:keydown.arrowright') nextPreview(){this.galleryMove(1);}
  @HostListener('window:keydown.arrowleft') previousPreview(){this.galleryMove(-1);}
  @HostListener('window:keydown.escape') closePreview(){this.mobileMenuOpen=false;this.previewPhoto=null;this.changeDetector.detectChanges();}
  @HostListener('window:hashchange') async readHash(){
    const request=++this.routeRequest;
    const [view,id,token]=(location.hash.slice(1)||'explore').split('/');
    const previousView=this.view;
    if(previousView==='explore'&&view==='photo')this.catalogScroll=window.scrollY;
    const restoreCatalog=view==='explore'&&previousView==='photo';
    if(view==='photo'&&previousView!=='photo')window.scrollTo(0,0);
    this.mobileMenuOpen=false;this.view=view;this.selected=null;this.previewPhoto=null;this.error='';this.message='';
    this.routeLoading=!['explore','login','forgot','reset'].includes(view);
    try{
      if(view==='discover'){this.discoverySection=id||'reverse';this.hubItemId=token||'';}
      else if(view==='extras'){this.extrasSection=id||'gifts';}
      else if(view==='creative'){this.creativeSection=id||'enhance';}
      else if(view==='community'){this.communitySection=id||'collections';this.hubItemId=token||'';}
      else if(view==='explore'){
        await this.loadCatalog();
        if(restoreCatalog&&request===this.routeRequest)window.scrollTo(0,this.catalogScroll);
      }
      else if(view==='photo'&&id){
        const photo=await this.get<Photo>('/photos/'+id);if(request!==this.routeRequest)return;
        this.selected=photo;this.selectedLicense='standard';
        if(this.user)void this.post('/photos/'+id+'/view',{}).catch(()=>{});
        const results=await Promise.allSettled([this.get<Photo[]>('/photos/'+id+'/similar'),this.get<Review[]>('/photos/'+id+'/reviews'),this.user?this.get<Collection[]>('/collections'):Promise.resolve([] as Collection[])]);
        if(request!==this.routeRequest)return;
        this.similarPhotos=results[0].status==='fulfilled'?results[0].value:[];this.reviewsList=results[1].status==='fulfilled'?results[1].value:[];
        this.collectionList=results[2].status==='fulfilled'?results[2].value:[];
      }else if(view==='creators')this.creatorList=await this.get<Creator[]>('/creators');
      else if(view==='portfolio'&&id){this.portfolio=await this.get<Portfolio>('/creators/'+id);if(this.user)this.followedIds=await this.get<number[]>('/following');}
      else if(view==='wishlist'&&this.user)await this.refreshWishlist();
      else if(view==='cart'&&this.user){await this.refreshCart();await this.refreshCommunity();}
      else if(view==='orders'&&this.user)this.orders=await this.get<Order[]>('/orders');
      else if(view==='licenses'&&this.user)this.licenses=await this.get<License[]>('/licenses');
      else if(view==='studio'&&this.user?.role==='photographer')await this.refreshStudio();
      else if(view==='admin'&&this.user?.role==='admin')await this.refreshAdmin();
      else if(view==='checkout'&&id&&this.user){
        this.currentOrder=null;this.paymentFailed=false;
        const [order,options]=await Promise.all([this.get<Order>('/orders/'+id),this.get<PaymentOptions>('/payments/options')]);
        if(request!==this.routeRequest)return;
        this.currentOrder=order;this.paymentEvent=crypto.randomUUID();this.paymentOptions=options;
      }
      else if(view==='profile'&&this.user){this.profileName=this.user.name;this.profileBio=this.user.bio;this.profileLocation=this.user.location;this.profileWebsite=this.user.website;this.profileStory=this.user.story;this.profileCover=this.user.cover_photo_id;this.profilePersonalization=this.user.personalization;this.newEmail=this.user.email;this.emailChangeStage=false;this.emailChangeOtp='';if(this.user.role==='photographer')this.photographer=await this.get<Photographer>('/photographer');}
      else if(view==='verify'&&id){this.verifyToken=decodeURIComponent(id);await this.post('/auth/verify',{token:this.verifyToken});this.user=await this.get<Account|null>('/auth/session');this.notify('Email verified successfully.');}
      else if(view==='reset'&&id&&token){this.resetUid=id;this.resetToken=token;}
      else if(!['login','forgot'].includes(view))this.go(this.user?'explore':'login');
    }catch(e){this.fail(e);}finally{if(request===this.routeRequest)this.routeLoading=false;this.changeDetector.detectChanges();}
  }
  go(view:string){if(location.hash==='#'+view){void this.readHash();}else location.hash=view;window.scrollTo({top:0,behavior:'instant'});}
  joinAsPhotographer(){this.authMode='register';this.auth.role='photographer';this.go('login');}
  async loadCatalog(){
    const version=++this.catalogRequest;let params=new HttpParams().set('page',this.page).set('sort',this.sort).set('mode',this.searchMode);
    this.catalogLoading=true;this.catalogError='';
    const filters:Record<string,string>={q:this.q.trim(),category:this.category,min_price:this.min,max_price:this.max,orientation:this.orientation,resolution:this.resolutionFilter,color:this.colorFilter};
    for(const [key,value] of Object.entries(filters))if(value)params=params.set(key,value);
    try{const result=await this.get<Page>('/photos',params);if(version!==this.catalogRequest)return;this.photos=result.results;this.count=result.count;this.hasNext=!!result.next;this.aiAvailable=result.ai_available;this.aiUsed=result.ai_used;this.translatedQuery=result.translated_query;
      this.appliedQuery=filters['q'];
      this.appliedFilters=[
        this.categories.find(category=>String(category.id)===filters['category'])?.name,
        filters['orientation'],filters['resolution']&&filters['resolution']+'px+',
        filters['color'],filters['min_price']&&'From '+this.money(filters['min_price']),
        filters['max_price']&&'Up to '+this.money(filters['max_price']),
      ].filter((value):value is string=>!!value);
      this.error='';}
    catch(e){if(version===this.catalogRequest){this.catalogError='We could not load the photo collection. Check your connection and retry.';this.fail(e);}}finally{if(version===this.catalogRequest)this.catalogLoading=false;this.changeDetector.detectChanges();}
  }
  retryCatalog(){this.error='';void this.loadCatalog();}
  scrollToSection(id:string){
    const section=document.getElementById(id);
    section?.focus({preventScroll:true});
    section?.scrollIntoView({block:'start'});
  }
  async search(){
    this.page=1;
    await this.loadCatalog();
    if(this.view==='explore')document.getElementById('catalog-results')?.scrollIntoView({block:'start'});
  }
  promptSearch(q:string){this.q=q;this.searchMode='ai';this.sort='relevance';this.category='';this.search();}
  selectCategory(id:string){this.category=id;this.search();}
  clearFilters(){this.q='';this.category='';this.min='';this.max='';this.orientation='';this.resolutionFilter='';this.colorFilter='';this.search();}
  changePage(delta:number){this.page=Math.max(1,this.page+delta);void this.loadCatalog();}
  async refreshCart(){this.cart=await this.get<Cart>('/cart');}
  async refreshWishlist(){this.wishlistPhotos=await this.get<Photo[]>('/wishlist');}
  async refreshCommunity(){if(!this.user)return;const results=await Promise.all([this.get<number[]>('/following'),this.get<{active:{discount:number}|null}>('/membership')]);this.followedIds=results[0];this.memberDiscount=results[1].active?.discount||0;}
  async followCreator(){if(!this.portfolio)return;if(!this.user){this.go('login');return;}await this.run(async()=>{const id=this.portfolio!.id;const result=this.followedIds.includes(id)?await this.delete('/creators/'+id+'/follow'):await this.post('/creators/'+id+'/follow',{});this.followedIds=await this.get<number[]>('/following');this.portfolio=await this.get<Portfolio>('/creators/'+id);this.notify(this.followedIds.includes(id)?'Creator followed.':'Creator unfollowed.');});}
  async saveToCollection(){if(!this.selected||!this.selectedCollection)return;await this.run(async()=>{await this.post('/collections/'+this.selectedCollection+'/items',{photo_id:this.selected!.id});this.notify('Saved to collection.');});}
  saved(photo:Photo){return this.wishlistPhotos.some(p=>p.id===photo.id);}
  async sharePhoto(photo:Photo){
    const url=new URL('/#photo/'+photo.id,window.location.origin).toString();
    const shareData={title:photo.title,text:`${photo.title} by ${photo.photographer} — View By World`,url};
    try{
      if(navigator.share){await navigator.share(shareData);return;}
      if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(url);this.notify('Photo link copied.');return;}
      const input=document.createElement('textarea');input.value=url;input.setAttribute('readonly','');input.style.position='fixed';input.style.opacity='0';document.body.appendChild(input);input.select();
      const copied=document.execCommand('copy');input.remove();
      if(copied)this.notify('Photo link copied.');else throw new Error('Clipboard is unavailable.');
    }catch(error){if(error instanceof DOMException&&error.name==='AbortError')return;this.error='Could not share this photo. Please copy its page link from the address bar.';}
  }
  async toggleWishlist(photo:Photo){if(!this.user){this.go('login');return;}await this.run(async()=>{if(this.saved(photo)){await this.delete('/wishlist/'+photo.id);await this.refreshWishlist();this.notify('Removed from your collection.');}else{this.wishlistPhotos=await this.post<Photo[]>('/wishlist',{photo_id:photo.id});this.notify('Saved to your wishlist.');}});}
  async authSubmit(){await this.run(async()=>{
    if(this.authMode==='register'){
      if(this.registrationOtpStage)this.user=await this.post<Account>('/auth/register/verify',{email_otp:this.emailOtp});
      else{
        if(this.auth.password!==this.confirmPassword)throw new Error('Passwords do not match.');
        const response=await this.post<Account|RegistrationChallenge>('/auth/register',{...this.auth,confirm_password:this.confirmPassword});
        if('otp_required' in response){this.registrationOtpStage=true;this.registrationOtpHint=response.email_hint;this.emailOtp='';this.notify('A verification code was sent to '+response.email_hint+'.');return;}
        this.user=response;
      }
    }
    else{
      const response=await this.post<Account|TotpChallenge>('/auth/login',{email:this.auth.email,password:this.auth.password,code:this.auth.code});
      if('totp_required' in response){this.loginTotpStage=true;this.auth.code='';this.notify('Enter the code from your authenticator app.');return;}
      this.user=response;this.loginTotpStage=false;
    }
    this.auth.password='';this.confirmPassword='';this.auth.code='';this.emailOtp='';this.registrationOtpStage=false;await this.refreshCart();await this.refreshWishlist();await this.refreshCommunity();this.go('explore');this.notify('Welcome, '+this.user!.name+'!');
  });}
  async resendRegistrationCode(){await this.run(async()=>{const result=await this.post<RegistrationChallenge>('/auth/register/otp/resend',{});this.registrationOtpHint=result.email_hint;this.emailOtp='';this.notify('A new verification code was sent to '+result.email_hint+'.');});}
  switchAuthMode(){this.authMode=this.authMode==='login'?'register':'login';this.loginTotpStage=false;this.registrationOtpStage=false;this.registrationOtpHint='';this.emailOtp='';this.auth.code='';this.confirmPassword='';}
  restartLogin(){this.loginTotpStage=false;this.auth.password='';this.auth.code='';this.error='';this.message='';}
  editRegistration(){this.registrationOtpStage=false;this.registrationOtpHint='';this.emailOtp='';this.error='';this.message='';}
  async logout(){await this.run(async()=>{await this.post('/auth/logout',{});this.user=null;this.cart={items:[],total:'0'};this.wishlistPhotos=[];this.followedIds=[];this.memberDiscount=0;this.collectionList=[];this.go('explore');});}
  async forgotPassword(){await this.run(async()=>{await this.post('/auth/reset/request',{email:this.auth.email});this.notify('If your account exists, a reset email has been requested.');});}
  async confirmReset(){await this.run(async()=>{await this.post('/auth/reset/confirm',{uid:this.resetUid,token:this.resetToken,password:this.resetPassword});this.resetPassword='';this.go('login');this.notify('Password reset. Please sign in.');});}
  async resendVerification(){await this.run(async()=>{await this.post('/auth/verify/resend',{});this.notify('Verification email requested.');});}
  async setup2fa(){await this.run(async()=>{this.totpSetup=await this.post('/auth/2fa/setup',{password:this.authPassword});this.authPassword='';});}
  async enable2fa(){await this.run(async()=>{await this.post('/auth/2fa/enable',{code:this.totpCode});this.totpSetup=null;this.totpCode='';this.user=await this.get<Account>('/auth/session');this.notify('Two-factor authentication enabled.');});}
  async disable2fa(){await this.run(async()=>{await this.post('/auth/2fa/disable',{password:this.authPassword,code:this.totpCode});this.authPassword='';this.totpCode='';this.user=await this.get<Account>('/auth/session');this.notify('Two-factor authentication disabled.');});}
  async addPhoto(photo:Photo,kind='standard'){if(!this.user){this.go('login');return;}await this.run(async()=>{this.cart=await this.post<Cart>('/cart/items',{photo_id:photo.id,license_kind:kind});this.notify('Added to your cart.');});}
  async remove(id:number){await this.run(async()=>{await this.delete('/cart/items/'+id);await this.refreshCart();});}
  async applyCoupon(){await this.run(async()=>{this.coupon=await this.post('/coupons/apply',{code:this.couponInput});this.notify('Discount applied.');});}
  estimatedTotal(){return Number(this.cart.total)*(1-Math.max(this.coupon?.percent||0,this.memberDiscount)/100);}
  async checkout(){await this.run(async()=>{const order=await this.post<Order>('/orders',{coupon:this.coupon?.code});this.coupon=null;this.couponInput='';await this.refreshCart();this.go('checkout/'+order.id);});}
  async pay(outcome:'success'|'failed'){if(!this.currentOrder)return;await this.run(async()=>{this.currentOrder=await this.post<Order>('/payments/events',{order_id:this.currentOrder!.id,event_ref:this.paymentEvent,outcome});this.paymentFailed=this.currentOrder.status!=='paid';if(this.paymentFailed)this.paymentEvent=crypto.randomUUID();});}
  async razorpay(){if(!this.currentOrder)return;this.paymentFailed=false;await this.run(async()=>{
    const order=await this.post<RazorpayOrder>('/payments/razorpay/'+this.currentOrder!.id+'/order',{});
    const host=window as unknown as {Razorpay?:new(options:Record<string,unknown>)=>RazorpayCheckout};
    if(!host.Razorpay)await new Promise<void>((resolve,reject)=>{const script=document.createElement('script');script.src='https://checkout.razorpay.com/v1/checkout.js';script.onload=()=>resolve();script.onerror=()=>reject(new Error('Razorpay checkout could not load.'));document.head.appendChild(script);});
    if(!host.Razorpay)throw new Error('Razorpay unavailable');
    const checkout=new host.Razorpay({key:order.key,amount:order.amount,currency:order.currency,order_id:order.order_id,name:'View By World',description:'Order #'+order.local_order_id,prefill:{email:order.email},theme:{color:'#153c35'},handler:(result:RazorpayResult)=>void this.run(async()=>{this.currentOrder=await this.post<Order>('/payments/razorpay/'+order.local_order_id+'/verify',result);this.paymentFailed=false;})});
    checkout.on('payment.failed',()=>{this.paymentFailed=true;this.changeDetector.detectChanges();});checkout.open();
  });}
  async downloadLicense(event:Event,l:License){event.preventDefault();await this.run(async()=>{const result=await this.get<{url:string;expires_in:number}>('/licenses/'+l.id+'/download-url');const a=document.createElement('a');a.href=result.url;document.body.appendChild(a);a.click();a.remove();});}
  async reviewPhoto(){if(!this.selected)return;await this.run(async()=>{this.reviewsList=await this.post<Review[]>('/photos/'+this.selected!.id+'/reviews',{rating:this.rating,comment:this.reviewComment});this.selected=await this.get<Photo>('/photos/'+this.selected!.id);this.reviewComment='';this.notify('Review saved.');});}
  fileSelected(event:Event){this.uploadFile=(event.target as HTMLInputElement).files?.[0]||null;this.analysis=null;}
  bulkSelected(event:Event){this.bulkFiles=Array.from((event.target as HTMLInputElement).files||[]);this.bulkResults=[];}
  async analyzePhoto(){if(!this.uploadFile){this.error='Choose a photograph to analyze.';return;}await this.run(async()=>{const form=new FormData();form.append('image',this.uploadFile!);form.append('category',this.uploadForm.category);this.analysis=await this.post<Analysis>('/discovery/analyze',form);this.notify('Photo analysis complete. Review the suggestions before publishing.');});}
  applySuggestion(){if(!this.analysis)return;this.uploadForm.title=this.analysis.suggestion.title;this.uploadForm.description=this.analysis.suggestion.description;this.uploadForm.price=this.analysis.suggestion.price;this.changeDetector.detectChanges();}
  appendLocation(form:FormData){form.append('location_name',this.uploadLocation);form.append('latitude',this.uploadLatitude);form.append('longitude',this.uploadLongitude);}
  async bulkUpload(){if(!this.bulkFiles.length||!this.uploadForm.category||!this.uploadForm.price||!this.uploadForm.rights){this.error='Choose files, a shared category and price, and confirm image rights.';return;}await this.run(async()=>{this.bulkResults=[];for(const file of this.bulkFiles.slice(0,20)){const form=new FormData();form.append('title',file.name.replace(/\.[^.]+$/,'').replace(/[-_]/g,' ').slice(0,160)||'Photograph');form.append('description','Photographer submitted image. Description can be refined before approval.');form.append('category',this.uploadForm.category);form.append('price',this.uploadForm.price);form.append('rights_confirmed','true');form.append('image',file);this.appendLocation(form);try{await this.post('/photos',form);this.bulkResults.push(file.name+': submitted for review');}catch(e){this.bulkResults.push(file.name+': failed — check file type, size, price and coordinates');}this.changeDetector.detectChanges();}this.bulkFiles=[];await this.refreshStudio();this.notify('Bulk upload finished. Check per-file results.');});}
  editPhoto(photo:Photo){this.editing={...photo};}
  async refreshStudio(){this.photographer=await this.get<Photographer>('/photographer');const p=await this.get<{balance:Balance;requests:Payout[]}>('/payouts');this.photographer.balance=p.balance;this.payouts=p.requests;this.copyrightCases=await this.get<CopyrightCase[]>('/copyright/cases');}
  async loadMoreStudioPhotos(){if(!this.photographer.photos_next)return;const page=Math.floor(this.photographer.photos.length/20)+1;const next=await this.get<Photographer>('/photographer',new HttpParams().set('photos_page',page));this.photographer={...this.photographer,photos:[...this.photographer.photos,...next.photos],photos_next:next.photos_next};}
  async loadMoreStudioSales(){if(!this.photographer.sales_next)return;const page=Math.floor(this.photographer.sales.length/20)+1;const next=await this.get<Photographer>('/photographer',new HttpParams().set('sales_page',page));this.photographer={...this.photographer,sales:[...this.photographer.sales,...next.sales],sales_next:next.sales_next};}
  async requestPayout(){await this.run(async()=>{await this.post('/payouts',{amount:this.payoutAmount});this.payoutAmount='';await this.refreshStudio();this.notify('Payout request submitted for simulated approval.');});}
  async upload(){await this.run(async()=>{if(!this.uploadFile){this.error='Choose a photograph.';return;}const form=new FormData();for(const [key,value] of Object.entries(this.uploadForm))form.append(key==='rights'?'rights_confirmed':key,String(value));form.append('image',this.uploadFile);this.appendLocation(form);await this.post('/photos',form);await this.refreshStudio();this.uploadForm={title:'',description:'',category:'',price:'',rights:false};this.uploadFile=null;this.analysis=null;this.uploadLocation='';this.uploadLatitude='';this.uploadLongitude='';this.notify('Uploaded. Your photo is awaiting review.');});}
  async saveEdit(){if(!this.editing)return;await this.run(async()=>{const p=this.editing!;await this.patch('/photos/'+p.id,{title:p.title,description:p.description,category:p.category_id,price:p.price,location_name:p.location_name,latitude:p.latitude,longitude:p.longitude});this.editing=null;await this.refreshStudio();this.notify('Changes submitted for review.');});}
  async withdraw(p:Photo){await this.run(async()=>{await this.patch('/photos/'+p.id,{status:'withdrawn'});await this.refreshStudio();this.notify('Listing withdrawn.');});}
  async report(){if(!this.selected)return;await this.run(async()=>{await this.post('/photos/'+this.selected!.id+'/report',{reason:this.reportReason,kind:this.reportKind});this.reportReason='';this.notify('Report submitted for review.');});}
  async refreshAdmin(){this.admin=await this.get<Admin>('/admin-dashboard');await this.loadAnalytics();const r=await Promise.all([this.get<Verification[]>('/creator-verification'),this.get<DuplicateGroup[]>('/duplicates'),this.get<RiskEvent[]>('/risk-events')]);this.verificationQueue=r[0];this.duplicateQueue=r[1];this.riskQueue=r[2];}
  async loadMoreAdminPhotos(){if(!this.admin.photos_next)return;const page=Math.floor(this.admin.photos.length/20)+1;const next=await this.get<Admin>('/admin-dashboard',new HttpParams().set('photos_page',page));this.admin={...this.admin,photos:[...this.admin.photos,...next.photos],photos_next:next.photos_next};}
  async loadMoreAdminOrders(){if(!this.admin.orders_next)return;const page=Math.floor(this.admin.orders.length/20)+1;const next=await this.get<Admin>('/admin-dashboard',new HttpParams().set('orders_page',page));this.admin={...this.admin,orders:[...this.admin.orders,...next.orders],orders_next:next.orders_next};}
  async loadMoreAdminReports(){if(!this.admin.reports_next)return;const page=Math.floor(this.admin.reports.length/20)+1;const next=await this.get<Admin>('/admin-dashboard',new HttpParams().set('reports_page',page));this.admin={...this.admin,reports:[...this.admin.reports,...next.reports],reports_next:next.reports_next};}
  async loadAnalytics(){this.analytics=await this.get<Analytics>('/analytics',new HttpParams().set('days',this.analyticsDays));this.changeDetector.detectChanges();}
  async review(p:Photo,decision:string){await this.run(async()=>{await this.post('/photos/'+p.id+'/review',{decision,reason:this.reviewReason});this.reviewReason='';await this.refreshAdmin();this.notify('Review saved.');});}
  async resolve(id:number){await this.run(async()=>{await this.post('/reports/'+id+'/resolve',{resolution:this.resolution});this.resolution='';await this.refreshAdmin();this.notify('Report resolved.');});}
  async reviewPayout(id:number,decision:string){await this.run(async()=>{await this.post('/payouts/'+id+'/review',{decision});await this.loadAnalytics();this.notify('Simulated payout decision recorded.');});}
  async saveProfile(){await this.run(async()=>{this.user=await this.patch<Account>('/profile',{name:this.profileName,bio:this.profileBio,location:this.profileLocation,website:this.profileWebsite,story:this.profileStory,cover_photo_id:this.profileCover,personalization:this.profilePersonalization});this.notify('Profile saved.');});}
  async requestEmailChange(){await this.run(async()=>{const result=await this.post<EmailChangeChallenge>('/auth/email/change/request',{email:this.newEmail});this.emailChangeStage=true;this.emailChangeHint=result.email_hint;this.emailChangeOtp='';this.notify('Verification code sent to '+result.email_hint+'.');});}
  async resendEmailChange(){await this.run(async()=>{const result=await this.post<EmailChangeChallenge>('/auth/email/change/resend',{});this.emailChangeHint=result.email_hint;this.emailChangeOtp='';this.notify('A new verification code was sent to '+result.email_hint+'.');});}
  async verifyEmailChange(){await this.run(async()=>{const result=await this.post<{detail:string;user:{email:string;email_verified:boolean}}>('/auth/email/change/verify',{email_otp:this.emailChangeOtp});if(this.user){this.user={...this.user,email:result.user.email,email_verified:result.user.email_verified};}this.newEmail=result.user.email;this.emailChangeOtp='';this.emailChangeStage=false;this.notify(result.detail);});}
  async askVerification(){await this.run(async()=>{await this.post('/creator-verification/request',{note:this.verificationNote});this.user=await this.get<Account>('/auth/session');this.verificationNote='';this.notify('Profile review requested.');});}
  async decideVerification(id:number,decision:string){await this.run(async()=>{await this.post('/creator-verification/'+id+'/decision',{decision,note:this.adminNote||'Profile information reviewed in the academic demo.'});await this.refreshAdmin();this.notify('Creator review saved.');});}
  async resolveRisk(id:number){await this.run(async()=>{await this.post('/risk-events/'+id+'/resolve',{note:this.adminNote||'Reviewed demonstration transaction.'});await this.refreshAdmin();this.notify('Risk event reviewed.');});}
  async investigateReport(id:number){await this.run(async()=>{await this.post('/reports/'+id+'/investigate',{note:this.resolution||'Opened for creator response and evidence review.'});await this.refreshAdmin();this.notify('Investigation opened.');});}
  async respondCopyright(id:number){await this.run(async()=>{await this.post('/copyright/cases/'+id+'/respond',{message:this.copyrightResponse});this.copyrightResponse='';this.copyrightCases=await this.get<CopyrightCase[]>('/copyright/cases');this.notify('Response submitted for administrator review.');});}
  money(value:string|number){return Number(value).toLocaleString('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2});}
  bar(value:string,series:Metric[]){return Math.max(3,Number(value)/Math.max(1,...series.map(x=>Number(x.value)))*100);}
  currentOption(){return this.selected?.license_options.find(x=>x.kind===this.selectedLicense);}
}






