import { Component, Input, OnChanges, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

interface DiscoveryPhoto {id:number;title:string;description:string;price:string;preview:string;thumbnail?:string;photographer:string;category:string;latitude:number|null;longitude:number|null;location_name:string;location_kind:string;similarity?:number}
interface ComparePhoto {id:number;title:string;description:string;price:string;preview:string;thumbnail?:string;photographer:string;category:string}
interface Country {name:string;d:string}
interface ComparePage {count:number;next:string|null;results:ComparePhoto[];selected?:ComparePhoto|null}

@Component({selector:'app-discovery',standalone:true,imports:[CommonModule,FormsModule],templateUrl:'./discovery.component.html',styleUrl:'./hub.css'})
export class DiscoveryComponent implements OnChanges,OnDestroy {
  @Input() section='reverse';@Input() account:{id:number;role:string}|null=null;@Input() photoId='';
  loading=false;error='';message='';reference:File|null=null;referenceUrl='';results:DiscoveryPhoto[]=[];countries:Country[]=[];mapPhotos:DiscoveryPhoto[]=[];selected:DiscoveryPhoto|null=null;
  recommendations:DiscoveryPhoto[]=[];recent:DiscoveryPhoto[]=[];reason='';personalized=false;catalog:ComparePhoto[]=[];compareA=0;compareB=0;comparePhotoA:ComparePhoto|null=null;comparePhotoB:ComparePhoto|null=null;compareResults:ComparePhoto[]=[];compareQueryA='';compareQueryB='';compareOpenSide:'a'|'b'|null=null;comparePage=1;compareHasNext=false;compareSearching=false;compareLoadingMore=false;slider=50;
  private compareDebounce?:ReturnType<typeof setTimeout>;private compareSearchVersion=0;private compareCache=new Map<string,ComparePage>();private compareDefaultResults:ComparePhoto[]=[];private compareDefaultHasNext=false;
  zoom=1;centerX=500;centerY=250;
  constructor(private http:HttpClient,private cdr:ChangeDetectorRef){}
  async ngOnChanges(){await this.load();}
  ngOnDestroy(){if(this.referenceUrl)URL.revokeObjectURL(this.referenceUrl);}
  get<T>(url:string,params?:HttpParams){return firstValueFrom(this.http.get<T>(url,{params}));}
  async task(work:()=>Promise<void>){this.error='';this.message='';this.loading=true;try{await work();}catch(e:any){this.error=typeof e?.error==='object'?Object.values(e.error).flat().join(' · '):'Unable to complete this request.';}finally{this.loading=false;this.cdr.detectChanges();}}
  async load(){await this.task(async()=>{
    if(this.section==='map'){const [countries,photos]=await Promise.all([this.get<Country[]>('/maps/world-paths.json'),this.get<DiscoveryPhoto[]>('/api/discovery/map')]);this.countries=countries;this.mapPhotos=photos;this.selected=photos[0]||null;}
    if(this.section==='recommendations'){const r=await this.get<{results:DiscoveryPhoto[];reason:string;personalized:boolean}>('/api/discovery/recommendations');this.recommendations=r.results;this.reason=r.reason;this.personalized=r.personalized;this.recent=this.account?await this.get<DiscoveryPhoto[]>('/api/discovery/recent'):[];}
    if(this.section==='compare'){let params=new HttpParams().set('page','1').set('mode','keyword').set('compact','1');if(this.photoId)params=params.set('selected',this.photoId);const data=await this.get<ComparePage>('/api/photos',params);this.catalog=data.results;this.compareDefaultResults=data.results;this.compareResults=data.results;this.compareHasNext=!!data.next;this.compareDefaultHasNext=!!data.next;const requested=Number(this.photoId);const selected=data.selected||this.catalog.find(p=>p.id===requested);this.compareA=selected?.id||this.catalog[0]?.id||0;if(selected&&!this.catalog.some(p=>p.id===selected.id))this.catalog=[selected,...this.catalog];this.compareB=this.catalog.find(p=>p.id!==this.compareA)?.id||0;this.syncComparisonPhotos();}
  });}
  openComparePicker(side:'a'|'b'){clearTimeout(this.compareDebounce);this.compareSearchVersion++;this.compareSearching=false;this.compareLoadingMore=false;this.compareOpenSide=side;if(side==='a')this.compareQueryA='';else this.compareQueryB='';this.compareResults=this.compareDefaultResults;this.comparePage=1;this.compareHasNext=this.compareDefaultHasNext;}
  searchCompare(side:'a'|'b',event:Event){const query=(event.target as HTMLInputElement).value.trim();if(side==='a')this.compareQueryA=query;else this.compareQueryB=query;this.compareOpenSide=side;clearTimeout(this.compareDebounce);const version=++this.compareSearchVersion;if(query.length<2){this.compareResults=query?[]:this.compareDefaultResults;this.comparePage=1;this.compareHasNext=query?false:this.compareDefaultHasNext;this.compareSearching=false;return;}this.compareResults=[];this.compareHasNext=false;this.compareSearching=true;this.compareDebounce=setTimeout(()=>void this.fetchCompareResults(query,1,version),300);}
  private async fetchCompareResults(query:string,page:number,version:number,append=false){const cacheKey=query.toLocaleLowerCase()+'|'+page;const cached=this.compareCache.get(cacheKey);try{const data=cached||await this.get<ComparePage>('/api/photos',new HttpParams().set('q',query).set('mode','keyword').set('compact','1').set('page',String(page)));if(!cached){this.compareCache.set(cacheKey,data);if(this.compareCache.size>30)this.compareCache.delete(this.compareCache.keys().next().value!);}if(version!==this.compareSearchVersion)return;this.compareResults=append?[...this.compareResults,...data.results]:data.results;this.comparePage=page;this.compareHasNext=!!data.next;}catch(e:any){if(version===this.compareSearchVersion)this.error=typeof e?.error==='object'?'Photo search failed. Try again.':'Unable to search photographs.';}finally{if(version===this.compareSearchVersion){this.compareSearching=false;this.compareLoadingMore=false;this.cdr.detectChanges();}}}
  loadMoreCompare(){const query=(this.compareOpenSide==='a'?this.compareQueryA:this.compareQueryB).trim();if(!this.compareHasNext||this.compareSearching||this.compareLoadingMore)return;this.compareLoadingMore=true;void this.fetchCompareResults(query, this.comparePage+1,this.compareSearchVersion,true);}
  chooseComparePhoto(photo:ComparePhoto){const side=this.compareOpenSide;if(side==='a'){this.compareA=photo.id;this.compareQueryA='';}else if(side==='b'){this.compareB=photo.id;this.compareQueryB='';}if(!this.catalog.some(p=>p.id===photo.id))this.catalog=[photo,...this.catalog];this.syncComparisonPhotos();this.compareOpenSide=null;}
  setComparePhoto(side:'a'|'b',id:number){if(side==='a')this.compareA=Number(id);else this.compareB=Number(id);this.syncComparisonPhotos();}
  private syncComparisonPhotos(){this.comparePhotoA=this.catalog.find(p=>p.id===this.compareA)||null;this.comparePhotoB=this.catalog.find(p=>p.id===this.compareB)||null;}
  updateComparison(event:Event,frame:HTMLElement){this.slider=Number((event.target as HTMLInputElement).value);frame.style.setProperty('--split',this.slider+'%');}
  chooseFile(event:Event){if(this.referenceUrl)URL.revokeObjectURL(this.referenceUrl);this.reference=(event.target as HTMLInputElement).files?.[0]||null;this.referenceUrl=this.reference?URL.createObjectURL(this.reference):'';this.results=[];this.cdr.detectChanges();}
  async reverse(){await this.task(async()=>{if(!this.reference){this.error='Choose a reference photograph.';return;}const form=new FormData();form.append('image',this.reference);const result=await firstValueFrom(this.http.post<{results:DiscoveryPhoto[];method:string}>('/api/discovery/reverse',form));this.results=result.results;this.message=result.method;});}
  async demoReverse(){await this.task(async()=>{const data=await this.get<{results:DiscoveryPhoto[]}>('/api/photos');if(!data.results.length)return;const photo=data.results[0];const blob=await firstValueFrom(this.http.get(photo.preview,{responseType:'blob'}));if(this.referenceUrl)URL.revokeObjectURL(this.referenceUrl);this.reference=new File([blob],'sample-reference.jpg',{type:'image/jpeg'});this.referenceUrl=URL.createObjectURL(this.reference);});await this.reverse();}
  get viewBox(){const w=1000/this.zoom,h=500/this.zoom;return [this.centerX-w/2,this.centerY-h/2,w,h].join(' ');}
  mapX(p:DiscoveryPhoto){return ((p.longitude||0)+180)*1000/360;}
  mapY(p:DiscoveryPhoto){return (90-(p.latitude||0))*500/180;}
  selectPin(p:DiscoveryPhoto){this.selected=p;this.cdr.detectChanges();}
  zoomBy(factor:number){this.zoom=Math.max(1,Math.min(8,this.zoom*factor));this.clampMap();}
  pan(dx:number,dy:number){this.centerX+=dx/this.zoom;this.centerY+=dy/this.zoom;this.clampMap();}
  clampMap(){const w=1000/this.zoom,h=500/this.zoom;this.centerX=Math.min(1000-w/2,Math.max(w/2,this.centerX));this.centerY=Math.min(500-h/2,Math.max(h/2,this.centerY));this.cdr.detectChanges();}
  focusSelected(){if(!this.selected)return;this.zoom=3;this.centerX=this.mapX(this.selected);this.centerY=this.mapY(this.selected);this.clampMap();}
  resetMap(){this.zoom=1;this.centerX=500;this.centerY=250;this.cdr.detectChanges();}
  async clearRecent(){await this.task(async()=>{await firstValueFrom(this.http.delete('/api/discovery/recent'));this.recent=[];const r=await this.get<{results:DiscoveryPhoto[];reason:string;personalized:boolean}>('/api/discovery/recommendations');this.recommendations=r.results;this.reason=r.reason;this.personalized=r.personalized;});}
  money(value:string){return Number(value).toLocaleString('en-IN',{style:'currency',currency:'INR'});}
}
