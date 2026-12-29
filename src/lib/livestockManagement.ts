import { supabase } from "./supabase";

export type ManagedAnimal = {
  id: string;
  farm_id: string;
  record_type: "individual" | "group";
  species_name: string;
  breed_name: string | null;
  identifier: string | null;
  previous_identifier: string | null;
  sex: "female" | "male" | "unknown" | null;
  status: "active" | "sold" | "deceased" | "transferred";
  quantity: number;
  born_on: string | null;
  acquired_on: string | null;
  location: string | null;
  mother_id: string | null;
  father_id: string | null;
  supplier_id: string | null;
  customer_id: string | null;
  sold_on: string | null;
  deceased_on: string | null;
  notes: string | null;
};
export type ReferenceTerm = {
  id: string;
  kind: string;
  name: string;
  species_name: string | null;
};
export type IdentifierRule = {
  farm_id: string;
  prefix: string;
  next_number: number;
  number_width: number;
};
export type HealthProduct = {
  id: string;
  category: string;
  name: string;
  species_name: string | null;
  notes: string | null;
};
export type CareProvider = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  notes: string | null;
};
export type HealthRecord = {
  id: string;
  animal_id: string;
  record_date: string;
  condition_name: string | null;
  product_id: string | null;
  provider_id: string | null;
  dosage_note: string | null;
  next_due_on: string | null;
  notes: string | null;
};
export type BreedingRecord = {
  id: string;
  animal_id: string;
  mate_id: string | null;
  bred_on: string;
  confirmed_on: string | null;
  expected_on: string | null;
  birth_on: string | null;
  born_alive: number | null;
  born_still: number | null;
  weaned: number | null;
  weaned_on: string | null;
  notes: string | null;
};
export type ProductionRecord = {
  id: string;
  animal_id: string;
  produced_on: string;
  product_name: string;
  quantity: number;
  unit: string;
  notes: string | null;
};
export type CarePlan = {
  id: string;
  name: string;
  species_name: string | null;
  description: string | null;
};
export type CareTask = {
  id: string;
  plan_id: string;
  animal_id: string;
  title: string;
  due_on: string;
  completed_on: string | null;
  notes: string | null;
};
export type FarmContact = {
  id: string;
  kind: "customer" | "supplier";
  name: string;
  phone: string | null;
  email: string | null;
};
export type ActivityEvent = {
  id: string;
  animal_id: string;
  event_type: string;
  event_date: string;
  weight: number | null;
  weight_unit: string | null;
  notes: string | null;
};
export type LivestockManagementData = {
  animals: ManagedAnimal[];
  terms: ReferenceTerm[];
  identifierRule: IdentifierRule | null;
  products: HealthProduct[];
  providers: CareProvider[];
  health: HealthRecord[];
  breeding: BreedingRecord[];
  production: ProductionRecord[];
  plans: CarePlan[];
  tasks: CareTask[];
  contacts: FarmContact[];
  events: ActivityEvent[];
};

function client() {
  if (!supabase) throw new Error("Supabase is not configured.");
  return supabase;
}
async function rows<T>(table: string, farmId: string): Promise<T[]> {
  const all: T[] = [];
  for (let start = 0; ; start += 500) {
    const sort = table === "livestock_identifier_rules" ? "farm_id" : "id";
    const { data, error } = await client()
      .from(table)
      .select("*")
      .eq("farm_id", farmId)
      .order(sort)
      .range(start, start + 499);
    if (error) throw error;
    all.push(...((data ?? []) as T[]));
    if (!data || data.length < 500) return all;
  }
}
export async function loadLivestockManagement(
  farmId: string,
): Promise<LivestockManagementData> {
  const [
    animals,
    terms,
    rules,
    products,
    providers,
    health,
    breeding,
    production,
    plans,
    tasks,
    contacts,
    events,
  ] = await Promise.all([
    rows<ManagedAnimal>("livestock_animals", farmId),
    rows<ReferenceTerm>("livestock_reference_terms", farmId),
    rows<IdentifierRule>("livestock_identifier_rules", farmId),
    rows<HealthProduct>("livestock_health_products", farmId),
    rows<CareProvider>("livestock_care_providers", farmId),
    rows<HealthRecord>("livestock_health_records", farmId),
    rows<BreedingRecord>("livestock_breeding_records", farmId),
    rows<ProductionRecord>("livestock_production_records", farmId),
    rows<CarePlan>("livestock_care_plans", farmId),
    rows<CareTask>("livestock_care_tasks", farmId),
    rows<FarmContact>("finance_parties", farmId),
    rows<ActivityEvent>("livestock_events", farmId),
  ]);
  return {
    animals,
    terms,
    identifierRule: rules[0] ?? null,
    products,
    providers,
    health,
    breeding,
    production,
    plans,
    tasks,
    contacts,
    events,
  };
}
export async function addLivestockRecord(
  table: string,
  values: Record<string, unknown>,
) {
  const { error } = await client().from(table).insert(values);
  if (error) throw error;
}
export async function updateLivestockRecord(
  table: string,
  id: string,
  values: Record<string, unknown>,
) {
  const { error } = await client().from(table).update(values).eq("id", id);
  if (error) throw error;
}
export async function configureIdentifiers(values: Record<string, unknown>) {
  const { error } = await client()
    .from("livestock_identifier_rules")
    .upsert(values);
  if (error) throw error;
}
export async function livestockAction(
  name: string,
  args: Record<string, unknown>,
) {
  const { data, error } = await client().rpc(name, args);
  if (error) throw error;
  return data;
}
