import { createCn } from "cn/config"

/**
 * Class merging that knows the design tokens in globals.css. Without this, a size such as
 * `text-body` reads as a text color and silently drops the real color next to it.
 */
export const cn = createCn({
  extend: {
    classGroups: {
      "font-size": [
        {
          text: [
            "hero",
            "hero-sm",
            "display-lg",
            "display",
            "title",
            "heading",
            "title-2",
            "headline",
            "lead",
            "figure",
            "body",
            "label",
            "footnote",
            "caption",
          ],
        },
      ],
      shadow: [{ shadow: ["panel", "card", "overlay"] }],
    },
  },
})
