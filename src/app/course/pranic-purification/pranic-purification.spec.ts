import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { of } from 'rxjs';
import { NgxSpinnerService } from 'ngx-spinner';

import { PranicPurification } from './pranic-purification';
import { WebapiService } from '../../webapi.service';

describe('PranicPurification (/pranic-path)', () => {
  let component: PranicPurification;
  let fixture: ComponentFixture<PranicPurification>;
  let webapiSpy: jasmine.SpyObj<WebapiService>;

  beforeEach(async () => {
    webapiSpy = jasmine.createSpyObj<WebapiService>('WebapiService', [
      'getCourseById',
    ]);
    webapiSpy.getCourseById.and.callFake((req: { slug: string }) =>
      of({
        data: [
          {
            slug: req.slug,
            feeInfo: [
              {
                title: 'Price',
                data: [
                  { currency: 'USD', amount: 144 },
                  { currency: 'INR', amount: 9998 },
                ],
              },
            ],
          },
        ],
      }),
    );

    const spinnerSpy = jasmine.createSpyObj<NgxSpinnerService>(
      'NgxSpinnerService',
      ['show', 'hide'],
    );
    const routerSpy = jasmine.createSpyObj<Router>('Router', ['navigate']);

    await TestBed.configureTestingModule({
      imports: [PranicPurification],
      providers: [
        { provide: WebapiService, useValue: webapiSpy },
        { provide: NgxSpinnerService, useValue: spinnerSpy },
        { provide: Router, useValue: routerSpy },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { routeConfig: { path: 'pranic-path' } } },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(PranicPurification);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create and render Pranic Purification II 5:30 PM IST timing and Pranic Bodh two private sessions details', () => {
    expect(component).toBeTruthy();
    const el: HTMLElement = fixture.nativeElement;
    const cards = Array.from(el.querySelectorAll('.progression-card'));
    expect(cards.length).toBe(2);

    const card2Text = cards[0].textContent || '';
    expect(card2Text).toContain('Pranic Purification II');
    expect(card2Text).toContain('Classes will be led at 5:30 PM IST.');

    const card3Text = cards[1].textContent || '';
    expect(card3Text).toContain('Pranic Bodh');
    expect(card3Text).toContain(
      'Includes two 20-minute private sessions with Prashantji.',
    );

    const progTitle = el.querySelector(
      '.progression-section-title',
    ) as HTMLElement;
    expect(progTitle).toBeTruthy();
    expect(
      parseFloat(getComputedStyle(progTitle).fontSize),
    ).toBeGreaterThanOrEqual(24);
  });
});
