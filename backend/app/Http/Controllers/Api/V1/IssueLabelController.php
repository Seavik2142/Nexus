<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\LabelResource;
use App\Models\Issue;
use App\Models\Label;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class IssueLabelController extends Controller
{
    public function sync(Request $request, Issue $issue): AnonymousResourceCollection
    {
        $validated = $request->validate([
            'label_ids' => ['present', 'array'],
            'label_ids.*' => ['integer', 'exists:labels,id'],
        ]);

        $issue->labels()->sync($validated['label_ids']);
        $issue->touch();

        return LabelResource::collection($issue->labels()->get());
    }

    public function attach(Issue $issue, Label $label): AnonymousResourceCollection
    {
        $issue->labels()->syncWithoutDetaching([$label->id]);
        $issue->touch();

        return LabelResource::collection($issue->labels()->get());
    }

    public function detach(Issue $issue, Label $label): AnonymousResourceCollection
    {
        $issue->labels()->detach($label->id);
        $issue->touch();

        return LabelResource::collection($issue->labels()->get());
    }
}
