import { useState } from "react";
import { FileText, LoaderCircle, Paperclip } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import Modal from "../../../components/ui/Modal";
import { apiPostFormData } from "../../../api/client";
import DeliveryLinkSender from "./DeliveryLinkSender";
import { DeliveryStatusBadge } from "./SaleDetailFields";
import { uploadUrl } from "./saleDetails";
import type { DeliveryRecord } from "./saleDetails";

export type HarvestSaleRecord = DeliveryRecord & {
  id: number | string;
  harvest_id?: number | string | null;
  customer_id?: number | string | null;
  farm_customer_id?: number | string | null;
  quantity_sold: number | string;
  unit_price?: number | string;
};

export interface HarvestSaleView {
  sale: HarvestSaleRecord;
  customerName: string;
  buyerCategory: string;
  email: string;
  phone: string;
}

interface Props {
  title: string;
  unit: string;
  sales: HarvestSaleView[];
  onSaleUpdated: (sale: HarvestSaleRecord) => void;
  onClose: () => void;
}

const maxNoteSize = 5 * 1024 * 1024;

export default function HarvestDeliveriesModal({
  title,
  unit,
  sales,
  onSaleUpdated,
  onClose,
}: Props) {
  const [uploadingId, setUploadingId] = useState<number | string | null>(null);

  const attachNote = async (saleId: number | string, file: File) => {
    if (file.size > maxNoteSize) {
      toast.error("The delivery note cannot exceed 5 MB.");
      return;
    }
    setUploadingId(saleId);
    try {
      const formData = new FormData();
      formData.append("delivery_note", file);
      const response = await apiPostFormData<{
        success: boolean;
        data?: HarvestSaleRecord;
        message?: string;
      }>(`/api/farm-revenues/${saleId}/delivery-note`, formData);
      if (!response.success || !response.data) {
        throw new Error(response.message || "The delivery note could not be saved.");
      }
      onSaleUpdated(response.data);
      toast.success("Delivery note attached. Sale marked as delivered.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "The request failed.",
      );
    } finally {
      setUploadingId(null);
    }
  };

  return (
    <Modal open onClose={onClose} title={title} size="xl">
      {sales.length === 0 ? (
        <p className="py-8 text-center text-sm text-gray-500">
          No customer sales are recorded for this harvest.
        </p>
      ) : (
        <ul className="space-y-3">
          {sales.map(({ sale, customerName, buyerCategory, email, phone }) => {
            const isUploading = String(uploadingId) === String(sale.id);
            return (
              <li
                key={sale.id}
                className="rounded-xl border border-gray-200 p-4 text-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-gray-900">{customerName}</p>
                    <p className="mt-1 text-xs text-gray-500">
                      {Number(sale.quantity_sold).toLocaleString()} {unit}
                      {buyerCategory && ` · ${buyerCategory}`}
                    </p>
                  </div>
                  <DeliveryStatusBadge sale={sale} />
                </div>
                {sale.delivery_date ? (
                  <>
                    <dl className="mt-3 grid gap-x-4 gap-y-2 sm:grid-cols-3">
                      {[
                        ["Vehicle plate", sale.delivery_vehicle_plate],
                        ["Driver", sale.delivery_driver_name],
                        ["Driver ID", sale.delivery_driver_id],
                        ["Destination", sale.delivery_destination],
                        ["Delivery date", sale.delivery_date.slice(0, 10)],
                        ["Delivery time", sale.delivery_time?.slice(0, 5)],
                      ].map(([label, value]) => (
                        <div key={label}>
                          <dt className="text-xs text-gray-500">{label}</dt>
                          <dd className="break-words text-gray-800">
                            {value || "—"}
                          </dd>
                        </div>
                      ))}
                    </dl>
                    {sale.delivery_confirmed_by && (
                      <div className="mt-3 rounded-lg bg-emerald-50 p-3 text-gray-800">
                        <p>
                          Confirmed by{" "}
                          <strong>{sale.delivery_confirmed_by}</strong> on{" "}
                          {sale.delivery_confirmed_at?.slice(0, 16)}
                        </p>
                        {sale.delivery_confirmation_notes && (
                          <p className="mt-1 whitespace-pre-wrap break-words font-semibold text-amber-800">
                            Customer comment: {sale.delivery_confirmation_notes}
                          </p>
                        )}
                      </div>
                    )}
                    {!sale.delivery_note &&
                      (sale.farm_customer_id || sale.customer_id) && (
                        <DeliveryLinkSender
                          sale={sale}
                          email={email}
                          phone={phone}
                          onSaleUpdated={onSaleUpdated}
                        />
                      )}
                    <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-gray-100 pt-3">
                      {sale.delivery_note && (
                        <a
                          href={uploadUrl(sale.delivery_note)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-[#076935] hover:underline"
                        >
                          <FileText size={15} className="shrink-0" />
                          <span className="max-w-60 truncate">
                            {sale.delivery_note_name || "Delivery note"}
                          </span>
                        </a>
                      )}
                      <label
                        className={`inline-flex items-center gap-1.5 rounded-lg border border-[#076935] px-3 py-2 text-xs font-semibold text-[#076935] focus-within:ring-2 focus-within:ring-emerald-300 ${
                          uploadingId !== null
                            ? "cursor-not-allowed opacity-60"
                            : "cursor-pointer hover:bg-emerald-50"
                        }`}
                      >
                        {isUploading ? (
                          <LoaderCircle className="animate-spin" size={14} />
                        ) : (
                          <Paperclip size={14} />
                        )}
                        {isUploading
                          ? "Uploading…"
                          : sale.delivery_note
                            ? "Replace delivery note"
                            : "Attach delivery note yourself"}
                        <input
                          type="file"
                          aria-label={`Delivery note for ${customerName}`}
                          accept=".pdf,.jpg,.jpeg,.png,.webp"
                          disabled={uploadingId !== null}
                          onChange={(event) => {
                            const file = event.currentTarget.files?.[0];
                            event.currentTarget.value = "";
                            if (file) void attachNote(sale.id, file);
                          }}
                          className="sr-only"
                        />
                      </label>
                      <span className="text-xs text-gray-500">
                        PDF or photo, up to 5 MB
                      </span>
                    </div>
                  </>
                ) : (
                  <p className="mt-3 text-xs text-gray-600">
                    This sale has no delivery details. Edit it in{" "}
                    <Link
                      to="/admin/farm/finances"
                      className="font-semibold text-[#076935] underline"
                    >
                      Farm Finances
                    </Link>{" "}
                    to add them, then attach the delivery note here.
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
}
