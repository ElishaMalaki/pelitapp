import { useEffect, useMemo, useState } from 'react';
import { Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing } from './src/theme';
import { Language, t } from './src/i18n';
import { Farm, loadFarm, saveFarm } from './src/storage';
import { isSupabaseConfigured, supabase } from './src/lib/supabase';

const types: Farm['type'][] = ['crop', 'livestock', 'mixed'];

export default function App() {
  const [language, setLanguage] = useState<Language>('en');
  const [farm, setFarm] = useState<Farm | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<Farm['type']>('mixed');
  const [queued, setQueued] = useState(1);
  const copy = useMemo(() => t(language), [language]);
  useEffect(() => {
    loadFarm().then(setFarm);
    if (isSupabaseConfigured) supabase?.auth.getSession().catch(() => undefined);
  }, []);
  async function handleSave() { const next = { name: name.trim() || 'My farm', type }; await saveFarm(next); setFarm(next); setQueued((value) => value + 1); }
  if (!farm) return <Setup copy={copy} name={name} setName={setName} type={type} setType={setType} onSave={handleSave} onLanguage={() => setLanguage(language === 'en' ? 'sw' : 'en')} />;
  return <Dashboard copy={copy} farm={farm} queued={queued} onLanguage={() => setLanguage(language === 'en' ? 'sw' : 'en')} />;
}

function Setup({ copy, name, setName, type, setType, onSave, onLanguage }: any) {
  return <SafeAreaView style={styles.safe}><StatusBar style="dark" /><ScrollView contentContainerStyle={styles.setupContainer}>
    <View style={styles.topLine}><Text style={styles.brand}>pelit<Text style={styles.brandDot}>•</Text></Text><LanguageButton copy={copy} onPress={onLanguage} /></View>
    <View style={styles.eyebrow}><View style={styles.dot} /><Text style={styles.eyebrowText}>PELIT FARM · FIRST SETUP</Text></View>
    <Text style={styles.title}>{copy.setupTitle}</Text><Text style={styles.body}>{copy.setupBody}</Text>
    <View style={styles.formCard}><Text style={styles.label}>{copy.farmName}</Text><TextInput value={name} onChangeText={setName} placeholder="e.g. Mwangaza Farm" placeholderTextColor="#9AA9A2" style={styles.input} />
      <Text style={[styles.label, { marginTop: spacing.lg }]}>{copy.farmType}</Text><View style={styles.typeGrid}>{types.map((item) => <Pressable key={item} onPress={() => setType(item)} style={[styles.typeOption, type === item && styles.typeOptionActive]}><Ionicons name={item === 'crop' ? 'leaf-outline' : item === 'livestock' ? 'paw-outline' : 'layers-outline'} size={22} color={type === item ? colors.green : colors.muted} /><Text style={[styles.typeText, type === item && styles.typeTextActive]}>{copy[item]}</Text>{type === item && <Ionicons name="checkmark-circle" size={18} color={colors.green} style={styles.check} />}</Pressable>)}</View>
      <Pressable onPress={onSave} style={styles.primary}><Text style={styles.primaryText}>{copy.continue}</Text><Ionicons name="arrow-forward" size={19} color="#fff" /></Pressable></View>
    <Text style={styles.footnote}>Your setup is saved on this device and can sync when you reconnect.</Text>
  </ScrollView></SafeAreaView>;
}

function Dashboard({ copy, farm, queued, onLanguage }: any) {
  const stats = [{ icon: 'leaf-outline', value: '0', label: copy.fields }, { icon: 'paw-outline', value: '0', label: copy.animals }, { icon: 'cube-outline', value: '0', label: copy.stock }, { icon: 'checkmark-done-outline', value: '0', label: copy.tasks }];
  return <SafeAreaView style={styles.safe}><StatusBar style="dark" /><ScrollView contentContainerStyle={styles.dashboard}>
    <View style={styles.topLine}><Text style={styles.brand}>pelit<Text style={styles.brandDot}>•</Text></Text><LanguageButton copy={copy} onPress={onLanguage} /></View>
    <View style={styles.header}><View><Text style={styles.greeting}>{copy.welcome}, Elisha</Text><Text style={styles.subtitle}>{copy.subtitle}</Text></View><View style={styles.avatar}><Text style={styles.avatarText}>E</Text></View></View>
    <View style={styles.farmBanner}><View style={styles.farmIcon}><Ionicons name="leaf" size={21} color={colors.green} /></View><View style={{ flex: 1 }}><Text style={styles.farmName}>{farm.name}</Text><Text style={styles.farmMeta}>{copy[farm.type]} farm · Tanzania</Text></View><Ionicons name="chevron-forward" size={20} color="#C7DED5" /></View>
    <View style={styles.syncBar}><Ionicons name="cloud-done-outline" size={18} color={colors.green} /><Text style={styles.syncText}>{copy.sync}</Text><Text style={styles.syncQueued}>{queued} {copy.queued}</Text></View>
    <Text style={styles.sectionTitle}>{copy.overview}</Text><View style={styles.statsGrid}>{stats.map((stat) => <View style={styles.statCard} key={stat.label}><Ionicons name={stat.icon as any} size={19} color={colors.green} /><Text style={styles.statValue}>{stat.value}</Text><Text style={styles.statLabel}>{stat.label}</Text></View>)}</View>
    <Text style={styles.sectionTitle}>{copy.quickActions}</Text><View style={styles.actionRow}><Action icon="add-circle-outline" label={copy.addRecord} /><Action icon="clipboard-outline" label={copy.task} /><Action icon="person-add-outline" label={copy.invite} /></View>
    <View style={styles.attention}><View style={styles.attentionHead}><Text style={styles.attentionTitle}>{copy.needsAttention}</Text><Text style={styles.today}>{copy.today}</Text></View><View style={styles.empty}><Ionicons name="sunny-outline" size={26} color={colors.amber} /><Text style={styles.emptyText}>{copy.noTasks}</Text></View></View>
  </ScrollView></SafeAreaView>;
}

