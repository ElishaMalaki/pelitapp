import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { colors } from "../theme";
import { signIn, signUp } from "../lib/core";
import { Wordmark } from "./Workspace";

export function AuthScreen({
  copy,
  onLanguage,
  initialRegister = false,
  onHome,
}: {
  copy: any;
  onLanguage: () => void;
  initialRegister?: boolean;
  onHome?: () => void;
}) {
  const wide = useWindowDimensions().width >= 900;
  const sw = copy.switchLanguage === "English";
  const [register, setRegister] = useState(initialRegister);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit() {
    if (busy) return;
    setError("");
    setNotice("");
    if (!email.trim() || password.length < 6 || (register && !name.trim())) {
      setError(
        sw
          ? "Jaza taarifa zote. Nenosiri liwe na herufi angalau 6."
          : "Complete each field. Your password needs at least 6 characters.",
      );
      return;
    }
    setBusy(true);
    try {
      const result = register
        ? await signUp(email.trim(), password, name.trim())
        : await signIn(email.trim(), password);
      if (result.error) throw result.error;
      if (register && !result.data.session)
        setNotice(
          sw
            ? "Angalia barua pepe kuthibitisha akaunti yako."
            : "Check your email to confirm your account.",
        );
    } catch (e: unknown) {
      setError(
        e instanceof Error
          ? e.message
          : sw
            ? "Imeshindikana kuingia."
            : "Unable to sign in. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <SafeAreaView style={s.safe}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        style={s.frame}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {wide && (
          <View style={s.editorial}>
            <Wordmark />
            <Text style={s.descriptor}>PELIT FARM</Text>
            <View style={s.statement}>
              <Text style={s.editorialTitle}>
                {sw ? "Shamba lako.\nKila siku." : "Your farm.\nDay by day."}
              </Text>
              <View style={s.rule} />
              <Text style={s.editorialBody}>
                {sw
                  ? "Mahali pa kuweka rekodi, kupanga kazi na kuona maendeleo ya shamba lako."
                  : "A considered place to keep records, plan the work and understand your farm."}
              </Text>
            </View>
            <Text style={s.editorialFooter}>
              {sw
                ? "Rekodi bora. Maamuzi bora."
                : "Good records. Better decisions."}
            </Text>
          </View>
        )}
        <ScrollView
          contentContainerStyle={[s.formPage, wide && s.wideForm]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={s.top}>
            {onHome ? (
              <Pressable
                accessibilityRole="link"
                accessibilityLabel="Back to the Pelit website"
                onPress={onHome}
                style={s.language}
              >
                <Text style={s.languageText}>Pelit website</Text>
              </Pressable>
            ) : !wide ? (
              <Wordmark />
            ) : (
              <View />
            )}
            <Pressable
              accessibilityRole="button"
              onPress={onLanguage}
              style={s.language}
            >
              <Text style={s.languageText}>{sw ? "English" : "Kiswahili"}</Text>
            </Pressable>
          </View>
          <View style={s.form}>
            <Text style={s.eyebrow}>
              {sw ? "KARIBU PELIT" : "WELCOME TO PELIT"}
            </Text>
            <Text accessibilityRole="header" style={s.title}>
              {register ? copy.createAccount : copy.signIn}
            </Text>
            <Text style={s.body}>
              {sw
                ? "Endelea na shughuli za shamba lako."
                : "Pick up where your farm left off."}
            </Text>
            {register && (
              <>
                <Text style={s.label}>{copy.fullName}</Text>
                <TextInput
                  accessibilityLabel={copy.fullName}
                  autoComplete="name"
                  value={name}
                  onChangeText={setName}
                  style={s.input}
                />
              </>
            )}
            <Text style={s.label}>{copy.email}</Text>
            <TextInput
              accessibilityLabel={copy.email}
              value={email}
              onChangeText={setEmail}
              autoComplete="email"
              autoCapitalize="none"
              keyboardType="email-address"
              style={s.input}
            />
            <Text style={s.label}>{copy.password}</Text>
            <TextInput
              accessibilityLabel={copy.password}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete={register ? "new-password" : "current-password"}
              returnKeyType="go"
              onSubmitEditing={submit}
              style={s.input}
            />
            {register && (
              <Text style={s.helper}>
                {sw ? "Tumia herufi angalau 6." : "Use at least 6 characters."}
              </Text>
            )}
            {!!error && (
              <Text accessibilityRole="alert" style={s.error}>
                {error}
              </Text>
            )}
            {!!notice && (
              <Text accessibilityLiveRegion="polite" style={s.notice}>
                {notice}
              </Text>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: busy }}
              disabled={busy}
              onPress={submit}
              style={({ pressed }) => [
                s.button,
                (busy || pressed) && { opacity: 0.7 },
              ]}
            >
              {busy && <ActivityIndicator color="#FFF" size="small" />}
              <Text style={s.buttonText}>
                {busy
                  ? copy.working
                  : register
                    ? copy.createAccount
                    : copy.signIn}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setRegister(!register);
                setError("");
                setNotice("");
              }}
              style={s.switch}
            >
              <Text style={s.switchText}>
                {register ? copy.haveAccount : copy.needAccount}
              </Text>
            </Pressable>
          </View>
          <Text style={s.footer}>Pelit Farm</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.card },
  frame: { flex: 1, flexDirection: "row" },
  editorial: {
    width: "43%",
    backgroundColor: "#EADBC9",
    padding: 48,
    paddingTop: 42,
  },
  descriptor: {
    color: colors.muted,
    fontSize: 10,
    letterSpacing: 2,
    marginTop: 12,
  },
  statement: { flex: 1, justifyContent: "center", paddingVertical: 48 },
  editorialTitle: {
    color: colors.ink,
    fontSize: 52,
    lineHeight: 62,
    letterSpacing: -1.8,
    fontWeight: "400",
  },
  rule: {
    height: 1,
    width: 64,
    backgroundColor: "#AB8A6D",
    marginVertical: 32,
  },
  editorialBody: {
    fontSize: 16,
    lineHeight: 28,
    color: "#6A5543",
    maxWidth: 340,
  },
  editorialFooter: { color: "#6A5543", fontSize: 12 },
  formPage: {
    flexGrow: 1,
    padding: 24,
    paddingTop: 24,
    backgroundColor: colors.card,
  },
  wideForm: { paddingHorizontal: 64, paddingTop: 32 },
  top: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 48,
  },
  language: { minHeight: 44, paddingHorizontal: 12, justifyContent: "center" },
  languageText: { fontSize: 13, color: colors.primary },
  form: {
    maxWidth: 400,
    width: "100%",
    alignSelf: "center",
    marginVertical: "auto",
    paddingBottom: 40,
  },
  eyebrow: {
    color: colors.primary,
    fontSize: 10,
    fontWeight: "600",
    letterSpacing: 1.6,
    marginBottom: 18,
  },
  title: {
    color: colors.ink,
    fontSize: 32,
    fontWeight: "500",
    letterSpacing: -0.9,
  },
  body: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 22,
    marginTop: 12,
    marginBottom: 32,
  },
  label: {
    fontSize: 13,
    fontWeight: "500",
    color: colors.ink,
    marginBottom: 9,
    marginTop: 18,
  },
  input: {
    borderWidth: 1,
    borderColor: "#CDBBA9",
    borderRadius: 6,
    backgroundColor: "#FFF",
    color: colors.ink,
    fontSize: 16,
    minHeight: 50,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  helper: { color: colors.muted, fontSize: 12, marginTop: 9 },
  error: { color: colors.error, marginTop: 16, lineHeight: 20, fontSize: 13 },
  notice: {
    color: colors.success,
    marginTop: 16,
    lineHeight: 20,
    fontSize: 13,
  },
  button: {
    minHeight: 50,
    marginTop: 28,
    padding: 14,
    borderRadius: 6,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 10,
  },
  buttonText: { color: "#FFF", fontWeight: "600", fontSize: 14 },
  switch: { paddingVertical: 20, minHeight: 48, alignItems: "center" },
  switchText: {
    color: colors.primary,
    fontSize: 13,
    textAlign: "center",
    lineHeight: 20,
  },
  footer: {
    color: colors.muted,
    fontSize: 11,
    textAlign: "center",
    paddingTop: 28,
  },
});
