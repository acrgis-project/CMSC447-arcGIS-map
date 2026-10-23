# Inspection feature plan

I want us to build inspections in small steps, starting with selecting and confirming the right facility. This plan follows SRS version 1.0, dated September 29, 2026. The button, facility confirmation, Express API, PostgreSQL drafts, checklist responses and validation, inspection photos, and basic submission are now implemented. The inspector is verified through ArcGIS. See [inspection start](inspection-start.md) for what works today. Alerts, submitted-report history, and revision controls remain planned.

## First step

```text
Select BMP → Start Inspection → Confirm facility → Inspection form
                                      ↓
                              Back to map if incorrect
```

1. Add **Start Inspection** to the selected facility's expanded details. Enable it only when ArcGIS is connected and the facility has a real BMP ID. A display fallback such as “Not available” is not an ID.
2. Copy that facility into `inspectionFacility` when starting. Include BMP ID, asset tag, name, type, and SWM number. This copy keeps the inspection attached to the same facility even if the map selection changes later.
3. Show those values together and ask **Is this the facility you are inspecting?** The user can confirm and continue, or return to the map. Keep the facility name and ID visible while filling out the form.
4. Open the form using that confirmed copy. On phones, use a full-screen form; on tablets and desktop, use a roomy panel. Keep the map mounted underneath so returning preserves the map position. Move keyboard focus into the form and return it to the start button on close.

The first deliverable covers the button, passing data, confirmation, and the form entry screen. We now have the nine-page CBLP verification checklist PDF; see [the checklist guide](checklist-guide.md) for its four form families and proposed mappings. We still need UMBC to confirm applicability to monthly inspections and uncovered facility types. Basic submission works with provisional checklist and result rules that need approval. We should never display “Saved” for data that exists only in browser memory.

## A data gap we need to handle

`Facility`, `FacilityFields`, and `facilityFromGraphic()` now carry the optional asset tag so map clicks and search selections supply it through the same path.

The real asset tag field name is still unconfirmed. A missing tag stays `null`; the screen can show “Asset tag not provided.” My recommendation is to allow confirmation using the BMP ID, subject to stakeholder agreement. We should not substitute the SWM number or ArcGIS ObjectID. The SRS's array of custom “Tag” values is also not necessarily the asset tag.

## Where the code would go

```text
src/
  App.tsx                              Holds the facility chosen for inspection
  components/
    FacilityDetails.tsx                Start Inspection button and callback
    MapPanel.tsx                       Passes that callback to the details
  gis/
    facilities.ts                     Carries asset tag in the selected facility
  features/
    inspections/
      InspectionForm.tsx              Confirmation step and local form state
      FacilityConfirmation.tsx        Facility summary and confirm/back actions
      inspections.css                 Form and tablet/phone layout
```

`App` needs only the chosen facility and open/close actions. `InspectionForm` owns its inputs, errors, and confirmation state. The map hook continues to own map selection and navigation. `inspectionApi.ts` now calls the Express backend; add a separate inspection hook only if loading/saving logic needs it. We can use ordinary React state and props for this step.

| Proposed variable | What it means |
| --- | --- |
| `facility` | The current selection from the map hook. |
| `inspectionFacility` | A copy of the facility when Start Inspection was pressed. `null` means the form is closed. |
| `facilityConfirmed` | The user has checked the facility identity before proceeding. |
| `draft` | Entered form values, such as inspection date, notes, and checklist answers. Added as the actual form is built. |
| `isDirty` | The user changed a field. Used to warn before discarding work. |

Comments should explain the few important decisions, such as why we copy the facility at the start. File and function names should describe their job. We do not need a general form builder or a global state library for this.

## Build the full workflow in order

| Stage | What we deliver | What it depends on |
| --- | --- | --- |
| 1. Start and confirm | The four requested tasks and a consistent facility data path | Decision about missing asset tags |
| 2. Digital form | Approved CBLP checklist, prefilled fields, date, inspector, outcome, notes, required-field validation, review before submission | UMBC approval of checklist mappings, monthly/verification scope, required fields, and forms for uncovered types |
| 3. Save and submit | Express API, PostgreSQL storage, authenticated access, saved drafts, reliable submission, photos, failure email | Storage and role decisions, photo requirements, alert recipients |
| 4. History and corrections | Report filters, inspection detail view, permitted corrections, PDF and annual exports | Revision permissions and approved export format |

Draft/submitted describe the workflow. The CBLP form has three verification outcomes: functioning properly, needs maintenance/rehabilitation, and recommended downgrade. The app now applies a provisional pass/fail mapping; agree with UMBC on final behavior and email alerts. The server verifies identity, permissions, required fields, and facility association before saving. It shows success only after storage succeeds, prevents duplicate submissions, and preserves entered values when a request fails. Server-checked versions prevent silent overwrites.

Before finalizing storage, verify that BMP IDs are unique and stable and decide the durable link to the source facility. Keep a snapshot of the facility values used in the report so future GIS edits do not rewrite old reports. ArcGIS ObjectIDs should not be assumed to remain unchanged after republishing.

## What the SRS requires us to retain

