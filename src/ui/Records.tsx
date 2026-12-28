import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../theme";

type Props = {
  copy: any;
  onOpenFields: () => void;
  onOpenCycle: () => void;
  onOpenActivity: () => void;
  onOpenHarvest: () => void;
  onOpenLivestock: () => void;
  onOpenAnimalEvent: () => void;
  onOpenInventory: () => void;
  onOpenFinance: () => void;
};

export function Records(p: Props) {
  const sw = p.copy.switchLanguage === "English";
  const groups = [
    {
      title: sw ? "Mazao" : "Crops",
      links: [
        { title: p.copy.fields, action: p.onOpenFields },
        { title: p.copy.newCycle, action: p.onOpenCycle },
        { title: p.copy.newActivity, action: p.onOpenActivity },
        { title: p.copy.newHarvest, action: p.onOpenHarvest },
      ],
    },
    {
      title: p.copy.livestock,
      links: [
        { title: p.copy.savedAnimals, action: p.onOpenLivestock },
        { title: p.copy.newAnimalEvent, action: p.onOpenAnimalEvent },
      ],
    },
    {
      title: sw ? "Rasilimali" : "Resources",
      links: [
        { title: p.copy.inventory, action: p.onOpenInventory },
        { title: p.copy.finance, action: p.onOpenFinance },
      ],
    },
  ];
  return (
    <ScrollView contentContainerStyle={s.page}>
      <Text accessibilityRole="header" style={s.title}>
        {sw ? "Rekodi" : "Records"}
      </Text>
      <Text style={s.body}>
        {sw
          ? "Taarifa za shughuli za shamba lako, mahali pamoja."
          : "The details behind your farm, kept in one place."}
      </Text>
      {groups.map((group) => (
        <View key={group.title} style={s.group}>
          <Text style={s.heading}>{group.title}</Text>
          <View style={s.list}>
            {group.links.map((link) => (
              <Pressable
                key={link.title}
                accessibilityRole="button"
                onPress={link.action}
                style={({ pressed }) => [s.row, pressed && { opacity: 0.65 }]}
              >
                <Text style={s.label}>{link.title}</Text>
                <Ionicons
                  name="arrow-forward"
                  size={18}
                  color={colors.primary}
                />
              </Pressable>
            ))}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}
const s = StyleSheet.create({
  page: {
    padding: 24,
    paddingTop: 32,
    maxWidth: 850,
    width: "100%",
    alignSelf: "center",
  },
  title: {
    color: colors.ink,
    fontSize: 30,
    fontWeight: "500",
    letterSpacing: -0.8,
  },
  body: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 22,
    marginTop: 10,
    marginBottom: 32,
  },
  group: { marginBottom: 28 },
  heading: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 12,
    letterSpacing: 0.5,
  },
  list: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    overflow: "hidden",
  },
  row: {
    padding: 20,
    minHeight: 60,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  label: { color: colors.ink, fontSize: 15 },
});
