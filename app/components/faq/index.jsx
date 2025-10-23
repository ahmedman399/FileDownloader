import {
  Page,
  Layout,
  Card,
  Tabs,
  TextField,
  BlockStack,
  Collapsible,
  Text,
  Box,
  Button,
  InlineStack,
  Divider,
} from "@shopify/polaris";
import { faqData } from "./faqData";
import { useState } from "react";

export const FAQ = () => {
  const [selectedTab, setSelectedTab] = useState(0);
  const [searchValue, setSearchValue] = useState("");
  const [expandedQuestions, setExpandedQuestions] = useState({});

  const toggleQuestion = (id) => {
    setExpandedQuestions((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const categories = [
    "All",
    ...[...new Set(faqData?.map((item) => item.category) || [])],
  ];

  const tabs = categories.map((category, index) => ({
    id: `category-${index}`,
    content: category,
    accessibilityLabel: `${category} questions`,
  }));

  const filteredFAQs = (faqData || []).filter(
    (item) =>
      (selectedTab === 0 || item.category === categories[selectedTab]) &&
      (item.question.toLowerCase().includes(searchValue.toLowerCase()) ||
        item.answer.toLowerCase().includes(searchValue.toLowerCase())),
  );

  return (
    <Page title="Frequently Asked Questions" fullWidth>
      <Layout>
        {/* Header Section */}
        <Layout.Section>
          <Card>
            <BlockStack gap="400">
              <Text variant="heading2xl" as="h1">
                How can we help you?
              </Text>
              <Text variant="bodyLg" tone="subdued">
                Find answers to common questions about File Downloader. Can't find what you're looking for? Contact our support team.
              </Text>

              {/* Search Box */}
              <Box maxWidth="600px">
                <TextField
                  placeholder="Search for questions..."
                  value={searchValue}
                  onChange={setSearchValue}
                  clearButton
                  onClearButtonClick={() => setSearchValue("")}
                  autoComplete="off"
                />
              </Box>
            </BlockStack>
          </Card>
        </Layout.Section>

        {/* FAQ Content */}
        <Layout.Section>
          <Card>
            <BlockStack gap="400">
              {/* Category Tabs */}
              <Tabs
                tabs={tabs}
                selected={selectedTab}
                onSelect={setSelectedTab}
                fitted
              />

              <Divider />

              {/* Questions List */}
              {filteredFAQs.length === 0 ? (
                <Box padding="800">
                  <BlockStack gap="200" inlineAlign="center">
                    <Text variant="headingMd" as="h3" alignment="center">
                      No results found
                    </Text>
                    <Text tone="subdued" alignment="center">
                      Try adjusting your search or browse all categories
                    </Text>
                    <Button onClick={() => {
                      setSearchValue("");
                      setSelectedTab(0);
                    }}>
                      Clear search
                    </Button>
                  </BlockStack>
                </Box>
              ) : (
                <BlockStack gap="200">
                  {filteredFAQs.map((item, index) => {
                    const questionId = `question-${item.category}-${index}`;
                    const isExpanded = expandedQuestions[questionId];

                    return (
                      <Box
                        key={questionId}
                        borderColor="border"
                        borderWidth="025"
                        borderRadius="200"
                        padding="400"
                      >
                        <BlockStack gap="300">
                          <Box
                            as="button"
                            width="100%"
                            background="bg-surface"
                            borderWidth="0"
                            padding="0"
                            onClick={() => toggleQuestion(questionId)}
                          >
                            <InlineStack align="space-between" blockAlign="center">
                              <Text variant="bodyLg" fontWeight="semibold">
                                {item.question}
                              </Text>
                              <Text variant="headingLg" tone="subdued">
                                {isExpanded ? "−" : "+"}
                              </Text>
                            </InlineStack>
                          </Box>

                          <Collapsible
                            open={isExpanded}
                            id={questionId}
                            transition={{ duration: "200ms", timingFunction: "ease-in-out" }}
                          >
                            <Box paddingBlockStart="200">
                              <Text variant="bodyMd" tone="subdued">
                                {item.answer}
                              </Text>
                            </Box>
                          </Collapsible>
                        </BlockStack>
                      </Box>
                    );
                  })}
                </BlockStack>
              )}

              {/* Results count */}
              {filteredFAQs.length > 0 && (
                <Box paddingBlockStart="400">
                  <Text variant="bodySm" tone="subdued" alignment="center">
                    Showing {filteredFAQs.length} {filteredFAQs.length === 1 ? "question" : "questions"}
                  </Text>
                </Box>
              )}
            </BlockStack>
          </Card>
        </Layout.Section>

        {/* Contact Section */}
        <Layout.Section>
          <Card>
            <BlockStack gap="400">
              <Text variant="headingLg" as="h2">
                Still have questions?
              </Text>
              <Text variant="bodyMd" tone="subdued">
                Can't find the answer you're looking for? Our support team is here to help.
              </Text>
              <InlineStack gap="300">
                <Button url="/app/pricing">View Pricing</Button>
                <Button variant="primary" external url="mailto:support@filedownloader.com">
                  Contact Support
                </Button>
              </InlineStack>
            </BlockStack>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
};
