<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tactical_boards', function (Blueprint $table) {
            // ULID primary key: boards are never addressable by a guessable, sequential id.
            $table->ulid('id')->primary();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('title', 120);
            $table->text('description')->nullable();
            $table->string('formation', 40)->nullable();
            $table->json('pitch_settings');
            $table->json('board_data');
            $table->string('share_token', 64)->nullable()->unique();
            $table->boolean('is_public')->default(false);
            $table->timestamps();

            $table->index(['user_id', 'updated_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tactical_boards');
    }
};
