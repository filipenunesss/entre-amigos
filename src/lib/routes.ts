export const paths = {
  home: "/",
  create: (game: "secret" | "colors" | "wheel" | "onca") =>
    `/create?game=${game}`,
  invite: (code: string) => `/invite/${code}`,
  organizer: (token: string) => `/organizer/${token}`,
  participant: (token: string) => `/participant/${token}`,
  claim: (token: string) => `/claim/${token}`,
  recover: (code?: string) =>
    code ? `/recover?code=${encodeURIComponent(code)}` : "/recover",
};
