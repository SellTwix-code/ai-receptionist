// Which websites may show a business's chat.

export const isDomain = (d) => typeof d === "string" && d.length <= 253 && /^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(d);

// "example.com" covers example.com and www.example.com, over https only.
export function approvedOrigins(business) {
  return business.approvedDomains.flatMap((d) =>
    d.startsWith("www.") ? [`https://${d}`, `https://${d.slice(4)}`] : [`https://${d}`, `https://www.${d}`]);
}
