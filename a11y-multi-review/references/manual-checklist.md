# Human sign-off checklist

Items no automated tool or agent can sign off. Put this table in the report
with an owner and a date for each; the audit is not complete until they're done.

| # | Check | WCAG | How | Owner | Result |
|---|---|---|---|---|---|
| 1 | Screen reader pass on key flows (sign-in, main task, a form) with **NVDA + Chrome/Firefox** on Windows | 1.3.1, 4.1.2, 4.1.3 | Complete each flow eyes-off; note anything confusing, unannounced or misread | | |
| 2 | Screen reader pass with **VoiceOver + Safari** on macOS and on iOS | same | Same flows; include the mobile layout | | |
| 3 | Mobile screen reader: **TalkBack + Chrome** on Android | same | Swipe navigation through key flows | | |
| 4 | Caption accuracy and sync for every video; transcripts for audio | 1.2.1, 1.2.2 | Watch with sound and captions; spot-check timing | | |
| 5 | Audio description need for videos where visuals carry information | 1.2.5 | Watch without picture | | |
| 6 | Alt text **quality** (accurate, concise, purpose not appearance) | 1.1.1 | Read every informative image's alt in context | | |
| 7 | Headings and labels are **descriptive** | 2.4.6 | Read the heading outline alone; does it explain the page? | | |
| 8 | Link purpose clear from text or context | 2.4.4 | Read the links list from a screen reader | | |
| 9 | Error messages suggest how to fix | 3.3.3 | Trigger each validation rule on test data in a non-production environment | | |
| 10 | No content flashes more than 3 times per second | 2.3.1 | Review animations/video; use PEAT if unsure | | |
| 11 | Voice control (Dragon / Voice Control): can every control be activated by its visible label? | 2.5.3 | "Click <label>" on each control in key flows | | |
| 12 | Windows High Contrast / forced colors: icons, focus and states still visible | 1.4.11 | Turn on a contrast theme and repeat the keyboard walk | | |
| 13 | Orientation: works in portrait and landscape on a phone | 1.3.4 | Rotate device on key pages | | |
| 14 | Session timeout behaviour with a real session | 2.2.1 | Leave a signed-in session idle until warning | | |
| 15 | Cognitive load review: plain language, consistent help, no unnecessary re-entry | 3.2.6, 3.3.7 | Walk a key flow as a first-time user | | |
| 16 | PDFs and other documents linked from key pages | various | Check with Acrobat accessibility checker or PAC | | |
