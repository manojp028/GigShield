# GigShield Architecture & Systems Engineering Study Guide
## Phase 2: Security Attacks, Mitigations & Operations

Welcome to Phase 2 of your GigShield study guide. This document covers Cross-Origin Resource Sharing (CORS), Rate Limiting, security headers (Helmet), injection prevention, IDOR, Role-Based Access Control (RBAC), and path safety.

---

## 🚀 Topic 14: CORS (Cross-Origin Resource Sharing)

### 💼 1. The Business Perspective
#### Why does it exist?
By default, web browsers enforce the **Same-Origin Policy (SOP)**. A script running on a website (e.g., `evil-tracker.com`) cannot access data from another origin (e.g., `your-bank.com`). However, modern business architectures require frontends (e.g., `app.gigshield.com`) to query backends on different origins (e.g., `api.gigshield.com`).

#### What problem does it solve?
CORS allows a server to specify who is allowed to access its data, enabling cross-origin communication while protecting users from unauthorized resource extraction.

### 🛠️ 2. The Engineering Perspective
CORS is a browser-enforced security mechanism. It uses HTTP response headers to inform the browser whether a cross-origin web application is authorized to read the response.

### ⚙️ 3. Internal Working (The Preflight OPTIONS Handshake)
When a client sends a cross-origin request that modifies state or uses custom headers (like `Authorization` or `Content-Type: application/json`), the browser initiates a **Preflight Request**:

```
[Browser Client]                                                 [Express Backend API]
       │                                                                   │
       │ 1. OPTIONS /api/contracts (Preflight request headers)             │
       ├──────────────────────────────────────────────────────────────────>│
       │                                                                   │ (Checks origin, headers, verbs)
       │ 2. Access-Control-Allow-Origin: https://app.gigshield.com         │
       │    Access-Control-Allow-Credentials: true                         │
       │    Access-Control-Allow-Headers: Authorization, Content-Type      │
       │    Access-Control-Allow-Methods: GET, POST, PATCH                 │
       |<──────────────────────────────────────────────────────────────────┤
       │ (Browser validates headers; approves main request)                │
       │                                                                   │
       │ 3. POST /api/contracts (Main request containing payload)          │
       ├──────────────────────────────────────────────────────────────────>│
       │                                                                   │ (Processes write transaction)
       │ 4. HTTP 201 Created (Response payload)                            │
       |<──────────────────────────────────────────────────────────────────┤
```

*   **Credentials Flag**: If `credentials: true` is configured, the browser attaches cookies and HTTP authorization headers to the request. If the server does not return `Access-Control-Allow-Credentials: true` and a specific origin, the browser rejects the response.

### 🌎 4. Real-World Scale
*   **Stripe**: Exposes its API gateway globally. It allows `Access-Control-Allow-Origin: *` for its public JavaScript SDK, but restricts credentialed API keys to internal server domains.

