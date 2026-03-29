import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  IonHeader,
  IonToolbar,
  IonButtons,
  IonBackButton,
  IonButton,
  IonContent,
  IonCard,
  IonCardContent,
  IonSegment,
  IonSegmentButton,
  IonLabel,
  IonList,
  IonItem,
  IonIcon,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  barChartOutline,
  informationCircleOutline,
  timeOutline,
  sunnyOutline,
  flashOutline,
  createOutline,
  flagOutline,
  playOutline,
} from 'ionicons/icons';

@Component({
  selector: 'app-auto',
  templateUrl: 'auto.page.html',
  styleUrls: ['auto.page.scss'],
  standalone: true,
  imports: [
    FormsModule,
    IonHeader,
    IonToolbar,
    IonButtons,
    IonBackButton,
    IonButton,
    IonContent,
    IonCard,
    IonCardContent,
    IonSegment,
    IonSegmentButton,
    IonLabel,
    IonList,
    IonItem,
    IonIcon,
  ],
})
export class AutoPage {
  selectedMode = 'smart';

  constructor() {
    addIcons({
      barChartOutline,
      informationCircleOutline,
      timeOutline,
      sunnyOutline,
      flashOutline,
      createOutline,
      flagOutline,
      playOutline,
    });
  }

  startSmartCharging(): void {
    // Trigger smart charging – hook up to real API
    console.log('Smartes Laden gestartet, Modus:', this.selectedMode);
  }
}
