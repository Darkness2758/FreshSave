export function formatINR(paise: number): string {
  const rupees = paise / 100;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: rupees % 1 === 0 ? 0 : 2
  }).format(rupees);
}

export function discountPercent(originalPaise: number, discountedPaise: number): number {
  if (originalPaise <= 0) return 0;
  return Math.round(((originalPaise - discountedPaise) / originalPaise) * 100);
}

export function formatTime(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true
  }).format(new Date(iso));
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true
  }).format(new Date(iso));
}

export function formatPickupWindow(startIso: string, endIso: string): string {
  return `${formatTime(startIso)} – ${formatTime(endIso)}`;
}

export function toLocalDateTimeInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function categoryLabel(category: string): string {
  switch (category) {
    case "SURPRISE_BAG":
      return "Surprise Bag";
    case "BAKERY":
      return "Bakery";
    case "CAFE":
      return "Café";
    case "RESTAURANT":
      return "Restaurant";
    case "SWEET_SHOP":
      return "Sweet Shop";
    default:
      return category;
  }
}

export const ALLERGEN_OPTIONS = [
  "Gluten",
  "Dairy",
  "Egg",
  "Nuts",
  "Soy",
  "Mustard",
  "Sesame",
  "Shellfish"
];
