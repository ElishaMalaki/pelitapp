import { supabase } from "./supabase";

export type WebsiteSubmission = {
  kind: "early_access" | "contact";
  name: string;
  email: string;
  farmType: string;
  message: string;
  consent: boolean;
  website: string;
};

export async function submitWebsiteForm(
  input: WebsiteSubmission,
): Promise<void> {
  if (input.website) throw new Error("Unable to submit this form.");
  if (!input.consent)
    throw new Error("Please agree to be contacted about your request.");
  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim()) ||
    input.email.length > 254
  )
    throw new Error("Enter a valid email address.");
  if (!input.name.trim() || input.name.length > 120)
    throw new Error("Enter your name (up to 120 characters).");
  if (
    input.kind === "contact" &&
    (input.message.trim().length < 10 || input.message.length > 4000)
  )
    throw new Error("Please enter a message between 10 and 4,000 characters.");
  if (!supabase)
    throw new Error(
      "Submissions are temporarily unavailable. Please try again later.",
    );
  const { error } = await supabase
    .from("website_submissions")
    .insert({
      kind: input.kind,
      full_name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      farm_type: input.farmType || null,
      message: input.message.trim() || null,
      consent: true,
      source: "pelit_website",
    });
  if (error)
    throw new Error("We could not save your request. Please try again later.");
}
