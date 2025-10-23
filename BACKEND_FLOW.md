# 📚 شرح تفصيلي لكل العمليات في Backend

هذا الدليل يشرح بالتفصيل كل العمليات اللي بتحصل في الـ Backend من أول ما المستخدم يفتح التطبيق لحد ما يحمل الملفات.

---

## 🔄 المراحل الكاملة للتطبيق

---

## 1️⃣ مرحلة التثبيت والمصادقة (Authentication)

### 🔐 عند تثبيت التطبيق أول مرة:

```
التاجر يضغط "Install App"
     ↓
Shopify يوجه لصفحة OAuth
     ↓
app/config/shopify.js - authenticate.admin()
     ↓
✅ يطلب Access Scope: "read_files"
✅ يولد Access Token
✅ يخزن Session في Database (Prisma)
     ↓
التاجر يُوجه للتطبيق
```

**الملفات المسؤولة:**
- `shopify.app.toml` - فيه `scopes = "read_files"`
- `app/config/shopify.js` - فيه `authenticate` middleware
- `prisma/schema.prisma` - بيخزن الـ Session

**الكود:**
```javascript
// في shopify.app.toml
[access_scopes]
scopes = "read_files"

// في app/config/shopify.js
const { admin, session } = await authenticate.admin(request);
```

---

## 2️⃣ مرحلة جلب الملفات (Fetching Files)

### 🚀 عند فتح الصفحة الرئيسية `/app`:

```javascript
// 📁 app/routes/app._index.jsx

export const loader = async ({ request }) => {
  // 1️⃣ المصادقة والتحقق من الـ Session
  const { admin } = await authenticate.admin(request);
  
  // 2️⃣ إنشاء instance من Files Service
  const filesService = new ShopifyFilesService(admin);
  
  // 3️⃣ استدعاء Shopify GraphQL API
  const files = await filesService.getAllFiles();
  
  // 4️⃣ إرجاع الـ JSON للـ Frontend
  return json({ files, success: true });
}
```

### 📊 داخل `ShopifyFilesService.getAllFiles()`:

```javascript
// 📁 app/services/shopifyFiles.service.js

async getAllFiles(limit = 250) {
  // 1️⃣ إرسال GraphQL Query لـ Shopify Admin API
  const response = await this.admin.graphql(`
    query getFiles($first: Int!) {
      files(first: $first, sortKey: CREATED_AT, reverse: true) {
        edges {
          node {
            ... on MediaImage {
              id
              alt
              createdAt
              image { url, width, height }
              preview { image { url } }
            }
            ... on GenericFile {
              id
              alt
              url
              mimeType
              originalFileSize
            }
            ... on Video {
              id
              alt
              sources { url, mimeType, width, height }
              preview { image { url } }
            }
          }
        }
      }
    }
  `, { variables: { first: 250 } });
  
  // 2️⃣ تحويل الاستجابة لـ JSON
  const result = await response.json();
  
  // 3️⃣ معالجة الأخطاء
  if (result.errors) {
    console.error('GraphQL Errors:', result.errors);
    throw new Error(result.errors[0].message);
  }
  
  // 4️⃣ تنسيق كل ملف
  const files = result.data.files.edges
    .map(edge => this.formatFile(edge.node))
    .filter(file => file !== null);
  
  // 5️⃣ إرجاع المصفوفة
  return files;
}
```

### 🔄 تنسيق الملفات `formatFile()`:

```javascript
formatFile(file) {
  // استخراج الـ ID من الـ GID (Global ID)
  // من: gid://shopify/MediaImage/123456789
  // إلى: 123456789
  const id = file.id.split('/').pop();
  
  const baseData = {
    id,
    fullId: file.id,
    alt: file.alt || 'Untitled',
    createdAt: new Date(file.createdAt).toLocaleDateString(),
    fileStatus: file.fileStatus || 'READY'
  };
  
  // حسب نوع الملف:
  
  // 🖼️ صورة (MediaImage)
  if (file.image) {
    return {
      ...baseData,
      type: 'MediaImage',
      url: file.image.url,
      preview: file.preview?.image?.url || file.image.url,
      width: file.image.width,
      height: file.image.height,
      size: 'N/A'
    };
  }
  
  // 📄 ملف عادي (GenericFile - PDF, DOCX, etc)
  if (file.mimeType) {
    return {
      ...baseData,
      type: 'GenericFile',
      url: file.url,
      preview: null,
      mimeType: file.mimeType,
      size: this.formatFileSize(file.originalFileSize)
    };
  }
  
  // 🎥 فيديو (Video)
  if (file.sources && file.sources.length > 0) {
    const source = file.sources[0];
    return {
      ...baseData,
      type: 'Video',
      url: source.url,
      preview: file.preview?.image?.url,
      mimeType: source.mimeType,
      width: source.width,
      height: source.height,
      size: 'N/A'
    };
  }
  
  return baseData;
}
```

