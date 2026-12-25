export const waterTreatmentMethods = [
  "Chlorination",
  "Filtration",
  "Sedimentation",
  "UV treatment",
  "pH adjustment",
  "Boiling",
  "Other",
];

export function localDate(): string {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 10);
}

export const emptyWaterTreatment = () => ({
  treatment_date: localDate(),
  treatment_method: "",
  product_used: "",
  dosage: "",
  treated_by: "",
  next_treatment_date: "",
  notes: "",
});

export type WaterTreatmentForm = ReturnType<typeof emptyWaterTreatment>;
