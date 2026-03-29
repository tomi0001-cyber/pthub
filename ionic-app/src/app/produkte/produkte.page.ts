import { Component } from '@angular/core';
import {
  IonHeader,
  IonToolbar,
  IonTitle,
  IonButtons,
  IonContent,
  IonCard,
  IonCardContent,
  IonButton,
  IonIcon,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { flashOutline, leafOutline, homeOutline, carOutline } from 'ionicons/icons';

@Component({
  selector: 'app-produkte',
  templateUrl: 'produkte.page.html',
  styleUrls: ['produkte.page.scss'],
  standalone: true,
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonContent,
    IonCard,
    IonCardContent,
    IonButton,
    IonIcon,
  ],
})
export class ProduktePage {
  constructor() {
    addIcons({ flashOutline, leafOutline, homeOutline, carOutline });
  }
}