### 📏 تحويل حجم الملف `formatFileSize()`:

```javascript
formatFileSize(bytes) {
  if (!bytes) return 'N/A';
  
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  if (bytes === 0) return '0 Bytes';
  
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return Math.round(bytes / Math.pow(1024, i) * 100) / 100 + ' ' + sizes[i];
}
```

**مثال على الناتج:**
```javascript
{
  id: "123456789",
  fullId: "gid://shopify/MediaImage/123456789",
  type: "MediaImage",
  alt: "Product Image",
  url: "https://cdn.shopify.com/...",
  preview: "https://cdn.shopify.com/...",
  width: 1920,
  height: 1080,
  createdAt: "10/22/2025",
  size: "N/A"
}
```

---

## 3️⃣ مرحلة الفلترة (Filtering)

### 🎯 العملية تتم في Frontend (React):

```javascript
// 📁 app/routes/app._index.jsx

const allFiles = data?.files || [];

// فلترة الملفات حسب النوع المحدد
const filteredFiles = allFiles.filter(file => {
  if (fileType === 'all') return true;
  if (fileType === 'image') return file.type === 'MediaImage';
  if (fileType === 'video') return file.type === 'Video';
  if (fileType === 'document') return file.type === 'GenericFile';
  return true;
});
```

**⚠️ ملحوظة مهمة:**
- الفلترة **Client-Side** مش **Server-Side**
- **السبب:** كل الملفات موجودة فعلاً، بس بنخفي اللي مش مطلوب في الـ UI
- **الميزة:** أسرع لأن مافيش network request جديد

---

## 4️⃣ مرحلة التحديد (Selection)

### ☑️ العملية بالكامل في Frontend:

```javascript
// 📁 app/routes/app._index.jsx

const [selectedFiles, setSelectedFiles] = useState([]);

// عند تحديد ملف واحد
const handleSelectFile = (fileId, checked) => {
  if (checked) {
    // إضافة الملف للمصفوفة
    setSelectedFiles(prev => [...prev, fileId]);
  } else {
    // حذف الملف من المصفوفة
    setSelectedFiles(prev => prev.filter(id => id !== fileId));
  }
};

// عند تحديد الكل
const handleSelectAll = (checked) => {
  if (checked) {
    // تحديد كل الملفات المفلترة
    setSelectedFiles(filteredFiles.map(f => f.id));
  } else {
    // إلغاء تحديد الكل
    setSelectedFiles([]);
  }
};

// عند تغيير الفلتر
const handleTypeChange = (type) => {
  setFileType(type);
  // مسح التحديد عند تغيير الفلتر
  setSelectedFiles([]);
};
```

**مثال:**
```javascript
// الملفات المحددة
selectedFiles = ["123", "456", "789"]

// عند الضغط على checkbox لملف "999"
handleSelectFile("999", true)
// النتيجة: ["123", "456", "789", "999"]

// عند الضغط مرة تانية
handleSelectFile("999", false)
// النتيجة: ["123", "456", "789"]
```

---

## 5️⃣ مرحلة التحميل (Download)

### 📥 تحميل ملف واحد:

```javascript
// 📁 app/routes/app._index.jsx

const handleDownload = async () => {
  if (selectedFiles.length === 0 || isDownloading) return;
  
  setIsDownloading(true);
  
  // الحصول على بيانات الملفات المحددة
  const selectedFileObjects = allFiles.filter(f => 
    selectedFiles.includes(f.id)
  );
  
  // حالة: ملف واحد فقط
  if (selectedFileObjects.length === 1) {
    const file = selectedFileObjects[0];
    
    try {
      // 1️⃣ جلب الملف من Shopify CDN
      const response = await fetch(file.url);
      const blob = await response.blob();
      
      // 2️⃣ تحديد اسم الملف
      const fileName = `${file.alt || 'file'}.${getFileExtension(file)}`;
      
      // 3️⃣ تحميل الملف مباشرة
      downloadBlob(blob, fileName);
      
      setIsDownloading(false);
      return;
    } catch (error) {
      console.error('Error downloading file:', error);
      alert('Failed to download file. Please try again.');
    }
  }
}
```

