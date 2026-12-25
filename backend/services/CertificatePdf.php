<?php
// services/CertificatePdf.php

/**
 * One-page A4 landscape certificate with the company logo. Uses the fonts
 * built into every PDF reader, so no PDF library is needed.
 */
class CertificatePdf
{
    private const WIDTH = 842;
    private const HEIGHT = 595;
    private const GREEN = '0.027 0.412 0.208';
    private const GOLD = '0.722 0.573 0.243';
    private const DARK = '0.14 0.17 0.16';
    private const GREY = '0.38 0.42 0.40';

    /** Character widths from code 32 on, needed to center text. */
    private const FONTS = [
        'Times-Bold' =>
            '250 333 555 500 500 1000 833 278 333 333 500 570 250 333 250 278 500 500 500 500 500 500 500 500 '
            . '500 500 333 333 570 570 570 500 930 722 667 722 722 667 611 778 778 389 500 778 667 944 722 778 '
            . '611 778 722 556 667 722 722 1000 722 722 667 333 278 333 581 500 333 500 556 444 556 444 333 500 '
            . '556 278 333 556 278 833 556 500 556 556 444 389 333 556 500 722 500 500 444 394 220 394 520 350 '
            . '500 350 333 500 500 1000 500 500 333 1000 556 333 1000 350 667 350 350 333 333 500 500 350 500 1000 '
            . '333 1000 389 333 722 350 444 722 250 333 500 500 500 500 220 500 333 747 300 500 570 333 747 333 '
            . '400 570 300 300 333 556 540 250 333 300 330 500 750 750 750 500 722 722 722 722 722 722 1000 722 '
            . '667 667 667 667 389 389 389 389 722 722 778 778 778 778 778 570 778 722 722 722 722 722 611 556 '
            . '500 500 500 500 500 500 722 444 444 444 444 444 278 278 278 278 500 556 500 500 500 500 500 570 '
            . '500 556 556 556 556 500 556 500',
        'Times-Italic' =>
            '250 333 420 500 500 833 778 214 333 333 500 675 250 333 250 278 500 500 500 500 500 500 500 500 '
            . '500 500 333 333 675 675 675 500 920 611 611 667 722 611 611 722 722 333 444 667 556 833 667 722 '
            . '611 722 611 500 556 722 611 833 611 556 556 389 278 389 422 500 333 500 500 444 500 444 278 500 '
            . '500 278 278 444 278 722 500 500 500 500 389 389 278 500 444 667 444 444 389 400 275 400 541 350 '
            . '500 350 333 500 556 889 500 500 333 1000 500 333 944 350 556 350 350 333 333 556 556 350 500 889 '
            . '333 980 389 333 667 350 389 556 250 389 500 500 500 500 275 500 333 760 276 500 675 333 760 333 '
            . '400 675 300 300 333 500 523 250 333 300 310 500 750 750 750 500 611 611 611 611 611 611 889 667 '
            . '611 611 611 611 333 333 333 333 722 667 722 722 722 722 722 675 722 722 722 722 722 556 611 500 '
            . '500 500 500 500 500 500 667 444 444 444 444 444 278 278 278 278 500 500 500 500 500 500 500 675 '
            . '500 500 500 500 500 444 500 444',
        'Helvetica' =>
            '278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 '
            . '556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 '
            . '667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 '
            . '556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584 350 '
            . '556 350 222 556 333 1000 556 556 333 1000 667 333 1000 350 611 350 350 222 222 333 333 350 556 1000 '
            . '333 1000 500 333 944 350 500 667 278 333 556 556 556 556 260 556 333 737 370 556 584 333 737 333 '
            . '400 584 333 333 333 556 537 278 333 333 365 556 834 834 834 611 667 667 667 667 667 667 1000 722 '
            . '667 667 667 667 278 278 278 278 722 722 778 778 778 778 778 584 778 722 722 722 722 667 667 611 '
            . '556 556 556 556 556 556 889 500 556 556 556 556 278 278 278 278 556 556 556 556 556 556 556 584 '
            . '611 556 556 556 556 500 556 500',
    ];

    private string $content = '';

    /**
     * @param array{number: string, title: string, employee: string, period: string, date: string, ceo: string} $details
     */
    public static function render(array $details, ?string $logoFile): string
    {
        $pdf = new self();
        $logo = $logoFile === null ? null : self::logo($logoFile);
        $middle = self::WIDTH / 2;

        $pdf->border(24, 3, self::GREEN);
        $pdf->border(33, 1, self::GOLD);

        if ($logo) {
            $scale = min(200 / $logo['width'], 82 / $logo['height']);
            $width = $logo['width'] * $scale;
            $height = $logo['height'] * $scale;
            $pdf->content .= sprintf(
                "q %.2F 0 0 %.2F %.2F %.2F cm /Logo Do Q\n",
                $width,
                $height,
                $middle - $width / 2,
                499 - $height / 2
            );
        }
        $pdf->center('KAINA FRESH LTD', 'Helvetica', 12, $middle, 432, self::GREY, 400, 3);
        $pdf->center($details['title'], 'Times-Bold', 42, $middle, 378, self::GREEN, 700);
        $pdf->center('This certificate is proudly presented to', 'Helvetica', 14, $middle, 332, self::GREY, 700);
        $pdf->center($details['employee'], 'Times-Italic', 40, $middle, 278, self::DARK, 640);
        $pdf->line($middle - 200, $middle + 200, 262, self::GOLD);
        $period = preg_match('/^Annual (\d{4})$/', $details['period'], $match)
            ? "the year $match[1]"
            : $details['period'];
        $pdf->center(
            "in recognition of dedicated work and contribution to Kaina Fresh Ltd during $period.",
            'Helvetica',
            14,
            $middle,
            230,
            self::DARK,
            660
        );

        // Space above the right line is for the handwritten signature.
        $pdf->center($details['date'], 'Helvetica', 13, 215, 118, self::DARK, 220);
        $pdf->line(105, 325, 108, self::GREY);
        $pdf->center('Date', 'Helvetica', 11, 215, 92, self::GREY, 220);
        $pdf->line(517, 737, 108, self::GREY);
        $pdf->center($details['ceo'], 'Times-Bold', 15, 627, 91, self::DARK, 220);
        $pdf->center('Chief Executive Officer', 'Helvetica', 11, 627, 76, self::GREY, 220);
        $pdf->center('Certificate No. ' . $details['number'], 'Helvetica', 9, $middle, 48, self::GREY, 400);

        return $pdf->build($logo);
    }

