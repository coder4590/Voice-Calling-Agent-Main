# Devetroon Voice AI — Agent IDE & Voice Runtime Platform

> **Project:** `nom-nosh-voice-calling-agent-26`  
> **Product:** Devetroon Voice AI  
> **Current application focus:** SaaS App #2 → Agent IDE  
> **Runtime:** Existing Gemini Live voice runtime  
> **Control Plane:** PostgreSQL + Keycloak + Express/TypeScript services  
> **Frontend:** React + Vite + TypeScript  
> **Status:** Core architecture is established; the Agent IDE is being completed vertical-by-vertical with real API, database, runtime, and E2E verification.

---

## 1. What This Product Is

Devetroon Voice AI is a multi-tenant platform for creating, configuring, testing, deploying, and operating AI employees.

The central product concept is the **Agent**.

An Agent is not just a prompt. It is a persistent business/runtime object that combines:

- business identity and purpose
- behavior
- language
- voice
- knowledge
- capabilities/tools
- channels
- deployment state
- operational history
- business-domain data

For the current project, the first concrete Agent Type is the restaurant ordering agent:

```text
restaurant_order:v1
```

The current runtime profile abstraction is:

```text
voice_ordering_v1
```

The important design decision is that the SaaS product does **not** directly hard-code Gemini as the Agent Type.

Instead:

```text
Agent Type
    ↓
Agent Configuration
    ↓
Agent Revision
    ↓
Deployment Snapshot
    ↓
Runtime Contract
    ↓
Runtime Provider / Runtime Profile
    ↓
Gemini Live today
    ↓
Devetroon Runtime later
```

This allows the platform to evolve its voice/AI implementation without redesigning the customer-facing Agent model.

---

# 2. Product Vision

The intended product is a complete environment for an AI employee.

```text
Organization
    │
    ├── Users / Team
    ├── Agents
    ├── Knowledge Library
    ├── Tools / Integrations
    ├── Phone Numbers / Channels
    ├── Calls
    ├── Analytics
    ├── Usage
    ├── Billing
    └── Security
            │
            ▼
        Agent IDE
            │
            ├── Build
            ├── Business Operations
            ├── Testing
            ├── Deployments
            └── Operations / Observability
```

The long-term product goal is:

> A customer should be able to create an AI employee, configure what it knows and does, connect it to real business systems and channels, test it, deploy it, and operate the resulting business workflow from one Agent workspace.

This is why the Agent IDE is larger than a normal "prompt builder."

---

# 3. Core Product Mental Model

The platform treats these as the main domain objects:

| Object | Meaning |
|---|---|
| Organization | Tenant / customer company |
| User | Human user inside an organization |
| Agent | AI employee |
| Agent Type | Dev-controlled template/behavior contract |
| Agent Revision | Immutable version of Agent configuration |
| Voice Profile | Voice/language configuration |
| Knowledge Base | Reusable company knowledge |
| Source | Origin of knowledge content |
| Document | Stored knowledge content |
| Capability | Approved thing the Agent is allowed to do |
| Tool / Integration | Runtime mechanism used to perform actions |
| Phone Number | Telephony identity/channel |
| Deployment | Published immutable runtime snapshot |
| Call | Runtime interaction/event |
| Transcript | Speech/text history |
| Recording | Audio artifact |
| Outcome | Result classification |
| Usage | Metered consumption |
| Business Data | Menu, inventory, orders, customers, promotions, etc. |

---

# 4. The Most Important Architectural Boundary

The platform is intentionally divided into two major layers.

## 4.1 Control Plane

The Control Plane owns:

- authentication
- organization membership
- authorization
- Agent creation/configuration
- Agent revisions
- voice profiles
- knowledge management
- capabilities
- deployments
- channel configuration
- commercial/usage state
- business-domain configuration
- auditability

The Control Plane is the source of truth for **what should run**.

## 4.2 Runtime

The Runtime owns:

- live voice sessions
- audio transport
- STT / speech input handling
- language processing
- LLM interaction
- TTS / audio generation
- runtime tools
- call/session behavior
- telemetry
- runtime-side execution

The Runtime is responsible for **running the already-approved Agent snapshot**.

The runtime must not silently read mutable Agent state and change behavior underneath an already-running deployment.

---

# 5. Control Plane → Runtime Contract

The most important boundary in the architecture is the Runtime Contract.

Conceptually:

```text
Organization
    ↓
Agent
    ↓
Revision
    ↓
Deployment
    ↓
Runtime Contract
    ↓
Runtime Admission
    ↓
Runtime Agent
    ↓
Runtime Provider
```

A Runtime Contract carries the identity and execution information required to run a specific snapshot.

The contract is designed around values such as:

```text
contractVersion
deploymentId
organizationId
agentId
revisionId
agentTypeKey
agentTypeVersion
environment
provider
runtimeProfile
configuration
capabilities
languageProfile
```

The exact contract is an architectural boundary, not a convenience object.

### Why it exists

Without a contract boundary, runtime behavior can accidentally become:

```text
Mutable Agent DB state
        ↓
runtime
```

which is dangerous.

The intended behavior is:

```text
Mutable Agent edits
        ↓
new Revision
        ↓
new Deployment
        ↓
new Runtime Contract
        ↓
runtime
```

That provides reproducibility and safe deployment behavior.

---

# 6. Revision Model

An Agent is mutable from the customer's perspective.

A running deployment is not.

The model is:

```text
Agent
  │
  ├── Revision 17
  ├── Revision 18  ← current editable state
  └── Revision 19
```

When a customer saves meaningful Agent configuration:

```text
Agent configuration change
        ↓
validate
        ↓
create/update Agent state
        ↓
create Revision
```

The current implementation updated the Agent mutation path so saving Agent configuration goes through the revision-producing service:

```text
updateAgentAndCreateRevision(...)
```

The purpose is to make configuration history explicit.

---

# 7. Deployment Snapshot Semantics

Deployment is a snapshot operation.

Example:

```text
Revision 18
    ↓
Deploy
    ↓
Deployment D1
    ↓
Runtime Contract
    ↓
Production Runtime
```

If the customer later changes the Agent:

```text
Deployment D1 → still runs Revision 18

Agent edited
    ↓
Revision 19 created
```

