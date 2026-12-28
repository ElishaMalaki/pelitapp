import { SitePath } from "./routes";

export const features = [
  {
    id: "crops",
    title: "Crop management",
    short: "From field to harvest.",
    body: "Set up fields and plots, record a crop and season, and keep planting, field activities and harvest quantities together.",
    details: [
      "Fields and plots",
      "Crop cycles and planting dates",
      "Activity and harvest records",
    ],
    planned: "More detailed input planning and production targets.",
  },
  {
    id: "livestock",
    title: "Livestock management",
    short: "An individual history. A clearer herd.",
    body: "Keep records for individual animals or groups, including identification, weight, health, breeding and lifecycle events.",
    details: [
      "Individual animals and groups",
      "Identification and acquisition records",
      "Animal event history",
    ],
    planned: "Vaccination reminders and more detailed herd analysis.",
  },
  {
    id: "inventory",
    title: "Inventory and inputs",
    short: "Know what comes in. Track what goes out.",
    body: "Track feed, seed, fertiliser and other supplies through receipts, usage, adjustments, wastage and transfers.",
    details: [
      "Stock items and units",
      "Movement history",
      "Calculated quantities on hand",
    ],
    planned: "Automatic low-stock alerts and purchasing workflows.",
  },
  {
    id: "tasks",
    title: "Tasks and team",
    short: "Keep the next job in sight.",
    body: "Create work items with due dates, priorities and notes, mark tasks complete, and view the members visible to your account.",
    details: [
      "Farm task lists",
      "Due dates and priorities",
      "Member directory",
    ],
    planned:
      "Invitations, task assignment, completion evidence and role management.",
  },
  {
    id: "finance",
    title: "Farm cashbook",
    short: "Your income and expenses, together.",
    body: "Record farm income and expenses with categories, dates and references. Review simple summaries by currency.",
    details: [
      "Income and expense records",
      "Categories and references",
      "Summaries by currency",
    ],
    planned: "Payment-status tracking and more detailed financial reports.",
  },
  {
    id: "reports",
    title: "Production and reports",
    short: "Make the records useful.",
    body: "Review recorded activity across crops, livestock, inventory and tasks. Harvest totals stay separated by unit, and financial totals by currency.",
    details: [
      "Harvest quantities by unit",
      "Stock balances",
      "Farm record summaries",
    ],
    planned: "Report exports, production targets and automated reminders.",
  },
] as const;

export const audiences = [
  {
    title: "Smallholder farmers",
    line: "A simpler way to keep the details.",
    body: "Bring crop, livestock and spending records together, so the details of a busy day have a place to go.",
  },
  {
    title: "Commercial farms",
    line: "More clarity across the daily work.",
    body: "Keep field activity, stock movements, tasks and farm expenses in the same workspace. Team coordination tools will grow in later releases.",
  },
  {
    title: "Large farming businesses",
    line: "A foundation for organised operations.",
    body: "Pelit is starting with core farm records. Multi-farm administration and more detailed access controls are part of the longer-term direction.",
  },
  {
    title: "Cooperatives and institutions",
    line: "Let’s understand what you need.",
    body: "Talk to us about your members, programmes and reporting needs. Institutional workflows will be shaped through those conversations.",
  },
] as const;

export const faq = [
  {
    question: "What is Pelit?",
    answer:
      "Pelit is an app for organising farm activities, livestock, supplies, tasks and farm business records. We are starting with the needs of crop, livestock and mixed farms in Tanzania.",
  },
  {
    question: "Can I use it for both crops and livestock?",
    answer:
      "Yes. The current build includes crop records, livestock records and mixed-farm setup.",
  },
  {
    question: "Is Pelit available yet?",
    answer:
      "Pelit is in development. You can join the early-access list for updates. The app workspace is being prepared and tested before a wider launch.",
  },
  {
    question: "Do I need an internet connection?",
    answer:
      "The current build needs an internet connection to load and save farm records. Offline mobile entry and later synchronisation are planned; they are not available yet.",
  },
  {
    question: "Which devices are supported?",
    answer:
      "Pelit is being built for web browsers, Android phones and iPhones. Mobile store availability and release dates have not been announced.",
  },
  {
    question: "Can my workers use it?",
    answer:
      "The current build has a farm member directory. Invitations, task assignment and more detailed role management are still being developed.",
  },
  {
    question: "Does Pelit handle payments or hold money?",
    answer:
      "No. The farm cashbook records income and expenses. It does not hold funds or process payments.",
  },
  {
    question: "How much will it cost?",
    answer:
      "Pricing will be announced. Join the early-access list to hear about plans and availability.",
  },
  {
    question: "Can I use English or Kiswahili?",
    answer:
      "The app includes English and Kiswahili, with translation coverage still being completed. The public website is currently in English.",
  },
] as const;

export const metadata: Record<
  SitePath,
  { title: string; description: string }
> = {
  "/": {
    title: "Pelit — Clear records for better farm management",
    description:
      "Farm records for crop, livestock and mixed farms, starting in Tanzania. Explore Pelit and join early access.",
  },
  "/about": {
    title: "About Pelit",
    description:
      "Why we are building one reliable place for farm work and business records.",
  },
  "/features": {
    title: "Farm management features — Pelit",
    description:
      "Explore crop, livestock, inventory, task and cashbook records in Pelit, and see what is planned next.",
  },
  "/who-it-is-for": {
    title: "Who Pelit is for",
    description:
      "Farm management for smallholders, commercial farms and agricultural organisations.",
  },
  "/offline-and-languages": {
    title: "Offline plans and languages — Pelit",
    description:
      "English and Kiswahili in Pelit, and our plans for offline mobile farm records.",
  },
  "/security": {
    title: "Security and farm information — Pelit",
    description:
      "How the current Pelit build handles access, and the controls we are still developing.",
  },
  "/pricing": {
    title: "Pricing — Pelit",
    description:
      "Pelit pricing will be announced. Join early access for updates.",
  },
  "/whats-next": {
    title: "What is next — Pelit",
    description:
      "Our future direction: Marketplace, Community, Veterinary and Intelligence E.",
  },
  "/faq": {
    title: "Frequently asked questions — Pelit",
    description:
      "Answers about Pelit, devices, offline plans, languages, pricing and early access.",
  },
  "/contact": {
    title: "Contact Pelit",
    description: "Ask about Pelit, early access or working together.",
  },
  "/coming-soon": {
    title: "Pelit is coming soon",
    description:
      "Farm management, made clearer. Join the Pelit early-access list.",
  },
  "/privacy": {
    title: "Privacy information — Pelit",
    description:
      "Pre-launch information about account, farm and website submission data in Pelit.",
  },
  "/terms": {
    title: "Terms and availability — Pelit",
    description: "Pre-launch information about using the current Pelit build.",
  },
};
