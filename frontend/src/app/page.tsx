import React from "react";
import { Navbar } from "@/components/marketing/Navbar";
import { HeroSection } from "@/components/marketing/HeroSection";
import { LeakageCalculator } from "@/components/marketing/LeakageCalculator";
import { ArchitectureShowcase } from "@/components/marketing/ArchitectureShowcase";
import { SecuritySection } from "@/components/marketing/SecuritySection";
import { PricingSection } from "@/components/marketing/PricingSection";
import { ChangelogSection } from "@/components/marketing/ChangelogSection";
import { Footer } from "@/components/marketing/Footer";

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-canvas">
      <Navbar />
      <main className="flex-1">
        <HeroSection />
        <LeakageCalculator />
        <ArchitectureShowcase />
        <SecuritySection />
        <PricingSection />
        <ChangelogSection />
      </main>
      <Footer />
    </div>
  );
}