The running deployment must not silently mutate into Revision 19.

That gives the platform predictable production behavior.

Rollback therefore means selecting an older valid revision and creating/switching to the corresponding deployment state.

---

# 8. Agent Type Abstraction

The platform is intended to support multiple Agent Types without turning the frontend into a collection of:

```text
if restaurant
if hotel
if appointment
if sales
...
```

Instead:

```text
Agent Type
    ↓
Configuration Schema
    ↓
Agent Builder
```

The first concrete Agent Type is:

```text
restaurant_order:v1
```

A later version can be:

```text
restaurant_order:v2
```

Existing Agents do not automatically change behavior merely because Devetroon released a new Agent Type version.

That is essential for predictable SaaS operation.

---

# 9. Current Restaurant Agent Configuration

The current `restaurant_order:v1` configuration contract contains fields such as:

```text
business_name                 required
business_description          optional
business_tagline              optional
business_alias                optional

language                      required
behavior_tone                 optional
behavior_response_length     optional
behavior_confirmation_style  optional
greeting_text                 optional

voice                         required
```

The configured language options include:

```text
roman_urdu
urdu
punjabi
saraiki
sindhi
pashto
english
```

The behavior configuration is intended to control the Agent's actual runtime instructions rather than merely display UI values.

---

# 10. Agent IDE Structure

The Agent IDE is the complete environment for one AI employee.

It is intentionally divided into three conceptual areas.

## 10.1 Build

```text
Overview
Behavior
Voice & Language
Knowledge
Tools & Integrations
Phone Numbers / Channels
Testing
Deployments
```

## 10.2 Business Operations

For the restaurant domain:

```text
Menu & Dishes
Orders
Kitchen / Fulfillment
Customers
Inventory
Promotions
Business Automation
Business Analytics
```

## 10.3 Operations / Observability

```text
Calls
Transcripts
Recordings
Outcomes
Analytics
Usage
Logs
```

The product rule is:

> One Agent IDE = one complete environment for building, deploying, operating, and running the Agent's business job.

---

# 11. Global Organization UI vs Agent IDE UI

There are intentionally similar concepts at two different scopes.

This is not accidental duplication.

## Organization scope

The global application answers:

> "What exists across the entire company/workspace?"

Examples:

```text
Organization Knowledge
Organization Calls
Organization Tools
Organization Analytics
Team
Billing
Security
```

For example, Organization Knowledge is a reusable library.

```text
Organization Knowledge Library
        │
        ├── Delivery Policy
        ├── Master Menu
        ├── Franchise Information
        └── Company FAQ
                │
                ├── Agent A
                ├── Agent B
                └── Agent C
```

## Agent scope

The Agent IDE answers:

> "What does this specific Agent use?"

Examples:

```text
Agent Knowledge
Agent Calls
Agent Tools
Agent Channels
Agent Analytics
```

The Agent page should therefore configure the relationship between the Agent and organization-level resources.

---

# 12. Authentication and Tenant Isolation

Authentication uses Keycloak.

The Control Plane does not trust customer-provided organization headers as an authorization mechanism.

The intended security flow is:

```text
Browser
  ↓
Keycloak access token
  ↓
Backend authentication
  ↓
Local user resolution
  ↓
Organization membership verification
  ↓
Organization-scoped request
  ↓
Control Plane service
```

Backend authorization is separate from authentication.

Authentication answers:

```text
Who is this user?
```

Authorization answers:

```text
What can this user do?
```

Tenant isolation answers:

```text
Which organization's data may this user access?
```

Customer permissions remain backend-enforced.

Examples already established in the architecture include role restrictions for deployment and phone-number mutations.

---

# 13. Why Tenant Isolation Matters

Every multi-tenant domain operation must remain organization scoped.

For a Knowledge Base, for example:

```text
organization_id
knowledge_base_id
source_id
document_id
```

must resolve consistently.

The system must reject things like:

```text
Organization B
    ↓
trying to use
    ↓
Organization A Knowledge Base
```

This is not just a UI rule.

It is enforced at the backend/service boundary and tested.

---

# 14. PostgreSQL

PostgreSQL is the persistent system of record for the Control Plane.

The project uses migration files under:

```text
src/db/postgres/migrations/
```

A concrete recent example is:

```text
047_create_knowledge_foundation.sql
```

The database is responsible for durable state such as:

- organizations
- users / membership state
- Agents
- revisions
- deployments
- voice profiles
- knowledge entities
- business state
- operational records
- other Control Plane domains

Redis/object storage and other infrastructure may be used for supporting workloads as the production architecture expands.

---

# 15. Knowledge System

Knowledge is intentionally modeled as a real domain, not as a textbox inside the Agent.

The foundation is:

```text
Knowledge Base
    ↓
Source
    ↓
Document
```

Current backend foundation files include:

```text
src/control-plane/knowledge/types.ts
src/control-plane/knowledge/service.ts
src/db/postgres/migrations/047_create_knowledge_foundation.sql
```

The current Knowledge API is registered under:

```text
/api/knowledge
```

The backend enforces organization scope.

The foundation currently supports real persistence of:

```text
Knowledge Bases
Sources
Documents
```

and tests verify:

- tenant-scoped Knowledge Base creation
- tenant isolation
- Source creation
- Document creation
- cross-tenant rejection

---

# 16. Knowledge: Current Reality vs Target Reality

This distinction is critical.

## Already established

```text
Knowledge UI
    ↓
real API
    ↓
Control Plane service
    ↓
PostgreSQL
```

The document model includes fields such as:

```text
title
mimeType
contentText
checksum
status
errorMessage
metadata
```

## Not yet considered complete

The full RAG pipeline is still unfinished:

```text
Upload / URL
    ↓
Ingestion
    ↓
Text extraction
    ↓
Chunking
    ↓
Embeddings
    ↓
Vector storage
    ↓
Retrieval
    ↓
Agent Context
    ↓
Runtime
    ↓
Gemini / LLM
```

Therefore:

> The current Knowledge foundation is real backend persistence/control-plane functionality, but the complete retrieval pipeline is not yet finished.

The production acceptance test will eventually be:

