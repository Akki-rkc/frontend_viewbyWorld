import { Component, Input, OnChanges, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
@Component({selector:'app-creative',standalone:true,imports:[CommonModule,FormsModule],templateUrl:'./creative.component.html',styleUrls:['./hub.css','./creative.css']})
export class CreativeComponent implements OnChanges,OnDestroy {
 @Input() section='enhance'; @Input() account:{id:number;role:string;name:string}|null=null;
 tabs=[['enhance','Image lab'],['assistant','Shopping assistant'],['copyright','Copyright monitor'],['exhibition','3D exhibition'],['auctions','Auctions'],['galleries','Private galleries'],['messages','Messages'],['community','Creator network'],['requests','Marketplace requests'],['insights','Market insights'],['authenticity','Image provenance']];
 signals:any[]=[]; provenance:any=null;photos:any[]=[]; mine:any[]=[]; file:File|null=null; mode='auto'; result:any=null; query=''; budget=''; color=''; answer:any=null; source=''; monitor:any=null; auctions:any[]=[]; galleries:any[]=[]; contacts:any[]=[]; threads:any[]=[]; people:any[]=[]; peer=0; body=''; title=''; email=''; selected:number[]=[]; photo=0; minimum=''; hours=24; bid:Record<number,string>={}; posts:any[]=[]; requests:any[]=[]; kind='forum'; requestKind='print'; details=''; error=''; notice=''; busy=false; angle=0; zoom=1; wall='#ded4c4'; private timer?:ReturnType<typeof setInterval>; private active=true; private generation=0;
 constructor(private http:HttpClient,private cd:ChangeDetectorRef){}
 get<T>(url:string){return firstValueFrom(this.http.get<T>('/api'+url));} post<T>(url:string,data:unknown){return firstValueFrom(this.http.post<T>('/api'+url,data));}
 async task(fn:()=>Promise<void>){this.error='';this.notice='';this.busy=true;try{await fn();}catch(e:any){this.error=typeof e?.error?.detail==='string'?e.error.detail:JSON.stringify(e?.error||'Request failed');}finally{this.busy=false;if(this.active)this.cd.detectChanges();}}
 ngOnChanges(){const generation=++this.generation;clearInterval(this.timer);void this.task(async()=>{const data=await this.get<{results:any[]}>('/photos?page_size=100');if(generation!==this.generation)return;this.photos=data.results;this.mine=this.photos.filter(p=>p.photographer_id===this.account?.id);if(this.section==='galleries'&&this.account?.role==='photographer'){const studio=await this.get<{photos:any[]}>('/photographer');this.mine=studio.photos.filter(p=>p.status!=='rejected');}if(this.section==='auctions')this.auctions=await this.get<any[]>('/creative/auctions');if(this.section==='galleries'&&this.account)this.galleries=await this.get<any[]>('/creative/galleries');if(this.section==='copyright'&&this.account?.role==='photographer')this.monitor=await this.get('/creative/copyright');if(this.section==='messages'&&this.account){this.people=await this.get<any[]>('/creative/contacts');await this.refreshMessages();if(generation===this.generation)this.timer=setInterval(()=>{void this.refreshMessages().catch(()=>{});},1500);}if(this.section==='community')this.posts=await this.get<any[]>('/creative/posts');if(this.section==='requests'&&this.account)this.requests=await this.get<any[]>('/creative/requests');if(this.section==='insights')this.signals=await this.get<any[]>('/creative/demand');});}
 ngOnDestroy(){this.active=false;clearInterval(this.timer);}
 choose(event:Event){this.file=(event.target as HTMLInputElement).files?.[0]||null;}
 inspect(){if(!this.file)return;void this.task(async()=>{const f=new FormData();f.append('image',this.file!);this.provenance=await this.post('/creative/authenticity',f);});}
 enhance(){if(!this.file)return;void this.task(async()=>{const f=new FormData();f.append('image',this.file!);f.append('mode',this.mode);this.result=await this.post('/creative/enhance',f);});}
 ask(){void this.task(async()=>{this.answer=await this.post('/creative/assistant',{query:this.query,budget:this.budget,color:this.color});});}
 check(){if(!this.file)return;void this.task(async()=>{const f=new FormData();f.append('image',this.file!);f.append('source_url',this.source);this.monitor=await this.post('/creative/copyright',f);});}
 createAuction(){void this.task(async()=>{await this.post('/creative/auctions',{photo:this.photo,minimum:this.minimum,hours:this.hours});this.auctions=await this.get<any[]>('/creative/auctions');this.notice='Auction created.';});}
 bidOn(id:number){void this.task(async()=>{await this.post('/creative/auctions/'+id,{amount:this.bid[id]});this.auctions=await this.get<any[]>('/creative/auctions');this.notice='Bid recorded.';});}
 closeAuction(id:number){void this.task(async()=>{await this.post('/creative/auctions/'+id,{action:'close'});this.auctions=await this.get<any[]>('/creative/auctions');});}
 choosePhoto(id:number,event:Event){if((event.target as HTMLInputElement).checked)this.selected=[...this.selected,id];else this.selected=this.selected.filter(x=>x!==id);}
 createGallery(){void this.task(async()=>{await this.post('/creative/galleries',{title:this.title,email:this.email,photos:this.selected});this.galleries=await this.get<any[]>('/creative/galleries');this.notice='Gallery shared.';});}
 revoke(id:number){void this.task(async()=>{await firstValueFrom(this.http.delete('/api/creative/galleries/'+id));this.galleries=await this.get<any[]>('/creative/galleries');});}
 async refreshMessages(){const peer=this.peer;const data=await this.get<any>('/creative/messages'+(peer?'?peer='+peer:''));if(!this.active||peer!==this.peer)return;this.contacts=data.contacts;this.threads=data.thread;this.cd.detectChanges();}
 selectPeer(id:number){this.peer=id;this.threads=[];void this.task(()=>this.refreshMessages());}
 send(){void this.task(async()=>{await this.post('/creative/messages',{recipient:this.peer,body:this.body});this.body='';await this.refreshMessages();});}
 createPost(){void this.task(async()=>{this.posts=await this.post<any[]>('/creative/posts',{kind:this.kind,title:this.title,body:this.details});this.title='';this.details='';});}
 join(id:number){void this.task(async()=>{await this.post('/creative/posts/'+id+'/join',{});this.posts=await this.get<any[]>('/creative/posts');});}
 request(){void this.task(async()=>{this.requests=await this.post<any[]>('/creative/requests',{kind:this.requestKind,photo:this.photo||null,details:this.details});this.details='';this.notice='Request submitted.';});}
}


