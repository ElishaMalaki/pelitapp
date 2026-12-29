import { useEffect, useMemo, useState } from "react";
import {
  Pressable,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { Ionicons } from "@expo/vector-icons";
import { Session } from "@supabase/supabase-js";
import { colors, spacing } from "./src/theme";
import { Language, t } from "./src/i18n";
import { Farm } from "./src/storage";
import { createFarmForUser, listMyFarms, signOut } from "./src/lib/core";
import { isSupabaseConfigured, supabase } from "./src/lib/supabase";
import {
  createCropActivity,
  createCropCycle,
  createCropHarvest,
  createField,
  CropActivity,
  CropCycle,
  CropHarvest,
  Field,
  listCropActivities,
  listCropHarvests,
  listCropCycles,
  listFields,
} from "./src/lib/crop";
import {
  Animal,
  AnimalEvent,
  createAnimal,
  createAnimalEvent,
  listAnimalEvents,
  listAnimals,
} from "./src/lib/livestock";
import {
  createInventoryItem,
  createInventoryMovement,
  inventoryOnHand,
  InventoryItem,
  InventoryMovement,
  listInventoryItems,
  listInventoryMovements,
} from "./src/lib/inventory";
import {
  createFinanceTransaction,
  FinanceTransaction,
  financeTotals,
  listFinanceTransactions,
} from "./src/lib/finance";
import {
  createFarmTask,
  FarmTask,
  listFarmTasks,
  updateFarmTaskStatus,
} from "./src/lib/tasks";
import { listTeamMembers, TeamMember } from "./src/lib/team";
import { Workspace, Wordmark, Destination } from "./src/ui/Workspace";
import { Dashboard } from "./src/ui/Dashboard";
import { Records } from "./src/ui/Records";
import { ReportsScreen } from "./src/ui/Reports";
import { AuthScreen } from "./src/ui/Auth";
import { FinanceWorkspace } from "./src/ui/FinanceWorkspace";
import { LivestockWorkspace } from "./src/ui/LivestockWorkspace";
import { PublicSite } from "./src/site/PublicSite";
import { useSiteRoute } from "./src/site/routes";

const types: Farm["type"][] = ["crop", "livestock", "mixed"];

export default function App() {
  const { route, navigate } = useSiteRoute();
  useEffect(() => {
    if (
      Platform.OS === "web" &&
      (route === "/app" || route === "/app/register")
    ) {
      document.title = "Pelit — Farm workspace";
    }
  }, [route]);
  if (Platform.OS === "web" && route !== "/app" && route !== "/app/register") {
    return <PublicSite route={route} navigate={navigate} />;
  }
  return (
    <FarmApplication
      initialRegister={route === "/app/register"}
      onHome={Platform.OS === "web" ? () => navigate("/") : undefined}
    />
  );
}

function FarmApplication({
  initialRegister,
  onHome,
}: {
  initialRegister: boolean;
  onHome?: () => void;
}) {
  const [language, setLanguage] = useState<Language>("en");
  const [session, setSession] = useState<Session | null>(null);
  const [farm, setFarm] = useState<Farm | null>(null);
  const [farms, setFarms] = useState<Farm[]>([]);
  const [farmLoading, setFarmLoading] = useState(false);
  const [farmError, setFarmError] = useState("");
  const [fields, setFields] = useState<Field[]>([]);
  const [cycles, setCycles] = useState<CropCycle[]>([]);
  const [activities, setActivities] = useState<CropActivity[]>([]);
  const [harvests, setHarvests] = useState<CropHarvest[]>([]);
  const [animals, setAnimals] = useState<Animal[]>([]);
  const [animalEvents, setAnimalEvents] = useState<AnimalEvent[]>([]);
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [inventoryMovements, setInventoryMovements] = useState<
    InventoryMovement[]
  >([]);
  const [financeTransactions, setFinanceTransactions] = useState<
    FinanceTransaction[]
  >([]);
  const [farmTasks, setFarmTasks] = useState<FarmTask[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [screen, setScreen] = useState<
    | "dashboard"
    | "records"
    | "fields"
    | "cycle"
    | "activity"
    | "harvest"
    | "livestock"
    | "animalEvent"
    | "inventory"
    | "finance"
    | "tasks"
    | "team"
    | "reports"
  >("dashboard");
  const [loading, setLoading] = useState(true);
  const [recordsLoading, setRecordsLoading] = useState(false);
  const [recordsError, setRecordsError] = useState(false);
  const [reload, setReload] = useState(0);
  const copy = useMemo(() => t(language), [language]);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) =>
      setSession(nextSession),
    );
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session?.user) {
      setFarm(null);
      setFarms([]);
      return;
    }
    let active = true;
    setFarmLoading(true);
    setFarmError("");
    listMyFarms(session.user)
      .then((available) => {
        if (!active) return;
        setFarms(available);
        setFarm(
          (current) =>
            available.find((item) => item.id === current?.id) ??
            available[0] ??
            null,
        );
      })
      .catch((error) => {
        if (active) setFarmError(error.message ?? "Could not load farms.");
      })
      .finally(() => {
        if (active) setFarmLoading(false);
      });
    return () => {
      active = false;
    };
  }, [session?.user.id]);

  useEffect(() => {
    setFields([]);
    setCycles([]);
    setActivities([]);
    setHarvests([]);
    setAnimals([]);
    setAnimalEvents([]);
    setInventoryItems([]);
    setInventoryMovements([]);
    setFinanceTransactions([]);
    setFarmTasks([]);
    setTeamMembers([]);
    if (!farm?.id) return;
    let active = true;
    setRecordsLoading(true);
    setRecordsError(false);
    Promise.allSettled([
      listFields(farm.id).then((data) => {
        if (active) setFields(data);
      }),
      listCropCycles(farm.id).then((data) => {
        if (active) setCycles(data);
      }),
      listCropActivities(farm.id).then((data) => {
        if (active) setActivities(data);
      }),
      listCropHarvests(farm.id).then((data) => {
        if (active) setHarvests(data);
      }),
      listAnimals(farm.id).then((data) => {
        if (active) setAnimals(data);
      }),
      listAnimalEvents(farm.id).then((data) => {
        if (active) setAnimalEvents(data);
      }),
      listInventoryItems(farm.id).then((data) => {
        if (active) setInventoryItems(data);
      }),
      listInventoryMovements(farm.id).then((data) => {
        if (active) setInventoryMovements(data);
      }),
      listFinanceTransactions(farm.id).then((data) => {
        if (active) setFinanceTransactions(data);
      }),
      listFarmTasks(farm.id).then((data) => {
        if (active) setFarmTasks(data);
      }),
      listTeamMembers(farm.id).then((data) => {
        if (active) setTeamMembers(data);
      }),
    ]).then((results) => {
      if (active) {
        setRecordsError(results.some((result) => result.status === "rejected"));
        setRecordsLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [farm?.id, reload]);

  if (!isSupabaseConfigured)
    return (
      <MessageScreen
        title="Supabase setup needed"
        body="Add EXPO_PUBLIC_SUPABASE_ANON_KEY to .env.local, then restart Expo."
      />
    );
  if (loading)
    return (
      <MessageScreen
        title="Loading Pelit"
        body="Preparing your secure farm workspace…"
      />
    );
  if (!session)
    return (
      <AuthScreen
        key={initialRegister ? "register" : "login"}
        initialRegister={initialRegister}
        onHome={onHome}
        copy={copy}
        onLanguage={() => setLanguage(language === "en" ? "sw" : "en")}
      />
    );
  if (farmLoading)
    return (
      <MessageScreen title="Loading farms" body="Checking your farm access…" />
    );
  if (farmError)
    return <MessageScreen title="Farm access unavailable" body={farmError} />;
  if (!farm)
    return (
      <FarmSetup
        copy={copy}
        user={session.user}
        onCreated={(created: Farm) => {
          setFarms([created]);
          setFarm(created);
        }}
        onLanguage={() => setLanguage(language === "en" ? "sw" : "en")}
      />
    );
  const renderScreen = () => {
    if (screen === "records")
      return (
        <Records
          copy={copy}
          onOpenFields={() => setScreen("fields")}
          onOpenCycle={() => setScreen("cycle")}
          onOpenActivity={() => setScreen("activity")}
          onOpenHarvest={() => setScreen("harvest")}
          onOpenLivestock={() => setScreen("livestock")}
          onOpenAnimalEvent={() => setScreen("animalEvent")}
          onOpenInventory={() => setScreen("inventory")}
          onOpenFinance={() => setScreen("finance")}
        />
      );
    if (screen === "fields")
      return (
        <FieldsScreen
          copy={copy}
          farm={farm}
          user={session.user}
          fields={fields}
          onCreated={(field: Field) => {
            setFields([field, ...fields]);
            setScreen("dashboard");
          }}
          onBack={() => setScreen("dashboard")}
          onLanguage={() => setLanguage(language === "en" ? "sw" : "en")}
        />
      );
    if (screen === "cycle")
      return (
        <CycleScreen
          copy={copy}
          farm={farm}
          user={session.user}
          fields={fields}
          cycles={cycles}
          onCreated={(cycle: CropCycle) => {
            setCycles([cycle, ...cycles]);
            setScreen("dashboard");
          }}
          onBack={() => setScreen("dashboard")}
          onLanguage={() => setLanguage(language === "en" ? "sw" : "en")}
        />
      );
    if (screen === "activity")
      return (
        <ActivityScreen
          copy={copy}
          farm={farm}
          user={session.user}
          cycles={cycles}
          activities={activities}
          onCreated={(activity: CropActivity) => {
            setActivities([activity, ...activities]);
            setScreen("dashboard");
          }}
          onBack={() => setScreen("dashboard")}
          onLanguage={() => setLanguage(language === "en" ? "sw" : "en")}
        />
      );
    if (screen === "harvest")
      return (
        <HarvestScreen
          copy={copy}
          farm={farm}
          user={session.user}
          cycles={cycles}
          harvests={harvests}
          onCreated={(harvest: CropHarvest) => {
            setHarvests([harvest, ...harvests]);
            setScreen("dashboard");
          }}
          onBack={() => setScreen("dashboard")}
          onLanguage={() => setLanguage(language === "en" ? "sw" : "en")}
        />
      );
    if (screen === "livestock")
      return (
        <LivestockWorkspace
          key={farm.id}
          farm={farm}
          user={session.user}
          onBack={() => setScreen("dashboard")}
          onChanged={() => setReload((value) => value + 1)}
          role={
            teamMembers.find((member) => member.user_id === session.user.id)
              ?.role ?? null
          }
        />
      );
    if (screen === "animalEvent")
      return (
        <AnimalEventScreen
          copy={copy}
          farm={farm}
          user={session.user}
          animals={animals}
          events={animalEvents}
          onCreated={(event: AnimalEvent) => {
            setAnimalEvents([event, ...animalEvents]);
            setScreen("dashboard");
          }}
          onBack={() => setScreen("dashboard")}
          onLanguage={() => setLanguage(language === "en" ? "sw" : "en")}
        />
      );
    if (screen === "inventory")
      return (
        <InventoryScreen
          copy={copy}
          farm={farm}
          user={session.user}
          items={inventoryItems}
          movements={inventoryMovements}
          onItemCreated={(item: InventoryItem) =>
            setInventoryItems([item, ...inventoryItems])
          }
          onMovementCreated={(movement: InventoryMovement) =>
            setInventoryMovements([movement, ...inventoryMovements])
          }
          onBack={() => setScreen("dashboard")}
          onLanguage={() => setLanguage(language === "en" ? "sw" : "en")}
        />
      );
    if (screen === "finance")
      return (
        <FinanceWorkspace
          key={farm.id}
          farm={farm}
          user={session.user}
          animals={animals}
          team={teamMembers}
          legacy={financeTransactions}
          onBack={() => setScreen("dashboard")}
        />
      );
    if (screen === "tasks")
      return (
        <TasksScreen
          copy={copy}
          farm={farm}
          user={session.user}
          tasks={farmTasks}
          onCreated={(task: FarmTask) => setFarmTasks([...farmTasks, task])}
          onStatusChanged={(taskId: string, status: FarmTask["status"]) =>
            setFarmTasks(
              farmTasks.map((task) =>
                task.id === taskId ? { ...task, status } : task,
              ),
            )
          }
          onBack={() => setScreen("dashboard")}
          onLanguage={() => setLanguage(language === "en" ? "sw" : "en")}
        />
      );
    if (screen === "team")
      return (
        <TeamScreen
          copy={copy}
          members={teamMembers}
          onReports={() => setScreen("reports")}
          onBack={() => setScreen("dashboard")}
          onLanguage={() => setLanguage(language === "en" ? "sw" : "en")}
        />
      );
    if (screen === "reports")
      return (
        <ReportsScreen
          copy={copy}
          fields={fields}
          cycles={cycles}
          harvests={harvests}
          animals={animals}
          inventoryItems={inventoryItems}
          inventoryMovements={inventoryMovements}
          financeTransactions={financeTransactions}
          farmTasks={farmTasks}
          teamMembers={teamMembers}
          onBack={() => setScreen("dashboard")}
          onLanguage={() => setLanguage(language === "en" ? "sw" : "en")}
        />
      );
    return (
      <Dashboard
        recordsUnavailable={recordsLoading || recordsError}
        copy={copy}
        farm={farm}
        fields={fields}
        cycles={cycles}
        activities={activities}
        harvests={harvests}
        animals={animals}
        animalEvents={animalEvents}
        inventoryItems={inventoryItems}
        financeTransactions={financeTransactions}
        farmTasks={farmTasks}
        teamMembers={teamMembers}
        userEmail={session.user.email ?? ""}
        onSignOut={signOut}
        onOpenFields={() => setScreen("fields")}
        onOpenCycle={() => setScreen("cycle")}
        onOpenActivity={() => setScreen("activity")}
        onOpenHarvest={() => setScreen("harvest")}
        onOpenLivestock={() => setScreen("livestock")}
        onOpenAnimalEvent={() => setScreen("animalEvent")}
        onOpenInventory={() => setScreen("inventory")}
        onOpenFinance={() => setScreen("finance")}
        onOpenTasks={() => setScreen("tasks")}
        onOpenTeam={() => setScreen("team")}
        onOpenReports={() => setScreen("reports")}
        onLanguage={() => setLanguage(language === "en" ? "sw" : "en")}
      />
    );
  };
  const active: Destination = [
    "dashboard",
    "records",
    "tasks",
    "reports",
    "team",
  ].includes(screen)
    ? (screen as Destination)
    : "records";
  return (
    <Workspace
      recordsLoading={recordsLoading}
      recordsError={recordsError}
      onRetry={() => setReload((value) => value + 1)}
      active={active}
      farmName={farm.name}
      farms={farms}
      selectedFarmId={farm.id}
      onSelectFarm={(id) => {
        const chosen = farms.find((item) => item.id === id);
        if (chosen) {
          setFarm(chosen);
          setScreen("dashboard");
        }
      }}
      email={session.user.email ?? ""}
      language={language}
      onNavigate={setScreen}
      onLanguage={() => setLanguage(language === "en" ? "sw" : "en")}
      onSignOut={signOut}
    >
      {renderScreen()}
    </Workspace>
  );
}

function FarmSetup({ copy, user, onCreated, onLanguage }: any) {
  const [name, setName] = useState("");
  const [type, setType] = useState<Farm["type"]>("mixed");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit() {
    setBusy(true);
    setError("");
    try {
      onCreated(
        await createFarmForUser(user, { name: name.trim() || "My farm", type }),
      );
    } catch (e: any) {
      setError(e.message ?? "Could not create farm.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.setupContainer}
      >
        <View style={styles.topLine}>
          <Brand />
          <LanguageButton copy={copy} onPress={onLanguage} />
        </View>
        <View style={styles.eyebrow}>
          <View style={styles.dot} />
          <Text style={styles.eyebrowText}>PELIT FARM · FIRST SETUP</Text>
        </View>
        <Text style={styles.title}>{copy.setupTitle}</Text>
        <Text style={styles.body}>{copy.setupBody}</Text>
        <View style={styles.formCard}>
          <Text style={styles.label}>{copy.farmName}</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="e.g. Mwangaza Farm"
            placeholderTextColor="#8C7C6C"
            style={styles.input}
          />
          <Text style={[styles.label, { marginTop: spacing.lg }]}>
            {copy.farmType}
          </Text>
          <View style={styles.typeGrid}>
            {types.map((item) => (
              <Pressable
                key={item}
                onPress={() => setType(item)}
                style={[
                  styles.typeOption,
                  type === item && styles.typeOptionActive,
                ]}
              >
                <Ionicons
                  name={
                    item === "crop"
                      ? "leaf-outline"
                      : item === "livestock"
                        ? "paw-outline"
                        : "layers-outline"
                  }
                  size={22}
                  color={type === item ? colors.green : colors.muted}
                />
                <Text
                  style={[
                    styles.typeText,
                    type === item && styles.typeTextActive,
                  ]}
                >
                  {copy[item]}
                </Text>
                {type === item && (
                  <Ionicons
                    name="checkmark-circle"
                    size={18}
                    color={colors.green}
                    style={styles.check}
                  />
                )}
              </Pressable>
            ))}
          </View>
          {!!error && <Text style={styles.error}>{error}</Text>}
          <Pressable
            disabled={busy}
            onPress={submit}
            style={[styles.primary, busy && { opacity: 0.6 }]}
          >
            <Text style={styles.primaryText}>
              {busy ? copy.working : copy.continue}
            </Text>
            <Ionicons name="arrow-forward" size={19} color="#fff" />
          </Pressable>
        </View>
        <Text style={styles.footnote}>{copy.secureSetup}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function FieldsScreen({
  copy,
  farm,
  user,
  fields,
  onCreated,
  onBack,
  onLanguage,
}: any) {
  const [name, setName] = useState("");
  const [area, setArea] = useState("");
  const [unit, setUnit] = useState<Field["area_unit"]>("ha");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit() {
    if (!name.trim() || !farm.id) {
      setError(copy.fieldNameRequired);
      return;
    }
    setBusy(true);
    setError("");
    try {
      onCreated(await createField(user, farm.id, name, area, unit));
    } catch (e: any) {
      setError(e.message ?? copy.fieldCreateError);
    } finally {
      setBusy(false);
    }
  }
  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.setupContainer}
      >
        <View style={styles.topLine}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to overview"
            onPress={onBack}
            style={styles.back}
          >
            <Ionicons name="arrow-back" size={18} color={colors.ink} />
            <Text style={styles.helper}>Back to overview</Text>
          </Pressable>
        </View>
        <Text style={styles.title}>{copy.fields}</Text>
        <Text style={styles.body}>{copy.fieldsBody}</Text>
        <View style={styles.formCard}>
          <Text style={styles.label}>{copy.fieldName}</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="e.g. North Block"
            placeholderTextColor="#8C7C6C"
            style={styles.input}
          />
          <Text style={[styles.label, { marginTop: spacing.md }]}>
            {copy.area}
          </Text>
          <View style={styles.areaRow}>
            <TextInput
              value={area}
              onChangeText={setArea}
              keyboardType="decimal-pad"
              placeholder="Optional"
              placeholderTextColor="#8C7C6C"
              style={[styles.input, { flex: 1 }]}
            />
            {(["ha", "acre", "sqm"] as const).map((item) => (
              <Pressable
                key={item}
                onPress={() => setUnit(item)}
                style={[styles.unit, unit === item && styles.unitActive]}
              >
                <Text
                  style={[
                    styles.unitText,
                    unit === item && styles.unitTextActive,
                  ]}
                >
                  {item}
                </Text>
              </Pressable>
            ))}
          </View>
          {!!error && <Text style={styles.error}>{error}</Text>}
          <Pressable
            disabled={busy}
            onPress={submit}
            style={[styles.primary, busy && { opacity: 0.6 }]}
          >
            <Text style={styles.primaryText}>
              {busy ? copy.working : copy.saveField}
            </Text>
            <Ionicons name="checkmark" size={19} color="#fff" />
          </Pressable>
        </View>
        <Text style={styles.sectionTitle}>{copy.savedFields}</Text>
        {fields.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="map-outline" size={27} color={colors.green} />
            <Text style={styles.emptyText}>{copy.noFields}</Text>
          </View>
        ) : (
          fields.map((field: Field) => (
            <View style={styles.fieldRow} key={field.id}>
              <View style={styles.fieldIcon}>
                <Ionicons name="leaf-outline" size={20} color={colors.green} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldNameText}>{field.name}</Text>
                <Text style={styles.fieldMeta}>
                  {field.area
                    ? `${field.area} ${field.area_unit}`
                    : copy.areaNotSet}
                </Text>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function CycleScreen({
  copy,
  farm,
  user,
  fields,
  cycles,
  onCreated,
  onBack,
  onLanguage,
}: any) {
  const [fieldId, setFieldId] = useState<string>(fields[0]?.id ?? "");
  const [cropName, setCropName] = useState("");
  const [seasonName, setSeasonName] = useState("");
  const [plantedOn, setPlantedOn] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit() {
    if (!farm.id || !fieldId || !cropName.trim()) {
      setError(copy.cycleRequired);
      return;
    }
    setBusy(true);
    setError("");
    try {
      onCreated(
        await createCropCycle(
          user,
          farm.id,
          fieldId,
          cropName,
          seasonName,
          plantedOn,
        ),
      );
    } catch (e: any) {
      setError(e.message ?? copy.cycleCreateError);
    } finally {
      setBusy(false);
    }
  }
  const fieldName = (id: string) =>
    fields.find((field: Field) => field.id === id)?.name ?? copy.unknownField;
  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.setupContainer}
      >
        <View style={styles.topLine}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to overview"
            onPress={onBack}
            style={styles.back}
          >
            <Ionicons name="arrow-back" size={18} color={colors.ink} />
            <Text style={styles.helper}>Back to overview</Text>
          </Pressable>
        </View>
        <Text style={styles.title}>{copy.newCycle}</Text>
        <Text style={styles.body}>{copy.cycleBody}</Text>
        {fields.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="map-outline" size={28} color={colors.green} />
            <Text style={styles.emptyText}>{copy.addFieldFirst}</Text>
          </View>
        ) : (
          <>
            <View style={styles.formCard}>
              <Text style={styles.label}>{copy.fieldName}</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.choiceRow}
              >
                {fields.map((field: Field) => (
                  <Pressable
                    key={field.id}
                    onPress={() => setFieldId(field.id)}
                    style={[
                      styles.choice,
                      fieldId === field.id && styles.choiceActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.choiceText,
                        fieldId === field.id && styles.choiceTextActive,
                      ]}
                    >
                      {field.name}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
              <Text style={[styles.label, { marginTop: spacing.md }]}>
                {copy.cropName}
              </Text>
              <TextInput
                value={cropName}
                onChangeText={setCropName}
                placeholder="e.g. Maize"
                placeholderTextColor="#8C7C6C"
                style={styles.input}
              />
              <Text style={[styles.label, { marginTop: spacing.md }]}>
                {copy.season}
              </Text>
              <TextInput
                value={seasonName}
                onChangeText={setSeasonName}
                placeholder="e.g. 2027 long rains"
                placeholderTextColor="#8C7C6C"
                style={styles.input}
              />
              <Text style={[styles.label, { marginTop: spacing.md }]}>
                {copy.plantedOn}
              </Text>
              <TextInput
                value={plantedOn}
                onChangeText={setPlantedOn}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#8C7C6C"
                style={styles.input}
              />
              <Text style={styles.helper}>{copy.dateHelper}</Text>
              {!!error && <Text style={styles.error}>{error}</Text>}
              <Pressable
                disabled={busy}
                onPress={submit}
                style={[styles.primary, busy && { opacity: 0.6 }]}
              >
                <Text style={styles.primaryText}>
                  {busy ? copy.working : copy.saveCycle}
                </Text>
                <Ionicons name="checkmark" size={19} color="#fff" />
              </Pressable>
            </View>
            <Text style={styles.sectionTitle}>{copy.currentCycles}</Text>
            {cycles.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>{copy.noCycles}</Text>
              </View>
            ) : (
              cycles.map((cycle: CropCycle) => (
                <View style={styles.fieldRow} key={cycle.id}>
                  <View style={styles.fieldIcon}>
                    <Ionicons
                      name="leaf-outline"
                      size={20}
                      color={colors.green}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fieldNameText}>{cycle.crop_name}</Text>
                    <Text style={styles.fieldMeta}>
                      {fieldName(cycle.field_id)} · {cycle.status}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function ActivityScreen({
  copy,
  farm,
  user,
  cycles,
  activities,
  onCreated,
  onBack,
  onLanguage,
}: any) {
  const [cycleId, setCycleId] = useState<string>(cycles[0]?.id ?? "");
  const [activityType, setActivityType] =
    useState<CropActivity["activity_type"]>("scouting");
  const [activityDate, setActivityDate] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const activityTypes: CropActivity["activity_type"][] = [
    "planting",
    "weeding",
    "fertilising",
    "spraying",
    "irrigation",
    "scouting",
    "other",
  ];
  async function submit() {
    if (!farm.id || !cycleId) {
      setError(copy.activityRequired);
      return;
    }
    setBusy(true);
    setError("");
    try {
      onCreated(
        await createCropActivity(
          user,
          farm.id,
          cycleId,
          activityType,
          activityDate,
          notes,
        ),
      );
    } catch (e: any) {
      setError(e.message ?? copy.activityCreateError);
    } finally {
      setBusy(false);
    }
  }
  const cycleName = (id: string) =>
    cycles.find((cycle: CropCycle) => cycle.id === id)?.crop_name ??
    copy.unknownCycle;
  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.setupContainer}
      >
        <View style={styles.topLine}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to overview"
            onPress={onBack}
            style={styles.back}
          >
            <Ionicons name="arrow-back" size={18} color={colors.ink} />
            <Text style={styles.helper}>Back to overview</Text>
          </Pressable>
        </View>
        <Text style={styles.title}>{copy.newActivity}</Text>
        <Text style={styles.body}>{copy.activityBody}</Text>
        {cycles.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="analytics-outline" size={28} color={colors.green} />
            <Text style={styles.emptyText}>{copy.addCycleFirst}</Text>
          </View>
        ) : (
          <>
            <View style={styles.formCard}>
              <Text style={styles.label}>{copy.cropCycle}</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.choiceRow}
              >
                {cycles.map((cycle: CropCycle) => (
                  <Pressable
                    key={cycle.id}
                    onPress={() => setCycleId(cycle.id)}
                    style={[
                      styles.choice,
                      cycleId === cycle.id && styles.choiceActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.choiceText,
                        cycleId === cycle.id && styles.choiceTextActive,
                      ]}
                    >
                      {cycle.crop_name}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
              <Text style={[styles.label, { marginTop: spacing.md }]}>
                {copy.activityType}
              </Text>
              <View style={styles.typeGrid}>
                {activityTypes.map((item) => (
                  <Pressable
                    key={item}
                    onPress={() => setActivityType(item)}
                    style={[
                      styles.typeOption,
                      activityType === item && styles.typeOptionActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.typeText,
                        activityType === item && styles.typeTextActive,
                      ]}
                    >
                      {copy[item]}
                    </Text>
                    {activityType === item && (
                      <Ionicons
                        name="checkmark-circle"
                        size={18}
                        color={colors.green}
                        style={styles.check}
                      />
                    )}
                  </Pressable>
                ))}
              </View>
              <Text style={[styles.label, { marginTop: spacing.md }]}>
                {copy.activityDate}
              </Text>
              <TextInput
                value={activityDate}
                onChangeText={setActivityDate}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#8C7C6C"
                style={styles.input}
              />
              <Text style={[styles.label, { marginTop: spacing.md }]}>
                {copy.notes}
              </Text>
              <TextInput
                value={notes}
                onChangeText={setNotes}
                placeholder={copy.notesPlaceholder}
                placeholderTextColor="#8C7C6C"
                multiline
                style={[
                  styles.input,
                  { minHeight: 80, textAlignVertical: "top" },
                ]}
              />
              {!!error && <Text style={styles.error}>{error}</Text>}
              <Pressable
                disabled={busy}
                onPress={submit}
                style={[styles.primary, busy && { opacity: 0.6 }]}
              >
                <Text style={styles.primaryText}>
                  {busy ? copy.working : copy.saveActivity}
                </Text>
                <Ionicons name="checkmark" size={19} color="#fff" />
              </Pressable>
            </View>
            <Text style={styles.sectionTitle}>{copy.recentActivities}</Text>
            {activities.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>{copy.noActivities}</Text>
              </View>
            ) : (
              activities.map((activity: CropActivity) => (
                <View style={styles.fieldRow} key={activity.id}>
                  <View style={styles.fieldIcon}>
                    <Ionicons
                      name="checkmark-circle-outline"
                      size={20}
                      color={colors.green}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fieldNameText}>
                      {copy[activity.activity_type]}
                    </Text>
                    <Text style={styles.fieldMeta}>
                      {cycleName(activity.crop_cycle_id)} ·{" "}
                      {activity.activity_date}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function HarvestScreen({
  copy,
  farm,
  user,
  cycles,
  harvests,
  onCreated,
  onBack,
  onLanguage,
}: any) {
  const [cycleId, setCycleId] = useState<string>(cycles[0]?.id ?? "");
  const [harvestDate, setHarvestDate] = useState("");
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState<CropHarvest["unit"]>("kg");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const units: CropHarvest["unit"][] = [
    "kg",
    "tonne",
    "bag",
    "crate",
    "litre",
    "other",
  ];
  async function submit() {
    if (!farm.id || !cycleId || !quantity.trim()) {
      setError(copy.harvestRequired);
      return;
    }
    setBusy(true);
    setError("");
    try {
      onCreated(
        await createCropHarvest(
          user,
          farm.id,
          cycleId,
          harvestDate,
          quantity,
          unit,
          notes,
        ),
      );
    } catch (e: any) {
      setError(e.message ?? copy.harvestCreateError);
    } finally {
      setBusy(false);
    }
  }
  const cycleName = (id: string) =>
    cycles.find((cycle: CropCycle) => cycle.id === id)?.crop_name ??
    copy.unknownCycle;
  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.setupContainer}
      >
        <View style={styles.topLine}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to overview"
            onPress={onBack}
            style={styles.back}
          >
            <Ionicons name="arrow-back" size={18} color={colors.ink} />
            <Text style={styles.helper}>Back to overview</Text>
          </Pressable>
        </View>
        <Text style={styles.title}>{copy.newHarvest}</Text>
        <Text style={styles.body}>{copy.harvestBody}</Text>
        {cycles.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="analytics-outline" size={28} color={colors.green} />
            <Text style={styles.emptyText}>{copy.addCycleFirst}</Text>
          </View>
        ) : (
          <>
            <View style={styles.formCard}>
              <Text style={styles.label}>{copy.cropCycle}</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.choiceRow}
              >
                {cycles.map((cycle: CropCycle) => (
                  <Pressable
                    key={cycle.id}
                    onPress={() => setCycleId(cycle.id)}
                    style={[
                      styles.choice,
                      cycleId === cycle.id && styles.choiceActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.choiceText,
                        cycleId === cycle.id && styles.choiceTextActive,
                      ]}
                    >
                      {cycle.crop_name}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
              <Text style={[styles.label, { marginTop: spacing.md }]}>
                {copy.harvestDate}
              </Text>
              <TextInput
                value={harvestDate}
                onChangeText={setHarvestDate}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#8C7C6C"
                style={styles.input}
              />
              <Text style={[styles.label, { marginTop: spacing.md }]}>
                {copy.quantity}
              </Text>
              <View style={styles.areaRow}>
                <TextInput
                  value={quantity}
                  onChangeText={setQuantity}
                  keyboardType="decimal-pad"
                  placeholder="e.g. 250"
                  placeholderTextColor="#8C7C6C"
                  style={[styles.input, { flex: 1 }]}
                />
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.choiceRow}
                >
                  {units.map((item) => (
                    <Pressable
                      key={item}
                      onPress={() => setUnit(item)}
                      style={[styles.unit, unit === item && styles.unitActive]}
                    >
                      <Text
                        style={[
                          styles.unitText,
                          unit === item && styles.unitTextActive,
                        ]}
                      >
                        {item}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
              <Text style={[styles.label, { marginTop: spacing.md }]}>
                {copy.notes}
              </Text>
              <TextInput
                value={notes}
                onChangeText={setNotes}
                placeholder={copy.notesPlaceholder}
                placeholderTextColor="#8C7C6C"
                multiline
                style={[
                  styles.input,
                  { minHeight: 80, textAlignVertical: "top" },
                ]}
              />
              {!!error && <Text style={styles.error}>{error}</Text>}
              <Pressable
                disabled={busy}
                onPress={submit}
                style={[styles.primary, busy && { opacity: 0.6 }]}
              >
                <Text style={styles.primaryText}>
                  {busy ? copy.working : copy.saveHarvest}
                </Text>
                <Ionicons name="checkmark" size={19} color="#fff" />
              </Pressable>
            </View>
            <Text style={styles.sectionTitle}>{copy.recentHarvests}</Text>
            {harvests.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>{copy.noHarvests}</Text>
              </View>
            ) : (
              harvests.map((harvest: CropHarvest) => (
                <View style={styles.fieldRow} key={harvest.id}>
                  <View style={styles.fieldIcon}>
                    <Ionicons
                      name="basket-outline"
                      size={20}
                      color={colors.green}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fieldNameText}>
                      {harvest.quantity} {harvest.unit}
                    </Text>
                    <Text style={styles.fieldMeta}>
                      {cycleName(harvest.crop_cycle_id)} ·{" "}
                      {harvest.harvest_date}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function LivestockScreen({
  copy,
  farm,
  user,
  animals,
  onCreated,
  onBack,
  onLanguage,
}: any) {
  const [recordType, setRecordType] =
    useState<Animal["record_type"]>("individual");
  const [species, setSpecies] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [sex, setSex] = useState<NonNullable<Animal["sex"]>>("unknown");
  const [quantity, setQuantity] = useState("1");
  const [acquiredOn, setAcquiredOn] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit() {
    if (!farm.id || !species.trim()) {
      setError(copy.animalRequired);
      return;
    }
    setBusy(true);
    setError("");
    try {
      onCreated(
        await createAnimal(
          user,
          farm.id,
          recordType,
          species,
          identifier,
          sex,
          quantity,
          acquiredOn,
          notes,
        ),
      );
    } catch (e: any) {
      setError(e.message ?? copy.animalCreateError);
    } finally {
      setBusy(false);
    }
  }
  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.setupContainer}
      >
        <View style={styles.topLine}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to overview"
            onPress={onBack}
            style={styles.back}
          >
            <Ionicons name="arrow-back" size={18} color={colors.ink} />
            <Text style={styles.helper}>Back to overview</Text>
          </Pressable>
        </View>
        <Text style={styles.title}>{copy.livestock}</Text>
        <Text style={styles.body}>{copy.livestockBody}</Text>
        <View style={styles.formCard}>
          <Text style={styles.label}>{copy.recordType}</Text>
          <View style={styles.areaRow}>
            <Pressable
              onPress={() => setRecordType("individual")}
              style={[
                styles.choice,
                recordType === "individual" && styles.choiceActive,
              ]}
            >
              <Text
                style={[
                  styles.choiceText,
                  recordType === "individual" && styles.choiceTextActive,
                ]}
              >
                {copy.individual}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setRecordType("group")}
              style={[
                styles.choice,
                recordType === "group" && styles.choiceActive,
              ]}
            >
              <Text
                style={[
                  styles.choiceText,
                  recordType === "group" && styles.choiceTextActive,
                ]}
              >
                {copy.group}
              </Text>
            </Pressable>
          </View>
          <Text style={[styles.label, { marginTop: spacing.md }]}>
            {copy.species}
          </Text>
          <TextInput
            value={species}
            onChangeText={setSpecies}
            placeholder="e.g. Cattle"
            placeholderTextColor="#8C7C6C"
            style={styles.input}
          />
          <Text style={[styles.label, { marginTop: spacing.md }]}>
            {copy.identifier}
          </Text>
          <TextInput
            value={identifier}
            onChangeText={setIdentifier}
            placeholder={copy.identifierPlaceholder}
            placeholderTextColor="#8C7C6C"
            style={styles.input}
          />
          <Text style={[styles.label, { marginTop: spacing.md }]}>
            {copy.sex}
          </Text>
          <View style={styles.areaRow}>
            {(["female", "male", "unknown"] as const).map((item) => (
              <Pressable
                key={item}
                onPress={() => setSex(item)}
                style={[styles.choice, sex === item && styles.choiceActive]}
              >
                <Text
                  style={[
                    styles.choiceText,
                    sex === item && styles.choiceTextActive,
                  ]}
                >
                  {copy[item]}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text style={[styles.label, { marginTop: spacing.md }]}>
            {copy.quantity}
          </Text>
          <TextInput
            value={quantity}
            onChangeText={setQuantity}
            keyboardType="number-pad"
            placeholder="1"
            placeholderTextColor="#8C7C6C"
            style={styles.input}
          />
          <Text style={[styles.label, { marginTop: spacing.md }]}>
            {copy.acquiredOn}
          </Text>
          <TextInput
            value={acquiredOn}
            onChangeText={setAcquiredOn}
            placeholder="YYYY-MM-DD"
            placeholderTextColor="#8C7C6C"
            style={styles.input}
          />
          <Text style={[styles.label, { marginTop: spacing.md }]}>
            {copy.notes}
          </Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            placeholder={copy.notesPlaceholder}
            placeholderTextColor="#8C7C6C"
            multiline
            style={[styles.input, { minHeight: 80, textAlignVertical: "top" }]}
          />
          {!!error && <Text style={styles.error}>{error}</Text>}
          <Pressable
            disabled={busy}
            onPress={submit}
            style={[styles.primary, busy && { opacity: 0.6 }]}
          >
            <Text style={styles.primaryText}>
              {busy ? copy.working : copy.saveAnimal}
            </Text>
            <Ionicons name="checkmark" size={19} color="#fff" />
          </Pressable>
        </View>
        <Text style={styles.sectionTitle}>{copy.savedAnimals}</Text>
        {animals.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="paw-outline" size={27} color={colors.green} />
            <Text style={styles.emptyText}>{copy.noAnimals}</Text>
          </View>
        ) : (
          animals.map((animal: Animal) => (
            <View style={styles.fieldRow} key={animal.id}>
              <View style={styles.fieldIcon}>
                <Ionicons name="paw-outline" size={20} color={colors.green} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldNameText}>
                  {animal.species_name}
                  {animal.identifier ? ` · ${animal.identifier}` : ""}
                </Text>
                <Text style={styles.fieldMeta}>
                  {animal.record_type} · {animal.quantity} · {animal.status}
                </Text>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function AnimalEventScreen({
  copy,
  farm,
  user,
  animals,
  events,
  onCreated,
  onBack,
  onLanguage,
}: any) {
  const [animalId, setAnimalId] = useState<string>(animals[0]?.id ?? "");
  const [eventType, setEventType] =
    useState<AnimalEvent["event_type"]>("health");
  const [eventDate, setEventDate] = useState("");
  const [weight, setWeight] = useState("");
  const [weightUnit, setWeightUnit] =
    useState<NonNullable<AnimalEvent["weight_unit"]>>("kg");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const eventTypes: AnimalEvent["event_type"][] = [
    "health",
    "weight",
    "breeding",
    "lifecycle",
    "other",
  ];
  async function submit() {
    if (!farm.id || !animalId) {
      setError(copy.animalEventRequired);
      return;
    }
    setBusy(true);
    setError("");
    try {
      onCreated(
        await createAnimalEvent(
          user,
          farm.id,
          animalId,
          eventType,
          eventDate,
          weight,
          weightUnit,
          notes,
        ),
      );
    } catch (e: any) {
      setError(e.message ?? copy.animalEventCreateError);
    } finally {
      setBusy(false);
    }
  }
  const animalName = (id: string) => {
    const animal = animals.find((item: Animal) => item.id === id);
    return animal
      ? `${animal.species_name}${animal.identifier ? ` · ${animal.identifier}` : ""}`
      : copy.unknownAnimal;
  };
  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.setupContainer}
      >
        <View style={styles.topLine}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to overview"
            onPress={onBack}
            style={styles.back}
          >
            <Ionicons name="arrow-back" size={18} color={colors.ink} />
            <Text style={styles.helper}>Back to overview</Text>
          </Pressable>
        </View>
        <Text style={styles.title}>{copy.newAnimalEvent}</Text>
        <Text style={styles.body}>{copy.animalEventBody}</Text>
        {animals.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="paw-outline" size={28} color={colors.green} />
            <Text style={styles.emptyText}>{copy.addAnimalFirst}</Text>
          </View>
        ) : (
          <>
            <View style={styles.formCard}>
              <Text style={styles.label}>{copy.animal}</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.choiceRow}
              >
                {animals.map((animal: Animal) => (
                  <Pressable
                    key={animal.id}
                    onPress={() => setAnimalId(animal.id)}
                    style={[
                      styles.choice,
                      animalId === animal.id && styles.choiceActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.choiceText,
                        animalId === animal.id && styles.choiceTextActive,
                      ]}
                    >
                      {animal.species_name}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
              <Text style={[styles.label, { marginTop: spacing.md }]}>
                {copy.eventType}
              </Text>
              <View style={styles.typeGrid}>
                {eventTypes.map((item) => (
                  <Pressable
                    key={item}
                    onPress={() => setEventType(item)}
                    style={[
                      styles.typeOption,
                      eventType === item && styles.typeOptionActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.typeText,
                        eventType === item && styles.typeTextActive,
                      ]}
                    >
                      {copy[item]}
                    </Text>
                    {eventType === item && (
                      <Ionicons
                        name="checkmark-circle"
                        size={18}
                        color={colors.green}
                        style={styles.check}
                      />
                    )}
                  </Pressable>
                ))}
              </View>
              <Text style={[styles.label, { marginTop: spacing.md }]}>
                {copy.eventDate}
              </Text>
              <TextInput
                value={eventDate}
                onChangeText={setEventDate}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#8C7C6C"
                style={styles.input}
              />
              <Text style={[styles.label, { marginTop: spacing.md }]}>
                {copy.weight}
              </Text>
              <View style={styles.areaRow}>
                <TextInput
                  value={weight}
                  onChangeText={setWeight}
                  keyboardType="decimal-pad"
                  placeholder={copy.optional}
                  placeholderTextColor="#8C7C6C"
                  style={[styles.input, { flex: 1 }]}
                />
                <Pressable
                  onPress={() => setWeightUnit("kg")}
                  style={[
                    styles.unit,
                    weightUnit === "kg" && styles.unitActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.unitText,
                      weightUnit === "kg" && styles.unitTextActive,
                    ]}
                  >
                    kg
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setWeightUnit("lb")}
                  style={[
                    styles.unit,
                    weightUnit === "lb" && styles.unitActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.unitText,
                      weightUnit === "lb" && styles.unitTextActive,
                    ]}
                  >
                    lb
                  </Text>
                </Pressable>
              </View>
              <Text style={[styles.label, { marginTop: spacing.md }]}>
                {copy.notes}
              </Text>
              <TextInput
                value={notes}
                onChangeText={setNotes}
                placeholder={copy.notesPlaceholder}
                placeholderTextColor="#8C7C6C"
                multiline
                style={[
                  styles.input,
                  { minHeight: 80, textAlignVertical: "top" },
                ]}
              />
              {!!error && <Text style={styles.error}>{error}</Text>}
              <Pressable
                disabled={busy}
                onPress={submit}
                style={[styles.primary, busy && { opacity: 0.6 }]}
              >
                <Text style={styles.primaryText}>
                  {busy ? copy.working : copy.saveAnimalEvent}
                </Text>
                <Ionicons name="checkmark" size={19} color="#fff" />
              </Pressable>
            </View>
            <Text style={styles.sectionTitle}>{copy.recentAnimalEvents}</Text>
            {events.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>{copy.noAnimalEvents}</Text>
              </View>
            ) : (
              events.map((event: AnimalEvent) => (
                <View style={styles.fieldRow} key={event.id}>
                  <View style={styles.fieldIcon}>
                    <Ionicons
                      name="pulse-outline"
                      size={20}
                      color={colors.green}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fieldNameText}>
                      {copy[event.event_type]}
                    </Text>
                    <Text style={styles.fieldMeta}>
                      {animalName(event.animal_id)} · {event.event_date}
                      {event.weight
                        ? ` · ${event.weight} ${event.weight_unit}`
                        : ""}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function InventoryScreen({
  copy,
  farm,
  user,
  items,
  movements,
  onItemCreated,
  onMovementCreated,
  onBack,
  onLanguage,
}: any) {
  const [itemName, setItemName] = useState("");
  const [category, setCategory] = useState("");
  const [unit, setUnit] = useState<InventoryItem["unit"]>("kg");
  const [reorderLevel, setReorderLevel] = useState("");
  const [itemId, setItemId] = useState<string>(items[0]?.id ?? "");
  const [movementType, setMovementType] =
    useState<InventoryMovement["movement_type"]>("receipt");
  const [quantity, setQuantity] = useState("");
  const [movementDate, setMovementDate] = useState("");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const units: InventoryItem["unit"][] = [
    "kg",
    "litre",
    "bag",
    "piece",
    "crate",
    "other",
  ];
  const movementTypes: InventoryMovement["movement_type"][] = [
    "receipt",
    "usage",
    "adjustment",
    "wastage",
    "transfer_in",
    "transfer_out",
  ];
  async function saveItem() {
    if (!farm.id || !itemName.trim()) {
      setError(copy.itemRequired);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const item = await createInventoryItem(
        user,
        farm.id,
        itemName,
        category,
        unit,
        reorderLevel,
      );
      onItemCreated(item);
      setItemId(item.id);
      setItemName("");
      setCategory("");
      setReorderLevel("");
    } catch (e: any) {
      setError(e.message ?? copy.itemCreateError);
    } finally {
      setBusy(false);
    }
  }
  async function saveMovement() {
    if (!farm.id || !itemId || !quantity.trim()) {
      setError(copy.movementRequired);
      return;
    }
    setBusy(true);
    setError("");
    try {
      onMovementCreated(
        await createInventoryMovement(
          user,
          farm.id,
          itemId,
          movementType,
          quantity,
          movementDate,
          reference,
          notes,
        ),
      );
      setQuantity("");
      setReference("");
      setNotes("");
    } catch (e: any) {
      setError(e.message ?? copy.movementCreateError);
    } finally {
      setBusy(false);
    }
  }
  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.setupContainer}
      >
        <View style={styles.topLine}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to overview"
            onPress={onBack}
            style={styles.back}
          >
            <Ionicons name="arrow-back" size={18} color={colors.ink} />
            <Text style={styles.helper}>Back to overview</Text>
          </Pressable>
        </View>
        <Text style={styles.title}>{copy.inventory}</Text>
        <Text style={styles.body}>{copy.inventoryBody}</Text>
        <View style={styles.formCard}>
          <Text style={styles.sectionTitle}>{copy.newItem}</Text>
          <Text style={styles.label}>{copy.itemName}</Text>
          <TextInput
            value={itemName}
            onChangeText={setItemName}
            placeholder="e.g. Maize seed"
            placeholderTextColor="#8C7C6C"
            style={styles.input}
          />
          <Text style={[styles.label, { marginTop: spacing.md }]}>
            {copy.category}
          </Text>
          <TextInput
            value={category}
            onChangeText={setCategory}
            placeholder={copy.optional}
            placeholderTextColor="#8C7C6C"
            style={styles.input}
          />
          <Text style={[styles.label, { marginTop: spacing.md }]}>
            {copy.unit}
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.choiceRow}
          >
            {units.map((item) => (
              <Pressable
                key={item}
                onPress={() => setUnit(item)}
                style={[styles.choice, unit === item && styles.choiceActive]}
              >
                <Text
                  style={[
                    styles.choiceText,
                    unit === item && styles.choiceTextActive,
                  ]}
                >
                  {item}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
          <Text style={[styles.label, { marginTop: spacing.md }]}>
            {copy.reorderLevel}
          </Text>
          <TextInput
            value={reorderLevel}
            onChangeText={setReorderLevel}
            keyboardType="decimal-pad"
            placeholder={copy.optional}
            placeholderTextColor="#8C7C6C"
            style={styles.input}
          />
          <Pressable
            disabled={busy}
            onPress={saveItem}
            style={[styles.primary, busy && { opacity: 0.6 }]}
          >
            <Text style={styles.primaryText}>
              {busy ? copy.working : copy.saveItem}
            </Text>
            <Ionicons name="checkmark" size={19} color="#fff" />
          </Pressable>
        </View>
        <View style={styles.formCard}>
          <Text style={styles.sectionTitle}>{copy.newMovement}</Text>
          {items.length === 0 ? (
            <Text style={styles.emptyText}>{copy.addItemFirst}</Text>
          ) : (
            <>
              <Text style={styles.label}>{copy.itemName}</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.choiceRow}
              >
                {items.map((item: InventoryItem) => (
                  <Pressable
                    key={item.id}
                    onPress={() => setItemId(item.id)}
                    style={[
                      styles.choice,
                      itemId === item.id && styles.choiceActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.choiceText,
                        itemId === item.id && styles.choiceTextActive,
                      ]}
                    >
                      {item.name}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
              <Text style={[styles.label, { marginTop: spacing.md }]}>
                {copy.movementType}
              </Text>
              <View style={styles.typeGrid}>
                {movementTypes.map((item) => (
                  <Pressable
                    key={item}
                    onPress={() => setMovementType(item)}
                    style={[
                      styles.typeOption,
                      movementType === item && styles.typeOptionActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.typeText,
                        movementType === item && styles.typeTextActive,
                      ]}
                    >
                      {copy[item]}
                    </Text>
                    {movementType === item && (
                      <Ionicons
                        name="checkmark-circle"
                        size={18}
                        color={colors.green}
                        style={styles.check}
                      />
                    )}
                  </Pressable>
                ))}
              </View>
              <Text style={[styles.label, { marginTop: spacing.md }]}>
                {copy.quantity}
              </Text>
              <TextInput
                value={quantity}
                onChangeText={setQuantity}
                keyboardType="decimal-pad"
                placeholder="e.g. 10"
                placeholderTextColor="#8C7C6C"
                style={styles.input}
              />
              <Text style={[styles.label, { marginTop: spacing.md }]}>
                {copy.movementDate}
              </Text>
              <TextInput
                value={movementDate}
                onChangeText={setMovementDate}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#8C7C6C"
                style={styles.input}
              />
              <Text style={[styles.label, { marginTop: spacing.md }]}>
                {copy.reference}
              </Text>
              <TextInput
                value={reference}
                onChangeText={setReference}
                placeholder={copy.optional}
                placeholderTextColor="#8C7C6C"
                style={styles.input}
              />
              <Text style={[styles.label, { marginTop: spacing.md }]}>
                {copy.notes}
              </Text>
              <TextInput
                value={notes}
                onChangeText={setNotes}
                placeholder={copy.notesPlaceholder}
                placeholderTextColor="#8C7C6C"
                multiline
                style={[
                  styles.input,
                  { minHeight: 70, textAlignVertical: "top" },
                ]}
              />
              <Pressable
                disabled={busy}
                onPress={saveMovement}
                style={[styles.primary, busy && { opacity: 0.6 }]}
              >
                <Text style={styles.primaryText}>
                  {busy ? copy.working : copy.saveMovement}
                </Text>
                <Ionicons name="checkmark" size={19} color="#fff" />
              </Pressable>
            </>
          )}
        </View>
        {!!error && <Text style={styles.error}>{error}</Text>}
        <Text style={styles.sectionTitle}>{copy.stockOnHand}</Text>
        {items.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>{copy.noItems}</Text>
          </View>
        ) : (
          items.map((item: InventoryItem) => (
            <View style={styles.fieldRow} key={item.id}>
              <View style={styles.fieldIcon}>
                <Ionicons name="cube-outline" size={20} color={colors.green} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldNameText}>{item.name}</Text>
                <Text style={styles.fieldMeta}>
                  {inventoryOnHand(item.id, movements)} {item.unit}
                  {item.category ? ` · ${item.category}` : ""}
                </Text>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function FinanceScreen({
  copy,
  farm,
  user,
  transactions,
  onCreated,
  onBack,
  onLanguage,
}: any) {
  const [type, setType] =
    useState<FinanceTransaction["transaction_type"]>("expense");
  const [category, setCategory] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("TZS");
  const [date, setDate] = useState("");
  const [description, setDescription] = useState("");
  const [reference, setReference] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const totals = financeTotals(
    transactions.filter(
      (item: FinanceTransaction) =>
        item.currency === (currency.trim().toUpperCase() || "TZS"),
    ),
  );
  async function save() {
    if (!farm.id || !category.trim() || !amount.trim()) {
      setError(copy.financeRequired);
      return;
    }
    setBusy(true);
    setError("");
    try {
      onCreated(
        await createFinanceTransaction(
          user,
          farm.id,
          type,
          category,
          amount,
          currency,
          date,
          description,
          reference,
        ),
      );
      setCategory("");
      setAmount("");
      setDescription("");
      setReference("");
    } catch (e: any) {
      setError(e.message ?? copy.financeCreateError);
    } finally {
      setBusy(false);
    }
  }
  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.setupContainer}
      >
        <View style={styles.topLine}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to overview"
            onPress={onBack}
            style={styles.back}
          >
            <Ionicons name="arrow-back" size={18} color={colors.ink} />
            <Text style={styles.helper}>Back to overview</Text>
          </Pressable>
        </View>
        <Text style={styles.title}>{copy.finance}</Text>
        <Text style={styles.body}>{copy.financeBody}</Text>
        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>{copy.income}</Text>
            <Text style={styles.statValue}>
              {totals.income.toLocaleString()} {currency}
            </Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>{copy.expenses}</Text>
            <Text style={styles.statValue}>
              {totals.expense.toLocaleString()} {currency}
            </Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>{copy.balance}</Text>
            <Text style={styles.statValue}>
              {totals.balance.toLocaleString()} {currency}
            </Text>
          </View>
        </View>
        <View style={styles.formCard}>
          <Text style={styles.label}>{copy.transactionType}</Text>
          <View style={styles.areaRow}>
            <Pressable
              onPress={() => setType("expense")}
              style={[styles.choice, type === "expense" && styles.choiceActive]}
            >
              <Text
                style={[
                  styles.choiceText,
                  type === "expense" && styles.choiceTextActive,
                ]}
              >
                {copy.expense}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setType("income")}
              style={[styles.choice, type === "income" && styles.choiceActive]}
            >
              <Text
                style={[
                  styles.choiceText,
                  type === "income" && styles.choiceTextActive,
                ]}
              >
                {copy.income}
              </Text>
            </Pressable>
          </View>
          <Text style={[styles.label, { marginTop: spacing.md }]}>
            {copy.category}
          </Text>
          <TextInput
            value={category}
            onChangeText={setCategory}
            placeholder="e.g. Feed, labour, milk sales"
            placeholderTextColor="#8C7C6C"
            style={styles.input}
          />
          <Text style={[styles.label, { marginTop: spacing.md }]}>
            {copy.amount}
          </Text>
          <View style={styles.areaRow}>
            <TextInput
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
              placeholder="0.00"
              placeholderTextColor="#8C7C6C"
              style={[styles.input, { flex: 1 }]}
            />
            <TextInput
              value={currency}
              onChangeText={setCurrency}
              autoCapitalize="characters"
              maxLength={3}
              placeholder="TZS"
              placeholderTextColor="#8C7C6C"
              style={[styles.input, { width: 80 }]}
            />
          </View>
          <Text style={[styles.label, { marginTop: spacing.md }]}>
            {copy.transactionDate}
          </Text>
          <TextInput
            value={date}
            onChangeText={setDate}
            placeholder="YYYY-MM-DD"
            placeholderTextColor="#8C7C6C"
            style={styles.input}
          />
          <Text style={[styles.label, { marginTop: spacing.md }]}>
            {copy.description}
          </Text>
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder={copy.optional}
            placeholderTextColor="#8C7C6C"
            multiline
            style={[styles.input, { minHeight: 70, textAlignVertical: "top" }]}
          />
          <Text style={[styles.label, { marginTop: spacing.md }]}>
            {copy.reference}
          </Text>
          <TextInput
            value={reference}
            onChangeText={setReference}
            placeholder={copy.optional}
            placeholderTextColor="#8C7C6C"
            style={styles.input}
          />
          {!!error && <Text style={styles.error}>{error}</Text>}
          <Pressable
            disabled={busy}
            onPress={save}
            style={[styles.primary, busy && { opacity: 0.6 }]}
          >
            <Text style={styles.primaryText}>
              {busy ? copy.working : copy.saveTransaction}
            </Text>
            <Ionicons name="checkmark" size={19} color="#fff" />
          </Pressable>
        </View>
        <Text style={styles.sectionTitle}>{copy.recentTransactions}</Text>
        {transactions.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="wallet-outline" size={27} color={colors.green} />
            <Text style={styles.emptyText}>{copy.noTransactions}</Text>
          </View>
        ) : (
          transactions.map((item: FinanceTransaction) => (
            <View style={styles.fieldRow} key={item.id}>
              <View style={styles.fieldIcon}>
                <Ionicons
                  name={
                    item.transaction_type === "income"
                      ? "arrow-down-circle-outline"
                      : "arrow-up-circle-outline"
                  }
                  size={20}
                  color={
                    item.transaction_type === "income"
                      ? colors.green
                      : colors.amber
                  }
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldNameText}>
                  {item.category} · {item.amount.toLocaleString()}{" "}
                  {item.currency}
                </Text>
                <Text style={styles.fieldMeta}>
                  {item.transaction_date}
                  {item.description ? ` · ${item.description}` : ""}
                </Text>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function TasksScreen({
  copy,
  farm,
  user,
  tasks,
  onCreated,
  onStatusChanged,
  onBack,
  onLanguage,
}: any) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [priority, setPriority] = useState<FarmTask["priority"]>("normal");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function save() {
    if (!farm.id || !title.trim()) {
      setError("Enter a task title.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      onCreated(
        await createFarmTask(
          user,
          farm.id,
          title,
          category,
          dueDate,
          priority,
          notes,
        ),
      );
      setTitle("");
      setCategory("");
      setDueDate("");
      setNotes("");
    } catch (e: any) {
      setError(e.message ?? "Could not save the task.");
    } finally {
      setBusy(false);
    }
  }
  async function complete(task: FarmTask) {
    try {
      await updateFarmTaskStatus(farm.id, task.id, "done");
      onStatusChanged(task.id, "done");
    } catch (e: any) {
      setError(e.message ?? "Could not update the task.");
    }
  }
  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.setupContainer}
      >
        <View style={styles.topLine}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to overview"
            onPress={onBack}
            style={styles.back}
          >
            <Ionicons name="arrow-back" size={18} color={colors.ink} />
            <Text style={styles.helper}>Back to overview</Text>
          </Pressable>
        </View>
        <Text style={styles.title}>{copy.tasks}</Text>
        <Text style={styles.body}>
          Create real farm work items and keep unfinished work visible.
        </Text>
        <View style={styles.formCard}>
          <Text style={styles.label}>Task title</Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="e.g. Inspect irrigation line"
            placeholderTextColor="#8C7C6C"
            style={styles.input}
          />
          <Text style={[styles.label, { marginTop: spacing.md }]}>
            {copy.category}
          </Text>
          <TextInput
            value={category}
            onChangeText={setCategory}
            placeholder="e.g. Crop, livestock, maintenance"
            placeholderTextColor="#8C7C6C"
            style={styles.input}
          />
          <Text style={[styles.label, { marginTop: spacing.md }]}>
            Due date
          </Text>
          <TextInput
            value={dueDate}
            onChangeText={setDueDate}
            placeholder="YYYY-MM-DD"
            placeholderTextColor="#8C7C6C"
            style={styles.input}
          />
          <Text style={[styles.label, { marginTop: spacing.md }]}>
            {copy.priority ?? "Priority"}
          </Text>
          <View style={styles.areaRow}>
            {(["low", "normal", "high", "urgent"] as const).map((item) => (
              <Pressable
                key={item}
                onPress={() => setPriority(item)}
                style={[
                  styles.choice,
                  priority === item && styles.choiceActive,
                ]}
              >
                <Text
                  style={[
                    styles.choiceText,
                    priority === item && styles.choiceTextActive,
                  ]}
                >
                  {item}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text style={[styles.label, { marginTop: spacing.md }]}>
            {copy.notes}
          </Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            placeholder={copy.notesPlaceholder}
            placeholderTextColor="#8C7C6C"
            multiline
            style={[styles.input, { minHeight: 70, textAlignVertical: "top" }]}
          />
          {!!error && <Text style={styles.error}>{error}</Text>}
          <Pressable
            disabled={busy}
            onPress={save}
            style={[styles.primary, busy && { opacity: 0.6 }]}
          >
            <Text style={styles.primaryText}>
              {busy ? copy.working : "Save task"}
            </Text>
            <Ionicons name="checkmark" size={19} color="#fff" />
          </Pressable>
        </View>
        <Text style={styles.sectionTitle}>Task list</Text>
        {tasks.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons
              name="checkmark-done-outline"
              size={27}
              color={colors.green}
            />
            <Text style={styles.emptyText}>{copy.noTasks}</Text>
          </View>
        ) : (
          tasks.map((task: FarmTask) => (
            <View style={styles.fieldRow} key={task.id}>
              <View style={styles.fieldIcon}>
                <Ionicons
                  name={
                    task.status === "done"
                      ? "checkmark-circle-outline"
                      : "time-outline"
                  }
                  size={20}
                  color={task.status === "done" ? colors.green : colors.amber}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldNameText}>{task.title}</Text>
                <Text style={styles.fieldMeta}>
                  {task.priority}
                  {task.due_date ? ` · ${task.due_date}` : ""}
                  {task.category ? ` · ${task.category}` : ""}
                </Text>
              </View>
              {task.status !== "done" && (
                <Pressable onPress={() => complete(task)} style={styles.choice}>
                  <Text style={styles.choiceText}>Done</Text>
                </Pressable>
              )}
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function TeamScreen({ copy, members, onReports, onBack, onLanguage }: any) {
  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.setupContainer}
      >
        <View style={styles.topLine}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to overview"
            onPress={onBack}
            style={styles.back}
          >
            <Ionicons name="arrow-back" size={18} color={colors.ink} />
            <Text style={styles.helper}>Back to overview</Text>
          </Pressable>
        </View>
        <Text style={styles.title}>Team</Text>
        <Text style={styles.body}>Farm members visible to your account.</Text>
        {members.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="people-outline" size={27} color={colors.green} />
            <Text style={styles.emptyText}>
              No team members are available yet.
            </Text>
          </View>
        ) : (
          members.map((member: TeamMember) => (
            <View style={styles.fieldRow} key={member.user_id}>
              <View style={styles.fieldIcon}>
                <Ionicons
                  name="person-outline"
                  size={20}
                  color={colors.green}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldNameText}>
                  {member.full_name || "Unnamed member"}
                </Text>
                <Text style={styles.fieldMeta}>
                  {member.role} · {member.status}
                </Text>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function MessageScreen({ title, body }: { title: string; body: string }) {
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.message}>
        <Brand />
        <Ionicons name="leaf-outline" size={38} color={colors.green} />
        <Text style={styles.messageTitle}>{title}</Text>
        <Text style={styles.messageBody}>{body}</Text>
      </View>
    </SafeAreaView>
  );
}
function Brand() {
  return <Wordmark />;
}
function LanguageButton({ copy, onPress }: any) {
  return (
    <Pressable onPress={onPress} style={styles.lang}>
      <Ionicons name="globe-outline" size={16} color={colors.green} />
      <Text style={styles.langText}>{copy.switchLanguage}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.sand },
  authContainer: {
    padding: spacing.lg,
    maxWidth: 800,
    width: "100%",
    alignSelf: "center",
    flexGrow: 1,
  },
  setupContainer: {
    padding: spacing.lg,
    maxWidth: 800,
    width: "100%",
    alignSelf: "center",
    flexGrow: 1,
  },
  dashboard: {
    padding: spacing.lg,
    maxWidth: 760,
    width: "100%",
    alignSelf: "center",
    flexGrow: 1,
  },
  topLine: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.xl,
  },
  topActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  brand: {
    fontSize: 24,
    fontWeight: "600",
    letterSpacing: -1,
    color: colors.ink,
  },
  brandDot: { color: colors.green },
  lang: {
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
    paddingVertical: 7,
    paddingHorizontal: 11,
    borderRadius: 20,
    backgroundColor: colors.greenSoft,
  },
  langText: { color: colors.green, fontWeight: "600", fontSize: 12 },
  signOut: { padding: 9, borderRadius: 20, backgroundColor: colors.sand },
  back: {
    minHeight: 44,
    paddingVertical: 8,
    marginRight: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  eyebrow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: spacing.md,
  },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.green },
  eyebrowText: {
    color: colors.green,
    fontWeight: "600",
    fontSize: 11,
    letterSpacing: 1,
  },
  title: {
    color: colors.ink,
    fontSize: 30,
    fontWeight: "500",
    letterSpacing: -0.8,
    marginBottom: spacing.sm,
  },
  body: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 23,
    marginBottom: spacing.xl,
    maxWidth: 480,
  },
  formCard: {
    backgroundColor: colors.card,
    borderRadius: 8,
    marginBottom: 24,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    shadowOpacity: 0,
  },
  label: {
    color: colors.ink,
    fontWeight: "600",
    fontSize: 13,
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 6,
    paddingHorizontal: 14,
    minHeight: 48,
    paddingVertical: 13,
    fontSize: 16,
    color: colors.ink,
    backgroundColor: "#FFFFFF",
  },
  helper: { color: colors.muted, fontSize: 12, marginTop: 7 },
  areaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  unit: {
    paddingVertical: 13,
    paddingHorizontal: 10,
    borderRadius: 6,
    backgroundColor: "#F5EFE7",
  },
  unitActive: { backgroundColor: colors.greenSoft },
  unitText: { color: colors.muted, fontWeight: "600", fontSize: 12 },
  unitTextActive: { color: colors.green },
  choiceRow: { gap: 8 },
  choice: {
    minHeight: 44,
    justifyContent: "center",
    paddingVertical: 10,
    paddingHorizontal: 13,
    borderRadius: 6,
    backgroundColor: "#F5EFE7",
  },
  choiceActive: {
    backgroundColor: colors.greenSoft,
    borderWidth: 1,
    borderColor: colors.green,
  },
  choiceText: { color: colors.muted, fontWeight: "600", fontSize: 13 },
  choiceTextActive: { color: colors.green },
  typeGrid: { gap: 9 },
  typeOption: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 6,
    padding: 13,
    gap: 10,
  },
  typeOptionActive: {
    borderColor: colors.green,
    backgroundColor: colors.greenSoft,
  },
  typeText: { color: colors.muted, fontSize: 15, fontWeight: "600" },
  typeTextActive: { color: colors.greenDark },
  check: { marginLeft: "auto" },
  primary: {
    backgroundColor: colors.green,
    borderRadius: 6,
    padding: 15,
    marginTop: spacing.lg,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 10,
  },
  primaryText: { color: "#fff", fontSize: 14, fontWeight: "600" },
  footnote: {
    color: colors.muted,
    textAlign: "center",
    fontSize: 12,
    marginTop: spacing.lg,
  },
  error: { color: "#B64B43", fontSize: 13, marginTop: 12 },
  notice: { color: colors.green, fontSize: 13, marginTop: 12 },
  switch: { alignItems: "center", paddingTop: 18 },
  switchText: { color: colors.green, fontWeight: "600", fontSize: 13 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.lg,
  },
  greeting: {
    color: colors.ink,
    fontSize: 27,
    fontWeight: "600",
    letterSpacing: -0.6,
  },
  subtitle: { color: colors.muted, marginTop: 3, fontSize: 13 },
  avatar: {
    backgroundColor: colors.green,
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: "#fff", fontWeight: "600", fontSize: 17 },
  farmBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.greenDark,
    padding: 16,
    borderRadius: 17,
    gap: 12,
  },
  farmIcon: {
    width: 38,
    height: 38,
    borderRadius: 6,
    backgroundColor: "#DDEFE7",
    alignItems: "center",
    justifyContent: "center",
  },
  farmName: { color: "#fff", fontWeight: "600", fontSize: 17 },
  farmMeta: { color: "#C7DED5", fontSize: 12, marginTop: 3 },
  syncBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: colors.greenSoft,
    padding: 11,
    borderRadius: 6,
    marginTop: 10,
    marginBottom: spacing.lg,
  },
  syncText: { color: colors.green, fontWeight: "600", fontSize: 12 },
  syncQueued: { color: colors.muted, fontSize: 12, marginLeft: "auto" },
  sectionTitle: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: "600",
    marginBottom: 11,
    marginTop: 5,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: spacing.lg,
  },
  statCard: {
    backgroundColor: colors.card,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    width: "48%",
    minWidth: 140,
  },
  statValue: {
    color: colors.ink,
    fontSize: 25,
    fontWeight: "600",
    marginTop: 10,
  },
  statLabel: { color: colors.muted, fontSize: 12, marginTop: 2 },
  actionRow: { flexDirection: "row", gap: 10, marginBottom: spacing.lg },
  action: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: 8,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    minHeight: 82,
    justifyContent: "space-between",
  },
  actionText: { color: colors.ink, fontSize: 12, fontWeight: "600" },
  attention: {
    backgroundColor: colors.card,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  },
  attentionHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  attentionTitle: { color: colors.ink, fontSize: 14, fontWeight: "600" },
  today: { color: colors.muted, fontSize: 12 },
  empty: { alignItems: "center", padding: 24, gap: 8 },
  emptyCard: {
    backgroundColor: colors.card,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 28,
    alignItems: "center",
    gap: 10,
  },
  emptyText: { color: colors.muted, fontSize: 13 },
  fieldRow: {
    backgroundColor: colors.card,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 13,
    marginBottom: 9,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  fieldIcon: {
    width: 38,
    height: 38,
    borderRadius: 6,
    backgroundColor: colors.greenSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  fieldNameText: { color: colors.ink, fontWeight: "600", fontSize: 15 },
  fieldMeta: { color: colors.muted, fontSize: 12, marginTop: 3 },
  message: {
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.lg,
    flex: 1,
    gap: 14,
  },
  messageTitle: { color: colors.ink, fontSize: 24, fontWeight: "600" },
  messageBody: {
    color: colors.muted,
    textAlign: "center",
    maxWidth: 400,
    lineHeight: 22,
  },
});