```text
Create KB
    ↓
Add real document
    ↓
Process document
    ↓
Chunk/index
    ↓
Attach KB to Agent
    ↓
Run Playground
    ↓
Ask question covered only by KB
    ↓
Agent answers correctly from KB
```

---

# 17. Language Gateway

Voice/language configuration is abstracted into a Language Gateway model.

The platform models:

```text
Language
Locale
Dialect
Script
Normalization
Voice
Style
Speed
```

Current language examples include:

```text
en
ur
pa
sd
ps
skr
```

and locale examples include:

```text
en-PK
ur-PK
pa-PK
sd-PK
ps-PK
skr-PK
```

Supported language semantics include options such as:

```text
script:
    latin
    arabic

normalization:
    none
    roman_urdu
```

The language layer validates compatibility between:

```text
language
locale
dialect
script
normalization
```

For example, the canonical Roman Urdu configuration is represented as:

```text
language:       ur
locale:         ur-PK
dialect:        pakistani
script:         latin
normalization:  roman_urdu
```

---

# 18. Voice Profiles

Voice profiles are real Control Plane objects.

The existing service accepts fields including:

```text
organizationId
name
language
locale
dialect
script
normalization
voice
style
speed
createdBy
```

The speed value is constrained by the service contract.

The intended Agent flow is:

```text
Voice & Language
    ↓
Choose language
    ↓
Choose locale/dialect/script
    ↓
Choose normalization
    ↓
Choose voice
    ↓
Choose style/speed
    ↓
Preview
    ↓
Save
    ↓
Create/update revision
    ↓
Readiness changes
    ↓
Playground proves actual runtime behavior
```

Creating a voice profile by itself does **not** prove the Agent is configured correctly.

The Agent must use the saved/assigned configuration.

---

# 19. Voice Preview

Voice preview is a Control Plane/runtime bridge.

The platform has a preview service and tests around resolving the preview through the canonical language gateway.

The architectural goal is:

```text
Agent / Voice Profile
    ↓
Language Gateway
    ↓
Voice Preview Runtime Service
    ↓
Runtime Provider
```

A preview should verify more than "an audio file exists."

It should verify the selected language/voice semantics actually reach the runtime boundary.

---

# 20. Runtime Provider Abstraction

The runtime uses a provider registry.

At the current project stage:

```text
Gemini
    ↓
ACTIVE
```

The Devetroon runtime/provider direction is intentionally separated:

```text
voice_ordering_v1
    ↓
current runtime adapter
    ↓
Gemini Voice Runtime V1
```

Later:

```text
voice_ordering_v1
    ↓
Devetroon Voice Runtime V2
    ↓
your STT
your LLM
your TTS
```

The Agent Type should not need to change solely because the underlying runtime provider changes.

---

# 21. Runtime Agent Adapter

The runtime does not directly consume arbitrary database records.

There is an adapter boundary that converts the approved Agent/runtime configuration into the runtime-facing Agent representation.

A verified runtime path includes files such as:

```text
src/runtime/agents/adapter.ts
src/runtime/agents/test-adapter.ts
src/runtime/deployments/runtime-resolver.ts
src/runtime/deployments/test-runtime-resolver.ts
```

The adapter resolves important values such as:

```text
business name
business description
greeting
voice
language
capabilities
```

The runtime should receive a concrete immutable execution representation.

---

# 22. Runtime Resolution

Production runtime resolution follows the deployment snapshot.

Conceptually:

```text
Deployment
    ↓
resolve deployment
    ↓
load immutable revision
    ↓
build runtime context
    ↓
build runtime contract
    ↓
validate/admit
    ↓
convert to RuntimeAgent
    ↓
run provider
```

The resolver has already been tested for important cases including:

```text
active deployment            ✅
pending deployment rejection ✅
stopped deployment rejection ✅
invalid deployment rejection ✅
cross-organization rejection ✅
immutable revision snapshot  ✅
```

---

# 23. Runtime Contract Safety

The contract layer must not silently alter configuration semantics.

For example, Agent configuration such as:

```text
business_name
language
voice
behavior_tone
greeting_text
```

must remain semantically intact as it moves through:

```text
Agent Revision
    ↓
Deployment
    ↓
Runtime Contract
    ↓
Runtime Adapter
```

Capabilities follow a similar rule.

```text
Agent Type
    ↓
Allowed capabilities
    ↓
Deployment
    ↓
Runtime Contract
    ↓
Runtime
```

The contract is supposed to be the explicit admission gate.

---

# 24. Contract Versioning

Contract versions are deliberately separate from:

```text
Agent Type version
Runtime Profile version
Configuration schema version
```

Example:

```text
Contract v1
    ↓
Runtime supports v1
    ↓
accepted
```

But:

```text
Contract v2
    ↓
runtime only supports v1
    ↓
rejected safely
```

The runtime should never "guess" how to interpret an unsupported contract.

Expected structured failure categories include:

```text
accepted
accepted-with-compatibility
rejected-unsupported
rejected-invalid
```

---

# 25. Invalid Runtime Contract Behavior

Bad contracts must not execute.

Examples include:

```text
missing contract version
unsupported version
missing identity
identity mismatch
invalid provider
invalid runtime profile
invalid configuration
invalid capability payload
malformed contract
```

Expected behavior:

```text
INVALID CONTRACT
      ↓
REJECT
      +
STRUCTURED FAILURE
      +
SAFE LOGGING
      ↓
NO EXECUTION
```

There must not be a silent fallback to mutable Agent data.

---

# 26. Production Runtime Immutability

A running runtime contract represents a deployment snapshot.

Therefore:

```text
Running deployment
        │
        └── revision 18
```

and later:

```text
Agent edited
    ↓
revision 19
```

must not mutate the running contract.

A new deployment is required to execute the new configuration.

This is one of the strongest architectural guarantees in the platform.

---

# 27. Existing Voice Runtime / Golden Path

The existing live voice runtime is a protected subsystem.

The current voice path is conceptually:

```text
Browser microphone
    ↓
WebSocket
    ↓
Express server
    ↓
Gemini Live
    ↓
WebSocket
    ↓
Browser audio
```

This is treated as the golden path.

The SaaS/control-plane work should feed configuration into it without unnecessarily rewriting the proven runtime.

Protected runtime concerns include:

