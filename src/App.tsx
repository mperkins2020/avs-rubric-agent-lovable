import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import CookieConsent from "@/components/CookieConsent";
import Index from "./pages/Index";
import Results from "./pages/Results";
import Methodology from "./pages/Methodology";
import FAQ from "./pages/FAQ";
import Auth from "./pages/Auth";
import NotFound from "./pages/NotFound";
import PrivacyRedirect from "./pages/PrivacyRedirect";
import AnalyticsLifecycle from "@/components/AnalyticsLifecycle";
import CaseStudies from "./pages/CaseStudies";
import CaseStudyElevenLabs from "./pages/CaseStudyElevenLabs";
import CaseStudyClay from "./pages/CaseStudyClay";
import Blog from "./pages/Blog";
import BlogTrustGrowthConstraint from "./pages/BlogTrustGrowthConstraint";
import BlogVibecoding from "./pages/BlogVibecoding";
import BlogClayPricing from "./pages/BlogClayPricing";
import BlogEngineTuning from "./pages/BlogEngineTuning";
import BlogVerificationLoop from "./pages/BlogVerificationLoop";
import ResetPassword from "./pages/ResetPassword";
import Benchmark from "./pages/Benchmark";
import BuyabilityBenchmarkMay2026 from "./pages/BuyabilityBenchmarkMay2026";
import AISpeechBenchmarkJune2026 from "./pages/AISpeechBenchmarkJune2026";
import AISearchVisibilityBenchmarkAugust2026 from "./pages/AISearchVisibilityBenchmarkAugust2026";
import CompaniesEvaluatedMay2026 from "./pages/CompaniesEvaluatedMay2026";
import BenchmarkThankYouMay2026 from "./pages/BenchmarkThankYouMay2026";
import OAuthConsent from "./pages/OAuthConsent";
import EnterpriseTrialReview from "./pages/EnterpriseTrialReview";

const queryClient = new QueryClient();

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { session, loading } = useAuth();
  if (loading) return <div className="min-h-screen bg-background flex items-center justify-center"><div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" /></div>;
  if (!session) return <Navigate to="/auth" replace />;
  return <>{children}</>;
}

const AppRoutes = () => (
  <Routes>
    <Route path="/auth" element={<Auth />} />
    <Route path="/.lovable/oauth/consent" element={<OAuthConsent />} />
    <Route path="/reset-password" element={<ResetPassword />} />
    <Route path="/" element={<Index />} />
    <Route path="/guides/enterprise-trial-review" element={<EnterpriseTrialReview />} />
    <Route path="/results" element={<ProtectedRoute><Results /></ProtectedRoute>} />
    <Route path="/methodology" element={<Methodology />} />
    <Route path="/faq" element={<FAQ />} />
    <Route path="/faq/product-growth" element={<Navigate to="/faq" replace />} />
    <Route path="/faq/cfo-revops" element={<Navigate to="/faq" replace />} />
    <Route path="/privacy" element={<PrivacyRedirect />} />
    <Route path="/resources/case-studies" element={<CaseStudies />} />
    <Route path="/resources/case-studies/elevenlabs" element={<CaseStudyElevenLabs />} />
    <Route path="/resources/case-studies/clay" element={<CaseStudyClay />} />
    <Route path="/resources/blog" element={<Blog />} />
    <Route path="/resources/blog/trust-growth-constraint" element={<BlogTrustGrowthConstraint />} />
    <Route path="/resources/blog/vibecoding-ai-startup-tool" element={<BlogVibecoding />} />
    <Route path="/resources/blog/clay-pricing-three-layers" element={<BlogClayPricing />} />
    <Route path="/resources/blog/stable-score-unstable-evidence" element={<BlogEngineTuning />} />
    <Route path="/resources/blog/verification-loop" element={<BlogVerificationLoop />} />
    <Route path="/benchmark" element={<Benchmark />} />
    <Route path="/benchmark/:categorySlug" element={<Benchmark />} />
    <Route path="/ai-saas-buyability-benchmark-may-2026" element={<BuyabilityBenchmarkMay2026 />} />
    <Route path="/ai-saas-buyability-benchmark-may-2026/companies-evaluated" element={<CompaniesEvaluatedMay2026 />} />
    <Route path="/ai-saas-buyability-benchmark-may-2026/thank-you" element={<BenchmarkThankYouMay2026 />} />
    <Route path="/ai-speech-platform-benchmark-june-2026" element={<AISpeechBenchmarkJune2026 />} />
    <Route path="/ai-search-visibility-aeo-benchmark-august-2026" element={<AISearchVisibilityBenchmarkAugust2026 />} />
    
    
    <Route path="*" element={<NotFound />} />
  </Routes>
);

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <ErrorBoundary>
            <AppRoutes />
          </ErrorBoundary>
          <AnalyticsLifecycle />
          <CookieConsent />
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
