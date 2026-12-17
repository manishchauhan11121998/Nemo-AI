import React, { useEffect, useRef, useState } from "react";
import { SafeAreaView, View, Text, TextInput, TouchableOpacity, ScrollView, Animated, Alert, StatusBar, KeyboardAvoidingView, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

// Put your server address here for real AI, e.g. "http://192.168.1.5:3000". Empty = offline answers.
const API = "https://orientation-holmes-underground-diamonds.trycloudflare.com";
const G = "#26734D", INK = "#1D2923", MUTED = "#7D8A82", BG = "#F5F7F4";
const CATS = ["Housing", "Groceries", "Transport", "Utilities", "Shopping", "Entertainment", "Subscriptions", "Healthcare", "Other"];
const money = (n: number) => (n < 0 ? "-₹" : "₹") + Math.abs(Math.round(n)).toLocaleString("en-IN");
const num = (v: any) => Math.max(0, Number(String(v ?? "").replace(/,/g, "")) || 0);
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const START: any = { user: null, loggedIn: false, done: false, profile: {}, budgets: {}, tx: [], chat: [] };

const STEPS = [
  { title: "About you", fields: [["age", "Age"], ["job", "Employment status / occupation"]] },
  { title: "Your income (monthly)", fields: [["salary", "Main income ₹"], ["source", "Income source"], ["extra", "Additional income ₹"]] },
  { title: "Monthly expenses (estimates)", fields: CATS.map(c => ["b_" + c, c + " ₹"]) },
  { title: "Savings and debt", fields: [["savings", "Current savings ₹"], ["debt", "Total debt ₹"], ["emi", "Monthly debt repayment ₹"]] },
  { title: "Your goal", fields: [["goal", "What do you want to achieve?"], ["target", "Savings target ₹"], ["challenge", "Biggest money challenge"]] },
];
const TEXT = ["job", "source", "goal", "challenge"];

function Nemo({ mood = "happy", size = 80 }: { mood?: string; size?: number }) {
  const y = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.sequence([
      Animated.timing(y, { toValue: -8, duration: mood === "thinking" ? 300 : 900, useNativeDriver: true }),
      Animated.timing(y, { toValue: 0, duration: mood === "thinking" ? 300 : 900, useNativeDriver: true })]));
    a.start(); return () => a.stop();
  }, [mood]);
  // Replace this emoji with the official Nemo image when you have it.
  const face = mood === "thinking" ? "🤔" : mood === "worried" ? "😟" : "🐠";
  return <Animated.View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: "#FFE3C2", alignItems: "center", justifyContent: "center", transform: [{ translateY: y }] }}><Text style={{ fontSize: size * 0.55 }}>{face}</Text></Animated.View>;
}
const H = ({ children }: any) => <Text style={{ fontSize: 24, fontWeight: "800", color: INK, marginVertical: 10 }}>{children}</Text>;
const P = ({ children, style }: any) => <Text style={[{ color: MUTED, lineHeight: 20 }, style]}>{children}</Text>;
const Card = ({ children, style }: any) => <View style={[{ backgroundColor: "#fff", borderRadius: 18, padding: 16, marginBottom: 12 }, style]}>{children}</View>;
const Btn = ({ title, onPress, light }: any) => <TouchableOpacity onPress={onPress} style={{ backgroundColor: light ? "#E3F0E7" : G, padding: 14, borderRadius: 14, alignItems: "center", marginTop: 10 }}><Text style={{ color: light ? G : "#fff", fontWeight: "800" }}>{title}</Text></TouchableOpacity>;
const Input = ({ label, ...p }: any) => <View style={{ marginTop: 10 }}><P>{label}</P><TextInput {...p} placeholderTextColor="#aaa" style={{ backgroundColor: "#fff", borderRadius: 12, borderWidth: 1, borderColor: "#E3E8E2", padding: 12, color: INK }} /></View>;