- WebSocket transport
- audio handling
- live Gemini session
- barge-in behavior
- transcription
- tools
- orders
- telemetry
- session refresh
- reconnect behavior

The architecture explicitly aims to integrate the new SaaS control plane without destabilizing that runtime.

---

# 28. Testing / Playground

Testing is currently the benchmark vertical for the Agent IDE.

The purpose is not merely to show a test button.

The test flow is real:

```text
Agent IDE
    ↓
select Agent
    ↓
select revision
    ↓
create Test Execution
    ↓
authenticate runtime WebSocket
    ↓
resolve Test Runtime Agent
    ↓
connect to live runtime
    ↓
Gemini Live
    ↓
browser audio
```

---

# 29. Test Execution Control Plane

The backend has a Test Execution concept with states such as:

```text
pending
running
completed
failed
```

The Test Execution is associated with:

```text
organization
agent
revision
provider
metadata
```

For Playground tests, the runtime resolves the test execution directly.

An important correction that was made:

> Test executions do not require a production Deployment.

The test path therefore does not pass a fake/null deployment into the normal production deployment resolver.

Instead:

```text
Test Execution
    ↓
Test Runtime Resolver
    ↓
Revision snapshot
    ↓
RuntimeAgent
```

---

# 30. Authenticated Test WebSocket

The current Playground WebSocket is authenticated.

The browser sends an access token and test context using a URL similar to:

```text
/ws
    ?access_token=...
    &test_execution_id=...
    &organization_id=...
    &agent_id=...
```

The server validates:

```text
access token
    ↓
local user
    ↓
organization membership
    ↓
test execution ownership/binding
```

The purpose is to prevent an authenticated browser from simply claiming another organization's test execution.

---

# 31. Browser Audio Pipeline

The current Playground captures microphone audio in the browser.

The browser audio path uses PCM audio resampled to:

```text
16 kHz input
```

Audio is encoded and sent through WebSocket messages.

Conceptually:

```text
Microphone
    ↓
AudioContext
    ↓
16 kHz PCM
    ↓
Base64
    ↓
WebSocket message
    ↓
Runtime
```

The runtime forwards the appropriate audio format into the live provider.

The browser also receives runtime audio and plays it through an output audio context using the runtime's PCM response format.

---

# 32. WebSocket Message Model

The live test path handles messages such as:

```text
connected
audio
transcript
error
ping
```

A typical flow is:

```text
server → connected
server → audio
server → transcript
server → telemetry/events
server → error
```

Browser-side logic handles audio playback and transcript presentation.

---

# 33. Test Cost / Duration Guard

A hard test duration limit has been added.

The current Playground uses:

```text
TEST_LIMIT_SECONDS
```

and passes the limit into the Test Execution metadata.

The browser also runs a countdown.

When the limit expires, the session is ended instead of being allowed to run indefinitely.

This exists for both safety and cost control.

---

# 34. What Has Actually Been Proven in Testing

The Playground has been successfully exercised with the live Gemini runtime.

The observed production-like path included:

```text
Gemini Live connection
    ↓
browser microphone
    ↓
live session
    ↓
agent audio response
```

The server logs also exposed provider-side token telemetry.

That proved that the test path is not just mocked UI.

Important limitation:

> A successful Playground voice session does not by itself prove that every Agent IDE configuration domain is fully integrated.

Each domain still needs its own acceptance test.

---

# 35. Behavior Vertical

The Behavior page is one of the more mature Agent IDE areas.

Current behavior flow:

```text
Edit behavior
    ↓
Validate configuration
    ↓
Save
    ↓
updateAgentAndCreateRevision(...)
    ↓
new revision
    ↓
Playground
    ↓
runtime receives new configuration
```

The backend validates configuration types and allowed values.

The intended acceptance test is:

```text
Change greeting
    ↓
Save
    ↓
Revision created
    ↓
Start Playground using new revision
    ↓
Agent actually uses the changed greeting
```

Only then is Behavior considered fully E2E-complete.

---

# 36. Tools & Capabilities

The runtime capability architecture already provides the basis for tool-driven Agents.

Current restaurant capability examples are:

```text
menu.read
inventory.check
order.create
order.update
promotion.apply
```

These are platform capabilities, not arbitrary strings entered by a customer.

The intended architecture is:

```text
Agent Type
    ↓
Allowed capabilities
    ↓
Agent configuration
    ↓
Deployment
    ↓
Runtime Contract
    ↓
Runtime tool handlers
```

For a restaurant Agent, tools should ultimately allow the Agent to:

```text
read menu
check inventory
apply promotions
create orders
update orders
```

---

# 37. Tool Completion Standard

The Tools page is not complete because capability switches render.

The complete flow must be:

```text
Choose capability
    ↓
Configure integration/tool
    ↓
Validate authorization
    ↓
Test connection
    ↓
Enable Agent permission
    ↓
Deploy/test
    ↓
Runtime executes tool
    ↓
Real business state changes
```

For example:

```text
Enable order.create
    ↓
Playground
    ↓
"Place 2 zinger burgers"
    ↓
runtime calls order.create
    ↓
PostgreSQL/business state changes
    ↓
Agent confirms order
```

That is the real definition of completion.

---

# 38. Business Operations

The restaurant Agent needs a real business operator layer.

It is not a decorative dashboard.

The current product architecture defines business modules such as:

```text
Menu & Dishes
Orders
Customers
Kitchen / Fulfillment
Inventory
Promotions
Business Automation
Business Analytics
```

These belong in the same Agent IDE mental model.

---

# 39. Business Operations → Runtime

The critical relationship is:

```text
Restaurant Agent
      ↓
Business Operations
      ↓
Persistent Business State
      ↓
Runtime Tools
      ↓
Live Agent
```

Example:

```text
Customer changes menu
    ↓
backend
    ↓
persistent menu state
    ↓
runtime reads menu via tool
    ↓
test call sees new menu
```

The same pattern applies to:

```text
inventory
promotions
order rules
business hours
customer data
```

The business UI is therefore part of the runtime system, not a separate static admin panel.

---

# 40. Phone Numbers / Channels

Phone Numbers are planned as part of the Agent's channel layer.

The conceptual lifecycle is:

