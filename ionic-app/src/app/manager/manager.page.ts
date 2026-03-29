import { Component } from '@angular/core';
import { Router } from '@angular/router';
import {
  IonHeader,
  IonToolbar,
  IonButtons,
  IonButton,
  IonContent,
  IonGrid,
  IonRow,
  IonCol,
  IonCard,
  IonCardContent,
  IonIcon,
  IonProgressBar,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  barChartOutline,
  chevronForwardOutline,
} from 'ionicons/icons';

@Component({
  selector: 'app-manager',
  templateUrl: 'manager.page.html',
  styleUrls: ['manager.page.scss'],
  standalone: true,
  imports: [
    IonHeader,
    IonToolbar,
    IonButtons,
    IonButton,
    IonContent,
    IonGrid,
    IonRow,
    IonCol,
    IonCard,
    IonCardContent,
    IonIcon,
    IonProgressBar,
  ],
})
export class ManagerPage {
  constructor(private router: Router) {
    addIcons({ barChartOutline, chevronForwardOutline });
  }

  openAuto(): void {
    this.router.navigateByUrl('/auto');
  }
}
