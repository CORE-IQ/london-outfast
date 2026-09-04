import { AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  PILLAR_LABELS,
  type CreativeAnalysis,
  type FindingSeverity,
  type PillarScores,
} from "@/utils/creativeSentiment";

const scoreTone = (score: number) => {
  if (score >= 75) return { text: "text-emerald-400", ring: "stroke-emerald-400", bar: "bg-emerald-400" };
  if (score >= 55) return { text: "text-amber-400", ring: "stroke-amber-400", bar: "bg-amber-400" };
  return { text: "text-red-400", ring: "stroke-red-400", bar: "bg-red-400" };
};

const severityStyles: Record<FindingSeverity, { icon: typeof Info; className: string; label: string }> = {
  fix: { icon: AlertTriangle, className: "text-red-400", label: "Fix" },
  watch: { icon: Info, className: "text-amber-400", label: "Watch" },
  strength: { icon: CheckCircle2, className: "text-emerald-400", label: "Strength" },
};

const ScoreDial = ({ score, grade }: { score: number; grade: string }) => {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const tone = scoreTone(score);

  return (
    <div className="relative h-32 w-32 shrink-0">
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
        <circle
          cx="60"
          cy="60"
          r={radius}
          className="stroke-muted"
          strokeWidth="10"
          fill="none"
        />
        <circle
          cx="60"
          cy="60"
          r={radius}
          className={`${tone.ring} transition-[stroke-dashoffset] duration-500`}
          strokeWidth="10"
          strokeLinecap="round"
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - score / 100)}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`text-3xl font-bold leading-none ${tone.text}`}>{score}</span>
        <span className="mt-1 text-xs uppercase tracking-wider text-muted-foreground">
          Grade {grade}
        </span>
      </div>
    </div>
  );
};

const PillarBar = ({ pillar, value }: { pillar: keyof PillarScores; value: number }) => {
  const { label, hint } = PILLAR_LABELS[pillar];
  const tone = scoreTone(value);

  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-medium">{label}</span>
        <span className={`text-sm font-semibold tabular-nums ${tone.text}`}>{value}</span>
      </div>
      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-muted">
        <div
          className={`h-full rounded-full ${tone.bar} transition-all duration-500`}
          style={{ width: `${value}%` }}
        />
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
    </div>
  );
};

interface CreativeScoreCardProps {
  analysis: CreativeAnalysis;
  routeLabel: string;
  isWinner?: boolean;
}

export const CreativeScoreCard = ({ analysis, routeLabel, isWinner }: CreativeScoreCardProps) => {
  const { metrics, sentiment, tones, findings, pillars, format } = analysis;
  const overBudget = metrics.wordCount > metrics.wordBudget;
  const topTones = tones.filter((tone) => tone.value > 0).slice(0, 4);

  return (
    <Card className={isWinner ? "border-emerald-400/50 shadow-glow" : undefined}>
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between gap-3">
          <CardTitle className="text-lg">{routeLabel}</CardTitle>
          {isWinner && (
            <Badge className="bg-emerald-400/15 text-emerald-400 hover:bg-emerald-400/15">
              Stronger route
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
          <ScoreDial score={analysis.score} grade={analysis.grade} />
          <div className="space-y-3 text-center sm:text-left">
            <p className="text-sm leading-relaxed text-muted-foreground">{analysis.verdict}</p>
            <div className="flex flex-wrap justify-center gap-2 sm:justify-start">
              <Badge variant="secondary" className="capitalize">
                {sentiment.label} tone
              </Badge>
              <Badge variant={overBudget ? "destructive" : "secondary"}>
                {metrics.wordCount} word{metrics.wordCount === 1 ? "" : "s"} · budget {metrics.wordBudget}
              </Badge>
              <Badge variant="secondary">
                {metrics.readingSeconds}s read · {format.dwellSeconds}s dwell
              </Badge>
            </div>
          </div>
        </div>

        <Separator />

        <div className="grid gap-4 sm:grid-cols-2">
          {(Object.keys(pillars) as (keyof PillarScores)[]).map((pillar) => (
            <PillarBar key={pillar} pillar={pillar} value={pillars[pillar]} />
          ))}
        </div>

        {topTones.length > 0 && (
          <>
            <Separator />
            <div>
              <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                Emotional territory
              </h3>
              <div className="space-y-3">
                {topTones.map((tone) => (
                  <div key={tone.key}>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-sm">{tone.label}</span>
                      <span className="text-xs text-muted-foreground">
                        {tone.matches.slice(0, 4).join(", ")}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-accent transition-all duration-500"
                        style={{ width: `${tone.value}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        <Separator />

        <div>
          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            What a planner would say
          </h3>
          <ul className="space-y-3">
            {findings.map((finding) => {
              const { icon: Icon, className, label } = severityStyles[finding.severity];
              return (
                <li key={finding.id} className="flex gap-3">
                  <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${className}`} aria-hidden />
                  <div>
                    <p className="text-sm font-medium">
                      <span className="sr-only">{label}: </span>
                      {finding.title}
                    </p>
                    <p className="text-sm text-muted-foreground">{finding.detail}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </CardContent>
    </Card>
  );
};

export default CreativeScoreCard;