```text
Phone inventory
    ↓
select number
    ↓
assign to Agent
    ↓
assign to deployment/routing
    ↓
provider configuration
    ↓
routing verification
    ↓
real inbound call
    ↓
correct organization
    ↓
correct Agent
    ↓
correct revision
    ↓
live runtime
```

The UI may use the term **Channels** because the broader product will eventually include:

```text
Phone
SIP
WhatsApp
other channels
```

Organization-level phone inventory and Agent-level channel assignment remain separate concepts.

---

# 41. SIP

SIP is intended to be a real integration, not a decorative card.

The target flow is:

```text
SIP trunk configuration
    ↓
credential validation
    ↓
trunk health
    ↓
number/route mapping
    ↓
runtime
    ↓
real call
```

The product should provide a clear tutorial for:

- what SIP is
- what credentials are required
- trunk setup
- routing
- validation
- troubleshooting

---

# 42. WhatsApp

WhatsApp is a future channel.

The intended architecture is the same Agent channel model:

```text
WhatsApp Business
    ↓
credentials
    ↓
webhook verification
    ↓
connection health
    ↓
number assignment
    ↓
Agent
    ↓
runtime
```

The current project does not treat WhatsApp as already implemented.

It is part of the future channel roadmap.

---

# 43. Deployment Lifecycle

Deployments should be treated as a state machine, not a button.

Conceptual flow:

```text
Agent configuration
    ↓
readiness evaluation
    ↓
selected revision
    ↓
deploy
    ↓
immutable Deployment
    ↓
Runtime Contract
    ↓
runtime admission
    ↓
healthy/active
```

The deployment UI must distinguish states such as:

```text
draft
pending
deploying
active
failed
stopped
```

Exact states should follow the backend contract.

---

# 44. Deployment Safety Rules

Important deployment guarantees:

### One intent → one deployment action

Repeated clicks should not accidentally create multiple deployments.

### Deployment uses an exact revision

The deployment must remember which revision it represents.

### Invalid transitions are rejected

For example, a stopped deployment should not silently be treated as active.

### Undeploy is explicit

Stopping a deployment should not destroy revision history.

### Rollback is revision-based

Rollback selects a prior known-good revision.

### Runtime health matters

"POST /deploy returned 200" is not enough.

The runtime must actually admit the deployment and become healthy.

---

# 45. Calls / Transcripts / Recordings / Outcomes

These are not supposed to be independent fake dashboard pages.

They are consequences of the real runtime.

The intended production chain is:

```text
Live call
    ↓
Call record
    ↓
Transcript
    ↓
Recording
    ↓
Outcome
    ↓
Usage
    ↓
Analytics
    ↓
Operational logs
```

A deployed Agent should generate the operational data automatically.

---

# 46. Observability

The platform needs visibility across:

```text
Agent
Revision
Deployment
Runtime
Provider
Call
Tool execution
Knowledge retrieval
Usage
Errors
```

Logs should be useful for debugging the entire path:

```text
customer action
    ↓
API
    ↓
Control Plane
    ↓
revision/deployment
    ↓
runtime contract
    ↓
runtime
    ↓
provider/tool
    ↓
result
```

This is especially important for customer support and production incident analysis.

---

# 47. Analytics

There are two levels of analytics.

## Agent-level analytics

Examples:

```text
calls
success/failure
duration
conversion/outcome
tool use
knowledge use
usage
```

## Organization-level analytics

Examples:

```text
all Agents
all calls
organization usage
cost
business performance
```

The UI must preserve that scope distinction.

---

# 48. Usage / Metering

Usage should be derived from actual runtime events.

It should eventually account for things such as:

```text
runtime duration
provider usage
tokens
audio
tool execution
storage
other billable operations
```

The project's runtime already exposes telemetry including provider-side token information.

However, the customer-facing Usage system is still part of the remaining completion work.

---

# 49. Commercial Layer

A production SaaS needs:

```text
Subscription
Plans
Limits
Usage
Billing
Invoices
Entitlements
```

These are organization-scoped business objects.

Commercial UI is planned after the core Agent workflow is stable.

---

# 50. Recommended Repository Organization

The project already contains these important areas.

Representative verified paths:

```text
src/
├── api/
│   ├── router.ts
│   └── ...
│
├── auth/
│   └── ...
│
├── control-plane/
│   ├── agents/
│   ├── knowledge/
│   └── ...
│
├── db/
│   └── postgres/
│       └── migrations/
│
├── runtime/
│   ├── agents/
│   ├── deployments/
│   ├── language/
│   └── ...
│
├── experience/
├── public/
└── ...
│
├── apps/
│   └── saas-app/
│       ├── src/
│       │   ├── pages/
│       │   │   └── agents/
│       │   ├── types/
│       │   ├── ...
│       │   └── styles/
│       └── package.json
│
└── tests/
    └── runtime/
        └── integration/
```

The exact repository may contain additional legacy/runtime files. New work should preserve the existing protected runtime boundaries rather than rewriting them unnecessarily.

---

# 51. SaaS App #2

The SaaS frontend is:

```text
apps/saas-app/
```

It is a React/Vite/TypeScript application.

The current package stack includes:

```text
React
React DOM
React Router
Vite
TypeScript
Lucide
Motion
```

Its purpose is the new customer-facing SaaS surface.

Important pages include:

```text
OverviewPage
BehaviorPage
VoiceLanguagePage
KnowledgePage
ToolsPage
TestingPage
PhoneNumbersPage
DeploymentsPage
SettingsPage
CallsPage
TranscriptsPage
RecordingsPage
UsagePage
...
```

---

# 52. Frontend ↔ Backend Pattern

The intended pattern is:

```text
React page
    ↓
shared API client
    ↓
authenticated HTTP request
    ↓
Express API router
    ↓
authentication middleware
    ↓
organization authorization
    ↓
Control Plane service
    ↓
PostgreSQL
    ↓
JSON response
    ↓
React state
    ↓
UI
```

No customer-facing control should be fake.

A visual switch is not considered implemented unless the change reaches the backend and the backend state is actually used by the runtime or business system.

---

# 53. API Layer

The Express/API layer acts as the HTTP boundary.

Recent concrete route areas include:

```text
/api/knowledge
/api/agents
/api/phone-numbers
...
```

The central API router registers domain routers.

The API layer should remain thin where possible:

