import { useState, useCallback, useEffect, useMemo } from "react";
import { useLoaderData } from "@remix-run/react";
import {
  Page,
  Layout,
  Card,
  Badge,
  Button,
  ButtonGroup,
  Text,
  Box,
  InlineStack,
  BlockStack,
  EmptyState,
  Banner,
  Icon,
  Checkbox,
  Select,
  TextField,
} from "@shopify/polaris";
import { ImageIcon, FileIcon, PlayIcon } from "@shopify/polaris-icons";
import JSZip from "jszip";

export default function Files() {
  const { files, error } = useLoaderData();
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(null);

  // Track downloads for free plan (assuming user is on free plan for now)
  const [downloadCount, setDownloadCount] = useState(() => {
    if (typeof window !== "undefined") {
      return parseInt(localStorage.getItem("filesDownloadCount") || "0", 10);
    }
    return 0;
  });
  const DOWNLOAD_LIMIT = 10;
  const isLimitReached = downloadCount >= DOWNLOAD_LIMIT;

  // Grid size state with localStorage
  const [gridSize, setGridSize] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("filesGridSize") || "medium";
    }
    return "medium";
  });

  // Pagination state
  const [itemsPerPage, setItemsPerPage] = useState(() => {
    if (typeof window !== "undefined") {
      return parseInt(localStorage.getItem("filesItemsPerPage") || "25", 10);
    }
    return 25;
  });
  const [currentPage, setCurrentPage] = useState(1);

  // Selection state
  const [selectedFiles, setSelectedFiles] = useState([]);

  // Filters state
  const [queryValue, setQueryValue] = useState("");
  const [fileTypeFilter, setFileTypeFilter] = useState([]);

  // Save grid size preference
  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem("filesGridSize", gridSize);
    }
  }, [gridSize]);

  // Save items per page preference
  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem("filesItemsPerPage", itemsPerPage.toString());
    }
  }, [itemsPerPage]);

  // Apply filters
  const filteredFiles = useMemo(() => {
    return files.filter((file) => {
    // Text search filter
    const matchesQuery =
      queryValue === "" ||
      file.alt.toLowerCase().includes(queryValue.toLowerCase());

    // Type filter
    const matchesType =
      fileTypeFilter.length === 0 ||
      fileTypeFilter.includes(getFileTypeCategory(file.type));

    return matchesQuery && matchesType;
  });
  }, [files, queryValue, fileTypeFilter]);

  // Pagination calculations
  const totalPages = Math.ceil(filteredFiles.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedFiles = filteredFiles.slice(startIndex, endIndex);

  // Reset to first page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [queryValue, fileTypeFilter, itemsPerPage]);

  // Selection handlers
  const handleSelectAll = useCallback(() => {
    // Select all filtered files in the store, not just current page
    const allIds = filteredFiles.map((f) => f.id);
    setSelectedFiles(allIds);
  }, [filteredFiles]);

  const handleDeselectAll = useCallback(() => {
    setSelectedFiles([]);
  }, []);

  const handleToggleFile = useCallback((fileId) => {
    setSelectedFiles((prev) =>
      prev.includes(fileId)
        ? prev.filter((id) => id !== fileId)
        : [...prev, fileId]
    );
  }, []);

  const isAllSelected = filteredFiles.length > 0 &&
    selectedFiles.length === filteredFiles.length;

  // Clear filters
  const handleQueryValueRemove = useCallback(() => setQueryValue(""), []);
  const handleClearAll = useCallback(() => {
    setQueryValue("");
    setFileTypeFilter([]);
  }, []);

  // Download handlers
  const handleDownload = async () => {
    if (selectedFiles.length === 0 || isDownloading) return;

    // Check download limit for free plan
    if (isLimitReached) {
      setDownloadProgress("Download limit reached. Please upgrade to continue.");
      setTimeout(() => setDownloadProgress(null), 3000);
      return;
    }

    setIsDownloading(true);
    setDownloadProgress("Preparing download...");

    const selectedFileObjects = filteredFiles.filter((f) =>
      selectedFiles.includes(f.id),
    );

    try {
      if (selectedFileObjects.length === 1) {
        // Single file download
        const file = selectedFileObjects[0];
        setDownloadProgress(`Downloading ${file.alt}...`);

        const response = await fetch(file.url);
        const blob = await response.blob();
        const fileName = `${sanitizeFileName(file.alt)}.${getFileExtension(file)}`;

        downloadBlob(blob, fileName);
        setDownloadProgress("Download complete!");

        // Increment download count
        const newCount = downloadCount + 1;
        setDownloadCount(newCount);
        if (typeof window !== "undefined") {
          localStorage.setItem("filesDownloadCount", newCount.toString());
        }
      } else {
        // Multiple files - create ZIP
        setDownloadProgress("Creating ZIP file...");
        const zip = new JSZip();

        const promises = selectedFileObjects.map(async (file, index) => {
          try {
            setDownloadProgress(
              `Downloading file ${index + 1} of ${selectedFileObjects.length}...`,
            );
            const response = await fetch(file.url);
            const blob = await response.blob();
            const fileName = `${sanitizeFileName(file.alt || `file-${index + 1}`)}.${getFileExtension(file)}`;
            zip.file(fileName, blob);
          } catch (error) {
            console.error(`Error adding file ${file.alt} to ZIP:`, error);
          }
        });

        await Promise.all(promises);

        setDownloadProgress("Generating ZIP...");
        const zipBlob = await zip.generateAsync({
          type: "blob",
          compression: "DEFLATE",
          compressionOptions: { level: 6 },
        });

        const timestamp = new Date().toISOString().split("T")[0];
        downloadBlob(zipBlob, `shopify-files-${timestamp}.zip`);
        setDownloadProgress("Download complete!");

        // Increment download count by number of files downloaded
        const newCount = downloadCount + selectedFileObjects.length;
        setDownloadCount(newCount);
        if (typeof window !== "undefined") {
          localStorage.setItem("filesDownloadCount", newCount.toString());
        }
      }

      // Clear selection after successful download
      setTimeout(() => {
        setDownloadProgress(null);
        setSelectedFiles([]);
      }, 2000);
    } catch (error) {
      console.error("Error downloading files:", error);
      setDownloadProgress("Download failed. Please try again.");
      setTimeout(() => setDownloadProgress(null), 3000);
    } finally {
      setIsDownloading(false);
    }
  };

  // Pagination handlers
  const handlePageChange = (newPage) => {
    setCurrentPage(newPage);
    setSelectedFiles([]); // Clear selection when changing pages
    // Scroll to top
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleItemsPerPageChange = useCallback((value) => {
    setItemsPerPage(parseInt(value, 10));
    setCurrentPage(1); // Reset to first page
  }, []);

  // Grid size configuration with inline styles
  const gridConfig = {
    small: {
      style: {
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))",
        gap: "1rem"
      },
      imgSize: "small"
    },
    medium: {
      style: {
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
        gap: "1rem"
      },
      imgSize: "medium"
    },
    large: {
      style: {
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
        gap: "1rem"
      },
      imgSize: "large"
    },
  };

  // Empty state
  if (!files || files.length === 0) {
    return (
      <Page title="Files">
        <Layout>
          <Layout.Section>
            <Card>
              <EmptyState
                heading="No files found"
                image="https://cdn.shopify.com/s/files/1/0262/4071/2726/files/emptystate-files.png"
              >
                <p>
                  Upload files to your Shopify admin to see them here. You can
                  manage your files in the{" "}
                  <a
                    href="shopify:admin/settings/files"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Shopify Content section
                  </a>
                  .
                </p>
              </EmptyState>
            </Card>
          </Layout.Section>
        </Layout>
      </Page>
    );
  }

  // Error state
  if (error) {
    return (
      <Page title="Files">
        <Layout>
          <Layout.Section>
            <Banner tone="critical" title="Error loading files">
              <p>{error}</p>
            </Banner>
          </Layout.Section>
        </Layout>
      </Page>
    );
  }

  // Render file card component
  const FileCard = ({ file }) => {
    const isSelected = selectedFiles.includes(file.id);
    const minHeight = gridSize === "small" ? "120px" : gridSize === "medium" ? "180px" : "240px";
    const maxHeight = gridSize === "small" ? "100px" : gridSize === "medium" ? "160px" : "220px";

    return (
      <Card key={file.id}>
        <Box position="relative">
          {/* Selection checkbox */}
          <Box position="absolute" insetBlockStart="200" insetInlineStart="200" zIndex="10">
            <Checkbox
              checked={isSelected}
              onChange={() => handleToggleFile(file.id)}
            />
          </Box>

          {/* File preview - clickable area */}
          <Box
            padding="400"
            minHeight={minHeight}
            as="button"
            width="100%"
            background="bg-surface"
            borderWidth="0"
            onClick={() => handleToggleFile(file.id)}
          >
            <InlineStack align="center" blockAlign="center">
              {file.preview ? (
                <img
                  src={file.preview}
                  alt={file.alt}
                  style={{
                    maxWidth: "100%",
                    maxHeight: maxHeight,
                    objectFit: "contain",
                  }}
                />
              ) : (
                <Icon source={getFileIcon(file.type)} tone="base" />
              )}
            </InlineStack>
          </Box>

          {/* File info */}
          <Box padding="300">
            <BlockStack gap="200">
              <Text variant="bodyMd" fontWeight="semibold" truncate>
                {file.alt}
              </Text>

              <InlineStack gap="200" align="space-between" blockAlign="center">
                <Badge tone={getFileTypeBadgeTone(file.type)}>
                  {file.type === "MediaImage" ? "Image" : file.type === "Video" ? "Video" : "Document"}
                </Badge>
                <Text variant="bodySm" tone="subdued">
                  {file.size}
                </Text>
              </InlineStack>

              {gridSize !== "small" && (
                <>
                  <Text variant="bodySm" tone="subdued" truncate>
                    {file.mimeType || "Unknown type"}
                  </Text>

                  {file.width && file.height && (
                    <Text variant="bodySm" tone="subdued">
                      {file.width} × {file.height}
                    </Text>
                  )}
                </>
              )}
            </BlockStack>
          </Box>
        </Box>
      </Card>
    );
  };

  return (
    <Page
      title="Files"
      subtitle={
        isLimitReached
          ? `${filteredFiles.length} of ${files.length} files - Download limit reached`
          : `${filteredFiles.length} of ${files.length} files - ${DOWNLOAD_LIMIT - downloadCount} downloads remaining`
      }
      primaryAction={
        selectedFiles.length > 0
          ? {
              content: isLimitReached
                ? "Upgrade to Download"
                : `Download ${selectedFiles.length} ${selectedFiles.length === 1 ? "file" : "files"}`,
              onAction: isLimitReached ? () => window.location.href = "/app/pricing" : handleDownload,
              loading: isDownloading,
              disabled: isDownloading,
              tone: isLimitReached ? "critical" : undefined,
            }
          : undefined
      }
    >
      <Layout>
        {/* Download Limit Warning Banner */}
        {isLimitReached && (
          <Layout.Section>
            <Banner
              tone="warning"
              title="Download Limit Reached"
              action={{
                content: "Upgrade Now",
                url: "/app/pricing",
              }}
            >
              You've reached the free plan limit of {DOWNLOAD_LIMIT} files. Upgrade to Basic or Pro plan for unlimited downloads.
            </Banner>
          </Layout.Section>
        )}

        {/* Download Progress Banner */}
        {downloadProgress && (
          <Layout.Section>
            <Banner tone={isDownloading ? "info" : downloadProgress.includes("limit") ? "critical" : "success"}>
              {downloadProgress}
            </Banner>
          </Layout.Section>
        )}

        {/* Downloads Remaining Info */}
        {!isLimitReached && downloadCount > 0 && (
          <Layout.Section>
            <Banner tone="info">
              Free Plan: You have {DOWNLOAD_LIMIT - downloadCount} downloads remaining out of {DOWNLOAD_LIMIT}.{" "}
              <Button url="/app/pricing" plain monochrome>Upgrade for unlimited downloads</Button>
            </Banner>
          </Layout.Section>
        )}

        {/* Unified Toolbar: Search, Filters, Grid Size, Items Per Page, Selection */}
        <Layout.Section>
          <Card>
            <Box padding="400">
              <BlockStack gap="400">
                {/* Top Row: Search and File Type Filter */}
                <InlineStack gap="400" blockAlign="center" wrap={true}>
                  {/* Search Box */}
                  <Box minWidth="250px" width="100%">
                    <TextField
                      placeholder="Search files by name..."
                      value={queryValue}
                      onChange={setQueryValue}
                      clearButton
                      onClearButtonClick={handleQueryValueRemove}
                      autoComplete="off"
                    />
                  </Box>

                  {/* File Type Filter Buttons */}
                  <ButtonGroup variant="segmented">
                    <Button
                      pressed={fileTypeFilter.length === 0}
                      onClick={() => setFileTypeFilter([])}
                    >
                      All
                    </Button>
                    <Button
                      pressed={fileTypeFilter.includes("image")}
                      onClick={() => {
                        setFileTypeFilter((prev) =>
                          prev.includes("image")
                            ? prev.filter((t) => t !== "image")
                            : [...prev, "image"]
                        );
                      }}
                    >
                      Images
                    </Button>
                    <Button
                      pressed={fileTypeFilter.includes("video")}
                      onClick={() => {
                        setFileTypeFilter((prev) =>
                          prev.includes("video")
                            ? prev.filter((t) => t !== "video")
                            : [...prev, "video"]
                        );
                      }}
                    >
                      Videos
                    </Button>
                    <Button
                      pressed={fileTypeFilter.includes("document")}
                      onClick={() => {
                        setFileTypeFilter((prev) =>
                          prev.includes("document")
                            ? prev.filter((t) => t !== "document")
                            : [...prev, "document"]
                        );
                      }}
                    >
                      Documents
                    </Button>
                  </ButtonGroup>
                </InlineStack>

                {/* Bottom Row: Grid Size, Items Per Page, and Selection */}
                <InlineStack align="space-between" blockAlign="center" wrap={true}>
                  {/* Left side: Grid size and items per page */}
                  <InlineStack gap="400" blockAlign="center" wrap={true}>
                    {/* Grid Size Selector */}
                    <Select
                      label="Grid size"
                      labelInline
                      options={[
                        { label: "Small", value: "small" },
                        { label: "Medium", value: "medium" },
                        { label: "Large", value: "large" },
                      ]}
                      value={gridSize}
                      onChange={setGridSize}
                    />

                    {/* Items Per Page Selector */}
                    <Select
                      label="Items per page"
                      labelInline
                      options={[
                        { label: "10", value: "10" },
                        { label: "25", value: "25" },
                        { label: "50", value: "50" },
                        { label: "100", value: "100" },
                      ]}
                      value={itemsPerPage.toString()}
                      onChange={handleItemsPerPageChange}
                    />
                  </InlineStack>

                  {/* Right side: Selection controls */}
                  <InlineStack gap="300" blockAlign="center">
                    {selectedFiles.length > 0 && (
                      <Text variant="bodySm" tone="subdued">
                        {selectedFiles.length} selected
                      </Text>
                    )}

                    <Button
                      onClick={isAllSelected ? handleDeselectAll : handleSelectAll}
                      disabled={filteredFiles.length === 0}
                    >
                      {isAllSelected ? "Deselect All" : `Select All in Store (${filteredFiles.length})`}
                    </Button>
                  </InlineStack>
                </InlineStack>
              </BlockStack>
            </Box>
          </Card>
        </Layout.Section>

        {/* Grid View */}
        <Layout.Section>
          {paginatedFiles.length === 0 ? (
            <Card>
              <EmptyState
                heading="No files match your filters"
                image="https://cdn.shopify.com/s/files/1/0262/4071/2726/files/emptystate-files.png"
              >
                <p>Try adjusting your search or filter criteria.</p>
                <Button onClick={handleClearAll}>Clear filters</Button>
              </EmptyState>
            </Card>
          ) : (
            <Box as="div" style={gridConfig[gridSize].style}>
              {paginatedFiles.map((file) => (
                <FileCard key={file.id} file={file} />
              ))}
            </Box>
          )}
        </Layout.Section>

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <Layout.Section>
            <Card>
              <Box padding="400">
                <InlineStack align="space-between" blockAlign="center">
                  {/* Page info */}
                  <Text variant="bodySm" tone="subdued">
                    Page {currentPage} of {totalPages} ({startIndex + 1}-
                    {Math.min(endIndex, filteredFiles.length)} of {filteredFiles.length})
                  </Text>

                  {/* Pagination buttons */}
                <ButtonGroup>
                    <Button
                      disabled={currentPage === 1}
                      onClick={() => handlePageChange(currentPage - 1)}
                    >
                      Previous
                    </Button>

                    {/* Page numbers */}
                    {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                      let pageNum;
                      if (totalPages <= 5) {
                        pageNum = i + 1;
                      } else if (currentPage <= 3) {
                        pageNum = i + 1;
                      } else if (currentPage >= totalPages - 2) {
                        pageNum = totalPages - 4 + i;
                      } else {
                        pageNum = currentPage - 2 + i;
                      }

                      return (
                        <Button
                          key={pageNum}
                          pressed={currentPage === pageNum}
                          onClick={() => handlePageChange(pageNum)}
                        >
                          {pageNum}
                        </Button>
                      );
                    })}

                    <Button
                      disabled={currentPage === totalPages}
                      onClick={() => handlePageChange(currentPage + 1)}
                      variant="primary"
                    >
                      Next
                    </Button>
                </ButtonGroup>
              </InlineStack>
            </Box>
            </Card>
          </Layout.Section>
        )}
      </Layout>
    </Page>
  );
}

// Helper functions
function getFileTypeCategory(type) {
  if (type === "MediaImage") return "image";
  if (type === "Video") return "video";
  return "document";
}

function getFileTypeBadgeTone(type) {
  if (type === "MediaImage") return "success";
  if (type === "Video") return "info";
  return "attention";
}

function getFileIcon(type) {
  if (type === "MediaImage") return ImageIcon;
  if (type === "Video") return PlayIcon;
  return FileIcon;
}

function getFileExtension(file) {
  if (file.type === "MediaImage") return "jpg";
  if (file.type === "Video") return "mp4";

  if (file.mimeType) {
    const ext = file.mimeType.split("/")[1];
    // Handle common extensions
    if (ext === "vnd.openxmlformats-officedocument.wordprocessingml.document")
      return "docx";
    if (ext === "vnd.ms-excel") return "xls";
    if (ext === "vnd.openxmlformats-officedocument.spreadsheetml.sheet")
      return "xlsx";
    return ext || "file";
  }

  return "file";
}

function sanitizeFileName(name) {
  // Remove or replace invalid filename characters
  return name.replace(/[<>:"/\\|?*]/g, "-").substring(0, 200);
}

function downloadBlob(blob, fileName) {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
}