function Action({ icon, label }: { icon: any; label: string }) { return <Pressable style={styles.action}><Ionicons name={icon} size={23} color={colors.green} /><Text style={styles.actionText}>{label}</Text></Pressable>; }
function LanguageButton({ copy, onPress }: any) { return <Pressable onPress={onPress} style={styles.lang}><Ionicons name="globe-outline" size={16} color={colors.green} /><Text style={styles.langText}>{copy.switchLanguage}</Text></Pressable>; }

const styles = StyleSheet.create({ safe: { flex: 1, backgroundColor: colors.sand }, setupContainer: { padding: spacing.lg, maxWidth: 640, width: '100%', alignSelf: 'center', flexGrow: 1 }, dashboard: { padding: spacing.lg, maxWidth: 760, width: '100%', alignSelf: 'center', flexGrow: 1 }, topLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.xl }, brand: { fontSize: 24, fontWeight: '800', letterSpacing: -1, color: colors.ink }, brandDot: { color: colors.green }, lang: { flexDirection: 'row', gap: 6, alignItems: 'center', paddingVertical: 7, paddingHorizontal: 11, borderRadius: 20, backgroundColor: colors.greenSoft }, langText: { color: colors.green, fontWeight: '700', fontSize: 12 }, eyebrow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: spacing.md }, dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.green }, eyebrowText: { color: colors.green, fontWeight: '800', fontSize: 11, letterSpacing: 1 }, title: { color: colors.ink, fontSize: 38, fontWeight: '800', letterSpacing: -1.2, marginBottom: spacing.sm }, body: { color: colors.muted, fontSize: 16, lineHeight: 24, marginBottom: spacing.xl, maxWidth: 480 }, formCard: { backgroundColor: colors.card, borderRadius: 20, padding: spacing.lg, borderWidth: 1, borderColor: colors.border, shadowColor: '#17352D', shadowOpacity: .05, shadowRadius: 14, shadowOffset: { width: 0, height: 5 }, elevation: 2 }, label: { color: colors.ink, fontWeight: '700', fontSize: 13, marginBottom: 8 }, input: { borderWidth: 1, borderColor: colors.border, borderRadius: 11, paddingHorizontal: 14, paddingVertical: 13, fontSize: 16, color: colors.ink, backgroundColor: '#FCFDFC' }, typeGrid: { gap: 9 }, typeOption: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: 11, padding: 13, gap: 10 }, typeOptionActive: { borderColor: colors.green, backgroundColor: colors.greenSoft }, typeText: { color: colors.muted, fontSize: 15, fontWeight: '600' }, typeTextActive: { color: colors.greenDark }, check: { marginLeft: 'auto' }, primary: { backgroundColor: colors.green, borderRadius: 12, padding: 15, marginTop: spacing.lg, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10 }, primaryText: { color: '#fff', fontSize: 16, fontWeight: '800' }, footnote: { color: colors.muted, textAlign: 'center', fontSize: 12, marginTop: spacing.lg }, header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.lg }, greeting: { color: colors.ink, fontSize: 27, fontWeight: '800', letterSpacing: -.6 }, subtitle: { color: colors.muted, marginTop: 3, fontSize: 14 }, avatar: { backgroundColor: colors.green, width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' }, avatarText: { color: '#fff', fontWeight: '800', fontSize: 17 }, farmBanner: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.greenDark, padding: 16, borderRadius: 17, gap: 12 }, farmIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#DDEFE7', alignItems: 'center', justifyContent: 'center' }, farmName: { color: '#fff', fontWeight: '800', fontSize: 17 }, farmMeta: { color: '#C7DED5', fontSize: 12, marginTop: 3 }, syncBar: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: colors.greenSoft, padding: 11, borderRadius: 10, marginTop: 10, marginBottom: spacing.lg }, syncText: { color: colors.green, fontWeight: '800', fontSize: 12 }, syncQueued: { color: colors.muted, fontSize: 12, marginLeft: 'auto' }, sectionTitle: { color: colors.ink, fontSize: 18, fontWeight: '800', marginBottom: 11, marginTop: 5 }, statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: spacing.lg }, statCard: { backgroundColor: colors.card, borderRadius: 15, borderWidth: 1, borderColor: colors.border, padding: 14, width: '48%', minWidth: 140 }, statValue: { color: colors.ink, fontSize: 25, fontWeight: '800', marginTop: 10 }, statLabel: { color: colors.muted, fontSize: 12, marginTop: 2 }, actionRow: { flexDirection: 'row', gap: 10, marginBottom: spacing.lg }, action: { flex: 1, backgroundColor: colors.card, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: colors.border, minHeight: 82, justifyContent: 'space-between' }, actionText: { color: colors.ink, fontSize: 12, fontWeight: '700' }, attention: { backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 16 }, attentionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, attentionTitle: { color: colors.ink, fontSize: 16, fontWeight: '800' }, today: { color: colors.muted, fontSize: 12 }, empty: { alignItems: 'center', padding: 24, gap: 8 }, emptyText: { color: colors.muted, fontSize: 13 } });
