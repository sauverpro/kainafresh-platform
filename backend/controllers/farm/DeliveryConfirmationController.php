<?php

/**
 * Lets a customer confirm a delivery from a private link. The confirmation
 * creates the delivery note, which marks the sale as delivered.
 */
class DeliveryConfirmationController extends BaseController
{
    private const LINK_DAYS = 30;

    private $revenueModel;
    private $farmCustomerModel;
    private $userModel;

    public function __construct()
    {
        $this->revenueModel = new FarmRevenue();
        $this->farmCustomerModel = new FarmCustomer();
        $this->userModel = new User();
    }

    /**
     * POST /api/farm-revenues/{id}/delivery-link
     *
     * `channel` is `email` (sent by the server) or `whatsapp` (returns a
     * wa.me link that opens the message ready to send).
     */
    public function send($id)
    {
        $user = $this->userModel->findByUserId($this->getAuthenticatedUserId());
        if (!$user || !in_array($user['role'], ['admin', 'sales_manager'], true)) {
            $this->reject('Unauthorized access.', 403);
        }

        $id = (int) $id;
        $sale = $this->revenueModel->findDelivery('id', $id);
        if (!$sale) {
            $this->reject('Revenue record not found', 404);
        }
        if (!empty($sale['delivery_note'])) {
            $this->reject('This sale is already delivered.', 409);
        }
        if (empty($sale['delivery_date'])) {
            $this->reject('Add the delivery details to this sale before sending a confirmation link.');
        }
        if ($sale['customer_name'] === null) {
            $this->reject('This sale has no customer to send a confirmation link to.');
        }

        $data = $this->getRequestData();
        $channel = $data['channel'] ?? '';
        if ($channel === 'email') {
            $recipient = trim((string) ($data['email'] ?? '')) ?: (string) $sale['customer_email'];
            if (strlen($recipient) > 255 || !filter_var($recipient, FILTER_VALIDATE_EMAIL)) {
                $this->reject('Enter a valid customer email address.');
            }
        } elseif ($channel === 'whatsapp') {
            $recipient = $this->whatsappNumber(
                trim((string) ($data['phone'] ?? '')) ?: (string) $sale['customer_phone']
            );
            if ($recipient === null) {
                $this->reject('Enter a valid WhatsApp number, with the country code if it is outside Rwanda.');
            }
        } else {
            $this->reject('Choose email or WhatsApp.');
        }

        // Keep a working link so an earlier message does not stop working.
        $token = $this->isLinkActive($sale) ? $sale['delivery_token'] : bin2hex(random_bytes(32));
        $link = ['delivery_token' => $token, 'delivery_token_expires_at' => $this->expiry()];
        if (!$this->revenueModel->update($id, $link)) {
            $this->reject('The confirmation link could not be created.', 500);
        }
        $url = rtrim(getenv('FRONTEND_URL') ?: 'https://kainafresh.rw', '/')
            . '/confirm-delivery?token=' . $token;

        $whatsappUrl = null;
        if ($channel === 'email') {
            if (!$this->sendEmail($recipient, $sale, $url)) {
                $this->reject('The email could not be sent. Check the mail settings and try again.', 502);
            }
            if (!empty($sale['farm_customer_id']) && empty($sale['customer_email'])) {
                $this->farmCustomerModel->update(
                    (int) $sale['farm_customer_id'],
                    ['email' => $recipient]
                );
            }
        } else {
            $whatsappUrl = 'https://wa.me/' . $recipient . '?text=' . rawurlencode(
                "Hello {$sale['customer_name']}, when your KainaFresh delivery of "
                . $this->goods($sale) . " arrives, please confirm it here:\n$url"
            );
        }

        $updated = $this->revenueModel->update($id, [
            'delivery_link_sent_at' => date('Y-m-d H:i:s'),
            'delivery_link_channel' => $channel,
            'delivery_link_recipient' => $recipient,
        ]);
        $this->jsonResponse([
            'success' => true,
            'message' => $channel === 'email'
                ? "Confirmation link sent to $recipient."
                : 'WhatsApp message is ready to send.',
            'data' => $updated,
            'whatsapp_url' => $whatsappUrl,
        ]);
    }

