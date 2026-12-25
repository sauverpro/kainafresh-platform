<?php
/**
 * All values are already escaped.
 *
 * @var array<int, array{text: string, url: string}> $items
 */

$rows = '';
foreach ($items as $item) {
    $rows .= <<<HTML
<tr>
  <td style="padding:12px 0;border-top:1px solid #eef2f5;font-size:15px;line-height:1.6;">{$item['text']}</td>
  <td align="right" style="padding:12px 0 12px 16px;border-top:1px solid #eef2f5;font-size:14px;">
    <a href="{$item['url']}" style="color:#076935;font-weight:bold;">Open</a>
  </td>
</tr>
HTML;
}

$content = <<<HTML
<h2 style="margin:0 0 16px;color:#076935;font-size:24px;">Coming up</h2>
<table width="100%" cellpadding="0" cellspacing="0">{$rows}</table>
<p style="margin:24px 0 0;font-size:13px;line-height:1.6;color:#64748b;">
  An administrator chose these reminders in Settings, Notification Settings.
</p>
HTML;

$title = 'KainaFresh reminders';
$preheader = $items[0]['text'];

include __DIR__ . '/layout.php';
