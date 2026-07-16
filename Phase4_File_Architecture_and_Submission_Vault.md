# GigShield Study Handbook: Phase 4
## File Architecture & Submission Vault

This handbook covers the Submission Vault architecture, Multer middleware, Cloudinary integration, file upload security, secure streaming, and version history auditing used in GigShield.

---

## 🚀 Topic 1: Submission Vault Architecture & Design

### 💼 2. Business Perspective
#### Why does it exist?
In freelancing platforms, payment disputes often arise from disagreements over work quality. Freelancers need proof that they completed and submitted deliverables on time. Clients, however, should not be able to download and use the submitted files without releasing escrow funds.

#### What business problem does it solve?
The Submission Vault acts as a digital escrow for work files. It locks deliverables in a secure location where they can be validated and timestamped, protecting freelancers from non-payment and clients from incomplete submissions.

#### Who benefits?
*   **Freelancers** secure proof of work completion.
*   **Clients** verify deliverables before releasing payments.
*   **Arbitrators (Jurors)** gain access to untampered file histories to resolve disputes.

#### Real-World Example:
*   **Upwork**: Escrows milestone funds, allowing clients to review submissions before releasing payments, and provides dispute resolution tools based on submitted work files.

---

### 🛠️ 3. Engineering Perspective
*   **Work Isolation**: Deliverable files are stored outside the public asset directory, preventing unauthorized client downloads before milestone approval.
*   **Cryptographic Mapping**: Files are logged with metadata (hash signatures, file size, version number, upload timestamps) to prevent post-submission tampering.
*   **State Alignment**: The vault integrates with the contract state machine; when a milestone is approved, the deliverable's access permissions are updated automatically.

---

### ⚙️ 4. Internal Working

```
[Freelancer Client] ────(POST /api/deliverables)────> [Express API]
                                                            │
                                                     (Validate Auth & Roles)
                                                            ▼
                                                     [Upload Middleware]
                                                            │
                                                     (MIME & Path Validation)
                                                            ▼
[Cloudinary Vault] <───(Write File Stream) <───────── [Cloudinary Service]
         │
  (Generates URL)
         ▼
[Mongoose MongoDB] <───(Save Metadata: url, size, version) ── [Save Deliverable Model]
```

1.  **Request Parsing**: The client sends a multipart form containing the file payload and metadata (contract and milestone IDs).
2.  **Validation & Upload**: The server validates user permissions, sanitizes the file, uploads it to the storage vault, and deletes any local temp files.
3.  **Database Logging**: The database logs the upload with metadata and updates the milestone status to `submitted`.

---

### 🌎 5. Real World Scale
At enterprise scale, storing files on API servers is a bottleneck. Systems use **Direct-to-S3 Uploads with Presigned URLs**. The client requests a presigned URL from the API server and uploads the file directly to cloud storage (e.g., AWS S3), freeing the API server from processing heavy file streams.

---