### 📦 تحميل ملفات متعددة (ZIP):

```javascript
// حالة: أكثر من ملف
if (selectedFileObjects.length > 1) {
  try {
    // 1️⃣ إنشاء ZIP جديد
    const zip = new JSZip();
    
    // 2️⃣ جلب كل الملفات بشكل متوازي (Parallel)
    const promises = selectedFileObjects.map(async (file, index) => {
      try {
        // جلب الملف من Shopify CDN
        const response = await fetch(file.url);
        const blob = await response.blob();
        
        // تحديد اسم الملف
        const fileName = `${file.alt || `file-${index + 1}`}.${getFileExtension(file)}`;
        
        // 3️⃣ إضافة الملف للـ ZIP
        zip.file(fileName, blob);
      } catch (error) {
        console.error(`Error adding file ${file.alt} to ZIP:`, error);
      }
    });
    
    // انتظار كل الملفات تتحمل
    await Promise.all(promises);
    
    // 4️⃣ توليد الـ ZIP blob
    const zipBlob = await zip.generateAsync({
      type: 'blob',
      compression: "DEFLATE",
      compressionOptions: { level: 6 }
    });
    
    // 5️⃣ تحميل الـ ZIP
    const timestamp = new Date().toISOString().split('T')[0];
    downloadBlob(zipBlob, `shopify-files-${timestamp}.zip`);
    
  } catch (error) {
    console.error('Error downloading files:', error);
    alert('Failed to download files. Please try again.');
  } finally {
    setIsDownloading(false);
  }
}
```

### 💾 دالة التحميل `downloadBlob()`:

```javascript
const downloadBlob = (blob, fileName) => {
  // 1️⃣ إنشاء URL مؤقت للـ blob
  const url = window.URL.createObjectURL(blob);
  
  // 2️⃣ إنشاء عنصر <a> مخفي
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.style.display = 'none';
  
  // 3️⃣ إضافته للـ DOM
  document.body.appendChild(link);
  
  // 4️⃣ محاكاة الضغط عليه
  link.click();
  
  // 5️⃣ حذفه من الـ DOM
  document.body.removeChild(link);
  
  // 6️⃣ تنظيف الذاكرة
  window.URL.revokeObjectURL(url);
};
```

### 📎 تحديد امتداد الملف `getFileExtension()`:

```javascript
const getFileExtension = (file) => {
  if (file.type === 'MediaImage') return 'jpg';
  if (file.type === 'Video') return 'mp4';
  
  if (file.mimeType) {
    // استخراج الامتداد من الـ MIME type
    // مثال: "application/pdf" -> "pdf"
    const ext = file.mimeType.split('/')[1];
    return ext || 'file';
  }
  
  return 'file';
};
```

---

## 6️⃣ مرحلة الـ Webhooks (اختياري)

### 🔔 عند حدوث أحداث معينة:

```javascript
// 📁 app/routes/webhooks.jsx

export const action = async ({ request }) => {
  // 1️⃣ المصادقة على الـ webhook
  const { topic, shop, session } = await authenticate.webhook(request);
  
  console.log(`Webhook received: ${topic} from ${shop}`);
  
  switch (topic) {
    // إلغاء تثبيت التطبيق
    case "APP_UNINSTALLED":
      if (session) {
        // حذف كل بيانات الـ Session من الـ Database
        await db.session.deleteMany({ where: { shop } });
      }
      break;
    
    // GDPR - طلب بيانات العميل
    case "CUSTOMERS_DATA_REQUEST":
      // هنا تكتب الكود اللي يرجع بيانات العميل
      return new Response("Customers data request received", { status: 200 });
    
    // GDPR - حذف بيانات العميل
    case "CUSTOMERS_REDACT":
      // هنا تكتب الكود اللي يحذف بيانات العميل
      return new Response("Customers data redacted", { status: 200 });
    
    // GDPR - حذف بيانات المتجر (48 ساعة بعد إلغاء التثبيت)
    case "SHOP_REDACT":
      // هنا تكتب الكود اللي يحذف بيانات المتجر
      return new Response("Shop data redacted", { status: 200 });
    
    default:
      throw new Response("Unhandled webhook topic", { status: 404 });
  }
  
  return new Response({}, { status: 200 });
};
```

