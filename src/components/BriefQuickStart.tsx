import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { trackBriefCtaClicked } from '@/utils/analytics';
import { BUDGET_LABELS } from '@/data/briefOptions';

const QUICK_AREAS = ['All London', 'Central London', 'City', 'West End', 'Canary Wharf', 'East', 'North', 'South', 'West'];

type Props = {
  className?: string;
  /** Optional environment label(s) to pass through, e.g. "London Underground". */
  env?: string[];
  /** Where the widget is placed, for analytics. */
  placement?: string;
  title?: string;
};

/**
 * Compact "start your brief" card. Collects area + budget band and deep-links
 * into /brief?area=..&budget=.. so the full form opens pre-filled.
 */
export default function BriefQuickStart({
  className,
  env,
  placement = 'quickstart',
  title = 'Start your London OOH brief',
}: Props) {
  const navigate = useNavigate();
  const [area, setArea] = useState<string>('');
  const [budget, setBudget] = useState<string>('');

  const go = () => {
    const params = new URLSearchParams();
    if (area) params.set('area', area);
    if (budget) params.set('budget', budget);
    if (env && env.length) params.set('env', env.join(','));
    try {
      trackBriefCtaClicked({ location: area || 'London' });
    } catch {
      /* ignore */
    }
    const qs = params.toString();
    navigate(qs ? `/brief?${qs}` : '/brief');
  };

  return (
    <div className={cn('rounded-xl border border-border bg-card p-5 text-left text-card-foreground shadow-lg', className)}>
      <p className="text-lg font-semibold">{title}</p>
      <p className="mt-1 text-sm text-muted-foreground">Takes under a minute. Plan back within 24 hours.</p>

      <div className="mt-4 space-y-1.5">
        <Label htmlFor={`qs-area-${placement}`}>Where?</Label>
        <Select value={area} onValueChange={setArea}>
          <SelectTrigger id={`qs-area-${placement}`} className="h-11">
            <SelectValue placeholder="Choose an area" />
          </SelectTrigger>
          <SelectContent>
            {QUICK_AREAS.map((a) => (
              <SelectItem key={a} value={a}>
                {a}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="mt-4 space-y-1.5">
        <span id={`qs-budget-${placement}`} className="text-sm font-medium leading-none">
          Budget
        </span>
        <div className="flex flex-wrap gap-2" role="group" aria-labelledby={`qs-budget-${placement}`}>
          {BUDGET_LABELS.map((b) => {
            const selected = budget === b;
            return (
              <button
                key={b}
                type="button"
                aria-pressed={selected}
                onClick={() => setBudget(selected ? '' : b)}
                className={cn(
                  'min-h-[36px] rounded-full border px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  selected
                    ? 'border-london-blue bg-london-blue text-white'
                    : 'border-border bg-background text-foreground hover:border-london-blue/60'
                )}
              >
                {b}
              </button>
            );
          })}
        </div>
      </div>

      <Button
        type="button"
        onClick={go}
        className="mt-5 h-11 w-full rounded-full bg-london-blue text-base font-semibold text-white shadow-md hover:bg-london-blue/90"
      >
        Continue
        <ArrowRight className="ml-1.5 h-4 w-4" aria-hidden="true" />
      </Button>
    </div>
  );
}
