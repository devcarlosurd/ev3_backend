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

// Envía a Mi cuenta si no hay sesión guardada.
const signedIn: CanActivateFn = () => inject(Api).session() ? true : inject(Router).parseUrl('/cuenta');

// Inicia el componente raíz y habilita HTTP y navegación.
bootstrapApplication(App, {
  providers: [provideHttpClient(), provideRouter([
    { path: '', component: Catalog },
    { path: 'cuenta', component: AccountPage },
    // Las pantallas de actividad y edición requieren sesión.
    { path: 'actividad', component: Activity, canActivate: [signedIn] },
    // La ruta fija nueva se evalúa antes de la ruta con ID.
    { path: 'publicaciones/nueva', component: PublicationEditor, canActivate: [signedIn] },
    { path: 'publicaciones/:id/editar', component: PublicationEditor, canActivate: [signedIn] },
    { path: 'publicaciones/:id', component: PublicationPage },
    // Una URL desconocida vuelve al catálogo.
    { path: '**', redirectTo: '' },
  ])],
}).catch(error => console.error(error));
