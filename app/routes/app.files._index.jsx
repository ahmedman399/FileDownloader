import { json } from "@remix-run/node";
import { authenticateExtra } from "../config/shopify";
import Files from "../components/files/index.jsx";

export const loader = async ({ request }) => {
  try {
    const { files: filesEntity } = await authenticateExtra(request);

    // Get cursor from URL params for pagination
    const url = new URL(request.url);
    const cursor = url.searchParams.get("cursor");

    // Fetch files from Shopify Admin API
    const { files, pageInfo } = await filesEntity.getFiles({
      first: 50,
      after: cursor,
    });

    return json({
      files,
      pageInfo,
      error: null,
    });
  } catch (error) {
    console.error("Error loading files:", error);
    return json(
      {
        files: [],
        pageInfo: {
          hasNextPage: false,
          hasPreviousPage: false,
          endCursor: null,
          startCursor: null,
        },
        error: error.message || "Failed to load files",
      },
      { status: 500 },
    );
  }
};

export default function FilesPage() {
  return <Files />;
}


