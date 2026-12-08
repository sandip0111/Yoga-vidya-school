import {
  Component,
  Renderer2,
  Inject,
  ViewChild,
  DOCUMENT,
  ElementRef,
  HostListener,
} from '@angular/core';

import { WebapiService } from '../webapi.service';
import { Router, ActivatedRoute } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { NgxSpinnerService } from 'ngx-spinner';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { PixelTrackingService } from '../services/pixel-tracking.service';
import {
  NgxIntlTelInputComponent,
  NgxIntlTelInputModule,
} from 'ngx-intl-tel-input';
import { SearchCountryField } from 'ngx-intl-tel-input';
import { CountryISO } from 'ngx-intl-tel-input';
import { paymentkey, PaymentType, stripePaymentKey } from '../enum/payment';
import {
  checkoutModel,
  dropdownModel,
  PhoneNumberData,
  PranayamaCertificationSignupModel,
  paypalPayModel,
  razorPayModel,
  SignupDataModel,
  stripePayModel,
  swaraDataModel,
  swaraRazorModel,
  swaraStripeModel,
  TwoHundredTTCSignupModel,
  personalGuidanceBookedSlotDto,
} from '../models/checkout';
import { localstorageKey } from '../enum/localstorage';
import { routeEnum } from '../enum/routes';
import { twoHundredTTCModel } from '../enum/details';
import {
  feesDto,
  feesInfoDto,
} from '../course/rishikesh/pricing/pricing.component';
import { s3Bucket } from '../enum/s3Bucket';
import { PersonalGuidanceType } from '../enum/course';

declare var Razorpay: any;
import { SeoService } from '../services/seo.service';

