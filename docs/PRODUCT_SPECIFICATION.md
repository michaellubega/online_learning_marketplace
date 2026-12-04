# Product Specification

Multi-lecturer marketplace for live online education, initially serving Uganda.

## Decisions
- Commission: 10%
- Lecturer verification: manual administrator approval
- Lecturer payouts: manual withdrawal requests and finance approval
- Recordings: optional and lecturer-controlled
- Platform: responsive web first; mobile app later
- Payments: MTN MoMo and Airtel Money
- Meetings: Zoom and Google Meet
- Purchase models: individual session, complete course and subscription
- Currency: UGX initially

## Critical principle
Payment is verified server-to-server. A verified payment activates an entitlement. Only the backend may retrieve private meeting links after checking that entitlement.
