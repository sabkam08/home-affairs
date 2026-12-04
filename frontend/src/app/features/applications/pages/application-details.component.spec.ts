import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';

import { AuthService } from '../../../core/auth/auth.service';
import { ErrorService } from '../../../core/api/error.service';
import { WorkflowApiService } from '../../workflow/workflow-api.service';
import { ApplicationApiService } from '../services/application-api.service';
import { ApplicationDetailsComponent } from './application-details.component';

describe('ApplicationDetailsComponent', () => {
  it('loads assigned applications through the staff endpoint for practitioners', async () => {
    const api = {
      getById: vi.fn(),
      getAssignedApplication: vi.fn()
        .mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 }))),
      getHistory: vi.fn().mockReturnValue(of([]))
    };

    await TestBed.configureTestingModule({
      imports: [ApplicationDetailsComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(convertToParamMap({ applicationId: 'application-id' })) }
        },
        { provide: ApplicationApiService, useValue: api },
        {
          provide: WorkflowApiService,
          useValue: { getAvailableTransitions: () => of([]) }
        },
        {
          provide: AuthService,
          useValue: { hasPermission: (permission: string) => permission === 'APPLICATION.PROCESS' }
        },
        {
          provide: ErrorService,
          useValue: {
            fromHttpError: () => ({
              status: 500,
              title: 'Unable to load',
              message: 'Please retry the request.',
              validationErrors: {}
            })
          }
        }
      ]
    }).compileComponents();

    const fixture = TestBed.createComponent(ApplicationDetailsComponent);
    fixture.detectChanges();

    expect(api.getAssignedApplication).toHaveBeenCalledWith('application-id');
    expect(api.getById).not.toHaveBeenCalled();
  });

  it('shows a retryable error when the application cannot be loaded', async () => {
    const api = {
      getById: vi.fn()
        .mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 500 })))
        .mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 500 }))),
      getHistory: vi.fn().mockReturnValue(of([]))
    };

    await TestBed.configureTestingModule({
      imports: [ApplicationDetailsComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(convertToParamMap({ applicationId: 'application-id' })) }
        },
        { provide: ApplicationApiService, useValue: api },
        {
          provide: WorkflowApiService,
          useValue: { getAvailableTransitions: () => of([]) }
        },
        {
          provide: AuthService,
          useValue: { hasPermission: vi.fn().mockReturnValue(false) }
        },
        {
          provide: ErrorService,
          useValue: {
            fromHttpError: () => ({
              status: 500,
              title: 'Unable to load',
              message: 'Please retry the request.',
              validationErrors: {}
            })
          }
        }
      ]
    }).compileComponents();

    const fixture = TestBed.createComponent(ApplicationDetailsComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Please retry the request.');

    const retry = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    retry.click();
    fixture.detectChanges();

    expect(api.getById).toHaveBeenCalledTimes(2);
    expect(fixture.nativeElement.textContent).toContain('Please retry the request.');
  });
});