@Component({
  selector: 'app-checkout',
  standalone: true,
  imports: [CommonModule, FormsModule, NgxIntlTelInputModule],
  templateUrl: './checkout.component.html',
  styleUrl: './checkout.component.css',
})
export class CheckoutComponent {
  checkData: checkoutModel = new checkoutModel();
  minimumAppointmentDate: string = this.getTodayDate();
  timeSlots = this.createTimeSlots();
  isCalendarOpen: boolean = false;
  calendarViewDate: Date = this.getStartOfDay(new Date());
  readonly calendarWeekdays: string[] = [
    'Sun',
    'Mon',
    'Tue',
    'Wed',
    'Thu',
    'Fri',
    'Sat',
  ];
  readonly calendarMonths: string[] = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];
  readonly calendarYears: number[] = this.createCalendarYears();
  oldStudent: boolean = false;
  slug: string = '';
  price: string = '';
  courseList: courseListDto = new courseListDto();
  paymentHandler: any = null;
  stripeCounter: boolean = false;
  ccCounter: boolean = false;
  pranicDuration: string | null | undefined;
  pranicDate: Date | null | undefined;
  formattedPranicDate: string | null | undefined;
  phoneError: string = '';
  amount: number = 0;
  CountryISO = CountryISO;
  emailSuggestion: string | null = null;
  currency: string = 'USD';
  @ViewChild('phoneRef', { static: false }) phoneRef!: NgxIntlTelInputComponent;
  searchFields = [
    SearchCountryField.Name,
    SearchCountryField.DialCode,
    SearchCountryField.Iso2,
  ];
  currencyOptions: string[] = [];
  firstInstAmnt: number = 0;
  secondInstAmnt: number = 0;
  routeEnum = routeEnum;
  isInstallment: boolean = false;
  paymentId: string | null = '';
  originalDueAmount: number = 0;
  originalCurrency: string = '';
  roomList: dropdownModel[] = [];
  isSpecialDiscount: boolean = false;
  actualAmount: number = 0;
  feesData: feeInfoDto[] = [];
  selectedMonth: string | null = null;
  s3bucket = s3Bucket;
  isDiscountPlan: boolean = false;
  // Hardcoded prices for ?plan=discount on 200TTC slug
  private readonly discountPlanPrices: Record<string, number> = {
    INR: 89000,
    USD: 999,
  };
  // ?plan=previous-student on Pranic Purification I: 50% off for returning students
  isPranicPrevStudentPlan: boolean = false;
  private readonly pranicPrevStudentPrices: Record<string, number> = {
    USD: 72,
    INR: 4999,
  };
  get isPranicPrevStudentPricing(): boolean {
    return (
      this.isPranicPrevStudentPlan &&
      this.slug === routeEnum.pranicPurificationI
    );
  }
  private readonly PAYPAL_CURRENCY = PaymentType.usdCur as const;
  get is30PercentBooking(): boolean {
    return +this.checkData.package === 3 || +this.checkData.package === 4;
  }
  get show30PercentDepositSection(): boolean {
    const allowedSlugs = [
      routeEnum.rishikesh100,
      routeEnum.rishkesh200,
      routeEnum.rishikesh300,
      routeEnum.bali100,
      routeEnum.bali200,
      routeEnum.bali300,
      routeEnum['200TTC'],
      routeEnum.pranayamaCertification,
      routeEnum.retreats,
      routeEnum.rishikeshRetreat,
      routeEnum.mysore100,
      routeEnum.mysore200,
    ];
    return allowedSlugs.includes(this.slug as any);
  }
  get depositFeesData(): feeInfoDto[] {
    if (this.slug === routeEnum.retreats) {
      return this.feesData.filter((item) =>
        item.title.toLowerCase().includes('single'),
      );
    }
    return this.feesData;
  }
  getDepositPrice(amount: number): number {
    if (
      this.slug === routeEnum.rishikeshRetreat ||
      this.slug === routeEnum.retreats
    ) {
      return Math.floor(amount * 0.3);
    }
    return Math.round(amount * 0.3);
  }
  get showPaypalButton(): boolean {
    return (
      this.slug === routeEnum['200TTC'] ||
      this.slug === routeEnum.retreats ||
      this.slug === routeEnum.rishikeshRetreat ||
      this.slug === routeEnum.rishikesh100 ||
      this.slug === routeEnum.rishkesh200 ||
      this.slug === routeEnum.rishikesh300 ||
      this.slug === routeEnum.bali100 ||
      this.slug === routeEnum.bali200 ||
      this.slug === routeEnum.bali300 ||
      this.slug === routeEnum.pg ||
      this.slug === routeEnum.pranOnlinePranaArambh ||
      this.slug === routeEnum.pranayamaCertification ||
      this.slug === routeEnum.sa ||
      this.slug === routeEnum.pranicPurification ||
      this.slug === routeEnum.pranicPurificationI ||
      this.slug === routeEnum.pranicPurificationII ||
      this.slug == routeEnum.mysore100 ||
      this.slug == routeEnum.mysore200
    );
  }
  get canUsePaypal(): boolean {
    return (
      (this.checkData.currency || '').toUpperCase() === this.PAYPAL_CURRENCY
    );
  }
  pgId: number = 0;
  isMonthDropdownOpen: boolean = false;
  isYearDropdownOpen: boolean = false;
  isTimeDropdownOpen: boolean = false;
  allTimeSlots: personalGuidanceBookedSlotDto[] = [];
  constructor(
    private webapiService: WebapiService,
    private _activatedRoute: ActivatedRoute,
    private router: Router,
    private title: Title,
    private spinner: NgxSpinnerService,
    @Inject(DOCUMENT) private _document: Document,
    private _renderer2: Renderer2,
    private pixelTracking: PixelTrackingService,
    private elementRef: ElementRef,
    private seoService: SeoService,
  ) {
    this._activatedRoute.params.subscribe((params) => {
      this.slug = params['id'];
    });
    this._activatedRoute.queryParams.subscribe((params) => {
      if (params['hash'] === 'abcdef1234567890') {
        this.isSpecialDiscount = true;
      }
      if (params['month']) {
        this.selectedMonth = params['month'];
      }
      if (params['plan'] === 'discount') {
        this.isDiscountPlan = false;
      }
      if (params['plan'] === 'previous-student') {
        this.isPranicPrevStudentPlan = true;
      }
    });
    this.paymentId = this._activatedRoute.snapshot.queryParamMap.get('id');
    if (this.slug == routeEnum.pg) {
      const id = this._activatedRoute.snapshot.queryParamMap.get('type');
      this.pgId = id ? +id : 0;
    }
  }
  ngOnInit(): void {
    this.seoService.setNoIndex('Checkout');
    this.spinner.show();
    const isBrowser =
      typeof window !== 'undefined' && typeof document !== 'undefined';
    this.getRoomListOption(this.slug);
    if (isBrowser) {
      this.scrollToTop();
      this.trackCheckoutPageView();
      setTimeout(() => {
        this.invokeStripe();
        this.loadRazorpayScript();
        if (
          this.slug === routeEnum.pranicPurification ||
          this.slug === routeEnum.pranicPurificationI
        ) {
          const storedDateStr = sessionStorage.getItem('pranicDate');
          if (storedDateStr) {
            this.pranicDate = new Date(storedDateStr);
            this.formattedPranicDate = this.pranicDate.toDateString();
          }
          this.pranicDuration = sessionStorage.getItem('pranicDuration');
          if (!this.pranicDate) {
            const date = new Date('2027-01-07');
            this.pranicDate = date;
            this.pranicDuration = '7PM to 8PM (IST)';
            sessionStorage.setItem('pranicDate', date.toISOString());
            sessionStorage.setItem('pranicDuration', this.pranicDuration);
          }
        }
      }, 1000);
    }
    this.getCourseBySlug(this.slug);
    if (this.paymentId) {
      this.getPaymentDetailsById();
    }
    if (this.slug == routeEnum.pg) {
      this.webapiService.getAllBookedSlotPg().subscribe({
        next: (res) => {
          this.allTimeSlots = res;
          this.updateDisabledTimeSlots();
        },
        error: (error) => {},
      });
    }
  }
  scrollToTop(): void {
    if (typeof window === 'undefined') {
      return;
    }
    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
  }
  onPaypalClick(): void {
    if (this.showPaypalButton) {
      this.checkoutData(this.checkData, 'paypal');
    }
  }
  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.isCalendarOpen && !this.isTimeDropdownOpen) return;
    const target = event.target as HTMLElement;
    if (!target || !document.body.contains(target)) return;

    const calendarWrapper = this.elementRef.nativeElement.querySelector(
      '.custom-calendar-wrapper',
    );
    if (calendarWrapper && !calendarWrapper.contains(target)) {
      this.isCalendarOpen = false;
      this.isMonthDropdownOpen = false;
      this.isYearDropdownOpen = false;
    }

    const timeWrapper = this.elementRef.nativeElement.querySelector(
      '.custom-time-wrapper',
    );
    if (timeWrapper && !timeWrapper.contains(target)) {
      this.isTimeDropdownOpen = false;
    }
  }

  toggleMonthDropdown(event?: Event): void {
    if (event) event.stopPropagation();
    this.isMonthDropdownOpen = !this.isMonthDropdownOpen;
    this.isYearDropdownOpen = false;
    this.isTimeDropdownOpen = false;
    if (this.isMonthDropdownOpen) {
      setTimeout(
        () => this.scrollToActiveDropdownItem('.month-dropdown-menu'),
        0,
      );
    }
  }

  toggleYearDropdown(event?: Event): void {
    if (event) event.stopPropagation();
    this.isYearDropdownOpen = !this.isYearDropdownOpen;
    this.isMonthDropdownOpen = false;
    this.isTimeDropdownOpen = false;
    if (this.isYearDropdownOpen) {
      setTimeout(
        () => this.scrollToActiveDropdownItem('.year-dropdown-menu'),
        0,
      );
    }
  }

  toggleTimeDropdown(event?: Event): void {
    if (event) event.stopPropagation();
    if (this.paymentId) return;
    this.isTimeDropdownOpen = !this.isTimeDropdownOpen;
    this.isMonthDropdownOpen = false;
    this.isYearDropdownOpen = false;
    if (this.isTimeDropdownOpen) {
      this.updateDisabledTimeSlots();
      setTimeout(
        () => this.scrollToActiveDropdownItem('.custom-time-popup'),
        0,
      );
    }
  }

  updateDisabledTimeSlots(): void {
    const selectedDate = this.checkData?.appointmentDate;
    if (!selectedDate || !this.allTimeSlots || !this.allTimeSlots.length)
      return;
    const selectedDateStr = selectedDate.toDateString();
    const bookedSlotsForDate = this.allTimeSlots
      .filter((item) => item.selectedDate === selectedDateStr)
      .map((item) => item.selectedSlot);

    this.timeSlots.forEach((slot) => {
      slot.disabled = bookedSlotsForDate.includes(slot.label);
    });
  }

  selectTimeSlot(slotValue: string, event?: Event): void {
    if (event) event.stopPropagation();
    const slot = this.timeSlots.find((s) => s.value === slotValue);
    if (slot?.disabled) return;
    this.checkData.appointmentTime = slotValue;
    this.inputValidation('appointmentTime');
    this.isTimeDropdownOpen = false;
  }

  private scrollToActiveDropdownItem(menuSelector: string): void {
    const menu = this.elementRef.nativeElement.querySelector(
      menuSelector,
    ) as HTMLElement;
    if (!menu) return;
    const activeItem = menu.querySelector('.active') as HTMLElement;
    if (activeItem) {
      const targetScrollTop =
        activeItem.offsetTop -
        (menu.clientHeight - activeItem.offsetHeight) / 2;
      menu.scrollTop = Math.max(0, targetScrollTop);
    }
  }

  selectMonth(monthIndex: number, event?: Event): void {
    if (event) event.stopPropagation();
    this.setCalendarMonth(monthIndex);
    this.isMonthDropdownOpen = false;
  }

  selectYear(year: number, event?: Event): void {
    if (event) event.stopPropagation();
    this.setCalendarYear(year);
    this.isYearDropdownOpen = false;
  }

  private getTodayDate(): string {
    return this.formatDateValue(this.getStartOfDay(new Date()));
  }

  get calendarMonthLabel(): string {
    return this.calendarViewDate.toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });
  }
  get calendarDays(): CalendarDay[] {
    const year = this.calendarViewDate.getFullYear();
    const month = this.calendarViewDate.getMonth();
    const firstDayOfMonth = new Date(year, month, 1);
    const firstCalendarDay = new Date(
      year,
      month,
      1 - firstDayOfMonth.getDay(),
    );
    const today = this.getStartOfDay(new Date());
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(
        firstCalendarDay.getFullYear(),
        firstCalendarDay.getMonth(),
        firstCalendarDay.getDate() + index,
      );
      const normalizedDate = this.getStartOfDay(date);
      const dayOfWeek = normalizedDate.getDay();
      return {
        date: normalizedDate,
        value: this.formatDateValue(normalizedDate),
        dayNumber: normalizedDate.getDate(),
        isCurrentMonth: normalizedDate.getMonth() === month,
        isToday: normalizedDate.getTime() === today.getTime(),
        isPast: normalizedDate.getTime() <= today.getTime(),
        isWeekend: dayOfWeek === 0 || dayOfWeek === 6,
      };
    });
  }
  get canViewPreviousMonth(): boolean {
    const today = new Date();
    return (
      this.calendarViewDate.getFullYear() > today.getFullYear() ||
      (this.calendarViewDate.getFullYear() === today.getFullYear() &&
        this.calendarViewDate.getMonth() > today.getMonth())
    );
  }

  toggleCalendar(): void {
    if (this.paymentId) return;
    this.isCalendarOpen = !this.isCalendarOpen;
    this.isMonthDropdownOpen = false;
    this.isYearDropdownOpen = false;
    this.isTimeDropdownOpen = false;
    if (this.isCalendarOpen && this.checkData.appointmentDate) {
      this.calendarViewDate = this.getStartOfDay(
        this.checkData.appointmentDate,
      );
    }
  }

  showPreviousMonth(event?: Event): void {
    if (event) event.stopPropagation();
    if (this.canViewPreviousMonth) {
      this.calendarViewDate = new Date(
        this.calendarViewDate.getFullYear(),
        this.calendarViewDate.getMonth() - 1,
        1,
      );
    }
  }

  showNextMonth(event?: Event): void {
    if (event) event.stopPropagation();
    this.calendarViewDate = new Date(
      this.calendarViewDate.getFullYear(),
      this.calendarViewDate.getMonth() + 1,
      1,
    );
  }

  setCalendarMonth(month: number): void {
    const selectedMonth = Number(month);
    if (this.isCalendarMonthDisabled(selectedMonth)) return;
    this.calendarViewDate = new Date(
      this.calendarViewDate.getFullYear(),
      selectedMonth,
      1,
    );
  }

  setCalendarYear(year: number): void {
    const selectedYear = Number(year);
    const today = new Date();
    const selectedMonth =
      selectedYear === today.getFullYear() &&
      this.calendarViewDate.getMonth() < today.getMonth()
        ? today.getMonth()
        : this.calendarViewDate.getMonth();

    this.calendarViewDate = new Date(selectedYear, selectedMonth, 1);
  }

  isCalendarMonthDisabled(month: number): boolean {
    const today = new Date();
    return (
      this.calendarViewDate.getFullYear() === today.getFullYear() &&
      month < today.getMonth()
    );
  }

  selectAppointmentDate(day: CalendarDay): void {
    if (day.isPast) return;
    if (day.isPast || day.isWeekend) return;
    this.checkData.appointmentDate = day.date;
    this.timeSlots = this.createTimeSlots(day.date);
    if (
      this.checkData.appointmentTime &&
      !this.timeSlots.some(
        (slot) => slot.value === this.checkData.appointmentTime,
      )
    ) {
      this.checkData.appointmentTime = '';
    }
    this.inputValidation('appointmentDate');
    this.isCalendarOpen = false;
    this.isTimeDropdownOpen = false;
    this.updateDisabledTimeSlots();
  }

  selectToday(): void {
    const today = this.getStartOfDay(new Date());
    this.calendarViewDate = today;
    this.checkData.appointmentDate = today;
    this.timeSlots = this.createTimeSlots(today);
    if (
      this.checkData.appointmentTime &&
      !this.timeSlots.some(
        (slot) => slot.value === this.checkData.appointmentTime,
      )
    ) {
      this.checkData.appointmentTime = '';
    }
    this.inputValidation('appointmentDate');
    this.isCalendarOpen = false;
    this.isTimeDropdownOpen = false;
    this.updateDisabledTimeSlots();
  }

  formatSelectedDate(): string {
    const selectedDate = this.checkData.appointmentDate;
    if (new Date(selectedDate).getDate() != new Date().getDate()) {
      return selectedDate
        ? selectedDate.toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          })
        : 'Select a date';
    } else {
      this.checkData.appointmentDate = undefined as any;
      return 'Select a date';
    }
  }

  isSelectedCalendarDate(day: CalendarDay): boolean {
    return day.date.getTime() === this.checkData.appointmentDate?.getTime();
  }

  private getStartOfDay(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  private formatDateValue(date: Date): string {
    const year = date.getFullYear();
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private createCalendarYears(): number[] {
    const currentYear = new Date().getFullYear();
    return Array.from({ length: 22 }, (_, index) => currentYear + index);
  }

  private createTimeSlots(
    selectedDate?: Date,
  ): { label: string; value: string; disabled: boolean }[] {
    const fixedSlots = [
      { minutes: 10 * 60, label: '10:00 AM' },
      { minutes: 11 * 60, label: '11:00 AM' },
      { minutes: 12 * 60, label: '12:00 PM' },
      { minutes: 13 * 60, label: '1:00 PM' },
      { minutes: 14 * 60, label: '2:00 PM' },
      { minutes: 18 * 60, label: '6:00 PM' },
    ];
    const now = new Date();
    const targetDate = selectedDate || this.checkData?.appointmentDate;
    const isToday =
      !targetDate ||
      (targetDate.getFullYear() === now.getFullYear() &&
        targetDate.getMonth() === now.getMonth() &&
        targetDate.getDate() === now.getDate());
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    return fixedSlots
      .filter((slot) => !(isToday && slot.minutes <= currentMinutes))
      .map((slot) => ({
        label: slot.label,
        value: slot.label,
        disabled: false,
      }));
  }

  getRoomListOption(pageSlug: string) {
    const baliCourses = [
      routeEnum.bali200,
      routeEnum.bali300,
      routeEnum.bali100,
    ];
    if (
      pageSlug === routeEnum.rishikesh100 ||
      pageSlug === routeEnum.rishkesh200 ||
      pageSlug === routeEnum.rishikesh300
    ) {
      this.roomList = [
        { name: 'Shared room', value: 1 },
        { name: 'Private room', value: 2 },
        { name: 'Reserve your shared room with a 30% deposit', value: 3 },
        { name: 'Reserve your private room with a 30% deposit', value: 4 },
      ];
    } else if (pageSlug === routeEnum['200TTC']) {
      this.roomList = [
        { name: 'Full Amount', value: 1 },
        { name: 'Reserve your room with a 30% deposit', value: 3 },
      ];
    } else if (baliCourses.includes(pageSlug as any)) {
      this.roomList = [
        { name: 'Private room', value: 2 },
        { name: 'Reserve your private room with a 30% deposit', value: 3 },
      ];
    } else if (pageSlug === routeEnum.pranayamaCertification) {
      this.roomList = [
        { name: 'Full Payment', value: 1 },
        { name: 'Reserve your room with a 30% deposit', value: 3 },
      ];
    } else if (pageSlug === routeEnum.retreats) {
      this.roomList = [
        { name: 'Shared room', value: 1 },
        { name: 'Single room', value: 2 },
        { name: 'Reserve your Single room with a 30% deposit', value: 3 },
      ];
    } else if (pageSlug === routeEnum.rishikeshRetreat) {
      this.roomList = [
        { name: 'Shared room', value: 1 },
        { name: 'Single room', value: 2 },
        { name: 'Reserve your Shared room with a 30% deposit', value: 3 },
        { name: 'Reserve your Single room with a 30% deposit', value: 4 },
      ];
    } else if (
      pageSlug === routeEnum.mysore100 ||
      pageSlug === routeEnum.mysore200
    ) {
      this.roomList = [
        { name: 'Shared room', value: 1 },
        { name: 'Private room', value: 2 },
        { name: 'Reserve your shared room with a 30% deposit', value: 3 },
        { name: 'Reserve your private room with a 30% deposit', value: 4 },
      ];
    }

    if (this.roomList && this.roomList.length > 0) {
      this.checkData.package = this.roomList[0].value;
    }
  }
  getPaymentDetailsById() {
    this.webapiService
      .getPaymentDetailsById(this.paymentId)
      .subscribe((res: any) => {
        if (!res) return;
        this.checkData.name = res.name || '';
        this.checkData.email = res.email || '';

        const phoneStr = res.phoneNumber || '';
        const isIndian =
          phoneStr.includes('+91') ||
          phoneStr.startsWith('91') ||
          (phoneStr.length === 10 && !phoneStr.startsWith('+'));
        let cleanedNumber = phoneStr.replace(/^\+91/, '').replace(/^91/, '');
        if (!cleanedNumber && phoneStr) {
          cleanedNumber = phoneStr;
        }

        this.checkData.phoneNumber = {
          number: cleanedNumber,
          internationalNumber: phoneStr.startsWith('+')
            ? phoneStr
            : `+91 ${cleanedNumber}`,
          nationalNumber: cleanedNumber,
          e164Number: phoneStr.startsWith('+')
            ? phoneStr
            : `+91${cleanedNumber}`,
          countryCode: isIndian ? 'IN' : 'US',
          dialCode: isIndian ? '+91' : '+1',
        };

        this.checkData.package = 1;
        const cur = (res.currency || 'USD').toUpperCase();
        this.checkData.currency = cur;
        this.originalCurrency = cur;
        this.originalDueAmount = res.dueAmount || 0;
        this.amount = res.dueAmount || 0;
        this.currencyOptions = isIndian ? ['USD', 'INR'] : ['USD', 'INR'];
        if (
          this.slug === routeEnum['200TTC'] &&
          res.month &&
          !this.selectedMonth
        ) {
          this.selectedMonth = res.month;
        }
      });
  }
  getCourseBySlug(slug: string) {
    let data = {
      slug: slug,
    };
    this.webapiService.getCourseById(data).subscribe({
      next: (res: any) => {
        if (res.data.length > 0) {
          this.courseList = res.data[0];
          this.feesData = this.courseList.feeInfo;
          if (this.slug == routeEnum.pg) {
            if (this.pgId == 1) {
              this.feesData = this.feesData.filter(
                (a) => a.title == PersonalGuidanceType.pg1,
              );
            } else if (this.pgId == 2) {
              this.feesData = this.feesData.filter(
                (a) => a.title == PersonalGuidanceType.pg2,
              );
            } else if (this.pgId == 3) {
              this.feesData = this.feesData.filter(
                (a) => a.title == PersonalGuidanceType.pg3,
              );
            }
          } else {
            this.feesData.map(
              (a) =>
                (a.title = a.title == 'Price' ? a.title : `Price(${a.title})`),
            );
          }
          if (!this.paymentId) {
            this.updateCurrencyOptions(false);
          }
          this.title.setTitle('Checkout');
          this.spinner.hide();
        } else {
          this.router.navigate(['/']);
        }
      },
      error: () => this.spinner.hide(),
    });
  }
  checkEmail(e: any) {
    const input = (e.target as HTMLInputElement).value.trim();
    this.emailSuggestion = null;
    if (!input || !input.includes('@')) return;
    const domain = input.split('@')[1]?.toLowerCase();
    if (!domain) return;
    const typoDomains: Record<string, string> = {
      'gamil.com': 'gmail.com',
      'gmial.com': 'gmail.com',
      'gnail.com': 'gmail.com',
      'hotnail.com': 'hotmail.com',
      'yaho.com': 'yahoo.com',
      'outllok.com': 'outlook.com',
      'icloud.co': 'icloud.com',
      'gmail.con': 'gmail.com',
      'gmail.cmo': 'gmail.com',
      'gmail.co': 'gmail.com',
    };
    if (typoDomains[domain]) {
      this.emailSuggestion = `Wrong email format, Did you mean @${typoDomains[domain]}?`;
      return;
    }
    const tld = domain.split('.').pop();
    const allowedTLDs = [
      'com',
      'net',
      'org',
      'in',
      'edu',
      'gov',
      'co',
      'io',
      'sg',
    ];
    if (tld && !allowedTLDs.includes(tld)) {
      this.emailSuggestion = `Wrong email format ".${tld}" — did you mean ".com"?`;
    }
  }
  couponCode: string = '';
  couponCodeId: string = '';
  checkCouponCode() {
    this.webapiService
      .getCouponCode({
        slug: this.slug,
        email: this.checkData.email,
      })
      .subscribe((res) => {
        this.couponCode = res.code;
        this.couponCodeId = res.id;
      });
  }

  setRoomPrice(event: any) {
    this.inputValidation('room');
    const selectedValue = +event.target.value;
    this.checkData.package = selectedValue;
    const isIndian = this.checkData.phoneNumber?.countryCode === 'IN';
    this.updateCurrencyOptions(!!isIndian);
  }
  onCurrencyChange(value: string) {
    this.checkData.currency = value;
    if (this.paymentId) {
      this.updateAmountForPaymentId(value);
      this.inputValidation('cur');
      return;
    }
    // Discount plan + 200TTC: recompute respecting the currently selected booking type
    if (this.isDiscountPlan && this.slug === routeEnum['200TTC']) {
      const baseAmount = this.discountPlanPrices[value] ?? 79000;
      const isBooking30 = +this.checkData.package === 3;
      this.amount = isBooking30 ? Math.round(baseAmount * 0.3) : baseAmount;
      this.inputValidation('cur');
      return;
    }
    if (this.feesData.length > 0) {
      this.setPriceData(this.feesData, value, this.checkData.package);
    }
    this.inputValidation('cur');
  }

  updateAmountForPaymentId(currency: string) {
    const targetCur = (currency || '').toUpperCase();
    const origCur = (this.originalCurrency || 'USD').toUpperCase();
    if (targetCur === origCur) {
      this.amount = this.originalDueAmount;
      return;
    }

    let convertedDue = 0;
    if (this.feesData && this.feesData.length > 0) {
      for (const item of this.feesData) {
        const matchData = item.data?.find((f) => f.currency === targetCur);
        if (matchData && matchData.amount) {
          convertedDue = Math.round(matchData.amount * 0.7);
          break;
        }
      }
    }

    if (convertedDue > 0) {
      this.amount = convertedDue;
    } else {
      if (targetCur === 'INR' && origCur === 'USD') {
        this.amount = Math.round(this.originalDueAmount * 89);
      } else if (targetCur === 'USD' && origCur === 'INR') {
        this.amount = Math.round(this.originalDueAmount / 89);
      } else {
        this.amount = this.originalDueAmount;
      }
    }
  }
  setPriceData(feesData: feesInfoDto[], currency: string, roomId: number) {
    let isBooking30 = false;
    let lookupRoomId = +roomId;

    if (
      this.slug === this.routeEnum.rishikesh100 ||
      this.slug === this.routeEnum.rishkesh200 ||
      this.slug === this.routeEnum.rishikesh300
    ) {
      if (+roomId === 3) {
        isBooking30 = true;
        lookupRoomId = 1;
      } else if (+roomId === 4) {
        isBooking30 = true;
        lookupRoomId = 2;
      }
    } else if (this.slug === this.routeEnum.rishikeshRetreat) {
      if (+roomId === 3) {
        isBooking30 = true;
        lookupRoomId = 1;
      } else if (+roomId === 4) {
        isBooking30 = true;
        lookupRoomId = 2;
      }
    } else if (this.slug === this.routeEnum.retreats) {
      if (+roomId === 3 || +roomId === 4) {
        isBooking30 = true;
        lookupRoomId = 2;
      }
    } else if (
      this.slug === this.routeEnum.mysore100 ||
      this.slug === this.routeEnum.mysore200
    ) {
      if (+roomId === 3) {
        isBooking30 = true;
        lookupRoomId = 1;
      } else if (+roomId === 4) {
        isBooking30 = true;
        lookupRoomId = 2;
      }
    } else {
      isBooking30 = +roomId === 3;
      lookupRoomId = isBooking30
        ? this.slug === this.routeEnum.pranayamaCertification
          ? 1
          : 2
        : +roomId;
    }

    const calc30 = (val: number) => {
      if (
        this.slug === this.routeEnum.rishikeshRetreat ||
        this.slug === this.routeEnum.retreats
      ) {
        return Math.floor(val * 0.3);
      }
      return Math.round(val * 0.3);
    };

    if (this.slug == routeEnum.pg) {
      this.selectPersonalGuidePrice(currency);
    } else {
      for (let item of feesData) {
        if (item.title == 'Price') {
          if (this.isSpecialDiscount) {
            const discountPrice = item.data.find(
              (f) => f.currency == currency,
            )?.discount;
            if (discountPrice) {
              const baseAmount = discountPrice;
              const baseActual =
                item.data.find((f) => f.currency == currency)?.amount ?? 0;
              this.amount = isBooking30 ? calc30(baseAmount) : baseAmount;
              this.actualAmount = isBooking30 ? calc30(baseActual) : baseActual;
            } else {
              const baseAmount =
                item.data.find((f) => f.currency == currency)?.amount ?? 0;
              this.amount = isBooking30 ? calc30(baseAmount) : baseAmount;
              this.actualAmount = 0;
            }
          } else {
            const baseAmount =
              item.data.find((f) => f.currency == currency)?.amount ?? 0;
            const baseOffer =
              item.data.find((f) => f.currency == currency)?.discount ?? 0;
            this.amount = isBooking30 ? calc30(baseAmount) : baseAmount;
            this.offerAmount = isBooking30 ? calc30(baseOffer) : baseOffer;
          }
        } else {
          const roomName = this.roomList.find(
            (item) => item.value == lookupRoomId,
          )?.name;
          const room = `Price(${roomName})`;
          const matchData = item.data.find(
            (f) => f.currency == currency && item.title == room,
          );

          if (this.isSpecialDiscount) {
            const discountPrice = matchData?.discount;
            if (discountPrice) {
              const baseAmount = discountPrice;
              const baseActual = matchData?.amount ?? 0;
              this.amount = isBooking30 ? calc30(baseAmount) : baseAmount;
              this.actualAmount = isBooking30 ? calc30(baseActual) : baseActual;
            } else {
              const baseAmount = matchData?.amount ?? 0;
              this.amount = isBooking30 ? calc30(baseAmount) : baseAmount;
              this.actualAmount = 0;
            }
          } else {
            const baseAmount = matchData?.amount ?? 0;
            const baseOffer = matchData?.discount ?? 0;
            this.amount = isBooking30 ? calc30(baseAmount) : baseAmount;
            this.offerAmount = isBooking30 ? calc30(baseOffer) : baseOffer;
          }
        }
        if (this.amount) {
          break;
        }
      }
    }
    if (this.isPranicPrevStudentPricing) {
      const prevStudentPrice = this.pranicPrevStudentPrices[currency];
      if (prevStudentPrice) {
        this.actualAmount = this.amount;
        this.amount = prevStudentPrice;
      }
    }
  }
  selectPersonalGuidePrice(currency: string) {
    const priceData: feesDto | undefined = this.feesData[0].data.find(
      (fd) => fd.currency == currency,
    );
    this.amount = priceData?.amount ?? 0;
    this.actualAmount = this.amount;
  }
  onPhoneInputChange(
    isValid: boolean | null | undefined,
    phoneInput: any,
  ): void {
    if (this.paymentId) return;
    const countryCode =
      phoneInput?.model?.countryCode ||
      phoneInput?.country?.iso2?.toUpperCase() ||
      this.checkData.phoneNumber?.countryCode;
    const isIndian = !!isValid && countryCode === 'IN';
    if (!isValid && phoneInput?.model?.number) {
      this.phoneError = 'Invalid phone number';
    } else {
      this.phoneError = '';
    }
    this.updateCurrencyOptions(isIndian);
    this.inputValidation('cur');
  }

  updateCurrencyOptions(isIndian: boolean): void {
    if (this.paymentId) {
      this.currencyOptions = isIndian ? ['USD', 'INR'] : ['USD', 'INR'];
      if (!this.checkData.currency) {
        this.checkData.currency = 'USD';
      }
      return;
    }
    if (this.isDiscountPlan && this.slug === routeEnum['200TTC']) {
      this.currencyOptions = isIndian ? ['USD', 'INR'] : ['USD'];
      if (isIndian) {
        if (!this.checkData.currency || this.checkData.currency !== 'INR') {
          this.checkData.currency = 'INR';
        }
      } else {
        this.checkData.currency = 'USD';
      }
      if (this.checkData.package) {
        const baseAmount =
          this.discountPlanPrices[this.checkData.currency] ?? 899;
        const isBooking30 = +this.checkData.package === 3;
        this.amount = isBooking30 ? Math.round(baseAmount * 0.3) : baseAmount;
      }
      return;
    }
    if (this.feesData.length > 0) {
      const optionsSet = new Set<string>();
      this.feesData.forEach((item) => {
        item.data.forEach((d) => {
          if (isIndian || d.currency !== PaymentType.indianCur) {
            optionsSet.add(d.currency);
          }
        });
      });
      this.currencyOptions = Array.from(optionsSet);
      if (this.currencyOptions.length === 0) {
        this.currencyOptions = ['USD'];
      }

      if (isIndian) {
        this.checkData.currency = this.currencyOptions.includes(
          PaymentType.indianCur,
        )
          ? PaymentType.indianCur
          : this.checkData.currency || 'USD';
      } else {
        if (
          this.checkData.currency === PaymentType.indianCur ||
          !this.currencyOptions.includes(this.checkData.currency)
        ) {
          this.checkData.currency = this.currencyOptions[0] || 'USD';
        }
      }

      this.setPriceData(
        this.feesData,
        this.checkData.currency,
        this.checkData.package,
      );
    } else {
      this.currencyOptions = isIndian ? ['USD', 'INR'] : ['USD'];
      if (!isIndian) {
        this.checkData.currency = 'USD';
      }
    }
  }

  setCurrencyData(
    feesData: feeInfoDto[],
    checkData: checkoutModel,
    phoneInputModel: any,
  ) {
    const isIndian = phoneInputModel?.countryCode === 'IN';
    this.updateCurrencyOptions(isIndian);
  }

  onCountryChange(): void {
    if (this.paymentId) return;
    this.phoneError = '';
    this.checkData.phoneNumber = new PhoneNumberData();
    this.updateCurrencyOptions(false);
  }
  inputValidation(type: string) {
    if (type === 'email') {
      const email = this.checkData.email?.trim();
      const emailPattern = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
      if (!email) {
        this.emailRequired = 'Email is required';
        this.emailSuggestion = '';
      } else {
        this.emailRequired = '';
        this.checkData.email = email.replace(/[^a-zA-Z0-9@._%+-]/g, '');
        if (!emailPattern.test(this.checkData.email)) {
          this.emailSuggestion = 'Please enter a valid email address';
        } else {
          this.emailSuggestion = '';
        }
      }
    }
    if (type == 'name') {
      if (this.checkData.name) {
        this.nameRequired = '';
      } else {
        this.nameRequired = 'Name is Required';
      }
    }
    if (type == 'phone') {
      if (this.checkData.phoneNumber) {
        this.phoneRequired = '';
      } else {
        this.phoneRequired = 'WhatsApp Number is required';
      }
    }
    if (type == 'room') {
      this.packageRequired = this.checkData.package
        ? ''
        : 'Please select a Room';
    }
    if (type == 'cur') {
      if (this.checkData.currency) {
        this.currencyRequired = '';
      } else {
        this.currencyRequired = 'Currency is required';
      }
    }
    if (type === 'appointmentDate') {
      this.appointmentDateRequired = this.checkData.appointmentDate
        ? ''
        : 'Please select a date';
    }
    if (type === 'appointmentTime') {
      this.appointmentTimeRequired = this.checkData.appointmentTime
        ? ''
        : 'Please select a time slot';
    }
  }
  emailRequired: string = '';
  nameRequired: string = '';
  packageRequired: string = '';
  phoneRequired: string = '';
  currencyRequired: string = '';
  appointmentDateRequired: string = '';
  appointmentTimeRequired: string = '';
  checkoutData(data: checkoutModel, paymentGateway: boolean | 'paypal') {
    const isPaypal = paymentGateway === 'paypal';
    const isRazorPay = paymentGateway === true;
    this.spinner.show();
    this.pixelTracking.trackInitiateCheckout(
      this.slug,
      this.amount,
      data.currency,
    );
    this.pixelTracking.trackAddPaymentInfo(
      this.slug,
      this.amount,
      data.currency,
    );
    if (
      this.slug !== routeEnum.pranicPurification &&
      this.slug !== routeEnum.pranicPurificationI &&
      this.slug !== routeEnum.pranicPurificationII
    ) {
      let isErrMsg: boolean = false;
      if (!data.email) {
        this.emailRequired = 'email is required';
        isErrMsg = true;
      }
      if (this.oldStudent == false && !data.name) {
        this.nameRequired = 'Name is Required';
        isErrMsg = true;
      }
      if (!data.package) {
        const requires200TTCPackage = this.slug === routeEnum['200TTC'];
        if (
          this.slug !== routeEnum.sa &&
          this.slug !== routeEnum.pranOnlinePranaArambh &&
          this.slug !== routeEnum.foundationOfSpirituality &&
          this.slug !== routeEnum.pranayamaCertification &&
          this.slug !== routeEnum.pg &&
          (!this.isDiscountPlan || requires200TTCPackage)
        ) {
          this.packageRequired = 'Please select a Booking';
          isErrMsg = true;
        }
      }
      if (!data.phoneNumber) {
        this.phoneRequired = 'WhatsApp Number is required';
        isErrMsg = true;
      }
      if (!data.currency) {
        this.currencyRequired = 'Currency is required';
        isErrMsg = true;
      }
      if (this.slug === routeEnum.pg && !data.appointmentDate) {
        this.appointmentDateRequired = 'Please select a date';
        isErrMsg = true;
      }
      if (this.slug === routeEnum.pg && !data.appointmentTime) {
        this.appointmentTimeRequired = 'Please select a time slot';
        isErrMsg = true;
      }
      if (!isErrMsg) {
        if (this.slug == routeEnum['200TTC']) {
          this.twoHundredTTCCheckout(data, isRazorPay, isPaypal);
        } else if (
          this.slug == routeEnum.rishikesh100 ||
          this.slug == routeEnum.rishkesh200 ||
          this.slug == routeEnum.rishikesh300
        ) {
          this.rishikesh200Checkout(data, isRazorPay, isPaypal);
        } else if (
          this.slug == routeEnum.bali300 ||
          this.slug == routeEnum.bali200 ||
          this.slug == routeEnum.bali100
        ) {
          this.baliCheckout(data, isRazorPay, isPaypal);
        } else if (this.slug == routeEnum.sa) {
          this.swaraSadhanaCheckout(data, isRazorPay, isPaypal);
        } else if (this.slug == routeEnum.pranayamaCertification) {
          this.pranayamaCertificationCheckout(data, isRazorPay, isPaypal);
        } else if (
          this.slug == routeEnum.retreats ||
          this.slug == routeEnum.rishikeshRetreat
        ) {
          this.retreatsCheckout(data, isRazorPay, isPaypal);
        } else if (this.slug == routeEnum.pg) {
          this.personalGuidanceCheckout(data, isRazorPay, isPaypal);
        } else if (
          this.slug == routeEnum.mysore100 ||
          this.slug == routeEnum.mysore200
        ) {
          this.mysoreTTCCheckout(data, isRazorPay, isPaypal);
        } else {
          this.pranaArambhCheckout(data, isRazorPay, isPaypal);
        }
      } else {
        this.spinner.hide();
      }
    } else {
      let isErrMsg: boolean = false;
      if (!data.email) {
        this.emailRequired = 'email is required.';
        isErrMsg = true;
      }
      if (!data.name) {
        this.nameRequired = 'Name is Required';
        isErrMsg = true;
      }
      if (!data.phoneNumber) {
        this.phoneRequired = 'WhatsApp Number is required';
        isErrMsg = true;
      }
      if (!data.currency) {
        this.currencyRequired = 'Currency is required';
        isErrMsg = true;
      }
      if (!isErrMsg) {
        if (this.slug == routeEnum.pranicPurificationII) {
          this.pranicPurificationIICheckOut(data, isRazorPay, isPaypal);
        } else if (
          this.slug == routeEnum.pranicPurification ||
          this.slug == routeEnum.pranicPurificationI
        ) {
          this.pranicPurificationCheckOut(data, isRazorPay, isPaypal);
        }
      }
      this.spinner.hide();
    }
  }
  swaraSadhanaCheckout(
    data: checkoutModel,
    isRazorPay: boolean | string,
    isPaypal: boolean = false,
  ) {
    const effectiveCurrency = isPaypal ? this.PAYPAL_CURRENCY : data.currency;
    let signupData: swaraDataModel = {
      city: data.address,
      email: data.email.toLowerCase(),
      name: data.name,
      password: this.genratePass(6),
      phone: data.phoneNumber.e164Number,
      timeSlot: '69fed2c141cc943f7e6489ea',
      webinar: 'Swara Sadhana',
      isWebsite: true,
      paymentType: isPaypal
        ? 'paypal'
        : isRazorPay === true
          ? 'razorpay'
          : 'stripe',
      price: this.amount,
      currency: effectiveCurrency,
    };
    this.webapiService
      .registerSwarSadhanaWebinarUser(signupData)
      .subscribe((res: any) => {
        if (res.message == 'User registered successfully!') {
          if (isPaypal) {
            this.initializePayPalPaymentForSwaraSadhana(signupData, res.userId);
          } else if (isRazorPay === true) {
            this.initializeRazorPaySwaraSadhana(data, res.userId, this.amount);
          } else {
            let priceId: string =
              data.currency === 'INR'
                ? stripePaymentKey.swaraInr
                : data.currency === 'USD'
                  ? 'price_1TpLvUSEQq0H4GuESdeYezVj'
                  : 'price_1RU7RYSEQq0H4GuE8nk5oH79';
            this.initializeStripeSwaraSadhna(
              priceId,
              signupData.email,
              res.userId,
            );
          }
        }
      });
  }
  initializePayPalPaymentForSwaraSadhana(data: swaraDataModel, userId: string) {
    let priceId: string =
      this.checkData.currency === 'INR'
        ? stripePaymentKey.swaraInr
        : this.checkData.currency === 'USD'
          ? 'price_1TpLvUSEQq0H4GuESdeYezVj'
          : 'price_1RU7RYSEQq0H4GuE8nk5oH79';

    let paypalData = {
      userId: userId,
      custEmail: data.email,
      price: this.amount,
      priceId: priceId,
      currency: this.PAYPAL_CURRENCY,
    };
    this.webapiService
      .checkoutPaypalForSwaraSadhana(paypalData)
      .subscribe((res: paypalPayModel) => {
        if (res.orderId && res.payDbId && res.approvalUrl) {
          localStorage.setItem(
            localstorageKey.swaraSadhnaPaypalOrderId,
            res.orderId,
          );
          localStorage.setItem(
            localstorageKey.swaraSadhnaPaypalDBId,
            res.payDbId,
          );
          window.location.href = res.approvalUrl;
          this.spinner.hide();
        } else {
          alert('Session Generation failed! Please try again');
          this.spinner.hide();
        }
      });
  }
  initializeRazorPaySwaraSadhana(
    data: checkoutModel,
    userId: string,
    amount: number,
  ) {
    const razorpayData: swaraRazorModel = {
      currency: data.currency,
      custEmail: data.email,
      price: amount,
      userId: userId,
    };
    localStorage.setItem(localstorageKey.swaraSadhnaAmnt, amount.toString());
    localStorage.setItem(localstorageKey.swaraSadhnaCurr, data.currency);
    localStorage.setItem(localstorageKey.swaraSadhnaUserID, userId);
    this.webapiService
      .checkoutRazorpayNewSwarSadhana(razorpayData)
      .subscribe((res: any) => {
        if (res && res.orderId && res.razorpayKeyId) {
          const options = {
            key: res.razorpayKeyId,
            amount: res.amount * 100,
            currency: data.currency,
            name: 'Yoga Vidya School',
            description: 'Swara Sadhna',
            order_id: res.orderId,
            handler: (response: any) => {
              localStorage.setItem(
                localstorageKey.swaraSadhnaRzpId,
                response.razorpay_payment_id,
              );
              localStorage.setItem(
                localstorageKey.swaraSadhnaOrderId,
                response.razorpay_order_id,
              );
              localStorage.setItem(
                localstorageKey.swaraSadhnaSig,
                response.razorpay_signature,
              );
              localStorage.setItem(
                localstorageKey.swaraSadhnaDBId,
                res.payDbId,
              );
              this.router.navigate(['/confirmation']);
            },
            prefill: {
              name: data.name,
              email: data.email,
              contact: data.phoneNumber,
            },
            notes: {
              course: JSON.stringify('Swara Sadhna'),
            },
            theme: {
              color: '#3399cc',
            },
          };
          this.spinner.hide();
          const rzp = new Razorpay(options);
          rzp.open();
        } else {
          alert('Session Genration failed! please try again');
          this.spinner.hide();
        }
      });
  }
  initializeStripeSwaraSadhna(id: string, email: string, userId: string) {
    let stripeVal: swaraStripeModel = {
      custEmail: email.toLowerCase(),
      priceId: id,
      userId: userId,
    };
    this.webapiService
      .checkoutSwarSadhanaStripe(stripeVal)
      .subscribe((res: any) => {
        if (res.sessionId) {
          localStorage.setItem(
            localstorageKey.swaraSadhnaStripeSessionId,
            res.sessionId,
          );
          localStorage.setItem(
            localstorageKey.swaraSadhnaStripeDBId,
            res.payDbId,
          );
          window.location.href = res.url;
          this.spinner.hide();
        } else {
          alert('Session Genration failed! please try again');
          this.spinner.hide();
        }
      });
  }
  pranicPurificationCheckOut(
    data: checkoutModel,
    isRazorPay: boolean | string,
    isPaypal: boolean = false,
  ) {
    var { price, currency } = this.extractPriceAndCurrency(
      `${this.amount} ${data.currency}`,
    ) || {
      price: 0,
      currency: '',
    };
    const effectiveCurrency = isPaypal ? this.PAYPAL_CURRENCY : currency;
    let signup = {
      name: data.name,
      email: data.email.toLowerCase(),
      phoneNumber: data.phoneNumber.e164Number,
      address: data.address,
      price: this.isDiscounted ? this.offerAmount : price,
      currency: effectiveCurrency,
      courseStartDate: this.pranicDate,
      courseTimeDuration: this.pranicDuration,
    };
    if (isPaypal) {
      this.initializePayPalPaymentForPranicPurification(signup);
    } else if (isRazorPay === true) {
      this.initializeRazorPaymentForPranicPurification(signup);
    } else {
      this.initializePaymentForPranicPurification(signup);
    }
  }
  pranicPurificationIICheckOut(
    data: checkoutModel,
    isRazorPay: boolean | string,
    isPaypal: boolean = false,
  ) {
    var { price, currency } = this.extractPriceAndCurrency(
      `${this.amount} ${data.currency}`,
    ) || {
      price: 0,
      currency: '',
    };
    const effectiveCurrency = isPaypal ? this.PAYPAL_CURRENCY : currency;
    let signup = {
      name: data.name,
      email: data.email.toLowerCase(),
      phoneNumber: data.phoneNumber.e164Number,
      address: data.address,
      price: this.isDiscounted ? this.offerAmount : price,
      currency: effectiveCurrency,
      courseStartDate: this.pranicDate,
      courseTimeDuration: this.pranicDuration,
    };
    if (isPaypal) {
      this.initializePayPalPaymentForPranicPurificationII(signup);
    } else if (isRazorPay === true) {
      this.initializeRazorPaymentForPranicPurificationII(signup);
    } else {
      this.initializePaymentForPranicPurificationII(signup);
    }
  }
  pranaArambhCheckout(
    data: checkoutModel,
    isRazorPay: boolean,
    isPaypal: boolean = false,
  ) {
    sessionStorage.setItem('tempCourse', this.courseList._id);
    let pass = this.genratePass(6);
    if (this.oldStudent == false) {
      this.newStudentCheckOut(data, isRazorPay, pass, isPaypal);
    }
  }
  twoHundredTTCCheckout(
    data: checkoutModel,
    isRazorPay: boolean,
    isPaypal: boolean = false,
  ) {
    const selectedRoom = this.roomList.find((r) => r.value == data.package);
    const isBooking30 = !this.paymentId && +data.package === 3;
    const dueAmount = isBooking30 ? Math.round((this.amount / 0.3) * 0.7) : 0;

    // ─── PayPal: enforce USD as the only accepted currency ───────────────────
    // This is a critical frontend safety net: even if canUsePaypal was somehow
    // bypassed, the payload sent to the backend will always carry 'USD'.
    // The backend MUST also enforce this on its side.
    const effectiveCurrency = isPaypal ? this.PAYPAL_CURRENCY : data.currency;

    let signupData: TwoHundredTTCSignupModel = {
      name: data.name,
      email: data.email.toLowerCase(),
      phoneNumber: data.phoneNumber.e164Number,
      package: data.package,
      room: selectedRoom?.name,
      price: this.isInstallment ? this.firstInstAmnt : this.amount,
      currency: effectiveCurrency,
      courseStartDate: twoHundredTTCModel['200TTCDate'],
      courseTimeDuration: `${twoHundredTTCModel['200TTCStart']} - ${twoHundredTTCModel['200TTCEnd']} (IST)`,
      id: this.paymentId ?? undefined,
      dueAmount: dueAmount,
      month: this.selectedMonth || undefined,
    };
    if (isPaypal) {
      this.initializePayPalPaymentFor200TTC(signupData);
    } else if (isRazorPay) {
      this.initializeRazorPaymentFor200TTC(signupData);
    } else {
      this.initializePaymentFor200TTC(signupData);
    }
  }
  rishikesh200Checkout(
    data: checkoutModel,
    isRazorPay: boolean,
    isPaypal: boolean = false,
  ) {
    let room = this.roomList.find((item) => item.value == data.package);

    // PayPal enforces USD as the only accepted currency
    const effectiveCurrency = isPaypal ? this.PAYPAL_CURRENCY : data.currency;

    let signupData: SignupDataModel = {
      name: data.name,
      email: data.email.toLowerCase(),
      phoneNumber: data.phoneNumber.e164Number,
      room: room?.name,
      price: this.isInstallment ? this.firstInstAmnt : this.amount,
      currency: effectiveCurrency,
      month: this.selectedMonth || undefined,
    };
    if (this.slug == routeEnum.rishikesh100) {
      signupData.hour = 100;
    } else if (this.slug == routeEnum.rishkesh200) {
      signupData.hour = 200;
    } else if (this.slug == routeEnum.rishikesh300) {
      signupData.hour = 300;
    }
    if (isPaypal) {
      this.initializePayPalPaymentForRishikesh(signupData);
    } else if (isRazorPay) {
      this.initializeRazorPayRishi(signupData);
    } else {
      this.initializePayStripeRishi(signupData);
    }
  }

  mysoreTTCCheckout(
    data: checkoutModel,
    isRazorPay: boolean,
    isPaypal: boolean = false,
  ) {
    let room = this.roomList.find((item) => item.value == data.package);

    // PayPal enforces USD as the only accepted currency
    const effectiveCurrency = isPaypal ? this.PAYPAL_CURRENCY : data.currency;

    let signupData: SignupDataModel = {
      name: data.name,
      email: data.email.toLowerCase(),
      phoneNumber: data.phoneNumber.e164Number,
      room: room?.name,
      price: this.isInstallment ? this.firstInstAmnt : this.amount,
      currency: effectiveCurrency,
      month: this.selectedMonth || undefined,
    };
    if (this.slug == routeEnum.mysore100) {
      signupData.hour = 100;
    } else if (this.slug == routeEnum.mysore200) {
      signupData.hour = 200;
    }
    if (isPaypal) {
      this.initializePayPalPaymentForMysoreTTC(signupData);
    } else if (isRazorPay) {
      this.initializeRazorPayMysoreTTC(signupData);
    } else {
      this.initializePayStripeMysoreTTC(signupData);
    }
  }

  baliCheckout(
    data: checkoutModel,
    isRazorPay: boolean,
    isPaypal: boolean = false,
  ) {
    let hour = 100;
    let month;
    if (this.slug == routeEnum.bali200) {
      hour = 200;
      month = 'July, 2027';
    } else if (this.slug == routeEnum.bali300) {
      hour = 300;
      month = 'August, 2027';
    } else {
      hour = 100;
      month = 'July, 2027';
    }
    let room = this.roomList.find((item) => item.value == data.package);
    const effectiveCurrency = isPaypal ? this.PAYPAL_CURRENCY : data.currency;
    let baliData: SignupDataModel = {
      name: data.name,
      email: data.email.toLowerCase(),
      phoneNumber: data.phoneNumber.e164Number,
      room: room?.name,
      price: this.amount,
      currency: effectiveCurrency,
      hour: hour,
      month: month,
    };
    if (isPaypal) {
      this.initializePayPalPaymentForBali(baliData);
    } else if (!isRazorPay) {
      this.initializePayBaliStripe(baliData);
    }
  }

  initializePayBaliStripe(data: SignupDataModel) {
    this.webapiService
      .checkoutStripeForBali(data)
      .subscribe((res: stripePayModel) => {
        if (res.sessionId) {
          localStorage.setItem(
            localstorageKey.bali300StripeSessionId,
            res.sessionId,
          );
          localStorage.setItem(localstorageKey.bali300StripeDBId, res.payDbId);
          window.location.href = res.url;
          this.spinner.hide();
        } else {
          alert('Session Genration failed! please try again');
          this.spinner.hide();
        }
      });
  }

  initializePayPalPaymentForBali(data: SignupDataModel) {
    this.webapiService
      .checkoutPaypalForBali(data)
      .subscribe((res: paypalPayModel) => {
        if (res.orderId && res.payDbId && res.approvalUrl) {
          localStorage.setItem(localstorageKey.baliPaypalOrderId, res.orderId);
          localStorage.setItem(localstorageKey.baliPaypalDBId, res.payDbId);
          window.location.href = res.approvalUrl;
          this.spinner.hide();
        } else {
          alert('Session Generation failed! please try again');
          this.spinner.hide();
        }
      });
  }
  pranayamaCertificationCheckout(
    data: checkoutModel,
    isRazorPay: boolean | string,
    isPaypal: boolean = false,
  ) {
    const isBooking30 = +data.package === 3;
    const dueAmount = isBooking30 ? Math.round((this.amount / 0.3) * 0.7) : 0;
    const effectiveCurrency = isPaypal ? this.PAYPAL_CURRENCY : data.currency;

    let signupData: PranayamaCertificationSignupModel = {
      name: data.name,
      email: data.email.toLowerCase(),
      phoneNumber: data.phoneNumber.e164Number,
      price: this.amount,
      currency: effectiveCurrency,
      dueAmount: dueAmount,
      month: 'February, 2027',
    };

    if (isPaypal) {
      this.initializePayPalPaymentForPranayamaCertification(signupData);
    } else if (isRazorPay === true) {
      this.initializeRazorPaymentForPranayamaCertification(signupData);
    } else {
      this.initializePaymentForPranayamaCertification(signupData);
    }
  }
  initializePayPalPaymentForPranayamaCertification(
    data: PranayamaCertificationSignupModel,
  ) {
    this.webapiService
      .checkoutPaypalForPranayamaCertification(data)
      .subscribe((res: paypalPayModel) => {
        if (res.orderId && res.payDbId && res.approvalUrl) {
          localStorage.setItem(
            localstorageKey.pranayamaPaypalOrderId,
            res.orderId,
          );
          localStorage.setItem(
            localstorageKey.pranayamaPaypalDBId,
            res.payDbId,
          );
          localStorage.setItem(
            localstorageKey.pranayamaDue,
            data.dueAmount ? data.dueAmount.toString() : '0',
          );
          window.location.href = res.approvalUrl;
          this.spinner.hide();
        } else {
          alert('Session Generation failed! please try again');
          this.spinner.hide();
        }
      });
  }
  initializeRazorPaymentForPranayamaCertification(
    data: PranayamaCertificationSignupModel,
  ) {
    this.webapiService
      .checkoutRazorpayForPranayamaCertification(data)
      .subscribe((res: razorPayModel) => {
        if (res && res.orderId && res.razorpayKey) {
          const options = {
            key: res.razorpayKey,
            amount: res.amount * 100,
            currency: data.currency,
            name: 'Yoga Vidya School',
            description: 'Pranayama Certification Payment',
            order_id: res.orderId,
            handler: (response: any) => {
              localStorage.setItem(
                localstorageKey.pranayamaRzpId,
                response.razorpay_payment_id,
              );
              localStorage.setItem(
                localstorageKey.pranayamaRzpOrderId,
                response.razorpay_order_id,
              );
              localStorage.setItem(
                localstorageKey.pranayamaRzpSig,
                response.razorpay_signature,
              );
              localStorage.setItem(
                localstorageKey.pranayamaRzpDBId,
                res.payDbId,
              );
              localStorage.setItem(
                localstorageKey.pranayamaDue,
                data.dueAmount ? data.dueAmount.toString() : '0',
              );
              this.router.navigate(['/confirmation']);
            },
            prefill: {
              name: data.name,
              email: data.email,
              contact: data.phoneNumber,
            },
            notes: {
              course: JSON.stringify('Pranayama Certification'),
            },
            theme: {
              color: '#3399cc',
            },
          };
          this.spinner.hide();
          const rzp = new Razorpay(options);
          rzp.open();
        } else {
          alert('Session Genration failed! please try again');
          this.spinner.hide();
        }
      });
  }
  initializePaymentForPranayamaCertification(
    data: PranayamaCertificationSignupModel,
  ) {
    this.webapiService
      .checkoutStripeForPranayamaCertification(data)
      .subscribe((res: stripePayModel) => {
        if (res.sessionId) {
          localStorage.setItem(
            localstorageKey.pranayamaStripeSessionId,
            res.sessionId,
          );
          localStorage.setItem(
            localstorageKey.pranayamaStripeDBId,
            res.payDbId,
          );
          localStorage.setItem(
            localstorageKey.pranayamaDue,
            data.dueAmount ? data.dueAmount.toString() : '0',
          );
          window.location.href = res.url;
          this.spinner.hide();
        } else {
          alert('Session Genration failed! please try again');
          this.spinner.hide();
        }
      });
  }
  newStudentCheckOut(
    data: checkoutModel,
    isRazorPay: boolean,
    pass: string,
    isPaypal: boolean = false,
  ) {
    let signup = {
      firstName: data.name,
      email: data.email.toLowerCase(),
      password: pass,
      isActive: true,
      source: 'web',
      phoneNumber: data.phoneNumber.e164Number,
      paymentCourseId: this.courseList._id,
    };
    this.webapiService.createStudent(signup).subscribe((res: any) => {
      if (res.status == 'ok') {
        sessionStorage.setItem('loginId-checkout', res.studentId);
        if (isPaypal) {
          this.initializePayPalPaymentForPranaArambha(data);
        } else if (!isRazorPay) {
          if (this.slug == routeEnum.pranOnlinePranaArambh) {
            if (data.currency == 'INR') {
              this.initializePayment(
                this.isDiscounted
                  ? stripePaymentKey.discountInr
                  : stripePaymentKey.basicInr,
                data.email,
              );
            } else if (data.currency == 'USD') {
              this.initializePayment(
                this.isDiscounted
                  ? stripePaymentKey.discountUsd
                  : stripePaymentKey.basicUsd,
                data.email,
              );
            } else if (data.currency == 'EUR') {
              this.initializePayment(
                this.isDiscounted
                  ? stripePaymentKey.discountEur
                  : stripePaymentKey.basicEur,
                data.email,
              );
            } else if (data.currency == 'USD') {
              this.initializePayment(stripePaymentKey.standardUsd, data.email);
            } else if (data.currency == 'USD') {
              this.initializePayment(stripePaymentKey.premiumUsd, data.email);
            }
          } else if (this.slug == routeEnum.foundationOfSpirituality) {
            this.initializePayment(
              data.currency == 'INR'
                ? stripePaymentKey.fosInr
                : stripePaymentKey.fosUSD,
              data.email,
            );
          }
        } else {
          this.initializeRazorPayment(data);
        }
      } else {
        alert('Fail to registered.');
        this.spinner.hide();
      }
    });
  }
  genratePass(len: number) {
    var charset =
      'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*()_-+=<>?';
    var password = '';
    for (var i = 0; i < len; i++) {
      var randomIndex = Math.floor(Math.random() * charset.length);
      password += charset.charAt(randomIndex);
    }
    return password;
  }
  initializePayment(id: string, email: string) {
    this.spinner.show();
    let val = {
      paymentBy: 'Stripe',
      priceId: id,
      custEmail: email.toLowerCase(),
      courseId: sessionStorage.getItem('tempCourse'),
      paymentStatus: 'pending',
      studentId: sessionStorage.getItem('loginId-checkout'),
    };
    this.webapiService.stripe(val).subscribe((res: any) => {
      this.spinner.hide();
      if (res.sessionId) {
        sessionStorage.setItem('session', res.sessionId);
        sessionStorage.setItem(localstorageKey.praanicPayId, res.payDbId);
        if (this.isDiscounted) {
          localStorage.setItem(localstorageKey.couponCode, this.couponCodeId);
        }
        window.location.href = res.url;
      } else {
        alert('Session Genration failed! please try again');
        this.spinner.hide();
      }
    });
  }
  initializeRazorPayment(data: checkoutModel) {
    this.spinner.show();
    let val = {
      currency: data.currency,
      paymentBy: 'Razor',
      price: this.isDiscounted ? this.offerAmount : this.amount,
      email: data.email.toLowerCase(),
      courseId: sessionStorage.getItem('tempCourse'),
      paymentStatus: 'pending',
      studentId: sessionStorage.getItem('loginId-checkout'),
    };
    this.webapiService
      .checkoutRazorpayNewPranaarabha(val)
      .subscribe((res: any) => {
        this.spinner.hide();
        if (res && res.orderId && res.razorpayKeyId) {
          const options = {
            key: res.razorpayKeyId,
            amount: res.amount,
            currency: data.currency,
            name: 'Yoga Vidya School',
            description: 'Prana Arambha Payment',
            order_id: res.orderId,
            handler: (response: any) => {
              if (this.isDiscounted) {
                localStorage.setItem(
                  localstorageKey.couponCode,
                  this.couponCodeId,
                );
              }
              sessionStorage.setItem(
                'prana_razorpay_payment_id',
                response.razorpay_payment_id,
              );
              sessionStorage.setItem(
                'prana_razorpay_order_id',
                response.razorpay_order_id,
              );
              sessionStorage.setItem(
                'prana_razorpay_signature',
                response.razorpay_signature,
              );
              sessionStorage.setItem('pranaDbPayRazor', res.payDbId);
              sessionStorage.setItem(
                'prana_razorpay_payment_amount',
                this.isDiscounted
                  ? this.offerAmount.toString()
                  : this.amount.toString(),
              );
              sessionStorage.setItem(
                'prana_razorpay_payment_currency',
                data.currency,
              );
              this.router.navigate(['/confirmation']);
            },
            prefill: {
              name: data.name,
              email: data.email,
              contact: data.phoneNumber.e164Number,
            },
            notes: {
              course: JSON.stringify(val.courseId),
            },
            theme: {
              color: '#3399cc',
            },
          };

          const rzp = new Razorpay(options);
          rzp.open();
        } else {
          alert('Session Genration failed! please try again');
          this.spinner.hide();
        }
      });
  }
  initializeRazorPaymentForPranicPurification(data: any) {
    this.spinner.show();
    this.webapiService
      .checkoutRazorpayForPranicPurification(data)
      .subscribe((res: any) => {
        this.spinner.hide();
        if (res && res.orderId && res.razorpayKey) {
          const options = {
            key: res.razorpayKey,
            amount: res.amount * 100,
            currency: res.currency,
            name: 'Yoga Vidya School',
            description: 'Pranic Purification Payment',
            order_id: res.orderId,
            handler: (response: any) => {
              sessionStorage.setItem(
                'pranic_purification_razorpay_payment_id',
                response.razorpay_payment_id,
              );
              sessionStorage.setItem(
                'pranic_purification_razorpay_order_id',
                response.razorpay_order_id,
              );
              sessionStorage.setItem(
                'pranic_purification_razorpay_signature',
                response.razorpay_signature,
              );
              sessionStorage.setItem(
                'pranic_purificationDbPayRazor',
                res.payDbId,
              );
              sessionStorage.setItem(
                'pranic_purification_razorpay_payment_amount',
                data.price,
              );
              sessionStorage.setItem(
                'pranic_purification_razorpay_payment_currency',
                res.currency,
              );
              this.router.navigate(['/confirmation']);
            },
            prefill: {
              name: res.name,
              email: res.email,
              contact: res.phoneNumber,
            },
            notes: {
              course: JSON.stringify('Pranic Purification'),
            },
            theme: {
              color: '#3399cc',
            },
          };
          const rzp = new Razorpay(options);
          rzp.open();
        } else {
          alert('Session Genration failed! please try again');
          this.spinner.hide();
        }
      });
  }
  initializePaymentForPranicPurification(data: any) {
    this.spinner.show();
    this.webapiService
      .checkoutStripeForPranicPurification(data)
      .subscribe((res: any) => {
        if (res.sessionId) {
          sessionStorage.setItem(
            localstorageKey.pranicSessionId,
            res.sessionId,
          );
          sessionStorage.setItem(localstorageKey.praanicPayId, res.payDbId);
          window.location.href = res.url;
          this.spinner.hide();
        } else {
          alert('Session Genration failed! please try again');
          this.spinner.hide();
        }
      });
  }
  initializeRazorPaymentForPranicPurificationII(data: any) {
    this.spinner.show();
    this.webapiService
      .checkoutRazorpayForPranicPurificationII(data)
      .subscribe((res: any) => {
        this.spinner.hide();
        if (res && res.orderId && res.razorpayKey) {
          const options = {
            key: res.razorpayKey,
            amount: res.amount * 100,
            currency: res.currency,
            name: 'Yoga Vidya School',
            description: 'Pranic Purification II Payment',
            order_id: res.orderId,
            handler: (response: any) => {
              sessionStorage.setItem(
                'pranic_purificationII_razorpay_payment_id',
                response.razorpay_payment_id,
              );
              sessionStorage.setItem(
                'pranic_purificationII_razorpay_order_id',
                response.razorpay_order_id,
              );
              sessionStorage.setItem(
                'pranic_purificationII_razorpay_signature',
                response.razorpay_signature,
              );
              sessionStorage.setItem(
                'pranic_purificationIIDbPayRazor',
                res.payDbId,
              );
              sessionStorage.setItem(
                'pranic_purificationII_razorpay_payment_amount',
                data.price,
              );
              sessionStorage.setItem(
                'pranic_purificationII_razorpay_payment_currency',
                res.currency,
              );
              this.router.navigate(['/confirmation']);
            },
            prefill: {
              name: res.name,
              email: res.email,
              contact: res.phoneNumber,
            },
            notes: {
              course: JSON.stringify('Pranic Purification'),
            },
            theme: {
              color: '#3399cc',
            },
          };
          const rzp = new Razorpay(options);
          rzp.open();
        } else {
          alert('Session Genration failed! please try again');
          this.spinner.hide();
        }
      });
  }
  initializePaymentForPranicPurificationII(data: any) {
    this.spinner.show();
    this.webapiService
      .checkoutStripeForPranicPurificationII(data)
      .subscribe((res: any) => {
        if (res.sessionId) {
          sessionStorage.setItem(
            localstorageKey.pranicIISessionId,
            res.sessionId,
          );
          sessionStorage.setItem(localstorageKey.praanicIIPayId, res.payDbId);
          window.location.href = res.url;
          this.spinner.hide();
        } else {
          alert('Session Genration failed! please try again');
          this.spinner.hide();
        }
      });
  }
  initializePayPalPaymentForPranicPurification(data: any) {
    this.spinner.show();
    this.webapiService
      .checkoutPaypalForPranicPurification(data)
      .subscribe((res: paypalPayModel) => {
        if (res.orderId && res.payDbId && res.approvalUrl) {
          sessionStorage.setItem('active_paypal_slug', this.slug);
          localStorage.setItem(
            localstorageKey.pranicPaypalOrderId,
            res.orderId,
          );
          localStorage.setItem(localstorageKey.pranicPaypalDBId, res.payDbId);
          window.location.href = res.approvalUrl;
          this.spinner.hide();
        } else {
          alert('Session Generation failed! please try again');
          this.spinner.hide();
        }
      });
  }
  initializePayPalPaymentForPranicPurificationII(data: any) {
    this.spinner.show();
    this.webapiService
      .checkoutPaypalForPranicPurificationII(data)
      .subscribe((res: paypalPayModel) => {
        if (res.orderId && res.payDbId && res.approvalUrl) {
          sessionStorage.setItem('active_paypal_slug', this.slug);
          localStorage.setItem(
            localstorageKey.pranicIIPaypalOrderId,
            res.orderId,
          );
          localStorage.setItem(localstorageKey.pranicIIPaypalDBId, res.payDbId);
          window.location.href = res.approvalUrl;
          this.spinner.hide();
        } else {
          alert('Session Generation failed! please try again');
          this.spinner.hide();
        }
      });
  }
  initializeRazorPaymentFor200TTC(data: TwoHundredTTCSignupModel) {
    this.webapiService
      .checkoutRazorpayFor200TTC(data)
      .subscribe((res: razorPayModel) => {
        if (res && res.orderId && res.razorpayKey) {
          const options = {
            key: res.razorpayKey,
            amount: res.amount * 100,
            currency: data.currency,
            name: 'Yoga Vidya School',
            description: '200 Hours Yoga TTC Payment',
            order_id: res.orderId,
            handler: (response: any) => {
              localStorage.setItem(
                localstorageKey['200TTCRzpId'],
                response.razorpay_payment_id,
              );
              localStorage.setItem(
                localstorageKey['200TTCRzpOrderId'],
                response.razorpay_order_id,
              );
              localStorage.setItem(
                localstorageKey['200TTCRzpSig'],
                response.razorpay_signature,
              );
              localStorage.setItem(
                localstorageKey['200TTCRzpDBId'],
                res.payDbId,
              );
              const isDue =
                !this.paymentId && data.dueAmount && data.dueAmount > 0;
              localStorage.setItem(
                localstorageKey['200TTCInstallment'],
                isDue ? '1st' : '2nd',
              );
              localStorage.setItem(
                localstorageKey['200TTCDue'],
                isDue ? data.dueAmount!.toString() : '0',
              );
              this.router.navigate(['/confirmation']);
            },
            prefill: {
              name: data.name,
              email: data.email,
              contact: data.phoneNumber,
            },
            notes: {
              course: JSON.stringify('200 Hours Yoga TTC'),
            },
            theme: {
              color: '#f5711a',
            },
          };
          this.spinner.hide();
          const rzp = new Razorpay(options);
          rzp.open();
        } else {
          alert('Session Genration failed! please try again');
          this.spinner.hide();
        }
      });
  }
  initializePaymentFor200TTC(data: TwoHundredTTCSignupModel) {
    this.webapiService
      .checkoutStripeFor200TTC(data)
      .subscribe((res: stripePayModel) => {
        if (res.sessionId) {
          localStorage.setItem(
            localstorageKey['200TTCStripeSessionId'],
            res.sessionId,
          );
          localStorage.setItem(
            localstorageKey['200TTCStripeDBId'],
            res.payDbId,
          );
          const isDue = !this.paymentId && data.dueAmount && data.dueAmount > 0;
          localStorage.setItem(
            localstorageKey['200TTCInstallment'],
            isDue ? '1st' : '2nd',
          );
          localStorage.setItem(
            localstorageKey['200TTCDue'],
            isDue ? data.dueAmount!.toString() : '0',
          );
          window.location.href = res.url;
          this.spinner.hide();
        } else {
          alert('Session Genration failed! please try again');
          this.spinner.hide();
        }
      });
  }
  initializePayPalPaymentFor200TTC(data: TwoHundredTTCSignupModel) {
    this.webapiService.checkoutPaypalFor200TTC(data).subscribe({
      next: (res: paypalPayModel) => {
        if (res && res.orderId && res.payDbId && res.approvalUrl) {
          localStorage.setItem(
            localstorageKey['200TTCPaypalOrderId'],
            res.orderId,
          );
          localStorage.setItem(
            localstorageKey['200TTCPaypalDBId'],
            res.payDbId,
          );
          const isDue = !this.paymentId && data.dueAmount && data.dueAmount > 0;
          localStorage.setItem(
            localstorageKey['200TTCInstallment'],
            isDue ? '1st' : '2nd',
          );
          localStorage.setItem(
            localstorageKey['200TTCDue'],
            isDue ? data.dueAmount!.toString() : '0',
          );
          window.location.href = res.approvalUrl;
          this.spinner.hide();
        } else {
          alert('Session Generation failed! please try again');
          this.spinner.hide();
        }
      },
      error: (err: any) => {
        this.spinner.hide();
        const msg =
          err?.error?.msg ||
          err?.error?.message ||
          'PayPal payment initialization failed. Please try again.';
        alert(msg);
      },
    });
  }
  initializeRazorPayRishi(data: SignupDataModel) {
    this.webapiService
      .checkoutRazorpayRishikesh(data)
      .subscribe((res: razorPayModel) => {
        if (res && res.orderId && res.razorpayKey) {
          const options = {
            key: res.razorpayKey,
            amount: res.amount * 100,
            currency: data.currency,
            name: 'Yoga Vidya School',
            description: '200 Hours Yoga TTC Payment',
            order_id: res.orderId,
            handler: (response: any) => {
              localStorage.setItem(
                localstorageKey.rishikesh200RzpId,
                response.razorpay_payment_id,
              );
              localStorage.setItem(
                localstorageKey.rishikesh200OrderId,
                response.razorpay_order_id,
              );
              localStorage.setItem(
                localstorageKey.rishikesh200Sig,
                response.razorpay_signature,
              );
              localStorage.setItem(
                localstorageKey.rishikesh200DBId,
                res.payDbId,
              );
              this.router.navigate(['/confirmation']);
            },
            prefill: {
              name: data.name,
              email: data.email,
              contact: data.phoneNumber,
            },
            notes: {
              course: JSON.stringify('Rishikesh 200 Hour'),
            },
            theme: {
              color: '#3399cc',
            },
          };
          this.spinner.hide();
          const rzp = new Razorpay(options);
          rzp.open();
        } else {
          alert('Session Genration failed! please try again');
          this.spinner.hide();
        }
      });
  }
  initializePayStripeRishi(data: SignupDataModel) {
    this.webapiService
      .checkoutStripeForRishikesh(data)
      .subscribe((res: stripePayModel) => {
        if (res.sessionId) {
          localStorage.setItem(
            localstorageKey.rishikesh20StripeSessionId,
            res.sessionId,
          );
          localStorage.setItem(
            localstorageKey.rishikesh200StripeDBId,
            res.payDbId,
          );
          window.location.href = res.url;
          this.spinner.hide();
        } else {
          alert('Session Genration failed! please try again');
          this.spinner.hide();
        }
      });
  }
  /**
   * PayPal checkout for Rishikesh 100 / 200 / 300 Hours Yoga TTC.
   * Currency is always forced to USD (PayPal requirement).
   */
  initializePayPalPaymentForRishikesh(data: SignupDataModel) {
    this.webapiService
      .checkoutPaypalForRishikesh(data)
      .subscribe((res: paypalPayModel) => {
        if (res.orderId && res.payDbId && res.approvalUrl) {
          localStorage.setItem(
            localstorageKey.rishikeshPaypalOrderId,
            res.orderId,
          );
          localStorage.setItem(
            localstorageKey.rishikeshPaypalDBId,
            res.payDbId,
          );
          window.location.href = res.approvalUrl;
          this.spinner.hide();
        } else {
          alert('Session Generation failed! please try again');
          this.spinner.hide();
        }
      });
  }
  extractPriceAndCurrency(
    value: string,
  ): { price: number; currency: string } | null {
    const match = value.match(/^(\d+)\s*([A-Z]+)$/);

    if (match) {
      return {
        price: parseInt(match[1], 10),
        currency: match[2],
      };
    }

    return null;
  }
  invokeStripe() {
    if (!window.document.getElementById('stripe-script')) {
      const script = window.document.createElement('script');
      script.id = 'stripe-script';
      script.type = 'text/javascript';
      script.src = 'https://js.stripe.com/v3/';
      script.onload = () => {
        this.paymentHandler = (<any>window).Stripe(paymentkey.stripeKey, {
          locale: 'auto',
        });
      };
      window.document.body.appendChild(script);
    }
  }
  loadRazorpayScript() {
    if (!document.getElementById('razorpay-script')) {
      const script = document.createElement('script');
      script.id = 'razorpay-script';
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => {};
      document.body.appendChild(script);
    }
  }
  isValidEmail(email: any) {
    // Regular expression pattern for email validation
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    // Test the email against the pattern
    return emailPattern.test(email);
  }
  initializePaymentV2(id: any, email: any, studId: any) {
    // if (this.paymentHandler && this.paymentHandler.redirectToCheckout) {
    this.spinner.show();
    let val = {
      paymentBy: 'Stripe',
      priceId: id,
      custEmail: email.toLowerCase(),
      courseId: sessionStorage.getItem('tempCourse'),
      paymentStatus: 'due',
      studentId: studId,
    };
    this.webapiService.stripe(val).subscribe((res: any) => {
      this.spinner.hide();
      if (res.sessionId) {
        sessionStorage.setItem('session', res.sessionId);
        sessionStorage.setItem(localstorageKey.praanicPayId, res.payDbId);
        window.location.href = res.url;
      } else {
        alert('Session Genration failed! please try again');
        this.spinner.hide();
      }
    });
  }
  setMode(e: any) {
    if (e.target.value == 'STRIPE') {
      this.stripeCounter = true;
      this.ccCounter = false;
    } else {
      this.checkData.currency = 'INR';
      this.stripeCounter = false;
      this.ccCounter = true;
    }
  }
  offerPrice: string = '';
  isDiscounted: boolean = false;
  offerAmount: number = 0;
  codeError: string = '';
  checkDiscount() {
    if (this.couponCode && this.checkData.code == this.couponCode) {
      this.isDiscounted = true;
      this.codeError = '';
    } else {
      this.isDiscounted = false;
      this.codeError = 'Invalid coupon code';
    }
  }
  setDiscountPrice(currency: string) {
    switch (currency) {
      case 'INR':
        this.offerPrice = '3100 INR';
        this.offerAmount = 3100;
        break;
      case 'USD':
        this.offerPrice = '50 USD';
        this.offerAmount = 50;
        break;
      case 'EUR':
        this.offerPrice = '48 EUR';
        this.offerAmount = 48;
        break;
      default:
        break;
    }
  }
  // Pixel tracking methods
  private trackCheckoutPageView() {
    const courseName = this.getCourseName(this.slug);
    this.pixelTracking.trackPageView(
      `checkout-${this.slug}`,
      `Checkout - ${courseName}`,
    );
    this.pixelTracking.trackViewContent('checkout_page', this.slug);
  }
  private getCourseName(slug: string): string {
    const courseNames: { [key: string]: string } = {
      [routeEnum.rishikesh100]: '100-Hour Yoga Teacher Training',
      [routeEnum.rishkesh200]: '200-Hour Yoga Teacher Training',
      [routeEnum.rishikesh300]: '300-Hour Yoga Teacher Training',
      [routeEnum.bali100]: '100-Hour Yoga Teacher Training Bali',
      [routeEnum.bali200]: '200-Hour Yoga Teacher Training Bali',
      [routeEnum.bali300]: '300-Hour Yoga Teacher Training Bali',
    };
    return courseNames[slug] || 'Yoga Teacher Training';
  }
  //#region retreat
  retreatsCheckout(
    data: checkoutModel,
    isRazorPay: boolean,
    isPaypal: boolean = false,
  ) {
    let room = this.roomList.find((item) => item.value == data.package);

    // PayPal enforces USD as the only accepted currency
    const effectiveCurrency = isPaypal ? this.PAYPAL_CURRENCY : data.currency;

    const isRishikesh = this.slug === routeEnum.rishikeshRetreat;

    let retreatData: SignupDataModel = {
      name: data.name,
      email: data.email.toLowerCase(),
      phoneNumber: data.phoneNumber.e164Number,
      room: room?.name,
      price: this.amount,
      currency: effectiveCurrency,
      month: isRishikesh ? 'March, 2027' : 'September, 2026',
      courseType: isRishikesh ? 'rishikesh-retreat' : 'mysore-retreat',
    };
    if (isPaypal) {
      this.initializePayPalPaymentForRetreat(retreatData);
    } else if (isRazorPay) {
      this.initializeRazorPayRetreat(retreatData);
    } else {
      this.initializePayStripeRetreat(retreatData);
    }
  }
  initializeRazorPayRetreat(data: SignupDataModel) {
    const isRishikesh = this.slug === routeEnum.rishikeshRetreat;
    const retreatDesc = isRishikesh
      ? 'The Essence of Yoga – Rishikesh Retreat 2027 Payment'
      : 'The Essence of Yoga – Mysore Retreat 2026 Payment';

    this.webapiService
      .checkoutRazorpayRetreat(data)
      .subscribe((res: razorPayModel) => {
        if (res && res.orderId && res.razorpayKey) {
          const options = {
            key: res.razorpayKey,
            amount: res.amount * 100,
            currency: data.currency,
            name: 'Yoga Vidya School',
            description: retreatDesc,
            order_id: res.orderId,
            handler: (response: any) => {
              localStorage.setItem(
                localstorageKey.retreatRzpId,
                response.razorpay_payment_id,
              );
              localStorage.setItem(
                localstorageKey.retreatOrderId,
                response.razorpay_order_id,
              );
              localStorage.setItem(
                localstorageKey.retreatSig,
                response.razorpay_signature,
              );
              localStorage.setItem(localstorageKey.retreatDBId, res.payDbId);
              this.router.navigate(['/confirmation']);
            },
            prefill: {
              name: data.name,
              email: data.email,
              contact: data.phoneNumber,
            },
            notes: {
              course: JSON.stringify(retreatDesc),
            },
            theme: {
              color: '#3399cc',
            },
          };
          this.spinner.hide();
          const rzp = new Razorpay(options);
          rzp.open();
        } else {
          alert('Session Genration failed! please try again');
          this.spinner.hide();
        }
      });
  }
  initializePayStripeRetreat(data: SignupDataModel) {
    this.webapiService
      .checkoutStripeForRetreat(data)
      .subscribe((res: stripePayModel) => {
        if (res.sessionId) {
          localStorage.setItem(
            localstorageKey.retreatStripeSessionId,
            res.sessionId,
          );
          localStorage.setItem(localstorageKey.retreatStripeDBId, res.payDbId);
          window.location.href = res.url;
          this.spinner.hide();
        } else {
          alert('Session Genration failed! please try again');
          this.spinner.hide();
        }
      });
  }
  initializePayPalPaymentForRetreat(data: SignupDataModel) {
    this.webapiService
      .checkoutPaypalForRetreat(data)
      .subscribe((res: paypalPayModel) => {
        if (res.orderId && res.payDbId && res.approvalUrl) {
          localStorage.setItem(
            localstorageKey.retreatPaypalOrderId,
            res.orderId,
          );
          localStorage.setItem(localstorageKey.retreatPaypalDBId, res.payDbId);
          window.location.href = res.approvalUrl;
          this.spinner.hide();
        } else {
          alert('Session Generation failed! please try again');
          this.spinner.hide();
        }
      });
  }
  //#endregion
  //#region personal guidance
  personalGuidanceCheckout(
    data: checkoutModel,
    isRazorPay: boolean,
    isPaypal: boolean = false,
  ) {
    const effectiveCurrency = isPaypal ? this.PAYPAL_CURRENCY : data.currency;
    let personalGuidanceData: SignupDataModel = {
      name: data.name,
      email: data.email.toLowerCase(),
      phoneNumber: data.phoneNumber.e164Number,
      courseType: this.feesData[0].title,
      price: this.amount,
      currency: effectiveCurrency,
      selectedDate: data.appointmentDate.toDateString(),
      selectedSlot: data.appointmentTime,
    };
    if (isPaypal) {
      this.initializePayPalPaymentForPg(personalGuidanceData);
    } else if (isRazorPay) {
      this.initializeRazorPayPersonalGuidance(personalGuidanceData);
    } else {
      this.initializePayStripePersonalGuidance(personalGuidanceData);
    }
  }
  initializeRazorPayPersonalGuidance(data: SignupDataModel) {
    this.webapiService
      .checkoutRazorpayPg(data)
      .subscribe((res: razorPayModel) => {
        if (res && res.orderId && res.razorpayKey) {
          const options = {
            key: res.razorpayKey,
            amount: res.amount * 100,
            currency: data.currency,
            name: 'Yoga Vidya School',
            description: `Personal Guidance - ${data.courseType}`,
            order_id: res.orderId,
            handler: (response: any) => {
              localStorage.setItem(
                localstorageKey.pgRzpId,
                response.razorpay_payment_id,
              );
              localStorage.setItem(
                localstorageKey.pgOrderId,
                response.razorpay_order_id,
              );
              localStorage.setItem(
                localstorageKey.pgSig,
                response.razorpay_signature,
              );
              localStorage.setItem(localstorageKey.pgDBId, res.payDbId);
              this.router.navigate(['/confirmation']);
            },
            prefill: {
              name: data.name,
              email: data.email,
              contact: data.phoneNumber,
            },
            notes: {
              course: JSON.stringify(`Personal Guidance - ${data.courseType}`),
            },
            theme: {
              color: '#f47019',
            },
          };
          this.spinner.hide();
          const rzp = new Razorpay(options);
          rzp.open();
        } else {
          alert('Session Genration failed! please try again');
          this.spinner.hide();
        }
      });
  }
  initializePayStripePersonalGuidance(data: SignupDataModel) {
    this.webapiService
      .checkoutStripeForPg(data)
      .subscribe((res: stripePayModel) => {
        if (res.sessionId) {
          localStorage.setItem(
            localstorageKey.pgStripeSessionId,
            res.sessionId,
          );
          localStorage.setItem(localstorageKey.pgStripeDBId, res.payDbId);
          window.location.href = res.url;
          this.spinner.hide();
        } else {
          alert('Session Genration failed! please try again');
          this.spinner.hide();
        }
      });
  }
  initializePayPalPaymentForPg(data: SignupDataModel) {
    this.webapiService
      .checkoutPaypalForPg(data)
      .subscribe((res: paypalPayModel) => {
        if (res.orderId && res.payDbId && res.approvalUrl) {
          localStorage.setItem(localstorageKey.pgPaypalOrderId, res.orderId);
          localStorage.setItem(localstorageKey.pgPaypalDBId, res.payDbId);
          window.location.href = res.approvalUrl;
          this.spinner.hide();
        } else {
          alert('Session Genration failed! please try again');
          this.spinner.hide();
        }
      });
  }
  initializePayPalPaymentForPranaArambha(data: checkoutModel) {
    this.spinner.show();
    let val = {
      price: this.isDiscounted ? this.offerAmount : this.amount,
      currency: this.PAYPAL_CURRENCY,
      email: data.email.toLowerCase(),
      courseId: sessionStorage.getItem('tempCourse'),
      paymentStatus: 'pending',
      studentId: sessionStorage.getItem('loginId-checkout'),
    };
    this.webapiService
      .checkoutPaypalForPranaArambha(val)
      .subscribe((res: paypalPayModel) => {
        if (res.orderId && res.payDbId && res.approvalUrl) {
          if (this.isDiscounted) {
            localStorage.setItem(localstorageKey.couponCode, this.couponCodeId);
          }
          localStorage.setItem(
            localstorageKey.pranaArambhaPaypalOrderId,
            res.orderId,
          );
          localStorage.setItem(
            localstorageKey.pranaArambhaPaypalDBId,
            res.payDbId,
          );
          window.location.href = res.approvalUrl;
          this.spinner.hide();
        } else {
          alert('Session Genration failed! please try again');
          this.spinner.hide();
        }
      });
  }
  //#endregion
  //#region Mysore TTC
  initializeRazorPayMysoreTTC(data: SignupDataModel) {
    this.webapiService
      .checkoutRazorpayMysoreTTC(data)
      .subscribe((res: razorPayModel) => {
        if (res && res.orderId && res.razorpayKey) {
          const courseLabel =
            data.hour === 100 ? 'Mysore 100 Hour' : 'Mysore 200 Hour';
          const options = {
            key: res.razorpayKey,
            amount: res.amount * 100,
            currency: data.currency,
            name: 'Yoga Vidya School',
            description: `${courseLabel} Yoga TTC Payment`,
            order_id: res.orderId,
            handler: (response: any) => {
              localStorage.setItem(
                localstorageKey.mysoreTTCRzpId,
                response.razorpay_payment_id,
              );
              localStorage.setItem(
                localstorageKey.mysoreTTCOrderId,
                response.razorpay_order_id,
              );
              localStorage.setItem(
                localstorageKey.mysoreTTCSig,
                response.razorpay_signature,
              );
              localStorage.setItem(localstorageKey.mysoreTTCDBId, res.payDbId);
              this.router.navigate(['/confirmation']);
            },
            prefill: {
              name: data.name,
              email: data.email,
              contact: data.phoneNumber,
            },
            notes: {
              course: JSON.stringify(courseLabel),
            },
            theme: {
              color: '#f47019',
            },
          };
          this.spinner.hide();
          const rzp = new Razorpay(options);
          rzp.open();
        } else {
          alert('Session Genration failed! please try again');
          this.spinner.hide();
        }
      });
  }
  initializePayStripeMysoreTTC(data: SignupDataModel) {
    this.webapiService
      .checkoutStripeForMysoreTTC(data)
      .subscribe((res: stripePayModel) => {
        if (res.sessionId) {
          localStorage.setItem(
            localstorageKey.mysoreTTCStripeSessionId,
            res.sessionId,
          );
          localStorage.setItem(
            localstorageKey.mysoreTTCStripeDBId,
            res.payDbId,
          );
          window.location.href = res.url;
          this.spinner.hide();
        } else {
          alert('Session Genration failed! please try again');
          this.spinner.hide();
        }
      });
  }
  initializePayPalPaymentForMysoreTTC(data: SignupDataModel) {
    this.webapiService
      .checkoutPaypalForMysoreTTC(data)
      .subscribe((res: paypalPayModel) => {
        if (res.orderId && res.payDbId && res.approvalUrl) {
          localStorage.setItem(
            localstorageKey.mysoreTTCPaypalOrderId,
            res.orderId,
          );
          localStorage.setItem(
            localstorageKey.mysoreTTCPaypalDBId,
            res.payDbId,
          );
          window.location.href = res.approvalUrl;
          this.spinner.hide();
        } else {
          alert('Session Generation failed! please try again');
          this.spinner.hide();
        }
      });
  }
  //#endregion
}
class courseListDto {
  _id: string = '';
  coursetitle: string = '';
  priceId: string = '';
  feeInfo: feeInfoDto[] = [];
}
interface feeInfoDto {
  title: string;
  data: feesDto[];
}

interface CalendarDay {
  date: Date;
  value: string;
  dayNumber: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  isPast: boolean;
  isWeekend: boolean;
}
