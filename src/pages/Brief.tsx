import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { ArrowLeft, ArrowRight, Check, Loader2, Phone } from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { getAttribution } from '@/lib/attribution';
import { trackBriefFormSubmitted } from '@/utils/analytics';
import {
  AREA_OPTIONS,
  ARTWORK_OPTIONS,
  BUDGET_LABELS,
  ENVIRONMENT_OPTIONS,
  FORMAT_PREFERENCE_OPTIONS,
  GO_LIVE_OPTIONS,
  OBJECTIVE_OPTIONS,
  budgetAmountFor,
  matchOptions,
  type GoLiveWindow,
} from '@/data/briefOptions';

const DRAFT_KEY = 'mbl.brief.draft.v2';
const PHONE_DISPLAY = '020 4524 3019';
const PHONE_TEL = 'tel:+442045243019';

type Draft = {
  submission_id: string;
  step: number;
  areas: string[];
  environments: string[];
  formatPreference: string;
  goLive: GoLiveWindow | '';
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  budget: string;
  objectives: string[];
  artwork: string;
  notes: string;
  name: string;
  email: string;
  phone: string;
  company: string;
  jobTitle: string;
};

const newId = (): string => {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    /* fall through */
  }
  // RFC4122-ish fallback for very old browsers
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
};

const emptyDraft = (): Draft => ({
  submission_id: newId(),
  step: 0,
  areas: [],
  environments: [],
  formatPreference: '',
  goLive: '',
  startDate: '',
  endDate: '',
  budget: '',
  objectives: [],
  artwork: '',
  notes: '',
  name: '',
  email: '',
  phone: '',
  company: '',
  jobTitle: '',
});

const readDraft = (): Draft | null => {
  try {
    const raw = window.sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.submission_id) return null;
    return { ...emptyDraft(), ...parsed } as Draft;
  } catch {
    return null;
  }
};

const writeDraft = (d: Draft) => {
  try {
    window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(d));
  } catch {
    /* ignore */
  }
};

const clearDraft = () => {
  try {
    window.sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    /* ignore */
  }
};

/** Draft from storage, merged with any ?area=&budget=&env= prefill. */
const initialDraft = (): Draft => {
  const draft = readDraft() || emptyDraft();
  try {
    const params = new URLSearchParams(window.location.search);
    const areas = matchOptions(params.get('area'), AREA_OPTIONS);
    const envs = matchOptions(params.get('env'), ENVIRONMENT_OPTIONS);
    const budget = matchOptions(params.get('budget'), BUDGET_LABELS)[0];
    const prefilled = areas.length > 0 || envs.length > 0 || !!budget;
    if (areas.length) draft.areas = areas;
    if (envs.length) draft.environments = envs;
    if (budget) draft.budget = budget;
    if (prefilled) draft.step = 0;
  } catch {
    /* ignore */
  }
  draft.step = Math.min(Math.max(Number(draft.step) || 0, 0), 2);
  return draft;
};