```text
HTTP parsing
    ↓
authentication
    ↓
authorization
    ↓
service call
    ↓
response
```

Business logic belongs in services/domain modules rather than large route handlers.

---

# 54. Control Plane Service Pattern

The preferred domain pattern is:

```text
API Router
    ↓
Control Plane Service
    ↓
Database
```

For example:

```text
Knowledge Router
    ↓
knowledge service
    ↓
knowledge_bases
knowledge_sources
knowledge_documents
```

This makes business rules testable independently of HTTP.

---

# 55. Migrations

Database changes are represented as ordered migration files.

Example:

```text
047_create_knowledge_foundation.sql
```

The migration creates the Knowledge foundation tables.

Migrations should be:

- explicit
- versioned
- reviewable
- reproducible
- included in source control

Tests should not be ignored.

SQL migrations should not be ignored.

Source code should not be ignored.

---

# 56. Testing Strategy

The project's engineering model is:

```text
Component
    ↓
Unit Test
    ↓
Next Component
    ↓
Integration Test
    ↓
Runtime Integration
    ↓
Browser E2E
    ↓
Production-like verification
```

There are three major levels.

## Unit tests

Pure deterministic behavior:

```text
validation
mapping
state transitions
contract building
```

## Integration tests

Real service/database interactions:

```text
Agent revision
Knowledge
Deployment resolver
Voice preview
API tenant isolation
```

## E2E tests

Full customer path:

```text
Browser
    ↓
API
    ↓
PostgreSQL
    ↓
revision
    ↓
deployment
    ↓
runtime contract
    ↓
runtime
    ↓
Gemini
    ↓
browser
```

---

# 57. Current Verification Discipline

The working rule for every new feature is:

```text
Understand existing backend
        ↓
Implement one vertical
        ↓
Real API
        ↓
Real UI
        ↓
Integration test
        ↓
Typecheck
        ↓
Build
        ↓
Start actual server
        ↓
Perform real action
        ↓
Inspect server-side state/logs
        ↓
Verify corresponding UI state
        ↓
Run full flow
        ↓
Only then mark complete
```

This exists because:

> Compiling code is not the same thing as implementing a product feature.

---

# 58. Local Development

The repository is a Node/TypeScript project with a separate SaaS App #2 frontend.

Typical root checks used during development include:

```bash
npx tsc --noEmit
git diff --check
```

For the SaaS application:

```bash
cd apps/saas-app
npm run lint
npm run build
```

The current App #2 package defines:

```bash
npm run dev
npm run build
npm run lint
```

For Vitest-based integration tests:

```bash
npx vitest run <test-file>
```

Use the project's actual environment variables and infrastructure configuration for:

- PostgreSQL
- Keycloak
- Gemini
- runtime endpoints
- object storage / other supporting services

Do not commit real secrets.

---

# 59. Environment / Secrets Policy

The project should keep machine/local secrets out of Git.

Typical local-only values include:

```text
.env
.env.*
API keys
database credentials
Keycloak credentials
private certificates
provider secrets
local runtime state
```

Use safe examples/templates such as:

```text
.env.example
.env.template
```

where appropriate.

The `.gitignore` is intended as a **repository-specific house-rules file**.

It should prevent accidental commits of:

- dependencies
- build output
- environment secrets
- logs
- coverage/test reports
- local databases
- generated runtime data
- OS/editor files
- caches/temp files

It should **not** ignore project tests, migrations, source code, or documentation.

---

# 60. Git / Checkpoint Discipline

The project has been developed with checkpoint commits.

A useful checkpoint looks like:

```text
implementation
    ↓
tests
    ↓
typecheck
    ↓
build
    ↓
git diff --check
    ↓
review
    ↓
commit
```

This allows risky cleanup or frontend changes without losing a known-good backend foundation.

---

# 61. Important Verified Knowledge Implementation Details

The Knowledge foundation currently contains:

```text
src/control-plane/knowledge/types.ts
src/control-plane/knowledge/service.ts
src/db/postgres/migrations/047_create_knowledge_foundation.sql
tests/runtime/integration/commercial-knowledge-foundation.test.ts
tests/runtime/integration/knowledge-api.test.ts
```

The service reads/list documents with organization and knowledge-base scope, for example:

```text
WHERE organization_id = $1
  AND knowledge_base_id = $2
```

Creating a document also checks that the Source belongs to the same:

```text
organization
knowledge base
```

This prevents cross-tenant or cross-KB insertion.

---

# 62. Current Agent IDE Completion Matrix

This is the important project status.

## Core Build

| Area | Status | Reality |
|---|---|---|
| Overview | ✅ | Agent workspace structure exists |
| Behavior | ✅/🟡 | Real persistence + revisions; final runtime E2E still needs certification |
| Voice & Language | 🟡 | Real voice/language backend foundation and UI; final assignment/preview/runtime E2E needs completion |
| Knowledge | 🟡 | Real KB/source/document foundation; ingestion/RAG retrieval not complete |
| Tools & Integrations | 🟡/❌ | Capability architecture exists; customer configuration and real tool E2E still needed |
| Phone Numbers / Channels | 🟡 | Backend foundation/UI work exists; full routing/live-call E2E still needed |
| Testing / Playground | ✅ | Real test execution + authenticated WebSocket + browser audio + live Gemini path proven |
| Deployments | 🟡 | Backend lifecycle foundation exists; full readiness/health/rollback/undeploy E2E still needs certification |

## Operate

| Area | Status |
|---|---|
| Calls | ⏳ |
| Transcripts | ⏳ |
| Recordings | ⏳ |
| Outcomes | ⏳ |
| Analytics | ⏳ |
| Usage | ⏳ |
| Logs | ⏳ |

## Business Operations

| Area | Status |
|---|---|
| Menu | 🟡 architecture/UI |
| Inventory | 🟡 architecture/UI |
| Orders | 🟡 architecture/runtime capability basis |
| Customers | ⏳ |
| Kitchen / Fulfillment | ⏳ |
| Promotions | 🟡 capability basis |
| Automation | ⏳ |
| Business Analytics | ⏳ |

## Organization / Commercial

