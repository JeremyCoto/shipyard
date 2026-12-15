"use client"

import { createSyncedScroll } from "@/components/layout/synced-scroll"

const pipelineScroll = createSyncedScroll("the pipeline")

/** Wrap a section so its header can hold the pipeline's arrows. */
export const PipelineScrollProvider = pipelineScroll.Provider
export const PipelineScrollButtons = pipelineScroll.Buttons
export const usePipelineScroll = pipelineScroll.useSynced
