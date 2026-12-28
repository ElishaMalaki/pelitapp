export const publicContact = {
  email: process.env.EXPO_PUBLIC_CONTACT_EMAIL?.trim() || "pelitfarm@gmail.com",
  phone: process.env.EXPO_PUBLIC_CONTACT_PHONE?.trim() || "+255715770497",
  office:
    process.env.EXPO_PUBLIC_CONTACT_OFFICE?.trim() || "Dar es Salaam, Tanzania",
};