---

## 7️⃣ مرحلة الـ Database (Prisma)

### 🗄️ Schema:

```prisma
// 📁 prisma/schema.prisma

model Session {
  id          String    @id
  shop        String
  state       String
  isOnline    Boolean   @default(false)
  scope       String?
  expires     DateTime?
  accessToken String
  userId      BigInt?
  firstName   String?
  lastName    String?
  email       String?
  accountOwner Boolean  @default(false)
  locale      String?
  collaborator Boolean? @default(false)
  emailVerified Boolean? @default(false)
}
```

**الاستخدام:**
- بيخزن الـ Access Token لكل متجر
- بيستخدم في المصادقة على كل request
- بيتحذف لما التطبيق يتشال

---

## 📊 رسم توضيحي للـ Flow الكامل

```
المستخدم يفتح التطبيق
         ↓
┌─────────────────────────────────┐
│  Remix Loader (Server-Side)     │
├─────────────────────────────────┤
│ 1. authenticate.admin(request)  │
│ 2. new ShopifyFilesService()    │
│ 3. getAllFiles()                │
│    ├─ GraphQL Query             │
│    ├─ Response JSON             │
│    ├─ formatFile() لكل ملف     │
│    └─ Return files[]            │
│ 4. return json({ files })       │
└─────────────────────────────────┘
         ↓
┌─────────────────────────────────┐
│  React Component (Client-Side)  │
├─────────────────────────────────┤
│ 1. useLoaderData() للحصول      │
│    على الملفات                 │
│ 2. Filter حسب النوع            │
│ 3. Selection بـ Checkboxes      │
│ 4. Download:                    │
│    ├─ Single: fetch + download  │
│    └─ Multiple: JSZip + download│
└─────────────────────────────────┘
```

---

## 🔑 الملخص

| المرحلة | المكان | الوصف |
|---------|--------|-------|
| **Authentication** | `app/config/shopify.js` | مصادقة OAuth + تخزين Session |
| **Fetch Files** | `app/services/shopifyFiles.service.js` | GraphQL Query لجلب الملفات |
| **Format Files** | `formatFile()` | تنسيق البيانات للـ Frontend |
| **Filter** | `app/routes/app._index.jsx` (Client) | فلترة حسب النوع |
| **Select** | React State | تتبع الملفات المحددة |
| **Download** | Browser APIs + JSZip | تحميل مباشر أو ZIP |
| **Webhooks** | `app/routes/webhooks.jsx` | معالجة أحداث Shopify |

---

## 🛠️ التقنيات المستخدمة

- **Remix** - Full-stack framework
- **Shopify Admin API** - GraphQL
- **Prisma** - Database ORM
- **JSZip** - إنشاء ملفات ZIP
- **Polaris** - UI Components
- **React** - Frontend framework

---

## 📝 ملاحظات مهمة

1. **الفلترة والتحديد Client-Side** - لتحسين الأداء
2. **التحميل يستخدم Shopify CDN URLs** - مافيش proxy server
3. **JSZip بتشتغل في الـ Browser** - مافيش load على السيرفر
4. **Access Scope واحد فقط مطلوب** - `read_files`
5. **كل request بيتصادق عليه** - عشان الأمان

---

## 🚀 مسار Request كامل (مثال)

```
1. User يفتح: https://example.com/app
   ↓
2. Remix Loader يشتغل (Server)
   ↓
3. authenticate.admin() → Session من DB
   ↓
4. ShopifyFilesService → GraphQL Query
   ↓
5. Shopify API Response → JSON
   ↓
6. formatFile() → تنسيق البيانات
   ↓
7. return json({ files }) → للـ Frontend
   ↓
8. React Component يعرض الملفات
   ↓
9. User يختار files + يضغط Download
   ↓
10. fetch() من Shopify CDN
   ↓
11. JSZip يعمل ZIP (لو multiple)
   ↓
12. downloadBlob() يحمل الملف
```

---

**تم إنشاء هذا الملف في:** 2025/10/22  
**الإصدار:** 1.0

