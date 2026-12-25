import { useState } from "react";
import { LoaderCircle, Mail, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { apiPost } from "../../../api/client";
import { inputClass } from "./saleDetails";
import type { HarvestSaleRecord } from "./HarvestDeliveriesModal";

type Channel = "email" | "whatsapp";

interface Props {
  sale: HarvestSaleRecord;
  email: string;
  phone: string;
  onSaleUpdated: (sale: HarvestSaleRecord) => void;
}

/** Sends the customer a private link to confirm that the delivery arrived. */
export default function DeliveryLinkSender({
  sale,
  email: initialEmail,
  phone: initialPhone,
  onSaleUpdated,
}: Props) {
  const [email, setEmail] = useState(initialEmail);
  const [phone, setPhone] = useState(initialPhone);
  const [sending, setSending] = useState<Channel | null>(null);
  const [blockedUrl, setBlockedUrl] = useState<string | null>(null);

  const send = async (channel: Channel) => {
    setSending(channel);
    setBlockedUrl(null);
    // Browsers only allow a new tab during the click, before the request.
    const tab = channel === "whatsapp" ? window.open("", "_blank") : null;
    try {
      const response = await apiPost<{
        success: boolean;
        data?: HarvestSaleRecord;
        message?: string;
        whatsapp_url?: string | null;
      }>(
        `/api/farm-revenues/${sale.id}/delivery-link`,
        channel === "email"
          ? { channel, email: email.trim() }
          : { channel, phone: phone.trim() },
      );
      if (response.whatsapp_url) {
        if (tab) {
          tab.opener = null;
          tab.location.href = response.whatsapp_url;
        } else {
          setBlockedUrl(response.whatsapp_url);
        }
      }
      if (response.data) onSaleUpdated(response.data);
      toast.success(
        channel === "email"
          ? response.message || "Confirmation link sent."
          : "Press send in WhatsApp to deliver the message.",
      );
    } catch (error) {
      tab?.close();
      toast.error(
        error instanceof Error ? error.message : "The link could not be sent.",
      );
    } finally {
      setSending(null);
    }
  };

  const buttonClass =
    "inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#076935] px-3 py-2.5 text-xs font-bold text-white hover:bg-[#055028] disabled:opacity-50";

  return (
    <div className="mt-3 rounded-lg bg-emerald-50/60 p-3">
      <p className="text-xs font-bold text-gray-800">
        Ask the customer to confirm arrival
      </p>
      <p className="mt-1 text-xs text-gray-600">
        They get a private link. When they confirm, the delivery note is created
        and the sale becomes Delivered.
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void send("email");
          }}
          className="flex items-end gap-2"
        >
          <label className="block min-w-0 flex-1 text-xs font-semibold text-gray-700">
            Customer email
            <input
              type="email"
              required
              maxLength={255}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className={inputClass}
            />
          </label>
          <button type="submit" disabled={sending !== null} className={buttonClass}>
            {sending === "email" ? (
              <LoaderCircle className="animate-spin" size={14} />
            ) : (
              <Mail size={14} />
            )}
            Send email
          </button>
        </form>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void send("whatsapp");
          }}
          className="flex items-end gap-2"
        >
          <label className="block min-w-0 flex-1 text-xs font-semibold text-gray-700">
            WhatsApp number
            <input
              type="tel"
              required
              maxLength={30}
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              className={inputClass}
            />
          </label>
          <button type="submit" disabled={sending !== null} className={buttonClass}>
            {sending === "whatsapp" ? (
              <LoaderCircle className="animate-spin" size={14} />
            ) : (
              <MessageCircle size={14} />
            )}
            Open WhatsApp
          </button>
        </form>
      </div>
      {blockedUrl && (
        <a
          href={blockedUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-2 inline-block text-xs font-semibold text-[#076935] underline"
        >
          Your browser blocked the new tab. Open WhatsApp here.
        </a>
      )}
      {sale.delivery_link_sent_at && (
        <p className="mt-2 text-xs text-gray-600">
          Last {sale.delivery_link_channel === "whatsapp" ? "opened in WhatsApp" : "emailed"}{" "}
          for {sale.delivery_link_recipient} on{" "}
          {sale.delivery_link_sent_at.slice(0, 16)}. Waiting for the customer.
        </p>
      )}
    </div>
  );
}
