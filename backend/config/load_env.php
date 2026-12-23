<?php

$envFile = dirname(__DIR__) . '/.env';

if (!file_exists($envFile)) {
    return;
}

if (!is_readable($envFile)) {
    throw new RuntimeException('The backend .env file exists but is not readable.');
}

$lines = file($envFile, FILE_IGNORE_NEW_LINES);
if ($lines === false) {
    throw new RuntimeException('Unable to read the backend .env file.');
}

foreach ($lines as $index => $line) {
    $line = ltrim($line, "\xEF\xBB\xBF \t");
    if ($line === '' || $line[0] === '#') {
        continue;
    }

    if (!preg_match('/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/', $line, $matches)) {
        throw new RuntimeException('Invalid backend .env entry on line ' . ($index + 1) . '.');
    }

    $name = $matches[1];
    if (getenv($name) !== false) {
        continue;
    }

    $value = trim($matches[2]);
    if (
        strlen($value) >= 2 &&
        (($value[0] === '"' && substr($value, -1) === '"') ||
            ($value[0] === "'" && substr($value, -1) === "'"))
    ) {
        $value = substr($value, 1, -1);
    }

    putenv($name . '=' . $value);
    $_ENV[$name] = $value;
    $_SERVER[$name] = $value;
}
