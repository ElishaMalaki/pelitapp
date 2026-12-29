# General livestock management rollout

The supplied macro workbook was studied as a workflow reference. Its real animals, people, identifiers, treatments, doses, dates, formulas, and totals are not imported, seeded, or copied into Pelit. The app remains usable for any livestock species; species and breed terms are entered by each farm.

## Module mapping

| Workbook area | Pelit module |
| --- | --- |
| Summary | Livestock overview, calculated from saved farm records |
| Register | Animal register with species, breed, parents, source, location and status |
| Supplier | Shared supplier contacts in Finance and Livestock |
| Keys | Farm reference terms |
| Customer | Shared customer contacts in Finance and Livestock |
| Numbering System | Farm-managed identifier prefix and sequence |
| Registered-animal database | Combined activity history |
| Statement | Individual animal record |
| Dawa | Health products, care providers and treatment history |
| Kuzaa | Breeding, birth and weaning records |
| Monthly Production | Production entry and month-filtered report |

The excluded, fixed-species sheet is not recreated. Its general planning need is met by a new **Care plans** module where the farm enters its own tasks and due dates. Pelit does not supply clinical schedules or doses.

## Deployment and verification

Apply the existing migrations through `015_finance_controls.sql` first, then `016_general_livestock_management.sql`. The new migration depends on the earlier farm, livestock and contact tables. No live database migration was applied during this code rollout.

Before applying `016`, check existing animal identifiers for duplicates within a farm and existing livestock events for an animal/farm mismatch. Resolve any real-data conflict deliberately; the migration does not rewrite historical records to make constraints pass.

On the connected Supabase project, verify that members see only their farm's records, owners can configure numbering, and managers can record status and birth outcomes. Test registration, health, breeding, production, care tasks and reports with the farm's real records. A sale or loss changes the animal record but does **not** yet create a financial journal automatically; enter and review financial postings in Finance until that integration is built. Existing livestock records remain intact.
