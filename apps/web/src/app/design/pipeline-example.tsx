"use client"

import { useState } from "react"
import { PipelineDiagram } from "@/components/pipeline/pipeline-diagram"
import { pipelineState, type PipelineNodeId } from "@/lib/pipeline"
import type { JobCardView } from "@/lib/view-models"

export function PipelineExample({ jobs }: { jobs: readonly JobCardView[] }) {
  const [selected, setSelected] = useState<PipelineNodeId | null>(null)
  return (
    <div className="flex flex-col gap-3">
      <PipelineDiagram
        state={pipelineState(jobs)}
        maxRounds={3}
        selected={selected}
        onSelect={setSelected}
      />
      <p aria-live="polite" className="font-mono text-caption text-text-muted">
        filter: {selected ?? "none"}
      </p>
    </div>
  )
}