| Area | Status |
|---|---|
| Team | ⏳ |
| Security | 🟡 backend foundations exist |
| Integrations | ⏳ |
| API | ⏳ |
| Billing | ⏳ |
| Plans / Entitlements | ⏳ |
| Usage limits | ⏳ |
| Managed workspace | ⏳ |

---

# 63. What Is Already Strong

The strongest parts of the current platform are the architectural boundaries.

### Strong foundation

```text
Keycloak authentication
        ↓
tenant-aware Control Plane
        ↓
Agent revisions
        ↓
Deployment snapshot
        ↓
Runtime Contract
        ↓
Runtime adapter
        ↓
live Gemini runtime
```

### Strong runtime benchmark

The Playground has demonstrated a real:

```text
browser → WebSocket → runtime → Gemini → WebSocket → browser
```

voice session.

### Strong revision semantics

Agent configuration is being moved through real revision creation instead of treating the Agent row as the only state.

### Strong tenant isolation direction

Knowledge and other Control Plane operations are being explicitly scoped to organization identity.

### Strong provider abstraction

The platform is not intentionally tying the Agent Type itself to Gemini.

---

# 64. What Is Still Missing

The biggest remaining work is not the shell of the product.

It is the **deep end-to-end connection between each UI domain and real runtime/business behavior**.

## Knowledge

Still required:

```text
real upload/URL ingestion
text extraction
processing workers
chunking
embeddings
vector retrieval
Agent context selection
runtime retrieval
Playground proof
```

## Tools

Still required:

```text
integration configuration
credential handling
connection health
tool permissions
runtime execution
business-state mutation
tool test UI
```

## Channels

Still required:

```text
complete phone routing
provider verification
inbound call E2E
SIP integration
channel health
revision-correct runtime routing
```

## Deployments

Still required:

```text
readiness gate
runtime health
deployment state machine certification
undeploy
rollback
stale revision handling
failure recovery
```

## Operations

Still required:

```text
calls
transcripts
recordings
outcomes
usage
logs
analytics
```

## Business Operations

Still required:

```text
real menu
real inventory
real customers
real orders
real fulfillment
real promotions
real automation
```

---

# 65. The Final Customer Journey

The product should eventually support this complete journey:

```text
LOGIN
  ↓
ORGANIZATION
  ↓
CREATE AGENT
  ↓
CHOOSE AGENT TYPE
  ↓
CONFIGURE BEHAVIOR
  ↓
CONFIGURE VOICE & LANGUAGE
  ↓
ADD KNOWLEDGE
  ↓
ENABLE TOOLS
  ↓
CONNECT CHANNEL
  ↓
READINESS CHECK
  ↓
TEST IN PLAYGROUND
  ↓
DEPLOY
  ↓
RUNTIME HEALTH
  ↓
REAL CUSTOMER CALL
  ↓
TOOL ACTIONS
  ↓
BUSINESS STATE CHANGES
  ↓
CALL RECORD
  ↓
TRANSCRIPT
  ↓
RECORDING
  ↓
OUTCOME
  ↓
USAGE
  ↓
ANALYTICS
```

That is the actual definition of the product.

---

# 66. Completion Criteria

A feature is **not complete** merely because:

```text
the page looks finished
```

or:

```text
the API returns 200
```

or:

```text
TypeScript compiles
```

A feature is complete when a real customer can use it from start to finish and the promised result is produced.

Examples:

### Behavior

```text
change greeting
→ save
→ revision created
→ Playground
→ Agent uses new greeting
```

### Knowledge

```text
create KB
→ add document
→ process
→ attach
→ ask question
→ correct answer comes from document
```

### Tools

```text
enable tool
→ configure
→ call Agent
→ tool executes
→ backend/business state changes
```

### Phone

```text
connect number
→ assign
→ deploy
→ call number
→ correct Agent answers
```

### Deployment

```text
deploy revision 18
→ runtime uses revision 18
→ edit Agent
→ revision 19
→ deployment remains revision 18
→ rollback
→ revision 18 becomes active again
```

---

# 67. Golden Rule for Future Development

The project should continue one vertical at a time.

```text
DO NOT:
    add fake screens
    bypass backend
    trust frontend authorization
    silently mutate running deployments
    rewrite the protected runtime unnecessarily
    mark features complete because they compile

DO:
    understand existing backend
    reuse existing domain services
    keep tenant boundaries
    create explicit revisions
    build runtime contracts
    test integration boundaries
    inspect real server/database state
    run live runtime tests
    verify browser behavior
```

---

# 68. Recommended Implementation Order From Here

The recommended order is:

```text
1. Finish Knowledge
      ↓
2. Finish Tools & Integrations
      ↓
3. Finish Phone Numbers / Channels
      ↓
4. Finish Deployment readiness + lifecycle
      ↓
5. Certify full Testing benchmark
      ↓
6. Calls
      ↓
7. Transcripts
      ↓
8. Recordings
      ↓
9. Outcomes
      ↓
10. Analytics
      ↓
11. Usage
      ↓
12. Logs
      ↓
13. Business Operations
      ↓
14. Organization / Team / Security
      ↓
15. Commercial / Billing
      ↓
16. Production hardening
```

The practical rule remains:

```text
one vertical
    ↓
real API
    ↓
real DB/runtime
    ↓
integration test
    ↓
live server verification
    ↓
E2E acceptance
    ↓
next vertical
```

---

# 69. Production Hardening Phase

After feature completeness, production hardening should cover:

```text
rate limiting
request validation
CSRF / browser security where applicable
secure secret storage
token/session lifecycle
WebSocket hardening
provider timeout handling
retry strategy
idempotency
job queues
background workers
observability
structured logs
metrics
alerts
audit logs
backup/restore
database migration safety
failure recovery
rollback
health checks
readiness checks
tenant isolation testing
load testing
concurrency testing
cost controls
data retention
privacy controls
```

---

# 70. Long-Term Runtime Strategy

The architecture is designed so that the current Gemini implementation can be replaced or supplemented later.

Target evolution:

```text
TODAY

Agent
  ↓
restaurant_order:v1
  ↓
voice_ordering_v1
  ↓
Gemini Live
```

LATER

```text
Agent
  ↓
restaurant_order:v1
  ↓
voice_ordering_v1
  ↓
Devetroon Runtime V2
  ├── Devetroon STT
  ├── Devetroon Language Gateway
  ├── Devetroon LLM
  └── Devetroon TTS
```

