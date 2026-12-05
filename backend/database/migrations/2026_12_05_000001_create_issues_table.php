<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('issues', function (Blueprint $table): void {
            $table->id();
            $table->string('key', 32)->unique();
            $table->string('title');
            $table->text('description')->nullable();
            $table->string('status', 32)->default('todo')->index();
            $table->string('priority', 32)->default('medium')->index();
            $table->foreignId('parent_id')
                ->nullable()
                ->constrained('issues')
                ->nullOnDelete();
            $table->foreignId('assignee_id')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();
            $table->foreignId('reporter_id')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();
            $table->date('due_date')->nullable();
            $table->unsignedTinyInteger('estimate')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('issues');
    }
};
