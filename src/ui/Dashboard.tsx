import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../theme";
import { Farm } from "../storage";
import { Field, CropCycle } from "../lib/crop";
import { Animal } from "../lib/livestock";
import { InventoryItem } from "../lib/inventory";
import { FarmTask } from "../lib/tasks";

type Props = {
  farm: Farm;
  fields: Field[];
  cycles: CropCycle[];
  animals: Animal[];
  inventoryItems: InventoryItem[];
  farmTasks: FarmTask[];
  copy: any;
  onOpenFields: () => void;
  onOpenCycle: () => void;
  onOpenActivity: () => void;
  onOpenHarvest: () => void;
  onOpenLivestock: () => void;
  onOpenAnimalEvent: () => void;
  onOpenInventory: () => void;
  onOpenFinance: () => void;
  onOpenTasks: () => void;
  onOpenReports: () => void;
  onOpenTeam: () => void;
  [key: string]: unknown;
};

export function Dashboard(p: Props) {
  const narrow = useWindowDimensions().width < 700;
  const sw = p.copy.switchLanguage === "English";
  const open = p.farmTasks.filter(
    (task) => task.status === "open" || task.status === "in_progress",
  );
  const today = new Date();
  const date = today.toLocaleDateString(sw ? "sw-TZ" : "en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const stats = [
    {
      label: p.copy.fields,
      value: p.fields.length,
      detail: sw ? "Vitalu vilivyorekodiwa" : "Registered plots",
      action: p.onOpenFields,
    },
    {
      label: p.copy.cycles,
      value: p.cycles.length,
      detail: sw ? "Mizunguko iliyorekodiwa" : "Recorded crop cycles",
      action: p.onOpenCycle,
    },
    {
      label: p.copy.animals,
      value: p.animals.reduce(
        (n, a) => n + (a.status === "active" ? a.quantity : 0),
        0,
      ),
      detail: sw ? "Mifugo hai" : "Active head count",
      action: p.onOpenLivestock,
    },
    {
      label: p.copy.inventoryItems,
      value: p.inventoryItems.length,
      detail: sw ? "Aina za bidhaa" : "Registered stock items",
      action: p.onOpenInventory,
    },
  ];
  const modules = [
    {
      name: sw ? "Mazao" : "Crop records",
      body: sw
        ? "Mashamba, misimu na mavuno."
        : "Fields, seasons and harvests.",
      icon: "leaf-outline",
      action: p.onOpenCycle,
    },
    {
      name: p.copy.livestock,
      body: sw
        ? "Mifugo na historia ya afya."
        : "Your animals and their history.",
      icon: "paw-outline",
      action: p.onOpenLivestock,
    },
    {
      name: p.copy.inventory,
      body: sw
        ? "Bidhaa na mabadiliko ya stoo."
        : "Supplies and stock movements.",
      icon: "cube-outline",
      action: p.onOpenInventory,
    },
    {
      name: p.copy.finance,
      body: sw ? "Mapato na matumizi ya shamba." : "Farm income and expenses.",
      icon: "wallet-outline",
      action: p.onOpenFinance,
    },
  ];
  return (
    <ScrollView contentContainerStyle={[s.page, narrow && s.mobile]}>
      <Text style={s.date}>{date}</Text>
      <View style={s.heading}>
        <View style={s.headingText}>
          <Text
            accessibilityRole="header"
            style={[s.title, narrow && s.mobileTitle]}
          >
            {p.farm.name}
          </Text>
          <Text style={s.subtitle}>
            {sw
              ? "Mtazamo wa shughuli za shamba lako."
              : "A clear view of your farm."}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={p.onOpenActivity}
          style={s.primary}
        >
          <Ionicons name="add" size={19} color="#FFFFFF" />
          <Text style={s.primaryText}>
            {sw ? "Rekodi shughuli" : "Record activity"}
          </Text>
        </Pressable>
      </View>
      <View style={s.stats}>
        {stats.map((stat) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${stat.label}: ${p.recordsUnavailable ? "—" : stat.value}`}
            key={stat.label}
            onPress={stat.action}
            style={({ pressed }) => [
              s.stat,
              { width: narrow ? "48%" : "23.5%" },
              pressed && s.pressed,
            ]}
          >
            <Text style={s.statLabel}>{stat.label}</Text>
            <Text style={s.number}>
              {p.recordsUnavailable ? "—" : stat.value}
            </Text>
            <Text style={s.statDetail}>{stat.detail}</Text>
          </Pressable>
        ))}
      </View>
      <View style={[s.columns, narrow && s.stacked]}>
        <View style={s.work}>
          <View style={s.sectionHeading}>
            <Text accessibilityRole="header" style={s.sectionTitle}>
              {sw ? "Shughuli za shamba" : "Farm operations"}
            </Text>
          </View>
          <View style={s.modules}>
            {modules.map((module) => (
              <Pressable
                accessibilityRole="button"
                key={module.name}
                onPress={module.action}
                style={({ pressed }) => [s.module, pressed && s.pressed]}
              >
                <View style={s.icon}>
                  <Ionicons
                    name={module.icon as any}
                    size={21}
                    color={colors.primary}
                  />
                </View>
                <View style={s.moduleText}>
                  <Text style={s.moduleTitle}>{module.name}</Text>
                  <Text style={s.moduleBody}>{module.body}</Text>
                </View>
                <Ionicons name="arrow-forward" size={17} color={colors.muted} />
              </Pressable>
            ))}
          </View>
          <View style={s.sectionHeading}>
            <Text accessibilityRole="header" style={s.sectionTitle}>
              {sw ? "Ongeza rekodi" : "Add a record"}
            </Text>
          </View>
          <View style={s.shortcuts}>
            {[
              { label: p.copy.newHarvest, action: p.onOpenHarvest },
              { label: p.copy.newAnimalEvent, action: p.onOpenAnimalEvent },
              { label: p.copy.addField, action: p.onOpenFields },
            ].map((item) => (
              <Pressable
                accessibilityRole="button"
                key={item.label}
                onPress={item.action}
                style={s.shortcut}
              >
                <Text style={s.shortcutText}>{item.label}</Text>
                <Ionicons name="add" size={17} color={colors.primary} />
              </Pressable>
            ))}
          </View>
        </View>
        <View style={[s.tasks, narrow && s.tasksMobile]}>
          <View style={s.taskHeader}>
            <Text accessibilityRole="header" style={s.sectionTitle}>
              {sw ? "Kazi zilizo wazi" : "Open tasks"}
            </Text>
            <Text style={s.count}>{open.length}</Text>
          </View>
          {open.length === 0 ? (
            <View style={s.empty}>
              <View style={s.emptyRule} />
              <Text style={s.emptyTitle}>
                {sw ? "Hakuna kazi bado" : "Nothing on the list yet"}
              </Text>
              <Text style={s.emptyBody}>
                {sw
                  ? "Ongeza kazi ili kupanga shughuli za shamba lako."
                  : "Add a task to keep track of the work ahead."}
              </Text>
            </View>
          ) : (
            open.slice(0, 4).map((task) => (
              <Pressable
                key={task.id}
                accessibilityRole="button"
                onPress={p.onOpenTasks}
                style={s.task}
              >
                <View style={s.checkbox} />
                <View style={s.moduleText}>
                  <Text style={s.moduleTitle}>{task.title}</Text>
                  <Text style={s.moduleBody}>
                    {task.due_date || (sw ? "Hakuna tarehe" : "No due date")}
                  </Text>
                </View>
              </Pressable>
            ))
          )}
          <Pressable
            accessibilityRole="button"
            onPress={p.onOpenTasks}
            style={s.taskButton}
          >
            <Text style={s.shortcutText}>
              {sw ? "Fungua kazi" : "View tasks"}
            </Text>
            <Ionicons name="arrow-forward" size={17} color={colors.primary} />
          </Pressable>
        </View>
      </View>
      <View style={s.footer}>
        <Text style={s.footerText}>
          {sw
            ? "Rekodi bora. Maamuzi bora."
            : "Good records. Better decisions."}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={p.onOpenReports}
          hitSlop={10}
        >
          <Text style={s.shortcutText}>
            {sw ? "Fungua ripoti" : "Open reports"} →
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: {
    padding: 40,
    maxWidth: 1440,
    width: "100%",
    alignSelf: "center",
    paddingBottom: 48,
  },
  mobile: { padding: 20, paddingBottom: 32 },
  date: { fontSize: 12, color: colors.muted, marginBottom: 14 },
  heading: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 20,
    marginBottom: 32,
  },
  headingText: { flexShrink: 1 },
  title: {
    fontSize: 34,
    color: colors.ink,
    fontWeight: "500",
    letterSpacing: -1,
    lineHeight: 44,
  },
  mobileTitle: { fontSize: 28, lineHeight: 36 },
  subtitle: { fontSize: 14, color: colors.muted, marginTop: 5, lineHeight: 22 },
  primary: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: colors.primary,
    paddingHorizontal: 18,
    minHeight: 46,
    borderRadius: 6,
  },
  primaryText: { color: "#FFF", fontSize: 13, fontWeight: "600" },
  stats: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 12,
    marginBottom: 32,
  },
  stat: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: 20,
    minHeight: 144,
  },
  statLabel: { fontSize: 13, color: colors.muted },
  number: {
    fontSize: 36,
    fontWeight: "500",
    color: colors.ink,
    marginTop: 12,
    letterSpacing: -1,
  },
  statDetail: {
    fontSize: 11,
    color: colors.muted,
    marginTop: 8,
    lineHeight: 16,
  },
  pressed: { opacity: 0.7 },
  columns: { flexDirection: "row", gap: 28, alignItems: "flex-start" },
  stacked: { flexDirection: "column" },
  work: { flex: 1, width: "100%", minWidth: 0 },
  sectionHeading: { marginBottom: 16 },
  sectionTitle: { fontSize: 16, fontWeight: "600", color: colors.ink },
  modules: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    overflow: "hidden",
    backgroundColor: colors.card,
    marginBottom: 28,
  },
  module: {
    flexDirection: "row",
    alignItems: "center",
    padding: 18,
    gap: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    minHeight: 86,
  },
  icon: {
    width: 42,
    height: 42,
    borderRadius: 6,
    backgroundColor: "#F6F0E9",
    alignItems: "center",
    justifyContent: "center",
  },
  moduleText: { flex: 1, minWidth: 0 },
  moduleTitle: {
    fontSize: 14,
    color: colors.ink,
    fontWeight: "600",
    lineHeight: 20,
  },
  moduleBody: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 4,
    lineHeight: 18,
  },
  shortcuts: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    backgroundColor: colors.card,
  },
  shortcut: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    minHeight: 50,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  shortcutText: { color: colors.primary, fontSize: 13, fontWeight: "600" },
  tasks: {
    width: 300,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: 22,
  },
  tasksMobile: { width: "100%" },
  taskHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  count: {
    color: colors.muted,
    fontSize: 12,
    backgroundColor: colors.sand,
    paddingVertical: 4,
    paddingHorizontal: 9,
    borderRadius: 4,
  },
  empty: { paddingVertical: 36 },
  emptyRule: {
    width: 32,
    height: 2,
    backgroundColor: colors.border,
    marginBottom: 22,
  },
  emptyTitle: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: "500",
    marginBottom: 8,
  },
  emptyBody: { color: colors.muted, fontSize: 13, lineHeight: 21 },
  task: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  checkbox: {
    width: 17,
    height: 17,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: "#B6A492",
    marginTop: 2,
  },
  taskButton: {
    minHeight: 46,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  footer: {
    marginTop: 40,
    borderTopWidth: 1,
    borderColor: colors.border,
    paddingTop: 20,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 16,
  },
  footerText: { color: colors.muted, fontSize: 12 },
});
