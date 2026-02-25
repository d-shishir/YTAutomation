export const basicEncrypt = (text: string, pass: string) => btoa(encodeURIComponent(`${pass}:::${text}`));

export const basicDecrypt = (hash: string, pass: string) => {
  try {
    const raw = decodeURIComponent(atob(hash));
    if (!raw.startsWith(`${pass}:::`)) return null;
    return raw.replace(`${pass}:::`, "");
  } catch {
    return null;
  }
};
