# Conversation Dashboard — Architecture, Data Requirements, and API Specification
This document contains:

1. Step 1 — Data Requirements Specification  
2. Step 2 — API Endpoint Specification (Ultra Detailed)  
3. Developer tracking checklists  

This file acts as the single source of truth for backend and frontend integration.

---

# ============================================================
# STEP 1 — DATA REQUIREMENTS SPECIFICATION
# ============================================================

This section defines all data needed for each page of the Conversation Dashboard.  
Used to plan SQL queries and API endpoints.

Once each block is implemented, mark it as:
- [x] done  
- [ ] not done  

---

# 1. Homepage Dashboard (`/`)
High level overview of global system activity.

## Data Needed
### KPIs
- [ ] Total conversations
- [ ] Total customers
- [ ] Total organizations
- [ ] Most common flag

### Graphs
- [ ] Conversation volume over time  
  Data: count conversations grouped by day or week.

- [ ] Sentiment distribution  
  Data: count sentiment_label grouped by value.

- [ ] Flag frequency  
  Data: unnest flags_detected and count each one.

- [ ] Product mentions  
  Data: unnest products_detected and count each one.

- [ ] Top organizations  
  Data: organizations sorted by conversation_count.

- [ ] Top customers  
  Data: customers sorted by conversation_count.

---

# 2. Conversations Page (`/conversations`)
Search and filter across all conversations.

## Data Needed
- [ ] Search by text (conversation ID, customer name, org name)
- [ ] Filter by date range
- [ ] Filter by organization
- [ ] Filter by customer
- [ ] Filter by flags
- [ ] Filter by sentiment
- [ ] Filter by products

### Table data
Each conversation:
- [ ] ID
- [ ] Customer
- [ ] Organizations
- [ ] Sentiment
- [ ] Flags
- [ ] Created at
- [ ] Last closed at

---

# 3. Customers Search (`/customers`)

## Data Needed
- [ ] Fuzzy search customers by name or email
- [ ] Return customer list (id, name, email)

---

# 4. Customer Detail Page (`/customers/{id}`)

## Customer Profile
- [ ] Customer name
- [ ] Email
- [ ] Organization IDs associated with this customer
- [ ] Customer created_at

## KPIs
- [ ] Total conversations from this customer
- [ ] Last closed conversation timestamp
- [ ] Number of organizations they belong to

## Graphs
- [ ] Conversation timeline (by day or month)
- [ ] Sentiment distribution
- [ ] Flag frequency
- [ ] Product mentions

## Conversation list
- [ ] ID
- [ ] Sentiment
- [ ] Flags
- [ ] Created at
- [ ] Last closed at

---

# 5. Organizations Search (`/organizations`)

## Data Needed
- [ ] Fuzzy search orgs by name
- [ ] Return org ID and name

---

# 6. Organization Detail Page (`/organizations/{id}`)

## Profile
- [ ] Org name
- [ ] Created at

## KPIs
- [ ] Total conversations
- [ ] Closed conversations
- [ ] Unique customers
- [ ] Last closed at

## Graphs
- [ ] Conversation volume over time
- [ ] Sentiment distribution
- [ ] Flag frequency
- [ ] Product mentions

## Top customers in this org
- [ ] Customer name
- [ ] Conversation count
- [ ] Flags triggered

## Conversation list
- [ ] ID
- [ ] Customer
- [ ] Sentiment
- [ ] Flags
- [ ] Created at
- [ ] Last closed at

---

# 7. Trends Page (`/trends`)

## Inputs
- [ ] Select organizations (multi)
- [ ] Select customers (multi)
- [ ] Date range
- [ ] Flags filter
- [ ] Product filter

## Graphs
### Sentiment Comparison
- [ ] Sentiment breakdown per selected entity

### Flags Comparison
- [ ] Flag frequency per selected entity

### Product Comparison
- [ ] Product mention comparison per selected entity

---

# Notes:
When Step 1 is complete, move to Step 2.

---

# ============================================================
# STEP 2 — API ENDPOINT SPECIFICATION (ULTRA DETAILED)
# ============================================================

Architecture: Hybrid REST

Endpoints:

/api/dashboard
/api/conversations
/api/customers/search
/api/customers/[id]
/api/organizations/search
/api/organizations/[id]
/api/trends