    /**
     * GET /api/delivery-confirmations/{token} (public)
     *
     * Read-only, so email scanners that open links cannot confirm a delivery.
     */
    public function show($token)
    {
        $this->jsonResponse([
            'success' => true,
            'data' => $this->publicDetails($this->saleForToken($token)),
        ]);
    }

    /**
     * POST /api/delivery-confirmations/{token} (public)
     */
    public function confirm($token)
    {
        $data = $this->getRequestData();
        $name = $this->cleanText($data['received_by'] ?? '');
        $notes = $this->cleanText($data['notes'] ?? '');
        if ($name === '' || mb_strlen($name) > 150) {
            $this->reject('Enter the name of the person who received the delivery.');
        }
        if (mb_strlen($notes) > 1000) {
            $this->reject('Comments cannot exceed 1000 characters.');
        }

        $connection = Database::getInstance()->getConnection();
        $connection->begin_transaction();
        $sale = $this->saleForToken($token, true);
        if (!empty($sale['delivery_note'])) {
            $connection->rollback();
            $this->jsonResponse([
                'success' => true,
                'message' => 'This delivery is already confirmed.',
                'data' => $this->publicDetails($sale),
            ]);
        }

        $now = date('Y-m-d H:i:s');
        $number = 'DN-' . str_pad((string) $sale['id'], 6, '0', STR_PAD_LEFT);
        $path = $this->createNote($number, $sale, $name, $notes);
        $saved = $path !== null && $this->revenueModel->update((int) $sale['id'], [
            'delivery_note' => $path,
            'delivery_note_name' => $number . '.pdf',
            'delivered_at' => $now,
            'delivery_confirmed_at' => $now,
            'delivery_confirmed_by' => $name,
            'delivery_confirmation_notes' => $notes === '' ? null : $notes,
        ]);
        if (!$saved || !$connection->commit()) {
            $connection->rollback();
            if ($path !== null) {
                (new UploadHelper())->deleteFile($path);
            }
            $this->reject('The delivery could not be confirmed. Please try again.', 500);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Delivery confirmed. Thank you.',
            'data' => $this->publicDetails($this->saleForToken($token)),
        ]);
    }

    private function saleForToken($token, $lock = false)
    {
        $sale = preg_match('/^[a-f0-9]{64}$/', (string) $token)
            ? $this->revenueModel->findDelivery('delivery_token', $token, $lock)
            : null;
        if (!$sale) {
            $this->reject('This confirmation link is not valid.', 404);
        }
        // A confirmed delivery stays viewable; only new confirmations expire.
        if (empty($sale['delivery_note']) && !$this->isLinkActive($sale)) {
            $this->reject('This confirmation link has expired. Please ask KainaFresh for a new one.', 410);
        }

        return $sale;
    }

    private function isLinkActive($sale)
    {
        return !empty($sale['delivery_token'])
            && (string) $sale['delivery_token_expires_at'] > date('Y-m-d H:i:s');
    }

    private function expiry()
    {
        return date('Y-m-d H:i:s', strtotime('+' . self::LINK_DAYS . ' days'));
    }

    /** What anyone holding the link may see: no prices and no driver ID. */
    private function publicDetails($sale)
    {
        return [
            'customer_name' => $sale['customer_name'],
            'goods' => $this->goods($sale),
            'destination' => $sale['delivery_destination'],
            'delivery_date' => $sale['delivery_date'],
            'delivery_time' => $sale['delivery_time'],
            'vehicle_plate' => $sale['delivery_vehicle_plate'],
            'driver_name' => $sale['delivery_driver_name'],
            'delivered' => !empty($sale['delivery_note']),
            'confirmed_by' => $sale['delivery_confirmed_by'],
            'delivery_note' => $sale['delivery_note'],
        ];
    }

    private function goods($sale)
    {
        $quantity = rtrim(rtrim(number_format((float) $sale['quantity_sold'], 3), '0'), '.');
        $crop = $sale['crop_name'] ?: $sale['sale_description'];
        if (!empty($sale['crop_variety'])) {
            $crop .= ' (' . $sale['crop_variety'] . ')';
        }

        return trim($quantity . ' ' . ($sale['unit'] ?: 'kg')) . ' of ' . $crop;
    }

    private function deliveryTime($sale)
    {
        return $sale['delivery_date'] . ' ' . substr((string) $sale['delivery_time'], 0, 5);
    }

    private function sendEmail($email, $sale, $url)
    {
        try {
            require_once __DIR__ . '/../../services/MailTemplates.php';
            $mailer = new MailTemplates(require __DIR__ . '/../../config/mail.php');

            return $mailer->sendDeliveryConfirmation($email, [
                'customerName' => $sale['customer_name'],
                'goods' => $this->goods($sale),
                'destination' => (string) $sale['delivery_destination'],
                'deliveryTime' => $this->deliveryTime($sale),
                'vehiclePlate' => (string) $sale['delivery_vehicle_plate'],
                'confirmUrl' => $url,
            ]);
        } catch (Throwable $e) {
            error_log('[DeliveryConfirmation] ' . $e->getMessage());
            return false;
        }
    }

    private function createNote($number, $sale, $receivedBy, $notes)
    {
        require_once __DIR__ . '/../../services/DeliveryNotePdf.php';
        $confirmedAt = new DateTime('now', new DateTimeZone('Africa/Kigali'));
        $pdf = DeliveryNotePdf::render($number, [
            'Customer' => [
                'Name' => $sale['customer_name'],
                'Phone' => (string) $sale['customer_phone'],
            ],
            'Goods' => ['Delivered' => $this->goods($sale)],
            'Transport' => [
                'Vehicle plate' => (string) $sale['delivery_vehicle_plate'],
                'Driver' => (string) $sale['delivery_driver_name'],
                'Driver ID' => (string) $sale['delivery_driver_id'],
                'Destination' => (string) $sale['delivery_destination'],
                'Planned delivery' => $this->deliveryTime($sale),
            ],
            'Confirmation' => [
                'Received by' => $receivedBy,
                'Confirmed on' => $confirmedAt->format('Y-m-d H:i') . ' (Kigali time)',
                'Confirmed with' => 'Private link sent by '
                    . ($sale['delivery_link_channel'] === 'whatsapp' ? 'WhatsApp' : 'email')
                    . ' to ' . $sale['delivery_link_recipient'],
                'Comments' => $notes === '' ? 'None' : $notes,
            ],
        ]);

        // The name is unguessable because uploads are publicly readable.
        $path = '/uploads/delivery-notes/' . bin2hex(random_bytes(16)) . '.pdf';
        $file = __DIR__ . '/../..' . $path;
        if (!is_dir(dirname($file)) && !mkdir(dirname($file), 0755, true)) {
            return null;
        }

        return file_put_contents($file, $pdf) === strlen($pdf) ? $path : null;
    }

    /** International digits for wa.me; local Rwandan numbers get 250. */
    private function whatsappNumber($phone)
    {
        $isInternational = strpos($phone, '+') === 0;
        $digits = preg_replace('/\D+/', '', $phone);
        if (!$isInternational && strpos($digits, '00') === 0) {
            $digits = substr($digits, 2);
        } elseif (!$isInternational && preg_match('/^0?(7\d{8})$/', $digits, $match)) {
            $digits = '250' . $match[1];
        }

        return preg_match('/^[1-9]\d{8,14}$/', $digits) ? $digits : null;
    }

    private function cleanText($value)
    {
        return is_string($value) && mb_check_encoding($value, 'UTF-8') ? trim($value) : '';
    }

    private function reject($message, $status = 422)
    {
        $this->jsonResponse(['success' => false, 'message' => $message], $status);
    }
}
