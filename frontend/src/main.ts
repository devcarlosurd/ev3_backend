import { provideHttpClient } from '@angular/common/http';
import { inject } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { CanActivateFn, Router, provideRouter } from '@angular/router';
import { App } from './app';
import { Catalog } from './catalog';
import { AccountPage } from './account';
import { Activity } from './activity';
import { Api } from './api';
import { PublicationEditor } from './publication-editor';
import { PublicationPage } from './publication-page';

const signedIn: CanActivateFn = () => inject(Api).session() ? true : inject(Router).parseUrl('/cuenta');

bootstrapApplication(App, {
  providers: [provideHttpClient(), provideRouter([
    { path: '', component: Catalog },
    { path: 'cuenta', component: AccountPage },
    { path: 'actividad', component: Activity, canActivate: [signedIn] },
    { path: 'publicaciones/nueva', component: PublicationEditor, canActivate: [signedIn] },
    { path: 'publicaciones/:id/editar', component: PublicationEditor, canActivate: [signedIn] },
    { path: 'publicaciones/:id', component: PublicationPage },
    { path: '**', redirectTo: '' },
  ])],
}).catch(error => console.error(error));
