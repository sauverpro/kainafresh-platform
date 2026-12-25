<?php
// services/DeliveryNotePdf.php

/**
 * Writes the delivery note created when a customer confirms a delivery.
 * Uses the PDF's built-in Helvetica font, so no PDF library is needed.
 */
class DeliveryNotePdf
{
    private const TOP = 790;
    private const BOTTOM = 50;

    private array $pages = [''];
    private float $y = self::TOP;

    /**
     * @param array<string, array<string, string>> $sections heading => [label => value]
     */
    public static function render(string $number, array $sections): string
    {
        $pdf = new self();
        $pdf->text(50, 'Kaina Fresh Ltd', 12, true);
        $pdf->y -= 28;
        $pdf->text(50, 'DELIVERY NOTE', 22, true);
        $pdf->y -= 20;
        $pdf->text(50, $number, 11);
        $pdf->y -= 14;

        foreach ($sections as $heading => $rows) {
            $pdf->advance(26);
            $pdf->text(50, $heading, 12, true);
            $pdf->pages[array_key_last($pdf->pages)] .= sprintf(
                "0.03 0.41 0.21 RG 50 %.1F m 545 %.1F l S\n",
                $pdf->y - 5,
                $pdf->y - 5
            );
            $pdf->y -= 6;
            foreach ($rows as $label => $value) {
                $pdf->advance(17);
                $pdf->text(50, $label, 10, true);
                foreach (explode("\n", wordwrap(self::encode($value), 66, "\n", true)) as $i => $line) {
                    if ($i > 0) {
                        $pdf->advance(13);
                    }
                    $pdf->text(190, $line, 10, false, true);
                }
            }
        }

        return $pdf->build();
    }

    private function advance(float $distance): void
    {
        $this->y -= $distance;
        if ($this->y < self::BOTTOM) {
            $this->pages[] = '';
            $this->y = self::TOP;
        }
    }

    private function text(float $x, string $value, int $size, bool $bold = false, bool $encoded = false): void
    {
        $value = $encoded ? $value : self::encode($value);
        $this->pages[array_key_last($this->pages)] .= sprintf(
            "BT /%s %d Tf %.1F %.1F Td (%s) Tj ET\n",
            $bold ? 'F2' : 'F1',
            $size,
            $x,
            $this->y,
            strtr($value, ['\\' => '\\\\', '(' => '\\(', ')' => '\\)'])
        );
    }

    /** Built-in PDF fonts use Windows-1252, on a single line. */
    private static function encode(string $value): string
    {
        $value = trim((string) preg_replace('/\s+/u', ' ', $value));

        return mb_convert_encoding($value === '' ? '-' : $value, 'Windows-1252', 'UTF-8');
    }

    private function build(): string
    {
        $font = '<< /Type /Font /Subtype /Type1 /BaseFont /%s /Encoding /WinAnsiEncoding >>';
        $objects = [
            1 => '<< /Type /Catalog /Pages 2 0 R >>',
            3 => sprintf($font, 'Helvetica'),
            4 => sprintf($font, 'Helvetica-Bold'),
        ];
        $kids = [];
        foreach ($this->pages as $content) {
            $page = count($objects) + 2;
            $kids[] = "$page 0 R";
            $objects[$page] = '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] '
                . '/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ' . ($page + 1) . ' 0 R >>';
            $objects[$page + 1] = '<< /Length ' . strlen($content) . " >>\nstream\n{$content}endstream";
        }
        $objects[2] = '<< /Type /Pages /Kids [' . implode(' ', $kids) . '] /Count ' . count($kids) . ' >>';
        ksort($objects);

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
