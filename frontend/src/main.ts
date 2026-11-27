import { provideHttpClient } from '@angular/common/http';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { Catalog } from './catalog';
import { AccountPage } from './account';

bootstrapApplication(App, {
  providers: [provideHttpClient(), provideRouter([
    { path: '', component: Catalog },
    { path: 'cuenta', component: AccountPage },
    { path: '**', redirectTo: '' },
  ])],
}).catch(error => console.error(error));