The customer-facing Agent model should remain stable while runtime infrastructure evolves.

---

# 71. Enterprise / Managed Workspace Direction

A future managed/enterprise mode can use the same Agent IDE rather than building a second product UI.

Concept:

```text
Private customer URL
        ↓
authenticated session
        ↓
same Agent IDE
        ↓
Devetroon-managed:
    phone
    WhatsApp
    integrations
    deployment
    operations
```

The private URL itself is not a security boundary.

It still requires proper authentication and session control.

---

# 72. Future Multi-Channel Direction

The Agent should become channel-independent at the Control Plane level:

```text
Agent
  ├── Phone
  ├── SIP
  ├── WhatsApp
  ├── Web
  └── future channels
```

Each channel resolves into the same identity chain:

```text
Organization
    ↓
Agent
    ↓
Revision
    ↓
Deployment
    ↓
Runtime Contract
    ↓
Runtime
```

Only the transport/channel adapter should differ.

---

# 73. Reference Runtime Flow — Production Call

The complete target production call path is:

```text
Customer
   │
   ▼
Phone / SIP / WhatsApp / Web
   │
   ▼
Channel Provider
   │
   ▼
Ingress / Webhook / WebSocket
   │
   ▼
Organization + Agent + Deployment Resolution
   │
   ▼
Immutable Revision
   │
   ▼
Runtime Contract
   │
   ▼
Contract Validation / Runtime Admission
   │
   ▼
Runtime Agent
   │
   ├── Language Gateway
   ├── Knowledge Retrieval
   ├── Capabilities
   └── Business Context
   │
   ▼
Runtime Provider
   │
   ▼
STT / LLM / TTS
   │
   ▼
Agent Response
   │
   ▼
Customer
```

Meanwhile:

```text
Call
 ├── transcript
 ├── recording
 ├── tool events
 ├── outcome
 ├── usage
 └── logs
```

---

# 74. Reference Runtime Flow — Playground

The current development/test path is:

```text
Agent IDE
    ↓
revision selection
    ↓
POST test execution
    ↓
test execution record
    ↓
authenticated WebSocket
    ↓
test runtime resolver
    ↓
Runtime Agent
    ↓
Gemini Live
    ↓
audio/transcripts/events
    ↓
browser
```

The Playground is the benchmark for proving the real runtime connection before the Agent is used in production channels.

---

# 75. What The README Should Be Used For

This README is the system-level map of the project.

It should be kept updated whenever:

- architecture changes
- a new Agent Type is introduced
- a runtime contract changes
- a new Control Plane domain is added
- a new channel is added
- a new migration changes domain state
- a major Agent IDE vertical becomes complete
- a production boundary changes

It should not become a history dump of every individual command.

For detailed implementation history, tests, and one-off migration decisions, keep separate technical docs and commits.

---

# 76. Canonical Engineering Principle

The most important principle of the entire project is:

```text
CUSTOMER INTENT
    ↓
REAL UI
    ↓
REAL API
    ↓
REAL CONTROL PLANE
    ↓
PERSISTENT STATE
    ↓
REVISION
    ↓
DEPLOYMENT
    ↓
RUNTIME CONTRACT
    ↓
REAL RUNTIME
    ↓
REAL BUSINESS / CUSTOMER RESULT
```

If a feature cannot travel through this chain, it is not finished.

---

# 77. Current Project Checkpoint

At the current project checkpoint:

```text
SaaS App #2
    ↓
Agent IDE
    ↓
core shell established
    ↓
Behavior real
    ↓
Voice foundation real
    ↓
Knowledge foundation real
    ↓
Testing / live Playground proven
    ↓
runtime contract/revision architecture established
    ↓
Tools / Channels / Deployment deep E2E still in progress
    ↓
RAG retrieval still unfinished
    ↓
Operate + Business Operations + Commercial still to be completed
```

The current work is therefore **not a finished SaaS product yet**.

The architecture, runtime bridge, revision/deployment model, authentication/tenant direction, and live test path provide the backbone required to finish it correctly.

---

# 78. Final Definition of Done

The project is truly production-ready when this statement becomes true:

> A new customer can log in, create an Agent, configure its behavior, language, voice, knowledge, tools, and channels; test the real runtime; deploy one exact revision; receive real customer interactions; execute real business actions; and inspect the resulting calls, transcripts, recordings, outcomes, usage, analytics, and logs — all while tenant isolation, authorization, revision immutability, deployment correctness, and runtime safety are enforced by the backend.

Until that end-to-end customer journey works, the project should be treated as **in active implementation**, not "done."

---

## Useful Reference Paths

```text
apps/saas-app/
src/api/
src/auth/
src/control-plane/
src/runtime/
src/db/postgres/migrations/
tests/runtime/integration/
```

Important existing implementation/reference files include:

```text
src/control-plane/knowledge/types.ts
src/control-plane/knowledge/service.ts
src/db/postgres/migrations/047_create_knowledge_foundation.sql

src/runtime/agents/adapter.ts
src/runtime/agents/test-adapter.ts

src/runtime/deployments/runtime-resolver.ts
src/runtime/deployments/test-runtime-resolver.ts

tests/runtime/integration/commercial-knowledge-foundation.test.ts
tests/runtime/integration/knowledge-api.test.ts
tests/runtime/integration/runtime-deployment-resolver.test.ts
tests/runtime/integration/voice-preview-runtime-service.test.ts

apps/saas-app/src/pages/agents/BehaviorPage.tsx
apps/saas-app/src/pages/agents/VoiceLanguagePage.tsx
apps/saas-app/src/pages/agents/KnowledgePage.tsx
apps/saas-app/src/pages/agents/ToolsPage.tsx
apps/saas-app/src/pages/agents/TestingPage.tsx
apps/saas-app/src/pages/agents/PhoneNumbersPage.tsx
apps/saas-app/src/pages/agents/DeploymentsPage.tsx
```

---

# 79. Final Note

This README intentionally documents both:

1. **what has already been implemented/proven**, and
2. **what the architecture requires before the product can be called complete**.

That distinction is intentional.

A production system is only as strong as the complete chain between customer action, backend state, runtime execution, and observable result.
