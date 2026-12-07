<?php

/*
 * Boot-time smoke test, run by docker/start.sh as the web server user before Apache starts.
 * Sends a few internal requests through the app and prints the status, plus the exception
 * class and message for any 5xx, to the deploy log. Never prints configuration values.
 */

require __DIR__.'/../vendor/autoload.php';

$app = require __DIR__.'/../bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Http\Kernel::class);

foreach (['/up', '/', '/login'] as $uri) {
    try {
        $request = Illuminate\Http\Request::create($uri, 'GET', server: ['HTTPS' => 'on']);
        $response = $kernel->handle($request);
        echo "[smoke] {$uri} -> {$response->getStatusCode()}\n";

        $e = $response->exception ?? null;
        while ($response->getStatusCode() >= 500 && $e) {
            echo '[smoke]   '.get_class($e).': '.$e->getMessage().' @ '.$e->getFile().':'.$e->getLine()."\n";
            $e = $e->getPrevious();
        }

        $kernel->terminate($request, $response);
    } catch (Throwable $e) {
        echo "[smoke] {$uri} crashed: ".get_class($e).': '.$e->getMessage().' @ '.$e->getFile().':'.$e->getLine()."\n";
    }
}
