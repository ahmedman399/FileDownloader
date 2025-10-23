// app/app-config.js

import {
  ReceiptDollarFilledIcon,
  QuestionCircleIcon,
  FileIcon,
} from "@shopify/polaris-icons";
import { BillingInterval } from "@shopify/shopify-app-remix/server";

const appConfig = {
  // Constants
  IDENTIFIER_PREFIX: "shipready_",
  showSideNavigation: true,
  showTabNavigation: true,
  showTitleBar: false,
  fullWidthPageLayout: false,
  requireAppEmbed: true,
  showLegacyPriceBanner: false,
  // Menu data - Add more menu items as needed
  menuData: [
    {
      label: "Files",
      destination: "/app/files",
      icon: FileIcon,
      rel: "home",
    },
    {
      label: "Pricing",
      destination: "/app/pricing",
      icon: ReceiptDollarFilledIcon,
    },
    {
      label: "FAQ",
      destination: "/app/faq",
      icon: QuestionCircleIcon,
    },
  ],

  // Pricing data
  pricingPlans: [
    {
      name: "Free",
      id: "free",
      amount: 0,
      currencyCode: "USD",
      interval: BillingInterval.Every30Days,
      description: "Perfect for testing and small stores",
      cta_label: "Get Started",
      features: [
        "Download up to 50 files per month",
        "Basic file management",
        "Standard download speeds",
        "Email support (48h response)",
        "Access to public resources",
      ],
    },

    {
      name: "Basic",
      id: "basic",
      subheader: "Most Popular",
      amount: 5,
      currencyCode: "USD",
      trialDays: 7,
      interval: BillingInterval.Every30Days,
      description: "Great for growing businesses",
      cta_label: "Start 7-Day Free Trial",
      features: [
        "Download unlimited files",
        "Advanced file organization",
        "Bulk download with ZIP compression",
        "Priority download speeds",
        "Advanced search and filters",
        "Email support (24h response)",
        "Regular feature updates",
      ],
    },

    {
      name: "Pro",
      id: "pro",
      amount: 10,
      currencyCode: "USD",
      trialDays: 7,
      interval: BillingInterval.Annual,
      description: "Best value for serious businesses",
      cta_label: "Start 7-Day Free Trial",
      features: [
        "Everything in Basic plan",
        "Save 83% with annual billing",
        "Priority email support (12h response)",
        "Advanced analytics & insights",
        "API access for integrations",
        "Custom file organization rules",
        "Early access to new features",
        "Dedicated account manager",
      ],
    }
  ],
};

export default appConfig;
