# Data Requirements Specification
This document defines all data needed for each page of the Conversation Dashboard.  
It is used to plan which SQL queries and API endpoints must be created.

Once each data block is implemented, mark it as:
- [x] done  
- [ ] not done  

This ensures visibility across your development process.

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
Search only.

## Data Needed
- [ ] Fuzzy search customers by name or email
- [ ] Customer ID list returned

---

# 4. Customer Detail Page (`/customers/{id}`)
Analytics scoped to a single customer.

## Customer Profile
- [ ] Customer name
- [ ] Email
- [ ] Organization IDs associated with this customer
- [ ] Customer created_at

## KPIs
- [ ] Total conversations for this customer
- [ ] Last closed conversation timestamp
- [ ] Number of organizations they belong to

## Graphs
- [ ] Conversation timeline (by day or month)
- [ ] Sentiment distribution
- [ ] Flag frequency
- [ ] Product mentions

## List of conversations for this customer
- [ ] ID
- [ ] Sentiment
- [ ] Flags
- [ ] Created at
- [ ] Last closed at

---

# 5. Organizations Search (`/organizations`)
Search only.

## Data Needed
- [ ] Fuzzy search orgs by name
- [ ] Return org ID, name

---

# 6. Organization Detail Page (`/organizations/{id}`)
Analytics scoped to a single organization.

## Organization Profile
- [ ] Org name
- [ ] Created at

## KPIs
- [ ] Total conversations
- [ ] Closed conversations
- [ ] Unique customers in this org
- [ ] Last closed at

## Graphs
- [ ] Conversation volume over time
- [ ] Sentiment distribution
- [ ] Flag frequency
- [ ] Product mentions

## Top customers inside this organization
- [ ] Customer name
- [ ] Conversation count
- [ ] Flags triggered

## List of conversations in this org
- [ ] ID
- [ ] Customer
- [ ] Sentiment
- [ ] Flags
- [ ] Created at
- [ ] Last closed

---

# 7. Trends Page (`/trends`)
Comparison across customers and organizations.

## Selection Inputs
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

### Product Mentions Comparison
- [ ] Product frequency per selected entity

---

# Next Steps After Completing This File
Once all items are defined (not implemented), continue to Step 2.

---

# 8. API Endpoints (Step 2)
This section tracks the status of each backend API route.

Once an endpoint is fully designed, mark it as:
- [d] designed (spec written)
- [s] started (code in progress)
- [x] done (working and tested)

## Endpoints List

### Dashboard
- [ ] /api/dashboard

### Conversations
- [ ] /api/conversations

### Customers
- [ ] /api/customers/search
- [ ] /api/customers/{id}

### Organizations
- [ ] /api/organizations/search
- [ ] /api/organizations/{id}

### Trends
- [ ] /api/trends

---

# Notes:
- Endpoints will be created after full design
- SQL queries will be added in Step 3
- The frontend will consume these APIs in Step 4
