import { ScrollView, StyleSheet, Text, View } from "react-native";
import { colors } from "../theme";
import { Field, CropCycle, CropHarvest } from "../lib/crop";
import { Animal } from "../lib/livestock";
import {
  InventoryItem,
  InventoryMovement,
  inventoryOnHand,
} from "../lib/inventory";
import { FinanceTransaction, financeTotals } from "../lib/finance";
import { FarmTask } from "../lib/tasks";
import { TeamMember } from "../lib/team";

type Props = {
  copy: any;
  fields: Field[];
  cycles: CropCycle[];
  harvests: CropHarvest[];
  animals: Animal[];
  inventoryItems: InventoryItem[];
  inventoryMovements: InventoryMovement[];
  financeTransactions: FinanceTransaction[];
  farmTasks: FarmTask[];
  teamMembers: TeamMember[];
  [key: string]: unknown;
};
export function ReportsScreen(p: Props) {
  const sw = p.copy.switchLanguage === "English";
  const harvestTotals = p.harvests.reduce<Record<string, number>>(
    (totals, item) => ({
      ...totals,
      [item.unit]: (totals[item.unit] || 0) + Number(item.quantity),
    }),
    {},
  );
  const currencies = [
    ...new Set(p.financeTransactions.map((item) => item.currency)),
  ];
  const rows = [
    { label: p.copy.fields, value: p.fields.length },
    { label: p.copy.cycles, value: p.cycles.length },
    {
      label: p.copy.animals,
      value: p.animals.reduce(
        (sum, animal) =>
          sum + (animal.status === "active" ? animal.quantity : 0),
        0,
      ),
    },
    {
      label: p.copy.tasks,
      value: p.farmTasks.filter(
        (task) => task.status === "open" || task.status === "in_progress",
      ).length,
    },
    {
      label: sw ? "Wanachama hai" : "Active members visible to you",
      value: p.teamMembers.filter((member) => member.status === "active")
        .length,
    },
  ];
  return (
    <ScrollView contentContainerStyle={s.page}>
      <Text accessibilityRole="header" style={s.title}>
        {sw ? "Ripoti" : "Reports"}
      </Text>
      <Text style={s.body}>
        {sw
          ? "Muhtasari wa rekodi za shamba lako."
          : "A summary of your recorded farm activity."}
      </Text>
      <Text style={s.period}>{sw ? "REKODI ZOTE" : "ALL RECORDED TIME"}</Text>
      <View style={s.panel}>
        {rows.map((row) => (
          <View style={s.row} key={row.label}>
            <Text style={s.label}>{row.label}</Text>
            <Text style={s.value}>{row.value}</Text>
          </View>
        ))}
      </View>
      <Text style={s.heading}>{p.copy.harvests}</Text>
      <View style={s.panel}>
        {Object.keys(harvestTotals).length === 0 ? (
          <Text style={s.empty}>{p.copy.noHarvests}</Text>
        ) : (
          Object.entries(harvestTotals).map(([unit, total]) => (
            <View key={unit} style={s.row}>
              <Text style={s.label}>{unit}</Text>
              <Text style={s.value}>{total.toLocaleString()}</Text>
            </View>
          ))
        )}
      </View>
      <Text style={s.heading}>{p.copy.finance}</Text>
      {currencies.length === 0 ? (
        <View style={s.panel}>
          <Text style={s.empty}>{p.copy.noTransactions}</Text>
        </View>
      ) : (
        currencies.map((currency) => {
          const totals = financeTotals(
            p.financeTransactions.filter((item) => item.currency === currency),
          );
          return (
            <View style={s.panel} key={currency}>
              <Text style={s.currency}>{currency}</Text>
              {[
                { label: p.copy.income, value: totals.income },
                { label: p.copy.expenses, value: totals.expense },
                { label: p.copy.balance, value: totals.balance },
              ].map((row) => (
                <View style={s.row} key={row.label}>
                  <Text style={s.label}>{row.label}</Text>
                  <Text style={s.value}>
                    {row.value.toLocaleString(undefined, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </Text>
                </View>
              ))}
            </View>
          );
        })
      )}
      <Text style={s.heading}>{p.copy.stockOnHand}</Text>
      <View style={s.panel}>
        {p.inventoryItems.length === 0 ? (
          <Text style={s.empty}>{p.copy.noItems}</Text>
        ) : (
          p.inventoryItems.map((item) => (
            <View key={item.id} style={s.row}>
              <Text style={[s.label, { flex: 1 }]}>{item.name}</Text>
              <Text style={s.value}>
                {inventoryOnHand(
                  item.id,
                  p.inventoryMovements,
                ).toLocaleString()}{" "}
                {item.unit}
              </Text>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}
const s = StyleSheet.create({
  page: {
    padding: 24,
    paddingTop: 32,
    paddingBottom: 40,
    width: "100%",
    maxWidth: 850,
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
    marginBottom: 28,
  },
  period: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: "600",
    letterSpacing: 1.3,
    marginBottom: 12,
  },
  heading: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 14,
    marginTop: 16,
  },
  panel: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    backgroundColor: colors.card,
    marginBottom: 16,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 20,
    minHeight: 54,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  label: { color: colors.muted, fontSize: 14 },
  value: { color: colors.ink, fontSize: 15, fontWeight: "500" },
  empty: { color: colors.muted, fontSize: 14, padding: 24, lineHeight: 22 },
  currency: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: "600",
    padding: 20,
    paddingBottom: 6,
  },
});
