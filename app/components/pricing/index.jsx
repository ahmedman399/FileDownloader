import { Layout, Page } from "@shopify/polaris";
import { useLoaderData } from "@remix-run/react";
import { CancelPlanModal } from "./cancelPlanModal";
import { Heading } from "./heading";
import { LegacyPlan } from "./legacyPlan";
import { Plans } from "./plans";

export default function Pricing() {
  const { appSubscriptions } = useLoaderData();
  const [currentPlan = { name: "Free", lineItems: [] }] = appSubscriptions;

  return (
    <Page fullWidth>
      <Layout>
        <Heading currentPlan={currentPlan} />
        <LegacyPlan currentPlan={currentPlan} />
        <Plans currentPlan={currentPlan} />
        <CancelPlanModal currentPlan={currentPlan} />
      </Layout>
    </Page>
  );
}
