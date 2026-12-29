import { ReactNode, useState } from "react";
import {
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../theme";
import { Farm } from "../storage";

export type Destination =
  "dashboard" | "records" | "tasks" | "reports" | "team";
type Props = {
  children: ReactNode;
  active: Destination;
  farmName: string;
  farms: Farm[];
  selectedFarmId?: string;
  onSelectFarm: (id: string) => void;
  email: string;
  language: "en" | "sw";
  onNavigate: (destination: Destination) => void;
  onLanguage: () => void;
  onSignOut: () => void;
  recordsLoading: boolean;
  recordsError: boolean;
  onRetry: () => void;
};
const navigation = [
  { id: "dashboard", label: "Overview", sw: "Muhtasari", icon: "grid-outline" },
  { id: "records", label: "Records", sw: "Rekodi", icon: "albums-outline" },
  { id: "tasks", label: "Tasks", sw: "Kazi", icon: "checkbox-outline" },
  { id: "reports", label: "Reports", sw: "Ripoti", icon: "bar-chart-outline" },
  { id: "team", label: "Team", sw: "Timu", icon: "people-outline" },
] as const;

export function Wordmark() {
  return (
    <Text accessibilityLabel="Pelit" style={s.wordmark}>
      pelit
    </Text>
  );
}

export function Workspace({
  children,
  active,
  farmName,
  farms,
  selectedFarmId,
  onSelectFarm,
  email,
  language,
  onNavigate,
  onLanguage,
  onSignOut,
  recordsLoading,
  recordsError,
  onRetry,
}: Props) {
  const wide = useWindowDimensions().width >= 1024;
  const sw = language === "sw";
  const [farmMenuOpen, setFarmMenuOpen] = useState(false);
  const links = navigation.map((item) => (
    <Pressable
      key={item.id}
      accessibilityRole="tab"
      accessibilityState={{ selected: active === item.id }}
      onPress={() => onNavigate(item.id)}
      style={({ pressed }) => [
        wide ? s.sideLink : s.mobileLink,
        active === item.id && s.selected,
        pressed && s.pressed,
      ]}
    >
      <Ionicons
        name={item.icon}
        size={20}
        color={active === item.id ? colors.primary : colors.muted}
      />
      <Text
        style={[
          s.linkText,
          !wide && s.mobileText,
          active === item.id && s.selectedText,
        ]}
      >
        {sw ? item.sw : item.label}
      </Text>
    </Pressable>
  ));
  return (
    <SafeAreaView style={s.safe}>
      <View style={s.frame}>
        {wide && (
          <View style={s.sidebar}>
            <Wordmark />
            <Text style={s.descriptor}>
              {sw ? "USIMAMIZI WA SHAMBA" : "FARM MANAGEMENT"}
            </Text>
            <View style={s.farm}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setFarmMenuOpen(!farmMenuOpen)}
              >
                <Text numberOfLines={2} style={s.farmName}>
                  {farmName} {farms.length > 1 ? "⌄" : ""}
                </Text>
              </Pressable>
              <Text style={s.caption}>
                {sw ? "Eneo la kazi" : "Farm workspace"}
              </Text>
              {farmMenuOpen &&
                farms.length > 1 &&
                farms.map((item) => (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    onPress={() => {
                      if (item.id) onSelectFarm(item.id);
                      setFarmMenuOpen(false);
                    }}
                    style={s.farmOption}
                  >
                    <Text
                      style={[
                        s.caption,
                        item.id === selectedFarmId && s.selectedText,
                      ]}
                    >
                      {item.name}
                    </Text>
                  </Pressable>
                ))}
            </View>
            <View accessibilityRole="tablist" style={s.sideLinks}>
              {links}
            </View>
            <View style={s.sideFooter}>
              <Text style={s.footerNote}>
                {sw ? "Kila rekodi ina maana." : "Every record matters."}
              </Text>
              <Text style={s.caption}>Pelit Farm</Text>
            </View>
          </View>
        )}
        <View style={s.main}>
          <View style={[s.header, !wide && s.mobileHeader]}>
            {wide ? (
              <Text style={s.breadcrumb}>
                {sw ? "Shamba" : "Workspace"}{" "}
                <Text style={s.separator}> / </Text>
                {
                  navigation.find((item) => item.id === active)?.[
                    sw ? "sw" : "label"
                  ]
                }
              </Text>
            ) : (
              <Wordmark />
            )}
            <View style={s.account}>
              {!wide && farms.length > 1 && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Switch farm"
                  onPress={() => setFarmMenuOpen(!farmMenuOpen)}
                  style={s.language}
                >
                  <Text style={s.languageText}>{farmName} ⌄</Text>
                </Pressable>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  sw ? "Switch to English" : "Badili kwenda Kiswahili"
                }
                onPress={onLanguage}
                style={s.language}
              >
                <Text style={s.languageText}>{sw ? "EN" : "SW"}</Text>
              </Pressable>
              {wide && (
                <Text numberOfLines={1} style={s.email}>
                  {email}
                </Text>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={sw ? "Ondoka" : "Sign out"}
                onPress={onSignOut}
                style={s.logout}
              >
                <Ionicons name="log-out-outline" size={20} color={colors.ink} />
              </Pressable>
            </View>
          </View>
          {!wide && farmMenuOpen && farms.length > 1 && (
            <View style={s.mobileFarmMenu}>
              {farms.map((item) => (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  onPress={() => {
                    if (item.id) onSelectFarm(item.id);
                    setFarmMenuOpen(false);
                  }}
                  style={s.farmOption}
                >
                  <Text
                    style={[
                      s.caption,
                      item.id === selectedFarmId && s.selectedText,
                    ]}
                  >
                    {item.name}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
          {(recordsLoading || recordsError) && (
            <View accessibilityLiveRegion="polite" style={s.notice}>
              <Text style={s.noticeText}>
                {recordsLoading
                  ? sw
                    ? "Inapakia rekodi…"
                    : "Loading farm records…"
                  : sw
                    ? "Baadhi ya rekodi hazijapakiwa."
                    : "Some records could not be loaded. Totals may be incomplete."}
              </Text>
              {recordsError && (
                <Pressable
                  accessibilityRole="button"
                  onPress={onRetry}
                  style={s.retry}
                >
                  <Text style={s.languageText}>
                    {sw ? "Jaribu tena" : "Retry"}
                  </Text>
                </Pressable>
              )}
            </View>
          )}
          <View style={s.content}>{children}</View>
          {!wide && (
            <View accessibilityRole="tablist" style={s.bottomNav}>
              {links}
            </View>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.card },
  frame: { flex: 1, flexDirection: "row" },
  sidebar: {
    width: 240,
    padding: 28,
    paddingTop: 36,
    borderRightWidth: 1,
    borderColor: colors.border,
    backgroundColor: "#F0E6DA",
  },
  wordmark: {
    color: colors.ink,
    fontSize: 32,
    fontWeight: "600",
    letterSpacing: -1.8,
  },
  descriptor: {
    color: colors.muted,
    fontSize: 9,
    letterSpacing: 1.8,
    marginTop: 6,
  },
  farm: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#DDCCBA",
    paddingVertical: 20,
    marginTop: 36,
    marginBottom: 24,
  },
  farmOption: { minHeight: 38, justifyContent: "center", paddingHorizontal: 6 },
  mobileFarmMenu: {
    paddingHorizontal: 20,
    backgroundColor: colors.card,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  farmName: {
    color: colors.ink,
    fontSize: 15,
    fontWeight: "600",
    lineHeight: 22,
  },
  caption: { color: colors.muted, fontSize: 12, marginTop: 5 },
  sideLinks: { gap: 6 },
  sideLink: {
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
    minHeight: 48,
    paddingHorizontal: 13,
    borderRadius: 6,
  },
  selected: { backgroundColor: "#E6D5C3" },
  selectedText: { color: colors.primary, fontWeight: "600" },
  linkText: { fontSize: 14, color: colors.muted },
  pressed: { opacity: 0.65 },
  sideFooter: { marginTop: "auto", paddingTop: 24 },
  footerNote: { fontSize: 12, color: colors.ink },
  main: { flex: 1, minWidth: 0, backgroundColor: colors.sand },
  header: {
    minHeight: 78,
    paddingHorizontal: 40,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  mobileHeader: { paddingHorizontal: 20, minHeight: 68 },
  breadcrumb: { color: colors.ink, fontSize: 13 },
  separator: { color: "#BAAA9A" },
  account: { flexDirection: "row", alignItems: "center", gap: 16 },
  language: { padding: 12 },
  languageText: { fontSize: 12, color: colors.ink, fontWeight: "600" },
  email: { color: colors.muted, fontSize: 12, maxWidth: 240 },
  logout: {
    minWidth: 44,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  content: { flex: 1, minHeight: 0 },
  notice: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: "#F4E6D5",
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 12,
  },
  noticeText: { color: colors.ink, fontSize: 12, flex: 1, lineHeight: 20 },
  retry: { minHeight: 44, paddingHorizontal: 16, justifyContent: "center" },
  bottomNav: {
    flexDirection: "row",
    paddingHorizontal: 6,
    paddingTop: 8,
    paddingBottom: 10,
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  mobileLink: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    minHeight: 52,
    borderRadius: 6,
  },
  mobileText: { fontSize: 10 },
});
