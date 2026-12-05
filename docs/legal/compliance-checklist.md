# Compliance checklist before selling to schools (for review by a New Zealand lawyer)

Drafted 5 December 2026 by Claude for Parminder Singh. **This is not legal advice.** It is a list of what exists, what is missing, and the questions to take to a lawyer and an accountant. © 2026 Parminder Singh. All rights reserved.

Legend: ✅ in place · 🟡 partly · ❌ missing · ⚖️ needs a lawyer or accountant

## 1. Privacy (Privacy Act 2020, student data)

| Item | Status | Where / next step |
|---|---|---|
| Privacy statement written for schools and students | 🟡 draft | `docs/privacy/2026-12-05-privacy-statement-draft.md` ⚖️ needs review, then publish on the site |
| Collect the least data: no student emails, no real names needed (display name only), no photos, camera frames never leave the device | ✅ | class server design; privacy draft section 3 |
| Owner sees counts only, never student names | ✅ | owner page 4.38 |
| Keys and PINs stored only as hashes; rate limits on sign-in | ✅ | `docs/security/crypto-inventory.md`, security pass 5 Dec |
| A school can delete a student's data; a teacher can remove a student from a class | ✅ | 4.39: school admin page "Delete a student's data"; teacher "Remove from this class". Deleting a whole class: built in 4.42 (teacher for own classes, school admin for any class; the class name typed again to confirm). |
| Automatic deletion after a set time (for example, a student unused for 18 months) | ❌ | **Build before real students**; the time is a policy choice ⚖️ |
| A school leaving: all its data deleted within 30 days | 🟡 | promised in the draft; needs an owner button and a written process |
| Data stored overseas (Cloudflare) said plainly in the privacy statement | 🟡 | draft section 4 ⚖️ confirm wording (cross-border disclosure, IPP 12) |
| Privacy breach plan: who decides, how fast, notify the Privacy Commissioner and the affected schools if serious harm is likely | ❌ | write a one-page plan ⚖️ |
| A named privacy officer (Parminder) | ❌ | add to the privacy statement |

## 2. Security assurance for schools

| Item | Status | Next step |
|---|---|---|
| Security reviews of the class server and pages | ✅ | `docs/security/2026-12-05-security-pass.md` |
| Post-quantum readiness | 🟡 | crypto inventory; check GitHub Pages TLS |
| **Safer Technologies 4 Schools (ST4S)**: the privacy and security assessment the NZ Ministry of Education uses with Education Services Australia | ❌ | Do the free ST4S Readiness Check (st4s.edu.au) before approaching schools; contact digital.services@education.govt.nz for NZ prioritisation |
| Two-factor sign-in for the owner and school admins | ❌ | plan for a later version |

## 3. Selling (contracts, consumer law, tax)

| Item | Status | Next step |
|---|---|---|
| Terms of use (students, teachers) | ❌ | ⚖️ draft with a lawyer |
| School agreement: what is supplied, price, term, data, liability limit, ending | ❌ | ⚖️ a lawyer drafts; Claude can prepare a plain first draft for the lawyer to fix |
| Consumer Guarantees Act and Fair Trading Act: what can and cannot be limited when selling to schools | ⚖️ | ask the lawyer |
| Honest marketing: demo schools and numbers are never shown as real customers or results | ✅ rule | demo codes start with DEMO and live only on the staging server; keep it that way in every screenshot and post |
| Prices typed without GST, shown with GST 15% | ✅ | owner page 4.38 |
| GST registration once sales pass, or are expected to pass, NZ$60,000 in 12 months | ⚖️ | accountant |
| Business structure (sole trader or company) and insurance (professional indemnity, public liability, cyber) | ⚖️ | accountant, lawyer, broker quotes |

## 4. Teaching resources made with AI

| Item | Status | Next step |
|---|---|---|
| Safety rules built into every story lab (under 12 V, a resistor on every LED, no motor on a pin, unsafe faults never planted) | ✅ | skills story-lab-html, saboteur-fault-cards, resource-release-check |
| A human has read the safety sections | ❌ | reading list `docs/legal/reading-list.md` (safety first) |
| "Check before use" note on every shared resource | 🟡 | add to lab footers and printouts |
| Copyright: only original characters and pictures; code libraries MIT, BSD, ISC, Apache-2.0 or CC0 | ✅ rule | keep the licence list in the README up to date |
| Licence for others using the resources: "All rights reserved" (his decision, 5 Dec) | ✅ | footers |
| Disclosure that resources were drafted with AI help and checked by a teacher | ❌ | ⚖️ decide wording; many schools now ask |

## 5. Questions to take to the lawyer (print this)

1. Is our privacy statement enough for the Privacy Act 2020 for school students, including storage on Cloudflare overseas?
2. What should the school agreement say about liability, and how much can it be limited?
3. Do the Consumer Guarantees Act guarantees apply when a school buys this, and can we contract out?
4. What wording protects me when other teachers use my teaching resources (safety, accuracy, adaptation)?
5. Sole trader or company for this business, given the risk?
6. What insurance should I hold before the first paying school?
