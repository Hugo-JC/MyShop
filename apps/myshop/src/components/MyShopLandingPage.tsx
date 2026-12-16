"use client"

import { TooltipProvider } from "@medusajs/ui"
import React, { useState } from "react"
import { MyShopPlanId } from "../lib/migration-logic"
import { FaqSection } from "./FaqSection"
import { HowItWorksSection } from "./HowItWorksSection"
import { LandingFooter } from "./LandingFooter"
import { LandingHero } from "./LandingHero"
import { LandingTopBar } from "./LandingTopBar"
import { MerchantProofSection } from "./MerchantProofSection"
import { MigrationLeadSection } from "./MigrationLeadSection"
import { MigrationPillarsSection } from "./MigrationPillarsSection"
import { MigrationSimulatorSection } from "./MigrationSimulatorSection"
import { PricingPlansSection } from "./PricingPlansSection"

export function MyShopLandingPage() {
  const [selectedPlanId, setSelectedPlanId] =
    useState<MyShopPlanId>("crescimento")
  const [hasPickedPlan, setHasPickedPlan] = useState(false)

  const scrollToStart = () => {
    const el = document.getElementById("comecar")
    el?.scrollIntoView({ behavior: "smooth" })
  }

  const handleSelectPlan = (planId: MyShopPlanId) => {
    setSelectedPlanId(planId)
    setHasPickedPlan(true)
    scrollToStart()
  }

  return (
    <TooltipProvider>
      <div className="myshop-landing-root min-h-screen flex flex-col bg-[#FAF9F7] text-[#1A1C20] antialiased selection:bg-[#1F2937] selection:text-white">
        <LandingTopBar onPrimaryAction={scrollToStart} />
        <LandingHero onStartMigration={scrollToStart} />
        <MigrationPillarsSection />
        <HowItWorksSection />
        <MigrationSimulatorSection onReserveStore={scrollToStart} />
        <MerchantProofSection />
        <PricingPlansSection
          selectedPlanId={hasPickedPlan ? selectedPlanId : undefined}
          onSelectPlan={handleSelectPlan}
        />
        <FaqSection />
        <MigrationLeadSection
          selectedPlanId={selectedPlanId}
          onPlanChange={(planId) => {
            setSelectedPlanId(planId)
            setHasPickedPlan(true)
          }}
        />
        <LandingFooter />
      </div>
    </TooltipProvider>
  )
}
