<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\LabelResource;
use App\Models\Label;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

class LabelController extends Controller
{
    public function index(): AnonymousResourceCollection
    {
        return LabelResource::collection(
            Label::query()->withCount('issues')->orderBy('name')->get()
        );
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:64', 'unique:labels,name'],
            'color' => ['required', 'string', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'description' => ['nullable', 'string', 'max:255'],
        ]);

        $label = Label::query()->create([
            'name' => trim($validated['name']),
            'color' => strtolower($validated['color']),
            'description' => isset($validated['description']) ? trim($validated['description']) : null,
        ]);

        $label->loadCount('issues');

        return (new LabelResource($label))
            ->response()
            ->setStatusCode(Response::HTTP_CREATED);
    }

    public function destroy(Label $label): Response
    {
        $label->delete();

        return response()->noContent();
    }
}
