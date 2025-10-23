import { Tabs, Icon, InlineStack, Box } from "@shopify/polaris";
import { useState, useEffect } from "react";
import { useLocation, useNavigate } from "@remix-run/react";

const TabNavigation = ({ menuData }) => {
  const [selected, setSelected] = useState(0);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const currentIndex = menuData.findIndex((tab) =>
      location.pathname.includes(tab.destination)
    );
    if (currentIndex !== -1) {
      setSelected(currentIndex);
    }
  }, [location.pathname, menuData]);

  const handleTabChange = (selectedTabIndex) => {
    setSelected(selectedTabIndex);
    navigate(menuData[selectedTabIndex].destination);
  };

  const tabs = menuData.map((tab) => ({
    id: tab.label.toLowerCase(),
    content: (
      <InlineStack gap="100" blockAlign="center">
        {tab.icon && <Icon source={tab.icon} />}
        <span>{tab.label}</span>
      </InlineStack>
    ),
    accessibilityLabel: tab.label,
  }));

  return (
    <Box
      background="bg-surface"
      borderBlockEndWidth="025"
      borderColor="border"
      paddingInline="400"
    >
      <Tabs
        tabs={tabs}
        selected={selected}
        onSelect={handleTabChange}
      />
    </Box>
  );
};

export default TabNavigation;
