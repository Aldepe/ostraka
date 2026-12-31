import type { Routes } from '@angular/router';
import { Album } from './features/album/album';
import { Challenge } from './features/challenge/challenge';
import { Collage } from './features/collage/collage';
import { Counter } from './features/counter/counter';
import { Enter } from './features/enter/enter';
import { Install } from './features/enter/install';
import { Menu } from './features/menu/menu';
import { NotFound } from './features/not-found/not-found';
import { Vote } from './features/vote/vote';
import { Workshop } from './features/workshop/workshop';
import { You } from './features/you/you';

export const routes: Routes = [
  { path: '', pathMatch: 'full', component: Menu, title: 'Menú' },
  { path: 'reto/:id', component: Challenge, title: 'El reto' },
  { path: 'contador', component: Counter, title: 'El contador' },
  { path: 'album', component: Album, title: 'Álbum' },
  { path: 'collage', component: Collage, title: 'Collage final' },
  { path: 'votar/:id', component: Vote, title: 'Votar' },
  { path: 'entrar', component: Enter, title: 'Entrar' },
  { path: 'entrar/:secret', component: Enter, title: 'Entrar' },
  { path: 'instalar', component: Install, title: 'Ponla en tu móvil' },
  { path: 'yo', component: You, title: 'Lo tuyo' },
  { path: 'taller', component: Workshop, title: 'El taller' },
  { path: '**', component: NotFound, title: 'Aquí no hay nada' },
];
