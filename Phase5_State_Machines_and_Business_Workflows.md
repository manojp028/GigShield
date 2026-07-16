# GigShield Study Handbook: Phase 5
## State Machines & Business Workflows

This handbook covers State Machine Design, the Contract Lifecycle, Milestone and Deliverable synchronization, Dispute Resolution, Voting Workflows, Domain logic validation, and Event flows used in GigShield.

---

## 🚀 Topic 1: State Machine Design in Web Workflows

### 💼 2. Business Perspective
#### Why does it exist?
In transaction-based systems (like freelancing platforms, logistics tracking, or banking), operations proceed through sequential stages. For example, a contract moves from draft to active, then to work submission, approval, and payout. If these steps are executed out of order—such as releasing payment for an unsigned contract—the business can experience financial loss and reputational damage.

#### What business problem does it solve?
State machines enforce execution rules. They prevent invalid operations (like submitting deliverables on a draft contract) and guarantee that actions are executed only when prerequisite conditions are met.

#### Who benefits?
*   **Businesses** ensure operational compliance.
*   **Users** get structured, predictable workflow lifecycles.

#### Real-World Example:
*   **Stripe**: Uses state machine logic to manage checkout session lifecycles (e.g., `requires_payment_method` -> `processing` -> `succeeded`), preventing double-charges and inconsistent payments.

---

### 🛠️ 3. Engineering Perspective
*   **Deterministic Workflows**: An entity (like a contract) can only exist in one of a set of predefined states at any given time.
*   **Authorized Transitions**: State changes can only occur through designated events (actions), which are validated before execution.
*   **Domain Validation**: Guards verify permissions and document properties before allowing transitions, preventing system inconsistencies.

---

### ⚙️ 4. Internal Working

```
              [Create Draft]
                    │
                    ▼
               ┌──────────┐
               │  Draft   │
               └────┬─────┘
                    │ (Propose)
                    ▼
               ┌──────────┐
               │ Proposed │
               └────┬─────┘
                    ├──────────────────────────┐
                    │ (Accept & Fund)          │ (Reject)
                    ▼                          ▼
               ┌──────────┐              ┌──────────┐
               │  Active  │              │ Rejected │
               └────┬─────┘              └──────────┘
                    ├──────────────────────────┐
                    │ (Approve All)            │ (Raise Dispute)
                    ▼                          ▼
               ┌──────────┐              ┌──────────┐
               │Completed │              │ Disputed │
               └──────────┘              └──────────┘
```

1.  **State Inspection**: When an action is requested, the controller reads the document's current state.
2.  **Transition Validation**: Checks if the requested action is a valid transition path from the current state.
3.  **State Mutation**: If valid, the database updates the status field and records timestamps, persisting the new state.

---

### 🌎 5. Real World Scale
At enterprise scale, managing complex state machines across microservices is challenging. Systems use **Saga Patterns** or centralized orchestration tools (like Temporal or AWS Step Functions) to manage distributed transactions. These tools handle retries and state rollbacks if steps fail, ensuring system consistency.

---

