"use client"

import { createSyncedScroll } from "@/components/layout/synced-scroll"

const boardScroll = createSyncedScroll("columns")

/** Wrap the toolbar and the columns so the toolbar can hold the columns' arrows. */
export const BoardScrollProvider = boardScroll.Provider
export const BoardScrollButtons = boardScroll.Buttons
export const useBoardScroll = boardScroll.useSynced
