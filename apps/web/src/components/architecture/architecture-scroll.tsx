"use client"

import { createSyncedScroll } from "@/components/layout/synced-scroll"

const architectureScroll = createSyncedScroll("the system diagram")

/** Wrap a section so its header can hold the system diagram's arrows. */
export const ArchitectureScrollProvider = architectureScroll.Provider
export const ArchitectureScrollButtons = architectureScroll.Buttons
export const useArchitectureScroll = architectureScroll.useSynced
