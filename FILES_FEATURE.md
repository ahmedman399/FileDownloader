# 📁 Files Manager Feature - Complete Documentation

This document explains the Files Manager feature that allows merchants to view, filter, select, and download files from their Shopify store.

---

## 🎯 Feature Overview

The Files Manager provides a complete file management interface where merchants can:
- View all files (images, videos, documents) from their Shopify store
- Filter files by type and search by name
- Select single or multiple files
- Download files individually or as a ZIP archive
- Navigate through paginated results

---

## 🔄 Complete Flow

### 1️⃣ Authentication & Scope Setup

#### Required Scope
```toml
# shopify.app.toml
[access_scopes]
scopes = "write_metaobject_definitions,write_metaobjects,write_products,write_themes,read_files"
```

**Key Points:**
- `read_files` scope is required to access Shopify Files API
- After adding the scope, merchants need to re-authenticate the app
- The app will request permission during the next OAuth flow

---

### 2️⃣ Files Entity (GraphQL Integration)

#### Location: `app/entities/files.js`

The Files entity handles all communication with Shopify Admin GraphQL API.

**Main Method: `getFiles()`**

```javascript
async getFiles({ first = 50, after = null } = {}) {
  // Sends GraphQL query to Shopify Admin API
  // Returns: { files: [], pageInfo: {} }
}
```

**GraphQL Query Structure:**
```graphql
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
        
        # For images
        ... on MediaImage {
          image { url width height }
          preview { image { url } }
        }
        
        # For documents (PDF, DOCX, etc)
        ... on GenericFile {
          url
          mimeType
          originalFileSize
        }
        
        # For videos
        ... on Video {
          sources { url mimeType width height }
          preview { image { url } }
        }
      }
    }
  }
}
```

**File Formatting:**

The `formatFile()` method normalizes different file types into a consistent structure:

```javascript
{
  id: "123456789",              // Numeric ID
  fullId: "gid://shopify/...",  // Full GraphQL ID
  type: "MediaImage",           // MediaImage | Video | GenericFile
  alt: "Product photo",         // File name/description
  url: "https://cdn.shopify.com/...",  // Direct CDN URL
  preview: "https://...",       // Thumbnail URL (if available)
  mimeType: "image/jpeg",       // MIME type
  width: 1920,                  // Dimensions (if applicable)
  height: 1080,
  size: "2.5 MB",              // Human-readable size
  createdAt: "10/23/2025",     // Formatted date
  fileStatus: "READY"          // File processing status
}
```

---

### 3️⃣ Route & Loader

#### Location: `app/routes/app.files._index.jsx`

**Loader Function:**
```javascript
export const loader = async ({ request }) => {
  // 1. Authenticate the request
  const { files: filesEntity } = await authenticateExtra(request);
  
  // 2. Get cursor from URL for pagination
  const url = new URL(request.url);
  const cursor = url.searchParams.get("cursor");
  
  // 3. Fetch files from Shopify
  const { files, pageInfo } = await filesEntity.getFiles({
    first: 50,
    after: cursor,
  });
  
  // 4. Return data to frontend
  return json({ files, pageInfo, error: null });
};
```

**Request Flow:**
```
User navigates to /app/files
         ↓
Loader executes (server-side)
         ↓
authenticate.admin() validates session
         ↓
filesEntity.getFiles() calls GraphQL API
         ↓
Shopify returns files data
         ↓
formatFile() normalizes each file
         ↓
json() sends data to React component
```

---

### 4️⃣ UI Component

#### Location: `app/components/files/index.jsx`

**Key Features:**

1. **Polaris IndexTable** - Main table display with:
   - File thumbnails/icons
   - File name and type
   - Size and dimensions
   - Created date
   - Row selection checkboxes

2. **Filters** - Client-side filtering:
   - Text search (by file name)
   - Type filter (images/videos/documents)
   - Applied filters display with remove buttons

