# How we will use the CBLP checklists

I reviewed all nine pages of `CBLP BMP Checklists_v7_Verification_022023.pdf`. The app now has four digital verification forms with the PDF's components, issue checks, observations, and shaded verification questions. UMBC still needs to confirm where these forms apply to its monthly inspections.

## The four forms

| Form and PDF pages | Sections we need to carry over |
| --- | --- |
| Vegetated practices, 1–3 | Drainage area, inlets, pretreatment, surface area, soil media, side slopes, vegetation, outlets, other observations, referrals, and final verification. The heading includes bioretention, rain gardens, bioswales, filter strips, living walls, buffers/shoreline, constructed wetlands, and infiltration with vegetation. |
| Permeable pavement, 4–5 | Drainage area and run-on ratio, pretreatment, permeable surface, overflow/outlet, other observations, referrals, and final verification. |
| Rainwater harvesting, 6–7 | Roof/gutters, pretreatment filter, tank/cistern, plumbing, overflow, structural components, referrals, and final verification. |
| Vegetated roofs, 8–9 | Roof type, vegetation, structural components, irrigation, referrals, and final verification. |

We can propose Bioretention/Micro-Bioretention/Rain Garden/Grass Swale for the vegetated form, Porous Pavement for the pavement form, Rainwater Harvesting Storage Tank for harvesting, and Green Roof for vegetated roofs. These are candidate GIS-to-form mappings, not approved rules.

The PDF does not explicitly provide dedicated forms for our surface/underground sand filters, detention/retention/wet ponds, or sediment basins. Wet swales, submerged gravel wetlands, and nonrooftop disconnection also need an agreed mapping. The form chooser does not auto-assign a family; leave it unselected if none fits and save the draft. Do not use the vegetated form for everything. Our earlier example `UMBC98BMP0005` is a Surface Sand Filter, so it needs this decision too.

## Shared information at the top

Pages 1, 4, 6, and 8 repeat the same header. We can reuse one component for it.

| PDF field | Proposed handling |
| --- | --- |
| Date of inspection | Editable date, initially today; record the actual inspection date separately from submission time. |
| Project/BMP name | Prefill from GIS, with an explicit correction action. |
| Plan/BMP number, if applicable | Confirm whether UMBC uses BMP ID, SWM number, or a separate plan reference here. Keep the source facility link separate. |
| Type of inspection | First verification for the permit cycle or re-inspection to confirm corrective actions. Do not default monthly work to either without agreement. |
| BMP type | Retrofit, new LID practice, old stormwater practice, or homeowner BMP. This classification is different from GIS `Facility_T`, such as Rain Garden. |
| Date placed into service and site address | Prefill only if GIS field mappings are confirmed; otherwise leave for entry. |
| Inspector and credentials | Signed-in identity can establish authorship; professional credentials are a separate value and cannot be assumed from ArcGIS login. |
| Photo numbers | Preserve photo references and connect them to uploaded photos when uploads are implemented. |
| Is BMP still present? | An explicit yes/no answer. “No” must not delete the GIS facility or silently mark the report passed. Agree on its follow-up behavior. |

BMP ID, asset tag, and SWM number should also remain visible in our facility summary. The PDF does not contain a separate asset tag field; we need it because the SRS and our story request it. Its source field remains unconfirmed.

## The digital questions

Each component combines what is present, issues to check for, observations, and sometimes a shaded verification question. Keep these separate. A checked “erosion” issue means something different from a checked “conforms to plan” question.

Use checkboxes for applicable components and observed issues, text fields for observations and “Other,” and numeric fields for vegetation coverage or the run-on ratio. “None” should exclude the other component choices. Percentages need a 0–100 range. Preserve verification-only shading with a text label, and include space to explain differences from the plan.

The digital form asks whether listed issues were observed: Yes, No, or Unable to verify. Yes requires at least one issue; Unable to verify requires an observation explaining why. Shaded verification questions use the same responses and require an explanation for No or Unable to verify. This prevents an unchecked box from silently meaning pass. UMBC should confirm these required-field rules before production use. The PDF itself provides no numeric score or formula for deciding failure.

## Outcomes and follow-up

Pages 3, 5, 7, and 9 contain three final verification choices:

1. Functioning properly and as designed for pollutant removal.
2. Needs corrective/preventative maintenance or rehabilitation, with actions to be completed within one year.
3. Recommended to be downgraded for pollutant removal.

Preserve these outcomes. A single-choice control is a proposed UI improvement, subject to confirmation. Keep actions and referrals with the report. The source states a one-year action window but does not define our application's scheduling or reminder rules.

The app now uses an explicit provisional result rule. An absent BMP, a maintenance/rehabilitation outcome, or a recommended downgrade yields **Fail** and sets a stored failed-inspection flag. A **Pass** requires all required answers, a present BMP, the functioning outcome, no observed or unverifiable section issues, and affirmative shaded verifications. If the outcome says functioning but issues or negative/unverifiable verifications remain, the result is **Review required**; issue checkboxes alone do not automatically fail an inspection. Otherwise an incomplete checklist is **Pending**. A failure can be flagged on a partial draft, but the UI marks it provisional until all required answers are complete. Draft results are recalculated from saved answers; submission freezes the final result with the record. Submission does not send an email. UMBC still needs to approve this mapping before production rollout and alerts.

Re-inspection means a new site inspection to check corrective work. A report revision means correcting a record of an existing inspection. Keep them distinct. When storage is added, a re-inspection can link back to the earlier report and its actions; a revision should preserve the original record and its change history.

## Keep the implementation small

The UI now has a shared header and section component for all four PDF families. Drafts store question IDs, answers, and the checklist version in PostgreSQL. Partial answers can be saved; the separate validation action checks all required answers without submitting a report. Facility-to-form mappings still need UMBC approval.

The current user flow is **Confirm facility → Inspection information → Choose checklist → Checklist sections → Outcome and actions → Save and review result → Submit inspection**. Submission requires complete answers and a Pass or Fail result; Review required must be resolved first. A progress indicator, section-linked photos, and linked re-inspections would be useful additions. Reminders and a visual form builder can wait for an actual requirement.

The PDF contains no detected interactive form fields. We will build React inputs from the paper layout, rather than relying on existing PDF fields. The original stays unchanged in `agents/`; it is currently outside the app repository.

## Decisions to take to UMBC

- Is this the approved monthly form, a permit-verification form, or a reference to adapt?
- Which checklist applies to each GIS facility type, especially sand filters and ponds?
- Is the provisional pass/fail mapping appropriate, and which failed submissions trigger the SRS email?
- What are the plan-number mapping, missing-asset-tag rule, and process when a BMP is absent?
- Who can revise reports, and how should re-inspections link to corrective actions?

See [the implementation plan](inspection-plan.md) for SRS coverage and the staged rollout. The [inspection flow](inspection-start.md), checklist draft storage, and basic submission are implemented; approval of the checklist mappings and result rule remains pending.
