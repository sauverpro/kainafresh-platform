<?php
/**
 * All values are already escaped.
 *
 * @var string $customerName
 * @var string $goods
 * @var string $destination
 * @var string $deliveryTime
 * @var string $vehiclePlate
 * @var string $confirmUrl
 */

$content = <<<HTML
<h2 style="margin:0 0 16px;color:#076935;font-size:24px;">Please confirm your delivery</h2>
<p style="margin:0 0 16px;font-size:15px;line-height:1.7;">Hello <strong>{$customerName}</strong>,</p>
<p style="margin:0 0 16px;font-size:15px;line-height:1.7;">
  When your delivery arrives, please confirm it with the button below.
  It takes a few seconds and gives you a delivery note to keep.
</p>
<p style="margin:0 0 20px;font-size:15px;line-height:1.8;">
  <strong>Goods:</strong> {$goods}<br>
  <strong>Destination:</strong> {$destination}<br>
  <strong>Planned delivery:</strong> {$deliveryTime}<br>
  <strong>Vehicle:</strong> {$vehiclePlate}
</p>
<p style="margin:28px 0;text-align:center;">
  <a href="{$confirmUrl}"
     style="display:inline-block;background:#076935;color:#fff;padding:14px 24px;
            border-radius:8px;text-decoration:none;font-weight:bold;font-size:15px;">
    Confirm delivery
  </a>
</p>
<p style="margin:0 0 8px;font-size:13px;line-height:1.6;color:#64748b;">
  If the button does not work, copy and paste this link into your browser:
</p>
<p style="margin:0 0 20px;font-size:13px;line-height:1.6;word-break:break-all;">
  <a href="{$confirmUrl}" style="color:#076935;">{$confirmUrl}</a>
</p>
<p style="margin:0;font-size:13px;line-height:1.6;color:#64748b;">
  Please confirm only after the goods have arrived.
</p>
HTML;

$title = 'Please confirm your delivery';
$preheader = 'Confirm your Kaina Fresh delivery when it arrives.';

include __DIR__ . '/layout.php';
