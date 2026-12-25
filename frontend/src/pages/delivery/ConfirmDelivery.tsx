import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { AlertCircle, CheckCircle2, FileText, LoaderCircle } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { apiGet, apiPost } from "../../api/client";
import { usePageTitle } from "../../hooks/usePageTitle";
import { uploadUrl } from "../admin/Farm/saleDetails";

interface DeliveryDetails {
  customer_name: string | null;
  goods: string;
  destination: string | null;
  delivery_date: string | null;
  delivery_time: string | null;
  vehicle_plate: string | null;
  driver_name: string | null;
  delivered: boolean;
  confirmed_by: string | null;
  delivery_note: string | null;
}

interface ApiResponse {
  success: boolean;
  data?: DeliveryDetails;
  message?: string;
}

const inputClass =
  "mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-base text-gray-900 outline-none focus:border-[#076935]";

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "The request failed.";
}

export default function ConfirmDelivery() {
  usePageTitle("confirm-delivery", "Confirm delivery");

  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const endpoint = `/api/delivery-confirmations/${encodeURIComponent(token)}`;
  const [delivery, setDelivery] = useState<DeliveryDetails | null>(null);
  const [loadError, setLoadError] = useState(
    token ? "" : "This confirmation link is not valid.",
  );
  const [saveError, setSaveError] = useState("");
  const [receivedBy, setReceivedBy] = useState("");
  const [notes, setNotes] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    apiGet<ApiResponse>(endpoint)
      .then((response) => {
        if (!cancelled) setDelivery(response.data ?? null);
      })
      .catch((error: unknown) => {
        if (!cancelled) setLoadError(errorMessage(error));
      });
    return () => {
      cancelled = true;
    };
  }, [endpoint, token]);

  const confirm = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSaving(true);
    setSaveError("");
    try {
      const response = await apiPost<ApiResponse>(endpoint, {
        received_by: receivedBy.trim(),
        notes: notes.trim(),
      });
      setDelivery(response.data ?? null);
      window.scrollTo(0, 0);
    } catch (error) {
      setSaveError(errorMessage(error));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <main className="flex min-h-screen justify-center bg-[#f4faf7] px-4 py-8 sm:items-center">
      <div className="h-fit w-full max-w-lg overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <p className="bg-[#076935] px-6 py-5 text-lg font-bold text-white">
          Kaina Fresh Ltd
        </p>
        <div className="p-6">
          {loadError ? (
            <div role="alert" className="py-6 text-center">
              <AlertCircle className="mx-auto text-red-600" size={36} />
              <h1 className="mt-3 text-xl font-bold text-gray-900">
                This link cannot be used
              </h1>
              <p className="mt-2 text-sm text-gray-600">{loadError}</p>
            </div>
          ) : !delivery ? (
            <p className="flex items-center justify-center gap-2 py-12 text-sm text-gray-500">
              <LoaderCircle className="animate-spin" size={18} />
              Loading your delivery…
            </p>
          ) : (
            <>
              {delivery.delivered ? (
                <div role="status" className="text-center">
                  <CheckCircle2 className="mx-auto text-[#076935]" size={44} />
                  <h1 className="mt-3 text-2xl font-bold text-gray-900">
                    Delivery confirmed
                  </h1>
                  <p className="mt-2 text-sm text-gray-600">
                    {delivery.confirmed_by
                      ? `Received by ${delivery.confirmed_by}. Thank you.`
                      : "This delivery is already marked as delivered."}
                  </p>
                </div>
              ) : (
                <>
                  <h1 className="text-2xl font-bold text-gray-900">
                    Has your delivery arrived?
                  </h1>
                  <p className="mt-2 text-sm text-gray-600">
                    Hello {delivery.customer_name}, check the details and confirm
                    once you have the goods.
                  </p>
                </>
              )}

              <dl className="mt-5 grid grid-cols-2 gap-4 rounded-xl bg-gray-50 p-4 text-sm">
                {[
                  ["Goods", delivery.goods],
                  ["Destination", delivery.destination],
                  [
                    "Planned delivery",
                    [
                      delivery.delivery_date?.slice(0, 10),
                      delivery.delivery_time?.slice(0, 5),
                    ]
                      .filter(Boolean)
                      .join(", "),
                  ],
                  ["Vehicle plate", delivery.vehicle_plate],
                  ["Driver", delivery.driver_name],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-xs text-gray-500">{label}</dt>
                    <dd className="mt-0.5 break-words font-semibold text-gray-900">
                      {value || "—"}
                    </dd>
                  </div>
                ))}
              </dl>

              {delivery.delivered ? (
                delivery.delivery_note && (
                  <a
                    href={uploadUrl(delivery.delivery_note)}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-5 flex items-center justify-center gap-2 rounded-lg border border-[#076935] px-4 py-3 font-semibold text-[#076935] hover:bg-emerald-50"
                  >
                    <FileText size={18} />
                    Open delivery note
                  </a>
                )
              ) : (
                <form
                  onSubmit={(event) => void confirm(event)}
                  className="mt-5 space-y-4"
                >
                  <label className="block text-sm font-semibold text-gray-700">
                    Your name *
                    <input
                      required
                      maxLength={150}
                      autoComplete="name"
                      value={receivedBy}
                      onChange={(event) => setReceivedBy(event.target.value)}
                      className={inputClass}
                    />
                  </label>
                  <label className="block text-sm font-semibold text-gray-700">
                    Anything missing or damaged? (optional)
                    <textarea
                      rows={3}
                      maxLength={1000}
                      value={notes}
                      onChange={(event) => setNotes(event.target.value)}
                      className={inputClass}
                    />
                  </label>
                  {saveError && (
                    <p role="alert" className="text-sm text-red-700">
                      {saveError}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#076935] px-4 py-3.5 text-base font-bold text-white hover:bg-[#055028] disabled:opacity-60"
                  >
                    {isSaving && (
                      <LoaderCircle className="animate-spin" size={18} />
                    )}
                    {isSaving ? "Confirming…" : "Confirm delivery"}
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </main>
  );
}
