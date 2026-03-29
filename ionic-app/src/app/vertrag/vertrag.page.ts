import { Component } from '@angular/core';
import {
  IonHeader,
  IonToolbar,
  IonButtons,
  IonContent,
  IonGrid,
  IonRow,
  IonCol,
  IonCard,
  IonCardContent,
  IonButton,
  IonIcon,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { informationCircleOutline, arrowUpOutline } from 'ionicons/icons';

@Component({
  selector: 'app-vertrag',
  templateUrl: 'vertrag.page.html',
  styleUrls: ['vertrag.page.scss'],
  standalone: true,
  imports: [
    IonHeader,
    IonToolbar,
    IonButtons,
    IonContent,
    IonGrid,
    IonRow,
    IonCol,
    IonCard,
    IonCardContent,
    IonButton,
    IonIcon,
  ],
})
export class VertragPage {
  constructor() {
    addIcons({ informationCircleOutline, arrowUpOutline });
  }
}
