import { HeroSection } from './components/HeroSection';
import { HowItWorksSection } from './components/HowItWorksSection';
import { LandingFooter } from './components/LandingFooter';
import { LandingHeader } from './components/LandingHeader';
import { ModulesSection } from './components/ModulesSection';
import { ProblemSection } from './components/ProblemSection';
import { RequestAccessSection } from './components/RequestAccessSection';
import { RoleViewsSection } from './components/RoleViewsSection';
import { TrustSection } from './components/TrustSection';

export function LandingPage() {
  return (
    <div className="min-h-screen bg-bg text-text flex flex-col">
      <LandingHeader />
      <main id="top" className="flex-1">
        <HeroSection />
        <ProblemSection />
        <RoleViewsSection />
        <ModulesSection />
        <HowItWorksSection />
        <TrustSection />
        <RequestAccessSection />
      </main>
      <LandingFooter />
    </div>
  );
}