3. **Bulk Actions** - When files are selected:
   - "Download selected" button in table header
   - Primary action button in page header
   - Shows count of selected files

4. **Pagination** - Cursor-based navigation:
   - "Next" button (when hasNextPage is true)
   - "Previous" button (when on a paginated page)
   - Uses URL query params: `?cursor=xyz`

5. **States:**
   - Loading: Skeleton loaders
   - Empty: EmptyState with link to Shopify admin
   - Error: Banner with error message
   - Download progress: Banner showing current status

---

### 5️⃣ Download Logic (Client-Side)

#### Single File Download

```javascript
const handleDownload = async () => {
  // 1. Fetch file from Shopify CDN
  const response = await fetch(file.url);
  const blob = await response.blob();
  
  // 2. Create safe filename
  const fileName = `${sanitizeFileName(file.alt)}.${getFileExtension(file)}`;
  
  // 3. Trigger browser download
  downloadBlob(blob, fileName);
};
```

#### Multiple Files Download (ZIP)

```javascript
const handleDownload = async () => {
  // 1. Create new ZIP archive
  const zip = new JSZip();
  
  // 2. Fetch all files in parallel
  const promises = selectedFiles.map(async (file, index) => {
    const response = await fetch(file.url);
    const blob = await response.blob();
    const fileName = `${sanitizeFileName(file.alt)}.${getFileExtension(file)}`;
    
    // 3. Add file to ZIP
    zip.file(fileName, blob);
  });
  
  // 4. Wait for all downloads
  await Promise.all(promises);
  
  // 5. Generate ZIP blob
  const zipBlob = await zip.generateAsync({
    type: 'blob',
    compression: "DEFLATE",
    compressionOptions: { level: 6 }
  });
  
  // 6. Download ZIP file
  const timestamp = new Date().toISOString().split('T')[0];
  downloadBlob(zipBlob, `shopify-files-${timestamp}.zip`);
};
```

**Key Points:**
- All downloads happen directly from Shopify CDN (no proxy)
- ZIP creation happens in the browser using JSZip library
- Progress messages update during the download process
- Selection is cleared after successful download

---

### 6️⃣ Helper Functions

#### File Extension Detection
```javascript
function getFileExtension(file) {
  if (file.type === 'MediaImage') return 'jpg';
  if (file.type === 'Video') return 'mp4';
  
  if (file.mimeType) {
    // Extract from MIME type: "application/pdf" → "pdf"
    const ext = file.mimeType.split('/')[1];
    
    // Handle Office documents
    if (ext.includes('wordprocessingml')) return 'docx';
    if (ext.includes('spreadsheetml')) return 'xlsx';
    
    return ext || 'file';
  }
  
  return 'file';
}
```

#### Filename Sanitization
```javascript
function sanitizeFileName(name) {
  // Remove invalid filename characters
  // Max length: 200 characters
  return name
    .replace(/[<>:"/\\|?*]/g, '-')
    .substring(0, 200);
}
```

#### Download Blob
```javascript
function downloadBlob(blob, fileName) {
  // 1. Create temporary URL
  const url = window.URL.createObjectURL(blob);
  
  // 2. Create hidden link element
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.style.display = 'none';
  
  // 3. Trigger download
  document.body.appendChild(link);
  link.click();
  
  // 4. Cleanup
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
}
```

---

## 📊 Data Flow Diagram

