/**
 * Files Entity - Handles Shopify Admin API Files operations
 * @class
 */
export class Files {
  /**
   * Create a Files instance.
   * @param {Object} admin - The Shopify admin access object.
   */
  constructor(admin) {
    this.admin = admin;
  }

  /**
   * Get files from Shopify Admin API
   * @param {Object} params - Query parameters
   * @param {number} params.first - Number of files to fetch (default: 50)
   * @param {string} params.after - Cursor for pagination
   * @returns {Promise<Object>} Files data with pagination info
   */
  async getFiles({ first = 50, after = null } = {}) {
    const query = `#graphql
      query getFiles($first: Int!, $after: String) {
        files(first: $first, after: $after, sortKey: CREATED_AT, reverse: true) {
          pageInfo {
            hasNextPage
            hasPreviousPage
            endCursor
            startCursor
          }
          edges {
            node {
              id
              alt
              createdAt
              fileStatus
              ... on MediaImage {
                image {
                  url
                  width
                  height
                }
                preview {
                  image {
                    url
                  }
                }
              }
              ... on GenericFile {
                url
                mimeType
                originalFileSize
              }
              ... on Video {
                sources {
                  url
                  mimeType
                  width
                  height
                }
                preview {
                  image {
                    url
                  }
                }
              }
            }
          }
        }
      }
    `;

    try {
      const variables = { first };
      if (after) {
        variables.after = after;
      }

      const response = await this.admin.graphql(query, { variables });
      const result = await response.json();

      if (result.errors) {
        console.error("GraphQL Errors:", result.errors);
        throw new Error(result.errors[0].message);
      }

      const files = result.data.files.edges
        .map((edge) => this.formatFile(edge.node))
        .filter((file) => file !== null);

      return {
        files,
        pageInfo: result.data.files.pageInfo,
      };
    } catch (error) {
      console.error("Error fetching files:", error);
      throw error;
    }
  }

  /**
   * Format a file node into a consistent structure
   * @param {Object} file - Raw file node from GraphQL
   * @returns {Object} Formatted file object
   */
  formatFile(file) {
    const id = this.extractId(file.id);

    const baseData = {
      id,
      fullId: file.id,
      alt: file.alt || "Untitled",
      createdAt: file.createdAt
        ? new Date(file.createdAt).toLocaleDateString()
        : "N/A",
      fileStatus: file.fileStatus || "READY",
    };

    // MediaImage (images)
    if (file.image) {
      return {
        ...baseData,
        type: "MediaImage",
        url: file.image.url,
        preview: file.preview?.image?.url || file.image.url,
        width: file.image.width,
        height: file.image.height,
        size: "N/A",
        mimeType: "image/jpeg",
      };
    }

    // GenericFile (PDFs, DOCs, etc.)
    if (file.mimeType && file.url) {
      return {
        ...baseData,
        type: "GenericFile",
        url: file.url,
        preview: null,
        mimeType: file.mimeType,
        size: this.formatFileSize(file.originalFileSize),
      };
    }

    // Video
    if (file.sources && file.sources.length > 0) {
      const source = file.sources[0];
      return {
        ...baseData,
        type: "Video",
        url: source.url,
        preview: file.preview?.image?.url || null,
        mimeType: source.mimeType,
        width: source.width,
        height: source.height,
        size: "N/A",
      };
    }

    // Fallback
    return baseData;
  }

  /**
   * Extract numeric ID from Shopify GID
   * @param {string} gid - Global ID (e.g., "gid://shopify/MediaImage/123")
   * @returns {string} Numeric ID
   */
  extractId(gid) {
    return gid.split("/").pop();
  }

  /**
   * Format file size from bytes to human-readable string
   * @param {number} bytes - File size in bytes
   * @returns {string} Formatted file size
   */
  formatFileSize(bytes) {
    if (!bytes || bytes === 0) return "N/A";

    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return Math.round((bytes / Math.pow(1024, i)) * 100) / 100 + " " + sizes[i];
  }
}


