<?php
/**
 * @var string $customerName
 * @var string $resetUrl
 */

$content = <<<HTML
<h2 style="margin:0 0 16px;color:#076935;font-size:24px;">Reset your password</h2>
<p style="margin:0 0 16px;font-size:15px;line-height:1.7;">Hello <strong>{$customerName}</strong>,</p>
<p style="margin:0 0 20px;font-size:15px;line-height:1.7;">
  We received a request to change the password for your KainaFresh account.
  Click the button below to set a new password. This link expires in one hour
  and can only be used once.
</p>
<p style="margin:28px 0;text-align:center;">
  <a href="{$resetUrl}"
     style="display:inline-block;background:#076935;color:#fff;padding:14px 24px;
            border-radius:8px;text-decoration:none;font-weight:bold;font-size:15px;">
    Choose a new password
  </a>
</p>
<p style="margin:0 0 8px;font-size:13px;line-height:1.6;color:#64748b;">
  If the button does not work, copy and paste this link into your browser:
</p>
<p style="margin:0 0 20px;font-size:13px;line-height:1.6;word-break:break-all;">
  <a href="{$resetUrl}" style="color:#076935;">{$resetUrl}</a>
</p>
<p style="margin:0;font-size:13px;line-height:1.6;color:#64748b;">
  If you did not request a password reset, you can safely ignore this email.
  Your password will remain unchanged.
</p>
HTML;

$title = 'Reset your Kaina Fresh password';
$preheader = 'Your Kaina Fresh password reset link is ready and expires in one hour.';

include __DIR__ . '/layout.php';
