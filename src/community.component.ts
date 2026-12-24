import { Component,Input,OnChanges,ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

interface CPhoto {id:number;title:string;preview:string;photographer:string;price:string;status:string}
interface Album {id:number;title:string;description:string;public:boolean;owner_id:number;count:number;cover:string|null;photos?:CPhoto[]}
interface Contest {id:number;title:string;description:string;open:boolean;starts_at:string;ends_at:string;voted_entry:number|null;entries:{id:number;photo:CPhoto;votes:number;creator_id:number}[]}
interface Service {id:number;creator:string;creator_id:number;title:string;description:string;price:string;duration_minutes:number;location:string}
interface Booking {id:number;service:string;service_id:number;creator_id:number;customer_id:number;scheduled_at:string;duration_minutes:number;price:string;message:string;status:string}
interface Plan {id:string;label:string;price:string;discount:number}
interface Membership {plans:Plan[];active:{plan:string;ends_at:string;discount:number}|null;simulated:boolean}
interface Brief {id:number;customer_id:number;title:string;brief:string;budget:string;deadline:string|null;status:string;responses:{id:number;creator:string;photo_id:number|null;message:string;accepted:boolean}[]}

@Component({selector:'app-community',standalone:true,imports:[CommonModule,FormsModule],templateUrl:'./community.component.html',styleUrl:'./hub.css'})
export class CommunityComponent implements OnChanges {
  @Input() section='collections';@Input() account:{id:number;role:string;name:string}|null=null;@Input() itemId='';
  loading=false;error='';message='';albums:Album[]=[];album:Album|null=null;catalog:CPhoto[]=[];ownPhotos:CPhoto[]=[];photoToAdd=0;
  collectionForm={title:'',description:'',public:false};contests:Contest[]=[];entryPhoto=0;contestForm={title:'',description:'',days:30};
  services:Service[]=[];serviceForm={title:'',description:'',price:'',duration_minutes:90,location:''};bookingService:Service|null=null;bookingDate='';bookingMessage='';bookings:Booking[]=[];
  membership:Membership|null=null;briefs:Brief[]=[];briefForm={title:'',brief:'',budget:'',deadline:''};responsePhoto=0;responseMessage='';
  constructor(private http:HttpClient,private cdr:ChangeDetectorRef){}
  async ngOnChanges(){await this.load();}
  get<T>(path:string){return firstValueFrom(this.http.get<T>('/api'+path));}
  post<T>(path:string,data:unknown){return firstValueFrom(this.http.post<T>('/api'+path,data));}
  delete(path:string){return firstValueFrom(this.http.delete('/api'+path));}
  patch<T>(path:string,data:unknown){return firstValueFrom(this.http.patch<T>('/api'+path,data));}
  async task(work:()=>Promise<void>){this.error='';this.message='';this.loading=true;try{await work();}catch(e:any){this.error=typeof e?.error==='object'?Object.values(e.error).flat().join(' · '):'Unable to complete this request.';}finally{this.loading=false;this.cdr.detectChanges();}}
  async load(){await this.task(async()=>{
    if(this.section==='collections'){
      if(this.itemId){this.album=await this.get<Album>('/collections/'+this.itemId);this.collectionForm={title:this.album.title,description:this.album.description,public:this.album.public};if(this.account?.id===this.album.owner_id)this.catalog=(await this.get<{results:CPhoto[]}>('/photos')).results;}
      else{this.album=null;this.albums=this.account?await this.get<Album[]>('/collections'):[];this.collectionForm={title:'',description:'',public:false};}
    }else if(this.section==='competitions'){this.contests=await this.get<Contest[]>('/competitions');if(this.account?.role==='photographer')await this.loadOwnPhotos();}
    else if(this.section==='services')this.services=await this.get<Service[]>('/services');
    else if(this.section==='bookings'&&this.account)this.bookings=await this.get<Booking[]>('/bookings');
    else if(this.section==='membership'&&this.account)this.membership=await this.get<Membership>('/membership');
    else if(this.section==='requests'&&this.account){this.briefs=await this.get<Brief[]>('/photo-requests');if(this.account.role==='photographer')await this.loadOwnPhotos();}
  });}
  async loadOwnPhotos(){const r=await this.get<{photos:CPhoto[]}>('/photographer');this.ownPhotos=r.photos.filter(p=>p.status==='approved');}
  async createAlbum(){await this.task(async()=>{const album=await this.post<Album>('/collections',this.collectionForm);this.albums=await this.get<Album[]>('/collections');this.collectionForm={title:'',description:'',public:false};this.message='Collection created.';location.hash='community/collections/'+album.id;});}
  async saveAlbum(){if(!this.album)return;await this.task(async()=>{this.album=await this.patch<Album>('/collections/'+this.album!.id,this.collectionForm);this.message='Collection updated.';});}
  async deleteAlbum(){if(!this.album)return;await this.task(async()=>{await this.delete('/collections/'+this.album!.id);location.hash='community/collections';});}
  async addPhoto(){if(!this.album||!this.photoToAdd)return;await this.task(async()=>{this.album=await this.post<Album>('/collections/'+this.album!.id+'/items',{photo_id:this.photoToAdd});this.photoToAdd=0;this.message='Photograph saved to collection.';});}
  async removePhoto(id:number){if(!this.album)return;await this.task(async()=>{await this.delete('/collections/'+this.album!.id+'/items/'+id);this.album=await this.get<Album>('/collections/'+this.album!.id);});}
  async createContest(){await this.task(async()=>{await this.post('/competitions',this.contestForm);this.contests=await this.get<Contest[]>('/competitions');this.contestForm={title:'',description:'',days:30};this.message='Competition published.';});}
  async enterContest(id:number){await this.task(async()=>{const updated=await this.post<Contest>('/competitions/'+id+'/enter',{photo_id:this.entryPhoto});this.contests=this.contests.map(c=>c.id===id?updated:c);this.message='Entry submitted.';});}
  async vote(id:number,entry:number){if(!this.account){location.hash='login';return;}await this.task(async()=>{const updated=await this.post<Contest>('/competitions/'+id+'/vote',{entry_id:entry});this.contests=this.contests.map(c=>c.id===id?updated:c);this.message='Vote recorded.';});}
  async createService(){await this.task(async()=>{await this.post('/services',this.serviceForm);this.services=await this.get<Service[]>('/services');this.serviceForm={title:'',description:'',price:'',duration_minutes:90,location:''};this.message='Service published.';});}
  async withdrawService(id:number){await this.task(async()=>{await this.post('/services/'+id+'/withdraw',{});this.services=await this.get<Service[]>('/services');this.message='Service withdrawn.';});}
  selectService(service:Service){if(!this.account){location.hash='login';return;}this.bookingService=service;this.cdr.detectChanges();}
  async book(){if(!this.bookingService)return;await this.task(async()=>{if(!this.bookingDate){this.error='Choose a date and time.';return;}await this.post('/bookings',{service_id:this.bookingService!.id,scheduled_at:new Date(this.bookingDate).toISOString(),message:this.bookingMessage});this.bookingService=null;this.bookingDate='';this.bookingMessage='';this.message='Booking requested. The creator can confirm the time.';});}
  async bookingDecision(id:number,decision:string){await this.task(async()=>{await this.post('/bookings/'+id+'/decision',{decision});this.bookings=await this.get<Booking[]>('/bookings');this.message='Booking status updated.';});}
  async joinPlan(id:string){await this.task(async()=>{this.membership=await this.post<Membership>('/membership',{plan:id,event_ref:crypto.randomUUID()});this.message='Simulated monthly membership activated or renewed.';});}
  async createBrief(){await this.task(async()=>{await this.post('/photo-requests',this.briefForm);this.briefs=await this.get<Brief[]>('/photo-requests');this.briefForm={title:'',brief:'',budget:'',deadline:''};this.message='Photograph requirement published.';});}
  async respond(id:number){await this.task(async()=>{await this.post('/photo-requests/'+id+'/respond',{photo_id:this.responsePhoto||null,message:this.responseMessage});this.briefs=await this.get<Brief[]>('/photo-requests');this.responseMessage='';this.responsePhoto=0;this.message='Response submitted.';});}
  async closeBrief(id:number,response?:number){await this.task(async()=>{await this.post('/photo-requests/'+id+'/close',{response_id:response});this.briefs=await this.get<Brief[]>('/photo-requests');this.message='Requirement closed.';});}
  money(value:string){return Number(value).toLocaleString('en-IN',{style:'currency',currency:'INR'});}
}