const todayISO = () => {
  const d = new Date();
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const isValidPhone = (p: string) => {
  const digits = p.replace(/\D/g, '');
  return /^[+\d\s().-]+$/.test(p.trim()) && digits.length >= 10 && digits.length <= 15;
};

// ---------------------------------------------------------------------------
// UI bits

type ChipGroupProps = {
  options: readonly string[];
  value: string | string[];
  onChange: (v: string | string[]) => void;
  multiple?: boolean;
  labelledBy: string;
};

const ChipGroup = ({ options, value, onChange, multiple = false, labelledBy }: ChipGroupProps) => {
  const toggle = (option: string) => {
    if (multiple && Array.isArray(value)) {
      onChange(value.includes(option) ? value.filter((v) => v !== option) : [...value, option]);
    } else {
      // single select: tap again to clear
      onChange(value === option ? '' : option);
    }
  };

  return (
    <div className="flex flex-wrap gap-2" role="group" aria-labelledby={labelledBy}>
      {options.map((option) => {
        const selected = Array.isArray(value) ? value.includes(option) : value === option;
        return (
          <button
            key={option}
            type="button"
            aria-pressed={selected}
            onClick={() => toggle(option)}
            className={cn(
              'inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-medium transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
              selected
                ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                : 'border-border bg-background text-foreground hover:border-primary/60 hover:bg-muted'
            )}
          >
            {selected && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
            {option}
          </button>
        );
      })}
    </div>
  );
};

const Question = ({
  id,
  label,
  hint,
  required,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  required?: boolean;
  error?: string | null;
  children: React.ReactNode;
}) => (
  <fieldset className="space-y-3">
    <legend id={id} className="text-base font-semibold text-foreground">
      {label}
      {required ? (
        <span className="text-primary" aria-hidden="true"> *</span>
      ) : (
        <span className="ml-1 text-sm font-normal text-muted-foreground">(optional)</span>
      )}
    </legend>
    {hint && <p className="-mt-1 text-sm text-muted-foreground">{hint}</p>}
    {children}
    {error && (
      <p className="text-sm text-destructive" role="alert">
        {error}
      </p>
    )}
  </fieldset>
);

const FieldError = ({ id, msg }: { id: string; msg?: string | null }) =>
  msg ? (
    <p id={id} className="text-sm text-destructive" role="alert">
      {msg}
    </p>
  ) : null;

const STEPS = [
  { title: 'What & where', subtitle: 'Where in London and which media are you thinking about?' },
  { title: 'When & how much', subtitle: 'Rough timings and budget are fine — we will refine them with you.' },
  { title: 'Your details', subtitle: 'A London OOH specialist will call you to talk through your plan.' },
];

// ---------------------------------------------------------------------------

export default function Brief() {
  const navigate = useNavigate();
  const [draft, setDraft] = useState<Draft>(initialDraft);
  const [hp, setHp] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [showStepErrors, setShowStepErrors] = useState(false);
  const topRef = useRef<HTMLDivElement>(null);
  const firstRender = useRef(true);

  const step = draft.step;

  // Persist draft
  useEffect(() => {
    writeDraft(draft);
  }, [draft]);

  // Scroll to top of form when step changes (not on first load)
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    setShowStepErrors(false);
    try {
      topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch {
      /* ignore */
    }
  }, [step]);

  const update = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));

  const touch = (key: string) => setTouched((t) => ({ ...t, [key]: true }));

  // ---- validation --------------------------------------------------------
  const today = todayISO();

  const errors = useMemo(() => {
    const e: Record<string, string | null> = {};
    // step 1
    e.areas = draft.areas.length ? null : 'Choose at least one area.';
    e.environments = draft.environments.length ? null : 'Choose at least one environment (or "Not sure – advise me").';
    // step 2
    e.goLive = draft.goLive ? null : 'Let us know roughly when you want to go live.';
    if (draft.goLive === 'date') {
      if (!draft.startDate) e.startDate = 'Pick a start date.';
      else if (draft.startDate < today) e.startDate = 'Start date can’t be in the past.';
      else e.startDate = null;
    } else {
      e.startDate = null;
    }
    if (draft.endDate) {
      const floor = draft.goLive === 'date' && draft.startDate ? draft.startDate : today;
      e.endDate = draft.endDate < floor ? 'End date must be after the start date.' : null;
    } else {
      e.endDate = null;
    }
    e.budget = draft.budget ? null : 'Pick a budget range — “Not sure yet” is fine.';
    // step 3
    e.name = draft.name.trim().length >= 2 ? null : 'Please enter your full name.';
    e.email = EMAIL_RE.test(draft.email.trim()) ? null : 'Please enter a valid work email.';
    e.phone = isValidPhone(draft.phone) ? null : 'Please enter a valid phone number so we can call you.';
    e.company = draft.company.trim().length >= 1 ? null : 'Please enter your company name.';
    return e;
  }, [draft, today]);

  const stepFields: string[][] = [
    ['areas', 'environments'],
    ['goLive', 'startDate', 'endDate', 'budget'],
    ['name', 'email', 'phone', 'company'],
  ];

  const stepValid = (s: number) => stepFields[s].every((f) => !errors[f]);
  const canContinue = stepValid(step);

  const showErr = (field: string) => (showStepErrors || touched[field] ? errors[field] : null);

  // ---- navigation --------------------------------------------------------
  const goNext = () => {
    if (!canContinue) {
      setShowStepErrors(true);
      return;
    }
    update('step', Math.min(step + 1, 2));
  };

  const goBack = () => update('step', Math.max(step - 1, 0));

  // ---- submit ------------------------------------------------------------
  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (step !== 2) {
      goNext();
      return;
    }
    if (![0, 1, 2].every(stepValid)) {
      setShowStepErrors(true);
      // Jump back to the first incomplete step
      const firstBad = [0, 1, 2].find((s) => !stepValid(s));
      if (firstBad !== undefined && firstBad !== step) update('step', firstBad);
      return;
    }
    if (submittingRef.current) return;
    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      const nameParts = draft.name.trim().split(/\s+/);
      const firstname = nameParts[0] || '';
      const lastname = nameParts.slice(1).join(' ');
      const budget_amount = budgetAmountFor(draft.budget);
      const objective = draft.objectives.length ? draft.objectives.join(', ') : 'Not specified';
      const start_month = draft.goLive === 'date' && draft.startDate ? draft.startDate : null;
      const end_date = draft.endDate || null;
      const creative_status = draft.artwork || 'Not specified';
      const format_preference = draft.formatPreference || 'Not specified';
      const { attribution, first_touch } = getAttribution();

      const body = {
        submission_id: draft.submission_id,
        firstname,
        lastname,
        email: draft.email.trim(),
        phone: draft.phone.trim(),
        company: draft.company.trim(),
        jobtitle: draft.jobTitle.trim(),
        budget_band: draft.budget,
        budget_amount,
        objective,
        target_areas: draft.areas,
        formats: draft.environments,
        format_preference,
        go_live_window: draft.goLive || null,
        start_month,
        end_date,
        creative_status,
        notes: draft.notes.trim(),
        source_path: window.location.pathname,
        attribution,
        first_touch,
        hp,
      };

      const { data, error } = await supabase.functions.invoke('submit-brief', { body });

      if (error) throw new Error(error.message || 'Submission failed');
      const res = (data || {}) as { ok?: boolean; error?: string; submission_id?: string; urn?: string | null };
      if (res.ok !== true) throw new Error(res.error || 'Submission failed');

      try {
        trackBriefFormSubmitted({
          plan_value: budget_amount ?? 0,
          location: draft.areas.join(', '),
          formats_count: draft.environments.length,
        });
      } catch {
        /* analytics must never block */
      }

      const goLiveLabel = GO_LIVE_OPTIONS.find((o) => o.value === draft.goLive)?.label || '';
      const params = new URLSearchParams({
        firstname,
        budget: draft.budget,
        objective,
        target_areas: draft.areas.join(','),
        formats: draft.environments.join(','),
        start_month: start_month || '',
        go_live: goLiveLabel,
        end_month: end_date || '',
        creative_status,
        notes: draft.notes.trim(),
        market: draft.areas.join(', '),
        audience: '',
        format_preference,
      });
      if (res.urn) params.set('urn', res.urn);

      clearDraft();
      navigate(`/thank-you?${params.toString()}`);
    } catch (err: unknown) {
      console.error('Error submitting brief:', err);
      toast.error('Sorry — we couldn’t send your brief just now.', {
        description: `Your answers are saved. Please try again, or call us on ${PHONE_DISPLAY}.`,
        duration: 10000,
        action: {
          label: 'Call us',
          onClick: () => {
            window.location.href = PHONE_TEL;
          },
        },
      });
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  // ---- render ------------------------------------------------------------
  const progress = ((step + 1) / STEPS.length) * 100;

  const renderStep1 = () => (
    <div className="space-y-8">
      <Question id="q-areas" label="Where in London?" hint="Pick as many as you like." required error={showErr('areas')}>
        <ChipGroup
          labelledBy="q-areas"
          options={AREA_OPTIONS}
          value={draft.areas}
          multiple
          onChange={(v) => {
            touch('areas');
            update('areas', v as string[]);
          }}
        />
      </Question>

      <Question
        id="q-env"
        label="Which environments?"
        hint="Not sure? Pick “Not sure – advise me” and we’ll recommend the mix."
        required
        error={showErr('environments')}
      >
        <ChipGroup
          labelledBy="q-env"
          options={ENVIRONMENT_OPTIONS}
          value={draft.environments}
          multiple
          onChange={(v) => {
            touch('environments');
            update('environments', v as string[]);
          }}
        />
      </Question>

      <Question id="q-format" label="Static or digital?">
        <ChipGroup
          labelledBy="q-format"
          options={FORMAT_PREFERENCE_OPTIONS}
          value={draft.formatPreference}
          onChange={(v) => update('formatPreference', v as string)}
        />
      </Question>
    </div>
  );

  const renderStep2 = () => (
    <div className="space-y-8">
      <Question id="q-golive" label="When do you want to go live?" required error={showErr('goLive')}>
        <ChipGroup
          labelledBy="q-golive"
          options={GO_LIVE_OPTIONS.map((o) => o.label)}
          value={GO_LIVE_OPTIONS.find((o) => o.value === draft.goLive)?.label || ''}
          onChange={(label) => {
            touch('goLive');
            const opt = GO_LIVE_OPTIONS.find((o) => o.label === label);
            update('goLive', (opt?.value || '') as Draft['goLive']);
          }}
        />
        <div className="grid grid-cols-1 gap-4 pt-1 sm:grid-cols-2">
          {draft.goLive === 'date' && (
            <div className="space-y-1.5">
              <Label htmlFor="start-date">Start date *</Label>
              <Input
                id="start-date"
                type="date"
                min={today}
                value={draft.startDate}
                onChange={(e) => update('startDate', e.target.value)}
                onBlur={() => touch('startDate')}
                aria-invalid={!!showErr('startDate')}
                aria-describedby="start-date-err"
                className="h-11"
              />
              <FieldError id="start-date-err" msg={showErr('startDate')} />
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="end-date">
              End date <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <Input
              id="end-date"
              type="date"
              min={draft.goLive === 'date' && draft.startDate ? draft.startDate : today}
              value={draft.endDate}
              onChange={(e) => {
                touch('endDate');
                update('endDate', e.target.value);
              }}
              aria-invalid={!!showErr('endDate')}
              aria-describedby="end-date-err"
              className="h-11"
            />
            <FieldError id="end-date-err" msg={showErr('endDate')} />
          </div>
        </div>
      </Question>

      <Question id="q-budget" label="Roughly what budget?" hint="Media spend, excluding VAT." required error={showErr('budget')}>
        <ChipGroup
          labelledBy="q-budget"
          options={BUDGET_LABELS}
          value={draft.budget}
          onChange={(v) => {
            touch('budget');
            update('budget', v as string);
          }}
        />
      </Question>

      <Question id="q-objective" label="What’s the goal?" hint="Pick any that apply.">
        <ChipGroup
          labelledBy="q-objective"
          options={OBJECTIVE_OPTIONS}
          value={draft.objectives}
          multiple
          onChange={(v) => update('objectives', v as string[])}
        />
      </Question>

      <Question id="q-artwork" label="Artwork status">
        <ChipGroup
          labelledBy="q-artwork"
          options={ARTWORK_OPTIONS}
          value={draft.artwork}
          onChange={(v) => update('artwork', v as string)}
        />
      </Question>

      <div className="space-y-2">
        <Label htmlFor="notes" className="text-base font-semibold">
          Anything else we should know? <span className="text-sm font-normal text-muted-foreground">(optional)</span>
        </Label>
        <Textarea
          id="notes"
          rows={4}
          maxLength={2000}
          value={draft.notes}
          onChange={(e) => update('notes', e.target.value)}
          placeholder="Audience, specific sites, competitor activity, key dates…"
        />
      </div>
    </div>
  );

  const textField = (
    key: 'name' | 'email' | 'phone' | 'company' | 'jobTitle',
    label: string,
    opts: { type?: string; autoComplete: string; inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode']; required?: boolean; placeholder?: string }
  ) => {
    const err = opts.required ? showErr(key) : null;
    return (
      <div className="space-y-1.5">
        <Label htmlFor={`f-${key}`}>
          {label}
          {opts.required ? (
            <span className="text-primary" aria-hidden="true"> *</span>
          ) : (
            <span className="font-normal text-muted-foreground"> (optional)</span>
          )}
        </Label>
        <Input
          id={`f-${key}`}
          name={key}
          type={opts.type || 'text'}
          autoComplete={opts.autoComplete}
          inputMode={opts.inputMode}
          placeholder={opts.placeholder}
          required={opts.required}
          value={draft[key]}
          onChange={(e) => update(key, e.target.value)}
          onBlur={() => touch(key)}
          aria-invalid={!!err}
          aria-describedby={`f-${key}-err`}
          className="h-11"
        />
        <FieldError id={`f-${key}-err`} msg={err} />
      </div>
    );
  };

  const renderStep3 = () => (
    <div className="space-y-5">
      {textField('name', 'Full name', { autoComplete: 'name', required: true })}
      {textField('email', 'Work email', { type: 'email', autoComplete: 'email', inputMode: 'email', required: true })}
      {textField('phone', 'Phone', { type: 'tel', autoComplete: 'tel', inputMode: 'tel', required: true, placeholder: 'e.g. 07700 900123' })}
      <p className="-mt-3 text-sm text-muted-foreground">We call every brief — usually the same working day.</p>
      {textField('company', 'Company', { autoComplete: 'organization', required: true })}
      {textField('jobTitle', 'Job title', { autoComplete: 'organization-title' })}

      {/* Honeypot: hidden from humans, bots tend to fill it */}
      <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px', top: 'auto', width: 1, height: 1, overflow: 'hidden' }}>
        <label htmlFor="hp">Leave this field empty</label>
        <input id="hp" name="hp" type="text" tabIndex={-1} autoComplete="off" value={hp} onChange={(e) => setHp(e.target.value)} />
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Hero */}
      <div className="bg-primary px-4 py-10 text-primary-foreground md:py-14">
        <div className="container mx-auto max-w-3xl text-center">
          <h1 className="mb-3 text-3xl font-bold md:text-5xl">Let’s find your perfect campaign.</h1>
          <p className="text-base opacity-90 md:text-lg">Three quick steps. A tailored London OOH plan within 24 hours.</p>
        </div>
      </div>

      <div ref={topRef} className="container mx-auto max-w-3xl scroll-mt-20 px-4 py-8 md:py-12">
        <Card>
          <CardContent className="p-5 md:p-8">
            {/* Progress */}
            <div className="mb-6">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm font-medium text-muted-foreground">
                  Step {step + 1} of {STEPS.length}
                </span>
                <ol className="flex gap-3 text-xs text-muted-foreground" aria-hidden="true">
                  {STEPS.map((s, i) => (
                    <li key={s.title} className={cn('hidden sm:block', i === step && 'font-semibold text-foreground')}>
                      {s.title}
                    </li>
                  ))}
                </ol>
              </div>
              <Progress value={progress} className="h-2" aria-label={`Step ${step + 1} of ${STEPS.length}`} />
            </div>

            <form onSubmit={handleSubmit} noValidate className="relative">
              <div className="mb-8">
                <h2 className="text-2xl font-bold md:text-3xl">{STEPS[step].title}</h2>
                <p className="mt-1 text-muted-foreground">{STEPS[step].subtitle}</p>
              </div>

              {step === 0 && renderStep1()}
              {step === 1 && renderStep2()}
              {step === 2 && renderStep3()}

              {/* Navigation */}
              <div className="mt-10 flex items-center gap-3">
                {step > 0 && (
                  <Button type="button" variant="outline" onClick={goBack} disabled={isSubmitting} className="h-12 px-4 sm:w-32">
                    <ArrowLeft className="mr-1 h-4 w-4" aria-hidden="true" />
                    Back
                  </Button>
                )}
                {step < 2 ? (
                  <Button type="button" onClick={goNext} disabled={!canContinue} className="ml-auto h-12 flex-1 text-base sm:w-40 sm:flex-none">
                    Continue
                    <ArrowRight className="ml-1 h-4 w-4" aria-hidden="true" />
                  </Button>
                ) : (
                  <Button
                    type="submit"
                    disabled={!canContinue || isSubmitting}
                    className="ml-auto h-12 flex-1 text-base sm:w-48 sm:flex-none"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                        Sending…
                      </>
                    ) : (
                      'Send my brief'
                    )}
                  </Button>
                )}
              </div>
              {!canContinue && (
                <p className="mt-3 text-right text-xs text-muted-foreground">Complete the fields marked * to continue.</p>
              )}
            </form>
          </CardContent>
        </Card>

        <p className="mt-6 flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Phone className="h-4 w-4" aria-hidden="true" />
          Prefer to talk?{' '}
          <a href={PHONE_TEL} className="font-medium text-foreground underline underline-offset-4">
            {PHONE_DISPLAY}
          </a>
        </p>
      </div>
    </div>
  );
}
