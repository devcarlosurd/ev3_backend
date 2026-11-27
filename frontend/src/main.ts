import { provideHttpClient } from '@angular/common/http';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { Catalog } from './catalog';

bootstrapApplication(App, {
  providers: [provideHttpClient(), provideRouter([{ path: '', component: Catalog }, { path: '**', redirectTo: '' }])],
}).catch(error => console.error(error));
