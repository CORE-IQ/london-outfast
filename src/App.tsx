import { useEffect, lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import { MediaFormatsProvider } from "@/components/providers/MediaFormatsProvider";
import { SchemaManager } from "@/components/SchemaManager";
import { CanonicalRedirect } from "@/components/CanonicalRedirect";

// Routes that must not appear in search results are listed in
// src/lib/seoRoutes.ts and get their noindex from SchemaManager. They used to
// be wrapped in a <Private> component rendering a second <Helmet>, which
// react-helmet-async silently dropped — so those pages were shipping
// "index, follow" to Googlebot the whole time.

import SiteShell from "@/components/layout/SiteShell";
import { ScrollToTop } from "@/components/ScrollToTop";
import { AnalyticsScripts } from "@/components/AnalyticsScripts";
import Index from "./pages/Index";
import ProtectedRoute from "@/components/ProtectedRoute";
import NotFound from "./pages/NotFound";
import { trackPageView, initCampaignTracking, trackTelClick } from "@/utils/analytics";
import "@/utils/seo";
import NoInspect from "@/components/security/NoInspect";
import RedirectToFormatDirectory from "./pages/RedirectToFormatDirectory";
import RedirectToMediaBuying from "./pages/RedirectToMediaBuying";


// Route-level code splitting: every page below is fetched on demand.
// Keeping all ~50 pages in the entry chunk pushed it past 1.3 MB, which
// Googlebot and real users both pay for on first paint.
const HomeTest1 = lazy(() => import("./pages/HomeTest1"));
const HomeTest2 = lazy(() => import("./pages/HomeTest2"));
const FormatPage = lazy(() => import("./pages/FormatPage"));
const FormatDirectory = lazy(() => import("./pages/FormatDirectory"));
const Auth = lazy(() => import("./pages/Auth"));
const CMS = lazy(() => import("./pages/CMS"));
const About = lazy(() => import("./pages/About"));
const FAQs = lazy(() => import("./pages/FAQs"));
const LegalPage = lazy(() => import("./pages/LegalPage"));
const WhatIsMediaBuying = lazy(() => import("./pages/WhatIsMediaBuying"));
const IndustryPage = lazy(() => import("./pages/IndustryPage"));
const Industries = lazy(() => import("./pages/Industries"));
const BriefPlan = lazy(() => import("./pages/BriefPlan"));
const BriefSubmitted = lazy(() => import("./pages/BriefSubmitted"));
const CreateAccount = lazy(() => import("./pages/CreateAccount"));
const AccountCreated = lazy(() => import("./pages/AccountCreated"));
const ClientPortal = lazy(() => import("./pages/ClientPortal"));
const Contact = lazy(() => import("./pages/Contact"));
const Blog = lazy(() => import("./pages/Blog"));
const BlogPost = lazy(() => import("./pages/BlogPost"));
const EmailTest = lazy(() => import("./pages/EmailTest"));
const HtmlSitemap = lazy(() => import("./pages/HtmlSitemap"));
const Brief = lazy(() => import("./pages/Brief"));
const HowWeWork = lazy(() => import("./pages/HowWeWork"));
const ThankYou = lazy(() => import("./pages/ThankYou"));
const CorporateInvestment = lazy(() => import("./pages/CorporateInvestment"));
const LondonOOHSpecialists = lazy(() => import("./pages/LondonOOHSpecialists"));
const OOHAdvertisingLondon = lazy(() => import("./pages/OOHAdvertisingLondon"));
const OOHHub = lazy(() => import("./pages/OOHHub"));
const RoadsideAdvertising = lazy(() => import("./pages/RoadsideAdvertising"));
const BusAdvertising = lazy(() => import("./pages/BusAdvertising"));
const DigitalOOH = lazy(() => import("./pages/DigitalOOH"));
const LondonUndergroundAdvertising = lazy(() => import("./pages/LondonUndergroundAdvertising"));
const RailAdvertisingLondon = lazy(() => import("./pages/RailAdvertisingLondon"));
const TaxiAdvertising = lazy(() => import("./pages/TaxiAdvertising"));
const AirportAdvertising = lazy(() => import("./pages/AirportAdvertising"));
const BikeHireDockAdvertising = lazy(() => import("./pages/BikeHireDockAdvertising"));
const LampPostBannerAdvertising = lazy(() => import("./pages/LampPostBannerAdvertising"));
const ShoppingMallAdvertising = lazy(() => import("./pages/ShoppingMallAdvertising"));
const SupermarketAdvertising = lazy(() => import("./pages/SupermarketAdvertising"));
const StadiumAdvertising = lazy(() => import("./pages/StadiumAdvertising"));
const CityPosters = lazy(() => import("./pages/CityPosters"));
const StreetFurniture = lazy(() => import("./pages/StreetFurniture"));
const ProjectionMappingAdvertising = lazy(() => import("./pages/ProjectionMappingAdvertising"));
const ExperientialSampling = lazy(() => import("./pages/ExperientialSampling"));
const MediaBuyingRatesLondon = lazy(() => import("./pages/MediaBuyingRatesLondon"));
const LondonOOHDeals = lazy(() => import("./pages/LondonOOHDeals"));

const queryClient = new QueryClient();

const RouterAnalytics = () => {
  const location = useLocation();
  useEffect(() => { initCampaignTracking(); }, []);
  useEffect(() => {
    trackPageView(location.pathname, document.title);
  }, [location.pathname, location.search]);
  return null;
};

const App = () => {
  // Global telephone link tracking
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      const t = e.target as HTMLElement | null;
      const a = t?.closest?.('a[href^="tel:"]') as HTMLAnchorElement | null;
      if (!a) return;

      const phone = (a.getAttribute("href") || "").replace(/^tel:/i, "");
      const placement =
        a.dataset.placement || a.getAttribute("aria-label") || a.textContent?.trim();

      trackTelClick(phone, placement || undefined);
    };

    document.addEventListener("click", handler);
    return () => document.removeEventListener("click", handler);
  }, []);

  return (
    <HelmetProvider>
      <QueryClientProvider client={queryClient}>
      <MediaFormatsProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
          <ScrollToTop />
          <CanonicalRedirect />
          <RouterAnalytics />
          <SchemaManager />
          <NoInspect />
          <div className="min-h-screen bg-background">
            <AnalyticsScripts />
            <SiteShell>
              <Suspense fallback={<div className="min-h-screen" aria-busy="true" />}>
              <Routes>
                <Route path="/" element={<Index />} />
                <Route path="/hometest1" element={<HomeTest1 />} />
                <Route path="/hometest2" element={<HomeTest2 />} />
                <Route path="/brief" element={<Brief />} />
                <Route path="/quote" element={<Brief />} />
                <Route path="/quote-plan" element={<BriefPlan />} />
                <Route path="/brief-plan" element={<BriefPlan />} />
                <Route path="/quote-submitted" element={<BriefSubmitted />} />
                <Route path="/brief-submitted" element={<BriefSubmitted />} />
                <Route path="/create-account" element={<CreateAccount />} />
                <Route path="/account-created" element={<AccountCreated />} />
                <Route path="/client-portal" element={<ClientPortal />} />
                <Route path="/configurator" element={<Brief />} />
                <Route path="/formats" element={<RedirectToFormatDirectory />} />
                <Route path="/outdoor-media" element={<FormatDirectory />} />
                <Route path="/outdoor-media/:formatSlug" element={<FormatPage />} />
                <Route path="/outdoor-media/industries/:industrySlug" element={<IndustryPage />} />
                <Route path="/industries" element={<Industries />} />
                <Route path="/industries/:industrySlug" element={<IndustryPage />} />
                <Route path="/what-is-media-buying-in-london" element={<WhatIsMediaBuying />} />
                <Route path="/what-is-media-buying" element={<RedirectToMediaBuying />} />
                <Route path="/about" element={<About />} />
                <Route path="/faqs" element={<FAQs />} />
                <Route path="/contact" element={<Contact />} />
                <Route path="/how-we-work" element={<HowWeWork />} />
                <Route path="/thank-you" element={<ThankYou />} />
                <Route path="/blog" element={<Blog />} />
                <Route path="/blog/:slug" element={<BlogPost />} />
                <Route path="/auth" element={<Auth />} />
                <Route path="/email-test" element={<EmailTest />} />
                <Route path="/cms" element={<ProtectedRoute><CMS /></ProtectedRoute>} />
                <Route path="/corporate-investment" element={<CorporateInvestment />} />
                <Route path="/ooh" element={<OOHHub />} />
                <Route path="/ooh/taxi-advertising" element={<TaxiAdvertising />} />
                <Route path="/ooh/airport-advertising" element={<AirportAdvertising />} />
                <Route path="/ooh/bike-hire-dock-advertising" element={<BikeHireDockAdvertising />} />
                <Route path="/ooh/lamp-post-banner-advertising" element={<LampPostBannerAdvertising />} />
                <Route path="/ooh/shopping-mall-advertising" element={<ShoppingMallAdvertising />} />
                <Route path="/ooh/supermarket-advertising" element={<SupermarketAdvertising />} />
                <Route path="/ooh/stadium-advertising-london" element={<StadiumAdvertising />} />
                <Route path="/ooh/city-posters-london" element={<CityPosters />} />
                <Route path="/ooh/street-furniture" element={<StreetFurniture />} />
                <Route path="/ooh/projection-mapping-advertising" element={<ProjectionMappingAdvertising />} />
                <Route path="/ooh/experiential-sampling-london" element={<ExperientialSampling />} />
                <Route path="/ooh/roadside-billboards" element={<RoadsideAdvertising />} />
                <Route path="/ooh/bus-advertising" element={<BusAdvertising />} />
                <Route path="/ooh/digital-ooh" element={<DigitalOOH />} />
                <Route path="/ooh/london-underground" element={<LondonUndergroundAdvertising />} />
                <Route path="/ooh/rail-advertising-london" element={<RailAdvertisingLondon />} />
                <Route path="/london-ooh-specialists" element={<LondonOOHSpecialists />} />
                <Route path="/ooh-advertising-london" element={<OOHAdvertisingLondon />} />
                <Route path="/media-buying-rates-london" element={<MediaBuyingRatesLondon />} />
                <Route path="/london-ooh-deals" element={<LondonOOHDeals />} />
                <Route path="/sitemap" element={<HtmlSitemap />} />
                <Route path="/sitemap-html" element={<HtmlSitemap />} />
                {/* Legal Pages */}
                <Route path="/privacy-policy" element={<LegalPage />} />
                <Route path="/terms-of-service" element={<LegalPage />} />
                <Route path="/cookie-policy" element={<LegalPage />} />
                <Route path="/disclaimer" element={<LegalPage />} />
                {/* Legal Pages with /legal/ prefix */}
                <Route path="/legal/privacy-policy" element={<LegalPage />} />
                <Route path="/legal/terms-of-service" element={<LegalPage />} />
                <Route path="/legal/cookie-policy" element={<LegalPage />} />
                <Route path="/legal/disclaimer" element={<LegalPage />} />
                {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
                <Route path="*" element={<NotFound />} />
              </Routes>
              </Suspense>
            </SiteShell>
          </div>
        </BrowserRouter>
      </TooltipProvider>
    </MediaFormatsProvider>
    </QueryClientProvider>
    </HelmetProvider>
  );
};

export default App;