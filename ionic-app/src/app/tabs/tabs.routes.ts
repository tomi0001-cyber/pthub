import { Routes } from '@angular/router';
import { TabsPage } from './tabs.page';

export const routes: Routes = [
  {
    path: '',
    component: TabsPage,
    children: [
      {
        path: 'vertrag',
        loadComponent: () =>
          import('../vertrag/vertrag.page').then((m) => m.VertragPage),
      },
      {
        path: 'manager',
        loadComponent: () =>
          import('../manager/manager.page').then((m) => m.ManagerPage),
      },
      {
        path: 'produkte',
        loadComponent: () =>
          import('../produkte/produkte.page').then((m) => m.ProduktePage),
      },
      {
        path: '',
        redirectTo: '/tabs/manager',
        pathMatch: 'full',
      },
    ],
  },
];