| SRS reference | Requirement to carry into implementation |
| --- | --- |
| Business rules; 4.1.4; use case 5.4 | Select a facility before starting; use the existing paper checklists. |
| 4.1.5; 6.1.2 diagram; 6.2 dictionary | Prefill known values and link every report to the correct BMP. Keep report ID, date, type, answers, and outcome. |
| 7.1.4 | Make prefilled fields visually distinct and allow necessary corrections. Use text labels as well as color. |
| 9.1 | Include facility identification, name, asset tag, inspection date, inspector details, status, notes, photos when needed, and checklist results. |
| 4.1.5; 6.3.1; 9.5; 10.2 | Persist reports in the main database; records must remain retrievable without the frontend. Include backups and a documented way to retrieve them. |
| 4.1.6; 9.2–9.3 | History filtered by BMP ID, name, date, status, and agreed additional fields; individual PDFs and consolidated annual reports. |
| 4.1.7; 7.2.1; 9.4 | Automatically email administrators about failures with enough information to find the report. Track delivery failures so alerts can be retried without duplicating a saved report. |
| 4.2.1; 7.2.2; 8.5 | Use organizational ArcGIS authentication; enforce admin-only GIS edits on the server/service. Report corrections and edits to the source GIS record are different actions. |
| 2.4.1; 8.1–8.4; 10.1 | Multiple inspectors, clear network errors, no silent use of stale GIS data, cancelable photo uploads, records/photos loaded when requested, and report lists loaded in pages. Retain the 150+ facility target. |
| 7.1; 8.2; 10.1 | Readable outdoor tablet UI, large controls, mouse/keyboard/touch support, Chrome/Firefox/Edge compatibility, and selectable overlapping BMPs. |
| 10.3–10.4 | Separate responsibilities, plain comments, version control, review and checks before merging; room for future features. |

The current backend saves creator-owned inspection drafts. The full SRS will need those later stages; completing the start button alone does not complete inspection submission.

## Suggested approach to revisions

If revisions mean correcting a submitted report, I suggest preserving the original and adding a revision with who changed it, when, and why. Show the latest version by default and make earlier versions available. Agree on who may revise and whether an outcome change requires another email.

The CBLP form also includes re-inspection to confirm corrective actions. That is a new inspection linked to earlier work, not a correction to an existing report.

If revisions mean changing checklist questions, keep a checklist version on every submitted report. Old reports should retain the questions that were answered. A new version applies to new inspections. Start with simple checklist definitions based on the supplied paper forms.

SRS 7.1.4 allows corrections to prefilled values. Proposed behavior: keep original GIS values alongside corrected report values. Changing the source facility requires an explicit change-and-confirm action; editing text must never silently attach the report to another BMP. Correcting a report does not update ArcGIS. Confirm these identity-field rules with stakeholders.

## Useful additions in priority order

- **Early:** review before submit, clear missing-field messages, a persistent facility header, and a warning before discarding changed fields.
- **With storage:** save/resume a draft, last-saved time, and clear retry behavior when the network drops. Saved drafts do not imply offline GIS support.
- **With photos:** preview, remove/replace, captions, upload progress, and cancellation. Agree on size/type limits.
- **Later:** compare with the previous inspection, section completion counts, and follow-up notes for failed items. These are suggestions, not additional SRS commitments.

## Decisions still needed

We have the CBLP paper checklists. We still need their approved mapping to GIS types, clarification of monthly inspection versus permit verification, the asset tag mapping/missing-tag rule, and the intended meaning of revisions. Before storage work, confirm who can submit/revise, whether an administrator approves reports, how verification outcomes map to failure, alert recipients, and file retention.

The SRS mentions PostgreSQL for report data and Box for stored reports; these may have different jobs, but the division is not defined. It also describes public/private views while our latest direction is UMBC-only access. Its business-rule row for “Report Exporting” repeats the email rule, so use 4.1.6 and 9.3 for export requirements. Record the agreed interpretations before implementing them.

## Checks for the first implementation

Confirm the same BMP ID and asset tag arrive from both map and search selection. Cover valid/missing tags, invalid/missing IDs, cancel/back, confirmation, keyboard focus, phone/tablet layouts, and an attempted selection change during an open inspection. Existing search, filtering, and map selection should still work. Later add checks for saved-report permissions, validation, concurrent changes, interrupted uploads, duplicate submissions, revision history, and alerts.

Source: `agents/Software Requirement Specifications _ Section 6 Group 6 (1).docx`, version 1.0, including the inspection use case and entity relationship diagram. The initial entry flow is implemented; later stages in this plan are still proposed work.

Checklist source: `agents/CBLP BMP Checklists_v7_Verification_022023.pdf`, all nine pages reviewed, including the shaded verification fields and final outcomes.

## Confirmed storage decisions

PostgreSQL and Express now run in Docker. The ArcGIS account is the verified inspector. Starting resumes an existing draft for the same facility and inspector; Save draft stores date, notes, and checklist answers. Photos are stored privately with references linked to the inspection. The original staged table above remains the broader roadmap. See [inspection drafts](inspection-start.md) for current behavior.
