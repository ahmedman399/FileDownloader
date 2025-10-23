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
      description: "Perfect for testing",
      downloadLimit: 10,
      cta_label: "Current Plan",
      features: [
        "Download up to 10 files total",
        "Basic file management",
        "Standard download speeds",
        "Community support",
      ],
    },

    {
      name: "Basic",
      id: "basic",
      subheader: "Most Popular",
      amount: 5,
      currencyCode: "USD",
      interval: BillingInterval.Every30Days,
      description: "Great for growing businesses",
      cta_label: "Upgrade Now",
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
      interval: BillingInterval.Annual,
      description: "Best value for serious businesses",
      cta_label: "Upgrade Now",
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
