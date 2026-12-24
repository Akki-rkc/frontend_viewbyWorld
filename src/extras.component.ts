import { Component, Input, OnChanges, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { apiUrl } from './api-client';
@Component({selector:'app-extras',standalone:true,imports:[CommonModule,FormsModule],templateUrl:'./extras.component.html',styleUrls:['./hub.css','./creative.css']})
export class ExtrasComponent implements OnChanges {
 apiUrl(path:string){return apiUrl(path);}
 @Input() section='gifts';@Input() account:{id:number;role:string;name:string}|null=null;
 tabs=[['gifts','Gift cards'],['affiliates','Referral program'],['fulfillment','Print fulfillment'],['network','Community discussions'],['monitor','Web copyright'],['settings','Account integrations'],['audit','Audit log']];
 theme=localStorage.getItem('vbw-palette')||'classic';followingOnly=false;following:number[]=[];gifts:any[]=[];orders:any[]=[];affiliate:any=null;fulfillments:any[]=[];requests:any[]=[];posts:any[]=[];photos:any[]=[];monitor:any=null;badges:any[]=[];audit:any[]=[];integrations:any=null;comments:Record<number,any[]>={};drafts:Record<number,string>={};rooms:Record<number,any>={}; dates:Record<number,string>={};links:Record<number,string>={};addresses:Record<number,string>={};tracking:Record<number,string>={};email='';amount='500';code='';orderId=0;referral='';requestId=0;quote='';note='';photo=0;error='';notice='';busy=false;
 constructor(private http:HttpClient,private cd:ChangeDetectorRef){}
 get<T>(p:string){return firstValueFrom(this.http.get<T>('/api'+p));}post<T>(p:string,v:unknown){return firstValueFrom(this.http.post<T>('/api'+p,v));}
 async task(fn:()=>Promise<void>){this.error='';this.notice='';this.busy=true;try{await fn();}catch(e:any){this.error=typeof e?.error?.detail==='string'?e.error.detail:JSON.stringify(e?.error||'Request failed.');}finally{this.busy=false;this.cd.detectChanges();}}
 ngOnChanges(){void this.task(()=>this.load());}
 async load(){if(this.section==='settings')this.integrations=await this.get('/integrations');if(!this.account)return;if(this.section==='gifts'){this.gifts=await this.get<any[]>('/remaining/gifts');this.orders=await this.get<any[]>('/orders');}if(this.section==='affiliates')this.affiliate=await this.get('/remaining/affiliates');if(this.section==='fulfillment'){this.fulfillments=await this.get<any[]>('/remaining/fulfillment');if(this.account.role==='admin')this.requests=await this.get<any[]>('/creative/requests');}if(this.section==='network'){this.posts=await this.get<any[]>('/creative/posts');this.badges=await this.get<any[]>('/remaining/achievements');this.following=await this.get<number[]>('/following');}if(this.section==='monitor'&&this.account.role==='photographer'){this.monitor=await this.get('/remaining/web-monitors');const studio=await this.get<any>('/photographer');this.photos=studio.photos.filter((p:any)=>p.status==='approved');}if(this.section==='audit'&&this.account.role==='admin')this.audit=await this.get<any[]>('/remaining/audit');}
 setTheme(theme:string){this.theme=theme;localStorage.setItem('vbw-palette',theme);document.documentElement.dataset['palette']=theme;}
 get visiblePosts(){return this.followingOnly?this.posts.filter(p=>this.following.includes(p.author_id)):this.posts;}
 gift(){void this.task(async()=>{const g=await this.post<any>('/remaining/gifts',{recipient:this.email,amount:this.amount});location.hash='checkout/'+g.order;});}
 redeem(){void this.task(async()=>{await this.post('/remaining/gifts/redeem',{code:this.code,order:this.orderId});await this.load();this.notice='Gift balance applied and order paid.';});}
 refer(){void this.task(async()=>{this.affiliate=await this.post('/remaining/affiliates',{code:this.referral});this.notice='Referral linked.';});}
 settle(id:number){void this.task(async()=>{await this.post('/remaining/affiliates/'+id+'/settle',{});await this.load();this.notice='Settlement recorded.';});}
 createQuote(){void this.task(async()=>{await this.post('/remaining/fulfillment',{request:this.requestId,quote:this.quote,note:this.note});await this.load();this.notice='Quote sent.';});}
 fulfillmentAction(id:number,action:string){void this.task(async()=>{const f=await this.post<any>('/remaining/fulfillment/'+id,{action,address:this.addresses[id],tracking:this.tracking[id]});await this.load();if(action==='accept')location.hash='checkout/'+f.order;else this.notice='Fulfillment updated.';});}
 loadComments(id:number){void this.task(async()=>{this.comments[id]=await this.get<any[]>('/remaining/posts/'+id+'/comments');});}
 comment(id:number){void this.task(async()=>{this.comments[id]=await this.post<any[]>('/remaining/posts/'+id+'/comments',{body:this.drafts[id]});this.drafts[id]='';});}
 room(id:number){void this.task(async()=>{this.rooms[id]=await this.get('/remaining/posts/'+id+'/workshop');});}
 setRoom(id:number){void this.task(async()=>{this.rooms[id]=await this.post('/remaining/posts/'+id+'/workshop',{starts_at:new Date(this.dates[id]).toISOString(),url:this.links[id]});});}
 webMonitor(enabled:boolean){void this.task(async()=>{this.monitor=await this.post('/remaining/web-monitors',{photo:this.photo,enabled,scan:enabled});});}
}

