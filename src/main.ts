import 'zone.js';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { AppComponent } from './app.component';
import { apiInterceptor } from './api-client';
bootstrapApplication(AppComponent,{providers:[provideHttpClient(withInterceptors([apiInterceptor]))]}).catch(console.error);
if('serviceWorker' in navigator)window.addEventListener('load',()=>void navigator.serviceWorker.register('/sw.js').catch(console.warn));
