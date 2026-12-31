import type { Routes } from '@angular/router';
import { Album } from './features/album/album';
import { Collage } from './features/collage/collage';
import { Counter } from './features/counter/counter';
import { Ask } from './features/enter/ask';
import { Enter } from './features/enter/enter';
import { Install } from './features/enter/install';
import { Home } from './features/home/home';
import { NotFound } from './features/not-found/not-found';
import { Day } from './features/play/day';
import { Quest } from './features/play/quest';
import { Series } from './features/play/series';
import { Solve } from './features/solve/solve';
import { Workshop } from './features/workshop/workshop';
import { You } from './features/you/you';

export const routes: Routes = [
  { path: '', pathMatch: 'full', component: Home, title: 'Menú' },
  { path: 'dia/:n', component: Day, title: 'Juego del día' },
  { path: 'serie/:key', component: Series, title: 'La foto' },
  { path: 'reto/:id', component: Quest, title: 'El reto' },
  { path: 'contador', component: Counter, title: 'El contador' },
  { path: 'album', component: Album, title: 'Álbum' },
  { path: 'collage', component: Collage, title: 'Collage final' },
  { path: 'resolver/:id', component: Solve, title: 'Resolver' },
  { path: 'entrar', component: Enter, title: 'Entrar' },
  { path: 'entrar/:secret', component: Enter, title: 'Entrar' },
  { path: 'instalar', component: Install, title: 'Ponla en tu móvil' },
  { path: 'avisos', component: Ask, title: 'Avisos' },
  { path: 'yo', component: You, title: 'Lo tuyo' },
  { path: 'taller', component: Workshop, title: 'El taller' },
  { path: '**', component: NotFound, title: 'Aquí no hay nada' },
];