    private function border(float $inset, float $thickness, string $color): void
    {
        $this->content .= sprintf(
            "%s RG %.1F w %.1F %.1F %.1F %.1F re S\n",
            $color,
            $thickness,
            $inset,
            $inset,
            self::WIDTH - 2 * $inset,
            self::HEIGHT - 2 * $inset
        );
    }

    private function line(float $from, float $to, float $y, string $color): void
    {
        $this->content .= sprintf("%s RG 1 w %.1F %.1F m %.1F %.1F l S\n", $color, $from, $y, $to, $y);
    }

    /** Text centered on $x, made smaller when it is wider than $maxWidth. */
    private function center(
        string $text,
        string $font,
        float $size,
        float $x,
        float $y,
        string $color,
        float $maxWidth,
        float $spacing = 0
    ): void {
        // PDF fonts use Windows-1252; other letters become their closest match.
        $text = trim((string) preg_replace('/\s+/u', ' ', $text));
        $encoded = @iconv('UTF-8', 'Windows-1252//TRANSLIT', $text);
        $text = $encoded === false ? mb_convert_encoding($text, 'Windows-1252', 'UTF-8') : $encoded;

        $widths = explode(' ', self::FONTS[$font]);
        $units = 0;
        foreach (str_split($text) as $character) {
            $units += (int) ($widths[ord($character) - 32] ?? 0);
        }
        $size = min($size, $units > 0 ? $maxWidth * 1000 / $units : $size);
        $width = $units * $size / 1000 + $spacing * max(strlen($text) - 1, 0);

        $this->content .= sprintf(
            "BT %s rg /%s %.2F Tf %.1F Tc %.2F %.2F Td (%s) Tj ET\n",
            $color,
            $font,
            $size,
            $spacing,
            $x - $width / 2,
            $y,
            strtr($text, ['\\' => '\\\\', '(' => '\\(', ')' => '\\)'])
        );
    }

    /** The logo as a JPEG on white, or null when it cannot be read. */
    private static function logo(string $file): ?array
    {
        $image = extension_loaded('gd') ? @imagecreatefromstring((string) @file_get_contents($file)) : false;
        if (!$image) {
            error_log('[CertificatePdf] The logo could not be read.');
            return null;
        }
        $scale = min(1, 1000 / max(imagesx($image), imagesy($image)));
        $width = max(1, (int) round(imagesx($image) * $scale));
        $height = max(1, (int) round(imagesy($image) * $scale));
        $canvas = imagecreatetruecolor($width, $height);
        imagefill($canvas, 0, 0, imagecolorallocate($canvas, 255, 255, 255));
        imagecopyresampled($canvas, $image, 0, 0, 0, 0, $width, $height, imagesx($image), imagesy($image));
        ob_start();
        imagejpeg($canvas, null, 92);

        return ['width' => $width, 'height' => $height, 'data' => (string) ob_get_clean()];
    }

    private function build(?array $logo): string
    {
        $fonts = '';
        $objects = [
            1 => '<< /Type /Catalog /Pages 2 0 R >>',
            2 => '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
            3 => '',
            4 => '<< /Length ' . strlen($this->content) . " >>\nstream\n{$this->content}endstream",
        ];
        foreach (array_keys(self::FONTS) as $font) {
            $objects[] = "<< /Type /Font /Subtype /Type1 /BaseFont /$font /Encoding /WinAnsiEncoding >>";
            $fonts .= "/$font " . count($objects) . ' 0 R ';
        }
        $images = '';
        if ($logo) {
            $objects[] = "<< /Type /XObject /Subtype /Image /Width {$logo['width']} /Height {$logo['height']} "
                . '/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '
                . strlen($logo['data']) . " >>\nstream\n{$logo['data']}\nendstream";
            $images = '/XObject << /Logo ' . count($objects) . ' 0 R >> ';
        }
        $objects[3] = '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' . self::WIDTH . ' ' . self::HEIGHT . '] '
            . "/Resources << /Font << $fonts>> $images>> /Contents 4 0 R >>";

        $pdf = "%PDF-1.4\n";
        $xref = "xref\n0 " . (count($objects) + 1) . "\n0000000000 65535 f \n";
        foreach ($objects as $id => $body) {
            $xref .= sprintf("%010d 00000 n \n", strlen($pdf));
            $pdf .= "$id 0 obj\n$body\nendobj\n";
        }

        return $pdf . $xref . 'trailer << /Size ' . (count($objects) + 1)
            . " /Root 1 0 R >>\nstartxref\n" . strlen($pdf) . "\n%%EOF\n";
    }
}
