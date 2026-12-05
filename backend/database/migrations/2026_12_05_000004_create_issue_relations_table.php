<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('issue_relations', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('source_issue_id')
                ->constrained('issues')
                ->cascadeOnDelete();
            $table->foreignId('target_issue_id')
                ->constrained('issues')
                ->cascadeOnDelete();
            $table->string('type', 32);
            $table->timestamps();

            $table->unique(['source_issue_id', 'target_issue_id', 'type'], 'issue_relations_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('issue_relations');
    }
};
