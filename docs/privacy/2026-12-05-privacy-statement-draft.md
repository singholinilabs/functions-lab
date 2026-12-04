# Function Machines: privacy statement (DRAFT for school review)

Draft of 5 December 2026. Not yet in force. Written to match what the app and the class server actually do on this date. It must be checked by the school (and, if the school wishes, a lawyer) against the Privacy Act 2020 and the school's own policies before any student uses a class account. This draft is not legal advice.

Placeholders to fill in: [contact email], [school name], [date in force].

---

## The short version (for students)

- Your camera and microphone stay on your device. Nothing you show the camera or say is sent anywhere.
- To join your class you type your school code, your school student ID and a PIN from your teacher. We never ask for your email, address, phone or full name.
- Your teacher sees which chapters you have finished and when you last signed in. That helps them help you.
- A build log is only sent if you press the button to send it.
- Signing out removes your class sign-in from the device. Use it on shared school laptops.
- Nothing is sold, and there are no ads.

---

## 1. Who we are

Function Machines (the Studio and the story labs) is made by Parminder Singh, trading as Singholini Labs, in Aotearoa New Zealand. Contact: [contact email].

For class accounts, the school decides who has an account and which classes they are in. The school is responsible for its students' information under the Privacy Act 2020; Singholini Labs stores and processes it for the school, only to run Function Machines.

## 2. What is collected, and why

### Without signing in
- The Studio and labs work on the device. Progress in the labs is saved in the browser on that device only.
- Camera and microphone: hand, face and body tracking and the offline voice commands run on the device. No camera picture, video or sound is sent or stored by us.
- On the public website, after the person accepts the agreement screen, the app sends usage and bug reports to our usage service: a random device code, a session code, the app version, the website address, the kind of event (for example "page opened" or an error message from the app) and small details about it (up to 2000 characters). These are used to find bugs and see which parts are used. Repeated bugs may become a private item in our code issue tracker.
- "Ask AI" in the Doctor panel: if this is switched on and the person presses it, the description of the app problem is sent through our relay to an AI service to suggest a fix. It contains app error text, not personal details.

### With a class account (students)
| Information | Why | Who can see it |
|---|---|---|
| School code and school student ID | to sign in and keep each school separate | the student's teachers and school admin |
| Display name (optional: set by the school, or typed by the student when asking to join; for example first name and initial) | so teachers recognise students | the student's teachers |
| PIN | to sign in | nobody: stored only as a scrambled one-way hash |
| Sign-in sessions (one per device, 14 days) | to stay signed in | nobody: stored only as a hash |
| Last sign-in time | so teachers can see who is active | teachers, school admin (as a count) |
| Chapters finished (term, chapter, time) | so teachers see progress | the student's teachers; counts for the school admin and owner |
| Build logs (only when the student presses send, up to 2000 characters) | to share work with the teacher | the student's teachers |
| Usage events (event names, term and chapter, device type: phone, tablet or desktop, app version) | to improve lessons | counts only for the school admin and owner |
| Terms the teacher opened for the class | so students see the right lessons | the class |

### Teachers and school admins
Teacher name (as students know them), when they last used the portal, and the school's name, code and staff contact email. Keys are stored only as hashes.

### Security records
To stop PIN guessing we keep short-lived counters linked to a scrambled (hashed) network address; they are cleared within about 2 days. An activity record notes actions such as "teacher added" or "class made" by internal numbers, not names.

## 3. What we never collect
Student email addresses, home addresses, phone numbers, dates of birth, photos, video, audio, or location. We do not sell information, show ads, or build profiles for marketing.

## 4. Where it is stored
The class server and its database run on Cloudflare (Cloudflare Workers and D1). The test database is set to the Oceania region; Cloudflare's network may process requests in other countries. The usage service also runs on Cloudflare. The code is hosted on GitHub.

## 5. How long it is kept
- Sign-in sessions: 14 days, or until the student signs out.
- Security counters: about 2 days.
- Class information, progress and build logs: while the school uses Function Machines. TO BE BUILT before real students: a way for the school to delete a student or a class, and automatic deletion of usage events after 12 months.
- When a school leaves, its information is deleted within 30 days of the school asking (process to be confirmed).

## 6. Keeping it safe
Keys and PINs are stored only as one-way hashes; PINs use a slow hash that resists guessing. Each school's information is kept apart by the database design. Sign-in attempts are limited and accounts lock after repeated wrong PINs. The pages block outside scripts. A security review was done on 5 December 2026 (docs/security/2026-12-05-security-pass.md), including what was not checked.

## 7. Your rights
Under the Privacy Act 2020, students (and their parents or caregivers) can ask to see the information held about them and ask for it to be corrected. Please ask the school first; the school can contact us at [contact email]. If you are not happy with the answer you can complain to the Office of the Privacy Commissioner (privacy.org.nz).

## 8. If something goes wrong
If a privacy breach is likely to cause serious harm, we will tell the school straight away so it can notify the people affected and the Privacy Commissioner, as the Privacy Act 2020 requires.

## 9. Changes
We will tell schools before any change to what is collected. The date this statement came into force: [date in force].

---

## Notes for the reviewer (remove before publishing)
- Checked against the code on 5 December 2026: schema-v2.sql, worker-v2.js, studio-class.ts, the story lab engine's class sync, the collector worker (tools/collector), and the Doctor "Ask AI" relay.
- Gaps that should be closed before real students sign in: student and class deletion for teachers or the school admin; automatic deletion of old usage events; a written process for a school leaving; confirm whether "Ask AI" is switched on in the live collector (AI_URL setting) and name the AI provider if it is.
- Decide whether parents should get a separate letter; the school may already have a template for online tools.

© 2026 Parminder Singh. All rights reserved.