```
┌─────────────────────────────────────────────────────────┐
│                    User opens /app/files                 │
└────────────────────┬────────────────────────────────────┘
                     ↓
┌─────────────────────────────────────────────────────────┐
│              Remix Loader (Server-Side)                  │
├─────────────────────────────────────────────────────────┤
│ 1. authenticateExtra(request)                           │
│    ├─ Validate session from Prisma DB                   │
│    └─ Create Files entity instance                      │
│                                                          │
│ 2. filesEntity.getFiles({ first: 50, after: cursor })  │
│    ├─ Build GraphQL query                               │
│    ├─ Send to Shopify Admin API                         │
│    ├─ Receive response with files data                  │
│    ├─ formatFile() for each file                        │
│    └─ Return { files, pageInfo }                        │
│                                                          │
│ 3. return json({ files, pageInfo })                     │
└────────────────────┬────────────────────────────────────┘
                     ↓
┌─────────────────────────────────────────────────────────┐
│            React Component (Client-Side)                 │
├─────────────────────────────────────────────────────────┤
│ 1. useLoaderData() - Get files and pageInfo            │
│                                                          │
│ 2. Client-Side Filtering                                │
│    ├─ Text search filter                                │
│    └─ Type filter (image/video/document)               │
│                                                          │
│ 3. IndexTable Display                                   │
│    ├─ Render rows with file info                        │
│    ├─ Row selection checkboxes                          │
│    └─ Bulk actions bar                                  │
│                                                          │
│ 4. Download Action                                      │
│    ├─ Single file: fetch → blob → download              │
│    └─ Multiple: JSZip → add files → generate → download │
│                                                          │
│ 5. Pagination                                           │
│    ├─ Next button → navigate with cursor param          │
│    └─ Previous → navigate back to /app/files           │
└─────────────────────────────────────────────────────────┘
```

---

## 🔐 Security & Performance

### Security Measures
1. **Authentication Required:** Every request validates session via `authenticate.admin()`
2. **Scope-Based Access:** Only apps with `read_files` scope can access files
3. **Direct CDN Access:** No server-side proxy; files load directly from Shopify CDN
4. **Sanitized Filenames:** Prevents malicious filename attacks
5. **CORS Compliant:** All requests follow Shopify's CORS policies

### Performance Optimizations
1. **Pagination:** Load 50 files at a time (configurable)
2. **Client-Side Filtering:** No API calls for filter changes
3. **Parallel Downloads:** Multiple files fetch simultaneously using Promise.all
4. **Browser-Side ZIP:** No server load for ZIP creation
5. **Lazy Loading:** Only selected files are downloaded
6. **Memory Cleanup:** URLs revoked after download

---

## 🎨 UI/UX Features

### Polaris Components Used
- `Page` - Page wrapper with title and actions
- `Layout` - Responsive layout system
- `Card` - Container for table
- `IndexTable` - Table with selection and bulk actions
- `Thumbnail` - File previews
- `Badge` - File type indicators
- `Filters` - Search and filter controls
- `EmptyState` - No files message
- `Banner` - Download progress and errors
- `Button` & `ButtonGroup` - Actions and pagination

### Visual Feedback
- **Loading States:** Skeleton loaders while fetching
- **Progress Messages:** "Downloading file 3 of 10..."
- **Success Indicators:** "Download complete!" banner
- **Error Handling:** Clear error messages with retry options
- **Selection Count:** "Download 5 files" button text
- **Sticky Bulk Bar:** Always visible when files selected

---

## 📦 Dependencies

### New Dependency Added
```json
{
  "dependencies": {
    "jszip": "^3.10.1"
  }
}
```

**Installation:**
```bash
npm install jszip
```

**Why JSZip?**
- Client-side ZIP creation (no server load)
- Compression support
- Works in all modern browsers
- Handles large files efficiently
- Streaming API for memory efficiency

---

## 🧪 Testing Checklist

### Functionality Tests
- [ ] Files load correctly on page open
- [ ] Pagination works (next/previous)
- [ ] Filters apply correctly (type, search)
- [ ] Single file downloads
- [ ] Multiple files create ZIP
- [ ] Large files (>100MB) download successfully
- [ ] Mixed file types in ZIP work
- [ ] Selection state clears after download

### File Type Tests
- [ ] Images (JPEG, PNG, GIF, WebP)
- [ ] Videos (MP4, MOV)
- [ ] PDFs
- [ ] Office documents (DOCX, XLSX)
- [ ] Text files
- [ ] Archives (ZIP, RAR)