### 🛡️ 6. GigShield Implementation
*   **Folders**: [backend/models/](file:///c:/Users/manoj/Downloads/gigShield/gigshield/backend/models/) and [backend/controllers/](file:///c:/Users/manoj/Downloads/gigShield/gigshield/backend/controllers/)
*   **Files**: [Contract.js](file:///c:/Users/manoj/Downloads/gigShield/gigshield/backend/models/Contract.js) and [contractController.js](file:///c:/Users/manoj/Downloads/gigShield/gigshield/backend/controllers/contractController.js).
*   **Implementation details**: Status fields restrict values using enums, and pre-save hooks validate financial totals:
    ```javascript
    status: {
      type: String,
      enum: ['draft', 'proposed', 'active', 'completed', 'cancelled', 'rejected', 'disputed'],
      default: 'draft'
    }
    ```

---

### 🏛️ 7. Design Trade-offs
*   **Rejected**: Updating states dynamically using direct updates: `Contract.findByIdAndUpdate(id, { status: req.body.status })`.
*   **Reason**: Bypasses validation hooks, allowing clients to set any state (like changing a contract directly from `draft` to `completed`) and causing system inconsistencies.
*   **Chosen**: Enforcing state transitions through specific API endpoints (like `/approve` or `/dispute`) containing explicit validation logic.
*   **Reason**: Guarantees that state changes are validated and audited before being saved.

---

### 🏛️ 8. Placement Interview Drill

#### Interview Question:
> *"How do you design and enforce a robust state machine workflow in a Node.js and MongoDB backend?"*

*   **❌ Weak Answer**: *"We use a status string in our schema. In the controller, we check if the status is correct before updating it to the next status."*
    *   *Why it is weak*: Lacks detail on transition rules, database constraints, and protection against invalid state bypasses.
*   **⚖️ Good Answer**: *"We restrict statuses using enums in the Mongoose schema. We route state modifications through specific API endpoints where controllers check the current status and validate the transition path before saving the document."*
    *   *Why it is good*: Explains schema constraints and controller transition checks.
*   **👑 Senior Staff Engineer Answer**: *"We enforce state workflows using a combination of schema enums and controller transition guards.
> Statuses are defined in the schema using enums to block invalid strings at the database boundary.
> State mutations are routed to specific endpoints (e.g., `POST /contracts/:id/accept`) instead of generic update routes.
> The controller loads the document, checks if the current state is in the allowed transition source list, runs validation checks (e.g., verifying that milestones sum matches the budget), and then updates the state.
> This keeps transitions deterministic, prevents clients from bypassing validations, and simplifies testing."*
    *   *Why it is outstanding*: Details schema constraints, API design patterns, state validation paths, and system security controls.

---

### ⚠️ 9. Common Beginner Mistakes
*   **Beginner**: Storing state values as plain strings without enums, allowing typo-induced invalid states to enter the database.
*   **Intermediate**: Modifying a document's state without tracking and recording history logs, making it difficult to audit when and why state changes occurred.
*   **Production**: Bypassing model hooks during bulk update queries, which can leave related collections (like deliverables and contracts) in unsynchronized states.

---

### 🧠 10. Active Recall Challenge
#### ❓ Question:
If a contract is in the `disputed` state, and a freelancer submits a new deliverable, **how does the state machine prevent this? Write the validation logic that should run in the controller to block uploads on inactive or disputed contracts.**

---

## 🚀 Topic 2: Milestone & Deliverable Lifecycle Synchronization

### 💼 2. Business Perspective
#### Why does it exist?
Contracts in GigShield contain multiple work milestones. Payments are tied to milestone completions. If a milestone is approved, funds must be released. If a milestone is disputed, payments are frozen. The parent contract's status depends on the state of its children milestones.

#### What business problem does it solve?
Milestone-deliverable synchronization ensures that parent contract states (e.g., `completed`) accurately reflect the completion of their milestones, preventing premature payouts.

#### Who benefits?
*   **Users** see accurate project progress.
*   **Businesses** automate payment releases and project status updates.

#### Real-World Example:
*   **Upwork**: Automatically updates the contract's status and releases escrow funds when the client approves the final milestone submission.

---

### 🛠️ 3. Engineering Perspective
*   **Parent-Child Mapping**: Milestones are embedded in the Contract document, while deliverables are stored in a separate collection.
*   **State Propagation**: Updating a deliverable's status (e.g., to `approved`) propagates the update to the embedded milestone in the contract.
*   **Auto-Closure**: When all milestones are marked as `approved`, the contract status transitions to `completed`.

---

### ⚙️ 4. How State Sync Works Internally

```
[Client approves Deliverable D1]
               │
               ▼
┌─────────────────────────────┐
│ Update Deliverable status   │ ──> (status = 'approved')
└──────────────┬──────────────┘
               │
               ▼
┌─────────────────────────────┐
│ Fetch Parent Contract       │ ──> (Finds Contract C1)
└──────────────┬──────────────┘
               │
               ▼
┌─────────────────────────────┐
│ Update Milestone Status     │ ──> (milestones.id(M1).status = 'approved')
└──────────────┬──────────────┘
               │
               ▼
┌─────────────────────────────┐
│ Check All Milestones        │
└──────────────┬──────────────┘
               ├──────────── (All Approved) ───────────> [Set Contract status = 'completed']
               │                                                      │
               ├──────────── (Some Pending) ──┐                       ▼
               │                              │             [Save Contract Document]
               ▼                              ▼
     [Save Contract Document]       [No Contract State Change]
```

1.  **Deliverable Approval**: The client calls the `/approve` endpoint, which updates the deliverable status to `approved`.
2.  **Milestone Mapping**: The controller retrieves the parent contract and updates the matched milestone's status.
3.  **Completion Validation**: Runs a validation check: `contract.milestones.every(m => m.status === 'approved')`. If true, the contract status is updated to `completed` before saving.

---

### 🌎 5. Real World Scale
In large databases, updating parent documents on child changes can lead to write conflicts if multiple updates happen concurrently. To prevent this, enterprise systems use **Event Brokers** (like Kafka) to process updates asynchronously and use distributed locks to coordinate state updates.

---

### 🛡️ 6. GigShield Implementation
*   **Folders**: [backend/controllers/](file:///c:/Users/manoj/Downloads/gigShield/gigshield/backend/controllers/)
*   **Files**: [deliverableController.js](file:///c:/Users/manoj/Downloads/gigShield/gigshield/backend/controllers/deliverableController.js).
*   **Implementation details**: Deliverable approval updates both the deliverable and the parent contract milestone:
    ```javascript
    deliverable.status = 'approved';
    await deliverable.save();

    const milestone = contract.milestones.id(deliverable.milestoneId);
    if (milestone) {
      milestone.status = 'approved';
      const allApproved = contract.milestones.every((m) => m.status === 'approved');
      if (allApproved) {
        contract.status = 'completed';
      }
      await contract.save();
    }
    ```

---

### 🏛️ 7. Design Trade-offs
*   **Rejected**: Storing deliverables directly inside the milestones array inside the Contract schema.
*   **Reason**: Deliverables can contain large notes and upload paths. Embedding them inside milestones can cause the parent document to grow quickly, risking exceeding MongoDB's 16MB document limit.
*   **Chosen**: Storing deliverables in a separate collection and referencing them, while keeping milestone states embedded.
*   **Reason**: Optimizes document sizes while allowing milestone states to be read directly from the contract.

---

### 🏛️ 8. Placement Interview Drill

#### Interview Question:
> *"How do you coordinate state updates between referenced deliverables and embedded milestones in a MongoDB database?"*

*   **❌ Weak Answer**: *"You update the deliverable in one query, then fetch the contract and loop through milestones to find the right one, update its status, and call save."*
    *   *Why it is weak*: Lacks detail on transactional safety, document queries, and completion checks.
*   **⚖️ Good Answer**: *"When a deliverable is approved, we update its status. We fetch the parent contract, use Mongoose's subdocument helper (`contract.milestones.id(id)`) to update the milestone, check if all other milestones are approved to auto-complete the contract, and save the contract."*
    *   *Why it is good*: Explains the subdocument helper and completion checks.
*   **👑 Senior Staff Engineer Answer**: *"We coordinate states using a controller-orchestrated write pattern.
> When a deliverable is approved, the transaction is verified.
> The deliverable document status is updated to `approved`.
> We load the parent contract document, and locate the embedded milestone using the subdocument method: `contract.milestones.id(milestoneId)`.
> Once updated, we evaluate the status of all other milestones.
> If all milestones are approved, we update the parent contract's status to `completed`.
> Both updates are persisted in a single save command, keeping the client dashboard and database states synchronized."*
    *   *Why it is outstanding*: Explains parent-child document management, transaction execution, and state propagation.

---

### ⚠️ 9. Common Beginner Mistakes
*   **Beginner**: Forgetting to handle cases where the milestone ID is invalid, causing the server to throw null pointer errors during lookup.
*   **Intermediate**: Updating the milestone status in the database using a query selector without updating the parent contract's status, leaving the contract active when it should be completed.
*   **Production**: Running concurrent state updates without locking mechanisms, resulting in overwrite issues when two milestones are updated at the same time.

---

### 🧠 10. Active Recall Challenge
#### ❓ Question:
If a contract milestone is disputed, **should the parent contract's status be updated immediately, or should it wait for the dispute to be resolved? Explain the business and engineering trade-offs of both approaches.**

---

## 🚀 Topic 3: Dispute Resolution & Peer Jury Voting States

### 💼 2. Business Perspective
#### Why does it exist?
If a client and freelancer disagree on deliverables, the contract can stall. Traditional platforms resolve disputes using centralized support staff, which is slow and expensive.

#### What problem does it solve?
GigShield uses a **Peer Jury Voting System** to resolve disputes. Disinterested community members review submissions and vote, automating the resolution process and reducing operational overhead.

#### Who benefits?
*   **Freelancers and Clients** get impartial, decentralized dispute resolution.
*   **Businesses** reduce customer service costs.

#### Real-World Example:
*   **Kleros**: A decentralized arbitration service that uses community jurors to resolve contract disputes.

---

### 🛠️ 3. Engineering Perspective
*   **Role Isolation**: Jurors are selected from a pool of qualified users, excluding the contract client and freelancer.
*   **Voting Lifecycle**: Disputes proceed through structured phases: `raised` -> `voting` -> `resolved`.
*   **Cryptographic Aggregation**: Votes are logged in a separate collection to prevent tampering and tally results.

---

### ⚙️ 4. Dispute Workflow Lifecycle

```
[Dispute Opened] ──> Status: 'raised' ──> [Assign Jurors] ──> Status: 'voting'
                                                                    │
                                                             (Jurors vote)
                                                                    ▼
[Payout Resolved] <── [Verify majority] <── (All Voted) <─── [Tally Votes]
```

1.  **Dispute Creation**: When a dispute is opened, the status is set to `raised`, and qualified jurors are assigned to the record.
2.  **Voting Phase**: The dispute transitions to the `voting` status, allowing assigned jurors to submit their votes.
3.  **Tally & Resolution**: Once the voting criteria are met, the database tallies the votes and resolves the dispute, updating the contract status.

---

### 🌎 5. Real World Scale
In large systems, selecting and managing thousands of jurors requires automated coordination. Systems use **Queue Workers** (like BullMQ) to monitor voting windows and auto-tally results when voting timers expire, preventing disputes from stalling.

---

### 🛡️ 6. GigShield Implementation
*   **Folders**: [backend/controllers/](file:///c:/Users/manoj/Downloads/gigShield/gigshield/backend/controllers/) and [backend/models/](file:///c:/Users/manoj/Downloads/gigShield/gigshield/backend/models/)
*   **Files**: [disputeController.js](file:///c:/Users/manoj/Downloads/gigShield/gigshield/backend/controllers/disputeController.js) and [Dispute.js](file:///c:/Users/manoj/Downloads/gigShield/gigshield/backend/models/Dispute.js).
*   **Implementation details**: Disputes are logged with statuses, juror listings, and resolution results:
    ```javascript
    status: {
      type: String,
      enum: ['raised', 'voting', 'resolved', 'cancelled'],
      default: 'raised'
    },
    finalDecision: {
      type: String,
      enum: ['client', 'freelancer', 'draw'],
      default: null
    }
    ```

---

### 🏛️ 7. Design Trade-offs
*   **Rejected**: Resolving disputes manually using support tickets.
*   **Reason**: Requires manual review, slowing down dispute resolution and increasing operational costs.
*   **Chosen**: Decentralized Peer Jury Voting.
*   **Reason**: Automates dispute resolution, using community reviews and cryptographic voting tally rules to resolve cases.

---

### 🏛️ 8. Placement Interview Drill

#### Interview Question:
> *"How do you design a secure voting and tally system for dispute resolution in a marketplace application?"*

*   **❌ Weak Answer**: *"We store votes as strings in a dispute document. When jurors vote, we increment a counter, and resolve the dispute when the counter reaches a limit."*
    *   *Why it is weak*: Storing votes in a simple counter is vulnerable to tampering and lacks audit logs.
*   **⚖️ Good Answer**: *"We store votes as individual documents in a separate collection. When the voting window closes, we run an aggregation query to tally the votes, verify that the majority is reached, and update the dispute status accordingly."*
    *   *Why it is good*: Explains vote logging and aggregation checks.
*   **👑 Senior Staff Engineer Answer**: *"We design the voting and resolution system using a decoupled architecture.
> Votes are stored as individual documents in a `votes` collection, linked to the `disputed` ID. This creates an audit trail and prevents double-voting using database constraints (unique indexes on `{ disputeId, jurorId }`).
> When a juror submits a vote, the controller verifies that the user is an assigned juror who has not already voted.
> Once the voting window expires or all jurors have voted, the system runs an aggregation query to tally the results.
> If a majority decision is reached (e.g., client or freelancer), the dispute status is updated to `resolved`, and the final decision is saved.
> This ensures voting integrity, prevents tampering, and automates resolution."*
    *   *Why it is outstanding*: Details database validations, unique indexes, aggregation pipelines, and automation.

---

### ⚠️ 9. Common Beginner Mistakes
*   **Beginner**: Allowing users to modify their votes after submission, which can lead to coordination manipulation.
*   **Intermediate**: Storing vote counters on the dispute document without validation, allowing users to increment counts using duplicate requests.
*   **Production**: Running voting checks synchronously on user interactions, which can cause timeout issues under concurrent voting traffic.

---

### 🧠 10. Active Recall Challenge
#### ❓ Question:
If two jurors submit votes for the same dispute at the exact same millisecond, and the database updates a counter field on the dispute document synchronously, **what execution error (such as a race condition) can occur, and how do you prevent it using MongoDB query operators?**
