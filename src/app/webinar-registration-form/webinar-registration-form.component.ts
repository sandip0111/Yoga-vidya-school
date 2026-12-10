import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import {
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { WebapiService } from '../webapi.service';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { s3Bucket } from '../enum/s3Bucket';

@Component({
  selector: 'app-webinar-registration-form',
  standalone: true,
  imports: [FormsModule, ReactiveFormsModule, CommonModule],
  templateUrl: './webinar-registration-form.component.html',
  styleUrl: './webinar-registration-form.component.css',
})
export class WebinarRegistrationFormComponent implements OnInit {
  private readonly webinarDateValue = '2026-12-20';

  registrationForm: FormGroup;
  submitted = false;
  isSubmitting = false;
  registrationSuccess = false;
  imgSlug: string | undefined;
  s3Bucket = s3Bucket;

  constructor(
    private fb: FormBuilder,
    private webapiService: WebapiService,
    private toastr: ToastrService,
    private spinner: NgxSpinnerService
  ) {
    this.registrationForm = this.fb.group({
      name: ['', [Validators.required, Validators.pattern(/\S/)]],
      email: ['', [Validators.required, Validators.email]],
      webinarDate: [this.webinarDateValue],
    });
  }

  ngOnInit(): void {
    this.imgSlug = this.s3Bucket.freeWebinnarHero;
  }

  scrollToRegisterForm(event?: Event): void {
    if (event) {
      event.preventDefault();
    }
    if (typeof document === 'undefined') {
      return;
    }
    const formElement = document.getElementById('register-form');
    if (formElement) {
      formElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  onSubmit(): void {
    this.submitted = true;
    this.registrationSuccess = false;

    const nameControl = this.registrationForm.get('name');
    const emailControl = this.registrationForm.get('email');

    if (nameControl?.value && typeof nameControl.value === 'string') {
      nameControl.setValue(nameControl.value.trim(), { emitEvent: false });
    }
    if (emailControl?.value && typeof emailControl.value === 'string') {
      emailControl.setValue(emailControl.value.trim().toLowerCase(), {
        emitEvent: false,
      });
    }

    if (this.registrationForm.valid && !this.isSubmitting) {
      this.isSubmitting = true;
      this.spinner.show();
      this.webapiService
        .registerWebinarUser(this.registrationForm.value)
        .subscribe({
          next: (res: any) => {
            this.toastr.success(
              res?.message || 'Successfully enrolled for the free webinar!',
              'Success'
            );
            this.registrationSuccess = true;
            this.isSubmitting = false;
            this.spinner.hide();
            this.submitted = false;
            this.registrationForm.reset({
              name: '',
              email: '',
              webinarDate: this.webinarDateValue,
            });
          },
          error: (error) => {
            this.toastr.error(
              error?.error?.message ||
                'Unable to complete registration. Please try again.',
              'Registration Error'
            );
            this.isSubmitting = false;
            this.spinner.hide();
          },
        });
    }
  }
}