export default function App() {
  const [s, setS] = useState<any>(START);
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState("Home");
  const [step, setStep] = useState(-1);
  const [f, setF] = useState<any>({});
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem("nemo").then(v => v && setS({ ...START, ...JSON.parse(v) }))
      .catch(() => Alert.alert("Could not load saved data"))
      .finally(() => setTimeout(() => setReady(true), 1200));
  }, []);
  useEffect(() => { if (ready) AsyncStorage.setItem("nemo", JSON.stringify(s)).catch(() => {}); }, [s, ready]);
  const up = (patch: any) => setS((o: any) => ({ ...o, ...patch }));
  const field = (k: string) => ({ value: f[k] ?? "", onChangeText: (v: string) => setF((o: any) => ({ ...o, [k]: v })) });

  const month = today().slice(0, 7);
  const list = s.tx.filter((t: any) => t.date.startsWith(month));
  const sum = (a: any[]) => a.reduce((x, t) => x + t.amount, 0);
  const spentIn = (c: string) => sum(list.filter((t: any) => t.kind === "expense" && t.category === c));
  const income = num(s.profile.salary) + num(s.profile.extra) + sum(list.filter((t: any) => t.kind === "income"));
  const spent = sum(list.filter((t: any) => t.kind === "expense"));
  const planned = CATS.reduce((a, c) => a + num(s.budgets[c]), 0) + num(s.profile.emi);
  const top = CATS.map(c => [c, spentIn(c)] as [string, number]).sort((a, b) => b[1] - a[1])[0];
  const over = CATS.filter(c => num(s.budgets[c]) > 0 && spentIn(c) > num(s.budgets[c]));
  const insight = over.length ? `You are over your ${over.join(", ")} budget.` : spent ? `Your biggest recorded expense is ${top[0]}: ${money(top[1])}.` : "Add your first expense and I'll start spotting patterns.";

  const offline = (q: string) => {
    const t = q.toLowerCase();
    if (t.includes("subscri")) return `Recorded subscriptions this month: ${money(spentIn("Subscriptions"))}. Your estimate was ${money(num(s.budgets.Subscriptions))}.`;
    if (t.includes("most") || t.includes("biggest")) return insight;
    if (t.includes("save")) return `After your planned expenses and repayments (${money(planned)}), about ${money(income - planned)} is left from ${money(income)}. That is an estimate.`;
    if (t.includes("left") || t.includes("afford")) return `Income ${money(income)} minus recorded spending ${money(spent)} leaves ${money(income - spent)}. Upcoming bills may not be recorded yet.`;
    return "I'm in offline mode. Ask me what is left, where you spend most, how much to save, or about subscriptions.";
  };
  const send = async (q: string) => {
    if (!q.trim() || busy) return;
    const chat = [...s.chat, { role: "user", content: q.trim() }];
    up({ chat }); setMsg(""); setBusy(true);
    let answer = offline(q);
    if (API) try {
      const r = await fetch(API + "/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: chat.slice(-11), data: { profile: s.profile, budgets: s.budgets, transactions: list, income, spent, planned } }) });
      if (!r.ok) throw new Error("server status " + r.status);
      answer = (await r.json()).answer;
    } catch (e: any) { answer = `(APP ERROR: ${e.message}) ` + answer; }
    up({ chat: [...chat, { role: "assistant", content: answer }] }); setBusy(false);
  };

  const auth = () => {
    const email = (f.email ?? "").trim().toLowerCase();
    if (s.user) return email === s.user.email && f.pin === s.user.pin ? up({ loggedIn: true }) : Alert.alert("Wrong email or PIN");
    if (!f.name?.trim() || !email.includes("@") || (f.pin ?? "").length < 4) return Alert.alert("Enter your name, a valid email and a 4+ digit PIN");
    up({ user: { name: f.name.trim(), email, pin: f.pin }, loggedIn: true });
  };
  const edit = () => { const b: any = {}; CATS.forEach(c => (b["b_" + c] = s.budgets[c])); setF({ ...s.profile, ...b }); setStep(0); };
  const next = () => {
    if (step === 1 && !num(f.salary)) return Alert.alert("Enter your main monthly income");
    const budgets: any = {}, profile: any = {};
    STEPS.forEach(x => x.fields.forEach(([k]) => k.startsWith("b_") ? (budgets[k.slice(2)] = f[k]) : (profile[k] = f[k])));
    const last = step === STEPS.length - 1;
    up({ profile, budgets, done: s.done || last });
    setStep(last ? -1 : step + 1);
  };
  const save = () => {
    const date = f.date || today();
    if (!num(f.amount) || !f.title?.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return Alert.alert("Enter description, amount and date (YYYY-MM-DD)");
    const item = { id: f.id || Date.now(), title: f.title.trim(), amount: num(f.amount), date, kind: f.kind || "expense", category: f.kind === "income" ? "Income" : f.category || "Other" };
    up({ tx: [item, ...s.tx.filter((t: any) => t.id !== item.id)] }); setF({});
  };

  const screen = (child: any) => <SafeAreaView style={{ flex: 1, backgroundColor: BG, paddingTop: StatusBar.currentHeight }}><StatusBar barStyle="dark-content" /><KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>{child}</KeyboardAvoidingView></SafeAreaView>;
  const page = (child: any) => <ScrollView key={tab + step} contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">{child}</ScrollView>;
  const row = (t: any) => <TouchableOpacity key={t.id} onPress={() => { setF({ ...t, amount: String(t.amount) }); setTab("Money"); }}><Card style={{ flexDirection: "row", justifyContent: "space-between" }}><View><Text style={{ color: INK, fontWeight: "700" }}>{t.title}</Text><P>{t.category} · {t.date}</P></View><Text style={{ fontWeight: "800", color: t.kind === "income" ? G : INK }}>{t.kind === "income" ? "+" : "-"}{money(t.amount)}</Text></Card></TouchableOpacity>;

  if (!ready) return screen(<View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}><Nemo size={130} /><H>Nemo</H><P>Your money, made clear.</P></View>);
  if (!s.loggedIn) return screen(page(<><View style={{ alignItems: "center" }}><Nemo /><H>{s.user ? "Welcome back" : "Hi, I'm Nemo!"}</H><P>{s.user ? "Log in to your workspace" : "I help you see where your paycheck goes."}</P></View>
    {!s.user && <Input label="Name" {...field("name")} />}<Input label="Email" autoCapitalize="none" keyboardType="email-address" {...field("email")} /><Input label="PIN" secureTextEntry keyboardType="numeric" {...field("pin")} />
    <Btn title={s.user ? "Log in" : "Create account"} onPress={auth} /></>));
  if (!s.done && step < 0) return screen(page(<View style={{ alignItems: "center" }}><Nemo /><H>Let's build your profile</H><P>Five short steps. Your answers are saved as you go.</P><View style={{ alignSelf: "stretch" }}><Btn title="Start" onPress={edit} /></View></View>));
  if (step >= 0) return screen(page(<><Nemo size={60} /><P>Step {step + 1} of {STEPS.length}</P><H>{STEPS[step].title}</H>
    {STEPS[step].fields.map(([k, label]) => <Input key={k} label={label} keyboardType={TEXT.includes(k) ? "default" : "numeric"} {...field(k)} />)}
    <Btn title={step === STEPS.length - 1 ? "Finish" : "Next"} onPress={next} />{step > 0 && <Btn light title="Back" onPress={() => setStep(step - 1)} />}</>));

  const target = num(s.profile.target), saved = num(s.profile.savings);
  return screen(<>
    {tab === "Home" && page(<><H>Hello, {s.user.name}</H>
      <Card style={{ backgroundColor: "#173A2B" }}><Text style={{ color: "#B4CDBD" }}>Left this month (calculated)</Text><Text style={{ color: "#fff", fontSize: 34, fontWeight: "800" }}>{money(income - spent)}</Text><Text style={{ color: "#B4CDBD" }}>Income {money(income)} · Recorded spending {money(spent)}</Text></Card>
      <Card><P>Planned expenses and repayments (estimate): {money(planned)}</P><P>Current savings: {money(saved)}</P>{target > 0 && <><P>Goal progress: {money(saved)} of {money(target)}</P><View style={{ height: 8, backgroundColor: "#E9EEE9", borderRadius: 4 }}><View style={{ height: 8, borderRadius: 4, backgroundColor: G, width: `${Math.min(100, saved / target * 100)}%` }} /></View>{saved >= target && <Text>🎉 Goal reached!</Text>}</>}</Card>
      <Card style={{ flexDirection: "row", gap: 12 }}><Nemo size={50} mood={over.length ? "worried" : "happy"} /><P style={{ flex: 1 }}>{insight}</P></Card>
      <Card>{CATS.filter(c => num(s.budgets[c]) || spentIn(c)).map(c => <View key={c} style={{ marginBottom: 8 }}><P>{c}: {money(spentIn(c))} / {money(num(s.budgets[c]))}</P><View style={{ height: 6, borderRadius: 3, backgroundColor: over.includes(c) ? "#D9694A" : G, width: `${Math.min(100, spentIn(c) / (num(s.budgets[c]) || spentIn(c) || 1) * 100)}%` }} /></View>)}</Card>
      {list.slice(0, 4).map(row)}<Btn title="Ask Nemo" onPress={() => setTab("Nemo")} /></>)}
    {tab === "Money" && page(<><H>{f.id ? "Edit entry" : "Add entry"}</H>
      <View style={{ flexDirection: "row", gap: 10 }}>{["expense", "income"].map(k => <View key={k} style={{ flex: 1 }}><Btn light={(f.kind || "expense") !== k} title={k} onPress={() => setF({ ...f, kind: k })} /></View>)}</View>
      <Input label="Description / source" {...field("title")} /><Input label="Amount ₹" keyboardType="numeric" {...field("amount")} /><Input label="Date (YYYY-MM-DD)" placeholder={today()} {...field("date")} />
      {f.kind !== "income" && <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 }}>{CATS.map(c => <TouchableOpacity key={c} onPress={() => setF({ ...f, category: c })} style={{ padding: 8, borderRadius: 14, backgroundColor: (f.category || "Other") === c ? "#CDE7D5" : "#fff" }}><Text>{c}</Text></TouchableOpacity>)}</View>}
      <Btn title="Save" onPress={save} />{f.id && <Btn light title="Delete" onPress={() => { up({ tx: s.tx.filter((t: any) => t.id !== f.id) }); setF({}); }} />}
      <H>This month</H>{list.map(row)}{!list.length && <P>No entries yet.</P>}</>)}
    {tab === "Nemo" && <View style={{ flex: 1, padding: 16 }}><View style={{ alignItems: "center" }}><Nemo size={70} mood={busy ? "thinking" : "happy"} /><P>BUILD 3 · {API}</P></View>
      <ScrollView style={{ flex: 1 }}>{[...s.chat].reverse().map((m: any, i: number) => <Card key={i} style={m.role === "user" ? { backgroundColor: "#DDF0E3", marginLeft: 40 } : { marginRight: 40 }}><Text style={{ color: INK }}>{m.content}</Text></Card>)}</ScrollView>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>{["How much is left?", "Where do I spend most?", "How much should I save?"].map(q => <TouchableOpacity key={q} onPress={() => send(q)}><Text style={{ color: G, padding: 6 }}>{q}</Text></TouchableOpacity>)}</View>
      <Input label={busy ? "Nemo is thinking… (newest message on top)" : "Newest message on top"} value={msg} onChangeText={setMsg} placeholder="Ask Nemo" onSubmitEditing={() => send(msg)} /><Btn title="Send" onPress={() => send(msg)} /></View>}
    {tab === "Settings" && page(<><H>Settings</H><Card><Text style={{ fontWeight: "800" }}>{s.user.name}</Text><P>{s.user.email}</P></Card>
      <Btn title="Edit financial profile" onPress={edit} /><Btn light title="Clear chat history" onPress={() => up({ chat: [] })} />
      <Btn light title="Privacy" onPress={() => Alert.alert("Privacy", API ? "Data is saved on this phone. Chat sends your figures to our server and an AI provider." : "Data is saved only on this phone.")} />
      <Btn light title="Log out" onPress={() => { setF({}); setTab("Home"); up({ loggedIn: false }); }} />
      <Btn light title="Delete account and data" onPress={() => Alert.alert("Delete everything?", "", [{ text: "Cancel" }, { text: "Delete", style: "destructive", onPress: () => { setS(START); setF({}); setTab("Home"); } }])} /></>)}
    <View style={{ flexDirection: "row", backgroundColor: "#fff", paddingVertical: 14 }}>{["Home", "Money", "Nemo", "Settings"].map(t => <TouchableOpacity key={t} style={{ flex: 1, alignItems: "center" }} onPress={() => { setF({}); setTab(t); }}><Text style={{ color: tab === t ? G : MUTED, fontWeight: "800" }}>{t}</Text></TouchableOpacity>)}</View>
  </>);
}