### 🛡️ 5. GigShield Implementation
In [server.js](file:///c:/Users/manoj/Downloads/gigShield/gigshield/backend/server.js#L57-L63):
```javascript
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  })
);
```
This restricts connections to the frontend development URL (or production domain) and enables secure session cookie transmission.

### 🏛️ 6. Design Trade-offs
*   **Rejected**: Setting `origin: '*'` (Wildcard).
*   **Reason**: Rejects credentialed requests (like cookies). If `credentials: true` is set, browsers require a specific domain origin instead of a wildcard.
*   **Chosen**: Enforcing specific origin mapping from environment variables.
*   **Reason**: Protects cookie-based refresh tokens while allowing the React client to communicate.

### 💬 7. Placement Interview Drill
#### Interview Question:
> *"What is a CORS preflight request, and when does the browser trigger it?"*
*   **Weak Answer**: *"It's a security check the browser runs before a request. It sends an OPTIONS request to make sure the server allows the action."*
*   **Good Answer**: *"A preflight request is an HTTP OPTIONS request sent by the browser before the main request. It is triggered for non-simple requests, such as those using methods like POST or PATCH, or containing custom headers like 'Authorization'. The server must return correct CORS headers for the browser to execute the main request."*
*   **Senior Engineer Answer**: *"A preflight request is a mechanism used by browsers to verify resource sharing safety before executing non-simple requests. A request requires preflight if it uses HTTP methods other than GET, HEAD, or POST, or if its `Content-Type` is not one of `application/x-www-form-urlencoded`, `multipart/form-data`, or `text/plain`. Under these conditions, the browser sends an HTTP `OPTIONS` request. The backend must respond with headers like `Access-Control-Allow-Origin` and `Access-Control-Allow-Methods`. If the server approves, the browser sends the actual request. If the server rejects the OPTIONS request, the browser blocks the main request from running, preventing unauthorized state changes on the server."*

### ⚠️ 8. Common Beginner Mistakes
*   **Confusing Server and Browser Blocks**: Assuming CORS blocks the backend from processing the request. In reality, the backend often processes the request, but the browser blocks the JavaScript engine from reading the returned response, which can result in unsynchronized client-server states.

### 🧠 Active Recall / Reasoning Resolution
*   *Scenario*: Browser throws a CORS error on `OPTIONS /api/contracts` when client sends a custom header `X-Client-Version`.
*   *Explanation*: The server's CORS configuration does not include `X-Client-Version` in the allowed headers list.
*   *Resolution*: Update the CORS configuration to include `X-Client-Version` in the `Access-Control-Allow-Headers` list:
    ```javascript
    cors({
      origin: process.env.CLIENT_URL,
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Client-Version'],
      credentials: true
    })
    ```

---

## 🚀 Topic 15: Rate Limiting & Helmet Headers

### 💼 1. The Business Perspective
#### Why does it exist?
Automated scripts (bots) can spam login endpoints or extract API data, consuming server bandwidth and database resources. Additionally, servers are exposed to attacks like Distributed Denial of Service (DDoS) or brute-force logins.

#### What problem does it solve?
Rate limiting restricts requests per IP to protect server resources, while security headers (Helmet) help protect users from attacks like clickjacking and click-hijacking.

### 🛠️ 2. The Engineering Perspective
*   **Rate Limiting**: Limits requests per client IP within a window of time.
*   **Helmet.js**: Sets security-related HTTP headers (such as `X-Content-Type-Options`, `Strict-Transport-Security`, and `X-Frame-Options`) to protect against common vulnerabilities.

### ⚙️ 3. Internal Working (Rate Limiting Store Mechanics)
The rate limiter tracks incoming requests by client IP. When a request is received:
1.  **IP Identification**: Identifies the client's IP from the HTTP header (e.g., `X-Forwarded-For` when behind a reverse proxy like Nginx, or the socket address).
2.  **Request Count Validation**: Checks if the request count for the IP within the current time window exceeds the limit.
3.  **Action**: If the limit is exceeded, it rejects the request with status code `429 Too Many Requests`.

```
[Request from IP: 192.168.1.1]
             │
             ▼
    ┌─────────────────┐
    │  Rate Limiter   │ <───> [Memory / Redis Cache Store]
    └────────┬────────┘
             ├─────────────── (Count <= 200 within 15 mins) ────────────┐
             │                                                          │
             ├─────────────── (Count > 200 within 15 mins) ──┐          ▼
             │                                               │   [Forward to Route]
             ▼                                               ▼
   [Reject: 429 Too Many Requests]                [Increment IP Counter]
```

### 🌎 4. Real-World Scale
*   **GitHub / GitHub API**: Implements rate limits (e.g., 5,000 requests per hour for authenticated users), returning headers like `X-RateLimit-Limit` and `X-RateLimit-Remaining` to keep clients informed.

### 🛡️ 5. GigShield Implementation
In [server.js](file:///c:/Users/manoj/Downloads/gigShield/gigshield/backend/server.js#L33-L52):
```javascript
app.use(helmet());

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200, // Limit each IP to 200 requests per window
  message: {
    success: false,
    error: 'Too many requests from this IP, please try again after 15 minutes.',
  },
});
app.use('/api', limiter);
```

### 🏛️ 6. Design Trade-offs
*   **Rejected**: In-memory rate limiting in a distributed microservices setup.
*   **Reason**: If the server scales horizontally behind a load balancer, each server has its own memory store. An attacker can bypass the limit by routing requests across different server nodes.
*   **Chosen**: Memory store for single-server setups, with the ability to transition to a Redis store.
*   **Reason**: Simple to set up for single instances, with the flexibility to migrate to Redis to share rate limits across multiple nodes as traffic scales.

### 💬 7. Placement Interview Drill
#### Interview Question:
> *"Why do we use Helmet middleware in Express, and how do you implement rate limiting in a horizontally scaled system?"*
*   **Weak Answer**: *"Helmet makes the server secure by adding headers. Rate limiting is done using the rate-limit package to block users who send too many requests."*
*   **Good Answer**: *"Helmet sets security headers to protect against XSS and clickjacking. In a horizontally scaled system, in-memory rate limiters fail because request state is not shared. To scale it, we use a Redis store with our rate-limiter, allowing all instances to share request counts dynamically."*
*   **Senior Engineer Answer**: *"Helmet secures Express apps by setting HTTP headers like `Content-Security-Policy` to control resource sources and `X-Frame-Options` to prevent clickjacking in iframe displays. For horizontal scaling, standard memory stores fail because load balancers distribute requests across isolated server instances. To implement rate limiting at scale, we offload count tracking to a centralized Redis cluster. We use sliding-window or token-bucket algorithms implemented via Redis Lua scripts, ensuring that rate checks add minimal latency to the API request lifecycle."*

### ⚠️ 8. Common Beginner Mistakes
*   **Rate-Limiting Behind Proxies**: Forgetting to configure `app.set('trust proxy', 1)` in Express when deploying behind load balancers (like AWS ALB or Cloudflare). This causes Express to see the proxy's IP as the client IP, rate-limiting all users simultaneously.

### 🧠 Active Recall / Reasoning Resolution
*   *Scenario*: Design a system that allows Google Search bots to index the API while rate-limiting standard user traffic.
*   *Resolution*: Implement a custom key generator in the rate limiter:
    ```javascript
    keyGenerator: (req) => {
      if (isSearchBot(req.headers['user-agent'])) {
        return 'search-bot'; // Exclude or assign a higher limit
      }
      return req.ip;
    }
    ```
    (Note: Also verify Googlebot IP ranges dynamically via DNS checks to prevent User-Agent spoofing).

---

## 🚀 Topic 16: SQL Injection & NoSQL Injection

### 💼 1. The Business Perspective
#### Why does it exist?
If a database query constructs search commands by concatenating user inputs directly, attackers can inject query commands. This allows them to bypass authentication, extract customer records, or delete the entire database.

#### What problem does it solve?
Input sanitization and parameter binding prevent user inputs from being interpreted as executable database commands.

### 🛠️ 2. The Engineering Perspective
NoSQL Injection occurs when user inputs (like JSON objects containing operators like `$gt` or `$ne`) are passed directly into database queries without validation.

### ⚙️ 3. How NoSQL Injection Works Internally
Consider an authentication query:
`User.findOne({ email: req.body.email, password: req.body.password })`

If an attacker sends this JSON payload:
```json
{
  "email": { "$ne": null },
  "password": { "$ne": null }
}
```
If the input is passed directly to the database query without sanitization, it compiles to:
`User.findOne({ email: { $ne: null }, password: { $ne: null } })`

Since all users have an email and password that are not null, the query resolves to the first user found in the collection (usually the Admin), bypassing authentication.

### 🌎 4. Real-World Scale
*   **Amazon / Stripe**: Implement input validation at the API gateway layer, rejecting request payloads that contain disallowed characters or unexpected types.

### 🛡️ 5. GigShield Implementation
Mongoose enforces strict schema casting by default. If a field is defined as a String, like `email` in [User.js](file:///c:/Users/manoj/Downloads/gigShield/gigshield/backend/models/User.js#L11-L15):
```javascript
email: {
  type: String,
  required: true
}
```
Mongoose casts incoming objects (like `{ $ne: null }`) to strings (e.g., `"{ $ne: null }"`), preventing them from being executed as query operators.

### 🏛️ 6. Design Trade-offs
*   **Rejected**: Passing unsanitized req.body directly to MongoDB queries.
*   **Reason**: Highly vulnerable to operator injection.
*   **Chosen**: Enforcing Mongoose Schema definitions and input validation via custom validation middleware.
*   **Reason**: Guarantees that query parameters are cast to their defined types before the query runs.

### 💬 7. Placement Interview Drill
#### Interview Question:
> *"MongoDB is schema-less. Does that make it immune to SQL Injection, and how does NoSQL Injection occur?"*
*   **Weak Answer**: *"MongoDB doesn't use SQL, so SQL injection is not possible. You prevent NoSQL injection by using Mongoose."*
*   **Good Answer**: *"MongoDB is immune to SQL injection but is vulnerable to NoSQL injection. This occurs when an attacker passes objects containing operators like `$ne` or `$gt` in fields. Mongoose mitigates this by casting fields to their schema types before executing queries."*
*   **Senior Engineer Answer**: *"While MongoDB is immune to SQL injection because it does not compile SQL syntax, it is vulnerable to query operator injection. This happens when input data is passed directly to query operations without validation. An attacker can send JSON payloads containing MongoDB operators like `{ '$gt': '' }` or `{ '$ne': null }`. If the query executes without validation, it can bypass checks or leak data. To prevent this, we enforce schema types using Mongoose, which casts incoming objects to strings when appropriate. We also sanitize incoming payloads to remove keys starting with `$` to prevent operators from entering queries."*

### ⚠️ 8. Common Beginner Mistakes
*   **Using Raw Queries with User Inputs**: Using `$where` operators with dynamic strings constructed from user inputs: `db.collection.find({ $where: `this.name == '${req.query.name}'` })`. This allows attackers to inject malicious JavaScript, which runs directly in the database context.

### 🧠 Active Recall / Reasoning Resolution
*   *Scenario*: How do you secure database queries when you must accept dynamically generated query parameters?
*   *Resolution*: Do not pass the dynamic object directly. Match inputs against an allowlist of permitted search keys, and validate their types before constructing the query:
    ```javascript
    const cleanQuery = {};
    if (typeof req.query.search === 'string') {
      cleanQuery.name = req.query.search;
    }
    await User.find(cleanQuery);
    ```

---

## 🚀 Topic 17: XSS (Cross-Site Scripting) & CSRF (Cross-Site Request Forgery) Mitigations

### 💼 1. The Business Perspective
#### Why does it exist?
*   **XSS**: If an attacker can inject malicious JavaScript into a website (e.g., via a profile bio or comments section), the script can steal sessions or perform unauthorized actions.
*   **CSRF**: If a user is logged into their dashboard, a malicious site can trigger hidden requests in the background to execute actions on behalf of the user.

#### What problem does it solve?
Mitigations protect user sessions from being hijacked (XSS) and prevent unauthorized actions from being executed on behalf of authenticated users (CSRF).

### 🛠️ 2. The Engineering Perspective
*   **XSS Protection**: HTML encoding, sanitizing user inputs, and implementing a Content Security Policy (CSP).
*   **CSRF Protection**: Using anti-CSRF tokens or relying on SameSite cookie attributes.

### ⚙️ 3. How Mitigations Work Internally
1.  **Content Security Policy (CSP)**: Set via HTTP header (`Content-Security-Policy`). Instructs the browser to only execute scripts from trusted sources:
    `Content-Security-Policy: default-src 'self'; script-src 'self' https://apis.google.com`
2.  **Anti-CSRF Tokens**: The server generates a unique, cryptographically random token for the session. When the client submits a POST/PUT request, they must include this token in the headers, which the server validates before processing the request.

```
=== CSRF Token Verification ===
[Client Web Page]                                                [Express Server]
       │                                                                │
       │ 1. GET /api/csrf-token                                         │
       ├───────────────────────────────────────────────────────────────>│
       │ 2. Response: { csrfToken: "randomSecureToken" }                │ (Generates token; stores in session/cookie)
       |<───────────────────────────────────────────────────────────────┤
       │                                                                │
       │ 3. POST /api/contracts                                         │
       │    Headers: [X-CSRF-Token: "randomSecureToken"]                │
       ├───────────────────────────────────────────────────────────────>│ (Validates header token against stored token)
       │ 4. Response: 201 Created                                       │
       |<───────────────────────────────────────────────────────────────┤
```

### 🌎 4. Real-World Scale
*   **GitHub**: Sets strict Content Security Policies that block inline scripts, and uses anti-CSRF tokens for all state-mutating requests.

### 🛡️ 5. GigShield Implementation
*   **HttpOnly Cookies**: Protect the refresh token from being accessed via XSS scripts.
*   **SameSite=Strict**: Instructs the browser not to send cookies with cross-site requests, protecting against CSRF attacks.
*   **Helmet**: Configures the `X-XSS-Protection` header to enable browser-level XSS filters.

### 🏛️ 6. Design Trade-offs
*   **Why SameSite Cookies over Custom CSRF tokens?**
    *   **Rejected**: Complex anti-CSRF token generation and validation middleware.
    *   **Reason**: Introduces state synchronization issues for multi-tab browsing and adds latency to session lookups.
    *   **Chosen**: SameSite cookie enforcement (Lax/Strict) combined with CORS controls.
    *   **Reason**: Supported by modern browsers, protecting against CSRF without adding complexity or latency.

### 💬 7. Placement Interview Drill
#### Interview Question:
> *"How does SameSite cookie configuration protect against CSRF, and does it completely eliminate the need for anti-CSRF tokens?"*
*   **Weak Answer**: *"SameSite blocks cookies on other sites, so CSRF is not possible. You don't need CSRF tokens if you use SameSite."*
*   **Good Answer**: *"SameSite cookies prevent browsers from sending cookies with cross-origin requests, protecting against CSRF. While it handles most attacks in modern browsers, older browsers that do not support SameSite remain vulnerable, so critical actions should still use anti-CSRF tokens for safety."*
*   **Senior Engineer Answer**: *"SameSite cookie attributes prevent the browser from sending cookies with cross-site requests. `SameSite=Strict` blocks the cookie on all cross-site requests, while `SameSite=Lax` allows it only for top-level GET navigations. This protects against CSRF attacks that use state-mutating requests (POST/PUT). However, SameSite does not completely eliminate the need for CSRF tokens if you must support legacy browsers. Additionally, if the application has vulnerabilities that allow cross-subdomain scripting, CSRF tokens provide defense-in-depth protection."*

### ⚠️ 8. Common Beginner Mistakes
*   **Inline Script Usage with CSP**: Configuring a strict CSP but using inline scripts (`<button onclick="doSomething()">`) in the HTML, which causes the browser to block the script.

### 🧠 Active Recall / Reasoning Resolution
*   *Scenario*: User clicks a phishing link that opens `app.gigshield.com` in an iframe on `attacker.com` and tries to execute actions using clickjacking.
*   *Resolution*: Use Helmet to configure the `X-Frame-Options: DENY` header. This prevents the browser from rendering the application inside frames or iframes on other domains.

---

## 🚀 Topic 18: IDOR (Insecure Direct Object Reference) Prevention

### 💼 1. The Business Perspective
#### Why does it exist?
If a freelancer can access another user's contract details by changing the ID in the URL parameter (e.g., `/api/contracts/507f1f087f2f1f0000000001` to `/api/contracts/507f1f087f2f1f0000000002`), data can be leaked.

#### What problem does it solve?
IDOR prevention ensures that users can only access resources they own or have explicit authorization to view.

### 🛠️ 2. The Engineering Perspective
IDOR is an authorization vulnerability. It occurs when an application exposes a reference to an internal database object without validating that the authenticated user has access rights.

### ⚙️ 3. How IDOR Prevention Works Internally
When a request is received:
1.  **Extract Client Identity**: Reads the authenticated user's ID from `req.user` (populated by the auth middleware).
2.  **Fetch Resource**: Queries the database to retrieve the target resource.
3.  **Validate Ownership**: Compares the user ID from `req.user` with the owner field on the fetched document.
4.  **Action**: If the IDs do not match, the server returns a `403 Forbidden` response and terminates the request.

```
[GET /api/contracts/C1] (Token: User U1)
          │
          ▼
┌──────────────────┐
│  Auth Middleware │ (Decodes token; sets req.user = U1)
└─────────┬────────┘
          │
          ▼
┌──────────────────┐
│ Fetch from Mongo │ (Gets Contract C1; owner is User U2)
└─────────┬────────┘
          │
          ▼
┌──────────────────┐
│ Ownership Check  │ ── (U1 != U2) ──> [Reject: 403 Forbidden]
└──────────────────┘
```

### 🌎 4. Real-World Scale
*   **GitHub**: Ensures that querying private repository details checks if the authenticated user's ID is in the repository's collaborators list before returning data.

### 🛡️ 5. GigShield Implementation
In [contractController.js](file:///c:/Users/manoj/Downloads/gigShield/gigshield/backend/controllers/contractController.js#L54-L65):
```javascript
const contract = await Contract.findById(req.params.id);
if (!contract) {
  return res.status(404).json({ success: false, error: 'Contract not found' });
}

// Ensure the user is either the client or freelancer on this contract
if (
  contract.client.toString() !== req.user.id &&
  contract.freelancer.toString() !== req.user.id
) {
  return res.status(403).json({ success: false, error: 'Not authorized to view this contract' });
}
```
This validates ownership before returning contract details, preventing IDOR.

### 🏛️ 6. Design Trade-offs
*   **Rejected**: Relying on database query parameters for access control: `Contract.findOne({ _id: req.params.id, client: req.user.id })`.
*   **Reason**: Returning a `404 Not Found` for existing records the user does not own can confuse users. Explicit authorization checks allow for more descriptive error responses.
*   **Chosen**: Explicit ownership validation hooks inside controller actions.
*   **Reason**: Standardizes error handling and log creation, and makes access control rules easier to test.

### 💬 7. Placement Interview Drill
#### Interview Question:
> *"What is IDOR, and how do you prevent it in an Express application using MongoDB?"*
*   **Weak Answer**: *"IDOR is when users change IDs to steal data. You prevent it by obfuscating IDs or using UUIDs so they cannot guess them."*
*   **Good Answer**: *"IDOR is an authorization vulnerability. You prevent it by checking that the authenticated user's ID matches the owner ID of the requested resource in the database before returning data or executing updates."*
*   **Senior Engineer Answer**: *"Insecure Direct Object Reference occurs when authorization checks are bypassed when accessing database objects by their keys. To prevent IDOR in Express and MongoDB:
> 1. We extract the user's identity from the signed JWT payload.
> 2. We retrieve the target document by ID.
> 3. We compare the document's ownership fields (e.g., `client` or `freelancer` ObjectIds) with the authenticated user's ID using `.toString()` comparison.
> Using UUIDs or ObjectIds helps prevent enumeration, but explicit authorization checks are still required to secure data access."*

### ⚠️ 8. Common Beginner Mistakes
*   **Comparing ObjectId Objects Directly**: Writing `if (contract.client === req.user.id)`. In MongoDB, `contract.client` is an ObjectId object, while `req.user.id` is a string. Comparing them directly will always evaluate to false. Use `contract.client.toString()` or `contract.client.equals(req.user.id)`.

### 🧠 Active Recall / Reasoning Resolution
*   *Scenario*: What is the risk of utilizing client-supplied user IDs (like `req.body.userId`) to save records?
*   *Resolution*: An attacker can modify the request payload to link records to other users, leading to data tampering. Always extract the user ID from the verified JWT session object (`req.user.id`) rather than the request body.

---

## 🚀 Topic 19: Role-Based Access Control (RBAC) & Ownership Validation

### 💼 1. The Business Perspective
#### Why does it exist?
As an organization grows, users are assigned different roles (e.g., Freelancer, Client, Admin). Clients should not be able to submit deliverables, and freelancers should not be able to create contracts.

#### What problem does it solve?
RBAC enforces permissions by role, preventing users from executing actions outside their designated capabilities.

### 🛠️ 2. The Engineering Perspective
RBAC restricts access based on a user's role. It is implemented using middleware that checks the user's role before allowing them to access specific endpoints.

### ⚙️ 3. How RBAC Works Internally
The authorization middleware checks the user's role:
```javascript
export const authorizeRoles = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: `Role (${req.user.role}) is not authorized to access this resource`
      });
    }
    next();
  };
};
```
If the user's role is not in the allowed list, the request is rejected with a `403 Forbidden` status.

```
[Request: POST /api/contracts] (User: role = 'freelancer')
                  │
                  ▼
       ┌─────────────────────┐
       │   Auth Middleware   │ (Populates req.user.role)
       └──────────┬──────────┘
                  │
                  ▼
       ┌─────────────────────┐
       │ authorizeRoles('cl')│ ── (Reject) ──> [403 Forbidden]
       └─────────────────────┘
```

### 🌎 4. Real-World Scale
*   **Upwork**: Restricts features based on user types. Clients access contract creation and payment features, while freelancers access proposal submission and search capabilities.

### 🛡️ 5. GigShield Implementation
In [contractRoutes.js](file:///c:/Users/manoj/Downloads/gigShield/gigshield/backend/routes/contractRoutes.js#L14):
```javascript
router.post('/', protect, authorizeRoles('client'), createContract);
```
*   `protect` validates the JWT and populates `req.user`.
*   `authorizeRoles('client')` blocks non-client accounts (like freelancers) from creating contracts.

### 🏛️ 6. Design Trade-offs
*   **Rejected**: Writing role validation checks inside controller functions.
*   **Reason**: Bloats controller code and increases the risk of forgetting checks on new endpoints.
*   **Chosen**: Declarative Route Middleware.
*   **Reason**: Simplifies auditing and ensures access controls are configured clearly on the routing layer.

### 💬 7. Placement Interview Drill
#### Interview Question:
> *"How do you design a Role-Based Access Control (RBAC) middleware in Express, and how does it integrate with ownership validation?"*
*   **Weak Answer**: *"You check if the user role is correct using an if statement in the route middleware. If it is correct, you call next."*
*   **Good Answer**: *"RBAC is implemented using a curried middleware function that takes a list of allowed roles. It checks if `req.user.role` is in the allowed list. For actions on specific resources, this is followed by ownership checks in the controller to verify the user has access to that specific document."*
*   **Senior Engineer Answer**: *"We implement RBAC using a higher-order middleware factory that checks the user's role. The authentication middleware decodes the JWT and populates `req.user`. The authorization middleware then checks if the user's role matches the endpoint requirements. If authorized, the request proceeds to the controller, which validates document-level ownership (e.g., verifying that a client owns the target contract before allowing them to edit it). This two-layer check provides secure access control."*

### ⚠️ 8. Common Beginner Mistakes
*   **Static Client Roles**: Assuming roles cannot change during a session. If a user's role is updated, the changes will not be reflected until they request a new token. For critical actions, verify the user's role against the database rather than relying solely on the JWT payload.

### 🧠 Active Recall / Reasoning Resolution
*   *Scenario*: Designing an admin override feature that allows administrators to view any contract without being listed as a client or freelancer.
*   *Resolution*: Update the ownership check logic:
    ```javascript
    if (
      req.user.role !== 'admin' &&
      contract.client.toString() !== req.user.id &&
      contract.freelancer.toString() !== req.user.id
    ) {
      return res.status(403).json({ success: false, error: 'Unauthorized' });
    }
    ```

---

## 🚀 Topic 20: Directory Traversal Prevention & Upload Security

### 💼 1. The Business Perspective
#### Why does it exist?
If a user can upload files with paths like `../../server.js`, they can overwrite application source code or extract sensitive configuration files from the server, compromising the system.

#### What problem does it solve?
Path sanitization and file upload security prevent attackers from traversing directories or executing malicious uploads on the server.

### 🛠️ 2. The Engineering Perspective
*   **Directory Traversal**: An exploit where attackers use relative path sequences (like `../`) to access files outside the target directory.
*   **Upload Security**: Validating file extensions, checking MIME types, and using cloud storage rather than saving files directly to the server's disk.

### ⚙️ 3. How Directory Traversal Attacks Work Internally
If the server saves files using client-supplied names:
`const savePath = path.join(__dirname, 'uploads', req.body.filename);`

If an attacker sends this filename payload:
`"../../server.js"`

The path resolves to:
`c:\Users\manoj\Downloads\gigShield\gigshield\backend\server.js`

This overwrites the main server configuration file.

```
[Attacking Payload: filename = "../../server.js"]
                       │
                       ▼
            ┌─────────────────────┐
            │   path.join()       │
            └──────────┬──────────┘
                       │ (Resolves relative paths)
                       ▼
[Target Location: backend/server.js]  <── (Overwrites application source code)
```

### 🌎 4. Real-World Scale
*   **GitHub**: Saves user attachments to isolated cloud storage buckets (e.g., AWS S3) with randomly generated filenames, preventing local path traversal.

### 🛡️ 5. GigShield Implementation
In [upload.js](file:///c:/Users/manoj/Downloads/gigShield/gigshield/backend/middleware/upload.js#L1-L26):
*   Uses **Multer** with randomly generated filenames, ignoring the client-provided filename.
*   Files are uploaded directly to **Cloudinary** (cloud storage), removing files from local disk storage and preventing traversal exploits.
*   **MIME Validation**: Validates file types to ensure only permitted files are uploaded:
    ```javascript
    const fileFilter = (req, file, cb) => {
      const allowedTypes = ['image/jpeg', 'image/png', 'application/pdf'];
      if (!allowedTypes.includes(file.mimetype)) {
        return cb(new Error('Invalid file type'), false);
      }
      cb(null, true);
    };
    ```

### 🏛️ 6. Design Trade-offs
*   **Why Cloud Storage over Local Storage?**
    *   **Rejected**: Storing uploaded files on the local server disk.
    *   **Reason**: Vulnerable to directory traversal, consumes server disk space, and files are lost when scaling horizontally to new server instances.
    *   **Chosen**: Cloud storage (Cloudinary) with random filenames.
    *   **Reason**: Isolates uploads from the server disk, automates content delivery via CDN, and supports horizontal scaling.

### 💬 7. Placement Interview Drill
#### Interview Question:
> *"How do you prevent directory traversal vulnerabilities during file uploads in Node.js?"*
*   **Weak Answer**: *"You prevent traversal by checking for dots and slashes in the filename using string replacement."*
*   **Good Answer**: *"We prevent directory traversal by ignoring the client-supplied filename and generating a random string (like a UUID) for the file key. We also upload files directly to cloud storage like AWS S3 or Cloudinary to isolate them from the server's disk."*
*   **Senior Engineer Answer**: *"To prevent directory traversal and file execution vulnerabilities:
> 1. We ignore the client-supplied filename (`file.originalname`) and generate a unique key using UUIDs or cryptographically secure strings.
> 2. We use memory buffer storage or clean temp directories to process uploads, then forward the files to cloud storage like Cloudinary or AWS S3.
> 3. We validate file types using magic bytes or MIME types rather than relying solely on the file extension.
> 4. We serve uploaded files from a separate domain to prevent executed scripts from accessing main session cookies."*

### ⚠️ 8. Common Beginner Mistakes
*   **Trusting the MIME Type Header**: Relying on `file.mimetype` directly. Attackers can modify the content-type header of a request to upload an executable script disguised as an image. (Fix: Use libraries like `file-type` to inspect the file's magic bytes).

### 🧠 Active Recall / Reasoning Resolution
*   *Scenario*: What is the risk of allowing users to download files from paths passed directly in queries: `/api/download?path=manuals/pdf1.pdf`?
*   *Resolution*: Vulnerable to directory traversal. An attacker can request `/api/download?path=../../.env` to read sensitive environment variables. Prevent this by resolving paths relative to a strict root directory and verifying that the resolved path stays within that directory:
    ```javascript
    const safePath = path.resolve(ROOT_DIR, req.query.path);
    if (!safePath.startsWith(ROOT_DIR)) {
      return res.status(403).json({ error: 'Access denied' });
    }
    ```

---

## 🚀 Topic 21: Environment Variables & Configuration Security

### 💼 1. The Business Perspective
#### Why does it exist?
An application connects to database servers, email delivery services, and payment processors using private keys and passwords. Hardcoding these secrets in the source code exposes them to anyone with repository access, increasing the risk of security breaches.

#### What problem does it solve?
Environment variables separate configuration secrets from the source code, securing access keys across development, staging, and production environments.

### 🛠️ 2. The Engineering Perspective
Secrets are loaded into the operating system process memory at startup. Node reads these values using `process.env`.

### ⚙️ 3. How Dotenv Works Internally
1.  **File Reading**: At startup, `dotenv.config()` reads the specified configuration file (e.g., `.env`).
2.  **Parsing**: Parses key-value pairs from the file.
3.  **Process Injection**: Injects the pairs into the active process memory: `process.env.KEY = VALUE`.
4.  **Access**: JavaScript code reads variables in memory without exposing credentials in the codebase.

```
[Startup: node server.js]
           │
           ▼
┌──────────────────────┐
│ dotenv.config() runs │ <─── (Reads .env file)
└──────────┬───────────┘
           │
           ▼
┌──────────────────────┐
│ Inject into Memory   │ ──> Sets process.env.MONGO_URI = "mongodb://..."
└──────────┬───────────┘
           │
           ▼
[Application Code reads values from process.env]
```

### 🌎 4. Real-World Scale
*   **Netflix / Google**: Do not store secrets on disk. They use runtime configuration managers (like AWS Secrets Manager, HashiCorp Vault, or Kubernetes Secrets) to inject variables directly into process memory during container startup.

### 🛡️ 5. GigShield Implementation
*   [server.js](file:///c:/Users/manoj/Downloads/gigShield/gigshield/backend/server.js#L21) initializes environment configuration: `dotenv.config()`.
*   [db.js](file:///c:/Users/manoj/Downloads/gigShield/gigshield/backend/config/db.js) retrieves database details: `process.env.MONGO_URI`.
*   Credentials are kept out of git tracking using [.gitignore](file:///c:/Users/manoj/Downloads/gigShield/gigshield/backend/.gitignore).

### 🏛️ 6. Design Trade-offs
*   **Rejected**: Hardcoding credentials in configuration files.
*   **Reason**: Risk of committing credentials to Git repository histories, exposing secrets.
*   **Chosen**: Environment variables loaded via `.env` files in development and injected dynamically in production.
*   **Reason**: Decouples configuration from code, and supports secure secret injection on host systems.

### 💬 7. Placement Interview Drill
#### Interview Question:
> *"Why should you avoid hardcoding credentials in configuration files, and how do you manage secrets in production environments?"*
*   **Weak Answer**: *"Hardcoding secrets makes them visible in Git, which is insecure. We use dotenv files to load variables instead."*
*   **Good Answer**: *"Hardcoding secrets in code can leak credentials if the repository is exposed. In production, we inject configuration variables directly into process memory using host environments or container managers rather than storing them in files on disk."*
*   **Senior Engineer Answer**: *"Hardcoding credentials in source code exposes secrets to repository users and risks committing them to Git history. In production, we load secrets into process memory using runtime configuration systems like AWS Secrets Manager or Vault. The application accesses these variables via `process.env`, keeping credentials out of the codebase and storage disks, and supporting runtime rotation."*

### ⚠️ 8. Common Beginner Mistakes
*   **Committing .env files to Git**: Forgetting to add `.env` to `.gitignore`. Once committed, keys remain in the repository's git history, requiring them to be rotated.

### 🧠 Active Recall / Reasoning Resolution
*   *Scenario*: What is the risk of logging `process.env` during startup to verify configuration?
*   *Resolution*: Logging `process.env` can write credentials to centralized logging systems, exposing secrets to unauthorized users. Avoid printing configuration variables to logs, or sanitize logs to remove sensitive keys.