Pagination format:

```json
{
  "data": [],
  "pagination": {
    "page": 1,
    "pageSize": 25,
    "total": 200
  }
}
```

Error format:
```json
{
  "error": true,
  "message": "Invalid request",
  "details": {}
}
```

1. GET /api/dashboard
Query Parameters
name	type	required
startDate	string	no
endDate	string	no
orgId	string	no
flags	string	no
products	string	no
sentiment	string	no
Response
interface DashboardResponse {
  kpis: {
    totalConversations: number
    totalCustomers: number
    totalOrganizations: number
    mostCommonFlag: string | null
  }
  conversationVolume: Array<{ date: string; count: number }>
  sentimentDistribution: { positive: number; neutral: number; negative: number }
  flagFrequency: Array<{ flag: string; count: number }>
  productMentions: Array<{ product: string; count: number }>
  topOrganizations: Array<{ orgId: string; name: string | null; conversationCount: number }>
  topCustomers: Array<{ customerId: string; name: string | null; conversationCount: number }>
}

2. GET /api/conversations
Query Parameters
name	type
search	string
orgId	string
customerId	string
flags	string
sentiment	string
products	string
startDate	string
endDate	string
page	number
pageSize	number
Response
interface ConversationListItem {
  id: string
  customerId: string
  customerName: string | null
  organizations: string[]
  sentiment: string | null
  flags: string[]
  createdAt: string
  lastClosedAt: string | null
}

interface ConversationListResponse {
  data: ConversationListItem[]
  pagination: { page: number; pageSize: number; total: number }
}

3. GET /api/customers/search
Query Params
name	type
q	string
Response
interface CustomerSearchResult {
  id: string
  name: string | null
  email: string | null
}

4. GET /api/customers/[id]
Response
interface CustomerDetailResponse {
  profile: {
    id: string
    name: string | null
    email: string | null
    organizations: string[]
    createdAt: string
  }

  kpis: {
    totalConversations: number
    lastClosedAt: string | null
    orgCount: number
  }

  conversationTimeline: Array<{ date: string; count: number }>

  sentimentDistribution: {
    positive: number
    neutral: number
    negative: number
  }

  flagFrequency: Array<{ flag: string; count: number }>
  productMentions: Array<{ product: string; count: number }>

  conversations: Array<{
    id: string
    sentiment: string | null
    flags: string[]
    createdAt: string
    lastClosedAt: string | null
  }>
}

5. GET /api/organizations/search
Query Params
name	type
q	string
Response
interface OrganizationSearchResult {
  id: string
  name: string | null
}

6. GET /api/organizations/[id]
Response
interface OrganizationDetailResponse {
  profile: {
    id: string
    name: string | null
    createdAt: string
  }

  kpis: {
    totalConversations: number
    closedConversations: number
    uniqueCustomers: number
    lastClosedAt: string | null
  }

  conversationVolume: Array<{ date: string; count: number }>

  sentimentDistribution: { positive: number; neutral: number; negative: number }

  flagFrequency: Array<{ flag: string; count: number }>

  productMentions: Array<{ product: string; count: number }>

  topCustomers: Array<{
    customerId: string
    name: string | null
    conversations: number
    flags: string[]
  }>

  conversations: Array<{
    id: string
    customerId: string
    customerName: string | null
    sentiment: string | null
    flags: string[]
    createdAt: string
    lastClosedAt: string | null
  }>
}

7. GET /api/trends
Query Params
name	type
orgIds	string
customerIds	string
startDate	string
endDate	string
flags	string
products	string
Response
interface TrendsResponse {
  sentiment: Array<{
    entityId: string
    entityType: "org" | "customer"
    positive: number
    neutral: number
    negative: number
  }>
  flags: Array<{
    entityId: string
    entityType: "org" | "customer"
    flag: string
    count: number
  }>
  products: Array<{
    entityId: string
    entityType: "org" | "customer"
    product: string
    count: number
  }>
}

Tracking Status for Endpoints

Once designed:

[d] /api/dashboard

[d] /api/conversations

[d] /api/customers/

[d] /api/customers/{id}

[d] /api/organizations/search

[d] /api/organizations/{id}

[d] /api/trends
