<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('labels', function (Blueprint $table): void {
            $table->id();
            $table->string('name', 64)->unique();
            $table->string('color', 16)->default('#6366f1');
            $table->string('description')->nullable();
            $table->timestamps();
        });

        Schema::create('issue_label', function (Blueprint $table): void {
            $table->foreignId('issue_id')
                ->constrained('issues')
                ->cascadeOnDelete();
            $table->foreignId('label_id')
                ->constrained('labels')
                ->cascadeOnDelete();
            $table->timestamps();

            $table->primary(['issue_id', 'label_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('issue_label');
        Schema::dropIfExists('labels');
    }
};
