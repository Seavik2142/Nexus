<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('inbox_notifications', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('actor_name', 120)->default('Nexus');
            $table->foreignId('issue_id')->nullable()->constrained('issues')->cascadeOnDelete();
            $table->string('type', 32)->index();
            $table->string('title', 255);
            $table->text('body')->nullable();
            $table->boolean('is_important')->default(false);
            $table->timestamp('read_at')->nullable();
            $table->timestamp('snoozed_until')->nullable();
            $table->timestamp('archived_at')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'archived_at', 'read_at']);
            $table->index(['user_id', 'type']);
            $table->index(['user_id', 'snoozed_until']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('inbox_notifications');
    }
};
