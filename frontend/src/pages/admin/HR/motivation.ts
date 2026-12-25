import type { PerformanceRecord } from "../../../store/usePerformanceStore";

export interface MotivationForm {
  motivation_type: string;
  prize_amount: string;
  certificate_title: string;
  certificate_ceo_name: string;
}

export const motivationTypes = [
  "Certificate",
  "Money prize",
  "Certificate and money prize",
];

export const certificateTitles = [
  "Certificate of Excellence",
  "Certificate of Appreciation",
  "Certificate of Achievement",
  "Employee of the Month",
  "Employee of the Year",
];

export const hasCertificate = (type?: string | null) =>
  type === "Certificate" || type === "Certificate and money prize";

export const hasPrize = (type?: string | null) =>
  type === "Money prize" || type === "Certificate and money prize";

/** An empty form that suggests the CEO name used last. */
export function emptyMotivation(reviews: PerformanceRecord[]): MotivationForm {
  const latest = reviews
    .filter((review) => review.certificate_ceo_name)
    .sort((a, b) => Number(b.id) - Number(a.id))[0];
  return {
    motivation_type: "",
    prize_amount: "",
    certificate_title: "",
    certificate_ceo_name: latest?.certificate_ceo_name || "",
  };
}

export function motivationFromReview(
  review: PerformanceRecord,
  reviews: PerformanceRecord[],
): MotivationForm {
  return {
    motivation_type: review.motivation_type || "",
    prize_amount: review.prize_amount ? String(Number(review.prize_amount)) : "",
    certificate_title: review.certificate_title || "",
    certificate_ceo_name:
      review.certificate_ceo_name || emptyMotivation(reviews).certificate_ceo_name,
  };
}
