import {
  BlockStack,
  Card,
  Image,
  InlineStack,
  Layout,
  Text,
} from "@shopify/polaris";

export const Heading = ({ currentPlan }) => (
  <Layout.Section>
    <Card>
      <InlineStack align="space-between" blockAlign="center">
        <BlockStack gap="300">
          <Text variant="heading2xl" as="h1">
            Choose the Perfect Plan
          </Text>

          <Text variant="bodyLg" tone="subdued">
            Download and manage your Shopify files with ease. Start with our free plan
            or upgrade for unlimited access and advanced features.
          </Text>

          <InlineStack gap="200" blockAlign="center">
            <Text variant="bodyMd" fontWeight="semibold">
              Current plan:
            </Text>
            <Text variant="bodyMd" tone="success">
              {currentPlan?.name || "Free"}
            </Text>
          </InlineStack>

          {currentPlan?.name.toLowerCase() === "free" && (
            <Text variant="bodySm" tone="subdued">
              💡 Upgrade to unlock unlimited downloads, bulk operations, and priority support.
            </Text>
          )}
        </BlockStack>
        <Image
          source="https://cdn.shopify.com/s/files/1/0725/8836/2008/files/bill.png?v=1685711340"
          alt="Pricing plans"
          style={{ width: "120px", height: "120px" }}
        />
      </InlineStack>
    </Card>
  </Layout.Section>
);
