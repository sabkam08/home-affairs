import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';

import { AuthService } from '../../../core/auth/auth.service';
import { ErrorService } from '../../../core/api/error.service';
import { ApplicationApiService } from '../services/application-api.service';
import { MyApplicationsComponent } from './my-applications.component';

describe('MyApplicationsComponent', () => {
  let api: { getMine: ReturnType<typeof vi.fn> };
  let auth: { hasPermission: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    api = { getMine: vi.fn() };
    auth = { hasPermission: vi.fn().mockReturnValue(false) };

    await TestBed.configureTestingModule({
      imports: [MyApplicationsComponent],
      providers: [
        provideRouter([]),
        { provide: ApplicationApiService, useValue: api },
        { provide: AuthService, useValue: auth },
        {
          provide: ErrorService,
          useValue: {
            fromHttpError: () => ({
              status: 500,
              title: 'Request failed',
              message: 'Please try again.',
              validationErrors: {}
            })
          }
        }
      ]
    }).compileComponents();
  });

  it('shows a retryable error instead of an empty state when loading fails', () => {
    api.getMine
      .mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 500 })))
      .mockReturnValueOnce(of([]));

    const fixture = TestBed.createComponent(MyApplicationsComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Please try again.');
    expect(fixture.nativeElement.textContent).not.toContain('No applications yet');

    const retry = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    retry.click();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('No applications yet');
    expect(api.getMine).toHaveBeenCalledTimes(2);
  });

  it('does not show the create link without create permission', () => {
    api.getMine.mockReturnValue(of([]));

    const fixture = TestBed.createComponent(MyApplicationsComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('a[routerLink="/applications/new"]')).toBeNull();
  });
});