### Edge Cases
- [ ] No files in store (empty state)
- [ ] API errors handled gracefully
- [ ] Network timeout recovery
- [ ] Special characters in filenames
- [ ] Very long filenames (>200 chars)
- [ ] Files without preview images
- [ ] Cursor pagination at boundaries

### Performance Tests
- [ ] 1000+ files load without freezing
- [ ] Downloading 50+ files creates ZIP efficiently
- [ ] Filter performance with many files
- [ ] Browser memory doesn't leak

---

## 🚀 Future Enhancements

### Planned Features
1. **Preview Modal**
   - Click file to open preview
   - Image viewer with zoom
   - Video player
   - PDF viewer

2. **Advanced Filters**
   - Date range picker
   - Size range (min/max MB)
   - Sort options (name, date, size)
   - Saved filter presets

3. **Bulk Operations**
   - Delete selected files (requires `write_files` scope)
   - Copy URLs to clipboard
   - Share files via email
   - Organize into folders

4. **Upload Feature**
   - Drag & drop uploader
   - Progress bars for uploads
   - Batch upload
   - Automatic metadata

5. **Performance**
   - Virtual scrolling for large lists
   - Image lazy loading
   - Cached thumbnails
   - Background downloads

---

## 📁 File Structure

```
FileDownloader/
├── app/
│   ├── config/
│   │   ├── app.js              # Menu configuration (Files added)
│   │   └── shopify.js          # Files entity in authenticateExtra
│   ├── entities/
│   │   └── files.js            # NEW: Files GraphQL entity
│   ├── components/
│   │   └── files/
│   │       └── index.jsx       # NEW: Files UI component
│   └── routes/
│       └── app.files._index.jsx # NEW: Files route & loader
├── shopify.app.toml            # Updated: added read_files scope
└── package.json                # Updated: added jszip dependency
```

---

## 🔧 Configuration

### Environment Variables
No new environment variables required. Uses existing:
- `SHOPIFY_API_KEY`
- `SHOPIFY_API_SECRET`
- `SCOPES` (should include `read_files`)

### Shopify App Configuration
```toml
# shopify.app.toml
[access_scopes]
scopes = "write_metaobject_definitions,write_metaobjects,write_products,write_themes,read_files"
```

### Navigation Configuration
```javascript
// app/config/app.js
menuData: [
  // ...
  {
    label: "Files",
    destination: "/app/files",
    icon: FileIcon,
  },
  // ...
]
```

---

## 🐛 Troubleshooting

### Common Issues

**Issue:** "Permission denied" error
**Solution:** Ensure `read_files` scope is added and merchant has re-authenticated

**Issue:** Files not loading
**Solution:** Check Shopify API status and session validity

**Issue:** ZIP download fails
**Solution:** Check browser console for CORS errors; ensure files are accessible

**Issue:** Preview images not showing
**Solution:** Some file types don't have previews; fallback to file type icon

**Issue:** Pagination not working
**Solution:** Verify `endCursor` is being passed correctly in URL

---

## 📝 Code Examples

### Custom File Processing
```javascript
// Add custom logic in Files entity
async getFiles({ first = 50, after = null, filters = {} } = {}) {
  // Apply custom filters before query
  let query = this.buildQuery(filters);
  
  // Fetch and process
  const response = await this.admin.graphql(query, { variables });
  
  // Custom processing
  const files = response.data.files.edges
    .map(edge => this.formatFile(edge.node))
    .filter(file => this.customFilter(file));
    
  return { files, pageInfo };
}
```

### Custom Download Handler
```javascript
// In component
const handleCustomDownload = async (file) => {
  // Add watermark, resize, etc.
  const processedBlob = await processImage(file);
  downloadBlob(processedBlob, file.alt);
};
```

---

**Created:** 2025/10/23  
**Version:** 1.0  
**Pattern:** Follows existing ShipReady architecture


