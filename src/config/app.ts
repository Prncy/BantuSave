export const APP_CONFIG = {
  name: "BantuSave",
  tagline: "Community savings. Digital finance. Built for Zambia.",
  currency: {
    code: "ZMW",
    symbol: "K",
    name: "Zambian Kwacha",
  },
  country: "Zambia",
  locale: "en-ZM",
  contact: {
    supportEmail: "support@bantusave.co.zm",
    supportPhone: "+260 211 000 000",
  },
} as const;

export type AppConfig = typeof APP_CONFIG;
