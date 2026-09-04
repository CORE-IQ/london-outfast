import { useEffect, useMemo, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import { Gauge, RotateCcw, Sparkles, SplitSquareHorizontal } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import CreativeScoreCard from "@/components/creative/CreativeScoreCard";
import {
  analyzeCreative,
  compareCreatives,
  DEFAULT_FORMAT,
  FORMAT_PROFILES,
  getFormatProfile,
  type CreativeInput,
  type FormatKey,
} from "@/utils/creativeSentiment";

type RouteDraft = Omit<CreativeInput, "format">;

const EMPTY_ROUTE: RouteDraft = {
  headline: "",
  supportingLine: "",
  callToAction: "",
  brand: "",
};

const EXAMPLES: { name: string; format: FormatKey; route: RouteDraft }[] = [
  {
    name: "Coffee shop, roadside",
    format: "roadside-48",
    route: {
      headline: "Wake up, Waterloo",
      supportingLine: "Fresh coffee from 6am",
      callToAction: "Visit bergmans.co.uk",
      brand: "Bergman's",
    },
  },
  {
    name: "Insurer, platform 6-sheet",
    format: "underground-6",
    route: {
      headline: "The cover you hope you never need",
      supportingLine: "Home insurance from £9 a month, with a real person on the phone.",
      callToAction: "Search Hartley Cover",
      brand: "Hartley",
    },
  },
  {
    name: "B2B, before the rewrite",
    format: "roadside-48",
    route: {
      headline: "World class scalable solutions for discerning stakeholders",
      supportingLine: "Leveraging innovative omnichannel touchpoints across the ecosystem",
      callToAction: "",
      brand: "Vantor",
    },
  },
];

const CreativeSentimentTester = () => {
  const [format, setFormat] = useState<FormatKey>(DEFAULT_FORMAT);
  const [routeA, setRouteA] = useState<RouteDraft>(EXAMPLES[0].route);
  const [routeB, setRouteB] = useState<RouteDraft>(EMPTY_ROUTE);
  const [comparing, setComparing] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const profile = getFormatProfile(format);
  const analysisA = useMemo(() => analyzeCreative({ ...routeA, format }), [routeA, format]);
  const analysisB = useMemo(() => analyzeCreative({ ...routeB, format }), [routeB, format]);

  const routeBStarted = routeB.headline.trim().length > 0;
  const comparison = useMemo(
    () => (comparing && routeBStarted ? compareCreatives(analysisA, analysisB) : null),
    [comparing, routeBStarted, analysisA, analysisB],
  );

  const update = (
    setter: typeof setRouteA,
    field: keyof RouteDraft,
  ) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setter((current) => ({ ...current, [field]: event.target.value }));

  const loadExample = (example: (typeof EXAMPLES)[number]) => {
    setFormat(example.format);
    setRouteA(example.route);
  };

  const routeFields = (
    label: string,
    route: RouteDraft,
    setter: typeof setRouteA,
    idPrefix: string,
  ) => (
    <Card>
      <CardHeader className="pb-4">
        <CardTitle className="text-base">{label}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-headline`}>Headline</Label>
          <Textarea
            id={`${idPrefix}-headline`}
            value={route.headline}
            onChange={update(setter, "headline")}
            placeholder="The line people read at 30mph"
            rows={2}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-support`}>Supporting line (optional)</Label>
          <Textarea
            id={`${idPrefix}-support`}
            value={route.supportingLine}
            onChange={update(setter, "supportingLine")}
            placeholder="The detail underneath, if the format earns it"
            rows={2}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor={`${idPrefix}-cta`}>Call to action (optional)</Label>
            <Input
              id={`${idPrefix}-cta`}
              value={route.callToAction}
              onChange={update(setter, "callToAction")}
              placeholder="Visit example.co.uk"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor={`${idPrefix}-brand`}>Brand (optional)</Label>
            <Input
              id={`${idPrefix}-brand`}
              value={route.brand}
              onChange={update(setter, "brand")}
              placeholder="Your brand name"
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <>
      <Helmet>
        <title>Creative Sentiment Tester – Score Your OOH Copy | Media Buying London</title>
        <meta
          name="description"
          content="Free creative sentiment tester for out-of-home advertising. Score your billboard, bus, Underground or DOOH copy on tone, glance-readability, clarity, call to action and distinctiveness — instantly, in your browser."
        />
        <meta
          name="keywords"
          content="creative sentiment tester, ooh copy checker, billboard copy test, advertising tone analysis, out of home creative testing london"
        />

        <meta property="og:title" content="Creative Sentiment Tester – Score Your OOH Copy" />
        <meta
          property="og:description"
          content="Paste your billboard copy and get an instant read on tone, glance-readability, clarity and call to action across seven OOH formats."
        />
        <meta
          property="og:url"
          content="https://mediabuyinglondon.co.uk/tools/creative-sentiment-tester"
        />
        <meta property="og:type" content="website" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="Creative Sentiment Tester – Score Your OOH Copy" />
        <meta
          name="twitter:description"
          content="Paste your billboard copy and get an instant read on tone, glance-readability, clarity and call to action across seven OOH formats."
        />

        <script type="application/ld+json">
          {JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebApplication",
            name: "Creative Sentiment Tester",
            applicationCategory: "BusinessApplication",
            operatingSystem: "Any",
            url: "https://mediabuyinglondon.co.uk/tools/creative-sentiment-tester",
            description:
              "Score out-of-home advertising copy on sentiment, glance-readability, clarity, call to action and distinctiveness.",
            offers: { "@type": "Offer", price: "0", priceCurrency: "GBP" },
            provider: { "@type": "Organization", name: "Media Buying London" },
          })}
        </script>

        <script type="application/ld+json">
          {JSON.stringify({
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              {
                "@type": "ListItem",
                position: 1,
                name: "Home",
                item: "https://mediabuyinglondon.co.uk/",
              },
              {
                "@type": "ListItem",
                position: 2,
                name: "Creative Sentiment Tester",
                item: "https://mediabuyinglondon.co.uk/tools/creative-sentiment-tester",
              },
            ],
          })}
        </script>
      </Helmet>

      <section className="border-b border-border bg-gradient-luxury px-4 py-16">
        <div className="mx-auto max-w-6xl text-center">
          <Badge variant="secondary" className="mb-4 px-4 py-1.5 text-sm">
            FREE PLANNING TOOL
          </Badge>
          <h1 className="mb-4 text-4xl font-bold md:text-5xl">Creative Sentiment Tester</h1>
          <p className="mx-auto max-w-2xl text-lg text-muted-foreground">
            Posters do not get read. They get glanced at. Paste your copy, pick the format you are
            buying, and see how it performs in the seconds that format actually gives you — tone,
            readability, emotional pull, call to action and distinctiveness.
          </p>
          <p className="mt-4 text-sm text-muted-foreground">
            Runs entirely in your browser. Nothing is uploaded, stored or sent anywhere.
          </p>
        </div>
      </section>

      <section className="px-4 py-12">
        <div className="mx-auto max-w-6xl space-y-8">
          <Card>
            <CardContent className="flex flex-col gap-6 pt-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="w-full space-y-2 lg:max-w-md">
                <Label htmlFor="format">Where is it running?</Label>
                <Select value={format} onValueChange={(value) => setFormat(value as FormatKey)}>
                  <SelectTrigger id="format">
                    <SelectValue placeholder="Choose a format" />
                  </SelectTrigger>
                  <SelectContent>
                    {FORMAT_PROFILES.map((option) => (
                      <SelectItem key={option.key} value={option.key}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-sm text-muted-foreground">{profile.context}</p>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  variant={comparing ? "default" : "outline"}
                  onClick={() => setComparing((current) => !current)}
                >
                  <SplitSquareHorizontal className="mr-2 h-4 w-4" />
                  {comparing ? "Single route" : "Compare two routes"}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setRouteA(EMPTY_ROUTE);
                    setRouteB(EMPTY_ROUTE);
                  }}
                >
                  <RotateCcw className="mr-2 h-4 w-4" />
                  Clear
                </Button>
              </div>
            </CardContent>
          </Card>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted-foreground">Try an example:</span>
            {EXAMPLES.map((example) => (
              <Button
                key={example.name}
                variant="secondary"
                size="sm"
                onClick={() => loadExample(example)}
              >
                <Sparkles className="mr-2 h-3.5 w-3.5" />
                {example.name}
              </Button>
            ))}
          </div>

          <div className={comparing ? "grid gap-6 lg:grid-cols-2" : "space-y-6"}>
            {routeFields(comparing ? "Route A" : "Your creative", routeA, setRouteA, "a")}
            {comparing && routeFields("Route B", routeB, setRouteB, "b")}
          </div>

          {comparison && (
            <Card className="border-primary/40">
              <CardContent className="flex items-center gap-3 pt-6">
                <Gauge className="h-5 w-5 shrink-0 text-primary" aria-hidden />
                <p className="text-sm font-medium">{comparison.summary}</p>
              </CardContent>
            </Card>
          )}

          <div className={comparing && routeBStarted ? "grid gap-6 lg:grid-cols-2" : "space-y-6"}>
            <CreativeScoreCard
              analysis={analysisA}
              routeLabel={comparing ? "Route A" : "Your result"}
              isWinner={comparison?.winner === "a"}
            />
            {comparing && routeBStarted && (
              <CreativeScoreCard
                analysis={analysisB}
                routeLabel="Route B"
                isWinner={comparison?.winner === "b"}
              />
            )}
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">How the score is built</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-muted-foreground">
              <p>
                Every format gets a different amount of attention. A roadside 48-sheet is read in
                about three seconds from a moving vehicle; a cross-track 6-sheet on a platform has
                twelve. The same words score differently depending on where you buy, which is the
                whole point — change the format above and watch the numbers move.
              </p>
              <p>
                Sentiment is scored with a valence lexicon tuned for advertising, adjusted for
                negations ("not bad" is not the same as "bad"), intensifiers and capitalisation.
                Clarity penalises long words, long sentences and boardroom language. Distinctiveness
                looks for the brand, for specifics, and for lines your competitors could run word for
                word.
              </p>
              <p>
                It is a first read, not a verdict. It cannot see your artwork, your media plan or
                your audience — but it will catch the things that sink OOH creative most often: too
                many words, no brand, no route on, and copy that could belong to anyone.
              </p>
            </CardContent>
          </Card>

          <Card className="bg-gradient-card">
            <CardContent className="flex flex-col items-center gap-4 py-8 text-center">
              <h2 className="text-2xl font-bold">Happy with the copy? Now buy the space well.</h2>
              <p className="max-w-2xl text-muted-foreground">
                We plan and buy out-of-home across London — roadside, bus, Underground, rail, taxi
                and digital — with transparent media-owner pricing.
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <Button asChild size="lg">
                  <Link to="/brief">Get a quote</Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <Link to="/outdoor-media">Browse formats</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>
    </>
  );
};

export default CreativeSentimentTester;
