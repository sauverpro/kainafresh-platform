import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { LoaderCircle, Save, Send } from "lucide-react";
import { toast } from "sonner";
import { apiGet, apiPost, apiPut } from "../../../api/client";
import { usePageTitle } from "../../../hooks/usePageTitle";

interface Reminder {
  key: string;
  group: string;
  label: string;
  enabled: boolean;
  days_before: number | string;
  by_email: boolean;
  by_phone: boolean;
}

interface Settings {
  reminders: Reminder[];
  recipients: Record<string, { label: string; email: string[]; phone: string[] }>;
  sms_ready: boolean;
  last_automatic_run: { created_at: string } | null;
}

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

type RecipientText = Record<string, { email: string; phone: string }>;

const inputClass =
  "mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-[#076935]";
const buttonClass =
  "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-bold disabled:opacity-50";

const errorText = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong. Please try again.";

const splitList = (value: string) =>
  value
    .split(/[,;\n]/)
    .map((item) => item.trim())
    .filter(Boolean);

const recipientText = (settings: Settings): RecipientText =>
  Object.fromEntries(
    Object.entries(settings.recipients).map(([group, item]) => [
      group,
      { email: item.email.join(", "), phone: item.phone.join(", ") },
    ]),
  );

/** Lets an admin choose which upcoming dates send a reminder, when, and to whom. */
export default function NotificationSettings() {
  usePageTitle("notification-settings", "Notification Settings");
  const [settings, setSettings] = useState<Settings | null>(null);
  const [recipients, setRecipients] = useState<RecipientText>({});
  const [loadError, setLoadError] = useState("");
  const [testRecipient, setTestRecipient] = useState("");
  const [changed, setChanged] = useState(false);
  const [busy, setBusy] = useState<"save" | "test" | "send" | null>(null);

  const show = (data: Settings) => {
    setSettings(data);
    setRecipients(recipientText(data));
    setChanged(false);
  };

  useEffect(() => {
    apiGet<ApiResponse<Settings>>("/api/reminder-settings")
      .then((response) => show(response.data))
      .catch((error) => setLoadError(errorText(error)));
  }, []);

  const updateReminder = (key: string, changes: Partial<Reminder>) => {
    setChanged(true);
    setSettings(
      (current) =>
        current && {
          ...current,
          reminders: current.reminders.map((item) =>
            item.key === key ? { ...item, ...changes } : item,
          ),
        },
    );
  };

  const run = async (action: "save" | "test" | "send", work: () => Promise<void>) => {
    setBusy(action);
    try {
      await work();
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(null);
    }
  };

  const save = (event: FormEvent) => {
    event.preventDefault();
    void run("save", async () => {
      const response = await apiPut<ApiResponse<Settings>>("/api/reminder-settings", {
        reminders: settings?.reminders,
        recipients: Object.fromEntries(
          Object.entries(recipients).map(([group, item]) => [
            group,
            { email: splitList(item.email), phone: splitList(item.phone) },
          ]),
        ),
      });
      show(response.data);
      toast.success("Notification settings saved.");
    });
  };

  const sendTest = (event: FormEvent) => {
    event.preventDefault();
    void run("test", async () => {
      const response = await apiPost<ApiResponse<null>>("/api/reminder-settings/test", {
        recipient: testRecipient.trim(),
      });
      toast.success(response.message || "Test sent.");
    });
  };

  const sendDue = () =>
    run("send", async () => {
      const { data } = await apiPost<
        ApiResponse<{ emails_sent: number; texts_sent: number; failures: number }>
      >("/api/reminder-settings/send", {});
      const sent = data.emails_sent + data.texts_sent;
      if (data.failures > 0) {
        toast.error(
          `${data.failures} could not be sent. Check the email and SMS settings.`,
        );
      }
      if (sent > 0) {
        toast.success(
          `Sent ${data.emails_sent} email(s) and ${data.texts_sent} text message(s).`,
        );
      } else if (data.failures === 0) {
        toast.info("Nothing new to send.");
      }
    });

  if (!settings) {
    return (
      <div className="p-8 text-sm text-gray-600">
        {loadError || "Loading notification settings..."}
      </div>
    );
  }

  return (
    <div className="space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <div>
        <h1
          className="text-2xl font-bold text-gray-900 sm:text-3xl"
          style={{ fontFamily: "var(--font-heading)" }}
        >
          Notification Settings
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Choose which upcoming dates send a reminder, how many days before, and
          whether it goes by email or phone.
        </p>
      </div>

      {!settings.sms_ready && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Text messages are not set up yet, so phone reminders cannot be sent.
          Email reminders work without them.
        </p>
      )}

      <form onSubmit={save} className="space-y-6">
        {Object.entries(settings.recipients).map(([group, { label }]) => (
          <section
            key={group}
            aria-label={`${label} reminders`}
            className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs"
          >
            <h2 className="text-base font-bold text-gray-900">{label}</h2>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              {(["email", "phone"] as const).map((channel) => (
                <label key={channel} className="block text-xs font-semibold text-gray-700">
                  {channel === "email" ? "Send emails to" : "Send text messages to"}
                  <input
                    value={recipients[group]?.[channel] || ""}
                    placeholder={
                      channel === "email"
                        ? "name@kainafresh.rw, other@kainafresh.rw"
                        : "0788 123 456, 0788 654 321"
                    }
                    onChange={(event) => {
                      const { value } = event.target;
                      setChanged(true);
                      setRecipients((current) => ({
                        ...current,
                        [group]: { ...current[group], [channel]: value },
                      }));
                    }}
                    className={inputClass}
                  />
                </label>
              ))}
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-gray-200 text-xs font-bold text-gray-600">
                  <tr>
                    <th className="py-2 pr-3">Remind about</th>
                    <th className="w-36 px-3 py-2">Days before</th>
                    <th className="w-20 px-3 py-2 text-center">Email</th>
                    <th className="w-20 px-3 py-2 text-center">Phone</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {settings.reminders
                    .filter((item) => item.group === group)
                    .map((item) => (
                      <tr key={item.key}>
                        <td className="py-2.5 pr-3">
                          <label className="flex items-center gap-3 font-medium text-gray-900">
                            <input
                              type="checkbox"
                              checked={item.enabled}
                              onChange={(event) =>
                                updateReminder(item.key, { enabled: event.target.checked })
                              }
                              className="size-4 accent-[#076935]"
                            />
                            {item.label}
                          </label>
                        </td>
                        <td className="px-3 py-2.5">
                          <input
                            type="number"
                            required
                            min="0"
                            max="365"
                            aria-label={`${item.label}: days before`}
                            disabled={!item.enabled}
                            value={item.days_before}
                            onChange={(event) =>
                              updateReminder(item.key, { days_before: event.target.value })
                            }
                            className="w-24 rounded-lg border border-gray-300 px-3 py-1.5 text-sm outline-none focus:border-[#076935] disabled:bg-gray-50 disabled:text-gray-400"
                          />
                        </td>
                        {(["by_email", "by_phone"] as const).map((channel) => (
                          <td key={channel} className="px-3 py-2.5 text-center">
                            <input
                              type="checkbox"
                              aria-label={`${item.label}: ${channel === "by_email" ? "email" : "phone"}`}
                              disabled={!item.enabled}
                              checked={item[channel]}
                              onChange={(event) =>
                                updateReminder(item.key, { [channel]: event.target.checked })
                              }
                              className="size-4 accent-[#076935] disabled:opacity-40"
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={busy !== null}
            className={`${buttonClass} bg-[#076935] text-white hover:bg-[#055028]`}
          >
            {busy === "save" ? (
              <LoaderCircle className="animate-spin" size={16} />
            ) : (
              <Save size={16} />
            )}
            Save settings
          </button>
        </div>
      </form>

      <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs">
        <h2 className="text-base font-bold text-gray-900">Sending</h2>
        <p className="mt-1 text-sm text-gray-600">
          {settings.last_automatic_run
            ? `Last automatic check: ${settings.last_automatic_run.created_at.slice(0, 16)} (server time).`
            : "The automatic daily check has not run yet. Until it is set up on the server, use the button below."}
        </p>
        <div className="mt-4 flex flex-wrap items-end gap-4">
          <button
            type="button"
            onClick={() => void sendDue()}
            disabled={busy !== null || changed}
            title={changed ? "Save your changes first" : undefined}
            className={`${buttonClass} bg-[#076935] text-white hover:bg-[#055028]`}
          >
            {busy === "send" ? (
              <LoaderCircle className="animate-spin" size={16} />
            ) : (
              <Send size={16} />
            )}
            Send due reminders now
          </button>
          <form onSubmit={sendTest} className="flex flex-1 items-end gap-2">
            <label className="block min-w-52 max-w-sm flex-1 text-xs font-semibold text-gray-700">
              Email address or phone number for a test
              <input
                required
                value={testRecipient}
                onChange={(event) => setTestRecipient(event.target.value)}
                className={inputClass}
              />
            </label>
            <button
              type="submit"
              disabled={busy !== null}
              className={`${buttonClass} border border-[#076935] text-[#076935] hover:bg-emerald-50`}
            >
              {busy === "test" && <LoaderCircle className="animate-spin" size={16} />}
              Send test
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
