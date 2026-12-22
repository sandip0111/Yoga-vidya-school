import { Component, OnInit } from '@angular/core';
import { s3Bucket } from '../enum/s3Bucket';

@Component({
  selector: 'app-webinar-registration-form',
  standalone: true,
  imports: [],
  templateUrl: './webinar-registration-form.component.html',
  styleUrl: './webinar-registration-form.component.css',
})
export class WebinarRegistrationFormComponent implements OnInit {
  readonly recordingUrl =
    'https://www.youtube.com/live/t86Z-UqV-0s?si=2QgHpY8Wv0110Yfk';

  imgSlug: string | undefined;
  s3Bucket = s3Bucket;

  ngOnInit(): void {
    this.imgSlug = this.s3Bucket.freeWebinnarHero;
  }
}
