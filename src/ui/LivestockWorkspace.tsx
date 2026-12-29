import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { User } from "@supabase/supabase-js";
import { Farm } from "../storage";
import { colors } from "../theme";
import {
  addLivestockRecord,
  configureIdentifiers,
  livestockAction,
  loadLivestockManagement,
  updateLivestockRecord,
  LivestockManagementData,
  ManagedAnimal,
} from "../lib/livestockManagement";

type Section =
  | "overview"
  | "animals"
  | "activity"
  | "profile"
  | "contacts"
  | "reference"
  | "identifiers"
  | "health"
  | "breeding"
  | "production"
  | "care"
  | "monthly";
const sections: { id: Section; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "animals", label: "Animal register" },
  { id: "activity", label: "Activity history" },
  { id: "profile", label: "Animal record" },
  { id: "contacts", label: "Contacts" },
  { id: "reference", label: "Reference terms" },
  { id: "identifiers", label: "Numbering" },
  { id: "health", label: "Health" },
  { id: "breeding", label: "Breeding" },
  { id: "production", label: "Production" },
  { id: "care", label: "Care plans" },
  { id: "monthly", label: "Monthly report" },
];
const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const count = (value: number) => value.toLocaleString();
function Field({
  label,
  value,
  onChange,
  placeholder,
  numeric = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  numeric?: boolean;
}) {
  return (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        style={s.input}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        keyboardType={numeric ? "decimal-pad" : "default"}
      />
    </View>
  );
}
function Select({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        style={s.input}
        onPress={() => setOpen(!open)}
      >
        <Text style={s.value}>
          {options.find((x) => x.value === value)?.label || "Choose"}
        </Text>
      </Pressable>
      {open && (
        <ScrollView nestedScrollEnabled style={s.choices}>
          {options.map((x) => (
            <Pressable
              key={x.value}
              style={s.choice}
              onPress={() => {
                onChange(x.value);
                setOpen(false);
              }}
            >
              <Text style={s.value}>{x.label}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );
}
function Button({
  label,
  onPress,
  disabled = false,
  secondary = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[s.button, secondary && s.secondaryButton, disabled && s.disabled]}
    >
      <Text style={[s.buttonText, secondary && s.secondaryText]}>{label}</Text>
    </Pressable>
  );
}
function Card({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View style={s.card}>
      <Text style={s.cardTitle}>{title}</Text>
      {children}
    </View>
  );
}
function Row({
  label,
  detail,
  value,
}: {
  label: string;
  detail?: string;
  value?: string;
}) {
  return (
    <View style={s.row}>
      <View style={s.rowText}>
        <Text style={s.rowLabel}>{label}</Text>
        {!!detail && <Text style={s.muted}>{detail}</Text>}
      </View>
      {!!value && <Text style={s.rowValue}>{value}</Text>}
    </View>
  );
}

export function LivestockWorkspace({
  farm,
  user,
  onBack,
  onChanged,
  role,
}: {
  farm: Farm;
  user: User;
  onBack: () => void;
  onChanged: () => void;
  role: "owner" | "manager" | "worker" | "adviser" | null;
}) {
  const canManage = role === "owner" || role === "manager";
  const [section, setSection] = useState<Section>("overview");
  const pageRef = useRef<ScrollView>(null);
  const [data, setData] = useState<LivestockManagementData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState<Record<string, string>>({
    date: today(),
    month: today().slice(0, 7),
    sex: "unknown",
    recordType: "individual",
    quantity: "1",
    status: "sold",
    termKind: "species",
    category: "medicine",
  });
  const set = (key: string) => (value: string) =>
    setForm((old) => ({ ...old, [key]: value }));
  const refresh = useCallback(async () => {
    if (!farm.id) return;
    setLoading(true);
    try {
      const loaded = await loadLivestockManagement(farm.id);
      setData(loaded);
      setError("");
    } catch (e: any) {
      setError(
        e.message ||
          "Could not load livestock records. Apply the livestock migration and retry.",
      );
    } finally {
      setLoading(false);
    }
  }, [farm.id]);
  useEffect(() => {
    refresh();
  }, [refresh]);
  const run = async (
    action: () => Promise<unknown>,
    success: string,
    changed = false,
  ) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
      await refresh();
      if (changed) onChanged();
      setNotice(success);
    } catch (e: any) {
      setError(e.message || "Could not save this record.");
    } finally {
      setBusy(false);
    }
  };
  const animals = data?.animals ?? [];
  const active = animals.filter((a) => a.status === "active");
  const options = useMemo(
    () =>
      animals.map((a) => ({
        value: a.id,
        label: `${a.identifier || a.id.slice(0, 8)} · ${a.species_name}${a.breed_name ? ` / ${a.breed_name}` : ""}`,
      })),
    [animals],
  );
  const animalName = (id: string | null) =>
    options.find((x) => x.value === id)?.label || "Animal";
  const contactName = (id: string | null) =>
    data?.contacts.find((x) => x.id === id)?.name || "";
  const selectedAnimal =
    animals.find((a) => a.id === form.animal) || animals[0];
  const farmId = farm.id;
  const saveRow = (
    table: string,
    values: Record<string, unknown>,
    success: string,
  ) =>
    run(async () => {
      if (!farmId) throw new Error("Choose a farm.");
      await addLivestockRecord(table, {
        farm_id: farmId,
        created_by: user.id,
        ...values,
      });
    }, success);

  function overview() {
    const species = new Map<string, number>();
    const currentMonth = today().slice(0, 7);
    active.forEach((a) =>
      species.set(
        a.species_name,
        (species.get(a.species_name) || 0) + Number(a.quantity),
      ),
    );
    const births =
      data?.breeding
        .filter((x) => x.birth_on?.startsWith(currentMonth))
        .reduce((sum, x) => sum + Number(x.born_alive || 0), 0) || 0;
    const produced =
      data?.production.filter((x) => x.produced_on.startsWith(currentMonth))
        .length || 0;
    return (
      <>
        <Card title="Farm livestock">
          <Row
            label="Active animals and groups"
            value={count(
              active.reduce((sum, a) => sum + Number(a.quantity), 0),
            )}
          />
          <Row
            label="Sold"
            value={count(animals.filter((a) => a.status === "sold").length)}
          />
          <Row
            label="Deceased"
            value={count(animals.filter((a) => a.status === "deceased").length)}
          />
          <Row
            label="Transferred"
            value={count(
              animals.filter((a) => a.status === "transferred").length,
            )}
          />
          <Row
            label="Live offspring recorded this month"
            value={count(births)}
          />
          <Row label="Production entries this month" value={count(produced)} />
        </Card>
        <Card title="Active by species">
          {[...species]
            .sort((a, b) => a[0].localeCompare(b[0]))
            .map(([name, total]) => (
              <Row key={name} label={name} value={count(total)} />
            ))}
          {!species.size && <Text style={s.muted}>No animal records yet.</Text>}
        </Card>
        <Card title="Care due">
          {data?.tasks
            .filter((t) => !t.completed_on && t.due_on <= today())
            .sort((a, b) => a.due_on.localeCompare(b.due_on))
            .slice(0, 20)
            .map((t) => (
              <Row
                key={t.id}
                label={t.title}
                detail={`${animalName(t.animal_id)} · due ${t.due_on}`}
              />
            ))}
          {!data?.tasks.some((t) => !t.completed_on && t.due_on <= today()) && (
            <Text style={s.muted}>No due care tasks.</Text>
          )}
        </Card>
      </>
    );
  }
  function register() {
    return (
      <>
        <Card title="Register animal or group">
          <Text style={s.muted}>
            Use farm-specific species and breed names. If numbering is
            configured and the tag is blank, the next farm identifier is
            assigned.
          </Text>
          <Select
            label="Record type"
            value={form.recordType}
            onChange={set("recordType")}
            options={[
              { value: "individual", label: "Individual" },
              { value: "group", label: "Group" },
            ]}
          />
          <Field
            label="Species"
            value={form.species || ""}
            onChange={set("species")}
          />
          <Field
            label="Breed or variety"
            value={form.breed || ""}
            onChange={set("breed")}
          />
          <Field
            label="Tag or identifier (optional)"
            value={form.identifier || ""}
            onChange={set("identifier")}
          />
          <Select
            label="Sex"
            value={form.sex}
            onChange={set("sex")}
            options={[
              { value: "female", label: "Female" },
              { value: "male", label: "Male" },
              { value: "unknown", label: "Unknown or mixed" },
            ]}
          />
          <Field
            label="Quantity"
            value={form.quantity || "1"}
            onChange={set("quantity")}
            numeric
          />
          <Field
            label="Date of birth"
            value={form.born || ""}
            onChange={set("born")}
            placeholder="YYYY-MM-DD"
          />
          <Field
            label="Acquired on"
            value={form.acquired || ""}
            onChange={set("acquired")}
            placeholder="YYYY-MM-DD"
          />
          <Field
            label="Location"
            value={form.location || ""}
            onChange={set("location")}
          />
          <Select
            label="Mother (optional)"
            value={form.mother || ""}
            onChange={set("mother")}
            options={[
              { value: "", label: "None" },
              ...options.filter(
                (x) => animals.find((a) => a.id === x.value)?.sex === "female",
              ),
            ]}
          />
          <Select
            label="Father (optional)"
            value={form.father || ""}
            onChange={set("father")}
            options={[
              { value: "", label: "None" },
              ...options.filter(
                (x) => animals.find((a) => a.id === x.value)?.sex === "male",
              ),
            ]}
          />
          <Select
            label="Supplier (optional)"
            value={form.supplier || ""}
            onChange={set("supplier")}
            options={[
              { value: "", label: "None" },
              ...(data?.contacts
                .filter((x) => x.kind === "supplier")
                .map((x) => ({ value: x.id, label: x.name })) || []),
            ]}
          />
          <Field
            label="Notes"
            value={form.notes || ""}
            onChange={set("notes")}
          />
          <Button
            label="Register"
            disabled={busy}
            onPress={() =>
              run(
                async () => {
                  if (
                    !farmId ||
                    !form.species?.trim() ||
                    !Number.isInteger(Number(form.quantity)) ||
                    Number(form.quantity) < 1
                  )
                    throw new Error(
                      "Enter a species and positive whole quantity.",
                    );
                  await livestockAction("register_livestock_animal", {
                    p_farm: farmId,
                    p_record_type: form.recordType,
                    p_species: form.species,
                    p_breed: form.breed || "",
                    p_identifier: form.identifier || "",
                    p_sex: form.sex,
                    p_quantity: Number(form.quantity),
                    p_born: form.born || null,
                    p_acquired: form.acquired || null,
                    p_location: form.location || "",
                    p_mother: form.mother || null,
                    p_father: form.father || null,
                    p_supplier: form.supplier || null,
                    p_notes: form.notes || "",
                  });
                  setForm((old) => ({ ...old, identifier: "", notes: "" }));
                },
                "Animal registered.",
                true,
              )
            }
          />
        </Card>
        <Card title="Animal register">
          {animals.map((a) => (
            <Row
              key={a.id}
              label={`${a.identifier || a.id.slice(0, 8)} · ${a.species_name}`}
              detail={[a.breed_name, a.location, a.sex]
                .filter(Boolean)
                .join(" · ")}
              value={`${a.quantity} · ${a.status}`}
            />
          ))}
          {!animals.length && (
            <Text style={s.muted}>No animals registered.</Text>
          )}
        </Card>
        <Card title="Record sale, death or transfer">
          <Select
            label="Animal"
            value={form.exitAnimal || ""}
            onChange={set("exitAnimal")}
            options={options.filter((x) =>
              active.some((a) => a.id === x.value),
            )}
          />
          <Select
            label="Outcome"
            value={form.status}
            onChange={set("status")}
            options={[
              { value: "sold", label: "Sold" },
              { value: "deceased", label: "Deceased" },
              { value: "transferred", label: "Transferred" },
            ]}
          />
          <Field
            label="Date"
            value={form.date || ""}
            onChange={set("date")}
            placeholder="YYYY-MM-DD"
          />
          <Select
            label="Customer (optional for sale)"
            value={form.customer || ""}
            onChange={set("customer")}
            options={[
              { value: "", label: "None" },
              ...(data?.contacts
                .filter((x) => x.kind === "customer")
                .map((x) => ({ value: x.id, label: x.name })) || []),
            ]}
          />
          <Field
            label="Reason or reference"
            value={form.exitNotes || ""}
            onChange={set("exitNotes")}
          />
          <Text style={s.muted}>
            This records the animal’s status. Financial sale postings must be
            entered and reviewed in Finance.
          </Text>
          <Button
            label="Record outcome"
            disabled={busy || !canManage}
            onPress={() =>
              run(
                async () => {
                  if (!form.exitAnimal || !form.date)
                    throw new Error("Choose an animal and date.");
                  await livestockAction("record_livestock_exit", {
                    p_animal: form.exitAnimal,
                    p_status: form.status,
                    p_date: form.date,
                    p_party:
                      form.status === "sold" ? form.customer || null : null,
                    p_notes: form.exitNotes || "",
                  });
                },
                "Animal outcome recorded.",
                true,
              )
            }
          />
        </Card>
      </>
    );
  }
  function activity() {
    const events = [
      ...(data?.events.map((x) => ({
        id: x.id,
        date: x.event_date,
        label: x.event_type,
        detail: x.notes || "",
        animal: x.animal_id,
      })) || []),
      ...(data?.health.map((x) => ({
        id: x.id,
        date: x.record_date,
        label: "Health",
        detail: [
          x.condition_name,
          data.products.find((p) => p.id === x.product_id)?.name,
        ]
          .filter(Boolean)
          .join(" · "),
        animal: x.animal_id,
      })) || []),
      ...(data?.breeding.map((x) => ({
        id: x.id,
        date: x.bred_on,
        label: "Breeding",
        detail: x.birth_on ? `Birth ${x.birth_on}` : "",
        animal: x.animal_id,
      })) || []),
      ...(data?.production.map((x) => ({
        id: x.id,
        date: x.produced_on,
        label: "Production",
        detail: `${x.product_name} · ${x.quantity} ${x.unit}`,
        animal: x.animal_id,
      })) || []),
    ].sort((a, b) => b.date.localeCompare(a.date));
    return (
      <Card title="Farm activity history">
        {events.slice(0, 300).map((e, i) => (
          <Row
            key={`${e.label}-${e.id}-${i}`}
            label={`${e.date} · ${e.label}`}
            detail={`${animalName(e.animal)}${e.detail ? ` · ${e.detail}` : ""}`}
          />
        ))}
        {!events.length && <Text style={s.muted}>No activity recorded.</Text>}
      </Card>
    );
  }
  function profile() {
    if (!selectedAnimal)
      return (
        <Card title="Animal record">
          <Text style={s.muted}>Register an animal to view its record.</Text>
        </Card>
      );
    const a = selectedAnimal;
    return (
      <>
        <Card title="Choose animal">
          <Select
            label="Animal"
            value={a.id}
            onChange={set("animal")}
            options={options}
          />
        </Card>
        <Card title="Identity and history">
          <Row label="Identifier" value={a.identifier || "Unassigned"} />
          <Row label="Species" value={a.species_name} />
          <Row label="Breed" value={a.breed_name || "—"} />
          <Row label="Sex" value={a.sex || "—"} />
          <Row label="Status" value={a.status} />
          <Row label="Quantity" value={String(a.quantity)} />
          <Row label="Born" value={a.born_on || "—"} />
          <Row label="Acquired" value={a.acquired_on || "—"} />
          <Row label="Location" value={a.location || "—"} />
          <Row
            label="Mother"
            value={a.mother_id ? animalName(a.mother_id) : "—"}
          />
          <Row
            label="Father"
            value={a.father_id ? animalName(a.father_id) : "—"}
          />
          <Row label="Supplier" value={contactName(a.supplier_id) || "—"} />
          <Row label="Customer" value={contactName(a.customer_id) || "—"} />
          <Row label="Sale date" value={a.sold_on || "—"} />
          <Row label="Death date" value={a.deceased_on || "—"} />
          {!!a.notes && <Text style={s.muted}>{a.notes}</Text>}
        </Card>
        <Card title="Events">
          {data?.events
            .filter((x) => x.animal_id === a.id)
            .sort((x, y) => y.event_date.localeCompare(x.event_date))
            .map((x) => (
              <Row
                key={x.id}
                label={`${x.event_date} · ${x.event_type}`}
                detail={x.notes || ""}
                value={
                  x.weight ? `${x.weight} ${x.weight_unit || ""}` : undefined
                }
              />
            ))}
          {!data?.events.some((x) => x.animal_id === a.id) && (
            <Text style={s.muted}>No events.</Text>
          )}
        </Card>
        <Card title="Health, breeding and production">
          {data?.health
            .filter((x) => x.animal_id === a.id)
            .map((x) => (
              <Row
                key={x.id}
                label={`${x.record_date} · Health`}
                detail={x.condition_name || x.notes || ""}
              />
            ))}
          {data?.breeding
            .filter((x) => x.animal_id === a.id)
            .map((x) => (
              <Row
                key={x.id}
                label={`${x.bred_on} · Breeding`}
                detail={x.birth_on ? `Birth ${x.birth_on}` : x.notes || ""}
              />
            ))}
          {data?.production
            .filter((x) => x.animal_id === a.id)
            .map((x) => (
              <Row
                key={x.id}
                label={`${x.produced_on} · ${x.product_name}`}
                value={`${x.quantity} ${x.unit}`}
              />
            ))}
        </Card>
      </>
    );
  }
  function contacts() {
    return (
      <>
        <Card title="Customer and supplier contacts">
          <Text style={s.muted}>
            Contacts are shared with Finance. Farm managers and authorised
            finance recorders can add them.
          </Text>
          <Select
            label="Type"
            value={form.contactKind || "customer"}
            onChange={set("contactKind")}
            options={[
              { value: "customer", label: "Customer" },
              { value: "supplier", label: "Supplier" },
            ]}
          />
          <Field
            label="Name"
            value={form.contactName || ""}
            onChange={set("contactName")}
          />
          <Field
            label="Phone"
            value={form.phone || ""}
            onChange={set("phone")}
          />
          <Field
            label="Email"
            value={form.email || ""}
            onChange={set("email")}
          />
          <Button
            label="Add contact"
            disabled={busy}
            onPress={() => {
              if (!form.contactName?.trim())
                return setError("Enter a contact name.");
              saveRow(
                "finance_parties",
                {
                  kind: form.contactKind || "customer",
                  name: form.contactName.trim(),
                  phone: form.phone || null,
                  email: form.email || null,
                },
                "Contact saved.",
              );
            }}
          />
        </Card>
        <Card title="Customers">
          {data?.contacts
            .filter((x) => x.kind === "customer")
            .map((x) => (
              <Row
                key={x.id}
                label={x.name}
                detail={x.phone || x.email || ""}
              />
            ))}
          {!data?.contacts.some((x) => x.kind === "customer") && (
            <Text style={s.muted}>No customers available to this account.</Text>
          )}
        </Card>
        <Card title="Suppliers">
          {data?.contacts
            .filter((x) => x.kind === "supplier")
            .map((x) => (
              <Row
                key={x.id}
                label={x.name}
                detail={x.phone || x.email || ""}
              />
            ))}
          {!data?.contacts.some((x) => x.kind === "supplier") && (
            <Text style={s.muted}>No suppliers available to this account.</Text>
          )}
        </Card>
      </>
    );
  }
  function reference() {
    return (
      <>
        <Card title="Farm reference terms">
          <Text style={s.muted}>
            Add species, breeds, conditions and production types used by your
            farm.
          </Text>
          <Select
            label="Category"
            value={form.termKind}
            onChange={set("termKind")}
            options={[
              { value: "species", label: "Species" },
              { value: "breed", label: "Breed or variety" },
              { value: "condition", label: "Condition" },
              { value: "production", label: "Production type" },
            ]}
          />
          <Field
            label="Name"
            value={form.termName || ""}
            onChange={set("termName")}
          />
          <Field
            label="Species scope (optional)"
            value={form.termSpecies || ""}
            onChange={set("termSpecies")}
          />
          <Button
            label="Add term"
            disabled={busy}
            onPress={() => {
              if (!form.termName?.trim()) return setError("Enter a term.");
              saveRow(
                "livestock_reference_terms",
                {
                  kind: form.termKind,
                  name: form.termName.trim(),
                  species_name: form.termSpecies || null,
                },
                "Reference term saved.",
              );
            }}
          />
        </Card>
        <Card title="Reference list">
          {data?.terms.map((x) => (
            <Row
              key={x.id}
              label={x.name}
              detail={[x.kind, x.species_name].filter(Boolean).join(" · ")}
            />
          ))}
          {!data?.terms.length && (
            <Text style={s.muted}>No terms configured.</Text>
          )}
        </Card>
      </>
    );
  }
  function identifiers() {
    return (
      <Card title="Farm numbering">
        <Text style={s.muted}>
          Owners can set a prefix and the next number for new animal tags.
          Existing tags are never rewritten.
        </Text>
        <Field
          label="Prefix"
          value={form.prefix ?? data?.identifierRule?.prefix ?? ""}
          onChange={set("prefix")}
        />
        <Field
          label="Next number"
          value={
            form.nextNumber ?? String(data?.identifierRule?.next_number ?? 1)
          }
          onChange={set("nextNumber")}
          numeric
        />
        <Field
          label="Number width"
          value={form.width ?? String(data?.identifierRule?.number_width ?? 5)}
          onChange={set("width")}
          numeric
        />
        <Button
          label="Save numbering"
          disabled={busy || role !== "owner"}
          onPress={() =>
            run(async () => {
              if (!farmId) throw new Error("Choose a farm.");
              await configureIdentifiers({
                farm_id: farmId,
                prefix: form.prefix ?? data?.identifierRule?.prefix,
                next_number: Number(
                  form.nextNumber ?? data?.identifierRule?.next_number ?? 1,
                ),
                number_width: Number(
                  form.width ?? data?.identifierRule?.number_width ?? 5,
                ),
                updated_at: new Date().toISOString(),
              });
            }, "Numbering saved.")
          }
        />
        {!!data?.identifierRule && (
          <Row
            label="Next identifier"
            value={`${data.identifierRule.prefix}${String(data.identifierRule.next_number).padStart(data.identifierRule.number_width, "0")}`}
          />
        )}
      </Card>
    );
  }
  function health() {
    return (
      <>
        <Card title="Health catalog">
          <Text style={s.muted}>
            Catalog entries and clinical details are farm-entered. Pelit does
            not prescribe medicines or doses.
          </Text>
          <Select
            label="Product category"
            value={form.category}
            onChange={set("category")}
            options={[
              { value: "medicine", label: "Medicine" },
              { value: "vaccine", label: "Vaccine" },
              { value: "vitamin", label: "Vitamin" },
              { value: "supplement", label: "Supplement" },
              { value: "other", label: "Other" },
            ]}
          />
          <Field
            label="Product name"
            value={form.product || ""}
            onChange={set("product")}
          />
          <Field
            label="Species scope (optional)"
            value={form.productSpecies || ""}
            onChange={set("productSpecies")}
          />
          <Button
            label="Add product"
            disabled={busy}
            onPress={() => {
              if (!form.product?.trim())
                return setError("Enter a product name.");
              saveRow(
                "livestock_health_products",
                {
                  category: form.category,
                  name: form.product.trim(),
                  species_name: form.productSpecies || null,
                },
                "Product saved.",
              );
            }}
          />
          <Field
            label="Care provider name"
            value={form.providerName || ""}
            onChange={set("providerName")}
          />
          <Field
            label="Provider phone"
            value={form.providerPhone || ""}
            onChange={set("providerPhone")}
          />
          <Button
            label="Add provider"
            secondary
            disabled={busy}
            onPress={() => {
              if (!form.providerName?.trim())
                return setError("Enter a provider name.");
              saveRow(
                "livestock_care_providers",
                {
                  name: form.providerName.trim(),
                  phone: form.providerPhone || null,
                },
                "Provider saved.",
              );
            }}
          />
        </Card>
        <Card title="Record care">
          <Select
            label="Animal"
            value={form.healthAnimal || ""}
            onChange={set("healthAnimal")}
            options={options}
          />
          <Field
            label="Date"
            value={form.date || ""}
            onChange={set("date")}
            placeholder="YYYY-MM-DD"
          />
          <Field
            label="Condition or reason"
            value={form.condition || ""}
            onChange={set("condition")}
          />
          <Select
            label="Product (optional)"
            value={form.healthProduct || ""}
            onChange={set("healthProduct")}
            options={[
              { value: "", label: "None" },
              ...(data?.products.map((x) => ({ value: x.id, label: x.name })) ||
                []),
            ]}
          />
          <Select
            label="Provider (optional)"
            value={form.healthProvider || ""}
            onChange={set("healthProvider")}
            options={[
              { value: "", label: "None" },
              ...(data?.providers.map((x) => ({
                value: x.id,
                label: x.name,
              })) || []),
            ]}
          />
          <Field
            label="Dose or instruction as given by provider"
            value={form.dose || ""}
            onChange={set("dose")}
          />
          <Field
            label="Next due date (optional)"
            value={form.nextDue || ""}
            onChange={set("nextDue")}
            placeholder="YYYY-MM-DD"
          />
          <Field
            label="Notes"
            value={form.healthNotes || ""}
            onChange={set("healthNotes")}
          />
          <Button
            label="Save health record"
            disabled={busy}
            onPress={() => {
              if (!form.healthAnimal || !form.date)
                return setError("Choose an animal and date.");
              saveRow(
                "livestock_health_records",
                {
                  animal_id: form.healthAnimal,
                  record_date: form.date,
                  condition_name: form.condition || null,
                  product_id: form.healthProduct || null,
                  provider_id: form.healthProvider || null,
                  dosage_note: form.dose || null,
                  next_due_on: form.nextDue || null,
                  notes: form.healthNotes || null,
                },
                "Health record saved.",
              );
            }}
          />
        </Card>
        <Card title="Products and providers">
          {data?.products.map((x) => (
            <Row
              key={x.id}
              label={x.name}
              detail={[x.category, x.species_name].filter(Boolean).join(" · ")}
            />
          ))}
          {data?.providers.map((x) => (
            <Row key={x.id} label={x.name} detail={x.phone || x.email || ""} />
          ))}
        </Card>
        <Card title="Health history">
          {data?.health
            .sort((a, b) => b.record_date.localeCompare(a.record_date))
            .slice(0, 100)
            .map((x) => (
              <Row
                key={x.id}
                label={`${x.record_date} · ${animalName(x.animal_id)}`}
                detail={[
                  x.condition_name,
                  data.products.find((p) => p.id === x.product_id)?.name,
                  x.notes,
                ]
                  .filter(Boolean)
                  .join(" · ")}
                value={x.next_due_on ? `Due ${x.next_due_on}` : undefined}
              />
            ))}
          {!data?.health.length && (
            <Text style={s.muted}>No health records.</Text>
          )}
        </Card>
      </>
    );
  }
  function breeding() {
    return (
      <>
        <Card title="Breeding and births">
          <Text style={s.muted}>
            Expected dates are entered by staff for the species and method in
            use.
          </Text>
          <Select
            label="Breeding animal"
            value={form.breedAnimal || ""}
            onChange={set("breedAnimal")}
            options={options}
          />
          <Select
            label="Mate (optional)"
            value={form.mate || ""}
            onChange={set("mate")}
            options={[{ value: "", label: "Unknown or external" }, ...options]}
          />
          <Field
            label="Breeding date"
            value={form.date || ""}
            onChange={set("date")}
            placeholder="YYYY-MM-DD"
          />
          <Field
            label="Confirmed on (optional)"
            value={form.confirmed || ""}
            onChange={set("confirmed")}
            placeholder="YYYY-MM-DD"
          />
          <Field
            label="Expected birth or hatch date (optional)"
            value={form.expected || ""}
            onChange={set("expected")}
            placeholder="YYYY-MM-DD"
          />
          <Field
            label="Actual birth or hatch date (optional)"
            value={form.birth || ""}
            onChange={set("birth")}
            placeholder="YYYY-MM-DD"
          />
          <Field
            label="Born alive"
            value={form.bornAlive || ""}
            onChange={set("bornAlive")}
            numeric
          />
          <Field
            label="Born still"
            value={form.bornStill || ""}
            onChange={set("bornStill")}
            numeric
          />
          <Field
            label="Weaned"
            value={form.weaned || ""}
            onChange={set("weaned")}
            numeric
          />
          <Field
            label="Weaned on (optional)"
            value={form.weanedOn || ""}
            onChange={set("weanedOn")}
            placeholder="YYYY-MM-DD"
          />
          <Field
            label="Notes"
            value={form.breedingNotes || ""}
            onChange={set("breedingNotes")}
          />
          <Button
            label="Save breeding record"
            disabled={busy}
            onPress={() => {
              if (!form.breedAnimal || !form.date)
                return setError("Choose an animal and breeding date.");
              saveRow(
                "livestock_breeding_records",
                {
                  animal_id: form.breedAnimal,
                  mate_id: form.mate || null,
                  bred_on: form.date,
                  confirmed_on: form.confirmed || null,
                  expected_on: form.expected || null,
                  birth_on: form.birth || null,
                  born_alive: form.bornAlive ? Number(form.bornAlive) : null,
                  born_still: form.bornStill ? Number(form.bornStill) : null,
                  weaned: form.weaned ? Number(form.weaned) : null,
                  weaned_on: form.weanedOn || null,
                  notes: form.breedingNotes || null,
                },
                "Breeding record saved.",
              );
            }}
          />
        </Card>
        <Card title="Breeding history">
          {data?.breeding
            .sort((a, b) => b.bred_on.localeCompare(a.bred_on))
            .map((x) => (
              <Row
                key={x.id}
                label={`${x.bred_on} · ${animalName(x.animal_id)}`}
                detail={`Expected ${x.expected_on || "not set"} · Actual ${x.birth_on || "not recorded"}`}
                value={
                  x.born_alive === null ? undefined : `${x.born_alive} alive`
                }
              />
            ))}
          {!data?.breeding.length && (
            <Text style={s.muted}>No breeding records.</Text>
          )}
        </Card>
        <Card title="Update birth or weaning outcome">
          <Select
            label="Breeding record"
            value={form.outcomeRecord || ""}
            onChange={(id) => {
              const record = data?.breeding.find((item) => item.id === id);
              setForm((old) => ({
                ...old,
                outcomeRecord: id,
                outcomeBirth: record?.birth_on || "",
                outcomeAlive:
                  record?.born_alive == null ? "" : String(record.born_alive),
                outcomeStill:
                  record?.born_still == null ? "" : String(record.born_still),
                outcomeWeaned:
                  record?.weaned == null ? "" : String(record.weaned),
                outcomeWeanedOn: record?.weaned_on || "",
                outcomeNotes: record?.notes || "",
              }));
            }}
            options={
              data?.breeding.map((item) => ({
                value: item.id,
                label: `${item.bred_on} · ${animalName(item.animal_id)}`,
              })) || []
            }
          />
          <Field
            label="Actual birth or hatch date"
            value={form.outcomeBirth || ""}
            onChange={set("outcomeBirth")}
            placeholder="YYYY-MM-DD"
          />
          <Field
            label="Born alive"
            value={form.outcomeAlive || ""}
            onChange={set("outcomeAlive")}
            numeric
          />
          <Field
            label="Born still"
            value={form.outcomeStill || ""}
            onChange={set("outcomeStill")}
            numeric
          />
          <Field
            label="Weaned"
            value={form.outcomeWeaned || ""}
            onChange={set("outcomeWeaned")}
            numeric
          />
          <Field
            label="Weaned on"
            value={form.outcomeWeanedOn || ""}
            onChange={set("outcomeWeanedOn")}
            placeholder="YYYY-MM-DD"
          />
          <Field
            label="Notes"
            value={form.outcomeNotes || ""}
            onChange={set("outcomeNotes")}
          />
          <Button
            label="Save outcome"
            disabled={busy || !canManage}
            onPress={() =>
              run(async () => {
                if (!form.outcomeRecord || !form.outcomeBirth)
                  throw new Error("Choose a breeding record and actual date.");
                await livestockAction("record_breeding_outcome", {
                  p_record: form.outcomeRecord,
                  p_birth: form.outcomeBirth,
                  p_alive:
                    form.outcomeAlive === "" ? null : Number(form.outcomeAlive),
                  p_still:
                    form.outcomeStill === "" ? null : Number(form.outcomeStill),
                  p_weaned:
                    form.outcomeWeaned === ""
                      ? null
                      : Number(form.outcomeWeaned),
                  p_weaned_on: form.outcomeWeanedOn || null,
                  p_notes: form.outcomeNotes || "",
                });
              }, "Breeding outcome saved.")
            }
          />
        </Card>
      </>
    );
  }
  function production() {
    return (
      <>
        <Card title="Record production">
          <Text style={s.muted}>
            Record milk, eggs, fiber, offspring outputs, or other production
            using the unit appropriate to the farm.
          </Text>
          <Select
            label="Animal or group"
            value={form.productionAnimal || ""}
            onChange={set("productionAnimal")}
            options={options}
          />
          <Field
            label="Date"
            value={form.date || ""}
            onChange={set("date")}
            placeholder="YYYY-MM-DD"
          />
          <Field
            label="Product or output"
            value={form.output || ""}
            onChange={set("output")}
          />
          <Field
            label="Quantity"
            value={form.outputQty || ""}
            onChange={set("outputQty")}
            numeric
          />
          <Field label="Unit" value={form.unit || ""} onChange={set("unit")} />
          <Field
            label="Notes"
            value={form.productionNotes || ""}
            onChange={set("productionNotes")}
          />
          <Button
            label="Save production"
            disabled={busy}
            onPress={() => {
              if (
                !form.productionAnimal ||
                !form.date ||
                !form.output?.trim() ||
                !form.unit?.trim() ||
                !(Number(form.outputQty) > 0)
              )
                return setError(
                  "Complete the production date, output, quantity and unit.",
                );
              saveRow(
                "livestock_production_records",
                {
                  animal_id: form.productionAnimal,
                  produced_on: form.date,
                  product_name: form.output.trim(),
                  quantity: Number(form.outputQty),
                  unit: form.unit.trim(),
                  notes: form.productionNotes || null,
                },
                "Production recorded.",
              );
            }}
          />
        </Card>
        <Card title="Production history">
          {data?.production
            .sort((a, b) => b.produced_on.localeCompare(a.produced_on))
            .slice(0, 150)
            .map((x) => (
              <Row
                key={x.id}
                label={`${x.produced_on} · ${x.product_name}`}
                detail={animalName(x.animal_id)}
                value={`${x.quantity} ${x.unit}`}
              />
            ))}
          {!data?.production.length && (
            <Text style={s.muted}>No production records.</Text>
          )}
        </Card>
      </>
    );
  }
  function care() {
    return (
      <>
        <Card title="Farm care plans">
          <Text style={s.muted}>
            Create your own species-appropriate plan and due dates. Clinical
            schedules are set by your farm and care providers.
          </Text>
          <Field
            label="Plan name"
            value={form.planName || ""}
            onChange={set("planName")}
          />
          <Field
            label="Species scope (optional)"
            value={form.planSpecies || ""}
            onChange={set("planSpecies")}
          />
          <Field
            label="Description"
            value={form.planDescription || ""}
            onChange={set("planDescription")}
          />
          <Button
            label="Create plan"
            disabled={busy}
            onPress={() => {
              if (!form.planName?.trim()) return setError("Enter a plan name.");
              saveRow(
                "livestock_care_plans",
                {
                  name: form.planName.trim(),
                  species_name: form.planSpecies || null,
                  description: form.planDescription || null,
                },
                "Care plan created.",
              );
            }}
          />
        </Card>
        <Card title="Schedule care task">
          <Select
            label="Plan"
            value={form.plan || ""}
            onChange={set("plan")}
            options={
              data?.plans.map((x) => ({ value: x.id, label: x.name })) || []
            }
          />
          <Select
            label="Animal"
            value={form.careAnimal || ""}
            onChange={set("careAnimal")}
            options={options}
          />
          <Field
            label="Task"
            value={form.taskTitle || ""}
            onChange={set("taskTitle")}
          />
          <Field
            label="Due on"
            value={form.due || ""}
            onChange={set("due")}
            placeholder="YYYY-MM-DD"
          />
          <Field
            label="Notes"
            value={form.taskNotes || ""}
            onChange={set("taskNotes")}
          />
          <Button
            label="Schedule task"
            disabled={busy}
            onPress={() => {
              if (
                !form.plan ||
                !form.careAnimal ||
                !form.taskTitle?.trim() ||
                !form.due
              )
                return setError("Choose a plan, animal, task and due date.");
              saveRow(
                "livestock_care_tasks",
                {
                  plan_id: form.plan,
                  animal_id: form.careAnimal,
                  title: form.taskTitle.trim(),
                  due_on: form.due,
                  notes: form.taskNotes || null,
                },
                "Care task scheduled.",
              );
            }}
          />
        </Card>
        <Card title="Open tasks">
          {data?.tasks
            .filter((x) => !x.completed_on)
            .sort((a, b) => a.due_on.localeCompare(b.due_on))
            .map((x) => (
              <View key={x.id} style={s.record}>
                <Row
                  label={x.title}
                  detail={`${animalName(x.animal_id)} · ${data.plans.find((p) => p.id === x.plan_id)?.name || "Plan"}`}
                  value={`Due ${x.due_on}`}
                />
                <Button
                  label="Mark complete"
                  secondary
                  disabled={busy || !canManage}
                  onPress={() =>
                    run(
                      () =>
                        updateLivestockRecord("livestock_care_tasks", x.id, {
                          completed_on: today(),
                        }),
                      "Task completed.",
                    )
                  }
                />
              </View>
            ))}
          {!data?.tasks.some((x) => !x.completed_on) && (
            <Text style={s.muted}>No open tasks.</Text>
          )}
        </Card>
        <Card title="Plans">
          {data?.plans.map((x) => (
            <Row
              key={x.id}
              label={x.name}
              detail={x.species_name || x.description || "All species"}
            />
          ))}
          {!data?.plans.length && (
            <Text style={s.muted}>No plans created.</Text>
          )}
        </Card>
      </>
    );
  }
  function monthly() {
    const month = form.month || today().slice(0, 7);
    const produced =
      data?.production.filter((x) => x.produced_on.startsWith(month)) || [];
    const births =
      data?.breeding.filter((x) => x.birth_on?.startsWith(month)) || [];
    const exits = animals.filter(
      (x) => x.sold_on?.startsWith(month) || x.deceased_on?.startsWith(month),
    );
    const grouped = new Map<string, number>();
    produced.forEach((x) => {
      const key = `${x.product_name} (${x.unit})`;
      grouped.set(key, (grouped.get(key) || 0) + Number(x.quantity));
    });
    return (
      <>
        <Card title="Report period">
          <Field
            label="Month"
            value={month}
            onChange={set("month")}
            placeholder="YYYY-MM"
          />
          <Text style={s.muted}>Calculated from saved farm records.</Text>
        </Card>
        <Card title="Production totals">
          {[...grouped].map(([key, total]) => (
            <Row key={key} label={key} value={count(total)} />
          ))}
          {!grouped.size && (
            <Text style={s.muted}>No production this month.</Text>
          )}
        </Card>
        <Card title="Birth and hatch records">
          {births.map((x) => (
            <Row
              key={x.id}
              label={`${x.birth_on} · ${animalName(x.animal_id)}`}
              detail={`Born alive ${x.born_alive ?? "not entered"} · Born still ${x.born_still ?? "not entered"}`}
            />
          ))}
          {!births.length && (
            <Text style={s.muted}>No births recorded this month.</Text>
          )}
        </Card>
        <Card title="Sales and losses">
          {exits.map((x) => (
            <Row
              key={x.id}
              label={animalName(x.id)}
              detail={x.sold_on || x.deceased_on || ""}
              value={x.status}
            />
          ))}
          {!exits.length && (
            <Text style={s.muted}>No sales or losses this month.</Text>
          )}
        </Card>
      </>
    );
  }
  const content = () => {
    switch (section) {
      case "overview":
        return overview();
      case "animals":
        return register();
      case "activity":
        return activity();
      case "profile":
        return profile();
      case "contacts":
        return contacts();
      case "reference":
        return reference();
      case "identifiers":
        return identifiers();
      case "health":
        return health();
      case "breeding":
        return breeding();
      case "production":
        return production();
      case "care":
        return care();
      case "monthly":
        return monthly();
    }
  };
  return (
    <ScrollView
      ref={pageRef}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={s.page}
    >
      <Pressable onPress={onBack}>
        <Text style={s.back}>← Back to overview</Text>
      </Pressable>
      <Text style={s.title}>Livestock management</Text>
      <Text style={s.subtitle}>{farm.name} · Records for every species</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={s.tabs}
      >
        {sections.map((x) => (
          <Pressable
            key={x.id}
            onPress={() => {
              setSection(x.id);
              setError("");
              setNotice("");
              pageRef.current?.scrollTo({ y: 0, animated: true });
            }}
            style={[s.tab, section === x.id && s.activeTab]}
          >
            <Text style={[s.tabText, section === x.id && s.activeText]}>
              {x.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
      {loading && <Text style={s.muted}>Loading livestock records…</Text>}
      {!!error && (
        <Card title="Action needed">
          <Text style={s.error}>{error}</Text>
          <Button label="Retry" secondary onPress={refresh} />
        </Card>
      )}
      {!!notice && (
        <Text accessibilityLiveRegion="polite" style={s.notice}>
          {notice}
        </Text>
      )}
      {!loading && data && content()}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: {
    padding: 24,
    paddingBottom: 80,
    width: "100%",
    maxWidth: 1100,
    alignSelf: "center",
  },
  back: { color: colors.primary, fontSize: 13, marginBottom: 20 },
  title: { fontSize: 30, color: colors.ink, fontWeight: "500" },
  subtitle: {
    fontSize: 14,
    color: colors.muted,
    marginTop: 7,
    marginBottom: 24,
  },
  tabs: { flexGrow: 0, marginBottom: 22 },
  tab: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  activeTab: { borderColor: colors.primary, borderBottomWidth: 2 },
  tabText: { color: colors.muted, fontSize: 13 },
  activeText: { color: colors.primary, fontWeight: "600" },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 8,
    padding: 18,
    marginBottom: 18,
  },
  cardTitle: {
    fontSize: 17,
    color: colors.ink,
    fontWeight: "600",
    marginBottom: 15,
  },
  field: { marginTop: 10, marginBottom: 8 },
  label: { fontSize: 12, color: colors.muted, marginBottom: 6 },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 5,
    backgroundColor: colors.card,
    paddingHorizontal: 12,
    justifyContent: "center",
    color: colors.ink,
    fontSize: 14,
  },
  choices: {
    maxHeight: 180,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  choice: {
    minHeight: 42,
    padding: 10,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  value: { color: colors.ink, fontSize: 14 },
  button: {
    backgroundColor: colors.primary,
    paddingHorizontal: 17,
    minHeight: 42,
    alignSelf: "flex-start",
    justifyContent: "center",
    borderRadius: 5,
    marginTop: 12,
  },
  secondaryButton: { backgroundColor: colors.primarySoft },
  buttonText: { color: "#fff", fontWeight: "600", fontSize: 13 },
  secondaryText: { color: colors.primaryDark },
  disabled: { opacity: 0.45 },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 14,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  rowText: { flex: 1 },
  rowLabel: { color: colors.ink, fontSize: 14 },
  rowValue: {
    color: colors.primaryDark,
    fontSize: 13,
    fontWeight: "600",
    textAlign: "right",
  },
  muted: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  record: { marginBottom: 12 },
  error: { color: colors.error, fontSize: 13, marginBottom: 10 },
  notice: { color: colors.success, fontSize: 13, marginBottom: 14 },
});