### 🛡️ 6. GigShield Implementation
*   **Folders**: [backend/controllers/](file:///c:/Users/manoj/Downloads/gigShield/gigshield/backend/controllers/) and [backend/models/](file:///c:/Users/manoj/Downloads/gigShield/gigshield/backend/models/)
*   **Files**: [deliverableController.js](file:///c:/Users/manoj/Downloads/gigShield/gigshield/backend/controllers/deliverableController.js) and [Deliverable.js](file:///c:/Users/manoj/Downloads/gigShield/gigshield/backend/models/Deliverable.js).
*   **Implementation details**: The Deliverable model logs metadata and links uploads to parent contracts and milestones:
    ```javascript
    const deliverableSchema = new mongoose.Schema({
      contractId: { type: mongoose.Schema.Types.ObjectId, ref: 'Contract', required: true },
      milestoneId: { type: mongoose.Schema.Types.ObjectId, required: true },
      fileUrl: { type: String, required: true },
      version: { type: Number, required: true },
      status: { type: String, enum: ['uploaded', 'approved', 'rejected'], default: 'uploaded' }
    });
    ```

---

### 🏛️ 7. Design Trade-offs
*   **Rejected**: Storing deliverables as raw binary data (BLOBs) directly in MongoDB.
*   **Reason**: Large binary fields bloat database size, exceed document limits (16MB), and degrade query execution speeds.
*   **Chosen**: Storing files in cloud buckets and logging metadata URLs in MongoDB.
*   **Reason**: Offloads file hosting to specialized systems while maintaining metadata mapping in the database.

---

### 🏛️ 8. Placement Interview Drill

#### Interview Question:
> *"How do you design a secure work submission vault that prevents unauthorized file access while keeping proof of submission?"*

*   **❌ Weak Answer**: *"You save files to a folder on the server, store the paths in a database table, and check if the user is authorized before letting them download the file."*
    *   *Why it is weak*: Lacks detail on path traversal prevention, cloud storage integration, and token validation.
*   **⚖️ Good Answer**: *"We store files in private cloud buckets rather than public folders. The API server retrieves files from cloud storage and streams them to authorized clients, validating their identity and contract association before transferring data."*
    *   *Why it is good*: Explains storage isolation and backend streaming.
*   **👑 Senior Staff Engineer Answer**: *"We design the submission vault using an isolated storage model and proxy-streaming.
> Deliverable files are uploaded to cloud storage buckets configured with private access controls.
> Rather than exposing file URLs directly to clients, the API server handles file access.
> When a download request is received (e.g., `/api/deliverables/:id/download`), the controller validates the user's session and verifies their relationship to the contract (IDOR prevention).
> If authorized, the server fetches the file stream from storage and proxies it to the client using custom headers (`Content-Disposition: attachment`).
> This isolates files from the web root, preventing unauthorized access and securing deliverables before milestone approval."*
    *   *Why it is outstanding*: Explains private cloud storage, proxy-streaming, custom HTTP headers, and access control validation.

---

### ⚠️ 9. Common Beginner Mistakes
*   **Beginner**: Storing files in public assets directories (like `public/uploads`), allowing anyone to access files if they know or guess the URL.
*   **Intermediate**: Failing to clean up local temp files after database write failures, resulting in orphaned files that consume disk space.
*   **Production**: Exposing raw cloud bucket URLs to clients, allowing users to share links and bypass authentication checks.

---

### 🧠 10. Active Recall Challenge
#### ❓ Question:
If a client claims they never received a deliverable, but the database shows a deliverable was uploaded, **how do you use file metadata and cryptographic hashes to prove that the work was submitted on time without exposing the file's contents to third-party logs?**

---

## 🚀 Topic 2: File Uploads via Multer (Disk vs. Memory, Size Limits, & Error Handling)

### 💼 2. Business Perspective
#### Why does it exist?
Web applications need to accept file uploads (like PDF reports, ZIP archives, or screenshots). Standard JSON parsers cannot process raw binary streams.

#### What business problem does it solve?
Multipart form parsers allow applications to process binary file uploads securely without causing server memory leaks or performance issues.

#### Who benefits?
*   **Users** can upload work files directly.
*   **Businesses** support file attachments for workflows.

#### Real-World Example:
*   **GitHub**: Allows uploading ZIP files and images directly to issues and pull requests using multipart forms.

---

### 🛠️ 3. Engineering Perspective
Engineers use **Multer** (a body-parsing middleware for `multipart/form-data`) to process file uploads.
*   **Memory Storage (`MemoryStorage`)**: Stores files in RAM as raw Buffer objects. This is useful for fast processing of small files but can exhaust server memory under heavy traffic.
*   **Disk Storage (`DiskStorage`)**: Streams files directly to the server's disk, protecting server memory when handling large uploads.
*   **Limits configuration**: Controls file sizes and file counts to prevent Denial of Service (DoS) attacks.

---

### ⚙️ 4. Internal Working

```
[Client Multipart Request] ──> [Node HTTP Parser] ──> [Multer Middleware]
                                                            │
                                                     (Parses boundary headers)
                                                            ▼
                                                     [Disk / Memory Stream]
                                                            │
                                                     (Validates File Size)
                                                            ▼
                                                     [Controller: req.file]
```

1.  **Request Parsing**: The browser sends a `multipart/form-data` request with boundary headers isolating fields and binary data.
2.  **Stream parsing**: Multer parses the multipart stream, verifying the file size against the configured limit on the fly.
3.  **Controller Injection**: Multer saves the file to disk (or memory) and appends a `file` object (containing path, size, and MIME metadata) to `req`, passing control to the controller.

---

### 🌎 5. Real World Scale
At scale, processing file uploads directly on API nodes consumes CPU and network bandwidth. To optimize performance, enterprise systems deploy isolated **File Upload Microservices** to process uploads separately from the main API nodes.

---

### 🛡️ 6. GigShield Implementation
*   **Folders**: [backend/middleware/](file:///c:/Users/manoj/Downloads/gigShield/gigshield/backend/middleware/)
*   **Files**: [upload.js](file:///c:/Users/manoj/Downloads/gigShield/gigshield/backend/middleware/upload.js).
*   **Implementation details**: Multer is configured to stream uploads to local disk storage with filename sanitization and size limits:
    ```javascript
    const storage = multer.diskStorage({
      destination: (req, file, cb) => cb(null, 'uploads/deliverables'),
      filename: (req, file, cb) => {
        const fileExt = path.extname(file.originalname).toLowerCase();
        cb(null, `deliverable-${Date.now()}-${crypto.randomUUID()}${fileExt}`);
      }
    });
    ```

---

### 🏛️ 7. Design Trade-offs
*   **Rejected**: Storing uploaded files in RAM buffers (`MemoryStorage`).
*   **Reason**: If multiple users upload large files (e.g., 100MB ZIPs) simultaneously, the server can run out of RAM and crash.
*   **Chosen**: Stream to disk storage (`DiskStorage`) followed by cloud upload.
*   **Reason**: Protects server memory during uploads, using temporary disk space before offloading files to cloud storage.

---

### 🏛️ 8. Placement Interview Drill

#### Interview Question:
> *"What is the difference between Multer's MemoryStorage and DiskStorage, and what are the security risks of each?"*

*   **❌ Weak Answer**: *"MemoryStorage saves files in memory, and DiskStorage saves them to the server's hard drive. DiskStorage is safer because it doesn't crash the server."*
    *   *Why it is weak*: Lacks detail on resource constraints, memory exhaustion risks, and disk write security.
*   **⚖️ Good Answer**: *"MemoryStorage stores files in RAM as Buffers, which is fast but can cause out-of-memory errors under heavy traffic. DiskStorage saves files to disk, which is safer for memory but exposes the server to disk space exhaustion and file execution exploits if path sanitization is missed."*
    *   *Why it is good*: Correctly identifies memory exhaustion and disk security risks.
*   **👑 Senior Staff Engineer Answer**: *"MemoryStorage maps files directly into RAM as Node.js Buffer instances. While this is fast and useful for lightweight transformations, it exposes the server to memory exhaustion under concurrent uploads of large files, leading to process crashes.
> DiskStorage streams files to disk, protecting memory. However, it introduces disk I/O bottlenecks and disk space exhaustion risks. It also exposes the server to file execution exploits if users can upload scripts to directories that are executed by the web server.
> To secure DiskStorage, we configure strict file size limits (e.g., 10MB), store files in isolated directories without execution permissions, and sanitize filenames using random keys (like UUIDs) to prevent path traversal."*
    *   *Why it is outstanding*: Explains RAM buffering, disk I/O, process execution exploits, and security configurations.

---

### ⚠️ 9. Common Beginner Mistakes
*   **Beginner**: Trusting client-supplied filenames, leaving the server vulnerable to directory traversal attacks.
*   **Intermediate**: Forgetting to wrap Multer inside route handlers with error-handling middleware, causing raw uploads to hang if they exceed size limits.
*   **Production**: Running uploads without configuring disk write quotas, allowing attackers to fill up the server's disk storage and crash the system.

---

### 🧠 10. Active Recall Challenge
#### ❓ Question:
If an attacker uploads a 50MB file to an endpoint that uses Multer with a limit of 10MB, **does Multer download the entire file before rejecting it, or does it reject the upload on the fly? Explain how this protects against bandwidth exhaustion attacks.**

---

## 🚀 Topic 3: Cloud Storage Integration (Cloudinary vs. Local Storage)

### 💼 2. Business Perspective
#### Why does it exist?
When a business scales and runs multiple API servers, storing files on a single server's disk becomes a bottleneck. If that server crashes or is replaced, all uploaded files are lost.

#### What business problem does it solve?
Cloud storage decodes file hosting from application servers, providing persistent, distributed, and scalable file access across instances.

#### Who benefits?
*   **Businesses** ensure file durability and availability.
*   **Users** get fast file downloads served via Content Delivery Networks (CDNs).

#### Real-World Example:
*   **Netflix**: Stores all media content in distributed cloud buckets (AWS S3) and serves it globally using CDNs to optimize streaming speeds.

---

### 🛠️ 3. Engineering Perspective
*   **Decoupled Architecture**: API servers focus on business logic, offloading file storage and streaming tasks to dedicated cloud services.
*   **Durability & Scaling**: Cloud storage automatically replicates files across multiple data centers, ensuring high availability.
*   **CDN Integration**: Serving files via CDNs reduces latency by caching assets closer to users.

---

### ⚙️ 4. How Cloud Storage Integration Works Internally

```
[Local Disk Temp File] ──> [Cloudinary Client SDK] ──> [Upload Stream API]
                                                            │
                                                     (TLS Handshake)
                                                            ▼
[Cloud Database Storage] <── (Replicates data) <────── [Cloud Provider Bucket]
         │
         ▼
[CDN Edge Caches] (Asset available globally)
```

1.  **Temp Upload**: The API server temporarily saves the file to local disk using Multer.
2.  **Cloud Forwarding**: The server calls the Cloud SDK (e.g., Cloudinary or AWS S3) to upload the file to a cloud bucket.
3.  **Local Cleanup**: Once the upload is confirmed, the server deletes the temporary local file to free disk space and returns the cloud URL.

---

### 🌎 5. Real World Scale
At scale, downloading files from cloud storage via the API server can saturate server bandwidth. To optimize performance, systems use **Secure Pre-signed URL redirection**. The API server generates a short-lived download URL linked to the cloud bucket, allowing clients to download files directly from the cloud CDN without routing traffic through the API server.

---

### 🛡️ 6. GigShield Implementation
*   **Folders**: [backend/services/](file:///c:/Users/manoj/Downloads/gigShield/gigshield/backend/services/) and [backend/controllers/](file:///c:/Users/manoj/Downloads/gigShield/gigshield/backend/controllers/)
*   **Files**: [cloudinaryService.js](file:///c:/Users/manoj/Downloads/gigShield/gigshield/backend/services/cloudinaryService.js) and [deliverableController.js](file:///c:/Users/manoj/Downloads/gigShield/gigshield/backend/controllers/deliverableController.js).
*   **Implementation details**: Files are uploaded to Cloudinary, and local temp files are deleted immediately after upload:
    ```javascript
    const result = await cloudinary.uploader.upload(localFilePath, { folder });
    if (fs.existsSync(localFilePath)) {
      fs.unlinkSync(localFilePath);
    }
    ```

---

### 🏛️ 7. Design Trade-offs
*   **Rejected**: Storing uploaded files permanently on the server's local disk.
*   **Reason**: If the server scales horizontally, files uploaded to one instance are not accessible by others, and files are lost when instances are replaced.
*   **Chosen**: Uploading to Cloudinary with local storage fallback for development.
*   **Reason**: Separates file storage from application logic, guarantees file persistence, and supports horizontal scaling.

---

### 🏛️ 8. Placement Interview Drill

#### Interview Question:
> *"Why should you avoid storing user-uploaded files on the local disk of your API server, and how do you design a scalable file storage pipeline?"*

*   **❌ Weak Answer**: *"Storing files on local disk uses too much space and can slow down the server. We should use Cloudinary because it is easier and stores files in the cloud."*
    *   *Why it is weak*: Lacks detail on stateless server architectures, scaling bottlenecks, and replication.
*   **⚖️ Good Answer**: *"Local storage makes API servers stateful, meaning we cannot scale them horizontally because files uploaded to one server won't exist on others. We design a scalable pipeline by streaming uploads to private cloud buckets and saving the URLs in the database, allowing any API instance to access the files."*
    *   *Why it is good*: Correctly explains stateless server constraints and horizontal scaling.
*   **👑 Senior Staff Engineer Answer**: *"Storing files on the local API disk makes the application stateful, which violates the principles of twelve-factor apps. This prevents horizontal scaling, as load balancers distribute requests across instances that do not share file systems. It also risks data loss when instances are replaced or scaled down.
> We design a scalable storage pipeline by isolating the storage layer. Files are processed temporarily in memory or a clean temp directory, then forwarded to private cloud storage (e.g., AWS S3 or Cloudinary).
> The database only logs the metadata and file identifiers. This keeps our API nodes stateless and lightweight, enabling horizontal auto-scaling while offloading file delivery to cloud CDNs."*
    *   *Why it is outstanding*: Details twelve-factor app principles, stateful vs. stateless designs, and CDN delivery architectures.

---

### ⚠️ 9. Common Beginner Mistakes
*   **Beginner**: Storing files locally and losing all user uploads during cloud deployments (such as on Heroku or transient containers) because the local container disk is ephemeral.
*   **Intermediate**: Failing to delete local temporary files after uploading to cloud storage, filling up server disk space over time.
*   **Production**: Storing API secrets and credentials in the source code during SDK initialization instead of using environment variables.

---

### 🧠 10. Active Recall Challenge
#### ❓ Question:
If your cloud storage provider experiences an outage, **how can you design a fallback strategy in your file upload pipeline to prevent system failures, and what are the trade-offs of this fallback?**

---

## 🚀 Topic 4: File Upload Security (MIME Validation & Path Traversal Prevention)

### 💼 2. Business Perspective
#### Why does it exist?
If a user can upload any file without validation, an attacker can upload a malicious executable or script (like a web shell). If they can execute this file, they can gain access to the server, steal customer data, or take down the application.

#### What business problem does it solve?
Upload security checks protect application servers from execution exploits and malware uploads.

#### Who benefits?
*   **Businesses** prevent server hijacking and data leaks.
*   **Users** are protected from malware and script exploits.

#### Real-World Example:
*   **GitHub**: Validates all user attachments and serves them from a separate domain (e.g., `githubusercontent.com`) to prevent executed scripts from accessing cookies on the main domain.

---

### 🛠️ 3. Engineering Perspective
*   **MIME Validation**: Validates file types by inspecting their MIME signature to ensure they match allowed extensions.
*   **Magic Bytes Check**: Verifies file types by reading their binary header signature (magic bytes) rather than relying on client-supplied headers.
*   **Filename Sanitization**: Replaces client-supplied filenames with randomly generated keys (like UUIDs) to prevent path traversal exploits.

---

### ⚙️ 4. How Path Traversal Protection Works Internally

```
[Request filename: "../../server.js"]
                 │
                 ▼
       ┌─────────────────────┐
       │ path.basename()     │ (Extracts only the filename)
       └──────────┬──────────┘
                  │ (Result: "server.js")
                  ▼
       ┌─────────────────────┐
       │   UUID Generation   │ (Replaces name with random key)
       └──────────┬──────────┘
                  │ (Result: "f81d4fae-7dec-11d0-a765-00a0c91e6bf6.js")
                  ▼
        [Safe Destination Path]
```

1.  **Filename Extraction**: The server sanitizes inputs using path utilities (like `path.basename`) to discard directory traversal markers (`../`).
2.  **Key Generation**: Generates a random UUID and appends the file extension, discarding the original filename.
3.  **Path Resolution**: Resolves the destination path relative to a strict root upload directory.

---

### 🌎 5. Real World Scale
At enterprise scale, applications scan uploaded files for malware in real time. Before files are made available, they are sent to a isolated sandboxed service running malware scanners (like ClamAV) to scan the file stream, quarantine infected files, and alert administrators.

---

### 🛡️ 6. GigShield Implementation
*   **Folders**: [backend/middleware/](file:///c:/Users/manoj/Downloads/gigShield/gigshield/backend/middleware/)
*   **Files**: [upload.js](file:///c:/Users/manoj/Downloads/gigShield/gigshield/backend/middleware/upload.js).
*   **Implementation details**: Upload security is enforced using file filters and random filenames:
    ```javascript
    const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'application/pdf', 'application/zip'];
    const fileFilter = (req, file, cb) => {
      if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
        cb(null, true);
      } else {
        cb(new Error('File type not allowed'), false);
      }
    };
    ```

---

### 🏛️ 7. Design Trade-offs
*   **Rejected**: Relying solely on file extensions for type validation.
*   **Reason**: Attackers can bypass extension checks by renaming a malicious script (like `shell.js` to `shell.png`), which the server would accept and potentially execute.
*   **Chosen**: MIME type validation and filename randomization.
*   **Reason**: Validates file types more reliably and prevents directory traversal attacks by ignoring client-supplied filenames.

---

### 🏛️ 8. Placement Interview Drill

#### Interview Question:
> *"How do you prevent web shell upload and execution exploits in a Node.js backend?"*

*   **❌ Weak Answer**: *"You check if the file ends with .jpg or .png, and reject it if it ends with .js. You also use a regex to strip slashes."*
    *   *Why it is weak*: Relying on file extensions is vulnerable to bypasses, and manual regex filtering is error-prone compared to built-in path utilities.
*   **⚖️ Good Answer**: *"We validate file types using their MIME type and check the binary headers (magic bytes) to prevent extension spoofing. We generate random filenames using UUIDs, store uploads outside the public directory, and disable execution permissions on the storage folder."*
    *   *Why it is good*: Explains magic bytes validation, filename randomization, and folder permission hardening.
*   **👑 Senior Staff Engineer Answer**: *"To prevent web shell upload and execution exploits:
> 1. We validate file types using magic bytes (binary signatures) rather than relying on client-supplied headers or extensions.
> 2. We generate unique filenames using UUIDs, discarding client-provided names to prevent directory traversal.
> 3. We store uploads on isolated cloud storage buckets configured with read-only permissions, preventing script execution on our servers.
> 4. If local storage must be used, we store files outside the web root and configure the web server (e.g., Nginx) to disable execution permissions (using directives like `noexec` or blocking script runs) in the upload directory."*
    *   *Why it is outstanding*: Details binary header validation, directory traversal prevention, cloud isolation, and web server security configurations.

---

### ⚠️ 9. Common Beginner Mistakes
*   **Trusting `file.mimetype` directly**: Relying on the MIME header sent by the client, which can be modified.
*   **Exposing Upload Paths**: Saving files inside directories that have execution permissions, allowing uploaded scripts to be run via URL calls.

---

### 🧠 10. Active Recall Challenge
#### ❓ Question:
If a user uploads a valid PNG image that contains hidden malicious JavaScript inside its metadata (an EXIF metadata exploit), **does MIME type validation detect this? How do you neutralize this threat before serving the image to other users?**
