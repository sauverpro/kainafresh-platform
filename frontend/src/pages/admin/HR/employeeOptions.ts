/** Labels on the page and the values the API stores for them. */
export const EMPLOYMENT_TYPE_TO_BACKEND: Record<string, string> = {
  "Full-Time Permanent": "full_time",
  "Part-Time": "part_time",
  "Seasonal Farm Worker": "casual",
  "Fixed-Term Contract": "contract",
  Internship: "internship",
};

export type ContractStatus = "Active" | "Expiring Soon" | "Expired" | "Renewed";

export const CONTRACT_STATUS_TO_BACKEND: Record<ContractStatus, string> = {
  Active: "active",
  "Expiring Soon": "expiring_soon",
  Expired: "expired",
  Renewed: "renewed",
};

export const RELATIONSHIPS = [
  "Spouse",
  "Parent",
  "Sibling",
  "Child",
  "Next of Kin",
  "Other",
];
